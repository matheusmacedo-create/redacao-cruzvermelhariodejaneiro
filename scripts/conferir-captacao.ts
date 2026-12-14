/**
 * Confere a captação com empresas (lib/captacao): as regras de leitura, as
 * somas, quem aparece na página e a página da Campanha do Desengasgo.
 *   npx tsx scripts/conferir-captacao.ts            confere
 *   npx tsx scripts/conferir-captacao.ts <pasta>    confere e grava as páginas de exemplo em <pasta>
 */
import { existsSync } from 'node:fs'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  ACEITE_DA_PROPOSTA, apoiadoresDaPagina, extensaoDaImagem, lerAplicacao, lerApoiador, lerConfiguracao, lerCotasDoBanco, lerEndereco, lerEtapa, lerProposta,
  lerQuantidade, lerResultado, lerTelefone, percentual, reaisDeCentavos, resumir,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Configuracao, type EtapaNoBanco, type ResultadoNoBanco,
} from '../lib/captacao/regras'
import { htaccessDaCampanha, paginaDaCampanha, type DadosDaCampanha } from '../lib/captacao/pagina'
import {
  ACEITE_DA_ADESAO, ACEITE_DO_MAPA, ACEITE_UNICO_DA_ADESAO, ALFABETO_DO_CODIGO, codigoDeBytes, consentimentoDaAdesao, dadosDoMapa, ehCodigo, ehRobo, emailDaAdesao, lerAdesao,
  paginaDoComprovante, pontoValido, urlDoComprovante, urlDoQr, type EstabelecimentoNoBanco,
  FALAS, MENSAGEM_DE_CADASTRO, adesaoPeloWhatsapp, chaveDeBytes, chaveNaMensagem, cnpjNaMensagem, dadosDaEmpresa, ehChaveDeEmail, etapaDoFunil, funilDosEstabelecimentos,
  idDoBotaoDaAdesao, lerBotaoDaAdesao, lerRespostaEscrita, linkDoWhatsapp, mensagemDeConfirmacao, paginaDeConfirmacaoInvalida, paginaDeConfirmado, paginaDoQr,
  rotuloDaOrigem,
} from '../lib/captacao/estabelecimentos'
import { TEXTO_DO_CONSENTIMENTO } from '../lib/newsletter/inscricao'
import { ACEITE_DA_FOTO, FOTOS_NA_PAGINA, caminhoDaFotoDoCartaz, ehIdDeFoto, estadoDaFoto, fotosDaPagina, paginaDaFotoRecebida, paginaDeFotoNaoEnviada, secaoDaFoto, type FotoNoBanco } from '../lib/captacao/fotos'

