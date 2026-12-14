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
  /** Quem cataloga marcou a caixa da confirmação (CONFIRMACAO_DE_REGISTRO_REAL). Nasce falso: sem ela, nada vai. */
  registroReal: boolean
}

// ------------------------------------------------------------------ só registro real

/**
 * O acervo só guarda registros REAIS da filial e dos eventos dela (decisão do responsável, 14/12/2026).
 * Ilustração de matéria e imagem gerada por IA não entram, por nenhum dos três caminhos (envio da
 * equipe, Biblioteca, triagem da coleta). São duas travas:
 *
 *  1. quem cataloga marca a caixa abaixo antes de mandar, e as três actions recusam o lote sem ela;
 *  2. na Biblioteca, onde as ilustrações moram, a etiqueta do arquivo já barra antes (ehIlustracaoOuIA).
 */
export const CONFIRMACAO_DE_REGISTRO_REAL = 'Confirmo que são registros reais da Cruz Vermelha Brasileira Rio de Janeiro (não são ilustrações nem imagens geradas por IA)'

/** O que a action responde a um lote sem a confirmação. */
export const FALTA_CONFIRMAR_REGISTRO_REAL = 'Marque a confirmação de que são registros reais da Cruz Vermelha Brasileira Rio de Janeiro: ilustração e imagem gerada por IA não entram no acervo.'

/** O servidor confere de novo, e só `true` de verdade vale: a tela pode ser antiga, e o pedido pode não vir dela. */
export function confirmouRegistroReal(lote: { registroReal?: unknown } | null | undefined): boolean {
  return lote?.registroReal === true
}

/**
 * As etiquetas que a Biblioteca põe no que foi feito para uma matéria, um post ou um conteúdo, e no
 * que veio de fora: a arte gerada por IA ('ia:…', lib/ia/etiqueta.ts), a foto subida de dentro da
 * matéria ou do post ('materia', 'redes', 'conteudo'), o pacote importado ('importado') e a capa
 * trazida pelo Cérebro ('cerebro', 'referencia-de-terceiro'). 'artigo-seo' fica na lista para o que
 * já foi etiquetado assim. Nada disso é registro da filial.
 *
 * A trava erra para o lado seguro: a foto REAL que alguém subiu de dentro de uma matéria também leva
 * 'materia' e fica de fora por aqui. Ela entra pela tela Acervo, com o arquivo original.
 */
const ETIQUETAS_DE_ILUSTRACAO = ['materia', 'artigo-seo', 'redes', 'conteudo', 'importado', 'cerebro', 'referencia-de-terceiro']

/** A etiqueta diz que o arquivo é ilustração de matéria ou imagem gerada por IA. */
export function ehIlustracaoOuIA(tags: readonly unknown[] | null | undefined): boolean {
  if (!Array.isArray(tags)) return false
  return tags.some((t) => {
    const etiqueta = String(t ?? '').trim().toLowerCase()
    return etiqueta.startsWith('ia:') || ETIQUETAS_DE_ILUSTRACAO.includes(etiqueta)
  })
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
    registroReal: false,
  }
}

/** Os campos da ficha do lote que a pessoa escreve. A confirmação de registro real não é um deles. */
export const CAMPOS_DO_LOTE = ['titulo', 'descricao', 'data', 'local', 'autoria', 'credito', 'palavrasChave'] as const
export type CampoDoLote = (typeof CAMPOS_DO_LOTE)[number]

/** O que a pessoa escreveu no painel, campo a campo. Campo que não está aqui: ela não mexeu nele. */
export type EscritoNoLote = Partial<Record<CampoDoLote, string>>

/**
 * O que fica escrito depois de a pessoa mexer num campo do painel. O texto diferente da sugestão de
 * agora fica guardado, mesmo vazio. O texto IGUAL à sugestão de agora (ela digitou um espaço e apagou,
 * trocou a data e voltou) tira o campo do que foi escrito: ele volta a acompanhar a sugestão. Sem isso,
 * um toque que não mudou nada prenderia no campo a legenda, a data ou a palavra-chave dos arquivos
 * daquela hora, e elas iriam para a ficha de outros arquivos.
 */
