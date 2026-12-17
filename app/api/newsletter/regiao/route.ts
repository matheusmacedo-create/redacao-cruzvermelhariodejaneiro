import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ULTIMO_PASSO } from '@/lib/newsletter/sequencia'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TOKEN_VALIDO = /^[0-9a-f]{48}$/

/**
 * Grava a resposta de "você mora no estado do Rio?" (a pergunta da primeira mensagem da sequência antiga, que saiu
 * até 16/12/2026 e continua nos e-mails já entregues). A sequência nova não pergunta, e a resposta não escolhe mais
 * nenhuma mensagem: fica guardada e aparece na lista de inscritos.
 *
 * Só POST, pelo botão da página /newsletter/regiao: filtros de segurança de e-mail abrem todo link de toda mensagem,
 * e um GET que gravasse deixaria o robô responder pela pessoa (o mesmo motivo de sair da lista ser um POST).
 *
 * O token é o de saída, que já vai em toda mensagem e identifica o inscrito sem login. Grava na linha da sequência,
 * e não na do inscrito (a migração cvrj_newsletter_sequencia explica por quê). Quem não está na sequência ganha a
 * linha já encerrada: a resposta fica guardada e nenhuma mensagem da sequência é enviada por causa dela.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null)
  const token = String(form?.get('t') ?? '').trim()
  const r = String(form?.get('r') ?? '')
  const ir = (caminho: string) => NextResponse.redirect(new URL(caminho, request.nextUrl.origin), { status: 303 })
  if (!TOKEN_VALIDO.test(token) || (r !== 'rj' && r !== 'fora')) return ir('/newsletter/erro?motivo=Link+inv%C3%A1lido.')

  const admin = createAdminClient()
  const { data: inscrito } = await admin.from('newsletter_inscritos').select('id, workspace_id').eq('token_descadastro', token).maybeSingle()
  // Token que não existe responde igual: a página não confirma nem nega quem está na lista.
  if (!inscrito) return ir(`/newsletter/regiao?ok=${r}`)

  const agora = new Date().toISOString()
  const { data: atualizado, error } = await admin.from('newsletter_sequencia')
    .update({ regiao: r, regiao_em: agora }).eq('inscrito_id', inscrito.id).select('inscrito_id').maybeSingle()
  if (!error && !atualizado) {
    // O último passo, sem envio: a linha só guarda a resposta, e a rotina não manda nada por causa dela.
    await admin.from('newsletter_sequencia').insert({ inscrito_id: inscrito.id, workspace_id: inscrito.workspace_id, passo: ULTIMO_PASSO, regiao: r, regiao_em: agora })
  }
  if (error) {
    console.error('[newsletter] falha ao gravar a região:', error.message)
    return ir('/newsletter/erro?motivo=N%C3%A3o+deu+para+concluir+agora.+Tente+de+novo.')
  }
  return ir(`/newsletter/regiao?ok=${r}`)
}
