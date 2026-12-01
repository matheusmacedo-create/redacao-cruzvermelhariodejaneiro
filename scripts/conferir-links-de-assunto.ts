/**
 * Confere os links de assunto no texto da matéria (lib/site/links-de-assunto.ts).
 *   npx tsx scripts/conferir-links-de-assunto.ts
 *
 * - a primeira ocorrência vira link, com o texto que o autor escreveu (acento e maiúscula não contam);
 * - intertítulo, citação, negrito e link que já existe ficam como estão;
 * - nunca para a própria página nem quando a matéria já liga para a principal;
 * - um por página principal, um por parágrafo, no máximo MAXIMO_POR_MATERIA por matéria;
 * - a página montada: só no site do Rio, nunca no advertorial;
 * - a frase mais longa do mapa inteiro ganha; começo de nome próprio e seção de fontes ficam como estão;
 * - o mapa: endereços bem escritos, frases sem repetição, nenhuma para a matrícula ou a escola;
 * - os endereços oficiais que mudaram (lib/site/enderecos-que-mudaram.ts).
 */
import { parseContentBlocks, type ContentBlock, type InlineToken } from '../lib/content-blocks'
import { montarPaginaDoArtigo } from '../lib/site/artigo-html'
import { LIGACOES_DE_ASSUNTO, MAXIMO_POR_MATERIA, caminhoDoLink, dobrar, ligarAssuntos, type LigacaoDeAssunto } from '../lib/site/links-de-assunto'
import { ENDERECOS_QUE_MUDARAM, enderecoAtual, trocarEnderecosQueMudaram } from '../lib/site/enderecos-que-mudaram'

let falhas = 0
function ok(cond: boolean, nome: string) {
  if (!cond) falhas++
  console.log(`${cond ? '✓' : '✗'} ${nome}`)
}

/** Os blocos de volta em Markdown simples, só para comparar. */
function trechos(tokens: InlineToken[]): string {
  return tokens.map((t) => {
    if (t.type === 'text') return t.text
    if (t.type === 'link') return `[${trechos(t.children)}](${t.href})`
    if (t.type === 'bold') return `**${trechos(t.children)}**`
    return `*${trechos(t.children)}*`
  }).join('')
}
function emTexto(blocos: ContentBlock[]): string {
  return blocos.map((b) => {
    if (b.type === 'text') return trechos(b.inline)
    if (b.type === 'heading') return `## ${trechos(b.inline)}`
    if (b.type === 'quote') return `> ${trechos(b.inline)}`
    if (b.type === 'list') return b.items.map((i) => `- ${trechos(i)}`).join('\n')
    return `![${b.alt}](${b.url})`
  }).join('\n\n')
}

const MAPA: LigacaoDeAssunto[] = [
  { alvo: '/curso-de-bombeiro-civil/', termos: ['curso de bombeiro civil', 'bombeiro civil'] },
  { alvo: '/noticias/homologacao-de-bombeiro-civil-no-cbmerj-como-funciona/', termos: ['homologação'] },
  { alvo: '/quando-ligar-192/', termos: ['ligar para o 192', 'samu 192'] },
  { alvo: '/kit-de-emergencia/', termos: ['kit de emergência'] },
  { alvo: '/voluntariado/', termos: ['trabalho voluntário'] },
]
const ligar = (md: string, caminho = '/noticias/uma-materia/', maximo?: number) =>
  ligarAssuntos(parseContentBlocks(md), { caminho, ligacoes: MAPA, maximo })

// 1. O básico.
{
  const r = ligar('O Bombeiro Civil trabalha em escala. O bombeiro civil faz prevenção.')
  ok(emTexto(r.blocos) === 'O [Bombeiro Civil](/curso-de-bombeiro-civil/) trabalha em escala. O bombeiro civil faz prevenção.', 'a primeira ocorrência vira link e guarda a maiúscula do autor')
  ok(r.feitas.length === 1 && r.feitas[0].alvo === '/curso-de-bombeiro-civil/', 'e a lista do que foi feito diz para onde')
}
{
  const r = ligar('Quem quer fazer o curso de bombeiro civil precisa do ensino médio.')
  ok(emTexto(r.blocos) === 'Quem quer fazer o [curso de bombeiro civil](/curso-de-bombeiro-civil/) precisa do ensino médio.', 'a frase mais longa ganha quando duas começam no mesmo ponto')
}
{
  const r = ligar('A homologacao sai em 30 dias.')
  ok(emTexto(r.blocos).includes('[homologacao](/noticias/homologacao-de-bombeiro-civil-no-cbmerj-como-funciona/)'), 'acento não conta: "homologação" acha "homologacao"')
}
{
  const r = ligar('Os bombeiros civis da cidade. Bombeiro civilmente responsável.')
  ok(r.feitas.length === 0, 'só a frase inteira: "bombeiros civis" e "civilmente" não viram link')
}
{
  const r = ligar('Ligue para o SAMU 192, não para o 190.')
  ok(emTexto(r.blocos) === 'Ligue para o [SAMU 192](/quando-ligar-192/), não para o 190.', 'número no fim da frase também é palavra inteira')
}

