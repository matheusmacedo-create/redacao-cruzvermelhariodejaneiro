/**
 * Estabelecimentos que aderem à campanha pelo site (ARQUITETURA §7.41): o dono
 * cadastra o bar, restaurante ou lanchonete, recebe um QR só dele para o
 * cartaz, escolhe aparecer no mapa e cada leitura do QR conta um acesso.
 *
 * Três regras de conteúdo que este arquivo guarda:
 *  - O comprovante diz que o estabelecimento PARTICIPA DA CAMPANHA desde uma
 *    data. Não diz que ele está "regular" nem "em conformidade com a lei": o
 *    regulamento da Lei 15.556/2026 não saiu e quem fiscaliza é o poder público.
 *  - O número é de LEITURAS DO QR, não de pessoas que viram o cartaz.
 *  - Da leitura fica a hora, a peça, o tipo de aparelho e os toques na página
 *    (lib/captacao/qr.ts). Nada de quem leu é gravado.
 *
 * Módulo puro (sem banco, sem rede), conferido por
 * `npx tsx scripts/conferir-captacao.ts`.
 */

import { cepValido, cnpjFormatado, cnpjValido } from '@/lib/apis-publicas/regras'
import { normalizarEmail } from '@/lib/newsletter/inscricao'
import { TEXTO_DO_ACEITE_UNICO } from '@/lib/newsletter/materiais'
import { escapar } from '@/lib/site/esqueleto'
import { lerTelefone } from './regras'

const SITE = 'https://cruzvermelhariodejaneiro.org'
/** O site, para o módulo do rastreio (lib/captacao/qr.ts) montar os destinos dos botões. */
export const SITE_DA_CAMPANHA = SITE

// ---------------------------------------------------------------- código do QR

/** Sem 0/O, 1/I/L: o código é lido em voz alta ao telefone. A mesma lista do CHECK no banco. */
export const ALFABETO_DO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const TAMANHO_DO_CODIGO = 6
const CODIGO = /^[A-HJKMNP-Z2-9]{6}$/
/** O código de quem indicou, como veio no link (?indicacao=); null quando não tem o formato do código. */
export const codigoDeQuemIndicou = (v: unknown): string | null => (typeof v === 'string' && CODIGO.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : null)

export const ehCodigo = (v: unknown): v is string => typeof v === 'string' && CODIGO.test(v)

/** Código a partir de bytes aleatórios (quem chama usa crypto.randomBytes). Descarta o viés do módulo. */
export function codigoDeBytes(bytes: Uint8Array): string | null {
  const teto = 256 - (256 % ALFABETO_DO_CODIGO.length)
  let codigo = ''
  for (const b of bytes) {
    if (b >= teto) continue
    codigo += ALFABETO_DO_CODIGO[b % ALFABETO_DO_CODIGO.length]
    if (codigo.length === TAMANHO_DO_CODIGO) return codigo
  }
  return null
}

/** O endereço impresso no QR: no domínio do site, para não depender do endereço do Palácio. */
export const urlDoQr = (codigo: string) => `${SITE}/desengasgo/c/${codigo}`
/** O comprovante de participação, que qualquer pessoa confere. */
export const urlDoComprovante = (codigo: string) => `${SITE}/desengasgo/p/${codigo}`
/** O guia completo, para onde a página do QR aponta (e para onde a leitura vai se a página não puder ser montada). */
export const DESTINO_DO_QR = `${SITE}/rcp-e-manobra-de-heimlich/?utm_source=cartaz&utm_medium=qr&utm_campaign=desengasgo`
export const URL_DOS_CURSOS = `${SITE}/matricula-cursos-presenciais/?utm_source=cartaz&utm_medium=qr&utm_campaign=desengasgo`
export const URL_DA_DOACAO = `${SITE}/doe/?utm_source=cartaz&utm_medium=qr&utm_campaign=desengasgo`

/** Leitura de robô (pré-visualização de link, buscador) não conta como acesso. */
export const ehRobo = (agente: string | null) =>
  !agente || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|lighthouse|monitor|uptime/i.test(agente)

// ---------------------------------------------------------------- adesão (formulário público)

/** Os aceites do cadastro, gravados como a pessoa leu. A página e a rota usam estas mesmas constantes. */
export const ACEITE_DA_ADESAO =
  'Autorizo a Cruz Vermelha Brasileira Rio de Janeiro a usar estes dados para registrar a participação do meu estabelecimento na Campanha do Desengasgo, '
  + 'gerar o cartaz com o código dele e entrar em contato comigo sobre a campanha.'
export const ACEITE_DO_MAPA =
  'Autorizo mostrar o nome e o endereço do meu estabelecimento no mapa público da campanha, depois que o cartaz estiver afixado. Posso pedir para sair do mapa a qualquer momento.'

/**
 * O ACEITE ÚNICO do formulário do site (06/12/2026, decisão da filial: uma caixa só). Reúne o que eram quatro caixas:
 * o uso dos dados, o mapa e as novidades por e-mail e WhatsApp. Termina com o texto da newsletter, letra por letra,
 * porque é esse trecho que a rota de inscrição grava na linha da pessoa. Os dois de cima continuam valendo para o
 * cadastro pela conversa do WhatsApp (que ainda pergunta do mapa) e para os pedidos da página antiga, de quatro caixas.
 */
