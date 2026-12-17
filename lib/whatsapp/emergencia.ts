import { normalizar } from './regras'

/**
 * A regra de emergência do WhatsApp do Palácio (ARQUITETURA §8.5, 16/12/2026). Quem escreve ao número pedindo
 * socorro (alguém desmaiou, não respira, se engasgou, um incêndio, um acidente agora) ou dizendo que quer tirar a
 * própria vida recebe, ANTES de qualquer bot ou modelo, os telefones que resolvem: 192, 193 e 190, ou o CVV (188).
 * Este número não é acompanhado o tempo todo e não chama socorro, e a pessoa precisa saber disso na hora.
 *
 * Só texto e a transcrição do áudio (a legenda da foto da coleta, não: "acidente de 1998" é a história da foto). Os
 * padrões são estreitos de propósito, porque a equipe escreve sobre primeiros socorros o dia inteiro:
 *  - "socorro" sozinho não basta: é nome ("Maria do Socorro", que o autocadastro pede) e é assunto ("primeiros
 *    socorros"). Vale a mensagem que é só "socorro", ou com pedido de ajuda junto ("socorro, me ajuda");
 *  - "emergência" vale em mensagem curta ou com urgência ("é emergência, rápido"), tirando antes as expressões
 *    fixas ("curso de emergência", "contato de emergência", "saída de emergência");
 *  - os relatos (desmaiou, parou de respirar, engasgado, convulsão, sangrando, afogado, incêndio, tiro) valem,
 *    menos quando a mensagem é sobre produzir conteúdo (matéria, post, legenda, "campanha do…", "simulado de…");
 *  - o risco de suicídio, em primeira pessoa, vale sempre: um aviso a mais custa pouco; um a menos, não.
 *
 * Puro: quem decide se manda (uma vez a cada JANELA_DA_EMERGENCIA_MIN por número) é o bot (bot.ts).
 */

export type Emergencia = 'socorro' | 'vida'

/** O mesmo número não recebe o aviso de novo antes disso (a pessoa pode escrever várias vezes, nervosa). */
export const JANELA_DA_EMERGENCIA_MIN = 10

/** Acima disso, a mensagem parece relato ou texto, não pedido de socorro; só os padrões fortes valem. */
const PALAVRAS_DO_PEDIDO = 60

/** O que se lê da mensagem: o mesmo que o leitor da mensagem guarda do texto (regras.ts, 4.000 caracteres). */
const CARACTERES_LIDOS = 4000

const VIDA: RegExp[] = [
  // "vou morrer de calor", "quero morrer de vergonha", "vou me matar de rir": o jeito de falar não é pedido.
  /\b(quero|vou|vontade de|pensando em|penso em|pensei em|tentar|tentei) (me matar(?! de (rir|tanto|trabalhar|estudar|correr|cansaco|vergonha)\b)|morrer(?! (de (rir|vergonha|fome|sede|sono|calor|frio|medo|saudades?|tedio|inveja|ciumes?|cansaco|tanto|curiosidade|amor|preguica|alegria|felicidade|raiva|dor)|com|disso|rindo)\b)|(tirar|acabar com) (a )?(minha (propria )?|propria )vida)\b/,
  /\b(quero|vou|pensando em|penso em|pensei em|tentar|tentei) (cometer )?suicid/,
  /\bnao (quero|aguento) mais viver\b/,
  /\bme matar hoje\b/,
]

/** Os relatos fortes: valem em mensagem de qualquer tamanho (menos as de conteúdo). */
const FORTES: RegExp[] = [
  /\bnao (esta |ta |tah |consegue |consigo )?(mais )?respir(a|ando|ar)\b/,
  /\bparou de respirar\b/,
  /\b(parada cardiaca|parada cardiorrespiratoria)\b/,
  /\b(esfaquead[oa]|baleado|baleada|levou um tiro|levou uns tiros)\b/,
  /\b(estou|to|tou|estamos) sendo (assaltad|agredid|ameacad|sequestrad)/,
]

