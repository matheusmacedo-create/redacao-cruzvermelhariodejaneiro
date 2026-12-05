import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { enviarEmail, emailConfigurado, semChave } from '@/lib/newsletter/resend'
import { notificar } from '@/lib/notificacoes/servidor'
import {
  emailDoContato, mensagemDoContato, mesDoRelatorio, nomeDoMes, proximoContato, textoDoResumo, urlDaAcao, type Enviado,
} from '@/lib/captacao/contato'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

/** Quantas mensagens uma rodada envia, no máximo. O que sobrar sai no dia seguinte. */
const TETO_POR_RODADA = 200
const PAGINA = 1000

type Admin = ReturnType<typeof createAdminClient>

/**
 * Rotina diária (vercel.json): o contato depois do cartaz da Campanha do
 * Desengasgo (lib/captacao/contato.ts, ARQUITETURA §7.41). Protegida por
 * CRON_SECRET, como as outras rotinas.
 *
 * Para cada campanha com o contato LIGADO, pergunta ao módulo puro o que cada
 * estabelecimento recebe hoje e envia: uma mensagem por estabelecimento por
 * rodada. A linha de captacao_contatos é gravada ANTES de enviar, e é única
 * por estabelecimento, passo e ciclo: duas rodadas que se cruzem não mandam a
 * mesma mensagem duas vezes. Se o envio falhar, a linha sai e a mensagem entra
 * na rodada de amanhã.
 *
 * Às segundas, a administração recebe no sino o resumo da semana (só se houve
 * alguma coisa).
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  const recebido = request.headers.get('authorization') ?? ''
  const esperado = `Bearer ${segredo ?? ''}`
  const ok = Boolean(segredo) && recebido.length === esperado.length && timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado))
  if (!ok) return Response.json({ erro: 'Não autorizado.' }, { status: 401 })

  const admin = createAdminClient()
  const { data: campanhas, error } = await admin.from('captacao_campanhas').select('workspace_id, slug, contato_ligado, encerrada_em').limit(50)
  if (error) return Response.json({ erro: 'Falha ao ler as campanhas.' }, { status: 500 })

  const agora = new Date()
  let enviados = 0, falhas = 0, vencidos = 0
  for (const c of campanhas ?? []) {
    const workspaceId = c.workspace_id as string
    const slug = c.slug as string
    if (c.contato_ligado === true && !c.encerrada_em && emailConfigurado()) {
      const r = await rodar(admin, workspaceId, slug, agora, TETO_POR_RODADA - enviados)
      enviados += r.enviados; falhas += r.falhas; vencidos += r.vencidos
    }
    // Segunda-feira em São Paulo: o resumo da semana, com o contato ligado ou não.
    if (new Date(agora.getTime() - 3 * 3_600_000).getUTCDay() === 1) await resumir(admin, workspaceId, slug, agora)
  }
  return Response.json({ ok: true, campanhas: campanhas?.length ?? 0, enviados, falhas, vencidos })
}

async function rodar(admin: Admin, workspaceId: string, slug: string, agora: Date, teto: number) {
  let enviados = 0, falhas = 0, vencidos = 0
  const mes = mesDoRelatorio(agora)

  // As leituras do mês do relatório, somadas por estabelecimento.
  const leituras = new Map<string, number>()
  for (let de = 0; de < 50 * PAGINA; de += PAGINA) {
    const { data } = await admin.from('captacao_leituras').select('estabelecimento_id,total').eq('workspace_id', workspaceId)
      .gte('dia', mes.inicio).lt('dia', mes.fim).order('estabelecimento_id').order('dia').range(de, de + PAGINA - 1)
    for (const l of data ?? []) leituras.set(l.estabelecimento_id as string, (leituras.get(l.estabelecimento_id as string) ?? 0) + (Number(l.total) || 0))
    if ((data?.length ?? 0) < PAGINA) break
  }

  for (let de = 0; de < 20 * PAGINA && enviados < teto; de += PAGINA) {
    const { data: lista, error } = await admin.from('captacao_estabelecimentos')
      .select('id,codigo,nome,responsavel,email,situacao,acessos,confirmado_em,ativado_em,renovado_em,renovacao_vencida_em,contato_parado_em,token_contato')
      .eq('workspace_id', workspaceId).eq('campanha', slug).eq('situacao', 'ativo').not('confirmado_em', 'is', null).not('email', 'is', null)
      .is('contato_parado_em', null).is('renovacao_vencida_em', null).order('created_at').order('id').range(de, de + PAGINA - 1)
    if (error) { console.error('[captacao] rotina:', error.message); break }
    if (!lista?.length) break

    const ids = lista.map((e) => e.id as string)
    const emails = [...new Set(lista.map((e) => String(e.email).toLowerCase()))]
    const [{ data: jaEnviados }, { data: inscritos }] = await Promise.all([
      admin.from('captacao_contatos').select('estabelecimento_id,passo,ciclo,enviado_em').in('estabelecimento_id', ids).limit(20000),
      admin.from('newsletter_inscritos').select('email').eq('workspace_id', workspaceId).eq('estado', 'confirmado').in('email', emails).limit(PAGINA),
    ])
    const porEstabelecimento = new Map<string, Enviado[]>()
    for (const x of jaEnviados ?? []) {
      const lista = porEstabelecimento.get(x.estabelecimento_id as string) ?? []
      lista.push({ passo: x.passo as string, ciclo: x.ciclo as string, enviadoEm: x.enviado_em as string })
      porEstabelecimento.set(x.estabelecimento_id as string, lista)
    }
    const comOfertas = new Set((inscritos ?? []).map((i) => String(i.email).toLowerCase()))

    for (const e of lista) {
      if (enviados >= teto) break
      const id = e.id as string
      const email = String(e.email)
      const decisao = proximoContato({
        situacao: e.situacao as string, email, confirmadoEm: e.confirmado_em as string | null, ativadoEm: e.ativado_em as string | null,
        renovadoEm: e.renovado_em as string | null, renovacaoVencidaEm: e.renovacao_vencida_em as string | null, contatoParadoEm: e.contato_parado_em as string | null,
        aceitaOfertas: comOfertas.has(email.toLowerCase()),
      }, porEstabelecimento.get(id) ?? [], agora, leituras.get(id) ?? 0)
      if (!decisao) continue

      const { error: jaFoi } = await admin.from('captacao_contatos').insert({ workspace_id: workspaceId, estabelecimento_id: id, passo: decisao.passo, ciclo: decisao.ciclo, canal: 'email' })
      if (jaFoi) { if (jaFoi.code !== '23505') console.error('[captacao] rotina, marca do envio:', jaFoi.message); continue }

      try {
        const token = e.token_contato as string
        const mensagem = mensagemDoContato(decisao.passo, {
          nome: e.nome as string, responsavel: e.responsavel as string, codigo: e.codigo as string, token,
          leituras: leituras.get(id) ?? 0, mes: nomeDoMes(mes.ciclo), total: Number(e.acessos) || 0,
        })
        const modelo = emailDoContato(mensagem, { responsavel: e.responsavel as string, token })
        await enviarEmail({ para: email, assunto: modelo.assunto, html: modelo.html, texto: modelo.texto, urlDeSaidaEmUmClique: urlDaAcao(token, 'sair') })
        enviados++
        if (decisao.vencer) {
          await admin.from('captacao_estabelecimentos').update({ renovacao_vencida_em: agora.toISOString() }).eq('id', id)
          vencidos++
        }
      } catch (causa) {
        falhas++
        console.error('[captacao] mensagem do contato não saiu:', semChave(causa instanceof Error ? causa.message : String(causa)))
        await admin.from('captacao_contatos').delete().eq('estabelecimento_id', id).eq('passo', decisao.passo).eq('ciclo', decisao.ciclo)
      }
    }
    if (lista.length < PAGINA) break
  }
  return { enviados, falhas, vencidos }
}

async function resumir(admin: Admin, workspaceId: string, slug: string, agora: Date) {
  try {
    const desde = new Date(agora.getTime() - 7 * 86_400_000).toISOString()
    const base = () => admin.from('captacao_estabelecimentos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('campanha', slug)
    const [novos, ativados, sairam, pedidos, enviadas] = await Promise.all([
      base().gte('created_at', desde), base().gte('ativado_em', desde), base().gte('renovacao_vencida_em', desde),
      admin.from('captacao_pedidos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('situacao', 'novo'),
      admin.from('captacao_contatos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).gte('enviado_em', desde),
    ])
    const texto = textoDoResumo({ novos: novos.count ?? 0, ativados: ativados.count ?? 0, sairam: sairam.count ?? 0, pedidos: pedidos.count ?? 0, enviadas: enviadas.count ?? 0 })
    if (!texto) return
    const { data: admins } = await admin.from('workspace_members').select('user_id').eq('workspace_id', workspaceId).eq('role', 'admin')
    if (!admins?.length) return
    await notificar(admin, { workspaceId, para: admins.map((a) => a.user_id as string), atorId: null, categoria: 'sistema', titulo: texto.titulo, mensagem: texto.mensagem, link: '/captacao?aba=estabelecimentos', botao: 'Abrir a campanha' })
  } catch (causa) {
    console.error('[captacao] resumo da semana:', causa instanceof Error ? causa.message : causa)
  }
}
