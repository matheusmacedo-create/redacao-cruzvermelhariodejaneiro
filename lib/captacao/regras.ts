/**
 * Regras da captação com empresas e da prestação de contas de campanha
 * (ARQUITETURA §7.41). Módulo puro: a tela usa para conferir antes de enviar,
 * a action e a rota pública conferem de novo, e o banco tem as mesmas listas em
 * CHECK (supabase/migrations/20261204120000_cvrj_captacao_campanha.sql).
 *
 * Conferência: `npx tsx scripts/conferir-captacao.ts`.
 */

import { cnpjValido } from '@/lib/apis-publicas/regras'
import { normalizarEmail } from '@/lib/newsletter/inscricao'
import { lerValor } from '@/lib/transparencia/regras'

/** As campanhas que existem. Campanha nova = uma linha aqui, o conteúdo dela e a pasta na porta do FTP. */
export const CAMPANHAS = ['desengasgo'] as const
export type SlugDaCampanha = (typeof CAMPANHAS)[number]
export const ehCampanha = (v: unknown): v is SlugDaCampanha => typeof v === 'string' && (CAMPANHAS as readonly string[]).includes(v)

export const SITUACOES_DO_APOIO = ['negociacao', 'confirmado', 'recebido'] as const
export type SituacaoDoApoio = (typeof SITUACOES_DO_APOIO)[number]
export const ROTULO_DA_SITUACAO_DO_APOIO: Record<SituacaoDoApoio, string> = {
  negociacao: 'Em negociação',
  confirmado: 'Confirmado (ainda não recebido)',
  recebido: 'Recebido',
}

export const TIPOS_DE_RESULTADO = ['cartazes', 'treinamento', 'acao_educativa'] as const
export type TipoDeResultado = (typeof TIPOS_DE_RESULTADO)[number]
export const ROTULO_DO_TIPO: Record<TipoDeResultado, string> = {
  cartazes: 'Entrega de cartazes',
  treinamento: 'Treinamento de equipe',
  acao_educativa: 'Ação em escola ou comunidade',
}

export const SITUACOES_DA_ETAPA = ['prevista', 'em_andamento', 'concluida'] as const
export type SituacaoDaEtapa = (typeof SITUACOES_DA_ETAPA)[number]
export const ROTULO_DA_ETAPA: Record<SituacaoDaEtapa, string> = { prevista: 'Prevista', em_andamento: 'Em andamento', concluida: 'Concluída' }

export const CATEGORIAS_DE_APLICACAO = ['impressao', 'treinamento', 'logistica', 'comunicacao', 'administracao', 'outros'] as const
export type CategoriaDeAplicacao = (typeof CATEGORIAS_DE_APLICACAO)[number]
export const ROTULO_DA_APLICACAO: Record<CategoriaDeAplicacao, string> = {
  impressao: 'Impressão dos cartazes',
  treinamento: 'Treinamentos',
  logistica: 'Entrega e deslocamento',
  comunicacao: 'Divulgação',
  administracao: 'Administração da campanha',
  outros: 'Outros',
}

export const SITUACOES_DA_PROPOSTA = ['nova', 'em_contato', 'fechada', 'descartada'] as const
export type SituacaoDaProposta = (typeof SITUACOES_DA_PROPOSTA)[number]
export const ROTULO_DA_PROPOSTA: Record<SituacaoDaProposta, string> = { nova: 'Nova', em_contato: 'Em contato', fechada: 'Fechada', descartada: 'Descartada' }

const ehDe = <T extends string>(lista: readonly T[]) => (v: unknown): v is T => typeof v === 'string' && (lista as readonly string[]).includes(v)
export const ehSituacaoDoApoio = ehDe(SITUACOES_DO_APOIO)
export const ehTipoDeResultado = ehDe(TIPOS_DE_RESULTADO)
export const ehSituacaoDaEtapa = ehDe(SITUACOES_DA_ETAPA)
export const ehCategoriaDeAplicacao = ehDe(CATEGORIAS_DE_APLICACAO)
export const ehSituacaoDaProposta = ehDe(SITUACOES_DA_PROPOSTA)

/** Logo do apoiador: imagem pequena, que sobe por FTP para a pasta da campanha. */
export const TAMANHO_MAXIMO_DO_LOGO = 400 * 1024
export const NOME_DO_LOGO = /^[0-9a-f]{12}\.(png|jpg|webp)$/

