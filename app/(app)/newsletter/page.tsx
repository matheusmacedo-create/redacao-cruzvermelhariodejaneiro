import Link from 'next/link'
import { PenLine } from 'lucide-react'
import { PageHeader } from '@/components/app/page-header'
import { Button } from '@/components/ui/button'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { emailConfigurado, remetente, respostaPara } from '@/lib/newsletter/resend'
import { Central, type Inscrito, type Edicao } from './central'
import { tituloDaArea } from '@/lib/navegacao'
import { regiaoDoDdd, TOTAL_DE_PASSOS } from '@/lib/newsletter/sequencia'
import { carregarVoluntarios, ehVoluntario, listaDeVoluntarios } from '@/lib/newsletter/voluntarios'
import { inicioDaSerie, inscricoesPorDia, origemPorDia } from '@/lib/newsletter/crescimento'
import type { WhatsappDaNewsletter } from '@/lib/newsletter/whatsapp-regras'
import { configDaNewsletter, perfilConectado, situacaoDoWebhookDaNewsletter } from '@/lib/whatsapp/servidor'
import { formatarNumero } from '@/lib/whatsapp/regras'

export const metadata = { title: tituloDaArea('/newsletter') }

export const dynamic = 'force-dynamic'

/**
 * A Newsletter: quem está na lista, como ela cresceu, e o que já saiu.
 *
 * Lê pelo cliente administrativo. A tabela tem política de leitura para
 * membros do espaço, então o cliente de sessão também funcionaria; o
 * administrativo é usado por consistência com as ações desta tela, que
 * PRECISAM dele (não há política de escrita, de propósito). A autorização é
 * conferida aqui em cima, com requireWorkspace().
 *
 * O estado do envio NÃO é conferido no carregamento. Saber se o domínio está
 * verificado é uma chamada ao Resend, e pendurá-la aqui faria a tela abrir na
 * velocidade de um serviço externo — a mesma razão pela qual as redes
 * conectadas ficam fora da página da matéria. O botão "Conferir envio" busca
 * o diagnóstico quando alguém quer.
 */

/** Quantas linhas a tela carrega. Busca e filtro acontecem sobre estas. */
const LIMITE_DA_TELA = 500

