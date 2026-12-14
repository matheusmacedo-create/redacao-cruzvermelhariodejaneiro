import 'server-only'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { obterChave } from '@/lib/integracoes/chaves'
import { ErroDoGoogle, emailDaContaDeServico, tokenDaContaDeServico } from '@/lib/google/conta-de-servico'
import { driveConectado, esquecerTokenDoDrive, garantirPasta, tokenDaConexaoDoDrive } from '@/lib/google/drive'
import { ESCOPOS_DO_ACERVO, conferirPastaDoDrive, enviarEmFluxoAoDrive, moverParaAPasta } from '@/lib/google/drive-em-fluxo'
import { acrescentarLinha, atualizarIntervalos, criarPlanilha, lerIntervalo } from '@/lib/google/planilhas'
import { abrirMidiaKapso } from './kapso'
import { entregar } from './fila'
import type { ConfigDoWhatsapp } from './servidor'
import type { MensagemRecebida } from './regras'
import {
  ABA_DA_PLANILHA, COLUNA, COLUNAS_DA_PLANILHA, JANELA_PADRAO_SEG, PASTAS_DA_COLETA, TITULO_DA_PLANILHA, TAMANHO_MAXIMO_DA_COLETA, extensaoDaMidia, motivoCurto, nomeDoArquivoDaColeta, telefoneNoLog,
  type ConfigDaColeta, type EntradaNaPlanilha,
  ARQUIVOS_POR_DIA, parouNoTeto,
} from './coleta-regras'
import { escreverNaPlanilha, fecharDepois, fecharLoteEResponder, guardarArquivo, receber, responderBotao, type Portas } from './coleta-nucleo'

type Admin = ReturnType<typeof createAdminClient>

/**
 * A coleta do Acervo 2026 pelo WhatsApp, ligada ao banco, à Kapso e ao Google (o caminho de cada mídia
 * está em ./coleta-nucleo.ts; as regras, em ./coleta-regras.ts; o passo a passo, em
 * docs/acervo-2026-whatsapp.md).
 *
 * Privacidade: a pasta e a planilha são INTERNAS, de acesso restrito e sem link público. Nada deste
 * fluxo torna conteúdo público: publicar é outra etapa, com triagem. O telefone nunca vai inteiro
 * para o log (só os quatro últimos dígitos).
 *
 * Sem a migração (ou com a coleta desligada), nada aqui muda o bot: configDaColeta devolve null.
 */

/** Um lote que ninguém fechou depois de tanto tempo além da janela é fechado pela rotina. */
const FOLGA_DO_LOTE_SEG = 90
/** A rotina só repete o que está parado há tanto tempo: o que acabou de chegar ainda está sendo guardado. */
const PARADO_HA_MIN = 10
const TENTATIVAS_NO_TOTAL = 9
/** A resposta de um lote fechado com atraso só sai dentro da janela de 24 h da conversa (sem modelo). */
const RESPONDE_ATE_HORAS = 20

const dormir = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
const log = (mensagem: string, dados: Record<string, unknown> = {}) => console.log(`[coleta] ${mensagem}`, JSON.stringify(dados))

// ------------------------------------------------------------------ configuração

type LinhaDaConfig = { ligado: boolean | null; pasta_id: string | null; planilha_id: string | null; janela_seg: number | null; piloto: string[] | null }

/** A configuração gravada em Configurações → WhatsApp. null: sem a linha, ou sem a tabela (a migração). */
export async function configDaColeta(admin: Admin, workspaceId: string): Promise<ConfigDaColeta | null> {
  try {
    const { data, error } = await admin.from('acervo_coleta_config').select('ligado, pasta_id, planilha_id, janela_seg, piloto').eq('workspace_id', workspaceId).maybeSingle()
    if (error || !data) return null
    const l = data as LinhaDaConfig
    return { ligado: Boolean(l.ligado), pastaId: l.pasta_id ?? '', planilhaId: l.planilha_id ?? '', janelaSeg: l.janela_seg ?? JANELA_PADRAO_SEG, piloto: l.piloto ?? [] }
  } catch {
    return null
  }
}

/**
 * Com que credencial a coleta fala com o Google:
 *  - `conta`: a conta de serviço do acervo (cofre, serviço google_acervo), para quem guarda num Drive compartilhado;
 *  - `drive`: a conexão do Google Drive que o Palácio já tem (Configurações → E-mail dos setores → Google Drive).
 *    O escopo dela é drive.file: o Palácio só enxerga o que ele mesmo criou, então a pasta e a planilha têm de
 *    ser as criadas por prepararDestinoDaColeta.
 * A conta de serviço, quando existe, vale primeiro. A escolha fica 5 minutos na memória desta instância.
 */
export type ModoDoGoogle = 'conta' | 'drive'
const modos = new Map<string, { modo: ModoDoGoogle | null; ate: number }>()

