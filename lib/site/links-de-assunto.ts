/**
 * Links de assunto no texto da matéria (30/11/2026).
 *
 * Para cada busca que o site quer ganhar há UMA página principal: a que o Google já mostra primeiro para ela, ou o
 * guia feito para atendê-la. As outras páginas que falam do assunto apontam para ela, com as palavras da busca no
 * texto do link. É o que diz ao Google qual página responde, e evita duas páginas do site disputando a mesma busca.
 *
 * Fazer isso à mão em cada matéria não se sustenta (são mais de cem, e cinco novas por dia). Aqui a regra é aplicada
 * na hora de montar a página: quando uma frase do mapa aparece no texto e a matéria ainda não liga para a página
 * principal, a PRIMEIRA ocorrência vira link. O banco não muda; regerar as páginas aplica o mapa às antigas.
 *
 * Limites, de propósito:
 *  - um link por página principal e no máximo MAXIMO_POR_MATERIA por matéria;
 *  - no máximo um link automático por parágrafo ou item de lista;
 *  - só em parágrafo e item de lista, fora de negrito, itálico e de outro link (intertítulo e citação ficam como estão);
 *  - nunca para a própria página, nem quando a matéria já liga para a principal (com ou sem o domínio);
 *  - acento e maiúscula não contam ("Homologação" acha "homologacao"); o texto do link é o que o autor escreveu;
 *  - a frase precisa estar inteira: "bombeiro civil" não acha "bombeiros civis";
 *  - a frase mais longa do mapa inteiro ganha: em "queimadura de água-viva", "queimadura" (do guia de queimaduras)
 *    fica de fora, porque a frase toda é de outra página principal;
 *  - frase seguida de palavra com maiúscula é começo de nome ("o curso de Primeiros Socorros Básico da Escola"):
 *    fica de fora, para o link não partir o nome ao meio;
 *  - a seção de fontes (intertítulo "Fontes", "Fontes e referências", "Referências") fica como está.
 *
 * Quem decide se a regra vale é quem monta a página (lib/site/artigo-html.ts): só no site do Rio e nunca no
 * advertorial da escola. Pela auditoria do Ad Grants (19/10/2026, achado C7), nenhuma página principal é a matrícula
 * nem a escola: o noticiário não vira vitrine de curso. Os guias gratuitos podem ser página principal.
 *
 * O mapa saiu do Search Console de 31/10 a 27/11/2026 e do texto das matérias no ar; o raciocínio de cada linha está em
 * docs/seo-links-internos-2026-11.md, no repositório do site. Página principal nova ou frase nova: acrescente aqui,
 * rode o conferidor e regere as páginas das notícias.
 *
 * Módulo puro (roda também no navegador, na prévia do hub). Conferido em scripts/conferir-links-de-assunto.ts.
 */
import type { ContentBlock, InlineToken } from '@/lib/content-blocks'

export type LigacaoDeAssunto = {
  /** A página principal, a partir da raiz do site e com a barra no fim (/curso-de-bombeiro-civil/). */
  alvo: string
  /** As frases que viram link, em minúsculas, como aparecem no texto. A mais longa ganha quando duas começam juntas. */
  termos: readonly string[]
}

/**
 * A ordem conta: quando a matéria já tem MAXIMO_POR_MATERIA links automáticos, as linhas de baixo ficam de fora.
 * Por isso as buscas com mais aparições vêm primeiro.
 */