let falhas = 0
function confere(nome: string, ok: boolean, detalhe = '') {
  if (!ok) falhas++
  console.log(`${ok ? '✓' : '✗'} ${nome}${ok || !detalhe ? '' : ` — ${detalhe}`}`)
}
import { saidasDoQr } from '../lib/captacao/qr'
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
const PARTICIPACAO = {
  urlDaAdesao: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/adesao', urlDoMapa: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/mapa',
  urlDaNewsletter: 'https://palacio.cruzvermelhariodejaneiro.org/api/newsletter/inscrever', urlDoCnpj: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/cnpj',
  urlDoWhatsapp: linkDoWhatsapp('5521970000000', MENSAGEM_DE_CADASTRO),
}
const MINIATURAS = 'https://palacio.cruzvermelhariodejaneiro.org/images/desengasgo'
const dados = (mudancas: Partial<DadosDaCampanha> = {}): DadosDaCampanha => ({
  urlDasMiniaturas: MINIATURAS,
  config, apoiadores: naPagina, entregas: resultados, etapas, aplicacoes, resumo: r,
  urlDaRota: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/proposta',
  participacao: PARTICIPACAO,
  agora: new Date('2026-12-04T15:00:00Z'), ...mudancas,
})
const cheia = paginaDaCampanha(dados())
const vazia = paginaDaCampanha(dados({ config: { ...config, cotas: [], meta_valor: null, meta_cartazes: null, meta_pessoas: null }, apoiadores: [], entregas: [], etapas: [], aplicacoes: [], resumo: resumir({ apoiadores: [], resultados: [], aplicacoes: [] }) }))
const encerrada = paginaDaCampanha(dados({ config: { ...config, encerrada_em: '2027-08-31', fechamento: 'Entregamos 5.200 cartazes.\n\nObrigado a quem apoiou.', relatorio_url: 'https://cruzvermelhariodejaneiro.org/transparencia/arquivos/relatorio-0123456789ab.pdf' } }))
confere('busca: a aba e a descrição levam as palavras de quem procura o cartaz', /<title>Cartaz de desengasgo para baixar e imprimir em PDF[^<]*<\/title>/.test(cheia) && /<meta name="description" content="Baixe grátis o cartaz de desengasgo em PDF[^"]*Lei 15\.556[^"]*">/.test(cheia) && !/<meta name="description" content="[^"]*…/.test(cheia))
confere('busca: a página liga o guia e as matérias do assunto no texto', ['/rcp-e-manobra-de-heimlich/#engasgo', '/noticias/lei-15556-cartaz-de-desengasgo/', '/noticias/cartaz-de-desengasgo/', '/noticias/treinamento-de-desengasgo/'].every((u) => cheia.includes(`href="${u}"`)))
confere('busca: "baixe e imprima" leva à vitrine da própria página, e a imagem do topo tem texto', cheia.includes('<a href="#cartaz">baixe e imprima agora</a>') && cheia.includes('alt="Cartaz de desengasgo da Cruz Vermelha Brasileira Rio de Janeiro, modelo em pé"'))
confere('busca: encerrada, a aba volta ao nome da campanha', /<title>Campanha do Desengasgo[^<]*<\/title>/.test(encerrada))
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
confere('adesão de página antiga (sem aceite=unico): o mapa segue a caixa, desmarcada', lerAdesao(adesao).dados?.no_mapa === false)
confere('adesão com o aceite único: vai ao mapa sem caixa própria', lerAdesao({ ...adesao, aceite: 'unico' }).dados?.no_mapa === true)
confere('aceite único: cobre os dados, o mapa e termina com o texto que a newsletter grava', ACEITE_UNICO_DA_ADESAO.includes('mapa público') && ACEITE_UNICO_DA_ADESAO.endsWith(TEXTO_DO_CONSENTIMENTO) && TEXTO_DO_CONSENTIMENTO.includes('WhatsApp'))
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
const SEM_VISITA = { medicao: null, fonte: null, meio: null, campanha: null, anuncio: null }
const est = (m: Partial<EstabelecimentoNoBanco>): EstabelecimentoNoBanco => ({
  ...lida.dados!, id: 'e', codigo: 'ABCDEF', lat: -22.9, lng: -43.2, situacao: 'ativo', acessos: 0, criadoEm: '2026-12-04T15:00:00Z',
  canal: 'site', whatsapp: null, confirmadoEm: '2026-12-04T15:05:00Z', confirmadoPor: 'email', ativadoEm: '2026-12-05T12:00:00Z', visita: SEM_VISITA,
  contatoParadoEm: null, renovadoEm: null, renovacaoVencidaEm: null, indicadoPor: null, ...m,
})
const lista = [
  est({ id: '1', nome: 'Com ponto', acessos: 12, ativadoEm: '2026-12-06T12:00:00Z' }),
  est({ id: '2', nome: 'Não autorizou', no_mapa: false, acessos: 5 }),
  est({ id: '3', nome: 'Sem ponto', lat: null, lng: null, acessos: 3 }),
  est({ id: '4', nome: 'Oculto', situacao: 'oculto', acessos: 100 }),
  est({ id: '5', nome: 'Ativou primeiro', acessos: 40, ativadoEm: '2026-12-05T09:00:00Z' }),
  est({ id: '6', nome: 'Confirmou e não afixou', ativadoEm: null, canal: 'whatsapp', whatsapp: '5521999998888', confirmadoPor: 'whatsapp', email: null }),
  est({ id: '7', nome: 'Não confirmou', confirmadoEm: null, confirmadoPor: null, ativadoEm: null, visita: { medicao: true, fonte: 'google', meio: 'cpc', campanha: 'desengasgo', anuncio: 'google' } }),
]
const mapa = dadosDoMapa(lista)
confere('mapa: só aparece quem ativou, autorizou, tem ponto e não foi oculto, do que ativou primeiro ao mais novo', mapa.pontos.map((p) => p.nome).join() === 'Ativou primeiro,Com ponto')
confere('mapa: os totais contam só os ativados', mapa.participantes === 4 && mapa.acessos === 60 && mapa.noMapa === 2)
confere('mapa: nada do responsável e nenhuma leitura por casa saem nos pontos', !/José|ze@bardoze|99999|acessos":\d+,"desde/.test(JSON.stringify(mapa.pontos)) && !('acessos' in mapa.pontos[0]))
const funil = funilDosEstabelecimentos(lista)
confere('funil: cadastrados, confirmados e ativados, sem o oculto', funil.total.cadastrados === 6 && funil.total.confirmados === 5 && funil.total.ativados === 4)
confere('funil: por origem, com o WhatsApp e o anúncio separados', funil.porOrigem.some((l) => l.origem === 'WhatsApp' && l.cadastrados === 1 && l.ativados === 0) && funil.porOrigem.some((l) => l.origem === 'Anúncio do Google' && l.confirmados === 0))
confere('funil: a etapa de cada cadastro', etapaDoFunil(lista[0]) === 'ativado' && etapaDoFunil(lista[5]) === 'confirmado' && etapaDoFunil(lista[6]) === 'cadastrado')
confere('origem: sem o sim para estatística não se afirma de onde veio', rotuloDaOrigem(est({})) === 'Site (origem não informada)' && rotuloDaOrigem(est({ visita: { ...SEM_VISITA, medicao: true, fonte: 'instagram', meio: 'social' } })) === 'Site, vindo de instagram (social)')

