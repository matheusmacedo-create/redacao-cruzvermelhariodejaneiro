/**
 * O rastreio pelo QR da Campanha do Desengasgo (ARQUITETURA §7.41): cada QR
 * impresso tem o seu próprio código. De uma casa, ele diz a peça (cartaz,
 * banheiro, display de mesa, jogo americano, faixa de balcão) e o exemplar (a
 * mesa 7); de um lote, diz o parceiro que imprimiu. De cada leitura fica a
 * hora, a peça, o tipo de aparelho e os toques na página que o QR abre.
 *
 * O que NÃO se guarda, e não pode passar a guardar sem mudar a Política de
 * Privacidade do site: IP, navegador, cookie ou qualquer coisa que identifique
 * quem leu. A contagem é de LEITURAS, não de pessoas: a mesma pessoa que lê
 * duas vezes conta duas.
 *
 * Módulo puro (sem banco, sem rede), conferido por
 * `npx tsx scripts/conferir-captacao-qr.ts`.
 */

import { DESTINO_DO_QR, SITE_DA_CAMPANHA, URL_DA_DOACAO, URL_DOS_CURSOS, ehCodigo } from './estabelecimentos'

// ---------------------------------------------------------------- as peças

/** As peças que levam QR. A mesma lista do CHECK de captacao_qrs.peca. `exemplares`: quantos QRs diferentes uma casa pode ter da peça. */
export const PECAS = [
  { id: 'cartaz', rotulo: 'Cartaz', exemplar: 'Cartaz', exemplares: 6 },
  { id: 'banheiro', rotulo: 'Banheiro', exemplar: 'Banheiro', exemplares: 6 },
  { id: 'mesa', rotulo: 'Display de mesa', exemplar: 'Mesa', exemplares: 60 },
  { id: 'jogo', rotulo: 'Jogo americano', exemplar: 'Modelo', exemplares: 3 },
  { id: 'balcao', rotulo: 'Faixa de balcão', exemplar: 'Balcão', exemplares: 4 },
] as const
export type Peca = (typeof PECAS)[number]['id']
/** 'geral': o código da própria casa, o QR do comprovante. */
export type PecaLida = Peca | 'geral'

export const ehPeca = (v: unknown): v is Peca => PECAS.some((p) => p.id === v)
export const ROTULO_DA_PECA: Record<PecaLida, string> = { geral: 'QR geral da casa', cartaz: 'Cartaz', banheiro: 'Banheiro', mesa: 'Display de mesa', jogo: 'Jogo americano', balcao: 'Faixa de balcão' }
const ehPecaLida = (v: unknown): v is PecaLida => v === 'geral' || ehPeca(v)

/** O exemplar pedido (1, 2, 3…), se a peça aceita esse número; null fora do intervalo. */
export function exemplarValido(peca: Peca, v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,2}$/.test(v) ? Number(v) : NaN
  const teto = PECAS.find((p) => p.id === peca)!.exemplares
  return Number.isInteger(n) && n >= 1 && n <= teto ? n : null
}

/** Como o QR aparece para a equipe e no nome do arquivo: "Mesa 7", "Banheiro 2", "Cartaz". */
export function rotuloDoExemplar(peca: Peca, exemplar: number): string {
  const p = PECAS.find((x) => x.id === peca)!
  return p.exemplares > 1 && (exemplar > 1 || peca === 'mesa') ? `${p.exemplar} ${exemplar}` : p.rotulo
}

/** O nome do lote, como a equipe digitou: sem controle, sem espaço dobrado. null fora do tamanho. */
export function lerLote(v: unknown): string | null {
  const t = typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() : ''
  return t.length >= 2 && t.length <= 120 ? t : null
}

// ---------------------------------------------------------------- a leitura

export type Aparelho = 'ios' | 'android' | 'outro'
/** Só a família do aparelho. O texto do navegador não é guardado. */
export const aparelhoDoAgente = (agente: string | null | undefined): Aparelho =>
  /iphone|ipad|ipod/i.test(agente ?? '') ? 'ios' : /android/i.test(agente ?? '') ? 'android' : 'outro'

export const ehVisita = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v)

