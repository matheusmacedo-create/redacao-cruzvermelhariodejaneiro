/**
 * O que a regeração das matérias precisa decidir sem tocar em servidor nenhum (29/11/2026).
 *
 * "Regerar as páginas das matérias" levava perto de 25 minutos para 107 matérias: cada uma reenviava por FTP todas as
 * fotos (quatro arquivos por foto) além da página, um arquivo de cada vez e numa conexão só. Mas quase toda regeração
 * é por causa do MOLDE (cabeçalho, rodapé, um bloco novo): as fotos que saem do processamento são byte a byte as que
 * já estão no servidor. Daqui saem as duas decisões que encurtam o trabalho:
 *
 *  - `oQueSobe`: da remessa de uma matéria, só sobe o que mudou. A página sobe sempre; foto, vídeo e áudio com o
 *    mesmo nome e o mesmo tamanho do que está na pasta ficam como estão. A comparação é com os bytes recém-gerados,
 *    então mudar o processamento das fotos (qualidade, larguras) muda o tamanho e tudo sobe de novo, sozinho;
 *  - `filaEmOrdem`: várias mãos (uma por conexão) trabalham a mesma fila, sempre pegando o próximo item. O que foi
 *    começado é sempre um PREFIXO da fila: é isso que deixa a rodada devolver "continue depois da matéria tal" sem
 *    pular nem repetir nenhuma.
 *
 * Puro de propósito: `npx tsx scripts/conferir-regeracao.ts` confere.
 */

export type ArquivoDaRemessa = { nome: string; bytes: Buffer }

/**
 * Separa o que sobe do que fica. `noServidor` é o nome e o tamanho de cada arquivo que já está na pasta; nulo quando
 * não deu para listar — na dúvida, sobe tudo.
 */
export function oQueSobe<A extends ArquivoDaRemessa>(arquivos: A[], noServidor: Map<string, number> | null): { sobem: A[]; ficam: number } {
  if (!noServidor) return { sobem: [...arquivos], ficam: 0 }
  const sobem = arquivos.filter((a) => /\.html?$/i.test(a.nome) || noServidor.get(a.nome) !== a.bytes.length)
  return { sobem, ficam: arquivos.length - sobem.length }
}

/**
 * Trabalha a fila em ordem com várias mãos ao mesmo tempo e devolve quantos itens foram COMEÇADOS (os primeiros
 * tantos da fila; todos os começados terminaram quando a promessa resolve).
 *
 * `podeComecar` é perguntado antes de cada item; o primeiro "não" encerra a fila para todas as mãos (acabou o tempo
 * da rodada). `trabalhar` não deve lançar: devolve `false` quando a mão não serve mais (a conexão dela caiu) — as
 * outras seguem, e sem mão nenhuma o resto fica para a próxima rodada.
 */
export async function filaEmOrdem<T, M>(
  itens: T[],
  maos: M[],
  podeComecar: (item: T, indice: number) => boolean,
  trabalhar: (item: T, mao: M, indice: number) => Promise<boolean>,
): Promise<number> {
  let proximo = 0
  let encerrada = false
  await Promise.all(maos.map(async (mao) => {
    while (!encerrada && proximo < itens.length) {
      if (!podeComecar(itens[proximo], proximo)) { encerrada = true; return }
      const indice = proximo++
      if (!(await trabalhar(itens[indice], mao, indice))) return
    }
  }))
  return proximo
}