const base = { codigo: 'ABCDEF', nome: 'Bar <do> Zé', cnpj: '11222333000181', endereco: 'Rua do Ouvidor, 50', bairro: 'Centro', cidade: 'Rio de Janeiro', uf: 'RJ', criadoEm: '2026-12-04T15:00:00Z', acessos: 1 }
const comprovante = paginaDoComprovante({ ...base, confirmadoEm: '2026-12-04T15:05:00Z', ativadoEm: '2026-12-05T12:00:00Z' }, '<svg viewBox="0 0 1 1"></svg>', '/qr')
confere('comprovante: nome escapado, CNPJ formatado e data por extenso', comprovante.includes('Bar &lt;do&gt; Zé') && comprovante.includes('11.222.333/0001-81') && comprovante.includes('4 de dezembro de 2026'))
confere('comprovante: diz participação e não atesta a lei', comprovante.includes('participa da Campanha do Desengasgo') && comprovante.includes('não é um documento de fiscalização') && !/está regular|em conformidade|certificad/i.test(comprovante))
confere('comprovante: sem dado do responsável e fora dos buscadores', !/José|ze@bardoze/.test(comprovante) && comprovante.includes('noindex'))
confere('comprovante ativado: mostra as leituras e desde quando', comprovante.includes('Cartaz ativo desde 5 de dezembro de 2026') && comprovante.includes('1 leitura do QR'))
const naoConfirmado = paginaDoComprovante({ ...base, acessos: 0, confirmadoEm: null, ativadoEm: null }, '<svg viewBox="0 0 1 1"></svg>', '/qr')
confere('comprovante sem confirmação: avisa e não mostra leituras', naoConfirmado.includes('Falta confirmar o cadastro') && !naoConfirmado.includes('leitura do QR até agora'))
confere('comprovante confirmado e sem leitura: pede para afixar e ler o QR', paginaDoComprovante({ ...base, acessos: 0, confirmadoEm: '2026-12-04T15:05:00Z', ativadoEm: null }, '<svg viewBox="0 0 1 1"></svg>', '/qr').includes('Falta ativar'))

