'use server'

import { revalidatePath } from 'next/cache'
import { requirePermissao, requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createAdminClient } from '@/lib/supabase/admin'
import { ErroDoGoogle } from '@/lib/google/conta-de-servico'
import { ehControleDoNext, mensagemDoErro } from '@/lib/erro-de-acao'
import { auditarConta, avisarTrocaDeWhatsapp } from '@/lib/contas/servidor'
import { urlBase } from '@/lib/newsletter/contexto'
import { CATEGORIAS, type Categoria } from '@/lib/notificacoes/regras'
import {
  CODIGOS_POR_JANELA, CODIGO_TENTATIVAS, CODIGO_VALIDADE_MIN, JANELA_DOS_CODIGOS_MIN, WHATSAPP_PADRAO,
  codigoNoFormato, formatarNumero, linkDoWhatsapp, mascararNumero, numeroCanonico, textoDaRodadaDaFila, textoDoCodigo, textoDoCodigoDeIda, textoDoMenu, type SentidoDoCodigo,
} from '@/lib/whatsapp/regras'
import { entregar, processarFila } from '@/lib/whatsapp/fila'
import { confirmarNumeroDaEquipe } from '@/lib/whatsapp/confirmacao'
import { quemNoMenu } from '@/lib/whatsapp/bot'
import { lerConfigDoCartao } from '@/lib/whatsapp/assistente/cartao'
import { lerConfigDaColeta } from '@/lib/whatsapp/coleta-regras'
import { configDaColeta, prepararDestinoDaColeta, testarColeta } from '@/lib/whatsapp/coleta'
import {
  codigoConfere, configDoWhatsapp, gerarCodigo, hashDoCodigo, ligarWebhook, mandar, perfilConectado,
} from '@/lib/whatsapp/servidor'

/**
 * O WhatsApp do Palácio Virtual: a própria pessoa confirma o número dela
 * (Meu perfil) e a administração conecta o número do Palácio
 * (Configurações → WhatsApp).
 *
 * O número só passa a receber avisos depois de provado: a pessoa manda, dele,
 * o código que a tela mostra (o padrão; o bot confere), ou digita o código
 * que chega nele. Senão bastaria digitar o celular de outra pessoa para mandar
 * a ela os avisos (e o bot atenderia essa pessoa em nome da conta).
 */

type Resultado = { erro?: string; recado?: string }

/** O código de ida na tela: o número a confirmar, o código, o número do Palácio e o link com a mensagem pronta. */
export type CodigoDeIda = { numero: string; codigo: string; palacio: string | null; link: string | null; desde: string; expiraEm: string }

// ------------------------------------------------------------------ Meu perfil

/**
 * O começo dos dois caminhos: confere o número, a conta dona dele e o limite de
 * códigos, e guarda o hash de um código novo. Só o último vale, e o de ida e o
 * de volta contam juntos no limite.
 */