// 2. O que fica como está.
{
  const r = ligar('## Curso de bombeiro civil\n\n> O bombeiro civil é treinado.\n\nTexto sem o assunto.')
  ok(r.feitas.length === 0, 'intertítulo e citação não ganham link')
}
{
  const r = ligar('O **curso de bombeiro civil** tem prova. Veja o [curso de bombeiro civil](https://exemplo.org/).')
  ok(r.feitas.length === 0 || emTexto(r.blocos).startsWith('O **curso de bombeiro civil**'), 'negrito fica como está')
  ok(!emTexto(r.blocos).includes('[[') && !emTexto(r.blocos).includes('](https://exemplo.org/)](/'), 'link dentro de link não existe')
}
{
  const r = ligar('Leia o [guia](https://cruzvermelhariodejaneiro.org/curso-de-bombeiro-civil/#salario). O bombeiro civil trabalha.')
  ok(r.feitas.length === 0, 'a matéria que já liga para a principal (com domínio e âncora) não ganha outro')
}
{
  const r = ligar('Leia o [guia](/curso-de-bombeiro-civil). O bombeiro civil trabalha.')
  ok(r.feitas.length === 0, 'nem quando o link dela não tem a barra do fim')
}
{
  const r = ligar('O bombeiro civil trabalha.', '/curso-de-bombeiro-civil/')
  ok(r.feitas.length === 0, 'a página principal não liga para si mesma')
}

// 3. Os limites.
{
  const md = 'O bombeiro civil e a homologação, o SAMU 192 e o kit de emergência, e o trabalho voluntário.'
  const r = ligar(md)
  ok(r.feitas.length === 1, 'um link automático por parágrafo')
}
{
  const md = ['O bombeiro civil trabalha.', 'A homologação demora.', 'Ligue para o SAMU 192.', 'Tenha o kit de emergência.', 'Faça trabalho voluntário.'].join('\n\n')
  const r = ligar(md)
  ok(r.feitas.length === MAXIMO_POR_MATERIA, `no máximo ${MAXIMO_POR_MATERIA} por matéria`)
  ok(r.feitas.map((f) => f.alvo).join() === MAPA.slice(0, MAXIMO_POR_MATERIA).map((m) => m.alvo).join(), 'na ordem do mapa')
  ok(ligar(md, '/noticias/x/', 2).feitas.length === 2, 'o teto pode ser outro')
}
{
  const r = ligar('O bombeiro civil trabalha.\n\nOutro bombeiro civil.')
  ok(r.feitas.length === 1 && (emTexto(r.blocos).match(/\]\(/g) ?? []).length === 1, 'um link por página principal')
}
{
  const r = ligar('- Tenha o kit de emergência\n- Combine o ponto de encontro')
  ok(emTexto(r.blocos) === '- Tenha o [kit de emergência](/kit-de-emergencia/)\n- Combine o ponto de encontro', 'item de lista também ganha link')
}
{
  const blocos = parseContentBlocks('O bombeiro civil trabalha.')
  const antes = JSON.stringify(blocos)
  ligarAssuntos(blocos, { caminho: '/noticias/x/', ligacoes: MAPA })
  ok(JSON.stringify(blocos) === antes, 'os blocos recebidos não mudam')
}

// 3b. A frase mais longa, o nome próprio e as fontes.
{
  const mapa: LigacaoDeAssunto[] = [
    { alvo: '/queimaduras/', termos: ['queimadura'] },
    { alvo: '/noticias/queimadura-de-agua-viva-o-que-fazer/', termos: ['queimadura de água-viva'] },
  ]
  const r = ligarAssuntos(parseContentBlocks('Uma queimadura de água-viva arde.\n\nToda queimadura pede água corrente.'), { caminho: '/noticias/x/', ligacoes: mapa })
  ok(emTexto(r.blocos) === 'Uma [queimadura de água-viva](/noticias/queimadura-de-agua-viva-o-que-fazer/) arde.\n\nToda [queimadura](/queimaduras/) pede água corrente.', 'a frase mais longa do mapa ganha, mesmo de uma linha de baixo')
  const so = ligarAssuntos(parseContentBlocks('Uma queimadura de água-viva arde.'), { caminho: '/noticias/queimadura-de-agua-viva-o-que-fazer/', ligacoes: mapa })
  ok(so.feitas.length === 0, 'e o pedaço dela não vira link nem quando a frase longa não pode (a própria matéria)')
}
{
  const r = ligar('Faça o curso de Bombeiro Civil Avançado da escola. Depois, o curso de bombeiro civil de reciclagem.')
  ok(emTexto(r.blocos) === 'Faça o curso de Bombeiro Civil Avançado da escola. Depois, o [curso de bombeiro civil](/curso-de-bombeiro-civil/) de reciclagem.', 'frase seguida de palavra com maiúscula é nome próprio: fica, e o pedaço dela também')
}
{
  const r = ligar('## Fontes e referências\n\n- Defesa Civil: kit de emergência\n\nTexto ainda das fontes com bombeiro civil.\n\n## Depois\n\nTenha o kit de emergência.')
  ok(r.feitas.length === 1 && emTexto(r.blocos).endsWith('Tenha o [kit de emergência](/kit-de-emergencia/).'), 'a seção de fontes fica como está, até o próximo intertítulo')
}

