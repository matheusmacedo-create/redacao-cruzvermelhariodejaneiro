/**
 * Confere o rastreio pelo QR (lib/captacao/qr.ts): peças, exemplares, destinos dos botões e o resumo das leituras.
 * Rodar: npx tsx scripts/conferir-captacao-qr.ts
 */
import { existsSync } from 'node:fs'
import { paginaDoComprovante, paginaDoQr } from '../lib/captacao/estabelecimentos'
import { MODELOS, MODELOS_DA_CASA, MODELO_DO_LOTE, modeloDe } from '../lib/captacao/modelos'
import {
  PECAS, TOQUES, aparelhoDoAgente, destinoDoToque, ehPeca, ehToque, ehVisita, exemplarValido, faixaDaLeitura, lerLeituraContada, lerLote, parteDoTotal,
  resumoDasVisitas, rotuloDoExemplar, saidasDoQr, type VisitaNoBanco,
} from '../lib/captacao/qr'

let falhas = 0
function confere(nome: string, ok: boolean) {
  console.log(`${ok ? '✓' : '✗'} ${nome}`)
  if (!ok) falhas++
}

const VISITA = '0b6c1f0e-1111-4222-8333-444455556666'

// Peças e exemplares.
confere('peças: as cinco da arte, sem a bolacha', PECAS.map((p) => p.id).join() === 'cartaz,banheiro,mesa,jogo,balcao' && ehPeca('mesa') && !ehPeca('bolacha') && !ehPeca('geral'))
confere('exemplar: dentro do teto da peça', exemplarValido('mesa', '60') === 60 && exemplarValido('mesa', '61') === null && exemplarValido('cartaz', '7') === null && exemplarValido('cartaz', 1) === 1)
confere('exemplar: zero, negativo, quebrado e texto não passam', [0, -1, 1.5, '1.5', 'a', '', null, '007x'].every((v) => exemplarValido('mesa', v) === null))
confere('rótulo: "Mesa 7", "Banheiro 2" e só "Cartaz" no primeiro', rotuloDoExemplar('mesa', 7) === 'Mesa 7' && rotuloDoExemplar('mesa', 1) === 'Mesa 1' && rotuloDoExemplar('banheiro', 2) === 'Banheiro 2' && rotuloDoExemplar('cartaz', 1) === 'Cartaz')
confere('lote: nome limpo, entre 2 e 120 caracteres', lerLote('  Sindicato   dos\tBares ') === 'Sindicato dos Bares' && lerLote('a') === null && lerLote('x'.repeat(121)) === null && lerLote(null) === null)

// A leitura.
confere('aparelho: só a família', aparelhoDoAgente('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)') === 'ios' && aparelhoDoAgente('Mozilla/5.0 (Linux; Android 15)') === 'android' && aparelhoDoAgente('Mozilla/5.0 (Windows NT 10.0)') === 'outro' && aparelhoDoAgente(null) === 'outro')
confere('visita: só uuid', ehVisita(VISITA) && !ehVisita('abc') && !ehVisita(`${VISITA}x`) && !ehVisita(null))
const contada = lerLeituraContada({ contou: true, visita: VISITA, nome: 'Bar do Zé', casa: 'ABCDEF', peca: 'mesa', lote: null })
confere('leitura contada: lê o que o banco devolveu', contada?.visita === VISITA && contada.nome === 'Bar do Zé' && contada.casa === 'ABCDEF' && contada.peca === 'mesa')
confere('leitura não contada ou torta: null', lerLeituraContada({ contou: false }) === null && lerLeituraContada(null) === null && lerLeituraContada({ contou: true, visita: 'x' }) === null)
confere('leitura de lote: sem nome e sem casa; peça desconhecida vira geral', lerLeituraContada({ contou: true, visita: VISITA, nome: null, casa: null, peca: 'xpto', lote: 'Sindicato' })?.peca === 'geral' && lerLeituraContada({ contou: true, visita: VISITA, lote: 'Sindicato' })?.lote === 'Sindicato')