export async function modoDoGoogle(workspaceId: string, opcoes: { semCache?: boolean } = {}): Promise<ModoDoGoogle | null> {
  const lembrado = modos.get(workspaceId)
  if (!opcoes.semCache && lembrado && lembrado.ate > Date.now()) return lembrado.modo
  let modo: ModoDoGoogle | null = null
  // Basta haver chave no cofre (mesmo inválida) para o modo ser `conta`: o erro da chave aparece na hora de usar.
  if (await obterChave(workspaceId, 'google_acervo').catch(() => null)) modo = 'conta'
  // O cofre devolve vazio também quando a leitura falha: quem estava na conta de serviço não cai para o Drive
  // por causa de uma leitura que não respondeu. A dúvida dura pouco: pergunta de novo em 20 segundos.
  else if (lembrado?.modo === 'conta' && !opcoes.semCache) { modos.set(workspaceId, { modo: 'conta', ate: Date.now() + 20_000 }); return 'conta' }
  else if (await driveConectado(createAdminClient(), workspaceId)) modo = 'drive'
  // Sem credencial, pergunta de novo logo: quem acabou de conectar não espera 5 minutos.
  modos.set(workspaceId, { modo, ate: Date.now() + (modo ? 5 * 60_000 : 20_000) })
  return modo
}

async function token(workspaceId: string): Promise<string> {
  if (await modoDoGoogle(workspaceId) === 'conta') return tokenDaContaDeServico(workspaceId, ESCOPOS_DO_ACERVO, 'google_acervo')
  try {
    return await tokenDaConexaoDoDrive(workspaceId)
  } catch (causa) {
    throw new ErroDoGoogle(causa instanceof Error ? causa.message : 'O Google Drive do Palácio não respondeu.')
  }
}

/**
 * Um pedido ao Google com o token da coleta. O 401 no modo `drive` (acesso revogado, token invalidado) esquece o
 * token guardado: a tentativa seguinte pede um novo, e é aí que a conexão vencida é marcada e a administração avisada.
 */
async function comToken<T>(workspaceId: string, fazer: (token: string) => Promise<T>): Promise<T> {
  const t = await token(workspaceId)
  try {
    return await fazer(t)
  } catch (causa) {
    if (causa instanceof ErroDoGoogle && causa.status === 401 && modos.get(workspaceId)?.modo === 'drive') esquecerTokenDoDrive(workspaceId)
    throw causa
  }
}

/**
 * A triagem da coleta (lib/acervo/triagem.ts) lê do Drive os arquivos que a coleta guardou, e tem de ser com a
 * mesma credencial e o mesmo cuidado com o 401. Só isto sai daqui: a escolha do modo e o token continuam neste módulo.
 */
export { comToken as comTokenDaColeta }

// ------------------------------------------------------------------ a pasta e a planilha criadas pelo Palácio

/** Uma preparação que falhou só é tentada de novo pela rotina depois deste tempo (a tela tenta na hora). */
const PREPARO_DE_NOVO_MIN = 10

export type DestinoPreparado = { ok: true; pastaId: string; planilhaId: string; criou: { pasta: boolean; planilha: boolean } } | { ok: false; erro: string }

/**
 * Cria o que falta do destino da coleta com a conexão do Drive do Palácio: a pasta "Acervo 2026/_entrada"
 * (dentro de "Palácio – Arquivos") e a planilha de controle, com a aba "entradas" e o cabeçalho, e guarda os
 * dois ids na configuração. Tudo nasce privado, da conta conectada: sem link público.
 *
 * Só vale no modo `drive` (a conta de serviço não tem espaço próprio para criar nada). O que já está
 * preenchido fica como está. A vez é marcada no banco (atualizado_em): duas chamadas ao mesmo tempo não
 * criam duas planilhas. Nunca lança.
 */
