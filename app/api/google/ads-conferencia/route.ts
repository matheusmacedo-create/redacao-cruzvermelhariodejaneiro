import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { rodarConferenciaDoAds } from '@/lib/google/ads-rotina'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Rotina dos dias úteis (vercel.json, 10h07 UTC = 8h07 de Noronha, o fuso da conta do Ad Grants): a conferência
 * diária do Google Ads de cada espaço com a conexão ativa (lib/google/ads-rotina.ts). Só lê a conta; grava o
 * resultado no registro e avisa a administração quando precisa de atenção.
 *
 * Protegida por CRON_SECRET, como /api/chamados/rotina.
 */
export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET
  const recebido = request.headers.get('authorization') ?? ''
  const esperado = `Bearer ${segredo ?? ''}`
  const ok = Boolean(segredo) && recebido.length === esperado.length && timingSafeEqual(Buffer.from(recebido), Buffer.from(esperado))
  if (!ok) return Response.json({ erro: 'Não autorizado.' }, { status: 401 })

  const admin = createAdminClient()
  const { data: conexoes, error } = await admin.from('google_ads_conexao').select('workspace_id').eq('estado', 'ativa').not('customer_id', 'is', null)
  if (error) return Response.json({ erro: 'Falha ao ler as conexões do Google Ads.' }, { status: 500 })
  const resultados = []
  for (const c of conexoes ?? []) {
    const r = await rodarConferenciaDoAds(admin, { workspaceId: c.workspace_id as string, atorId: null, avisar: true })
    resultados.push(r.ok ? { situacao: r.situacao } : { erro: true })
  }
  return Response.json({ ok: true, conferidas: resultados.length, resultados })
}
