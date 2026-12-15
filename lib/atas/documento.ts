/**
 * A ata de reunião como documento. Módulo puro (sem banco nem `server-only`):
 * a tela, o PDF e a action leem daqui, e dá para conferir com
 * `npx tsx scripts/conferir-atas.ts`.
 *
 * Como nos ofícios (lib/oficios/documento.ts), depois de emitida a ata é
 * desenhada a partir do conteúdo canônico — o JSON exato cujo SHA-256 foi
 * assinado (formato `ata/1`, montado por `emitir_ata` na migração
 * 20261215180000_cvrj_atas.sql) — e não das colunas soltas.
 */

export const ESTADOS = {
  rascunho: { rotulo: 'Rascunho' },
  em_assinatura: { rotulo: 'Em assinatura' },
  assinada: { rotulo: 'Assinada' },
  cancelada: { rotulo: 'Cancelada' },
} as const
export type EstadoDaAta = keyof typeof ESTADOS
export const ehEstado = (s: string): s is EstadoDaAta => Object.hasOwn(ESTADOS, s)

export const TIPOS = {
  diretoria: 'Reunião de Diretoria',
  conselho: 'Reunião de Conselho',
  assembleia: 'Assembleia Geral',
  setor: 'Reunião de setor',
  outra: 'Outra reunião',
} as const
export type Tipo = keyof typeof TIPOS

export const CARATERES = { ordinaria: 'Ordinária', extraordinaria: 'Extraordinária' } as const
export type Carater = keyof typeof CARATERES

export const MODALIDADES = { presencial: 'Presencial', online: 'On-line', hibrida: 'Híbrida' } as const
export type Modalidade = keyof typeof MODALIDADES

export const SITUACOES = { presente: 'Presente', convidado: 'Convidado', ausente: 'Ausente' } as const
export type Situacao = keyof typeof SITUACOES

export const FUNCOES = { presidente: 'Presidiu', secretario: 'Secretariou' } as const
export type Funcao = keyof typeof FUNCOES

export const ENCERRAMENTO_PADRAO = 'Nada mais havendo a tratar, a reunião foi encerrada, e esta ata vai assinada por quem consta abaixo.'

/** Os limites são os mesmos dos CHECKs da tabela `atas`. */
export const LIMITES = {
  titulo: 200, setor: 120, local: 200, corpo: 60000, encerramento: 600,
  participantes: 200, nome: 200, cargo: 120,
  pauta: 50, itemDaPauta: 600,
  deliberacoes: 100, deliberacao: 2000,
  encaminhamentos: 100, tarefa: 600, responsavel: 200,
  assinantes: 30,
} as const

export type Participante = { nome: string; cargo: string; situacao: Situacao; funcao: Funcao | null; userId: string | null }
export type Encaminhamento = { tarefa: string; responsavel: string; prazo: string | null }

/** O rascunho como o editor o vê e a action o grava. */
export type CamposDaAta = {
  tipo: Tipo
  carater: Carater | null
  titulo: string
  setor: string
  dataReuniao: string | null
  horaInicio: string | null
  horaFim: string | null
  modalidade: Modalidade
  local: string
  participantes: Participante[]
  pauta: string[]
  corpo: string
  deliberacoes: string[]
  encaminhamentos: Encaminhamento[]
  encerramento: string
}

export type AssinanteDoDocumento = { ordem: number; nome: string; cpf: string | null; cargo: string | null; setor: string | null }

export type Documento = {
  emitente: string
  numero: string | null
  /** Dia da emissão (AAAA-MM-DD). */
  data: string | null
  tipo: Tipo
  carater: Carater | null
  titulo: string
  setor: string | null
  dataReuniao: string | null
  horaInicio: string | null
  horaFim: string | null
  modalidade: Modalidade
  local: string
  participantes: { nome: string; cargo: string | null; situacao: Situacao; funcao: Funcao | null }[]
  pauta: string[]
  corpo: string
  deliberacoes: string[]
  encaminhamentos: { tarefa: string; responsavel: string | null; prazo: string | null }[]
  encerramento: string
  assinantes: AssinanteDoDocumento[]
}

// ---------------------------------------------------------------- validação

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const de = <T extends string>(mapa: Record<T, unknown>, v: unknown): v is T => typeof v === 'string' && Object.hasOwn(mapa, v)
const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').slice(0, max) : '')
const linha = (v: unknown, max: number) => texto(v, max).replace(/\s*\n\s*/g, ' ')

