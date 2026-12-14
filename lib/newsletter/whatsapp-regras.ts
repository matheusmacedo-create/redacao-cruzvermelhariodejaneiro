import { normalizar } from '@/lib/whatsapp/regras'

/**
 * O número de WhatsApp só da newsletter (lib/newsletter/whatsapp.ts), sem banco nem rede: o que a pessoa pediu, em
 * quais formas o número dela pode estar gravado na lista e o que o número responde.
 *
 * Por enquanto o número só responde a quem escreve (dentro da janela de 24 h, sem modelo aprovado): apresenta a
 * newsletter e atende o SAIR. Os envios da esteira pelo WhatsApp são uma etapa seguinte.
 */

/** O que a tela mostra do número: qual é, o nome que aparece para quem recebe e se o recebimento está ligado. */
export type WhatsappDaNewsletter = {
  numero: string | null
  nome: string | null
  recebimento: 'ligado' | 'desligado' | 'outro_endereco' | 'desconhecido'
} | null

/** As frases inteiras que valem como pedido de saída (depois de normalizar: sem acento, pontuação nem maiúscula). */
const FRASES_DE_SAIDA = new Set([
  'sair', 'parar', 'pare', 'cancelar', 'descadastrar', 'remover', 'stop', 'chega',
  'quero sair', 'sair da lista', 'me tire da lista', 'me tira da lista', 'me tire', 'me tira',
  'nao quero', 'nao quero mais', 'nao quero receber', 'nao quero mais receber', 'parar de receber',
])

/**
 * A mensagem pede para sair? Só a frase curta e inteira, ou uma palavra de saída no começo de uma mensagem de até 4
 * palavras ("SAIR por favor", "parar, obrigado"). "Como faço para sair de casa na enchente?" não é pedido de saída.
 */
export function pedeParaSair(texto: string): boolean {
  const t = normalizar(texto)
  if (!t) return false
  if (FRASES_DE_SAIDA.has(t)) return true
  const palavras = t.split(' ')
  return palavras.length <= 4 && ['sair', 'parar', 'pare', 'cancelar', 'descadastrar', 'stop'].includes(palavras[0])
}

/**
 * As formas em que o número de quem escreveu pode estar na lista. A lista grava 55 + DDD + 9 + 8 dígitos; a Meta às
 * vezes entrega o número do Brasil sem o 9 da frente. Devolve só formas válidas, sem repetir.
 */
export function numerosDoInscrito(numero: string): string[] {
  const d = String(numero ?? '').replace(/\D/g, '')
  const formas = new Set<string>()
  const sem9 = /^55(\d{2})(\d{8})$/.exec(d)
  if (sem9) formas.add(`55${sem9[1]}9${sem9[2]}`)
  if (/^55[1-9][1-9]9\d{8}$/.test(d)) formas.add(d)
  return [...formas]
}

const SITE = 'https://cruzvermelhariodejaneiro.org'

/** O que o número responde. Sempre dentro da janela de 24 h: quem recebe acabou de escrever. */
export const FALAS_DA_NEWSLETTER = {
  apresentacao: [
    'Olá! Este é o WhatsApp da newsletter da Cruz Vermelha Brasileira Rio de Janeiro.',
    'Por aqui chegam guias de prevenção e primeiros socorros e as campanhas da filial, no máximo 2 mensagens por mês.',
    'Para não receber mais por aqui, responda SAIR.',
    `Para falar com a equipe, use o chat do site: ${SITE}`,
  ].join('\n\n'),
  saiu: [
    'Pronto: este número não recebe mais a newsletter da Cruz Vermelha Brasileira Rio de Janeiro pelo WhatsApp.',
    'Se você também recebe por e-mail, ele continua. Para sair do e-mail, use o link no fim de qualquer mensagem.',
  ].join('\n\n'),
  indisponivel: 'Não consegui concluir agora. Tente de novo em alguns minutos, respondendo SAIR.',
} as const
