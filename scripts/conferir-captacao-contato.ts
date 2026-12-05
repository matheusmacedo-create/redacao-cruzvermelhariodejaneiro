/**
 * Confere o contato depois do cartaz (lib/captacao/contato.ts): o que sai para cada estabelecimento em cada dia.
 * Rodar: npx tsx scripts/conferir-captacao-contato.ts
 */
import {
  ACOES, PASSOS, efeitoDaAcao, ehAcao, ehTokenDeContato, emailDoContato, mensagemDoContato, mesDoRelatorio, nomeDoMes, paginaDaAcao, paginaDaAcaoFeita,
  proximoContato, textoDoResumo, urlDaAcao, urlDaIndicacao, type Enviado, type QuemRecebe,
} from '../lib/captacao/contato'
import { codigoDeQuemIndicou, dadosDoMapa, type EstabelecimentoNoBanco } from '../lib/captacao/estabelecimentos'

let falhas = 0
function confere(nome: string, ok: boolean) {
  console.log(`${ok ? '✓' : '✗'} ${nome}`)
  if (!ok) falhas++
}

const DIA = 86_400_000
const INICIO = new Date('2027-01-10T15:00:00Z')
const dia = (n: number) => new Date(INICIO.getTime() + n * DIA)
const quem = (m: Partial<QuemRecebe> = {}): QuemRecebe => ({
  situacao: 'ativo', email: 'dono@bar.com.br', confirmadoEm: INICIO.toISOString(), ativadoEm: null, renovadoEm: null, renovacaoVencidaEm: null, contatoParadoEm: null, aceitaOfertas: true, ...m,
})

/** Roda a rotina dia a dia, como a de verdade: uma pergunta por dia, e o que sai entra na lista de enviados. */
function simular(e: (d: number) => QuemRecebe, dias: number, leituras: (d: number) => number = () => 0) {
  const enviados: Enviado[] = []
  const saiu: [number, string][] = []
  let vencida: string | null = null
  for (let d = 0; d <= dias; d++) {
    const r = proximoContato({ ...e(d), renovacaoVencidaEm: vencida }, enviados, dia(d), leituras(d))
    if (!r) continue
    enviados.push({ passo: r.passo, ciclo: r.ciclo, enviadoEm: dia(d).toISOString() })
    saiu.push([d, r.passo])
    if (r.vencer) vencida = dia(d).toISOString()
  }
  return saiu
}
const lista = (s: [number, string][]) => s.map(([d, p]) => `${d}:${p}`).join(' ')

// Fase 1
const f1 = simular(() => quem(), 120)
confere(`fase 1: cartaz no dia 0, lembretes nos dias 3, 10 e 30, depois silêncio (${lista(f1)})`, lista(f1) === '0:cartaz 3:colou 10:onde-colar 30:ultima-chamada')
confere('sem confirmação, sem e-mail, oculto ou com as mensagens paradas: nada sai', [quem({ confirmadoEm: null }), quem({ email: null }), quem({ situacao: 'oculto' }), quem({ contatoParadoEm: INICIO.toISOString() })].every((q) => proximoContato(q, [], dia(3), 0) === null))
confere('rotina parada por 12 dias: sai só o passo mais avançado, sem rajada', proximoContato(quem(), [], dia(12), 0)?.passo === 'onde-colar' && (() => {
  const enviados: Enviado[] = []
  const r = proximoContato(quem(), enviados, dia(12), 0)!
  enviados.push({ passo: r.passo, ciclo: r.ciclo, enviadoEm: dia(12).toISOString() })
  return proximoContato(quem(), enviados, dia(13), 0) === null && proximoContato(quem(), enviados, dia(30), 0)?.passo === 'ultima-chamada'
})())
confere('cadastro antigo, ligado depois de 50 dias sem leitura: não recebe nada', proximoContato(quem(), [], dia(50), 0) === null)

// Fase 2: leu o QR no dia 5
const ativo = (d: number) => quem({ ativadoEm: d >= 5 ? dia(5).toISOString() : null })
const f2 = simular(ativo, 60)
confere(`fase 2: a leitura encerra os lembretes e abre a aproximação (${lista(f2)})`, lista(f2) === '0:cartaz 3:colou 5:no-mapa 12:equipe 26:treinamento 50:indique')
const semOferta = simular((d) => ({ ...ativo(d), aceitaOfertas: false }), 60)
confere('quem não aceitou ofertas não recebe o treinamento', !semOferta.some(([, p]) => p === 'treinamento') && semOferta.some(([, p]) => p === 'indique'))

