import 'server-only'

import type { createAdminClient } from '@/lib/supabase/admin'
import { buscarCnpj } from '@/lib/apis-publicas/servidor'
import { JANELA_DAS_RESPOSTAS_MIN, RESPOSTAS_POR_JANELA, type Interativo, type MensagemRecebida } from '@/lib/whatsapp/regras'
import { mandar, registrar, type ConfigDoWhatsapp } from '@/lib/whatsapp/servidor'
import {
  FALAS, LIMITE_DE_ADESOES_POR_NUMERO, UF_DA_CAMPANHA, adesaoPeloWhatsapp, chaveNaMensagem, cnpjNaMensagem, consentimentoDaAdesao, dadosDaEmpresa,
  idDoBotaoDaAdesao, lerBotaoDaAdesao, lerRespostaEscrita,
} from './estabelecimentos'
import { cadastroDoCnpj, campanhaEncerrada, confirmarCadastro, criarEstabelecimento } from './estabelecimentos-servidor'

/**
 * A Campanha do Desengasgo pelo WhatsApp (ARQUITETURA §7.41), num número só
 * dela (lib/whatsapp/servidor.ts, configDaCampanha): o dono de bar ou
 * restaurante nunca conversa com o número do Palácio, que é da equipe, e o bot
 * da equipe nunca lê o que chega aqui. Dois caminhos, os dois começados por
 * quem escreve (então sempre dentro da janela de 24 h, sem depender de modelo
 * aprovado):
 *
 *  1. Confirmar o cadastro feito no site: o botão da página abre a conversa com
 *     a mensagem pronta, que leva a chave. A confirmação prova que quem
 *     cadastrou responde por aquele número.
 *  2. Cadastrar sem sair do WhatsApp: a pessoa manda o CNPJ, o bot acha nome e
 *     endereço na base da Receita (BrasilAPI), mostra o que achou com os
 *     aceites e dois botões. O toque cadastra, já confirmado.
 *
 * A conversa não guarda estado: o id do botão leva o CNPJ. Qualquer outra
 * mensagem (um "oi", uma foto, um áudio) recebe a apresentação da campanha com
 * o pedido do CNPJ: o número não faz mais nada.
 */

type Admin = ReturnType<typeof createAdminClient>
export type SaidaDaCampanha = { texto: string; interativo?: Interativo | null }

const CAMPANHA = 'desengasgo' as const
const soDigitos = (n: string) => n.replace(/\D/g, '')

/** O que a mensagem pede, lido sem banco nem rede. Sem nada reconhecido, sobra pedir o CNPJ. */
function pedidoDaMensagem(m: MensagemRecebida) {
  if (m.midia) return { escolha: null, chave: null, cnpj: null }
  const escolha = m.toque ? lerBotaoDaAdesao(m.texto) : lerRespostaEscrita(m.texto)
  const chave = !m.toque && !escolha ? chaveNaMensagem(m.texto) : null
  const cnpj = !m.toque && !escolha && !chave ? cnpjNaMensagem(m.texto) : null
  return { escolha, chave, cnpj }
}

/**
 * Atende o que chegou ao número da campanha e responde por ele. A entrada é registrada antes de agir: a mensagem que
 * a Kapso entrega duas vezes não cadastra duas vezes. O teto de respostas por número é o mesmo do bot.
 */
export async function atenderNoNumeroDaCampanha(admin: Admin, workspaceId: string, config: ConfigDoWhatsapp, m: MensagemRecebida): Promise<void> {
  try {
    if (m.ignorar || !m.numero) return
    const numero = m.numero
    const nova = await registrar(admin, { workspaceId, direcao: 'entrada', tipo: 'bot', situacao: 'recebida', numero, userId: null, mensagemId: m.id, comando: 'desengasgo', enviadaEm: m.enviadaEm })
    if (!nova) return
    const desde = new Date(Date.now() - JANELA_DAS_RESPOSTAS_MIN * 60_000).toISOString()
    const { count } = await admin.from('whatsapp_mensagens').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).eq('direcao', 'saida').eq('tipo', 'bot').eq('numero', numero).gte('criado_em', desde)
    if ((count ?? 0) >= RESPOSTAS_POR_JANELA) return
    for (const s of await atenderDesengasgo(admin, workspaceId, m)) await mandar(admin, workspaceId, { numero, texto: s.texto, tipo: 'bot', userId: null, interativo: s.interativo, config })
  } catch (causa) {
    console.error('[captacao] número da campanha:', causa instanceof Error ? causa.message : causa)
  }
}

