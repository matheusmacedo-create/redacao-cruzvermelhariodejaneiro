'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Loader2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { campoClass } from '@/components/app/imprensa/comum'
import { Campo, FALHA_DE_REDE, diaEHora, recadoDe, type Recado } from '@/components/app/transparencia/comum'
import { criarLoteDeQr } from '@/app/actions/captacao'
import { PECAS, ROTULO_DA_PECA, parteDoTotal, type Fatia, type Peca, type ResumoDasVisitas } from '@/lib/captacao/qr'
import { inteiro, type SlugDaCampanha } from '@/lib/captacao/regras'

export type LoteNaTela = { codigo: string; lote: string; peca: Peca; leituras: number; cadastros: number; criadoEm: string }
export type LeiturasNaTela = {
  /** O período do resumo, em dias. */
  dias: number
  resumo: ResumoDasVisitas
  /** Passou do teto de leitura: o resumo é só das mais recentes. */
  cortado: boolean
  /** As casas e os lotes com mais leituras no período. */
  origens: { nome: string; total: number }[]
  lotes: LoteNaTela[]
  /** Quantos QRs únicos as casas já baixaram. */
  qrsDasCasas: number
}

/** Uma lista de barras: o rótulo, a barra na proporção da maior e o número. */
function Barras({ titulo, fatias, total, nota }: { titulo: string; fatias: Fatia[]; total: number; nota?: string }) {
  const maior = Math.max(1, ...fatias.map((f) => f.total))
  return (
    <Card className="flex flex-col gap-2 p-4">
      <h3 className="text-base font-semibold">{titulo}</h3>
      <ul className="flex flex-col gap-2">
        {fatias.map((f) => (
          <li key={f.id} className="text-sm">
            <div className="flex items-baseline justify-between gap-3"><span>{f.rotulo}</span><span className="shrink-0 tabular-nums"><strong>{inteiro(f.total)}</strong> <span className="text-muted-foreground">{parteDoTotal(f.total, total)}</span></span></div>
            <div className="mt-1 h-2.5 rounded-full bg-muted" aria-hidden><div className="h-2.5 rounded-full bg-primary" style={{ width: `${f.total ? Math.max(2, Math.round((f.total / maior) * 100)) : 0}%` }} /></div>
          </li>
        ))}
      </ul>
      {nota ? <p className="text-sm text-muted-foreground">{nota}</p> : null}
    </Card>
  )
}

/**
 * A aba "Leituras do QR": de qual peça, a que horas e de que aparelho vêm as
 * leituras, o que a pessoa tocou depois, e os lotes impressos por parceiros
 * (lib/captacao/qr.ts). Só contagem: nada identifica quem leu.
 */
