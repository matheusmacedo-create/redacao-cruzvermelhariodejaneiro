/**
 * Inscrições por dia: a série do gráfico diário da Newsletter (29/11/2026).
 *
 * O gráfico por mês diz se a lista cresce; o por dia diz se o que mudou ontem (um anúncio, uma caixa nova no site)
 * trouxe gente. O dia é o de Brasília, e não o do relógio do servidor (UTC): uma inscrição das 22h de sábado é de
 * sábado para quem lê a tela, e em UTC cairia no domingo.
 *
 * Dias sem inscrição continuam na série: o buraco informa. Módulo puro, conferido em
 * scripts/conferir-newsletter-crescimento.ts.
 */

export type Dia = {
  /** AAAA-MM-DD, no fuso de Brasília. */
  chave: string
  /** "29/11". */
  rotulo: string
  quantos: number
  /** Dos que entraram no dia, quantos deixaram o WhatsApp. */
  comWhatsapp: number
}

const FUSO = 'America/Sao_Paulo'
const formato = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO })

/** O dia de Brasília de um instante, em AAAA-MM-DD. */
export function diaDeBrasilia(instante: Date | string): string | null {
  const d = new Date(instante)
  return Number.isNaN(d.getTime()) ? null : formato.format(d)
}

/** De quando em diante a consulta precisa trazer as inscrições para a série de `dias` dias: com dois dias de folga, por causa do fuso. */
export function inicioDaSerie(dias = 30, agora: Date = new Date()): string {
  return new Date(agora.getTime() - (dias + 2) * 86_400_000).toISOString()
}

/** Os últimos `dias` dias até hoje (inclusive), do mais antigo ao mais novo, com as inscrições de cada um. */
export function inscricoesPorDia(
  linhas: readonly { created_at: string; temWhatsapp?: boolean }[],
  agora: Date = new Date(),
  dias = 30,
): Dia[] {
  const hoje = diaDeBrasilia(agora) ?? '1970-01-01'
  // Meio-dia UTC do dia de Brasília: somar ou tirar dias inteiros daqui nunca muda de data por causa do fuso.
  const base = new Date(`${hoje}T12:00:00Z`).getTime()
  const serie: Dia[] = Array.from({ length: dias }, (_, i) => {
    const chave = new Date(base - (dias - 1 - i) * 86_400_000).toISOString().slice(0, 10)
    return { chave, rotulo: `${chave.slice(8, 10)}/${chave.slice(5, 7)}`, quantos: 0, comWhatsapp: 0 }
  })
  const porChave = new Map(serie.map((d) => [d.chave, d]))
  for (const l of linhas) {
    const dia = porChave.get(diaDeBrasilia(l.created_at) ?? '')
    if (!dia) continue
    dia.quantos++
    if (l.temWhatsapp) dia.comWhatsapp++
  }
  return serie
}

/** Os números que a tela escreve acima do gráfico: hoje, ontem, os últimos 7 dias e os 7 anteriores. */
export function resumoDosDias(serie: readonly Dia[]): { hoje: number; ontem: number; seteDias: number; seteAnteriores: number } {
  const soma = (trecho: readonly Dia[]) => trecho.reduce((s, d) => s + d.quantos, 0)
  const n = serie.length
  return {
    hoje: serie[n - 1]?.quantos ?? 0,
    ontem: serie[n - 2]?.quantos ?? 0,
    seteDias: soma(serie.slice(-7)),
    seteAnteriores: soma(serie.slice(-14, -7)),
  }
}

/**
 * De onde vieram as inscrições de cada dia (30/11/2026): o número que se compara com o Google Ads.
 *
 * A caixa manda a origem da visita só com "sim" para estatística no aviso de cookies
 * (lib/newsletter/origem-da-visita.ts). Por isso cada dia se divide em: quem aceitou a medição (e, destes, quem veio
 * de anúncio do Google ou da Meta), quem não aceitou, e as linhas que não informam (inscrições anteriores à mudança,
 * manuais, importadas ou de página antiga em cache). "Anúncio do Google" é o que a conversão "Cadastro no site" do
 * Google Ads deve mostrar, com as diferenças de dia e fuso que a tela explica.
 */
export type OrigemDoDia = {
  chave: string
  rotulo: string
  quantos: number
  comMedicao: number
  semMedicao: number
  semInformacao: number
  anuncioGoogle: number
  anuncioMeta: number
}

export function origemPorDia(
  linhas: readonly { created_at: string; medicao_aceita?: boolean | null; visita_anuncio?: string | null }[],
  agora: Date = new Date(),
  dias = 7,
): OrigemDoDia[] {
  const serie: OrigemDoDia[] = inscricoesPorDia([], agora, dias).map((d) => ({
    chave: d.chave, rotulo: d.rotulo, quantos: 0, comMedicao: 0, semMedicao: 0, semInformacao: 0, anuncioGoogle: 0, anuncioMeta: 0,
  }))
  const porChave = new Map(serie.map((d) => [d.chave, d]))
  for (const l of linhas) {
    const dia = porChave.get(diaDeBrasilia(l.created_at) ?? '')
    if (!dia) continue
    dia.quantos++
    if (l.medicao_aceita === true) {
      dia.comMedicao++
      if (l.visita_anuncio === 'google') dia.anuncioGoogle++
      else if (l.visita_anuncio === 'meta') dia.anuncioMeta++
    } else if (l.medicao_aceita === false) dia.semMedicao++
    else dia.semInformacao++
  }
  return serie
}

/** Se algum dia da série já tem a origem informada: antes da primeira inscrição com a mudança, a tela não mostra nada. */
export function temOrigemInformada(serie: readonly OrigemDoDia[]): boolean {
  return serie.some((d) => d.comMedicao + d.semMedicao > 0)
}
