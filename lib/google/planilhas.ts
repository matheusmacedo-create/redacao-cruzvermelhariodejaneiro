import 'server-only'
import { apiDoGoogle } from './api'
import { ErroDoGoogle } from './conta-de-servico'

/**
 * O mínimo do Google Planilhas (Sheets API v4) para a planilha de controle da coleta do Acervo 2026
 * (lib/whatsapp/coleta.ts), com o token da conta de serviço: ler um intervalo, acrescentar uma linha
 * e atualizar células. Os valores vão como texto (valueInputOption=RAW): nada vira fórmula.
 * Lança ErroDoGoogle.
 */

const BASE = 'https://sheets.googleapis.com/v4/spreadsheets'

async function pedir(token: string, url: string, init: { method?: string; body?: unknown } = {}): Promise<Record<string, unknown>> {
  const r = await fetch(apiDoGoogle(url), {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    cache: 'no-store', signal: AbortSignal.timeout(20_000),
  })
  const dados = await r.json().catch(() => ({})) as Record<string, unknown> & { error?: { message?: string } }
  if (r.ok) return dados
  if (r.status === 404) throw new ErroDoGoogle('A planilha de controle não foi encontrada: confira o id e se a conta de serviço é Editor da planilha.', 404)
  if (r.status === 403 && /has not been used|is disabled|SERVICE_DISABLED/i.test(JSON.stringify(dados.error ?? ''))) throw new ErroDoGoogle('A API do Google Planilhas não está ativada no projeto do Google Cloud usado pelo Palácio.', 403)
  if (r.status === 403) throw new ErroDoGoogle('O Google recusou o acesso à planilha: a conta de serviço precisa ser Editor, e a API do Google Planilhas tem de estar ativada.', 403)
  if (r.status === 400 && /Unable to parse range/i.test(dados.error?.message ?? '')) throw new ErroDoGoogle('A planilha de controle não tem a aba "entradas".', 400)
  throw new ErroDoGoogle(`O Google Planilhas recusou o pedido (${r.status}).`, r.status)
}

const intervalo = (planilhaId: string, a1: string) => `${BASE}/${encodeURIComponent(planilhaId)}/values/${encodeURIComponent(a1)}`

/** Cria uma planilha nova, com uma aba só (e o cabeçalho na primeira linha, congelada), e devolve o id e o link. Nasce privada, no Drive de quem é o token. */
export async function criarPlanilha(token: string, titulo: string, aba: string, cabecalho: readonly string[] = []): Promise<{ id: string; link: string }> {
  const d = await pedir(token, BASE, { method: 'POST', body: { properties: { title: titulo, locale: 'pt_BR', timeZone: 'America/Sao_Paulo' }, sheets: [{
    properties: { title: aba, gridProperties: { frozenRowCount: cabecalho.length ? 1 : 0 } },
    ...(cabecalho.length ? { data: [{ startRow: 0, startColumn: 0, rowData: [{ values: cabecalho.map((c) => ({ userEnteredValue: { stringValue: c } })) }] }] } : {}),
  }] } })
  const id = typeof d.spreadsheetId === 'string' ? d.spreadsheetId : ''
  if (!id) throw new ErroDoGoogle('O Google Planilhas não devolveu a planilha criada.')
  return { id, link: typeof d.spreadsheetUrl === 'string' ? d.spreadsheetUrl : `https://docs.google.com/spreadsheets/d/${id}/edit` }
}

/** Os valores de um intervalo ("entradas!A:A"), linha a linha. */
export async function lerIntervalo(token: string, planilhaId: string, a1: string): Promise<string[][]> {
  const d = await pedir(token, `${intervalo(planilhaId, a1)}?majorDimension=ROWS`)
  return Array.isArray(d.values) ? (d.values as unknown[][]).map((l) => l.map((c) => String(c ?? ''))) : []
}

/** Acrescenta uma linha no fim da aba e devolve o intervalo gravado ("entradas!A12:O12"). */
export async function acrescentarLinha(token: string, planilhaId: string, aba: string, valores: string[]): Promise<string | null> {
  const d = await pedir(token, `${intervalo(planilhaId, `${aba}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { method: 'POST', body: { values: [valores] } })
  const atualizacoes = d.updates as { updatedRange?: string } | undefined
  return atualizacoes?.updatedRange ?? null
}

/** Grava vários intervalos de uma vez (até 500 por chamada). */
export async function atualizarIntervalos(token: string, planilhaId: string, dados: { intervalo: string; valores: string[][] }[]): Promise<void> {
  for (let i = 0; i < dados.length; i += 500) {
    await pedir(token, `${BASE}/${encodeURIComponent(planilhaId)}/values:batchUpdate`, {
      method: 'POST', body: { valueInputOption: 'RAW', data: dados.slice(i, i + 500).map((d) => ({ range: d.intervalo, values: d.valores })) },
    })
  }
}
