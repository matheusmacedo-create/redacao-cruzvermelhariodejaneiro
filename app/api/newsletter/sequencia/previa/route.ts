import { NextResponse, type NextRequest } from 'next/server'
import { obterWorkspace } from '@/lib/session'
import { urlBase } from '@/lib/newsletter/contexto'
import { emailDaSequencia } from '@/lib/newsletter/modelo'
import { mensagemDaSequencia } from '@/lib/newsletter/sequencia'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A prévia de uma mensagem da sequência de boas-vindas, como ela chega: ?passo=11..20 (lib/newsletter/sequencia.ts).
 * Só para quem está logado no espaço. O link de sair leva a um token que não existe: a prévia não descadastra
 * ninguém.
 */
export async function GET(request: NextRequest) {
  const context = await obterWorkspace()
  if (!context) return NextResponse.json({ error: 'Sessão expirada. Entre de novo.' }, { status: 401 })
  const passo = Number(request.nextUrl.searchParams.get('passo'))
  const token = '0'.repeat(48)
  const mensagem = mensagemDaSequencia(passo)
  if (!mensagem) return NextResponse.json({ error: 'Mensagem não encontrada.' }, { status: 404 })
  const modelo = emailDaSequencia({ mensagem, urlDeSaida: `${urlBase()}/newsletter/sair?t=${token}` })
  return new NextResponse(modelo.html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex' } })
}
