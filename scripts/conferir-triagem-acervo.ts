/**
 * Confere as regras da triagem da coleta: `npx tsx scripts/conferir-triagem-acervo.ts`.
 * Sem banco, sem rede e sem credencial. Sai com código 1 se algo estiver errado.
 */
import { lerItem } from '../lib/acervo/regras'
import {
  AVISO_DA_TRIAGEM, ENTRADAS_POR_PAGINA, LARGURA_DA_AMPLIADA, LARGURA_DA_MINIATURA, PALAVRA_CHAVE_DE_2026, TAMANHO_DA_COLETA_PARA_O_ACERVO, TAMANHO_PARA_MINIATURA, TRIAGEM_SEM_BANCO,
  categoriaDaEntrada, chaveDaColetaNoAcervo, colecaoDaEntrada, entradaNaTela, faixaDeBytes, faltaAMigracaoDaTriagem, fichaInicialDaEntrada, finalDoTelefone, idDaEntradaNaChave, impedimentoDaTriagem,
  loteDaColeta, nomeDaEntrada, paginaValida, pistaDaEntradaNaColecao, quandoLegivel, quemEnviou, resumoDaFila, seloDoAno, temMiniatura, temVideo, tipoDaEntrada, tipoDoVideo,
  type EntradaDaColeta,
} from '../lib/acervo/triagem-regras'
import { confirmouRegistroReal, ehIlustracaoOuIA, fichaDoArquivo } from '../lib/envios/acervo'
import { ETIQUETA_DE_IA } from '../lib/ia/etiqueta'

let falhas = 0
function igual<T>(obtido: T, esperado: T, rotulo: string) {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++
    console.error(`✗ ${rotulo}\n   esperado: ${JSON.stringify(esperado)}\n   obtido:   ${JSON.stringify(obtido)}`)
  }
}

const TELEFONE = '5521987654321'
const ID = '0b6f2c1e-8a4d-4c7b-9e21-3f5a6b7c8d90'
const DRIVE = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'
// 15/12 à 01:30 em Greenwich ainda é 14/12 às 22:30 em São Paulo.
const foto: EntradaDaColeta = {
  id: ID, seq: 123, tipo: 'image', mime: 'image/jpeg', tamanho: 350_000, legenda: '  Ação de prevenção na Central do Brasil  ', numero: TELEFONE, nome_perfil: 'Maria  Silva',
  nome_arquivo: `2026-12-14_223045_${TELEFONE}_000123.jpg`, drive_arquivo_id: DRIVE, status: 'ok', recebido_em: '2026-12-15T01:30:45.000Z', eh_2026: 'sim',
}
const video: EntradaDaColeta = { ...foto, id: '1c7a3d2f-9b5e-4d8c-8f32-4a6b7c8d9e01', seq: 124, tipo: 'video', mime: 'video/mp4', tamanho: 12_000_000, legenda: null, nome_arquivo: `2026-12-14_223050_${TELEFONE}_000124.mp4` }

// ------------------------------------------------------------------ o que pode ir

igual(impedimentoDaTriagem(foto), null, 'foto guardada pela coleta vai')
igual(impedimentoDaTriagem(video), null, 'vídeo guardado pela coleta vai')
igual(impedimentoDaTriagem({ ...foto, tipo: 'document', mime: 'image/png' }), null, 'foto mandada como documento vai')
igual(impedimentoDaTriagem({ ...foto, tipo: 'document', mime: null, nome_arquivo: 'IMG_0042.HEIC' }), null, 'documento sem tipo vale pela extensão do nome')
igual(impedimentoDaTriagem({ ...foto, tipo: 'document', mime: 'application/pdf', nome_arquivo: 'ata.pdf' }), 'Só fotos e vídeos vão para o acervo por aqui.', 'PDF não vai')
igual(impedimentoDaTriagem({ ...foto, tipo: 'document', mime: 'application/pdf', nome_arquivo: 'parece-foto.jpg' }), 'Só fotos e vídeos vão para o acervo por aqui.', 'com tipo de PDF, a extensão não muda nada')
igual(impedimentoDaTriagem({ ...foto, status: 'erro' }), 'O arquivo não terminou de ser guardado pela coleta.', 'entrada com erro não vai')
igual(impedimentoDaTriagem({ ...foto, status: 'recebendo' }), 'O arquivo não terminou de ser guardado pela coleta.', 'entrada ainda a caminho não vai')
igual(impedimentoDaTriagem({ ...foto, drive_arquivo_id: null }), 'O arquivo não terminou de ser guardado pela coleta.', 'sem arquivo no Drive não vai')
igual(impedimentoDaTriagem({ ...video, tamanho: TAMANHO_DA_COLETA_PARA_O_ACERVO }), null, 'vídeo de exatamente 60 MB vai')
igual(impedimentoDaTriagem({ ...video, tamanho: TAMANHO_DA_COLETA_PARA_O_ACERVO + 1 }), 'O arquivo é grande demais para ir por aqui (mais de 60 MB): envie o original pela tela Acervo.', 'acima de 60 MB não vai por aqui')
igual(impedimentoDaTriagem({ ...foto, tamanho: null }), null, 'sem o tamanho anotado, vai (o servidor confere ao baixar)')

