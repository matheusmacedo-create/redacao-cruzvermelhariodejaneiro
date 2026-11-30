import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { conferirContaDoAds } from './ads'
import { ACAO_DA_CONFERENCIA, avisoDaConferencia, lerConferenciaGravada, type Conferencia, type FalhaDaConferencia } from './ads-conferencia'

type Admin = ReturnType<typeof createAdminClient>

export const LINK_DA_CONFERENCIA = '/configuracoes/google-ads'

/**
 * Roda a conferência diária de um espaço, grava no registro e avisa a administração quando precisa (as regras em
 * ./ads-conferencia.ts; quem chama: a rotina /api/google/ads-conferencia e o botão "Conferir agora").
 *
 * O registro mora em activity_log (entity_type "integracao", action ACAO_DA_CONFERENCIA, a conferência inteira em
 * metadata), sem migração, como o registro das campanhas criadas. O aviso vai aos administradores, na categoria
 * "integracoes" (sino, e-mail e WhatsApp, conforme a preferência de cada um):
 *  - conferência que pede atenção: todo dia em que pedir (é o que a equipe quer ver toda manhã);
 *  - conferência que falhou: só quando a anterior não tinha falhado, para a mesma falha não chegar todo dia.
 * `avisar: false` (o botão) grava e não avisa: quem tocou já está vendo a tela.
 *
 * Nunca lança.
 */
export async function rodarConferenciaDoAds(admin: Admin, p: { workspaceId: string; atorId: string | null; avisar: boolean }): Promise<Conferencia | FalhaDaConferencia> {
  const resultado = await conferirContaDoAds(p.workspaceId)
  try {
    const anterior = await ultimaConferencia(admin, p.workspaceId)
    const { error } = await admin.from('activity_log').insert({
      workspace_id: p.workspaceId, actor_id: p.atorId, action: ACAO_DA_CONFERENCIA, entity_type: 'integracao', metadata: resultado,
    })
    if (error) console.error('[ads] conferência não gravada:', error.message)
    if (!p.avisar) return resultado
    const aviso = resultado.ok
      ? (resultado.situacao === 'atencao' ? avisoDaConferencia(resultado) : null)
      : (anterior?.ok === false ? null : { titulo: 'Google Ads: a conferência diária não rodou', mensagem: resultado.erro.slice(0, 280) })
    if (!aviso) return resultado
    const { data: admins } = await admin.from('workspace_members').select('user_id').eq('workspace_id', p.workspaceId).eq('role', 'admin')
    if (!admins?.length) return resultado
    const { notificar } = await import('@/lib/notificacoes/servidor')
    await notificar(admin, {
      workspaceId: p.workspaceId, para: admins.map((a) => a.user_id as string), atorId: null, categoria: 'integracoes',
      ...aviso, link: LINK_DA_CONFERENCIA, botao: 'Ver a conferência',
    })
  } catch (causa) {
    console.error('[ads] conferência não registrada:', causa instanceof Error ? causa.message : causa)
  }
  return resultado
}

/** As últimas conferências gravadas do espaço, da mais nova para a mais velha. null = não deu para ler. */
export async function conferenciasGravadas(admin: Admin, workspaceId: string, limite = 10): Promise<(Conferencia | FalhaDaConferencia)[] | null> {
  const { data, error } = await admin.from('activity_log').select('metadata')
    .eq('workspace_id', workspaceId).eq('entity_type', 'integracao').eq('action', ACAO_DA_CONFERENCIA)
    .lte('created_at', new Date().toISOString())
    .order('created_at', { ascending: false }).limit(limite)
  if (error) { console.error('[ads] conferências não lidas:', error.message); return null }
  return (data ?? []).map((l) => lerConferenciaGravada(l.metadata)).filter((c): c is Conferencia | FalhaDaConferencia => c !== null)
}

async function ultimaConferencia(admin: Admin, workspaceId: string) {
  return (await conferenciasGravadas(admin, workspaceId, 1))?.[0] ?? null
}
