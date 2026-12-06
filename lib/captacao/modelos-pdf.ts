import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PDFDocument, rgb } from 'pdf-lib'
import { desenharQr } from '@/lib/pdf/desenho'
import type { Modelo } from './modelos'

/**
 * O modelo do cartaz com o QR de quem baixa (ARQUITETURA §7.41). A arte é a
 * oficial, sem mexer: o QR que veio nela é coberto de branco e o novo é
 * desenhado em vetor no mesmo lugar e do mesmo tamanho.
 *
 * Os arquivos entram no pacote da Vercel por `outputFileTracingIncludes`
 * (next.config.mjs).
 */

const PASTA = join(process.cwd(), 'lib', 'captacao', 'modelos')

// Uma leitura do disco por instância.
const cache = new Map<string, Promise<Uint8Array>>()
function arte(arquivo: string): Promise<Uint8Array> {
  let p = cache.get(arquivo)
  if (!p) {
    p = readFile(join(PASTA, arquivo)).then((b) => new Uint8Array(b))
    p.catch(() => cache.delete(arquivo))
    cache.set(arquivo, p)
  }
  return p
}

/** A arte como veio, com o QR dela (que abre o guia do site): o download público da página da campanha. */
export const arteDoModelo = (modelo: Modelo): Promise<Uint8Array> => arte(modelo.arquivo)

export async function gerarPdfDoModelo(modelo: Modelo, d: { urlNoQr: string; titulo: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(await arte(modelo.arquivo))
  const p = pdf.getPage(0)
  const { x, y, lado } = modelo.qr
  // Um ponto de folga para não sobrar a borda do QR da arte.
  p.drawRectangle({ x: x - 1, y: y - 1, width: lado + 2, height: lado + 2, color: rgb(1, 1, 1) })
  desenharQr(p, d.urlNoQr, x, y, lado, rgb(0.1, 0.1, 0.1))
  pdf.setTitle(d.titulo)
  pdf.setAuthor('Cruz Vermelha Brasileira Rio de Janeiro')
  pdf.setSubject(`${modelo.rotulo} (${modelo.formato}). O QR abre ${d.urlNoQr}`)
  return pdf.save()
}

/**
 * A resposta do download. Em fluxo, e não de uma vez: os modelos passam de
 * 4,5 MB, o teto da Vercel para resposta que não é transmitida.
 */
export function respostaDoPdf(pdf: Uint8Array, nomeDoArquivo: string, cache: string): Response {
  const PEDACO = 256 * 1024
  let de = 0
  const fluxo = new ReadableStream<Uint8Array>({
    pull(c) {
      if (de >= pdf.length) return c.close()
      c.enqueue(pdf.subarray(de, de + PEDACO))
      de += PEDACO
    },
  })
  return new Response(fluxo, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${nomeDoArquivo}"`, 'Cache-Control': cache } })
}