async function novoCodigo(formData: FormData, sentido: SentidoDoCodigo) {
  const context = await requireWorkspace({ escola: true })
  const numero = numeroCanonico(String(formData.get('numero') ?? ''))
  if (!numero) throw new Error('Número inválido. Use DDD e número, como (21) 98765-4321. De fora do Brasil, comece com + e o código do país.')
  const admin = createAdminClient()
  const config = await configDoWhatsapp(context.workspace.id)
  if (!config) throw new Error('O WhatsApp do Palácio Virtual ainda não foi ligado pela administração.')

  const { data: dono, error: semTabela } = await admin.from('whatsapp_contas').select('user_id').eq('numero', numero).maybeSingle()
  if (semTabela) throw new Error('O WhatsApp ainda não está pronto no banco. Avise a administração.')
  if (dono && dono.user_id !== context.user.id) throw new Error('Esse número já está confirmado em outra conta do Palácio Virtual.')

  const janela = new Date(Date.now() - JANELA_DOS_CODIGOS_MIN * 60_000).toISOString()
  const { count } = await admin.from('whatsapp_codigos').select('id', { count: 'exact', head: true }).eq('user_id', context.user.id).gte('criado_em', janela)
  if ((count ?? 0) >= CODIGOS_POR_JANELA) throw new Error(`Você já pediu ${CODIGOS_POR_JANELA} códigos nos últimos ${JANELA_DOS_CODIGOS_MIN} minutos. Espere um pouco e tente de novo.`)

  // Só o último código vale.
  await admin.from('whatsapp_codigos').update({ usado_em: new Date().toISOString() }).eq('user_id', context.user.id).is('usado_em', null)
  const codigo = gerarCodigo()
  const agora = new Date()
  const expiraEm = new Date(agora.getTime() + CODIGO_VALIDADE_MIN * 60_000).toISOString()
  const { error } = await admin.from('whatsapp_codigos').insert({
    user_id: context.user.id, numero, codigo_hash: hashDoCodigo(context.user.id, numero, codigo, sentido), expira_em: expiraEm,
  })
  if (error) throw new Error('Não foi possível gerar o código.')
  return { context, admin, config, numero, codigo, desde: agora.toISOString(), expiraEm }
}

/**
 * O caminho padrão: a tela mostra o código e a pessoa manda ao número do
 * Palácio (o link abre o WhatsApp com a mensagem pronta). Nada sai daqui: quem
 * escreve é a pessoa, então não depende da janela de 24 h nem de modelo. O bot
 * confere e confirma (lib/whatsapp/bot.ts); a tela vê por conferirConfirmacaoDoWhatsapp.
 */
export async function gerarCodigoDeIdaDoWhatsapp(formData: FormData): Promise<Resultado & { ida?: CodigoDeIda }> {
  try {
    const { config, numero, codigo, desde, expiraEm } = await novoCodigo(formData, 'ida')
    // O número do Palácio vem da Kapso; sem ele, a tela mostra só o código e a instrução.
    const { numero: doPalacio } = await perfilConectado(config)
    return {
      ida: {
        numero: formatarNumero(numero), codigo, palacio: doPalacio ? formatarNumero(doPalacio) : null,
        link: linkDoWhatsapp(doPalacio, textoDoCodigoDeIda(codigo)), desde, expiraEm,
      },
    }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível gerar o código.') }
  }
}

/**
 * A tela do código de ida pergunta, a cada poucos segundos, se o bot já
 * confirmou aquele número. Só lê. `valendo` = o código ainda espera a mensagem
 * (não venceu, não foi trocado, não errou demais).
 */
export async function conferirConfirmacaoDoWhatsapp(numeroNaTela: string, desde: string): Promise<{ confirmado: boolean; valendo: boolean }> {
  try {
    const context = await requireWorkspace({ escola: true })
    const numero = numeroCanonico(numeroNaTela)
    if (!numero) return { confirmado: false, valendo: false }
    const admin = createAdminClient()
    const [{ data: conta }, { data: pendente }] = await Promise.all([
      admin.from('whatsapp_contas').select('confirmado_em').eq('user_id', context.user.id).eq('numero', numero).maybeSingle(),
      admin.from('whatsapp_codigos').select('id').eq('user_id', context.user.id).eq('numero', numero).is('usado_em', null)
        .gt('expira_em', new Date().toISOString()).lt('tentativas', CODIGO_TENTATIVAS).limit(1).maybeSingle(),
    ])
    // Só vale a confirmação depois do código: quem já tinha este número e gerou outro não vê "confirmado" antes da hora.
    const confirmado = Boolean(conta && new Date(conta.confirmado_em as string).getTime() >= new Date(desde).getTime())
    return { confirmado, valendo: Boolean(pendente) }
  } catch (causa) {
    if (ehControleDoNext(causa)) throw causa
    // Falha passageira: a tela pergunta de novo daqui a pouco.
    return { confirmado: false, valendo: true }
  }
}