/** "2026-12-15" que existe no calendário (o 2026-02-31 não passa). */
export function dataValida(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [a, m, d] = v.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d))
  return a >= 1900 && a <= 2200 && t.getUTCFullYear() === a && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

/** "14:00" ou "14:00:00" (como o banco devolve) vira "14:00"; o resto, null. */
export function horaValida(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(v.trim())
  return m ? `${m[1]}:${m[2]}` : null
}

/**
 * O que chega do navegador vira um rascunho dentro dos limites da tabela.
 * Não apara nem tira linhas vazias: é o rascunho, e a pessoa pode estar no
 * meio da digitação. Quem limpa é a emissão (no banco). Função de presidente
 * e de secretário fica com a primeira pessoa que a tiver.
 */
export function normalizarCampos(entrada: unknown): CamposDaAta {
  const e = (entrada && typeof entrada === 'object' ? entrada : {}) as Record<string, unknown>
  const lista = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : [])
  const funcoesUsadas = new Set<Funcao>()
  const participantes: Participante[] = lista(e.participantes, LIMITES.participantes).map((bruto) => {
    const p = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
    let funcao: Funcao | null = de(FUNCOES, p.funcao) ? p.funcao : null
    if (funcao && funcoesUsadas.has(funcao)) funcao = null
    if (funcao) funcoesUsadas.add(funcao)
    const userId = typeof p.userId === 'string' && UUID.test(p.userId) ? p.userId : null
    return { nome: linha(p.nome, LIMITES.nome), cargo: linha(p.cargo, LIMITES.cargo), situacao: de(SITUACOES, p.situacao) ? p.situacao : 'presente', funcao, userId }
  })
  const encaminhamentos: Encaminhamento[] = lista(e.encaminhamentos, LIMITES.encaminhamentos).map((bruto) => {
    const x = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>
    return { tarefa: linha(x.tarefa, LIMITES.tarefa), responsavel: linha(x.responsavel, LIMITES.responsavel), prazo: dataValida(x.prazo) ? x.prazo : null }
  })
  return {
    tipo: de(TIPOS, e.tipo) ? e.tipo : 'diretoria',
    carater: de(CARATERES, e.carater) ? e.carater : null,
    titulo: linha(e.titulo, LIMITES.titulo),
    setor: linha(e.setor, LIMITES.setor),
    dataReuniao: dataValida(e.dataReuniao) ? e.dataReuniao : null,
    horaInicio: horaValida(e.horaInicio),
    horaFim: horaValida(e.horaFim),
    modalidade: de(MODALIDADES, e.modalidade) ? e.modalidade : 'presencial',
    local: linha(e.local, LIMITES.local),
    participantes,
    pauta: lista(e.pauta, LIMITES.pauta).map((i) => linha(i, LIMITES.itemDaPauta)),
    corpo: texto(e.corpo, LIMITES.corpo),
    deliberacoes: lista(e.deliberacoes, LIMITES.deliberacoes).map((i) => texto(i, LIMITES.deliberacao)),
    encaminhamentos,
    encerramento: texto(e.encerramento, LIMITES.encerramento),
  }
}

/** A linha da tabela `atas` lida como campos do editor. */
export function camposDaLinha(l: Record<string, unknown>): CamposDaAta {
  return normalizarCampos({
    tipo: l.tipo, carater: l.carater, titulo: l.titulo, setor: l.setor ?? '', dataReuniao: l.data_reuniao,
    horaInicio: l.hora_inicio, horaFim: l.hora_fim, modalidade: l.modalidade, local: l.local,
    participantes: Array.isArray(l.participantes)
      ? (l.participantes as Record<string, unknown>[]).map((p) => ({ nome: p?.nome, cargo: p?.cargo ?? '', situacao: p?.situacao, funcao: p?.funcao, userId: p?.user_id }))
      : [],
    pauta: l.pauta, corpo: l.corpo, deliberacoes: l.deliberacoes,
    encaminhamentos: l.encaminhamentos, encerramento: l.encerramento,
  })
}

