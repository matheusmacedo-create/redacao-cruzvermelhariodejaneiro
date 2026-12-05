import 'server-only'

import { randomBytes } from 'node:crypto'
import type { createAdminClient } from '@/lib/supabase/admin'
import { codigoDeBytes } from './estabelecimentos'
import type { Aparelho, Peca, PecaLida, VisitaNoBanco } from './qr'
import type { SlugDaCampanha } from './regras'

type Cliente = ReturnType<typeof createAdminClient>
type Linha = Record<string, unknown>

/** Um código que não é de nenhum QR nem de nenhuma casa (a leitura procura nos dois lugares). */
async function sortearCodigo(cliente: Cliente): Promise<string | null> {
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const codigo = codigoDeBytes(randomBytes(24))
    if (!codigo) continue
    const [{ data: casa }, { data: qr }] = await Promise.all([
      cliente.from('captacao_estabelecimentos').select('id').eq('codigo', codigo).maybeSingle(),
      cliente.from('captacao_qrs').select('id').eq('codigo', codigo).maybeSingle(),
    ])
    if (!casa && !qr) return codigo
  }
  return null
}

/**
 * O código do QR de uma peça de uma casa: o que já existe ou um novo, sorteado
 * agora. Cada (casa, peça, exemplar) tem um só; dois pedidos ao mesmo tempo
 * terminam com o mesmo código.
 */
export async function codigoDoQrDaCasa(cliente: Cliente, casa: { id: string; workspaceId: string; campanha: string }, peca: Peca, exemplar: number): Promise<string | null> {
  const ler = async () => {
    const { data } = await cliente.from('captacao_qrs').select('codigo').eq('estabelecimento_id', casa.id).eq('peca', peca).eq('exemplar', exemplar).maybeSingle()
    return (data?.codigo as string | undefined) ?? null
  }
  const existente = await ler()
  if (existente) return existente
  const codigo = await sortearCodigo(cliente)
  if (!codigo) return null
  const { error } = await cliente.from('captacao_qrs').insert({ workspace_id: casa.workspaceId, campanha: casa.campanha, codigo, estabelecimento_id: casa.id, peca, exemplar })
  if (!error) return codigo
  if (error.code === '23505') return ler()
  console.error('[captacao] QR da peça não criado:', error.message)
  return null
}

/** Um QR de lote: peças impressas por um parceiro para casas que ainda não se cadastraram. */
export async function criarQrDeLote(cliente: Cliente, p: { workspaceId: string; campanha: SlugDaCampanha; peca: Peca; lote: string }): Promise<{ codigo: string } | { erro: string }> {
  const codigo = await sortearCodigo(cliente)
  if (!codigo) return { erro: 'código do QR não sorteado' }
  const { error } = await cliente.from('captacao_qrs').insert({ workspace_id: p.workspaceId, campanha: p.campanha, codigo, peca: p.peca, lote: p.lote })
  return error ? { erro: error.message } : { codigo }
}

export type QrNoBanco = {
  id: string; codigo: string; estabelecimentoId: string | null; peca: Peca; exemplar: number; lote: string | null
  leituras: number; primeiraLeituraEm: string | null; ultimaLeituraEm: string | null; criadoEm: string
}

const PAGINA = 1000

/** Todos os QRs únicos da campanha (das casas e dos lotes), em páginas de mil (ARQUITETURA §10.8). */
export async function lerQrs(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha): Promise<QrNoBanco[]> {
  const todos: QrNoBanco[] = []
  for (let de = 0; de < 30 * PAGINA; de += PAGINA) {
    const { data, error } = await cliente.from('captacao_qrs').select('id,codigo,estabelecimento_id,peca,exemplar,lote,leituras,primeira_leitura_em,ultima_leitura_em,created_at')
      .eq('workspace_id', workspaceId).eq('campanha', slug).eq('situacao', 'ativo').order('created_at', { ascending: false }).order('id').range(de, de + PAGINA - 1)
    if (error) throw new Error(`Não foi possível ler os QRs: ${error.message}`)
    const linhas = (data ?? []) as Linha[]
    for (const l of linhas) {
      todos.push({
        id: l.id as string, codigo: l.codigo as string, estabelecimentoId: (l.estabelecimento_id as string | null) ?? null, peca: l.peca as Peca, exemplar: Number(l.exemplar) || 1,
        lote: (l.lote as string | null) ?? null, leituras: Number(l.leituras) || 0, primeiraLeituraEm: (l.primeira_leitura_em as string | null) ?? null,
        ultimaLeituraEm: (l.ultima_leitura_em as string | null) ?? null, criadoEm: l.created_at as string,
      })
    }
    if (linhas.length < PAGINA) break
  }
  return todos
}

/** O teto de visitas que a tela lê de uma vez. Passou disso, a tela avisa que o resumo é das mais recentes. */
export const TETO_DE_VISITAS = 20 * PAGINA

/** As leituras desde `desde`, da mais nova para a mais antiga, até o teto. */
export async function lerVisitas(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha, desde: string): Promise<VisitaNoBanco[]> {
  const todas: VisitaNoBanco[] = []
  for (let de = 0; de < TETO_DE_VISITAS; de += PAGINA) {
    const { data, error } = await cliente.from('captacao_visitas').select('estabelecimento_id,qr_id,peca,aparelho,lida_em,guia_em,curso_em,doacao_em,compartilhou_em,cadastro_em')
      .eq('workspace_id', workspaceId).eq('campanha', slug).gte('lida_em', desde).order('lida_em', { ascending: false }).order('id').range(de, de + PAGINA - 1)
    if (error) throw new Error(`Não foi possível ler as leituras: ${error.message}`)
    const linhas = (data ?? []) as Linha[]
    for (const l of linhas) {
      todas.push({
        estabelecimentoId: (l.estabelecimento_id as string | null) ?? null, qrId: (l.qr_id as string | null) ?? null, peca: l.peca as PecaLida, aparelho: l.aparelho as Aparelho, lidaEm: l.lida_em as string,
        guiaEm: (l.guia_em as string | null) ?? null, cursoEm: (l.curso_em as string | null) ?? null, doacaoEm: (l.doacao_em as string | null) ?? null,
        compartilhouEm: (l.compartilhou_em as string | null) ?? null, cadastroEm: (l.cadastro_em as string | null) ?? null,
      })
    }
    if (linhas.length < PAGINA) break
  }
  return todas
}
