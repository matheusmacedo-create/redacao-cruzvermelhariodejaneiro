import { NextResponse, type NextRequest } from 'next/server'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehIdDeFoto } from '@/lib/captacao/fotos'
import { servirFotoDoCartaz } from '@/lib/captacao/fotos-servidor'

export const dynamic = 'force-dynamic'

/**
 * A foto do cartaz para a tela da equipe (aba Estabelecimentos), inclusive a
 * que ainda espera a conferência. Só para quem gerencia a captação, e só do
 * próprio espaço. Sem cache compartilhado: a foto pendente não é pública.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await requireWorkspace()
  if (!pode(context.role, 'captacao.gerenciar')) return new NextResponse('Sem permissão', { status: 403 })
  const id = (await params).id.toLowerCase()
  if (!ehIdDeFoto(id)) return new NextResponse('Não encontrado', { status: 404 })
  const { data, error } = await createAdminClient().from('captacao_fotos').select('caminho').eq('id', id).eq('workspace_id', context.workspace.id as string).maybeSingle()
  if (error) {
    console.error('[captacao] foto da tela:', error.message)
    return new NextResponse('Indisponível', { status: 503 })
  }
  return servirFotoDoCartaz((data?.caminho as string | null) ?? null, request, 'private, max-age=300')
}
