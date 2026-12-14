'use server'

import { createHash } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { requirePermissao } from '@/lib/session'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  NOME_DO_LOGO, TAMANHO_MAXIMO_DO_LOGO, ehCampanha, ehSituacaoDaProposta, extensaoDaImagem, lerAplicacao, lerApoiador, lerConfiguracao, lerEtapa, lerResultado,
  type SlugDaCampanha,
} from '@/lib/captacao/regras'
import { atualizarSeNoAr, publicarCampanha } from '@/lib/captacao/publicacao'
import { ehSituacaoDoEstabelecimento, pontoValido } from '@/lib/captacao/estabelecimentos'
import { configDaCampanha, ligarWebhookDaCampanha } from '@/lib/whatsapp/servidor'
import { ehPeca, lerLote } from '@/lib/captacao/qr'
import { criarQrDeLote } from '@/lib/captacao/qr-servidor'
import { ehIdDeFoto } from '@/lib/captacao/fotos'
import { apagarArquivosDeFoto, caminhosDasFotosDaCasa, decidirFotoDoCartaz } from '@/lib/captacao/fotos-servidor'

/**
 * Captação com empresas e prestação de contas de campanha (ARQUITETURA §7.41).
 * Toda action confere a permissão e filtra pelo espaço. Depois de gravar, a
 * página da campanha no site é regerada sozinha, se já foi publicada uma vez;
 * se o site não responder, o lançamento fica gravado e a tela avisa.
 */

type Resultado = { erro?: string; aviso?: string }
type Admin = ReturnType<typeof createAdminClient>
type Tabela = 'captacao_apoiadores' | 'captacao_resultados' | 'captacao_etapas' | 'captacao_aplicacoes'

const hojeEmSaoPaulo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

async function contexto(campanha: string) {
  const c = await requirePermissao('captacao.gerenciar')
  if (!ehCampanha(campanha)) throw new Error('Campanha não encontrada.')
  return { workspaceId: c.workspace.id as string, ator: c.user.id as string, admin: createAdminClient(), slug: campanha as SlugDaCampanha }
}

function erroDoBanco(error: { message?: string; code?: string }, padrao: string): never {
  if (error.code === '23514') throw new Error('Algum campo passou do tamanho permitido ou está fora da lista.')
  if (error.code === '42P01' || error.code === 'PGRST205') throw new Error('Uma migração da captação (cvrj_captacao_campanha, cvrj_captacao_estabelecimentos, cvrj_captacao_contato, cvrj_captacao_qr_rastreio ou cvrj_captacao_fotos) ainda não foi aplicada neste banco.')
  console.error('[captacao]', error.message)
  throw new Error(padrao)
}

/** Regera a página no site, se ela já está no ar; a falha do FTP vira aviso, nunca erro. */
async function refletirNoSite(workspaceId: string, slug: SlugDaCampanha, arquivos?: Parameters<typeof atualizarSeNoAr>[2]): Promise<string | undefined> {
  try {
    await atualizarSeNoAr(workspaceId, slug, arquivos)
    return undefined
  } catch (causa) {
    return `Gravado, mas a página no site não foi atualizada agora (${mensagemDoErro(causa, 'o FTP não respondeu')}). Use “Atualizar a página no site”.`
  }
}

async function gravar(admin: Admin, tabela: Tabela, workspaceId: string, slug: SlugDaCampanha, id: string | null, dados: Record<string, unknown>, ator: string | null): Promise<string> {
  if (id) {
    const { data, error } = await admin.from(tabela).update(dados).eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível salvar.')
    if (!data) throw new Error('Registro não encontrado.')
    return id
  }
  const { data, error } = await admin.from(tabela).insert({ ...dados, workspace_id: workspaceId, campanha: slug, ...(ator ? { criado_por: ator } : {}) }).select('id').single()
  if (error) erroDoBanco(error, 'Não foi possível salvar.')
  return data.id as string
}