// Os destinos.
confere('toques: a lista do banco', TOQUES.join() === 'guia,curso,doacao,compartilhou,cadastro' && ehToque('curso') && !ehToque('video'))
confere('destino: sempre no site, com a peça no utm_content', (['guia', 'curso', 'doacao', 'cadastro'] as const).every((t) => destinoDoToque(t, { peca: 'banheiro' }).startsWith('https://cruzvermelhariodejaneiro.org/') && destinoDoToque(t, { peca: 'banheiro' }).includes('utm_content=banheiro')))
confere('destino: peça inventada não entra no endereço', !destinoDoToque('guia', { peca: 'x&y=1' as never }).includes('utm_content') && !destinoDoToque('guia', { peca: 'x&y=1' as never }).includes('x&y'))
confere('destino do cadastro: leva a indicação e cai no formulário', destinoDoToque('cadastro', { peca: 'mesa', indicacao: 'ABCDEF' }).includes('&indicacao=ABCDEF#participar') && !destinoDoToque('cadastro', { indicacao: 'abc"<' }).includes('indicacao'))
const comRastreio = saidasDoQr({ visita: VISITA, peca: 'mesa', casa: 'ABCDEF', codigoLido: 'QRQRQR' })
confere('saídas com leitura contada: passam pela rota dos toques, com a casa na indicação', comRastreio.curso === `/api/publico/campanha/ir?v=${VISITA}&t=curso&p=mesa&i=ABCDEF` && comRastreio.aviso === `/api/publico/campanha/ir?v=${VISITA}&t=compartilhou`)
confere('saídas de lote: a indicação é o código do lote', saidasDoQr({ visita: VISITA, peca: 'jogo', casa: null, codigoLido: 'QRQRQR' }).cadastro.endsWith('&i=QRQRQR'))
const semRastreio = saidasDoQr(null)
confere('saídas sem leitura contada: direto ao site, sem aviso', semRastreio.guia.startsWith('https://cruzvermelhariodejaneiro.org/rcp-e-manobra-de-heimlich/') && semRastreio.aviso === null)

// A página que o QR abre.
const pagina = paginaDoQr('Bar do Zé', comRastreio)
confere('página do QR: os quatro botões passam pela rota dos toques', ['guia', 'curso', 'doacao', 'cadastro'].every((t) => pagina.includes(`href="/api/publico/campanha/ir?v=${VISITA}&amp;t=${t}&amp;p=mesa&amp;i=ABCDEF"`)))
confere('página do QR: convida o dono de outra casa e avisa o compartilhar', pagina.includes('Cadastrar o meu estabelecimento') && pagina.includes(`"/api/publico/campanha/ir?v=${VISITA}&t=compartilhou"`))
confere('página do QR sem rastreio: nenhum endereço da rota dos toques', !paginaDoQr(null, semRastreio).includes('/api/publico/campanha/ir'))

// O comprovante.
const comprovante = paginaDoComprovante({ codigo: 'ABCDEF', nome: 'Bar', cnpj: '11222333000181', endereco: 'Rua A, 1', bairro: '', cidade: 'Rio de Janeiro', uf: 'RJ', criadoEm: '2026-12-05T12:00:00Z', acessos: 0, confirmadoEm: null, ativadoEm: null }, '<svg ></svg>', '/p/ABCDEF/qr', PECAS, MODELOS_DA_CASA)
confere('comprovante: um QR para cada peça, com o número onde há mais de um', PECAS.every((p) => comprovante.includes(`name="peca" value="${p.id}"`)) && comprovante.includes('max="60"') && comprovante.includes('max="3"'))
confere('comprovante: cada modelo do cartaz baixa pela rota ao lado da do QR', MODELOS_DA_CASA.every((m) => comprovante.includes(`href="/p/ABCDEF/modelo?m=${m.id}"`)) && !comprovante.includes(MODELO_DO_LOTE) && !comprovante.includes('assim que a arte'))
confere('modelos: quatro da casa e o dos parceiros só no lote, cada um com o arquivo e o QR dentro da folha', MODELOS.length === 5 && MODELOS_DA_CASA.length === 4 && modeloDe(MODELO_DO_LOTE)?.para === 'lote' && modeloDe('x') === null
  && MODELOS.every((m) => existsSync(`lib/captacao/modelos/${m.arquivo}`) && m.qr.x > 0 && m.qr.y > 0 && m.qr.x + m.qr.lado < m.mm[0] * 2.8346 && m.qr.y + m.qr.lado < m.mm[1] * 2.8346))

