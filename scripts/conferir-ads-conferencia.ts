/**
 * Confere a conferência diária do Google Ads: `npx tsx scripts/conferir-ads-conferencia.ts`. Sem banco e sem rede: as
 * janelas de datas no fuso da conta, as consultas, a leitura das respostas da API (camelCase, int64 como texto), a
 * taxa de cliques, as palavras fracas, o veredito e a sugestão. Por fim, o código: o módulo é puro, a rotina confere o
 * CRON_SECRET, a action confere a permissão e nada aqui grava no Google. Sai com código 1 se algo estiver errado.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  CTR_MINIMO, agruparMudancas, avisoDaConferencia, consultasDaConferencia, dataHoraNoFuso, janelasDaConferencia, lerAnuncios, lerBuscas, lerConferenciaGravada,
  lerDias, lerMudancas, lerPalavras, montarConferencia, porcento, somarDias, type Dia,
} from '../lib/google/ads-conferencia'

let falhas = 0
function igual<T>(obtido: T, esperado: T, caso: string) {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) { falhas++; console.log(`FALHOU: ${caso}\n  esperado ${JSON.stringify(esperado)}\n  obtido   ${JSON.stringify(obtido)}`) }
}
function contem(texto: string, trecho: string, caso: string) {
  if (!texto.includes(trecho)) { falhas++; console.log(`FALHOU: ${caso}\n  esperava encontrar ${JSON.stringify(trecho)}\n  em ${JSON.stringify(texto)}`) }
}
function verdade(valor: boolean, caso: string) {
  if (!valor) { falhas++; console.log(`FALHOU: ${caso}`) }
}

// ---------------------------------------------------------------- as datas

igual(somarDias('2026-03-01', -1), '2026-02-28', 'somarDias: atravessa o fim de fevereiro')
igual(somarDias('2026-12-31', 1), '2027-01-01', 'somarDias: atravessa o ano')

// 30/11 às 10:07 UTC = 8:07 em Noronha (UTC-2): ontem é 29/11.
const agora = new Date('2026-11-30T10:07:00Z')
const j = janelasDaConferencia(agora, 'America/Noronha')
igual(j.ontem, '2026-11-29', 'janelas: ontem no fuso da conta')
igual(j.semana, { de: '2026-11-23', ate: '2026-11-29' }, 'janelas: 7 dias até ontem')
igual(j.mes, { de: '2026-11-01', ate: '2026-11-29' }, 'janelas: do dia 1 até ontem')
igual(j.desde, '2026-11-01', 'janelas: a consulta dos dias começa no que vier antes')
igual(j.mudancas, { de: '2026-11-29 08:07:00', ate: '2026-11-30 08:07:00' }, 'janelas: as últimas 24 h no fuso da conta')
// 1h UTC do dia 1 ainda é dia 30 em Noronha: o "ontem" é 29.
igual(janelasDaConferencia(new Date('2026-12-01T01:00:00Z'), 'America/Noronha').ontem, '2026-11-29', 'janelas: o dia vira no fuso da conta, não em UTC')
// No dia 1, o mês é o que acabou ontem, e a semana começa antes dele.
const dia1 = janelasDaConferencia(new Date('2026-12-01T10:07:00Z'), 'America/Noronha')
igual(dia1.mes, { de: '2026-11-01', ate: '2026-11-30' }, 'janelas: no dia 1, o mês que acabou')
const dia3 = janelasDaConferencia(new Date('2026-12-03T10:07:00Z'), 'America/Noronha')
igual([dia3.mes.de, dia3.semana.de, dia3.desde], ['2026-12-01', '2026-11-26', '2026-11-26'], 'janelas: no começo do mês, a consulta começa na semana')
igual(dataHoraNoFuso(new Date('2026-11-30T00:30:00Z'), 'America/Sao_Paulo'), '2026-11-29 21:30:00', 'dataHoraNoFuso: formato da change_event')

// ---------------------------------------------------------------- as consultas

const q = consultasDaConferencia(j)
contem(q.dias, "segments.date BETWEEN '2026-11-01' AND '2026-11-29'", 'consulta dos dias: datas entre aspas')
contem(q.palavras, "ad_group_criterion.status = 'ENABLED'", 'consulta das palavras: só as ligadas')
contem(q.palavras, 'metrics.impressions >= 100', 'consulta das palavras: só as que pesam')
contem(q.buscas, 'metrics.conversions = 0', 'consulta das buscas: só as sem resultado')
contem(q.anuncios, "'DISAPPROVED'", 'consulta dos anúncios: os reprovados')
contem(q.mudancas, "change_event.change_date_time >= '2026-11-29 08:07:00'", 'consulta das mudanças: janela de 24 h')
contem(q.mudancas, 'LIMIT 200', 'consulta das mudanças: com LIMIT (a change_event exige)')
for (const [nome, consulta] of Object.entries(q)) verdade(!/\b(mutate|UPDATE|REMOVE)\b/i.test(consulta), `consulta ${nome}: só leitura`)

// ---------------------------------------------------------------- a leitura das respostas

const dia = (data: string, impressoes: number, cliques: number, custo = 50, conversoes = 0) =>
  ({ segments: { date: data }, metrics: { impressions: String(impressoes), clicks: String(cliques), costMicros: String(custo * 1e6), conversions: conversoes } })
const respostaDosDias = { results: [
  ...Array.from({ length: 22 }, (_, i) => dia(somarDias('2026-11-01', i), 8000, 240)), // 1 a 22/11: 3%
  dia('2026-11-23', 2905, 177), dia('2026-11-24', 2901, 169), dia('2026-11-25', 6066, 194), dia('2026-11-26', 8530, 190),
  dia('2026-11-27', 4618, 182), dia('2026-11-28', 2191, 91), dia('2026-11-29', 2189, 96, 120),
] }
const dias: Dia[] = lerDias(respostaDosDias)
igual(dias.length, 29, 'lerDias: um por dia')
igual(dias[28], { data: '2026-11-29', impressoes: 2189, cliques: 96, custo: 120, conversoes: 0 }, 'lerDias: int64 em texto e micros em dólar')
igual(lerDias({}), [], 'lerDias: resposta vazia')

const palavras = lerPalavras({ results: [
  { campaign: { name: 'El Niño' }, adGroup: { name: 'O que é', id: '205079504369' }, adGroupCriterion: { criterionId: '1', keyword: { text: 'previsao el nino', matchType: 'PHRASE' } }, metrics: { impressions: '3000', clicks: '30' } },
  { campaign: { name: 'Guias' }, adGroup: { name: 'Queimadura', id: '2' }, adGroupCriterion: { criterionId: '2', keyword: { text: 'queimadura', matchType: 'PHRASE' } }, metrics: { impressions: '400', clicks: '8' } },
  { campaign: { name: 'Kit' }, adGroup: { name: 'Kit', id: '3' }, adGroupCriterion: { criterionId: '3', keyword: { text: 'kit emergência', matchType: 'PHRASE' } }, metrics: { impressions: '989', clicks: '64' } },
  { campaign: { name: 'Kit' }, adGroup: { name: 'Kit', id: '3' }, adGroupCriterion: { criterionId: '4', keyword: { text: 'poucas', matchType: 'EXACT' } }, metrics: { impressions: '50', clicks: '0' } },
] })
igual(palavras[0].palavra, 'previsao el nino', 'lerPalavras: o texto')
igual([palavras[0].grupoId, palavras[0].palavraId, palavras[0].impressoes], ['205079504369', '1', 3000], 'lerPalavras: ids e números')

const buscas = lerBuscas({ results: [{ searchTermView: { searchTerm: 'el nino 2026' }, campaign: { name: 'El Niño' }, metrics: { costMicros: '7420000', clicks: '5', conversions: 0 } }] })
igual(buscas, [{ busca: 'el nino 2026', campanha: 'El Niño', custo: 7.42, cliques: 5 }], 'lerBuscas')

const anuncios = lerAnuncios({ results: [{ campaign: { name: 'Kit' }, adGroup: { name: 'Mochila' }, adGroupAd: { ad: { id: '99' }, policySummary: { approvalStatus: 'DISAPPROVED', policyTopicEntries: [{ topic: 'DESTINATION_NOT_WORKING' }, { topic: 'DESTINATION_NOT_WORKING' }] } } }] })
igual(anuncios, [{ campanha: 'Kit', grupo: 'Mochila', anuncioId: '99', situacao: 'DISAPPROVED', motivos: ['DESTINATION_NOT_WORKING'] }], 'lerAnuncios: motivos sem repetição')

const mudancas = lerMudancas({ results: [
  { changeEvent: { changeDateTime: '2026-11-29 20:00:00.1', userEmail: 'contato@x.org', clientType: 'GOOGLE_ADS_API', changeResourceType: 'AD_GROUP_CRITERION', resourceChangeOperation: 'UPDATE' }, campaign: { name: 'El Niño' } },
  { changeEvent: { changeDateTime: '2026-11-29 21:00:00.1', userEmail: 'contato@x.org', clientType: 'GOOGLE_ADS_API', changeResourceType: 'AD_GROUP_CRITERION', resourceChangeOperation: 'UPDATE' }, campaign: { name: 'Guias' } },
  { changeEvent: { changeDateTime: '2026-11-29 10:00:00.1', userEmail: '', clientType: 'GOOGLE_ADS_RECOMMENDATIONS', changeResourceType: 'CAMPAIGN', resourceChangeOperation: 'UPDATE' }, campaign: { name: 'Kit' } },
] })
const grupos = agruparMudancas(mudancas)
igual(grupos.map((g) => [g.quem, g.quantas]), [['contato@x.org (pela API)', 2], ['Google (por recomendação aplicada)', 1]], 'agruparMudancas: por quem e por onde')
igual(grupos[0].campanhas, ['El Niño', 'Guias'], 'agruparMudancas: as campanhas mexidas')
igual(grupos[0].ultima, '2026-11-29 21:00:00.1', 'agruparMudancas: a mais recente')

// ---------------------------------------------------------------- a conferência

const c = montarConferencia({ conta: '6304775709', fuso: 'America/Noronha', agora, janelas: j, dias, palavras, buscas, anuncios: [], mudancas })
igual(c.ctr.ontem.cliques, 96, 'conferência: cliques de ontem')
igual(porcento(c.ctr.ontem.ctr), '4,4%', 'conferência: taxa de ontem')
verdade(c.ctr.mes.ctr! < CTR_MINIMO, 'conferência: o mês abaixo de 5%')
igual(c.situacao, 'atencao', 'conferência: abaixo de 5% pede atenção')
contem(c.motivos[0], 'abaixo dos 5% do Grants', 'conferência: o motivo diz o mínimo')
igual(c.palavrasFracas.map((w) => w.palavra), ['previsao el nino', 'queimadura'], 'conferência: só as fracas que pesam, a que mais ganha primeiro')
verdade(c.palavrasFracas[0].ganho > c.palavrasFracas[1].ganho && c.palavrasFracas[1].ganho > 0, 'conferência: o ganho de cada uma')
verdade(c.semanaSemAsFracas! > c.ctr.semana.ctr!, 'conferência: sem as fracas, a semana sobe')
contem(c.sugestao ?? '', 'Pausar “previsao el nino” (1,0%)', 'conferência: a sugestão nomeia a palavra e a taxa')
contem(c.sugestao ?? '', 'no painel do Google Ads', 'conferência: a sugestão diz onde aplicar (o Palácio não pausa)')
verdade(c.ontemContraMedia.custo === 120 && c.ontemContraMedia.mediaCusto > 50, 'conferência: ontem contra a média da semana')
contem(c.motivos.join(' '), 'bem acima da média', 'conferência: gasto de ontem acima de 1,5 × a média')
igual(c.totalDeMudancas, 3, 'conferência: total de mudanças')

const aviso = avisoDaConferencia(c)
igual(aviso.titulo, 'Google Ads: precisa de atenção', 'aviso: título')
verdade(aviso.mensagem.length <= 280, 'aviso: cabe no sino')

// Tudo certo: acima de 5%, nada reprovado, gasto normal.
const bons = Array.from({ length: 29 }, (_, i) => ({ data: somarDias('2026-11-01', i), impressoes: 2000, cliques: 140, custo: 50, conversoes: 1 }))
const ok = montarConferencia({ conta: '1', fuso: 'America/Noronha', agora, janelas: j, dias: bons, palavras: [], buscas: [], anuncios: [], mudancas: [] })
igual([ok.situacao, ok.motivos, ok.sugestao], ['tudo_certo', [], null], 'conferência: acima de 5% e nada fora do lugar é tudo certo')

// Reprovado sem problema de taxa: a sugestão é corrigir o anúncio.
const comReprovado = montarConferencia({ conta: '1', fuso: 'America/Noronha', agora, janelas: j, dias: bons, palavras: [], buscas: [], anuncios, mudancas: [] })
igual(comReprovado.situacao, 'atencao', 'conferência: anúncio reprovado pede atenção')
contem(comReprovado.sugestao ?? '', 'Corrigir o anúncio reprovado em “Mochila”', 'conferência: a sugestão de corrigir o anúncio')

// Busca cara sem resultado, nada mais: a sugestão é bloquear, mas a situação segue tudo certo.
const caras = montarConferencia({ conta: '1', fuso: 'America/Noronha', agora, janelas: j, dias: bons, palavras: [], buscas, anuncios: [], mudancas: [] })
igual(caras.situacao, 'tudo_certo', 'conferência: busca cara sozinha não é alarme')
contem(caras.sugestao ?? '', 'Bloquear a busca “el nino 2026”', 'conferência: a sugestão de negativa')

// Conta parada.
const parada = montarConferencia({ conta: '1', fuso: 'America/Noronha', agora, janelas: j, dias: [], palavras: [], buscas: [], anuncios: [], mudancas: [] })
igual(parada.situacao, 'atencao', 'conferência: sem impressões pede atenção')
igual(parada.ctr.semana.ctr, null, 'conferência: sem impressões, a taxa é desconhecida (não zero)')

// O registro: o que foi gravado volta igual; o resto vira null.
igual(lerConferenciaGravada(JSON.parse(JSON.stringify(c)))?.ok, true, 'registro: conferência gravada volta')
igual(lerConferenciaGravada({ ok: false, conta: null, geradaEm: 'x', erro: 'sem acesso' })?.ok, false, 'registro: a falha gravada volta')
igual(lerConferenciaGravada({ plano: 'x' }), null, 'registro: outra coisa é ignorada')

// ---------------------------------------------------------------- o código

const ler = (arq: string) => readFileSync(join(__dirname, '..', arq), 'utf8')
const regras = ler('lib/google/ads-conferencia.ts')
verdade(!/^import /m.test(regras), 'regras: módulo puro, sem import')
const rota = ler('app/api/google/ads-conferencia/route.ts')
contem(rota, 'CRON_SECRET', 'rota: protegida pelo CRON_SECRET')
contem(rota, 'timingSafeEqual', 'rota: compara o segredo em tempo constante')
const acao = ler('app/actions/google-ads-conferencia.ts')
contem(acao, "requirePermissao('integracoes.configurar')", 'action: confere a permissão no servidor')
const servidor = ler('lib/google/ads.ts')
const conferir = servidor.slice(servidor.indexOf('export async function conferirContaDoAds'))
verdade(conferir.length > 0 && !conferir.slice(0, conferir.indexOf('\n}\n')).includes('pedidoDeMutacao'), 'servidor: a conferência só consulta, nunca muda')
const cron = JSON.parse(ler('vercel.json')) as { crons: { path: string; schedule: string }[] }
igual(cron.crons.find((x) => x.path === '/api/google/ads-conferencia')?.schedule, '7 10 * * 1-5', 'vercel.json: dias úteis às 8h07 de Noronha (10h07 UTC)')

if (falhas) { console.log(`\n${falhas} falha(s).`); process.exit(1) }
console.log('Conferência diária do Google Ads: tudo certo.')
