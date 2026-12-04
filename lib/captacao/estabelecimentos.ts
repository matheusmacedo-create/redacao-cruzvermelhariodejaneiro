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
 *  - Da leitura só fica a contagem do dia. Nada de quem leu é gravado.
 *
 * Módulo puro (sem banco, sem rede), conferido por
 * `npx tsx scripts/conferir-captacao.ts`.
 */

import { cepValido, cnpjFormatado, cnpjValido } from '@/lib/apis-publicas/regras'
import { normalizarEmail } from '@/lib/newsletter/inscricao'
import { escapar } from '@/lib/site/esqueleto'
import { lerTelefone } from './regras'

const SITE = 'https://cruzvermelhariodejaneiro.org'

// ---------------------------------------------------------------- código do QR

/** Sem 0/O, 1/I/L: o código é lido em voz alta ao telefone. A mesma lista do CHECK no banco. */
export const ALFABETO_DO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const TAMANHO_DO_CODIGO = 6
const CODIGO = /^[A-HJKMNP-Z2-9]{6}$/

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
/** Para onde a leitura do QR leva: o guia com o passo a passo das manobras. */
export const DESTINO_DO_QR = `${SITE}/rcp-e-manobra-de-heimlich/?utm_source=cartaz&utm_medium=qr&utm_campaign=desengasgo`

/** Leitura de robô (pré-visualização de link, buscador) não conta como acesso. */
export const ehRobo = (agente: string | null) =>
  !agente || /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|headless|lighthouse|monitor|uptime/i.test(agente)

// ---------------------------------------------------------------- adesão (formulário público)

/** Os aceites do cadastro, gravados como a pessoa leu. A página e a rota usam estas mesmas constantes. */
export const ACEITE_DA_ADESAO =
  'Autorizo a Cruz Vermelha Brasileira Rio de Janeiro a usar estes dados para registrar a participação do meu estabelecimento na Campanha do Desengasgo, '
  + 'gerar o cartaz com o código dele e entrar em contato comigo sobre a campanha.'
export const ACEITE_DO_MAPA =
  'Autorizo mostrar o nome, o endereço e o número de leituras do cartaz do meu estabelecimento no mapa público da campanha. Posso pedir para sair do mapa a qualquer momento.'

/** Por enquanto a campanha é só no estado do Rio de Janeiro. */
export const UF_DA_CAMPANHA = 'RJ'

export type Adesao = {
  nome: string; cnpj: string; responsavel: string; email: string; telefone: string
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
    dados: { nome, cnpj: cnpj!, responsavel, email: email!, telefone: telefone ?? '', endereco, bairro, cidade, uf: UF_DA_CAMPANHA, cep, no_mapa: marcada(campos.mapa) },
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

export type EstabelecimentoNoBanco = Adesao & {
  id: string; codigo: string; lat: number | null; lng: number | null; situacao: SituacaoDoEstabelecimento; acessos: number; criadoEm: string
}

/** O que o mapa público recebe de cada ponto. Nada do responsável sai daqui. */
export type PontoDoMapa = { nome: string; endereco: string; bairro: string; cidade: string; lat: number; lng: number; acessos: number; desde: string }
export type DadosDoMapa = { participantes: number; noMapa: number; acessos: number; pontos: PontoDoMapa[] }

/**
 * O mapa público: conta todo mundo que está ativo (participantes e leituras),
 * mas só mostra o ponto de quem autorizou e tem endereço localizado.
 */
export function dadosDoMapa(lista: EstabelecimentoNoBanco[]): DadosDoMapa {
  const ativos = lista.filter((e) => e.situacao === 'ativo')
  const pontos = ativos
    .filter((e) => e.no_mapa && pontoValido(e.lat, e.lng))
    .map((e) => ({ nome: e.nome, endereco: e.endereco, bairro: e.bairro, cidade: e.cidade, lat: e.lat!, lng: e.lng!, acessos: e.acessos, desde: e.criadoEm.slice(0, 10) }))
    .sort((a, b) => b.acessos - a.acessos || a.nome.localeCompare(b.nome, 'pt-BR'))
  return { participantes: ativos.length, noMapa: pontos.length, acessos: ativos.reduce((s, e) => s + e.acessos, 0), pontos }
}

// ---------------------------------------------------------------- comprovante de participação

const diaPorExtenso = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

const ESTILO_DA_PAGINA = 'body{font-family:Inter,Arial,sans-serif;margin:0;padding:32px 20px 56px;color:#1a202c;line-height:1.6;background:#f7f7f8}main{max-width:620px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px 24px}h1{font-size:26px;line-height:1.2;margin:0 0 6px}h2{font-size:20px;margin:28px 0 8px}p{font-size:17px;margin:10px 0}.olho{font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#cc0000;margin:0 0 8px}.dado{font-size:20px;font-weight:800;margin:14px 0 2px}.miudo{font-size:15px;color:#4a5568}.qr{display:block;width:220px;max-width:70%;height:auto;margin:14px 0;border:1px solid #e2e8f0;border-radius:12px;padding:10px;background:#fff}.botao{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:999px;background:#cc0000;color:#fff;font-weight:800;text-decoration:none;margin:6px 8px 6px 0}.vazado{background:#fff;color:#cc0000;border:2px solid #cc0000}.aviso{background:#fff8e6;border:1px solid #f0d58a;border-radius:12px;padding:12px 16px;font-size:16px}code{font-size:22px;font-weight:800;letter-spacing:.12em}'

const moldura = (titulo: string, corpo: string) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escapar(titulo)} | Campanha do Desengasgo</title><style>${ESTILO_DA_PAGINA}</style></head><body><main>${corpo}</main></body></html>`

export type DadosDoComprovante = { codigo: string; nome: string; cnpj: string; endereco: string; bairro: string; cidade: string; uf: string; criadoEm: string; acessos: number }

/**
 * O comprovante que o QR do rodapé do cartaz e o e-mail apontam. `qrSvg` é o
 * QR do estabelecimento já desenhado (a rota gera); `urlDoQrParaBaixar` baixa
 * o mesmo QR em PNG, para a gráfica. O cartaz com a arte entra depois.
 */
export function paginaDoComprovante(d: DadosDoComprovante, qrSvg: string, urlDoQrParaBaixar: string): string {
  return moldura(`${d.nome} participa da campanha`, `<p class="olho">Campanha do Desengasgo</p>
