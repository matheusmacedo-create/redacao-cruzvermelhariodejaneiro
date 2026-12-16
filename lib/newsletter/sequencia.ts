/**
 * A sequência de boas-vindas da newsletter (29/11/2026; refeita em 16/12/2026, com a copy aprovada no funil de venda).
 *
 * Quem deixa o e-mail no site recebe na hora as boas-vindas ou o material que pediu. A boas-vindas já entrega os
 * números de emergência e o WhatsApp da newsletter, e convida a doar (lib/newsletter/modelo.ts). Esta sequência é o
 * que vem depois: dez e-mails em pouco mais de três semanas, oito que só dão (um guia ou uma história da Cruz
 * Vermelha) e dois pedidos de doação, o mais fácil primeiro.
 *
 *   dia  2  o engasgo           dia 14  o plano familiar
 *   dia  4  o kit de emergência dia 16  1908: a Cruz Vermelha Brasileira nasceu aqui
 *   dia  7  o emblema           dia 18  como saber se é mesmo a Cruz Vermelha
 *   dia  9  a queimadura        dia 21  por que a Cruz Vermelha não apoia candidato
 *   dia 11  PEDIDO: R$ 5 no PIX dia 23  PEDIDO: as respostas de quem vai doar pela primeira vez
 *
 * Quatro regras que estão aqui, e não espalhadas:
 *
 *  1. SÓ FATO QUE O SITE JÁ AFIRMA. Cada número e cada orientação destas mensagens está, com a fonte, na página que o
 *     botão abre (os guias, /emblema/, /historia/, /canais-oficiais/, /principios-fundamentais/ e /doe/). Mudou lá,
 *     muda aqui. Nada de promessa de resultado, de número de pessoas atendidas nem de orientação médica que o guia
 *     não traga.
 *  2. UMA MENSAGEM, UM PEDIDO. Um botão por mensagem.
 *  3. A MESMA MENSAGEM PARA TODOS. A região (a resposta da pergunta antiga, ou o DDD) não escolhe mais a versão: os
 *     cursos presenciais e o voluntariado saíram da sequência, e o que sobrou serve a quem mora em qualquer lugar.
 *  4. NO MÁXIMO 3 E-MAILS DA SEQUÊNCIA POR SEMANA. Os dias acima já respeitam isso. Quem está atrasado (a rotina
 *     ficou parada, ou veio da sequência antiga) recebe uma por rodada e com o mesmo intervalo entre uma e outra que
 *     a tabela dá: nunca três seguidas em três dias.
 *
 * OS PASSOS. A linha de newsletter_sequencia guarda a última mensagem enviada em `passo`. A sequência antiga usava 1
 * a 4; a nova usa 11 a 20 (o banco aceita de 0 a 20), para as duas nunca se confundirem. Quem estava no meio da
 * antiga continua na nova sem receber de novo o que já leu (ponte): quem já recebeu o kit pula o kit, e quem já
 * recebeu as quatro segue do emblema em diante. Zero é quem entrou e ainda não recebeu nada. Passo maior que zero sem
 * envio é a linha que a página da pergunta antiga cria só para guardar a resposta: essa pessoa não está na sequência.
 *
 * Voluntário não recebe esta sequência (16/12/2026), como não recebe nada da newsletter: o voluntariado terá um fluxo
 * próprio. Quem é voluntário, e como se reconhece, está em lib/newsletter/voluntarios.ts; a rotina pula essas pessoas.
 *
 * Módulo puro: a rotina (app/api/newsletter/sequencia) só decide quem recebe o quê e envia. Conferido em
 * scripts/conferir-newsletter-sequencia.ts.
 */

const SITE = 'https://cruzvermelhariodejaneiro.org'
const DIA = 86_400_000
/**
 * A folga do intervalo entre duas mensagens. A rotina roda uma vez por dia, sempre na mesma hora, e o envio é marcado
 * alguns segundos depois do começo da rodada: sem a folga, a rodada de dois dias depois chegaria segundos antes do
 * intervalo e a mensagem escorregaria um dia.
 */
const FOLGA = 3_600_000

export type Regiao = 'rj' | 'fora'

/** Os DDDs do estado do Rio de Janeiro. */
const DDDS_DO_RIO = new Set(['21', '22', '24'])

