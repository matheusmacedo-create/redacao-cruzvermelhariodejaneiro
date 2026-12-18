'use server'

import { revalidatePath } from 'next/cache'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { ehIdDeItem, ehStatusDeDecisao } from '@/lib/radar/regras'

/**
 * As decisões da equipe no Radar (tela /radar). Só a última decisão de cada
 * item fica gravada; "Desfazer" apaga a linha. Quem decidiu e quando vêm do
 * gatilho do banco (private.radar_decisao_autor), nunca daqui: a tela não
 * consegue gravar decisão em nome de outra pessoa.
 *
 * Sem upsert: a equipe só pode atualizar a coluna `status`, e o upsert do
 * PostgREST reescreve também a chave, o que o banco recusa. Por isso atualiza
 * e, se não havia decisão, insere.
 */

type Resultado = { erro?: string }

export async function decidirNoRadar(itemId: string, status: string): Promise<Resultado> {
  try {
    if (!ehIdDeItem(itemId)) throw new Error('Item do radar inválido.')
    if (!ehStatusDeDecisao(status)) throw new Error('Decisão inválida.')
    const context = await requireWorkspace()
    const supabase = await createClient()
    const ws = context.workspace.id

    const atualizar = () => supabase.from('radar_decisoes').update({ status }).eq('workspace_id', ws).eq('item_id', itemId).select('item_id')
    const { data, error } = await atualizar()
    if (error) throw new Error('Não deu para gravar a decisão agora. Tente de novo em instantes.')
    if (!data?.length) {
      const { error: erroAoInserir } = await supabase.from('radar_decisoes').insert({ workspace_id: ws, item_id: itemId, status })
      if (erroAoInserir?.code === '23505') {
        // Outra pessoa decidiu no mesmo instante: vale a última.
        // Se alguém desfez nesse meio-tempo, nada foi gravado: dizer isso, e não "salvo".
        const { data: deNovo, error: erroDeNovo } = await atualizar()
        if (erroDeNovo || !deNovo?.length) throw new Error('Não deu para gravar a decisão agora. Tente de novo em instantes.')
      } else if (erroAoInserir?.code === '23503') {
        throw new Error('Este item saiu do radar (passou de 60 dias). Recarregue a página.')
      } else if (erroAoInserir) {
        throw new Error('Não deu para gravar a decisão agora. Tente de novo em instantes.')
      }
    }
    revalidatePath('/radar')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não deu para gravar a decisão agora. Tente de novo em instantes.') }
  }
}

export async function desfazerNoRadar(itemId: string): Promise<Resultado> {
  try {
    if (!ehIdDeItem(itemId)) throw new Error('Item do radar inválido.')
    const context = await requireWorkspace()
    const supabase = await createClient()
    const { error } = await supabase.from('radar_decisoes').delete().eq('workspace_id', context.workspace.id).eq('item_id', itemId)
    if (error) throw new Error('Não deu para desfazer agora. Tente de novo em instantes.')
    revalidatePath('/radar')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não deu para desfazer agora. Tente de novo em instantes.') }
  }
}