igual(categoriaDaEntrada(foto), 'foto', 'image/jpeg é foto')
igual(categoriaDaEntrada(video), 'video', 'video/mp4 é vídeo')
igual(categoriaDaEntrada({ tipo: 'document', mime: 'Video/MP4; codecs="avc1"', nome_arquivo: null }), 'video', 'o tipo vale sem os parâmetros e sem diferença de maiúsculas')
igual(categoriaDaEntrada({ tipo: 'document', mime: 'application/octet-stream', nome_arquivo: 'passeio.MOV' }), 'video', 'tipo genérico: vale a extensão')
igual(categoriaDaEntrada({ tipo: 'image', mime: null, nome_arquivo: null }), 'foto', 'sem tipo de arquivo: vale como a Meta chamou')
igual(categoriaDaEntrada({ tipo: 'document', mime: null, nome_arquivo: 'planilha.xlsx' }), null, 'planilha não é foto nem vídeo')
igual(categoriaDaEntrada({ tipo: 'document', mime: null, nome_arquivo: null }), null, 'documento sem tipo e sem nome: não dá para saber')
igual([colecaoDaEntrada(foto), colecaoDaEntrada(video), colecaoDaEntrada({ tipo: 'document', mime: 'application/pdf', nome_arquivo: 'a.pdf' })], ['fotos', 'videos', null], 'foto nasce em Fotos, vídeo em Vídeos')

igual(tipoDaEntrada({ mime: 'image/jpeg; charset=binary' }, 'image/png'), 'image/jpeg', 'o tipo da ficha é o da coleta, sem parâmetros')
igual(tipoDaEntrada({ mime: null }, 'video/quicktime'), 'video/quicktime', 'sem o tipo da coleta, vale o que o Drive devolveu')
igual(tipoDaEntrada({ mime: 'application/octet-stream' }, null), 'application/octet-stream', 'sem nenhum dos dois, o tipo genérico')
igual(tipoDaEntrada({ mime: null }, 'isto não é um tipo'), 'application/octet-stream', 'tipo malformado do Drive não vai para a ficha')

igual(temMiniatura(foto), true, 'foto JPEG tem miniatura')
igual(temMiniatura(video), false, 'vídeo não tem miniatura')
igual(temMiniatura({ ...foto, mime: 'image/heic' }), false, 'HEIC não tem miniatura (o servidor não abre)')
igual(temMiniatura({ ...foto, tipo: 'document', mime: null, nome_arquivo: 'IMG_0042.heif' }), false, 'HEIF pelo nome também não')
igual(temMiniatura({ ...foto, tamanho: TAMANHO_PARA_MINIATURA + 1 }), false, 'foto enorme não vira miniatura')
igual(temMiniatura({ ...foto, status: 'erro' }), false, 'entrada com erro não tem miniatura')
igual(LARGURA_DA_AMPLIADA > LARGURA_DA_MINIATURA, true, 'a foto aberta é maior que a miniatura do cartão')