export const ACEITE_UNICO_DA_ADESAO =
  'Autorizo a Cruz Vermelha Brasileira Rio de Janeiro a usar estes dados para registrar a participação do meu estabelecimento na Campanha do Desengasgo, '
  + 'gerar o cartaz com o código dele, entrar em contato comigo sobre a campanha e mostrar o nome e o endereço do estabelecimento no mapa público, '
  + `depois que o cartaz estiver afixado. Posso pedir para sair do mapa a qualquer momento. ${TEXTO_DO_ACEITE_UNICO}`

/** O formulário novo manda `aceite=unico`; sem o campo, o pedido veio da página antiga, com a caixa do mapa à parte. */
export const ehAceiteUnicoDaAdesao = (campos: Record<string, unknown>) => campos.aceite === 'unico'

/** Por enquanto a campanha é só no estado do Rio de Janeiro. */
export const UF_DA_CAMPANHA = 'RJ'

export type Adesao = {
  nome: string; cnpj: string; responsavel: string; email: string | null; telefone: string
  endereco: string; bairro: string; cidade: string; uf: string; cep: string | null; no_mapa: boolean
}

const cadeia = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim() : '')
const marcada = (v: unknown) => v === true || v === 'on' || v === 'true' || v === '1'

export function lerAdesao(campos: Record<string, unknown>): { dados?: Adesao; erros: string[] } {
  const erros: string[] = []
  const nome = cadeia(campos.nome)
  const responsavel = cadeia(campos.responsavel)
  const cnpj = cnpjValido(cadeia(campos.cnpj))
  const email = normalizarEmail(campos.email)
  const telefone = lerTelefone(cadeia(campos.telefone))
  const endereco = cadeia(campos.endereco)
  const bairro = cadeia(campos.bairro)
  const cidade = cadeia(campos.cidade)
  const cepBruto = cadeia(campos.cep)
  const cep = cepBruto ? cepValido(cepBruto) : null
  if (nome.length < 2 || nome.length > 160) erros.push('Informe o nome do estabelecimento.')
  if (!cnpj) erros.push('Informe o CNPJ do estabelecimento. Confira os números.')
  if (responsavel.length < 2 || responsavel.length > 120) erros.push('Informe o seu nome.')
  if (!email) erros.push('Informe um e-mail válido.')
  if (telefone === null) erros.push('Confira o telefone, com o DDD.')
  if (endereco.length < 3 || endereco.length > 200) erros.push('Informe a rua e o número.')
  if (bairro.length > 100) erros.push('O bairro pode ter até 100 caracteres.')
  if (cidade.length < 2 || cidade.length > 100) erros.push('Informe a cidade.')
  if (cepBruto && !cep) erros.push('O CEP não confere. Revise os números ou deixe em branco.')
  if (erros.length) return { erros }
  return {
    dados: { nome, cnpj: cnpj!, responsavel, email: email!, telefone: telefone ?? '', endereco, bairro, cidade, uf: UF_DA_CAMPANHA, cep, no_mapa: ehAceiteUnicoDaAdesao(campos) || marcada(campos.mapa) },
    erros,
  }
}

/** O texto gravado em `consentimento`: o aceite dos dados e, se marcado, o do mapa. */
export const consentimentoDaAdesao = (noMapa: boolean) => (noMapa ? `${ACEITE_DA_ADESAO}\n${ACEITE_DO_MAPA}` : ACEITE_DA_ADESAO)

/** O endereço numa linha, para localizar no mapa e para mostrar. */
export const enderecoEmLinha = (e: Pick<Adesao, 'endereco' | 'bairro' | 'cidade' | 'uf'>) =>
  [e.endereco, e.bairro, `${e.cidade} - ${e.uf}`].filter(Boolean).join(', ')

/** Cadastros por hora, por endereço de IP, na rota pública (uma rede de lojas cadastra várias de uma vez). */
export const LIMITE_DE_ADESOES_POR_IP = 6

/** Ponto dentro do Brasil (o mesmo intervalo do CHECK no banco); fora disso a localização errou. */
export const pontoValido = (lat: unknown, lng: unknown): boolean =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -34 && lat <= 6 && lng >= -74 && lng <= -28

// ---------------------------------------------------------------- o que a tela e o mapa leem

export const SITUACOES_DO_ESTABELECIMENTO = ['ativo', 'oculto'] as const
export type SituacaoDoEstabelecimento = (typeof SITUACOES_DO_ESTABELECIMENTO)[number]
export const ehSituacaoDoEstabelecimento = (v: unknown): v is SituacaoDoEstabelecimento => SITUACOES_DO_ESTABELECIMENTO.includes(v as SituacaoDoEstabelecimento)

export type CanalDaAdesao = 'site' | 'whatsapp'
/** A origem da visita, como a newsletter guarda (lib/newsletter/origem-da-visita.ts). */
export type VisitaDoCadastro = { medicao: boolean | null; fonte: string | null; meio: string | null; campanha: string | null; anuncio: 'google' | 'meta' | null }

export type EstabelecimentoNoBanco = Adesao & {
  id: string; codigo: string; lat: number | null; lng: number | null; situacao: SituacaoDoEstabelecimento; acessos: number; criadoEm: string
  canal: CanalDaAdesao; whatsapp: string | null; confirmadoEm: string | null; confirmadoPor: string | null; ativadoEm: string | null; visita: VisitaDoCadastro
  /** O contato depois do cartaz (lib/captacao/contato.ts): quando o dono parou as mensagens, a última renovação anual e quando ela venceu. */
  contatoParadoEm: string | null; renovadoEm: string | null; renovacaoVencidaEm: string | null
  /** O código de quem indicou este cadastro, quando veio pelo link "Indique o vizinho". */
  indicadoPor: string | null
}

