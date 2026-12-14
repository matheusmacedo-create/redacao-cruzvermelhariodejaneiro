import 'server-only'

import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { enviarObjeto, infoDoObjeto } from '@/lib/armazenamento/r2'
import { FALTA_CONFIRMAR_REGISTRO_REAL, confirmouRegistroReal, fichaDoArquivo, type LoteParaOAcervo } from '@/lib/envios/acervo'
import { ErroDoGoogle } from '@/lib/google/conta-de-servico'
import { abrirNoDrive, baixarDoDrive } from '@/lib/google/drive-em-fluxo'
import type { createAdminClient } from '@/lib/supabase/admin'
import { comTokenDaColeta } from '@/lib/whatsapp/coleta'
import { motivoCurto } from '@/lib/whatsapp/coleta-regras'
import { bucketDoAcervo } from './dados'
import { cortar, lerItem } from './regras'
import {
  DECISOES_POR_VEZ, ENTRADAS_POR_PAGINA, LARGURA_DA_AMPLIADA, LARGURA_DA_MINIATURA, TAMANHO_DA_COLETA_PARA_O_ACERVO, TAMANHO_PARA_MINIATURA, TRIAGEM_SEM_BANCO,
  categoriaDaEntrada, chaveDaColetaNoAcervo, colecaoDaEntrada, faixaDeBytes, faltaAMigracaoDaTriagem, idDaEntradaNaChave, impedimentoDaTriagem, nomeDaEntrada, paginaValida,
  pistaDaEntradaNaColecao, temMiniatura, temVideo, tipoDaEntrada, tipoDoVideo,
  type EntradaDaColeta,
} from './triagem-regras'

type Admin = ReturnType<typeof createAdminClient>

/**
 * A triagem da coleta, ligada ao banco, ao Google Drive e ao R2 (as regras estão em
 * ./triagem-regras.ts; o passo a passo, em docs/acervo.md, "Triagem da coleta").
 *
 * A coleta do Acervo 2026 guarda no Drive tudo o que chega pelo WhatsApp. O acervo só guarda
 * registros reais da filial: uma pessoa com `acervo.gerenciar` olha cada arquivo e decide.
 *  - Mandar para o acervo: o arquivo é copiado do Drive para a caixa de entrada do acervo
 *    (entrada/coleta/…) e ganha ficha PRIVADA, com o mesmo id da entrada (como o envio e a
 *    Biblioteca: a chave primária é o que impede a ficha repetida). A entrada fica 'acervo'.
 *  - Descartar: a entrada fica 'descartada' e sai da fila. Nada é apagado, nem no Drive.
 * Entrar no acervo não publica nada: ir para o site continua sendo um passo de cada ficha.
 *
 * Quem chama confere a permissão antes: aqui tudo roda com a chave de serviço (as tabelas da coleta
 * não têm política de leitura), sempre filtrado pelo espaço.
 *
 * Privacidade: nada daqui devolve o link do Drive, e o telefone não vai para o log.
 *
 * Sem a migração da triagem (20261214140000_cvrj_acervo_coleta_triagem.sql), as leituras respondem
 * `pronta: false` e as escritas recusam com TRIAGEM_SEM_BANCO: nada quebra e nada é gravado.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const CAMPOS = 'id, seq, tipo, mime, tamanho, legenda, numero, nome_perfil, nome_arquivo, drive_arquivo_id, status, recebido_em, lote_id'

type Linha = Omit<EntradaDaColeta, 'eh_2026'> & { lote_id: string | null; triagem?: string | null; triado_em?: string | null; triado_por?: string | null }

/** A falha é só deste arquivo (sumiu do Drive, é grande demais): a rodada da tela segue com os outros. */
export class FalhaDeUmArquivo extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FalhaDeUmArquivo'
  }
}

const log = (mensagem: string, causa?: unknown) => console.error(`[triagem] ${mensagem}`, causa === undefined ? '' : motivoCurto(causa))

/** Os ids que vieram da tela: só UUID, sem repetição, até o teto de uma vez. */
function idsValidos(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && UUID.test(id)))].slice(0, DECISOES_POR_VEZ)
}

/** Os ids (entre os dados) que já têm ficha no acervo deste espaço. */
async function comFichaNoAcervo(admin: Admin, workspaceId: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set()
  const { data, error } = await admin.from('acervo_itens').select('id').eq('workspace_id', workspaceId).in('id', ids)
  if (error) throw new Error('Não foi possível conferir o acervo agora.')
  return new Set((data ?? []).map((l) => l.id as string))
}

/**
 * Depois de marcar, a ficha ainda existe? Entre a leitura da ficha e a marca, outra pessoa pode tê-la
 * excluído: a devolução dela não achou o que devolver, porque a marca ainda não existia, e a entrada
 * ficaria 'acervo' sem ficha, fora da fila e das descartadas. A que ficou assim volta para a fila.
 * A ficha é procurada pelo id (a chave primária), neste espaço. Nunca lança.
 */