export async function prepararDestinoDaColeta(admin: Admin, workspaceId: string, opcoes: { naHora?: boolean; novas?: boolean } = {}): Promise<DestinoPreparado> {
  const antiga = new Date(0).toISOString()
  let comAVez = false
  /** A preparação que falhou devolve a vez: o botão pode tentar de novo na hora (a rotina espera os 10 minutos). */
  const devolverAVez = async () => {
    if (!comAVez || !opcoes.naHora) return
    await admin.from('acervo_coleta_config').update({ atualizado_em: antiga }).eq('workspace_id', workspaceId).or('pasta_id.is.null,planilha_id.is.null')
  }
  const falhou = async (erro: string): Promise<DestinoPreparado> => { await devolverAVez(); return { ok: false, erro } }
  try {
    // "Criar pasta e planilha novas" (o Drive foi reconectado com outra conta): esquece as guardadas e cria de novo.
    // Só no modo `drive`; as antigas continuam onde estão, nada é apagado no Google.
    if (opcoes.novas && await modoDoGoogle(workspaceId, { semCache: true }) === 'drive') {
      await admin.from('acervo_coleta_config').update({ pasta_id: null, planilha_id: null, atualizado_em: antiga }).eq('workspace_id', workspaceId)
    }
    const atual = await configDaColeta(admin, workspaceId)
    let pastaId = atual?.pastaId ?? ''
    let planilhaId = atual?.planilhaId ?? ''
    if (pastaId && planilhaId) return { ok: true, pastaId, planilhaId, criou: { pasta: false, planilha: false } }
    // A tela decide sem a memória: quem acabou de conectar o Drive (ou de tirar a conta de serviço) não espera.
    if (await modoDoGoogle(workspaceId, { semCache: opcoes.naHora }) !== 'drive') return { ok: false, erro: 'Para o Palácio criar a pasta e a planilha, conecte antes o Google Drive em Configurações → E-mail dos setores → Google Drive.' }

    if (!atual) {
      const { error } = await admin.from('acervo_coleta_config').upsert({ workspace_id: workspaceId, ligado: false, atualizado_em: antiga }, { onConflict: 'workspace_id', ignoreDuplicates: true })
      if (error) return { ok: false, erro: 'A coleta ainda não está pronta no banco (falta aplicar a migração dela).' }
    }
    // A vez: a preparação inteira cabe com folga em 2 minutos (uma dezena de pedidos ao Google, 20 s cada no pior caso).
    const limite = new Date(Date.now() - (opcoes.naHora ? 120_000 : PREPARO_DE_NOVO_MIN * 60_000)).toISOString()
    const { data: minha } = await admin.from('acervo_coleta_config').update({ atualizado_em: new Date().toISOString() }).eq('workspace_id', workspaceId)
      .or('pasta_id.is.null,planilha_id.is.null').lt('atualizado_em', limite).select('workspace_id')
    if (!minha?.length) return { ok: false, erro: 'A configuração acabou de ser salva ou a pasta e a planilha já estão sendo criadas. Espere dois minutos e tente de novo.' }
    comAVez = true

    /** O que ficou guardado, quando outra chamada guardou antes desta. */
    const guardado = async () => await configDaColeta(admin, workspaceId)
    const criou = { pasta: false, planilha: false }
    const mae = await garantirPasta(workspaceId, PASTAS_DA_COLETA.slice(0, 1))
    if (!mae.ok) return falhou(mae.erro)
    if (!pastaId) {
      const entrada = await garantirPasta(workspaceId, PASTAS_DA_COLETA)
      if (!entrada.ok) return falhou(entrada.erro)
      const { data: gravou, error } = await admin.from('acervo_coleta_config').update({ pasta_id: entrada.id }).eq('workspace_id', workspaceId).is('pasta_id', null).select('workspace_id')
      if (error) return falhou('A pasta foi criada, mas não foi guardada na configuração.')
      if (gravou?.length) { pastaId = entrada.id; criou.pasta = true }
      else pastaId = (await guardado())?.pastaId ?? ''
      if (!pastaId) return falhou('A pasta foi criada, mas não foi guardada na configuração.')
    }
    if (!planilhaId) {
      // O cabeçalho vai na própria criação: não existe planilha da coleta sem ele.
      const planilha = await comToken(workspaceId, (t) => criarPlanilha(t, TITULO_DA_PLANILHA, ABA_DA_PLANILHA, COLUNAS_DA_PLANILHA))
      const { data: gravou, error } = await admin.from('acervo_coleta_config').update({ planilha_id: planilha.id }).eq('workspace_id', workspaceId).is('planilha_id', null).select('workspace_id')
      if (error) return falhou('A planilha foi criada, mas não foi guardada na configuração.')
      if (gravou?.length) {
        planilhaId = planilha.id
        criou.planilha = true
        try { await comToken(workspaceId, (t) => moverParaAPasta(t, planilha.id, mae.id)) } catch (causa) { log('a planilha ficou na raiz do Drive', { motivo: motivoCurto(causa) }) }
      } else {
        // Outra chamada guardou a dela antes: vale a que está no banco. A desta sobra, vazia, na raiz do Drive.
        planilhaId = (await guardado())?.planilhaId ?? ''
        log('uma planilha a mais foi criada e ficou sem uso', {})
        if (!planilhaId) return falhou('A planilha foi criada, mas não foi guardada na configuração.')
      }
    }
    log('destino da coleta preparado', { pasta: criou.pasta, planilha: criou.planilha })
    return { ok: true, pastaId, planilhaId, criou }
  } catch (causa) {
    log('o destino da coleta não foi preparado', { motivo: motivoCurto(causa) })
    await devolverAVez().catch(() => undefined)
    return { ok: false, erro: causa instanceof ErroDoGoogle ? causa.message : 'Não foi possível criar a pasta e a planilha no Google Drive.' }
  }
}

