/**
 * Confere o número de WhatsApp da newsletter: o que vale como pedido de saída, as formas do número na lista e o que
 * ele responde.
 * Rodar: npx tsx scripts/conferir-newsletter-numero.ts
 */
import { FALAS_DA_NEWSLETTER, numerosDoInscrito, pedeParaSair } from '../lib/newsletter/whatsapp-regras'

let falhas = 0
function ok(condicao: boolean, nome: string) {
  if (!condicao) falhas++
  console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`)
}

// O pedido de saída.
for (const t of ['SAIR', 'sair', ' Sair. ', 'SAIR!', 'SAIR.', '*sair*', 'Parar', 'PARE', 'cancelar', 'Descadastrar', 'stop', 'Chega!', 'quero sair', 'Me tira da lista', 'Não quero mais receber', 'nao quero mais']) {
  ok(pedeParaSair(t), `"${t}" é pedido de saída`)
}
for (const t of ['SAIR por favor', 'parar, obrigado', 'Sair da newsletter', 'Sair da lista, por favor', 'Não quero mais, obrigada', 'parem de me mandar mensagem', 'Não quero receber mensagens por aqui', 'Por favor, me remova da lista', 'Pare de enviar mensagens. Obrigado!']) {
  ok(pedeParaSair(t), `"${t}" é pedido de saída (com cortesia ou palavras do assunto)`)
}
for (const t of ['', '   ', 'Oi', 'Obrigado', 'Obrigado pelo guia', 'Como faço para sair de casa na enchente?', 'Parar de chover agora?', 'Sair de casa agora?', 'Quero saber dos cursos', 'não quero perder o próximo guia, quando sai?', 'Cancelar matrícula', 'Preciso cancelar a matrícula do meu filho no curso']) {
  ok(!pedeParaSair(t), `"${t}" não é pedido de saída`)
}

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
