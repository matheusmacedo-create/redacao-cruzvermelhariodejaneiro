import QRCode from 'qrcode'
import { NextResponse, type NextRequest } from 'next/server'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createClient } from '@/lib/supabase/server'
import { ehCodigo, urlDoQr } from '@/lib/captacao/estabelecimentos'

export const dynamic = 'force-dynamic'

/** O QR de um lote de parceiro em PNG grande, para a gráfica (aba "Leituras do QR"). Só a administração baixa. */
export async function GET(request: NextRequest) {
  const context = await requireWorkspace()
  if (!pode(context.role, 'captacao.gerenciar')) return new NextResponse('Sem permissão.', { status: 403 })
  const codigo = (request.nextUrl.searchParams.get('codigo') ?? '').toUpperCase()
  if (!ehCodigo(codigo)) return new NextResponse('Código inválido.', { status: 404 })
  // Leitura pelo cliente da pessoa: o RLS só deixa a administração do espaço ver.
  const { data } = await (await createClient()).from('captacao_qrs').select('peca').eq('workspace_id', context.workspace.id as string).eq('codigo', codigo).is('estabelecimento_id', null).maybeSingle()
  if (!data) return new NextResponse('Lote não encontrado.', { status: 404 })
  const png = await QRCode.toBuffer(urlDoQr(codigo), { errorCorrectionLevel: 'M', margin: 2, width: 1200, color: { dark: '#1a1a1a', light: '#ffffff' } })
  return new NextResponse(new Uint8Array(png), {
    headers: { 'Content-Type': 'image/png', 'Content-Disposition': `attachment; filename="qr-desengasgo-lote-${codigo}-${data.peca as string}.png"`, 'Cache-Control': 'no-store' },
  })
}
