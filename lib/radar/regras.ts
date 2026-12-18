/**
 * Radar CVB-RJ: as regras da tela /radar, sem banco (para conferir com `npx tsx`).
 *
 * O radar lê feeds gratuitos duas vezes por dia (skill `radar`, gravando por
 * public.radar_gravar) e separa o que achou em três faixas. A equipe decide
 * cada item; nada é publicado sozinho. A versão 1 da tela repete a página do
 * piloto (Artifact, desde 01/12/2026): mesmas faixas, filtros, avaliação do
 * Claude, story com link nosso e histórico com "expirado" depois de 3 dias.
 *
 * Mora fora de `'use client'` porque a página (servidor) e a tela (cliente)
 * usam os dois (ARQUITETURA §10.9).
 */

export type Faixa = 'agir' | 'avaliar' | 'acompanhar'
export type Origem = 'Alerta oficial' | 'Movimento' | 'Imprensa'
export type AreaDoRadar = 'RJ' | 'Petrópolis' | 'Brasil' | 'Mundo'
export type Veredito = 'usar' | 'talvez' | 'nao'
export type StatusDaDecisao = 'aprovado' | 'recusado' | 'feito'
export type StatusNoHistorico = StatusDaDecisao | 'expirado'

export const FAIXAS: { chave: Faixa; nome: string; explica: string }[] = [
  { chave: 'agir', nome: 'Agir agora', explica: 'alerta oficial ou fato que pede resposta hoje' },
  { chave: 'avaliar', nome: 'Avaliar', explica: 'até 5 itens, para decidir se viram peça' },
  { chave: 'acompanhar', nome: 'Só acompanhar', explica: 'sem ação por ora' },
]

export const ORIGENS: Origem[] = ['Alerta oficial', 'Movimento', 'Imprensa']
export const AREAS: AreaDoRadar[] = ['RJ', 'Petrópolis', 'Brasil', 'Mundo']

export const VEREDITOS: Record<Veredito, string> = { usar: 'Usar', talvez: 'Talvez', nao: 'Não usar' }

export const STATUS: Record<StatusNoHistorico, string> = {
  aprovado: 'Aprovado',
  recusado: 'Recusado',
  feito: 'Já feito',
  expirado: 'Expirado',
}

export const ehStatusDeDecisao = (v: unknown): v is StatusDaDecisao => v === 'aprovado' || v === 'recusado' || v === 'feito'

/** O mesmo formato de id que o banco aceita em radar_itens. */
export const ehIdDeItem = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9-]{1,120}$/.test(v)

/** Item sem decisão sai da lista depois de 3 dias da rodada e vira "Expirado" no histórico. Só calculado; nada é gravado. */
export const EXPIRA_MS = 3 * 24 * 60 * 60 * 1000

export type ItemDoRadar = {
  id: string
  rodada: string
  publicadoEm: string | null
  faixa: Faixa
  origem: Origem
  area: AreaDoRadar
  tema: string
  fonte: string
  titulo: string
  fato: string
  sugestao: string
  link: string
  aviso: string | null
  veredito: Veredito | null
  motivo: string | null
  linkNosso: string | null
  story: string | null
}

export type DecisaoDoRadar = { status: StatusDaDecisao; em: string; porNome: string | null }

export type RodadaDoRadar = {
  quando: string
  proxima: string | null
  lidos: number
  fontes: number
  noRadar: number
  descartados: number
  motivos: { repetidos: number; foraDoLexico: number; antigos: number; usoInterno: number }
}

export type AlertaDoRadar = {
  id: string
  fonte: string
  nivel: string
  cor: 'verde' | 'amarelo' | 'laranja' | 'vermelho' | 'cinza'
  detalhe: string
  verificadoEm: string | null
  mudouEm: string | null
  antes: string | null
}

const ms = (iso: string | null | undefined) => {
  if (!iso) return NaN
  return new Date(iso).getTime()
}

export function expirou(item: Pick<ItemDoRadar, 'rodada'>, agora: number): boolean {
  const t = ms(item.rodada)
  return Number.isFinite(t) && agora - t > EXPIRA_MS
}

export type Filtros = { origem: Origem | 'Todos'; area: AreaDoRadar | 'Todas' }
export const FILTROS_PADRAO: Filtros = { origem: 'Todos', area: 'Todas' }

/** Lê o que ficou guardado no aparelho, descartando o que não existe mais. */
export function lerFiltros(guardado: unknown): Filtros {
  const g = (guardado && typeof guardado === 'object' ? guardado : {}) as Record<string, unknown>
  return {
    origem: ORIGENS.includes(g.origem as Origem) ? (g.origem as Origem) : 'Todos',
    area: AREAS.includes(g.area as AreaDoRadar) ? (g.area as AreaDoRadar) : 'Todas',
  }
}

