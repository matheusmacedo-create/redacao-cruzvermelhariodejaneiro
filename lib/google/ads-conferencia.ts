/**
 * A conferência diária do Google Ads, sem banco nem rede — conferida por `npx tsx scripts/conferir-ads-conferencia.ts`.
 * O servidor (as consultas de verdade) fica em lib/google/ads.ts (`conferirContaDoAds`); a rotina, em
 * /api/google/ads-conferencia; a tela, em /configuracoes/google-ads.
 *
 * Só lê. É a mesma conferência que a equipe pedia ao Claude toda manhã: a taxa de cliques contra o mínimo de 5% do
 * Ad Grants (dois meses seguidos abaixo e o Google suspende a conta), ontem contra a média dos 7 dias, as palavras
 * que mais puxam a taxa para baixo, as buscas que gastaram sem trazer resultado, os anúncios barrados e quem mexeu
 * na conta nas últimas 24 h. No fim, uma sugestão só — que uma pessoa aplica no painel do Google: o Palácio não
 * pausa nem liga nada.
 *
 * As datas são as do fuso da conta de anúncios (o Google conta o dia nele). A API REST devolve os números int64
 * como texto e os nomes em camelCase (metrics.costMicros), e é isso que os leitores daqui esperam.
 */

/** O mínimo do Ad Grants: a conta precisa de 5% de cliques por impressão em cada mês. */
export const CTR_MINIMO = 0.05
/** Abaixo disto, a palavra puxa a conta para baixo e entra na lista. */
export const CTR_PALAVRA_FRACA = 0.03
/** Palavra com menos impressões que isto na semana não pesa o bastante para entrar na lista. */
export const IMPRESSOES_MINIMAS_DA_PALAVRA = 100
/** Ontem gastou mais que isto vezes a média: atenção. */
export const GASTO_ACIMA_DA_MEDIA = 1.5
/** Ontem teve menos cliques que isto vezes a média: atenção (a conta pode ter parado). */
export const CLIQUES_ABAIXO_DA_MEDIA = 0.5
export const MAXIMO_NA_LISTA = 5

export const ACAO_DA_CONFERENCIA = 'google_ads_conferencia'

// ------------------------------------------------------------------ as datas

const DIA_MS = 86_400_000

/** A data (AAAA-MM-DD) de um instante num fuso. */
export function dataNoFuso(instante: Date, fuso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante)
  } catch {
    return instante.toISOString().slice(0, 10)
  }
}

/** Soma dias a uma data AAAA-MM-DD (calendário puro, sem fuso). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d) + dias * DIA_MS).toISOString().slice(0, 10)
}

/** "AAAA-MM-DD HH:MM:SS" de um instante no fuso: o formato que a change_event aceita. */
export function dataHoraNoFuso(instante: Date, fuso: string): string {
  try {
    const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(instante).map((p) => [p.type, p.value]))
    return `${partes.year}-${partes.month}-${partes.day} ${partes.hour}:${partes.minute}:${partes.second}`
  } catch {
    return instante.toISOString().slice(0, 19).replace('T', ' ')
  }
}

export type Janelas = {
  /** O dia que a conferência olha: ontem, no fuso da conta. */
  ontem: string
  /** Os 7 dias que terminam ontem. */
  semana: { de: string; ate: string }
  /** Do dia 1 do mês até ontem (o mínimo de 5% do Grants é mensal). A média que "ontem" enfrenta é a da semana. */
  mes: { de: string; ate: string }
  /** O começo da consulta dos dias: o que vier antes, o dia 1 do mês ou o começo da semana. */
  desde: string
  /** As últimas 24 h, para as mudanças na conta. */
  mudancas: { de: string; ate: string }
}

/** As janelas de uma conferência feita em `agora`, no fuso da conta. No dia 1, "o mês" é o mês que acabou ontem. */
export function janelasDaConferencia(agora: Date, fuso: string): Janelas {
  const hoje = dataNoFuso(agora, fuso)
  const ontem = somarDias(hoje, -1)
  const semana = { de: somarDias(ontem, -6), ate: ontem }
  const mes = { de: `${ontem.slice(0, 8)}01`, ate: ontem }
  return {
    ontem, semana, mes,
    desde: mes.de < semana.de ? mes.de : semana.de,
    mudancas: { de: dataHoraNoFuso(new Date(agora.getTime() - DIA_MS), fuso), ate: dataHoraNoFuso(agora, fuso) },
  }
}