/**
 * A região pelo DDD do WhatsApp que a pessoa deixou (14/12/2026). O número é gravado como 55 + DDD + 9 dígitos
 * (restrição newsletter_inscritos_whatsapp_formato); o DDD diz onde o celular foi habilitado, o que para esta lista
 * basta. Sem número, ou num formato que não é esse, devolve null. Desde 16/12/2026 ela não escolhe mais a mensagem:
 * só aparece na lista de inscritos.
 */
export function regiaoDoDdd(whatsapp: string | null | undefined): Regiao | null {
  const achado = /^55([1-9][1-9])9\d{8}$/.exec(String(whatsapp ?? '').replace(/\D/g, ''))
  if (!achado) return null
  return DDDS_DO_RIO.has(achado[1]) ? 'rj' : 'fora'
}

/** O dia de cada mensagem, contado da inscrição. A primeira não sai no dia seguinte: a pessoa acabou de receber uma. */
export const DIAS_DA_SEQUENCIA = [2, 4, 7, 9, 11, 14, 16, 18, 21, 23] as const
export const TOTAL_DE_PASSOS = DIAS_DA_SEQUENCIA.length
/** O passo gravado depois da primeira mensagem, e depois da última. */
export const PRIMEIRO_PASSO = 11
export const ULTIMO_PASSO = PRIMEIRO_PASSO + TOTAL_DE_PASSOS - 1

export type Mensagem = {
  /** 11 a 20. */
  passo: number
  assunto: string
  /** A linha que a caixa de entrada mostra ao lado do assunto. */
  chamada: string
  /** O rótulo pequeno acima do título. */
  olho: string
  titulo: string
  paragrafos: string[]
  /** Itens curtos, quando a mensagem tem uma lista. Cada um: o destaque e o resto da frase (que pode ser vazio). */
  lista?: [string, string][]
  /** Parágrafos que vêm depois da lista. */
  depois?: string[]
  botao: { rotulo: string; url: string }
  /** É um dos dois pedidos de doação (a tela marca, e a conta de pedidos por conteúdo usa). */
  pedido?: boolean
}

/** O endereço com a origem marcada, para o Analytics separar o que cada mensagem trouxe. */
function comOrigem(caminho: string, passo: number): string {
  const [base, ancora] = caminho.split('#')
  const sep = base.includes('?') ? '&' : '?'
  return `${SITE}${base}${sep}utm_source=newsletter&utm_medium=email&utm_campaign=sequencia-${passo}${ancora ? `#${ancora}` : ''}`
}

