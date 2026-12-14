/**
 * Confere as regras do envio para o acervo: `npx tsx scripts/conferir-envio-acervo.ts`.
 * Sai com código 1 se algo estiver errado.
 */
import { faltaParaPublicar, lerItem } from '../lib/acervo/regras'
import {
  CONFIRMACAO_DE_REGISTRO_REAL, FALTA_CONFIRMAR_REGISTRO_REAL, IMPEDIMENTO_DE_ILUSTRACAO, TAMANHO_DA_BIBLIOTECA_PARA_O_ACERVO, chaveDaBibliotecaNoAcervo, chaveDaCopiaNoAcervo, colecaoDaCategoria,
  confirmouRegistroReal, ehIlustracaoOuIA, fichaDoArquivo, impedimentoDaBiblioteca, loteAoAbrir, loteDaBiblioteca, loteInicial, resumoDoLote, tituloDoItemDoEnvio,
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

// Ao abrir o painel: o que a pessoa não mexeu acompanha a sugestão nova; o que ela escreveu fica; a confirmação volta a zero.
const antes = { ...loteDaBiblioteca(), descricao: 'Legenda da primeira foto', data: '2026-12-10', palavrasChave: 'acervo-2026' }
const agora = { ...loteDaBiblioteca(), descricao: 'Legenda da outra ação', data: '', palavrasChave: '' }
igual(loteAoAbrir({ ...antes, titulo: 'Ação na Central', registroReal: true }, antes, agora),
  { ...agora, titulo: 'Ação na Central', registroReal: false }, 'ao abrir: título escrito fica, sugestões não mexidas acompanham, confirmação desmarca')
igual(loteAoAbrir({ ...antes, descricao: 'Texto que a pessoa escreveu', data: '2026-11-02' }, antes, agora).descricao, 'Texto que a pessoa escreveu', 'ao abrir: a descrição que a pessoa escreveu não é trocada pela legenda nova')
igual(loteAoAbrir({ ...antes, descricao: 'Texto que a pessoa escreveu', data: '2026-11-02' }, antes, agora).data, '2026-11-02', 'ao abrir: a data que a pessoa escolheu fica')
igual(loteAoAbrir({ ...lote, registroReal: true }, lote, lote), { ...lote, registroReal: false }, 'ao abrir com a mesma sugestão (envio e Biblioteca), só a confirmação muda')

if (falhas) { console.error(`\n${falhas} falha(s).`); process.exit(1) }
console.log('Envio para o acervo: tudo certo.')
