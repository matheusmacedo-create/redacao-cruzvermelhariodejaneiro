import { parseContentBlocks, textoDosTrechos } from '@/lib/content-blocks'

/**
 * A voz da instituição (ElevenLabs): as regras puras, conferidas por
 * `npx tsx scripts/conferir-voz.ts` sem rede e sem banco.
 *
 * Dois usos, os dois desligados por padrão (Configurações › Voz):
 *  - narração da matéria: ao publicar no site, o texto vira um MP3 que sobe
 *    para a pasta da matéria e a página ganha o "Ouça esta matéria";
 *  - resposta em áudio no WhatsApp: quem mandou áudio ao assistente, ou
 *    escreveu pedindo a resposta em áudio, recebe a resposta por escrito
 *    (sempre) e, logo depois, a mesma resposta falada.
 *
 * O áudio nunca substitui o texto: link, código e "confirmo" ficam só na
 * escrita, e o áudio não carrega nada que o texto não tenha.
 */

/** O modelo padrão: o atual da ElevenLabs para narração em português (até 10.000 caracteres por pedido). */
export const MODELO_PADRAO = 'eleven_v4'

/** Os modelos que a tela oferece. `eleven_flash_v2_5` é o rápido e barato; os outros dois, os de narração. */
export const MODELOS_DA_VOZ = [
  { valor: 'eleven_v4', rotulo: 'Eleven v4 (padrão: a melhor narração)' },
  { valor: 'eleven_multilingual_v2', rotulo: 'Multilingual v2 (o anterior, mais conhecido)' },
  { valor: 'eleven_flash_v2_5', rotulo: 'Flash v2.5 (mais rápido e mais barato)' },
] as const

export type ModeloDaVoz = (typeof MODELOS_DA_VOZ)[number]['valor']

export const ehModeloDaVoz = (v: unknown): v is ModeloDaVoz => MODELOS_DA_VOZ.some((m) => m.valor === v)

/** O id de voz da ElevenLabs: letras e números (ex.: 21m00Tcm4TlvDq8ikWAM). */
export const vozIdValido = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9]{8,40}$/.test(v)

/**
 * Tamanho de cada pedido. Os modelos aceitam 10.000 (o Flash, 40.000), mas o eleven_v4 leva mais de um minuto para
 * gerar 4.300 caracteres: pedidos menores, três por vez, terminam antes e, cortados em fim de parágrafo, a emenda não
 * se ouve (cada trecho leva o anterior e o seguinte como contexto).
 */
export const TAMANHO_DO_TRECHO = 2000

/** Matéria acima disso não é narrada (custo e tempo da publicação); a página sai sem o áudio, com aviso. */
export const TETO_DA_MATERIA = 30_000

/**
 * O tamanho do que se FALA no WhatsApp. A resposta inteira vai por escrito antes; o áudio lê só o começo, até aqui,
 * cortado em fim de frase, e avisa que o restante está no texto. Antes (até 24/10/2026) lia a resposta toda, até 700
 * caracteres: quase o dobro do crédito por resposta para repetir o que já estava escrito.
 */
export const TETO_DO_WHATSAPP = 350

/**
 * O tamanho do que se fala quando a pessoa PEDIU o áudio ("me explica por áudio", 16/12/2026): aí o áudio é a
 * explicação, não um resumo do texto, e lê a resposta até aqui (cerca de um minuto de fala), com o mesmo corte em fim
 * de frase e o mesmo fecho. O teto de áudios por dia (TETOS_DE_AUDIO_POR_DIA) não muda.
 */
export const TETO_DO_AUDIO_PEDIDO = 900

/** Abaixo disso não vale um áudio ("Pronto, feito.", "Não achei nada para hoje."): fica só o texto. */
export const MINIMO_DO_WHATSAPP = 60

/**
 * O tempo que precisa sobrar no turno para o áudio começar, até TETO_DO_WHATSAPP: 12 s, a soma do pior caso de cada
 * passo, até 5 s para ficar pronto, até 3 s para subir e sair, e os 4 s que a gravação deixa livres antes do fim do
 * turno (o `prazo - 4000` de responderEmAudio). O áudio pedido, mais longo, leva mais para ficar pronto: até mais 8 s
 * em TETO_DO_AUDIO_PEDIDO. Sem esse tempo não começa: a ElevenLabs pararia no meio, o crédito iria e o áudio não.
 */
