/**
 * A sequência de boas-vindas da newsletter (29/11/2026).
 *
 * Quem deixa o e-mail no site recebe na hora as boas-vindas ou o material que pediu. Esta sequência é o que vem
 * depois: quatro mensagens curtas nos 14 dias seguintes, uma coisa útil de cada vez, e no fim um convite. A primeira
 * pergunta se a pessoa mora no estado do Rio, e a resposta escolhe a terceira e a quarta: curso presencial e
 * voluntariado só servem a quem é daqui; quem é de fora recebe leitura e o convite para doar.
 *
 * Três regras que estão aqui, e não espalhadas:
 *
 *  1. SÓ FATO QUE O SITE JÁ AFIRMA. Cada número e cada orientação destas mensagens está, com a fonte, numa página do
 *     site institucional (os guias de /quando-ligar-192/, /kit-de-emergencia/ e /rcp-e-manobra-de-heimlich/, a
 *     matrícula, o cadastro de voluntário e a doação). Mudou lá, muda aqui. Nada de promessa de resultado, de número
 *     de pessoas atendidas nem de orientação médica que o guia não traga.
 *  2. UMA MENSAGEM, UM PEDIDO. Um botão por mensagem. Quem recebe quatro pedidos numa mensagem não atende nenhum.
 *  3. A REGIÃO VEM DA RESPOSTA OU, SEM ELA, DO DDD DO WHATSAPP (14/12/2026). Só 8 de 154 responderam à pergunta da
 *     primeira mensagem, e quem deixa o celular já diz o DDD: 21, 22 e 24 são do estado do Rio, qualquer outro é de
 *     fora (regiaoDoDdd). A resposta, quando existe, vale mais que o DDD. Quem tem a região pelo DDD não recebe a
 *     pergunta. Quem não tem nenhum dos dois recebe a versão de fora, com uma linha para quem é do Rio: mandar o
 *     curso presencial a quem mora no Acre ensina a pessoa a ignorar as próximas.
 *
 * Voluntário não recebe esta sequência (16/12/2026): ela leva a curso pago e a doação, e o voluntariado terá um fluxo
 * próprio. Quem é voluntário, e como se reconhece, está em lib/newsletter/voluntarios.ts; a rotina pula essas pessoas.
 *
 * Módulo puro: a rotina (app/api/newsletter/sequencia) só decide quem recebe o quê e envia. Conferido em
 * scripts/conferir-newsletter-sequencia.ts.
 */

const SITE = 'https://cruzvermelhariodejaneiro.org'

export type Regiao = 'rj' | 'fora'

/** Os DDDs do estado do Rio de Janeiro. */
const DDDS_DO_RIO = new Set(['21', '22', '24'])

/**
 * A região pelo DDD do WhatsApp que a pessoa deixou (14/12/2026). O número é gravado como 55 + DDD + 9 dígitos
 * (restrição newsletter_inscritos_whatsapp_formato); o DDD diz onde o celular foi habilitado, o que para esta lista
 * basta. Sem número, ou num formato que não é esse, devolve null: aí vale a pergunta da primeira mensagem.
 */
export function regiaoDoDdd(whatsapp: string | null | undefined): Regiao | null {
  const achado = /^55([1-9][1-9])9\d{8}$/.exec(String(whatsapp ?? '').replace(/\D/g, ''))
  if (!achado) return null
  return DDDS_DO_RIO.has(achado[1]) ? 'rj' : 'fora'
}

/** O dia de cada mensagem, contado da inscrição. A primeira não sai no dia seguinte: a pessoa acabou de receber uma. */
export const DIAS_DA_SEQUENCIA = [2, 5, 9, 14] as const
export const TOTAL_DE_PASSOS = DIAS_DA_SEQUENCIA.length

