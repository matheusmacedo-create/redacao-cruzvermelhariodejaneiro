import type { MensagemRecebida } from './regras'
import {
  ARQUIVOS_POR_DIA, TENTATIVAS, TEXTO_ANOTADO, esperaDaTentativa, extensaoDaMidia, linhaDaPlanilha, motivoCurto, nomeDoArquivoDaColeta, respostasDoLote,
  telefoneNoLog, tipoNaMeta, type ConfigDaColeta, type EntradaNaPlanilha, type Saida,
} from './coleta-regras'

/**
 * O caminho de uma mídia na coleta do Acervo 2026 (docs/acervo-2026-whatsapp.md), sem saber de onde
 * vêm o banco, a Kapso e o Google: tudo isso entra pelas `Portas`. Em produção, lib/whatsapp/coleta.ts
 * liga o Supabase, a Kapso, o Drive e a planilha; scripts/conferir-coleta.ts liga portas de mentira e
 * simula as conversas (1 foto, 30 fotos, webhook repetido, o toque no botão…).
 *
 *  1. receber        registra a mensagem (o message_id repetido para aqui), põe no lote aberto do
 *                    número, baixa e sobe o arquivo na hora (3 tentativas) e escreve a linha na planilha.
 *                    Falhou tudo: a linha sai com status "erro". Nunca some em silêncio.
 *  2. fecharDepois   espera a janela e, se nenhuma mídia nova chegou, fecha o lote e manda UMA resposta.
 *                    Quem fecha é quem trouxe a última mídia: o banco garante que é um só.
 *  3. responderBotao anota "é de 2026?" no lote mais recente sem resposta e agradece.
 */

export type NovaEntrada = {
  messageId: string; numero: string; nomePerfil: string | null; tipo: 'image' | 'video' | 'document'; mime: string | null; tamanho: number | null
  legenda: string | null; encaminhada: 'sim' | 'muitas_vezes' | null; midiaId: string | null; recebidoEm: Date
}
export type Conclusao = {
  status: 'ok' | 'erro'; erro: string | null; nomeArquivo: string | null; driveId: string | null; link: string | null; tamanho: number | null; naPlanilha: boolean; tentativas: number
}
export type CorpoDaMidia = { ok: true; corpo: ReadableStream<Uint8Array>; mime: string | null; tamanho: number | null } | { ok: false; erro: string }

export type Portas = {
  agora(): Date
  dormir(ms: number): Promise<void>
  log(mensagem: string, dados?: Record<string, unknown>): void
  /** Registra a mensagem. null: o message_id já existia (entrega repetida do webhook). */
  criarEntrada(e: NovaEntrada): Promise<{ id: string; seq: number } | null>
  /** Quantos arquivos este número mandou nas últimas 24 h (sem contar o que acabou de entrar). */
  arquivosNoDia(numero: string, menosEsta: string): Promise<number>
  /** Põe a entrada no lote aberto do número (ou abre um) e marca a entrada como a última dele. Devolve o lote. */
  anexarAoLote(numero: string, entradaId: string, seq: number): Promise<string>
  concluirEntrada(id: string, c: Conclusao): Promise<void>
  /** Fecha o lote SE ele está aberto e `seq` ainda é a última mídia. true: fechou agora, e a resposta é de quem chamou. */
  fecharLote(loteId: string, seq: number): Promise<boolean>
  resumoDoLote(numero: string, loteId: string): Promise<{ arquivos: number; primeiro: boolean; jaRespondeu: boolean }>
  marcarPergunta(loteId: string): Promise<void>
  /** O lote mais recente do número que levou a pergunta e ainda não tem resposta, com as mensagens dele. */
  loteSemResposta(numero: string): Promise<{ id: string; mensagens: string[] } | null>
  gravarResposta(loteId: string, resposta: 'sim' | 'nao'): Promise<void>
  abrirMidia(midiaId: string | null, reserva: string | null): Promise<CorpoDaMidia>
  subirAoDrive(p: { nome: string; mime: string; descricao: string }, corpo: ReadableStream<Uint8Array>): Promise<{ id: string; link: string; tamanho: number }>
  acrescentarNaPlanilha(linha: string[]): Promise<void>
  marcarAnoNaPlanilha(mensagens: string[], resposta: 'sim' | 'nao'): Promise<void>
  enviar(numero: string, saida: Saida): Promise<void>
}