async function devolverAsSemFicha(admin: Admin, workspaceId: string, ids: string[]): Promise<void> {
  try {
    const { data, error } = await admin.from('acervo_itens').select('id').eq('workspace_id', workspaceId).in('id', ids)
    // Sem resposta, fica a marca: é o estado de quem acabou de ver a ficha.
    if (error) return log('a marca não foi conferida', error.code)
    const comFicha = new Set((data ?? []).map((l) => l.id as string))
    for (const id of ids) if (!comFicha.has(id)) await devolverAFilaDaColeta(admin, workspaceId, id)
  } catch (causa) {
    log('a marca não foi conferida', causa)
  }
}

/**
 * A entrada NA FILA que já tem ficha no acervo é marcada 'acervo' e sai da fila: a marca tinha falhado
 * da outra vez (o servidor caiu entre a ficha e a marca), ou outra pessoa criou a ficha no mesmo
 * instante. Melhor esforço: a fila marca de novo ao abrir.
 *
 * A marca só é gravada na entrada que ainda está na fila. Quem viu a ficha pode estar atrasado: se
 * outra pessoa descartou o arquivo nesse meio-tempo, o descarte que ela já viu confirmado vale, e a
 * ficha que nasceu junto é desfeita por quem a criou (marcarAFichaNova). Uma marca que passasse por
 * cima do descarte deixaria a entrada 'acervo' sem ficha.
 *
 * `fichaDeOutroId`: a ficha achada não tem o id da entrada (a ficha antiga feita sobre a cópia, quando
 * a triagem ainda não estava no banco); aí a conferência pelo id não se aplica.
 */
export async function marcarNoAcervo(admin: Admin, workspaceId: string, ids: string[], ator: string | null, opcoes: { fichaDeOutroId?: boolean } = {}): Promise<void> {
  if (!ids.length) return
  const { error } = await admin.from('acervo_coleta_entradas').update({ triagem: 'acervo', triado_em: new Date().toISOString(), ...(ator ? { triado_por: ator } : {}) })
    .eq('workspace_id', workspaceId).is('triagem', null).in('id', ids)
  if (error) return log('a entrada com ficha não foi marcada', error.code)
  if (!opcoes.fichaDeOutroId) await devolverAsSemFicha(admin, workspaceId, ids)
}

/** A entrada, lida de novo: duas tentativas. 'sem-resposta': o banco não respondeu em nenhuma. */
async function entradaRelida(admin: Admin, workspaceId: string, entradaId: string): Promise<{ id: string; triagem: string | null } | null | 'sem-resposta'> {
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      return await entradaDaColeta(admin, workspaceId, entradaId)
    } catch {
      // Tenta mais uma vez.
    }
  }
  return 'sem-resposta'
}

/**
 * A marca de quem ACABOU de criar a ficha, com o id da entrada (a triagem, ou a catalogação à mão do
 * arquivo da entrada). Entre a leitura da entrada e esta marca, outra pessoa pode ter decidido o mesmo
 * arquivo, e a marca não passa por cima da decisão dela:
 *
 *  - descartou: o descarte já foi confirmado na tela dela, e vale. A marca só é gravada na entrada que
 *    ainda está na fila; se ela foi descartada, a ficha recém-criada é desfeita e a resposta é
 *    'descartada' (quem mandou ouve que o arquivo foi descartado).
 *  - excluiu a ficha que tinha acabado de nascer: sem ficha, a entrada volta para a fila.
 *
 * Nunca lança. Se o banco falhar ao desfazer a ficha, vale a ficha: ela fica, e a entrada é marcada.
 * Se a marca falhar, a entrada é relida antes de responder (ela pode ter sido descartada nesse instante);
 * sem resposta nas duas leituras, fica a ficha e o id vai para o log.
 */