async function apagar(admin: Admin, tabela: Tabela, workspaceId: string, slug: SlugDaCampanha, id: string) {
  const { data, error } = await admin.from(tabela).delete().eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).select('id').maybeSingle()
  if (error) erroDoBanco(error, 'Não foi possível excluir.')
  if (!data) throw new Error('Registro não encontrado.')
}

// ---------------------------------------------------------------- apoiadores

/** O logo vem no próprio formulário (até 400 KB): confere os bytes e dá ao arquivo um nome que muda com o conteúdo. */
async function lerLogo(formData: FormData): Promise<{ nome: string; bytes: Buffer } | null> {
  const arquivo = formData.get('logo')
  if (!(arquivo instanceof File) || arquivo.size === 0) return null
  if (arquivo.size > TAMANHO_MAXIMO_DO_LOGO) throw new Error('O logo pode ter até 400 KB. Peça à empresa uma versão menor, em PNG.')
  const bytes = Buffer.from(await arquivo.arrayBuffer())
  const extensao = extensaoDaImagem(bytes)
  if (!extensao) throw new Error('O logo precisa ser PNG, JPG ou WebP.')
  return { nome: `${createHash('sha256').update(bytes).digest('hex').slice(0, 12)}.${extensao}`, bytes }
}

export async function salvarApoiador(campanha: string, id: string | null, formData: FormData): Promise<Resultado & { id?: string }> {
  try {
    const { workspaceId, ator, admin, slug } = await contexto(campanha)
    const { dados, erros } = lerApoiador(formData)
    if (!dados) throw new Error(erros.join(' '))
    const logo = await lerLogo(formData)
    const removerLogo = formData.get('remover_logo') === 'on' && !logo

    let logoAntigo: string | null = null
    if (id) {
      const { data: atual } = await admin.from('captacao_apoiadores').select('logo_arquivo').eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).maybeSingle()
      if (!atual) throw new Error('Apoiador não encontrado.')
      logoAntigo = typeof atual.logo_arquivo === 'string' && NOME_DO_LOGO.test(atual.logo_arquivo) ? atual.logo_arquivo : null
    }
    const mudaLogo = Boolean(logo) || removerLogo
    const salvo = await gravar(admin, 'captacao_apoiadores', workspaceId, slug, id, { ...dados, ...(mudaLogo ? { logo_arquivo: logo?.nome ?? null } : {}) }, ator)

    // O logo antigo só sai do site se nenhum outro apoiador usa o mesmo arquivo (o nome vem do conteúdo).
    let apagarAntigo: string | null = null
    if (mudaLogo && logoAntigo && logoAntigo !== logo?.nome) {
      const { count } = await admin.from('captacao_apoiadores').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('campanha', slug).eq('logo_arquivo', logoAntigo)
      if (!count) apagarAntigo = logoAntigo
    }
    const aviso = await refletirNoSite(workspaceId, slug, mudaLogo ? { logo: logo ?? undefined, logoAntigo: apagarAntigo } : undefined)
    revalidatePath('/captacao')
    return { id: salvo, aviso }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar o apoiador.') }
  }
}

export async function excluirApoiador(campanha: string, id: string): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    const { data: atual } = await admin.from('captacao_apoiadores').select('logo_arquivo').eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).maybeSingle()
    await apagar(admin, 'captacao_apoiadores', workspaceId, slug, id)
    let logoAntigo: string | null = typeof atual?.logo_arquivo === 'string' && NOME_DO_LOGO.test(atual.logo_arquivo) ? atual.logo_arquivo : null
    if (logoAntigo) {
      const { count } = await admin.from('captacao_apoiadores').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('campanha', slug).eq('logo_arquivo', logoAntigo)
      if (count) logoAntigo = null
    }
    const aviso = await refletirNoSite(workspaceId, slug, logoAntigo ? { logoAntigo } : undefined)
    revalidatePath('/captacao')
    return { aviso }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível excluir o apoiador.') }
  }
}

// ---------------------------------------------------------------- entregas, cronograma e uso do dinheiro

