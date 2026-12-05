import QRCode from 'qrcode'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehCodigo, urlDoQr } from '@/lib/captacao/estabelecimentos'
import { ehPeca, exemplarValido } from '@/lib/captacao/qr'
import { codigoDoQrDaCasa } from '@/lib/captacao/qr-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * O QR do estabelecimento em PNG grande, para a gráfica (ARQUITETURA §7.41). Só
 * de cadastro ativo. Sem `peca`, é o QR geral da casa. Com `?peca=mesa&n=7`, é
 * o QR único daquela peça e daquele exemplar: o código é sorteado no primeiro
 * pedido e é sempre o mesmo depois (lib/captacao/qr.ts diz quantos exemplares
 * cada peça aceita).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!ehCodigo(codigo)) return new NextResponse('Código inválido.', { status: 404 })
  const admin = createAdminClient()
  const { data } = await admin.from('captacao_estabelecimentos').select('id,workspace_id,campanha,situacao').eq('codigo', codigo).maybeSingle()
  if (!data || data.situacao !== 'ativo') return new NextResponse('Código não encontrado.', { status: 404 })

  const peca = request.nextUrl.searchParams.get('peca')
  let noQr = codigo
  let nome = `qr-desengasgo-${codigo}`
  if (peca !== null) {
    if (!ehPeca(peca)) return new NextResponse('Peça não encontrada.', { status: 404 })
    const exemplar = exemplarValido(peca, request.nextUrl.searchParams.get('n') ?? '1')
    if (!exemplar) return new NextResponse('Número fora do intervalo desta peça.', { status: 400 })
    const unico = await codigoDoQrDaCasa(admin, { id: data.id as string, workspaceId: data.workspace_id as string, campanha: data.campanha as string }, peca, exemplar)
    if (!unico) return new NextResponse('Não foi possível gerar o QR agora. Tente de novo em instantes.', { status: 503 })
    noQr = unico
    nome += `-${peca}-${exemplar}`
  }
  const png = await QRCode.toBuffer(urlDoQr(noQr), { errorCorrectionLevel: 'M', margin: 2, width: 1200, color: { dark: '#1a1a1a', light: '#ffffff' } })
  return new NextResponse(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="${nome}.png"`, 'Cache-Control': 'private, max-age=3600' },
  })
}