// O resumo.
const v = (m: Partial<VisitaNoBanco>): VisitaNoBanco => ({ estabelecimentoId: 'casa-1', qrId: 'qr-1', peca: 'mesa', aparelho: 'android', lidaEm: '2026-12-04T23:30:00Z', guiaEm: null, cursoEm: null, doacaoEm: null, compartilhouEm: null, cadastroEm: null, ...m })
confere('faixa: pela hora de São Paulo', faixaDaLeitura('2026-12-04T23:30:00Z') === 'noite' && faixaDaLeitura('2026-12-04T15:10:00Z') === 'almoco' && faixaDaLeitura('2026-12-04T05:00:00Z') === 'madrugada' && faixaDaLeitura('2026-12-04T09:00:00Z') === 'manha' && faixaDaLeitura('2026-12-04T18:00:00Z') === 'tarde')
const r = resumoDasVisitas([
  v({}), v({ cursoEm: '2026-12-04T23:31:00Z', guiaEm: '2026-12-04T23:31:00Z' }), v({ peca: 'banheiro', aparelho: 'ios', lidaEm: '2026-12-05T15:00:00Z' }),
  v({ estabelecimentoId: null, qrId: 'qr-lote', peca: 'jogo', aparelho: 'outro', cadastroEm: '2026-12-05T15:01:00Z' }),
])
const de = (lista: { id: string; total: number }[], id: string) => lista.find((f) => f.id === id)?.total
confere('resumo: total e por peça, com zero onde não houve leitura', r.total === 4 && de(r.porPeca, 'mesa') === 2 && de(r.porPeca, 'banheiro') === 1 && de(r.porPeca, 'jogo') === 1 && de(r.porPeca, 'cartaz') === 0)
confere('resumo: o QR geral só aparece se foi lido', de(r.porPeca, 'geral') === undefined && de(resumoDasVisitas([v({ peca: 'geral', qrId: null })]).porPeca, 'geral') === 1)
confere('resumo: por faixa, dia da semana e aparelho', de(r.porFaixa, 'noite') === 3 && de(r.porFaixa, 'almoco') === 1 && de(r.porDia, 'Fri') === 3 && de(r.porDia, 'Sat') === 1 && de(r.porAparelho, 'android') === 2 && de(r.porAparelho, 'ios') === 1)
confere('resumo: os toques contam leituras, não cliques', de(r.toques, 'guia') === 1 && de(r.toques, 'curso') === 1 && de(r.toques, 'cadastro') === 1 && de(r.toques, 'doacao') === 0)
confere('resumo: as origens, da que mais leu para a que menos, com o lote à parte', r.porOrigem[0].chave === 'casa-1' && r.porOrigem[0].total === 3 && r.porOrigem[1].chave === 'qr:qr-lote')
confere('resumo vazio: tudo zero, nada quebra', resumoDasVisitas([]).total === 0 && resumoDasVisitas([]).porOrigem.length === 0 && parteDoTotal(0, 0) === '–' && parteDoTotal(1, 4) === '25%')

console.log(falhas ? `\n${falhas} conferência(s) falharam.` : '\nTudo certo.')
process.exit(falhas ? 1 : 0)