async function salvarLinha(campanha: string, tabela: Tabela, id: string | null, ler: (hoje: string) => { dados?: object; erros: string[] }, padrao: string): Promise<Resultado & { id?: string }> {
  try {
    const { workspaceId, ator, admin, slug } = await contexto(campanha)
    const { dados, erros } = ler(hojeEmSaoPaulo())
    if (!dados) throw new Error(erros.join(' '))
    // captacao_etapas não tem criado_por: o cronograma é da campanha, não de quem digitou.
    const salvo = await gravar(admin, tabela, workspaceId, slug, id, dados as Record<string, unknown>, tabela === 'captacao_etapas' ? null : ator)
    const aviso = await refletirNoSite(workspaceId, slug)
    revalidatePath('/captacao')
    return { id: salvo, aviso }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, padrao) }
  }
}

async function excluirLinha(campanha: string, tabela: Tabela, id: string, padrao: string): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    await apagar(admin, tabela, workspaceId, slug, id)
    const aviso = await refletirNoSite(workspaceId, slug)
    revalidatePath('/captacao')
    return { aviso }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, padrao) }
  }
}

export async function salvarResultado(campanha: string, id: string | null, formData: FormData) {
  return salvarLinha(campanha, 'captacao_resultados', id, (hoje) => lerResultado(formData, hoje), 'Não foi possível salvar a entrega.')
}
export async function excluirResultado(campanha: string, id: string) {
  return excluirLinha(campanha, 'captacao_resultados', id, 'Não foi possível excluir a entrega.')
}
export async function salvarEtapa(campanha: string, id: string | null, formData: FormData) {
  return salvarLinha(campanha, 'captacao_etapas', id, () => lerEtapa(formData), 'Não foi possível salvar a etapa.')
}
export async function excluirEtapa(campanha: string, id: string) {
  return excluirLinha(campanha, 'captacao_etapas', id, 'Não foi possível excluir a etapa.')
}
export async function salvarAplicacao(campanha: string, id: string | null, formData: FormData) {
  return salvarLinha(campanha, 'captacao_aplicacoes', id, (hoje) => lerAplicacao(formData, hoje), 'Não foi possível salvar o gasto.')
}
export async function excluirAplicacao(campanha: string, id: string) {
  return excluirLinha(campanha, 'captacao_aplicacoes', id, 'Não foi possível excluir o gasto.')
}

// ---------------------------------------------------------------- metas, cotas e fechamento

export async function salvarConfiguracao(campanha: string, formData: FormData): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    const { dados, erros } = lerConfiguracao(formData)
    if (!dados) throw new Error(erros.join(' '))
    const { error } = await admin.from('captacao_campanhas').upsert({ workspace_id: workspaceId, slug, ...dados }, { onConflict: 'workspace_id,slug' })
    if (error) erroDoBanco(error, 'Não foi possível salvar a campanha.')
    const aviso = await refletirNoSite(workspaceId, slug)
    revalidatePath('/captacao')
    return { aviso }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar a campanha.') }
  }
}

/** A primeira publicação e o "Atualizar a página no site": sobe a página com o que está no banco agora. */
export async function publicarPaginaDaCampanha(campanha: string): Promise<Resultado> {
  try {
    const { workspaceId, slug } = await contexto(campanha)
    await publicarCampanha(workspaceId, slug)
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível publicar a página no site.') }
  }
}

// ---------------------------------------------------------------- pedidos de proposta

export async function atualizarProposta(campanha: string, id: string, situacao: string, anotacao: string): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    if (!ehSituacaoDaProposta(situacao)) throw new Error('Situação inválida.')
    const nota = anotacao.trim()
    if (nota.length > 2000) throw new Error('A anotação pode ter até 2.000 caracteres.')
    const { data, error } = await admin.from('captacao_propostas').update({ situacao, anotacao: nota }).eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível salvar o pedido.')
    if (!data) throw new Error('Pedido não encontrado.')
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar o pedido.') }
  }
}

// ---------------------------------------------------------------- estabelecimentos (cadastro pelo site)

