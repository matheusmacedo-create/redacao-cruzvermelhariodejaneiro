import { NextResponse, type NextRequest } from 'next/server'
import { obterWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { miniaturaDaEntrada } from '@/lib/acervo/triagem'

/**
 * A miniatura de uma foto da coleta, para a tela de triagem (/acervo/coleta): WebP de até 480 px
 * (1280 px com `?grande=1`, para a foto aberta), feita na hora a partir do arquivo no Google Drive.
 * O link do Drive e o telefone de quem enviou nunca saem daqui: a resposta é só a imagem.
 *
 * Só para quem faz a triagem (`acervo.gerenciar`, que é quem já tem `acervo.ver`), e só entrada do
 * espaço de quem pede. São fotos que ainda ninguém conferiu: quem só consulta o acervo não as vê.
 *
 * 204: não há miniatura (vídeo, HEIC, arquivo enorme, o Drive não respondeu) e a tela mostra o ícone.
 * O cache é só do navegador de quem pediu: a entrada não muda, então o mesmo endereço é sempre a
 * mesma imagem.
 */

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!ID.test(id)) return new NextResponse('Não encontrado', { status: 404 })
  const context = await obterWorkspace()
  if (!context) return new NextResponse('Sessão expirada', { status: 401 })
  if (!pode(context.role, 'acervo.ver') || !pode(context.role, 'acervo.gerenciar')) return new NextResponse('Não encontrado', { status: 404 })

  const miniatura = await miniaturaDaEntrada(createAdminClient(), context.workspace.id, id, { grande: request.nextUrl.searchParams.get('grande') === '1' })
  if (miniatura === 'nao-encontrada') return new NextResponse('Não encontrado', { status: 404 })
  // Sem miniatura agora pode ser falha passageira do Drive: o navegador pergunta de novo na próxima visita.
  if (miniatura === 'sem-miniatura') return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } })
  return new NextResponse(new Uint8Array(miniatura.bytes), {
    headers: {
      'Content-Type': 'image/webp',
      'Content-Length': String(miniatura.bytes.length),
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  })
}
