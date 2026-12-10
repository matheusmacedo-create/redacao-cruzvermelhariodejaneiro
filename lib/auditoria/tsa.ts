/**
 * Carimbo de tempo RFC 3161. Complementa o OpenTimestamps: sai na hora, com o
 * relógio de uma autoridade de carimbo, enquanto o Bitcoin leva horas. O pedido
 * leva só o SHA-256 do manifesto do lote; a resposta inteira vai ao site como
 * manifesto.json.tsr.
 *
 * A autoridade principal é a FreeTSA (gratuita). Ela é um serviço sem garantia
 * e já passou dias respondendo 500 (06 a 10/12/2026), então há reservas: quando
 * a principal falha, o pedido vai à seguinte da lista. AUDITORIA_TSA_URL troca a
 * principal; AUDITORIA_TSA_RESERVAS (endereços separados por vírgula) troca as
 * reservas, e vazia ou "nenhuma" desliga a reserva.
 *
 * Quem emitiu um carimbo se lê no próprio arquivo:
 *
 *   openssl ts -reply -in manifesto.json.tsr -token_out -out carimbo.p7
 *   openssl pkcs7 -inform DER -in carimbo.p7 -print_certs -noout
 *
 * E a conferência depende de quem emitiu. Da FreeTSA (certificados em
 * https://freetsa.org):
 *
 *   openssl ts -verify -data manifesto.json -in manifesto.json.tsr \
 *     -CAfile cacert.pem -untrusted tsa.crt
 *
 * Das reservas (DigiCert e Sectigo), cuja raiz já vem no sistema operacional
 * (no Debian e no Ubuntu, /etc/ssl/certs/ca-certificates.crt):
 *
 *   openssl ts -verify -data manifesto.json -in manifesto.json.tsr \
 *     -CAfile /etc/ssl/certs/ca-certificates.crt
 */

import * as asn1js from 'asn1js'
import * as pkijs from 'pkijs'
import { randomBytes } from 'node:crypto'

export const TSA_PADRAO = 'https://freetsa.org/tsr'
/** A DigiCert só atende por http; o carimbo é assinado, então o transporte não pesa. */
export const TSA_RESERVAS = ['http://timestamp.digicert.com', 'https://timestamp.sectigo.com']
/** Por autoridade. A rotina tem 60 s para todos os lotes, e são até três autoridades. */
const ESPERA_MS = 8_000
/** Uma autoridade que falhou fica para o fim da fila por este tempo: os outros lotes da rodada não esperam por ela de novo. */
const DESCANSO_MS = 10 * 60_000
const OID_SHA256 = '2.16.840.1.101.3.4.2.1'

const ab = (u: Uint8Array): ArrayBuffer => u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer
const semZerosAEsquerda = (b: Buffer) => {
  let i = 0
  while (i < b.length - 1 && b[i] === 0) i++
  return b.subarray(i)
}

export function pedidoDeCarimbo(hash: Buffer, nonce: Buffer = randomBytes(8)): { der: Buffer; nonce: Buffer } {
  if (hash.length !== 32) throw new Error('O carimbo de tempo pede um SHA-256 de 32 bytes.')
  const n = Buffer.from(nonce)
  n[0] = (n[0] & 0x7f) || 1 // inteiro positivo, sem zero à esquerda
  const pedido = new pkijs.TimeStampReq({
    version: 1,
    messageImprint: new pkijs.MessageImprint({
      hashAlgorithm: new pkijs.AlgorithmIdentifier({ algorithmId: OID_SHA256, algorithmParams: new asn1js.Null() }),
      hashedMessage: new asn1js.OctetString({ valueHex: ab(hash) }),
    }),
    nonce: new asn1js.Integer({ valueHex: ab(n) }),
    certReq: true,
  })
  return { der: Buffer.from(pedido.toSchema().toBER(false)), nonce: n }
}

export type CarimboDeTempo = { tsr: Buffer; horario: Date; serie: string }