/** PNG, JPEG ou WebP pelos primeiros bytes (o tipo que o navegador informa não é prova). */
export function extensaoDaImagem(b: Uint8Array): 'png' | 'jpg' | 'webp' | null {
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp'
  return null
}

const texto = (f: FormData, nome: string) => String(f.get(nome) ?? '').trim()
const marcado = (f: FormData, nome: string) => ['on', 'true', '1'].includes(String(f.get(nome) ?? ''))
const DATA = /^\d{4}-\d{2}-\d{2}$/
const dataValida = (d: string) => DATA.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d

/** Endereço https, sem espaço; vazio → null; inválido → undefined. */
export function lerEndereco(bruto: string, limite = 300): string | null | undefined {
  const v = bruto.trim()
  if (!v) return null
  const comProtocolo = /^https?:\/\//i.test(v) ? v.replace(/^http:\/\//i, 'https://') : `https://${v}`
  if (comProtocolo.length > limite || /\s|["'<>]/.test(comProtocolo)) return undefined
  try {
    const u = new URL(comProtocolo)
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.toString() : undefined
  } catch {
    return undefined
  }
}

/** Inteiro de 0 a 1.000.000 ("1.200" vale 1200); vazio → 0; inválido → null. */
export function lerQuantidade(bruto: string): number | null {
  const v = bruto.replace(/[\s.]/g, '')
  if (!v) return 0
  if (!/^\d{1,7}$/.test(v)) return null
  const n = Number(v)
  return n <= 1_000_000 ? n : null
}

// ---------------------------------------------------------------- apoiador

export type Apoiador = {
  nome: string; cnpj: string | null; cota: string; valor: string | null; apoio_em: string; site: string | null
  situacao: SituacaoDoApoio; publico: boolean; desde: string | null; observacao: string
}

export function lerApoiador(f: FormData): { dados?: Apoiador; erros: string[] } {
  const erros: string[] = []
  const nome = texto(f, 'nome')
  const cnpjBruto = texto(f, 'cnpj')
  const cnpj = cnpjBruto ? cnpjValido(cnpjBruto) : null
  const valor = lerValor(texto(f, 'valor'))
  const site = lerEndereco(texto(f, 'site'))
  const situacao = texto(f, 'situacao') || 'negociacao'
  const desde = texto(f, 'desde')
  const publico = marcado(f, 'publico')
  if (nome.length < 2 || nome.length > 160) erros.push('Informe o nome da empresa (de 2 a 160 caracteres).')
  if (cnpjBruto && !cnpj) erros.push('O CNPJ não confere. Revise os números.')
  if (valor === undefined) erros.push('Valor inválido. Use o formato 5.000,00.')
  if (site === undefined) erros.push('O endereço do site da empresa não é válido.')
  if (!ehSituacaoDoApoio(situacao)) erros.push('Escolha a situação do apoio.')
  if (desde && !dataValida(desde)) erros.push('Data inválida.')
  if (texto(f, 'cota').length > 80) erros.push('O nome da cota pode ter até 80 caracteres.')
  if (texto(f, 'apoio_em').length > 300) erros.push('A descrição do apoio pode ter até 300 caracteres.')
  if (texto(f, 'observacao').length > 2000) erros.push('A anotação pode ter até 2.000 caracteres.')
  // Nome de empresa em página pública pede o "sim" dela e um apoio de verdade.
  if (publico && situacao === 'negociacao') erros.push('Apoio em negociação não aparece na página. Marque como confirmado ou recebido antes de publicar o nome.')
  if (erros.length) return { erros }
  return {
    dados: {
      nome, cnpj, cota: texto(f, 'cota'), valor: valor ?? null, apoio_em: texto(f, 'apoio_em'), site: site ?? null,
      situacao: situacao as SituacaoDoApoio, publico, desde: desde || null, observacao: texto(f, 'observacao'),
    },
    erros,
  }
}

// ---------------------------------------------------------------- resultado

export type Resultado = {
  data: string; tipo: TipoDeResultado; titulo: string; local: string
  cartazes: number; estabelecimentos: number; pessoas: number; link: string | null
}

export function lerResultado(f: FormData, hoje: string): { dados?: Resultado; erros: string[] } {
  const erros: string[] = []
  const data = texto(f, 'data')
  const tipo = texto(f, 'tipo')
  const titulo = texto(f, 'titulo')
  const cartazes = lerQuantidade(texto(f, 'cartazes'))
  const estabelecimentos = lerQuantidade(texto(f, 'estabelecimentos'))
  const pessoas = lerQuantidade(texto(f, 'pessoas'))
  const link = lerEndereco(texto(f, 'link'), 500)
  if (!dataValida(data)) erros.push('Informe o dia da entrega.')
  // Resultado é o que já aconteceu; o que vai acontecer mora no cronograma.
  else if (data > hoje) erros.push('O dia da entrega não pode ser no futuro. O que ainda vai acontecer entra no cronograma.')
  if (!ehTipoDeResultado(tipo)) erros.push('Escolha o tipo de entrega.')
  if (titulo.length < 3 || titulo.length > 200) erros.push('Descreva a entrega em uma linha (de 3 a 200 caracteres).')
  if (texto(f, 'local').length > 200) erros.push('O local pode ter até 200 caracteres.')
  if (cartazes === null || estabelecimentos === null || pessoas === null) erros.push('Os números precisam ser inteiros, sem vírgula.')
  else if (cartazes + estabelecimentos + pessoas === 0) erros.push('Informe ao menos um número: cartazes, estabelecimentos ou pessoas.')
  if (link === undefined) erros.push('O link não é válido.')
  if (erros.length) return { erros }
  return {
    dados: {
      data, tipo: tipo as TipoDeResultado, titulo, local: texto(f, 'local'),
      cartazes: cartazes!, estabelecimentos: estabelecimentos!, pessoas: pessoas!, link: link ?? null,
    },
    erros,
  }
}

// ---------------------------------------------------------------- etapa

export type Etapa = { mes: string; titulo: string; descricao: string; situacao: SituacaoDaEtapa }

export function lerEtapa(f: FormData): { dados?: Etapa; erros: string[] } {
  const erros: string[] = []
  const mes = texto(f, 'mes') // AAAA-MM, do <input type="month">
  const titulo = texto(f, 'titulo')
  const situacao = texto(f, 'situacao') || 'prevista'
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) erros.push('Escolha o mês da etapa.')
  if (titulo.length < 3 || titulo.length > 160) erros.push('Dê um título à etapa (de 3 a 160 caracteres).')
  if (texto(f, 'descricao').length > 600) erros.push('A descrição pode ter até 600 caracteres.')
  if (!ehSituacaoDaEtapa(situacao)) erros.push('Escolha a situação da etapa.')
  if (erros.length) return { erros }
  return { dados: { mes: `${mes}-01`, titulo, descricao: texto(f, 'descricao'), situacao: situacao as SituacaoDaEtapa }, erros }
}

// ---------------------------------------------------------------- aplicação

export type Aplicacao = { data: string; categoria: CategoriaDeAplicacao; descricao: string; valor: string }

export function lerAplicacao(f: FormData, hoje: string): { dados?: Aplicacao; erros: string[] } {
  const erros: string[] = []
  const data = texto(f, 'data')
  const categoria = texto(f, 'categoria')
  const descricao = texto(f, 'descricao')
  const valor = lerValor(texto(f, 'valor'))
  if (!dataValida(data)) erros.push('Informe o dia do gasto.')
  else if (data > hoje) erros.push('O dia do gasto não pode ser no futuro.')
  if (!ehCategoriaDeAplicacao(categoria)) erros.push('Escolha em que o dinheiro foi usado.')
  if (descricao.length < 3 || descricao.length > 300) erros.push('Descreva o gasto (de 3 a 300 caracteres).')
  if (!valor || Number(valor) <= 0) erros.push('Informe o valor, no formato 1.250,00.')
  if (erros.length) return { erros }
  return { dados: { data, categoria: categoria as CategoriaDeAplicacao, descricao, valor: valor! }, erros }
}

// ---------------------------------------------------------------- campanha (metas, cotas, fechamento)

export type Cota = { nome: string; valor: string | null; contrapartidas: string }
export type Configuracao = {
  meta_valor: string | null; meta_cartazes: number | null; meta_estabelecimentos: number | null; meta_pessoas: number | null
  cotas: Cota[]; mostrar_valores: boolean; encerrada_em: string | null; fechamento: string | null; relatorio_url: string | null
}
export const MAXIMO_DE_COTAS = 8

/** As cotas guardadas no banco (jsonb), lidas com desconfiança. */
export function lerCotasDoBanco(bruto: unknown): Cota[] {
  if (!Array.isArray(bruto)) return []
  return bruto.slice(0, MAXIMO_DE_COTAS).flatMap((c) => {
    const o = (c ?? {}) as Record<string, unknown>
    const nome = typeof o.nome === 'string' ? o.nome.trim() : ''
    if (!nome) return []
    const valor = typeof o.valor === 'string' && /^\d{1,12}(\.\d{1,2})?$/.test(o.valor) ? o.valor : null
    return [{ nome: nome.slice(0, 80), valor, contrapartidas: typeof o.contrapartidas === 'string' ? o.contrapartidas.slice(0, 600) : '' }]
  })
}

export function lerConfiguracao(f: FormData): { dados?: Configuracao; erros: string[] } {
  const erros: string[] = []
  const metaValor = lerValor(texto(f, 'meta_valor'))
  const meta = (nome: string, rotulo: string) => {
    const bruto = texto(f, nome)
    if (!bruto) return null
    const n = lerQuantidade(bruto)
    if (n === null) erros.push(`A meta de ${rotulo} precisa ser um número inteiro.`)
    return n
  }
  const metaCartazes = meta('meta_cartazes', 'cartazes')
  const metaEstabelecimentos = meta('meta_estabelecimentos', 'estabelecimentos')
  const metaPessoas = meta('meta_pessoas', 'pessoas')
  if (metaValor === undefined) erros.push('Meta de arrecadação inválida. Use o formato 50.000,00.')

  const cotas: Cota[] = []
  for (let i = 0; i < MAXIMO_DE_COTAS; i++) {
    const nome = texto(f, `cota_nome_${i}`)
    const valorBruto = texto(f, `cota_valor_${i}`)
    const contrapartidas = texto(f, `cota_contrapartidas_${i}`)
    if (!nome && !valorBruto && !contrapartidas) continue
    const valor = lerValor(valorBruto)
    if (nome.length < 2 || nome.length > 80) erros.push(`Dê um nome à cota da linha ${i + 1} (de 2 a 80 caracteres).`)
    if (valor === undefined) erros.push(`Valor inválido na cota da linha ${i + 1}.`)
    if (contrapartidas.length > 600) erros.push(`As contrapartidas da linha ${i + 1} podem ter até 600 caracteres.`)
    if (cotas.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) erros.push(`A cota "${nome}" aparece duas vezes.`)
    cotas.push({ nome, valor: valor ?? null, contrapartidas })
  }

  const encerradaEm = texto(f, 'encerrada_em')
  const fechamento = texto(f, 'fechamento')
  const relatorio = lerEndereco(texto(f, 'relatorio_url'), 500)
  if (encerradaEm && !dataValida(encerradaEm)) erros.push('Data de encerramento inválida.')
  if (fechamento.length > 4000) erros.push('O texto de fechamento pode ter até 4.000 caracteres.')
  if (relatorio === undefined) erros.push('O link do relatório final não é válido.')
  // Encerrar é dizer ao público o que foi feito: sem texto, a página ficaria com um aviso vazio.
  if (encerradaEm && fechamento.length < 20) erros.push('Para encerrar a campanha, escreva o texto de fechamento (o que foi feito, em poucas linhas).')
  if (erros.length) return { erros }
  return {
    dados: {
      meta_valor: metaValor ?? null, meta_cartazes: metaCartazes, meta_estabelecimentos: metaEstabelecimentos, meta_pessoas: metaPessoas,
      cotas, mostrar_valores: marcado(f, 'mostrar_valores'), encerrada_em: encerradaEm || null,
      fechamento: fechamento || null, relatorio_url: relatorio ?? null,
    },
    erros,
  }
}

// ---------------------------------------------------------------- pedido de proposta (formulário público)

/** O aceite do formulário, gravado como a pessoa leu. A página e a rota usam esta mesma constante. */
export const ACEITE_DA_PROPOSTA =
  'Autorizo a Cruz Vermelha Brasileira Rio de Janeiro a usar estes dados para entrar em contato comigo sobre o apoio da minha empresa à campanha.'

export type Proposta = { empresa: string; cnpj: string | null; contato: string; email: string; telefone: string; interesse: string; mensagem: string }

const cadeia = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim() : '')