export const LIGACOES_DE_ASSUNTO: readonly LigacaoDeAssunto[] = [
  { alvo: '/noticias/henry-dunant-quem-foi-o-fundador-da-cruz-vermelha/', termos: ['henry dunant'] },
  { alvo: '/noticias/homologacao-de-bombeiro-civil-no-cbmerj-como-funciona/', termos: ['homologação de bombeiro civil', 'homologada pelo cbmerj', 'homologação e habilitação'] },
  { alvo: '/noticias/sms-40199-como-receber-alertas-da-defesa-civil-no-rio/', termos: ['sms 40199', 'sms (40199)'] },
  { alvo: '/curso-de-primeiros-socorros/', termos: ['cursos de primeiros socorros', 'curso de primeiros socorros'] },
  { alvo: '/noticias/hospital-da-cruz-vermelha-no-rio-de-janeiro-a-historia/', termos: ['hospital da cruz vermelha no rio'] },
  { alvo: '/noticias/curso-de-suporte-basico-de-vida-o-que-e-e-quem-deveria-fazer/', termos: ['curso de suporte básico de vida', 'suporte básico de vida', 'sbv'] },
  { alvo: '/noticias/batalha-de-solferino-a-origem-da-cruz-vermelha/', termos: ['batalha de solferino'] },
  { alvo: '/noticias/curso-de-coleta-de-sangue-quem-pode-coletar-e-como-se-capacitar/', termos: ['curso de coleta de sangue', 'quem pode coletar sangue'] },
  { alvo: '/noticias/lei-do-voluntariado-o-que-diz-a-lei-9608/', termos: ['lei do voluntariado', 'lei nº 9.608/1998', 'lei 9.608/1998'] },
  { alvo: '/curso-de-bombeiro-civil/', termos: ['curso de bombeiro civil', 'profissão de bombeiro civil'] },
  { alvo: '/como-ser-socorrista/', termos: ['curso de socorrista', 'curso de aph', 'socorrista profissional'] },
  { alvo: '/cursos-gratuitos/', termos: ['formações internas dos voluntários'] },
  { alvo: '/voluntariado/', termos: ['voluntariado na cruz vermelha brasileira rio de janeiro', 'voluntariado da cruz vermelha brasileira rio de janeiro', 'ser voluntário da cruz vermelha'] },
  { alvo: '/noticias/alerta-da-defesa-civil-no-celular-como-funciona-no-rio/', termos: ['alerta da defesa civil no celular', 'cell broadcast', 'defesa civil alerta'] },
  { alvo: '/kit-de-emergencia/', termos: ['kit de emergência', 'kit 72 horas', 'kit com água potável'] },
  { alvo: '/noticias/o-que-fazer-quando-alguem-desmaia/', termos: ['o que fazer quando alguém desmaia', 'desmaios', 'desmaio inesperado'] },
  { alvo: '/lei-lucas-para-escolas/', termos: ['lei lucas'] },
  { alvo: '/noticias/convencoes-de-genebra-o-que-sao-e-o-que-protegem/', termos: ['convenções de genebra'] },
  { alvo: '/noticias/picada-de-escorpiao-o-que-fazer/', termos: ['picada de escorpião'] },
  { alvo: '/noticias/bombeiro-civil-ou-brigadista-qual-a-diferenca/', termos: ['diferença entre bombeiro civil e brigadista', 'bombeiro civil e brigadista', 'bombeiro civil ou brigadista'] },
  { alvo: '/direito-internacional-humanitario/', termos: ['direito internacional humanitário'] },
  { alvo: '/noticias/curso-de-bombeiro-civil-o-que-faz-e-como-se-formar/', termos: ['curso de formação de bombeiro civil'] },
  { alvo: '/noticias/diferenca-entre-enchente-inundacao-e-alagamento/', termos: ['enchente, inundação e alagamento'] },
  { alvo: '/noticias/choque-eletrico-o-que-fazer/', termos: ['choque elétrico', 'choques elétricos'] },
  { alvo: '/noticias/curso-de-puncao-venosa-para-quem-e-e-o-que-aprofunda/', termos: ['curso de punção venosa'] },
  { alvo: '/noticias/o-que-e-crime-de-guerra/', termos: ['crime de guerra', 'crimes de guerra'] },
  { alvo: '/noticias/picada-de-cobra-o-que-fazer/', termos: ['picada de cobra', 'picadas de cobra', 'jararaca'] },
  { alvo: '/emblema/', termos: ['emblema da cruz vermelha'] },
  { alvo: '/noticias/falta-de-luz-o-que-fazer/', termos: ['falta de luz', 'queda de energia', 'queda de luz'] },
  { alvo: '/mochila-de-emergencia/', termos: ['mochila de emergência'] },
  { alvo: '/curso-de-cuidador-de-idosos/', termos: ['curso de cuidador de idosos'] },
  { alvo: '/noticias/cicv-o-que-e-o-comite-internacional-da-cruz-vermelha/', termos: ['comitê internacional da cruz vermelha'] },
  { alvo: '/noticias/o-que-e-dea-desfibrilador/', termos: ['desfibrilador externo automático', 'como usar o dea', 'desfibrilador automático'] },
  { alvo: '/cbfi/', termos: ['cbfi'] },
  { alvo: '/noticias/suspeita-de-fratura-o-que-fazer/', termos: ['suspeita de fratura', 'fratura'] },
  { alvo: '/noticias/estagios-operacionais-do-rio-o-que-significa-cada-nivel/', termos: ['estágios operacionais', 'estágio operacional'] },
  { alvo: '/noticias/o-que-fazer-ao-presenciar-um-acidente/', termos: ['presenciar um acidente', 'acidentes com vítimas'] },
  { alvo: '/pressao-alta-e-pressao-baixa/', termos: ['pressão alta', 'pressão baixa', 'queda da pressão arterial'] },
  { alvo: '/noticias/voluntario-recebe-salario-o-que-diz-a-lei/', termos: ['voluntário recebe salário', 'voluntário não recebe salário', 'atividade não remunerada'] },
  { alvo: '/noticias/escola-de-enfermagem-da-cruz-vermelha-no-rio-a-historia/', termos: ['escola de enfermagem da cruz vermelha'] },
  { alvo: '/noticias/termo-de-adesao-de-voluntario-o-que-e-e-o-que-deve-ter/', termos: ['termo de adesão ao serviço voluntário'] },
  { alvo: '/noticias/omissao-de-socorro-o-que-diz-a-lei/', termos: ['omissão de socorro'] },
  { alvo: '/guia-do-bombeiro-civil/', termos: ['bombeiro civil no rio de janeiro'] },
  { alvo: '/historia/', termos: ['história da cruz vermelha brasileira', 'história da filial'] },
  { alvo: '/noticias/como-se-proteger-de-raios-em-casa-e-na-rua/', termos: ['se proteger de raios', 'ventos fortes ou raios'] },
  { alvo: '/noticias/curso-de-primeiros-socorros-lei-lucas-o-que-a-lei-exige-das-escolas/', termos: ['curso de primeiros socorros da lei lucas', 'curso de primeiros socorros lei lucas', 'curso de primeiros socorros – lei lucas', 'curso da lei lucas'] },
  { alvo: '/checklist-dengue/', termos: ['prevenção da dengue', 'checklist contra a dengue'] },
  { alvo: '/febre-em-crianca/', termos: ['febre em criança', 'convulsão febril', 'a febre pode causar convulsão', 'a febre pode provocar crises'] },
  { alvo: '/noticias/cristal-vermelho-o-terceiro-emblema-do-movimento/', termos: ['cristal vermelho'] },
  { alvo: '/noticias/quem-pode-ministrar-o-curso-de-primeiros-socorros-da-lei-lucas/', termos: ['quem pode ministrar o curso de primeiros socorros', 'quem pode ministrar o curso da lei lucas'] },
  { alvo: '/noticias/sirene-da-defesa-civil-o-que-fazer-quando-toca/', termos: ['sirene da defesa civil', 'sirenes em comunidades', 'sirenes ligadas a pluviômetros', 'sirene de desocupação'] },
  { alvo: '/noticias/picada-de-abelha-o-que-fazer/', termos: ['picada de abelha'] },
  { alvo: '/noticias/o-que-fazer-em-alagamento/', termos: ['o que fazer em alagamento', 'áreas alagadas', 'ruas alagadas', 'rua alagada'] },
  { alvo: '/noticias/cadeia-de-sobrevivencia-o-que-e/', termos: ['cadeia de sobrevivência'] },
  { alvo: '/noticias/queimadura-de-agua-viva-o-que-fazer/', termos: ['queimadura de água-viva', 'água-viva'] },
  { alvo: '/noticias/protocolos-adicionais-as-convencoes-de-genebra/', termos: ['protocolos adicionais às convenções de genebra', 'seus protocolos adicionais', 'protocolo adicional iii'] },
  { alvo: '/noticias/vendaval-o-que-fazer/', termos: ['vendaval'] },
  { alvo: '/noticias/engasgo-em-adulto-o-que-fazer/', termos: ['engasgo em adulto'] },
  { alvo: '/noticias/desidratacao-sintomas-e-o-que-fazer/', termos: ['desidratação'] },
  { alvo: '/noticias/sinais-de-infarto-o-que-nao-ignorar/', termos: ['sinais de infarto', 'suspeita de infarto'] },
  { alvo: '/noticias/probabilidade-de-escorregamento-como-ler/', termos: ['probabilidades de ocorrência de escorregamentos'] },
  { alvo: '/noticias/o-que-fazer-quando-o-bebe-engasga/', termos: ['engasgo em bebê', 'bebê engasga'] },
  { alvo: '/noticias/insolacao-sintomas-e-o-que-fazer/', termos: ['insolação', 'golpe de calor'] },
  { alvo: '/principios-fundamentais/', termos: ['princípios fundamentais'] },
  { alvo: '/noticias/federacao-internacional-da-cruz-vermelha-o-que-e/', termos: ['federação internacional das sociedades da cruz vermelha e do crescente vermelho'] },
  { alvo: '/noticias/sinais-de-avc-como-reconhecer-e-quando-ligar-192/', termos: ['suspeita de avc', 'sinais de avc', 'acidente vascular cerebral'] },
  { alvo: '/noticias/curso-de-primeiros-socorros-basico-para-o-dia-a-dia-em-casa/', termos: ['curso de primeiros socorros básico'] },
  { alvo: '/brigada-de-incendio/', termos: ['brigada de incêndio', 'brigadas de incêndio', 'curso de brigadista'] },
  { alvo: '/profissao-cuidador-de-idosos/', termos: ['profissão de cuidador de idosos'] },
  { alvo: '/curso-de-baba/', termos: ['curso de babá'] },
  { alvo: '/plano-familiar-de-emergencia/', termos: ['plano familiar de emergência'] },
  { alvo: '/noticias/sinais-de-deslizamento-de-terra/', termos: ['sinais de deslizamento', 'deslizamento de terra', 'deslizamentos de terra'] },
  { alvo: '/verao-seguro/', termos: ['verão seguro'] },
  { alvo: '/queimaduras/', termos: ['queimaduras', 'queimadura'] },
  { alvo: '/rcp-e-manobra-de-heimlich/', termos: ['reanimação cardiopulmonar', 'compressões no peito', 'manobras de desobstrução', 'manobra de heimlich', 'massagem cardíaca'] },
  { alvo: '/quando-ligar-192/', termos: ['quando ligar para o 192', 'quando ligar 192', 'quando chamar o samu'] },
  { alvo: '/intoxicacao-alimentar/', termos: ['intoxicação alimentar'] },
  { alvo: '/noticias/afogamento-prevencao-e-o-que-fazer/', termos: ['afogamento', 'afogamentos'] },
  { alvo: '/noticias/hemorragia-o-que-fazer/', termos: ['controle de hemorragias', 'sangramento grave', 'sangramento forte'] },
]

