import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DESTINO_DO_QR, ehCodigo, ehRobo, paginaDoQr } from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A leitura do QR do cartaz (ARQUITETURA §7.41). O site manda para cá o
 * endereço curto /desengasgo/c/<código>. A leitura é contada (a primeira ativa
 * o cadastro) e a pessoa recebe a página de um minuto com o passo a passo e o
 * nome da casa. Ela é atendida sempre: código errado, cadastro oculto ou não
 * confirmado e robô só deixam de contar; com o banco fora do ar, segue para o
 * guia do site. Nada de quem leu é gravado.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  let nome: string | null = null
  try {
    if (ehCodigo(codigo)) {
      const admin = createAdminClient()
      if (!ehRobo(request.headers.get('user-agent'))) {
        const { error } = await admin.rpc('captacao_contar_leitura', { p_codigo: codigo })
        if (error) console.error('[captacao] leitura não contada:', error.message)
      }
      const { data } = await admin.from('captacao_estabelecimentos').select('nome,situacao,confirmado_em').eq('codigo', codigo).maybeSingle()
      if (data && data.situacao === 'ativo' && data.confirmado_em) nome = data.nome as string
    }
  } catch (causa) {
    console.error('[captacao] leitura do QR:', causa instanceof Error ? causa.message : causa)
    return NextResponse.redirect(DESTINO_DO_QR, { status: 302, headers: { 'Cache-Control': 'no-store' } })
  }
  return new NextResponse(paginaDoQr(nome), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}