/** A mensagem de um passo, de 11 a 20. Qualquer outro devolve null. */
export function mensagemDaSequencia(passo: number): Mensagem | null {
  switch (passo) {
    case 11: return {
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
    }

    case 12: return {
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

    case 13: return {
      passo,
      assunto: 'Por que a cruz vermelha não é símbolo de hospital',
      chamada: 'Ela é um sinal de proteção previsto em tratados, e não pode ser usada por qualquer um.',
      olho: 'Conheça a Cruz Vermelha',
      titulo: 'A cruz vermelha não é símbolo de hospital',
      paragrafos: [
        'Muita gente vê uma cruz vermelha na fachada de uma clínica ou numa caixa de primeiros socorros e acha que ela quer dizer "saúde". Não quer.',
        'A cruz vermelha sobre fundo branco é um sinal de proteção. Foi adotada em 1863 e é protegida pelas Convenções de Genebra desde 1864. Em guerras, ela marca pessoas, veículos e prédios que não podem ser atacados, como os serviços de saúde.',
        'No Brasil, o uso é reservado por lei: podem usá-la os serviços de saúde das Forças Armadas, a Cruz Vermelha Brasileira e poucos outros casos previstos na Convenção. Hospitais, farmácias e caixas de primeiros socorros têm os seus próprios sinais.',
        'O guia mostra cada um deles e como avisar a filial se você vir o emblema usado sem direito.',
      ],
      botao: { rotulo: 'Conhecer os emblemas', url: comOrigem('/emblema/', passo) },
    }

    case 14: return {
      passo,
      assunto: 'Queimadura: o que fazer nos primeiros minutos',
      chamada: 'Água corrente fria, nada de gelo nem de pasta de dente. E um cartaz para a cozinha.',
      olho: 'Primeiros socorros',
      titulo: 'Queimou? Água corrente fria, e nada de gelo',
      paragrafos: [
        'Na queimadura de fogo, de líquido quente ou de panela, o primeiro passo é afastar a pessoa do que queimou. Depois, ponha a parte queimada debaixo de água corrente fria, com jato suave. Nunca use gelo nem água gelada.',
        'O que não fazer:',
      ],
      lista: [
        ['Não passe nada:', 'nem pasta de dente, nem manteiga, nem pó de café.'],
        ['Não fure as bolhas.', ''],
      ],
      depois: [
        'Queimadura grande ou funda, no rosto, nas mãos, nos pés ou nas partes íntimas, em criança pequena ou pessoa idosa, ou causada por eletricidade ou produto químico, precisa de atendimento. Em emergência, ligue 192 ou 193.',
        'O guia segue as orientações do Ministério da Saúde e traz um cartaz gratuito para imprimir e deixar na cozinha.',
      ],
      botao: { rotulo: 'Ler o guia', url: comOrigem('/queimaduras/', passo) },
    }

    // O primeiro pedido: o mais fácil (uma vez, R$ 5, PIX), depois de quatro mensagens que só deram. "Guias de
    // primeiros socorros e de prevenção", e não a lista deles: quem veio da sequência antiga não recebeu todos.
    case 15: return {
      passo,
      pedido: true,
      assunto: 'Os guias são gratuitos. Com R$ 5, você ajuda a manter assim',
      chamada: 'Uma doação de uma vez, pelo PIX, leva um minuto.',
      olho: 'Faça parte',
      titulo: 'Você pode ser uma das pessoas que mantêm estes guias',
      paragrafos: [
        'Nas últimas semanas, você recebeu por aqui guias de primeiros socorros e de prevenção. Eles são gratuitos e vão continuar assim.',
        'Eles existem graças a voluntários e a quem doa.',
        'Com R$ 5 pelo PIX, você já faz parte. A página gera o código na hora, e a confirmação aparece sozinha. O comprovante chega no seu e-mail.',
        'Doe só pela página oficial, cruzvermelhariodejaneiro.org/doe.',
      ],
      botao: { rotulo: 'Doar pelo PIX', url: comOrigem('/doe/', passo) },
    }

    case 16: return {
      passo,
      assunto: 'O plano da sua família numa folha',
      chamada: 'Onde se encontrar, para quem ligar e por onde sair, combinado antes da chuva forte.',
      olho: 'Prepare a casa',
      titulo: 'O que combinar em família antes da chuva forte',
      paragrafos: [
        'Na chuva forte, a família pode estar separada e o telefone pode falhar. Na hora, não dá tempo de combinar nada.',
        'O plano familiar de emergência é uma conversa com as decisões anotadas no papel. Entre elas:',
      ],
      lista: [
        ['Dois pontos de encontro:', 'um logo fora de casa e outro fora do bairro.'],
        ['Um contato de fora da cidade:', 'quando as linhas daqui ficam congestionadas, pode ser mais fácil falar com quem está longe.'],
        ['Quem busca as crianças:', 'a emergência pode acontecer no horário da escola.'],
        ['Quem ajuda quem:', 'idosos, pessoas com deficiência e acamados podem precisar de ajuda para sair.'],
      ],
      depois: ['O guia traz os oito combinados e uma ficha gratuita para imprimir e preencher em família.'],
      botao: { rotulo: 'Ler o guia e baixar a ficha', url: comOrigem('/plano-familiar-de-emergencia/', passo) },
    }

    // A história no lugar da página de ações, que em 16/12 ainda só dizia "estamos reunindo aqui o registro". Oswaldo
    // Cruz foi aclamado presidente da diretoria provisória e recusou o cargo em 1908 (/historia/): o texto diz só isso.
    case 17: return {
      passo,
      assunto: 'A Cruz Vermelha Brasileira nasceu aqui, em 1908',
      chamada: 'Oswaldo Cruz foi aclamado presidente da primeira diretoria. E o Palácio da Cruz Vermelha segue no Centro do Rio.',
      olho: 'Conheça a Cruz Vermelha',
      titulo: 'A Cruz Vermelha Brasileira nasceu aqui, em 1908',
      paragrafos: [
        'A Cruz Vermelha Brasileira nasceu no Rio de Janeiro. A fundação oficial é de 5 de dezembro de 1908, quando os estatutos foram aprovados numa reunião no salão da Sociedade de Geografia do Rio de Janeiro. Em dezembro de 1907, a diretoria provisória tinha aclamado presidente o sanitarista Oswaldo Cruz.',
        'Foi aqui que começaram os primeiros cursos de enfermagem da instituição, em 1914. E foi aqui que se construiu, entre 1919 e 1923, o Palácio da Cruz Vermelha, no Centro do Rio, onde a filial do estado tem sede.',
        'Hoje a filial capacita pessoas em primeiros socorros, faz educação preventiva e forma os próprios voluntários. Também organiza campanhas como a do Agasalho, que arrecada agasalhos, cobertores e calçados para famílias em situação de vulnerabilidade durante o frio.',
      ],
      botao: { rotulo: 'Conhecer a história', url: comOrigem('/historia/', passo) },
    }

    // Antes do segundo pedido, a confiança: como reconhecer a filial. Depende da página de canais oficiais listar o
    // WhatsApp e o remetente da newsletter; sem isso, a página manda desconfiar da própria newsletter.
    case 18: return {
      passo,
      assunto: 'Como saber se é mesmo a Cruz Vermelha',
      chamada: 'A lista dos canais oficiais da filial, para você não cair em golpe.',
      olho: 'Proteja-se',
      titulo: 'Como saber se é mesmo a Cruz Vermelha',
      paragrafos: [
        'Há quem use o nome de organizações conhecidas para pedir dinheiro ou dados. Para você saber quando é mesmo a Cruz Vermelha Brasileira Rio de Janeiro, a filial publica a lista dos seus canais oficiais: o site, os contatos e o endereço.',
        'Se alguém falar em nome da filial por outro canal, ou pedir dinheiro, dados ou pagamento fora dessa lista, desconfie e confirme por um dos canais dela.',
        'Três coisas para guardar:',
      ],
      lista: [
        ['Doação:', 'só pela página oficial, cruzvermelhariodejaneiro.org/doe.'],
        ['CNPJ da filial:', '08.560.973/0001-97.'],
        ['A lista não muda escondida:', 'cada versão fica registrada numa trilha pública, com um código para conferir.'],
      ],
      botao: { rotulo: 'Ver os canais oficiais', url: comOrigem('/canais-oficiais/', passo) },
    }

    case 19: return {
      passo,
      assunto: 'Por que a Cruz Vermelha não apoia candidato',
      chamada: 'A neutralidade é um dos 7 princípios que a Cruz Vermelha segue no mundo inteiro.',
      olho: 'Conheça a Cruz Vermelha',
      titulo: 'Por que a Cruz Vermelha não apoia candidato',
      paragrafos: [
        'A filial não apoia candidatos nem partidos. É uma regra que vale para a Cruz Vermelha no mundo inteiro: a neutralidade, um dos seus sete princípios.',
        'A Cruz Vermelha Brasileira é uma das 191 Sociedades Nacionais da Cruz Vermelha e do Crescente Vermelho, no máximo uma por país. Todas seguem os mesmos sete princípios, proclamados em Viena em 1965:',
      ],
      lista: [
        ['Humanidade:', 'evitar e aliviar o sofrimento, e proteger a vida e a saúde.'],
        ['Imparcialidade:', 'ajudar sem discriminar. Os casos mais urgentes vêm primeiro.'],
        ['Neutralidade:', 'não tomar partido em guerras nem em disputas políticas, religiosas ou ideológicas.'],
        ['Independência:', 'ajudar o poder público sem deixar de seguir os princípios.'],
        ['Voluntariado:', 'ajudar por vontade de ajudar, sem buscar lucro.'],
        ['Unidade:', 'uma só Sociedade Nacional em cada país, aberta a todos.'],
        ['Universalidade:', 'uma só rede no mundo, em que as Sociedades Nacionais se ajudam.'],
      ],
      depois: ['Não tomar partido é o que mantém a confiança de todos, e é o que deixa a ajuda chegar a quem precisa.'],
      botao: { rotulo: 'Ler os 7 princípios', url: comOrigem('/principios-fundamentais/', passo) },
    }

    // O segundo pedido: as respostas de quem vai doar pela primeira vez. Tudo vem das perguntas da página /doe/.
    case 20: return {
      passo,
      pedido: true,
      assunto: 'É seguro doar pelo site? E sem o meu nome aparecer?',
      chamada: 'Quem processa o PIX, o que chega no seu e-mail e como doar sem aparecer.',
      olho: 'Antes de decidir',
      titulo: 'Doar pelo site, com segurança',
      paragrafos: ['As dúvidas mais comuns de quem vai doar pela primeira vez:'],
      lista: [
        ['Onde:', 'na página oficial da filial, com conexão criptografada.'],
        ['PIX:', 'processado pela Donaty, que gera o código e confirma o pagamento para a filial. Se fechar a página antes de pagar, o código vai para o seu e-mail e vale por 24 horas.'],
        ['Comprovante:', 'chega no seu e-mail, com o valor, a data, o número de protocolo e o CNPJ da filial.'],
        ['Sem aparecer:', 'marque "Quero doar anonimamente", e o seu nome não aparece em agradecimentos públicos nem em listas de doadores.'],
      ],
      botao: { rotulo: 'Doar uma vez', url: comOrigem('/doe/', passo) },
    }

    default: return null
  }
}

/**
 * Da última mensagem gravada para a próxima: qual mensagem mandar e qual passo gravar depois dela. Na sequência nova
 * os dois são o mesmo; a diferença existe só para quem vem da antiga. Null: a pessoa não recebe mais nada daqui.
 *
 *   0                 → a 11 (o engasgo)
 *   antiga 1 (192)    → a 11
 *   antiga 2 (o kit)  → a 11, e grava 12: o kit ela já leu
 *   antiga 3 ou 4     → a 13 (o emblema): já leu o kit, e o engasgo ou o convite dos cursos
 *   11 a 19           → a seguinte
 *   20                → acabou
 *   maior que 0 sem envio → a linha só guarda a resposta da pergunta antiga: fora
 */
export function ponte(passo: number, enviado: boolean): { enviar: number; gravar: number } | null {
  if (!Number.isInteger(passo) || passo < 0 || passo >= ULTIMO_PASSO) return null
  if (passo === 0) return { enviar: PRIMEIRO_PASSO, gravar: PRIMEIRO_PASSO }
  if (!enviado) return null
  if (passo >= PRIMEIRO_PASSO) return { enviar: passo + 1, gravar: passo + 1 }
  if (passo === 1) return { enviar: 11, gravar: 11 }
  if (passo === 2) return { enviar: 11, gravar: 12 }
  if (passo <= 4) return { enviar: 13, gravar: 13 }
  return null
}

/**
 * A próxima mensagem de um inscrito e quando ela vence: no dia da tabela, contado da inscrição, e nunca antes do
 * intervalo que a tabela dá entre ela e a anterior, contado do último envio. Assim quem está em dia recebe nos dias
 * da tabela, e quem está atrasado recebe no mesmo ritmo, sem rajada. Null: não há próxima.
 */
export function proximaMensagem(dados: { inicio: string | Date; passo: number; enviadoEm?: string | Date | null }): { passo: number; gravar: number; venceEm: number } | null {
  const p = ponte(dados.passo, Boolean(dados.enviadoEm))
  if (!p) return null
  const inicio = new Date(dados.inicio).getTime()
  if (Number.isNaN(inicio)) return null
  const i = p.enviar - PRIMEIRO_PASSO
  let venceEm = inicio + DIAS_DA_SEQUENCIA[i] * DIA
  const enviado = dados.enviadoEm ? new Date(dados.enviadoEm).getTime() : NaN
  if (!Number.isNaN(enviado)) {
    const intervalo = i === 0 ? DIAS_DA_SEQUENCIA[0] : DIAS_DA_SEQUENCIA[i] - DIAS_DA_SEQUENCIA[i - 1]
    venceEm = Math.max(venceEm, enviado + intervalo * DIA - FOLGA)
  }
  return { passo: p.enviar, gravar: p.gravar, venceEm }
}

/**
 * A mensagem que já venceu para um inscrito, e o passo a gravar depois dela, ou null se ainda não é dia ou se a
 * sequência acabou. Uma por rodada, mesmo que duas já tenham vencido: quem recebe duas mensagens no mesmo minuto sai
 * da lista.
 */
export function passoVencido(dados: { inicio: string | Date; passo: number; enviadoEm?: string | Date | null; agora?: Date }): { passo: number; gravar: number } | null {
  const proxima = proximaMensagem(dados)
  if (!proxima) return null
  return (dados.agora ?? new Date()).getTime() >= proxima.venceEm ? { passo: proxima.passo, gravar: proxima.gravar } : null
}

/** A pessoa ainda tem mensagem da sequência por receber (a linha pode estar parada por outro motivo: estado, voluntário). */
export function aindaNaSequencia(passo: number, enviadoEm: string | null): boolean {
  return ponte(passo, Boolean(enviadoEm)) !== null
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
  if (rodada < instante) rodada += DIA
  return rodada
}

/** A linha de newsletter_sequencia que a tela de inscritos lê, e a região pelo DDD do WhatsApp da pessoa. */
export type NoFunil = { inicio: string; passo: number; enviado_em: string | null; regiao: Regiao | null; regiaoPeloDdd?: Regiao | null }

export type EtapaNoFunil = {
  /** fora: não entrou na sequência (ou é voluntário e nada saiu). fila: entrou, nada saiu ainda. andamento: recebeu parte. concluiu: recebeu as 10. parada: não recebe mais (saiu da lista, endereço inválido ou é voluntário). */
  tipo: 'fora' | 'fila' | 'andamento' | 'concluiu' | 'parada'
  /** Quantas mensagens da sequência nova ficaram para trás (0 a 10). Quem veio da antiga conta o que pulou. */
  recebidas: number
  /** O texto curto da etapa: "Recebeu 2 de 10". */
  rotulo: string
  /** A linha de baixo: o que vem a seguir, ou por que parou. Vazia quando não há o que dizer. */
  detalhe: string
  /** Quando sai a próxima, se vai sair (ISO): a rodada da rotina em que ela vence. */
  proximaEm: string | null
  /** De onde a pessoa é, em palavras: o que respondeu à pergunta antiga ou, sem resposta, o DDD. Vazio se não se sabe. */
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
  const passo = funil ? Math.trunc(Number(funil.passo) || 0) : 0
  const concluiu = Boolean(funil?.enviado_em) && passo >= ULTIMO_PASSO
  const p = funil ? ponte(passo, Boolean(funil.enviado_em)) : null
  // Sem linha, ou com a linha que a página da pergunta antiga cria só para guardar a resposta (passo sem envio): a
  // pessoa não recebe as mensagens automáticas.
  if (!funil || (!concluiu && !p)) {
    const detalhe = dados.voluntario ? 'Voluntário: terá um fluxo próprio'
      : dados.entrouAntes ? 'Entrou antes de a sequência ser ligada' : 'Não recebe as mensagens automáticas'
    return { tipo: 'fora', recebidas: 0, rotulo: 'Fora da sequência', detalhe, proximaEm: null, regiao }
  }
  if (concluiu || !p) {
    return { tipo: 'concluiu', recebidas: TOTAL_DE_PASSOS, rotulo: `Concluiu: ${TOTAL_DE_PASSOS} de ${TOTAL_DE_PASSOS}`, detalhe: '', proximaEm: null, regiao }
  }
  const recebidas = p.enviar - PRIMEIRO_PASSO
  const daAntiga = passo > 0 && passo < PRIMEIRO_PASSO
  // Voluntário que ainda não recebeu nada não está na fila: está fora. Quem já recebeu parte parou ali.
  if (dados.voluntario) {
    if (passo === 0) return { tipo: 'fora', recebidas: 0, rotulo: 'Fora da sequência', detalhe: 'Voluntário: terá um fluxo próprio', proximaEm: null, regiao }
    return { tipo: 'parada', recebidas, rotulo: daAntiga ? 'Da sequência antiga' : `Recebeu ${recebidas} de ${TOTAL_DE_PASSOS}`, detalhe: 'Parada: voluntário, terá um fluxo próprio', proximaEm: null, regiao }
  }
  const rotulo = passo === 0 ? 'Na fila' : daAntiga ? 'Da sequência antiga' : `Recebeu ${recebidas} de ${TOTAL_DE_PASSOS}`
  const tipo = passo === 0 ? 'fila' : 'andamento'
  if (estado !== 'confirmado') {
    const porque = estado === 'pendente' ? 'Parada até confirmar o e-mail' : estado === 'descadastrado' ? 'Parada: saiu da lista' : 'Parada: endereço inválido'
    // Quem só falta confirmar volta a andar quando confirmar; quem saiu ou teve o endereço devolvido, não.
    return { tipo: estado === 'pendente' ? tipo : 'parada', recebidas, rotulo, detalhe: porque, proximaEm: null, regiao }
  }
  const detalhe = `${recebidas + 1}ª de ${TOTAL_DE_PASSOS}`
  if (!ligada) return { tipo, recebidas, rotulo, detalhe: 'Sequência desligada', proximaEm: null, regiao }
  const proxima = proximaMensagem({ inicio: funil.inicio, passo, enviadoEm: funil.enviado_em })
  const proximaEm = proxima ? new Date(rodadaSeguinte(proxima.venceEm)).toISOString() : null
  return { tipo, recebidas, rotulo, detalhe, proximaEm, regiao }
}
