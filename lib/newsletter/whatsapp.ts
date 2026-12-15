import 'server-only'

import type { createAdminClient } from '@/lib/supabase/admin'
import { JANELA_DAS_RESPOSTAS_MIN, RESPOSTAS_POR_JANELA, type MensagemRecebida } from '@/lib/whatsapp/regras'
import { mandar, registrar, type ConfigDoWhatsapp } from '@/lib/whatsapp/servidor'
import { BOTOES_DA_NEWSLETTER, FALAS_DA_NEWSLETTER, numerosDoInscrito, pedeParaContinuar, pedeParaSair } from './whatsapp-regras'

/**
 * O número de WhatsApp só da newsletter (lib/whatsapp/servidor.ts, configDaNewsletter). Como o da Campanha do
 * Desengasgo, é outro número da mesma conta da Kapso: quem assina a newsletter nunca conversa com o número do Palácio,
 * que é da equipe, e o bot da equipe nunca lê o que chega aqui.
 *
 * Por enquanto ele só responde a quem escreve: SAIR tira o número da lista (whatsapp vira null em toda linha do espaço
 * com aquele número; o aceite gravado fica como histórico, e o registro da mensagem, com o comando "newsletter_sair",
 * guarda quando e de qual número veio o pedido). Qualquer outra mensagem recebe a apresentação; para quem está na lista
 * com aquele número, ela leva os botões "Continuar recebendo" e "Parar de receber", e o toque em "Continuar" fica
 * gravado com o comando "newsletter_continuar". É com esses registros que se mede quem quer as mensagens.
 */

type Admin = ReturnType<typeof createAdminClient>

/**
 * Atende o que chegou ao número da newsletter. O SAIR é gravado antes de tudo e de novo a cada entrega da mesma
 * mensagem (tirar o número de novo não muda nada): uma parada entre o registro e a gravação não deixa ninguém na lista.
 * A resposta é que só sai uma vez: a entrada é registrada antes, e a mensagem que a Kapso entrega duas vezes não
 * responde duas vezes. O SAIR vale mesmo com o teto de respostas atingido; só a resposta espera. Sem conseguir contar
 * as respostas da janela, não responde: o teto existe para não virar conversa em laço.
 */
export async function atenderNoNumeroDaNewsletter(admin: Admin, workspaceId: string, config: ConfigDoWhatsapp, m: MensagemRecebida): Promise<void> {
  try {
    if (m.ignorar || !m.numero) return
    const numero = m.numero
    const sair = !m.midia && pedeParaSair(m.texto)

    let saidaGravada = true
    if (sair) {
      const formas = numerosDoInscrito(numero)
      const { error } = formas.length
        ? await admin.from('newsletter_inscritos').update({ whatsapp: null }).eq('workspace_id', workspaceId).in('whatsapp', formas)
        : { error: null }
      if (error) console.error('[newsletter] SAIR pelo WhatsApp não gravado:', error.message)
      saidaGravada = !error
    }

    // Está na lista com este número? Só então vale "continuar" e vão os botões. Sem conseguir conferir, conta como não.
    let inscrito = false
    if (!sair) {
      const formas = numerosDoInscrito(numero)
      const { count, error } = formas.length
        ? await admin.from('newsletter_inscritos').select('id', { count: 'exact', head: true })
          .eq('workspace_id', workspaceId).eq('estado', 'confirmado').in('whatsapp', formas)
        : { count: 0, error: null }
      if (error) console.error('[newsletter] inscrição pelo WhatsApp não conferida:', error.message)
      inscrito = !error && (count ?? 0) > 0
    }
    const continuar = inscrito && !m.midia && pedeParaContinuar(m.texto)

    const nova = await registrar(admin, {
      workspaceId, direcao: 'entrada', tipo: 'bot', situacao: 'recebida', numero, userId: null, mensagemId: m.id,
      comando: sair ? 'newsletter_sair' : continuar ? 'newsletter_continuar' : 'newsletter', enviadaEm: m.enviadaEm,
    })
    if (!nova) return

    const texto: string = sair ? (saidaGravada ? FALAS_DA_NEWSLETTER.saiu : FALAS_DA_NEWSLETTER.indisponivel)
      : continuar ? FALAS_DA_NEWSLETTER.continua : FALAS_DA_NEWSLETTER.apresentacao
    const interativo = !sair && !continuar && inscrito ? BOTOES_DA_NEWSLETTER : null

    const desde = new Date(Date.now() - JANELA_DAS_RESPOSTAS_MIN * 60_000).toISOString()
    const { count, error: semContagem } = await admin.from('whatsapp_mensagens').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).eq('direcao', 'saida').eq('tipo', 'bot').eq('numero', numero).gte('criado_em', desde)
    if (semContagem) console.error('[newsletter] teto de respostas não conferido:', semContagem.message)
    if (semContagem || (count ?? 0) >= RESPOSTAS_POR_JANELA) return
    await mandar(admin, workspaceId, { numero, texto, tipo: 'bot', userId: null, config, interativo })
  } catch (causa) {
    console.error('[newsletter] número da newsletter:', causa instanceof Error ? causa.message : causa)
  }
}
