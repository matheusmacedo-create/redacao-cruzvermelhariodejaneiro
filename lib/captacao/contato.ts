/**
 * O contato depois do cartaz (Campanha do Desengasgo, ARQUITETURA §7.41, 05/12/2026).
 *
 * Depois de confirmado, cada estabelecimento recebe mensagens automáticas, em quatro fases. Nenhuma depende de alguém
 * lembrar de mandar: a rotina diária (app/api/captacao/rotina) pergunta a este módulo o que cada um recebe hoje.
 *
 *  1. COLAR      até 30 dias da confirmação, só para quem ainda não teve o QR lido. A primeira leitura encerra a fase.
 *  2. APROXIMAR  os primeiros 45 dias depois da primeira leitura.
 *  3. MANTER     todo mês, o número de leituras do QR do mês anterior. É o motivo para abrir a mensagem.
 *  4. RENOVAR    todo ano, a pergunta "continua aberto e com o cartaz?". Dois avisos sem resposta e o estabelecimento
 *                sai do mapa (o cadastro fica, e volta com um toque). É o que mantém o mapa verdadeiro sem ninguém
 *                conferir à mão, e o que faz o ciclo durar: depois da 4, volta à 3.
 *
 * As regras que estão aqui, e não espalhadas:
 *
 *  - NO MÁXIMO UMA MENSAGEM POR SEMANA. As duas que respondem a algo que a pessoa acabou de fazer ("cartaz", na
 *    confirmação, e "no-mapa", na primeira leitura) saem na hora e não contam para a folga.
 *  - UMA MENSAGEM, UM PEDIDO. Só a renovação tem três botões, porque é uma pergunta de três respostas.
 *  - OFERTA SÓ PARA QUEM ACEITOU. Quem não está inscrito nas novidades (a caixa do cadastro) não recebe "treinamento".
 *  - ATRASO NÃO VIRA RAJADA. Se a rotina ficou parada, sai só o passo mais avançado que venceu; os anteriores são
 *    dados por feitos.
 *  - NADA DE "REGULAR COM A LEI" nem de cartaz "oficial". Os números são leituras do QR, não pessoas.
 *  - Orientação de saúde, só com link para o guia do site, que traz as fontes.
 *
 * Módulo puro. Conferido em scripts/conferir-captacao-contato.ts.
 */

import { escapar } from '@/lib/site/esqueleto'
import { DOMINIO_DO_PALACIO } from '@/lib/dominio'
import { moldura, urlDoComprovante } from './estabelecimentos'

const SITE = 'https://cruzvermelhariodejaneiro.org'
const DIA = 86_400_000

export const PASSOS = [
  'cartaz', 'colou', 'onde-colar', 'ultima-chamada',
  'no-mapa', 'equipe', 'treinamento', 'indique',
  'relatorio', 'sem-leitura',
  'renovar', 'renovar-lembrete', 'saiu-do-mapa',
] as const
export type Passo = (typeof PASSOS)[number]
export const ehPasso = (v: string): v is Passo => (PASSOS as readonly string[]).includes(v)

/** A fase de cada passo, para a tela da equipe e a prévia. */
export const FASE_DO_PASSO: Record<Passo, 1 | 2 | 3 | 4> = {
  cartaz: 1, colou: 1, 'onde-colar': 1, 'ultima-chamada': 1,
  'no-mapa': 2, equipe: 2, treinamento: 2, indique: 2,
  relatorio: 3, 'sem-leitura': 3,
  renovar: 4, 'renovar-lembrete': 4, 'saiu-do-mapa': 4,
}
export const NOME_DA_FASE = { 1: 'Colar o cartaz', 2: 'Aproximar', 3: 'Manter', 4: 'Renovar' } as const
export const ROTULO_DO_PASSO: Record<Passo, string> = {
  cartaz: 'Seu cartaz e seu QR', colou: 'Já colou o cartaz?', 'onde-colar': 'Onde colar o cartaz', 'ultima-chamada': 'Última chamada',
  'no-mapa': 'Você está no mapa', equipe: 'Mostre o cartaz à equipe', treinamento: 'Treinamento para a equipe', indique: 'Indique o vizinho',
  relatorio: 'Relatório do mês', 'sem-leitura': 'Sem leituras',
  renovar: 'Renovação anual', 'renovar-lembrete': 'Lembrete da renovação', 'saiu-do-mapa': 'Saiu do mapa',
}

