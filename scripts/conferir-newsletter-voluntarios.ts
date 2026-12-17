/**
 * Confere quem a newsletter reconhece como voluntário, para deixar fora da venda (lib/newsletter/voluntarios.ts), e
 * como a lista de inscritos mostra essa pessoa na sequência de boas-vindas.
 * Rodar: npx tsx scripts/conferir-newsletter-voluntarios.ts
 */
import { chaveDoCelular, ehVoluntario, listaDeVoluntarios } from '../lib/newsletter/voluntarios'
import { etapaNoFunil } from '../lib/newsletter/sequencia'

let falhas = 0
function ok(condicao: boolean, nome: string) {
  if (!condicao) falhas++
  console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`)
}

// O celular.
ok(chaveDoCelular('5521987654321') === '21987654321', 'o número da lista (55 + DDD + número) vira DDD + número')
ok(chaveDoCelular('(21) 98765-4321') === '21987654321', 'o telefone digitado no cadastro, com parênteses e traço')
ok(chaveDoCelular('+55 21 98765-4321') === '21987654321', 'o telefone com +55 na frente')
ok(chaveDoCelular('021 98765-4321') === '21987654321', 'o telefone com o 0 da operadora na frente')
ok(chaveDoCelular('(21) 2233-4455') === null && chaveDoCelular('2122334455') === null, 'fixo não conta')
ok(chaveDoCelular('') === null && chaveDoCelular(null) === null && chaveDoCelular('987654321') === null, 'vazio ou sem DDD não conta')
ok(chaveDoCelular('5501987654321') === null, 'DDD que não existe (01) não conta')

// A lista de comparação.
const cadastro = listaDeVoluntarios([
  { email: ' Maria.Souza@Exemplo.com ', telefone: '(21) 98765-4321' },
  { email: '', telefone: '21 3333-4444' },
  { email: null, telefone: null },
  { email: 'sem-arroba', telefone: '24 99876-5432' },
])
ok(cadastro.emails.size === 1 && cadastro.emails.has('maria.souza@exemplo.com'), 'e-mail em minúsculas e sem espaço; vazio e sem @ ficam de fora')
ok(cadastro.celulares.size === 2 && cadastro.celulares.has('21987654321') && cadastro.celulares.has('24998765432'), 'só celulares entram, fixo fica de fora')

// Quem é voluntário.
const vazio = listaDeVoluntarios([])
ok(ehVoluntario({ origem: 'voluntariado', email: 'x@y.com' }, vazio), 'entrou pelo cadastro de voluntário do site: voluntário, mesmo fora do cadastro do Palácio')
ok(ehVoluntario({ origem: 'materia', email: 'MARIA.souza@exemplo.com' }, cadastro), 'entrou por uma matéria e está no cadastro com o mesmo e-mail: voluntário')
ok(ehVoluntario({ origem: 'popup', email: 'outra@exemplo.com', whatsapp: '5521987654321' }, cadastro), 'e-mail diferente, mesmo celular: voluntário')
ok(ehVoluntario({ origem: 'whatsapp', email: null, whatsapp: '5524998765432' }, cadastro), 'inscrito só pelo WhatsApp, com o celular do cadastro: voluntário')
ok(!ehVoluntario({ origem: 'materia', email: 'outra@exemplo.com', whatsapp: '5521911112222' }, cadastro), 'nem e-mail nem celular no cadastro: não é voluntário')
ok(!ehVoluntario({ origem: 'home', email: null, whatsapp: null }, cadastro), 'sem e-mail e sem celular: não é voluntário')
ok(!ehVoluntario({ origem: 'materia', email: 'sem-arroba' }, cadastro), 'e-mail torto não casa com nada')

// Na lista de inscritos.
const base = { estado: 'confirmado', ligada: true, entrouAntes: false }
const linha = (passo: number) => ({ inicio: '2026-12-01T12:00:00Z', passo, enviado_em: passo ? '2026-12-03T13:40:00Z' : null, regiao: null })
const naFila = etapaNoFunil({ ...base, funil: linha(0), voluntario: true })
ok(naFila.tipo === 'fora' && naFila.proximaEm === null && naFila.detalhe.includes('Voluntário'), 'voluntário na fila: fora da sequência, sem data prometida')
const meio = etapaNoFunil({ ...base, funil: linha(12), voluntario: true })
ok(meio.tipo === 'parada' && meio.recebidas === 2 && meio.rotulo === 'Recebeu 2 de 10' && meio.proximaEm === null, 'voluntário que recebeu 2: parado ali, sem próxima')
ok(etapaNoFunil({ ...base, funil: linha(20), voluntario: true }).tipo === 'concluiu', 'voluntário que já recebeu as 10: continua como concluiu')
ok(etapaNoFunil({ ...base, funil: null, voluntario: true }).detalhe.includes('Voluntário'), 'voluntário sem linha: o motivo é ser voluntário')
ok(etapaNoFunil({ ...base, funil: linha(12) }).tipo === 'andamento', 'quem não é voluntário segue como antes')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