/**
 * O que a equipe pode mudar num estabelecimento que se cadastrou pelo site:
 * ocultar (sai do mapa, do comprovante e para de contar leituras), tirar ou
 * pôr no mapa a pedido do dono e corrigir o ponto. O ponto vem como o Google
 * Maps copia: "-22.9068, -43.1729". Os dados do cadastro em si não mudam aqui.
 */
export async function atualizarEstabelecimento(campanha: string, id: string, dados: { situacao: string; noMapa: boolean; ponto: string }): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    if (!ehSituacaoDoEstabelecimento(dados.situacao)) throw new Error('Situação inválida.')
    const bruto = dados.ponto.trim()
    let lat: number | null = null
    let lng: number | null = null
    if (bruto) {
      const partes = bruto.split(/[,;\s]+/).filter(Boolean).map((p) => Number(p))
      if (partes.length !== 2 || !pontoValido(partes[0], partes[1])) throw new Error('O ponto não confere. Cole a latitude e a longitude como o Google Maps copia: -22.9068, -43.1729.')
      ;[lat, lng] = partes
    }
    const { data, error } = await admin.from('captacao_estabelecimentos').update({ situacao: dados.situacao, no_mapa: dados.noMapa, lat, lng })
      .eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível salvar o estabelecimento.')
    if (!data) throw new Error('Estabelecimento não encontrado.')
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar o estabelecimento.') }
  }
}

/**
 * A equipe confirma o cadastro de quem não conseguiu pelo e-mail nem pelo WhatsApp (falou por telefone, veio à sede).
 * Fica marcado que foi a equipe. Quem já está confirmado continua como está.
 */
export async function confirmarEstabelecimento(campanha: string, id: string): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    const { data, error } = await admin.from('captacao_estabelecimentos').update({ confirmado_em: new Date().toISOString(), confirmado_por: 'equipe' })
      .eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).is('confirmado_em', null).select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível confirmar o cadastro.')
    if (!data) throw new Error('Este cadastro já estava confirmado ou não existe mais.')
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível confirmar o cadastro.') }
  }
}

/**
 * Liga o recebimento do número só da campanha (lib/captacao/whatsapp.ts): cadastra na Kapso o endereço que recebe o
 * que chega àquele número. O número do Palácio não entra nisso. A página no site só ganha o botão do WhatsApp quando
 * for atualizada depois.
 */
export async function ligarWhatsappDaCampanha(campanha: string): Promise<Resultado> {
  try {
    const { workspaceId, ator, admin } = await contexto(campanha)
    const config = await configDaCampanha(workspaceId)
    if (!config) throw new Error('Salve primeiro o Phone number ID do número da campanha em Configurações → Integrações, no cartão do WhatsApp. Tem de ser outro número, não o do Palácio.')
    const r = await ligarWebhookDaCampanha(config, workspaceId)
    if (r.erro) throw new Error(r.erro)
    await admin.from('activity_log').insert({ workspace_id: workspaceId, actor_id: ator, action: 'whatsapp_webhook_ligado', entity_type: 'integracao', metadata: { servico: 'kapso', numero: 'campanha' } })
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível ligar o recebimento do número da campanha.') }
  }
}

// ---------------------------------------------------------------- o contato depois do cartaz (lib/captacao/contato.ts)

/** Liga ou desliga as mensagens automáticas. Desligado, a rotina diária não envia nada; o que já saiu não se repete ao religar. */
export async function ligarContatoDaCampanha(campanha: string, ligado: boolean): Promise<Resultado> {
  try {
    const { workspaceId, ator, admin, slug } = await contexto(campanha)
    const { error } = await admin.from('captacao_campanhas').upsert({ workspace_id: workspaceId, slug, contato_ligado: ligado === true }, { onConflict: 'workspace_id,slug' })
    if (error) erroDoBanco(error, 'Não foi possível mudar as mensagens automáticas.')
    await admin.from('activity_log').insert({ workspace_id: workspaceId, actor_id: ator, action: ligado ? 'captacao_contato_ligado' : 'captacao_contato_desligado', entity_type: 'captacao', metadata: { campanha: slug } })
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mudar as mensagens automáticas.') }
  }
}

