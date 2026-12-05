import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DESTINO_DO_QR, ehCodigo, ehRobo, paginaDoQr } from '@/lib/captacao/estabelecimentos'
import { aparelhoDoAgente, lerLeituraContada, saidasDoQr, type LeituraContada } from '@/lib/captacao/qr'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A leitura de um QR da campanha (ARQUITETURA §7.41). O site manda para cá o
 * endereço curto /desengasgo/c/<código>: o código único de uma peça (cartaz,
 * banheiro, mesa…), o de um lote ou o código geral da casa. A leitura é contada
 * (a primeira ativa o cadastro) e vira uma visita, com a hora, a peça e o tipo
 * de aparelho; os botões da página marcam nela o que a pessoa tocou depois
 * (lib/captacao/qr.ts). A pessoa é atendida sempre: código errado, cadastro
 * oculto ou não confirmado e robô só deixam de contar; com o banco fora do ar,
 * segue para o guia do site. Nada de quem leu é gravado.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  let leitura: LeituraContada | null = null
  try {
    const agente = request.headers.get('user-agent')
    if (ehCodigo(codigo) && !ehRobo(agente)) {
      const { data, error } = await createAdminClient().rpc('captacao_registrar_leitura', { p_codigo: codigo, p_aparelho: aparelhoDoAgente(agente) })
      if (error) console.error('[captacao] leitura não contada:', error.message)
      else leitura = lerLeituraContada(data)
    }
  } catch (causa) {
    console.error('[captacao] leitura do QR:', causa instanceof Error ? causa.message : causa)
    return NextResponse.redirect(DESTINO_DO_QR, { status: 302, headers: { 'Cache-Control': 'no-store' } })
  }
  const pagina = paginaDoQr(leitura?.nome ?? null, saidasDoQr(leitura ? { ...leitura, codigoLido: codigo } : null))
  return new NextResponse(pagina, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}