/** Os campos do editor como colunas da tabela `atas` (o que a action grava). */
export function colunasDosCampos(c: CamposDaAta) {
  return {
    tipo: c.tipo,
    carater: c.carater,
    titulo: c.titulo,
    setor: c.setor.trim() || null,
    data_reuniao: c.dataReuniao,
    hora_inicio: c.horaInicio,
    hora_fim: c.horaFim,
    modalidade: c.modalidade,
    local: c.local,
    participantes: c.participantes.map((p) => ({ nome: p.nome, cargo: p.cargo || null, situacao: p.situacao, funcao: p.funcao, user_id: p.userId })),
    pauta: c.pauta,
    corpo: c.corpo,
    deliberacoes: c.deliberacoes,
    encaminhamentos: c.encaminhamentos.map((x) => ({ tarefa: x.tarefa, responsavel: x.responsavel || null, prazo: x.prazo })),
    encerramento: c.encerramento.trim() || ENCERRAMENTO_PADRAO,
  }
}

/**
 * O que falta para emitir, na mesma ordem e com as mesmas regras de
 * `emitir_ata` (o banco confere de novo). `hoje` é AAAA-MM-DD no horário de Brasília.
 */
export function faltaParaEmitir(c: CamposDaAta, hoje: string): string[] {
  const nomes = c.participantes.filter((p) => p.nome.trim())
  const falta: string[] = []
  if (c.titulo.trim().length < 3) falta.push('o assunto da reunião')
  if (!c.dataReuniao) falta.push('a data da reunião')
  else if (c.dataReuniao > hoje) falta.push('uma data da reunião que não esteja no futuro')
  if (c.local.trim().length < 2) falta.push('o local')
  if (!nomes.some((p) => p.situacao === 'presente')) falta.push('ao menos uma pessoa presente')
  if (c.corpo.trim().length < 10 && !c.deliberacoes.some((d) => d.trim())) falta.push('o que foi tratado ou uma deliberação')
  return falta
}

// ---------------------------------------------------------------- documento

const str = (v: unknown) => (typeof v === 'string' ? v : null)
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Lê o conteúdo canônico; null se não for uma ata no formato conhecido. */
export function lerCanonico(canonico: string | null): Documento | null {
  if (!canonico) return null
  let j: Record<string, unknown>
  try { j = JSON.parse(canonico) } catch { return null }
  if (!j || j.formato !== 'ata/1') return null
  const objs = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[]) : [])
  return {
    emitente: str(j.emitente) ?? '',
    numero: str(j.numero),
    data: str(j.data),
    tipo: de(TIPOS, j.tipo) ? j.tipo : 'outra',
    carater: de(CARATERES, j.carater) ? j.carater : null,
    titulo: str(j.titulo) ?? '',
    setor: str(j.setor),
    dataReuniao: str(j.data_reuniao),
    horaInicio: str(j.hora_inicio),
    horaFim: str(j.hora_fim),
    modalidade: de(MODALIDADES, j.modalidade) ? j.modalidade : 'presencial',
    local: str(j.local) ?? '',
    participantes: objs(j.participantes).map((p) => ({
      nome: str(p.nome) ?? '', cargo: str(p.cargo), situacao: de(SITUACOES, p.situacao) ? p.situacao : 'presente', funcao: de(FUNCOES, p.funcao) ? p.funcao : null,
    })),
    pauta: strs(j.pauta),
    corpo: str(j.corpo) ?? '',
    deliberacoes: strs(j.deliberacoes),
    encaminhamentos: objs(j.encaminhamentos).map((x) => ({ tarefa: str(x.tarefa) ?? '', responsavel: str(x.responsavel), prazo: str(x.prazo) })),
    encerramento: str(j.encerramento) ?? '',
    assinantes: objs(j.assinantes)
      .map((a) => ({ ordem: Number(a.ordem) || 0, nome: str(a.nome) ?? '', cpf: str(a.cpf), cargo: str(a.cargo), setor: str(a.setor) }))
      .sort((a, b) => a.ordem - b.ordem),
  }
}