// O vídeo é assistido na tela: vem do Drive em fluxo, aos pedaços.
igual([temVideo(video), temVideo(foto)], [true, false], 'o vídeo guardado pela coleta dá para assistir; a foto, não')
const videoEnorme: EntradaDaColeta = { ...video, tamanho: TAMANHO_DA_COLETA_PARA_O_ACERVO * 3 }
igual([temVideo(videoEnorme), impedimentoDaTriagem(videoEnorme) !== null], [true, true], 'vídeo grande demais para ir ao acervo por aqui ainda dá para assistir (não passa pela memória)')
igual([temVideo({ ...video, status: 'erro' }), temVideo({ ...video, drive_arquivo_id: null })], [false, false], 'vídeo que a coleta não terminou de guardar não dá para assistir')
igual(temVideo({ ...video, tipo: 'document', mime: 'application/octet-stream', nome_arquivo: 'passeio.MOV' }), true, 'vídeo mandado como documento também')
igual(temVideo({ ...video, tipo: 'document', mime: 'application/pdf', nome_arquivo: 'ata.pdf' }), false, 'PDF não é vídeo')
igual([tipoDoVideo(video), tipoDoVideo({ mime: 'Video/QuickTime; x=1', nome_arquivo: null })], ['video/mp4', 'video/quicktime'], 'o tipo do vídeo é o da coleta, sem parâmetros')
igual([tipoDoVideo({ mime: null, nome_arquivo: 'passeio.MOV' }), tipoDoVideo({ mime: 'application/octet-stream', nome_arquivo: 'a.webm' }), tipoDoVideo({ mime: null, nome_arquivo: null })], ['video/quicktime', 'video/webm', 'video/mp4'], 'sem tipo de vídeo, vale a extensão; sem ela, mp4')
igual([tipoDoVideo({ mime: 'text/html', nome_arquivo: 'x.html' }), tipoDoVideo({ mime: 'image/svg+xml', nome_arquivo: 'x.svg' })].every((t) => t.startsWith('video/')), true, 'a resposta do vídeo nunca sai com tipo que não seja de vídeo')
igual([faixaDeBytes('bytes=0-'), faixaDeBytes('bytes=0-1'), faixaDeBytes(' bytes=100-199 '), faixaDeBytes('bytes=-500')], ['bytes=0-', 'bytes=0-1', 'bytes=100-199', 'bytes=-500'], 'o pedaço que o navegador pede é repassado ao Drive')
igual([faixaDeBytes(null), faixaDeBytes(''), faixaDeBytes('bytes=-'), faixaDeBytes('bytes=0-1,5-9'), faixaDeBytes('items=0-1'), faixaDeBytes('bytes=9-2'), faixaDeBytes('bytes=0-1\r\nX-Outro: 1'), faixaDeBytes('bytes=abc-')],
  [null, null, null, null, null, null, null, null], 'pedido estranho (vários intervalos, outra unidade, intervalo ao contrário, cabeçalho colado) não é repassado')

// ------------------------------------------------------------------ nome e chave: sem o telefone