/** Lê a resposta e confere que ela é do hash (e do nonce) pedidos. */
export function lerResposta(tsr: Buffer, hash: Buffer, nonce?: Buffer): CarimboDeTempo {
  const asn = asn1js.fromBER(ab(tsr))
  if (asn.offset === -1) throw new Error('A resposta da autoridade de carimbo não é DER válido.')
  const resposta = new pkijs.TimeStampResp({ schema: asn.result })
  const situacao = resposta.status.status
  if (situacao !== 0 && situacao !== 1) throw new Error(`A autoridade de carimbo recusou o pedido (situação ${situacao}).`)
  if (!resposta.timeStampToken) throw new Error('A autoridade de carimbo não devolveu o carimbo.')
  const assinado = new pkijs.SignedData({ schema: resposta.timeStampToken.content })
  const conteudo = assinado.encapContentInfo.eContent
  if (!conteudo) throw new Error('O carimbo veio sem conteúdo.')
  const info = new pkijs.TSTInfo({ schema: asn1js.fromBER(conteudo.getValue()).result })
  if (info.messageImprint.hashAlgorithm.algorithmId !== OID_SHA256) throw new Error('O carimbo não é de um SHA-256.')
  if (!Buffer.from(info.messageImprint.hashedMessage.valueBlock.valueHexView).equals(hash)) throw new Error('O carimbo de tempo é de outro hash.')
  if (nonce) {
    const recebido = info.nonce ? semZerosAEsquerda(Buffer.from(info.nonce.valueBlock.valueHexView)) : null
    if (!recebido || !recebido.equals(semZerosAEsquerda(nonce))) throw new Error('O nonce do carimbo de tempo não confere.')
  }
  return { tsr, horario: info.genTime, serie: Buffer.from(info.serialNumber.valueBlock.valueHexView).toString('hex') }
}

/** A lista de autoridades, na ordem em que são tentadas: a principal e as reservas, sem repetição. */
export function autoridadesDeCarimbo(env: Record<string, string | undefined> = process.env): string[] {
  const principal = env.AUDITORIA_TSA_URL?.trim() || TSA_PADRAO
  const reservas = env.AUDITORIA_TSA_RESERVAS === undefined
    ? TSA_RESERVAS
    : env.AUDITORIA_TSA_RESERVAS.split(',').map((u) => u.trim()).filter((u) => /^https?:\/\//i.test(u))
  return [...new Set([principal, ...reservas])]
}

/** O nome que aparece nos avisos: o endereço sem o protocolo e sem o caminho. */
export const nomeDaAutoridade = (url: string) => {
  try { return new URL(url).host } catch { return url }
}

async function pedirCarimbo(hash: Buffer, url: string): Promise<CarimboDeTempo> {
  const { der, nonce } = pedidoDeCarimbo(hash)
  const r = await fetch(url, {
    method: 'POST',
    body: new Uint8Array(der),
    headers: { 'Content-Type': 'application/timestamp-query', Accept: 'application/timestamp-reply', 'User-Agent': 'Redacao-CVB-RJ' },
    signal: AbortSignal.timeout(ESPERA_MS),
    cache: 'no-store',
  })
  if (!r.ok) throw new Error(`respondeu ${r.status}`)
  return lerResposta(Buffer.from(await r.arrayBuffer()), hash, nonce)
}

const falhouEm = new Map<string, number>()

const motivo = (causa: unknown) => {
  if (!(causa instanceof Error)) return String(causa)
  if (causa.name === 'TimeoutError') return 'não respondeu a tempo'
  // O fetch do Node diz só "fetch failed" para DNS, conexão recusada e TLS.
  if (causa.name === 'TypeError') return 'não foi alcançada'
  return causa.message
}

export type CarimboEmitido = CarimboDeTempo & {
  /** O endereço da autoridade que emitiu. */
  autoridade: string
  /** As autoridades tentadas antes, com o motivo de cada falha; vazio quando a principal atendeu. */
  falhas: string[]
}

/**
 * Pede o carimbo à principal e, se ela falhar, a cada reserva, na ordem. Só
 * lança quando nenhuma atendeu, com o motivo de cada uma na mensagem.
 */
export async function carimbarTempo(hash: Buffer, autoridades: string[] = autoridadesDeCarimbo()): Promise<CarimboEmitido> {
  const agora = Date.now()
  const descansando = (u: string) => agora - (falhouEm.get(u) ?? -Infinity) < DESCANSO_MS
  // Quem acabou de falhar vai para o fim, mas continua na fila: se todas falharam, tenta-se todas de novo.
  const fila = [...autoridades.filter((u) => !descansando(u)), ...autoridades.filter(descansando)]
  const falhas: string[] = []
  for (const url of fila) {
    try {
      const carimbo = await pedirCarimbo(hash, url)
      falhouEm.delete(url)
      return { ...carimbo, autoridade: url, falhas }
    } catch (causa) {
      falhouEm.set(url, Date.now())
      falhas.push(`${nomeDaAutoridade(url)} ${motivo(causa)}`)
    }
  }
  throw new Error(fila.length === 1
    ? `A autoridade de carimbo ${falhas[0]}.`
    : `Nenhuma autoridade de carimbo atendeu: ${falhas.join('; ')}.`)
}