export async function marcarAFichaNova(admin: Admin, workspaceId: string, entradaId: string, ator: string): Promise<'ok' | 'descartada'> {
  try {
    const { data, error } = await admin.from('acervo_coleta_entradas').update({ triagem: 'acervo', triado_em: new Date().toISOString(), triado_por: ator })
      .eq('workspace_id', workspaceId).eq('id', entradaId).is('triagem', null).select('id')
    if (error) log('a entrada com ficha não foi marcada', error.code)
    if (error || !data?.length) {
      // Não foi marcada: o banco não respondeu, ou ela não estava mais na fila (alguém a decidiu depois de ela ter sido lida).
      const agora = await entradaRelida(admin, workspaceId, entradaId)
      if (agora === 'sem-resposta') {
        // Sem saber da entrada, fica a ficha. Se ela foi descartada neste instante, ficou descartada com ficha (docs/acervo.md).
        log(`a entrada ${entradaId} não foi relida depois de a ficha nascer`)
        return 'ok'
      }
      if (agora?.triagem === 'descartada') {
        const { error: naoDesfez } = await admin.from('acervo_itens').delete().eq('id', entradaId).eq('workspace_id', workspaceId)
        if (!naoDesfez) {
          // Se nesse instante o descarte foi desfeito e alguém marcou a entrada por ainda ver a ficha, ela volta para a fila.
          await devolverAsSemFicha(admin, workspaceId, [entradaId])
          return 'descartada'
        }
        // A ficha ficou: vale a ficha, e a entrada sai das descartadas (a única marca que passa por cima do descarte).
        log(`a ficha ${entradaId} não foi desfeita depois do descarte`, naoDesfez.code)
        const { error: naoMarcou } = await admin.from('acervo_coleta_entradas').update({ triagem: 'acervo', triado_em: new Date().toISOString(), triado_por: ator })
          .eq('workspace_id', workspaceId).eq('id', entradaId)
        if (naoMarcou) log('a entrada com ficha não foi marcada', naoMarcou.code)
        return 'ok'
      }
      // Já está marcada (outra pessoa, ou a fila, viu a ficha antes): só falta conferir. Senão, a marca é tentada de novo.
      if (agora?.triagem !== 'acervo') {
        await marcarNoAcervo(admin, workspaceId, [entradaId], ator)
        return 'ok'
      }
    }
    await devolverAsSemFicha(admin, workspaceId, [entradaId])
  } catch (causa) {
    log('a entrada com ficha não foi marcada', causa)
  }
  return 'ok'
}

/**
 * A entrada da coleta que tem este id, neste espaço. É pelo id que a ficha do acervo se liga à
 * entrada (acervo_coleta_entradas.id = acervo_itens.id): quem vai criar ou excluir uma ficha pergunta
 * aqui se o arquivo veio da coleta. `null`: não há entrada com esse id, ou a triagem ainda não está
 * no banco. Lança quando o banco não respondeu: sem saber, quem chama não mexe na ficha.
 */
export async function entradaDaColeta(admin: Admin, workspaceId: string, id: string | null | undefined): Promise<{ id: string; triagem: string | null } | null> {
  if (typeof id !== 'string' || !UUID.test(id)) return null
  const { data, error } = await admin.from('acervo_coleta_entradas').select('id, triagem').eq('workspace_id', workspaceId).eq('id', id).maybeSingle()
  if (faltaAMigracaoDaTriagem(error)) return null
  if (error) throw new Error('Não foi possível conferir o acervo agora. Tente de novo.')
  if (!data) return null
  const linha = data as unknown as { id: string; triagem: string | null }
  return { id: linha.id, triagem: linha.triagem ?? null }
}

/**
 * A entrada da coleta de onde veio o arquivo desta chave do bucket, neste espaço, e o nome dele sem o
 * id da frente (como na ficha que a triagem cria). Na caixa de entrada a chave traz o id inteiro; na
 * pasta de uma coleção, só o começo dele e o contador (pistaDaEntradaNaColecao), e a entrada é a que
 * tem esse contador, se o id dela começar assim. `null`: o arquivo não é de uma entrada deste espaço,
 * ou a triagem ainda não está no banco. Lança quando o banco não respondeu, como entradaDaColeta.
 */
export async function entradaDaColetaPelaChave(admin: Admin, workspaceId: string, chave: string): Promise<{ id: string; triagem: string | null; nome: string } | null> {
  const nomeNoBucket = chave.split('/').pop() ?? ''
  const id = idDaEntradaNaChave(chave)
  if (id) {
    const entrada = await entradaDaColeta(admin, workspaceId, id)
    return entrada && { ...entrada, nome: nomeNoBucket.slice(id.length + 1) }
  }
  const pista = pistaDaEntradaNaColecao(chave)
  if (!pista) return null
  const { data, error } = await admin.from('acervo_coleta_entradas').select('id, triagem').eq('workspace_id', workspaceId).eq('seq', pista.seq).maybeSingle()
  if (faltaAMigracaoDaTriagem(error)) return null
  if (error) throw new Error('Não foi possível conferir o acervo agora. Tente de novo.')
  const linha = data as unknown as { id: string; triagem: string | null } | null
  if (!linha || !String(linha.id).toLowerCase().startsWith(pista.comeco)) return null
  return { id: linha.id, triagem: linha.triagem ?? null, nome: pista.nome }
}

// ------------------------------------------------------------------ leitura

/**
 * Quantas entradas a coleta guardou, quantas aguardam a decisão e quantas foram descartadas; `erro`
 * quando o banco recusou. Cada conta é um GET de uma linha, e não um HEAD: no HEAD o erro do banco
 * chega sem corpo, e sem o código dele não dá para saber que a coluna `triagem` ainda não existe.
 */
