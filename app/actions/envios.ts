'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { mensagemDoErro } from '@/lib/erro-de-acao'
import { copiarObjeto, infoDoObjeto, lerObjeto, sha256DoObjeto } from '@/lib/armazenamento/r2'
import { lerItem, TAMANHO_PARA_SHA256, cortar } from '@/lib/acervo/regras'
import { FALTA_CONFIRMAR_REGISTRO_REAL, chaveDaCopiaNoAcervo, colecaoDaCategoria, confirmouRegistroReal, fichaDoArquivo, type LoteParaOAcervo } from '@/lib/envios/acervo'
import { pode } from '@/lib/permissoes'
import { transcreverAudio, TAMANHO_MAXIMO_DE_AUDIO, iaConfigurada } from '@/lib/ia/openai'
import { garantirBaseNoSite } from '@/app/actions/pacotes'
import { validarAcao } from '@/lib/site/marca-de-acao'
import { armazenamento, avaliaEnvios } from '@/lib/envios/servidor'
import { copiarParaBiblioteca, type ArquivoDoEnvio } from '@/lib/envios/avaliacao'
import { descricaoDaPauta, linkDoWhatsapp, mensagemDePublicacao, type Autorizacao } from '@/lib/envios/regras'

/**
 * O que quem avalia faz com um envio da equipe (docs/envio-de-acoes.md §5).
 * Tudo começa conferindo, no servidor, que a pessoa está em envios_avaliadores.
 */

