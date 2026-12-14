import { colecaoDaCategoria, type LoteParaOAcervo } from '@/lib/envios/acervo'
import { tamanhoLegivel } from '@/lib/midia/regras'
import { extensaoDaMidia, horaDeSaoPaulo } from '@/lib/whatsapp/coleta-regras'
import { cortar, nomeSeguro, type Colecao } from './regras'

/**
 * Triagem da coleta (docs/acervo.md, "Triagem da coleta") — as regras, sem banco e sem rede.
 * Conferidas por `npx tsx scripts/conferir-triagem-acervo.ts`.
 *
 * A coleta do Acervo 2026 pelo WhatsApp (lib/whatsapp/coleta.ts) guarda no Google Drive tudo o que
 * chega. Nada disso entra no acervo sozinho: o acervo só guarda registros REAIS da filial e dos
 * eventos dela, e é uma pessoa da equipe que olha cada arquivo e decide, na tela /acervo/coleta:
 * manda para o acervo (ganha ficha privada, com o mesmo id da entrada) ou descarta (o arquivo
 * continua no Drive; nada é apagado). Publicar no site é outro passo, foto a foto, na ficha.
 *
 * Privacidade: o telefone de quem enviou NUNCA vai inteiro para a tela, para o nome do arquivo nem
 * para o log (só os quatro últimos dígitos), e o link do Drive não sai do servidor.
 */

/** O que a triagem lê de acervo_coleta_entradas, mais a resposta do lote ("é de 2026?"). */
export type EntradaDaColeta = {
  id: string
  seq: number
  /** Como a Meta chama: image, video ou document (foto ou vídeo mandado como arquivo). */
  tipo: string
  mime: string | null
  tamanho: number | null
  legenda: string | null
  numero: string
  nome_perfil: string | null
  /** O nome no Drive. Leva o telefone inteiro: não vai para a tela nem para o acervo. */
  nome_arquivo: string | null
  drive_arquivo_id: string | null
  status: string
  recebido_em: string
  eh_2026: 'sim' | 'nao' | null
}

/** O arquivo passa pela memória do servidor (do Drive para o R2), como o da Biblioteca: o mesmo teto. */
export const TAMANHO_DA_COLETA_PARA_O_ACERVO = 60 * 1024 * 1024
/** Um álbum do WhatsApp tem até 30 fotos: a página da fila mostra um inteiro. */
export const ENTRADAS_POR_PAGINA = 30
/** No máximo de arquivos descartados (ou devolvidos à fila) por vez. */
export const DECISOES_POR_VEZ = 100
export const LARGURA_DA_MINIATURA = 480
/** A foto aberta ("ver maior"): é com ela que a pessoa decide se é registro real. */
export const LARGURA_DA_AMPLIADA = 1280
/** Foto maior que isto não vira miniatura: o servidor não baixa um arquivo enorme para um cartão. */
export const TAMANHO_PARA_MINIATURA = 40 * 1024 * 1024

export const TITULO_DA_TRIAGEM = 'Triagem da coleta'
/** O aviso fixo da tela. */
export const AVISO_DA_TRIAGEM = 'Só entram no acervo registros reais da filial. Entrar no acervo não publica nada: publicar no site é feito depois, foto a foto, na ficha.'
/** O que a tela e as actions dizem enquanto a migração da triagem não foi aplicada. */
export const TRIAGEM_SEM_BANCO = 'A triagem ainda não está pronta no banco'

/**
 * O erro do banco é de coluna ou de tabela que ainda não existe (a migração não foi aplicada)?
 * 42703 e PGRST204: a coluna `triagem`; 42P01 e PGRST205: as tabelas da coleta.
 */
export function faltaAMigracaoDaTriagem(erro: { code?: string | null } | null | undefined): boolean {
  return ['42703', 'PGRST204', '42P01', 'PGRST205'].includes(String(erro?.code ?? ''))
}

// ------------------------------------------------------------------ o que pode ir

const tipoLimpo = (mime: string | null | undefined) => String(mime ?? '').split(';')[0].trim().toLowerCase()
const extensaoDoNome = (nome: string | null | undefined) => /\.([a-z0-9]{2,5})$/i.exec(nome ?? '')?.[1]?.toLowerCase() ?? ''
const FOTO = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'tif', 'tiff']
const VIDEO = ['mp4', '3gp', 'mov', 'webm', 'mkv', 'avi']

