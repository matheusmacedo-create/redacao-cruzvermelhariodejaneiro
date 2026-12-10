/**
 * Confere o carimbo de tempo RFC 3161 com a reserva (lib/auditoria/tsa.ts)
 * contra as autoridades de verdade. Não toca no banco: carimba um texto de
 * teste e, com --gravar <pasta>, deixa o texto e o .tsr para o openssl conferir.
 *
 *   npx tsx scripts/conferir-carimbo-de-tempo.ts [--gravar pasta]
 */
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { autoridadesDeCarimbo, carimbarTempo, nomeDaAutoridade, TSA_PADRAO, TSA_RESERVAS } from '../lib/auditoria/tsa'

let falhas = 0
const confere = (nome: string, ok: boolean, detalhe = '') => {
  if (!ok) falhas++
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}${detalhe ? ` — ${detalhe}` : ''}`)
}
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

async function main() {
  // A lista de autoridades.
  confere('padrão: FreeTSA e as reservas', igual(autoridadesDeCarimbo({}), [TSA_PADRAO, ...TSA_RESERVAS]))
  confere('AUDITORIA_TSA_URL troca a principal', igual(autoridadesDeCarimbo({ AUDITORIA_TSA_URL: ' https://exemplo.org/tsr ' }), ['https://exemplo.org/tsr', ...TSA_RESERVAS]))
  confere('principal igual a uma reserva não repete', igual(autoridadesDeCarimbo({ AUDITORIA_TSA_URL: TSA_RESERVAS[0] }), TSA_RESERVAS))
  confere('AUDITORIA_TSA_RESERVAS troca as reservas', igual(autoridadesDeCarimbo({ AUDITORIA_TSA_RESERVAS: 'https://a.org/t, https://b.org/t' }), [TSA_PADRAO, 'https://a.org/t', 'https://b.org/t']))
  confere('reservas vazias ou "nenhuma" desligam a reserva', igual(autoridadesDeCarimbo({ AUDITORIA_TSA_RESERVAS: '' }), [TSA_PADRAO]) && igual(autoridadesDeCarimbo({ AUDITORIA_TSA_RESERVAS: 'nenhuma' }), [TSA_PADRAO]))

  const texto = `teste do carimbo de tempo ${new Date().toISOString()}\n`
  const hash = createHash('sha256').update(texto, 'utf8').digest()
  const pasta = process.argv.includes('--gravar') ? process.argv[process.argv.indexOf('--gravar') + 1] : null
  if (pasta) writeFileSync(join(pasta, 'texto.txt'), texto)

  // Cada autoridade, sozinha.
  for (const url of autoridadesDeCarimbo({})) {
    const nome = nomeDaAutoridade(url)
    try {
      const c = await carimbarTempo(hash, [url])
      const atraso = Math.abs(Date.now() - c.horario.getTime())
      confere(`${nome} carimba`, atraso < 5 * 60_000, `${c.horario.toISOString()}, série ${c.serie}`)
      if (pasta) writeFileSync(join(pasta, `${nome}.tsr`), c.tsr)
    } catch (causa) {
      console.log(`aviso ${nome} não carimbou agora — ${(causa as Error).message}`)
    }
  }

  // A reserva: uma principal que responde erro, uma que não existe, e a lista de verdade.
  const quebrada = 'https://freetsa.org/nao-existe'
  const c1 = await carimbarTempo(hash, [quebrada, ...TSA_RESERVAS])
  confere('principal com erro: a reserva atende', c1.autoridade === TSA_RESERVAS[0] && c1.falhas.length === 1, `${nomeDaAutoridade(c1.autoridade)}; ${c1.falhas.join('; ')}`)
  const c2 = await carimbarTempo(hash, [quebrada, ...TSA_RESERVAS])
  confere('quem acabou de falhar vai para o fim da fila', c2.autoridade === TSA_RESERVAS[0] && c2.falhas.length === 0)
  const c3 = await carimbarTempo(hash, ['https://tsa.invalid/tsr', 'https://freetsa.org/tambem-nao-existe', TSA_RESERVAS[1]])
  confere('duas falhas seguidas: a terceira atende', c3.autoridade === TSA_RESERVAS[1] && c3.falhas.length === 2, c3.falhas.join('; '))
  const todas = await carimbarTempo(hash).catch((e: Error) => e)
  confere('a lista de produção carimba', !(todas instanceof Error), todas instanceof Error ? todas.message : `${nomeDaAutoridade(todas.autoridade)}${todas.falhas.length ? `, depois de: ${todas.falhas.join('; ')}` : ''}`)
  const nenhuma = await carimbarTempo(hash, [quebrada, 'https://tsa.invalid/tsr']).catch((e: Error) => e)
  confere('nenhuma atende: erro com o motivo de cada uma', nenhuma instanceof Error && nenhuma.message.startsWith('Nenhuma autoridade de carimbo atendeu:'), nenhuma instanceof Error ? nenhuma.message : '')
  const uma = await carimbarTempo(hash, ['https://tsa.invalid/tsr']).catch((e: Error) => e)
  confere('uma só e falha: erro com o nome dela', uma instanceof Error && uma.message === 'A autoridade de carimbo tsa.invalid não foi alcançada.', uma instanceof Error ? uma.message : '')

  console.log(falhas ? `\n${falhas} conferência(s) falharam.` : '\nTudo conferido.')
  process.exit(falhas ? 1 : 0)
}

main()