export type Mensagem = {
  /** 1 a 4. */
  passo: number
  assunto: string
  /** A linha que a caixa de entrada mostra ao lado do assunto. */
  chamada: string
  /** O rótulo pequeno acima do título. */
  olho: string
  titulo: string
  paragrafos: string[]
  /** Itens curtos, quando a mensagem tem uma lista. Cada um: o destaque e o resto da frase. */
  lista?: [string, string][]
  botao: { rotulo: string; url: string }
  /** A pergunta que vem logo antes do botão (só a primeira mensagem tem: a da região, ou a do guia do 192). */
  pergunta?: string
  /** Uma linha discreta depois do botão, com um link. */
  rodape?: { texto: string; rotulo: string; url: string }
}

/** O endereço com a origem marcada, para o Analytics separar o que cada mensagem trouxe. */
function comOrigem(caminho: string, passo: number): string {
  const [base, ancora] = caminho.split('#')
  const sep = base.includes('?') ? '&' : '?'
  return `${SITE}${base}${sep}utm_source=newsletter&utm_medium=email&utm_campaign=sequencia-${passo}${ancora ? `#${ancora}` : ''}`
}

/**
 * A mensagem de um passo. `urlDaRegiao` é a página da pergunta (só a primeira usa). `regiao` é a que a pessoa
 * respondeu ou, sem resposta, a do DDD (regiaoDoDdd); vazia é quem não tem nenhuma das duas. Passo fora de 1 a 4
 * devolve null.
 */