// 3c. Bordas que um revisor achou (01/12/2026).
{
  const nfd = 'A homologação leva semanas.'.normalize('NFD')
  const r = ligar(nfd)
  ok(emTexto(r.blocos).includes('[homologação](/noticias/homologacao-de-bombeiro-civil-no-cbmerj-como-funciona/)'), 'acento separado da letra (NFD, texto colado de PDF) também acha a frase')
}
{
  const r = ligar('Faça o curso de bombeiro civil **Avançado** da escola.')
  ok(r.feitas.length === 0, 'nome próprio também quando a palavra seguinte está em negrito')
  const r2 = ligar('Faça o curso de bombeiro civil\u00a0Avançado da escola.')
  ok(r2.feitas.length === 0, 'e depois de espaço não separável')
}
{
  const r = ligar('Fonte: https://www.exemplo.gov.br/kit-de-emergência/bombeiro-civil (acesso em 2026). Tenha o kit de emergência.')
  ok(emTexto(r.blocos).includes('Tenha o [kit de emergência](/kit-de-emergencia/)') && !emTexto(r.blocos).includes('br/['), 'endereço escrito solto no texto não ganha link no meio')
}
{
  for (const href of ['/curso-de-bombeiro-civil/index.html', 'https://cruzvermelhariodejaneiro.org:443/curso-de-bombeiro-civil/', '//cruzvermelhariodejaneiro.org/curso-de-bombeiro-civil/', '/Curso-De-Bombeiro-Civil/']) {
    const r = ligar(`Veja o [guia](${href}). O bombeiro civil trabalha.`)
    ok(r.feitas.length === 0, `já liga para a principal também com ${href}`)
  }
}
{
  // A prévia do hub monta a página a cada tecla: a regra tem de ser rápida com o mapa inteiro.
  const paragrafo = 'Ao ver alguém passar mal, mantenha a calma, veja se o local é seguro e peça ajuda. ' .repeat(6)
  const corpo = Array.from({ length: 40 }, (_, i) => `## Parte ${i}\n\n${paragrafo}`).join('\n\n')
  const blocos = parseContentBlocks(corpo)
  const t0 = performance.now()
  for (let i = 0; i < 5; i++) ligarAssuntos(blocos, { caminho: '/noticias/x/' })
  const ms = (performance.now() - t0) / 5
  console.log(`  (${corpo.length} caracteres, ${LIGACOES_DE_ASSUNTO.length} linhas do mapa: ${ms.toFixed(1)} ms por matéria)`)
  ok(ms < 40, 'matéria de 20 mil caracteres com o mapa inteiro em menos de 40 ms')
}

// 4. Utilitários.
ok(dobrar('Homologação É') === 'homologacao e' && dobrar('Ação').length === 'Ação'.length, 'dobrar: sem acento e do mesmo tamanho')
ok(caminhoDoLink('https://www.cruzvermelhariodejaneiro.org/doe?x=1#a') === '/doe/', 'caminho: domínio, consulta e âncora saem; a barra entra')
ok(caminhoDoLink('https://exemplo.org/doe/') === null && caminhoDoLink('//exemplo.org/') === null, 'caminho: link de fora não é do site')
ok(caminhoDoLink('/guias/kit.pdf') === '/guias/kit.pdf', 'caminho: arquivo fica sem barra')
ok(caminhoDoLink('https://cruzvermelhariodejaneiro.org:443/Doe/index.html') === '/doe/' && caminhoDoLink('//cruzvermelhariodejaneiro.org/doe') === '/doe/', 'caminho: porta, "//", maiúsculas e index.html')

