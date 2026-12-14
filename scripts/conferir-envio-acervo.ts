/**
 * Confere as regras do envio para o acervo: `npx tsx scripts/conferir-envio-acervo.ts`.
 * Sai com código 1 se algo estiver errado.
 */
import { faltaParaPublicar, lerItem } from '../lib/acervo/regras'
import {
  CAMPOS_DO_LOTE, CONFIRMACAO_DE_REGISTRO_REAL, FALTA_CONFIRMAR_REGISTRO_REAL, IMPEDIMENTO_DE_ILUSTRACAO, TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO, chaveDaBibliotecaNoAcervo, chaveDaCopiaNoAcervo, chaveDoLote, colecaoDaCategoria,
  confirmouRegistroReal, ehIlustracaoOuIA, escreverNoLote, fichaDoArquivo, impedimentoDaBiblioteca, loteDaBiblioteca, loteInicial, loteNoPainel, resumoDoLote, tituloDoItemDoEnvio,
  type LoteParaOAcervo,
} from '../lib/envios/acervo'
import { ETIQUETA_DE_IA } from '../lib/ia/etiqueta'

let falhas = 0
function igual<T>(obtido: T, esperado: T, rotulo: string) {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++
    console.error(`✗ ${rotulo}\n   esperado: ${JSON.stringify(esperado)}\n   obtido:   ${JSON.stringify(obtido)}`)
  }
}

igual(colecaoDaCategoria('foto'), 'fotos', 'foto vai para Fotos')
igual(colecaoDaCategoria('video'), 'videos', 'vídeo vai para Vídeos')
igual(colecaoDaCategoria('audio'), null, 'áudio não vai')
igual(colecaoDaCategoria('documento'), null, 'documento não vai')

const envio = { titulo: '  Ação de prevenção  na Central ', relato: ' Atendemos 120 pessoas na Central do Brasil, com aferição de pressão. ', data_da_acao: '2026-09-26', local: ' Central do Brasil ', nome: 'Ana  Souza' }
const lote = loteInicial(envio)
igual(lote, {
  titulo: 'Ação de prevenção na Central', descricao: 'Atendemos 120 pessoas na Central do Brasil, com aferição de pressão.', data: '2026-09-26', local: 'Central do Brasil',
  autoria: 'Ana Souza', credito: 'Ana Souza/Cruz Vermelha Brasileira Rio de Janeiro', palavrasChave: '', registroReal: false,
}, 'a ficha do lote vem do envio, sem a confirmação de registro real')
igual(loteInicial({ ...envio, relato: null, data_da_acao: null, local: null }).data, '', 'sem data, o campo fica vazio')

igual(tituloDoItemDoEnvio('Ação na Central', 'foto', 1, 1), 'Ação na Central', 'um arquivo só: sem número')
igual(tituloDoItemDoEnvio('Ação na Central', 'foto', 3, 12), 'Ação na Central — foto 3', 'foto numerada')
igual(tituloDoItemDoEnvio('Ação na Central', 'video', 12, 12), 'Ação na Central — vídeo 12', 'vídeo numerado')
const longo = tituloDoItemDoEnvio('a'.repeat(200), 'foto', 100, 100)
igual([...longo].length, 160, 'título longo cabe em 160')
igual(longo.endsWith(' — foto 100'), true, 'título longo mantém o número')

const { dados, erros } = lerItem(fichaDoArquivo({ ...lote, palavrasChave: 'Socorro, voluntariado ,socorro' }, { colecao: 'fotos', categoria: 'foto', posicao: 2, total: 5 }))
igual(erros, [], 'a ficha do arquivo passa em lerItem')
igual(dados && { colecao: dados.colecao, titulo: dados.titulo, data_item: dados.data_item, data_precisao: dados.data_precisao, direitos: dados.direitos, palavras_chave: dados.palavras_chave, credito: dados.credito },
  { colecao: 'fotos', titulo: 'Ação de prevenção na Central — foto 2', data_item: '2026-09-26', data_precisao: 'dia', direitos: 'todos_reservados', palavras_chave: ['socorro', 'voluntariado'], credito: 'Ana Souza/Cruz Vermelha Brasileira Rio de Janeiro' },
  'a ficha guarda o que o lote traz')