igual(nomeDaEntrada(foto), 'coleta_2026-12-14_223045_000123.jpg', 'o nome no acervo: horário de São Paulo e o contador, sem o telefone')
igual(nomeDaEntrada(video), 'coleta_2026-12-14_223045_000124.mp4', 'o vídeo leva a extensão dele')
igual(nomeDaEntrada({ ...foto, mime: null, tipo: 'document', nome_arquivo: `2026-12-14_223045_${TELEFONE}_000123.HEIC` }), 'coleta_2026-12-14_223045_000123.heic', 'do nome do Drive só se aproveita a extensão')
igual(nomeDaEntrada({ ...foto, recebido_em: 'ontem' }), 'coleta_000123.jpg', 'data inválida: o nome fica só com o contador')
igual(nomeDaEntrada({ ...foto, mime: null, nome_arquivo: null }), 'coleta_2026-12-14_223045_000123.jpg', 'sem tipo e sem nome, a foto é .jpg')
igual(chaveDaColetaNoAcervo(foto), { chave: `entrada/coleta/2026-12/${ID}-coleta_2026-12-14_223045_000123.jpg`, nome: 'coleta_2026-12-14_223045_000123.jpg' }, 'a chave: caixa de entrada, mês do recebimento e o id da entrada')
igual(chaveDaColetaNoAcervo(foto), chaveDaColetaNoAcervo({ ...foto }), 'a mesma entrada dá sempre a mesma chave (mandar de novo não deixa outra cópia)')
igual(chaveDaColetaNoAcervo({ ...foto, recebido_em: '2027-01-01T02:59:59.000Z' }).chave.startsWith('entrada/coleta/2026-12/'), true, 'o mês da chave é o de São Paulo, não o de Greenwich')
igual(chaveDaColetaNoAcervo({ ...foto, recebido_em: '' }).chave, `entrada/coleta/sem-data/${ID}-coleta_000123.jpg`, 'sem data, a chave não inventa um mês')
igual([nomeDaEntrada(foto), chaveDaColetaNoAcervo(foto).chave].some((t) => t.includes(TELEFONE) || t.includes(TELEFONE.slice(-8))), false, 'nem o nome nem a chave levam o telefone')
// A cópia que ficou na caixa de entrada sem ficha e é catalogada à mão: é a chave que diz de qual entrada ela é.
igual(idDaEntradaNaChave(chaveDaColetaNoAcervo(foto).chave), ID, 'a chave da cópia na caixa de entrada traz o id da entrada')
igual(idDaEntradaNaChave(chaveDaColetaNoAcervo({ ...foto, id: ID.toUpperCase() }).chave), ID, 'o id sai da chave em minúsculas')
igual(idDaEntradaNaChave(chaveDaColetaNoAcervo({ ...foto, recebido_em: '' }).chave), ID, 'vale também para a chave sem data')
igual(idDaEntradaNaChave(`entrada/coleta/2026-12/${ID}-a`), ID, 'basta um caractere de nome depois do id')
// Cada uma destas tem de dar `null` de verdade (e não `undefined`): por isso a comparação é uma a uma, com ===.
const CHAVES_QUE_NAO_SAO_DA_COLETA: [string | null | undefined, string][] = [
  [`fotos/2026/${ID}-coleta_000123.jpg`, 'pasta de coleção'],
  [`fotos/2026/0b6f2c1e-${ID}-coleta_000123.jpg`, 'pasta de coleção, depois de "Guardar na coleção"'],
  [`entrada/biblioteca/2026-12/${ID}-foto.jpg`, 'caixa de entrada da Biblioteca'],
  [`entrada/redacao/2026-12/0b6f2c1e-foto.jpg`, 'caixa de entrada do envio'],
  [`entrada/coleta-x/2026-12/${ID}-foto.jpg`, 'pasta com nome parecido'],
  [`ENTRADA/COLETA/2026-12/${ID}-foto.jpg`, 'a mesma pasta em maiúsculas'],
  [`x/entrada/coleta/2026-12/${ID}-foto.jpg`, 'pasta antes de entrada/'],
  [` entrada/coleta/2026-12/${ID}-foto.jpg `, 'espaço em volta da chave'],
  [`entrada/coleta/${ID}-foto.jpg`, 'sem a pasta do mês'],
  [`entrada/coleta//${ID}-foto.jpg`, 'pasta do mês vazia'],
  [`entrada/coleta/2026-12/sub/${ID}-foto.jpg`, 'em subpasta do mês'],
  [`entrada/coleta/2026-12/${ID}-pasta/arquivo.jpg`, 'pasta depois do id'],
  [`entrada/coleta/2026-12/${ID}`, 'sem o traço e o nome'],
  [`entrada/coleta/2026-12/${ID}-`, 'sem o nome'],
  [`entrada/coleta/2026-12/${ID}_foto.jpg`, 'sublinhado no lugar do traço'],
  [`entrada/coleta/2026-12/${ID.slice(0, 35)}-foto.jpg`, 'id com um caractere a menos'],
  [`entrada/coleta/2026-12/${ID}0-foto.jpg`, 'id com um caractere a mais'],
  [`entrada/coleta/2026-12/0${ID}-foto.jpg`, 'primeiro grupo do id com 9 caracteres'],
  [`entrada/coleta/2026-12/${ID.replace('0b6f', '0g6f')}-foto.jpg`, 'letra que não é hexadecimal no id'],
  [`entrada/coleta/2026-12/${ID.replaceAll('-', '')}-foto.jpg`, 'id sem os traços'],
  ['', 'chave vazia'],
  [null, 'chave nula'],
  [undefined, 'sem chave'],
]
for (const [chave, rotulo] of CHAVES_QUE_NAO_SAO_DA_COLETA) igual(idDaEntradaNaChave(chave) === null, true, `não é cópia de entrada da coleta: ${rotulo}`)