// ------------------------------------------------------------------ as consultas (GAQL)

export function consultasDaConferencia(j: Janelas) {
  const entre = (de: string, ate: string) => `segments.date BETWEEN '${de}' AND '${ate}'`
  return {
    dias: `SELECT segments.date, metrics.impressions, metrics.clicks, metrics.cost_micros, metrics.conversions FROM customer WHERE ${entre(j.desde, j.ontem)}`,
    palavras: 'SELECT campaign.name, ad_group.name, ad_group.id, ad_group_criterion.criterion_id, ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, metrics.impressions, metrics.clicks'
      + ` FROM keyword_view WHERE ${entre(j.semana.de, j.semana.ate)} AND campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND ad_group_criterion.status = 'ENABLED'`
      + ` AND metrics.impressions >= ${IMPRESSOES_MINIMAS_DA_PALAVRA} ORDER BY metrics.impressions DESC LIMIT 200`,
    buscas: 'SELECT search_term_view.search_term, campaign.name, metrics.cost_micros, metrics.clicks, metrics.conversions'
      + ` FROM search_term_view WHERE ${entre(j.semana.de, j.semana.ate)} AND metrics.conversions = 0 AND metrics.cost_micros > 0 ORDER BY metrics.cost_micros DESC LIMIT ${MAXIMO_NA_LISTA}`,
    anuncios: 'SELECT campaign.name, ad_group.name, ad_group_ad.ad.id, ad_group_ad.policy_summary.approval_status, ad_group_ad.policy_summary.policy_topic_entries'
      + " FROM ad_group_ad WHERE campaign.status = 'ENABLED' AND ad_group.status = 'ENABLED' AND ad_group_ad.status = 'ENABLED'"
      + " AND ad_group_ad.policy_summary.approval_status IN ('DISAPPROVED', 'APPROVED_LIMITED', 'AREA_OF_INTEREST_ONLY') LIMIT 50",
    mudancas: 'SELECT change_event.change_date_time, change_event.user_email, change_event.client_type, change_event.change_resource_type, change_event.resource_change_operation, campaign.name'
      + ` FROM change_event WHERE change_event.change_date_time >= '${j.mudancas.de}' AND change_event.change_date_time <= '${j.mudancas.ate}'`
      + ' ORDER BY change_event.change_date_time DESC LIMIT 200',
  }
}

// ------------------------------------------------------------------ a leitura das respostas

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {})
const num = (v: unknown): number => { const n = Number(v ?? 0); return Number.isFinite(n) ? n : 0 }
const txt = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v))
/** As linhas de uma resposta de googleAds:search (`results`). */
export const linhasDa = (resposta: unknown): Obj[] => { const r = obj(resposta).results; return Array.isArray(r) ? r.map(obj) : [] }

export type Dia = { data: string; impressoes: number; cliques: number; custo: number; conversoes: number }
export const lerDias = (resposta: unknown): Dia[] => linhasDa(resposta).map((l) => {
  const m = obj(l.metrics)
  return { data: txt(obj(l.segments).date), impressoes: num(m.impressions), cliques: num(m.clicks), custo: num(m.costMicros) / 1e6, conversoes: num(m.conversions) }
}).filter((d) => d.data)

export type Palavra = { campanha: string; grupo: string; grupoId: string; palavraId: string; palavra: string; correspondencia: string; impressoes: number; cliques: number }
export const lerPalavras = (resposta: unknown): Palavra[] => linhasDa(resposta).map((l) => {
  const c = obj(l.adGroupCriterion); const m = obj(l.metrics)
  return {
    campanha: txt(obj(l.campaign).name), grupo: txt(obj(l.adGroup).name), grupoId: txt(obj(l.adGroup).id), palavraId: txt(c.criterionId),
    palavra: txt(obj(c.keyword).text), correspondencia: txt(obj(c.keyword).matchType), impressoes: num(m.impressions), cliques: num(m.clicks),
  }
})