// Da ficha em lote para o site, só falta o que é de cada foto.
igual(faltaParaPublicar({ ...dados!, tipo_mime: 'image/jpeg', chave_r2: 'entrada/redacao/2026-12/x.jpg', tamanho: 1000 }).length, 1, 'para publicar a foto, só falta o texto alternativo')
igual(Boolean(lerItem(fichaDoArquivo({ ...lote, titulo: 'ab' }, { colecao: 'fotos', categoria: 'foto', posicao: 1, total: 1 })).dados), false, 'título curto é recusado')
igual(Boolean(lerItem(fichaDoArquivo({ ...lote, data: '26/09/2026' }, { colecao: 'fotos', categoria: 'foto', posicao: 1, total: 1 })).dados), false, 'data em outro formato é recusada')

const id = '1f0c2d9a-3b4c-4d5e-8f60-718293a4b5c6'
igual(chaveDaCopiaNoAcervo(id, `entrada/envios/2026-09/${id}/a1b2c3d4-2026-09-26-acao-na-central-ana-souza-003.jpg`, '2026-12'),
  { chave: 'entrada/redacao/2026-12/1f0c2d9a-2026-09-26-acao-na-central-ana-souza-003.jpg', nome: '2026-09-26-acao-na-central-ana-souza-003.jpg' }, 'a cópia cai na caixa de entrada do acervo, com o nome canônico')
igual(/^entrada\/redacao\/\d{4}-\d{2}\/[0-9a-f]{8}-[^/]{1,130}$/.test(chaveDaCopiaNoAcervo(id, 'entrada/envios/2026-09/x/a1b2c3d4-a/b.jpg', '2026-12').chave), true, 'a chave segue o formato da entrada do acervo')

igual(resumoDoLote(3, 1), '3 fotos e 1 vídeo foram para o acervo.', 'resumo com fotos e vídeo')
igual(resumoDoLote(1, 0), '1 foto foi para o acervo.', 'resumo de uma foto')
igual(resumoDoLote(0, 0), 'Nada novo foi para o acervo.', 'resumo vazio')

// Da Biblioteca para o acervo.
igual(loteDaBiblioteca().credito, 'Cruz Vermelha Brasileira Rio de Janeiro', 'Biblioteca: o crédito nasce com o nome da filial por extenso')
igual(lerItem(fichaDoArquivo(loteDaBiblioteca(), { colecao: 'fotos', categoria: 'foto', posicao: 1, total: 3 })).dados ?? null, null, 'Biblioteca: sem título, a ficha não passa')
igual(lerItem(fichaDoArquivo({ ...loteDaBiblioteca(), titulo: 'Formatura de socorristas' }, { colecao: 'fotos', categoria: 'foto', posicao: 2, total: 3 })).dados?.titulo, 'Formatura de socorristas — foto 2',
  'Biblioteca: com o título, a ficha passa e leva o número da foto')
igual(chaveDaBibliotecaNoAcervo('12345678-aaaa-bbbb-cccc-000000000000', 'Formatura / turma 3.JPG', '2026-12'), { chave: 'entrada/biblioteca/2026-12/12345678-aaaa-bbbb-cccc-000000000000-Formatura - turma 3.jpg', nome: 'Formatura - turma 3.jpg' },
  'Biblioteca: a cópia fica na entrada do acervo, com o nome seguro')
igual(impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'authorized', tamanho: 500_000, tags: [] }), null, 'Biblioteca: foto autorizada vai')
igual(impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'authorized', tamanho: 500_000, tags: null }), null, 'Biblioteca: foto autorizada sem etiqueta nenhuma vai')
igual([impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'pending', tamanho: 1, tags: [] }), impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'internal', tamanho: 1, tags: [] }), impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: null, tamanho: 1, tags: [] })].every(Boolean), true,
  'Biblioteca: sem o uso autorizado (pendente, interno ou vazio), não vai')
igual(Boolean(impedimentoDaBiblioteca({ tipo: 'documento', autorizacao: 'authorized', tamanho: 1, tags: [] })), true, 'Biblioteca: documento não vai')
igual(Boolean(impedimentoDaBiblioteca({ tipo: 'video', autorizacao: 'authorized', tamanho: TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO + 1, tags: [] })), true, 'Biblioteca: arquivo acima do teto não vai por aqui')