async function contar(admin: Admin, workspaceId: string): Promise<{ erro: { code?: string } | null; recebidas: number; aguardando: number; descartadas: number }> {
  const guardadas = () => admin.from('acervo_coleta_entradas').select('id', { count: 'exact' }).eq('workspace_id', workspaceId).eq('status', 'ok')
  const [aguardando, descartadas, recebidas] = await Promise.all([guardadas().is('triagem', null).limit(1), guardadas().eq('triagem', 'descartada').limit(1), guardadas().limit(1)])
  return { erro: aguardando.error ?? descartadas.error ?? recebidas.error, recebidas: recebidas.count ?? 0, aguardando: aguardando.count ?? 0, descartadas: descartadas.count ?? 0 }
}

export type ResumoDaTriagem = {
  pronta: boolean
  /** Quantos arquivos a coleta já guardou neste espaço, com qualquer decisão. Zero: a coleta nunca foi usada aqui. */
  recebidas: number
  aguardando: number
  descartadas: number
}

/** Para o aviso da tela Acervo. `pronta: false`: falta a migração, ou a leitura falhou. Nunca lança. */
export async function resumoDaTriagem(admin: Admin, workspaceId: string): Promise<ResumoDaTriagem> {
  try {
    const { erro, recebidas, aguardando, descartadas } = await contar(admin, workspaceId)
    if (!erro) return { pronta: true, recebidas, aguardando, descartadas }
    if (!faltaAMigracaoDaTriagem(erro)) log('a fila não foi contada', erro.code)
  } catch (causa) {
    log('a fila não foi contada', causa)
  }
  return { pronta: false, recebidas: 0, aguardando: 0, descartadas: 0 }
}

export type EntradaDaFila = EntradaDaColeta & { triado_em: string | null; triado_por: string | null }

export type FilaDaTriagem =
  /** `migracao`: a triagem ainda não está no banco. `leitura`: o banco não respondeu. */
  | { pronta: false; motivo: 'migracao' | 'leitura' }
  | { pronta: true; entradas: EntradaDaFila[]; pagina: number; paginas: number; aguardando: number; descartadas: number }

/**
 * Uma página da fila (as entradas guardadas que esperam a decisão, da mais nova para a mais antiga)
 * ou das descartadas (da última descartada para a primeira), com a resposta do lote ao "é de 2026?".
 * Nunca lança.
 */
export async function filaDaTriagem(admin: Admin, workspaceId: string, opcoes: { descartadas?: boolean; pagina?: unknown } = {}): Promise<FilaDaTriagem> {
  try {
    const conta = await contar(admin, workspaceId)
    if (conta.erro) {
      if (faltaAMigracaoDaTriagem(conta.erro)) return { pronta: false, motivo: 'migracao' }
      log('a fila não foi contada', conta.erro.code)
      return { pronta: false, motivo: 'leitura' }
    }
    let { aguardando } = conta
    const { pagina, paginas } = paginaValida(opcoes.pagina, opcoes.descartadas ? conta.descartadas : aguardando)

    const de = (pagina - 1) * ENTRADAS_POR_PAGINA
    const guardadas = admin.from('acervo_coleta_entradas').select(`${CAMPOS}, triado_em, triado_por`).eq('workspace_id', workspaceId).eq('status', 'ok')
    const { data, error } = await (opcoes.descartadas
      ? guardadas.eq('triagem', 'descartada').order('triado_em', { ascending: false }).order('seq', { ascending: false })
      : guardadas.is('triagem', null).order('recebido_em', { ascending: false }).order('seq', { ascending: false })
    ).range(de, de + ENTRADAS_POR_PAGINA - 1)
    // PGRST103: a fila encolheu entre a conta e a leitura, e a página ficou além do fim. Vem vazia.
    if (error && error.code !== 'PGRST103') {
      if (faltaAMigracaoDaTriagem(error)) return { pronta: false, motivo: 'migracao' }
      log('a fila não foi lida', error.code)
      return { pronta: false, motivo: 'leitura' }
    }
    let linhas = (data ?? []) as unknown as (Linha & { triado_em: string | null; triado_por: string | null })[]

    // Entrada na fila que já tem ficha: a marca não foi gravada da outra vez. Marca agora e tira da página.
    if (!opcoes.descartadas && linhas.length) {
      const comFicha = await comFichaNoAcervo(admin, workspaceId, linhas.map((l) => l.id))
      if (comFicha.size) {
        await marcarNoAcervo(admin, workspaceId, [...comFicha], null)
        linhas = linhas.filter((l) => !comFicha.has(l.id))
        aguardando = Math.max(linhas.length, aguardando - comFicha.size)
      }
    }

    const lotes = [...new Set(linhas.map((l) => l.lote_id).filter((id): id is string => Boolean(id)))]
    const { data: respostas } = lotes.length ? await admin.from('acervo_coleta_lotes').select('id, eh_2026').eq('workspace_id', workspaceId).in('id', lotes) : { data: [] }
    const doLote = new Map((respostas ?? []).map((l) => [l.id as string, l.eh_2026 === 'sim' || l.eh_2026 === 'nao' ? (l.eh_2026 as 'sim' | 'nao') : null]))

    return {
      pronta: true,
      entradas: linhas.map((l) => ({
        id: l.id, seq: Number(l.seq), tipo: l.tipo, mime: l.mime, tamanho: l.tamanho === null ? null : Number(l.tamanho), legenda: l.legenda, numero: l.numero, nome_perfil: l.nome_perfil,
        nome_arquivo: l.nome_arquivo, drive_arquivo_id: l.drive_arquivo_id, status: l.status, recebido_em: l.recebido_em, eh_2026: (l.lote_id ? doLote.get(l.lote_id) : null) ?? null,
        triado_em: l.triado_em ?? null, triado_por: l.triado_por ?? null,
      })),
      pagina, paginas, aguardando, descartadas: conta.descartadas,
    }
  } catch (causa) {
    log('a fila não foi lida', causa)
    return { pronta: false, motivo: 'leitura' }
  }
}

