import 'server-only'
import { apiDoGoogle } from './api'
import { ErroDoGoogle } from './conta-de-servico'

/**
 * Envio de um arquivo ao Google Drive EM FLUXO, com o token de uma conta de serviço: o corpo é lido
 * aos poucos e mandado em partes de 8 MB (envio retomável, uploadType=resumable), então um vídeo de
 * 100 MB nunca fica inteiro na memória. Serve a Drive compartilhado (supportsAllDrives).
 *
 * Cada chamada CRIA um arquivo novo: o Drive não tem "sobrescrever pelo nome", e dois arquivos com o
 * mesmo nome convivem na pasta. Quem chama é quem garante o nome único (a coleta põe o contador do banco).
 *
 * Lança ErroDoGoogle. Usado pela coleta do Acervo 2026 (lib/whatsapp/coleta.ts).
 *
 * O caminho de volta também mora aqui: baixarDoDrive lê um arquivo que a coleta guardou, para a
 * triagem levá-lo ao acervo, e abrirNoDrive entrega um vídeo em fluxo, para ela mostrá-lo (lib/acervo/triagem.ts).
 */

export const ESCOPOS_DO_ACERVO = 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/spreadsheets'

/** As partes têm de ser múltiplas de 256 KiB (regra do envio retomável); 8 MiB é o que o Google sugere. */
const PARTE = 8 * 1024 * 1024
const TEMPO_DA_PARTE_MS = 120_000

export type ArquivoNoDrive = { id: string; link: string; tamanho: number }

async function motivo(r: Response): Promise<string> {
  const corpo = await r.json().catch(() => null) as { error?: { message?: string; errors?: { reason?: string }[] } } | null
  const razao = corpo?.error?.errors?.[0]?.reason
  if (r.status === 404) return 'A pasta do acervo não foi encontrada: confira o id da pasta e se a conta de serviço é membro do Drive compartilhado.'
  if (r.status === 403 && razao === 'storageQuotaExceeded') return 'O Drive está cheio (ou a pasta não fica num Drive compartilhado: conta de serviço não tem espaço próprio).'
  if (r.status === 403) return `O Google recusou o envio ao Drive (${razao ?? 'sem permissão'}): a conta de serviço precisa ser Gestor de conteúdo do Drive compartilhado, e a API do Drive tem de estar ativada.`
  return `O Google Drive recusou o envio (${r.status}${corpo?.error?.message ? `: ${corpo.error.message.slice(0, 160)}` : ''}).`
}

/**
 * Manda o corpo para a pasta. `tamanho`, quando conhecido, só serve de conferência: o total vai na
 * última parte, e o Google devolve o tamanho gravado.
 */
