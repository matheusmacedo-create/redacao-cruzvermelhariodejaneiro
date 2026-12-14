import 'server-only'

import { del, get, put } from '@vercel/blob'
import { NextResponse } from 'next/server'
import sharp from 'sharp'
import type { createAdminClient } from '@/lib/supabase/admin'
import { farejarTipo } from '@/lib/midia/regras'
import { LADO_DA_FOTO_DO_CARTAZ, caminhoDaFotoDoCartaz, ehSituacaoDaFoto, type FotoNoBanco } from './fotos'

/**
 * O lado do servidor da foto do cartaz (ARQUITETURA §7.41): tratar a imagem,
 * guardar no Blob privado, ler para a tela e para a página, decidir e entregar.
 * Quem chama já conferiu quem pode (a rota pública, o código e os limites; a
 * ação da tela, a permissão).
 */

type Cliente = ReturnType<typeof createAdminClient>
type Linha = Record<string, unknown>

const PIXELS_NA_ENTRADA = 120_000_000
const ABRE = new Set(['jpeg', 'png', 'webp'])

/**
 * A foto como vai ao Blob: só o que o conteúdo confirma ser JPEG, PNG ou WebP,
 * girada pelo EXIF, com o maior lado em LADO_DA_FOTO_DO_CARTAZ, em JPEG e sem
 * metadado nenhum (o sharp não copia EXIF nem o GPS de onde a foto foi tirada).
 * null quando o arquivo não é foto ou não abre.
 */
export async function normalizarFotoDoCartaz(entrada: Uint8Array): Promise<{ bytes: Buffer; largura: number; altura: number } | null> {
  if (!ABRE.has(farejarTipo(entrada))) return null
  try {
    const { data, info } = await sharp(entrada, { limitInputPixels: PIXELS_NA_ENTRADA, autoOrient: true })
      .resize({ width: LADO_DA_FOTO_DO_CARTAZ, height: LADO_DA_FOTO_DO_CARTAZ, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true })
    return data.length ? { bytes: data, largura: info.width, altura: info.height } : null
  } catch {
    return null
  }
}

/** Apagar o arquivo é melhor esforço: o banco já não aponta para ele. */
export async function apagarArquivosDeFoto(caminhos: (string | null | undefined)[]) {
  const validos = caminhos.filter((c): c is string => typeof c === 'string' && c.startsWith('captacao/fotos/'))
  if (!validos.length) return
  try {
    await del(validos)
  } catch (causa) {
    console.error('[captacao] foto não apagada do Blob:', causa instanceof Error ? causa.message : causa)
  }
}

/** Guarda a foto já tratada e grava a linha, pendente. Se o banco recusar, o arquivo sai do Blob. */
export async function guardarFotoDoCartaz(cliente: Cliente, p: { workspaceId: string; estabelecimentoId: string; foto: { bytes: Buffer; largura: number; altura: number }; consentimento: string; ip: string | null }): Promise<{ id: string } | { erro: string }> {
  const id = crypto.randomUUID()
  const blob = await put(caminhoDaFotoDoCartaz(p.workspaceId, p.estabelecimentoId, id), p.foto.bytes, { access: 'private', addRandomSuffix: false, contentType: 'image/jpeg' })
  const { error } = await cliente.from('captacao_fotos').insert({
    id, workspace_id: p.workspaceId, estabelecimento_id: p.estabelecimentoId, caminho: blob.pathname, largura: p.foto.largura, altura: p.foto.altura,
    consentimento: p.consentimento, ip: p.ip,
  })
  if (error) {
    await apagarArquivosDeFoto([blob.pathname])
    return { erro: error.message }
  }
  return { id }
}

const fotoDaLinha = (l: Linha): FotoNoBanco | null => (ehSituacaoDaFoto(l.situacao) ? {
  id: l.id as string, estabelecimentoId: l.estabelecimento_id as string, situacao: l.situacao, temArquivo: Boolean(l.caminho),
  largura: typeof l.largura === 'number' ? l.largura : null, altura: typeof l.altura === 'number' ? l.altura : null,
  criadaEm: l.created_at as string, decididaEm: (l.decidida_em as string | null) ?? null,
} : null)