/** Telefone fixo ou celular com DDD, só dígitos; vazio → ''; inválido → null. */
export function lerTelefone(bruto: string): string | null {
  let n = bruto.replace(/\D/g, '')
  if (!n) return ''
  if ((n.length === 12 || n.length === 13) && n.startsWith('55')) n = n.slice(2)
  if ((n.length === 11 || n.length === 12) && n.startsWith('0')) n = n.slice(1)
  return /^[1-9][1-9]\d{8,9}$/.test(n) ? n : null
}

export function lerProposta(campos: Record<string, unknown>): { dados?: Proposta; erros: string[] } {
  const erros: string[] = []
  const empresa = cadeia(campos.empresa)
  const contato = cadeia(campos.contato)
  const email = normalizarEmail(campos.email)
  const cnpjBruto = cadeia(campos.cnpj)
  const cnpj = cnpjBruto ? cnpjValido(cnpjBruto) : null
  const telefone = lerTelefone(cadeia(campos.telefone))
  const interesse = cadeia(campos.interesse)
  const mensagem = cadeia(campos.mensagem)
  if (empresa.length < 2 || empresa.length > 160) erros.push('Informe o nome da empresa.')
  if (contato.length < 2 || contato.length > 120) erros.push('Informe o seu nome.')
  if (!email) erros.push('Informe um e-mail válido.')
  if (cnpjBruto && !cnpj) erros.push('O CNPJ não confere. Revise os números ou deixe em branco.')
  if (telefone === null) erros.push('Informe o telefone com DDD.')
  if (interesse.length > 80) erros.push('Escolha uma das formas de apoio.')
  if (mensagem.length > 2000) erros.push('A mensagem pode ter até 2.000 caracteres.')
  if (erros.length) return { erros }
  return { dados: { empresa, cnpj, contato, email: email!, telefone: telefone ?? '', interesse, mensagem }, erros }
}

