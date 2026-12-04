/**
 * Confere a captação com empresas (lib/captacao): as regras de leitura, as
 * somas, quem aparece na página e a página da Campanha do Desengasgo.
 *   npx tsx scripts/conferir-captacao.ts            confere
 *   npx tsx scripts/conferir-captacao.ts <pasta>    confere e grava as páginas de exemplo em <pasta>
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ACEITE_DA_PROPOSTA, apoiadoresDaPagina, extensaoDaImagem, lerAplicacao, lerApoiador, lerConfiguracao, lerCotasDoBanco, lerEndereco, lerEtapa, lerProposta,
  lerQuantidade, lerResultado, lerTelefone, percentual, reaisDeCentavos, resumir,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Configuracao, type EtapaNoBanco, type ResultadoNoBanco,
} from '../lib/captacao/regras'
import { htaccessDaCampanha, paginaDaCampanha, type DadosDaCampanha } from '../lib/captacao/pagina'
import {
  ACEITE_DA_ADESAO, ACEITE_DO_MAPA, ALFABETO_DO_CODIGO, codigoDeBytes, consentimentoDaAdesao, dadosDoMapa, ehCodigo, ehRobo, emailDaAdesao, lerAdesao,
  paginaDoComprovante, pontoValido, urlDoComprovante, urlDoQr, type EstabelecimentoNoBanco,
} from '../lib/captacao/estabelecimentos'
import { TEXTO_DO_CONSENTIMENTO, TEXTO_DO_CONSENTIMENTO_WHATSAPP } from '../lib/newsletter/inscricao'

let falhas = 0
function confere(nome: string, ok: boolean, detalhe = '') {
  if (!ok) falhas++
  console.log(`${ok ? '✓' : '✗'} ${nome}${ok || !detalhe ? '' : ` — ${detalhe}`}`)
}
const form = (campos: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(campos)) f.set(k, v); return f }
const HOJE = '2026-12-04'

// 1. Leituras pequenas.
confere('endereço sem protocolo ganha https', lerEndereco('empresa.com.br') === 'https://empresa.com.br/')
confere('http vira https', lerEndereco('http://empresa.com.br/a') === 'https://empresa.com.br/a')
confere('endereço vazio é nulo', lerEndereco('  ') === null)
confere('javascript: é recusado', lerEndereco('javascript:alert(1)') === undefined)
confere('endereço com aspas é recusado', lerEndereco('https://a.com/"onload="x') === undefined)
confere('endereço sem ponto é recusado', lerEndereco('localhost') === undefined)
confere('quantidade com ponto de milhar', lerQuantidade('1.200') === 1200)
confere('quantidade vazia é zero', lerQuantidade('') === 0)
confere('quantidade com vírgula é recusada', lerQuantidade('12,5') === null)
confere('quantidade negativa é recusada', lerQuantidade('-3') === null)
confere('quantidade acima de um milhão é recusada', lerQuantidade('1000001') === null)
confere('telefone fixo com DDD', lerTelefone('(21) 2222-3333') === '2122223333')
confere('celular com +55', lerTelefone('+55 21 99999-8888') === '21999998888')
confere('telefone curto é recusado', lerTelefone('99999-8888') === null)
confere('telefone vazio é vazio', lerTelefone('') === '')
confere('PNG pelos bytes', extensaoDaImagem(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])) === 'png')
confere('JPG pelos bytes', extensaoDaImagem(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])) === 'jpg')
confere('SVG não é aceito', extensaoDaImagem(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')) === null)
confere('percentual sem meta é nulo', percentual(10, null) === null && percentual(10, 0) === null)
confere('percentual não passa de 100', percentual(150, 100) === 100)
confere('percentual arredonda para baixo (99,9% não é 100%)', percentual(999, 1000) === 99)
confere('reais inteiros sem centavos', reaisDeCentavos(500000).replace(/\s/g, ' ') === 'R$ 5.000')
confere('reais com centavos', reaisDeCentavos(123456).replace(/\s/g, ' ') === 'R$ 1.234,56')

// 2. Apoiador.
const apoiadorOk = lerApoiador(form({ nome: 'Padaria Boa Mesa', cnpj: '11.222.333/0001-81', valor: '5.000,00', site: 'boamesa.com.br', situacao: 'recebido', publico: 'on', cota: 'Ouro' }))
confere('apoiador completo: aceita', Boolean(apoiadorOk.dados), apoiadorOk.erros.join(' '))
confere('apoiador: CNPJ só dígitos, valor com ponto', apoiadorOk.dados?.cnpj === '11222333000181' && apoiadorOk.dados?.valor === '5000.00')
confere('apoiador: CNPJ com dígito errado é recusado', lerApoiador(form({ nome: 'X Ltda', cnpj: '11.222.333/0001-82' })).erros.some((e) => /CNPJ/.test(e)))
confere('apoiador sem nome: recusa', !lerApoiador(form({ nome: ' ' })).dados)
confere('apoiador em negociação não vai à página', lerApoiador(form({ nome: 'Empresa', situacao: 'negociacao', publico: 'on' })).erros.some((e) => /negociação/.test(e)))
confere('apoiador sem situação nasce em negociação e fora da página', (() => { const d = lerApoiador(form({ nome: 'Empresa' })).dados; return d?.situacao === 'negociacao' && d.publico === false })())

// 3. Entrega, etapa e gasto.
confere('entrega no futuro: recusa', lerResultado(form({ data: '2026-12-05', tipo: 'cartazes', titulo: 'Entrega na Lapa', cartazes: '10' }), HOJE).erros.some((e) => /futuro/.test(e)))
confere('entrega em 31/02: recusa', !lerResultado(form({ data: '2026-02-31', tipo: 'cartazes', titulo: 'Entrega', cartazes: '10' }), HOJE).dados)
confere('entrega sem número nenhum: recusa', lerResultado(form({ data: HOJE, tipo: 'treinamento', titulo: 'Aula na Tijuca' }), HOJE).erros.some((e) => /ao menos um número/.test(e)))
confere('entrega de hoje com números: aceita', lerResultado(form({ data: HOJE, tipo: 'cartazes', titulo: 'Entrega na Lapa', cartazes: '120', estabelecimentos: '40' }), HOJE).dados?.cartazes === 120)
confere('entrega com tipo inventado: recusa', !lerResultado(form({ data: HOJE, tipo: 'live', titulo: 'Entrega', pessoas: '3' }), HOJE).dados)
confere('etapa: o mês vira o dia 1', lerEtapa(form({ mes: '2027-03', titulo: 'Entrega no Centro' })).dados?.mes === '2027-03-01')
confere('etapa: mês 13 não existe', !lerEtapa(form({ mes: '2027-13', titulo: 'Entrega no Centro' })).dados)
confere('gasto com valor zero: recusa', !lerAplicacao(form({ data: HOJE, categoria: 'impressao', descricao: 'Gráfica', valor: '0' }), HOJE).dados)
confere('gasto certo: aceita', lerAplicacao(form({ data: HOJE, categoria: 'impressao', descricao: 'Gráfica, 3.000 cartazes', valor: '4.500,00' }), HOJE).dados?.valor === '4500.00')

// 4. Metas, cotas e fechamento.
const cfg = lerConfiguracao(form({ meta_valor: '50.000,00', meta_cartazes: '5.000', cota_nome_0: 'Ouro', cota_valor_0: '10.000', cota_contrapartidas_0: 'Logo na página', cota_nome_2: 'Prata', mostrar_valores: 'on' }))
confere('configuração: metas e duas cotas (linha vazia no meio é pulada)', cfg.dados?.meta_valor === '50000.00' && cfg.dados.meta_cartazes === 5000 && cfg.dados.cotas.length === 2 && cfg.dados.cotas[1].nome === 'Prata', cfg.erros.join(' '))
confere('configuração: cota repetida é recusada', lerConfiguracao(form({ cota_nome_0: 'Ouro', cota_nome_1: 'ouro' })).erros.some((e) => /duas vezes/.test(e)))
confere('configuração: encerrar sem texto é recusado', lerConfiguracao(form({ encerrada_em: '2027-08-31' })).erros.some((e) => /fechamento/.test(e)))
confere('configuração: sem a caixa, os valores ficam ocultos', lerConfiguracao(form({})).dados?.mostrar_valores === false)
confere('cotas do banco: lixo é descartado', lerCotasDoBanco([{ nome: 'Ouro', valor: '10000.00' }, { nome: '' }, 'x', null, { nome: 'Prata', valor: 'abc' }]).map((c) => `${c.nome}:${c.valor}`).join() === 'Ouro:10000.00,Prata:null')
confere('cotas do banco: o que não é lista vira lista vazia', lerCotasDoBanco({ nome: 'Ouro' }).length === 0)

// 5. Pedido de proposta (formulário público).
const pedido = lerProposta({ empresa: ' Bar do Zé ', contato: 'José', email: ' Ze@Bar.com.br ', telefone: '21 99999-8888', interesse: 'Ouro', mensagem: 'Quero apoiar.' })
confere('pedido certo: aceita e limpa', pedido.dados?.empresa === 'Bar do Zé' && pedido.dados.email === 'ze@bar.com.br' && pedido.dados.telefone === '21999998888', pedido.erros.join(' '))
confere('pedido sem e-mail: recusa', lerProposta({ empresa: 'Bar', contato: 'José', email: 'ze@' }).erros.some((e) => /e-mail/.test(e)))
confere('pedido com campo que não é texto: recusa sem quebrar', !lerProposta({ empresa: { a: 1 }, contato: ['x'], email: 5 }).dados)
confere('pedido com mensagem enorme: recusa', !lerProposta({ empresa: 'Bar', contato: 'José', email: 'ze@bar.com.br', mensagem: 'x'.repeat(2001) }).dados)
confere('o aceite cabe na coluna (10 a 600)', ACEITE_DA_PROPOSTA.length >= 10 && ACEITE_DA_PROPOSTA.length <= 600)

// 6. Somas e quem aparece.
const apoiador = (a: Partial<ApoiadorNoBanco> & { id: string; nome: string }): ApoiadorNoBanco => ({ cnpj: null, cota: '', valor: null, apoio_em: '', site: null, logo_arquivo: null, situacao: 'recebido', publico: true, desde: null, observacao: '', ...a })
const apoiadores: ApoiadorNoBanco[] = [
  apoiador({ id: '1', nome: 'Zeta Alimentos', cota: 'Prata', valor: '2000.10' }),
  apoiador({ id: '2', nome: 'Alfa Bebidas', cota: 'Ouro', valor: '10000.20', logo_arquivo: 'abcdef012345.png', site: 'https://alfa.example/' }),
  apoiador({ id: '3', nome: 'Beta Gráfica', cota: 'Ouro', situacao: 'confirmado', valor: '3000.00', apoio_em: 'Impressão de 2.000 cartazes' }),
  apoiador({ id: '4', nome: 'Secreta S.A.', cota: 'Ouro', valor: '7000.00', publico: false }),
  apoiador({ id: '5', nome: 'Em Conversa Ltda', situacao: 'negociacao', valor: '99999.00', publico: true }),
  apoiador({ id: '6', nome: '<script>alert(1)</script> & Cia', cota: 'Fora da lista' }),
]
const resultados: ResultadoNoBanco[] = [
  { id: 'r1', data: '2026-12-03', tipo: 'cartazes', titulo: 'Entrega nos bares da Lapa', local: 'Lapa', cartazes: 120, estabelecimentos: 40, pessoas: 0, link: null },
  { id: 'r2', data: '2026-12-01', tipo: 'treinamento', titulo: 'Aula para garçons', local: 'Centro', cartazes: 0, estabelecimentos: 3, pessoas: 25, link: 'https://cruzvermelhariodejaneiro.org/noticias/aula/' },
]
const aplicacoes: AplicacaoNoBanco[] = [
  { id: 'a1', data: '2026-12-02', categoria: 'impressao', descricao: 'Gráfica', valor: '4500.15' },
  { id: 'a2', data: '2026-12-03', categoria: 'logistica', descricao: 'Combustível', valor: '300.15' },
]
const r = resumir({ apoiadores, resultados, aplicacoes })
confere('recebido soma só o que está recebido (com o apoiador não público, sem o confirmado e sem a negociação)', r.recebido === 200010 + 1000020 + 700000, String(r.recebido))
confere('confirmado fica à parte', r.confirmado === 300000)
confere('aplicado e saldo, sem erro de ponto flutuante', r.aplicado === 480030 && r.saldo === r.recebido - 480030)
confere('cartazes, estabelecimentos e pessoas', r.cartazes === 120 && r.estabelecimentos === 43 && r.pessoas === 25 && r.entregas === 2)
const cotas = [{ nome: 'Ouro', valor: '10000.00', contrapartidas: 'Logo no alto da página' }, { nome: 'Prata', valor: '2000.00', contrapartidas: '' }]
const naPagina = apoiadoresDaPagina(apoiadores, cotas)
confere('na página: só público e confirmado/recebido', naPagina.every((a) => a.publico && a.situacao !== 'negociacao') && naPagina.length === 4 && r.apoiadoresPublicos === 4)
confere('na página: ordem das cotas, depois o nome, fora da lista no fim', naPagina.map((a) => a.id).join() === '2,3,1,6', naPagina.map((a) => a.id).join())

// 7. A página.
const config: Configuracao = { meta_valor: '50000.00', meta_cartazes: 5000, meta_estabelecimentos: null, meta_pessoas: 500, cotas, mostrar_valores: true, encerrada_em: null, fechamento: null, relatorio_url: null }
const etapas: EtapaNoBanco[] = [
  { id: 'e1', mes: '2026-12-01', titulo: 'Lançamento e primeiras empresas', descricao: 'Abertura da captação.', situacao: 'concluida' },
  { id: 'e2', mes: '2027-02-01', titulo: 'Impressão e entrega no Centro', descricao: '', situacao: 'em_andamento' },
  { id: 'e3', mes: '2027-08-01', titulo: 'Relatório final', descricao: '', situacao: 'prevista' },
]
const dados = (mudancas: Partial<DadosDaCampanha> = {}): DadosDaCampanha => ({
  config, apoiadores: naPagina, entregas: resultados, etapas, aplicacoes, resumo: r,
  urlDaRota: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/proposta',
  participacao: { urlDaAdesao: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/adesao', urlDoMapa: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/mapa', urlDaNewsletter: 'https://palacio.cruzvermelhariodejaneiro.org/api/newsletter/inscrever' },
  agora: new Date('2026-12-04T15:00:00Z'), ...mudancas,
})
const cheia = paginaDaCampanha(dados())
const vazia = paginaDaCampanha(dados({ config: { ...config, cotas: [], meta_valor: null, meta_cartazes: null, meta_pessoas: null }, apoiadores: [], entregas: [], etapas: [], aplicacoes: [], resumo: resumir({ apoiadores: [], resultados: [], aplicacoes: [] }) }))
const encerrada = paginaDaCampanha(dados({ config: { ...config, encerrada_em: '2027-08-31', fechamento: 'Entregamos 5.200 cartazes.\n\nObrigado a quem apoiou.', relatorio_url: 'https://cruzvermelhariodejaneiro.org/transparencia/arquivos/relatorio-0123456789ab.pdf' } }))
const semValores = paginaDaCampanha(dados({ config: { ...config, mostrar_valores: false } }))

confere('página cheia: um h1 só', (cheia.match(/<h1[ >]/g) ?? []).length === 1)
confere('página cheia: canônico e indexável', cheia.includes('<link rel="canonical" href="https://cruzvermelhariodejaneiro.org/desengasgo/">') && cheia.includes('index, follow'))
confere('página cheia: nome do apoiador escapado', cheia.includes('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Cia') && !cheia.includes('<script>alert(1)</script>'))
confere('página cheia: quem não autorizou e quem está em negociação não aparecem', !cheia.includes('Secreta S.A.') && !cheia.includes('Em Conversa Ltda'))
confere('página cheia: valor individual de apoiador não aparece', !cheia.includes('10.000,20') && !cheia.includes('2.000,10'))
confere('página cheia: o total recebido aparece', cheia.includes('R$&nbsp;19.000,30') || cheia.includes('R$ 19.000,30') || /R\$\s19\.000,30/.test(cheia))
confere('página cheia: logo vem da pasta da campanha', cheia.includes('src="/desengasgo/apoiadores/abcdef012345.png"'))
confere('página cheia: metas com barra', cheia.includes('2% da meta de 5.000') && cheia.includes('5% da meta de 500'))
confere('página cheia: cronograma em ordem e com situação', cheia.indexOf('Lançamento e primeiras empresas') < cheia.indexOf('Relatório final') && cheia.includes('Em andamento'))
confere('página cheia: formulário aponta para a rota e leva o aceite', cheia.includes('action="https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/proposta"') && cheia.includes(ACEITE_DA_PROPOSTA))
confere('página cheia: cotas viram opções do formulário', cheia.includes('<option>Ouro</option><option>Prata</option>'))
confere('página cheia: a lei tem link para o Planalto', cheia.includes('https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15556.htm'))
confere('página: não chama o cartaz de oficial nem promete conformidade', !/cartaz oficial|modelo oficial da campanha|conforme a lei|em conformidade/i.test(cheia))
confere('página: nome da filial por extenso, sem "Cruz Vermelha RJ"', !/Cruz Vermelha RJ|CVB-RJ|CVBRJ/.test(cheia.replace(/<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/g, '')))
confere('página: sem travessão no texto da campanha', !/—/.test(cheia.slice(cheia.indexOf('<main'), cheia.indexOf('</main>')).replace(/Cruz Vermelha Brasileira — Filial[^<.]*|Centro, Rio de Janeiro\/RJ|10 — Centro/g, '')))
confere('página vazia: diz que está começando e não inventa número', vazia.includes('A campanha está começando') && !vazia.includes('<ul class="cd-numeros">'))
confere('página vazia: convida a primeira empresa', vazia.includes('A sua pode ser a primeira'))
confere('página vazia: sem cronograma e sem lista de entregas', !vazia.includes('id="cd-cronograma"') && !vazia.includes('id="cd-entregas"'))
confere('página vazia: formas gerais de apoio no lugar das cotas', vazia.includes('Apoio em serviço') && vazia.includes('<option>Levar à minha rede</option>'))
confere('encerrada: sem formulário e sem script', !encerrada.includes('data-cd-proposta') && !encerrada.includes('#apoiar'))
confere('encerrada: texto de fechamento em parágrafos e link do relatório', encerrada.includes('<p>Entregamos 5.200 cartazes.</p>') && encerrada.includes('<p>Obrigado a quem apoiou.</p>') && encerrada.includes('relatorio-0123456789ab.pdf'))
confere('encerrada: os números e os apoiadores continuam', encerrada.includes('Alfa Bebidas') && encerrada.includes('cartazes entregues'))
confere('sem valores: nenhum real na prestação de contas', !/R\$/.test(semValores.slice(semValores.indexOf('id="cd-contas"'), semValores.indexOf('id="apoiar"'))))
confere('rascunho: indexar=false sai com noindex', paginaDaCampanha(dados({ indexar: false })).includes('noindex'))
confere('htaccess: HTML sempre revalidado', /no-cache, must-revalidate/.test(htaccessDaCampanha()))

// Estabelecimentos: cadastro pelo site, código do QR, mapa e comprovante.
const adesao = { nome: 'Bar do Zé', cnpj: '11.222.333/0001-81', responsavel: 'José da Silva', email: 'ze@bardoze.com.br', telefone: '(21) 99999-8888', endereco: 'Rua do Ouvidor, 50', bairro: 'Centro', cidade: 'Rio de Janeiro', cep: '20040-030' }
const lida = lerAdesao({ ...adesao, mapa: true })
confere('adesão completa é aceita', Boolean(lida.dados) && lida.dados!.cnpj === '11222333000181' && lida.dados!.uf === 'RJ' && lida.dados!.no_mapa === true && lida.dados!.cep === '20040030')
confere('adesão: o mapa é opcional e nasce desmarcado', lerAdesao(adesao).dados?.no_mapa === false)
confere('adesão sem CNPJ é recusada', !lerAdesao({ ...adesao, cnpj: '' }).dados)
confere('adesão com CNPJ errado é recusada', !lerAdesao({ ...adesao, cnpj: '11.222.333/0001-80' }).dados)
confere('adesão sem endereço é recusada', !lerAdesao({ ...adesao, endereco: '' }).dados)
confere('adesão: quebra de linha no nome vira espaço', lerAdesao({ ...adesao, nome: 'Bar\ndo Zé' }).dados?.nome === 'Bar do Zé')
confere('consentimento gravado: só o mapa marcado leva o aceite do mapa', consentimentoDaAdesao(false) === ACEITE_DA_ADESAO && consentimentoDaAdesao(true).includes(ACEITE_DO_MAPA))
const codigo = codigoDeBytes(new Uint8Array(Array.from({ length: 24 }, (_, i) => i * 7)))
confere('código: seis caracteres do alfabeto sem 0/O/1/I/L', ehCodigo(codigo) && !/[01OIL]/.test(ALFABETO_DO_CODIGO))
confere('código: bytes insuficientes devolvem nulo', codigoDeBytes(new Uint8Array([255, 254, 253])) === null)
confere('código com letra ambígua ou minúscula é recusado', !ehCodigo('ABCDE0') && !ehCodigo('abcdef') && !ehCodigo('ABCDEFG') && !ehCodigo('ABCDEL'))
confere('QR e comprovante no domínio do site', urlDoQr('ABCDEF') === 'https://cruzvermelhariodejaneiro.org/desengasgo/c/ABCDEF' && urlDoComprovante('ABCDEF') === 'https://cruzvermelhariodejaneiro.org/desengasgo/p/ABCDEF')
confere('robô e pré-visualização de link não contam leitura', ehRobo(null) && ehRobo('WhatsApp/2.23') && ehRobo('Googlebot/2.1') && !ehRobo('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1'))
confere('ponto fora do Brasil é recusado', pontoValido(-22.9, -43.2) && !pontoValido(40.7, -74) && !pontoValido(null, null) && !pontoValido(NaN, -43))
const est = (m: Partial<EstabelecimentoNoBanco>): EstabelecimentoNoBanco => ({ ...lida.dados!, id: 'e', codigo: 'ABCDEF', lat: -22.9, lng: -43.2, situacao: 'ativo', acessos: 0, criadoEm: '2026-12-04T15:00:00Z', ...m })
const mapa = dadosDoMapa([
  est({ id: '1', nome: 'Com ponto', acessos: 12 }),
  est({ id: '2', nome: 'Não autorizou', no_mapa: false, acessos: 5 }),
  est({ id: '3', nome: 'Sem ponto', lat: null, lng: null, acessos: 3 }),
  est({ id: '4', nome: 'Oculto', situacao: 'oculto', acessos: 100 }),
  est({ id: '5', nome: 'Mais lido', acessos: 40 }),
])
confere('mapa: só aparece quem autorizou, tem ponto e está ativo', mapa.pontos.map((p) => p.nome).join() === 'Mais lido,Com ponto')
confere('mapa: os totais contam os ativos e deixam o oculto de fora', mapa.participantes === 4 && mapa.acessos === 60 && mapa.noMapa === 2)
confere('mapa: nada do responsável sai nos pontos', !/José|ze@bardoze|99999/.test(JSON.stringify(mapa)))
const comprovante = paginaDoComprovante({ codigo: 'ABCDEF', nome: 'Bar <do> Zé', cnpj: '11222333000181', endereco: 'Rua do Ouvidor, 50', bairro: 'Centro', cidade: 'Rio de Janeiro', uf: 'RJ', criadoEm: '2026-12-04T15:00:00Z', acessos: 1 }, '<svg viewBox="0 0 1 1"></svg>', '/qr')
confere('comprovante: nome escapado, CNPJ formatado e data por extenso', comprovante.includes('Bar &lt;do&gt; Zé') && comprovante.includes('11.222.333/0001-81') && comprovante.includes('4 de dezembro de 2026'))
confere('comprovante: diz participação e não atesta a lei', comprovante.includes('participa da Campanha do Desengasgo') && comprovante.includes('não é um documento de fiscalização') && !/está regular|em conformidade|certificad/i.test(comprovante))
confere('comprovante: sem dado do responsável e fora dos buscadores', !/José|ze@bardoze/.test(comprovante) && comprovante.includes('noindex'))
const email = emailDaAdesao({ nome: 'Bar <do> Zé', responsavel: 'José da Silva', codigo: 'ABCDEF' })
confere('e-mail: primeiro nome, link do comprovante e HTML escapado', email.texto.startsWith('Olá, José.') && email.texto.includes(urlDoComprovante('ABCDEF')) && email.html.includes('Bar &lt;do&gt; Zé'))
confere('página: seção do mapa com a rota e o cadastro', cheia.includes('data-cd-mapa="https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/mapa"') && cheia.includes('data-cd-adesao'))
confere('página: os aceites do cadastro são os gravados', cheia.includes(ACEITE_DA_ADESAO) && cheia.includes(ACEITE_DO_MAPA))
confere('página: as ofertas usam o aceite da newsletter, opcionais e desmarcadas', cheia.includes(TEXTO_DO_CONSENTIMENTO) && cheia.includes(TEXTO_DO_CONSENTIMENTO_WHATSAPP) && !/name="(mapa|ofertas|ofertas_whatsapp)" type="checkbox" (checked|required)/.test(cheia))
confere('página: o mapa só busca arquivos de fora no clique, com integridade', cheia.includes("integrity='sha384-") && !/<script[^>]+src="https:\/\/unpkg/.test(cheia) && !/<link[^>]+unpkg/.test(cheia))
confere('página: diz que o número é de leituras do QR', cheia.includes('O número é de leituras do QR, não de pessoas que viram o cartaz'))
confere('encerrada: o mapa fica, o cadastro sai', encerrada.includes('data-cd-mapa') && !/<form[^>]*data-cd-adesao/.test(encerrada))
confere('sem as rotas, a página sai sem a seção do mapa', !paginaDaCampanha(dados({ participacao: undefined })).includes('data-cd-mapa'))
confere('htaccess: endereços curtos do QR e do comprovante vão ao Palácio', htaccessDaCampanha().includes('RewriteRule ^c/([A-Za-z0-9]{6})/?$ https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/c/$1 [R=302,L]') && htaccessDaCampanha().includes('/api/publico/campanha/participante/$1'))

const pasta = process.argv[2]
if (pasta) {
  mkdirSync(pasta, { recursive: true })
  for (const [nome, html] of Object.entries({ cheia, vazia, encerrada, 'sem-valores': semValores })) writeFileSync(join(pasta, `${nome}.html`), html)
  console.log(`\nPáginas de exemplo gravadas em ${pasta}`)
}

console.log(falhas ? `\n${falhas} conferência(s) falharam.` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
