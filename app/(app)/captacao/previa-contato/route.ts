import { NextResponse, type NextRequest } from 'next/server'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { ehPasso, emailDoContato, mensagemDoContato } from '@/lib/captacao/contato'

export const dynamic = 'force-dynamic'

/**
 * A prévia de uma mensagem do contato depois do cartaz: o MESMO HTML que a
 * rotina envia (lib/captacao/contato.ts), com um estabelecimento de exemplo.
 * Os botões da prévia levam um token de exemplo, que não abre cadastro nenhum.
 */
export async function GET(request: NextRequest) {
  const context = await requireWorkspace()
  if (!pode(context.role, 'captacao.gerenciar')) return new NextResponse('Sem permissão.', { status: 403 })
  const passo = request.nextUrl.searchParams.get('passo') ?? ''
  if (!ehPasso(passo)) return new NextResponse('Mensagem não encontrada.', { status: 404 })
  const exemplo = { nome: 'Bar do Exemplo', responsavel: 'Maria Souza', codigo: 'ABCDEF', token: '0'.repeat(64), leituras: 14, mes: 'novembro', total: 90 }
  const modelo = emailDoContato(mensagemDoContato(passo, exemplo), exemplo)
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Prévia: ${modelo.assunto.replace(/[<>&]/g, '')}</title></head><body style="margin:0;padding:20px 16px;background:#f7f7f8"><p style="font:14px Arial,sans-serif;color:#4a5568;max-width:560px;margin:0 auto 12px">Prévia. Assunto: <strong>${modelo.assunto.replace(/[<>&]/g, '')}</strong></p><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:20px">${modelo.html}</div></body></html>`
  return new NextResponse(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })
}
