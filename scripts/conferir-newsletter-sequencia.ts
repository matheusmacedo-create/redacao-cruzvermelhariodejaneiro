/**
 * Confere a sequência de boas-vindas da newsletter: os dias, as variantes por região e as mensagens montadas.
 * Rodar: npx tsx scripts/conferir-newsletter-sequencia.ts
 */
import { DIAS_DA_SEQUENCIA, TOTAL_DE_PASSOS, etapaNoFunil, mensagemDaSequencia, passoVencido, regiaoDoDdd, rodadaSeguinte } from '../lib/newsletter/sequencia'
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
    ok(passo === 1 && regiao === null ? m.botao.url === urlDaRegiao : m.botao.url.startsWith('https://cruzvermelhariodejaneiro.org/') && m.botao.url.includes(`utm_campaign=sequencia-${passo}`), `${nome}: o botão leva ${passo === 1 && regiao === null ? 'à pergunta' : 'ao site, com a origem marcada'}`)
    ok(!/[<>]/.test(m.paragrafos.join('') + m.titulo), `${nome}: texto sem marcação`)
    ok(!e.html.includes('undefined') && !e.texto.includes('undefined'), `${nome}: nada de "undefined" na mensagem`)
  }
}
// A região pelo DDD (14/12/2026): quem deixou o WhatsApp não recebe a pergunta.
ok(regiaoDoDdd('5521987654321') === 'rj' && regiaoDoDdd('5522987654321') === 'rj' && regiaoDoDdd('5524987654321') === 'rj', 'DDD 21, 22 e 24: estado do Rio')
ok(regiaoDoDdd('5511987654321') === 'fora' && regiaoDoDdd('5551998665894') === 'fora' && regiaoDoDdd('5527987654321') === 'fora', 'outro DDD: fora do estado')
ok(regiaoDoDdd(null) === null && regiaoDoDdd('') === null && regiaoDoDdd('552133334444') === null && regiaoDoDdd('21987654321') === null, 'sem número, fixo ou sem o 55: sem região')
const p1sem = mensagemDaSequencia(1, { regiao: null, urlDaRegiao })!, p1rj = mensagemDaSequencia(1, { regiao: 'rj', urlDaRegiao })!, p1fora = mensagemDaSequencia(1, { regiao: 'fora', urlDaRegiao })!
ok(Boolean(p1sem.pergunta?.includes('estado do Rio')) && p1sem.botao.url === urlDaRegiao, 'a primeira, sem região: pergunta onde mora')
ok(!p1rj.pergunta?.includes('estado do Rio') && !p1fora.pergunta?.includes('estado do Rio') && p1rj.botao.url.includes('/quando-ligar-192/') && !p1rj.rodape && !emailDaSequencia({ mensagem: p1rj, urlDeSaida }).html.includes(urlDaRegiao), 'a primeira, com região: sem a pergunta, o botão é o guia do 192')
ok(p1rj.assunto === p1sem.assunto && JSON.stringify(p1rj.lista) === JSON.stringify(p1sem.lista), 'a primeira: o mesmo assunto e os mesmos números, com ou sem região')

const p3rj = mensagemDaSequencia(3, { regiao: 'rj', urlDaRegiao })!, p3fora = mensagemDaSequencia(3, { regiao: 'fora', urlDaRegiao })!, p3nada = mensagemDaSequencia(3, { regiao: null, urlDaRegiao })!
ok(p3rj.botao.url.includes('/matricula-cursos-presenciais/') && p3fora.botao.url.includes('/rcp-e-manobra-de-heimlich/'), 'a terceira: curso para o Rio, guia para fora')
ok(p3nada.botao.url === p3fora.botao.url && Boolean(p3nada.rodape?.url.includes('/matricula-cursos-presenciais/')), 'sem resposta: a de fora, com uma linha para quem é do Rio')
const p4rj = mensagemDaSequencia(4, { regiao: 'rj', urlDaRegiao })!, p4fora = mensagemDaSequencia(4, { regiao: 'fora', urlDaRegiao })!
ok(p4rj.botao.url.includes('/voluntariado/cadastro/') && p4fora.botao.url.includes('/doe/') && !p4fora.rodape, 'a quarta: voluntariado para o Rio, doação para fora')
ok(mensagemDaSequencia(2, { regiao: 'fora', urlDaRegiao })!.botao.url.endsWith('#minha-lista'), 'a segunda leva à lista da família, com a âncora no fim do endereço')

