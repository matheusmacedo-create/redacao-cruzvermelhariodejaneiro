/**
 * Confere o índice de notícias (/noticias/): as editorias e a montagem da edição.
 *   npx tsx scripts/conferir-indice-noticias.ts
 */
import { editoriaDaMateria, ORDEM_DOS_CADERNOS } from '../lib/site/editorias'
import type { ItemDaLinha } from '../lib/site/linha-do-tempo'
import { DIAS_DA_LINHA_DO_TEMPO, MATERIAS_DE_CURSO, editoriaNoIndice, montarEdicao, paginaDeNoticias, type NoticiaDoIndice } from '../lib/site/indice-noticias'

let falhas = 0
function confere(nome: string, ok: boolean, detalhe = '') {
  if (!ok) falhas++
  console.log(`${ok ? '✓' : '✗'} ${nome}${ok || !detalhe ? '' : ` — ${detalhe}`}`)
}

// 1. Editorias: títulos reais do site, inclusive os empates que a ordem das regras decide.
const ESPERADO: [string, string][] = [
  ['Curso de primeiros socorros infantil: o que se aprende', 'cursos'],
  ['Reciclagem de bombeiro civil no RJ: prazo e carga horária', 'cursos'],
  ['Voluntariado para idosos: como começar depois dos 60', 'voluntariado'],
  ['Voluntário recebe salário? O que diz a lei', 'voluntariado'],
  ['Banho no leito do idoso: cuidados de quem cuida', 'cuidado'],
  ['Sobrecarga do cuidador: sinais e como pedir apoio', 'cuidado'],
  ['Criança bateu a cabeça: o que fazer e quando ligar 192', 'primeiros-socorros'],
  ['Kit de primeiros socorros escolar: o que a Lei Lucas pede', 'primeiros-socorros'],
  ['Sinais de AVC: como reconhecer e quando ligar para o 192', 'primeiros-socorros'],
  ['Diferença entre enchente e inundação: guia simples', 'emergencias'],
  ['Como se proteger de raios em casa e na rua', 'emergencias'],
  ['Leptospirose depois da enchente: como se proteger', 'emergencias'],
  ['Convenções de Genebra: o que são e o que protegem', 'movimento'],
  ['Cruz Vermelha é ONG? Como a instituição funciona', 'movimento'],
  ['Restabelecimento de laços familiares: como funciona', 'movimento'],
  ['Deam Digital RJ: como denunciar violência doméstica online', 'rio'],
  ['7 de Setembro', 'rio'],
  // Antes caíam no caderno geral "Rio de Janeiro" (revisão de 30/11/2026).
  ['Hemorragia: o que fazer até o socorro chegar', 'primeiros-socorros'],
  ['Cadeia de sobrevivência: os elos e o que cada um significa', 'primeiros-socorros'],
  ['Como usar o DEA: o que é e quem pode usar', 'primeiros-socorros'],
  ['Desidratação: sintomas e o que fazer no calor', 'primeiros-socorros'],
  ['Omissão de socorro: o que diz a lei a quem presencia', 'primeiros-socorros'],
  ['Queimadura de água-viva: o que fazer e o que evitar', 'primeiros-socorros'],
  ['Cruz Vermelha neutralidade: o que significa na prática', 'movimento'],
  ['Vazamento de gás: o que fazer ao sentir cheiro de gás', 'emergencias'],
  ['Plano de emergência contra incêndio: o que é o PECIP', 'emergencias'],
  ['Probabilidade de escorregamento: como ler o aviso', 'emergencias'],
]
for (const [titulo, id] of ESPERADO) {
  const achou = editoriaDaMateria(titulo).id
  confere(`editoria: ${titulo}`, achou === id, `esperava ${id}, veio ${achou}`)
}
confere('editoria pelo endereço quando o título não diz', editoriaDaMateria('Guia simples', 'https://x/noticias/voluntariado-guia/').id === 'voluntariado')
confere('todo caderno tem âncora única', new Set(ORDEM_DOS_CADERNOS.map((e) => e.id)).size === ORDEM_DOS_CADERNOS.length)
confere('cursos é o último caderno', ORDEM_DOS_CADERNOS[ORDEM_DOS_CADERNOS.length - 1].id === 'cursos')