export function escreverNoLote(escrito: EscritoNoLote, campo: CampoDoLote, texto: string, sugestao: LoteParaOAcervo): EscritoNoLote {
  const novo: EscritoNoLote = { ...escrito }
  if (texto === sugestao[campo]) delete novo[campo]
  else novo[campo] = texto
  return novo
}

/**
 * A ficha que o painel mostra e manda: a sugestão de agora, com o que a pessoa escreveu por cima.
 * O campo em que ela não mexeu acompanha a sugestão (na triagem da coleta ela muda com os arquivos
 * marcados). O campo que ela escreveu (escreverNoLote) fica como ela deixou: mesmo vazio, e mesmo que
 * mais tarde a sugestão mude e fique igual a ele. Por isso o que conta é o campo estar entre os
 * escritos, e não o valor dele.
 *
 * Sai sempre sem a confirmação de registro real: ela é dada para um lote (chaveDoLote), e não mora
 * na ficha.
 */
export function loteNoPainel(sugestao: LoteParaOAcervo, escrito: EscritoNoLote): LoteParaOAcervo {
  const lote: LoteParaOAcervo = { ...sugestao, registroReal: false }
  for (const campo of CAMPOS_DO_LOTE) {
    const texto = escrito[campo]
    if (typeof texto === 'string') lote[campo] = texto
  }
  return lote
}

/**
 * A identidade do lote que está no painel: os arquivos, na ordem, e a ficha sugerida para eles.
 * A caixa de registro real é marcada PARA esta chave. Entrou ou saiu um arquivo, ou a sugestão
 * mudou, a chave é outra: a confirmação dada para o lote de antes não vale para este. E não volta a
 * valer se a pessoa desfizer a mudança: o painel esquece a confirmação assim que a chave muda.
 *
 * Compara o conteúdo, e não os objetos: o router.refresh() entrega objetos novos com os mesmos
 * dados, e isso não pode desmarcar a caixa. O que a pessoa escreve na ficha não entra na chave.
 */
export function chaveDoLote(ids: readonly string[], sugestao: LoteParaOAcervo): string {
  return JSON.stringify([ids, CAMPOS_DO_LOTE.map((campo) => sugestao[campo])])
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
 *
 * A Biblioteca é onde moram as ilustrações de matéria e as imagens geradas por IA: o que tem etiqueta
 * de ilustração (ehIlustracaoOuIA, acima) não vai, nem com a confirmação marcada.
 */
export const TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO = 60 * 1024 * 1024

export function loteDaBiblioteca(): LoteParaOAcervo {
  return { titulo: '', descricao: '', data: '', local: '', autoria: '', credito: 'Cruz Vermelha Brasileira Rio de Janeiro', palavrasChave: '', registroReal: false }
}

/** Onde a cópia fica na caixa de entrada do acervo: entrada/biblioteca/AAAA-MM/<id>-<nome>. O id vai inteiro: dois arquivos nunca disputam a mesma chave. */
export function chaveDaBibliotecaNoAcervo(arquivoId: string, nomeNaBiblioteca: string, mes: string): { chave: string; nome: string } {
  const nome = nomeSeguro(nomeNaBiblioteca)
  return { chave: `entrada/biblioteca/${mes}/${arquivoId}-${nome}`, nome }
}

/** O que a tela e a action dizem do arquivo barrado pela etiqueta. */
export const IMPEDIMENTO_DE_ILUSTRACAO = 'É ilustração de matéria ou imagem gerada por IA: o acervo só guarda registros reais da filial.'

/** Por que este arquivo da Biblioteca não vai para o acervo por aqui; null = vai. */
export function impedimentoDaBiblioteca(a: { tipo: string; autorizacao: string | null; tamanho: number; tags: readonly unknown[] | null | undefined }): string | null {
  if (!colecaoDaCategoria(a.tipo)) return 'Só fotos e vídeos vão para o acervo por aqui.'
  // Antes da autorização: autorizar o uso de uma ilustração não a transforma em registro da filial.
  if (ehIlustracaoOuIA(a.tags)) return IMPEDIMENTO_DE_ILUSTRACAO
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
