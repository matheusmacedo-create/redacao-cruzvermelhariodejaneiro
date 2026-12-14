import type { Interativo, MensagemRecebida } from './regras'

/**
 * Coleta do Acervo 2026 pelo WhatsApp (docs/acervo-2026-whatsapp.md) — as regras, sem banco e sem rede.
 * Conferidas por `npx tsx scripts/conferir-coleta.ts`.
 *
 * Voluntários, alunos e equipe ENCAMINHAM fotos e vídeos ao número do Palácio. Cada arquivo vai para a
 * pasta "Acervo 2026/_entrada" do Google Drive e ganha uma linha na planilha de controle. A pessoa não
 * responde nada para a foto ser guardada: no máximo, toca num botão ("é de 2026?").
 *
 * Só mídia entra aqui: foto, vídeo e documento que é imagem ou vídeo (lerEventoDaKapso já os lê como
 * foto e vídeo). Texto, áudio e os outros documentos seguem o bot de sempre.
 */

export type ConfigDaColeta = { ligado: boolean; pastaId: string; planilhaId: string; janelaSeg: number; piloto: string[] }

export const JANELA_PADRAO_SEG = 30
/**
 * Teto por número em 24 h: acima disso, o arquivo não é baixado na hora (o número é público). Era 300 até
 * 14/12/2026, quando o mutirão do acervo mostrou que uma pessoa só manda mais do que isso num dia.
 */
export const ARQUIVOS_POR_DIA = 2000
const INICIO_DO_ERRO_DO_TETO = 'Passou do limite de '
/** O motivo gravado na entrada que parou no teto. */
export const erroDoTeto = () => `${INICIO_DO_ERRO_DO_TETO}${ARQUIVOS_POR_DIA} arquivos por dia deste número: o arquivo não foi baixado.`
/**
 * A entrada parou no teto diário e ainda pode ser buscada: nunca foi tentada e o id da mídia está guardado.
 * A rotina tenta de novo quando o número volta a ficar abaixo do teto.
 */
export function parouNoTeto(e: { status: string; tentativas: number; erro: string | null; midia_id: string | null }): boolean {
  return e.status === 'erro' && e.tentativas === 0 && Boolean(e.midia_id) && (e.erro ?? '').startsWith(INICIO_DO_ERRO_DO_TETO)
}
/** O maior arquivo que a Meta entrega pela Cloud API é de 100 MB (documento); vídeo comum, 16 MB. */
export const TAMANHO_MAXIMO_DA_COLETA = 100 * 1024 * 1024
export const TENTATIVAS = 3
/** A espera antes da 2.ª e da 3.ª tentativa. */
export const esperaDaTentativa = (tentativa: number) => 1000 * 2 ** (tentativa - 1)

const ID_DO_GOOGLE = /^[A-Za-z0-9_-]{10,120}$/

/** O id de uma pasta ou planilha, colado puro ou dentro do endereço do Google. */
export function idDoGoogle(colado: string): string | null {
  const t = String(colado ?? '').trim()
  const doEndereco = /\/(?:folders|d)\/([A-Za-z0-9_-]{10,120})/.exec(t)?.[1]
  const id = doEndereco ?? t
  return ID_DO_GOOGLE.test(id) ? id : null
}

/** Os números do piloto, como a pessoa digita: separados por vírgula, espaço ou linha. Só dígitos, com o 55. */
export function lerPiloto(texto: string): string[] {
  const numeros = String(texto ?? '').split(/[,;\n]+/).map((n) => n.replace(/\D/g, '')).filter((n) => n.length >= 10 && n.length <= 15)
  return [...new Set(numeros.map((n) => (n.length <= 11 ? `55${n}` : n)))].slice(0, 50)
}

/** As pastas que o Palácio cria para a coleta, dentro de "Palácio – Arquivos" (lib/google/drive.ts). */
export const PASTAS_DA_COLETA = ['Acervo 2026', '_entrada'] as const
export const TITULO_DA_PLANILHA = 'Acervo 2026 – controle da coleta'

export const JANELA_MINIMA_SEG = 5
export const JANELA_MAXIMA_SEG = 120