// O arquivo que ficou na pasta da coleção depois de excluída a ficha: a chave traz só o começo do id, e o contador está no nome.
const COMECO = ID.slice(0, 8)
igual(pistaDaEntradaNaColecao(`fotos/2026/${COMECO}-${nomeDaEntrada(foto)}`), { comeco: COMECO, seq: 123, nome: 'coleta_2026-12-14_223045_000123.jpg' }, 'a chave na pasta da coleção dá o começo do id, o contador e o nome sem o id')
igual(pistaDaEntradaNaColecao(`videos/2025/${COMECO}-coleta_2025-01-02_030405_1234567.mp4`), { comeco: COMECO, seq: 1234567, nome: 'coleta_2025-01-02_030405_1234567.mp4' }, 'contador com mais de seis algarismos, em outra coleção e em outro ano')
igual(pistaDaEntradaNaColecao(`fotos/2026/${COMECO}-${nomeDaEntrada({ ...foto, recebido_em: '' })}`), { comeco: COMECO, seq: 123, nome: 'coleta_000123.jpg' }, 'o nome sem data também dá a pista')
const CHAVES_SEM_PISTA: [string | null | undefined, string][] = [
  [chaveDaColetaNoAcervo(foto).chave, 'a cópia na caixa de entrada (essa traz o id inteiro)'],
  [`entrada/2026/${COMECO}-coleta_000123.jpg`, 'dentro de entrada/'],
  [`site/2026/${COMECO}-coleta_000123.jpg`, 'dentro de site/'],
  [`fotos/2026/${ID}-coleta_000123.jpg`, 'id inteiro numa pasta de coleção'],
  [`fotos/2026/${COMECO}-foto-da-acao.jpg`, 'arquivo que não veio da coleta'],
  [`fotos/2026/${COMECO}-recoleta_000123.jpg`, 'nome que só termina como o da coleta'],
  [`fotos/2026/${COMECO.toUpperCase()}-coleta_000123.jpg`, 'começo do id em maiúsculas'],
  [`fotos/2026/${COMECO.slice(0, 7)}-coleta_000123.jpg`, 'começo do id com 7 caracteres'],
  [`fotos/2026/${COMECO}0-coleta_000123.jpg`, 'começo do id com 9 caracteres'],
  [`fotos/2026/x${COMECO}-coleta_000123.jpg`, 'texto antes do começo do id'],
  [`fotos/2026/${COMECO}-coleta_000000.jpg`, 'contador zero'],
  [`fotos/2026/${COMECO}-coleta_123.jpg`, 'contador com menos de seis algarismos'],
  [`fotos/2026/${COMECO}-coleta_2026-12-14_000123.jpg`, 'data sem a hora'],
  [`fotos/2026/${COMECO}-coleta_000123`, 'sem extensão'],
  [`fotos/2026/${COMECO}-coleta_000123.jpg `, 'espaço no fim'],
  [`fotos/2026/sub/${COMECO}-coleta_000123.jpg`, 'em subpasta do ano'],
  [`fotos/${COMECO}-coleta_000123.jpg`, 'sem a pasta do ano'],
  [`fotos/26/${COMECO}-coleta_000123.jpg`, 'pasta do ano com dois algarismos'],
  [`${COMECO}-coleta_000123.jpg`, 'na raiz do bucket'],
  ['', 'chave vazia'],
  [null, 'chave nula'],
  [undefined, 'sem chave'],
]
for (const [chave, rotulo] of CHAVES_SEM_PISTA) igual(pistaDaEntradaNaColecao(chave) === null, true, `sem pista de entrada da coleta: ${rotulo}`)

// ------------------------------------------------------------------ a ficha inicial