/** Saem na hora e não contam para a folga de uma semana. */
const IMEDIATOS: readonly Passo[] = ['cartaz', 'no-mapa', 'renovar', 'renovar-lembrete', 'saiu-do-mapa']
/** Seis dias, e não sete: a rotina roda uma vez por dia, e sete faria a mensagem "semanal" escorregar para o oitavo. */
export const FOLGA_EM_DIAS = 6
export const DIAS_PARA_COLAR = [['colou', 3], ['onde-colar', 10], ['ultima-chamada', 30]] as const
export const DIAS_PARA_APROXIMAR = [['equipe', 7], ['treinamento', 21], ['indique', 45]] as const
export const DIAS_DA_RENOVACAO = { pergunta: 365, lembrete: 14, saida: 30 } as const
/** O relatório do mês sai entre o dia 5 e o dia 25. Fora disso, aquele mês fica sem relatório. */
const JANELA_DO_RELATORIO = [5, 25] as const

export type Enviado = { passo: string; ciclo: string; enviadoEm: string }

export type QuemRecebe = {
  situacao: string
  email: string | null
  confirmadoEm: string | null
  ativadoEm: string | null
  renovadoEm: string | null
  renovacaoVencidaEm: string | null
  contatoParadoEm: string | null
  /** Está inscrito, e confirmado, nas novidades (a caixa das ofertas do cadastro). */
  aceitaOfertas: boolean
}

/** O que sai hoje. `vencer`: junto com a mensagem, a renovação vence e o estabelecimento sai do mapa. */
export type Decisao = { passo: Passo; ciclo: string; vencer?: true }

