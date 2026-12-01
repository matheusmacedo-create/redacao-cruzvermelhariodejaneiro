/**
 * Confere a origem da visita na inscrição da newsletter (lib/newsletter/origem-da-visita.ts), dos dois lados: a
 * leitura na rota e a função que as caixas levam para o navegador. Rodar: npx tsx scripts/conferir-newsletter-origem.ts
 */
import {
  origemDaVisita, anuncioDaVisita, lerMedicao, textoDaVisita, FUNCAO_ORIGEM_DA_VISITA, TAMANHO_MAXIMO,
} from '../lib/newsletter/origem-da-visita'

let falhas = 0
function ok(condicao: boolean, nome: string) { if (!condicao) falhas++; console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`) }
const vazia = (o: ReturnType<typeof origemDaVisita>) =>
  o.visita_fonte === null && o.visita_meio === null && o.visita_campanha === null && o.visita_conteudo === null && o.visita_anuncio === null

// --- A rota
ok(lerMedicao(true) === true && lerMedicao('1') === true && lerMedicao(false) === false && lerMedicao('0') === false, 'medição: sim e não, por JSON e por texto')
ok(lerMedicao(undefined) === null && lerMedicao('talvez') === null && lerMedicao(1) === null, 'medição: ausente ou estranha = não informou')

const anuncio = origemDaVisita(true, { utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'guias-gratuitos', utm_content: 'quando-ligar-b', clique: 'google' })
ok(anuncio.medicao_aceita === true && anuncio.visita_anuncio === 'google' && anuncio.visita_campanha === 'guias-gratuitos' && anuncio.visita_conteudo === 'quando-ligar-b', 'anúncio do Google com utm: tudo gravado')

const semUtm = origemDaVisita(true, { clique: 'google' })
ok(semUtm.visita_anuncio === 'google' && semUtm.visita_fonte === null, 'anúncio sem utm (página de destino sem utm, só o gclid): google')

const soUtm = origemDaVisita(true, { utm_source: 'Google', utm_medium: 'CPC', utm_campaign: 'kit-emergencia', clique: '' })
ok(soUtm.visita_anuncio === 'google' && soUtm.visita_fonte === 'google' && soUtm.visita_meio === 'cpc', 'utm de mídia paga sem o gclid: google, fonte e meio em minúsculas')

ok(origemDaVisita(true, { utm_source: 'ig', utm_medium: 'social' }).visita_anuncio === null, 'Instagram sem meio pago é publicação, não anúncio')
ok(origemDaVisita(true, { utm_source: 'facebook', utm_medium: 'paid_social' }).visita_anuncio === 'meta', 'Facebook com meio pago: meta')
ok(origemDaVisita(true, { clique: 'meta' }).visita_anuncio === 'meta', 'fbclid no endereço: meta')
ok(origemDaVisita(true, { utm_source: 'newsletter', utm_medium: 'email' }).visita_anuncio === null, 'link da própria newsletter: não é anúncio')
ok(origemDaVisita(true, { utm_source: 'google', utm_medium: 'organic' }).visita_anuncio === null, 'Google sem meio pago: não é anúncio')
ok(origemDaVisita(true, { clique: 'tiktok' }).visita_anuncio === null, 'clique de valor desconhecido não vira anúncio')

const direta = origemDaVisita(true, {})
ok(direta.medicao_aceita === true && vazia(direta), 'medição aceita, chegou direto: aceita e sem origem')
ok(origemDaVisita(true, undefined).medicao_aceita === true && origemDaVisita(true, ['google']).visita_fonte === null, 'visita ausente ou em lista: sem origem')

const recusou = origemDaVisita(false, { utm_source: 'google', utm_medium: 'cpc', clique: 'google' })
ok(recusou.medicao_aceita === false && vazia(recusou), 'sem o "sim": a origem que vier junto é descartada')
const antiga = origemDaVisita(undefined, { utm_source: 'google', utm_medium: 'cpc', clique: 'google' })
ok(antiga.medicao_aceita === null && vazia(antiga), 'caixa antiga (sem medicao): não informou, e a origem é descartada')

const longa = textoDaVisita('x'.repeat(500))
ok(longa !== null && longa.length === TAMANHO_MAXIMO, `texto cortado em ${TAMANHO_MAXIMO}`)
ok(textoDaVisita('  guias\n\tgratuitos\u0000 ') === 'guias gratuitos', 'sem caracteres de controle e com espaços juntados')
ok(textoDaVisita('   ') === null && textoDaVisita(42) === null, 'vazio ou não texto: null')
ok(anuncioDaVisita(null, 'google', null) === null, 'sem meio: não dá para dizer que é anúncio')

// --- A função do navegador, rodada com um window de mentira
type Pagina = { medicao?: { estatistica: boolean } | null | 'sem-aviso' | 'quebra'; endereco?: string; sessao?: string | null }
function noNavegador(p: Pagina): Record<string, unknown> {
  const janela: Record<string, unknown> = {}
  if (p.medicao !== 'sem-aviso') {
    janela.cvrjMedicao = { ler: () => { if (p.medicao === 'quebra') throw new Error('cookie bloqueado'); return p.medicao ?? null } }
  }
  const sessao = { getItem: (k: string) => (k === 'mcp_origem' ? p.sessao ?? null : null) }
  const rodar = new Function('window', 'location', 'sessionStorage', `${FUNCAO_ORIGEM_DA_VISITA}\nreturn origemDaVisita()`)
  return rodar(janela, { search: p.endereco ?? '' }, sessao) as Record<string, unknown>
}
ok(!FUNCAO_ORIGEM_DA_VISITA.includes('\\'), 'a função não tem barra invertida (o mesmo texto serve no Python do site)')
ok(JSON.stringify(noNavegador({ medicao: 'sem-aviso', endereco: '?gclid=abc' })) === '{}', 'página sem o aviso de cookies: não informa nada')
ok(JSON.stringify(noNavegador({ medicao: null, endereco: '?gclid=abc&utm_source=google' })) === '{"medicao":false}', 'sem escolha no aviso: só medicao false, nada da visita')
ok(JSON.stringify(noNavegador({ medicao: { estatistica: false }, endereco: '?gclid=abc' })) === '{"medicao":false}', 'com "não" para estatística: só medicao false')
ok(JSON.stringify(noNavegador({ medicao: 'quebra' })) === '{"medicao":false}', 'leitura do aviso que falha: medicao false')

const doAnuncio = noNavegador({ medicao: { estatistica: true }, endereco: '?utm_source=google&utm_medium=cpc&utm_campaign=guias-gratuitos&utm_content=quando-ligar-b&gclid=Cj0KCQ' })
const visita = doAnuncio.visita as Record<string, string>
ok(doAnuncio.medicao === true && visita.clique === 'google' && visita.utm_campaign === 'guias-gratuitos', 'com "sim" e vindo do anúncio: medicao true, campanha e clique google')
ok(!JSON.stringify(doAnuncio).includes('Cj0KCQ'), 'o gclid em si não sai do navegador')
ok((noNavegador({ medicao: { estatistica: true }, endereco: '?wbraid=x' }).visita as Record<string, string>).clique === 'google', 'wbraid (iPhone) também é clique no Google')
ok((noNavegador({ medicao: { estatistica: true }, endereco: '?fbclid=x' }).visita as Record<string, string>).clique === 'meta', 'fbclid é clique na Meta')

const daSessao = noNavegador({ medicao: { estatistica: true }, endereco: '', sessao: JSON.stringify({ utm_source: 'google', utm_medium: 'cpc', gclid: 'x' }) })
ok((daSessao.visita as Record<string, string>).clique === 'google' && (daSessao.visita as Record<string, string>).utm_source === 'google', 'origem guardada pelo checkout na sessão vale quando o endereço não tem')
const sessaoRuim = noNavegador({ medicao: { estatistica: true }, endereco: '?utm_source=bio', sessao: '{quebrado' })
ok((sessaoRuim.visita as Record<string, string>).utm_source === 'bio', 'sessão ilegível não impede a leitura do endereço')

// Ponta a ponta: o que o navegador manda, a rota lê.
const ponta = origemDaVisita(doAnuncio.medicao, doAnuncio.visita)
ok(ponta.visita_anuncio === 'google' && ponta.visita_conteudo === 'quando-ligar-b', 'ponta a ponta: o que a caixa manda vira anúncio do Google na linha')
const pontaRecusa = noNavegador({ medicao: { estatistica: false }, endereco: '?gclid=abc' })
ok(origemDaVisita(pontaRecusa.medicao, pontaRecusa.visita).medicao_aceita === false, 'ponta a ponta: recusa vira medicao_aceita false')

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