export function tempoMinimoDoAudioMs(caracteres: number): number {
  const alem = Math.max(0, Math.min(caracteres, TETO_DO_AUDIO_PEDIDO) - TETO_DO_WHATSAPP)
  return 12_000 + Math.ceil((alem / (TETO_DO_AUDIO_PEDIDO - TETO_DO_WHATSAPP)) * 8_000)
}

/** Sobra tempo no turno (`restanteMs`) para gravar e mandar este texto falado? */
export const daTempoDoAudio = (restanteMs: number, falavel: string): boolean => restanteMs >= tempoMinimoDoAudioMs(falavel.length)

/** O fecho do áudio cortado: a pessoa sabe que a resposta continua na mensagem escrita. */
export const FECHO_DO_AUDIO_CORTADO = 'O restante está na mensagem escrita.'

/**
 * O modelo da voz no WhatsApp: o Flash gasta metade do crédito por caractere e responde mais rápido. A matéria do site
 * continua no modelo escolhido em Configurações › Voz (o de narração); a voz é a mesma.
 */
export const MODELO_DO_WHATSAPP: ModeloDaVoz = 'eleven_flash_v2_5'

/**
 * O "Ouvir" da ajuda (docs/AJUDA.md §12) também usa o Flash: o áudio é gravado na hora em que alguém toca em "Ouvir"
 * pela primeira vez, e a pessoa está esperando. Gasta metade do crédito do modelo de narração.
 */
export const MODELO_DA_AJUDA: ModeloDaVoz = 'eleven_flash_v2_5'

/** Áudios no WhatsApp por dia (desde a meia-noite de Brasília). Batido o teto, a resposta sai só por escrito. */
export const TETOS_DE_AUDIO_POR_DIA = { pessoa: 15, espaco: 150 } as const

/** O teto do dia já foi batido? `null` numa contagem (não deu para contar) vale como batido: sem conta, sem gasto. */
export function audioNoTeto(c: { pessoa: number | null; espaco: number | null }): boolean {
  if (c.pessoa === null || c.espaco === null) return true
  return c.pessoa >= TETOS_DE_AUDIO_POR_DIA.pessoa || c.espaco >= TETOS_DE_AUDIO_POR_DIA.espaco
}

const URL_SOLTA = /\bhttps?:\/\/\S+|\bwww\.\S+/gi

/** Espaços em ordem, sem URL solta, com pontuação no fim de cada parte (a voz respira no ponto, não na quebra de linha). */
function arrumar(parte: string): string {
  const t = parte.replace(URL_SOLTA, ' ').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, ' ').trim()
  if (!t) return ''
  return /[.!?…:;]["”»)]?$/.test(t) ? t : `${t}.`
}

/**
 * O texto que a voz lê numa matéria: título, linha fina e corpo, na ordem da página. Fica de fora o que não se ouve —
 * foto, vídeo, áudio, legenda e crédito — e o endereço dos links (o texto do link fica). Parágrafos separados por
 * linha em branco: é por eles que `dividirEmTrechos` corta.
 */
export function textoParaNarrar(m: { titulo: string; subtitulo?: string | null; corpo?: string | null }): string {
  const partes: string[] = [arrumar(m.titulo), arrumar(m.subtitulo ?? '')]
  for (const b of parseContentBlocks(m.corpo)) {
    if (b.type === 'text' || b.type === 'heading' || b.type === 'quote') partes.push(arrumar(textoDosTrechos(b.inline)))
    else if (b.type === 'list') partes.push(b.items.map((i) => arrumar(textoDosTrechos(i))).filter(Boolean).join(' '))
  }
  return partes.filter(Boolean).join('\n\n')
}

/**
 * Divide em trechos de até `maximo` caracteres: no fim de parágrafo; o parágrafo maior que o trecho, no fim de frase;
 * a frase maior que o trecho (não acontece em texto de gente), no espaço. Nada se perde nem se repete.
 */
