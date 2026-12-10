/**
 * As abas da tela /captacao. Moram aqui, e não em components/app/captacao/painel.tsx, porque a página (no servidor)
 * confere o `?aba=` com esta lista: valor exportado por arquivo 'use client' chega ao servidor como referência, não
 * como lista, e `ABAS_VALIDAS.includes` derrubava a tela a cada salvar feito fora do Resumo (10/12/2026).
 */
export type Aba = 'resumo' | 'estabelecimentos' | 'leituras' | 'contato' | 'apoiadores' | 'entregas' | 'cronograma' | 'dinheiro' | 'pedidos' | 'metas'
export const ABAS_VALIDAS: Aba[] = ['resumo', 'estabelecimentos', 'leituras', 'contato', 'apoiadores', 'entregas', 'cronograma', 'dinheiro', 'pedidos', 'metas']
export const ehAba = (v: unknown): v is Aba => typeof v === 'string' && (ABAS_VALIDAS as string[]).includes(v)