// ------------------------------------------------------------------ mandar para o acervo

/**
 * Uma entrada da coleta ganha ficha no acervo. Lança Error com o que a tela mostra; FalhaDeUmArquivo
 * quando o problema é só deste arquivo. Quem chama já conferiu `acervo.gerenciar`.
 */
export async function mandarEntradaAoAcervo(admin: Admin, p: { workspaceId: string; ator: string; entradaId: string; lote: LoteParaOAcervo; posicao: number; total: number }): Promise<{ itemId: string; jaEstava?: boolean }> {
  const ws = p.workspaceId
  if (typeof p.entradaId !== 'string' || !UUID.test(p.entradaId)) throw new Error('Arquivo não encontrado.')
  // Antes de qualquer leitura: sem a confirmação de registro real, nada da coleta entra no acervo.
  if (!confirmouRegistroReal(p.lote)) throw new Error(FALTA_CONFIRMAR_REGISTRO_REAL)

  const { data: linha, error: erroDaLeitura } = await admin.from('acervo_coleta_entradas').select(`${CAMPOS}, triagem`).eq('id', p.entradaId).eq('workspace_id', ws).maybeSingle()
  if (faltaAMigracaoDaTriagem(erroDaLeitura)) throw new Error(`${TRIAGEM_SEM_BANCO}.`)
  if (erroDaLeitura) throw new Error('Não foi possível ler a fila da triagem agora.')
  if (!linha) throw new FalhaDeUmArquivo('O arquivo não está na fila da triagem deste espaço.')
  const bruta = linha as unknown as Linha
  const entrada: EntradaDaColeta = { ...bruta, seq: Number(bruta.seq), tamanho: bruta.tamanho === null ? null : Number(bruta.tamanho), eh_2026: null }
  const nomeNaTela = nomeDaEntrada(entrada)

  // A ficha tem o id da entrada: se já existe, o arquivo já foi mandado.
  const { data: existente } = await admin.from('acervo_itens').select('id').eq('workspace_id', ws).eq('id', entrada.id).maybeSingle()
  if (existente) {
    // Descartada com ficha (sobra de uma corrida de três pessoas): a marca não muda, então não se diz "já estava".
    if (bruta.triagem === 'descartada') throw new FalhaDeUmArquivo(`${nomeNaTela}: foi descartado, mas ainda tem ficha no acervo. Exclua a ficha na tela Acervo.`)
    if (bruta.triagem !== 'acervo') await marcarNoAcervo(admin, ws, [entrada.id], p.ator)
    return { itemId: entrada.id, jaEstava: true }
  }
  if (bruta.triagem === 'descartada') throw new FalhaDeUmArquivo(`${nomeNaTela}: foi descartado. Para mandar ao acervo, desfaça o descarte antes.`)
  const impedimento = impedimentoDaTriagem(entrada)
  if (impedimento) throw new FalhaDeUmArquivo(`${nomeNaTela}: ${impedimento}`)

  const categoria = categoriaDaEntrada(entrada)!
  const colecao = colecaoDaEntrada(entrada)!
  const quantos = Math.max(1, Math.min(500, Math.round(Number(p.total) || 1)))
  const { dados, erros } = lerItem(fichaDoArquivo(p.lote, { colecao, categoria, posicao: Math.max(1, Math.min(quantos, Math.round(Number(p.posicao) || 1))), total: quantos }))
  if (!dados) throw new Error(erros.join(' '))

  const r2 = bucketDoAcervo()
  if (!r2) throw new Error('O armazenamento do acervo não está configurado.')

  let baixado: { conteudo: Buffer; tipo: string | null }
  try {
    baixado = await comTokenDaColeta(ws, (token) => baixarDoDrive(token, entrada.drive_arquivo_id!, { tetoBytes: TAMANHO_DA_COLETA_PARA_O_ACERVO }))
  } catch (causa) {
    if (causa instanceof ErroDoGoogle) {
      if (causa.status === 413) throw new FalhaDeUmArquivo(`${nomeNaTela}: o arquivo é grande demais para ir por aqui (mais de 60 MB): envie o original pela tela Acervo.`)
      // O arquivo saiu do Drive, ou o Google falhou agora: é deste arquivo. Credencial e permissão valem para todos, e a rodada para.
      if (causa.status === 404 || causa.status >= 500) throw new FalhaDeUmArquivo(`${nomeNaTela}: ${causa.message}`)
      throw new Error(causa.message)
    }
    log('o arquivo não foi lido do Drive', causa)
    throw new FalhaDeUmArquivo(`${nomeNaTela}: o Google Drive demorou para responder. Tente de novo.`)
  }
  const conteudo = baixado.conteudo
  if (!conteudo.length) throw new FalhaDeUmArquivo(`${nomeNaTela}: o arquivo veio vazio do Google Drive.`)

  const tipo = cortar(tipoDaEntrada(entrada, baixado.tipo), 120)
  const { chave, nome } = chaveDaColetaNoAcervo(entrada)
  await enviarObjeto(r2.config, r2.bucket, chave, conteudo, { tipo, soSeNaoExistir: true })
  const copia = await infoDoObjeto(r2.config, r2.bucket, chave)
  if (!copia || copia.tamanho !== conteudo.length) throw new Error(`${nome}: a cópia para o acervo não conferiu. Tente de novo.`)

  const { error } = await admin.from('acervo_itens').insert({
    id: entrada.id, workspace_id: ws, ...dados, chave_r2: chave, nome_original: cortar(nome, 255), tipo_mime: tipo, tamanho: conteudo.length,
    sha256: createHash('sha256').update(conteudo).digest('hex'), criado_por: p.ator, atualizado_por: p.ator,
  })
  if (!error) {
    // Outra pessoa descartou este arquivo enquanto ele era copiado: o descarte vale, e a ficha foi desfeita.
    if (await marcarAFichaNova(admin, ws, entrada.id, p.ator) === 'descartada') throw new FalhaDeUmArquivo(`${nomeNaTela}: foi descartado. Para mandar ao acervo, desfaça o descarte antes.`)
    return { itemId: entrada.id }
  }
  if (error.code !== '23505') throw new Error(`${nome}: não foi possível criar a ficha no acervo.`)
  // 23505: o arquivo já tem ficha. Outra pessoa mandou a mesma entrada no mesmo instante, ou catalogou à
  // mão a cópia que sobrou de uma tentativa anterior: nos dois casos a ficha tem o id da entrada. A busca
  // pela chave é para a ficha feita à mão quando a triagem ainda não estava no banco (ela tem outro id).
  // Sem achar a ficha, a entrada NÃO é marcada: ela sairia da fila sem estar no acervo.
  const { data: daEntrada } = await admin.from('acervo_itens').select('id').eq('workspace_id', ws).eq('id', entrada.id).maybeSingle()
  const { data: daCopia } = daEntrada ? { data: null } : await admin.from('acervo_itens').select('id').eq('workspace_id', ws).eq('chave_r2', chave).maybeSingle()
  const ficha = (daEntrada ?? daCopia) as { id: string } | null
  if (!ficha) throw new Error(`${nome}: não foi possível criar a ficha no acervo.`)
  await marcarNoAcervo(admin, ws, [entrada.id], p.ator, { fichaDeOutroId: !daEntrada })
  return { itemId: ficha.id, jaEstava: true }
}