/**
 * O que o mapa público recebe de cada ponto. Nada do responsável sai daqui, e
 * as leituras de cada casa também não: o mapa não vira ranking (quem quer subir
 * leria o próprio QR cem vezes). O total da campanha sai somado.
 */
export type PontoDoMapa = { nome: string; endereco: string; bairro: string; cidade: string; lat: number; lng: number; desde: string }
export type DadosDoMapa = { participantes: number; noMapa: number; acessos: number; pontos: PontoDoMapa[] }

/**
 * O mapa público. "Participantes" são os cadastros ativados: confirmados e com
 * o QR do cartaz lido pelo menos uma vez, a prova de que o cartaz está na
 * parede. Só aparece o ponto de quem autorizou e tem endereço localizado, do
 * que ativou há mais tempo para o mais novo. Quem não respondeu à conferência
 * anual (renovacaoVencidaEm) sai do mapa e da contagem até voltar.
 */
export function dadosDoMapa(lista: EstabelecimentoNoBanco[]): DadosDoMapa {
  const ativados = lista.filter((e) => e.situacao === 'ativo' && e.ativadoEm && !e.renovacaoVencidaEm)
  const pontos = ativados
    .filter((e) => e.no_mapa && pontoValido(e.lat, e.lng))
    .sort((a, b) => a.ativadoEm!.localeCompare(b.ativadoEm!) || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((e) => ({ nome: e.nome, endereco: e.endereco, bairro: e.bairro, cidade: e.cidade, lat: e.lat!, lng: e.lng!, desde: e.ativadoEm!.slice(0, 10) }))
  return { participantes: ativados.length, noMapa: pontos.length, acessos: ativados.reduce((s, e) => s + e.acessos, 0), pontos }
}

// ---------------------------------------------------------------- o funil, para a tela da equipe

/** Em que marco o cadastro está. A ordem é a do funil. */
export type EtapaDoFunil = 'cadastrado' | 'confirmado' | 'ativado'
export const etapaDoFunil = (e: Pick<EstabelecimentoNoBanco, 'confirmadoEm' | 'ativadoEm'>): EtapaDoFunil => (e.ativadoEm ? 'ativado' : e.confirmadoEm ? 'confirmado' : 'cadastrado')

/** De onde o cadastro veio, numa palavra, para agrupar. Sem "sim" para estatística no aviso de cookies, não se sabe. */
export function rotuloDaOrigem(e: Pick<EstabelecimentoNoBanco, 'canal' | 'visita'>): string {
  if (e.canal === 'whatsapp') return 'WhatsApp'
  const v = e.visita
  if (!v || v.medicao !== true) return 'Site (origem não informada)'
  if (v.anuncio === 'google') return 'Anúncio do Google'
  if (v.anuncio === 'meta') return 'Anúncio da Meta'
  if (v.fonte) return `Site, vindo de ${v.fonte}${v.meio ? ` (${v.meio})` : ''}`
  return 'Site (chegada direta ou busca)'
}

export type LinhaDoFunil = { origem: string; cadastrados: number; confirmados: number; ativados: number }
export type Funil = { total: LinhaDoFunil; porOrigem: LinhaDoFunil[] }

/** Quantos passaram de cada marco, no total e por origem. Cadastro oculto pela equipe fica de fora. */
export function funilDosEstabelecimentos(lista: EstabelecimentoNoBanco[]): Funil {
  const total: LinhaDoFunil = { origem: 'Todos', cadastrados: 0, confirmados: 0, ativados: 0 }
  const grupos = new Map<string, LinhaDoFunil>()
  for (const e of lista) {
    if (e.situacao !== 'ativo') continue
    const origem = rotuloDaOrigem(e)
    const g = grupos.get(origem) ?? { origem, cadastrados: 0, confirmados: 0, ativados: 0 }
    grupos.set(origem, g)
    for (const l of [total, g]) {
      l.cadastrados++
      if (e.confirmadoEm) l.confirmados++
      if (e.ativadoEm) l.ativados++
    }
  }
  return { total, porOrigem: [...grupos.values()].sort((a, b) => b.cadastrados - a.cadastrados || a.origem.localeCompare(b.origem, 'pt-BR')) }
}

// ---------------------------------------------------------------- confirmação (e-mail e WhatsApp)

/** O link do e-mail: a chave tem 32 caracteres hexadecimais (16 bytes sorteados na rota). */
export const ehChaveDeEmail = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)
export const TAMANHO_DA_CHAVE_DO_WHATSAPP = 8
const CHAVE_DO_WHATSAPP = /(?:^|[^A-Za-z0-9])([A-HJKMNP-Z2-9]{8})(?![A-Za-z0-9])/

/** A chave da mensagem pronta do WhatsApp, do mesmo alfabeto do código do QR (quem chama usa crypto.randomBytes). */
export function chaveDeBytes(bytes: Uint8Array): string | null {
  const teto = 256 - (256 % ALFABETO_DO_CODIGO.length)
  let chave = ''
  for (const b of bytes) {
    if (b >= teto) continue
    chave += ALFABETO_DO_CODIGO[b % ALFABETO_DO_CODIGO.length]
    if (chave.length === TAMANHO_DA_CHAVE_DO_WHATSAPP) return chave
  }
  return null
}

