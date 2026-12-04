import 'server-only'

import type { createAdminClient } from '@/lib/supabase/admin'
import { ehSituacaoDoEstabelecimento, type EstabelecimentoNoBanco } from './estabelecimentos'
import type { SlugDaCampanha } from './regras'

type Cliente = ReturnType<typeof createAdminClient>
type Linha = Record<string, unknown>
const cadeia = (v: unknown) => (typeof v === 'string' ? v : '')
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export const estabelecimentoDaLinha = (l: Linha): EstabelecimentoNoBanco | null => (ehSituacaoDoEstabelecimento(l.situacao) ? {
  id: l.id as string, codigo: cadeia(l.codigo), nome: cadeia(l.nome), cnpj: cadeia(l.cnpj), responsavel: cadeia(l.responsavel), email: cadeia(l.email),
  telefone: cadeia(l.telefone), endereco: cadeia(l.endereco), bairro: cadeia(l.bairro), cidade: cadeia(l.cidade), uf: cadeia(l.uf), cep: (l.cep as string | null) ?? null,
  no_mapa: l.no_mapa === true, lat: numero(l.lat), lng: numero(l.lng), situacao: l.situacao, acessos: Number(l.acessos) || 0, criadoEm: cadeia(l.created_at),
} : null)

const PAGINA = 1000

/**
 * Todos os estabelecimentos da campanha, do mais novo ao mais antigo. Lê em
 * páginas de mil (o teto do PostgREST, ARQUITETURA §10.8): a campanha é
 * estadual e pode passar disso.
 */
export async function lerEstabelecimentos(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha): Promise<EstabelecimentoNoBanco[]> {
  const todos: EstabelecimentoNoBanco[] = []
  for (let de = 0; de < 20 * PAGINA; de += PAGINA) {
    const { data, error } = await cliente.from('captacao_estabelecimentos').select('*').eq('workspace_id', workspaceId).eq('campanha', slug)
      .order('created_at', { ascending: false }).order('id').range(de, de + PAGINA - 1)
    if (error) throw new Error(`Não foi possível ler os estabelecimentos: ${error.message}`)
    const linhas = (data ?? []) as Linha[]
    for (const l of linhas) { const e = estabelecimentoDaLinha(l); if (e) todos.push(e) }
    if (linhas.length < PAGINA) break
  }
  return todos
}