/** A linha de cada mensagem na planilha (a coluna A é o message_id). */
async function linhasPorMensagem(workspaceId: string, planilhaId: string): Promise<Map<string, number>> {
  const coluna = await comToken(workspaceId, (t) => lerIntervalo(t, planilhaId, `${ABA_DA_PLANILHA}!A:A`))
  const mapa = new Map<string, number>()
  coluna.forEach((l, i) => { if (l[0]) mapa.set(l[0], i + 1) })
  return mapa
}

// ------------------------------------------------------------------ as portas de verdade

function portasDaColeta(admin: Admin, workspaceId: string, whatsapp: ConfigDoWhatsapp, coleta: ConfigDaColeta, userId: string | null): Portas {
  const lotes = () => admin.from('acervo_coleta_lotes')
  const entradas = () => admin.from('acervo_coleta_entradas')
  return {
    agora: () => new Date(),
    dormir,
    log,
    async criarEntrada(e) {
      const { data, error } = await entradas().insert({
        workspace_id: workspaceId, message_id: e.messageId, numero: e.numero, nome_perfil: e.nomePerfil?.slice(0, 80) ?? null, tipo: e.tipo, mime: e.mime, tamanho: e.tamanho,
        legenda: e.legenda?.slice(0, 4000) ?? null, encaminhada: e.encaminhada, midia_id: e.midiaId, recebido_em: e.recebidoEm.toISOString(),
      }).select('id, seq').single()
      if (error?.code === '23505') return null
      if (error || !data) throw new Error(`coleta: a entrada não foi registrada (${error?.code ?? 'sem resposta'})`)
      return { id: data.id as string, seq: Number(data.seq) }
    },
    async arquivosNoDia(numero, menosEsta) {
      const desde = new Date(Date.now() - 24 * 3_600_000).toISOString()
      const { count } = await entradas().select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('numero', numero).gte('recebido_em', desde).neq('id', menosEsta)
      return count ?? 0
    },
    async anexarAoLote(numero, entradaId, seq) {
      for (let volta = 0; volta < 5; volta++) {
        let loteId: string | null = null
        const { data: aberto } = await lotes().select('id').eq('workspace_id', workspaceId).eq('numero', numero).is('fechado_em', null).maybeSingle()
        if (aberto) {
          // Só avança: duas mídias ao mesmo tempo, e a de número maior é a última.
          const { data: avancou } = await lotes().update({ ultima_seq: seq, ultima_midia_em: new Date().toISOString() }).eq('id', aberto.id).is('fechado_em', null).lt('ultima_seq', seq).select('id')
          if (!avancou?.length) {
            const { data: agora } = await lotes().select('fechado_em').eq('id', aberto.id).maybeSingle()
            // Fechou entre a leitura e a escrita: esta mídia abre o lote seguinte.
            if (!agora || agora.fechado_em) continue
          }
          loteId = aberto.id as string
        } else {
          const { data: novo, error } = await lotes().insert({ workspace_id: workspaceId, numero, ultima_seq: seq }).select('id').single()
          // Outra mídia do mesmo número abriu o lote no mesmo instante (o índice único deixa um só): entra nele.
          if (error?.code === '23505') continue
          if (error || !novo) throw new Error(`coleta: o lote não foi aberto (${error?.code ?? 'sem resposta'})`)
          loteId = novo.id as string
        }
        await entradas().update({ lote_id: loteId }).eq('id', entradaId)
        return loteId
      }
      throw new Error('coleta: não foi possível achar o lote do número')
    },
    async concluirEntrada(id, c) {
      const { error } = await entradas().update({
        status: c.status, erro: c.erro?.slice(0, 500) ?? null, nome_arquivo: c.nomeArquivo, drive_arquivo_id: c.driveId, drive_link: c.link, tamanho: c.tamanho,
        na_planilha: c.naPlanilha, tentativas: c.tentativas, concluido_em: new Date().toISOString(),
      }).eq('id', id)
      if (error) log('a entrada não foi concluída no banco', { codigo: error.code })
    },
    async fecharLote(loteId, seq) {
      const { data } = await lotes().update({ fechado_em: new Date().toISOString() }).eq('id', loteId).is('fechado_em', null).eq('ultima_seq', seq).select('id')
      return Boolean(data?.length)
    },
    async resumoDoLote(numero, loteId) {
      const [{ count: arquivos }, { count: outros }, { data: perguntado }] = await Promise.all([
        entradas().select('id', { count: 'exact', head: true }).eq('lote_id', loteId).neq('status', 'erro'),
        lotes().select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).eq('numero', numero).neq('id', loteId),
        // A última pergunta feita a este número: se ficou sem resposta, pergunta de novo.
        lotes().select('eh_2026').eq('workspace_id', workspaceId).eq('numero', numero).neq('id', loteId).eq('perguntou', true).order('aberto_em', { ascending: false }).limit(1).maybeSingle(),
      ])
      await lotes().update({ arquivos: arquivos ?? 0 }).eq('id', loteId)
      return { arquivos: arquivos ?? 0, primeiro: (outros ?? 0) === 0, jaRespondeu: Boolean(perguntado?.eh_2026) }
    },
    async marcarPergunta(loteId) {
      await lotes().update({ perguntou: true }).eq('id', loteId)
    },
    async loteSemResposta(numero) {
      const { data: lote } = await lotes().select('id').eq('workspace_id', workspaceId).eq('numero', numero).eq('perguntou', true).is('eh_2026', null)
        .order('aberto_em', { ascending: false }).limit(1).maybeSingle()
      if (!lote) return null
      const { data: linhas } = await entradas().select('message_id').eq('lote_id', lote.id)
      return { id: lote.id as string, mensagens: (linhas ?? []).map((l) => l.message_id as string) }
    },
    async gravarResposta(loteId, resposta) {
      await lotes().update({ eh_2026: resposta, respondido_em: new Date().toISOString() }).eq('id', loteId)
    },
    abrirMidia: (midiaId, reserva) => abrirMidiaKapso(whatsapp, midiaId ?? '', TAMANHO_MAXIMO_DA_COLETA, reserva),
    async subirAoDrive(p, corpo) {
      return comToken(workspaceId, (t) => enviarEmFluxoAoDrive(t, { ...p, pastaId: coleta.pastaId }, corpo))
    },
    async acrescentarNaPlanilha(linha) {
      await comToken(workspaceId, (t) => acrescentarLinha(t, coleta.planilhaId, ABA_DA_PLANILHA, linha))
    },
    async marcarAnoNaPlanilha(mensagens, resposta) {
      if (!mensagens.length) return
      const linhas = await linhasPorMensagem(workspaceId, coleta.planilhaId)
      const dados = mensagens.flatMap((id) => {
        const linha = linhas.get(id)
        return linha ? [{ intervalo: `${ABA_DA_PLANILHA}!${COLUNA.eh2026}${linha}`, valores: [[resposta]] }] : []
      })
      if (dados.length) await comToken(workspaceId, (t) => atualizarIntervalos(t, coleta.planilhaId, dados))
    },
    async enviar(numero, saida) {
      await entregar(admin, workspaceId, { numero, texto: saida.texto, tipo: 'bot', userId, interativo: saida.interativo }, { config: whatsapp, semFila: true })
    },
  }
}

