/**
 * Confere as regras das atas de reunião (lib/atas/documento.ts):
 * `npx tsx scripts/conferir-atas.ts`. Sem banco, sem rede e sem credencial.
 * Sai com código 1 se algo estiver errado.
 *
 * O SQL (emitir, assinar, recusar, cancelar e as travas) tem o seu teste em
 * supabase/tests/atas.test.sql, que roda num banco local.
 */
import {
  ENCERRAMENTO_PADRAO, LIMITES, camposDaLinha, colunasDosCampos, dataCurta, dataPorExtenso, dataValida, documentoDoRascunho, faltaParaEmitir,
  gruposDePresenca, hojeEmBrasilia, horaValida, horario, lerCanonico, mesa, nomeDaReuniao, nomeDoArquivo, normalizarCampos, ondeFoi, tituloDaAta,
} from '../lib/atas/documento'

let falhas = 0
function igual<T>(obtido: T, esperado: T, rotulo: string) {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++
    console.error(`✗ ${rotulo}\n   esperado: ${JSON.stringify(esperado)}\n   obtido:   ${JSON.stringify(obtido)}`)
  }
}

// ---------------------------------------------------------------- datas e horas

igual(dataValida('2026-12-15'), true, 'data comum')
igual(dataValida('2026-02-31'), false, '31 de fevereiro não existe')
igual(dataValida('2028-02-29'), true, '29 de fevereiro em ano bissexto')
igual(dataValida('2027-02-29'), false, '29 de fevereiro fora do bissexto')
igual(dataValida('15/12/2026'), false, 'formato brasileiro não é data da ata')
igual(dataValida(null), false, 'nulo não é data')
igual(horaValida('14:00:00'), '14:00', 'hora como o banco devolve')
igual(horaValida('9:30'), null, 'hora sem zero à esquerda não passa')
igual(horaValida('24:00'), null, '24:00 não existe')
igual(horaValida('23:59'), '23:59', 'último minuto do dia')
igual(dataPorExtenso('2026-12-01'), '1º de dezembro de 2026', 'primeiro dia com ordinal')
igual(dataPorExtenso('2026-03-15'), '15 de março de 2026', 'data por extenso')
igual(dataCurta('2026-03-05'), '05/03/2026', 'data curta')
igual(horario('14:00', '16:30'), 'das 14h às 16h30', 'início e fim')
igual(horario('09:05', null), 'a partir das 9h05', 'só o início')
igual(horario(null, '18:00'), 'até as 18h', 'só o fim')
igual(horario(null, null), '', 'sem horário')
// 15/12 à 01:30 em Greenwich ainda é 14/12 em Brasília.
igual(hojeEmBrasilia(new Date('2026-12-15T01:30:00Z')), '2026-12-14', 'hoje é contado em Brasília')
igual(hojeEmBrasilia(new Date('2026-12-15T15:00:00Z')), '2026-12-15', 'à tarde é o mesmo dia')

// ---------------------------------------------------------------- nomes

igual(nomeDaReuniao('diretoria', 'ordinaria'), 'Reunião Ordinária da Diretoria', 'diretoria ordinária')
igual(nomeDaReuniao('assembleia', 'extraordinaria'), 'Assembleia Geral Extraordinária', 'assembleia extraordinária')
igual(nomeDaReuniao('conselho', null), 'Reunião do Conselho', 'conselho sem caráter')
igual(nomeDaReuniao('setor', null), 'Reunião de Setor', 'setor')
igual(nomeDaReuniao('outra', 'ordinaria'), 'Reunião Ordinária', 'outra')
igual(tituloDaAta('001/2026'), 'Ata nº 001/2026', 'título com número')
igual(tituloDaAta(null), 'Ata (sem número)', 'título do rascunho')
igual(nomeDoArquivo('012/2026'), 'ata-012-2026.pdf', 'nome do PDF')
igual(ondeFoi('online', 'Google Meet'), 'Google Meet · On-line', 'local e modalidade')
igual(ondeFoi('presencial', '  '), 'Presencial', 'sem local, só a modalidade')

// ---------------------------------------------------------------- o rascunho que chega do navegador