// Só registro real: a etiqueta de ilustração de matéria ou de imagem gerada por IA barra o arquivo da Biblioteca.
igual(ETIQUETA_DE_IA.startsWith('ia:'), true, 'a etiqueta das artes geradas começa com "ia:" (é por ela que a trava reconhece)')
for (const etiqueta of [ETIQUETA_DE_IA, 'ia:outro-modelo', 'materia', 'artigo-seo', 'redes', 'conteudo', 'importado', 'cerebro', 'referencia-de-terceiro']) {
  igual(ehIlustracaoOuIA([etiqueta]), true, `etiqueta "${etiqueta}": é ilustração ou IA`)
  igual(impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'authorized', tamanho: 500_000, tags: ['pasta:Ação na Central', etiqueta] }), IMPEDIMENTO_DE_ILUSTRACAO, `etiqueta "${etiqueta}": não vai para o acervo, mesmo com o uso autorizado`)
}
igual(IMPEDIMENTO_DE_ILUSTRACAO, 'É ilustração de matéria ou imagem gerada por IA: o acervo só guarda registros reais da filial.', 'o texto do impedimento')
igual(ehIlustracaoOuIA([' Materia ', 'IA:OpenAI']), true, 'a etiqueta vale com maiúscula e com espaço em volta')
igual(ehIlustracaoOuIA(['envio-da-equipe', 'credito:Ana Souza', 'pasta:Formatura', 'material-da-casa', 'evento', 'socorro']), false, 'envio da equipe, pasta e etiqueta livre não são ilustração')
igual(ehIlustracaoOuIA(['materias', 'redes-sociais', 'iatismo', 'historia']), false, 'só a etiqueta inteira conta: "materias" e "iatismo" não barram')
igual([ehIlustracaoOuIA([]), ehIlustracaoOuIA(null), ehIlustracaoOuIA(undefined), ehIlustracaoOuIA('materia' as unknown as unknown[])], [false, false, false, false], 'sem etiquetas (ou com algo que não é lista), não é ilustração')
igual(impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'pending', tamanho: 1, tags: [ETIQUETA_DE_IA] }), IMPEDIMENTO_DE_ILUSTRACAO, 'a ilustração é dita antes da autorização: autorizar o uso não a faz registro da filial')
igual(impedimentoDaBiblioteca({ tipo: 'documento', autorizacao: 'authorized', tamanho: 1, tags: ['materia'] }), 'Só fotos e vídeos vão para o acervo por aqui.', 'documento continua sendo dito primeiro')
igual(impedimentoDaBiblioteca({ tipo: 'foto', autorizacao: 'authorized', tamanho: 500_000, tags: ['envio-da-equipe', 'credito:Ana Souza'] }), null, 'a foto real que veio de um envio da equipe vai')

// A confirmação de quem cataloga: nasce desmarcada nos dois lotes, e o servidor só aceita `true` de verdade.
igual([loteInicial(envio).registroReal, loteDaBiblioteca().registroReal], [false, false], 'a confirmação nasce desmarcada, no envio e na Biblioteca')
igual(confirmouRegistroReal({ ...lote, registroReal: true }), true, 'lote confirmado passa')
igual([confirmouRegistroReal(lote), confirmouRegistroReal(null), confirmouRegistroReal(undefined), confirmouRegistroReal({}), confirmouRegistroReal({ registroReal: 'true' }), confirmouRegistroReal({ registroReal: 1 })],
  [false, false, false, false, false, false], 'sem a confirmação (ou com algo que não é `true`), o lote é recusado')
igual(CONFIRMACAO_DE_REGISTRO_REAL, 'Confirmo que são registros reais da Cruz Vermelha Brasileira Rio de Janeiro (não são ilustrações nem imagens geradas por IA)', 'o texto da caixa de confirmação')
igual(FALTA_CONFIRMAR_REGISTRO_REAL.includes('Cruz Vermelha Brasileira Rio de Janeiro'), true, 'a recusa leva o nome da filial por extenso')
// A ficha continua a mesma: a confirmação não vira campo do item.
igual(Object.keys(fichaDoArquivo({ ...lote, registroReal: true }, { colecao: 'fotos', categoria: 'foto', posicao: 1, total: 1 })).includes('registroReal'), false, 'a confirmação não vai para a ficha do item')

