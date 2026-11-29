import { NextResponse, type NextRequest } from 'next/server'
import { obterWorkspace } from '@/lib/session'
import { urlBase } from '@/lib/newsletter/contexto'
import { emailDaSequencia } from '@/lib/newsletter/modelo'
import { mensagemDaSequencia, type Regiao } from '@/lib/newsletter/sequencia'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * A prévia de uma mensagem da sequência de boas-vindas, como ela chega: ?passo=1..4 e ?regiao=rj|fora (sem região,
 * a versão de quem ainda não respondeu). Só para quem está logado no espaço. Os links de sair e da pergunta levam a
 * um token que não existe: a prévia não descadastra nem registra a região de ninguém.
 */
export async function GET(request: NextRequest) {
  const context = await obterWorkspace()
  if (!context) return NextResponse.json({ error: 'Sessão expirada. Entre de novo.' }, { status: 401 })
  const passo = Number(request.nextUrl.searchParams.get('passo'))
  const r = request.nextUrl.searchParams.get('regiao')
  const regiao: Regiao | null = r === 'rj' || r === 'fora' ? r : null
  const token = '0'.repeat(48)
  const mensagem = mensagemDaSequencia(passo, { regiao, urlDaRegiao: `${urlBase()}/newsletter/regiao?t=${token}` })
  if (!mensagem) return NextResponse.json({ error: 'Mensagem não encontrada.' }, { status: 404 })
  const modelo = emailDaSequencia({ mensagem, urlDeSaida: `${urlBase()}/newsletter/sair?t=${token}` })
  return new NextResponse(modelo.html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, private', 'X-Robots-Tag': 'noindex' } })
}
