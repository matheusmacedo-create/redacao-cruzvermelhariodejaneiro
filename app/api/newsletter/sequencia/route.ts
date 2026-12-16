import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { urlBase, urlDeSaida, urlDeSaidaEmUmClique } from '@/lib/newsletter/contexto'
import { emailDaSequencia } from '@/lib/newsletter/modelo'
import { enviarEmail, emailConfigurado, semChave } from '@/lib/newsletter/resend'
import { mensagemDaSequencia, passoVencido, regiaoDoDdd, TOTAL_DE_PASSOS, type Regiao } from '@/lib/newsletter/sequencia'
import { carregarVoluntarios, ehVoluntario } from '@/lib/newsletter/voluntarios'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Quantas mensagens uma rodada envia, no máximo. O que sobrar sai no dia seguinte, um dia atrasado. */
const TETO_POR_RODADA = 150

/**
 * Rotina diária (vercel.json): a sequência de boas-vindas da newsletter (lib/newsletter/sequencia.ts).
 *
 * Para cada espaço com a sequência LIGADA, acha quem tem uma mensagem vencida e envia a próxima, uma por pessoa por
 * rodada. Protegida por CRON_SECRET, como as outras rotinas.
 *
 * O passo é marcado ANTES de enviar, e a marca leva a regra junto (só grava se o passo ainda é o que foi lido): duas
 * rodadas que se cruzem não mandam a mesma mensagem duas vezes. Se o envio falhar, a marca volta e a pessoa entra na
 * rodada de amanhã.
 *
 * Só recebe quem está 'confirmado': quem saiu da lista ou teve o endereço devolvido para de receber na hora, sem
 * ninguém mexer aqui.
 *
 * Voluntário não recebe (lib/newsletter/voluntarios.ts, 16/12/2026): a sequência leva a curso pago e a doação, e o
 * voluntariado terá um fluxo próprio. A linha fica onde parou, sem envio. Se o cadastro de voluntários não puder ser
 * lido, o espaço fica sem envio nessa rodada: um dia de atraso custa menos que vender a um voluntário.
 *
 * A região que escolhe a versão é a que a pessoa respondeu ou, sem resposta, a do DDD do WhatsApp (regiaoDoDdd,
 * 14/12/2026). Calculada aqui a cada rodada, e não gravada: a resposta continua sendo a única coisa que a linha
 * guarda, e quem responder depois passa a valer na rodada seguinte.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  const recebido = request.headers.get('authorization') ?? ''
  const esperado = `Bearer ${segredo ?? ''}`
  const ok = Boolean(segredo) && recebido.length === esperado.length && timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado))
  if (!ok) return Response.json({ erro: 'Não autorizado.' }, { status: 401 })
  if (!emailConfigurado()) return Response.json({ ok: true, enviados: 0, motivo: 'envio de e-mail não configurado' })

  const admin = createAdminClient()
  const { data: ligados, error } = await admin.from('newsletter_config').select('workspace_id').eq('sequencia_ligada', true).limit(50)
  if (error) return Response.json({ erro: 'Falha ao ler os ajustes da newsletter.' }, { status: 500 })

  let enviados = 0, falhas = 0
  let voluntariosPulados = 0
  for (const { workspace_id } of ligados ?? []) {
    const voluntarios = await carregarVoluntarios(admin, workspace_id)
    if (!voluntarios) { falhas++; continue }
    const { data: linhas } = await admin.from('newsletter_sequencia')
      .select('inscrito_id, inicio, passo, regiao, newsletter_inscritos(email, estado, token_descadastro, whatsapp, origem)')
      .eq('workspace_id', workspace_id).lt('passo', TOTAL_DE_PASSOS)
      .order('inicio', { ascending: true }).limit(2000)

    for (const l of linhas ?? []) {
      if (enviados >= TETO_POR_RODADA) break
      const inscrito = (Array.isArray(l.newsletter_inscritos) ? l.newsletter_inscritos[0] : l.newsletter_inscritos) as { email: string | null; estado: string; token_descadastro: string; whatsapp: string | null; origem: string | null } | null
      // A sequência é de e-mail: quem entrou pelo WhatsApp, só com o número, não recebe esta.
      if (!inscrito || inscrito.estado !== 'confirmado' || !inscrito.email) continue
      const passo = passoVencido({ inicio: l.inicio as string, passo: l.passo as number })
      if (!passo) continue
      if (ehVoluntario(inscrito, voluntarios)) { voluntariosPulados++; continue }
      const token = inscrito.token_descadastro
      const regiao = (l.regiao as Regiao | null) ?? regiaoDoDdd(inscrito.whatsapp)
      const mensagem = mensagemDaSequencia(passo, { regiao, urlDaRegiao: `${urlBase()}/newsletter/regiao?t=${token}` })
      if (!mensagem) continue

      const { data: marcado } = await admin.from('newsletter_sequencia')
        .update({ passo, enviado_em: new Date().toISOString() })
        .eq('inscrito_id', l.inscrito_id).eq('passo', l.passo).select('inscrito_id').maybeSingle()
      if (!marcado) continue

      try {
        const modelo = emailDaSequencia({ mensagem, urlDeSaida: urlDeSaida(token) })
        await enviarEmail({ para: inscrito.email as string, assunto: modelo.assunto, html: modelo.html, texto: modelo.texto, urlDeSaidaEmUmClique: urlDeSaidaEmUmClique(token) })
        enviados++
      } catch (causa) {
        falhas++
        console.error('[newsletter] mensagem da sequência não saiu:', semChave(causa instanceof Error ? causa.message : String(causa)))
        await admin.from('newsletter_sequencia').update({ passo: l.passo }).eq('inscrito_id', l.inscrito_id).eq('passo', passo)
      }
    }
  }
  return Response.json({ ok: true, espacos: ligados?.length ?? 0, enviados, falhas, voluntariosPulados })
}