igual(fichaInicialDaEntrada(foto), { descricao: 'Ação de prevenção na Central do Brasil', data: '2026-12-14', palavrasChave: 'acervo-2026' }, 'a ficha sugerida: legenda, dia da chegada em São Paulo e acervo-2026')
igual(fichaInicialDaEntrada({ ...foto, eh_2026: 'nao' }), { descricao: 'Ação de prevenção na Central do Brasil', data: '', palavrasChave: '' }, 'foto antiga: a data fica em branco (o dia da chegada não é o da foto) e sem acervo-2026')
igual(fichaInicialDaEntrada({ ...foto, eh_2026: null, legenda: null }), { descricao: '', data: '2026-12-14', palavrasChave: '' }, 'sem resposta e sem legenda: só o dia da chegada, como palpite')
igual(fichaInicialDaEntrada({ ...foto, recebido_em: 'x' }).data, '', 'data inválida não vira data da ficha')
igual([...fichaInicialDaEntrada({ ...foto, legenda: 'a'.repeat(6000) }).descricao].length, 5000, 'legenda enorme cabe no limite da descrição')
igual(PALAVRA_CHAVE_DE_2026, 'acervo-2026', 'a palavra-chave do Acervo 2026')

const daFoto = fichaInicialDaEntrada(foto)
const doVideo = fichaInicialDaEntrada(video)
igual(loteDaColeta([daFoto, doVideo]), {
  titulo: '', descricao: 'Ação de prevenção na Central do Brasil', data: '2026-12-14', local: '', autoria: '', credito: 'Cruz Vermelha Brasileira Rio de Janeiro', palavrasChave: 'acervo-2026', registroReal: false,
}, 'o lote de um álbum: a legenda de quem tem, a data e acervo-2026 comuns, e a confirmação desmarcada')
igual(loteDaColeta([daFoto, { ...daFoto }, { ...doVideo, descricao: 'Entrega de cestas' }]).descricao, 'Ação de prevenção na Central do Brasil\n\nEntrega de cestas', 'legendas diferentes vêm uma embaixo da outra, sem repetir')
igual(loteDaColeta([daFoto, { ...doVideo, data: '2026-12-13' }]).data, '', 'dias diferentes: a data fica em branco')
igual(loteDaColeta([daFoto, fichaInicialDaEntrada({ ...video, eh_2026: null })]).palavrasChave, '', 'acervo-2026 só quando vale para todos os marcados')
igual(loteDaColeta([daFoto, fichaInicialDaEntrada({ ...video, eh_2026: 'nao' })]).data, '', 'misturou com foto antiga: sem data')
igual(loteDaColeta([]), { titulo: '', descricao: '', data: '', local: '', autoria: '', credito: 'Cruz Vermelha Brasileira Rio de Janeiro', palavrasChave: '', registroReal: false }, 'nada marcado: a ficha vazia, com o crédito da filial')
igual(confirmouRegistroReal(loteDaColeta([daFoto])), false, 'o lote da coleta nasce sem a confirmação de registro real: sem marcar a caixa, nada vai')

// A ficha que o servidor grava: o lote conferido por quem cataloga, com o título e o número do arquivo.
const lote = { ...loteDaColeta([daFoto, doVideo]), titulo: 'Ação de prevenção na Central', registroReal: true }
const { dados, erros } = lerItem(fichaDoArquivo(lote, { colecao: colecaoDaEntrada(video)!, categoria: categoriaDaEntrada(video)!, posicao: 2, total: 2 }))
igual(erros, [], 'a ficha do lote da coleta passa na conferência do acervo')
igual(dados && { titulo: dados.titulo, colecao: dados.colecao, data_item: dados.data_item, palavras_chave: dados.palavras_chave, credito: dados.credito }, {
  titulo: 'Ação de prevenção na Central — vídeo 2', colecao: 'videos', data_item: '2026-12-14', palavras_chave: ['acervo-2026'], credito: 'Cruz Vermelha Brasileira Rio de Janeiro',
}, 'a ficha gravada: título numerado, coleção Vídeos, a data, a palavra-chave e o crédito')
igual(Object.values(dados ?? {}).some((v) => JSON.stringify(v ?? '').includes(TELEFONE.slice(-8))), false, 'a ficha não leva o telefone de quem enviou')

