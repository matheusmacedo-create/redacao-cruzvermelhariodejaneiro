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

/** Leva um arquivo da raiz do Meu Drive para dentro de uma pasta (a planilha recém-criada nasce na raiz). */
export async function moverParaAPasta(token: string, arquivoId: string, pastaId: string): Promise<void> {
  const r = await fetch(apiDoGoogle(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(arquivoId)}?addParents=${encodeURIComponent(pastaId)}&removeParents=root&supportsAllDrives=true&fields=id`), {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store', signal: AbortSignal.timeout(15_000),
  })
  if (!r.ok) throw new ErroDoGoogle(await motivo(r), r.status)
}