export async function enviarEmFluxoAoDrive(token: string, p: { nome: string; mime: string; pastaId: string; descricao?: string }, corpo: ReadableStream<Uint8Array>): Promise<ArquivoNoDrive> {
  const leitor = corpo.getReader()
  try {
    const inicio = await fetch(apiDoGoogle('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,webViewLink,size'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': p.mime },
      body: JSON.stringify({ name: p.nome, parents: [p.pastaId], mimeType: p.mime, ...(p.descricao ? { description: p.descricao.slice(0, 1000) } : {}) }),
      cache: 'no-store', signal: AbortSignal.timeout(30_000),
    })
    if (!inicio.ok) throw new ErroDoGoogle(await motivo(inicio), inicio.status)
    const sessao = inicio.headers.get('location')
    if (!sessao) throw new ErroDoGoogle('O Google Drive não abriu o envio (sem o endereço da sessão).')

    let enviado = 0
    let guardado: Uint8Array[] = []
    let noGuardado = 0
    let acabou = false
    // Lê até juntar uma parte inteira (ou o fim) e manda: na memória fica uma parte por vez.
    while (true) {
      while (!acabou && noGuardado < PARTE) {
        const { done, value } = await leitor.read()
        if (done) acabou = true
        else if (value?.length) { guardado.push(value); noGuardado += value.length }
      }
      const tudo = Buffer.concat(guardado, noGuardado)
      // Fora da última, a parte é cortada no múltiplo de 8 MiB; o que sobra abre a próxima.
      const agora = acabou ? tudo : tudo.subarray(0, PARTE)
      const sobra = acabou ? null : tudo.subarray(PARTE)
      guardado = sobra?.length ? [sobra] : []
      noGuardado = sobra?.length ?? 0
      const total = acabou ? String(enviado + agora.length) : '*'
      if (acabou && enviado + agora.length === 0) throw new ErroDoGoogle('O arquivo veio vazio.')
      const r = await fetch(sessao, {
        method: 'PUT',
        headers: { 'Content-Length': String(agora.length), 'Content-Range': agora.length ? `bytes ${enviado}-${enviado + agora.length - 1}/${total}` : `bytes */${total}` },
        body: new Uint8Array(agora), cache: 'no-store', signal: AbortSignal.timeout(TEMPO_DA_PARTE_MS),
      })
      enviado += agora.length
      if (r.status === 308) { if (acabou) throw new ErroDoGoogle('O Google Drive não concluiu o envio.'); continue }
      if (!r.ok) throw new ErroDoGoogle(await motivo(r), r.status)
      const dados = await r.json().catch(() => null) as { id?: string; webViewLink?: string; size?: string } | null
      if (!dados?.id) throw new ErroDoGoogle('O Google Drive não devolveu o arquivo criado.')
      return { id: dados.id, link: dados.webViewLink ?? `https://drive.google.com/file/d/${dados.id}/view`, tamanho: Number(dados.size ?? enviado) }
    }
  } finally {
    await leitor.cancel().catch(() => undefined)
  }
}

