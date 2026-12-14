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

/** Todas as fotos de uma casa, para o comprovante dizer em que pé está. */
export async function lerFotosDaCasa(cliente: Cliente, estabelecimentoId: string): Promise<FotoNoBanco[]> {
  const { data, error } = await cliente.from('captacao_fotos').select(COLUNAS).eq('estabelecimento_id', estabelecimentoId).order('created_at', { ascending: false }).limit(50)
  if (error) throw new Error(error.message)
  return ((data ?? []) as Linha[]).flatMap((l) => { const f = fotoDaLinha(l); return f ? [f] : [] })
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
  // A publicada de antes sai primeiro: o banco só aceita uma aprovada por estabelecimento.
  const { data: antigas, error: falhaAoTirar } = await cliente.from('captacao_fotos').delete()
    .eq('estabelecimento_id', foto.estabelecimento_id as string).eq('workspace_id', p.workspaceId).eq('situacao', 'aprovada').neq('id', p.id).select('caminho')
  if (falhaAoTirar) throw new Error(falhaAoTirar.message)
  const { error: falha } = await cliente.from('captacao_fotos').update({ situacao: 'aprovada', decidida_em: agora, decidida_por: p.ator }).eq('id', p.id).eq('workspace_id', p.workspaceId).eq('situacao', 'pendente')
  if (falha) throw new Error(falha.message)
  await apagarArquivosDeFoto((antigas ?? []).map((a) => a.caminho as string | null))
}

/** Os arquivos das fotos de uma casa, para apagar do Blob quando o cadastro é excluído (as linhas saem em cascata). */
export async function caminhosDasFotosDaCasa(cliente: Cliente, estabelecimentoId: string): Promise<string[]> {
  const { data } = await cliente.from('captacao_fotos').select('caminho').eq('estabelecimento_id', estabelecimentoId).not('caminho', 'is', null)
  return (data ?? []).map((l) => l.caminho as string)
}

/** Entrega o arquivo do Blob privado, com o cache que quem chama escolhe. */
export async function servirFotoDoCartaz(caminho: string | null | undefined, request: Request, cache: string): Promise<Response> {
  const naoAchada = () => new NextResponse('Não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  if (!caminho) return naoAchada()
  const result = await get(caminho, { access: 'private', ifNoneMatch: request.headers.get('if-none-match') ?? undefined }).catch(() => null)
  if (!result) return naoAchada()
  if (result.statusCode === 304) return new NextResponse(null, { status: 304, headers: { ETag: result.blob.etag, 'Cache-Control': cache } })
  return new NextResponse(result.stream, {
    headers: { 'Content-Type': 'image/jpeg', ETag: result.blob.etag, 'Cache-Control': cache, 'Content-Disposition': 'inline', 'X-Content-Type-Options': 'nosniff' },
  })
}