const diasDesde = (iso: string, agora: Date) => Math.floor((agora.getTime() - new Date(iso).getTime()) / DIA)
/** A data em São Paulo (UTC-3, sem horário de verão desde 2019), para o dia do mês e o mês do relatório. */
const emSaoPaulo = (d: Date) => new Date(d.getTime() - 3 * 3_600_000)
const anoMes = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`

/** O mês que o relatório de hoje conta (o anterior), como "2027-01", e os limites dele em UTC. */
export function mesDoRelatorio(agora: Date): { ciclo: string; inicio: string; fim: string } {
  const sp = emSaoPaulo(agora)
  const inicio = new Date(Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth() - 1, 1))
  const fim = new Date(Date.UTC(sp.getUTCFullYear(), sp.getUTCMonth(), 1))
  return { ciclo: anoMes(inicio), inicio: inicio.toISOString().slice(0, 10), fim: fim.toISOString().slice(0, 10) }
}

/** O passo mais avançado que já venceu, entre os que a pessoa pode receber. */
function vencido<P extends Passo>(dias: number, passos: readonly (readonly [P, number])[], pode: (p: P) => boolean): P | null {
  let achado: P | null = null
  for (const [passo, dia] of passos) if (dias >= dia && pode(passo)) achado = passo
  return achado
}

/**
 * O que este estabelecimento recebe agora, ou null. `leiturasDoMes`: as leituras do QR no mês do relatório.
 * Uma mensagem por chamada: a rotina grava o envio e, no dia seguinte, pergunta de novo.
 */
export function proximoContato(e: QuemRecebe, enviados: Enviado[], agora: Date, leiturasDoMes: number): Decisao | null {
  if (e.situacao !== 'ativo' || !e.confirmadoEm || !e.email || e.contatoParadoEm || e.renovacaoVencidaEm) return null
  const ja = (passo: Passo, ciclo = '') => enviados.some((x) => x.passo === passo && x.ciclo === ciclo)
  const comuns = enviados.filter((x) => !(IMEDIATOS as readonly string[]).includes(x.passo)).map((x) => x.enviadoEm).sort()
  const ultimo = comuns[comuns.length - 1]
  const comFolga = !ultimo || diasDesde(ultimo, agora) >= FOLGA_EM_DIAS

  // Fase 1: ainda sem leitura do QR.
  if (!e.ativadoEm) {
    const dias = diasDesde(e.confirmadoEm, agora)
    if (dias > 45) return null
    if (!enviados.length && dias <= 2) return { passo: 'cartaz', ciclo: '' }
    const passo = vencido(dias, DIAS_PARA_COLAR, () => true)
    // Quem já recebeu o passo mais avançado, ou um depois dele, não volta atrás.
    const ordem = DIAS_PARA_COLAR.map(([p]) => p as Passo)
    const maisLonge = Math.max(-1, ...enviados.map((x) => ordem.indexOf(x.passo as Passo)))
    return passo && ordem.indexOf(passo) > maisLonge && comFolga ? { passo, ciclo: '' } : null
  }

  // Fase 4: a conferência anual vem antes de tudo, e enquanto espera a resposta nada mais sai.
  const base = e.renovadoEm ?? e.confirmadoEm
  if (diasDesde(base, agora) >= DIAS_DA_RENOVACAO.pergunta) {
    const ciclo = base.slice(0, 10)
    const pergunta = enviados.find((x) => x.passo === 'renovar' && x.ciclo === ciclo)
    if (!pergunta) return { passo: 'renovar', ciclo }
    const espera = diasDesde(pergunta.enviadoEm, agora)
    if (espera >= DIAS_DA_RENOVACAO.saida) return { passo: 'saiu-do-mapa', ciclo, vencer: true }
    if (espera >= DIAS_DA_RENOVACAO.lembrete && !ja('renovar-lembrete', ciclo)) return { passo: 'renovar-lembrete', ciclo }
    return null
  }

  // Fase 2: os primeiros 45 dias no mapa (com folga até 90 para a rotina que atrasou).
  const noMapaHa = diasDesde(e.ativadoEm, agora)
  if (!ja('no-mapa') && noMapaHa <= 2) return { passo: 'no-mapa', ciclo: '' }
  if (noMapaHa <= 90) {
    const ordem = DIAS_PARA_APROXIMAR.map(([p]) => p as Passo)
    const passo = vencido(noMapaHa, DIAS_PARA_APROXIMAR, (p) => p !== 'treinamento' || e.aceitaOfertas)
    const maisLonge = Math.max(-1, ...enviados.map((x) => ordem.indexOf(x.passo as Passo)))
    if (passo && ordem.indexOf(passo) > maisLonge) return comFolga ? { passo, ciclo: '' } : null
  }

  // Fase 3: o relatório do mês anterior, para quem já estava ativo antes de o mês atual começar.
  const sp = emSaoPaulo(agora)
  const dia = sp.getUTCDate()
  const mes = mesDoRelatorio(agora)
  if (dia < JANELA_DO_RELATORIO[0] || dia > JANELA_DO_RELATORIO[1] || e.ativadoEm.slice(0, 10) >= mes.fim || !comFolga) return null
  if (leiturasDoMes > 0) return ja('relatorio', mes.ciclo) ? null : { passo: 'relatorio', ciclo: mes.ciclo }
  // Sem leitura: em vez do relatório vazio todo mês, uma pergunta a cada trimestre (janeiro, abril, julho, outubro).
  if (sp.getUTCMonth() % 3 !== 0) return null
  return ja('sem-leitura', mes.ciclo) ? null : { passo: 'sem-leitura', ciclo: mes.ciclo }
}

// ---------------------------------------------------------------- os botões das mensagens

/** O que um botão da mensagem pede. Cada um abre uma página com um botão de confirmar (o toque é que vale). */
export const ACOES = ['sair', 'ajuda', 'treinamento', 'cartaz', 'sim', 'fechei', 'voltar'] as const
export type Acao = (typeof ACOES)[number]
export const ehAcao = (v: string | null | undefined): v is Acao => (ACOES as readonly string[]).includes(v ?? '')
export const ehTokenDeContato = (v: string) => /^[0-9a-f]{64}$/.test(v)

export const urlDaAcao = (token: string, acao: Acao) => `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/contato/${token}?a=${acao}`
const comOrigem = (url: string, passo: Passo) => `${url}${url.includes('?') ? '&' : '?'}utm_source=campanha&utm_medium=email&utm_campaign=desengasgo-${passo}`
export const urlDaIndicacao = (codigo: string) => `${SITE}/desengasgo/?indicacao=${codigo}#participar`