// A ficha do painel: a sugestão de agora, com o que a pessoa escreveu por cima. Conta o campo mexido, e não o valor.
const antes = { ...loteDaBiblioteca(), descricao: 'Legenda da primeira foto', data: '2026-12-10', palavrasChave: 'acervo-2026' }
const agora = { ...loteDaBiblioteca(), descricao: 'Legenda da outra ação', data: '', palavrasChave: '' }
igual(loteNoPainel(antes, {}), antes, 'sem nada escrito, a ficha é a sugestão')
igual(loteNoPainel(agora, { titulo: 'Ação na Central' }), { ...agora, titulo: 'Ação na Central' }, 'o título escrito fica, e os campos não mexidos acompanham a sugestão nova')
igual(loteNoPainel(agora, { descricao: 'Texto que a pessoa escreveu', data: '2026-11-02' }), { ...agora, descricao: 'Texto que a pessoa escreveu', data: '2026-11-02' }, 'a descrição e a data que a pessoa escreveu não são trocadas pela sugestão nova')
// A data escrita à mão é igual à de uma sugestão do caminho: continua sendo o que a pessoa escreveu.
const sugestaoDeUmDia = { ...loteDaBiblioteca(), data: '2026-12-10' }
const sugestaoSemData = { ...loteDaBiblioteca(), data: '' }
igual([sugestaoSemData, sugestaoDeUmDia, sugestaoSemData].map((s) => loteNoPainel(s, { data: '2026-12-10' }).data), ['2026-12-10', '2026-12-10', '2026-12-10'],
  'a data escrita fica mesmo quando coincide com uma sugestão e a sugestão muda depois')
igual(loteNoPainel(antes, { palavrasChave: '', descricao: '' }), { ...antes, palavrasChave: '', descricao: '' }, 'o campo que a pessoa apagou fica vazio: a sugestão não volta')
igual(loteNoPainel({ ...lote, registroReal: true }, { titulo: 'Outro título' }).registroReal, false, 'a ficha do painel sai sempre sem a confirmação de registro real')
igual(loteNoPainel(lote, { titulo: undefined }).titulo, lote.titulo, 'campo sem texto escrito não conta como mexido')
const sugestaoIntacta = { ...antes }
loteNoPainel(sugestaoIntacta, { titulo: 'x', data: '' })
igual(sugestaoIntacta, antes, 'a sugestão não é alterada')
igual([...CAMPOS_DO_LOTE].sort(), Object.keys(loteDaBiblioteca()).filter((campo) => campo !== 'registroReal').sort(), 'os campos do lote são todos os da ficha, menos a confirmação')

// O que fica escrito quando a pessoa mexe num campo: o texto igual à sugestão de agora não conta como escrito.
igual(escreverNoLote({}, 'descricao', 'Legenda da primeira foto ', antes), { descricao: 'Legenda da primeira foto ' }, 'o texto diferente da sugestão fica escrito (um espaço a mais já é diferente)')
igual(escreverNoLote({ descricao: 'Legenda da primeira foto ' }, 'descricao', 'Legenda da primeira foto', antes), {}, 'devolvido ao texto da sugestão, o campo deixa de contar como escrito')
igual(escreverNoLote({ titulo: 'Ação' }, 'data', '2026-12-10', antes), { titulo: 'Ação' }, 'a data trocada e devolvida não fica escrita, e o resto do que foi escrito continua')
igual(escreverNoLote({}, 'palavrasChave', '', antes), { palavrasChave: '' }, 'apagar a sugestão é escrever: o campo fica vazio')
igual(escreverNoLote({ local: 'Sede' }, 'local', '', loteDaBiblioteca()), {}, 'sem sugestão, o campo apagado volta a acompanhar a sugestão')
igual(escreverNoLote({}, 'titulo', '', loteDaBiblioteca()), {}, 'o que nunca foi escrito e é igual à sugestão continua sem estar escrito')
igual(CAMPOS_DO_LOTE.map((campo) => Object.keys(escreverNoLote({ [campo]: 'x' }, campo, antes[campo], antes)).length), CAMPOS_DO_LOTE.map(() => 0), 'vale para todos os campos do lote')
// O caso que originou a regra: o toque que não muda nada não leva a ficha de um lote para a de outro.
const tocado = (['descricao', 'data', 'palavrasChave'] as const).reduce((escrito, campo) => escreverNoLote(escreverNoLote(escrito, campo, `${antes[campo]}x`, antes), campo, antes[campo], antes), {})
igual(tocado, {}, 'digitar uma letra e apagar, ou trocar a data e voltar, não deixa nada escrito')
igual(loteNoPainel(agora, tocado), agora, 'e a ficha aberta para outros arquivos traz a sugestão deles, e não a legenda, a data e a palavra-chave dos de antes')
// O texto de fato escrito continua valendo quando a sugestão muda, mesmo que a sugestão nova seja igual a ele.
const dataEscrita = escreverNoLote({}, 'data', '2026-12-10', sugestaoSemData)
igual([sugestaoSemData, sugestaoDeUmDia, sugestaoSemData].map((s) => loteNoPainel(s, dataEscrita).data), ['2026-12-10', '2026-12-10', '2026-12-10'],
  'a data escrita sobre uma sugestão diferente fica, mesmo que a sugestão passe a coincidir com ela e mude de novo')
