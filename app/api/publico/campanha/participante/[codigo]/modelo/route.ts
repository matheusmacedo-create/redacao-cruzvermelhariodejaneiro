import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehCodigo, urlDoQr } from '@/lib/captacao/estabelecimentos'
import { modeloDe } from '@/lib/captacao/modelos'
import { gerarPdfDoModelo, respostaDoPdf } from '@/lib/captacao/modelos-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Um modelo do cartaz em PDF, com o QR do estabelecimento no lugar do QR da
 * arte (ARQUITETURA §7.41): `?m=retrato-a4`. Só de cadastro ativo e só os
 * modelos do comprovante (o que tem as logos dos parceiros sai no lote, pela
 * tela da equipe). O QR é o geral da casa, o mesmo do comprovante.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!ehCodigo(codigo)) return new NextResponse('Código inválido.', { status: 404 })
  const modelo = modeloDe(request.nextUrl.searchParams.get('m'))
  if (!modelo || modelo.para !== 'casa') return new NextResponse('Modelo não encontrado.', { status: 404 })
  const { data } = await createAdminClient().from('captacao_estabelecimentos').select('nome,situacao').eq('codigo', codigo).maybeSingle()
  if (!data || data.situacao !== 'ativo') return new NextResponse('Código não encontrado.', { status: 404 })
  try {
    const pdf = await gerarPdfDoModelo(modelo, { urlNoQr: urlDoQr(codigo), titulo: `Cartaz do desengasgo: ${data.nome as string}` })
    return respostaDoPdf(pdf, `cartaz-desengasgo-${codigo}-${modelo.id}.pdf`, 'private, max-age=3600')
  } catch (e) {
    console.error('[captacao] modelo do cartaz:', e instanceof Error ? e.message : e)
    return new NextResponse('Não foi possível gerar o cartaz agora. Tente de novo em instantes.', { status: 503 })
  }
}
