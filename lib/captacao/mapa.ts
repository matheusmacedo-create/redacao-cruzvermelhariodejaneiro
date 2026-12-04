import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import { ORIGEM_DO_SITE, type EntradaDoMapa } from '@/lib/site/sitemap'
import { CAMINHO_DA_CAMPANHA } from './pagina'

// Fica fora de publicacao.ts de propósito: a vitrine importa daqui, e publicacao.ts importa da vitrine.

/** A página da campanha no sitemap do site, só depois de publicada. */
export async function entradasDaCampanhaNoMapa(workspaceId: string): Promise<EntradaDoMapa[]> {
  const admin = createAdminClient()
  const { data, error } = await admin.from('captacao_campanhas').select('slug,atualizada_no_site_em').eq('workspace_id', workspaceId).not('publicada_em', 'is', null)
  if (error) throw new Error(error.message)
  return (data ?? []).filter((c) => `/${c.slug}/` === CAMINHO_DA_CAMPANHA).map((c) => ({
    url: `${ORIGEM_DO_SITE}${CAMINHO_DA_CAMPANHA}`,
    modificadaEm: c.atualizada_no_site_em ? new Date(c.atualizada_no_site_em as string) : undefined,
  }))
}
