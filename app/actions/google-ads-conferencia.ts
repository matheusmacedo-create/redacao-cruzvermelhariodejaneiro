'use server'

import { revalidatePath } from 'next/cache'
import { requirePermissao } from '@/lib/session'
import { createAdminClient } from '@/lib/supabase/admin'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { LINK_DA_CONFERENCIA, rodarConferenciaDoAds } from '@/lib/google/ads-rotina'

/**
 * "Conferir agora" na tela da conferência diária do Google Ads (lib/google/ads-rotina.ts): a mesma conferência da
 * rotina das 8h07, na hora. Só lê a conta do Google; grava o resultado no registro e não avisa ninguém (quem tocou
 * está vendo). Só quem configura as integrações, conferido aqui e não só na tela.
 */
export async function conferirGoogleAdsAgora(): Promise<{ erro?: string; recado?: string }> {
  try {
    const ctx = await requirePermissao('integracoes.configurar')
    const r = await rodarConferenciaDoAds(createAdminClient(), { workspaceId: ctx.workspace.id, atorId: ctx.user.id, avisar: false })
    revalidatePath(LINK_DA_CONFERENCIA)
    if (!r.ok) return { erro: r.erro }
    return { recado: r.situacao === 'atencao' ? 'Conferido: precisa de atenção. Veja abaixo.' : 'Conferido: tudo certo.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível conferir o Google Ads.') }
  }
}
