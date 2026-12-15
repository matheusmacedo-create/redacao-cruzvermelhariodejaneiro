'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { notificar } from '@/lib/notificacoes/servidor'
import { conferirSenha } from '@/lib/atas/senha'
import { ENCERRAMENTO_PADRAO, colunasDosCampos, hojeEmBrasilia, lerCanonico, normalizarCampos } from '@/lib/atas/documento'

/**
 * Atas de reunião (ARQUITETURA §7.42). O rascunho é editado direto na tabela
 * (as políticas só deixam mexer nos campos da ata, e só enquanto é rascunho).
 * Emitir, assinar, recusar e cancelar passam por funções do banco, que dão o
 * número, congelam o texto e registram quem assinou o quê — o mesmo desenho
 * dos ofícios (app/actions/oficios.ts).
 */

type Resultado = { erro?: string }

// O banco escreve mensagens próprias (P0001) para as recusas de regra; o
// resto (permissão, rede) vira uma mensagem genérica sem detalhe interno.
function erroDoBanco(error: { message?: string; code?: string } | null, padrao: string): never {
  if (error?.code === 'P0001' && error.message) throw new Error(error.message)
  throw new Error(padrao)
}

function revalidar(id?: string) {
  revalidatePath('/atas')
  if (id) revalidatePath(`/atas/${id}`)
}

const codigo = (a: { ano: number | null; numero: number | null }) => (a.numero && a.ano ? `${String(a.numero).padStart(3, '0')}/${a.ano}` : '')

async function registrar(workspaceId: string, autor: string, action: string, ataId: string, metadata: Record<string, unknown>) {
  const supabase = await createClient()
  await supabase.from('activity_log').insert({ workspace_id: workspaceId, actor_id: autor, action, entity_type: 'ata', entity_id: ataId, metadata })
}

export async function criarAta() {
  const context = await requireWorkspace()
  const supabase = await createClient()
  // Quem escreve a ata quase sempre esteve na reunião: já entra na lista, como presente.
  const eu = { nome: String(context.profile?.full_name ?? '').trim().slice(0, 200), cargo: String(context.profile?.job_title ?? '').trim().slice(0, 120) || null, situacao: 'presente', funcao: null, user_id: context.user.id }
  const { data, error } = await supabase.from('atas').insert({
    workspace_id: context.workspace.id, criado_por: context.user.id,
    data_reuniao: hojeEmBrasilia(),
    participantes: eu.nome ? [eu] : [],
    encerramento: ENCERRAMENTO_PADRAO,
  }).select('id').single()
  if (error || !data) throw new Error('Não foi possível criar a ata.')
  revalidar()
  redirect(`/atas/${data.id}`)
}

export async function salvarRascunhoDeAta(id: string, campos: unknown): Promise<Resultado & { salvoEm?: string }> {
  try {
    const context = await requireWorkspace()
    const supabase = await createClient()
    const agora = new Date().toISOString()
    const { data, error } = await supabase.from('atas')
      .update({ ...colunasDosCampos(normalizarCampos(campos)), updated_at: agora })
      .eq('id', id).eq('workspace_id', context.workspace.id).eq('estado', 'rascunho').select('id')
    if (error) throw new Error('Não foi possível salvar o rascunho.')
    if (!data?.length) throw new Error('Este rascunho não pode ser editado por você, ou já foi emitido.')
    revalidar(id)
    return { salvoEm: agora }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar o rascunho.') }
  }
}

export async function excluirRascunhoDeAta(id: string): Promise<Resultado> {
  try {
    const context = await requireWorkspace()
    const supabase = await createClient()
    const { data, error } = await supabase.from('atas').delete().eq('id', id).eq('workspace_id', context.workspace.id).eq('estado', 'rascunho').select('id')
    if (error) throw new Error('Não foi possível apagar o rascunho.')
    if (!data?.length) throw new Error('Só quem criou o rascunho, ou um admin, pode apagá-lo.')
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível apagar o rascunho.') }
  }
  revalidar()
  redirect('/atas')
}

/**
 * Avisa sobre uma ata quem precisa saber. O número e o assunto vêm do banco,
 * para o aviso não depender do que a tela mandou. Os avisos de ata usam a
 * categoria "oficios" das notificações ("Ofícios e atas"): a mesma escolha de
 * e-mail e WhatsApp de quem assina documentos, sem migrar a lista de categorias.
 */