// 2. A edição: cada matéria uma vez só, curso fora da primeira página.
const slugDeCurso = [...MATERIAS_DE_CURSO][0]
const base = new Date('2026-11-10T12:00:00Z').getTime()
const TITULOS = ESPERADO.map(([t]) => t)
const noticias: NoticiaDoIndice[] = Array.from({ length: 60 }, (_, i) => ({
  titulo: `${TITULOS[i % TITULOS.length]} (${i})`,
  descricao: i % 4 ? `Linha fina da matéria ${i}.` : null,
  url: `https://cruzvermelhariodejaneiro.org/noticias/${i === 0 ? slugDeCurso : `materia-${i}`}/`,
  publicadaEm: new Date(base - i * 3_600_000),
  capa: i % 5 ? `https://cruzvermelhariodejaneiro.org/noticias/materia-${i}/capa.jpg` : null,
}))
const edicao = montarEdicao(noticias)
const todas = [edicao.manchete!, ...edicao.secundarias, ...edicao.ultimas, ...edicao.cadernos.flatMap((c) => c.materias), ...edicao.arquivo]
confere('nenhuma matéria se perde', todas.length === noticias.length, `${todas.length} de ${noticias.length}`)
confere('nenhuma matéria se repete', new Set(todas).size === todas.length)
const naCapa = [edicao.manchete!, ...edicao.secundarias, ...edicao.ultimas]
confere('matéria de curso (lista do Ad Grants) fica fora da primeira página', !naCapa.some((n) => n.url.includes(slugDeCurso)))
confere('a manchete é a mais nova que não vende curso', edicao.manchete === noticias[1])
confere('as chamadas têm foto', edicao.secundarias.length === 3 && edicao.secundarias.every((n) => n.capa))
confere('caderno tem de 3 a 5 matérias', edicao.cadernos.length > 0 && edicao.cadernos.every((c) => c.materias.length >= 3 && c.materias.length <= 5))
confere('o arquivo segue da mais nova para a mais velha', edicao.arquivo.every((n, i, a) => i === 0 || a[i - 1].publicadaEm >= n.publicadaEm))

const sem = montarEdicao([])
confere('edição vazia não quebra', !sem.manchete && sem.arquivo.length === 0)
// Advertorial marcado no banco (fora da lista fixa) também sai da primeira página.
const comAdvertorial = noticias.map((n, i) => (i === 1 ? { ...n, divulgacao: true } : n))
const edicaoAdv = montarEdicao(comAdvertorial)
const naCapaAdv = [edicaoAdv.manchete!, ...edicaoAdv.secundarias, ...edicaoAdv.ultimas]
confere('advertorial marcado fica fora da primeira página', !naCapaAdv.includes(comAdvertorial[1]))
confere('advertorial marcado vai para o caderno de cursos', editoriaNoIndice(comAdvertorial[1]).id === 'cursos')
const soCurso = montarEdicao([noticias[0]])
confere('só matéria de curso: ela abre mesmo assim', soCurso.manchete === noticias[0])

// 3. A página.
const html = paginaDeNoticias(noticias, new Date(base))
const links = (html.match(/href="https:\/\/cruzvermelhariodejaneiro\.org\/noticias\/[^"]+\/"/g) ?? [])
confere('todas as matérias estão no HTML, sem depender de script', noticias.every((n) => html.includes(`href="${n.url}"`)))
confere('cada matéria tem um link só no corpo', noticias.every((n) => html.split(`<a href="${n.url}"`).length + html.split(`class="manchete" href="${n.url}"`).length + html.split(`class="destaque" href="${n.url}"`).length === 4), `${links.length} links`)
confere('um h1 só', (html.match(/<h1/g) ?? []).length === 1)
confere('só a capa da manchete carrega com prioridade', (html.match(/fetchpriority="high"/g) ?? []).length === 1)
// 4. A linha do tempo: só o recente.
const post = (dias: number) => ({ canal: 'facebook', texto: `Post de ${dias} dias`, quando: new Date(base - dias * 86_400_000) }) satisfies ItemDaLinha
confere('linha do tempo velha some', !paginaDeNoticias(noticias, new Date(base), [post(DIAS_DA_LINHA_DO_TEMPO + 1)]).includes('Linha do tempo'))
const comRecente = paginaDeNoticias(noticias, new Date(base), [post(2), post(DIAS_DA_LINHA_DO_TEMPO + 30)])
confere('linha do tempo mostra só o recente', comRecente.includes('Post de 2 dias') && !comRecente.includes(`Post de ${DIAS_DA_LINHA_DO_TEMPO + 30} dias`))
confere('a página vazia avisa', paginaDeNoticias([]).includes('As primeiras notícias estão a caminho.'))

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
