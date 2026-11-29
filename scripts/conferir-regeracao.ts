/**
 * Confere as duas decisões que encurtam "Regerar as páginas das matérias" (lib/publicacao/remessa.ts).
 * Rode com: npx tsx scripts/conferir-regeracao.ts
 *
 * - a página sobe sempre; a mídia igual à que já está na pasta (nome e tamanho) fica como está;
 * - sem a lista do servidor, sobe tudo;
 * - a fila anda em ordem com várias mãos, e o que foi começado é sempre um prefixo dela;
 * - acabou o tempo, ninguém começa item novo; mão que caiu para, e as outras seguem.
 */
import { filaEmOrdem, oQueSobe } from '../lib/publicacao/remessa'

let falhas = 0
const ok = (cond: boolean, msg: string) => { if (!cond) { falhas++; console.error('✗', msg) } else console.log('✓', msg) }
const igual = (a: unknown, b: unknown, msg: string) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` — veio ${JSON.stringify(a)}, esperado ${JSON.stringify(b)}`}`)
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function conferir() {
  // ── oQueSobe ──
  const arq = (nome: string, tamanho: number) => ({ nome, bytes: Buffer.alloc(tamanho, 1) })
  const remessa = [arq('capa.jpg', 100), arq('capa-480.webp', 30), arq('capa-960.webp', 60), arq('ouvir-0123456789ab.mp3', 500), arq('index.html', 200)]
  const nomes = (r: { sobem: { nome: string }[] }) => r.sobem.map((a) => a.nome)

  const tudoIgual = new Map([['capa.jpg', 100], ['capa-480.webp', 30], ['capa-960.webp', 60], ['ouvir-0123456789ab.mp3', 500], ['index.html', 200]])
  igual(nomes(oQueSobe(remessa, tudoIgual)), ['index.html'], 'tudo igual no servidor: só a página sobe (mesmo com o mesmo tamanho)')
  igual(oQueSobe(remessa, tudoIgual).ficam, 4, 'tudo igual no servidor: as quatro mídias ficam')

  const fotoMudou = new Map(tudoIgual).set('capa.jpg', 101)
  igual(nomes(oQueSobe(remessa, fotoMudou)), ['capa.jpg', 'index.html'], 'arquivo com outro tamanho sobe de novo, na ordem da remessa')

  const falta = new Map(tudoIgual); falta.delete('capa-960.webp')
  igual(nomes(oQueSobe(remessa, falta)), ['capa-960.webp', 'index.html'], 'arquivo que não está na pasta sobe')

  igual(nomes(oQueSobe(remessa, new Map())), remessa.map((a) => a.nome), 'pasta vazia (matéria nova): sobe tudo')
  igual(nomes(oQueSobe(remessa, null)), remessa.map((a) => a.nome), 'sem conseguir listar: sobe tudo')
  igual(oQueSobe(remessa, null).ficam, 0, 'sem conseguir listar: nada fica')
  igual(nomes(oQueSobe([arq('capa.jpg', 0)], new Map([['capa.jpg', 0]]))), [], 'arquivo vazio igual também fica')
  igual(nomes(oQueSobe([arq('INDEX.HTML', 5), arq('pagina.htm', 5)], new Map([['INDEX.HTML', 5], ['pagina.htm', 5]]))), ['INDEX.HTML', 'pagina.htm'], 'página sobe sempre, com qualquer caixa e .htm')

  // ── filaEmOrdem ──
  const itens = Array.from({ length: 10 }, (_, i) => i)

  // Três mãos, todas servindo: tudo é feito, cada item uma vez, e no máximo três ao mesmo tempo.
  {
    const feitos: number[] = []
    let juntas = 0, pico = 0
    const n = await filaEmOrdem(itens, ['a', 'b', 'c'], () => true, async (item) => {
      juntas++; pico = Math.max(pico, juntas)
      await espera(5 + (item % 3) * 5)
      juntas--; feitos.push(item)
      return true
    })
    igual(n, 10, 'três mãos: começou os dez')
    igual([...feitos].sort((x, y) => x - y), itens, 'três mãos: cada item feito uma vez')
    ok(pico === 3, `três mãos: três ao mesmo tempo (pico ${pico})`)
  }

  // Uma mão só: a ordem é a da fila.
  {
    const feitos: number[] = []
    await filaEmOrdem(itens, ['a'], () => true, async (item) => { await espera(1); feitos.push(item); return true })
    igual(feitos, itens, 'uma mão: na ordem da fila')
  }

  // O tempo acaba: ninguém começa item novo, e os começados são um prefixo, todos terminados.
  {
    const comecados: number[] = []
    const terminados = new Set<number>()
    let vistos = 0
    const n = await filaEmOrdem(itens, ['a', 'b', 'c'], () => vistos < 5, async (item) => {
      vistos++; comecados.push(item)
      await espera(10)
      terminados.add(item)
      return true
    })
    igual(n, 5, 'tempo esgotado: começou só cinco')
    igual(comecados, [0, 1, 2, 3, 4], 'tempo esgotado: os começados são o começo da fila')
    igual(terminados.size, 5, 'tempo esgotado: todo começado terminou antes de a fila devolver')
  }

  // Limite por índice (uma matéria por rodada, como no "narrar").
  {
    const n = await filaEmOrdem(itens, ['a', 'b', 'c'], (_item, indice) => indice < 1, async () => { await espera(5); return true })
    igual(n, 1, 'limite de uma por rodada vale mesmo com três mãos')
  }

  // Uma mão cai no primeiro item: as outras fazem o resto.
  {
    const porMao: Record<string, number[]> = { a: [], b: [], c: [] }
    const n = await filaEmOrdem(itens, ['a', 'b', 'c'], () => true, async (item, mao) => {
      await espera(3)
      porMao[mao].push(item)
      return mao !== 'a'
    })
    igual(n, 10, 'mão que caiu: as outras terminam a fila')
    igual(porMao.a.length, 1, 'mão que caiu: não pega mais nada depois de cair')
  }

  // Todas caem: o resto fica para a próxima rodada, sem virar falha.
  {
    const n = await filaEmOrdem(itens, ['a', 'b', 'c'], () => true, async () => { await espera(3); return false })
    igual(n, 3, 'todas as mãos caíram: só três começaram, o resto fica para depois')
  }

  // Fila vazia e nenhuma mão.
  igual(await filaEmOrdem([], ['a'], () => true, async () => true), 0, 'fila vazia: nada começa')
  igual(await filaEmOrdem(itens, [], () => true, async () => true), 0, 'sem mão nenhuma: nada começa')

  if (falhas) { console.error(`\n${falhas} conferência(s) falharam.`); process.exit(1) }
  console.log('\nTudo certo.')
}

conferir()