// ------------------------------------------------------------------ o que o bot chama

/**
 * A mensagem com foto ou vídeo: guarda no Drive e na planilha AGORA (o link da mídia vence em minutos) e
 * deixa o fechamento do lote para depois da resposta ao webhook. Nunca lança.
 */
export async function receberNaColeta(admin: Admin, workspaceId: string, whatsapp: ConfigDoWhatsapp, coleta: ConfigDaColeta, m: MensagemRecebida, userId: string | null): Promise<void> {
  try {
    const portas = portasDaColeta(admin, workspaceId, whatsapp, coleta, userId)
    const recebido = await receber(portas, m)
    if (!recebido || !m.numero) return
    const numero = m.numero
    const fechar = async () => {
      try { await fecharDepois(portas, coleta, numero, recebido.loteId, recebido.seq) } catch (causa) { log('o lote não foi fechado', { motivo: motivoCurto(causa) }) }
    }
    // Fora de uma requisição (um script), espera aqui mesmo.
    try { after(fechar) } catch { await fechar() }
  } catch (causa) {
    console.error('[coleta] a mídia não foi recebida:', motivoCurto(causa), JSON.stringify({ de: telefoneNoLog(m.numero ?? ''), mensagem: m.id }))
  }
}

/** O toque em "Sim, são de 2026" / "Não, são antigas". Sem a coleta configurada, só agradece. Nunca lança. */
export async function responderBotaoDaColeta(admin: Admin, workspaceId: string, whatsapp: ConfigDoWhatsapp, numero: string, resposta: 'sim' | 'nao', userId: string | null): Promise<void> {
  try {
    const coleta = await configDaColeta(admin, workspaceId) ?? { ligado: false, pastaId: '', planilhaId: '', janelaSeg: JANELA_PADRAO_SEG, piloto: [] }
    await responderBotao(portasDaColeta(admin, workspaceId, whatsapp, coleta, userId), numero, resposta)
  } catch (causa) {
    console.error('[coleta] a resposta ao botão falhou:', motivoCurto(causa))
  }
}

// ------------------------------------------------------------------ rotina