export function mensagemDaSequencia(passo: number, dados: { regiao: Regiao | null; urlDaRegiao: string }): Mensagem | null {
  const doRio = dados.regiao === 'rj'
  const semResposta = dados.regiao === null

  if (passo === 1) {
    const numeros = {
      passo,
      assunto: 'Três números para salvar no celular hoje',
      olho: 'Para começar',
      titulo: 'Três números para salvar no celular hoje',
      paragrafos: [
        'Na hora do susto, ninguém lembra de número. Salve estes três na agenda do celular agora, com o nome do serviço:',
      ],
      lista: [
        ['192, SAMU:', 'quando a vida de alguém está em risco agora. É gratuito e funciona 24 horas por dia.'],
        ['193, Bombeiros:', 'incêndio, salvamento e socorro.'],
        ['199, Defesa Civil:', 'risco de deslizamento, alagamento e outros desastres.'],
      ] as [string, string][],
    }
    const guiaDo192 = comOrigem('/quando-ligar-192/', passo)
    // A região já é sabida (pela resposta ou pelo DDD): nada de perguntar. O botão é o guia do 192.
    if (!semResposta) {
      return {
        ...numeros,
        chamada: '192, 193 e 199: para que serve cada um, e o que dizer quando ligar.',
        pergunta: 'Quer saber o que dizer a quem atende o 192?',
        botao: { rotulo: 'Ler o guia “Quando ligar 192”', url: guiaDo192 },
      }
    }
    return {
      ...numeros,
      chamada: '192, 193 e 199: para que serve cada um. E uma pergunta rápida para você.',
      pergunta: 'Uma pergunta rápida: você mora no estado do Rio de Janeiro? Assim mandamos só o que serve para você.',
      botao: { rotulo: 'Responder em um toque', url: dados.urlDaRegiao },
      rodape: { texto: 'Quer saber o que dizer a quem atende o 192?', rotulo: 'Leia o guia “Quando ligar 192”', url: guiaDo192 },
    }
  }

  if (passo === 2) {
    return {
      passo,
      assunto: 'Sua casa aguenta 3 dias sem luz e sem água?',
      chamada: 'Monte em três toques a lista do kit de emergência da sua família.',
      olho: 'Prepare a casa',
      titulo: 'Sua casa aguenta 3 dias sem luz e sem água?',
      paragrafos: [
        'Quando a chuva forte chega, não dá tempo de sair comprando. O kit de emergência é o que a família deixa pronto em casa para as primeiras 72 horas.',
        'O começo é simples:',
      ],
      lista: [
        ['Água:', 'no mínimo 2 litros por pessoa, por dia.'],
        ['Comida que não estraga:', 'para 3 dias, e um abridor de latas manual.'],
        ['Lanterna e pilhas:', 'vela aumenta o risco de incêndio.'],
        ['Remédios de uso contínuo e cópias dos documentos:', 'num saco plástico fechado.'],
      ],
      botao: { rotulo: 'Montar a lista da minha família', url: comOrigem('/kit-de-emergencia/#minha-lista', passo) },
    }
  }

  if (passo === 3) {
    if (doRio) {
      return {
        passo,
        assunto: 'Aprenda primeiros socorros com um instrutor, no Rio',
        chamada: 'Ler ajuda. Treinar com instrutor e manequim é outra coisa.',
        olho: 'Cursos presenciais',
        titulo: 'Aprenda primeiros socorros com um instrutor, no Rio',
        paragrafos: [
          'Ler um guia ajuda, mas não substitui um curso prático, com instrutor e manequim: é treinando que as mãos aprendem o que fazer.',
          'A Escola da Cruz Vermelha no Rio tem cursos presenciais, entre eles Primeiros Socorros Básico e Primeiros Socorros Lei Lucas, para quem convive com crianças. Os cursos são pagos, e as turmas e os valores atualizados estão na página da matrícula.',
        ],
        botao: { rotulo: 'Ver os cursos e as turmas', url: comOrigem('/matricula-cursos-presenciais/', passo) },
      }
    }
    return {
      passo,
      assunto: 'O que fazer se alguém engasgar na sua frente',
      chamada: 'Os passos do desengasgo em adulto, criança e bebê, num guia para ler em 5 minutos.',
      olho: 'Primeiros socorros',
      titulo: 'O que fazer se alguém engasgar na sua frente',
      paragrafos: [
        'Quando o coração para ou alguém engasga de verdade, quem está por perto tem poucos minutos.',
        'O nosso guia mostra os passos da massagem cardíaca só com as mãos e do desengasgo em adulto, criança e bebê, com um cartaz para imprimir. Ele não substitui um curso prático, com instrutor e manequim, mas é um bom começo.',
      ],
      botao: { rotulo: 'Ler o guia', url: comOrigem('/rcp-e-manobra-de-heimlich/', passo) },
      rodape: semResposta
        ? { texto: 'Mora no estado do Rio?', rotulo: 'Veja os cursos presenciais da Cruz Vermelha', url: comOrigem('/matricula-cursos-presenciais/', passo) }
        : { texto: 'Procurando um curso na sua cidade?', rotulo: 'Veja o que um bom curso deve ensinar', url: comOrigem('/curso-de-primeiros-socorros/', passo) },
    }
  }

  if (passo === 4) {
    if (doRio) {
      return {
        passo,
        assunto: 'Dois jeitos de ajudar a Cruz Vermelha no Rio',
        chamada: 'Com o seu tempo ou com uma doação. Os dois fazem diferença.',
        olho: 'Faça parte',
        titulo: 'Dois jeitos de ajudar a Cruz Vermelha no Rio',
        paragrafos: [
          'A filial do Rio vive do trabalho dos voluntários e do apoio de quem acredita nele.',
          'Quem mora na cidade do Rio de Janeiro pode se cadastrar como voluntário: a formação pede idas à sede, no Centro do Rio. O cadastro é pelo site.',
        ],
        botao: { rotulo: 'Quero ser voluntário', url: comOrigem('/voluntariado/cadastro/', passo) },
        rodape: { texto: 'Sem tempo agora?', rotulo: 'Uma doação a partir de R$ 5 também ajuda', url: comOrigem('/doe/', passo) },
      }
    }
    return {
      passo,
      assunto: 'Estes guias são gratuitos. Veja como mantê-los assim',
      chamada: 'Uma doação a partir de R$ 5, por PIX ou cartão.',
      olho: 'Faça parte',
      titulo: 'Estes guias são gratuitos. Ajude a mantê-los assim',
      paragrafos: [
        'Os guias que você recebeu são gratuitos e continuam assim. Quem mantém esse trabalho é a filial do Rio de Janeiro, com voluntários e com o apoio de quem doa.',
        'Se eles foram úteis para você, uma doação a partir de R$ 5, por PIX ou cartão, ajuda a manter a formação de voluntários e as orientações que chegam a outras famílias.',
      ],
      botao: { rotulo: 'Doar agora', url: comOrigem('/doe/', passo) },
      rodape: semResposta
        ? { texto: 'Mora na cidade do Rio?', rotulo: 'Conheça o voluntariado', url: comOrigem('/voluntariado/cadastro/', passo) }
        : undefined,
    }
  }

  return null
}

