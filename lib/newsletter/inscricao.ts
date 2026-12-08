import { randomBytes } from 'node:crypto'
import { TEXTO_DO_ACEITE_UNICO } from './materiais'

/**
 * As regras da inscrição, separadas de onde ela acontece.
 *
 * Módulo puro de propósito: validar endereço é a parte que mais erra e a que
 * mais barato se testa. O que depende de banco e de rede fica na rota.
 */

/**
 * O texto que a pessoa aceita ao se inscrever.
 *
 * Fica aqui, numa constante, porque uma cópia dele é gravada em cada linha da
 * lista: se amanhã a redação mudar a redação do aviso, o que foi aceito ontem
 * continua registrado como era. É isso que a LGPD pede para poder provar o
 * consentimento — e é por isso que ele não pode ser montado na tela.
 *
 * Desde 06/12/2026 é o ACEITE ÚNICO (lib/newsletter/materiais.ts): uma caixa só, que autoriza o e-mail e, para quem
 * informa o celular, o WhatsApp. Os textos de antes, das duas caixas, continuam lá para os pedidos das páginas que
 * ainda não foram publicadas de novo.
 */
export const TEXTO_DO_CONSENTIMENTO = TEXTO_DO_ACEITE_UNICO

/**
 * De onde veio a inscrição: o valor gravado em `newsletter_inscritos.origem`.
 *
 * O pedido traz o campo `origem`, e só os valores desta lista passam; qualquer outro (ou nenhum) é a caixa da home,
 * como sempre foi. Pedido de material é sempre "materia", venha de onde vier: a caixa do material fica nas matérias
 * e nos guias. Desde 02/12/2026 o site manda também:
 *  - "voluntariado": a caixa opcional do cadastro de voluntário e o convite que abre no fim dele;
 *  - "popup": o convite em janela das páginas do site (site/newsletter/popup.js, lá).
 * Desde 04/12/2026, "desengasgo": quem cadastra o estabelecimento na Campanha do Desengasgo (/desengasgo/, página
 * gerada aqui por lib/captacao/pagina.ts) e marca as ofertas de cursos.
 * Valor novo aqui pede, antes, a migração que o acrescenta à regra `newsletter_inscritos_origem_check`.
 */
export const ORIGENS_PEDIDAS = ['materia', 'voluntariado', 'popup', 'desengasgo'] as const
export type OrigemDaInscricao = 'home' | (typeof ORIGENS_PEDIDAS)[number]

export function origemDaInscricao(pedida: unknown, pediuMaterial: boolean): OrigemDaInscricao {
  if (pediuMaterial) return 'materia'
  const valor = typeof pedida === 'string' ? pedida.trim() : ''
  return (ORIGENS_PEDIDAS as readonly string[]).includes(valor) ? (valor as OrigemDaInscricao) : 'home'
}

/** Limites do protocolo (RFC 5321), não invenção nossa. */
const MAX_TOTAL = 254
const MAX_LOCAL = 64

/**
 * Normaliza e valida um endereço.
 *
 * Devolve o endereço pronto para gravar, ou null se não for aproveitável.
 *
 * A validação é deliberadamente permissiva no formato e rígida no que
 * quebraria o envio: endereço de verdade é mais estranho do que a maioria das
 * expressões regulares supõe (o "+" das etiquetas do Gmail é o exemplo diário),
 * e recusar um endereço bom é pior do que aceitar um ruim — o ruim a
 * confirmação por e-mail filtra sozinha, o bom vira uma pessoa que desistiu.
 */
export function normalizarEmail(bruto: unknown): string | null {
  if (typeof bruto !== 'string') return null
  // \s pega tabulação e quebra de linha, que colagem de planilha traz junto.
  const limpo = bruto.trim().toLowerCase().replace(/\s+/g, '')
  if (!limpo || limpo.length > MAX_TOTAL) return null

  // Exatamente uma arroba: nem zero, nem duas.
  const partes = limpo.split('@')
  if (partes.length !== 2) return null
  const [local, dominio] = partes

  if (!local || local.length > MAX_LOCAL) return null
  if (!dominio || dominio.length > 253) return null

  // Ponto no começo, no fim ou dobrado não existe em endereço válido, e é a
  // assinatura de campo digitado com pressa.
  if (/^\.|\.$|\.\./.test(local) || /^\.|\.$|\.\./.test(dominio)) return null

  // Domínio precisa de um ponto e de um TLD com pelo menos duas letras: sem
  // isso, "fulano@localhost" e "fulano@gmail" entrariam na lista para virar
  // devolução na primeira remessa.
  if (!/^[a-z0-9.-]+$/.test(dominio)) return null
  if (!/\.[a-z]{2,}$/.test(dominio)) return null
  if (/^-|-$/.test(dominio.replace(/\..*/, ''))) return null

  // Caracteres que o SMTP aceita no local sem precisar de aspas.
  if (!/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local)) return null

  return limpo
}

