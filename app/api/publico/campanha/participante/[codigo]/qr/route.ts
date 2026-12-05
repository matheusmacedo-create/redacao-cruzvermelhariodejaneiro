import QRCode from 'qrcode'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehCodigo, urlDoQr } from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** O QR do estabelecimento em PNG grande, para a gráfica (ARQUITETURA §7.41). Só de cadastro ativo. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!ehCodigo(codigo)) return new NextResponse('Código inválido.', { status: 404 })
  const { data } = await createAdminClient().from('captacao_estabelecimentos').select('situacao').eq('codigo', codigo).maybeSingle()
  if (!data || data.situacao !== 'ativo') return new NextResponse('Código não encontrado.', { status: 404 })
  const png = await QRCode.toBuffer(urlDoQr(codigo), { errorCorrectionLevel: 'M', margin: 2, width: 1200, color: { dark: '#1a1a1a', light: '#ffffff' } })
  return new NextResponse(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="qr-desengasgo-${codigo}.png"`, 'Cache-Control': 'public, max-age=86400' },
  })
}