async function avisarSobreAta(p: {
  workspaceId: string; ataId: string; atorId: string; quem: 'assinantes_pendentes' | 'assinantes' | 'autor' | 'todos'
  titulo: (a: { numero: string; titulo: string }) => string; mensagem: string; citacao?: string | null; botao?: string
}) {
  const admin = createAdminClient()
  const [{ data: a }, { data: assinantes }] = await Promise.all([
    admin.from('atas').select('ano, numero, titulo, criado_por').eq('id', p.ataId).eq('workspace_id', p.workspaceId).maybeSingle(),
    admin.from('ata_assinantes').select('user_id, estado').eq('ata_id', p.ataId),
  ])
  if (!a) return
  const doc = { numero: codigo(a), titulo: a.titulo ?? '' }
  const pendentes = (assinantes ?? []).filter((x) => x.estado === 'pendente').map((x) => x.user_id)
  const todos = (assinantes ?? []).map((x) => x.user_id)
  const para = p.quem === 'autor' ? [a.criado_por] : p.quem === 'assinantes_pendentes' ? pendentes : p.quem === 'assinantes' ? todos : [a.criado_por, ...todos]
  await notificar(admin, {
    workspaceId: p.workspaceId, para, atorId: p.atorId, categoria: 'oficios',
    titulo: p.titulo(doc), mensagem: p.mensagem, citacao: p.citacao, link: `/atas/${p.ataId}`, botao: p.botao ?? 'Abrir a ata',
  })
}

export async function emitirAta(id: string, assinantes: { userId: string; cargo: string }[]): Promise<Resultado & { numero?: string }> {
  try {
    const context = await requireWorkspace()
    const supabase = await createClient()
    const lista = (Array.isArray(assinantes) ? assinantes : []).slice(0, 30)
      .map((a) => ({ user_id: String(a?.userId ?? ''), cargo: String(a?.cargo ?? '').trim().slice(0, 120) }))
    const { data, error } = await supabase.rpc('emitir_ata', { p_ata_id: id, p_assinantes: lista })
    if (error) erroDoBanco(error, 'Não foi possível emitir a ata.')
    const { data: a } = await supabase.from('atas').select('titulo').eq('id', id).maybeSingle()
    await registrar(context.workspace.id, context.user.id, 'ata_emitida', id, { numero: data, titulo: a?.titulo ?? '' })
    const quem = context.profile?.full_name || 'Um colega'
    await avisarSobreAta({
      workspaceId: context.workspace.id, ataId: id, atorId: context.user.id, quem: 'assinantes_pendentes',
      titulo: (d) => `${quem} pediu sua assinatura na ata ${d.numero}`,
      mensagem: `Reunião: ${a?.titulo ?? ''}. Leia a ata e assine (ou recuse, dizendo o motivo).`,
      botao: 'Ler e assinar',
    })
    revalidar(id)
    return { numero: String(data) }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível emitir a ata.') }
  }
}

export async function assinarAta(id: string, hash: string, senha: string, concordo: boolean): Promise<Resultado & { concluido?: boolean }> {
  try {
    if (!concordo) throw new Error('Marque a confirmação de que leu a ata.')
    if (!/^[0-9a-f]{64}$/.test(String(hash))) throw new Error('Ata inválida. Recarregue a página.')
    if (!senha) throw new Error('Digite a sua senha para assinar.')
    const context = await requireWorkspace()
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email || user.id !== context.user.id) throw new Error('Sessão expirada. Entre de novo para assinar.')
    await conferirSenha(user.email, user.id, String(senha))

    const h = await headers()
    const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || ''
    const { data: concluido, error } = await supabase.rpc('assinar_ata', {
      p_ata_id: id, p_hash: hash, p_ip: ip.slice(0, 64), p_user_agent: (h.get('user-agent') ?? '').slice(0, 300),
    })
    if (error) erroDoBanco(error, 'Não foi possível registrar a assinatura.')
    const { data: a } = await supabase.from('atas').select('ano,numero,titulo').eq('id', id).maybeSingle()
    await registrar(context.workspace.id, context.user.id, 'ata_assinada', id, { numero: a ? codigo(a) : '', titulo: a?.titulo ?? '', concluido: Boolean(concluido) })
    const quem = context.profile?.full_name || 'Um colega'
    await avisarSobreAta(concluido
      ? { workspaceId: context.workspace.id, ataId: id, atorId: context.user.id, quem: 'todos',
          titulo: (d) => `Ata ${d.numero} assinada por todos`, mensagem: `${quem} deu a última assinatura em "${a?.titulo ?? ''}". A ata está concluída.` }
      : { workspaceId: context.workspace.id, ataId: id, atorId: context.user.id, quem: 'autor',
          titulo: (d) => `${quem} assinou a ata ${d.numero}`, mensagem: `"${a?.titulo ?? ''}" ainda aguarda outras assinaturas.` })
    revalidar(id)
    return { concluido: Boolean(concluido) }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível registrar a assinatura.') }
  }
}

