/**
 * Confere a série diária de inscrições da Newsletter. Rodar: npx tsx scripts/conferir-newsletter-crescimento.ts
 */
import { diaDeBrasilia, inscricoesPorDia, resumoDosDias, origemPorDia, temOrigemInformada } from '../lib/newsletter/crescimento'

let falhas = 0
function ok(condicao: boolean, nome: string) { if (!condicao) falhas++; console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`) }

ok(diaDeBrasilia('2026-11-29T01:30:00Z') === '2026-11-28', '22h30 de sábado em Brasília é sábado, não domingo')
ok(diaDeBrasilia('2026-11-29T03:00:00Z') === '2026-11-29', 'meia-noite de Brasília já é o dia seguinte')
ok(diaDeBrasilia('data ruim') === null, 'data inválida não vira dia')

const agora = new Date('2026-11-29T18:00:00Z')
const linhas = [
  { created_at: '2026-11-29T12:00:00Z', temWhatsapp: true },
  { created_at: '2026-11-29T02:00:00Z' },                  // 23h do dia 28 em Brasília
  { created_at: '2026-11-28T15:00:00Z', temWhatsapp: true },
  { created_at: '2026-11-20T15:00:00Z' },
  { created_at: '2026-10-30T15:00:00Z' },                  // o 31º dia para trás: fora
  { created_at: '2026-10-31T15:00:00Z' },                  // o 30º: dentro
  { created_at: 'data ruim' },
]
const serie = inscricoesPorDia(linhas, agora)
ok(serie.length === 30 && serie[29].chave === '2026-11-29' && serie[0].chave === '2026-10-31', '30 dias, do mais antigo a hoje')
ok(serie[29].quantos === 1 && serie[29].comWhatsapp === 1, 'hoje: 1 inscrição, com WhatsApp')
ok(serie[28].quantos === 2 && serie[28].comWhatsapp === 1, 'ontem: 2 (a das 23h entra), 1 com WhatsApp')
ok(serie[0].quantos === 1 && serie.reduce((s, d) => s + d.quantos, 0) === 5, 'o 30º dia entra, o 31º e a data ruim não')
ok(serie[29].rotulo === '29/11' && serie.every((d) => /^\d{2}\/\d{2}$/.test(d.rotulo)), 'rótulo dia/mês')
ok(new Set(serie.map((d) => d.chave)).size === 30, 'nenhum dia repetido nem pulado')
const r = resumoDosDias(serie)
ok(r.hoje === 1 && r.ontem === 2 && r.seteDias === 3 && r.seteAnteriores === 1, 'resumo: hoje, ontem, 7 dias e os 7 anteriores')
ok(inscricoesPorDia([], agora, 7).length === 7 && resumoDosDias([]).hoje === 0, 'lista vazia não quebra')
// Virada de horário de verão de outros países e fim de mês: a série continua com um dia por posição.
const marco = inscricoesPorDia([], new Date('2026-03-01T02:00:00Z'), 3)
ok(marco.map((d) => d.chave).join() === '2026-02-26,2026-02-27,2026-02-28', 'virada de mês vista de Brasília (ainda é 28/02 às 23h)')

// De onde vieram (30/11/2026): o dia se divide em medição aceita (e, nela, anúncio), recusada e não informada.
const agoraOrigem = new Date('2026-11-30T20:00:00Z')
const origem = origemPorDia([
  { created_at: '2026-11-30T12:21:00Z', medicao_aceita: true, visita_anuncio: 'google' },   // 09h21 em Brasília
  { created_at: '2026-11-30T12:39:00Z', medicao_aceita: true, visita_anuncio: null },       // busca orgânica
  { created_at: '2026-11-30T13:14:00Z', medicao_aceita: true, visita_anuncio: 'meta' },
  { created_at: '2026-11-30T03:58:00Z', medicao_aceita: false },                            // 00h58: sem o "sim"
  { created_at: '2026-11-30T02:30:00Z', medicao_aceita: true, visita_anuncio: 'google' },   // 23h30 do dia 29 em Brasília
  { created_at: '2026-11-29T15:00:00Z', medicao_aceita: null },                             // antes da mudança
  { created_at: '2026-11-29T16:00:00Z' },                                                   // manual: não informa
  { created_at: '2026-11-20T16:00:00Z', medicao_aceita: true, visita_anuncio: 'google' },   // fora dos 7 dias
], agoraOrigem)
const hojeO = origem[origem.length - 1], ontemO = origem[origem.length - 2]
ok(origem.length === 7 && hojeO.chave === '2026-11-30' && origem[0].chave === '2026-11-24', 'origem: 7 dias, do mais antigo a hoje')
ok(hojeO.quantos === 4 && hojeO.comMedicao === 3 && hojeO.semMedicao === 1 && hojeO.semInformacao === 0, 'origem hoje: 4 inscrições, 3 com medição e 1 sem')
ok(hojeO.anuncioGoogle === 1 && hojeO.anuncioMeta === 1, 'origem hoje: 1 do anúncio do Google e 1 da Meta')
ok(ontemO.quantos === 3 && ontemO.anuncioGoogle === 1 && ontemO.semInformacao === 2, 'origem ontem: a das 23h30 de Brasília entra no dia 29; as sem informação contam à parte')
ok(origem.reduce((s, d) => s + d.quantos, 0) === 7, 'origem: a de 20/11 fica fora dos 7 dias')
ok(origem.every((d) => d.comMedicao + d.semMedicao + d.semInformacao === d.quantos && d.anuncioGoogle + d.anuncioMeta <= d.comMedicao), 'origem: as partes somam o total, e anúncio só existe com medição')
ok(temOrigemInformada(origem) && !temOrigemInformada(origemPorDia([{ created_at: '2026-11-30T12:00:00Z', medicao_aceita: null }], agoraOrigem)), 'a tela só mostra a origem quando alguma inscrição já informa')
ok(inscricoesPorDia([], agoraOrigem, 7).map((d) => d.chave).join() === origem.map((d) => d.chave).join(), 'origem e gráfico diário usam os mesmos dias')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