// Fase 3: um ano de relatórios
const ano = simular(ativo, 360, () => 14)
const relatorios = ano.filter(([, p]) => p === 'relatorio')
confere(`fase 3: um relatório por mês, nunca dois no mesmo mês (${relatorios.length} em 12 meses)`, relatorios.length >= 10 && relatorios.length <= 12)
const intervalos = ano.filter(([, p]) => !['cartaz', 'no-mapa'].includes(p)).map(([d]) => d)
confere('nunca duas mensagens comuns em menos de seis dias', intervalos.every((d, i) => i === 0 || d - intervalos[i - 1] >= 6))
const parado = simular(ativo, 360, () => 0)
confere(`sem leituras: em vez do relatório, uma pergunta por trimestre (${parado.filter(([, p]) => p === 'sem-leitura').length})`, !parado.some(([, p]) => p === 'relatorio') && [3, 4].includes(parado.filter(([, p]) => p === 'sem-leitura').length))
const m = mesDoRelatorio(new Date('2027-03-05T02:00:00Z'))
confere('o relatório conta o mês anterior, pela data de São Paulo', m.ciclo === '2027-02' && m.inicio === '2027-02-01' && m.fim === '2027-03-01' && nomeDoMes(m.ciclo) === 'fevereiro' && mesDoRelatorio(new Date('2027-01-06T12:00:00Z')).ciclo === '2026-12')

// Fase 4: a conferência anual
const f4 = simular(ativo, 420, () => 14).filter(([d]) => d >= 361)
confere(`fase 4: pergunta com 1 ano, lembrete em 14 dias, sai do mapa em 30 e silêncio (${lista(f4)})`, lista(f4) === '365:renovar 379:renovar-lembrete 395:saiu-do-mapa')
const respondeu = simular((d) => ({ ...ativo(d), renovadoEm: d >= 370 ? dia(370).toISOString() : null }), 740, () => 14)
confere('quem responde continua recebendo o relatório e é perguntado de novo um ano depois', !respondeu.some(([, p]) => p === 'saiu-do-mapa') && respondeu.filter(([, p]) => p === 'renovar').length === 2 && respondeu.some(([d, p]) => p === 'relatorio' && d > 400) && respondeu.find(([d, p]) => p === 'renovar' && d > 400)?.[0] === 735)