// ------------------------------------------------------------------ descartar e desfazer

/**
 * Tira as entradas da fila, como "não é registro da filial". Nada é apagado: o arquivo continua no
 * Drive e a linha, no banco. Só vale para o que está na fila; o que já tem ficha no acervo não se
 * descarta por aqui. Devolve quantas foram descartadas.
 */
export async function descartarEntradas(admin: Admin, workspaceId: string, ator: string, ids: unknown): Promise<number> {
  const validos = idsValidos(ids)
  if (!validos.length) throw new Error('Marque os arquivos que vão ser descartados.')
  const comFicha = await comFichaNoAcervo(admin, workspaceId, validos)
  const descartar = validos.filter((id) => !comFicha.has(id))
  if (!descartar.length) throw new Error('Os arquivos marcados já estão no acervo: para tirar de lá, exclua a ficha na tela Acervo.')
  const { data, error } = await admin.from('acervo_coleta_entradas').update({ triagem: 'descartada', triado_em: new Date().toISOString(), triado_por: ator })
    .eq('workspace_id', workspaceId).eq('status', 'ok').is('triagem', null).in('id', descartar).select('id')
  if (faltaAMigracaoDaTriagem(error)) throw new Error(`${TRIAGEM_SEM_BANCO}.`)
  if (error) throw new Error('Não foi possível descartar os arquivos.')
  // Depois do descarte: se a marca das que têm ficha falhar, as outras já saíram da fila.
  await marcarNoAcervo(admin, workspaceId, [...comFicha], null)
  return data?.length ?? 0
}

