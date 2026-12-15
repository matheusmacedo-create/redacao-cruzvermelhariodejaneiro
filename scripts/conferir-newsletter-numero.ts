/**
 * Confere o número de WhatsApp da newsletter: o que vale como pedido de saída, as formas do número na lista e o que
 * ele responde.
 * Rodar: npx tsx scripts/conferir-newsletter-numero.ts
 */
import {
  BOTOES_DA_NEWSLETTER, BOTOES_DO_CONVITE, CONVITES_DA_NEWSLETTER, CONVITE_ATUAL, FALAS_DA_NEWSLETTER, aceiteDoToque, numerosDoInscrito, pedeParaContinuar,
  pedeParaSair, tocouEmAgoraNao,
} from '../lib/newsletter/whatsapp-regras'
import { LIMITES_DO_INTERATIVO, objetoInterativo } from '../lib/whatsapp/regras'

let falhas = 0
function ok(condicao: boolean, nome: string) {
  if (!condicao) falhas++
  console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`)
}

// O pedido de saída.
for (const t of ['SAIR', 'sair', ' Sair. ', 'SAIR!', 'SAIR.', '*sair*', 'Parar', 'PARE', 'cancelar', 'Descadastrar', 'stop', 'Chega!', 'quero sair', 'Me tira da lista', 'Não quero mais receber', 'nao quero mais']) {
  ok(pedeParaSair(t), `"${t}" é pedido de saída`)
}
for (const t of ['SAIR por favor', 'parar, obrigado', 'Sair da newsletter', 'Sair da lista, por favor', 'Não quero mais, obrigada', 'parem de me mandar mensagem', 'Não quero receber mensagens por aqui', 'Por favor, me remova da lista', 'Pare de enviar mensagens. Obrigado!', 'Não quero continuar recebendo', 'não quero continuar', 'Não quero mais continuar recebendo, obrigada']) {
  ok(pedeParaSair(t), `"${t}" é pedido de saída (com cortesia ou palavras do assunto)`)
}
for (const t of ['', '   ', 'Oi', 'Obrigado', 'Obrigado pelo guia', 'Como faço para sair de casa na enchente?', 'Parar de chover agora?', 'Sair de casa agora?', 'Quero saber dos cursos', 'não quero perder o próximo guia, quando sai?', 'Cancelar matrícula', 'Preciso cancelar a matrícula do meu filho no curso', 'Não quero continuar o curso', 'Continuar recebendo']) {
  ok(!pedeParaSair(t), `"${t}" não é pedido de saída`)
}

// O "continuar recebendo".
for (const t of ['continuar', 'Continuar recebendo', 'Quero continuar, obrigada', 'pode continuar']) {
  ok(pedeParaContinuar(t) && !pedeParaSair(t), `"${t}" é pedido para continuar, e não de saída`)
}
for (const t of ['', 'Oi', 'continuar o curso', 'Quero continuar o curso de primeiros socorros', 'sair', 'não quero continuar']) {
  ok(!pedeParaContinuar(t), `"${t}" não é pedido para continuar`)
}

// Os botões da apresentação: cabem na Meta, e o id de cada um é a frase que o número já entende.
const botoes = BOTOES_DA_NEWSLETTER.tipo === 'botoes' ? BOTOES_DA_NEWSLETTER.botoes : []
ok(botoes.length === 2 && botoes.every((b) => b.titulo.length <= LIMITES_DO_INTERATIVO.tituloDoBotao), 'dois botões, com o título no limite da Meta')
ok(pedeParaContinuar(botoes[0]?.id ?? '') && pedeParaSair(botoes[1]?.id ?? ''), 'o toque em cada botão vale como a frase digitada')
ok(objetoInterativo(FALAS_DA_NEWSLETTER.apresentacao, BOTOES_DA_NEWSLETTER) !== null, 'a apresentação com os botões é um interativo válido')
ok(FALAS_DA_NEWSLETTER.continua.includes('responda SAIR'), 'a confirmação de que continua diz como sair')

// O convite de quem não está na lista: o texto é a autorização, e só o toque no botão dele inscreve.
const convite = CONVITES_DA_NEWSLETTER[CONVITE_ATUAL]
ok(!!convite && convite.includes('Quero receber') && convite.includes('responda SAIR') && convite.includes('/privacidade/'),
  'o convite diz o que o toque autoriza, como sair e onde está a política de privacidade')
ok(/cursos/.test(convite) && /doa[cç][oõ]es/.test(convite), 'o convite avisa que vêm convites para cursos e doações (o que a esteira vai mandar)')
ok(!/Cruz Vermelha RJ/.test(convite + Object.values(FALAS_DA_NEWSLETTER).join(' ')), 'nenhuma fala usa "Cruz Vermelha RJ"')
const doConvite = BOTOES_DO_CONVITE.tipo === 'botoes' ? BOTOES_DO_CONVITE.botoes : []
ok(doConvite[0]?.id === CONVITE_ATUAL && doConvite.every((b) => b.titulo.length <= LIMITES_DO_INTERATIVO.tituloDoBotao && b.id.length <= LIMITES_DO_INTERATIVO.id),
  'o botão "Quero receber" leva a versão do convite, e os botões cabem na Meta')
ok(objetoInterativo(convite, BOTOES_DO_CONVITE) !== null, 'o convite com os botões é um interativo válido')
ok(aceiteDoToque({ texto: CONVITE_ATUAL, toque: true }) === convite, 'o toque em "Quero receber" devolve o texto que a pessoa leu')
ok(aceiteDoToque({ texto: CONVITE_ATUAL, toque: false }) === null, 'digitar a versão do convite não inscreve: só o toque')
ok(aceiteDoToque({ texto: 'quero receber', toque: false }) === null && aceiteDoToque({ texto: 'quero receber', toque: true }) === null, '"quero receber" digitado não inscreve: recebe o convite para ler antes')
ok(aceiteDoToque({ texto: 'constructor', toque: true }) === null && aceiteDoToque({ texto: 'toString', toque: true }) === null, 'nome de propriedade do objeto não vale como versão')
ok(tocouEmAgoraNao({ texto: 'agora-nao', toque: true }) && !tocouEmAgoraNao({ texto: 'agora-nao', toque: false }), '"Agora não" só pelo toque')
ok(!pedeParaSair(CONVITE_ATUAL) && !pedeParaContinuar(CONVITE_ATUAL) && !pedeParaSair('agora-nao'), 'os ids do convite não valem como sair nem continuar')
ok(FALAS_DA_NEWSLETTER.inscrito.includes('Salve este número') && FALAS_DA_NEWSLETTER.inscrito.includes('responda SAIR'), 'a confirmação da inscrição pede para salvar o número e diz como sair')

// As formas do número.
ok(numerosDoInscrito('5521987654321').join() === '5521987654321', 'com o 9: a própria forma')
ok(numerosDoInscrito('+55 (21) 98765-4321').join() === '5521987654321', 'com sinais: só os dígitos')
ok(numerosDoInscrito('552187654321').join() === '5521987654321', 'sem o 9 (como a Meta às vezes entrega): acrescenta o 9')
ok(numerosDoInscrito('12053412375').length === 0 && numerosDoInscrito('').length === 0 && numerosDoInscrito('5501987654321').length === 0, 'número de fora do Brasil, vazio ou com DDD inválido: nenhuma forma')

// O que o número responde.
const a = FALAS_DA_NEWSLETTER.apresentacao
ok(a.includes('Cruz Vermelha Brasileira Rio de Janeiro') && !/Cruz Vermelha RJ/.test(a), 'a apresentação usa o nome inteiro da filial')
ok(a.includes('responda SAIR') && !/mensagens por m[eê]s/.test(a), 'a apresentação diz como sair, sem prometer quantas mensagens')
ok(a.includes('Salve este número nos seus contatos') && !/para receber/.test(a), 'a apresentação pede para salvar o número, sem prometer que isso muda a entrega')
ok(FALAS_DA_NEWSLETTER.saiu.includes('e-mail') && FALAS_DA_NEWSLETTER.indisponivel.includes('SAIR'), 'a confirmação fala do e-mail; a falha diz como tentar de novo')
ok(Object.values(FALAS_DA_NEWSLETTER).every((t) => t.length <= 1024), 'cada resposta cabe numa mensagem')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
