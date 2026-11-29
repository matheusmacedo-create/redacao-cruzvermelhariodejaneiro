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
