import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DESTINO_DO_QR, ehCodigo, ehRobo } from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A leitura do QR do cartaz (ARQUITETURA §7.41). O site manda para cá o
 * endereço curto /desengasgo/c/<código>; aqui a leitura é contada e a pessoa
 * segue para o guia do desengasgo. A pessoa é atendida sempre: código errado,
 * banco fora do ar ou robô só deixam de contar. Nada de quem leu é gravado.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (ehCodigo(codigo) && !ehRobo(request.headers.get('user-agent'))) {
    try {
      const { error } = await createAdminClient().rpc('captacao_contar_leitura', { p_codigo: codigo })
      if (error) console.error('[captacao] leitura não contada:', error.message)
    } catch (causa) {
      console.error('[captacao] leitura não contada:', causa instanceof Error ? causa.message : causa)
    }
  }
  return NextResponse.redirect(DESTINO_DO_QR, { status: 302, headers: { 'Cache-Control': 'no-store' } })
}