/** Foto ou vídeo, pelo tipo do arquivo; no documento sem tipo, pela extensão do nome. null: nem um nem outro. */
export function categoriaDaEntrada(e: Pick<EntradaDaColeta, 'tipo' | 'mime' | 'nome_arquivo'>): 'foto' | 'video' | null {
  const mime = tipoLimpo(e.mime)
  if (mime.startsWith('image/')) return 'foto'
  if (mime.startsWith('video/')) return 'video'
  // Com um tipo que não é imagem nem vídeo (um PDF que escapou), não vale o palpite.
  if (mime && mime !== 'application/octet-stream') return null
  if (e.tipo === 'image') return 'foto'
  if (e.tipo === 'video') return 'video'
  const extensao = extensaoDoNome(e.nome_arquivo)
  return FOTO.includes(extensao) ? 'foto' : VIDEO.includes(extensao) ? 'video' : null
}

/** O Content-Type que a ficha guarda: o da coleta, sem parâmetros; sem ele, o que o Drive devolveu. */
export function tipoDaEntrada(e: Pick<EntradaDaColeta, 'mime'>, doDrive?: string | null): string {
  const daColeta = tipoLimpo(e.mime)
  if (/^(image|video)\/[a-z0-9.+-]+$/.test(daColeta)) return daColeta
  const drive = tipoLimpo(doDrive)
  return /^[a-z]+\/[a-z0-9.+-]+$/.test(drive) ? drive : 'application/octet-stream'
}

/** Por que esta entrada da coleta não vai para o acervo por aqui; null = vai. */
export function impedimentoDaTriagem(e: Pick<EntradaDaColeta, 'status' | 'drive_arquivo_id' | 'tipo' | 'mime' | 'nome_arquivo' | 'tamanho'>): string | null {
  if (e.status !== 'ok' || !e.drive_arquivo_id) return 'O arquivo não terminou de ser guardado pela coleta.'
  if (!categoriaDaEntrada(e)) return 'Só fotos e vídeos vão para o acervo por aqui.'
  if (Number(e.tamanho ?? 0) > TAMANHO_DA_COLETA_PARA_O_ACERVO) return 'O arquivo é grande demais para ir por aqui (mais de 60 MB): envie o original pela tela Acervo.'
  return null
}

/** Dá para fazer a miniatura? Só de foto que o servidor consegue abrir (o HEIC do iPhone, não) e que não seja enorme. */
export function temMiniatura(e: Pick<EntradaDaColeta, 'status' | 'drive_arquivo_id' | 'tipo' | 'mime' | 'nome_arquivo' | 'tamanho'>): boolean {
  if (e.status !== 'ok' || !e.drive_arquivo_id || categoriaDaEntrada(e) !== 'foto') return false
  if (/^image\/hei[cf]$/.test(tipoLimpo(e.mime)) || ['heic', 'heif'].includes(extensaoDoNome(e.nome_arquivo))) return false
  return Number(e.tamanho ?? 0) <= TAMANHO_PARA_MINIATURA
}

/**
 * Dá para assistir na tela? Todo vídeo que a coleta terminou de guardar, de qualquer tamanho: ele
 * vem do Drive em fluxo, aos pedaços, e não passa pela memória do servidor. Se o navegador toca o
 * formato é com ele (o .mp4 do WhatsApp toca em todos; o .mov de alguns iPhones, não).
 */
export function temVideo(e: Pick<EntradaDaColeta, 'status' | 'drive_arquivo_id' | 'tipo' | 'mime' | 'nome_arquivo'>): boolean {
  return e.status === 'ok' && Boolean(e.drive_arquivo_id) && categoriaDaEntrada(e) === 'video'
}

/**
 * O Content-Type com que o vídeo vai para o navegador: o da coleta, quando é de vídeo; senão,
 * video/mp4. Nunca o que o Drive disser: a resposta só pode ser lida como vídeo.
 */