// ------------------------------------------------------------------ quem enviou: nome e quatro dígitos

igual(finalDoTelefone(TELEFONE), '4321', 'os quatro últimos dígitos')
igual(finalDoTelefone('+55 (21) 98765-4321'), '4321', 'com máscara, os mesmos quatro')
igual([finalDoTelefone('321'), finalDoTelefone(''), finalDoTelefone(null), finalDoTelefone(undefined)], ['', '', '', ''], 'menos de quatro dígitos: nada')
igual(quemEnviou(foto), 'Maria Silva · final 4321', 'o rótulo de quem enviou: nome do perfil e final do telefone')
igual(quemEnviou({ nome_perfil: null, numero: TELEFONE }), 'Telefone com final 4321', 'sem nome de perfil: só o final')
igual(quemEnviou({ nome_perfil: '+55 21 98765-4321', numero: TELEFONE }), 'Telefone com final 4321', 'nome de perfil que é um telefone não aparece')
igual(quemEnviou({ nome_perfil: 'Zé 2026', numero: TELEFONE }), 'Zé 2026 · final 4321', 'nome com poucos números continua aparecendo')
igual(quemEnviou({ nome_perfil: '  ', numero: '' }), 'Sem identificação', 'sem nome e sem número')
igual(quemEnviou({ nome_perfil: 'Ana', numero: '12' }), 'Ana', 'número curto demais não aparece')
igual([...quemEnviou({ nome_perfil: 'n'.repeat(300), numero: TELEFONE })].length <= 80, true, 'nome de perfil enorme é cortado')
igual([quemEnviou(foto), quemEnviou({ nome_perfil: TELEFONE, numero: TELEFONE })].some((t) => t.includes(TELEFONE) || t.includes('98765')), false, 'o rótulo nunca leva o telefone inteiro')

igual([seloDoAno('sim'), seloDoAno('nao'), seloDoAno(null), seloDoAno(undefined), seloDoAno('talvez')], ['2026', 'antiga', 'sem resposta', 'sem resposta', 'sem resposta'], 'o selo do ano')
igual(quandoLegivel('2026-12-15T01:30:45.000Z'), '14/12/2026 às 22:30', 'a data na tela, em São Paulo')
igual([quandoLegivel(null), quandoLegivel(''), quandoLegivel('x')], ['', '', ''], 'data vazia ou inválida: nada')

// ------------------------------------------------------------------ o que vai para a tela

const naTela = entradaNaTela(foto)
igual(naTela, {
  id: ID, categoria: 'foto', nome: 'coleta_2026-12-14_223045_000123.jpg', selo: '2026', legenda: 'Ação de prevenção na Central do Brasil', quem: 'Maria Silva · final 4321',
  recebido: '14/12/2026 às 22:30', tamanho: naTela.tamanho, miniatura: true, video: false, impedimento: null, sugestao: daFoto,
}, 'o cartão da tela')
igual(/^\d+(,\d+)? (KB|MB|B)$/.test(naTela.tamanho), true, `o tamanho vem legível (${naTela.tamanho})`)
const tudoDaTela = JSON.stringify([naTela, entradaNaTela(video), entradaNaTela({ ...foto, nome_perfil: TELEFONE }, { em: '2026-12-15T12:00:00.000Z', por: 'Carla Souza' })])
igual([TELEFONE, TELEFONE.slice(2), '98765', DRIVE, 'drive.google', foto.nome_arquivo!].filter((segredo) => tudoDaTela.includes(segredo)), [], 'nada do que vai para a tela leva o telefone inteiro, o id do Drive nem o nome do arquivo no Drive')
igual([entradaNaTela(video).miniatura, entradaNaTela(video).video], [false, true], 'o cartão do vídeo não pede miniatura: oferece assistir')
igual(entradaNaTela({ ...foto, tamanho: null }).tamanho, '', 'sem tamanho anotado, o cartão não inventa')
igual(entradaNaTela(foto, { em: '2026-12-15T12:00:00.000Z', por: 'Carla Souza' }).descartada, 'Descartada em 15/12/2026 às 09:00 por Carla Souza', 'a descartada diz quando e por quem')
igual(entradaNaTela(foto, { em: null, por: null }).descartada, 'Descartada', 'sem data e sem nome, só diz que foi descartada')
igual('descartada' in naTela, false, 'na fila, o cartão não tem a linha do descarte')
igual([...entradaNaTela({ ...foto, legenda: 'x'.repeat(2000) }).legenda].length, 600, 'a legenda do cartão é cortada (a inteira vai para a ficha)')