export async function recusarAssinaturaDeAta(id: string, motivo: string): Promise<Resultado> {
  try {
    const context = await requireWorkspace()
    const supabase = await createClient()
    const texto = String(motivo ?? '').trim().slice(0, 600)
    const { error } = await supabase.rpc('recusar_assinatura_de_ata', { p_ata_id: id, p_motivo: texto })
    if (error) erroDoBanco(error, 'Não foi possível registrar a recusa.')
    await registrar(context.workspace.id, context.user.id, 'ata_recusada', id, {})
    const quem = context.profile?.full_name || 'Um colega'
    await avisarSobreAta({
      workspaceId: context.workspace.id, ataId: id, atorId: context.user.id, quem: 'autor',
      titulo: (d) => `${quem} recusou assinar a ata ${d.numero}`,
      mensagem: 'A ata foi cancelada. Veja o motivo e, se for o caso, faça uma nova com “Duplicar como rascunho”.',
      citacao: texto || null,
    })
    revalidar(id)
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível registrar a recusa.') }
  }
}

export async function cancelarAta(id: string, motivo: string): Promise<Resultado> {
  try {
    const context = await requireWorkspace()
    const supabase = await createClient()
    const texto = String(motivo ?? '').trim().slice(0, 600)
    const { error } = await supabase.rpc('cancelar_ata', { p_ata_id: id, p_motivo: texto })
    if (error) erroDoBanco(error, 'Não foi possível cancelar a ata.')
    await registrar(context.workspace.id, context.user.id, 'ata_cancelada', id, {})
    const quem = context.profile?.full_name || 'Um colega'
    await avisarSobreAta({
      workspaceId: context.workspace.id, ataId: id, atorId: context.user.id, quem: 'assinantes',
      titulo: (d) => `Ata ${d.numero} cancelada`,
      mensagem: `${quem} cancelou a ata: ela não vale mais e não recebe assinaturas.`,
      citacao: texto || null,
    })
    revalidar(id)
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível cancelar a ata.') }
  }
}

/** Um rascunho novo com o conteúdo de uma ata existente (para refazer uma cancelada, por exemplo). */
export async function duplicarAtaComoRascunho(id: string) {
  const context = await requireWorkspace()
  const supabase = await createClient()
  const { data: a } = await supabase.from('atas').select('conteudo_canonico').eq('id', id).eq('workspace_id', context.workspace.id).maybeSingle()
  const doc = lerCanonico(a?.conteudo_canonico ?? null)
  if (!doc) throw new Error('Ata não encontrada.')
  // O que foi congelado volta como rascunho; quem assina se escolhe de novo na emissão.
  const campos = normalizarCampos({
    tipo: doc.tipo, carater: doc.carater, titulo: doc.titulo, setor: doc.setor ?? '', dataReuniao: doc.dataReuniao,
    horaInicio: doc.horaInicio, horaFim: doc.horaFim, modalidade: doc.modalidade, local: doc.local,
    participantes: doc.participantes.map((p) => ({ ...p, cargo: p.cargo ?? '' })), pauta: doc.pauta, corpo: doc.corpo,
    deliberacoes: doc.deliberacoes, encaminhamentos: doc.encaminhamentos.map((x) => ({ ...x, responsavel: x.responsavel ?? '' })), encerramento: doc.encerramento,
  })
  const { data, error } = await supabase.from('atas').insert({ workspace_id: context.workspace.id, criado_por: context.user.id, ...colunasDosCampos(campos) }).select('id').single()
  if (error || !data) throw new Error('Não foi possível duplicar a ata.')
  revalidar()
  redirect(`/atas/${data.id}`)
}