const escritoIntacto = { titulo: 'Ação' }
escreverNoLote(escritoIntacto, 'titulo', 'Outro', antes)
escreverNoLote(escritoIntacto, 'titulo', antes.titulo, antes)
igual(escritoIntacto, { titulo: 'Ação' }, 'o que estava escrito não é alterado: sai um objeto novo')

// A confirmação de registro real é dada para um lote: os arquivos, na ordem, e a ficha sugerida para eles.
const A = '1f0c2d9a-3b4c-4d5e-8f60-718293a4b5c6'
const B = '2a1b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d'
const chave = chaveDoLote([A, B], antes)
igual(chaveDoLote([A, B], { ...antes }), chave, 'os mesmos arquivos e a mesma sugestão, em objetos novos (depois de um refresh), são o mesmo lote')
igual(chaveDoLote([A, B], { palavrasChave: antes.palavrasChave, registroReal: false, credito: antes.credito, autoria: antes.autoria, local: antes.local, data: antes.data, descricao: antes.descricao, titulo: antes.titulo }), chave,
  'a ordem dos campos no objeto não muda o lote')
igual(chaveDoLote([A, B], { ...antes, registroReal: true }), chave, 'a confirmação não faz parte da identidade do lote')
const outrosLotes: [string, string][] = [
  [chaveDoLote([A], antes), 'um arquivo a menos'],
  [chaveDoLote([A, B, '3b2c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e'], antes), 'um arquivo a mais'],
  [chaveDoLote([B, A], antes), 'os mesmos arquivos em outra ordem'],
  [chaveDoLote([`${A} ${B}`], antes), 'dois ids colados num só'],
  [chaveDoLote([], antes), 'nenhum arquivo'],
  [chaveDoLote([A, B], agora), 'outra sugestão'],
  [chaveDoLote([A, '3b2c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e'], antes), 'um arquivo trocado por outro, com a mesma quantidade'],
  ...CAMPOS_DO_LOTE.map((campo): [string, string] => [chaveDoLote([A, B], { ...antes, [campo]: `${antes[campo]}x` } as LoteParaOAcervo), `a sugestão mudou em ${campo}`]),
]
for (const [outra, rotulo] of outrosLotes) igual(outra === chave, false, `é outro lote: ${rotulo}`)
igual(new Set(outrosLotes.map(([outra]) => outra)).size, outrosLotes.length, 'cada lote diferente tem a sua chave')
igual(chaveDoLote([A, B], { ...antes, titulo: 'a|b', descricao: 'c' }) === chaveDoLote([A, B], { ...antes, titulo: 'a', descricao: 'b|c' }), false,
  'é outro lote: o mesmo texto repartido de outro jeito entre dois campos')

if (falhas) { console.error(`\n${falhas} falha(s).`); process.exit(1) }
console.log('Envio para o acervo: tudo certo.')