/** O rascunho no formato do documento, para a pré-visualização (limpo como a emissão vai limpar). */
export function documentoDoRascunho(c: CamposDaAta, emitente: string, assinantes: Omit<AssinanteDoDocumento, 'ordem'>[] = []): Documento {
  return {
    emitente,
    numero: null,
    data: null,
    tipo: c.tipo,
    carater: c.carater,
    titulo: c.titulo.trim(),
    setor: c.setor.trim() || null,
    dataReuniao: c.dataReuniao,
    horaInicio: c.horaInicio,
    horaFim: c.horaFim,
    modalidade: c.modalidade,
    local: c.local.trim(),
    participantes: c.participantes.filter((p) => p.nome.trim()).map((p) => ({ nome: p.nome.trim(), cargo: p.cargo.trim() || null, situacao: p.situacao, funcao: p.funcao })),
    pauta: c.pauta.map((i) => i.trim()).filter(Boolean),
    corpo: c.corpo,
    deliberacoes: c.deliberacoes.map((i) => i.trim()).filter(Boolean),
    encaminhamentos: c.encaminhamentos.filter((x) => x.tarefa.trim()).map((x) => ({ tarefa: x.tarefa.trim(), responsavel: x.responsavel.trim() || null, prazo: x.prazo })),
    encerramento: c.encerramento.trim() || ENCERRAMENTO_PADRAO,
    assinantes: assinantes.map((a, i) => ({ ...a, ordem: i + 1 })),
  }
}

// ---------------------------------------------------------------- textos

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "15 de dezembro de 2026" ("1º de" no primeiro dia). */
export function dataPorExtenso(data: string | null): string {
  if (!dataValida(data)) return ''
  const [a, m, d] = data.split('-').map(Number)
  return `${d === 1 ? '1º' : d} de ${MESES[m - 1]} de ${a}`
}

/** "15/12/2026". */
export function dataCurta(data: string | null): string {
  if (!dataValida(data)) return ''
  const [a, m, d] = data.split('-')
  return `${d}/${m}/${a}`
}

/** "14h", "14h30". */
export function horaFalada(hora: string | null): string {
  const h = horaValida(hora)
  if (!h) return ''
  const [hh, mm] = h.split(':')
  return `${Number(hh)}h${mm === '00' ? '' : mm}`
}

/** "das 14h às 16h30", "a partir das 14h", "até as 16h30" ou "". */
export function horario(inicio: string | null, fim: string | null): string {
  const i = horaFalada(inicio)
  const f = horaFalada(fim)
  if (i && f) return `das ${i} às ${f}`
  if (i) return `a partir das ${i}`
  if (f) return `até as ${f}`
  return ''
}

/** "Reunião Ordinária da Diretoria", "Assembleia Geral Extraordinária", "Reunião de Setor". */
export function nomeDaReuniao(tipo: Tipo, carater: Carater | null): string {
  const c = carater ? ` ${CARATERES[carater]}` : ''
  switch (tipo) {
    case 'diretoria': return `Reunião${c} da Diretoria`
    case 'conselho': return `Reunião${c} do Conselho`
    case 'assembleia': return `Assembleia Geral${c}`
    case 'setor': return `Reunião${c} de Setor`
    default: return `Reunião${c}`
  }
}

export const tituloDaAta = (numero: string | null) => (numero ? `Ata nº ${numero}` : 'Ata (sem número)')

/** "Presencial · Sede da filial" ou só o local. */
export function ondeFoi(modalidade: Modalidade, local: string): string {
  return [local.trim(), MODALIDADES[modalidade]].filter(Boolean).join(' · ')
}

/** "Fulana (Diretora)". */
export const nomeComCargo = (p: { nome: string; cargo: string | null }) => (p.cargo ? `${p.nome} (${p.cargo})` : p.nome)

/** Quem presidiu e quem secretariou, se a ata diz. */
export function mesa(participantes: Documento['participantes']): { presidente: string | null; secretario: string | null } {
  return {
    presidente: participantes.find((p) => p.funcao === 'presidente')?.nome ?? null,
    secretario: participantes.find((p) => p.funcao === 'secretario')?.nome ?? null,
  }
}

/** Os participantes em grupos, na ordem da folha. Grupo vazio não aparece. */
export function gruposDePresenca(participantes: Documento['participantes']): { rotulo: string; pessoas: Documento['participantes'] }[] {
  const grupos = [
    { rotulo: 'Presentes', pessoas: participantes.filter((p) => p.situacao === 'presente') },
    { rotulo: 'Convidados', pessoas: participantes.filter((p) => p.situacao === 'convidado') },
    { rotulo: 'Ausentes', pessoas: participantes.filter((p) => p.situacao === 'ausente') },
  ]
  return grupos.filter((g) => g.pessoas.length)
}

export const nomeDoArquivo = (numero: string | null) => `ata-${(numero ?? 'sem-numero').replace('/', '-')}.pdf`

/** Hoje no horário de Brasília, AAAA-MM-DD. */
export function hojeEmBrasilia(agora = new Date()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(agora).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}`
}

