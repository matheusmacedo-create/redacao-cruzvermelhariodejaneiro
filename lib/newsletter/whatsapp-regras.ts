import { normalizar, type Interativo } from '@/lib/whatsapp/regras'

/**
 * O número de WhatsApp só da newsletter (lib/newsletter/whatsapp.ts), sem banco nem rede: o que a pessoa pediu, em
 * quais formas o número dela pode estar gravado na lista e o que o número responde.
 *
 * Por enquanto o número só responde a quem escreve (dentro da janela de 24 h, sem modelo aprovado): para quem está
 * na lista, a apresentação com "Continuar recebendo" e "Parar de receber"; para quem não está, o convite com a
 * autorização e o botão "Quero receber", que inscreve só com o número (15/12/2026). Atende o SAIR de todo mundo. Os
 * envios da esteira pelo WhatsApp são uma etapa seguinte.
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
 * O convite para quem escreve e ainda não está na lista (15/12/2026). O texto é a autorização: o toque em "Quero
 * receber" aceita exatamente o que está escrito nele, e é esse texto que fica gravado na inscrição
 * (`whatsapp_consentimento_texto`). Por isso cada versão tem o seu id de botão: mudou o texto, entra uma versão nova
 * com outro id, e a antiga fica aqui, porque a mensagem antiga continua na conversa e o toque nela grava o texto que
 * a pessoa leu. Mudou o que o convite promete, muda a Política de Privacidade do site (seção "Newsletter").
 */
export const CONVITES_DA_NEWSLETTER: Readonly<Record<string, string>> = {
  'quero-receber-1': [
    'Olá! Este é o WhatsApp da newsletter da Cruz Vermelha Brasileira Rio de Janeiro.',
    'Por aqui mandamos dicas de primeiros socorros e prevenção, notícias da instituição e convites para cursos, campanhas e doações.',
    'Ao tocar em “Quero receber”, você autoriza esses envios para este número. Para parar quando quiser, responda SAIR. Como cuidamos dos seus dados: https://cruzvermelhariodejaneiro.org/privacidade/',
  ].join('\n\n'),
}

/** A versão do convite que sai hoje. */
export const CONVITE_ATUAL = 'quero-receber-1'

/** Os botões do convite: o id de "Quero receber" é a versão do texto; "Agora não" só responde e fica gravado. */
export const BOTOES_DO_CONVITE: Interativo = {
  tipo: 'botoes',
  botoes: [{ id: CONVITE_ATUAL, titulo: 'Quero receber' }, { id: 'agora-nao', titulo: 'Agora não' }],
}

/**
 * O texto que a pessoa aceitou ao tocar em "Quero receber", pela versão no id do botão; null se não foi esse toque.
 * Só o toque vale: quem digita "quero receber" recebe o convite, para ler a autorização antes de aceitar.
 */
export function aceiteDoToque(m: { texto: string; toque: boolean }): string | null {
  if (!m.toque) return null
  const id = String(m.texto ?? '').trim()
  return Object.hasOwn(CONVITES_DA_NEWSLETTER, id) ? CONVITES_DA_NEWSLETTER[id] : null
}

/** O toque em "Agora não" do convite. */
export const tocouEmAgoraNao = (m: { texto: string; toque: boolean }): boolean => m.toque && String(m.texto ?? '').trim() === 'agora-nao'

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
  inscrito: [
    'Pronto! Este número está inscrito na newsletter da Cruz Vermelha Brasileira Rio de Janeiro.',
    'Salve este número nos seus contatos para reconhecer as nossas mensagens.',
    'Para parar quando quiser, responda SAIR.',
  ].join('\n\n'),
  agoraNao: 'Tudo bem. Se mudar de ideia, é só escrever para este número.',
  naoInscreveu: 'Não consegui concluir a sua inscrição agora. Tente de novo em alguns minutos, tocando em “Quero receber”.',
  indisponivel: 'Não consegui concluir agora. Tente de novo em alguns minutos, respondendo SAIR.',
} as const