type Resultado = { erro?: string; aviso?: string; destino?: string; texto?: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

async function contexto() {
  const context = await requireWorkspace()
  if (!(await avaliaEnvios(context.user.id, context.workspace.id))) throw new Error('Só quem avalia os envios da equipe pode fazer isso.')
  return { context, admin: createAdminClient() }
}

type EnvioCompleto = {
  id: string; workspace_id: string; protocolo: string; estado: string; nome: string; setor: string | null; whatsapp: string | null; email: string | null
  titulo: string; data_da_acao: string | null; local: string | null; pessoas_atendidas: number | null; parceiros: string | null
  relato: string | null; transcricao: string | null; autorizacao_imagem: Autorizacao; pauta_id: string | null; pacote_id: string | null
}

async function envioDoEspaco(admin: ReturnType<typeof createAdminClient>, id: string, workspaceId: string): Promise<EnvioCompleto> {
  if (!UUID.test(id)) throw new Error('Envio não encontrado.')
  const { data } = await admin.from('envios')
    .select('id,workspace_id,protocolo,estado,nome,setor,whatsapp,email,titulo,data_da_acao,local,pessoas_atendidas,parceiros,relato,transcricao,autorizacao_imagem,pauta_id,pacote_id')
    .eq('id', id).eq('workspace_id', workspaceId).maybeSingle()
  if (!data) throw new Error('Envio não encontrado.')
  return data as EnvioCompleto
}

/** Transcreve os áudios do envio (os gravados na hora e os mandados como arquivo). */
export async function transcreverEnvio(envioId: string): Promise<Resultado> {
  try {
    const { context, admin } = await contexto()
    if (!iaConfigurada()) throw new Error('A transcrição usa a OpenAI, e a chave OPENAI_API_KEY não está configurada na Vercel.')
    const envio = await envioDoEspaco(admin, envioId, context.workspace.id)
    const r2 = armazenamento()
    if (!r2) throw new Error('O armazenamento do acervo não está configurado.')
    const { data: audios } = await admin.from('envio_arquivos').select('id,chave,nome,tipo_mime,tamanho')
      .eq('envio_id', envio.id).eq('categoria', 'audio').eq('estado', 'recebido').order('criado_em')
    const lista = (audios ?? []) as { id: string; chave: string; nome: string; tipo_mime: string | null; tamanho: number }[]
    if (!lista.length) throw new Error('Este envio não tem áudio.')
    const partes: string[] = []
    const pulados: string[] = []
    for (const a of lista) {
      if (a.tamanho > TAMANHO_MAXIMO_DE_AUDIO) { pulados.push(`${a.nome} (passa de 25 MB)`); continue }
      const bytes = await lerObjeto(r2.config, r2.bucket, a.chave)
      if (!bytes) { pulados.push(`${a.nome} (não encontrado)`); continue }
      const texto = await transcreverAudio(bytes, a.nome, a.tipo_mime ?? '')
      partes.push(lista.length > 1 ? `[${a.nome}]\n${texto}` : texto)
    }
    const transcricao = partes.join('\n\n').slice(0, 60000)
    if (transcricao) {
      await admin.from('envios').update({ transcricao, transcricao_em: new Date().toISOString() }).eq('id', envio.id)
    }
    revalidatePath(`/envios/${envio.id}`)
    return { texto: transcricao, aviso: pulados.length ? `Ficaram de fora: ${pulados.join(', ')}.` : undefined }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível transcrever o áudio.') }
  }
}

/**
 * Transforma o envio em trabalho: cria a pauta e, se pedido, a matéria com o
 * pacote multicanal (site + redes) já com as fotos escolhidas na Biblioteca.
 */
export async function virarPauta(envioId: string, arquivoIds: string[], criarMateria: boolean): Promise<Resultado> {
  let destino = ''
  try {
    const { context, admin } = await contexto()
    const ws = context.workspace.id
    const envio = await envioDoEspaco(admin, envioId, ws)
    if (envio.pauta_id) throw new Error('Este envio já virou pauta.')
    const supabase = await createClient()

    const { data: pauta, error: erroPauta } = await supabase.from('pautas').insert({
      workspace_id: ws, title: envio.titulo.slice(0, 200),
      description: descricaoDaPauta(envio),
      details: Object.fromEntries(Object.entries({
        local: envio.local, participantsCount: envio.pessoas_atendidas !== null ? String(envio.pessoas_atendidas) : null,
        story: envio.relato, contact: [envio.nome, envio.whatsapp, envio.email].filter(Boolean).join(' · '),
        notes: `${envio.protocolo}${envio.parceiros ? ` · Parceiros: ${envio.parceiros}` : ''}`,
      }).filter(([, v]) => v)),
      status: 'incoming', priority: 'medium', coordination: envio.setor ?? '', data_inicio: envio.data_da_acao,
      created_by: context.user.id, owner_id: context.user.id, tags: ['Ação'],
    }).select('id').single()
    if (erroPauta || !pauta) throw new Error('Não foi possível criar a pauta.')

    // Só o que foi escolhido vai para a Biblioteca (a cota dela é pequena); o resto fica no acervo.
    const avisos: string[] = []
    const fileIds: string[] = []
    const escolhidos = criarMateria ? [...new Set(arquivoIds.filter((id) => UUID.test(id)))].slice(0, 30) : []
    if (escolhidos.length) {
      const { data: arquivos } = await admin.from('envio_arquivos').select('id,chave,nome,tipo_mime,tamanho,categoria,file_id')
        .eq('envio_id', envio.id).eq('estado', 'recebido').in('id', escolhidos)
      const { data: uso } = await admin.from('files').select('size_bytes').eq('workspace_id', ws).neq('status', 'deleted')
      const usado = { bytes: (uso ?? []).reduce((s, r) => s + Number(r.size_bytes ?? 0), 0) }
      for (const arquivo of (arquivos ?? []) as ArquivoDoEnvio[]) {
        // Um arquivo que falha não derruba o resto: vira aviso, e a pauta segue.
        const r = await copiarParaBiblioteca(admin, {
          arquivo, workspaceId: ws, usuarioId: context.user.id, autorizacao: envio.autorizacao_imagem, credito: `${envio.nome}/CVB-RJ`, usado,
        }).catch((causa) => ({ fileId: undefined, motivo: `${arquivo.nome}: a cópia para a Biblioteca falhou (${causa instanceof Error ? causa.message.slice(0, 120) : 'erro'}).` }))
        if (r.fileId) fileIds.push(r.fileId)
        else if (r.motivo) avisos.push(r.motivo)
      }
    }

    let pacoteId: string | null = null
    if (criarMateria) {
      const corpo = [envio.relato, envio.transcricao ? `Relato em áudio (transcrição):\n${envio.transcricao}` : null].filter(Boolean).join('\n\n')
      const { data: peca, error: erroPeca } = await supabase.from('content_pieces').insert({
        workspace_id: ws, pauta_id: pauta.id, title: envio.titulo.slice(0, 200), body: corpo || null,
        format: 'Matéria editorial', status: 'draft', responsible_id: context.user.id, created_by: context.user.id,
      }).select('id').single()
      if (erroPeca || !peca) throw new Error('A pauta foi criada, mas não a matéria.')
      // O crédito de cada foto já vem preenchido: quem mandou é quem fotografou.
      const conferida = validarAcao({ data: String(envio.data_da_acao ?? '').slice(0, 10), local: envio.local })
      const acaoDoEnvio = 'acao' in conferida ? conferida.acao : null
      const legendas = Object.fromEntries(fileIds.map((id) => [id, { legenda: '', credito: `${envio.nome}/CVB-RJ` }]))
      const { data: pacote, error: erroPacote } = await supabase.from('social_packages').insert({
        workspace_id: ws, titulo_interno: envio.titulo.slice(0, 200), origem_tipo: 'materia', origem_id: peca.id,
        // O envio é o relato de uma ação: o pacote já nasce marcado para "Nossas ações" (lib/site/acoes.ts),
        // com o dia e o local que a equipe informou. Só entra na página quando a notícia for publicada.
        mestre: { corpo, titulo: envio.titulo, subtitulo: '', legendas, ...(acaoDoEnvio ? { acao: acaoDoEnvio } : {}) },
        mestre_file_ids: fileIds, created_by: context.user.id,
      }).select('id').single()
      if (erroPacote || !pacote) throw new Error('A pauta e a matéria foram criadas, mas não o pacote de publicação.')
      pacoteId = pacote.id as string
      await garantirBaseNoSite(pacoteId, ws)
    }

    await admin.from('envios').update({
      estado: 'virou_pauta', pauta_id: pauta.id, pacote_id: pacoteId, avaliado_por: context.user.id, avaliado_em: new Date().toISOString(),
    }).eq('id', envio.id)
    revalidatePath('/envios')
    revalidatePath(`/envios/${envio.id}`)
    destino = pacoteId ? `/redes/${pacoteId}` : `/pautas/${pauta.id}`
    if (avisos.length) return { destino, aviso: avisos.join(' ') }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível transformar o envio.') }
  }
  return { destino }
}

/** Abrir o envio tira de "novo" (só nesse caso). */
export async function marcarEmAvaliacao(envioId: string): Promise<Resultado> {
  try {
    const { context, admin } = await contexto()
    if (!UUID.test(envioId)) return {}
    await admin.from('envios').update({ estado: 'em_avaliacao' }).eq('id', envioId).eq('workspace_id', context.workspace.id).eq('estado', 'novo')
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível abrir o envio.') }
  }
}

export async function arquivarEnvio(envioId: string, arquivar: boolean): Promise<Resultado> {
  try {
    const { context, admin } = await contexto()
    const envio = await envioDoEspaco(admin, envioId, context.workspace.id)
    const estado = arquivar ? 'arquivado' : envio.pauta_id ? 'virou_pauta' : 'em_avaliacao'
    await admin.from('envios').update({ estado, avaliado_por: context.user.id, avaliado_em: new Date().toISOString() }).eq('id', envio.id)
    revalidatePath('/envios')
    revalidatePath(`/envios/${envio.id}`)
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mudar o envio.') }
  }
}

/**
 * Uma foto ou um vídeo do envio ganha ficha no acervo (lib/envios/acervo.ts): o arquivo é copiado
 * para a caixa de entrada do acervo e a ficha nasce privada, com o que o lote traz. A tela chama
 * uma vez por arquivo, para mostrar o andamento e um arquivo que falha não parar os outros.
 * Precisa avaliar os envios E poder gerenciar o acervo, e o lote tem de vir com a confirmação de
 * que são registros reais da filial (o acervo não guarda ilustração nem imagem gerada por IA).
 */
export async function mandarArquivoAoAcervo(envioId: string, arquivoId: string, lote: LoteParaOAcervo): Promise<Resultado & { itemId?: string; jaEstava?: boolean }> {
  try {
    const { context, admin } = await contexto()
    if (!pode(context.role, 'acervo.gerenciar')) throw new Error('Só quem gerencia o acervo pode mandar arquivos para lá.')
    if (!confirmouRegistroReal(lote)) throw new Error(FALTA_CONFIRMAR_REGISTRO_REAL)
    const ws = context.workspace.id
    const envio = await envioDoEspaco(admin, envioId, ws)
    if (!UUID.test(arquivoId)) throw new Error('Arquivo não encontrado.')
    const { data: lista } = await admin.from('envio_arquivos').select('id,chave,tipo_mime,tamanho,categoria')
      .eq('envio_id', envio.id).eq('workspace_id', ws).eq('estado', 'recebido').in('categoria', ['foto', 'video']).order('criado_em').order('id')
    const midias = (lista ?? []) as { id: string; chave: string; tipo_mime: string | null; tamanho: number; categoria: string }[]
    const posicao = midias.findIndex((a) => a.id === arquivoId)
    const arquivo = midias[posicao]
    const colecao = arquivo ? colecaoDaCategoria(arquivo.categoria) : null
    if (!arquivo || !colecao) throw new Error('Só fotos e vídeos recebidos vão para o acervo.')

    // A ficha tem o id do arquivo do envio: se já existe, o arquivo já foi mandado.
    const { data: existente } = await admin.from('acervo_itens').select('id').eq('id', arquivo.id).maybeSingle()
    if (existente) return { itemId: arquivo.id, jaEstava: true }

    const { dados, erros } = lerItem(fichaDoArquivo(lote, { colecao, categoria: arquivo.categoria, posicao: posicao + 1, total: midias.length }))
    if (!dados) throw new Error(erros.join(' '))

    const r2 = armazenamento()
    if (!r2) throw new Error('O armazenamento do acervo não está configurado.')
    const { chave, nome } = chaveDaCopiaNoAcervo(arquivo.id, arquivo.chave, new Date().toISOString().slice(0, 7))
    await copiarObjeto(r2.config, r2.bucket, arquivo.chave, chave, { soSeNaoExistir: true })
    const copia = await infoDoObjeto(r2.config, r2.bucket, chave)
    if (!copia || copia.tamanho !== Number(arquivo.tamanho)) throw new Error(`${nome}: a cópia para o acervo não conferiu. Tente de novo.`)
    const hash = copia.tamanho <= TAMANHO_PARA_SHA256 ? await sha256DoObjeto(r2.config, r2.bucket, chave) : null

    const { error } = await admin.from('acervo_itens').insert({
      id: arquivo.id, workspace_id: ws, ...dados, chave_r2: chave, nome_original: cortar(nome, 255),
      tipo_mime: cortar(arquivo.tipo_mime || copia.tipo || 'application/octet-stream', 120), tamanho: copia.tamanho, sha256: hash?.sha256 ?? null,
      criado_por: context.user.id, atualizado_por: context.user.id,
    })
    // Outra pessoa mandou o mesmo arquivo no mesmo instante: a ficha é a dela.
    if (error?.code === '23505') return { itemId: arquivo.id, jaEstava: true }
    if (error) throw new Error(`${nome}: não foi possível criar a ficha no acervo.`)
    // Sem revalidatePath: a tela atualiza uma vez, no fim da rodada.
    return { itemId: arquivo.id }
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível mandar o arquivo para o acervo.') }
  }
}

export async function salvarNotasDoEnvio(envioId: string, notas: string): Promise<Resultado> {
  try {
    const { context, admin } = await contexto()
    const envio = await envioDoEspaco(admin, envioId, context.workspace.id)
    await admin.from('envios').update({ notas: notas.trim().slice(0, 4000) || null }).eq('id', envio.id)
    return {}
  } catch (causa) {
    return { erro: mensagemDoErro(causa, 'Não foi possível salvar as notas.') }
  }
}

/** Abre o WhatsApp com a mensagem pronta e marca que quem enviou foi avisado. */
export async function avisarPeloWhatsapp(formData: FormData) {
  const envioId = String(formData.get('envioId') ?? '')
  const url = String(formData.get('url') ?? '')
  const { context, admin } = await contexto()
  const envio = await envioDoEspaco(admin, envioId, context.workspace.id)
  if (!envio.whatsapp || !/^https:\/\//.test(url)) throw new Error('Sem WhatsApp ou sem endereço da matéria.')
  await admin.from('envios').update({ avisado_em: new Date().toISOString() }).eq('id', envio.id)
  redirect(linkDoWhatsapp(envio.whatsapp, mensagemDePublicacao(envio.nome, envio.titulo, url)))
}