/**
 * A alternativa: o Palácio manda o código ao número e a pessoa digita. Só chega dentro da janela de 24 h ou pelo modelo de Autenticação.
 * `codigoTrocado`: o envio falhou depois de o código novo tomar o lugar do anterior — o código de ida que
 * a tela mostrava não vale mais, e ela volta ao formulário do número (onde está o “Gerar código”).
 */
export async function pedirCodigoDoWhatsapp(formData: FormData): Promise<Resultado & { numero?: string; codigoTrocado?: boolean }> {
  try {
    const { context, admin, config, numero, codigo } = await novoCodigo(formData, 'volta')
    // Fora da janela de 24 h, o código vai sozinho pelo modelo de Autenticação (o texto é fixo da Meta).
    const envio = await mandar(admin, context.workspace.id, { numero, texto: textoDoCodigo(codigo), tipo: 'codigo', codigo, userId: context.user.id, config })
    // Sem confirmação a tempo, o código costuma chegar com atraso: a tela abre o campo mesmo assim.
    if (!envio.ok && envio.semResposta) {
      return { recado: `O WhatsApp demorou a confirmar o envio para ${formatarNumero(numero)}. O código deve chegar em instantes: digite abaixo quando chegar. Se não chegar em 2 minutos, peça outro.`, numero: formatarNumero(numero) }
    }
    if (!envio.ok) {
      return { erro: `O código não saiu: ${envio.erro} Use “Gerar código” e mande o código ao Palácio pelo WhatsApp: esse caminho não depende disso.`.slice(0, 500), codigoTrocado: true }
    }
    return { recado: `Mandamos um código para ${formatarNumero(numero)} pelo WhatsApp. Ele vale por ${CODIGO_VALIDADE_MIN} minutos.`, numero: formatarNumero(numero) }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mandar o código.') }
  }
}

export async function confirmarCodigoDoWhatsapp(formData: FormData): Promise<Resultado> {
  try {
    const context = await requireWorkspace({ escola: true })
    const codigo = String(formData.get('codigo') ?? '').replace(/\D/g, '')
    if (!codigoNoFormato(codigo)) throw new Error('O código tem 6 números.')
    const admin = createAdminClient()
    const { data: pendente } = await admin.from('whatsapp_codigos').select('id, numero, codigo_hash, tentativas, expira_em')
      .eq('user_id', context.user.id).is('usado_em', null).order('criado_em', { ascending: false }).limit(1).maybeSingle()
    if (!pendente || new Date(pendente.expira_em as string) <= new Date()) throw new Error('O código venceu ou não foi pedido. Peça um novo.')
    const tentativas = Number(pendente.tentativas ?? 0)
    if (tentativas >= CODIGO_TENTATIVAS) {
      await admin.from('whatsapp_codigos').update({ usado_em: new Date().toISOString() }).eq('id', pendente.id)
      throw new Error('Muitas tentativas erradas. Peça um código novo.')
    }
    const numero = pendente.numero as string
    // Só o código de volta (o que chegou no número): o de ida, mostrado na tela, não serve aqui.
    if (!codigoConfere(pendente.codigo_hash as string, context.user.id, numero, codigo, 'volta')) {
      await admin.from('whatsapp_codigos').update({ tentativas: tentativas + 1 }).eq('id', pendente.id).eq('tentativas', tentativas)
      const restam = CODIGO_TENTATIVAS - tentativas - 1
      throw new Error(restam > 0 ? `Código errado. ${restam === 1 ? 'Resta 1 tentativa' : `Restam ${restam} tentativas`}.` : 'Código errado. Peça um código novo.')
    }

    const r = await confirmarNumeroDaEquipe(admin, { codigoId: pendente.id as string, userId: context.user.id, numero, workspaceId: context.workspace.id, sentido: 'volta' })
    if (!r.ok) {
      throw new Error(r.motivo === 'usado' ? 'Esse código já foi usado. Peça um novo.'
        : r.motivo === 'outra_conta' ? 'Esse número acabou de ser confirmado em outra conta.' : 'Não foi possível guardar o número.')
    }
    // Boas-vindas com o menu: a pessoa vê na hora o que o número faz (o mesmo menu do bot, com as áreas dela: quemNoMenu).
    const nome = context.profile?.full_name ?? null
    const quem = await quemNoMenu(admin, context.workspace.id, { id: context.user.id, nome, papel: context.role })
    await entregar(admin, context.workspace.id, {
      numero, tipo: 'bot', userId: context.user.id,
      texto: `Pronto: os avisos do Palácio Virtual passam a chegar por aqui.\n\n${textoDoMenu({ nome, pausado: false, urlBase: urlBase(), ...quem })}`,
    })
    revalidatePath('/perfil')
    return { recado: `WhatsApp confirmado: ${formatarNumero(numero)}.` }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível confirmar o código.') }
  }
}

