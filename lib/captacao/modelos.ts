/**
 * Os modelos do cartaz da Campanha do Desengasgo (ARQUITETURA §7.41): a arte
 * oficial, em PDF, guardada em lib/captacao/modelos/. Cada download troca só o
 * QR do modelo pelo QR de quem baixa (lib/captacao/modelos-pdf.ts); o resto da
 * arte sai como veio.
 *
 * `qr`: onde o QR está na arte, em pontos do PDF (x e y do canto de baixo, à
 * esquerda, e o lado). **Trocou o arquivo da arte, meça de novo**: com a medida
 * errada o QR novo sai fora do lugar ou o antigo aparece por baixo.
 * `para`: 'casa' aparece no comprovante do estabelecimento; 'lote' tem os
 * espaços das logos dos parceiros e só sai na tela da equipe, no lote.
 *
 * Módulo puro, conferido por `npx tsx scripts/conferir-captacao-qr.ts`.
 */
export const MODELOS = [
  { id: 'retrato-a4', rotulo: 'Cartaz em pé', formato: 'A4', arquivo: 'retrato-a4.pdf', mm: [210, 297], qr: { x: 36.5, y: 33.25, lado: 59 }, para: 'casa' },
  { id: 'retrato-a3', rotulo: 'Cartaz em pé', formato: 'A3', arquivo: 'retrato-a3.pdf', mm: [297, 420], qr: { x: 51.75, y: 47.5, lado: 83.25 }, para: 'casa' },
  { id: 'paisagem-a4', rotulo: 'Cartaz deitado', formato: 'A4', arquivo: 'paisagem-a4.pdf', mm: [297, 210], qr: { x: 522.5, y: 63.25, lado: 59 }, para: 'casa' },
  { id: 'paisagem-a3', rotulo: 'Cartaz deitado', formato: 'A3', arquivo: 'paisagem-a3.pdf', mm: [420, 297], qr: { x: 739, y: 88.5, lado: 83.25 }, para: 'casa' },
  { id: 'retrato-a4-parceiros', rotulo: 'Cartaz em pé, com parceiros', formato: 'A4', arquivo: 'retrato-a4-parceiros.pdf', mm: [210, 297], qr: { x: 36.5, y: 81.25, lado: 59 }, para: 'lote' },
] as const

export type Modelo = (typeof MODELOS)[number]
export type IdDoModelo = Modelo['id']

export const modeloDe = (v: unknown): Modelo | null => MODELOS.find((m) => m.id === v) ?? null
/** Os modelos que o estabelecimento baixa no comprovante. */
export const MODELOS_DA_CASA = MODELOS.filter((m) => m.para === 'casa')
/**
 * Como cada modelo aparece na vitrine de downloads da página da campanha
 * (lib/captacao/pagina.ts): a miniatura (public/images/desengasgo/, uma por
 * posição, porque o A3 é o mesmo desenho do A4) e para que serve o tamanho.
 * **Trocou a arte, gere a miniatura de novo.**
 */
export const VITRINE_DOS_MODELOS = MODELOS_DA_CASA.map((m) => {
  const emPe = m.mm[0] < m.mm[1]
  return {
    id: m.id, rotulo: m.rotulo, formato: m.formato,
    miniatura: emPe ? 'cartaz-em-pe.webp' : 'cartaz-deitado.webp', largura: emPe ? 560 : 760, altura: emPe ? 791 : 538,
    paraQue: m.formato === 'A4' ? 'Imprime em qualquer impressora' : 'O dobro do tamanho, para a gráfica',
  }
})

/** O modelo do lote de um parceiro: o cartaz com os espaços das logos. */
export const MODELO_DO_LOTE: IdDoModelo = 'retrato-a4-parceiros'