export function LeiturasDoQr({ leituras: l, campanha, aoRecado }: { leituras: LeiturasNaTela; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [ocupado, iniciar] = useTransition()
  const [lote, setLote] = useState('')
  const [peca, setPeca] = useState<Peca>('mesa')
  const r = l.resumo
  const comToque = r.toques.filter((t) => t.id !== 'compartilhou')

  const criar = (e: React.FormEvent) => {
    e.preventDefault()
    iniciar(async () => {
      try {
        const resposta = await criarLoteDeQr(campanha, { lote, peca })
        aoRecado(recadoDe(resposta, 'Lote criado. Baixe o cartaz com parceiros, já com o QR do lote, ou só o QR para aplicar em outra peça.'))
        if (!resposta.erro) setLote('')
        router.refresh()
      } catch {
        aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-pretty text-sm text-muted-foreground">
        Cada QR impresso tem o seu próprio código: o cartaz, o banheiro e cada mesa de cada casa. Aqui aparece de onde vêm as leituras e o que a pessoa fez depois. O número é de leituras, não de pessoas: quem lê duas vezes conta duas. Nada identifica quem leu.
      </p>

      <ul className="grid gap-3 sm:grid-cols-3" data-ajuda="captacao-leituras-resumo">
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(r.total)}</p><p className="text-sm text-muted-foreground">leituras nos últimos {l.dias} dias</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(r.toques.find((t) => t.id === 'curso')?.total ?? 0)}</p><p className="text-sm text-muted-foreground">tocaram em “Ver os cursos”</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(l.qrsDasCasas)}</p><p className="text-sm text-muted-foreground">QRs de peças baixados pelas casas</p></Card></li>
      </ul>
      {l.cortado && <Card className="border-warning/50 bg-warning/5 p-4 text-sm">São muitas leituras no período: o resumo abaixo considera só as {inteiro(r.total)} mais recentes.</Card>}
      {!r.total && <Card className="p-6 text-center text-sm text-muted-foreground">Nenhuma leitura nos últimos {l.dias} dias. Quando alguém apontar o celular para um QR da campanha, aparece aqui.</Card>}

      {r.total > 0 && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Barras titulo="De qual peça" fatias={r.porPeca} total={r.total} nota="“QR geral da casa” é o código do comprovante, sem peça definida." />
          <Barras titulo="O que fizeram depois de ler" fatias={[...comToque, ...r.toques.filter((t) => t.id === 'compartilhou')]} total={r.total} nota="Cada linha conta leituras em que o botão foi tocado, uma vez por leitura." />
          <Barras titulo="A que horas" fatias={r.porFaixa} total={r.total} />
          <Barras titulo="Em que dia da semana" fatias={r.porDia} total={r.total} />
          <Barras titulo="De que aparelho" fatias={r.porAparelho} total={r.total} />
          <Barras titulo="Onde mais leram" fatias={l.origens.map((o, i) => ({ id: String(i), rotulo: o.nome, total: o.total }))} total={r.total} />
        </div>
      )}

      <section className="flex flex-col gap-3" data-ajuda="captacao-leituras-lotes">
        <h3 className="text-base font-semibold">Lotes de parceiros</h3>
        <p className="max-w-3xl text-pretty text-sm text-muted-foreground">Quando um parceiro imprime peças para distribuir a casas que ainda não se cadastraram, o lote ganha um QR só dele. Dá para ver quantas leituras cada lote rendeu e quantos cadastros nasceram dele.</p>
        <Card className="p-4">
          <form onSubmit={criar} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <Campo rotulo="Nome do lote (o parceiro e a remessa)" className="sm:flex-1">
              {(p) => <input {...p} className={campoClass} value={lote} onChange={(e) => setLote(e.target.value)} required minLength={2} maxLength={120} placeholder="Ex.: Sindicato dos bares, janeiro" />}
            </Campo>
            <Campo rotulo="Peça">
              {(p) => <select {...p} className={campoClass} value={peca} onChange={(e) => setPeca(e.target.value as Peca)}>{PECAS.map((x) => <option key={x.id} value={x.id}>{x.rotulo}</option>)}</select>}
            </Campo>
            <Button type="submit" className="min-h-11" disabled={ocupado}>{ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Plus className="size-4" aria-hidden />}Criar o QR do lote</Button>
          </form>
        </Card>
        {!l.lotes.length && <Card className="p-6 text-center text-sm text-muted-foreground">Nenhum lote ainda.</Card>}
        <ul className="flex flex-col gap-3">
          {l.lotes.map((x) => (
            <li key={x.codigo}>
              <Card className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">{x.lote}</p>
                  <p className="text-muted-foreground">{ROTULO_DA_PECA[x.peca]} · código {x.codigo} · criado em {diaEHora(x.criadoEm)}</p>
                  <p><strong className="tabular-nums">{inteiro(x.leituras)}</strong> {x.leituras === 1 ? 'leitura' : 'leituras'} · <strong className="tabular-nums">{inteiro(x.cadastros)}</strong> {x.cadastros === 1 ? 'cadastro veio' : 'cadastros vieram'} deste lote</p>
                </div>
                <div className="flex flex-wrap gap-2 self-start sm:self-center">
                  <Button variant="outline" className="min-h-11" render={<a href={`/captacao/qr-do-lote?codigo=${x.codigo}&cartaz=1`} />}><Download className="size-4" aria-hidden />Cartaz com parceiros</Button>
                  <Button variant="outline" className="min-h-11" render={<a href={`/captacao/qr-do-lote?codigo=${x.codigo}`} />}><Download className="size-4" aria-hidden />Só o QR</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