export async function pausarMeuWhatsapp(pausar: boolean): Promise<Resultado> {
  try {
    const context = await requireWorkspace({ escola: true })
    const { data, error } = await createAdminClient().from('whatsapp_contas')
      .update({ pausado_em: pausar ? new Date().toISOString() : null, atualizado_em: new Date().toISOString() })
      .eq('user_id', context.user.id).select('user_id').maybeSingle()
    if (error || !data) throw new Error('Não foi possível mudar agora.')
    revalidatePath('/perfil')
    return { recado: pausar ? 'Avisos por WhatsApp pausados.' : 'Avisos por WhatsApp ligados de novo.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mudar agora.') }
  }
}

/**
 * Tira o número da conta. O e-mail confirmado recebe o aviso de segurança, e o
 * próprio número removido um recado curto, sem nome: se quem removeu não foi a
 * pessoa (uma sessão esquecida aberta), é por eles que ela descobre.
 */
export async function removerMeuWhatsapp(): Promise<Resultado> {
  try {
    const context = await requireWorkspace({ escola: true })
    const admin = createAdminClient()
    const { data: removida, error } = await admin.from('whatsapp_contas').delete().eq('user_id', context.user.id).select('numero').maybeSingle()
    if (error) throw new Error('Não foi possível remover o número.')
    await admin.from('whatsapp_codigos').update({ usado_em: new Date().toISOString() }).eq('user_id', context.user.id).is('usado_em', null)
    const anterior = (removida?.numero as string | undefined) ?? null
    await auditarConta(admin, {
      userId: context.user.id, atorId: context.user.id, acao: 'whatsapp_removido', workspaceId: context.workspace.id,
      detalhes: anterior ? { numero: mascararNumero(anterior) } : {},
    })
    await avisarTrocaDeWhatsapp(admin, context.user.id, { anterior, novo: null })
    revalidatePath('/perfil')
    return { recado: `Número removido. Os avisos continuam no sino e no e-mail.${anterior ? ' Por segurança, avisamos o número removido e o seu e-mail confirmado.' : ''}` }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível remover o número.') }
  }
}

/** Por assunto, o que chega pelo WhatsApp. */
export async function salvarCategoriasDoWhatsapp(categorias: Record<string, boolean>): Promise<Resultado> {
  try {
    const context = await requireWorkspace({ escola: true })
    const limpas = Object.fromEntries(CATEGORIAS.map((c) => [c, typeof categorias?.[c] === 'boolean' ? categorias[c] : WHATSAPP_PADRAO])) as Record<Categoria, boolean>
    const { error } = await createAdminClient().from('notificacao_preferencias')
      .upsert({ user_id: context.user.id, whatsapp: limpas, atualizado_em: new Date().toISOString() }, { onConflict: 'user_id' })
    if (error) throw new Error('Não foi possível salvar a preferência.')
    revalidatePath('/perfil')
    return { recado: 'Preferência salva.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar a preferência.') }
  }
}

