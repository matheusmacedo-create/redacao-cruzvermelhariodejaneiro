import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { efeitoDaAcao, ehAcao, ehTokenDeContato, paginaDaAcao, paginaDaAcaoFeita, paginaDaAcaoInvalida, urlDaAcao, type Acao } from '@/lib/captacao/contato'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const html = (corpo: string, status = 200) => new NextResponse(corpo, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/**
 * Os botões das mensagens da campanha (lib/captacao/contato.ts): parar as
 * mensagens, pedir ajuda ou treinamento, responder à conferência anual.
 *
 * O token só existe nas mensagens daquele estabelecimento. Abrir o link (GET)
 * NÃO muda nada: mostra o que vai acontecer e um botão. Só o toque no botão
 * (POST) grava. O antivírus e a pré-visualização do programa de e-mail abrem
 * todos os links sozinhos, e sem essa separação renovariam o cadastro de quem
 * nem leu a mensagem. O POST direto com a=sair é também o "sair em um clique"
 * que o Gmail e o Yahoo exigem (cabeçalho List-Unsubscribe-Post).
 */
async function achar(token: string) {
  if (!ehTokenDeContato(token)) return null
  const { data } = await createAdminClient().from('captacao_estabelecimentos').select('id,workspace_id,nome').eq('token_contato', token).maybeSingle()
  return data ? { id: data.id as string, workspaceId: data.workspace_id as string, nome: data.nome as string } : null
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.toLowerCase()
  const acao = request.nextUrl.searchParams.get('a')
  try {
    const e = ehAcao(acao) ? await achar(token) : null
    if (!e || !ehAcao(acao)) return html(paginaDaAcaoInvalida(), 404)
    return html(paginaDaAcao(acao, e.nome, urlDaAcao(token, acao)))
  } catch (causa) {
    console.error('[captacao] botão da mensagem:', causa instanceof Error ? causa.message : causa)
    return html(paginaDaAcaoInvalida(), 503)
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token.toLowerCase()
  const acao = request.nextUrl.searchParams.get('a')
  try {
    const e = ehAcao(acao) ? await achar(token) : null
    if (!e || !ehAcao(acao)) return html(paginaDaAcaoInvalida(), 404)
    await aplicar(e, acao)
    return html(paginaDaAcaoFeita(acao, e.nome))
  } catch (causa) {
    console.error('[captacao] botão da mensagem:', causa instanceof Error ? causa.message : causa)
    return html(paginaDaAcaoInvalida(), 503)
  }
}

async function aplicar(e: { id: string; workspaceId: string }, acao: Acao) {
  const admin = createAdminClient()
  const { campos, pedido } = efeitoDaAcao(acao, new Date().toISOString())
  if (Object.keys(campos).length) {
    const { error } = await admin.from('captacao_estabelecimentos').update(campos).eq('id', e.id)
    if (error) throw new Error(error.message)
  }
  if (pedido) {
    // O índice único deixa um pedido aberto de cada tipo: o segundo toque no botão cai aqui e é ignorado.
    const { error } = await admin.from('captacao_pedidos').insert({ workspace_id: e.workspaceId, estabelecimento_id: e.id, tipo: pedido })
    if (error && error.code !== '23505') throw new Error(error.message)
  }
}
