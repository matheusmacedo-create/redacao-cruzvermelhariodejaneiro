import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehCodigo } from '@/lib/captacao/estabelecimentos'
import { destinoDoToque, ehToque, ehVisita, type PecaLida } from '@/lib/captacao/qr'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Marca o toque na visita. Falha não segura a pessoa: ela segue para o destino do mesmo jeito. */
async function marcar(visita: string | null, toque: string | null) {
  if (!ehVisita(visita) || !ehToque(toque)) return
  try {
    const { error } = await createAdminClient().rpc('captacao_registrar_toque', { p_visita: visita, p_toque: toque })
    if (error) console.error('[captacao] toque não marcado:', error.message)
  } catch (causa) {
    console.error('[captacao] toque:', causa instanceof Error ? causa.message : causa)
  }
}

/**
 * Os botões da página que o QR abre passam por aqui (ARQUITETURA §7.41): marca
 * na visita o que a pessoa tocou e manda ao destino, no site. O destino sai de
 * uma lista fixa (lib/captacao/qr.ts): nada do endereço que chega vira endereço
 * de saída, só a peça e o código de indicação, conferidos.
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams
  const toque = q.get('t')
  await marcar(q.get('v'), toque)
  const para = ehToque(toque) && toque !== 'compartilhou' ? toque : 'guia'
  const indicacao = (q.get('i') ?? '').toUpperCase()
  return NextResponse.redirect(destinoDoToque(para, { peca: q.get('p') as PecaLida | null, indicacao: ehCodigo(indicacao) ? indicacao : null }), { status: 302, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}

/** O botão "Compartilhar" avisa por aqui, sem sair da página. */
export async function POST(request: NextRequest) {
  const q = request.nextUrl.searchParams
  await marcar(q.get('v'), q.get('t'))
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
}
