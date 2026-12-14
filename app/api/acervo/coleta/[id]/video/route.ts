import { NextResponse, type NextRequest } from 'next/server'
import { obterWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { videoDaEntrada } from '@/lib/acervo/triagem'

/**
 * O vídeo de uma entrada da coleta, para quem faz a triagem assistir antes de decidir
 * (/acervo/coleta). Vem do Google Drive EM FLUXO, sem passar pela memória do servidor, e aos pedaços
 * quando o navegador pede assim (cabeçalho Range; o Safari do iPhone só toca desse jeito). O link do
 * Drive e o telefone de quem enviou nunca saem daqui: a resposta é só o vídeo.
 *
 * As mesmas portas da miniatura: só `acervo.gerenciar`, e só entrada do espaço de quem pede. O tipo
 * da resposta é sempre de vídeo (o da coleta), nunca o que o Drive disser, e o navegador não adivinha
 * outro (nosniff). Nada fica guardado no navegador.
 */

export const dynamic = 'force-dynamic'
// O vídeo passa do Drive para o navegador enquanto toca: num celular com sinal fraco, leva minutos.
export const maxDuration = 300

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!ID.test(id)) return new NextResponse('Não encontrado', { status: 404 })
  const context = await obterWorkspace()
  if (!context) return new NextResponse('Sessão expirada', { status: 401 })
  if (!pode(context.role, 'acervo.ver') || !pode(context.role, 'acervo.gerenciar')) return new NextResponse('Não encontrado', { status: 404 })

  const video = await videoDaEntrada(createAdminClient(), context.workspace.id, id, { faixa: request.headers.get('range'), sinal: request.signal })
  if (video === 'nao-encontrado') return new NextResponse('Não encontrado', { status: 404 })
  if (video === 'indisponivel') return new NextResponse('O vídeo não está disponível agora', { status: 502, headers: { 'Cache-Control': 'private, no-store' } })
  return video
}