// 5. A página montada.
const base = {
  subtitulo: 'Linha fina.',
  baseUrl: 'https://cruzvermelhariodejaneiro.org/noticias',
  publicadoEm: new Date('2026-11-05T12:00:00Z'),
  titulo: 'Uma matéria qualquer de teste',
  slug: 'uma-materia-qualquer-de-teste',
}
const primeiro = LIGACOES_DE_ASSUNTO[0]
if (primeiro) {
  const corpo = `Um parágrafo que cita ${primeiro.termos[0]} no meio.`
  const pagina = montarPaginaDoArtigo({ ...base, corpo })
  ok(pagina.includes(`<a href="${primeiro.alvo}">`), 'a página do site do Rio sai com o link do mapa')
  const advertorial = montarPaginaDoArtigo({ ...base, corpo, rastreio: { pixel: '1', botao: 'https://escola.cursoscruzvermelha.org/c/x' } })
  ok(!advertorial.includes(`<a href="${primeiro.alvo}">`), 'o advertorial da escola sai sem')
  const outraFilial = montarPaginaDoArtigo({ ...base, corpo, baseUrl: 'https://cruzvermelhapetropolis.org/noticias' })
  ok(!outraFilial.includes(`href="${primeiro.alvo}"`), 'o site de outra filial sai sem (o mapa é de páginas do Rio)')
} else {
  ok(false, 'o mapa não pode estar vazio')
}

// 6. O mapa.
// Palavra solta só entra conferida no texto das matérias (30/11/2026): sigla ou nome que não tem outro sentido no
// noticiário. "desmaio", "cobra", "choque", "febre", "hemorragia", "caravela" e "babás" ficaram de fora por isso.
const PALAVRAS_SOLTAS = new Set(['sbv', 'cbfi', 'desmaios', 'fratura', 'jararaca', 'queimadura', 'queimaduras', 'água-viva', 'vendaval', 'desidratação', 'insolação', 'afogamento', 'afogamentos'])
const vistos = new Map<string, string>()
for (const { alvo, termos } of LIGACOES_DE_ASSUNTO) {
  ok(/^\/[a-z0-9/-]*\/$/.test(alvo), `mapa: ${alvo} começa e termina com barra`)
  ok(!/^\/(matricula-cursos-presenciais|escola-presencial|checkout|doe)\b/.test(alvo), `mapa: ${alvo} não é página de venda nem de pagamento (Ad Grants, achado C7)`)
  ok(termos.length > 0, `mapa: ${alvo} tem frase`)
  for (const termo of termos) {
    ok(termo === termo.toLowerCase() && termo.trim() === termo, `mapa: "${termo}" em minúsculas e sem espaço sobrando`)
    ok(termo.split(' ').length >= 2 || PALAVRAS_SOLTAS.has(termo), `mapa: "${termo}" tem duas palavras ou mais, ou é palavra solta já conferida`)
    const chave = dobrar(termo)
    ok(!vistos.has(chave), `mapa: "${termo}" só aponta para um lugar${vistos.has(chave) ? ` (também ${vistos.get(chave)})` : ''}`)
    vistos.set(chave, alvo)
  }
}
ok(new Set(LIGACOES_DE_ASSUNTO.map((l) => l.alvo)).size === LIGACOES_DE_ASSUNTO.length, 'mapa: cada página principal aparece uma vez')

// 7. Endereços que mudaram.
{
  const [antigo, novo] = Object.entries(ENDERECOS_QUE_MUDARAM)[0]
  ok(enderecoAtual(`${antigo}/`) === novo && enderecoAtual(`${antigo}?a=1#b`) === novo, 'endereço que mudou: com barra, consulta ou âncora, vira o novo')
  ok(enderecoAtual('https://www.gov.br/saude/') === 'https://www.gov.br/saude/', 'endereço que não mudou fica como está')
  const blocos = parseContentBlocks(`Veja o [SAMU](${antigo}).\n\n- [lista](${antigo})\n\n> Citação com [link](${antigo}).`)
  const antes = JSON.stringify(blocos)
  const trocado = emTexto(trocarEnderecosQueMudaram(blocos))
  ok(!trocado.includes(antigo) && trocado.split(novo).length === 4, 'parágrafo, lista e citação têm o link trocado')
  ok(JSON.stringify(blocos) === antes, 'e os blocos recebidos não mudam')
  const pagina = montarPaginaDoArtigo({ ...base, corpo: `Ligue para o [SAMU 192](${antigo}).`, baseUrl: 'https://cruzvermelhapetropolis.org/noticias' })
  ok(pagina.includes(novo) && !pagina.includes(antigo), 'a página montada sai com o endereço novo, em qualquer site')
  for (const [a, n] of Object.entries(ENDERECOS_QUE_MUDARAM)) ok(/^https:\/\//.test(a) && /^https:\/\//.test(n) && !a.endsWith('/') && a !== n, `endereços que mudaram: ${a} bem escrito`)
}

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
