import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehChaveDeEmail, ehRobo, paginaDeConfirmacaoInvalida, paginaDeConfirmado } from '@/lib/captacao/estabelecimentos'
import { confirmarCadastro } from '@/lib/captacao/estabelecimentos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const html = (corpo: string, status = 200) => new NextResponse(corpo, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/**
 * O link "Confirmar o cadastro" do e-mail (ARQUITETURA §7.41). A chave só
 * existe naquele e-mail: abrir o link prova que quem cadastrou lê aquela caixa.
 * Abrir duas vezes dá a mesma resposta. O antivírus e a pré-visualização do
 * programa de e-mail, que abrem os links sozinhos, não confirmam.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ chave: string }> }) {
  const chave = (await params).chave.toLowerCase()
  if (!ehChaveDeEmail(chave)) return html(paginaDeConfirmacaoInvalida(), 404)
  if (ehRobo(request.headers.get('user-agent'))) return html(paginaDeConfirmacaoInvalida(), 200)
  try {
    const feito = await confirmarCadastro(createAdminClient(), { por: 'email', chave })
    return feito ? html(paginaDeConfirmado(feito)) : html(paginaDeConfirmacaoInvalida(), 404)
  } catch (causa) {
    console.error('[captacao] confirmação:', causa instanceof Error ? causa.message : causa)
    return html(paginaDeConfirmacaoInvalida(), 503)
  }
}
