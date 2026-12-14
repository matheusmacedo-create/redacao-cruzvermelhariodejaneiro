import { caracteres, cortar, nomeSeguro, type Colecao } from '@/lib/acervo/regras'
import { nomeDaChave } from './regras'

/**
 * Do envio da equipe para o acervo (docs/envio-de-acoes.md §10) — as regras, sem banco.
 *
 * As fotos e os vídeos de um envio ganham ficha no acervo de uma vez: o que a pessoa já contou
 * (título, data, local, quem mandou) preenche a ficha, e quem cataloga só confere. O que é de cada
 * foto (o texto alternativo) fica para a ficha do item, na tela Acervo.
 *
 * O arquivo é COPIADO para a caixa de entrada do acervo: o original continua no envio, porque o
 * álbum do evento e a tela do envio leem de lá, e "Guardar na coleção" e "Excluir a ficha" apagam o
 * arquivo da entrada.
 *
 * A ficha nasce com o MESMO id do arquivo do envio (envio_arquivos.id = acervo_itens.id). É o que
 * diz, sem coluna nova, quais arquivos já estão no acervo, e o que impede a ficha repetida quando
 * duas pessoas mandam ao mesmo tempo (a chave primária recusa a segunda).
 */

/** O que a pessoa confere uma vez e vale para todos os arquivos do lote. */
export type LoteParaOAcervo = {
  titulo: string; descricao: string; data: string; local: string; autoria: string; credito: string; palavrasChave: string
}

export type EnvioParaOAcervo = { titulo: string; relato: string | null; data_da_acao: string | null; local: string | null; nome: string }

/** No máximo de arquivos por rodada (a tela manda um de cada vez). */
export const ARQUIVOS_POR_LOTE = 100

/** Só foto e vídeo vão para o acervo por aqui: áudio e documento do envio são material de apuração. */
export function colecaoDaCategoria(categoria: string): Colecao | null {
  return categoria === 'foto' ? 'fotos' : categoria === 'video' ? 'videos' : null
}

/** A ficha que a tela mostra já preenchida, a partir do envio. */
export function loteInicial(envio: EnvioParaOAcervo): LoteParaOAcervo {
  const nome = envio.nome.trim().replace(/\s+/g, ' ')
  return {
    titulo: cortar(envio.titulo.trim().replace(/\s+/g, ' '), 140),
    descricao: cortar((envio.relato ?? '').trim(), 5000),
    data: /^\d{4}-\d{2}-\d{2}/.test(envio.data_da_acao ?? '') ? envio.data_da_acao!.slice(0, 10) : '',
    local: cortar((envio.local ?? '').trim().replace(/\s+/g, ' '), 200),
    autoria: cortar(nome, 200),
    // O crédito vai a público: o nome da filial por extenso.
    credito: cortar(nome ? `${nome}/Cruz Vermelha Brasileira Rio de Janeiro` : 'Cruz Vermelha Brasileira Rio de Janeiro', 200),
    palavrasChave: '',
  }
}

/**
 * O título de cada item: o do lote e, com mais de um arquivo no envio, o número dele
 * ("Ação na Central — foto 3"). O número é a posição do arquivo no envio, então não muda se o
 * resto for mandado depois. O título cabe nos 160 caracteres da ficha.
 */
export function tituloDoItemDoEnvio(titulo: string, categoria: string, posicao: number, total: number): string {
  const base = titulo.trim().replace(/\s+/g, ' ')
  // Sem título, o número sozinho ("— foto 1") não é título: a ficha recusa.
  if (!base || total <= 1) return cortar(base, 160)
  const sufixo = ` — ${categoria === 'video' ? 'vídeo' : 'foto'} ${posicao}`
  return `${cortar(base, 160 - caracteres(sufixo)).trim()}${sufixo}`
}

/** Os campos como lerItem (lib/acervo/regras.ts) espera, para um arquivo do lote. */
export function fichaDoArquivo(lote: LoteParaOAcervo, p: { colecao: Colecao; categoria: string; posicao: number; total: number }): Record<string, unknown> {
  return {
    colecao: p.colecao,
    titulo: tituloDoItemDoEnvio(String(lote.titulo ?? ''), p.categoria, p.posicao, p.total),
    descricao: String(lote.descricao ?? ''),
    data_item: String(lote.data ?? ''),
    data_precisao: 'dia',
    local: String(lote.local ?? ''),
    autoria: String(lote.autoria ?? ''),
    credito: String(lote.credito ?? ''),
    direitos: 'todos_reservados',
    palavras_chave: String(lote.palavrasChave ?? ''),
  }
}

/** Onde a cópia fica na caixa de entrada do acervo: entrada/redacao/AAAA-MM/<8 do id>-<nome>. */
export function chaveDaCopiaNoAcervo(arquivoId: string, chaveNoEnvio: string, mes: string): { chave: string; nome: string } {
  const nome = nomeSeguro(nomeDaChave(chaveNoEnvio))
  return { chave: `entrada/redacao/${mes}/${arquivoId.slice(0, 8)}-${nome}`, nome }
}

// ------------------------------------------------------------------ da Biblioteca

/**
 * As fotos da Biblioteca também vão para o acervo com a ficha em lote (app/actions/arquivos.ts,
 * mandarDaBibliotecaAoAcervo). A Biblioteca não tem título, data nem local: quem cataloga escreve uma
 * vez para as fotos marcadas da mesma ação. Só vai o que tem o uso de imagem autorizado, e a ficha
 * nasce com o id do arquivo da Biblioteca (files.id = acervo_itens.id), pela mesma razão do envio.
 * O arquivo passa pela memória do servidor: por isso o teto.
 */
export const TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO = 60 * 1024 * 1024

export function loteDaBiblioteca(): LoteParaOAcervo {
  return { titulo: '', descricao: '', data: '', local: '', autoria: '', credito: 'Cruz Vermelha Brasileira Rio de Janeiro', palavrasChave: '' }
}

/** Onde a cópia fica na caixa de entrada do acervo: entrada/biblioteca/AAAA-MM/<id>-<nome>. O id vai inteiro: dois arquivos nunca disputam a mesma chave. */
export function chaveDaBibliotecaNoAcervo(arquivoId: string, nomeNaBiblioteca: string, mes: string): { chave: string; nome: string } {
  const nome = nomeSeguro(nomeNaBiblioteca)
  return { chave: `entrada/biblioteca/${mes}/${arquivoId}-${nome}`, nome }
}

/** Por que este arquivo da Biblioteca não vai para o acervo por aqui; null = vai. */
export function impedimentoDaBiblioteca(a: { tipo: string; autorizacao: string | null; tamanho: number }): string | null {
  if (!colecaoDaCategoria(a.tipo)) return 'Só fotos e vídeos vão para o acervo por aqui.'
  if (a.autorizacao !== 'authorized') return 'O uso de imagem ainda não foi autorizado. Autorize na Biblioteca antes de mandar para o acervo.'
  if (a.tamanho > TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO) return 'O arquivo é grande demais para ir por aqui: envie pela tela Acervo.'
  return null
}

/** "3 fotos e 1 vídeo foram para o acervo." */
export function resumoDoLote(fotos: number, videos: number): string {
  const partes = [fotos ? `${fotos} foto${fotos > 1 ? 's' : ''}` : '', videos ? `${videos} vídeo${videos > 1 ? 's' : ''}` : ''].filter(Boolean)
  if (!partes.length) return 'Nada novo foi para o acervo.'
  return `${partes.join(' e ')} ${fotos + videos > 1 ? 'foram' : 'foi'} para o acervo.`
}