/**
 * O próximo passo que já venceu para um inscrito, ou null se ainda não é dia ou se a sequência acabou. Um passo por
 * rodada, mesmo que dois já tenham vencido (a rotina ficou parada, ou a sequência foi religada): quem recebe duas
 * mensagens no mesmo minuto sai da lista.
 */
export function passoVencido(dados: { inicio: string | Date; passo: number; agora?: Date }): number | null {
  const proximo = dados.passo + 1
  if (!Number.isInteger(dados.passo) || proximo < 1 || proximo > TOTAL_DE_PASSOS) return null
  const inicio = new Date(dados.inicio).getTime()
  if (Number.isNaN(inicio)) return null
  const venceEm = inicio + DIAS_DA_SEQUENCIA[proximo - 1] * 86_400_000
  return (dados.agora ?? new Date()).getTime() >= venceEm ? proximo : null
}

/**
 * A hora em que a rotina diária roda, em UTC (vercel.json, "40 13 * * *": 10h40 no Rio). Mudou lá, muda aqui: a lista
 * de inscritos usa isto para dizer o dia em que a próxima mensagem sai de verdade, e não o dia em que ela venceu.
 */
export const ROTINA_UTC = { hora: 13, minuto: 40 } as const

/** A primeira rodada da rotina a partir de um instante. */
export function rodadaSeguinte(instante: number): number {
  const d = new Date(instante)
  let rodada = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), ROTINA_UTC.hora, ROTINA_UTC.minuto)
  if (rodada < instante) rodada += 86_400_000
  return rodada
}

/** A linha de newsletter_sequencia que a tela de inscritos lê, e a região pelo DDD do WhatsApp da pessoa. */
export type NoFunil = { inicio: string; passo: number; enviado_em: string | null; regiao: Regiao | null; regiaoPeloDdd?: Regiao | null }

export type EtapaNoFunil = {
  /** fora: não entrou na sequência (ou é voluntário e nada saiu). fila: entrou, nada saiu ainda. andamento: recebeu parte. concluiu: recebeu as 4. parada: não recebe mais (saiu da lista, endereço inválido ou é voluntário). */
  tipo: 'fora' | 'fila' | 'andamento' | 'concluiu' | 'parada'
  /** Quantas mensagens já saíram (0 a 4). */
  recebidas: number
  /** O texto curto da etapa: "Recebeu 2 de 4". */
  rotulo: string
  /** A linha de baixo: o que vem a seguir, ou por que parou. Vazia quando não há o que dizer. */
  detalhe: string
  /** Quando sai a próxima, se vai sair (ISO): a rodada da rotina em que ela vence. */
  proximaEm: string | null
  /** De onde a pessoa é, em palavras: o que respondeu na primeira mensagem ou, sem resposta, o DDD. Vazio enquanto a pergunta não chegou a ela. */
  regiao: string
}

/**
 * Em que parte da sequência de boas-vindas um inscrito está, para a lista de inscritos (30/11/2026). Módulo puro,
 * conferido em scripts/conferir-newsletter-sequencia.ts. `ligada` é a chave da sequência na Configuração: desligada,
 * a próxima mensagem não sai, e a tela diz isso em vez de prometer uma data.
 */
