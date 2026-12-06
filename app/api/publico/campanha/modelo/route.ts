import { NextResponse, type NextRequest } from 'next/server'
import { modeloDe } from '@/lib/captacao/modelos'
import { arteDoModelo, respostaDoPdf } from '@/lib/captacao/modelos-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * O download público do cartaz (ARQUITETURA §7.41): `?m=retrato-a4`. O site
 * manda para cá o endereço /desengasgo/cartaz/<modelo>.pdf. É a arte como
 * veio, com o QR dela, que abre o guia do site: serve a quem não tem
 * estabelecimento (escola, condomínio, casa). O cartaz com o QR da casa, que
 * conta as leituras, sai no comprovante, pela rota `participante/<código>/modelo`.
 * Nada é guardado de quem baixa.
 */
export async function GET(request: NextRequest) {
  const modelo = modeloDe(request.nextUrl.searchParams.get('m'))
  if (!modelo || modelo.para !== 'casa') return new NextResponse('Modelo não encontrado.', { status: 404 })
  try {
    return respostaDoPdf(await arteDoModelo(modelo), `cartaz-desengasgo-${modelo.id}.pdf`, 'public, max-age=3600')
  } catch (e) {
    console.error('[captacao] download do cartaz:', e instanceof Error ? e.message : e)
    return new NextResponse('Não foi possível baixar o cartaz agora. Tente de novo em instantes.', { status: 503 })
  }
}