/** As descartadas voltam para a fila, sem decisão. Devolve quantas voltaram. */
export async function desfazerDescarteDasEntradas(admin: Admin, workspaceId: string, ids: unknown): Promise<number> {
  const validos = idsValidos(ids)
  if (!validos.length) throw new Error('Escolha o arquivo que volta para a fila.')
  const { data, error } = await admin.from('acervo_coleta_entradas').update({ triagem: null, triado_em: null, triado_por: null })
    .eq('workspace_id', workspaceId).eq('triagem', 'descartada').in('id', validos).select('id')
  if (faltaAMigracaoDaTriagem(error)) throw new Error(`${TRIAGEM_SEM_BANCO}.`)
  if (error) throw new Error('Não foi possível desfazer o descarte.')
  return data?.length ?? 0
}

/** Quantas vezes a devolução à fila é tentada, e a pausa antes da segunda e da terceira. */
const TENTATIVAS_DE_DEVOLVER = 3
const PAUSA_ENTRE_TENTATIVAS_MS = 400

/**
 * A ficha de um item que veio da coleta foi excluída do acervo: a entrada volta para a fila da
 * triagem (como o arquivo do envio e o da Biblioteca, que podem ser mandados de novo). A entrada é a
 * que tem o id da ficha, esteja o arquivo na caixa de entrada ou já numa coleção. Quem chama confere
 * antes, com entradaDaColeta, que a ficha é de uma entrada; chamada para outro item, não acha linha
 * nenhuma e responde `true`, como sem a migração da triagem (não há o que devolver).
 *
 * Nunca lança. `false`: o banco recusou as três tentativas. A ficha já foi excluída, e a entrada ficou
 * marcada 'acervo' sem ficha — fora da fila e das descartadas. Quem chama avisa a pessoa, e o id vai
 * para o log (é um UUID, não é dado pessoal) para alguém consertar.
 */
export async function devolverAFilaDaColeta(admin: Admin, workspaceId: string, fichaId: string): Promise<boolean> {
  if (typeof fichaId !== 'string' || !UUID.test(fichaId)) return true
  for (let tentativa = 1; tentativa <= TENTATIVAS_DE_DEVOLVER; tentativa++) {
    try {
      const { error } = await admin.from('acervo_coleta_entradas').update({ triagem: null, triado_em: null, triado_por: null })
        .eq('workspace_id', workspaceId).eq('triagem', 'acervo').eq('id', fichaId)
      if (!error || faltaAMigracaoDaTriagem(error)) return true
      log(`a entrada ${fichaId} não voltou para a fila (tentativa ${tentativa} de ${TENTATIVAS_DE_DEVOLVER})`, error.code)
    } catch (causa) {
      log(`a entrada ${fichaId} não voltou para a fila (tentativa ${tentativa} de ${TENTATIVAS_DE_DEVOLVER})`, causa)
    }
    if (tentativa < TENTATIVAS_DE_DEVOLVER) await new Promise((seguir) => setTimeout(seguir, PAUSA_ENTRE_TENTATIVAS_MS * tentativa))
  }
  return false
}

// ------------------------------------------------------------------ miniatura

/**
 * A grade pede até 30 miniaturas de uma vez, e cada uma traz o original inteiro para a memória do
 * servidor. No máximo 4 de cada vez neste servidor: as outras esperam a vez, e quem esperou demais
 * fica sem miniatura (a tela mostra o ícone; recarregar a página pede de novo).
 */
const MINIATURAS_POR_VEZ = 4
const ESPERA_DA_MINIATURA_MS = 20_000
let miniaturasEmCurso = 0
const esperandoAVez: (() => void)[] = []

async function naVezDaMiniatura<T>(fazer: () => Promise<T>): Promise<T | 'sem-vez'> {
  if (miniaturasEmCurso < MINIATURAS_POR_VEZ) miniaturasEmCurso++
  else {
    const chegouAVez = await new Promise<boolean>((resolver) => {
      const seguir = () => { clearTimeout(relogio); resolver(true) }
      const relogio = setTimeout(() => {
        const posicao = esperandoAVez.indexOf(seguir)
        if (posicao >= 0) esperandoAVez.splice(posicao, 1)
        resolver(false)
      }, ESPERA_DA_MINIATURA_MS)
      esperandoAVez.push(seguir)
    })
    if (!chegouAVez) return 'sem-vez'
  }
  try {
    return await fazer()
  } finally {
    // A vaga passa direto para quem espera há mais tempo; sem ninguém na fila, fica livre.
    const proximo = esperandoAVez.shift()
    if (proximo) proximo()
    else miniaturasEmCurso--
  }
}

/**
 * A miniatura de uma foto da coleta: WebP de até 480 px (1280 px com `grande`, para a foto aberta),
 * sem os dados da câmera (o sharp não os copia). `sem-miniatura`: vídeo, formato que o servidor não
 * abre, arquivo enorme ou falha na leitura — a tela mostra o ícone. O arquivo é lido do Drive a
 * cada pedido: quem guarda é o navegador de quem pediu (Cache-Control private, na rota).
 */