/** O que captacao_registrar_leitura() devolve, lido com cuidado. */
export type LeituraContada = { visita: string; nome: string | null; casa: string | null; peca: PecaLida; lote: string | null }
export function lerLeituraContada(v: unknown): LeituraContada | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  if (o.contou !== true || !ehVisita(o.visita)) return null
  return {
    visita: o.visita, nome: typeof o.nome === 'string' && o.nome ? o.nome : null, casa: ehCodigo(o.casa) ? o.casa : null,
    peca: ehPecaLida(o.peca) ? o.peca : 'geral', lote: typeof o.lote === 'string' && o.lote ? o.lote : null,
  }
}

// ---------------------------------------------------------------- os toques depois da leitura

/** Os botões da página que o QR abre. A mesma lista de captacao_registrar_toque(). */
export const TOQUES = ['guia', 'curso', 'doacao', 'compartilhou', 'cadastro'] as const
export type Toque = (typeof TOQUES)[number]
export const ehToque = (v: unknown): v is Toque => TOQUES.includes(v as Toque)
export const ROTULO_DO_TOQUE: Record<Toque, string> = {
  guia: 'Abriram o passo a passo completo', curso: 'Tocaram em “Ver os cursos”', doacao: 'Tocaram em “Doar”',
  compartilhou: 'Compartilharam', cadastro: 'Tocaram em “Cadastrar o meu estabelecimento”',
}

/**
 * Para onde cada botão leva, no site. A peça segue no utm_content (a medição do
 * site só lê com o "sim" no aviso de cookies). No cadastro, `indicacao` leva o
 * código da casa (ou do lote) onde a pessoa leu o QR: é o mesmo campo do
 * "Indique o vizinho", e mostra de qual cartaz nasceu cada cadastro novo.
 */
export function destinoDoToque(toque: Exclude<Toque, 'compartilhou'>, de: { peca?: PecaLida | null; indicacao?: string | null }): string {
  const conteudo = de.peca && ehPecaLida(de.peca) ? `&utm_content=${de.peca}` : ''
  if (toque === 'guia') return DESTINO_DO_QR + conteudo
  if (toque === 'curso') return URL_DOS_CURSOS + conteudo
  if (toque === 'doacao') return URL_DA_DOACAO + conteudo
  return `${SITE_DA_CAMPANHA}/desengasgo/?utm_source=cartaz&utm_medium=qr&utm_campaign=desengasgo${conteudo}${ehCodigo(de.indicacao) ? `&indicacao=${de.indicacao}` : ''}#participar`
}

/** Os endereços dos botões da página do QR. `aviso`: para onde o "Compartilhar" avisa o toque (null: leitura não contada). */
export type SaidasDoQr = { guia: string; curso: string; doacao: string; cadastro: string; aviso: string | null }

/**
 * Com a leitura contada, cada botão passa pela rota /api/publico/campanha/ir,
 * que marca o toque na visita e manda a pessoa ao destino (funciona sem
 * JavaScript). Sem leitura contada (robô, código errado, banco fora), os botões
 * vão direto ao site.
 */
export function saidasDoQr(l: Pick<LeituraContada, 'visita' | 'peca' | 'casa'> & { codigoLido: string } | null): SaidasDoQr {
  if (!l) return { guia: destinoDoToque('guia', {}), curso: destinoDoToque('curso', {}), doacao: destinoDoToque('doacao', {}), cadastro: destinoDoToque('cadastro', {}), aviso: null }
  // Cadastro novo aponta para a casa; em QR de lote, para o código do próprio lote.
  const indicacao = l.casa ?? l.codigoLido
  const ir = (t: Toque) => `/api/publico/campanha/ir?v=${l.visita}&t=${t}&p=${l.peca}&i=${indicacao}`
  return { guia: ir('guia'), curso: ir('curso'), doacao: ir('doacao'), cadastro: ir('cadastro'), aviso: `/api/publico/campanha/ir?v=${l.visita}&t=compartilhou` }
}

// ---------------------------------------------------------------- o resumo, para a tela da equipe

export const FAIXAS = [
  { id: 'madrugada', rotulo: 'Madrugada (0h às 6h)', de: 0, ate: 5 },
  { id: 'manha', rotulo: 'Manhã (6h às 11h)', de: 6, ate: 10 },
  { id: 'almoco', rotulo: 'Almoço (11h às 15h)', de: 11, ate: 14 },
  { id: 'tarde', rotulo: 'Tarde (15h às 18h)', de: 15, ate: 17 },
  { id: 'noite', rotulo: 'Noite (18h à meia-noite)', de: 18, ate: 23 },
] as const
export type Faixa = (typeof FAIXAS)[number]['id']