export function tipoDoVideo(e: Pick<EntradaDaColeta, 'mime' | 'nome_arquivo'>): string {
  const mime = tipoLimpo(e.mime)
  if (/^video\/[a-z0-9.+-]+$/.test(mime)) return mime
  const daExtensao: Record<string, string> = { mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp', mkv: 'video/x-matroska', avi: 'video/x-msvideo' }
  return daExtensao[extensaoDoNome(e.nome_arquivo)] ?? 'video/mp4'
}

/**
 * O cabeçalho Range que o navegador mandou, para repassar ao Drive: só um intervalo simples de bytes
 * ("bytes=0-", "bytes=100-199", "bytes=-500"). Qualquer outra coisa (vários intervalos, outra
 * unidade) não é repassada, e o vídeo vai inteiro.
 */
export function faixaDeBytes(cabecalho: string | null | undefined): string | null {
  const m = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(String(cabecalho ?? '').trim())
  if (!m || (!m[1] && !m[2])) return null
  if (m[1] && m[2] && Number(m[2]) < Number(m[1])) return null
  return `bytes=${m[1]}-${m[2]}`
}

// ------------------------------------------------------------------ nome e chave

/** O dia e a hora do recebimento, em São Paulo: ["2026-12-14", "153045"]. Data inválida: null. */
function quandoChegou(recebidoEm: string): [string, string] | null {
  const d = new Date(recebidoEm)
  if (Number.isNaN(d.getTime())) return null
  const texto = horaDeSaoPaulo(d)
  return [texto.slice(0, 10), texto.slice(11).replace(/:/g, '')]
}

/**
 * O nome do arquivo no acervo e na tela: `coleta_AAAA-MM-DD_HHMMSS_<seq>.<ext>`, no horário de São
 * Paulo. É o nome do Drive SEM o telefone, montado de novo a partir da entrada: do nome do Drive (que
 * leva o número inteiro) só se aproveita a extensão. `seq` é o contador do banco: dois nomes nunca coincidem.
 */
export function nomeDaEntrada(e: Pick<EntradaDaColeta, 'seq' | 'recebido_em' | 'tipo' | 'mime' | 'nome_arquivo'>): string {
  const quando = quandoChegou(e.recebido_em)
  const extensao = extensaoDaMidia(tipoLimpo(e.mime) || null, e.nome_arquivo, categoriaDaEntrada(e) ?? 'foto')
  const seq = String(Math.max(0, Math.round(Number(e.seq) || 0))).padStart(6, '0')
  return quando ? `coleta_${quando[0]}_${quando[1]}_${seq}.${extensao}` : `coleta_${seq}.${extensao}`
}

/**
 * Onde a cópia fica na caixa de entrada do acervo: entrada/coleta/AAAA-MM/<id da entrada>-<nome>.
 * O mês é o do recebimento (e não o de hoje): a mesma entrada dá sempre a mesma chave, então mandar
 * de novo depois de uma falha não deixa uma segunda cópia. O id vai inteiro.
 */
export function chaveDaColetaNoAcervo(e: Pick<EntradaDaColeta, 'id' | 'seq' | 'recebido_em' | 'tipo' | 'mime' | 'nome_arquivo'>): { chave: string; nome: string } {
  const nome = nomeSeguro(nomeDaEntrada(e))
  const mes = quandoChegou(e.recebido_em)?.[0].slice(0, 7) ?? 'sem-data'
  return { chave: `entrada/coleta/${mes}/${e.id}-${nome}`, nome }
}

/**
 * O id da entrada da coleta que está na chave de uma cópia ainda na caixa de entrada
 * (entrada/coleta/AAAA-MM/<id>-<nome>); null para qualquer outra chave. Serve para a cópia que ficou
 * sem ficha e é catalogada à mão em "Pastas do acervo": é pela chave que se sabe de qual entrada ela
 * é, para a ficha nascer com o id da entrada (app/actions/acervo.ts, catalogarArquivoDoBucket).
 * A pasta vale como está escrita (no bucket, maiúscula é outra pasta); o id sai em minúsculas.
 */
export function idDaEntradaNaChave(chave: string | null | undefined): string | null {
  return /^entrada\/coleta\/[^/]+\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})-[^/]+$/.exec(String(chave ?? ''))?.[1]?.toLowerCase() ?? null
}