/** A pasta existe e a conta enxerga? Devolve o nome, ou lança com o motivo (para a tela de configuração). */
export async function conferirPastaDoDrive(token: string, pastaId: string): Promise<{ nome: string; emDriveCompartilhado: boolean }> {
  const r = await fetch(apiDoGoogle(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(pastaId)}?supportsAllDrives=true&fields=id,name,mimeType,driveId,trashed`), {
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new ErroDoGoogle(await motivo(r), r.status)
  const d = await r.json() as { name?: string; mimeType?: string; driveId?: string; trashed?: boolean }
  if (d.mimeType !== 'application/vnd.google-apps.folder') throw new ErroDoGoogle('O id informado não é de uma pasta do Drive.')
  if (d.trashed) throw new ErroDoGoogle('A pasta do acervo está na lixeira do Drive.')
  return { nome: d.name ?? 'pasta', emDriveCompartilhado: Boolean(d.driveId) }
}

// A consulta vai depois do apiDoGoogle: com o servidor de teste, ele devolve só o caminho.
const enderecoDoConteudo = (arquivoId: string) => `${apiDoGoogle(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(arquivoId)}`)}?alt=media&supportsAllDrives=true`

/** A leitura que o Google recusou, como ErroDoGoogle com o status (o corpo da resposta é consumido). */
async function erroDaLeitura(r: Response): Promise<ErroDoGoogle> {
  const corpo = await r.json().catch(() => null) as { error?: { errors?: { reason?: string }[] } } | null
  const razao = corpo?.error?.errors?.[0]?.reason
  if (r.status === 404) return new ErroDoGoogle('O arquivo não está mais ao alcance do Palácio no Google Drive (foi apagado ou movido, ou o Drive foi conectado com outra conta).', 404)
  if (r.status === 401) return new ErroDoGoogle('O Google recusou a credencial do Drive. Tente de novo em instantes.', 401)
  if (r.status === 403) return new ErroDoGoogle(`O Google Drive recusou a leitura do arquivo (${razao ?? 'sem permissão'}).`, 403)
  return new ErroDoGoogle(`O Google Drive não entregou o arquivo (${r.status}).`, r.status)
}

/**
 * Lê o conteúdo de um arquivo do Drive (alt=media) para a memória, até o teto: o tamanho é conferido
 * pelo cabeçalho e de novo enquanto os bytes chegam, então um arquivo enorme não ocupa a memória.
 * Serve a Drive compartilhado. Usado pela triagem da coleta (lib/acervo/triagem.ts), com o token da coleta.
 *
 * Lança ErroDoGoogle com o status: 404 (o arquivo saiu do Drive), 413 (passa do teto), 401 e 403
 * (credencial ou permissão) e os demais como vieram.
 */
export async function baixarDoDrive(token: string, arquivoId: string, opcoes: { tetoBytes: number; tempoMs?: number }): Promise<{ conteudo: Buffer; tipo: string | null }> {
  const grande = () => new ErroDoGoogle('O arquivo é grande demais para ser lido do Google Drive por aqui.', 413)
  const r = await fetch(enderecoDoConteudo(arquivoId), {
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(opcoes.tempoMs ?? 90_000),
  })
  if (!r.ok) throw await erroDaLeitura(r)
  if (Number(r.headers.get('content-length') ?? 0) > opcoes.tetoBytes) {
    await r.body?.cancel().catch(() => undefined)
    throw grande()
  }
  if (!r.body) return { conteudo: Buffer.alloc(0), tipo: r.headers.get('content-type') }
  const leitor = r.body.getReader()
  const partes: Uint8Array[] = []
  let lido = 0
  try {
    while (true) {
      const { done, value } = await leitor.read()
      if (done) break
      if (!value?.length) continue
      lido += value.length
      if (lido > opcoes.tetoBytes) throw grande()
      partes.push(value)
    }
  } finally {
    await leitor.cancel().catch(() => undefined)
  }
  return { conteudo: Buffer.concat(partes, lido), tipo: r.headers.get('content-type') }
}

/**
 * Abre o conteúdo de um arquivo do Drive EM FLUXO (alt=media), sem guardar nada na memória: é assim
 * que a triagem mostra um vídeo. `faixa` é o cabeçalho Range do navegador, que pede o vídeo aos
 * pedaços (o Safari do iPhone só toca assim): o Google responde 206, com o pedaço.
 *
 * Devolve a resposta do Google para quem chama repassar: 200 (inteiro), 206 (o pedaço) ou 416 (o
 * pedaço pedido não existe; o corpo já vem consumido). Lança ErroDoGoogle nos outros casos, como
 * baixarDoDrive. `sinal` interrompe a leitura quando o navegador desiste (a pessoa fechou o vídeo).
 */
export async function abrirNoDrive(token: string, arquivoId: string, opcoes: { faixa?: string | null; sinal?: AbortSignal } = {}): Promise<Response> {
  const r = await fetch(enderecoDoConteudo(arquivoId), {
    // Sem compressão: o tamanho e o intervalo que o Google anuncia têm de ser os dos bytes que passam.
    headers: { Authorization: `Bearer ${token}`, 'Accept-Encoding': 'identity', ...(opcoes.faixa ? { Range: opcoes.faixa } : {}) }, cache: 'no-store', signal: opcoes.sinal,
  })
  if (r.status === 416) {
    await r.body?.cancel().catch(() => undefined)
    return r
  }
  if (!r.ok) throw await erroDaLeitura(r)
  return r
}

/** Leva um arquivo da raiz do Meu Drive para dentro de uma pasta (a planilha recém-criada nasce na raiz). */
export async function moverParaAPasta(token: string, arquivoId: string, pastaId: string): Promise<void> {
  const r = await fetch(apiDoGoogle(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(arquivoId)}?addParents=${encodeURIComponent(pastaId)}&removeParents=root&supportsAllDrives=true&fields=id`), {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store', signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new ErroDoGoogle(await motivo(r), r.status)
}