// ------------------------------------------------------------------ Configurações → WhatsApp

async function exigirAdmin() {
  const context = await requireWorkspace()
  if (!pode(context.role, 'integracoes.configurar')) throw new Error('Só administradores conectam o WhatsApp do Palácio Virtual.')
  const config = await configDoWhatsapp(context.workspace.id)
  if (!config) throw new Error('Configure primeiro a chave da Kapso e o Phone number ID em Configurações → Integrações.')
  return { context, config }
}

async function registrarNaAtividade(workspaceId: string, atorId: string, acao: string) {
  await createAdminClient().from('activity_log').insert({ workspace_id: workspaceId, actor_id: atorId, action: acao, entity_type: 'integracao', metadata: { servico: 'kapso' } })
}

export async function ligarRecebimentoDoWhatsapp(): Promise<Resultado> {
  try {
    const { context, config } = await exigirAdmin()
    const r = await ligarWebhook(config, context.workspace.id)
    if (r.erro) throw new Error(r.erro)
    await registrarNaAtividade(context.workspace.id, context.user.id, 'whatsapp_webhook_ligado')
    revalidatePath('/configuracoes/whatsapp')
    return { recado: 'Recebimento ligado: o bot passa a responder a quem escreve para o número.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível ligar o recebimento.') }
  }
}

/** Faz a fila andar agora (o que já pode sair; o silêncio continua valendo). */
export async function enviarFilaAgora(): Promise<Resultado> {
  try {
    const { context } = await exigirAdmin()
    const r = await processarFila(createAdminClient(), context.workspace.id, { orcamentoMs: 120_000, limite: 30 })
    revalidatePath('/configuracoes/whatsapp')
    // O mesmo texto do comando "fila" pelo WhatsApp (lib/whatsapp/admin.ts).
    return { recado: textoDaRodadaDaFila(r) }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível fazer a fila andar.') }
  }
}

/** Mensagem de teste para o WhatsApp confirmado de quem clicou. */
export async function testarWhatsapp(): Promise<Resultado> {
  try {
    const { context, config } = await exigirAdmin()
    const admin = createAdminClient()
    const { data: conta } = await admin.from('whatsapp_contas').select('numero').eq('user_id', context.user.id).maybeSingle()
    if (!conta) throw new Error('Confirme antes o seu WhatsApp em Meu perfil: o teste vai para ele.')
    const envio = await mandar(admin, context.workspace.id, {
      numero: conta.numero as string, tipo: 'teste', userId: context.user.id, config,
      texto: `*Teste do Palácio Virtual*\n\nSe esta mensagem chegou, o WhatsApp do Palácio está funcionando. Responda *menu* para testar o bot.`,
    })
    if (!envio.ok) throw new Error(envio.erro)
    revalidatePath('/configuracoes/whatsapp')
    return { recado: `Teste enviado para ${formatarNumero(conta.numero as string)}.` }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mandar o teste.') }
  }
}

// ------------------------------------------------------------------ Configurações → WhatsApp → Assistente

/** A tabela do assistente ainda não existe: a migração dele não foi aplicada. */
const semTabelaDoAssistente = (error: { code?: string; message?: string } | null) =>
  error?.code === 'PGRST205' || error?.code === '42P01' || /does not exist|schema cache/i.test(error?.message ?? '')

/**
 * O cartão "Assistente": liga, desliga e ajusta o assistente do WhatsApp (whatsapp_ia_config) sem deploy. Vale a
 * partir da próxima mensagem. Só quem configura as integrações; as pessoas do piloto têm de ser da equipe do
 * espaço (a da escola fica de fora da v1).
 */