/**
 * A pista da entrada da coleta na chave de um arquivo que já foi guardado numa coleção
 * (<coleção>/<ano>/<8 do id>-coleta_AAAA-MM-DD_HHMMSS_<seq>.<ext>, como lib/acervo/publicacao.ts,
 * guardarNaColecao, escreve): o começo do id, o contador do banco e o nome sem o id. Ali a chave não
 * leva mais o id inteiro. Serve para o arquivo que ficou na pasta da coleção depois de excluída a
 * ficha e é catalogado à mão em "Pastas do acervo": a entrada é a que tem esse contador, se o id dela
 * começar assim. null para qualquer outra chave, inclusive a da caixa de entrada (idDaEntradaNaChave).
 */
export function pistaDaEntradaNaColecao(chave: string | null | undefined): { comeco: string; seq: number; nome: string } | null {
  const achado = /^(?!entrada\/|site\/)[^/]+\/\d{4}\/([0-9a-f]{8})-(coleta_(?:\d{4}-\d{2}-\d{2}_\d{6}_)?(\d{6,15})\.[a-z0-9]{1,10})$/.exec(String(chave ?? ''))
  if (!achado) return null
  const seq = Number(achado[3])
  return Number.isSafeInteger(seq) && seq > 0 ? { comeco: achado[1], seq, nome: achado[2] } : null
}

// ------------------------------------------------------------------ a ficha

/** O que a entrada sugere para a ficha. */
export type FichaInicial = { descricao: string; data: string; palavrasChave: string }

export const PALAVRA_CHAVE_DE_2026 = 'acervo-2026'

/**
 * A ficha que a entrada sugere, para quem cataloga conferir:
 *  - a descrição é a legenda que veio com o arquivo;
 *  - a data é o dia em que o arquivo chegou pelo WhatsApp, em São Paulo. É um palpite, e a tela diz
 *    isso. Quando a pessoa respondeu que as fotos são antigas, o dia da chegada com certeza não é o
 *    da foto: a data fica em branco;
 *  - "acervo-2026" entra nas palavras-chave quando a pessoa respondeu que as fotos são de 2026.
 */
export function fichaInicialDaEntrada(e: Pick<EntradaDaColeta, 'legenda' | 'recebido_em' | 'eh_2026'>): FichaInicial {
  return {
    descricao: cortar(String(e.legenda ?? '').trim(), 5000),
    data: e.eh_2026 === 'nao' ? '' : quandoChegou(e.recebido_em)?.[0] ?? '',
    palavrasChave: e.eh_2026 === 'sim' ? PALAVRA_CHAVE_DE_2026 : '',
  }
}

/**
 * A ficha do lote, para os arquivos marcados na triagem: uma só para todos, como no envio e na
 * Biblioteca. As legendas diferentes vêm uma embaixo da outra (num álbum do WhatsApp, só uma foto
 * traz a legenda); a data e "acervo-2026" só quando valem para TODOS os marcados. O título, o local
 * e quem fotografou a coleta não sabe: quem cataloga escreve.
 */
export function loteDaColeta(fichas: FichaInicial[]): LoteParaOAcervo {
  const legendas = [...new Set(fichas.map((f) => f.descricao.trim()).filter(Boolean))]
  const datas = new Set(fichas.map((f) => f.data))
  const todasDe2026 = fichas.length > 0 && fichas.every((f) => f.palavrasChave === PALAVRA_CHAVE_DE_2026)
  return {
    titulo: '',
    descricao: cortar(legendas.join('\n\n'), 5000),
    data: datas.size === 1 ? [...datas][0] : '',
    local: '',
    autoria: '',
    credito: 'Cruz Vermelha Brasileira Rio de Janeiro',
    palavrasChave: todasDe2026 ? PALAVRA_CHAVE_DE_2026 : '',
    registroReal: false,
  }
}

// ------------------------------------------------------------------ o que a tela mostra

/** Os quatro últimos dígitos do telefone; menos de quatro dígitos, nada. */
export function finalDoTelefone(numero: string | null | undefined): string {
  const digitos = String(numero ?? '').replace(/\D/g, '')
  return digitos.length >= 4 ? digitos.slice(-4) : ''
}

/**
 * Quem enviou, para a tela: o nome do perfil do WhatsApp e SÓ o final do telefone
 * ("Maria Silva · final 4321"). O nome de perfil é texto livre: se ele mesmo for um telefone
 * (acontece com quem não pôs nome), não aparece.
 */