export type Busca = { busca: string; campanha: string; custo: number; cliques: number }
export const lerBuscas = (resposta: unknown): Busca[] => linhasDa(resposta).map((l) => {
  const m = obj(l.metrics)
  return { busca: txt(obj(l.searchTermView).searchTerm), campanha: txt(obj(l.campaign).name), custo: num(m.costMicros) / 1e6, cliques: num(m.clicks) }
})

export type AnuncioBarrado = { campanha: string; grupo: string; anuncioId: string; situacao: string; motivos: string[] }
export const lerAnuncios = (resposta: unknown): AnuncioBarrado[] => linhasDa(resposta).map((l) => {
  const a = obj(l.adGroupAd); const p = obj(a.policySummary)
  const entradas = Array.isArray(p.policyTopicEntries) ? p.policyTopicEntries.map(obj) : []
  return {
    campanha: txt(obj(l.campaign).name), grupo: txt(obj(l.adGroup).name), anuncioId: txt(obj(a.ad).id),
    situacao: txt(p.approvalStatus), motivos: [...new Set(entradas.map((e) => txt(e.topic)).filter(Boolean))],
  }
})

export type Mudanca = { quando: string; quem: string; origem: string; recurso: string; operacao: string; campanha: string }
export const lerMudancas = (resposta: unknown): Mudanca[] => linhasDa(resposta).map((l) => {
  const c = obj(l.changeEvent)
  return {
    quando: txt(c.changeDateTime), quem: txt(c.userEmail), origem: txt(c.clientType), recurso: txt(c.changeResourceType),
    operacao: txt(c.resourceChangeOperation), campanha: txt(obj(l.campaign).name),
  }
})

// ------------------------------------------------------------------ a conferência

export type Taxa = { impressoes: number; cliques: number; ctr: number | null }
const taxa = (impressoes: number, cliques: number): Taxa => ({ impressoes, cliques, ctr: impressoes > 0 ? cliques / impressoes : null })
const somar = (dias: Dia[]) => dias.reduce((s, d) => ({ impressoes: s.impressoes + d.impressoes, cliques: s.cliques + d.cliques, custo: s.custo + d.custo, conversoes: s.conversoes + d.conversoes }),
  { impressoes: 0, cliques: 0, custo: 0, conversoes: 0 })

export type PalavraFraca = Palavra & { ctr: number; /** Pontos percentuais que a taxa da semana ganharia sem ela. */ ganho: number }
export type GrupoDeMudancas = { quem: string; quantas: number; campanhas: string[]; ultima: string }

export type Conferencia = {
  ok: true
  conta: string
  fuso: string
  geradaEm: string
  ontem: string
  ctr: { ontem: Taxa; semana: Taxa; mes: Taxa }
  ontemContraMedia: {
    custo: number; cliques: number; conversoes: number
    mediaCusto: number; mediaCliques: number; mediaConversoes: number
  }
  palavrasFracas: PalavraFraca[]
  /** A taxa da semana se as palavras fracas listadas estivessem pausadas. */
  semanaSemAsFracas: number | null
  buscasCaras: Busca[]
  anunciosBarrados: AnuncioBarrado[]
  mudancas: GrupoDeMudancas[]
  totalDeMudancas: number
  situacao: 'tudo_certo' | 'atencao'
  motivos: string[]
  sugestao: string | null
}

export type FalhaDaConferencia = { ok: false; conta: string | null; geradaEm: string; erro: string }

export const porcento = (v: number | null | undefined, casas = 1) => (v == null ? '—' : `${(v * 100).toFixed(casas).replace('.', ',')}%`)
export const dolares = (v: number) => `US$ ${v.toFixed(2).replace('.', ',')}`

const ORIGEM: Record<string, string> = {
  GOOGLE_ADS_WEB_CLIENT: 'no painel', GOOGLE_ADS_API: 'pela API', GOOGLE_ADS_AUTOMATED_RULE: 'por regra automática', GOOGLE_ADS_SCRIPTS: 'por script',
  GOOGLE_ADS_BULK_UPLOAD: 'por planilha', GOOGLE_ADS_EDITOR: 'pelo Editor', GOOGLE_ADS_MOBILE_APP: 'pelo aplicativo', GOOGLE_ADS_RECOMMENDATIONS: 'por recomendação aplicada',
  SEARCH_ADS_360_SYNC: 'pelo SA360', INTERNAL_TOOL: 'pelo próprio Google',
}