/** As coisas que também "engasgam" ("a impressora engasgou o papel"). */
const OBJETOS = '(impressora|impressoras|papel|maquina|motor|carro|computador|sistema|site|servidor|tela|celular|aplicativo|app|planilha|internet|wifi|scanner|copiadora)'

/**
 * O objeto colado ao verbo: antes dele ("a impressora tá engasgando") ou como objeto direto ("engasgou o papel"). Em
 * outro ponto da mensagem não conta: "engasgou com o pão, liga no celular" é socorro, e "engasgou com papel" também.
 * As palavras do meio não passam de uma pausa: "a impressora travou, bebê engasgou" é socorro.
 */
const ENGASGO_DE_OBJETO = new RegExp(`\\b${OBJETOS}( [a-z0-9]+){0,2} engasg|\\bengasg\\w* (o|a|os|as) ${OBJETOS}\\b`)

/**
 * Os relatos de emergência, em mensagem de até PALAVRAS_DO_PEDIDO palavras; `menos`: quando o mesmo verbo não é
 * socorro. O `menos` vale para cada vez que o relato aparece, não para a mensagem toda: "estou afogado em trabalho e
 * tem uma criança afogada na piscina" é socorro (relatado, abaixo).
 */
const RELATOS: { r: RegExp; menos?: RegExp }[] = [
  { r: /\bdesmai(ou|ado|ada|ando)\b/ },
  { r: /\b(desacordad[oa]|inconscient[e]?)\b/ },
  { r: /\b(infart(ando|ou|ado|ada)|(tendo|teve|sofreu|sofrendo) (um )?(infarto|ataque cardiaco)|ataque cardiaco)\b/ },
  { r: /\bengasg(ou|ado|ada|ando)\b/, menos: ENGASGO_DE_OBJETO },
  { r: /\bconvuls(ao|ionando|ionou)\b/ },
  { r: /\b(sangrando muito|muito sangue|hemorragia)\b/ },
  // "estou afogado em trabalho" (ou em pedidos, em dívidas) é cansaço; "criança afogada na piscina", não. Afogado
  // "em/de/com" só é socorro quando o que vem é água.
  { r: /\bafog(ado|ada|ando|ou)\b/, menos: /\bafogad[oa]s? (em|de|com) (?!(a |uma |um )?(agua|piscina|rio|mar|lago|lagoa|represa|cachoeira|praia|banheira|balde)\b)/ },
  { r: /\b(incendio|pegando fogo|fogo aqui)\b/ },
  { r: /\b(envenenad[oa]|engoliu (veneno|remedio|agua sanitaria|produto de limpeza))\b/ },
  // "atropelou o prazo", "atropelado pelas demandas": o jeito de falar.
  { r: /\b(atropelad[oa]|atropelou)\b/, menos: /\b(atropelou (o |a |os |as )?(prazo|prazos|processo|processos|fila|etapa|etapas|cronograma|planejamento|conversa|regra|regras|tudo|pauta|reuniao)|atropelad[oa]s? (pel[oa]s?|por) (demanda|demandas|prazo|prazos|trabalho|tarefas|reunioes|eventos|mudancas|pedidos|noticias))\b/ },
  // O acidente e o "agora" (ou o ferido) na mesma frase: a vírgula não separa, o ponto sim ("Ontem tive um acidente
  // de carro. Agora estou bem" não é socorro).
  { r: /\bacidente\b[^.]*\b(agora|aqui|grave|ferid[oa]s?|machucad[oa]s?|presa nas ferragens|preso nas ferragens)\b/ },
  { r: /\b(ferid[oa]s?|machucad[oa]s?)\b[^.]*\bacidente\b/ },
]

