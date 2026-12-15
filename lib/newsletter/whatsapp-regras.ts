import { normalizar, type Interativo } from '@/lib/whatsapp/regras'

/**
 * O número de WhatsApp só da newsletter (lib/newsletter/whatsapp.ts), sem banco nem rede: o que a pessoa pediu, em
 * quais formas o número dela pode estar gravado na lista e o que o número responde.
 *
 * Por enquanto o número só responde a quem escreve (dentro da janela de 24 h, sem modelo aprovado): apresenta a
 * newsletter, atende o SAIR e o "continuar recebendo". Os envios da esteira pelo WhatsApp são uma etapa seguinte.
 */

/** O que a tela mostra do número: qual é, o nome que aparece para quem recebe e se o recebimento está ligado. */
export type WhatsappDaNewsletter = {
  numero: string | null
  nome: string | null
  recebimento: 'ligado' | 'desligado' | 'outro_endereco' | 'desconhecido'
} | null

/** As frases que valem como pedido de saída (depois de normalizar: sem acento, pontuação nem maiúscula). */
const FRASES_DE_SAIDA = [
  'sair', 'parar', 'pare', 'parem', 'cancelar', 'descadastrar', 'remover', 'stop', 'chega',
  'quero sair', 'me tire', 'me tira', 'me remova', 'me remove',
  'nao quero', 'nao quero mais', 'nao quero receber', 'nao quero mais receber',
]

/** Palavras de cortesia, que não mudam o pedido ("SAIR, por favor", "Não quero mais, obrigada"). */
const CORTESIA = new Set(['por', 'favor', 'pf', 'pfv', 'pfvr', 'obrigado', 'obrigada', 'obg', 'grato', 'grata', 'valeu', 'ok', 'agora', 'ja'])

/** O que pode vir depois da frase de saída sem mudar o assunto ("sair da lista", "parar de receber mensagens"). */
const DO_ASSUNTO = new Set([
  'da', 'de', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'me', 'mais', 'nada', 'tudo', 'isso', 'disso', 'aqui', 'por',
  'esta', 'essa', 'desta', 'dessa', 'deste', 'desse', 'lista', 'newsletter', 'news', 'whatsapp', 'zap', 'numero',
  'mensagem', 'mensagens', 'receber', 'recebendo', 'mandar', 'enviar',
  // Do botão "Continuar recebendo": "Não quero continuar recebendo" é saída.
  'continuar',
])

/**
 * A mensagem pede para sair? Tirada a cortesia, ela tem de ser uma frase de saída, sozinha ou seguida só de palavras
 * do próprio assunto: "SAIR!", "Sair da lista, por favor", "Não quero mais, obrigada", "parem de me mandar mensagem".
 * Qualquer outra palavra muda o assunto: "Parar de chover agora?" e "Como faço para sair de casa na enchente?" não
 * tiram ninguém da lista.
 */
export function pedeParaSair(texto: string): boolean {
  const palavras = normalizar(String(texto ?? '')).split(' ').filter((p) => p && !CORTESIA.has(p))
  if (!palavras.length) return false
  const t = palavras.join(' ')
  return FRASES_DE_SAIDA.some((frase) => t === frase
    || (t.startsWith(`${frase} `) && t.slice(frase.length + 1).split(' ').every((p) => DO_ASSUNTO.has(p))))
}

/** As frases que valem como "quero continuar recebendo" (o botão manda o id `continuar`). */
const FRASES_DE_CONTINUAR = new Set([
  'continuar', 'continuar recebendo', 'quero continuar', 'quero continuar recebendo', 'pode continuar', 'pode continuar mandando',
])

/** A pessoa pediu para continuar recebendo? O toque no botão ou a frase digitada, sozinha ou com cortesia. */
export function pedeParaContinuar(texto: string): boolean {
  const t = normalizar(String(texto ?? '')).split(' ').filter((p) => p && !CORTESIA.has(p)).join(' ')
  return FRASES_DE_CONTINUAR.has(t)
}

/**
 * Os botões que vão junto da apresentação, só para quem está na lista com este número: o toque é o lead dizendo
 * se quer ou não as mensagens, e fica gravado (comando `newsletter_continuar` ou `newsletter_sair`). O id de cada um
 * é a frase que o número já entende digitada; quem não está na lista recebe a apresentação sem botões, porque
 * "Continuar recebendo" seria prometer o que não acontece.
 */
export const BOTOES_DA_NEWSLETTER: Interativo = {
  tipo: 'botoes',
  botoes: [{ id: 'continuar', titulo: 'Continuar recebendo' }, { id: 'sair', titulo: 'Parar de receber' }],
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

/** O que o número responde. Sempre dentro da janela de 24 h: quem recebe acabou de escrever. */
export const FALAS_DA_NEWSLETTER = {
  apresentacao: [
    'Olá! Este é o WhatsApp da newsletter da Cruz Vermelha Brasileira Rio de Janeiro.',
    'Salve este número nos seus contatos para reconhecer as nossas mensagens.',
    'Para não receber mais por aqui, responda SAIR.',
  ].join('\n\n'),
  saiu: [
    'Pronto: este número não recebe mais a newsletter da Cruz Vermelha Brasileira Rio de Janeiro pelo WhatsApp.',
    'Se você também recebe por e-mail, ele continua. Para sair do e-mail, use o link no fim de qualquer mensagem.',
  ].join('\n\n'),
  continua: [
    'Combinado: você continua recebendo a newsletter da Cruz Vermelha Brasileira Rio de Janeiro por aqui.',
    'Para parar quando quiser, responda SAIR.',
  ].join('\n\n'),
  indisponivel: 'Não consegui concluir agora. Tente de novo em alguns minutos, respondendo SAIR.',
} as const