// ---------------------------------------------------------------- as mensagens

export type DadosDaMensagem = {
  nome: string; responsavel: string; codigo: string; token: string
  /** Leituras do QR no mês do relatório e o nome do mês ("novembro"). */
  leituras?: number; mes?: string
  /** Leituras desde o começo. */
  total?: number
}

export type MensagemDeContato = {
  passo: Passo
  assunto: string
  /** A linha que a caixa de entrada mostra ao lado do assunto. */
  chamada: string
  titulo: string
  paragrafos: string[]
  lista?: string[]
  /** O primeiro é o botão principal. Só a renovação tem mais de um. */
  botoes: { rotulo: string; url: string }[]
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
/** "2027-01" → "janeiro". */
export const nomeDoMes = (ciclo: string) => MESES[Number(ciclo.slice(5, 7)) - 1] ?? ''
const vezes = (n: number) => (n === 1 ? '1 vez' : `${n.toLocaleString('pt-BR')} vezes`)

export function mensagemDoContato(passo: Passo, d: DadosDaMensagem): MensagemDeContato {
  const comprovante = comOrigem(urlDoComprovante(d.codigo), passo)
  const guia = comOrigem(`${SITE}/rcp-e-manobra-de-heimlich/`, passo)
  const m = (assunto: string, chamada: string, titulo: string, paragrafos: string[], botoes: MensagemDeContato['botoes'], lista?: string[]): MensagemDeContato =>
    ({ passo, assunto, chamada, titulo, paragrafos, botoes, ...(lista ? { lista } : {}) })

  switch (passo) {
    case 'cartaz': return m(
      `O QR do cartaz de ${d.nome} está pronto`, 'Baixe, imprima e cole. A primeira leitura do QR põe o estabelecimento no mapa.',
      'Seu cartaz e seu QR',
      [`O cadastro de ${d.nome} na Campanha do Desengasgo está confirmado.`, 'Agora são três passos:'],
      [{ rotulo: 'Abrir o comprovante e o QR', url: comprovante }],
      ['Abra o comprovante e baixe o QR do cartaz.', 'Imprima e cole o cartaz onde a equipe e os clientes veem.', 'Leia o QR com o seu celular. A primeira leitura ativa o cadastro.'])
    case 'colou': return m(
      'Já colou o cartaz? Falta ler o QR', 'A primeira leitura do QR ativa o cadastro e põe o estabelecimento no mapa.',
      'Já colou o cartaz?',
      [`O QR de ${d.nome} ainda não foi lido nenhuma vez.`, 'Com o cartaz na parede, aponte a câmera do seu celular para o QR. Essa primeira leitura ativa o cadastro e, se você autorizou, põe o estabelecimento no mapa da campanha.'],
      [{ rotulo: 'Abrir o meu QR', url: comprovante }])
    case 'onde-colar': return m(
      'Três lugares onde o cartaz funciona', 'O cartaz só ajuda se for visto antes de ser preciso.',
      'Onde colar o cartaz',
      ['O cartaz só ajuda se a equipe já o viu antes do dia em que for preciso. Três lugares que funcionam:'],
      [{ rotulo: 'Baixar o QR de novo', url: comprovante }],
      ['No salão, à vista dos clientes.', 'Na cozinha ou na área da equipe, onde todos passam todo dia.', 'Perto do caixa, na altura dos olhos.'])
    case 'ultima-chamada': return m(
      `${d.nome}: precisa de ajuda com o cartaz?`, 'Esta é a última mensagem sobre colar o cartaz. Se algo travou, a equipe ajuda.',
      'Precisa de ajuda com o cartaz?',
      [`Faz um mês que ${d.nome} entrou na Campanha do Desengasgo, e o QR do cartaz ainda não foi lido.`, 'Se faltou imprimir, se o QR não abriu ou se ficou alguma dúvida, toque no botão: uma pessoa da Cruz Vermelha Brasileira Rio de Janeiro entra em contato.', 'Esta é a última mensagem sobre isso. O cadastro continua valendo, e o QR também.'],
      [{ rotulo: 'Quero ajuda', url: urlDaAcao(d.token, 'ajuda') }])
    case 'no-mapa': return m(
      `${d.nome} está na Campanha do Desengasgo`, 'O QR do cartaz foi lido pela primeira vez. O cadastro está ativo.',
      'O cartaz está na parede',
      [`O QR do cartaz de ${d.nome} foi lido pela primeira vez. O cadastro está ativo.`, 'Se você autorizou o mapa e o endereço foi localizado, o estabelecimento já aparece na página da campanha. Vale mostrar aos clientes.'],
      [{ rotulo: 'Ver o mapa da campanha', url: comOrigem(`${SITE}/desengasgo/`, passo) }])
    case 'equipe': return m(
      'Cinco minutos com a equipe em frente ao cartaz', 'O cartaz na parede ajuda mais quando a equipe já leu uma vez com calma.',
      'Mostre o cartaz à equipe',
      ['O cartaz ajuda mais quando a equipe já leu uma vez, com calma, antes do dia em que for preciso.', 'Uma sugestão: reúna quem estiver no turno, cinco minutos, em frente ao cartaz. Leiam juntos e abram o guia do site, que traz o passo a passo completo e as fontes.', 'O guia não substitui um curso prático, com instrutor e manequim.'],
      [{ rotulo: 'Abrir o guia', url: guia }])
    case 'treinamento': return m(
      `Treinamento de primeiros socorros para a equipe de ${d.nome}`, 'Prática com instrutor. Toque para a equipe da Cruz Vermelha entrar em contato.',
      'Treinamento para a sua equipe',
      ['O cartaz mostra o que fazer. O treinamento faz a equipe praticar, com instrutor.', 'Se quiser saber como funciona para o seu estabelecimento, toque no botão. Uma pessoa da Cruz Vermelha Brasileira Rio de Janeiro entra em contato para entender o tamanho da equipe e combinar.', 'Tocar no botão não é compromisso.'],
      [{ rotulo: 'Quero saber mais', url: urlDaAcao(d.token, 'treinamento') }])
    case 'indique': return m(
      'Conhece outro bar ou restaurante que deveria ter o cartaz?', 'Mande o link. O cadastro leva dois minutos e é gratuito.',
      'Indique o vizinho',
      [`${d.nome} já tem o cartaz. O restaurante ao lado, a lanchonete da esquina, o bar de um amigo: mande este link para quem deveria ter também.`, 'O cadastro é gratuito e leva dois minutos, com o CNPJ.'],
      [{ rotulo: 'Abrir o link para compartilhar', url: urlDaIndicacao(d.codigo) }])
    case 'relatorio': return m(
      `O QR do seu cartaz foi lido ${vezes(d.leituras ?? 0)} em ${d.mes ?? 'um mês'}`, 'O número é de leituras do QR, não de pessoas.',
      `${(d.leituras ?? 0).toLocaleString('pt-BR')} ${(d.leituras ?? 0) === 1 ? 'leitura' : 'leituras'} em ${d.mes ?? 'um mês'}`,
      [`O QR do cartaz de ${d.nome} foi lido ${vezes(d.leituras ?? 0)} em ${d.mes ?? 'um mês'}${d.total ? `, e ${vezes(d.total)} desde o começo` : ''}.`, 'O número conta leituras do QR, não pessoas: quem lê duas vezes conta duas.', 'Uma ideia para este mês: mostre o cartaz a quem entrou na equipe há pouco tempo.'],
      [{ rotulo: 'Abrir o meu comprovante', url: comprovante }])
    case 'sem-leitura': return m(
      'O cartaz continua visível?', 'O QR não foi lido nos últimos tempos. Vale conferir se o cartaz está no lugar.',
      'O cartaz continua visível?',
      [`O QR do cartaz de ${d.nome} não foi lido em ${d.mes ?? 'um mês'}.`, 'Pode ser só um mês parado. Mas vale conferir se o cartaz continua na parede, inteiro e à vista. Se precisar imprimir de novo, o QR é o mesmo.'],
      [{ rotulo: 'Baixar o QR de novo', url: comprovante }])
    case 'renovar': return m(
      `${d.nome}: um ano de Campanha do Desengasgo`, 'Uma pergunta por ano: continua aberto e com o cartaz na parede?',
      'Um ano de campanha',
      [`Faz um ano que ${d.nome} participa da Campanha do Desengasgo. Obrigado.`, 'Uma vez por ano perguntamos a cada participante se continua aberto e com o cartaz na parede. É assim que o mapa da campanha continua verdadeiro. Escolha uma resposta:'],
      [{ rotulo: 'Sim, continua', url: urlDaAcao(d.token, 'sim') }, { rotulo: 'Quero um cartaz novo', url: urlDaAcao(d.token, 'cartaz') }, { rotulo: 'O estabelecimento fechou', url: urlDaAcao(d.token, 'fechei') }])
    case 'renovar-lembrete': return m(
      `${d.nome} continua na campanha?`, 'Falta a sua resposta. Sem ela, o estabelecimento sai do mapa em duas semanas.',
      'Falta a sua resposta',
      [`Perguntamos há duas semanas se ${d.nome} continua aberto e com o cartaz na parede, e não tivemos resposta.`, 'Sem a resposta, o estabelecimento sai do mapa da campanha em duas semanas. O cadastro e o QR continuam valendo.'],
      [{ rotulo: 'Sim, continua', url: urlDaAcao(d.token, 'sim') }, { rotulo: 'Quero um cartaz novo', url: urlDaAcao(d.token, 'cartaz') }, { rotulo: 'O estabelecimento fechou', url: urlDaAcao(d.token, 'fechei') }])
    case 'saiu-do-mapa': return m(
      `${d.nome} saiu do mapa da campanha`, 'Não tivemos a resposta da conferência anual. Para voltar, basta um toque.',
      'O estabelecimento saiu do mapa',
      [`Não tivemos resposta à conferência anual, então ${d.nome} saiu do mapa da Campanha do Desengasgo.`, 'O cadastro e o QR do cartaz continuam valendo. Se o estabelecimento continua aberto e com o cartaz, toque no botão e ele volta ao mapa.', 'Esta é a última mensagem, a não ser que você volte.'],
      [{ rotulo: 'Voltar ao mapa', url: urlDaAcao(d.token, 'voltar') }])
  }
}

/** O e-mail pronto. O rodapé de sair está em toda mensagem. */
export function emailDoContato(msg: MensagemDeContato, d: { responsavel: string; token: string }): { assunto: string; html: string; texto: string } {
  const primeiroNome = d.responsavel.trim().split(' ')[0] || ''
  const sair = urlDaAcao(d.token, 'sair')
  const [principal, ...outros] = msg.botoes
  const botao = (b: { rotulo: string; url: string }, cheio: boolean) =>
    `<p><a href="${escapar(b.url)}" style="display:inline-block;${cheio ? 'background:#cc0000;color:#ffffff' : 'background:#ffffff;color:#cc0000;border:2px solid #cc0000'};font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:999px">${escapar(b.rotulo)}</a></p>`
  const texto = [
    primeiroNome ? `Olá, ${primeiroNome}.` : 'Olá.', '', msg.titulo, '', ...msg.paragrafos.flatMap((p) => [p, '']),
    ...(msg.lista ? [...msg.lista.map((l, i) => `${i + 1}. ${l}`), ''] : []),
    ...msg.botoes.map((b) => `${b.rotulo}: ${b.url}`), '',
    'Cruz Vermelha Brasileira Rio de Janeiro', `Para não receber mais mensagens da campanha: ${sair}`,
  ].join('\n')
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1a202c;max-width:560px">
<div style="display:none;max-height:0;overflow:hidden">${escapar(msg.chamada)}</div>
<p style="font-size:13px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#cc0000;margin:0 0 4px">Campanha do Desengasgo</p>
<h1 style="font-size:24px;line-height:1.25;margin:0 0 12px">${escapar(msg.titulo)}</h1>
<p>${primeiroNome ? `Olá, ${escapar(primeiroNome)}.` : 'Olá.'}</p>
${msg.paragrafos.map((p) => `<p>${escapar(p)}</p>`).join('\n')}
${msg.lista ? `<ol style="padding-left:22px">${msg.lista.map((l) => `<li>${escapar(l)}</li>`).join('')}</ol>` : ''}
${botao(principal, true)}
${outros.map((b) => botao(b, false)).join('\n')}
<p>Cruz Vermelha Brasileira Rio de Janeiro</p>
<p style="font-size:13px;color:#4a5568;border-top:1px solid #e2e8f0;padding-top:12px">Você recebe esta mensagem porque cadastrou um estabelecimento na Campanha do Desengasgo. <a href="${escapar(sair)}" style="color:#4a5568">Não quero mais receber</a>.</p>
</div>`
  return { assunto: msg.assunto, html, texto }
}

// ---------------------------------------------------------------- as páginas dos botões

const TEXTO_DA_ACAO: Record<Acao, { titulo: string; pergunta: string; botao: string; feito: string }> = {
  sair: { titulo: 'Parar as mensagens', pergunta: 'Você não recebe mais mensagens da campanha sobre este estabelecimento. O cadastro, o QR e o lugar no mapa continuam como estão.', botao: 'Parar as mensagens', feito: 'Pronto. Você não recebe mais mensagens da campanha. O cadastro e o QR continuam valendo.' },
  ajuda: { titulo: 'Pedir ajuda com o cartaz', pergunta: 'Uma pessoa da Cruz Vermelha Brasileira Rio de Janeiro entra em contato pelo e-mail ou telefone do cadastro.', botao: 'Pedir ajuda', feito: 'Pedido recebido. Uma pessoa da equipe entra em contato pelo e-mail ou telefone do cadastro.' },
  treinamento: { titulo: 'Treinamento para a equipe', pergunta: 'Uma pessoa da Cruz Vermelha Brasileira Rio de Janeiro entra em contato para explicar como funciona. Não é compromisso.', botao: 'Quero saber mais', feito: 'Pedido recebido. Uma pessoa da equipe entra em contato pelo e-mail ou telefone do cadastro.' },
  cartaz: { titulo: 'Cartaz novo', pergunta: 'Confirmamos que o estabelecimento continua na campanha, e a equipe entra em contato sobre o cartaz novo. O QR é o mesmo: se quiser, já dá para imprimir de novo pelo comprovante.', botao: 'Quero um cartaz novo', feito: 'Renovado por mais um ano. A equipe entra em contato sobre o cartaz novo.' },
  sim: { titulo: 'Continua na campanha', pergunta: 'Você confirma que o estabelecimento continua aberto e com o cartaz na parede.', botao: 'Sim, continua', feito: 'Renovado por mais um ano. Obrigado por manter o cartaz na parede.' },
  fechei: { titulo: 'O estabelecimento fechou', pergunta: 'O estabelecimento sai do mapa da campanha e você não recebe mais mensagens.', botao: 'Confirmar que fechou', feito: 'Registrado. O estabelecimento saiu do mapa e as mensagens pararam. Obrigado por ter participado.' },
  voltar: { titulo: 'Voltar ao mapa', pergunta: 'Você confirma que o estabelecimento continua aberto e com o cartaz na parede. Ele volta ao mapa da campanha.', botao: 'Voltar ao mapa', feito: 'Pronto. O estabelecimento voltou ao mapa, renovado por mais um ano.' },
}

/** A página que o botão do e-mail abre: diz o que vai acontecer e pede o toque. Abrir o link, sozinho, não muda nada. */
export const paginaDaAcao = (acao: Acao, nome: string, urlDoPost: string) => moldura(TEXTO_DA_ACAO[acao].titulo, `<p class="olho">Campanha do Desengasgo</p>
<h1>${escapar(TEXTO_DA_ACAO[acao].titulo)}</h1>
<p class="dado">${escapar(nome)}</p>
<p>${escapar(TEXTO_DA_ACAO[acao].pergunta)}</p>
<form method="post" action="${escapar(urlDoPost)}"><button class="botao" type="submit" style="border:0;cursor:pointer;font:inherit;font-weight:800">${escapar(TEXTO_DA_ACAO[acao].botao)}</button></form>`)

export const paginaDaAcaoFeita = (acao: Acao, nome: string) => moldura(TEXTO_DA_ACAO[acao].titulo, `<p class="olho">Campanha do Desengasgo</p>
<h1>${escapar(TEXTO_DA_ACAO[acao].titulo)}</h1>
<p class="dado">${escapar(nome)}</p>
<p>${escapar(TEXTO_DA_ACAO[acao].feito)}</p>
<p class="miudo">Dúvidas: contato@cruzvermelhariodejaneiro.org</p>`)

export const paginaDaAcaoInvalida = () => moldura('Link não encontrado', `<p class="olho">Campanha do Desengasgo</p>
<h1>Este link não vale mais</h1>
<p>O link pode ter sido cortado ao copiar, ou o cadastro não existe mais. Abra de novo pela mensagem mais recente, ou escreva para contato@cruzvermelhariodejaneiro.org.</p>`)

/** O que cada botão muda no cadastro e o pedido que abre para a equipe. A rota grava; aqui só se decide. */
export function efeitoDaAcao(acao: Acao, agora: string): { campos: Record<string, string | null>; pedido: 'ajuda' | 'treinamento' | 'cartaz_novo' | 'fechou' | null } {
  switch (acao) {
    case 'sair': return { campos: { contato_parado_em: agora }, pedido: null }
    case 'ajuda': return { campos: {}, pedido: 'ajuda' }
    case 'treinamento': return { campos: {}, pedido: 'treinamento' }
    case 'cartaz': return { campos: { renovado_em: agora, renovacao_vencida_em: null }, pedido: 'cartaz_novo' }
    case 'sim': case 'voltar': return { campos: { renovado_em: agora, renovacao_vencida_em: null }, pedido: null }
    case 'fechei': return { campos: { contato_parado_em: agora, renovacao_vencida_em: agora }, pedido: 'fechou' }
  }
}

// ---------------------------------------------------------------- o resumo semanal para a equipe

export type ResumoDaSemana = { novos: number; ativados: number; pedidos: number; sairam: number; enviadas: number }

/** O aviso de segunda-feira. null quando a semana não teve nada: aviso vazio ensina a ignorar o aviso. */
export function textoDoResumo(r: ResumoDaSemana): { titulo: string; mensagem: string } | null {
  if (!r.novos && !r.ativados && !r.pedidos && !r.sairam && !r.enviadas) return null
  const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`
  return {
    titulo: 'Campanha do Desengasgo: a semana',
    mensagem: [
      n(r.novos, 'cadastro novo', 'cadastros novos'), n(r.ativados, 'cartaz na parede', 'cartazes na parede'),
      n(r.pedidos, 'pedido esperando resposta', 'pedidos esperando resposta'), n(r.sairam, 'saída do mapa', 'saídas do mapa'),
      n(r.enviadas, 'mensagem enviada', 'mensagens enviadas'),
    ].join(' · '),
  }
}