/** Agrupa as mudanças por quem as fez: "fulano@ — 12 mudanças pela API, em Kit, El Niño". */
export function agruparMudancas(lista: Mudanca[]): GrupoDeMudancas[] {
  const grupos = new Map<string, GrupoDeMudancas>()
  for (const m of lista) {
    const quem = `${m.quem || 'Google'}${ORIGEM[m.origem] ? ` (${ORIGEM[m.origem]})` : ''}`
    const g = grupos.get(quem) ?? { quem, quantas: 0, campanhas: [], ultima: m.quando }
    g.quantas += 1
    if (m.campanha && !g.campanhas.includes(m.campanha)) g.campanhas.push(m.campanha)
    if (m.quando > g.ultima) g.ultima = m.quando
    grupos.set(quem, g)
  }
  return [...grupos.values()].sort((a, b) => b.quantas - a.quantas)
}

const MOTIVO_DO_ANUNCIO: Record<string, string> = { DISAPPROVED: 'reprovado', APPROVED_LIMITED: 'aprovado com limitação', AREA_OF_INTEREST_ONLY: 'só na área de interesse' }
export const situacaoDoAnuncio = (s: string) => MOTIVO_DO_ANUNCIO[s] ?? s.toLowerCase()

/** Monta a conferência a partir das respostas já lidas. Pura: o servidor só busca e chama esta função. */
export function montarConferencia(p: {
  conta: string; fuso: string; agora: Date; janelas: Janelas
  dias: Dia[]; palavras: Palavra[]; buscas: Busca[]; anuncios: AnuncioBarrado[]; mudancas: Mudanca[]
}): Conferencia {
  const { janelas: j } = p
  const ontem = somar(p.dias.filter((d) => d.data === j.ontem))
  const semana = somar(p.dias.filter((d) => d.data >= j.semana.de && d.data <= j.semana.ate))
  const mes = somar(p.dias.filter((d) => d.data >= j.mes.de && d.data <= j.mes.ate))
  const media = (v: number) => v / 7

  const ctrSemana = taxa(semana.impressoes, semana.cliques)
  const fracas: PalavraFraca[] = p.palavras
    .filter((w) => w.impressoes >= IMPRESSOES_MINIMAS_DA_PALAVRA && w.cliques / w.impressoes < CTR_PALAVRA_FRACA)
    .map((w) => {
      const resto = taxa(semana.impressoes - w.impressoes, semana.cliques - w.cliques)
      return { ...w, ctr: w.cliques / w.impressoes, ganho: resto.ctr != null && ctrSemana.ctr != null ? resto.ctr - ctrSemana.ctr : 0 }
    })
    .sort((a, b) => b.ganho - a.ganho)
    .slice(0, MAXIMO_NA_LISTA)
  const semFracas = fracas.length
    ? taxa(semana.impressoes - fracas.reduce((s, w) => s + w.impressoes, 0), semana.cliques - fracas.reduce((s, w) => s + w.cliques, 0)).ctr
    : null

  const reprovados = p.anuncios.filter((a) => a.situacao === 'DISAPPROVED')
  const motivos: string[] = []
  const ctrOntem = taxa(ontem.impressoes, ontem.cliques)
  const ctrMes = taxa(mes.impressoes, mes.cliques)
  if (ctrOntem.ctr != null && ctrOntem.ctr < CTR_MINIMO) motivos.push(`A taxa de cliques de ontem ficou em ${porcento(ctrOntem.ctr)}, abaixo dos 5% do Grants.`)
  if (ctrMes.ctr != null && ctrMes.ctr < CTR_MINIMO) motivos.push(`O mês está em ${porcento(ctrMes.ctr)}: precisa fechar acima de 5%.`)
  if (reprovados.length) motivos.push(`${reprovados.length === 1 ? 'Um anúncio ligado está reprovado' : `${reprovados.length} anúncios ligados estão reprovados`}.`)
  if (media(semana.custo) > 0 && ontem.custo > GASTO_ACIMA_DA_MEDIA * media(semana.custo)) motivos.push(`Ontem gastou ${dolares(ontem.custo)}, bem acima da média de ${dolares(media(semana.custo))} por dia.`)
  if (media(semana.cliques) >= 10 && ontem.cliques < CLIQUES_ABAIXO_DA_MEDIA * media(semana.cliques)) motivos.push(`Ontem teve ${ontem.cliques} cliques, menos da metade da média (${Math.round(media(semana.cliques))} por dia).`)
  if (!semana.impressoes) motivos.push('A conta não teve nenhuma impressão nos últimos 7 dias.')

  const abaixo = (ctrOntem.ctr != null && ctrOntem.ctr < CTR_MINIMO) || (ctrMes.ctr != null && ctrMes.ctr < CTR_MINIMO) || (ctrSemana.ctr != null && ctrSemana.ctr < CTR_MINIMO)
  let sugestao: string | null = null
  if (abaixo && fracas.length) {
    const nomes = fracas.slice(0, 3).map((w) => `“${w.palavra}” (${porcento(w.ctr)})`).join(', ')
    const sem3 = taxa(semana.impressoes - fracas.slice(0, 3).reduce((s, w) => s + w.impressoes, 0), semana.cliques - fracas.slice(0, 3).reduce((s, w) => s + w.cliques, 0)).ctr
    sugestao = `Pausar ${nomes} no painel do Google Ads: sem ${fracas.length > 1 ? 'elas' : 'ela'}, a semana teria ficado em ${porcento(sem3)} em vez de ${porcento(ctrSemana.ctr)}.`
  } else if (reprovados.length) {
    const a = reprovados[0]
    sugestao = `Corrigir o anúncio reprovado em “${a.grupo}” (${a.campanha})${a.motivos.length ? `: o Google aponta ${a.motivos.join(', ')}` : ''}.`
  } else if (p.buscas.length && p.buscas[0].custo >= 5) {
    const b = p.buscas[0]
    sugestao = `Bloquear a busca “${b.busca}” como palavra negativa em ${b.campanha}: custou ${dolares(b.custo)} na semana sem nenhum resultado.`
  }

  return {
    ok: true, conta: p.conta, fuso: p.fuso, geradaEm: p.agora.toISOString(), ontem: j.ontem,
    ctr: { ontem: ctrOntem, semana: ctrSemana, mes: ctrMes },
    ontemContraMedia: {
      custo: ontem.custo, cliques: ontem.cliques, conversoes: ontem.conversoes,
      mediaCusto: media(semana.custo), mediaCliques: media(semana.cliques), mediaConversoes: media(semana.conversoes),
    },
    palavrasFracas: fracas, semanaSemAsFracas: semFracas,
    buscasCaras: p.buscas.slice(0, MAXIMO_NA_LISTA),
    anunciosBarrados: p.anuncios,
    mudancas: agruparMudancas(p.mudancas), totalDeMudancas: p.mudancas.length,
    situacao: motivos.length ? 'atencao' : 'tudo_certo', motivos, sugestao,
  }
}

/** O aviso do sino (e do e-mail/WhatsApp) de uma conferência que pede atenção. */
export function avisoDaConferencia(c: Conferencia): { titulo: string; mensagem: string } {
  return {
    titulo: 'Google Ads: precisa de atenção',
    mensagem: [c.motivos[0], c.sugestao ? `Sugestão: ${c.sugestao}` : null].filter(Boolean).join(' ').slice(0, 280),
  }
}

/** Lê do registro (activity_log.metadata) uma conferência gravada; o que não tiver a forma esperada vira null. */
export function lerConferenciaGravada(metadata: unknown): Conferencia | FalhaDaConferencia | null {
  const m = obj(metadata)
  if (m.ok === true && obj(m.ctr).semana && typeof m.ontem === 'string') return m as unknown as Conferencia
  if (m.ok === false && typeof m.erro === 'string') return m as unknown as FalhaDaConferencia
  return null
}