export const TEXTO_NAO_GUARDOU = 'Não consegui guardar os arquivos agora. 😕 Pode enviar de novo daqui a pouco?'

/** Estas falhas não melhoram tentando de novo. */
const SEM_NOVA_TENTATIVA = /grande demais|sem arquivo|vazio/i

/** Baixa e sobe, com as tentativas. O corpo passa em fluxo: nunca fica inteiro na memória. */
export async function guardarArquivo(portas: Portas, p: { midiaId: string | null; reserva: string | null; nome: (mime: string | null) => string; mime: string | null; descricao: string }): Promise<{ ok: true; nome: string; id: string; link: string; tamanho: number; tentativas: number } | { ok: false; erro: string; tentativas: number }> {
  let erro = 'erro'
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    if (tentativa > 1) await portas.dormir(esperaDaTentativa(tentativa - 1))
    try {
      const midia = await portas.abrirMidia(p.midiaId, p.reserva)
      if (!midia.ok) throw new Error(midia.erro)
      const mime = p.mime && p.mime !== 'application/octet-stream' ? p.mime : midia.mime ?? p.mime ?? 'application/octet-stream'
      const nome = p.nome(mime)
      const arquivo = await portas.subirAoDrive({ nome, mime, descricao: p.descricao }, midia.corpo)
      return { ok: true, nome, id: arquivo.id, link: arquivo.link, tamanho: arquivo.tamanho, tentativas: tentativa }
    } catch (causa) {
      erro = motivoCurto(causa)
      if (SEM_NOVA_TENTATIVA.test(erro)) return { ok: false, erro, tentativas: tentativa }
    }
  }
  return { ok: false, erro, tentativas: TENTATIVAS }
}

/** A linha vai para a planilha com as mesmas tentativas. false: não entrou (a rotina tenta de novo). */
export async function escreverNaPlanilha(portas: Portas, entrada: EntradaNaPlanilha): Promise<boolean> {
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    if (tentativa > 1) await portas.dormir(esperaDaTentativa(tentativa - 1))
    try {
      await portas.acrescentarNaPlanilha(linhaDaPlanilha(entrada))
      return true
    } catch (causa) {
      portas.log('coleta: a linha não entrou na planilha', { tentativa, motivo: motivoCurto(causa) })
    }
  }
  return false
}

/**
 * Uma mensagem com foto ou vídeo. Devolve o lote e a sequência (para fecharDepois), ou null quando a
 * entrega é repetida ou a mensagem não tem como ser registrada.
 */