type EntradaNoBanco = {
  id: string; seq: number; message_id: string; lote_id: string | null; numero: string; nome_perfil: string | null; tipo: string; mime: string | null; tamanho: number | null
  legenda: string | null; encaminhada: 'sim' | 'muitas_vezes' | null; midia_id: string | null; drive_arquivo_id: string | null; drive_link: string | null
  status: 'recebendo' | 'ok' | 'erro'; erro: string | null; tentativas: number; na_planilha: boolean; recebido_em: string
}
const CAMPOS = 'id, seq, message_id, lote_id, numero, nome_perfil, tipo, mime, tamanho, legenda, encaminhada, midia_id, drive_arquivo_id, drive_link, status, erro, tentativas, na_planilha, recebido_em'

async function linhaParaAPlanilha(admin: Admin, e: EntradaNoBanco): Promise<EntradaNaPlanilha> {
  const { data: lote } = e.lote_id ? await admin.from('acervo_coleta_lotes').select('eh_2026').eq('id', e.lote_id).maybeSingle() : { data: null }
  return {
    messageId: e.message_id, recebidoEm: new Date(e.recebido_em), telefone: e.numero, nomePerfil: e.nome_perfil, tipo: e.tipo, mime: e.mime, tamanho: e.tamanho, legenda: e.legenda,
    encaminhada: e.encaminhada, driveId: e.drive_arquivo_id, link: e.drive_link, loteId: e.lote_id, eh2026: (lote?.eh_2026 as 'sim' | 'nao' | null) ?? null,
    status: e.status === 'ok' ? 'ok' : 'erro', erro: e.status === 'ok' ? null : e.erro ?? 'O arquivo não terminou de ser guardado.',
  }
}

export type ResultadoDaRotinaDaColeta = { lotesFechados: number; arquivosRecuperados: number; linhasNaPlanilha: number }

/**
 * O que ficou pelo caminho, em cada espaço com a coleta configurada (ligada ou não: o que já chegou não se perde):
 *  1. o lote que ninguém fechou (o servidor caiu durante a espera): fecha e responde, se ainda dá;
 *  2. o arquivo que não foi guardado (falhou três vezes, ou o servidor caiu no meio): tenta de novo pelo id
 *     da mídia, e atualiza a linha da planilha;
 *  3. a linha que não entrou na planilha (o Google recusou na hora): entra agora.
 * Cada item tem a vez marcada no banco (concluido_em): duas rotinas ao mesmo tempo não guardam o mesmo
 * arquivo duas vezes. Roda na rotina diária e, em doses pequenas, no fim de cada entrega do webhook.
 */