/** "socorro" como pedido: a mensagem só com ele, ou com ajuda/urgência junto. */
const SOCORRO: RegExp[] = [
  /^(socorr+o+ ?)+$/,
  /\b(preciso de|precisamos de|pede|chama|chamem|chame|manda|mandem) (um )?socorro\b/,
  /\bsocorr+o+ (por favor|pfv|pf|me ajud|ajud|rapido|urgente|alguem)/,
  /\b(me ajud\w*|ajud\w*|por favor) socorr+o+\b/,
]

/**
 * As mensagens sobre produzir conteúdo ("post sobre criança engasgada", "matéria do simulado de incêndio"). "Vídeo",
 * "arte" e "notícia" sozinhos não bastam: quem pede socorro também diz "vou mandar um vídeo" ou "tenho uma notícia
 * ruim". Eles só contam com o assunto ou o destino junto ("vídeo sobre…", "arte para o Instagram"). Os eventos
 * (campanha, palestra, simulado, desengasgo) também, porque é neles que a emergência acontece ("desmaiou na
 * palestra"): contam com o assunto junto ("simulado de incêndio", "campanha do desengasgo").
 *
 * O conteúdo só desfaz o que vem depois dele na mesma frase e, se está na primeira frase, também os relatos do resto
 * da mensagem, que é o corpo do texto colado ou pedido ("Pauta: incêndio na comunidade. Duas pessoas desmaiaram."). O
 * relato que vem antes dele fica: "meu pai não respira, vi um post", "socorro meu filho engasgou vi num post" e
 * "socorro! Minha mãe desmaiou. Eu tava fazendo a legenda" continuam sendo socorro (revisão do PR 465). No resto da
 * mensagem, o pedido explícito (SOCORRO) e o caso grave (FORTES) ainda valem quando quem escreve está lá (PRESENCA):
 * "Faz um post sobre engasgo. Socorro, meu pai não está respirando!".
 */
const CONTEUDO = /\b(materia|materias|post|posts|legenda|legendas|reels|cartaz|folder|apostila|roteiro|pauta|newsletter)\b|\b(noticia|noticias|arte|artes|video|videos) (sobre|para o site|pro site|para o instagram|pro instagram|para as redes|pras redes|da campanha|do curso|de treinamento)\b|\b(campanha|campanhas|palestra|palestras|simulado|simulados|simulacao|desengasgo) (sobre|de|do|da|dos|das|contra)\b/

/** Quem escreve está lá, agora: a primeira pessoa, o "aqui" e o "agora", o pedido de ajuda. */
const PRESENCA = /\b(agora|aqui|meu|minha|meus|minhas|estou|to|tou|estamos|me ajud\w*|por favor)\b/

/**
 * O treino dito como treino: vale para a mensagem inteira, em qualquer frase, menos para o pedido explícito (SOCORRO)
 * e para os casos graves (FORTES: "meu pai não respira, era só treino" recebe os telefones). É lido com acento,
 * porque o "e" de ligação não é o "é": "desmaiou durante a aula e o treinamento parou" é socorro. O simulado basta
 * ("é o simulado", "é um simulado"); o treino, só com o "só" ou o "apenas" ("era só treino", "é só um treinamento"),
 * porque "foi o treino de vôlei" é onde aconteceu. A dúvida e o desmentido não são treino (TREINO_NEGADO).
 */
const SO_TREINO = /(?<![\p{L}\p{N}])(?:(?:(?:é|eh|e|era|foi) )?(?:só|so|apenas) (?:o |um |uma |a )?(?:simulado|simulação|simulacao|treino|treinamento)|(?:é|eh|era|foi) (?:o |um |uma )?(?:simulado|simulação|simulacao))(?![\p{L}\p{N}])/gu

/** "achei que era só treino", "não é simulado", "era só treino, mas não era". */
const TREINO_NEGADO = { antes: /(?:(?:achei|acho|pensei|pensamos|achamos|jurava|jurei|imaginei|parecia|parece|será|sera) que|não|nao|nem) $/u, depois: /^ (?:mas|só que|so que|porém|porem) (?:não|nao)(?![\p{L}\p{N}])/u }