const bruto = {
  tipo: 'invasor', carater: 'ordinaria', titulo: 'Reunião\r\nde dezembro', setor: 'Diretoria', dataReuniao: '2026-02-31', horaInicio: '14:00', horaFim: 'tarde',
  modalidade: 'online', local: 'Sede', corpo: 'Linha 1\r\n\r\nLinha 2',
  participantes: [
    { nome: 'Ana', cargo: 'Presidente', situacao: 'presente', funcao: 'presidente', userId: '0b6f2c1e-8a4d-4c7b-9e21-3f5a6b7c8d90' },
    { nome: 'Bia', situacao: 'talvez', funcao: 'presidente', userId: 'não-é-id' },
    { nome: 'Caio', situacao: 'ausente', funcao: 'secretario' },
    'lixo',
  ],
  pauta: ['Abertura', 42, ''],
  deliberacoes: ['Aprovar'],
  encaminhamentos: [{ tarefa: 'Comprar', responsavel: 'Logística', prazo: '2027-01-10' }, { tarefa: 'Ligar', prazo: '2027-13-01' }],
  encerramento: '',
}
const c = normalizarCampos(bruto)
igual(c.tipo, 'diretoria', 'tipo desconhecido vira diretoria')
igual(c.carater, 'ordinaria', 'caráter conhecido fica')
igual(c.titulo, 'Reunião de dezembro', 'quebra de linha no título vira espaço')
igual(c.dataReuniao, null, 'data impossível não é gravada')
igual([c.horaInicio, c.horaFim], ['14:00', null], 'hora inválida não é gravada')
igual(c.modalidade, 'online', 'modalidade conhecida fica')
igual(c.corpo, 'Linha 1\n\nLinha 2', 'o corpo guarda os parágrafos')
igual(c.participantes.map((p) => [p.nome, p.situacao, p.funcao, p.userId]), [
  ['Ana', 'presente', 'presidente', '0b6f2c1e-8a4d-4c7b-9e21-3f5a6b7c8d90'],
  ['Bia', 'presente', null, null],
  ['Caio', 'ausente', 'secretario', null],
  ['', 'presente', null, null],
], 'participantes: só um preside, situação e id conferidos')
igual(c.pauta, ['Abertura', '', ''], 'item da pauta que não é texto vira vazio (o rascunho guarda; a emissão limpa)')
igual(c.encaminhamentos.map((x) => x.prazo), ['2027-01-10', null], 'prazo impossível não é gravado')
igual(normalizarCampos({ titulo: 'x'.repeat(500) }).titulo.length, LIMITES.titulo, 'título cortado no limite da tabela')
igual(normalizarCampos({ participantes: Array.from({ length: 300 }, () => ({ nome: 'A' })) }).participantes.length, LIMITES.participantes, 'no máximo 200 participantes')
igual(normalizarCampos(null).tipo, 'diretoria', 'entrada vazia vira rascunho padrão')

const colunas = colunasDosCampos(c)
igual(colunas.encerramento, ENCERRAMENTO_PADRAO, 'encerramento vazio volta ao padrão')
igual(colunas.setor, 'Diretoria', 'setor gravado')
igual(colunasDosCampos(normalizarCampos({ setor: '   ' })).setor, null, 'setor em branco vira nulo')
igual(colunas.participantes[0], { nome: 'Ana', cargo: 'Presidente', situacao: 'presente', funcao: 'presidente', user_id: '0b6f2c1e-8a4d-4c7b-9e21-3f5a6b7c8d90' }, 'participante como a tabela guarda')
// Ida e volta: o que a action grava, lido de novo pela tela, é o mesmo rascunho.
igual(camposDaLinha({ ...colunas, hora_inicio: '14:00:00', hora_fim: null, data_reuniao: null }), { ...c, encerramento: ENCERRAMENTO_PADRAO }, 'gravar e ler de novo devolve o mesmo rascunho')

// ---------------------------------------------------------------- o que falta para emitir

const pronto = normalizarCampos({
  titulo: 'Reunião de dezembro', dataReuniao: '2026-12-10', local: 'Sede', corpo: 'Relato com mais de dez letras.',
  participantes: [{ nome: 'Ana', situacao: 'presente' }],
})
igual(faltaParaEmitir(pronto, '2026-12-15'), [], 'pronto para emitir')
igual(faltaParaEmitir({ ...pronto, dataReuniao: '2026-12-16' }, '2026-12-15'), ['uma data da reunião que não esteja no futuro'], 'reunião no futuro')
igual(faltaParaEmitir({ ...pronto, dataReuniao: '2026-12-15' }, '2026-12-15'), [], 'reunião de hoje pode')
igual(faltaParaEmitir({ ...pronto, participantes: [{ nome: '  ', cargo: '', situacao: 'presente', funcao: null, userId: null }, { nome: 'Bia', cargo: '', situacao: 'convidado', funcao: null, userId: null }] }, '2026-12-15'),
  ['ao menos uma pessoa presente'], 'presente sem nome não conta')
igual(faltaParaEmitir({ ...pronto, corpo: 'curto', deliberacoes: ['  '] }, '2026-12-15'), ['o que foi tratado ou uma deliberação'], 'sem relato nem deliberação')
igual(faltaParaEmitir({ ...pronto, corpo: '', deliberacoes: ['Aprovar a campanha'] }, '2026-12-15'), [], 'só a deliberação basta')
igual(faltaParaEmitir(normalizarCampos({}), '2026-12-15'), ['o assunto da reunião', 'a data da reunião', 'o local', 'ao menos uma pessoa presente', 'o que foi tratado ou uma deliberação'], 'em branco, falta tudo')

// ---------------------------------------------------------------- o texto congelado (como emitir_ata grava)

