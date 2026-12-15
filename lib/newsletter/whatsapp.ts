import 'server-only'

import type { createAdminClient } from '@/lib/supabase/admin'
import { JANELA_DAS_RESPOSTAS_MIN, RESPOSTAS_POR_JANELA, type Interativo, type MensagemRecebida } from '@/lib/whatsapp/regras'
import { mandar, registrar, type ConfigDoWhatsapp } from '@/lib/whatsapp/servidor'
import {
  BOTOES_DA_NEWSLETTER, BOTOES_DO_CONVITE, CONVITES_DA_NEWSLETTER, CONVITE_ATUAL, FALAS_DA_NEWSLETTER, aceiteDoToque, numerosDoInscrito,
  pedeParaContinuar, pedeParaSair, tocouEmAgoraNao,
} from './whatsapp-regras'

/**
 * O número de WhatsApp só da newsletter (lib/whatsapp/servidor.ts, configDaNewsletter). Como o da Campanha do
 * Desengasgo, é outro número da mesma conta da Kapso: quem assina a newsletter nunca conversa com o número do Palácio,
 * que é da equipe, e o bot da equipe nunca lê o que chega aqui.
 *
 * Por enquanto ele só responde a quem escreve:
 *  - quem está na lista com aquele número recebe a apresentação com "Continuar recebendo" e "Parar de receber"; o
 *    toque em continuar fica gravado com o comando "newsletter_continuar";
 *  - quem não está recebe o convite, cujo texto é a autorização, com "Quero receber" e "Agora não". O toque em "Quero
 *    receber" inscreve só com o número (origem 'whatsapp', 15/12/2026), com o texto do convite gravado como aceite;
 *  - SAIR, digitado ou tocado, tira o número da lista: quem tem e-mail perde só o número (o e-mail continua); quem
 *    tem só o número fica descadastrado, com o número guardado para provar quando saiu.
 * O registro de cada mensagem (whatsapp_mensagens, com o comando) é a medição de quem quer as mensagens.
 */

type Admin = ReturnType<typeof createAdminClient>

/** O SAIR. Devolve se gravou. */
async function tirarDaLista(admin: Admin, workspaceId: string, formas: string[]): Promise<boolean> {
  if (!formas.length) return true
  const [comEmail, soNumero] = await Promise.all([
    admin.from('newsletter_inscritos').update({ whatsapp: null })
      .eq('workspace_id', workspaceId).in('whatsapp', formas).not('email', 'is', null),
    admin.from('newsletter_inscritos').update({ estado: 'descadastrado', descadastrado_em: new Date().toISOString() })
      .eq('workspace_id', workspaceId).in('whatsapp', formas).is('email', null).neq('estado', 'descadastrado'),
  ])
  const erro = comEmail.error ?? soNumero.error
  if (erro) console.error('[newsletter] SAIR pelo WhatsApp não gravado:', erro.message)
  return !erro
}

/** Está na lista (confirmado) com este número? null quando não deu para conferir. */
async function naListaComONumero(admin: Admin, workspaceId: string, formas: string[]): Promise<boolean | null> {
  if (!formas.length) return false
  const { count, error } = await admin.from('newsletter_inscritos').select('id', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId).eq('estado', 'confirmado').in('whatsapp', formas)
  if (error) {
    console.error('[newsletter] inscrição pelo WhatsApp não conferida:', error.message)
    return null
  }
  return (count ?? 0) > 0
}

/**
 * Inscreve só com o número, com o texto do convite como aceite. A mesma mensagem entregue duas vezes não inscreve
 * duas: o índice único de quem tem só o número (newsletter_inscritos_so_whatsapp_idx) recusa a segunda, e isso conta
 * como inscrito.
 */
async function inscrever(admin: Admin, workspaceId: string, p: { numero: string; nome: string | null; aceite: string }): Promise<boolean> {
  const agora = new Date().toISOString()
  const { error } = await admin.from('newsletter_inscritos').insert({
    workspace_id: workspaceId, email: null, nome: (p.nome ?? '').trim().slice(0, 120), estado: 'confirmado', confirmado_em: agora,
    origem: 'whatsapp', whatsapp: p.numero, whatsapp_consentimento_texto: p.aceite, whatsapp_consentido_em: agora,
  })
  if (error && error.code !== '23505') {
    console.error('[newsletter] inscrição pelo WhatsApp não gravada:', error.message)
    return false
  }
  return true
}

/**
 * Atende o que chegou ao número da newsletter. O SAIR e a inscrição são gravados antes do registro da mensagem, e a
 * mesma mensagem entregue de novo não muda nada: tirar o número outra vez não faz diferença, e quem acabou de se
 * inscrever já aparece na lista, então o toque repetido não inscreve de novo. A resposta é que só sai uma vez: a
 * entrada é registrada antes, e a mensagem que a Kapso entrega duas vezes não responde duas vezes. O SAIR vale mesmo
 * com o teto de respostas atingido; só a resposta espera. Sem conseguir contar as respostas da janela, não responde:
 * o teto existe para não virar conversa em laço.
 */
export async function atenderNoNumeroDaNewsletter(admin: Admin, workspaceId: string, config: ConfigDoWhatsapp, m: MensagemRecebida): Promise<void> {
  try {
    if (m.ignorar || !m.numero) return
    const numero = m.numero
    const formas = numerosDoInscrito(numero)
    const sair = !m.midia && pedeParaSair(m.texto)
    const saidaGravada = sair ? await tirarDaLista(admin, workspaceId, formas) : true

    // Sem conseguir conferir a lista (null), não oferece botão nenhum: "Continuar recebendo" ou "Quero receber" para
    // a pessoa errada prometeria o que não acontece.
    const naLista = sair ? null : await naListaComONumero(admin, workspaceId, formas)
    const aceite = aceiteDoToque(m)
    // O toque num "Quero receber" antigo de quem já está na lista vale como continuar.
    const continuar = naLista === true && !m.midia && (pedeParaContinuar(m.texto) || aceite !== null)
    const vaiInscrever = naLista === false && formas.length > 0 && aceite !== null
    const agoraNao = naLista === false && tocouEmAgoraNao(m)
    const inscreveu = vaiInscrever ? await inscrever(admin, workspaceId, { numero: formas[0], nome: m.nome, aceite: aceite! }) : false

    const nova = await registrar(admin, {
      workspaceId, direcao: 'entrada', tipo: 'bot', situacao: 'recebida', numero, userId: null, mensagemId: m.id,
      comando: sair ? 'newsletter_sair' : continuar ? 'newsletter_continuar' : vaiInscrever ? 'newsletter_aceite'
        : agoraNao ? 'newsletter_agora_nao' : 'newsletter',
      enviadaEm: m.enviadaEm,
    })
    if (!nova) return

    let texto: string = FALAS_DA_NEWSLETTER.apresentacao
    let interativo: Interativo | null = null
    if (sair) texto = saidaGravada ? FALAS_DA_NEWSLETTER.saiu : FALAS_DA_NEWSLETTER.indisponivel
    else if (continuar) texto = FALAS_DA_NEWSLETTER.continua
    else if (vaiInscrever) texto = inscreveu ? FALAS_DA_NEWSLETTER.inscrito : FALAS_DA_NEWSLETTER.naoInscreveu
    else if (agoraNao) texto = FALAS_DA_NEWSLETTER.agoraNao
    else if (naLista === true) interativo = BOTOES_DA_NEWSLETTER
    else if (naLista === false && formas.length) {
      texto = CONVITES_DA_NEWSLETTER[CONVITE_ATUAL]
      interativo = BOTOES_DO_CONVITE
    }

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