export async function miniaturaDaEntrada(admin: Admin, workspaceId: string, entradaId: string, opcoes: { grande?: boolean } = {}): Promise<{ bytes: Buffer } | 'sem-miniatura' | 'nao-encontrada'> {
  if (!UUID.test(entradaId)) return 'nao-encontrada'
  const { data, error } = await admin.from('acervo_coleta_entradas').select('id, tipo, mime, tamanho, nome_arquivo, drive_arquivo_id, status').eq('id', entradaId).eq('workspace_id', workspaceId).maybeSingle()
  if (error || !data) return 'nao-encontrada'
  const entrada = data as unknown as Pick<EntradaDaColeta, 'tipo' | 'mime' | 'tamanho' | 'nome_arquivo' | 'drive_arquivo_id' | 'status'>
  if (!temMiniatura(entrada)) return 'sem-miniatura'
  const lado = opcoes.grande ? LARGURA_DA_AMPLIADA : LARGURA_DA_MINIATURA
  try {
    const miniatura = await naVezDaMiniatura(async () => {
      const { conteudo } = await comTokenDaColeta(workspaceId, (token) => baixarDoDrive(token, entrada.drive_arquivo_id!, { tetoBytes: TAMANHO_PARA_MINIATURA, tempoMs: 25_000 }))
      return sharp(conteudo, { limitInputPixels: 120_000_000 })
        .rotate()
        .resize({ width: lado, height: lado, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: opcoes.grande ? 80 : 72, effort: 4 })
        .toBuffer()
    })
    return miniatura === 'sem-vez' ? 'sem-miniatura' : { bytes: miniatura }
  } catch (causa) {
    log('a miniatura não saiu', causa)
    return 'sem-miniatura'
  }
}

// ------------------------------------------------------------------ vídeo

/**
 * O vídeo de uma entrada da coleta, para a pessoa assistir antes de decidir: já como a resposta que
 * vai para o navegador, com o corpo do Drive em fluxo (o vídeo inteiro, ou o pedaço que o navegador
 * pediu em `faixa`, o cabeçalho Range). Nada passa pela memória do servidor.
 *
 * Do que o Drive respondeu só seguem o corpo, o tamanho e o intervalo: o tipo é sempre de vídeo (o da
 * coleta), o nome é o do acervo (sem o telefone), e o link do Drive não sai daqui.
 * `nao-encontrado`: não é deste espaço, não é vídeo ou a coleta não terminou de guardar.
 * `indisponivel`: o Drive não entregou agora.
 */
export async function videoDaEntrada(admin: Admin, workspaceId: string, entradaId: string, opcoes: { faixa?: string | null; sinal?: AbortSignal } = {}): Promise<Response | 'nao-encontrado' | 'indisponivel'> {
  if (!UUID.test(entradaId)) return 'nao-encontrado'
  const { data, error } = await admin.from('acervo_coleta_entradas').select('id, seq, tipo, mime, nome_arquivo, drive_arquivo_id, status, recebido_em').eq('id', entradaId).eq('workspace_id', workspaceId).maybeSingle()
  if (error || !data) return 'nao-encontrado'
  const entrada = data as unknown as Pick<EntradaDaColeta, 'seq' | 'tipo' | 'mime' | 'nome_arquivo' | 'drive_arquivo_id' | 'status' | 'recebido_em'>
  if (!temVideo(entrada)) return 'nao-encontrado'

  let doDrive: Response
  try {
    doDrive = await comTokenDaColeta(workspaceId, (token) => abrirNoDrive(token, entrada.drive_arquivo_id!, { faixa: faixaDeBytes(opcoes.faixa), sinal: opcoes.sinal }))
  } catch (causa) {
    // A pessoa fechou o vídeo antes de ele abrir: não é falha.
    if (!opcoes.sinal?.aborted) log('o vídeo não foi aberto', causa)
    return 'indisponivel'
  }

  const cabecalhos = new Headers({
    'Content-Type': tipoDoVideo(entrada),
    'Content-Disposition': `inline; filename="${nomeDaEntrada({ ...entrada, seq: Number(entrada.seq) }).replace(/[^\w.-]/g, '_')}"`,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  })
  // O intervalo e o tamanho são os que o Google anunciou para estes bytes (o pedido vai sem compressão).
  const intervalo = doDrive.headers.get('content-range')
  if (intervalo) cabecalhos.set('Content-Range', intervalo)
  // O pedaço pedido não existe (fica além do fim do arquivo): o navegador pede outro.
  if (doDrive.status === 416) return new Response(null, { status: 416, headers: cabecalhos })
  const tamanho = doDrive.headers.get('content-length')
  if (tamanho && !doDrive.headers.get('content-encoding')) cabecalhos.set('Content-Length', tamanho)
  return new Response(doDrive.body, { status: doDrive.status === 206 ? 206 : 200, headers: cabecalhos })
}