// ------------------------------------------------------------------ fila, páginas e migração

igual([resumoDaFila(0), resumoDaFila(-3), resumoDaFila(1), resumoDaFila(1234)],
  ['Nada aguardando agora.', 'Nada aguardando agora.', '1 arquivo recebido pelo WhatsApp aguarda a triagem.', '1.234 arquivos recebidos pelo WhatsApp aguardam a triagem.'], 'o resumo da fila na tela Acervo')
igual(ENTRADAS_POR_PAGINA, 30, 'a página mostra um álbum inteiro do WhatsApp')
igual(paginaValida(undefined, 0), { pagina: 1, paginas: 1 }, 'fila vazia: uma página')
igual(paginaValida('2', 61), { pagina: 2, paginas: 3 }, 'a página pedida, quando existe')
igual(paginaValida('9', 61), { pagina: 3, paginas: 3 }, 'além do fim: a última (a fila encolhe enquanto a pessoa trabalha)')
igual([paginaValida('0', 61).pagina, paginaValida('-4', 61).pagina, paginaValida('abc', 61).pagina, paginaValida(['3', '1'], 91).pagina, paginaValida('2.4', 61).pagina], [1, 1, 1, 3, 2], 'página estranha vira uma que existe')

igual(['42703', 'PGRST204', '42P01', 'PGRST205'].map((code) => faltaAMigracaoDaTriagem({ code })), [true, true, true, true], 'coluna ou tabela que ainda não existe: falta a migração')
igual([faltaAMigracaoDaTriagem({ code: '23505' }), faltaAMigracaoDaTriagem({ code: 'PGRST103' }), faltaAMigracaoDaTriagem({}), faltaAMigracaoDaTriagem(null), faltaAMigracaoDaTriagem(undefined)], [false, false, false, false, false], 'outro erro (ou nenhum) não é falta de migração')
igual(TRIAGEM_SEM_BANCO, 'A triagem ainda não está pronta no banco', 'o que a tela diz sem a migração')
igual(AVISO_DA_TRIAGEM, 'Só entram no acervo registros reais da filial. Entrar no acervo não publica nada: publicar no site é feito depois, foto a foto, na ficha.', 'o aviso fixo da tela')

// ------------------------------------------------------------------ ilustração e imagem gerada por IA não são registro

igual([ETIQUETA_DE_IA, 'ia:gerada', 'IA:Flux', ' ia:editada '].map((t) => ehIlustracaoOuIA([t])), [true, true, true, true], 'etiqueta que começa com ia: é imagem gerada por IA')
igual(['materia', 'artigo-seo', 'redes', 'conteudo', 'importado', 'cerebro', 'referencia-de-terceiro'].map((t) => ehIlustracaoOuIA(['pasta:Central', t])), [true, true, true, true, true, true, true], 'as etiquetas de ilustração de matéria e de material importado')
igual([' Materia ', 'REDES'].map((t) => ehIlustracaoOuIA([t])), [true, true], 'maiúsculas e espaços não escondem a etiqueta')
igual([['envio-da-equipe', 'credito:Ana Souza'], ['pasta:Ação na Central'], ['materias', 'iatismo', 'ia'], [], [null, 7, {}]].map((tags) => ehIlustracaoOuIA(tags as unknown[])), [false, false, false, false, false], 'registro real, etiqueta parecida e lixo não são ilustração')
igual([ehIlustracaoOuIA(null), ehIlustracaoOuIA(undefined), ehIlustracaoOuIA('materia' as unknown as string[])], [false, false, false], 'sem lista de etiquetas, nada a recusar')

if (falhas) { console.error(`\n${falhas} falha(s).`); process.exit(1) }
console.log('Triagem da coleta: tudo certo.')