// A foto do cartaz no lugar.
const ID_A = '11111111-1111-4111-8111-111111111111', ID_B = '22222222-2222-4222-8222-222222222222', ID_C = '33333333-3333-4333-8333-333333333333'
const foto = (m: Partial<FotoNoBanco>): FotoNoBanco => ({ id: ID_A, estabelecimentoId: '1', situacao: 'aprovada', temArquivo: true, largura: 1600, altura: 1200, criadaEm: '2026-12-10T12:00:00Z', decididaEm: '2026-12-10T15:00:00Z', ...m })
const secao = (confirmado: boolean, ativado: boolean, fotos: FotoNoBanco[]) => secaoDaFoto({ confirmado, ativado, estado: estadoDaFoto(fotos), urlDeEnvio: '/api/publico/campanha/participante/ABCDEF/foto' })
const semFoto = secao(true, false, [])
confere('foto: o comprovante confirmado pede a foto, com o aceite letra por letra e a política', semFoto.includes('Mostre onde o cartaz ficou') && semFoto.includes(ACEITE_DA_FOTO) && semFoto.includes('/privacidade/') && semFoto.includes('enctype="multipart/form-data"') && semFoto.includes('name="consentimento" type="checkbox" required'))
confere('foto: o aceite diz onde a foto aparece, com o quê, e que dá para retirar', /nome, o bairro e a cidade/.test(ACEITE_DA_FOTO) && /página da Campanha do Desengasgo/.test(ACEITE_DA_FOTO) && /retirada da foto a qualquer momento/.test(ACEITE_DA_FOTO) && ACEITE_DA_FOTO.length <= 1200)
confere('foto: avisa que a equipe confere e pede foto sem pessoas', semFoto.includes('Depois de conferida pela equipe') && semFoto.includes('Evite pessoas na foto'))
confere('foto: sem a confirmação do cadastro não há formulário', !secao(false, false, []).includes('<form') && secao(false, false, []).includes('Depois de confirmar o cadastro'))
confere('foto: em conferência, diz que recebeu e não mostra imagem', secao(true, true, [foto({ situacao: 'pendente', decididaEm: null })]).includes('Recebemos a foto') && !secao(true, true, [foto({ situacao: 'pendente', decididaEm: null })]).includes('<img'))
confere('foto: publicada, mostra a imagem pela rota pública e oferece trocar', secao(true, true, [foto({})]).includes(`src="/api/publico/campanha/foto/${ID_A}"`) && secao(true, true, [foto({})]).includes('Nova foto do cartaz'))
confere('foto: publicada antes da primeira leitura, diz quando vai à página', secao(true, false, [foto({})]).includes('depois da primeira leitura do QR'))
confere('foto: a última recusada pede outra; com outra em conferência, não', secao(true, true, [foto({ situacao: 'recusada', temArquivo: false })]).includes('não foi publicada') && !secao(true, true, [foto({ situacao: 'recusada', temArquivo: false, criadaEm: '2026-12-09T12:00:00Z' }), foto({ id: ID_B, situacao: 'pendente', decididaEm: null })]).includes('não foi publicada'))
const comFoto = paginaDoComprovante({ ...base, acessos: 0, confirmadoEm: '2026-12-04T15:05:00Z', ativadoEm: null }, '<svg viewBox="0 0 1 1"></svg>', '/qr', [], [], semFoto)
confere('foto: o comprovante que falta ativar aponta para o envio da foto', comFoto.includes('<a href="#foto">envie uma foto do cartaz no lugar</a>') && comFoto.includes('id="foto"'))
const galeria = fotosDaPagina(lista, [
  foto({ id: ID_A, estabelecimentoId: '1', decididaEm: '2026-12-10T15:00:00Z' }),
  foto({ id: ID_B, estabelecimentoId: '2', decididaEm: '2026-12-11T15:00:00Z' }),
  foto({ id: ID_C, estabelecimentoId: '4' }),
  foto({ id: ID_C, estabelecimentoId: '6' }),
  foto({ id: ID_C, estabelecimentoId: '5', situacao: 'pendente', decididaEm: null }),
  foto({ id: ID_C, estabelecimentoId: '3', situacao: 'recusada', temArquivo: false }),
])
confere('página: só foto aprovada de cadastro ativo e ativado, da aprovação mais nova à mais antiga', galeria.map((f) => f.nome).join() === 'Não autorizou,Com ponto')
confere('página: a foto vale mesmo sem o mapa, e não leva endereço, responsável nem leituras', galeria[0].nome === 'Não autorizou' && Object.keys(galeria[0]).sort().join() === 'altura,largura,lugar,nome,url' && !/Ouvidor|José|ze@bardoze/.test(JSON.stringify(galeria)))
confere('página: o endereço da foto é a rota pública do Palácio', galeria[1].url === `https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/foto/${ID_A}`)
confere('página: no máximo o teto de fotos', fotosDaPagina(lista, Array.from({ length: FOTOS_NA_PAGINA + 5 }, () => foto({}))).length === FOTOS_NA_PAGINA)
confere('página: a seção das fotos existe e só entra imagem do Palácio', cheia.includes('class="cd-fotos" hidden') && cheia.includes('https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/foto/'))
confere('foto: o caminho no Blob tem o prefixo que o banco exige', caminhoDaFotoDoCartaz('ws', 'casa', ID_A) === `captacao/fotos/ws/casa/${ID_A}.jpg`)
confere('foto: id fora do formato é recusado', ehIdDeFoto(ID_A) && !ehIdDeFoto('../x') && !ehIdDeFoto('AAAAAAAA-1111-4111-8111-111111111111'))
confere('foto: as páginas de resposta sem JavaScript voltam ao comprovante e escapam o motivo', paginaDaFotoRecebida('ABCDEF').includes(urlDoComprovante('ABCDEF')) && paginaDeFotoNaoEnviada('ABCDEF', '<b>x</b>').includes('&lt;b&gt;x&lt;/b&gt;') && paginaDeFotoNaoEnviada(null, 'x').includes('/desengasgo/'))
const email = emailDaAdesao({ nome: 'Bar <do> Zé', responsavel: 'José da Silva', codigo: 'ABCDEF', urlDeConfirmacao: 'https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/confirmar/0123456789abcdef0123456789abcdef' })
confere('e-mail: primeiro nome, link de confirmar, comprovante e HTML escapado', email.texto.startsWith('Olá, José.') && email.texto.includes('/confirmar/0123456789abcdef0123456789abcdef') && email.texto.includes(urlDoComprovante('ABCDEF')) && email.html.includes('Bar &lt;do&gt; Zé') && email.html.includes('Confirmar o cadastro'))
confere('e-mail: quem não fez o cadastro sabe que pode ignorar', email.texto.includes('Se não foi você'))