export async function atenderDesengasgo(admin: Admin, workspaceId: string, m: MensagemRecebida): Promise<SaidaDaCampanha[]> {
  if (!m.numero) return []
  const { escolha, chave, cnpj } = pedidoDaMensagem(m)

  try {
    if (chave) {
      const feito = await confirmarCadastro(admin, { por: 'whatsapp', chave, numero: soDigitos(m.numero), workspaceId })
      return [{ texto: feito ? FALAS.feito(feito) : FALAS.chaveNaoAchada }]
    }
    if (await campanhaEncerrada(admin, workspaceId, CAMPANHA)) return [{ texto: FALAS.encerrada }]
    const oCnpj = escolha?.cnpj ?? cnpj
    if (!oCnpj) return [{ texto: FALAS.pedirCnpj }]

    const jaExiste = await cadastroDoCnpj(admin, workspaceId, CAMPANHA, oCnpj)
    if (jaExiste) return [{ texto: jaExiste.situacao === 'ativo' ? FALAS.feito({ nome: jaExiste.nome, codigo: jaExiste.codigo, ativado: Boolean(jaExiste.ativadoEm), jaExistia: true }) : FALAS.suspenso }]

    const empresa = await buscarCnpj(oCnpj)
    if (!empresa || !empresa.endereco || !empresa.municipio) return [{ texto: FALAS.cnpjNaoAchado }]
    if (empresa.uf !== UF_DA_CAMPANHA) return [{ texto: FALAS.foraDoEstado(empresa.uf) }]

    if (!escolha) {
      const d = dadosDaEmpresa(empresa)
      return [{
        texto: FALAS.conferir(d) + FALAS.conferirSemBotao(oCnpj),
        interativo: { tipo: 'botoes', botoes: [{ id: idDoBotaoDaAdesao(true, oCnpj), titulo: 'Sim, com mapa' }, { id: idDoBotaoDaAdesao(false, oCnpj), titulo: 'Sim, sem mapa' }] },
      }]
    }

    const numero = soDigitos(m.numero)
    const { count } = await admin.from('captacao_estabelecimentos').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).eq('whatsapp', numero).gte('created_at', new Date(Date.now() - 24 * 3600_000).toISOString())
    if ((count ?? 0) >= LIMITE_DE_ADESOES_POR_NUMERO) return [{ texto: FALAS.limite }]

    const dados = adesaoPeloWhatsapp(empresa, { nomeNoWhatsapp: m.nome, noMapa: escolha.noMapa })
    const criado = await criarEstabelecimento(admin, {
      workspaceId, campanha: CAMPANHA, dados, canal: 'whatsapp', whatsapp: numero, confirmadoPor: 'whatsapp', consentimento: consentimentoDaAdesao(escolha.noMapa),
    })
    if (criado.ok) return [{ texto: FALAS.feito({ nome: dados.nome, codigo: criado.codigo, ativado: false }) }]
    if ('jaExiste' in criado) return [{ texto: FALAS.feito({ nome: criado.jaExiste.nome, codigo: criado.jaExiste.codigo, ativado: Boolean(criado.jaExiste.ativadoEm), jaExistia: true }) }]
    console.error('[captacao] cadastro pelo WhatsApp não gravado:', criado.erro)
    return [{ texto: FALAS.indisponivel }]
  } catch (causa) {
    console.error('[captacao] conversa da campanha:', causa instanceof Error ? causa.message : causa)
    return [{ texto: FALAS.indisponivel }]
  }
}