const COLUNAS = 'id,estabelecimento_id,situacao,caminho,largura,altura,created_at,decidida_em'

/** As fotos em conferência e as publicadas do espaço (as recusadas não interessam à tela nem à página), da mais nova à mais antiga. */
export async function lerFotosDoCartaz(cliente: Cliente, workspaceId: string): Promise<FotoNoBanco[]> {
  const { data, error } = await cliente.from('captacao_fotos').select(COLUNAS).eq('workspace_id', workspaceId).in('situacao', ['pendente', 'aprovada'])
    .order('created_at', { ascending: false }).order('id').limit(1000)
  if (error) throw new Error(`Não foi possível ler as fotos dos cartazes: ${error.message}`)
  return ((data ?? []) as Linha[]).flatMap((l) => { const f = fotoDaLinha(l); return f ? [f] : [] })
}

/**
 * As fotos de uma casa, para o comprovante dizer em que pé está: a publicada e as que esperam conferência (sempre
 * todas, e são poucas) e a mais recente de qualquer situação, que diz se a última foi recusada. As recusadas antigas
 * não interessam, então o histórico pode crescer sem a publicada sumir do comprovante.
 */
export async function lerFotosDaCasa(cliente: Cliente, estabelecimentoId: string): Promise<FotoNoBanco[]> {
  const [vivas, ultima] = await Promise.all([
    cliente.from('captacao_fotos').select(COLUNAS).eq('estabelecimento_id', estabelecimentoId).in('situacao', ['pendente', 'aprovada']).order('created_at', { ascending: false }).limit(50),
    cliente.from('captacao_fotos').select(COLUNAS).eq('estabelecimento_id', estabelecimentoId).order('created_at', { ascending: false }).limit(1),
  ])
  const falha = vivas.error ?? ultima.error
  if (falha) throw new Error(falha.message)
  const porId = new Map<string, FotoNoBanco>()
  for (const l of [...(vivas.data ?? []), ...(ultima.data ?? [])] as Linha[]) { const f = fotoDaLinha(l); if (f) porId.set(f.id, f) }
  return [...porId.values()]
}

/**
 * A decisão da equipe. Aprovar publica a foto e tira a que estava publicada
 * daquela casa (uma por estabelecimento). Recusar serve à foto em conferência
 * e à publicada (retirar): o arquivo é apagado e fica só a linha, para o dono
 * ler no comprovante que ela não foi aceita.
 */