/** A mensagem que o botão "Confirmar pelo WhatsApp" deixa pronta. O bot acha a chave por `chaveNaMensagem`. */
export const mensagemDeConfirmacao = (chave: string) => `Confirmar meu cadastro na Campanha do Desengasgo: ${chave}`
/** A mensagem que o botão "Cadastrar pelo WhatsApp" deixa pronta: a pessoa completa com o CNPJ. */
export const MENSAGEM_DE_CADASTRO = 'Quero cadastrar meu estabelecimento na Campanha do Desengasgo. CNPJ: '
export const linkDoWhatsapp = (numeroDaCampanha: string, texto: string) => `https://wa.me/${numeroDaCampanha.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`

/** O número só da campanha, como a tela de Captação o vê. null: ainda não foi configurado. */
export type WhatsappDaCampanha = { numero: string | null; recebimento: 'ligado' | 'desligado' | 'outro_endereco' | 'desconhecido' } | null

const falaDaCampanha = (texto: string) => /desengasg/i.test(texto)

/** A chave de confirmação numa mensagem que fala da campanha. Sem a palavra "desengasgo", não é conosco. */
export function chaveNaMensagem(texto: string | null | undefined): string | null {
  const t = String(texto ?? '')
  if (!falaDaCampanha(t)) return null
  return t.match(CHAVE_DO_WHATSAPP)?.[1] ?? null
}

/**
 * O CNPJ numa mensagem que chegou ao número da campanha: sozinho ou no meio da frase, com ou sem pontuação. O número é
 * só da campanha, então não se exige a palavra "desengasgo"; o dígito verificador separa o CNPJ de outro número comprido.
 */
export function cnpjNaMensagem(texto: string | null | undefined): string | null {
  for (const achado of String(texto ?? '').matchAll(/(?<!\d)\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?!\d)/g)) {
    const cnpj = cnpjValido(achado[0])
    if (cnpj) return cnpj
  }
  return null
}

/** Os botões da resposta do bot: confirmar com ou sem o mapa. O id leva o CNPJ, para a conversa não guardar estado. */
export const idDoBotaoDaAdesao = (noMapa: boolean, cnpj: string) => `dsg:${noMapa ? 'm' : 's'}:${cnpj}`
export function lerBotaoDaAdesao(texto: string | null | undefined): { noMapa: boolean; cnpj: string } | null {
  const m = String(texto ?? '').trim().match(/^dsg:([ms]):(\d{14})$/)
  const cnpj = m ? cnpjValido(m[2]) : null
  return m && cnpj ? { noMapa: m[1] === 'm', cnpj } : null
}

/** Cadastros por dia a partir de um mesmo número de WhatsApp (uma rede cadastra várias lojas). */
export const LIMITE_DE_ADESOES_POR_NUMERO = 6

/** O que a base pública da Receita devolveu, do jeito que o cadastro usa. */
export type EmpresaDaAdesao = { cnpj: string; razaoSocial: string; nomeFantasia: string; endereco: string; municipio: string; uf: string; cep: string; ativa: boolean }