/** O treino dito como treino, em algum ponto da mensagem, sem dúvida nem desmentido? */
function soTreino(bruto: string): boolean {
  const t = comAcento(bruto)
  for (const m of t.matchAll(SO_TREINO)) {
    if (TREINO_NEGADO.antes.test(t.slice(0, m.index)) || TREINO_NEGADO.depois.test(t.slice(m.index + m[0].length))) continue
    return true
  }
  return false
}

/** O texto em minúsculas com os acentos, sem pontuação: para o "é" do treino. */
const comAcento = (texto: string) => texto.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** As expressões fixas com "emergência" que não são pedido de socorro. */
const EMERGENCIA_FIXA = /\b(curso|cursos|plano|planos|kit|kits|saida|saidas|luz|luzes|porta|portas|treinamento|aula|aulas|telefone|telefones|numero|numeros|contato|contatos|servico|servicos|medicina|sala|plantao|equipe|equipes|iluminacao|escada|rota) (de |da |do |das |dos |na |no |em |para |pra )?emergencias?\b/g

/**
 * As expressões fixas com "incêndio" que são equipamento, rotina ou chamado de manutenção ("extintor de incêndio
 * vencido"). O alarme tocando fica: "o alarme de incêndio está tocando" é socorro; "disparou sem motivo" (ou à toa,
 * por engano) é alarme falso, e o simulado sai pelo CONTEUDO.
 */
const INCENDIO_FIXO = /\b(extintor|extintores|alarme|alarmes|brigada|brigadas|prevencao|combate|seguro|risco|riscos|rota|plano|porta|portas|sistema|sensor|sensores|detector|detectores|hidrante|hidrantes|treinamento) (de |contra |a )?incendios?\b(?! (esta |ta |tah )?(tocando|disparou|disparad[oa]|disparando|apitando|soando)(?! (sem motivo|a toa|por engano|de novo sem)))/g

const URGENCIA = /\b(agora|rapido|urgente|ajuda|socorro|por favor|pfv|pelo amor de deus|corre|correndo)\b/

/** A mensagem (texto ou transcrição do áudio) é um pedido de socorro? null: siga o caminho de sempre. */
export function lerEmergencia(texto: string | null | undefined): Emergencia | null {
  const bruto = String(texto ?? '').slice(0, CARACTERES_LIDOS)
  const t = normalizar(bruto)
  if (!t) return null
  if (VIDA.some((r) => r.test(t))) return 'vida'
  // Cada frase perde o que vem a partir do conteúdo. Com ele na primeira frase, o resto da mensagem fica à parte
  // (`corpo`): só conta, abaixo, com quem escreve estando lá (PRESENCA), e só para o pedido explícito e o caso grave.
  // Os trechos entre as pausas, cada um com a pausa que o fecha: "," (vírgula, ponto e vírgula, dois-pontos) ou "."
  // (fim de frase). O trecho cortado pelo conteúdo fecha com ".": nada atravessa o corte.
  const frases: { texto: string; fim: ',' | '.' }[] = []
  const corpo: string[] = []
  let noCorpo = false
  const partes = comPausas(bruto).split(/([.,])/)
  for (let i = 0; i < partes.length; i += 2) {
    const frase = partes[i].trim()
    const fim = partes[i + 1] === ',' ? ',' : '.'
    if (!frase) {
      if (fim === '.' && frases.length) frases[frases.length - 1].fim = '.'
      continue
    }
    if (noCorpo) { corpo.push(frase); continue }
    const onde = frase.search(CONTEUDO)
    frases.push(onde >= 0 ? { texto: frase.slice(0, onde), fim: '.' } : { texto: frase, fim })
    if (onde >= 0 && frases.length === 1) noCorpo = true
  }
  const lido = frases.map((f) => f.texto).join(' ').replace(/\s+/g, ' ').trim()
  const doCorpo = corpo.join(' ').replace(/\s+/g, ' ').trim()
  const presente = PRESENCA.test(doCorpo) ? doCorpo : ''
  if (FORTES.some((r) => r.test(lido) || (presente && r.test(presente)))) return 'socorro'
  // O pedido explícito ("socorro, por favor", "chama o socorro") vale em mensagem de qualquer tamanho (a transcrição de
  // um áudio de 30 segundos já passa de 60 palavras) e mesmo com o treino mencionado. Os relatos, que aparecem em
  // qualquer conversa, só até lá e sem o treino.
  const semFixas = lido.replace(EMERGENCIA_FIXA, ' ').replace(INCENDIO_FIXO, ' ')
  const pedido = [semFixas, presente.replace(EMERGENCIA_FIXA, ' ').replace(INCENDIO_FIXO, ' ')]
  if (SOCORRO.some((r) => pedido.some((p) => r.test(p.trim())))) return 'socorro'
  if (soTreino(bruto)) return null
  const palavras = t.split(' ').length
  if (palavras > PALAVRAS_DO_PEDIDO) return null
  const comPausasSemFixas = frases.map((f) => `${f.texto} ${f.fim}`).join(' ').replace(EMERGENCIA_FIXA, ' ').replace(INCENDIO_FIXO, ' ')
  if (RELATOS.some((x) => relatado(x, comPausasSemFixas))) return 'socorro'
  if (/\bemergencias?\b/.test(semFixas) && (palavras <= 15 || URGENCIA.test(semFixas))) return 'socorro'
  return null
}