// A etapa no funil, na lista de inscritos.
const linha = (passo: number, extra: Partial<{ enviado_em: string | null; regiao: 'rj' | 'fora' | null }> = {}) =>
  ({ inicio: inicio.toISOString(), passo, enviado_em: passo > 0 ? em(1).toISOString() : null, regiao: null, ...extra })
const base = { estado: 'confirmado', ligada: true, entrouAntes: false }
const semLinha = etapaNoFunil({ ...base, funil: null, entrouAntes: true })
ok(semLinha.tipo === 'fora' && semLinha.detalhe.includes('antes'), 'sem linha: fora da sequência, porque entrou antes')
ok(etapaNoFunil({ ...base, funil: linha(4, { enviado_em: null, regiao: 'rj' }) }).tipo === 'fora', 'só respondeu a região, sem envio: fora da sequência')
const fila = etapaNoFunil({ ...base, funil: linha(0) })
// inicio às 12:00 UTC; a rotina roda às 13:40 UTC: a mensagem que vence às 12:00 sai às 13:40 do mesmo dia.
const rodada = (dias: number) => new Date(em(dias).getTime() + 100 * 60_000).toISOString()
ok(rodadaSeguinte(Date.parse('2026-12-03T14:00:00Z')) === Date.parse('2026-12-04T13:40:00Z') && rodadaSeguinte(Date.parse('2026-12-03T13:40:00Z')) === Date.parse('2026-12-03T13:40:00Z'), 'venceu depois da rotina do dia: sai na do dia seguinte')
ok(fila.tipo === 'fila' && fila.proximaEm === rodada(2) && fila.regiao === '', 'na fila: a primeira no dia 2, sem falar de região')
const meio = etapaNoFunil({ ...base, funil: linha(2) })
ok(meio.rotulo === 'Recebeu 2 de 4' && meio.proximaEm === rodada(9) && meio.regiao === 'Não respondeu onde mora', 'recebeu 2: a terceira no dia 9')
ok(etapaNoFunil({ ...base, funil: linha(1, { regiao: 'rj' }) }).regiao === 'Mora no estado do Rio', 'região respondida aparece')
ok(etapaNoFunil({ ...base, funil: { ...linha(1), regiaoPeloDdd: 'rj' } }).regiao === 'DDD do estado do Rio' && etapaNoFunil({ ...base, funil: { ...linha(1), regiaoPeloDdd: 'fora' } }).regiao === 'DDD de fora do estado do Rio', 'sem resposta, com DDD: a região pelo DDD')
ok(etapaNoFunil({ ...base, funil: { ...linha(1, { regiao: 'fora' }), regiaoPeloDdd: 'rj' } }).regiao === 'Mora fora do estado do Rio', 'a resposta vale mais que o DDD')
ok(etapaNoFunil({ ...base, funil: { ...linha(0), regiaoPeloDdd: 'rj' } }).regiao === 'DDD do estado do Rio', 'na fila, com DDD: a região já aparece')
ok(etapaNoFunil({ ...base, funil: linha(4) }).tipo === 'concluiu', 'as quatro: concluiu')
ok(etapaNoFunil({ ...base, ligada: false, funil: linha(1) }).proximaEm === null, 'sequência desligada: não promete data')
ok(etapaNoFunil({ ...base, estado: 'descadastrado', funil: linha(1) }).tipo === 'parada', 'saiu da lista: parada')
ok(etapaNoFunil({ ...base, estado: 'pendente', funil: linha(0) }).detalhe.includes('confirmar'), 'sem confirmar: espera a confirmação')
ok(etapaNoFunil({ ...base, funil: linha(9 as number) }).recebidas === 4 && etapaNoFunil({ ...base, funil: linha(-2) }).recebidas === 0, 'passo torto fica entre 0 e 4')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