export default async function NewsletterPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const context = await requireWorkspace()
  const { aba } = await searchParams
  const admin = createAdminClient()
  const espaco = context.workspace.id

  const contar = async (estado?: string) => {
    let q = admin.from('newsletter_inscritos').select('id', { count: 'exact', head: true }).eq('workspace_id', espaco)
    if (estado) q = q.eq('estado', estado)
    const { count } = await q
    return count ?? 0
  }

  // Quantos deixaram o WhatsApp (campo opcional das caixas de material do site, desde 29/11/2026).
  const contarComWhatsapp = async () => {
    const { count } = await admin.from('newsletter_inscritos').select('id', { count: 'exact', head: true })
      .eq('workspace_id', espaco).not('whatsapp', 'is', null)
    return count ?? 0
  }

  const [total, confirmados, pendentes, descadastrados, invalidos, comWhatsapp] = await Promise.all([
    contar(), contar('confirmado'), contar('pendente'), contar('descadastrado'), contar('invalido'), contarComWhatsapp(),
  ])

  // A lista da tela e a série do gráfico saem de consultas diferentes: a
  // primeira traz tudo o que a tabela mostra e é limitada; a segunda traz só a
  // data e o estado, então cabe a base inteira. Calcular o gráfico a partir da
  // página limitada faria os meses antigos encolherem sozinhos conforme a
  // lista crescesse — um erro que ninguém perceberia.
  const [{ data: linhas }, { data: paraOGrafico }, { data: edicoes }] = await Promise.all([
    admin.from('newsletter_inscritos')
      .select('id, email, nome, estado, origem, created_at, confirmado_em, descadastrado_em, whatsapp')
      .eq('workspace_id', espaco).order('created_at', { ascending: false }).limit(LIMITE_DA_TELA),
    admin.from('newsletter_inscritos')
      .select('created_at, estado').eq('workspace_id', espaco).limit(50_000),
    admin.from('package_destinations')
      .select('id, estado, external_url, erro, publicado_em, agendar_para, extras, social_packages(titulo_interno)')
      .eq('workspace_id', espaco).eq('canal', 'newsletter')
      .order('created_at', { ascending: false }).limit(20),
  ])

  const inscritos = (linhas ?? []) as Inscrito[]

  // A sequência de boas-vindas (lib/newsletter/sequencia.ts): ligada ou não, e quem está nela. Antes da migração
  // cvrj_newsletter_sequencia as duas leituras voltam vazias e o cartão aparece desligado.
  const [{ data: ajustes }, { count: naSequencia }, { data: noFunil }, voluntariosDoCadastro] = await Promise.all([
    admin.from('newsletter_config').select('sequencia_ligada, sequencia_ligada_em').eq('workspace_id', espaco).maybeSingle(),
    admin.from('newsletter_sequencia').select('inscrito_id', { count: 'exact', head: true }).eq('workspace_id', espaco).lt('passo', TOTAL_DE_PASSOS),
    // Em que parte da sequência cada pessoa da lista está (30/11/2026). Pelo espaço, e não pelos ids da tela: 500
    // ids num filtro estouram o tamanho do endereço da consulta. A linha é pequena, e a lista inteira cabe. O
    // WhatsApp vem junto só para tirar a região do DDD (14/12/2026): o número não sai daqui.
    // O e-mail e a origem vêm só para reconhecer o voluntário (16/12/2026), que a rotina pula: não saem daqui.
    admin.from('newsletter_sequencia').select('inscrito_id, inicio, passo, enviado_em, regiao, newsletter_inscritos(whatsapp, email, origem)')
      .eq('workspace_id', espaco).limit(50_000),
    // Quem é voluntário (lib/newsletter/voluntarios.ts). Se a leitura falhar, vale só a origem da inscrição.
    carregarVoluntarios(admin, espaco),
  ])
  const voluntarios = voluntariosDoCadastro ?? listaDeVoluntarios([])
  const funilPorInscrito = new Map((noFunil ?? []).map((l) => {
    const inscrito = (Array.isArray(l.newsletter_inscritos) ? l.newsletter_inscritos[0] : l.newsletter_inscritos) as { whatsapp: string | null; email: string | null; origem: string | null } | null
    return [l.inscrito_id as string, {
      inicio: String(l.inicio), passo: Number(l.passo), enviado_em: (l.enviado_em as string | null) ?? null,
      regiao: (l.regiao as 'rj' | 'fora' | null) ?? null,
      regiaoPeloDdd: regiaoDoDdd(inscrito?.whatsapp),
      voluntario: Boolean(inscrito && ehVoluntario(inscrito, voluntarios)),
    }]
  }))
  // Do estado do Rio ou de fora: pela resposta ou, sem ela, pelo DDD, a mesma regra que escolhe a versão na rotina.
  // Voluntário fica fora da conta: não recebe a sequência.
  const daVenda = [...funilPorInscrito.values()].filter((f) => !f.voluntario)
  const regioes = daVenda.map((f) => f.regiao ?? f.regiaoPeloDdd)
  const doRio = regioes.filter((r) => r === 'rj').length
  const deFora = regioes.filter((r) => r === 'fora').length
  // Quem ainda não recebeu as quatro: a contagem do banco, menos os voluntários parados no meio.
  const voluntariosParados = [...funilPorInscrito.values()].filter((f) => f.voluntario && f.passo < TOTAL_DE_PASSOS).length
  const emAndamento = Math.max(0, (naSequencia ?? 0) - voluntariosParados)
  for (const i of inscritos) {
    i.funil = funilPorInscrito.get(i.id) ?? null
    i.voluntario = ehVoluntario(i, voluntarios)
  }

  // Inscrições por dia, nos últimos 30 dias (lib/newsletter/crescimento.ts). Consulta própria, só do período: a
  // do gráfico mensal traz a base inteira e pode ser cortada pelo teto de linhas do banco (ARQUITETURA §10.8). Do
  // WhatsApp só sai daqui se a pessoa deixou ou não: o número não vai para a tela do gráfico. Da origem da visita
  // (30/11/2026) só vêm o "sim" para a medição e se veio de anúncio: é o que se compara com o Google Ads.
  const { data: recentes } = await admin.from('newsletter_inscritos')
    .select('created_at, whatsapp, medicao_aceita, visita_anuncio').eq('workspace_id', espaco)
    .gte('created_at', inicioDaSerie())
    .order('created_at', { ascending: false }).limit(20_000)
  const dias = inscricoesPorDia((recentes ?? []).map((l) => ({ created_at: String(l.created_at), temWhatsapp: Boolean(l.whatsapp) })))
  const origem = origemPorDia((recentes ?? []).map((l) => ({
    created_at: String(l.created_at),
    medicao_aceita: typeof l.medicao_aceita === 'boolean' ? l.medicao_aceita : null,
    visita_anuncio: typeof l.visita_anuncio === 'string' ? l.visita_anuncio : null,
  })))

  // Últimos 6 meses, incluindo o atual. Meses sem inscrição continuam na série
  // — um buraco na sequência diz mais do que a ausência da barra.
  const agora = new Date()
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - (5 - i), 1))
    return { chave: d.toISOString().slice(0, 7), rotulo: d.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', ''), quantos: 0 }
  })
  for (const linha of paraOGrafico ?? []) {
    const chave = String(linha.created_at).slice(0, 7)
    const mes = meses.find((m) => m.chave === chave)
    if (mes) mes.quantos++
  }

  const historico: Edicao[] = (edicoes ?? []).map((d) => {
    const pacote = Array.isArray(d.social_packages) ? d.social_packages[0] : d.social_packages
    const extras = (d.extras ?? {}) as Record<string, string>
    return {
      id: d.id as string,
      assunto: extras.assunto || (pacote as { titulo_interno?: string } | null)?.titulo_interno || 'Edição sem assunto',
      estado: d.estado as string,
      destinatarios: (d.external_url as string | null) ?? '',
      erro: (d.erro as string | null) ?? '',
      quando: (d.publicado_em as string | null) ?? (d.agendar_para as string | null) ?? '',
    }
  })

  // O número de WhatsApp só da newsletter: qual é, o nome que aparece para quem recebe e se o recebimento está ligado.
  // Só consulta a Kapso quando há número salvo em Integrações. Cada consulta cai sozinha: sem o perfil, o cartão mostra
  // o recebimento (e o contrário, "desconhecido"), e falha de rede não derruba a tela.
  let whatsapp: WhatsappDaNewsletter = null
  const doNumero = await configDaNewsletter(espaco)
  if (doNumero) {
    const [perfil, recebimento] = await Promise.allSettled([perfilConectado(doNumero), situacaoDoWebhookDaNewsletter(doNumero, espaco)])
    for (const r of [perfil, recebimento]) {
      if (r.status === 'rejected') console.warn('[newsletter] número da newsletter:', r.reason instanceof Error ? r.reason.message : r.reason)
    }
    const doPerfil = perfil.status === 'fulfilled' ? perfil.value : { numero: null, nome: null }
    whatsapp = {
      numero: doPerfil.numero ? formatarNumero(doPerfil.numero) : null,
      nome: doPerfil.nome,
      recebimento: recebimento.status === 'fulfilled' ? recebimento.value : 'desconhecido',
    }
  }

  return (
    <div>
      <PageHeader
        title="Newsletter"
        description="Escreva para quem pediu as notícias da Cruz Vermelha do Rio de Janeiro e acompanhe a lista."
        actions={
          // O botão que faltava: escrever uma edição a partir daqui, sem passar por Publicações.
          <Button data-ajuda="newsletter.nova" className="h-12 w-full px-5 text-base sm:w-auto" render={<Link href="/newsletter/nova" />}>
            <PenLine className="size-5" />Nova edição
          </Button>
        }
      />
      <Central
        contagens={{ total, confirmados, pendentes, descadastrados, invalidos, comWhatsapp }}
        inscritos={inscritos}
        truncada={total > LIMITE_DA_TELA}
        limiteDaTela={LIMITE_DA_TELA}
        meses={meses}
        dias={dias}
        origem={origem}
        historico={historico}
        envio={{
          configurado: emailConfigurado(),
          remetente: remetente(),
          responderPara: respostaPara() ?? '',
        }}
        sequencia={{ ligada: ajustes?.sequencia_ligada === true, ligadaEm: (ajustes?.sequencia_ligada_em as string | null) ?? null, agora: agora.toISOString(), emAndamento, doRio, deFora, voluntarios: voluntariosParados, podeLigar: pode(context.role, 'newsletter.enviar') }}
        whatsapp={whatsapp}
        podeApagar={pode(context.role, 'newsletter.apagar')}
        podeExportar={pode(context.role, 'newsletter.exportar')}
        abaInicial={aba}
      />
    </div>
  )
}