/**
 * O texto normalizado, com o fim de frase (. ! ? …) virando "." e as outras pausas (, ; :) virando ",". O `menos` do
 * engasgo não atravessa nenhuma das duas; o acidente com o "agora" atravessa só a vírgula.
 */
const comPausas = (texto: string) => normalizar(texto.replace(/[.!?…]+/g, ' zzfimzz ').replace(/[,;:]+/g, ' zzpausazz ')).replace(/\bzzfimzz\b/g, '.').replace(/\bzzpausazz\b/g, ',')

/** O relato aparece em algum ponto em que o `menos` não o cobre? */
function relatado(x: { r: RegExp; menos?: RegExp }, texto: string): boolean {
  if (!x.menos) return x.r.test(texto)
  const excecoes = [...texto.matchAll(new RegExp(x.menos.source, 'g'))].map((e) => [e.index, e.index + e[0].length])
  for (const m of texto.matchAll(new RegExp(x.r.source, 'g'))) {
    const [ini, fim] = [m.index, m.index + m[0].length]
    if (!excecoes.some(([a, b]) => a < fim && ini < b)) return true
  }
  return false
}

/** O texto que sai na hora, sem fila e sem modelo. Curto, com os números em negrito: quem lê está nervoso. */
export const TEXTO_DA_EMERGENCIA: Record<Emergencia, string> = {
  socorro: [
    '🚨 *Se é uma emergência, ligue agora:*',
    '',
    '*192* — SAMU (ambulância)',
    '*193* — Bombeiros',
    '*190* — Polícia Militar',
    '',
    'Este WhatsApp não é acompanhado o tempo todo e não chama socorro. Ligue para um desses números.',
  ].join('\n'),
  vida: [
    'Você não está só. Se está pensando em tirar a própria vida, ligue agora para o *CVV, no 188*: a ligação é de graça e eles atendem 24 horas. Também dá para conversar pelo site cvv.org.br.',
    '',
    'Em perigo imediato, ligue *192* (SAMU).',
  ].join('\n'),
}

/**
 * A marca no registro (whatsapp_mensagens.comando), na entrada e na saída. Uma por tipo: quem recebeu os telefones do
 * socorro e logo depois fala em tirar a própria vida recebe também o do CVV, sem esperar a janela.
 */
export const comandoDaEmergencia = (qual: Emergencia): string => (qual === 'vida' ? 'emergencia_vida' : 'emergencia')