export async function decidirFotoDoCartaz(cliente: Cliente, p: { workspaceId: string; id: string; decisao: 'aprovar' | 'recusar'; ator: string }): Promise<void> {
  const { data: foto, error } = await cliente.from('captacao_fotos').select('id,estabelecimento_id,situacao,caminho').eq('id', p.id).eq('workspace_id', p.workspaceId).maybeSingle()
  if (error) throw new Error(error.message)
  if (!foto || !ehSituacaoDaFoto(foto.situacao)) throw new Error('Foto não encontrada.')
  const agora = new Date().toISOString()
  if (p.decisao === 'recusar') {
    if (foto.situacao === 'recusada') return
    const { error: falha } = await cliente.from('captacao_fotos').update({ situacao: 'recusada', caminho: null, decidida_em: agora, decidida_por: p.ator }).eq('id', p.id).eq('workspace_id', p.workspaceId)
    if (falha) throw new Error(falha.message)
    await apagarArquivosDeFoto([foto.caminho as string | null])
    return
  }
  if (foto.situacao === 'aprovada') return
  if (foto.situacao !== 'pendente' || !foto.caminho) throw new Error('Esta foto já foi recusada. Peça ao estabelecimento para enviar outra.')
  // O banco só aceita uma aprovada por estabelecimento, e aqui não há transação. Então a publicada de antes é
  // rebaixada (com o arquivo ainda guardado), a nova é aprovada e só então a antiga é apagada. Se a aprovação
  // falhar, ou se a foto deixou de estar pendente no meio do caminho, a antiga volta a ser a publicada.
  const casa = foto.estabelecimento_id as string
  const { data: antigas, error: falhaAoRebaixar } = await cliente.from('captacao_fotos').update({ situacao: 'recusada' })
    .eq('estabelecimento_id', casa).eq('workspace_id', p.workspaceId).eq('situacao', 'aprovada').neq('id', p.id).select('id,caminho')
  if (falhaAoRebaixar) throw new Error(falhaAoRebaixar.message)
  const { data: aprovada, error: falha } = await cliente.from('captacao_fotos').update({ situacao: 'aprovada', decidida_em: agora, decidida_por: p.ator })
    .eq('id', p.id).eq('workspace_id', p.workspaceId).eq('situacao', 'pendente').select('id').maybeSingle()
  if (falha || !aprovada) {
    const ids = (antigas ?? []).map((a) => a.id as string)
    if (ids.length) {
      const { error: falhaAoVoltar } = await cliente.from('captacao_fotos').update({ situacao: 'aprovada' }).in('id', ids).eq('workspace_id', p.workspaceId)
      if (falhaAoVoltar) console.error('[captacao] a foto publicada de antes não voltou:', falhaAoVoltar.message)
    }
    throw new Error(falha ? falha.message : 'Esta foto já foi decidida por outra pessoa. Atualize a página.')
  }
  const idsDasAntigas = (antigas ?? []).map((a) => a.id as string)
  if (idsDasAntigas.length) {
    const { error: falhaAoApagar } = await cliente.from('captacao_fotos').delete().in('id', idsDasAntigas).eq('workspace_id', p.workspaceId)
    // A nova já está publicada; a antiga fica como recusada e some da tela. Só o arquivo sobra, e é apagado abaixo.
    if (falhaAoApagar) console.error('[captacao] a foto anterior não foi apagada:', falhaAoApagar.message)
  }
  await apagarArquivosDeFoto((antigas ?? []).map((a) => a.caminho as string | null))
}

/** Os arquivos das fotos de uma casa, para apagar do Blob quando o cadastro é excluído (as linhas saem em cascata). */
export async function caminhosDasFotosDaCasa(cliente: Cliente, estabelecimentoId: string): Promise<string[]> {
  const { data, error } = await cliente.from('captacao_fotos').select('caminho').eq('estabelecimento_id', estabelecimentoId).not('caminho', 'is', null)
  // Sem a lista, os arquivos ficariam órfãos no Blob: quem chama desiste da exclusão e a pessoa tenta de novo.
  if (error) throw new Error(`Não foi possível ler as fotos do estabelecimento: ${error.message}`)
  return (data ?? []).map((l) => l.caminho as string)
}

/** Entrega o arquivo do Blob privado, com o cache que quem chama escolhe. */
export async function servirFotoDoCartaz(caminho: string | null | undefined, request: Request, cache: string): Promise<Response> {
  const naoAchada = () => new NextResponse('Não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  if (!caminho) return naoAchada()
  let result: Awaited<ReturnType<typeof get>>
  try {
    result = await get(caminho, { access: 'private', ifNoneMatch: request.headers.get('if-none-match') ?? undefined })
  } catch (causa) {
    // Falha do armazenamento não é foto que não existe: quem pede tenta de novo, e nada fica no cache.
    console.error('[captacao] foto não lida do Blob:', causa instanceof Error ? causa.message : causa)
    return new NextResponse('Indisponível', { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!result) return naoAchada()
  if (result.statusCode === 304) return new NextResponse(null, { status: 304, headers: { ETag: result.blob.etag, 'Cache-Control': cache } })
  return new NextResponse(result.stream, {
    headers: { 'Content-Type': 'image/jpeg', ETag: result.blob.etag, 'Cache-Control': cache, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' },
  })
}