export async function rotinaDaColeta(admin: Admin, whatsappDe: (workspaceId: string) => Promise<ConfigDoWhatsapp | null>, opcoes: { workspaceId?: string; limite?: number } = {}): Promise<ResultadoDaRotinaDaColeta> {
  const resultado: ResultadoDaRotinaDaColeta = { lotesFechados: 0, arquivosRecuperados: 0, linhasNaPlanilha: 0 }
  try {
    const limite = opcoes.limite ?? 30
    let consulta = admin.from('acervo_coleta_config').select('workspace_id')
    if (opcoes.workspaceId) consulta = consulta.eq('workspace_id', opcoes.workspaceId)
    const { data: espacos, error } = await consulta
    if (error) return resultado
    for (const { workspace_id } of espacos ?? []) {
      const workspaceId = workspace_id as string
      let coleta = await configDaColeta(admin, workspaceId)
      // Configuração salva sem pasta ou sem planilha: o Palácio cria as duas com o Drive já conectado.
      if (coleta && (!coleta.pastaId || !coleta.planilhaId)) {
        const destino = await prepararDestinoDaColeta(admin, workspaceId)
        if (destino.ok) coleta = { ...coleta, pastaId: destino.pastaId, planilhaId: destino.planilhaId }
      }
      const whatsapp = coleta?.pastaId && coleta.planilhaId ? await whatsappDe(workspaceId) : null
      if (!coleta || !whatsapp) continue
      const portas = portasDaColeta(admin, workspaceId, whatsapp, coleta, null)

      // 1. Lotes esquecidos.
      const vencido = new Date(Date.now() - (coleta.janelaSeg + FOLGA_DO_LOTE_SEG) * 1000).toISOString()
      const { data: abertos } = await admin.from('acervo_coleta_lotes').select('id, numero, ultima_seq, ultima_midia_em').eq('workspace_id', workspaceId).is('fechado_em', null)
        .lt('ultima_midia_em', vencido).limit(limite)
      for (const l of abertos ?? []) {
        const responder = Date.now() - new Date(l.ultima_midia_em as string).getTime() < RESPONDE_ATE_HORAS * 3_600_000
        if (await fecharLoteEResponder(portas, l.numero as string, l.id as string, Number(l.ultima_seq), { responder })) resultado.lotesFechados++
      }

      // 2 e 3. Arquivos e linhas parados. A vez é de quem conseguir marcar `concluido_em`.
      const parado = new Date(Date.now() - PARADO_HA_MIN * 60_000).toISOString()
      const { data: pendentes } = await admin.from('acervo_coleta_entradas').select(CAMPOS).eq('workspace_id', workspaceId)
        .or(`status.eq.recebendo,na_planilha.eq.false,and(status.eq.erro,tentativas.gt.0,tentativas.lt.${TENTATIVAS_NO_TOTAL}),and(status.eq.erro,tentativas.eq.0,midia_id.not.is.null)`).lt('recebido_em', parado).or(`concluido_em.is.null,concluido_em.lt.${parado}`)
        .gte('recebido_em', new Date(Date.now() - 25 * 86_400_000).toISOString()).order('recebido_em', { ascending: true }).limit(limite)
      let linhas: Map<string, number> | null = null
      const sobOTeto = new Map<string, boolean>()
      for (const bruto of pendentes ?? []) {
        const e = bruto as unknown as EntradaNoBanco
        // O que parou no teto diário volta quando o número está de novo abaixo do teto; o que já esgotou as
        // tentativas não volta à fila.
        const noTeto = parouNoTeto(e)
        let abaixoDoTeto = false
        if (noTeto) {
          if (!sobOTeto.has(e.numero)) sobOTeto.set(e.numero, await portas.arquivosNoDia(e.numero, e.id) < ARQUIVOS_POR_DIA)
          abaixoDoTeto = sobOTeto.get(e.numero)!
        }
        const tentaArquivo = e.status === 'recebendo' ? e.tentativas < TENTATIVAS_NO_TOTAL
          : noTeto ? abaixoDoTeto : e.status === 'erro' && e.tentativas > 0 && e.tentativas < TENTATIVAS_NO_TOTAL
        if (!tentaArquivo && e.na_planilha && e.status !== 'recebendo') {
          // Ainda acima do teto: sai da frente por PARADO_HA_MIN, para não ocupar a vez dos outros na próxima rodada.
          if (noTeto) await admin.from('acervo_coleta_entradas').update({ concluido_em: new Date().toISOString() }).eq('id', e.id)
          continue
        }
        const { data: minha } = await admin.from('acervo_coleta_entradas').update({ concluido_em: new Date().toISOString() }).eq('id', e.id)
          .or(`concluido_em.is.null,concluido_em.lt.${parado}`).select('id')
        if (!minha?.length) continue

        if (tentaArquivo) {
          const recebidoEm = new Date(e.recebido_em)
          const guardado = await guardarArquivo(portas, {
            midiaId: e.midia_id, reserva: null, mime: e.mime,
            nome: (mime) => nomeDoArquivoDaColeta({ recebidoEm, telefone: e.numero, seq: Number(e.seq), extensao: extensaoDaMidia(mime, null, e.tipo === 'video' ? 'video' : 'foto') }),
            descricao: `Coleta do Acervo 2026 pelo WhatsApp. Mensagem ${e.message_id}.${e.legenda ? ` Legenda: ${e.legenda}` : ''}`,
          })
          e.tentativas += guardado.tentativas
          if (guardado.ok) {
            Object.assign(e, { status: 'ok', erro: null, drive_arquivo_id: guardado.id, drive_link: guardado.link, tamanho: guardado.tamanho })
            resultado.arquivosRecuperados++
          } else {
            Object.assign(e, { status: 'erro', erro: guardado.erro })
          }
          log(guardado.ok ? 'arquivo recuperado pela rotina' : 'arquivo ainda não guardado', { de: telefoneNoLog(e.numero), tipo: e.tipo, mime: e.mime, tamanho: e.tamanho, tentativas: e.tentativas })
        } else if (e.status === 'recebendo') {
          Object.assign(e, { status: 'erro', erro: e.erro ?? 'O arquivo não terminou de ser guardado e o WhatsApp não o entrega mais.' })
        }

        const linha = await linhaParaAPlanilha(admin, e)
        let naPlanilha = e.na_planilha
        try {
          if (e.na_planilha) {
            linhas ??= await linhasPorMensagem(workspaceId, coleta.planilhaId)
            const n = linhas.get(e.message_id)
            if (n) {
              await comToken(workspaceId, (t) => atualizarIntervalos(t, coleta.planilhaId, [
                { intervalo: `${ABA_DA_PLANILHA}!${COLUNA.arquivo}${n}:${COLUNA.link}${n}`, valores: [[linha.driveId ?? '', linha.link ?? '']] },
                { intervalo: `${ABA_DA_PLANILHA}!${COLUNA.status}${n}:${COLUNA.erro}${n}`, valores: [[linha.status, linha.erro ?? '']] },
              ]))
            }
          } else {
            naPlanilha = await escreverNaPlanilha(portas, linha)
            if (naPlanilha) resultado.linhasNaPlanilha++
          }
        } catch (causa) {
          log('a planilha não foi atualizada pela rotina', { motivo: motivoCurto(causa) })
        }
        await admin.from('acervo_coleta_entradas').update({
          status: e.status, erro: e.erro?.slice(0, 500) ?? null, drive_arquivo_id: e.drive_arquivo_id, drive_link: e.drive_link, tamanho: e.tamanho, tentativas: e.tentativas,
          na_planilha: naPlanilha, concluido_em: new Date().toISOString(),
        }).eq('id', e.id)
      }
    }
  } catch (causa) {
    console.error('[coleta] a rotina falhou:', motivoCurto(causa))
  }
  return resultado
}

