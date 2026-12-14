import 'server-only'

import type { createAdminClient } from '@/lib/supabase/admin'
import { JANELA_DAS_RESPOSTAS_MIN, RESPOSTAS_POR_JANELA, type MensagemRecebida } from '@/lib/whatsapp/regras'
import { mandar, registrar, type ConfigDoWhatsapp } from '@/lib/whatsapp/servidor'
import { FALAS_DA_NEWSLETTER, numerosDoInscrito, pedeParaSair } from './whatsapp-regras'

/**
 * O número de WhatsApp só da newsletter (lib/whatsapp/servidor.ts, configDaNewsletter). Como o da Campanha do
 * Desengasgo, é outro número da mesma conta da Kapso: quem assina a newsletter nunca conversa com o número do Palácio,
 * que é da equipe, e o bot da equipe nunca lê o que chega aqui.
 *
 * Por enquanto ele só responde a quem escreve: SAIR tira o número da lista (whatsapp vira null em toda linha do espaço
 * com aquele número; o aceite gravado fica como histórico, e o registro da mensagem, com o comando "newsletter_sair",
 * guarda quando e de qual número veio o pedido). Qualquer outra mensagem recebe a apresentação.
 */

type Admin = ReturnType<typeof createAdminClient>

/**
 * Atende o que chegou ao número da newsletter. A entrada é registrada antes de agir: a mensagem que a Kapso entrega
 * duas vezes não responde duas vezes. O SAIR vale mesmo quando o teto de respostas já foi atingido; só a resposta
 * espera.
 */
export async function atenderNoNumeroDaNewsletter(admin: Admin, workspaceId: string, config: ConfigDoWhatsapp, m: MensagemRecebida): Promise<void> {
  try {
    if (m.ignorar || !m.numero) return
    const numero = m.numero
    const sair = !m.midia && pedeParaSair(m.texto)
    const nova = await registrar(admin, {
      workspaceId, direcao: 'entrada', tipo: 'bot', situacao: 'recebida', numero, userId: null, mensagemId: m.id,
      comando: sair ? 'newsletter_sair' : 'newsletter', enviadaEm: m.enviadaEm,
    })
    if (!nova) return

    let texto: string = FALAS_DA_NEWSLETTER.apresentacao
    if (sair) {
      const formas = numerosDoInscrito(numero)
      const { error } = formas.length
        ? await admin.from('newsletter_inscritos').update({ whatsapp: null }).eq('workspace_id', workspaceId).in('whatsapp', formas)
        : { error: null }
      if (error) console.error('[newsletter] SAIR pelo WhatsApp não gravado:', error.message)
      texto = error ? FALAS_DA_NEWSLETTER.indisponivel : FALAS_DA_NEWSLETTER.saiu
    }

    const desde = new Date(Date.now() - JANELA_DAS_RESPOSTAS_MIN * 60_000).toISOString()
    const { count } = await admin.from('whatsapp_mensagens').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).eq('direcao', 'saida').eq('tipo', 'bot').eq('numero', numero).gte('criado_em', desde)
    if ((count ?? 0) >= RESPOSTAS_POR_JANELA) return
    await mandar(admin, workspaceId, { numero, texto, tipo: 'bot', userId: null, config })
  } catch (causa) {
    console.error('[newsletter] número da newsletter:', causa instanceof Error ? causa.message : causa)
  }
}
