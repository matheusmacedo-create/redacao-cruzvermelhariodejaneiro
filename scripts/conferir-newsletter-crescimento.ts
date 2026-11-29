/**
 * Confere a série diária de inscrições da Newsletter. Rodar: npx tsx scripts/conferir-newsletter-crescimento.ts
 */
import { diaDeBrasilia, inscricoesPorDia, resumoDosDias } from '../lib/newsletter/crescimento'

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

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