/** Marca como atendido o que o dono pediu por um botão da mensagem (ajuda, treinamento, cartaz novo, aviso de que fechou). */
export async function atenderPedidoDoEstabelecimento(campanha: string, id: string): Promise<Resultado> {
  try {
    const { workspaceId, admin } = await contexto(campanha)
    const { data, error } = await admin.from('captacao_pedidos').update({ situacao: 'atendido', atendido_em: new Date().toISOString() })
      .eq('id', id).eq('workspace_id', workspaceId).eq('situacao', 'novo').select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível marcar o pedido.')
    if (!data) throw new Error('Este pedido já estava atendido ou não existe mais.')
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível marcar o pedido.') }
  }
}

/** Cria o QR de um lote: peças que um parceiro imprime para casas que ainda não se cadastraram (aba "Leituras do QR"). */
export async function criarLoteDeQr(campanha: string, dados: { lote: string; peca: string }): Promise<Resultado> {
  try {
    const { workspaceId, ator, admin, slug } = await contexto(campanha)
    const lote = lerLote(dados?.lote)
    if (!lote) throw new Error('Dê um nome ao lote, com 2 a 120 caracteres.')
    if (!ehPeca(dados?.peca)) throw new Error('Escolha a peça do lote.')
    const criado = await criarQrDeLote(admin, { workspaceId, campanha: slug, peca: dados.peca, lote })
    if ('erro' in criado) erroDoBanco({ message: criado.erro }, 'Não foi possível criar o lote.')
    await admin.from('activity_log').insert({ workspace_id: workspaceId, actor_id: ator, action: 'captacao_lote_criado', entity_type: 'captacao', metadata: { campanha: slug, lote, peca: dados.peca } })
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível criar o lote.') }
  }
}

/** Apaga o cadastro e as leituras dele (pedido do titular ou cadastro falso). O QR impresso deixa de contar. */
export async function excluirEstabelecimento(campanha: string, id: string): Promise<Resultado> {
  try {
    const { workspaceId, admin, slug } = await contexto(campanha)
    // As linhas das fotos saem em cascata; os arquivos no Blob, não. A lista é lida antes e apagada depois.
    const { data: casa, error: falhaAoLer } = await admin.from('captacao_estabelecimentos').select('id').eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).maybeSingle()
    if (falhaAoLer) erroDoBanco(falhaAoLer, 'Não foi possível excluir o estabelecimento.')
    const fotos = casa ? await caminhosDasFotosDaCasa(admin, id) : []
    const { data, error } = await admin.from('captacao_estabelecimentos').delete().eq('id', id).eq('workspace_id', workspaceId).eq('campanha', slug).select('id').maybeSingle()
    if (error) erroDoBanco(error, 'Não foi possível excluir o estabelecimento.')
    if (!data) throw new Error('Estabelecimento não encontrado.')
    await apagarArquivosDeFoto(fotos)
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível excluir o estabelecimento.') }
  }
}

/**
 * A decisão sobre a foto do cartaz que o estabelecimento enviou pelo comprovante. Aprovar publica na página da
 * campanha (uma por casa: a anterior sai). Recusar vale para a foto em conferência e para a publicada (retirar).
 * A página lê as fotos da rota do mapa, então não precisa ser regerada.
 */
export async function decidirFoto(campanha: string, id: string, decisao: 'aprovar' | 'recusar'): Promise<Resultado> {
  try {
    const { workspaceId, admin, ator } = await contexto(campanha)
    if (!ehIdDeFoto(id) || (decisao !== 'aprovar' && decisao !== 'recusar')) throw new Error('Foto não encontrada.')
    await decidirFotoDoCartaz(admin, { workspaceId, id, decisao, ator })
    revalidatePath('/captacao')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível gravar a decisão sobre a foto.') }
  }
}
