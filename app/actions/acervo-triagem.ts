'use server'

import { revalidatePath } from 'next/cache'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { requirePermissao } from '@/lib/session'
import { createAdminClient } from '@/lib/supabase/admin'
import { FalhaDeUmArquivo, descartarEntradas, desfazerDescarteDasEntradas, mandarEntradaAoAcervo } from '@/lib/acervo/triagem'
import type { LoteParaOAcervo } from '@/lib/envios/acervo'

/**
 * A triagem da coleta (docs/acervo.md, "Triagem da coleta"; lib/acervo/triagem.ts): quem gerencia o
 * acervo decide, arquivo por arquivo, o que a coleta do WhatsApp recebeu. Só entram registros reais
 * da filial; entrar no acervo não publica nada.
 *
 * As três actions começam pela permissão `acervo.gerenciar` e só mexem no espaço de quem chama
 * (lib/acervo/triagem.ts filtra tudo por ele e confere de novo o que veio da tela).
 */

/**
 * Manda UMA entrada da coleta para o acervo, com a ficha do lote. A tela chama uma vez por arquivo
 * marcado, com a posição dele entre os marcados ("… — foto 3"). O arquivo é copiado do Google Drive
 * para a caixa de entrada do acervo (o original continua no Drive) e a ficha nasce PRIVADA, com o id
 * da entrada: mandar de novo não duplica. O lote tem de vir com a confirmação de registro real.
 */
export async function mandarDaColetaAoAcervo(entradaId: string, lote: LoteParaOAcervo, posicao: number, total: number): Promise<{ erro?: string; itemId?: string; jaEstava?: boolean; soDesteArquivo?: boolean }> {
  try {
    const context = await requirePermissao('acervo.gerenciar')
    // Sem revalidatePath: a tela atualiza uma vez, no fim da rodada.
    return await mandarEntradaAoAcervo(createAdminClient(), { workspaceId: context.workspace.id, ator: context.user.id, entradaId, lote, posicao, total })
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mandar o arquivo para o acervo.'), soDesteArquivo: causa instanceof FalhaDeUmArquivo }
  }
}

/** Tira da fila os arquivos que não são registro da filial. Nada é apagado: eles continuam no Drive, e dá para desfazer. */
export async function descartarDaColeta(ids: string[]): Promise<{ erro?: string; descartados?: number }> {
  try {
    const context = await requirePermissao('acervo.gerenciar')
    const descartados = await descartarEntradas(createAdminClient(), context.workspace.id, context.user.id, ids)
    revalidatePath('/acervo')
    revalidatePath('/acervo/coleta')
    return { descartados }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível descartar os arquivos.') }
  }
}

/** Devolve à fila os arquivos descartados por engano. */
export async function desfazerDescarte(ids: string[]): Promise<{ erro?: string; devolvidos?: number }> {
  try {
    const context = await requirePermissao('acervo.gerenciar')
    const devolvidos = await desfazerDescarteDasEntradas(createAdminClient(), context.workspace.id, ids)
    revalidatePath('/acervo')
    revalidatePath('/acervo/coleta')
    return { devolvidos }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível desfazer o descarte.') }
  }
}