export async function salvarAssistenteDoWhatsapp(entrada: unknown): Promise<Resultado> {
  try {
    const context = await requirePermissao('integracoes.configurar')
    const lido = lerConfigDoCartao(entrada)
    if (!lido.ok) throw new Error(lido.erro)
    const admin = createAdminClient()
    const c = lido.valor
    if (c.piloto.length) {
      const { data: membros } = await admin.from('workspace_members').select('user_id, role').eq('workspace_id', context.workspace.id).in('user_id', c.piloto)
      const daEquipe = new Set((membros ?? []).filter((m) => m.role !== 'escola').map((m) => m.user_id as string))
      if (c.piloto.some((id) => !daEquipe.has(id))) throw new Error('Alguém do piloto não é da equipe deste espaço.')
    }
    const { error } = await admin.from('whatsapp_ia_config').upsert({
      workspace_id: context.workspace.id, ...c, atualizado_por: context.user.id, atualizado_em: new Date().toISOString(),
    }, { onConflict: 'workspace_id' })
    if (error) throw new Error(semTabelaDoAssistente(error) ? 'O assistente ainda não está pronto no banco (falta aplicar a migração dele).' : 'Não foi possível salvar o assistente.')
    await admin.from('activity_log').insert({
      workspace_id: context.workspace.id, actor_id: context.user.id, action: 'whatsapp_assistente_configurado', entity_type: 'integracao',
      metadata: { servico: 'assistente', modo: c.modo, escrita: c.escrita, piloto: c.piloto.length },
    })
    revalidatePath('/configuracoes/whatsapp')
    return { recado: c.modo === 'desligado' ? 'Assistente desligado: o bot responde só aos comandos do menu, como antes.' : 'Assistente salvo. Vale a partir da próxima mensagem.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar o assistente.') }
  }
}

/** Tira a pausa do assistente (o disjuntor, a chave recusada ou o modelo inexistente) depois de resolver a causa. */
export async function retomarAssistenteDoWhatsapp(): Promise<Resultado> {
  try {
    const context = await requirePermissao('integracoes.configurar')
    const { error } = await createAdminClient().from('whatsapp_ia_config')
      .update({ pausada_ate: null, motivo_pausa: null, falhas_seguidas: 0, atualizado_por: context.user.id, atualizado_em: new Date().toISOString() })
      .eq('workspace_id', context.workspace.id)
    if (error) throw new Error('Não foi possível retomar o assistente.')
    revalidatePath('/configuracoes/whatsapp')
    return { recado: 'Pausa encerrada: o assistente volta na próxima mensagem.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível retomar o assistente.') }
  }
}

/**
 * O cartão "Coleta de fotos do acervo" (lib/whatsapp/coleta.ts): liga e desliga a coleta do Acervo 2026 pelo WhatsApp,
 * a pasta do Drive, a planilha de controle, a espera do lote e os números do piloto, tudo em acervo_coleta_config.
 * Vale a partir da próxima mensagem, sem deploy. Só quem configura as integrações.
 */