// Confirmação e cadastro pelo WhatsApp.
const chave = chaveDeBytes(new Uint8Array(Array.from({ length: 32 }, (_, i) => i * 5)))!
confere('chave do WhatsApp: oito caracteres do alfabeto do código', /^[A-HJKMNP-Z2-9]{8}$/.test(chave))
confere('chave do e-mail: 32 hexadecimais minúsculos', ehChaveDeEmail('0123456789abcdef0123456789abcdef') && !ehChaveDeEmail('0123456789ABCDEF0123456789abcdef') && !ehChaveDeEmail('abc'))
confere('a mensagem pronta de confirmação devolve a chave', chaveNaMensagem(mensagemDeConfirmacao(chave)) === chave)
confere('chave sem a palavra desengasgo não é da campanha', chaveNaMensagem(`meu código é ${chave}`) === null && chaveNaMensagem('Campanha do Desengasgo') === null)
confere('link do WhatsApp: número só com dígitos e texto codificado', linkDoWhatsapp('+55 (21) 97000-0000', 'Olá: é') === 'https://wa.me/5521970000000?text=Ol%C3%A1%3A%20%C3%A9')
confere('cadastro pelo WhatsApp: a mensagem pronta com o CNPJ é lida', cnpjNaMensagem(`${MENSAGEM_DE_CADASTRO}11.222.333/0001-81`) === '11222333000181' && cnpjNaMensagem(`${MENSAGEM_DE_CADASTRO}11222333000181`) === '11222333000181')
confere('no número da campanha o CNPJ vale sozinho ou no meio da frase', cnpjNaMensagem('11.222.333/0001-81') === '11222333000181' && cnpjNaMensagem('o cnpj do meu bar é 11222333000181, obrigado') === '11222333000181' && cnpjNaMensagem('bom dia') === null)
confere('CNPJ com dígito errado não passa', cnpjNaMensagem(`${MENSAGEM_DE_CADASTRO}11.222.333/0001-80`) === null)
confere('número comprido que não é CNPJ não passa (telefone, 15 dígitos)', cnpjNaMensagem('meu telefone é 5521970000000') === null && cnpjNaMensagem('112223330001811') === null)
confere('botões: o id leva o CNPJ e a escolha do mapa', lerBotaoDaAdesao(idDoBotaoDaAdesao(true, '11222333000181'))?.noMapa === true && lerBotaoDaAdesao(idDoBotaoDaAdesao(false, '11222333000181'))?.noMapa === false && lerBotaoDaAdesao('dsg:m:11222333000180') === null && lerBotaoDaAdesao('cad:a:0123') === null)
confere('sem botões: a resposta escrita vale', lerRespostaEscrita('desengasgo sim 11222333000181')?.noMapa === true && lerRespostaEscrita('Desengasgo sem mapa 11.222.333/0001-81')?.noMapa === false && lerRespostaEscrita('sim') === null)
const empresa = { cnpj: '11222333000181', razaoSocial: 'JOSE DA SILVA BAR LTDA', nomeFantasia: 'BAR DO ZE', endereco: 'RUA, DO OUVIDOR, 50, CENTRO', municipio: 'RIO DE JANEIRO', uf: 'RJ', cep: '20040030', ativa: true }
confere('dados da Receita saem em caixa de título, com o nome fantasia na frente', dadosDaEmpresa(empresa).nome === 'Bar do Ze' && dadosDaEmpresa(empresa).cidade === 'Rio de Janeiro' && dadosDaEmpresa({ ...empresa, nomeFantasia: '' }).nome === 'Jose da Silva Bar Ltda')
const peloZap = adesaoPeloWhatsapp(empresa, { nomeNoWhatsapp: 'Zé', noMapa: true })
confere('cadastro pelo WhatsApp: sem e-mail, no RJ, com o nome do perfil', peloZap.email === null && peloZap.uf === 'RJ' && peloZap.responsavel === 'Zé' && peloZap.no_mapa && adesaoPeloWhatsapp(empresa, { nomeNoWhatsapp: null, noMapa: false }).responsavel.length >= 2)
confere('fala de conferir: mostra o que achou e os dois aceites antes do toque', FALAS.conferir(dadosDaEmpresa(empresa)).includes('Bar do Ze') && FALAS.conferir(dadosDaEmpresa(empresa)).includes(ACEITE_DA_ADESAO) && FALAS.conferir(dadosDaEmpresa(empresa)).includes(ACEITE_DO_MAPA))
confere('fala de feito: comprovante, e o passo da ativação só para quem não ativou', FALAS.feito({ nome: 'Bar', codigo: 'ABCDEF', ativado: false }).includes('leia o QR') && FALAS.feito({ nome: 'Bar', codigo: 'ABCDEF', ativado: false }).includes(urlDoComprovante('ABCDEF')) && !FALAS.feito({ nome: 'Bar', codigo: 'ABCDEF', ativado: true }).includes('Falta um passo'))
confere('falas: nenhuma diz que a casa está regular com a lei', !/regular|conformidade|oficial/i.test(JSON.stringify([FALAS.pedirCnpj, FALAS.conferir(dadosDaEmpresa(empresa)), FALAS.feito({ nome: 'Bar', codigo: 'ABCDEF', ativado: false })])))