// Saída real de emitir_ata no banco local (supabase/tests/atas.test.sql), com as chaves na ordem do jsonb;
// só os dois assinantes trocaram de lugar, para conferir que a folha segue a ordem e não a posição.
const CANONICO = '{"data": "2026-12-15", "tipo": "diretoria", "corpo": "Relato da reunião com mais de dez letras.", "local": "Sede da filial", "pauta": ["Abertura", "Campanha de inverno"], "setor": "Diretoria", "numero": "001/2026", "titulo": "Reunião ordinária de dezembro", "carater": "ordinaria", "formato": "ata/1", "emitente": "Produção", "hora_fim": "16:30", "assinantes": [{"cpf": "***.333.444-**", "nome": "Pessoa Secretária Souza", "cargo": "Secretária", "ordem": 2, "setor": "Administrativo", "usuario": "00000000-0000-4000-8000-0000000000c1"}, {"cpf": "***.111.222-**", "nome": "Pessoa Autora da Silva", "cargo": "Presidente da mesa", "ordem": 1, "setor": "Diretoria", "usuario": "00000000-0000-4000-8000-0000000000e1"}], "modalidade": "presencial", "hora_inicio": "14:00", "data_reuniao": "2026-12-13", "deliberacoes": ["Aprovar a campanha"], "encerramento": "Nada mais havendo a tratar, a reunião foi encerrada, e esta ata vai assinada por quem consta abaixo.", "participantes": [{"nome": "Pessoa Autora", "cargo": "Diretora", "funcao": "presidente", "situacao": "presente"}, {"nome": "Pessoa Secretária", "cargo": null, "funcao": "secretario", "situacao": "presente"}, {"nome": "Convidada", "cargo": null, "funcao": null, "situacao": "convidado"}, {"nome": "Ausente", "cargo": null, "funcao": null, "situacao": "ausente"}], "encaminhamentos": [{"prazo": "2027-01-10", "tarefa": "Comprar cobertores", "responsavel": "Logística"}]}'
const doc = lerCanonico(CANONICO)
igual(doc?.numero, '001/2026', 'lê o número')
igual(doc && nomeDaReuniao(doc.tipo, doc.carater), 'Reunião Ordinária da Diretoria', 'lê tipo e caráter')
igual(doc && [doc.dataReuniao, doc.horaInicio, doc.horaFim], ['2026-12-13', '14:00', '16:30'], 'lê data e horário')
igual(doc?.assinantes.map((a) => a.ordem), [1, 2], 'assinantes na ordem da folha, mesmo fora de ordem no JSON')
igual(doc?.encaminhamentos, [{ tarefa: 'Comprar cobertores', responsavel: 'Logística', prazo: '2027-01-10' }], 'lê os encaminhamentos')
igual(doc && mesa(doc.participantes), { presidente: 'Pessoa Autora', secretario: 'Pessoa Secretária' }, 'quem presidiu e quem secretariou')
igual(doc && gruposDePresenca(doc.participantes).map((g) => [g.rotulo, g.pessoas.length]), [['Presentes', 2], ['Convidados', 1], ['Ausentes', 1]], 'grupos de presença')
igual(lerCanonico(CANONICO.replace('"ata/1"', '"oficio/1"')), null, 'outro formato não é ata')
igual(lerCanonico('{quebrado'), null, 'JSON quebrado não é ata')
igual(lerCanonico(null), null, 'sem texto não é ata')
igual(gruposDePresenca([{ nome: 'A', cargo: null, situacao: 'presente', funcao: null }]).map((g) => g.rotulo), ['Presentes'], 'grupo vazio não aparece')

// A pré-visualização limpa como a emissão: o rascunho que gera aquele canônico mostra o mesmo.
const rascunho = normalizarCampos({
  tipo: 'diretoria', carater: 'ordinaria', titulo: '  Reunião ordinária de dezembro  ', setor: 'Diretoria', dataReuniao: '2026-12-13', horaInicio: '14:00', horaFim: '16:30',
  modalidade: 'presencial', local: 'Sede da filial', corpo: 'Relato da reunião com mais de dez letras.',
  participantes: [
    { nome: 'Pessoa Autora', cargo: 'Diretora', situacao: 'presente', funcao: 'presidente' }, { nome: '  ', situacao: 'presente' },
    { nome: 'Pessoa Secretária', situacao: 'presente', funcao: 'secretario' }, { nome: 'Convidada', situacao: 'convidado' }, { nome: 'Ausente', situacao: 'ausente' },
  ],
  pauta: ['  Abertura  ', '', 'Campanha de inverno'], deliberacoes: ['Aprovar a campanha', '  '],
  encaminhamentos: [{ tarefa: 'Comprar cobertores', responsavel: 'Logística', prazo: '2027-01-10' }, { tarefa: '  ', responsavel: 'x' }],
  encerramento: ENCERRAMENTO_PADRAO,
})
const previa = documentoDoRascunho(rascunho, 'Produção')
const semNumero = (d: typeof doc) => d && { ...d, numero: null, data: null, assinantes: [] }
igual(previa, semNumero(doc), 'a pré-visualização do rascunho é a ata que a emissão congela')

if (falhas) {
  console.error(`\n${falhas} conferência(s) falharam.`)
  process.exit(1)
}
console.log('atas: tudo certo')