export function dividirEmTrechos(texto: string, maximo = TAMANHO_DO_TRECHO): string[] {
  const trechos: string[] = []
  let atual = ''
  const juntar = (parte: string, sep: string) => {
    if (!atual) atual = parte
    else if (atual.length + sep.length + parte.length <= maximo) atual += sep + parte
    else { trechos.push(atual); atual = parte }
  }
  for (const paragrafo of texto.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
    if (paragrafo.length <= maximo) { juntar(paragrafo, '\n\n'); continue }
    const frases = paragrafo.match(/[^.!?…]+[.!?…]+["”»)]?\s*|[^.!?…]+$/g) ?? [paragrafo]
    let primeira = true
    for (const bruta of frases) {
      const frase = bruta.trim()
      if (!frase) continue
      const sep = primeira ? '\n\n' : ' '
      primeira = false
      if (frase.length <= maximo) { juntar(frase, sep); continue }
      let resto = frase
      while (resto.length > maximo) {
        const corte = resto.lastIndexOf(' ', maximo)
        const ate = corte > maximo / 2 ? corte : maximo
        juntar(resto.slice(0, ate).trim(), sep)
        resto = resto.slice(ate).trim()
      }
      if (resto) juntar(resto, ' ')
    }
  }
  if (atual) trechos.push(atual)
  return trechos
}

/** Os MP3 de narração antigos na pasta (para limpar depois de subir o novo). */
export const ehAudioDeNarracao = (nome: string) => /^ouvir-[0-9a-f]{12}\.mp3$/.test(nome)

/**
 * A resposta do assistente, pronta para falar: sem link (fica no texto, que vai antes), sem a marcação do WhatsApp
 * (*negrito*, _itálico_, ~riscado~, `código`), sem emoji e sem marcador de lista, e no máximo TETO_DO_WHATSAPP
 * caracteres (o começo, em fim de frase, com o fecho). null quando não vale um áudio: curta demais, ou o que sobra é
 * quase só número (código, protocolo, telefone: isso se lê).
 */
export function textoParaFalarNoWhatsapp(texto: string, opcoes: { teto?: number } = {}): string | null {
  const t = texto
    .replace(URL_SOLTA, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_~`]+/g, '')
    .replace(/\p{Extended_Pictographic}|️|‍/gu, '')
    .replace(/^\s*(?:[-•▪◦·]|\d{1,2}[.)])\s+/gm, '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\s*\n+\s*/g, '\n')
    .trim()
  if (t.length < MINIMO_DO_WHATSAPP) return null
  const digitos = (t.match(/\d/g) ?? []).length
  const letras = (t.match(/\p{L}/gu) ?? []).length
  if (letras < 15 || digitos > letras) return null
  // Uma linha por parte, com ponto: a voz pausa entre os itens de uma lista em vez de emendar.
  return encurtarParaFalar(t.split('\n').map(arrumar).filter(Boolean).join(' '), opcoes.teto)
}

/** O começo do texto, até `teto` (TETO_DO_WHATSAPP), em fim de frase, com o fecho; o texto que já cabe volta como está. */
export function encurtarParaFalar(texto: string, teto: number = TETO_DO_WHATSAPP): string {
  if (texto.length <= teto) return texto
  const cabe = teto - FECHO_DO_AUDIO_CORTADO.length - 1
  // A frase termina na pontuação seguida de espaço (ou do fim): "R$ 1.500" e "versão 2.1" não partem a frase no meio.
  const frases = texto.match(/[\s\S]+?[.!?…]+["”»)]?(?=\s|$)\s*/g) ?? []
  let inicio = ''
  for (const frase of frases) {
    if ((inicio + frase).trim().length > cabe) break
    inicio += frase
  }
  // A primeira frase já não cabe: corta no último espaço, com reticências.
  if (!inicio.trim()) inicio = `${texto.slice(0, texto.lastIndexOf(' ', cabe - 1) > cabe / 2 ? texto.lastIndexOf(' ', cabe - 1) : cabe - 1).trim()}…`
  return `${inicio.trim()} ${FECHO_DO_AUDIO_CORTADO}`
}

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * O verbo do pedido, perto do "em áudio": "responde em áudio", "me explica isso por áudio", "pode mandar num áudio".
 * O áudio seguido de "da/do/de/que" é um áudio que já existe ("fala no áudio da matéria"), não o pedido. "Em voz
 * alta" só vale com "lê" ("lê em voz alta pra mim"): "o professor fala em voz alta" é só o jeito de falar. Entre o
 * verbo e o áudio não há pausa (o "." de comPausas), e o "no áudio" vem logo depois ("me explica isso no áudio"):
 * longe do verbo, é o áudio de alguém ("me conta o que o cara falou no áudio ontem").
 */
const PEDIDO_DE_AUDIO = /\b(responde|responda|responder|manda|mande|mandar|envia|envie|enviar|explica|explique|explicar|fala|fale|falar|grava|grave|gravar|conta|conte|contar|le|leia|ler|quero|queria|prefiro|pode|poderia|consegue|da pra)\b((\s+[^\s.]+){0,6}?\s+(em|por|num|numa|via|com um|com uma)|(\s+[^\s.]+){0,2}?\s+no) (um |uma )?(audio|mensagem de voz|voz(?! alta))\b(?! (da|do|de|das|dos|que)\b)|\b(le|leia|ler)( isso| pra mim| para mim)? em voz alta\b/g

/** "Manda um áudio", "pode me mandar um áudio", "grava um audiozinho". */
const MANDA_UM_AUDIO = /\b(manda|mande|mandar|grava|grave|gravar|envia|envie|enviar)( me)? (um |uma )?(audio|audiozinho|mensagem de voz)\b(?! (da|do|de|das|dos|que)\b)/g

/**
 * "Quero ouvir", "prefiro ouvir em vez de ler": vale com a frase acabando ali ou com o que se ouve sendo a resposta.
 * "Posso ouvir sua proposta", "quero ouvir o podcast", não. A pausa (o "." de comPausas) marca onde a frase acaba.
 */
const QUERO_OUVIR = /\b(quero|queria|prefiro|posso) ouvir(?= \.| *$| (a resposta|isso|em vez de ler|ao inves de ler|no lugar de ler|a explicacao|explicando|voce explicando|vc explicando|por audio|em audio)\b)/g

/** O texto sem acento, com a pontuação de pausa virando " . " (o resto da pontuação vira espaço). */
const comPausas = (t: string) => semAcento(t.replace(/[.!?,;:]+/g, ' zzpausazz ')).replace(/zzpausazz/g, '.')

/**
 * O que vem logo antes e desfaz o pedido: "não precisa responder em áudio", "nem manda áudio", "não quero ouvir",
 * "não quero que você me mande um áudio".
 */
const NEGADO_ANTES = /\b(nao|nem|sem)( (precisa|precisam|preciso|quero|queria|prefiro|pode|posso|consigo|gosto|(e|eh) (preciso|necessario)))?( de)?( que)?( voce| vc| o senhor| a senhora)?( me| te| lhe)? $/

/**
 * Quem anuncia o que vai fazer (ou já fez) não está pedindo: "vou te mandar um áudio", "já vou responder em áudio",
 * "acabei de mandar um áudio". "Já manda em áudio" e "vamos, responde em áudio" são pedido.
 */
const ANUNCIO_ANTES = /\b(ja )?(vou|acabei de|acabou de)( te| lhe| me| lhes)? $/

/**
 * O áudio de outra pessoa, contado na terceira pessoa: "minha mãe manda um áudio toda manhã", "meu filho fala por
 * áudio", "pede pra ela me mandar um áudio". "Manda" é imperativo e terceira pessoa ao mesmo tempo: só o sujeito antes
 * do verbo desfaz. "O senhor me manda um áudio?" e "a senhora me explica por áudio?" continuam sendo pedido.
 */
const TERCEIRA_ANTES = /\b(ele|ela|eles|elas|alguem|ninguem|todo mundo|a gente|(meu|minha|meus|minhas|teu|tua|seu|sua|seus|suas|nosso|nossa|nossos|nossas) [a-z]+( [a-z]+)?)( (sempre|ja|tambem|so|nunca|ainda|pode|poderia|vai|quer|queria|costuma|consegue))*( me| te| lhe| nos)? $/

/**
 * Quem pergunta se pode mandar o áudio, ou diz que vai mandar, não está pedindo a resposta em áudio: "posso mandar um
 * áudio?", "posso falar por áudio?", "eu queria te mandar um áudio", "dá pra eu mandar por áudio?". "Pode me mandar
 * um áudio?" e "posso pedir pra você responder em áudio?" continuam sendo pedido.
 */
const QUEM_MANDA_ANTES = /\b(eu|posso|podemos|deixa eu|quer que eu|queria|vou poder)( (posso|queria|vou|vou poder))?( te| lhe| lhes)? $/
const QUEM_MANDA_NO_PEDIDO = /^da pra (eu|a gente)\b/
/** Só com o verbo de quem manda ou fala: "eu quero ouvir" e "eu queria a resposta em áudio" continuam sendo pedido. */
const VERBO_DE_QUEM_MANDA = /^(manda|mande|mandar|mando|envia|envie|enviar|envio|grava|grave|gravar|gravo|fala|fale|falar|falo)\b/

/**
 * "Conta" e "fala" também são nome: com o artigo ou o possessivo logo antes, não são o verbo ("minha conta por áudio
 * chegou", "sua fala por áudio ficou ótima"). "Me conta por áudio" e "fala por áudio comigo" continuam sendo pedido.
 */
const NOME_NO_PEDIDO = /^(conta|fala)\b/
const ARTIGO_ANTES = /\b(a|uma|minha|sua|tua|nossa|essa|esta|aquela|dessa|desta|daquela|nessa|nesta|naquela|da|na|pela|cada|outra|qualquer) $/

/**
 * A mensagem escrita pede a resposta em áudio? (16/12/2026) Vale o pedido explícito: "responde em áudio", "me explica
 * por áudio", "manda um áudio", "pode me mandar um áudio", "quero ouvir". Não contam: falar DE áudio ("o áudio da
 * matéria não toca", "recebi o áudio"), a recusa ("não precisa responder em áudio"), o anúncio de quem vai mandar
 * ("vou te mandar um áudio"), o áudio de outra pessoa ("minha mãe manda um áudio") e a pergunta de quem quer mandar
 * o áudio ("posso mandar um áudio?"). Lê a mensagem inteira, até o limite do WhatsApp (4.096 caracteres). Quem chama decide o
 * resto (a voz ligada, o assistente, o teto do dia).
 */
export function pedeRespostaEmAudio(texto: string | null | undefined): boolean {
  // Com as pausas, o "não" de outra frase não desfaz o pedido: "Não. Me explica por áudio" vale.
  const t = comPausas(String(texto ?? '').slice(0, 4096))
  if (!t.replace(/\./g, '').trim()) return false
  for (const padrao of [PEDIDO_DE_AUDIO, MANDA_UM_AUDIO, QUERO_OUVIR]) {
    for (const m of t.matchAll(padrao)) {
      const antes = t.slice(0, m.index)
      if (NEGADO_ANTES.test(antes) || ANUNCIO_ANTES.test(antes) || TERCEIRA_ANTES.test(antes)) continue
      if ((VERBO_DE_QUEM_MANDA.test(m[0]) && QUEM_MANDA_ANTES.test(antes)) || QUEM_MANDA_NO_PEDIDO.test(m[0])) continue
      if (NOME_NO_PEDIDO.test(m[0]) && ARTIGO_ANTES.test(antes)) continue
      return true
    }
  }
  return false
}

/** Os primeiros bytes de um arquivo Ogg: só assim ele vai como mensagem de voz (a bolinha com play) no WhatsApp. */
export function ehOgg(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53
}

/** Os primeiros bytes de um MP3 (cabeçalho ID3 ou quadro de sincronia). */
export function ehMp3(bytes: Uint8Array): boolean {
  if (bytes.length < 3) return false
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true
  return bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0
}

/** A configuração que a tela grava (voz_config), já conferida. */
export type ConfigDaVoz = { vozId: string | null; vozNome: string | null; modelo: ModeloDaVoz; materias: boolean; whatsapp: boolean }

/** Lê o que veio da tela. Ligar qualquer uso exige a voz escolhida (o banco confere de novo). */
export function lerConfigDaVoz(entrada: unknown): { ok: true; valor: ConfigDaVoz } | { ok: false; erro: string } {
  const e = entrada && typeof entrada === 'object' ? entrada as Record<string, unknown> : {}
  const vozId = typeof e.vozId === 'string' && e.vozId.trim() ? e.vozId.trim() : null
  if (vozId !== null && !vozIdValido(vozId)) return { ok: false, erro: 'A voz escolhida não é um id válido da ElevenLabs.' }
  const vozNome = vozId && typeof e.vozNome === 'string' && e.vozNome.trim() ? e.vozNome.replace(/\s+/g, ' ').trim().slice(0, 120) : null
  const modelo = e.modelo ?? MODELO_PADRAO
  if (!ehModeloDaVoz(modelo)) return { ok: false, erro: 'Modelo desconhecido.' }
  const materias = e.materias === true
  const whatsapp = e.whatsapp === true
  if ((materias || whatsapp) && !vozId) return { ok: false, erro: 'Escolha a voz antes de ligar a narração ou o áudio no WhatsApp.' }
  return { ok: true, valor: { vozId, vozNome, modelo, materias, whatsapp } }
}

/** A frase da amostra na tela: curta (custa ~90 caracteres) e com cara de instituição. */
export const FRASE_DA_AMOSTRA = 'Olá! Esta é a voz da Cruz Vermelha Brasileira no Rio de Janeiro. Obrigado por acompanhar o nosso trabalho.'