const horaEmSaoPaulo = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' })
const diaEmSaoPaulo = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short' })
export function faixaDaLeitura(iso: string): Faixa {
  const h = Number(horaEmSaoPaulo.format(new Date(iso)))
  return (FAIXAS.find((f) => h >= f.de && h <= f.ate) ?? FAIXAS[0]).id
}
const DIAS = [['Mon', 'Segunda'], ['Tue', 'Terça'], ['Wed', 'Quarta'], ['Thu', 'Quinta'], ['Fri', 'Sexta'], ['Sat', 'Sábado'], ['Sun', 'Domingo']] as const

export type VisitaNoBanco = {
  estabelecimentoId: string | null; qrId: string | null; peca: PecaLida; aparelho: Aparelho; lidaEm: string
  guiaEm: string | null; cursoEm: string | null; doacaoEm: string | null; compartilhouEm: string | null; cadastroEm: string | null
}
export type Fatia = { id: string; rotulo: string; total: number }
export type ResumoDasVisitas = {
  total: number
  porPeca: Fatia[]; porFaixa: Fatia[]; porDia: Fatia[]; porAparelho: Fatia[]
  /** Quantas leituras tiveram cada toque, na ordem de TOQUES. */
  toques: Fatia[]
  /** As casas (ou lotes) com mais leituras no período: a chave é o id da casa ou, em lote, "qr:<id>". */
  porOrigem: { chave: string; total: number }[]
}

const contar = <T extends string>(ordem: readonly { id: T; rotulo: string }[], chaves: T[]): Fatia[] => {
  const n = new Map<string, number>()
  for (const c of chaves) n.set(c, (n.get(c) ?? 0) + 1)
  return ordem.map((o) => ({ id: o.id, rotulo: o.rotulo, total: n.get(o.id) ?? 0 }))
}

/** O que a equipe vê na aba "Leituras do QR": de onde, quando e o que veio depois. Peça sem leitura fica com zero, não some. */
export function resumoDasVisitas(visitas: VisitaNoBanco[]): ResumoDasVisitas {
  const pecas = (Object.keys(ROTULO_DA_PECA) as PecaLida[]).map((id) => ({ id, rotulo: ROTULO_DA_PECA[id] }))
  const origens = new Map<string, number>()
  for (const v of visitas) {
    const chave = v.estabelecimentoId ?? `qr:${v.qrId}`
    origens.set(chave, (origens.get(chave) ?? 0) + 1)
  }
  const marcado: Record<Toque, (v: VisitaNoBanco) => boolean> = {
    guia: (v) => !!v.guiaEm, curso: (v) => !!v.cursoEm, doacao: (v) => !!v.doacaoEm, compartilhou: (v) => !!v.compartilhouEm, cadastro: (v) => !!v.cadastroEm,
  }
  return {
    total: visitas.length,
    porPeca: contar(pecas, visitas.map((v) => v.peca)).filter((f) => f.id !== 'geral' || f.total > 0),
    porFaixa: contar(FAIXAS, visitas.map((v) => faixaDaLeitura(v.lidaEm))),
    porDia: contar(DIAS.map(([id, rotulo]) => ({ id, rotulo })), visitas.map((v) => diaEmSaoPaulo.format(new Date(v.lidaEm)) as (typeof DIAS)[number][0])),
    porAparelho: contar([{ id: 'android', rotulo: 'Android' }, { id: 'ios', rotulo: 'iPhone' }, { id: 'outro', rotulo: 'Outro' }] as const, visitas.map((v) => v.aparelho)),
    toques: TOQUES.map((t) => ({ id: t, rotulo: ROTULO_DO_TOQUE[t], total: visitas.filter(marcado[t]).length })),
    porOrigem: [...origens].map(([chave, total]) => ({ chave, total })).sort((a, b) => b.total - a.total || a.chave.localeCompare(b.chave)),
  }
}

/** Quanto do total, em "12%". Sem leitura, traço. */
export const parteDoTotal = (parte: number, total: number) => (total > 0 ? `${Math.round((parte / total) * 100)}%` : '–')