/** O que o cartão de Configurações → WhatsApp manda, conferido: é isto que a action grava. */
export function lerConfigDaColeta(entrada: unknown): { ok: true; valor: ConfigDaColeta } | { ok: false; erro: string } {
  const e = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>
  const pasta = String(e.pasta ?? '').trim()
  const planilha = String(e.planilha ?? '').trim()
  const pastaId = pasta ? idDoGoogle(pasta) : ''
  const planilhaId = planilha ? idDoGoogle(planilha) : ''
  if (pastaId === null) return { ok: false, erro: 'Não reconheci a pasta: cole o endereço da pasta "_entrada" aberta no Google Drive.' }
  if (planilhaId === null) return { ok: false, erro: 'Não reconheci a planilha: cole o endereço da planilha de controle aberta no Google Planilhas.' }
  const janelaSeg = Math.round(Number(e.janelaSeg ?? JANELA_PADRAO_SEG))
  if (!Number.isFinite(janelaSeg) || janelaSeg < JANELA_MINIMA_SEG || janelaSeg > JANELA_MAXIMA_SEG) return { ok: false, erro: `A espera do lote vai de ${JANELA_MINIMA_SEG} a ${JANELA_MAXIMA_SEG} segundos.` }
  const ligado = e.ligado === true
  if (ligado && (!pastaId || !planilhaId)) return { ok: false, erro: 'Para ligar a coleta, informe a pasta do Drive e a planilha de controle.' }
  const bruto = String(e.piloto ?? '')
  const piloto = lerPiloto(bruto)
  const pedidos = bruto.split(/[,;\n]+/).filter((n) => n.replace(/\D/g, '')).length
  if (pedidos !== piloto.length) return { ok: false, erro: 'Confira os números do piloto: um por linha, com DDD (por exemplo, 21 99999-0000). No máximo 50, sem repetir.' }
  return { ok: true, valor: { ligado, pastaId, planilhaId, janelaSeg, piloto } }
}

/** Os oito últimos dígitos: o mesmo celular com ou sem o nono dígito, com ou sem o 55. */
const finalDoNumero = (n: string) => n.replace(/\D/g, '').slice(-8)

/** A coleta atende este número agora? Desligada, sem pasta ou sem planilha: não. Com piloto, só os números dele. */
export function coletaAtende(config: ConfigDaColeta | null, numero: string): config is ConfigDaColeta {
  if (!config?.ligado || !config.pastaId || !config.planilhaId) return false
  return !config.piloto.length || config.piloto.some((p) => finalDoNumero(p) === finalDoNumero(numero))
}

/** A mensagem traz foto ou vídeo (inclusive mandados como documento)? */
export function ehMidiaDaColeta(m: Pick<MensagemRecebida, 'midia'>): boolean {
  return m.midia?.categoria === 'foto' || m.midia?.categoria === 'video'
}

/** `tipo` como a Meta chama, para a planilha: image, video ou document. */
export function tipoNaMeta(m: Pick<MensagemRecebida, 'midia'>): 'image' | 'video' | 'document' {
  if (m.midia?.comoDocumento) return 'document'
  return m.midia?.categoria === 'video' ? 'video' : 'image'
}

// ------------------------------------------------------------------ nome do arquivo

const EXTENSAO: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif', 'image/gif': 'gif', 'image/tiff': 'tif',
  'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov', 'video/webm': 'webm', 'video/x-matroska': 'mkv', 'video/avi': 'avi',
}

export function extensaoDaMidia(mime: string | null, nomeOriginal: string | null, categoria: 'foto' | 'video'): string {
  const doMime = EXTENSAO[(mime ?? '').toLowerCase()]
  if (doMime) return doMime
  const doNome = /\.([a-z0-9]{2,5})$/i.exec(nomeOriginal ?? '')?.[1]?.toLowerCase()
  return doNome ?? (categoria === 'video' ? 'mp4' : 'jpg')
}

/** As partes da hora em São Paulo. */
function emSaoPaulo(d: Date): Record<string, string> {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(d)
  return Object.fromEntries(partes.map((p) => [p.type, p.value]))
}