// A página que o QR abre e a confirmação pelo e-mail.
const doQr = paginaDoQr('Bar <do> Zé', saidasDoQr(null))
confere('página do QR: nome da casa escapado, 192 e os três casos do guia', doQr.includes('Bar &lt;do&gt; Zé') && doQr.includes('href="tel:192"') && doQr.includes('até 5 tapas nas costas e até 5 compressões na barriga') && doQr.includes('até 5 compressões no meio do peito'))
confere('página do QR: fontes com link e as saídas para guia, curso e doação', doQr.includes('redcross.org/take-a-class/resources/learn-first-aid/adult-child-choking') && doQr.includes('ifrc.org') && doQr.includes('/rcp-e-manobra-de-heimlich/?utm_source=cartaz') && doQr.includes('/matricula-cursos-presenciais/') && doQr.includes('/doe/'))
confere('página do QR: sem nome quando o código não vale, e fora dos buscadores', !paginaDoQr(null, saidasDoQr(null)).includes('Você leu o cartaz') && doQr.includes('noindex'))
confere('confirmação: página de feito leva ao comprovante; link inválido não promete nada', paginaDeConfirmado({ nome: 'Bar', codigo: 'ABCDEF', ativado: false }).includes(urlDoComprovante('ABCDEF')) && paginaDeConfirmacaoInvalida().includes('não vale mais'))

