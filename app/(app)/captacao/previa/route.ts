import { NextResponse } from 'next/server'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { prepararChatDoSite } from '@/lib/site/chat-do-site'
import { paginaDaCampanha } from '@/lib/captacao/pagina'
import { dadosDaPagina, lerCampanha } from '@/lib/captacao/publicacao'
import { MENSAGEM_DE_CADASTRO } from '@/lib/captacao/estabelecimentos'
import { linkParaOWhatsapp } from '@/lib/captacao/estabelecimentos-servidor'

export const dynamic = 'force-dynamic'

/**
 * A prévia da página da campanha: o MESMO HTML que a publicação envia ao site,
 * feito com o que está no banco agora (ARQUITETURA §10.5: prévia tem de sair
 * da função que publica, nunca de um desenho à parte). Só para quem cuida da
 * captação; sai com noindex.
 */
export async function GET() {
  const context = await requireWorkspace()
  if (!pode(context.role, 'captacao.gerenciar')) return new NextResponse('Sem permissão.', { status: 403 })
  try {
    const tudo = await lerCampanha(createAdminClient(), context.workspace.id as string, 'desengasgo')
    await prepararChatDoSite()
    const html = paginaDaCampanha({ ...dadosDaPagina(tudo, await linkParaOWhatsapp(context.workspace.id as string, MENSAGEM_DE_CADASTRO)), indexar: false })
      // Na prévia, os endereços relativos (logos, links do site) precisam apontar para o site.
      .replace('<head>', '<head>\n    <base href="https://cruzvermelhariodejaneiro.org/">')
    return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (causa) {
    console.error('[captacao] prévia:', causa instanceof Error ? causa.message : causa)
    return new NextResponse('Não foi possível montar a prévia agora. Confira se a migração da captação já foi aplicada.', { status: 500 })
  }
}