<h1>${escapar(d.nome)} participa da Campanha do Desengasgo</h1>
<p>Desde ${diaPorExtenso(d.criadoEm)}, este estabelecimento está cadastrado na campanha da Cruz Vermelha Brasileira Rio de Janeiro que leva o cartaz do desengasgo a bares, restaurantes e lanchonetes.</p>
<p class="dado">${escapar(d.nome)}</p>
<p class="miudo">CNPJ ${cnpjFormatado(d.cnpj)}<br>${escapar(enderecoEmLinha(d))}</p>
<p class="miudo">Código de participação: <code>${d.codigo}</code> · ${d.acessos.toLocaleString('pt-BR')} ${d.acessos === 1 ? 'leitura' : 'leituras'} do QR do cartaz até agora.</p>
<p class="aviso">Este comprovante registra a participação na campanha. Ele não é um documento de fiscalização: a Lei nº 15.556/2026 manda afixar o cartaz “na forma do disposto em regulamento”, e a conferência do cumprimento da lei cabe ao poder público.</p>
<h2>O QR deste estabelecimento</h2>
<p>É este código que vai no cartaz. Quem aponta o celular abre o passo a passo do desengasgo, e a leitura entra na contagem do estabelecimento.</p>
${qrSvg.replace('<svg ', '<svg class="qr" role="img" aria-label="QR do cartaz deste estabelecimento" ')}
<p><a class="botao" href="${escapar(urlDoQrParaBaixar)}">Baixar o QR</a><a class="botao vazado" href="${SITE}/desengasgo/">Ver a campanha e o mapa</a></p>
<p class="miudo">O cartaz pronto, com este QR, será enviado ao e-mail do cadastro assim que a arte for publicada.</p>`)
}

export const paginaDeComprovanteNaoEncontrado = () => moldura('Comprovante não encontrado', `<p class="olho">Campanha do Desengasgo</p>
<h1>Não encontramos este código</h1>
<p>O código pode ter sido digitado errado ou o cadastro foi retirado. Confira o código impresso no cartaz ou fale com a filial em contato@cruzvermelhariodejaneiro.org.</p>
<p><a class="botao" href="${SITE}/desengasgo/">Ir para a campanha</a></p>`)

/** O e-mail de confirmação do cadastro: o comprovante e o QR, sem anexo. */
export function emailDaAdesao(d: { nome: string; responsavel: string; codigo: string }): { assunto: string; html: string; texto: string } {
  const comprovante = urlDoComprovante(d.codigo)
  const primeiroNome = d.responsavel.split(' ')[0]
  return {
    assunto: `${d.nome} está na Campanha do Desengasgo`,
    texto: `Olá, ${primeiroNome}.\n\nO cadastro de ${d.nome} na Campanha do Desengasgo foi recebido.\n\nComprovante de participação e QR do cartaz: ${comprovante}\nCódigo de participação: ${d.codigo}\n\nO cartaz pronto, com o QR do estabelecimento, será enviado a este e-mail assim que a arte for publicada.\n\nPara sair do mapa ou corrigir algum dado, responda a esta mensagem.\n\nCruz Vermelha Brasileira Rio de Janeiro`,
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#1a202c;max-width:560px">
<p>Olá, ${escapar(primeiroNome)}.</p>
<p>O cadastro de <strong>${escapar(d.nome)}</strong> na Campanha do Desengasgo foi recebido.</p>
<p><a href="${comprovante}" style="display:inline-block;background:#cc0000;color:#ffffff;font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:999px">Abrir o comprovante e o QR do cartaz</a></p>
<p>Código de participação: <strong style="letter-spacing:2px">${d.codigo}</strong></p>
<p>O cartaz pronto, com o QR do estabelecimento, será enviado a este e-mail assim que a arte for publicada.</p>
<p>Para sair do mapa ou corrigir algum dado, responda a esta mensagem.</p>
<p>Cruz Vermelha Brasileira Rio de Janeiro</p>
</div>`,
  }
}