const emCaixaDeTitulo = (t: string) => t.toLocaleLowerCase('pt-BR').replace(/(^|[\s(/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('pt-BR'))
  .replace(/\b(De|Da|Do|Das|Dos|E)\b/g, (m) => m.toLowerCase())

/** A base da Receita vem em maiúsculas; o nome e o endereço saem em caixa de título, e o nome fantasia vem antes da razão social. */
export const dadosDaEmpresa = (e: EmpresaDaAdesao) => ({
  nome: emCaixaDeTitulo(e.nomeFantasia || e.razaoSocial).slice(0, 160),
  endereco: emCaixaDeTitulo(e.endereco).slice(0, 200),
  cidade: emCaixaDeTitulo(e.municipio).slice(0, 100),
  cep: e.cep || '',
})

/** O cadastro que nasce da conversa no WhatsApp: tudo da base pública, o contato é o número que escreveu. */
export function adesaoPeloWhatsapp(e: EmpresaDaAdesao, p: { nomeNoWhatsapp: string | null; noMapa: boolean }): Adesao {
  const d = dadosDaEmpresa(e)
  const responsavel = cadeia(p.nomeNoWhatsapp).slice(0, 120)
  return {
    nome: d.nome, cnpj: e.cnpj, responsavel: responsavel.length >= 2 ? responsavel : 'Responsável (pelo WhatsApp)', email: null, telefone: '',
    endereco: d.endereco, bairro: '', cidade: d.cidade, uf: UF_DA_CAMPANHA, cep: cepValido(d.cep), no_mapa: p.noMapa,
  }
}

/** As falas do bot. Texto puro do WhatsApp (asterisco = negrito). */
export const FALAS = {
  pedirCnpj: 'Campanha do Desengasgo, da Cruz Vermelha Brasileira Rio de Janeiro.\n\nPara cadastrar o seu bar, restaurante ou lanchonete e receber o QR do cartaz, mande só o *CNPJ* do estabelecimento.',
  cnpjNaoAchado: 'Não encontrei esse CNPJ na base da Receita Federal agora. Confira os números e mande de novo, ou faça o cadastro pelo site: https://cruzvermelhariodejaneiro.org/desengasgo/',
  foraDoEstado: (uf: string) => `Esse CNPJ é de ${uf || 'outro estado'}. Por enquanto a campanha cadastra só estabelecimentos do estado do Rio de Janeiro. O cartaz em PDF é gratuito para todo o Brasil: https://cruzvermelhariodejaneiro.org/rcp-e-manobra-de-heimlich/`,
  encerrada: 'A Campanha do Desengasgo foi encerrada e não recebe novos cadastros. O cartaz em PDF continua gratuito: https://cruzvermelhariodejaneiro.org/rcp-e-manobra-de-heimlich/',
  limite: 'Muitos cadastros vieram deste número hoje. Tente de novo amanhã ou escreva para contato@cruzvermelhariodejaneiro.org.',
  indisponivel: 'Não consegui concluir o cadastro agora. Tente de novo em instantes ou faça pelo site: https://cruzvermelhariodejaneiro.org/desengasgo/',
  suspenso: 'Este CNPJ já foi cadastrado e o cadastro está suspenso. Fale com a filial em contato@cruzvermelhariodejaneiro.org.',
  chaveNaoAchada: 'Não encontrei um cadastro esperando confirmação com esse código. Se você acabou de se cadastrar no site, toque de novo no botão "Confirmar pelo WhatsApp" da página, sem mudar a mensagem.',
  /** O que a pessoa lê antes de tocar no botão: o que foi achado e o que ela autoriza ao confirmar. */
  conferir: (d: { nome: string; endereco: string; cidade: string }) => `Encontrei na Receita Federal:\n\n*${d.nome}*\n${d.endereco}, ${d.cidade} - RJ\n\nAo confirmar, você declara que responde por este estabelecimento e aceita: ${ACEITE_DA_ADESAO}\n\nNo mapa: ${ACEITE_DO_MAPA}\n\nPolítica de privacidade: https://cruzvermelhariodejaneiro.org/privacidade/`,
  /** Sem os botões (fora do formato, aparelho antigo), a pessoa responde por escrito. */
  conferirSemBotao: (cnpj: string) => `\n\nPara confirmar, responda: desengasgo sim ${cnpj}\nPara confirmar sem aparecer no mapa: desengasgo sem mapa ${cnpj}`,
  feito: (d: { nome: string; codigo: string; ativado: boolean; jaExistia?: boolean }) => [
    d.jaExistia ? `*${d.nome}* já está na Campanha do Desengasgo.` : `Pronto. *${d.nome}* está na Campanha do Desengasgo.`,
    `Comprovante e QR do cartaz: ${urlDoComprovante(d.codigo)}`,
    `Código de participação: ${d.codigo}`,
    d.ativado ? '' : 'Falta um passo: imprima o cartaz com o QR, afixe em local visível e *leia o QR com o seu celular*. A primeira leitura ativa o cadastro e, se você autorizou, coloca o estabelecimento no mapa.',
    'O cartaz pronto para imprimir, já com o QR, está no comprovante. Para sair do mapa ou corrigir um dado, é só responder a esta conversa.',
  ].filter(Boolean).join('\n\n'),
} as const

/** A resposta escrita de quem não tem os botões: "desengasgo sim <cnpj>" ou "desengasgo sem mapa <cnpj>". */
export function lerRespostaEscrita(texto: string | null | undefined): { noMapa: boolean; cnpj: string } | null {
  const t = String(texto ?? '')
  const m = t.match(/desengasgo\s+(sim|sem\s+mapa)\s+([\d.\/-]{14,18})/i)
  const cnpj = m ? cnpjValido(m[2]) : null
  return m && cnpj ? { noMapa: /^sim$/i.test(m[1]), cnpj } : null
}

// ---------------------------------------------------------------- comprovante de participação

const diaPorExtenso = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

const ESTILO_DA_PAGINA = 'body{font-family:Inter,Arial,sans-serif;margin:0;padding:32px 20px 56px;color:#1a202c;line-height:1.6;background:#f7f7f8}main{max-width:620px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px}h1{font-size:26px;line-height:1.2;margin:0 0 6px}h2{font-size:20px;margin:28px 0 8px}p{font-size:17px;margin:10px 0}.olho{font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#cc0000;margin:0 0 8px}.dado{font-size:20px;font-weight:800;margin:14px 0 2px}.miudo{font-size:15px;color:#4a5568}.qr{display:block;width:220px;max-width:70%;height:auto;margin:14px 0;border:1px solid #e2e8f0;border-radius:12px;padding:10px;background:#fff}.botao{display:inline-flex;align-items:center;justify-content:center;text-align:center;min-height:52px;padding:8px 24px;line-height:1.3;border-radius:999px;background:#cc0000;color:#fff;font-weight:800;text-decoration:none;margin:6px 8px 6px 0}.vazado{background:#fff;color:#cc0000;border:2px solid #cc0000}.aviso{background:#fff8e6;border:1px solid #f0d58a;border-radius:12px;padding:12px 16px;font-size:16px}.ok{background:#e9f6ef;border:1px solid #9fd3b6;border-radius:12px;padding:12px 16px;font-size:16px}.passos{padding-left:22px;font-size:18px}.passos li{margin:12px 0}button.botao{font:inherit;font-weight:800;cursor:pointer}a{color:#a30000}.botao{color:#fff}.vazado{color:#cc0000}[hidden]{display:none!important}code{font-size:22px;font-weight:800;letter-spacing:.12em}.peca{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;border-top:1px solid #e2e8f0;padding:10px 0;margin:0;font-size:17px}.peca input[type=number]{font:inherit;width:76px;min-height:48px;padding:6px 10px;border:1px solid #a0aec0;border-radius:10px;margin-left:6px}.peca .botao{margin:0}.foto{border-top:1px solid #e2e8f0;padding-top:12px;margin-top:12px}.foto label{display:block;font-size:17px}.foto input[type=file]{font:inherit;display:block;width:100%;box-sizing:border-box;min-height:52px;padding:10px;margin:8px 0;border:1px dashed #a0aec0;border-radius:12px;background:#f7f7f8}.foto .aceite{display:flex;gap:12px;align-items:flex-start;font-size:15px;color:#4a5568;margin:12px 0}.foto .aceite input{flex:none;width:24px;height:24px;margin:2px 0 0}.foto .armadilha{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}.recado{border-radius:12px;padding:10px 14px;font-size:16px;background:#edf2f7}.recado[data-tipo=erro]{background:#fdecec;border:1px solid #f0a8a8}.foto-enviada{display:block;box-sizing:border-box;width:100%;max-width:420px;height:auto;border-radius:12px;border:1px solid #e2e8f0;margin:12px 0}button.botao:disabled{opacity:.6;cursor:default}'

export const moldura = (titulo: string, corpo: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapar(titulo)} | Campanha do Desengasgo</title><style>${ESTILO_DA_PAGINA}</style></head><body><main>${corpo}</main></body></html>`

export type DadosDoComprovante = {
  codigo: string; nome: string; cnpj: string; endereco: string; bairro: string; cidade: string; uf: string; criadoEm: string; acessos: number
  confirmadoEm: string | null; ativadoEm: string | null
}

/**
 * O comprovante que o e-mail e a conversa no WhatsApp apontam. `qrSvg` é o QR
 * do estabelecimento já desenhado (a rota gera); `urlDoQrParaBaixar` baixa o
 * mesmo QR em PNG, para a gráfica; com `?peca=` e `&n=`, o QR único de cada
 * peça (`pecas`, de lib/captacao/qr.ts). `modelos` (lib/captacao/modelos.ts):
 * os cartazes com a arte, que saem em PDF já com o QR da casa pela rota
 * `modelo`, ao lado da rota do QR.
 * `secaoDaFoto` (lib/captacao/fotos.ts): o pedido da foto do cartaz no lugar,
 * já montado pela rota, logo depois dos cartazes.
 *
 * Três estados, pelo marco do funil: cadastro ainda não confirmado (o QR
 * aparece, mas as leituras só contam depois da confirmação), confirmado sem
 * leitura (falta afixar e ler o QR) e ativado.
 */
export function paginaDoComprovante(d: DadosDoComprovante, qrSvg: string, urlDoQrParaBaixar: string, pecas: readonly { id: string; rotulo: string; exemplares: number }[] = [], modelos: readonly { id: string; rotulo: string; formato: string }[] = [], secaoDaFoto = ''): string {
  const urlDoModelo = `${urlDoQrParaBaixar.replace(/\/qr$/, '')}/modelo`
  const estado = !d.confirmadoEm
    ? `<p class="aviso"><strong>Falta confirmar o cadastro.</strong> Abra o e-mail que enviamos e toque em “Confirmar o cadastro”, ou use o botão “Confirmar pelo WhatsApp” da página da campanha. Enquanto isso, as leituras do QR não são contadas e o estabelecimento não aparece no mapa.</p>`
    : !d.ativadoEm
      ? `<p class="aviso"><strong>Falta ativar.</strong> Baixe o cartaz abaixo, imprima, afixe em local visível e leia o QR com o seu celular. A primeira leitura ativa o cadastro e, se você autorizou, coloca o estabelecimento no mapa.${secaoDaFoto ? ' Depois, <a href="#foto">envie uma foto do cartaz no lugar</a>.' : ''}</p>`
      : `<p class="ok">Cartaz ativo desde ${diaPorExtenso(d.ativadoEm)} · ${d.acessos.toLocaleString('pt-BR')} ${d.acessos === 1 ? 'leitura' : 'leituras'} do QR até agora. O número é de leituras do QR, não de pessoas que viram o cartaz.</p>`
  return moldura(`${d.nome} participa da campanha`, `<p class="olho">Campanha do Desengasgo</p>
<h1>${escapar(d.nome)} participa da Campanha do Desengasgo</h1>
<p>Desde ${diaPorExtenso(d.criadoEm)}, este estabelecimento está cadastrado na campanha da Cruz Vermelha Brasileira Rio de Janeiro que leva o cartaz do desengasgo a bares, restaurantes e lanchonetes.</p>
<p class="dado">${escapar(d.nome)}</p>
<p class="miudo">CNPJ ${cnpjFormatado(d.cnpj)}<br>${escapar(enderecoEmLinha(d))}</p>
<p class="miudo">Código de participação: <code>${d.codigo}</code></p>
${estado}
<p class="miudo">Este comprovante registra a participação na campanha. Ele não é um documento de fiscalização: a Lei nº 15.556/2026 manda afixar o cartaz “na forma do disposto em regulamento”, e a conferência do cumprimento da lei cabe ao poder público.</p>
${modelos.length ? `<h2>Baixe o cartaz</h2>
<p>O cartaz já sai com o QR deste estabelecimento. Escolha o modelo, baixe o PDF e imprima, ou mande para a gráfica.</p>
${modelos.map((m) => `<p class="peca"><span><strong>${escapar(m.rotulo)}</strong> <span class="miudo">${escapar(m.formato)}</span></span><a class="botao" href="${escapar(urlDoModelo)}?m=${m.id}">Baixar</a></p>`).join('\n')}
<p class="miudo">A4 imprime em qualquer impressora. A3 é o dobro do tamanho, para a gráfica.</p>` : ''}
${secaoDaFoto}
<h2>O QR deste estabelecimento</h2>
<p>É este código que está no cartaz. Quem aponta o celular abre o passo a passo do desengasgo, e a leitura entra na contagem do estabelecimento.</p>
${qrSvg.replace('<svg ', '<svg class="qr" role="img" aria-label="QR do cartaz deste estabelecimento" ')}
<p><a class="botao vazado" href="${escapar(urlDoQrParaBaixar)}">Baixar só o QR</a><a class="botao vazado" href="${SITE}/desengasgo/">Ver a campanha e o mapa</a></p>
<h2>Um QR para cada peça</h2>
<p>Para quem vai além do cartaz: cada peça tem o seu próprio QR. Assim você fica sabendo de onde vêm as leituras: do cartaz, do banheiro ou de cada mesa.</p>
${pecas.map((p) => p.exemplares > 1
    ? `<form class="peca" method="get" action="${escapar(urlDoQrParaBaixar)}"><input type="hidden" name="peca" value="${p.id}"><label><strong>${escapar(p.rotulo)}</strong> nº <input name="n" type="number" inputmode="numeric" min="1" max="${p.exemplares}" value="1" required></label><button class="botao vazado" type="submit">Baixar</button></form>`
    : `<p class="peca"><strong>${escapar(p.rotulo)}</strong><a class="botao vazado" href="${escapar(urlDoQrParaBaixar)}?peca=${p.id}">Baixar</a></p>`).join('\n')}
<p class="miudo">Em mesa, banheiro e balcão, troque o número para baixar um QR diferente para cada um (mesa 1, mesa 2…). São só os códigos, para aplicar na arte de cada peça.</p>`)
}

export const paginaDeComprovanteNaoEncontrado = () => moldura('Comprovante não encontrado', `<p class="olho">Campanha do Desengasgo</p>
<h1>Não encontramos este código</h1>
<p>O código pode ter sido digitado errado ou o cadastro foi retirado. Confira o código impresso no cartaz ou fale com a filial em contato@cruzvermelhariodejaneiro.org.</p>
<p><a class="botao" href="${SITE}/desengasgo/">Ir para a campanha</a></p>`)

// ---------------------------------------------------------------- a página que o QR do cartaz abre

/** As fontes do passo a passo: as mesmas do guia do site (docs/padrao-guias-gratuitos.md do site institucional). */
const FONTE_ADULTO = 'https://www.redcross.org/take-a-class/resources/learn-first-aid/adult-child-choking'
const FONTE_BEBE = 'https://www.redcross.org/take-a-class/resources/learn-first-aid/infant-choking'
const FONTE_FEDERACAO = 'https://www.ifrc.org/sites/default/files/2022-02/EN_GFARC_GUIDELINES_2020.pdf'

/** Os endereços dos botões da página do QR (lib/captacao/qr.ts monta, com ou sem o rastreio da visita). */
type Saidas = { guia: string; curso: string; doacao: string; cadastro: string; aviso: string | null }

/**
 * A página de um minuto que a leitura do QR abre, no celular, com o nome da
 * casa. O passo a passo repete, palavra por palavra, o resumo do guia do site
 * ("RCP e desengasgo: os passos em resumo"), com as fontes dele; mudou lá,
 * muda aqui. As saídas no fim: o guia completo, o curso, a doação, o botão de
 * compartilhar e o convite para o dono de outro estabelecimento se cadastrar.
 * `nome` nulo: código que não existe, cadastro oculto ou QR de lote; a pessoa
 * vê o passo a passo do mesmo jeito. `saidas`: os endereços dos botões, que
 * passam pela rota que marca o toque quando a leitura foi contada.
 */
export function paginaDoQr(nome: string | null, saidas: Saidas): string {
  const texto = 'Aprenda em 1 minuto o que fazer quando alguém engasga. Da Cruz Vermelha Brasileira Rio de Janeiro.'
  const h = (u: string) => escapar(u)
  return moldura('O que fazer quando alguém engasga', `<p class="olho">Campanha do Desengasgo</p>
<h1>Alguém engasgou? O que fazer</h1>
${nome ? `<p class="miudo">Você leu o cartaz de <strong>${escapar(nome)}</strong>, que participa da campanha da Cruz Vermelha Brasileira Rio de Janeiro.</p>` : '<p class="miudo">Campanha da Cruz Vermelha Brasileira Rio de Janeiro.</p>'}
<p class="aviso"><strong>É uma emergência agora?</strong> Peça a alguém para ligar <a href="tel:192">192</a> e comece a ajudar.</p>
<ol class="passos">
<li><strong>Engasgo leve:</strong> a pessoa tosse e fala. Incentive a tossir e fique ao lado, sem interferir.</li>
<li><strong>Engasgo grave em adulto ou criança com mais de 1 ano:</strong> até 5 tapas nas costas e até 5 compressões na barriga, alternando.</li>
<li><strong>Engasgo grave em bebê com menos de 1 ano:</strong> até 5 tapas nas costas e até 5 compressões no meio do peito, alternando.</li>
</ol>
<p class="miudo">Fontes: <a href="${FONTE_ADULTO}" rel="noopener">Cruz Vermelha Americana, engasgo em adulto e criança</a>; <a href="${FONTE_BEBE}" rel="noopener">engasgo em bebê</a>; <a href="${FONTE_FEDERACAO}" rel="noopener">diretrizes da Federação Internacional</a> (em inglês). Esta página não substitui um curso prático, com instrutor.</p>
<p><a class="botao" href="${h(saidas.guia)}">Ver o passo a passo completo</a></p>
<h2>Quer saber fazer de verdade?</h2>
<p>O que salva é a prática. A escola da filial tem cursos presenciais de primeiros socorros, e a doação mantém as ações gratuitas.</p>
<p><a class="botao vazado" href="${h(saidas.curso)}">Ver os cursos</a><a class="botao vazado" href="${h(saidas.doacao)}">Doar</a><button class="botao vazado" type="button" id="compartilhar" hidden>Compartilhar</button></p>
<h2>Tem um bar, restaurante ou lanchonete?</h2>
<p>O cartaz é gratuito e o cadastro leva um minuto.</p>
<p><a class="botao vazado" href="${h(saidas.cadastro)}">Cadastrar o meu estabelecimento</a></p>
<script>(function(){var b=document.getElementById('compartilhar');if(!b||!navigator.share)return;b.hidden=false;b.addEventListener('click',function(){var a=${JSON.stringify(saidas.aviso)};if(a){try{fetch(a,{method:'POST',keepalive:true}).catch(function(){})}catch(e){}}navigator.share({title:'O que fazer quando alguém engasga',text:${JSON.stringify(texto)},url:${JSON.stringify(DESTINO_DO_QR.replace('utm_medium=qr', 'utm_medium=compartilhar'))}}).catch(function(){});});})();</script>`)
}

// ---------------------------------------------------------------- a confirmação pelo link do e-mail

export const paginaDeConfirmado = (d: { nome: string; codigo: string; ativado: boolean }) => moldura('Cadastro confirmado', `<p class="olho">Campanha do Desengasgo</p>
<h1>Cadastro confirmado</h1>
<p><strong>${escapar(d.nome)}</strong> está na Campanha do Desengasgo.</p>
${d.ativado ? '' : '<p class="aviso"><strong>Falta um passo.</strong> Baixe o cartaz no comprovante, imprima, afixe em local visível e leia o QR com o seu celular. A primeira leitura ativa o cadastro e, se você autorizou, coloca o estabelecimento no mapa.</p>'}
<p><a class="botao" href="${urlDoComprovante(d.codigo)}">Abrir o comprovante e baixar o cartaz</a></p>`)

export const paginaDeConfirmacaoInvalida = () => moldura('Link de confirmação', `<p class="olho">Campanha do Desengasgo</p>
<h1>Este link não vale mais</h1>
<p>O link pode ter sido copiado pela metade, ou o cadastro foi retirado. Se o cadastro já foi confirmado, o comprovante continua no e-mail que enviamos.</p>
<p><a class="botao" href="${SITE}/desengasgo/">Ir para a campanha</a></p>`)

/** O e-mail do cadastro: o botão de confirmar, o comprovante e o QR, sem anexo. */
export function emailDaAdesao(d: { nome: string; responsavel: string; codigo: string; urlDeConfirmacao: string }): { assunto: string; html: string; texto: string } {
  const comprovante = urlDoComprovante(d.codigo)
  const primeiroNome = d.responsavel.split(' ')[0]
  return {
    assunto: `Confirme o cadastro de ${d.nome} na Campanha do Desengasgo`,
    texto: `Olá, ${primeiroNome}.\n\nRecebemos o cadastro de ${d.nome} na Campanha do Desengasgo.\n\n1. Confirme o cadastro: ${d.urlDeConfirmacao}\n2. Abra o comprovante e o QR do cartaz: ${comprovante}\n3. Afixe o cartaz e leia o QR com o seu celular. A primeira leitura ativa o cadastro.\n\nCódigo de participação: ${d.codigo}\n\nSe não foi você quem fez este cadastro, ignore esta mensagem: sem a confirmação, ele não vale.\n\nPara sair do mapa ou corrigir algum dado, responda a esta mensagem.\n\nCruz Vermelha Brasileira Rio de Janeiro`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1a202c;max-width:560px">
<p>Olá, ${escapar(primeiroNome)}.</p>
<p>Recebemos o cadastro de <strong>${escapar(d.nome)}</strong> na Campanha do Desengasgo. Falta confirmar:</p>
<p><a href="${escapar(d.urlDeConfirmacao)}" style="display:inline-block;background:#cc0000;color:#ffffff;font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:999px">Confirmar o cadastro</a></p>
<p>Depois, abra o <a href="${comprovante}">comprovante e o QR do cartaz</a>, afixe o cartaz e leia o QR com o seu celular. A primeira leitura ativa o cadastro.</p>
<p>Código de participação: <strong style="letter-spacing:2px">${d.codigo}</strong></p>
<p>Se não foi você quem fez este cadastro, ignore esta mensagem: sem a confirmação, ele não vale.</p>
<p>Para sair do mapa ou corrigir algum dado, responda a esta mensagem.</p>
<p>Cruz Vermelha Brasileira Rio de Janeiro</p>
</div>`,
  }
}