export type LinhaDoHistorico = { item: ItemDoRadar; status: StatusNoHistorico; quando: string | null; porNome: string | null; decidido: boolean }

/**
 * Separa o que ainda espera decisão do que já foi para o histórico.
 * Pendentes vêm da mais nova para a mais antiga; o histórico, pela hora da
 * decisão (ou da expiração), também do mais novo para o mais antigo.
 */
export function separar(itens: ItemDoRadar[], decisoes: Record<string, DecisaoDoRadar>, agora: number) {
  const pendentes: ItemDoRadar[] = []
  const historico: LinhaDoHistorico[] = []
  for (const item of itens) {
    const d = decisoes[item.id]
    if (d) historico.push({ item, status: d.status, quando: d.em, porNome: d.porNome, decidido: true })
    else if (expirou(item, agora)) historico.push({ item, status: 'expirado', quando: new Date(ms(item.rodada) + EXPIRA_MS).toISOString(), porNome: null, decidido: false })
    else pendentes.push(item)
  }
  const porData = (a: string | null, b: string | null) => (ms(b) || 0) - (ms(a) || 0)
  pendentes.sort((a, b) => porData(a.rodada, b.rodada))
  historico.sort((a, b) => porData(a.quando, b.quando))
  return { pendentes, historico }
}

export function filtrar(itens: ItemDoRadar[], f: Filtros): ItemDoRadar[] {
  return itens.filter((i) => (f.origem === 'Todos' || i.origem === f.origem) && (f.area === 'Todas' || i.area === f.area))
}

// ---------------------------------------------------------------- story e link nosso

/** Só páginas do site institucional (o banco já confere; a tela confere de novo). */
const SITE = /^https:\/\/(www\.)?cruzvermelhariodejaneiro\.org\//

export const UTM = {
  stories: 'utm_source=instagram&utm_medium=stories&utm_campaign=radar',
  x: 'utm_source=x&utm_medium=social&utm_campaign=radar',
} as const

export function comUtm(url: string, canal: keyof typeof UTM): string {
  // A UTM vai antes da âncora: o que vem depois do # não chega ao site, e a visita não seria contada.
  const [base, ...ancora] = url.split('#')
  return base + (base.includes('?') ? '&' : '?') + UTM[canal] + (ancora.length ? `#${ancora.join('#')}` : '')
}

/**
 * O quadro do story (teste de 11 a 24/12/2026) só aparece com o texto e uma
 * página nossa: link de story para site de outro não traz visita para nós.
 */
export function storyDoItem(item: Pick<ItemDoRadar, 'story' | 'linkNosso'>) {
  const url = item.linkNosso && SITE.test(item.linkNosso) ? item.linkNosso : null
  if (!url || !item.story?.trim()) return null
  return { texto: item.story, pagina: url, stories: comUtm(url, 'stories'), x: comUtm(url, 'x') }
}

export const linkSeguro = (u: string | null | undefined) => (typeof u === 'string' && u.startsWith('https://') ? u : null)

// ---------------------------------------------------------------- datas (sempre no horário de Brasília)

const FUSO = 'America/Sao_Paulo'

const data = (iso: string | null | undefined) => {
  const t = ms(iso)
  return Number.isFinite(t) ? new Date(t) : null
}

export function hora(iso: string | null | undefined): string {
  const d = data(iso)
  return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO }).replace(':', 'h') : ''
}

export function diaEHora(iso: string | null | undefined): string {
  const d = data(iso)
  return d ? `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })} ${hora(iso)}` : ''
}

export function diaDaSemana(iso: string | null | undefined): string {
  const d = data(iso)
  return d ? d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: FUSO }) : ''
}

/** "Rodada das 07h30 · quarta-feira, 17/12 · próxima às 16h00 de quarta-feira" */
export function linhaDaRodada(r: Pick<RodadaDoRadar, 'quando' | 'proxima'> | null): string {
  if (!r) return 'Nenhuma rodada registrada ainda.'
  const base = `Rodada das ${hora(r.quando)} · ${diaDaSemana(r.quando)}`
  return r.proxima ? `${base} · próxima às ${hora(r.proxima)} de ${diaDaSemana(r.proxima).split(',')[0]}` : base
}

export function motivosDoDescarte(m: RodadaDoRadar['motivos']): string[] {
  return ([
    [m.repetidos, 'repetidos de rodadas anteriores'],
    [m.foraDoLexico, 'fora do léxico'],
    [m.antigos, 'com mais de 48 h'],
    [m.usoInterno, 'de fonte só de uso interno'],
  ] as [number, string][]).filter(([n]) => n > 0).map(([n, t]) => `${n} ${t}`)
}