export function etapaNoFunil(dados: {
  funil: NoFunil | null
  estado: string
  ligada: boolean
  /** A inscrição é anterior ao dia em que a sequência foi ligada (ou ela nunca foi). */
  entrouAntes: boolean
  /** É voluntário (lib/newsletter/voluntarios.ts, 16/12/2026): a rotina não manda a sequência, que leva à venda. */
  voluntario?: boolean
}): EtapaNoFunil {
  const { funil, estado, ligada } = dados
  const ddd = funil?.regiaoPeloDdd ?? null
  const regiao = funil?.regiao === 'rj' ? 'Mora no estado do Rio' : funil?.regiao === 'fora' ? 'Mora fora do estado do Rio'
    : ddd === 'rj' ? 'DDD do estado do Rio' : ddd === 'fora' ? 'DDD de fora do estado do Rio' : ''
  const recebidas = funil ? Math.max(0, Math.min(TOTAL_DE_PASSOS, Math.trunc(Number(funil.passo) || 0))) : 0
  // Sem linha, ou com a linha que a página da pergunta cria para quem respondeu sem estar na sequência (passo 4,
  // nenhum envio): a pessoa não recebe as mensagens automáticas.
  if (!funil || (recebidas >= TOTAL_DE_PASSOS && !funil.enviado_em)) {
    const detalhe = dados.voluntario ? 'Voluntário: terá um fluxo próprio'
      : dados.entrouAntes ? 'Entrou antes de a sequência ser ligada' : 'Não recebe as mensagens automáticas'
    return { tipo: 'fora', recebidas: 0, rotulo: 'Fora da sequência', detalhe, proximaEm: null, regiao }
  }
  const regiaoDita = recebidas >= 1 && !regiao ? 'Não respondeu onde mora' : regiao
  if (recebidas >= TOTAL_DE_PASSOS) {
    return { tipo: 'concluiu', recebidas, rotulo: `Concluiu: ${TOTAL_DE_PASSOS} de ${TOTAL_DE_PASSOS}`, detalhe: '', proximaEm: null, regiao: regiaoDita }
  }
  // Voluntário que ainda não recebeu nada não está na fila: está fora. Quem já recebeu parte parou ali.
  if (dados.voluntario) {
    if (recebidas === 0) return { tipo: 'fora', recebidas: 0, rotulo: 'Fora da sequência', detalhe: 'Voluntário: terá um fluxo próprio', proximaEm: null, regiao }
    return { tipo: 'parada', recebidas, rotulo: `Recebeu ${recebidas} de ${TOTAL_DE_PASSOS}`, detalhe: 'Parada: voluntário, terá um fluxo próprio', proximaEm: null, regiao: regiaoDita }
  }
  const rotulo = recebidas === 0 ? 'Na fila' : `Recebeu ${recebidas} de ${TOTAL_DE_PASSOS}`
  if (estado !== 'confirmado') {
    const porque = estado === 'pendente' ? 'Parada até confirmar o e-mail' : estado === 'descadastrado' ? 'Parada: saiu da lista' : 'Parada: endereço inválido'
    // Quem só falta confirmar volta a andar quando confirmar; quem saiu ou teve o endereço devolvido, não.
    return { tipo: estado === 'pendente' ? (recebidas === 0 ? 'fila' : 'andamento') : 'parada', recebidas, rotulo, detalhe: porque, proximaEm: null, regiao: regiaoDita }
  }
  if (!ligada) {
    return { tipo: recebidas === 0 ? 'fila' : 'andamento', recebidas, rotulo, detalhe: 'Sequência desligada', proximaEm: null, regiao: regiaoDita }
  }
  const inicio = new Date(funil.inicio).getTime()
  const proximaEm = Number.isNaN(inicio) ? null : new Date(rodadaSeguinte(inicio + DIAS_DA_SEQUENCIA[recebidas] * 86_400_000)).toISOString()
  return { tipo: recebidas === 0 ? 'fila' : 'andamento', recebidas, rotulo, detalhe: `${recebidas + 1}ª mensagem`, proximaEm, regiao: regiaoDita }
}