export async function receber(portas: Portas, m: MensagemRecebida): Promise<{ loteId: string; seq: number } | null> {
  if (!m.id || !m.numero || !m.midia) return null
  const numero = m.numero
  const categoria = m.midia.categoria === 'video' ? 'video' : 'foto'
  const recebidoEm = portas.agora()
  const nova: NovaEntrada = {
    messageId: m.id, numero, nomePerfil: m.nome, tipo: tipoNaMeta(m), mime: m.midia.mime || null, tamanho: m.midia.tamanho,
    legenda: m.texto.trim() || null, encaminhada: m.encaminhada ?? null, midiaId: m.midia.arquivo ?? null, recebidoEm,
  }
  const entrada = await portas.criarEntrada(nova)
  if (!entrada) return null
  const loteId = await portas.anexarAoLote(numero, entrada.id, entrada.seq)

  const noDia = await portas.arquivosNoDia(numero, entrada.id)
  const guardado = noDia >= ARQUIVOS_POR_DIA
    ? { ok: false as const, erro: `Passou do limite de ${ARQUIVOS_POR_DIA} arquivos por dia deste número: o arquivo não foi baixado.`, tentativas: 0 }
    : await guardarArquivo(portas, {
      midiaId: nova.midiaId, reserva: m.midia.endereco ?? null, mime: nova.mime,
      nome: (mime) => nomeDoArquivoDaColeta({ recebidoEm, telefone: numero, seq: entrada.seq, extensao: extensaoDaMidia(mime, m.midia?.nome ?? null, categoria) }),
      descricao: `Coleta do Acervo 2026 pelo WhatsApp. Mensagem ${m.id}.${nova.legenda ? ` Legenda: ${nova.legenda}` : ''}`,
    })
  portas.log(guardado.ok ? 'coleta: arquivo guardado' : 'coleta: arquivo NÃO guardado', {
    de: telefoneNoLog(numero), tipo: nova.tipo, mime: nova.mime, tamanho: guardado.ok ? guardado.tamanho : nova.tamanho, ...(guardado.ok ? {} : { motivo: guardado.erro }),
  })

  const naPlanilha = await escreverNaPlanilha(portas, {
    messageId: nova.messageId, recebidoEm, telefone: numero, nomePerfil: nova.nomePerfil, tipo: nova.tipo, mime: nova.mime,
    tamanho: guardado.ok ? guardado.tamanho : nova.tamanho, legenda: nova.legenda, encaminhada: nova.encaminhada,
    driveId: guardado.ok ? guardado.id : null, link: guardado.ok ? guardado.link : null, loteId, eh2026: null,
    status: guardado.ok ? 'ok' : 'erro', erro: guardado.ok ? null : guardado.erro,
  })
  await portas.concluirEntrada(entrada.id, {
    status: guardado.ok ? 'ok' : 'erro', erro: guardado.ok ? null : guardado.erro, nomeArquivo: guardado.ok ? guardado.nome : null,
    driveId: guardado.ok ? guardado.id : null, link: guardado.ok ? guardado.link : null, tamanho: guardado.ok ? guardado.tamanho : nova.tamanho,
    naPlanilha, tentativas: guardado.tentativas,
  })
  return { loteId, seq: entrada.seq }
}

/** Fecha o lote (se ainda é a última mídia) e responde uma vez. `semEspera`: a rotina, que fecha o lote esquecido. */
export async function fecharLoteEResponder(portas: Portas, numero: string, loteId: string, seq: number, opcoes: { responder?: boolean } = {}): Promise<boolean> {
  if (!await portas.fecharLote(loteId, seq)) return false
  if (opcoes.responder === false) return true
  const resumo = await portas.resumoDoLote(numero, loteId)
  if (resumo.arquivos === 0) {
    await portas.enviar(numero, { texto: TEXTO_NAO_GUARDOU })
    return true
  }
  const { saidas, perguntou } = respostasDoLote(resumo)
  // A pergunta fica marcada antes de sair: o toque que vier em seguida já acha o lote.
  if (perguntou) await portas.marcarPergunta(loteId)
  for (const saida of saidas) await portas.enviar(numero, saida)
  return true
}

export async function fecharDepois(portas: Portas, config: Pick<ConfigDaColeta, 'janelaSeg'>, numero: string, loteId: string, seq: number): Promise<boolean> {
  await portas.dormir(config.janelaSeg * 1000)
  return fecharLoteEResponder(portas, numero, loteId, seq)
}

/** O toque em "Sim, são de 2026" ou "Não, são antigas". */
export async function responderBotao(portas: Portas, numero: string, resposta: 'sim' | 'nao'): Promise<void> {
  const lote = await portas.loteSemResposta(numero)
  if (lote) {
    await portas.gravarResposta(lote.id, resposta)
    // A planilha é o espelho: se falhar agora, a rotina repete a marcação a partir do banco.
    await portas.marcarAnoNaPlanilha(lote.mensagens, resposta).catch((causa) => portas.log('coleta: a resposta não entrou na planilha', { motivo: motivoCurto(causa) }))
  }
  await portas.enviar(numero, { texto: TEXTO_ANOTADO })
}