export function quemEnviou(e: Pick<EntradaDaColeta, 'nome_perfil' | 'numero'>): string {
  const bruto = String(e.nome_perfil ?? '').replace(/\s+/g, ' ').trim()
  const nome = bruto.replace(/\D/g, '').length >= 7 ? '' : cortar(bruto, 60)
  const final = finalDoTelefone(e.numero)
  if (nome && final) return `${nome} · final ${final}`
  if (nome) return nome
  return final ? `Telefone com final ${final}` : 'Sem identificação'
}

export type SeloDoAno = '2026' | 'antiga' | 'sem resposta'

/** O selo do cartão: o que a pessoa respondeu ao "Essas fotos são deste ano (2026)?". */
export function seloDoAno(eh2026: string | null | undefined): SeloDoAno {
  return eh2026 === 'sim' ? '2026' : eh2026 === 'nao' ? 'antiga' : 'sem resposta'
}

/** "14/12/2026 às 15:30", em São Paulo. Montado por partes: servidor e navegador escrevem igual. */
export function quandoLegivel(iso: string | null | undefined): string {
  const quando = iso ? quandoChegou(iso) : null
  if (!quando) return ''
  const [dia, hora] = quando
  return `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)} às ${hora.slice(0, 2)}:${hora.slice(2, 4)}`
}

/** O cartão da tela. Nada aqui leva o telefone inteiro, o nome do arquivo no Drive nem o link dele. */
export type EntradaNaTela = {
  id: string
  /** null: não é foto nem vídeo (não vai para o acervo; só dá para descartar). */
  categoria: 'foto' | 'video' | null
  nome: string
  selo: SeloDoAno
  legenda: string
  quem: string
  recebido: string
  tamanho: string
  /** A tela pede a miniatura (foto que o servidor abre); senão, mostra o ícone. */
  miniatura: boolean
  /** É vídeo que dá para assistir na tela. */
  video: boolean
  /** Por que não vai para o acervo por aqui; null = vai. */
  impedimento: string | null
  sugestao: FichaInicial
  /** Só nas descartadas: quando, e por quem. */
  descartada?: string
}

export function entradaNaTela(e: EntradaDaColeta, descartada?: { em: string | null; por: string | null }): EntradaNaTela {
  const quando = descartada ? quandoLegivel(descartada.em) : ''
  return {
    id: e.id,
    categoria: categoriaDaEntrada(e),
    nome: nomeDaEntrada(e),
    selo: seloDoAno(e.eh_2026),
    legenda: cortar(String(e.legenda ?? '').trim(), 600),
    quem: quemEnviou(e),
    recebido: quandoLegivel(e.recebido_em),
    tamanho: Number(e.tamanho ?? 0) > 0 ? tamanhoLegivel(Number(e.tamanho)) : '',
    miniatura: temMiniatura(e),
    video: temVideo(e),
    impedimento: impedimentoDaTriagem(e),
    sugestao: fichaInicialDaEntrada(e),
    ...(descartada ? { descartada: [quando ? `Descartada em ${quando}` : 'Descartada', descartada.por ? `por ${descartada.por}` : ''].filter(Boolean).join(' ') } : {}),
  }
}

/** A coleção em que a entrada nasce no acervo: Fotos ou Vídeos. */
export function colecaoDaEntrada(e: Pick<EntradaDaColeta, 'tipo' | 'mime' | 'nome_arquivo'>): Colecao | null {
  const categoria = categoriaDaEntrada(e)
  return categoria ? colecaoDaCategoria(categoria) : null
}

/** O que o aviso da tela Acervo diz da fila. */
export function resumoDaFila(aguardando: number): string {
  if (aguardando <= 0) return 'Nada aguardando agora.'
  return aguardando === 1 ? '1 arquivo recebido pelo WhatsApp aguarda a triagem.' : `${aguardando.toLocaleString('pt-BR')} arquivos recebidos pelo WhatsApp aguardam a triagem.`
}

/** A página pedida, dentro do que existe (a fila encolhe enquanto a pessoa trabalha). */
export function paginaValida(pedida: unknown, total: number): { pagina: number; paginas: number } {
  const paginas = Math.max(1, Math.ceil(Math.max(0, total) / ENTRADAS_POR_PAGINA))
  const n = Math.round(Number(Array.isArray(pedida) ? pedida[0] : pedida))
  return { pagina: Number.isFinite(n) ? Math.min(paginas, Math.max(1, n)) : 1, paginas }
}