confere('página: seção do mapa com a rota e o cadastro', cheia.includes('data-cd-mapa="https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/mapa"') && cheia.includes('data-cd-adesao'))
confere('página: o cadastro tem uma caixa só, com o aceite único gravado', cheia.includes(ACEITE_UNICO_DA_ADESAO) && !/name="(mapa|ofertas|ofertas_whatsapp)"/.test(cheia) && cheia.split('<form class="cd-form" method="post" action="https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/adesao"')[1].split('</form>')[0].split('type="checkbox"').length === 2)
confere('página: o cadastro e a inscrição nas novidades avisam as rotas de que o aceite é o único', cheia.includes("d.aceite='unico'") && cheia.includes("aceite:'unico',origem:'desengasgo'"))
confere('página: o mapa só busca arquivos de fora no clique, com integridade', cheia.includes("integrity='sha384-") && !/<script[^>]+src="https:\/\/unpkg/.test(cheia) && !/<link[^>]+unpkg/.test(cheia))
confere('página: diz que o total é de leituras do QR e que o mapa espera a primeira leitura', cheia.includes('O total é de leituras do QR, não de pessoas que viram o cartaz') && cheia.includes('quando o QR é lido pela primeira vez'))
confere('página: duas portas no topo, o estabelecimento primeiro', cheia.indexOf('href="#participar">Tenho um bar ou restaurante') > 0 && cheia.indexOf('href="#participar">Tenho um bar ou restaurante') < cheia.indexOf('href="#apoiar">Quero que a minha empresa apoie'))
confere('página: o CNPJ vem antes do nome e tem a rota de consulta', cheia.indexOf('name="cnpj"') < cheia.indexOf('name="nome"') && cheia.includes('data-cd-cnpj="https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/cnpj"'))
confere('página: o botão do WhatsApp só existe com o número do Palácio', cheia.includes('data-cd-zap') && cheia.includes('https://wa.me/5521970000000?text=') && !paginaDaCampanha(dados({ participacao: { ...PARTICIPACAO, urlDoWhatsapp: null } })).includes('<a class="cd-botao cd-botao-vazado" href="https://wa.me'))
confere('página: a origem da visita vai no cadastro, pela função de sempre', cheia.includes('function origemDaVisita()') && cheia.includes('d.medicao=o.medicao'))
confere('página: o mapa abre mesmo vazio, com a sede de referência', /cd-mapa-abrir" type="button" data-cd-sede="-22\.\d+,-43\.\d+"/.test(cheia) && cheia.includes('ao redor da nossa sede') && !encerrada.includes('ao redor da nossa sede'))
confere('encerrada: o mapa fica, o cadastro sai', encerrada.includes('data-cd-mapa') && !/<form[^>]*data-cd-adesao/.test(encerrada))
confere('sem as rotas, a página sai sem a seção do mapa', !paginaDaCampanha(dados({ participacao: undefined })).includes('data-cd-mapa'))
confere('página: a barra de atalhos leva ao cartaz, ao cadastro, ao mapa, ao apoio, à lei, às contas e às dúvidas', ['#cartaz', '#participar', '#cd-mapa', '#cd-apoio', '#cd-lei', '#cd-contas', '#cd-perguntas'].every((a) => cheia.includes(`<a ${a === '#cartaz' ? 'class="cd-forte" ' : ''}href="${a}">`)) && ['cartaz', 'participar', 'cd-mapa', 'cd-apoio', 'cd-lei', 'cd-contas', 'cd-perguntas'].every((id) => cheia.includes(` id="${id}"`)))
confere('página: a vitrine baixa os quatro modelos pelo endereço do site, com a miniatura do Palácio', ['retrato-a4', 'retrato-a3', 'paisagem-a4', 'paisagem-a3'].every((m) => cheia.includes(`href="/desengasgo/cartaz/${m}.pdf"`)) && !cheia.includes('retrato-a4-parceiros') && cheia.includes(`${MINIATURAS}/cartaz-em-pe.webp`) && cheia.includes(`${MINIATURAS}/cartaz-deitado.webp`) && existsSync('public/images/desengasgo/cartaz-em-pe.webp') && existsSync('public/images/desengasgo/cartaz-deitado.webp'))
confere('página sem as miniaturas: sem vitrine e sem o atalho do cartaz', !paginaDaCampanha(dados({ urlDasMiniaturas: undefined })).includes('href="#cartaz"'))
confere('página encerrada: a vitrine fica, o cadastro e o apoio saem dos atalhos', encerrada.includes('href="/desengasgo/cartaz/retrato-a4.pdf"') && !encerrada.includes('<a href="#participar">Cadastrar estabelecimento</a>') && !encerrada.includes('<a href="#cd-apoio">'))
confere('htaccess: o download do cartaz vai à rota pública do Palácio', htaccessDaCampanha().includes('RewriteRule ^cartaz/([a-z0-9-]{3,40})\\.pdf$ https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/modelo?m=$1 [R=302,L]'))
confere('htaccess: endereços curtos do QR e do comprovante vão ao Palácio', htaccessDaCampanha().includes('RewriteRule ^c/([A-Za-z0-9]{6})/?$ https://palacio.cruzvermelhariodejaneiro.org/api/publico/campanha/c/$1 [R=302,L]') && htaccessDaCampanha().includes('/api/publico/campanha/participante/$1'))

const pasta = process.argv[2]
if (pasta) {
  mkdirSync(pasta, { recursive: true })
  for (const [nome, html] of Object.entries({ cheia, vazia, encerrada, 'sem-valores': semValores })) writeFileSync(join(pasta, `${nome}.html`), html)
  console.log(`\nPáginas de exemplo gravadas em ${pasta}`)
}

console.log(falhas ? `\n${falhas} conferência(s) falharam.` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
