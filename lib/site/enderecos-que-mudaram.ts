/**
 * Endereços oficiais que mudaram de lugar (01/12/2026).
 *
 * Fontes oficiais citadas nas matérias às vezes mudam de endereço e o antigo passa a dar 404. Regravar cada matéria
 * para trocar o link não se sustenta (o do SAMU estava em 19), e o texto pode voltar a citar o endereço velho. Aqui a
 * troca é feita na hora de montar a página: o banco não muda, e regerar as páginas das notícias conserta as antigas.
 *
 * Só entra endereço conferido nos dois lados: o antigo respondendo 404 e o novo dizendo o que as matérias afirmam.
 *
 * Módulo puro. Conferido em scripts/conferir-links-de-assunto.ts.
 */
import type { ContentBlock, InlineToken } from '@/lib/content-blocks'

/** Antigo → novo, sem a barra do fim e sem consulta nem âncora (as duas são ignoradas na comparação). */
export const ENDERECOS_QUE_MUDARAM: Readonly<Record<string, string>> = {
  // Conferido em 01/12/2026: o antigo dá 404; o novo diz que o SAMU 192 é gratuito, funciona 24 horas e lista quando ligar.
  'https://www.gov.br/saude/pt-br/assuntos/saude-de-a-a-z/s/samu-192': 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192',
  // Conferido em 01/12/2026: o antigo dá 404; o novo reúne os 13 guias do MDR (de alagamentos a vendavais).
  'https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/informacoes-uteis/saiba-como-agir': 'https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/saiba-como-agir',
}

const chave = (href: string) => href.trim().replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/^http:\/\//i, 'https://')

/** O endereço novo, quando o link aponta para um endereço que mudou; senão, o mesmo href. */
export function enderecoAtual(href: string): string {
  return ENDERECOS_QUE_MUDARAM[chave(href)] ?? href
}

function trocarNosTrechos(tokens: InlineToken[]): InlineToken[] {
  return tokens.map((t) => {
    if (t.type === 'text') return t
    if (t.type === 'link') return { ...t, href: enderecoAtual(t.href), children: trocarNosTrechos(t.children) }
    return { ...t, children: trocarNosTrechos(t.children) }
  })
}

/** Os blocos com os links para endereços que mudaram já trocados. Devolve blocos novos (os recebidos não mudam). */
export function trocarEnderecosQueMudaram(blocos: ContentBlock[]): ContentBlock[] {
  return blocos.map((b) => {
    if (b.type === 'text' || b.type === 'heading' || b.type === 'quote') return { ...b, inline: trocarNosTrechos(b.inline) }
    if (b.type === 'list') return { ...b, items: b.items.map(trocarNosTrechos) }
    return b
  })
}
