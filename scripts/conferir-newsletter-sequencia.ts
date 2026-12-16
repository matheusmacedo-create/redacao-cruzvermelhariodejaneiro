/**
 * Confere a sequência de boas-vindas da newsletter (16/12/2026): os dias, a ponte da sequência antiga, o ritmo de
 * quem está atrasado, as mensagens montadas e a etapa na lista de inscritos.
 * Rodar: npx tsx scripts/conferir-newsletter-sequencia.ts
 */
import {
  DIAS_DA_SEQUENCIA, PRIMEIRO_PASSO, TOTAL_DE_PASSOS, ULTIMO_PASSO, aindaNaSequencia, etapaNoFunil, mensagemDaSequencia,
  passoVencido, ponte, proximaMensagem, regiaoDoDdd, rodadaSeguinte,
} from '../lib/newsletter/sequencia'
import { emailDaSequencia, emailDeBoasVindas, emailDoMaterial } from '../lib/newsletter/modelo'
import { KIT_DE_EMERGENCIA } from '../lib/newsletter/materiais'

let falhas = 0
function ok(condicao: boolean, nome: string) {
  if (!condicao) falhas++
  console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`)
}
const dia = 86_400_000
const inicio = new Date('2026-12-01T12:00:00Z')
const em = (dias: number) => new Date(inicio.getTime() + dias * dia)
const rodada = (dias: number) => new Date(rodadaSeguinte(em(dias).getTime()))

// Os dias.
ok(TOTAL_DE_PASSOS === 10 && DIAS_DA_SEQUENCIA.join(',') === '2,4,7,9,11,14,16,18,21,23', 'dez mensagens, nos dias 2, 4, 7, 9, 11, 14, 16, 18, 21 e 23')
ok(PRIMEIRO_PASSO === 11 && ULTIMO_PASSO === 20, 'os passos novos vão de 11 a 20 (o banco aceita de 0 a 20)')
// No máximo 3 por semana: em qualquer janela de 7 dias da tabela, no máximo 3 mensagens.
const semana = Math.max(...DIAS_DA_SEQUENCIA.map((d) => DIAS_DA_SEQUENCIA.filter((x) => x >= d && x < d + 7).length))
ok(semana <= 3, `no máximo 3 por semana na tabela (pior janela: ${semana})`)

// A ponte da sequência antiga.
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
ok(igual(ponte(0, false), { enviar: 11, gravar: 11 }), 'na fila: a primeira é o engasgo')
ok(igual(ponte(1, true), { enviar: 11, gravar: 11 }), 'antiga 1 (o 192): segue para o engasgo')
ok(igual(ponte(2, true), { enviar: 11, gravar: 12 }), 'antiga 2 (o kit): recebe o engasgo e pula o kit')
ok(igual(ponte(3, true), { enviar: 13, gravar: 13 }) && igual(ponte(4, true), { enviar: 13, gravar: 13 }), 'antiga 3 ou 4: segue do emblema')
ok(igual(ponte(15, true), { enviar: 16, gravar: 16 }), 'na nova: a seguinte')
ok(ponte(20, true) === null, 'depois da 20, acabou')
ok(ponte(4, false) === null && ponte(20, false) === null, 'passo sem envio (só a resposta da pergunta antiga): fora')
ok(ponte(7, true) === null && ponte(-1, false) === null && ponte(1.5, true) === null, 'passo torto: nada')
ok(aindaNaSequencia(0, null) && aindaNaSequencia(3, '2026-12-03T13:40:00Z') && !aindaNaSequencia(20, '2026-12-03T13:40:00Z') && !aindaNaSequencia(4, null), 'quem ainda tem o que receber')

// Quando vence.
ok(passoVencido({ inicio, passo: 0, agora: em(1.9) }) === null, 'antes do dia 2, nada')
ok(igual(passoVencido({ inicio, passo: 0, agora: em(2) }), { passo: 11, gravar: 11 }), 'no dia 2, o engasgo')
ok(passoVencido({ inicio, passo: 11, enviadoEm: em(2), agora: em(3.9) }) === null, 'o kit espera o dia 4')
ok(igual(passoVencido({ inicio, passo: 11, enviadoEm: em(2), agora: em(4) }), { passo: 12, gravar: 12 }), 'no dia 4, o kit')
ok(igual(passoVencido({ inicio, passo: 19, enviadoEm: em(21), agora: em(23) }), { passo: 20, gravar: 20 }), 'no dia 23, o segundo pedido')
ok(passoVencido({ inicio, passo: 20, enviadoEm: em(23), agora: em(100) }) === null, 'depois do segundo pedido, acabou')
ok(passoVencido({ inicio: 'data ruim', passo: 0 }) === null, 'data torta: nada')
// A rotina roda na mesma hora todo dia, e o envio é gravado segundos depois: a folga não deixa escorregar um dia.
const envio = new Date(rodada(2).getTime() + 20_000)
ok(igual(passoVencido({ inicio, passo: 11, enviadoEm: envio, agora: rodada(4) }), { passo: 12, gravar: 12 }), 'envio gravado segundos depois da rodada: a seguinte sai na rodada certa')
// Atrasado: uma por rodada, no ritmo da tabela, sem rajada.
ok(igual(passoVencido({ inicio, passo: 11, enviadoEm: em(30), agora: em(30.5) }), null), 'atrasado que acabou de receber: espera o intervalo')
ok(igual(passoVencido({ inicio, passo: 11, enviadoEm: em(30), agora: em(32) }), { passo: 12, gravar: 12 }), 'atrasado: a seguinte, dois dias depois (o intervalo da tabela)')
ok(proximaMensagem({ inicio, passo: 12, enviadoEm: em(30) })!.venceEm >= em(33).getTime() - 3_600_000, 'do kit ao emblema, o intervalo é de 3 dias, como na tabela')
// Quem vem da antiga: o primeiro e-mail novo respeita o intervalo desde o último antigo.
const antigo = { inicio: em(-40), passo: 4, enviadoEm: em(-26) }
ok(igual(passoVencido({ ...antigo, agora: em(0) }), { passo: 13, gravar: 13 }), 'quem terminou a antiga há tempo: o emblema na primeira rodada')
ok(passoVencido({ inicio: em(-10), passo: 2, enviadoEm: em(-1), agora: em(0) }) === null, 'quem recebeu a antiga ontem: espera o intervalo')
// Simula a rotina: atrasado nunca recebe mais de 3 por semana.
{
  let passo = 4, enviado: Date | null = em(-26)
  const envios: number[] = []
  for (let d = 0; d < 60; d++) {
    const agora = rodada(d)
    const v = passoVencido({ inicio: em(-40), passo, enviadoEm: enviado, agora })
    if (v) { passo = v.gravar; enviado = new Date(agora.getTime() + 20_000); envios.push(d) }
  }
  const pior = Math.max(...envios.map((d) => envios.filter((x) => x >= d && x < d + 7).length))
  ok(envios.length === 8 && passo === 20, `quem terminou a antiga recebe as 8 que faltam (recebeu ${envios.length})`)
  ok(pior <= 3, `e no máximo 3 por semana (pior janela: ${pior})`)
}

// As mensagens.
ok(mensagemDaSequencia(0) === null && mensagemDaSequencia(1) === null && mensagemDaSequencia(10) === null && mensagemDaSequencia(21) === null, 'passo fora de 11 a 20 não tem mensagem')
const todas = Array.from({ length: TOTAL_DE_PASSOS }, (_, i) => mensagemDaSequencia(PRIMEIRO_PASSO + i)!)
ok(todas.every(Boolean), 'as dez existem')
ok(todas.filter((m) => m.pedido).map((m) => m.passo).join(',') === '15,20', 'dois pedidos: o quinto e o décimo')
ok(todas.slice(0, 4).every((m) => !m.pedido), 'as quatro primeiras só dão')
ok(new Set(todas.map((m) => m.assunto)).size === 10, 'dez assuntos diferentes')
for (const m of todas) {
  const modelo = emailDaSequencia({ mensagem: m, urlDeSaida: 'https://palacio.cruzvermelhariodejaneiro.org/newsletter/sair?t=' + 'b'.repeat(48) })
  ok(m.botao.url.startsWith('https://cruzvermelhariodejaneiro.org/') && m.botao.url.includes(`utm_campaign=sequencia-${m.passo}`), `${m.passo}: o botão vai ao site, com a origem marcada`)
  ok((modelo.html.match(/role="presentation"[^>]*>\s*<tr>\s*<td[^>]*>\s*<a /g) ?? []).length <= 1 && modelo.html.includes(m.botao.rotulo), `${m.passo}: um botão só`)
  ok(m.assunto.length <= 60, `${m.passo}: assunto cabe no celular (${m.assunto.length})`)
  ok(!/Cruz Vermelha RJ/.test(modelo.html + modelo.texto), `${m.passo}: sem "Cruz Vermelha RJ"`)
  ok(modelo.texto.includes(m.botao.url) && modelo.texto.includes('Sair da lista'), `${m.passo}: a versão em texto tem o link e a saída`)
}
ok(mensagemDaSequencia(12)!.botao.url.endsWith('#minha-lista'), 'o kit leva à lista da família, com a âncora no fim do endereço')
ok(mensagemDaSequencia(15)!.botao.url.includes('/doe/') && mensagemDaSequencia(20)!.botao.url.includes('/doe/'), 'os pedidos levam à página de doação')
ok(mensagemDaSequencia(17)!.paragrafos.join(' ').includes('aclamado') && !mensagemDaSequencia(17)!.paragrafos.join(' ').includes('presidiu'), '1908: Oswaldo Cruz foi aclamado, não presidiu (/historia/)')
const queimadura = emailDaSequencia({ mensagem: mensagemDaSequencia(14)!, urlDeSaida: 'https://x/sair' })
ok(queimadura.html.indexOf('Não fure') < queimadura.html.indexOf('precisa de atendimento') && queimadura.html.indexOf('precisa de atendimento') < queimadura.html.indexOf('Ler o guia'), 'parágrafos depois da lista: entre a lista e o botão')
ok(!queimadura.texto.includes('bolhas. \n'), 'item sem complemento não deixa espaço sobrando')

// A boas-vindas: os números antes do convite.
const saida = 'https://palacio.cruzvermelhariodejaneiro.org/newsletter/sair?t=' + 'b'.repeat(48)
const comCelular = emailDeBoasVindas({ nome: 'Maria', urlDeSaida: saida, comWhatsapp: true })
const semCelular = emailDeBoasVindas({ nome: 'Maria', urlDeSaida: saida })
ok(comCelular.assunto === 'Inscrição feita: salve estes números', 'boas-vindas: o assunto novo')
ok(comCelular.html.indexOf('Salve estes números') < comCelular.html.indexOf('O que chega por aqui') && comCelular.html.indexOf('O que chega por aqui') < comCelular.html.indexOf('Quero doar'), 'boas-vindas: os números vêm antes do que chega e do convite')
ok(['tel:192', 'tel:193', 'tel:199', '(21) 92367-9249', 'https://wa.me/5521923679249?text=Oi', 'não atende emergência'].every((t) => comCelular.html.includes(t)), 'boas-vindas: 192, 193, 199 e o WhatsApp, com o aviso de que ele não atende emergência')
ok(comCelular.html.includes('É deste número que chegam') && !comCelular.html.includes('Mande um oi'), 'com celular: as mensagens vêm deste número')
ok(semCelular.html.includes('Mande um oi') && semCelular.html.includes('Quero receber') && !semCelular.html.includes('É deste número'), 'sem celular: o convite para mandar um oi')
ok(comCelular.texto.includes('SALVE ESTES NÚMEROS') && comCelular.texto.includes('- 192, SAMU:') && comCelular.texto.includes('wa.me/5521923679249'), 'boas-vindas em texto: os números e o WhatsApp')
ok((comCelular.html.match(/Quero doar/g) ?? []).length >= 1 && !/Cruz Vermelha RJ/.test(comCelular.html), 'boas-vindas: um convite, sem "Cruz Vermelha RJ"')

// O material, para quem acabou de entrar: o WhatsApp depois do material, sem roubar o botão.
const material = emailDoMaterial({ material: KIT_DE_EMERGENCIA, urlBaixar: KIT_DE_EMERGENCIA.arquivo, urlDeSaida: saida, entraDireto: true, comWhatsapp: true })
ok(material.html.includes('Salve no celular o WhatsApp da newsletter') && material.html.indexOf(KIT_DE_EMERGENCIA.email.botao) < material.html.indexOf('Salve no celular'), 'material de quem entrou agora: o WhatsApp depois do botão do material')
const jaInscrito = emailDoMaterial({ material: KIT_DE_EMERGENCIA, urlBaixar: KIT_DE_EMERGENCIA.arquivo, urlDeSaida: saida, jaInscrito: true })
ok(!jaInscrito.html.includes('Salve no celular'), 'quem já estava na lista: o material sem o pedido do WhatsApp')

// A região: só aparece na lista, não escolhe mais a mensagem.
ok(regiaoDoDdd('5521987654321') === 'rj' && regiaoDoDdd('5524987654321') === 'rj' && regiaoDoDdd('5511987654321') === 'fora' && regiaoDoDdd(null) === null && regiaoDoDdd('552133334444') === null, 'região pelo DDD')

// A etapa no funil, na lista de inscritos.
const linha = (passo: number, extra: Partial<{ enviado_em: string | null; regiao: 'rj' | 'fora' | null }> = {}) =>
  ({ inicio: inicio.toISOString(), passo, enviado_em: passo > 0 ? rodada(2).toISOString() : null, regiao: null, ...extra })
const base = { estado: 'confirmado', ligada: true, entrouAntes: false }
const semLinha = etapaNoFunil({ ...base, funil: null, entrouAntes: true })
ok(semLinha.tipo === 'fora' && semLinha.detalhe.includes('antes'), 'sem linha, inscrito antes de ligar: fora, e diz por quê')
ok(etapaNoFunil({ ...base, funil: linha(4, { enviado_em: null, regiao: 'rj' }) }).tipo === 'fora', 'só respondeu a região (passo 4 sem envio): fora')
ok(etapaNoFunil({ ...base, funil: linha(20, { enviado_em: null, regiao: 'rj' }) }).tipo === 'fora', 'só respondeu a região (passo 20 sem envio): fora')
const fila = etapaNoFunil({ ...base, funil: linha(0) })
ok(fila.tipo === 'fila' && fila.rotulo === 'Na fila' && fila.recebidas === 0 && fila.proximaEm === rodada(2).toISOString(), 'na fila: a primeira na rodada do dia 2')
const meio = etapaNoFunil({ ...base, funil: linha(12) })
ok(meio.tipo === 'andamento' && meio.recebidas === 2 && meio.rotulo === 'Recebeu 2 de 10' && meio.detalhe === '3ª de 10', 'recebeu duas: "Recebeu 2 de 10", a próxima é a 3ª')
const antiga = etapaNoFunil({ ...base, funil: linha(3) })
ok(antiga.tipo === 'andamento' && antiga.rotulo === 'Da sequência antiga' && antiga.recebidas === 2, 'da antiga, depois do kit: segue do emblema (2 ficaram para trás)')
ok(etapaNoFunil({ ...base, funil: linha(20) }).tipo === 'concluiu' && etapaNoFunil({ ...base, funil: linha(20) }).rotulo === 'Concluiu: 10 de 10', 'as dez: concluiu')
ok(etapaNoFunil({ ...base, funil: linha(4) }).tipo === 'andamento', 'quem concluiu a antiga continua na nova')
ok(etapaNoFunil({ ...base, funil: linha(1, { regiao: 'rj' }) }).regiao === 'Mora no estado do Rio', 'região respondida aparece')
ok(etapaNoFunil({ ...base, funil: { ...linha(11), regiaoPeloDdd: 'fora' } }).regiao === 'DDD de fora do estado do Rio', 'sem resposta, com DDD: a região pelo DDD')
ok(etapaNoFunil({ ...base, ligada: false, funil: linha(11) }).proximaEm === null, 'sequência desligada: não promete data')
ok(etapaNoFunil({ ...base, estado: 'descadastrado', funil: linha(11) }).tipo === 'parada', 'saiu da lista: parada')
ok(etapaNoFunil({ ...base, estado: 'pendente', funil: linha(0) }).detalhe.includes('confirmar'), 'sem confirmar: espera a confirmação')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