/**
 * Limpa o nome digitado.
 *
 * Corta em 80 porque o nome vai no "Olá, fulano" do e-mail; e tira caracteres
 * de controle porque nome vindo de formulário público entra em HTML depois.
 * (O escape do HTML continua sendo feito na hora de montar a mensagem — isto
 * aqui é a primeira barreira, não a única.)
 */
export function normalizarNome(bruto: unknown): string {
  if (typeof bruto !== 'string') return ''
  return bruto
    // Escapes, não os caracteres literais: caractere de controle cru no
    // fonte transforma o arquivo em binário para o git e para o grep.
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

/** Os textos das duas caixas de antes do aceite único, para os pedidos de página antiga (lib/newsletter/materiais.ts). */
export { TEXTO_ANTIGO_DO_CONSENTIMENTO, TEXTO_ANTIGO_DO_CONSENTIMENTO_WHATSAPP, aceiteAntigoDoMaterial } from './materiais'

/** O formulário novo, de uma caixa só, manda `aceite=unico`. Sem o campo, o pedido veio de uma página de duas caixas. */
export const ehAceiteUnico = (valor: unknown) => valor === 'unico'

/**
 * Normaliza um número de WhatsApp brasileiro.
 *
 * Devolve 55 + DDD + 9 dígitos (só números), `''` quando o campo veio vazio (ele é opcional) e null quando veio algo
 * que não é um celular com DDD. Aceita o que as pessoas digitam: parênteses, traços, espaços, +55 na frente, zero
 * antes do DDD e o número antigo de 8 dígitos, que ganha o 9. Telefone fixo é recusado: não recebe WhatsApp comum.
 */
export function normalizarWhatsapp(bruto: unknown): string | null {
  if (bruto === null || bruto === undefined) return ''
  if (typeof bruto !== 'string') return null
  if (!bruto.trim()) return ''
  let n = bruto.replace(/\D/g, '')
  if ((n.length === 12 || n.length === 13) && n.startsWith('55')) n = n.slice(2)
  if ((n.length === 11 || n.length === 12) && n.startsWith('0')) n = n.slice(1)
  // Celular antigo, com 8 dígitos depois do DDD: começa de 6 a 9. De 2 a 5 é fixo.
  if (n.length === 10 && /^[1-9][1-9][6-9]/.test(n)) n = n.slice(0, 2) + '9' + n.slice(2)
  return /^[1-9][1-9]9\d{8}$/.test(n) ? '55' + n : null
}

/**
 * Token de uso único para os links de confirmação e de saída.
 *
 * 24 bytes de aleatoriedade criptográfica. Não pode ser Math.random nem
 * derivado do e-mail: quem adivinhasse o token de saída de terceiros poderia
 * descadastrar a lista inteira, e quem adivinhasse o de confirmação inscreveria
 * o endereço de outra pessoa sem ela clicar em nada.
 */
export function novoToken(): string {
  return randomBytes(24).toString('hex')
}

/** Quanto tempo o convite de confirmação vale. */
export const HORAS_PARA_CONFIRMAR = 72

export function prazoDeConfirmacao(agora = new Date()): string {
  return new Date(agora.getTime() + HORAS_PARA_CONFIRMAR * 3600_000).toISOString()
}

/**
 * O endereço de IP de quem enviou o formulário, para o registro de consentimento.
 *
 * Atrás da borda da Vercel, o IP da conexão é o do proxy; o de verdade vem no
 * cabeçalho. Pega-se o PRIMEIRO da lista do x-forwarded-for porque é o do
 * cliente — os seguintes são os proxies do caminho. Cabeçalho é forjável, mas
 * aqui ele serve como registro do consentimento, não como controle de acesso.
 */
export function ipDoPedido(cabecalhos: Headers): string | null {
  const encadeado = cabecalhos.get('x-forwarded-for')
  const primeiro = encadeado?.split(',')[0]?.trim()
  const bruto = primeiro || cabecalhos.get('x-real-ip')?.trim() || ''
  // A coluna é inet: valor que não for endereço faria o insert inteiro falhar.
  return /^[0-9a-f:.]+$/i.test(bruto) && bruto.length >= 3 ? bruto : null
}