/** Pedidos por hora, por endereço de IP, na rota pública. */
export const LIMITE_DE_PROPOSTAS_POR_IP = 4

// ---------------------------------------------------------------- o que a página mostra

export type ApoiadorNoBanco = Apoiador & { id: string; logo_arquivo: string | null }
export type ResultadoNoBanco = Resultado & { id: string }
export type EtapaNoBanco = Etapa & { id: string }
export type AplicacaoNoBanco = Aplicacao & { id: string }

export type Resumo = {
  /** Em centavos, para a soma não sofrer com ponto flutuante. */
  recebido: number
  confirmado: number
  aplicado: number
  saldo: number
  cartazes: number
  estabelecimentos: number
  /** Pessoas contadas em treinamentos e ações educativas (presença, não estimativa). */
  pessoas: number
  entregas: number
  apoiadoresPublicos: number
}

const centavos = (v: string | null) => (v ? Math.round(Number(v) * 100) : 0)

export function resumir(d: { apoiadores: ApoiadorNoBanco[]; resultados: ResultadoNoBanco[]; aplicacoes: AplicacaoNoBanco[] }): Resumo {
  const recebido = d.apoiadores.filter((a) => a.situacao === 'recebido').reduce((s, a) => s + centavos(a.valor), 0)
  const confirmado = d.apoiadores.filter((a) => a.situacao === 'confirmado').reduce((s, a) => s + centavos(a.valor), 0)
  const aplicado = d.aplicacoes.reduce((s, a) => s + centavos(a.valor), 0)
  return {
    recebido, confirmado, aplicado, saldo: recebido - aplicado,
    cartazes: d.resultados.reduce((s, r) => s + r.cartazes, 0),
    estabelecimentos: d.resultados.reduce((s, r) => s + r.estabelecimentos, 0),
    pessoas: d.resultados.reduce((s, r) => s + r.pessoas, 0),
    entregas: d.resultados.length,
    apoiadoresPublicos: apoiadoresDaPagina(d.apoiadores, []).length,
  }
}

/**
 * Quem aparece na página: apoio confirmado ou recebido E autorização da
 * empresa. A ordem é a das cotas (a primeira cadastrada é a maior), depois o
 * nome; quem não tem cota da lista vai ao fim.
 */
export function apoiadoresDaPagina(apoiadores: ApoiadorNoBanco[], cotas: Cota[]): ApoiadorNoBanco[] {
  const ordem = new Map(cotas.map((c, i) => [c.nome.toLowerCase(), i]))
  const posicao = (a: ApoiadorNoBanco) => ordem.get(a.cota.toLowerCase()) ?? cotas.length
  return apoiadores
    .filter((a) => a.publico && a.situacao !== 'negociacao')
    .sort((a, b) => posicao(a) - posicao(b) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** Quanto da meta foi atingido, de 0 a 100 (inteiro); null sem meta. */
export function percentual(feito: number, meta: number | null): number | null {
  if (!meta || meta <= 0) return null
  return Math.max(0, Math.min(100, Math.floor((feito / meta) * 100)))
}

export const reaisDeCentavos = (c: number) =>
  (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: c % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })
export const inteiro = (n: number) => n.toLocaleString('pt-BR')