/** "2026-12-14 15:30:45", no horário de São Paulo (a coluna recebido_em). */
export function horaDeSaoPaulo(d: Date): string {
  const p = emSaoPaulo(d)
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

/**
 * `AAAA-MM-DD_HHMMSS_<telefone>_<seq>.<ext>`, no horário de São Paulo. `seq` é o contador do banco
 * (único), com seis dígitos: dois arquivos nunca têm o mesmo nome, nem no mesmo segundo.
 */
export function nomeDoArquivoDaColeta(p: { recebidoEm: Date; telefone: string; seq: number; extensao: string }): string {
  const h = emSaoPaulo(p.recebidoEm)
  const telefone = p.telefone.replace(/\D/g, '') || 'sem-numero'
  return `${h.year}-${h.month}-${h.day}_${h.hour}${h.minute}${h.second}_${telefone}_${String(p.seq).padStart(6, '0')}.${p.extensao}`
}

/** O telefone nos logs: só os quatro últimos dígitos. */
export const telefoneNoLog = (numero: string) => `…${numero.replace(/\D/g, '').slice(-4)}`

// ------------------------------------------------------------------ respostas

export const textoDoPrimeiroLote = (n: number) =>
  `Recebido, obrigado! 🙏 Chegaram ${n} arquivo(s).\nDica: antes de enviar, toque em *HD* no alto da tela. Assim a foto chega com mais qualidade.`
export const textoDoLote = (n: number) => `Recebido ✅ ${n} arquivo(s). Obrigado!`
export const PERGUNTA_DO_ANO = 'Essas fotos são deste ano (2026)?'
export const TEXTO_ANOTADO = 'Anotado, obrigado! ❤️'

export const BOTAO_SIM = 'acervo2026:sim'
export const BOTAO_NAO = 'acervo2026:nao'
export const BOTOES_DO_ANO: Interativo = { tipo: 'botoes', botoes: [{ id: BOTAO_SIM, titulo: 'Sim, são de 2026' }, { id: BOTAO_NAO, titulo: 'Não, são antigas' }] }

/** O toque num dos dois botões (o texto da mensagem é o id do botão). Qualquer outra coisa: null. */
export function lerBotaoDaColeta(m: Pick<MensagemRecebida, 'toque' | 'texto' | 'midia'>): 'sim' | 'nao' | null {
  if (!m.toque || m.midia) return null
  const t = m.texto.trim()
  return t === BOTAO_SIM ? 'sim' : t === BOTAO_NAO ? 'nao' : null
}

export type Saida = { texto: string; interativo?: Interativo }

/**
 * O que responder quando o lote fecha. Primeiro lote do número: o agradecimento com a dica do HD e a
 * pergunta. Depois: só a confirmação — e a pergunta de novo enquanto a pessoa nunca tiver respondido.
 */
export function respostasDoLote(p: { arquivos: number; primeiro: boolean; jaRespondeu: boolean }): { saidas: Saida[]; perguntou: boolean } {
  const pergunta: Saida = { texto: PERGUNTA_DO_ANO, interativo: BOTOES_DO_ANO }
  if (p.primeiro) return { saidas: [{ texto: textoDoPrimeiroLote(p.arquivos) }, pergunta], perguntou: true }
  if (!p.jaRespondeu) return { saidas: [{ texto: textoDoLote(p.arquivos) }, pergunta], perguntou: true }
  return { saidas: [{ texto: textoDoLote(p.arquivos) }], perguntou: false }
}

// ------------------------------------------------------------------ planilha

export const ABA_DA_PLANILHA = 'entradas'
export const COLUNAS_DA_PLANILHA = [
  'message_id', 'recebido_em', 'telefone', 'nome_perfil_whatsapp', 'tipo', 'mime', 'tamanho_bytes', 'legenda', 'encaminhada',
  'arquivo_drive_id', 'link_drive', 'lote_id', 'eh_2026', 'status', 'erro',
] as const
/** A coluna de cada campo que muda depois: eh_2026 (M) e, na nova tentativa, o arquivo, o link, o status e o erro. */
export const COLUNA = { arquivo: 'J', link: 'K', eh2026: 'M', status: 'N', erro: 'O', ultima: 'O' } as const

export type EntradaNaPlanilha = {
  messageId: string; recebidoEm: Date; telefone: string; nomePerfil: string | null; tipo: string; mime: string | null; tamanho: number | null
  legenda: string | null; encaminhada: 'sim' | 'muitas_vezes' | null; driveId: string | null; link: string | null; loteId: string | null
  eh2026: 'sim' | 'nao' | null; status: 'ok' | 'erro'; erro: string | null
}

/**
 * A linha da planilha, na ordem das colunas. Tudo como texto. O que começa com =, +, - ou @ ganha um
 * apóstrofo na frente: a legenda é de quem mandou, e não pode virar fórmula se alguém colar a linha.
 */
export function linhaDaPlanilha(e: EntradaNaPlanilha): string[] {
  const seguro = (v: string | null | undefined) => {
    const t = (v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 4000)
    return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t
  }
  return [
    e.messageId, horaDeSaoPaulo(e.recebidoEm), e.telefone, seguro(e.nomePerfil), e.tipo, e.mime ?? '', e.tamanho === null ? '' : String(e.tamanho), seguro(e.legenda),
    e.encaminhada === 'muitas_vezes' ? 'muitas vezes' : e.encaminhada ?? '', e.driveId ?? '', e.link ?? '', e.loteId ?? '', e.eh2026 ?? '', e.status, seguro(e.erro),
  ]
}

/** "entradas!A12:O12" → 12. */
export function linhaDoIntervalo(intervalo: string | null | undefined): number | null {
  const n = /![A-Z]+(\d+)/.exec(intervalo ?? '')?.[1]
  return n ? Number(n) : null
}

/** O motivo da falha, curto e sem telefone, para a coluna "erro". */
export function motivoCurto(causa: unknown): string {
  const t = causa instanceof Error ? causa.message : String(causa ?? 'erro')
  return t.replace(/\d{10,15}/g, '…').replace(/\s+/g, ' ').trim().slice(0, 300) || 'erro'
}
