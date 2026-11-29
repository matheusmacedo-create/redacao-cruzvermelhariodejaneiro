/**
 * Confere a sequência de boas-vindas da newsletter: os dias, as variantes por região e as mensagens montadas.
 * Rodar: npx tsx scripts/conferir-newsletter-sequencia.ts
 */
import { DIAS_DA_SEQUENCIA, TOTAL_DE_PASSOS, mensagemDaSequencia, passoVencido } from '../lib/newsletter/sequencia'
import { emailDaSequencia } from '../lib/newsletter/modelo'

let falhas = 0
function ok(condicao: boolean, nome: string) {
  if (!condicao) falhas++
  console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`)
}
const dia = 86_400_000
const inicio = new Date('2026-12-01T12:00:00Z')
const em = (dias: number) => new Date(inicio.getTime() + dias * dia)

// Os dias.
ok(TOTAL_DE_PASSOS === 4 && DIAS_DA_SEQUENCIA.join(',') === '2,5,9,14', 'quatro mensagens, nos dias 2, 5, 9 e 14')
ok(passoVencido({ inicio, passo: 0, agora: em(1.9) }) === null, 'antes do dia 2, nada')
ok(passoVencido({ inicio, passo: 0, agora: em(2) }) === 1, 'no dia 2, a primeira')
ok(passoVencido({ inicio, passo: 1, agora: em(4.9) }) === null, 'a segunda espera o dia 5')
ok(passoVencido({ inicio, passo: 1, agora: em(30) }) === 2, 'rotina parada um mês: sai só a próxima, não todas')
ok(passoVencido({ inicio, passo: 3, agora: em(14) }) === 4, 'a quarta no dia 14')
ok(passoVencido({ inicio, passo: 4, agora: em(100) }) === null, 'depois da quarta, acabou')
ok(passoVencido({ inicio: 'data ruim', passo: 0 }) === null && passoVencido({ inicio, passo: -3, agora: em(50) }) === null && passoVencido({ inicio, passo: 1.5, agora: em(50) }) === null, 'entrada torta não envia nada')

// As mensagens.
const urlDaRegiao = 'https://palacio.cruzvermelhariodejaneiro.org/newsletter/regiao?t=' + 'a'.repeat(48)
const urlDeSaida = 'https://palacio.cruzvermelhariodejaneiro.org/newsletter/sair?t=' + 'a'.repeat(48)
ok(mensagemDaSequencia(0, { regiao: null, urlDaRegiao }) === null && mensagemDaSequencia(5, { regiao: 'rj', urlDaRegiao }) === null, 'passo fora de 1 a 4 não tem mensagem')
for (const regiao of ['rj', 'fora', null] as const) {
  for (let passo = 1; passo <= TOTAL_DE_PASSOS; passo++) {
    const m = mensagemDaSequencia(passo, { regiao, urlDaRegiao })!
    const e = emailDaSequencia({ mensagem: m, urlDeSaida })
    const nome = `passo ${passo}, região ${regiao ?? 'sem resposta'}`
    ok(m.assunto.length > 10 && m.assunto.length <= 60, `${nome}: assunto de até 60 letras (${m.assunto.length})`)
    ok(e.html.includes(urlDeSaida) && e.texto.includes(urlDeSaida), `${nome}: link de sair no HTML e no texto`)
    ok((e.html.match(/bgcolor="#cc0000"/g) ?? []).length === 1, `${nome}: um botão só`)
    ok(passo === 1 ? m.botao.url === urlDaRegiao : m.botao.url.startsWith('https://cruzvermelhariodejaneiro.org/') && m.botao.url.includes(`utm_campaign=sequencia-${passo}`), `${nome}: o botão leva ao site, com a origem marcada`)
    ok(!/[<>]/.test(m.paragrafos.join('') + m.titulo), `${nome}: texto sem marcação`)
    ok(!e.html.includes('undefined') && !e.texto.includes('undefined'), `${nome}: nada de "undefined" na mensagem`)
  }
}
const p3rj = mensagemDaSequencia(3, { regiao: 'rj', urlDaRegiao })!, p3fora = mensagemDaSequencia(3, { regiao: 'fora', urlDaRegiao })!, p3nada = mensagemDaSequencia(3, { regiao: null, urlDaRegiao })!
ok(p3rj.botao.url.includes('/matricula-cursos-presenciais/') && p3fora.botao.url.includes('/rcp-e-manobra-de-heimlich/'), 'a terceira: curso para o Rio, guia para fora')
ok(p3nada.botao.url === p3fora.botao.url && Boolean(p3nada.rodape?.url.includes('/matricula-cursos-presenciais/')), 'sem resposta: a de fora, com uma linha para quem é do Rio')
const p4rj = mensagemDaSequencia(4, { regiao: 'rj', urlDaRegiao })!, p4fora = mensagemDaSequencia(4, { regiao: 'fora', urlDaRegiao })!
ok(p4rj.botao.url.includes('/voluntariado/cadastro/') && p4fora.botao.url.includes('/doe/') && !p4fora.rodape, 'a quarta: voluntariado para o Rio, doação para fora')
ok(mensagemDaSequencia(2, { regiao: 'fora', urlDaRegiao })!.botao.url.endsWith('#minha-lista'), 'a segunda leva à lista da família, com a âncora no fim do endereço')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