export async function salvarColetaDoAcervo(entrada: unknown): Promise<Resultado> {
  try {
    const context = await requirePermissao('integracoes.configurar')
    const admin = createAdminClient()
    // Campo vazio não apaga a pasta nem a planilha já guardadas: o Palácio pode tê-las criado com a tela aberta
    // (a rotina faz isso sozinha), e apagar faria nascer outra planilha. Para trocar, cola-se o endereço novo.
    const guardada = await configDaColeta(admin, context.workspace.id)
    const e = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>
    const lido = lerConfigDaColeta({ ...e, pasta: String(e.pasta ?? '').trim() || guardada?.pastaId || '', planilha: String(e.planilha ?? '').trim() || guardada?.planilhaId || '' })
    if (!lido.ok) throw new Error(lido.erro)
    const c = lido.valor
    const { error } = await admin.from('acervo_coleta_config').upsert({
      workspace_id: context.workspace.id, ligado: c.ligado, pasta_id: c.pastaId || null, planilha_id: c.planilhaId || null, janela_seg: c.janelaSeg, piloto: c.piloto,
      atualizado_por: context.user.id, atualizado_em: new Date().toISOString(),
    }, { onConflict: 'workspace_id' })
    if (error) throw new Error(['42P01', 'PGRST205'].includes(error.code ?? '') ? 'A coleta ainda não está pronta no banco (falta aplicar a migração dela).' : 'Não foi possível salvar a coleta.')
    await admin.from('activity_log').insert({
      workspace_id: context.workspace.id, actor_id: context.user.id, action: 'acervo_coleta_configurada', entity_type: 'integracao',
      metadata: { servico: 'acervo_coleta', ligado: c.ligado, piloto: c.piloto.length, janela_seg: c.janelaSeg },
    })
    revalidatePath('/configuracoes/whatsapp')
    return {
      recado: !c.ligado ? 'Coleta desligada: fotos e vídeos voltam ao caminho de antes.'
        : c.piloto.length ? `Coleta ligada só para ${c.piloto.length === 1 ? 'o número' : `os ${c.piloto.length} números`} do piloto. Vale a partir da próxima mensagem.`
          : 'Coleta ligada para todos os números. Vale a partir da próxima mensagem.',
    }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar a coleta.') }
  }
}

/** "Criar a pasta e a planilha": o Palácio cria as duas no Google Drive já conectado e guarda na configuração. */
export async function prepararColetaDoAcervo(opcoes: { novas?: boolean } = {}): Promise<Resultado> {
  try {
    const context = await requirePermissao('integracoes.configurar')
    const admin = createAdminClient()
    const r = await prepararDestinoDaColeta(admin, context.workspace.id, { naHora: true, novas: opcoes?.novas === true })
    if (!r.ok) throw new Error(r.erro)
    await admin.from('activity_log').insert({
      workspace_id: context.workspace.id, actor_id: context.user.id, action: 'acervo_coleta_destino_criado', entity_type: 'integracao',
      metadata: { servico: 'acervo_coleta', pasta: r.criou.pasta, planilha: r.criou.planilha },
    })
    revalidatePath('/configuracoes/whatsapp')
    return { recado: r.criou.pasta || r.criou.planilha ? 'Pronto: criei a pasta “Acervo 2026/_entrada” e a planilha de controle no Google Drive do Palácio, as duas privadas. Agora é só ligar a coleta e salvar.' : 'A pasta e a planilha já estavam prontas.' }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível criar a pasta e a planilha.') }
  }
}

/** "Testar": a conta de serviço enxerga a pasta e escreve na planilha salvas? Grava o cabeçalho se a aba estiver vazia. */
export async function testarColetaDoAcervo(): Promise<Resultado> {
  try {
    const context = await requirePermissao('integracoes.configurar')
    const c = await configDaColeta(createAdminClient(), context.workspace.id)
    if (!c?.pastaId || !c.planilhaId) throw new Error('Salve antes a pasta do Drive e a planilha de controle.')
    const r = await testarColeta(context.workspace.id, c.pastaId, c.planilhaId)
    const cabecalho = r.cabecalho === 'criado' ? ' Gravei o cabeçalho na aba "entradas".'
      : r.cabecalho === 'diferente' ? ' Atenção: a primeira linha da aba "entradas" não é o cabeçalho esperado; as linhas novas entram no fim, na ordem de sempre.' : ''
    return {
      recado: `Tudo certo: a pasta "${r.pasta}" e a planilha respondem.${r.emDriveCompartilhado || r.modo !== 'conta' ? '' : ' Atenção: a pasta não está num Drive compartilhado, e a conta de serviço não tem espaço próprio: os envios vão falhar.'}${cabecalho}`,
    }
  } catch (causa) {
    return { erro: causa instanceof ErroDoGoogle ? causa.message : mensagemDoErro(causa, 'Não foi possível testar a coleta.') }
  }
}
