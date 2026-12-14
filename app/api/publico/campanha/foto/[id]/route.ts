import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehIdDeFoto } from '@/lib/captacao/fotos'
import { servirFotoDoCartaz } from '@/lib/captacao/fotos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A foto do cartaz, para a página da campanha e para o comprovante
 * (ARQUITETURA §7.41). Só entrega foto APROVADA pela equipe, de cadastro
 * ativo: em conferência, recusada, retirada ou de cadastro oculto responde
 * como foto que não existe. O cache é curto, para a retirada valer logo.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id.toLowerCase()
  const naoAchada = () => new NextResponse('Não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } })
  if (!ehIdDeFoto(id)) return naoAchada()
  const { data, error } = await createAdminClient().from('captacao_fotos').select('caminho,situacao,captacao_estabelecimentos!inner(situacao)').eq('id', id).maybeSingle()
  if (error) {
    console.error('[captacao] foto pública:', error.message)
    return new NextResponse('Indisponível', { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
  const casa = data?.captacao_estabelecimentos as { situacao?: string } | { situacao?: string }[] | undefined
  const situacaoDaCasa = Array.isArray(casa) ? casa[0]?.situacao : casa?.situacao
  if (!data || data.situacao !== 'aprovada' || situacaoDaCasa !== 'ativo') return naoAchada()
  return servirFotoDoCartaz(data.caminho as string | null, request, 'public, max-age=300, s-maxage=600')
}