// As mensagens
const dados = { nome: 'Bar do Zé', responsavel: 'José da Silva', codigo: 'ABCDEF', token: 'a'.repeat(64), leituras: 14, mes: 'novembro', total: 90 }
const todas = PASSOS.map((p) => mensagemDoContato(p, dados))
confere('toda mensagem tem assunto, chamada, texto e botão', todas.every((x) => x.assunto.length > 10 && x.assunto.length <= 90 && x.chamada.length > 10 && x.paragrafos.length > 0 && x.botoes.length >= 1))
confere('uma mensagem, um botão (só a renovação tem três)', todas.every((x) => (x.passo === 'renovar' || x.passo === 'renovar-lembrete' ? x.botoes.length === 3 : x.botoes.length === 1)))
const tudo = JSON.stringify(todas)
confere('nenhuma mensagem diz "oficial", "regular" ou "conformidade"', !/oficial|regular|conformidade|obrigat/i.test(tudo))
confere('nome da instituição por extenso, nunca "Cruz Vermelha RJ"', !/Cruz Vermelha RJ/.test(tudo))
confere('o relatório fala em leituras do QR, não em pessoas', /14 vezes em novembro/.test(todas.find((x) => x.passo === 'relatorio')!.assunto) && /não pessoas/.test(JSON.stringify(todas.find((x) => x.passo === 'relatorio'))))
confere('todos os links são https do site ou do Palácio', todas.flatMap((x) => x.botoes).every((b) => /^https:\/\/(cruzvermelhariodejaneiro\.org|palacio\.cruzvermelhariodejaneiro\.org)\//.test(b.url)))
const email = emailDoContato(todas[0], { responsavel: 'José da Silva', token: dados.token })
confere('o e-mail cumprimenta pelo primeiro nome e tem o link de sair no HTML e no texto', email.html.includes('Olá, José.') && email.html.includes(urlDaAcao(dados.token, 'sair').replace(/&/g, '&amp;')) && email.texto.includes(urlDaAcao(dados.token, 'sair')))
confere('o e-mail escapa o nome do estabelecimento', !emailDoContato(mensagemDoContato('colou', { ...dados, nome: '<script>x</script>' }), { responsavel: 'A', token: dados.token }).html.includes('<script>'))
confere('link da indicação leva o código de quem indicou', urlDaIndicacao('ABCDEF') === 'https://cruzvermelhariodejaneiro.org/desengasgo/?indicacao=ABCDEF#participar' && codigoDeQuemIndicou('abcdef') === 'ABCDEF' && codigoDeQuemIndicou('ABC') === null && codigoDeQuemIndicou('ABCDE0') === null && codigoDeQuemIndicou(undefined) === null)

// Os botões
confere('token e ação: só o formato certo passa', ehTokenDeContato('a'.repeat(64)) && !ehTokenDeContato('A'.repeat(64)) && !ehTokenDeContato('abc') && ACOES.every((a) => ehAcao(a)) && !ehAcao('apagar') && !ehAcao(null))
const agora = '2028-01-10T12:00:00.000Z'
confere('sair para as mensagens e não mexe no mapa', JSON.stringify(efeitoDaAcao('sair', agora)) === JSON.stringify({ campos: { contato_parado_em: agora }, pedido: null }))
confere('"sim" e "voltar" renovam e devolvem ao mapa', ['sim', 'voltar'].every((a) => { const r = efeitoDaAcao(a as 'sim', agora); return r.campos.renovado_em === agora && r.campos.renovacao_vencida_em === null && r.pedido === null }))
confere('"fechei" tira do mapa, para as mensagens e avisa a equipe', (() => { const r = efeitoDaAcao('fechei', agora); return r.campos.renovacao_vencida_em === agora && r.campos.contato_parado_em === agora && r.pedido === 'fechou' })())
confere('ajuda, treinamento e cartaz novo viram pedido para a equipe', efeitoDaAcao('ajuda', agora).pedido === 'ajuda' && efeitoDaAcao('treinamento', agora).pedido === 'treinamento' && efeitoDaAcao('cartaz', agora).pedido === 'cartaz_novo' && efeitoDaAcao('cartaz', agora).campos.renovado_em === agora)
confere('a página do botão pede o toque (formulário POST) e a de feito não tem formulário', ACOES.every((a) => paginaDaAcao(a, 'Bar do Zé', urlDaAcao(dados.token, a)).includes('<form method="post"') && !paginaDaAcaoFeita(a, 'Bar do Zé').includes('<form')))

// O mapa e o resumo
const noBanco = (x: Partial<EstabelecimentoNoBanco>) => ({
  nome: 'Bar', cnpj: '11222333000181', responsavel: 'Zé', email: 'a@b.co', telefone: '', endereco: 'Rua A, 1', bairro: 'Centro', cidade: 'Rio de Janeiro', uf: 'RJ', cep: null, no_mapa: true,
  id: 'e', codigo: 'ABCDEF', lat: -22.9, lng: -43.2, situacao: 'ativo', acessos: 3, criadoEm: '2026-12-04T15:00:00Z', canal: 'site', whatsapp: null, confirmadoEm: '2026-12-04T15:05:00Z', confirmadoPor: 'email',
  ativadoEm: '2026-12-05T12:00:00Z', visita: { medicao: null, fonte: null, meio: null, campanha: null, anuncio: null }, contatoParadoEm: null, renovadoEm: null, renovacaoVencidaEm: null, indicadoPor: null, ...x,
}) as EstabelecimentoNoBanco
confere('renovação vencida tira do mapa e da contagem; parar as mensagens não tira', dadosDoMapa([noBanco({ renovacaoVencidaEm: agora })]).participantes === 0 && dadosDoMapa([noBanco({ contatoParadoEm: agora })]).noMapa === 1)
confere('resumo da semana: vazio não vira aviso; com números, cabe no sino', textoDoResumo({ novos: 0, ativados: 0, pedidos: 0, sairam: 0, enviadas: 0 }) === null && (textoDoResumo({ novos: 12, ativados: 1, pedidos: 3, sairam: 0, enviadas: 140 })?.mensagem.length ?? 999) <= 280 && /1 cartaz na parede/.test(textoDoResumo({ novos: 12, ativados: 1, pedidos: 3, sairam: 0, enviadas: 140 })!.mensagem))

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