export const MAXIMO_POR_MATERIA = 4

export type LigacaoFeita = { alvo: string; termo: string }

type Trecho = { indice: number; inicio: number; fim: number; termo: string }

const LETRA_OU_NUMERO = /[\p{L}\p{N}]/u
/** Intertítulo que abre a seção de fontes (já dobrado: minúsculas e sem acento). */
const INTERTITULO_DE_FONTES = /^(fontes?|referencias)\b/

/**
 * Minúsculas e sem acento, LETRA A LETRA: o resultado tem o mesmo tamanho do texto, então a posição achada nele vale
 * no original. Letra que mudaria de tamanho fica como está.
 */
export function dobrar(texto: string): string {
  let saida = ''
  for (const letra of texto) {
    const base = letra.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    saida += base.length === letra.length ? base : letra
  }
  return saida
}

/**
 * O endereço como o mapa o escreve: só o caminho, em minúsculas, sem consulta, âncora nem "index.html", com a barra no
 * fim. Aceita o domínio com ou sem "www", com a porta 443 e sem o "https:" ("//cruzvermelhariodejaneiro.org/...").
 */
export function caminhoDoLink(href: string): string | null {
  let caminho = href.trim()
  const comDominio = /^(?:https?:)?\/\/(www\.)?cruzvermelhariodejaneiro\.org(?::443)?(?=[/?#]|$)/i.exec(caminho)
  if (comDominio) caminho = caminho.slice(comDominio[0].length) || '/'
  if (!caminho.startsWith('/') || caminho.startsWith('//')) return null
  caminho = caminho.replace(/[?#].*$/, '').replace(/\/index\.html?$/i, '/').toLowerCase()
  if (!/\.[a-z0-9]+$/.test(caminho) && !caminho.endsWith('/')) caminho += '/'
  return caminho
}

function textoDosTrechos(tokens: InlineToken[]): string {
  return tokens.map((t) => (t.type === 'text' ? t.text : textoDosTrechos(t.children))).join('')
}

function hrefsDosTrechos(tokens: InlineToken[], destino: Set<string>) {
  for (const t of tokens) {
    if (t.type === 'link') {
      const caminho = caminhoDoLink(t.href)
      if (caminho) destino.add(caminho)
    }
    if (t.type !== 'text') hrefsDosTrechos(t.children, destino)
  }
}

/** Os caminhos do site para onde o texto já aponta. */
export function caminhosJaLigados(blocos: ContentBlock[]): Set<string> {
  const ligados = new Set<string>()
  for (const b of blocos) {
    if (b.type === 'text' || b.type === 'heading' || b.type === 'quote') hrefsDosTrechos(b.inline, ligados)
    else if (b.type === 'list') for (const item of b.items) hrefsDosTrechos(item, ligados)
  }
  return ligados
}

/** O texto do trecho como a regra o lê: em NFC, para o acento separado da letra (texto colado de PDF) não esconder a frase. */
const textoDoTrecho = (t: InlineToken) => (t.type === 'text' ? t.text.normalize('NFC') : '')

/** Trecho com cara de endereço ("https://…", "www.…"): o link no meio dele quebraria o endereço. */
function dentroDeEndereco(original: string, inicio: number, fim: number): boolean {
  let a = inicio
  while (a > 0 && !/\s/.test(original[a - 1])) a--
  let b = fim
  while (b < original.length && !/\s/.test(original[b])) b++
  const pedaco = original.slice(a, b).toLowerCase()
  return pedaco.includes('://') || pedaco.startsWith('www.')
}

/** As ocorrências inteiras de uma frase (já dobrada) num texto (já dobrado): palavra inteira nas duas pontas. */
function ocorrencias(original: string, texto: string, procurado: string): Array<[number, number]> {
  const achadas: Array<[number, number]> = []
  if (!procurado) return achadas
  for (let de = 0; ;) {
    const inicio = texto.indexOf(procurado, de)
    if (inicio < 0) break
    const fim = inicio + procurado.length
    const antes = inicio > 0 ? original[inicio - 1] : ''
    const depois = fim < original.length ? original[fim] : ''
    if (!LETRA_OU_NUMERO.test(antes) && !LETRA_OU_NUMERO.test(depois) && !dentroDeEndereco(original, inicio, fim)) achadas.push([inicio, fim])
    de = inicio + 1
  }
  return achadas
}

/**
 * O que a regra precisa saber de um trecho de texto, calculado UMA vez por trecho (e não uma vez por linha do mapa:
 * com 79 linhas, refazer isso deixava a prévia do hub cerca de 100 ms mais lenta a cada tecla): onde cada frase do mapa
 * aparece. Uma ocorrência que está dentro de uma frase mais longa do mapa não vale.
 */
type Analise = { achados: Map<string, Array<[number, number]>>; todas: Array<[number, number]> }

function analisar(t: InlineToken, todos: readonly string[], cache: WeakMap<InlineToken, Analise>): Analise {
  const pronta = cache.get(t)
  if (pronta) return pronta
  const original = textoDoTrecho(t)
  const texto = dobrar(original)
  const achados = new Map<string, Array<[number, number]>>()
  const todas: Array<[number, number]> = []
  for (const termo of todos) {
    const lista = ocorrencias(original, texto, termo)
    if (lista.length) { achados.set(termo, lista); todas.push(...lista) }
  }
  const analise = { achados, todas }
  cache.set(t, analise)
  return analise
}

/** O texto que vem logo depois de uma posição: o resto do trecho e, se ele acabar, o começo do trecho seguinte. */
function textoSeguinte(tokens: InlineToken[], indice: number, fim: number): string {
  const resto = textoDoTrecho(tokens[indice]).slice(fim)
  const proximo = tokens[indice + 1]
  if (!proximo || resto.trim()) return resto
  return resto + (proximo.type === 'text' ? proximo.text : textoDosTrechos(proximo.children))
}

/**
 * A primeira ocorrência de um dos termos nos trechos de texto solto; empate na posição, ganha o mais longo.
 * Fica de fora a ocorrência que é pedaço de uma frase mais longa do mapa e a que é começo de nome próprio (a palavra
 * seguinte começa com maiúscula, mesmo em negrito ou depois de espaço não separável).
 */
function acharTermo(tokens: InlineToken[], termos: readonly string[], todos: readonly string[], cache: WeakMap<InlineToken, Analise>): Trecho | null {
  for (let indice = 0; indice < tokens.length; indice++) {
    const t = tokens[indice]
    if (t.type !== 'text') continue
    const { achados, todas } = analisar(t, todos, cache)
    if (!achados.size) continue
    let melhor: Trecho | null = null
    for (const termo of termos) {
      for (const [inicio, fim] of achados.get(dobrar(termo)) ?? []) {
        if (/^[\s\u00a0]+\p{Lu}/u.test(textoSeguinte(tokens, indice, fim))) continue
        if (todas.some(([i, f]) => i <= inicio && f >= fim && f - i > fim - inicio)) continue
        if (!melhor || inicio < melhor.inicio || (inicio === melhor.inicio && fim > melhor.fim)) melhor = { indice, inicio, fim, termo }
        break
      }
    }
    if (melhor) return melhor
  }
  return null
}

function comLink(tokens: InlineToken[], trecho: Trecho, alvo: string): InlineToken[] {
  const t = tokens[trecho.indice]
  if (t.type !== 'text') return tokens
  const texto = textoDoTrecho(t)
  const antes = texto.slice(0, trecho.inicio)
  const palavra = texto.slice(trecho.inicio, trecho.fim)
  const depois = texto.slice(trecho.fim)
  const novos: InlineToken[] = []
  if (antes) novos.push({ type: 'text', text: antes })
  novos.push({ type: 'link', text: palavra, href: alvo, children: [{ type: 'text', text: palavra }] })
  if (depois) novos.push({ type: 'text', text: depois })
  return [...tokens.slice(0, trecho.indice), ...novos, ...tokens.slice(trecho.indice + 1)]
}

/**
 * Aplica o mapa ao corpo de uma matéria. Devolve blocos novos (os recebidos não mudam) e a lista do que virou link.
 * `caminho` é o endereço da própria matéria (/noticias/slug/), para ela nunca ligar para si mesma.
 */
export function ligarAssuntos(
  blocos: ContentBlock[],
  opcoes: { caminho: string; ligacoes?: readonly LigacaoDeAssunto[]; maximo?: number },
): { blocos: ContentBlock[]; feitas: LigacaoFeita[] } {
  const ligacoes = opcoes.ligacoes ?? LIGACOES_DE_ASSUNTO
  const maximo = opcoes.maximo ?? MAXIMO_POR_MATERIA
  const proprio = caminhoDoLink(opcoes.caminho)
  const ligados = caminhosJaLigados(blocos)
  const todos = [...new Set(ligacoes.flatMap((l) => l.termos.map(dobrar)))]
  const cache = new WeakMap<InlineToken, Analise>()
  const saida = blocos.slice()
  const usados = new Set<string>()
  const feitas: LigacaoFeita[] = []

  // A seção de fontes, do intertítulo "Fontes…" até o próximo intertítulo, fica como está.
  const daSecaoDeFontes = new Set<number>()
  let emFontes = false
  for (let i = 0; i < blocos.length; i++) {
    const b = blocos[i]
    if (b.type === 'heading') emFontes = INTERTITULO_DE_FONTES.test(dobrar(textoDosTrechos(b.inline)).trim())
    else if (emFontes) daSecaoDeFontes.add(i)
  }

  for (const { alvo: bruto, termos } of ligacoes) {
    if (feitas.length >= maximo) break
    const alvo = caminhoDoLink(bruto)
    if (!alvo || alvo === proprio || ligados.has(alvo)) continue

    achou: for (let i = 0; i < saida.length; i++) {
      const bloco = saida[i]
      if (daSecaoDeFontes.has(i)) continue
      if (bloco.type === 'text') {
        if (usados.has(`${i}`)) continue
        const trecho = acharTermo(bloco.inline, termos, todos, cache)
        if (!trecho) continue
        saida[i] = { ...bloco, inline: comLink(bloco.inline, trecho, alvo) }
        usados.add(`${i}`)
        feitas.push({ alvo, termo: trecho.termo })
        ligados.add(alvo)
        break achou
      }
      if (bloco.type === 'list') {
        for (let j = 0; j < bloco.items.length; j++) {
          if (usados.has(`${i}:${j}`)) continue
          const trecho = acharTermo(bloco.items[j], termos, todos, cache)
          if (!trecho) continue
          const items = bloco.items.slice()
          items[j] = comLink(items[j], trecho, alvo)
          saida[i] = { ...bloco, items }
          usados.add(`${i}:${j}`)
          feitas.push({ alvo, termo: trecho.termo })
          ligados.add(alvo)
          break achou
        }
      }
    }
  }
  return { blocos: saida, feitas }
}