// ------------------------------------------------------------------ a tela de configuração

/** O que o cartão mostra: a configuração, a conta de serviço e as contagens dos últimos 7 dias. Sem telefone, sem legenda. */
export type ColetaNaTela = {
  /** A migração foi aplicada? */
  pronto: boolean
  config: ConfigDaColeta | null
  /** O e-mail da conta de serviço guardada no cofre (é ele que entra no Drive compartilhado e na planilha). */
  conta: string | null
  /** Com que credencial a coleta fala com o Google (conta de serviço, o Drive já conectado, ou nenhuma). */
  modo: ModoDoGoogle | null
  numeros: { guardados: number; comErro: number; foraDaPlanilha: number; pessoas: number } | null
}

export async function estadoDaColeta(admin: Admin, workspaceId: string): Promise<ColetaNaTela> {
  const conta = await emailDaContaDeServico(workspaceId, 'google_acervo').catch(() => null)
  const modo: ModoDoGoogle | null = conta ? 'conta' : await driveConectado(admin, workspaceId) ? 'drive' : null
  const { data, error } = await admin.from('acervo_coleta_config').select('ligado, pasta_id, planilha_id, janela_seg, piloto').eq('workspace_id', workspaceId).maybeSingle()
  if (error) return { pronto: false, config: null, conta, modo, numeros: null }
  const l = data as LinhaDaConfig | null
  const config = l ? { ligado: Boolean(l.ligado), pastaId: l.pasta_id ?? '', planilhaId: l.planilha_id ?? '', janelaSeg: l.janela_seg ?? JANELA_PADRAO_SEG, piloto: l.piloto ?? [] } : null
  const desde = new Date(Date.now() - 7 * 86_400_000).toISOString()
  const base = () => admin.from('acervo_coleta_entradas').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).gte('recebido_em', desde)
  const [ok, erro, fora, numeros] = await Promise.all([
    base().eq('status', 'ok'), base().eq('status', 'erro'), base().eq('na_planilha', false).neq('status', 'recebendo'),
    admin.from('acervo_coleta_lotes').select('numero').eq('workspace_id', workspaceId).gte('aberto_em', desde).limit(2000),
  ])
  return {
    pronto: true, config, conta, modo,
    numeros: { guardados: ok.count ?? 0, comErro: erro.count ?? 0, foraDaPlanilha: fora.count ?? 0, pessoas: new Set((numeros.data ?? []).map((n) => n.numero as string)).size },
  }
}

/**
 * "Testar": a conta de serviço enxerga a pasta e escreve na planilha? Com a aba "entradas" vazia, grava
 * o cabeçalho. Devolve o que a tela mostra; lança ErroDoGoogle com o motivo em português.
 */
export async function testarColeta(workspaceId: string, pastaId: string, planilhaId: string): Promise<{ pasta: string; emDriveCompartilhado: boolean; modo: ModoDoGoogle | null; cabecalho: 'criado' | 'certo' | 'diferente' }> {
  const modo = await modoDoGoogle(workspaceId, { semCache: true })
  try {
    return await comToken(workspaceId, async (t) => {
      const pasta = await conferirPastaDoDrive(t, pastaId)
      const primeira = (await lerIntervalo(t, planilhaId, `${ABA_DA_PLANILHA}!A1:${COLUNA.ultima}1`))[0] ?? []
      let cabecalho: 'criado' | 'certo' | 'diferente' = 'certo'
      if (!primeira.some((c) => c.trim())) {
        await atualizarIntervalos(t, planilhaId, [{ intervalo: `${ABA_DA_PLANILHA}!A1:${COLUNA.ultima}1`, valores: [[...COLUNAS_DA_PLANILHA]] }])
        cabecalho = 'criado'
      } else if (COLUNAS_DA_PLANILHA.some((c, i) => (primeira[i] ?? '').trim() !== c)) {
        cabecalho = 'diferente'
      }
      return { pasta: pasta.nome, emDriveCompartilhado: pasta.emDriveCompartilhado, modo, cabecalho }
    })
  } catch (causa) {
    // Com o Drive do Palácio, só existe o que ele mesmo criou com a conta conectada hoje.
    if (modo === 'drive' && causa instanceof ErroDoGoogle && causa.status === 404) {
      throw new ErroDoGoogle('A pasta ou a planilha salva não é desta conta do Google Drive (ou não foi criada pelo Palácio). Toque em “Criar pasta e planilha novas”.', 404)
    }
    throw causa
  }
}
