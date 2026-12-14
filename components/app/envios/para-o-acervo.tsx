'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Landmark, Loader2, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ARQUIVOS_POR_LOTE, resumoDoLote, type LoteParaOAcervo } from '@/lib/envios/acervo'

export type AcervoDoEnvio = { inicial: LoteParaOAcervo; conferirImagem: boolean }

const campo = 'min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring'

function Campo({ rotulo, ajuda, children }: { rotulo: string; ajuda?: string; children: (id: string) => React.ReactNode }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">{rotulo}</label>
      {children(id)}
      {ajuda && <p className="text-xs text-muted-foreground">{ajuda}</p>}
    </div>
  )
}

const TEXTOS_DO_ENVIO = {
  explicacao: 'As fotos e os vídeos marcados ganham ficha no acervo da filial, já com o título, a data, o local e o crédito deste envio. Tudo entra privado: ir para o site é outro passo, na tela Acervo.',
  semMarcados: 'Marque as fotos e os vídeos que ainda não estão no acervo.',
  descricao: 'O que foi a ação, para quem e com quem. Para ir ao site, precisa de pelo menos 40 letras. Tire o que for interno.',
}

/**
 * Mandar para o acervo as fotos e os vídeos marcados do envio (lib/envios/acervo.ts): a ficha vem
 * preenchida com o que a pessoa contou, quem cataloga confere uma vez, e ela vale para todos.
 * Um arquivo de cada vez, com o andamento na tela; o que falhar fica na lista e os outros seguem.
 */
export function ParaOAcervo({ mandarUm, marcados, acervo, textos = TEXTOS_DO_ENVIO, daBiblioteca = false }: {
  /** A action que manda um arquivo (a do envio ou a da Biblioteca), com a posição dele entre os marcados. */
  mandarUm: (arquivoId: string, lote: LoteParaOAcervo, posicao: number, total: number) => Promise<{ erro?: string; jaEstava?: boolean }>
  /** Os marcados que ainda não estão no acervo. */
  marcados: { id: string; nome: string; categoria: 'foto' | 'video' }[]
  acervo: AcervoDoEnvio
  textos?: { explicacao: string; semMarcados: string; descricao: string }
  /** O painel está na Biblioteca (muda só a marca da ajuda). */
  daBiblioteca?: boolean
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [lote, setLote] = useState<LoteParaOAcervo>(acervo.inicial)
  const [andamento, setAndamento] = useState<{ feitos: number; total: number } | null>(null)
  const [falhas, setFalhas] = useState<string[]>([])
  const [resultado, setResultado] = useState('')
  const mudar = (chave: keyof LoteParaOAcervo) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLote((l) => ({ ...l, [chave]: e.target.value }))
  const rodando = andamento !== null
  const total = marcados.length
  const demais = total > ARQUIVOS_POR_LOTE

  async function mandar() {
    setFalhas([]); setResultado('')
    const fila = marcados.slice(0, ARQUIVOS_POR_LOTE)
    const erros: string[] = []
    let fotos = 0
    let passaram = 0
    let videos = 0
    setAndamento({ feitos: 0, total: fila.length })
    for (const [n, a] of fila.entries()) {
      // Queda de rede no meio: o arquivo entra na lista do que falhou e a rodada segue.
      const r = await mandarUm(a.id, lote, n + 1, fila.length).catch(() => ({ erro: `${a.nome}: sem conexão. Tente de novo.` } as { erro?: string; jaEstava?: boolean }))
      if (r.erro) {
        erros.push(r.erro)
        // A ficha do lote está errada (título curto, data inválida): os outros falhariam igual. Vale enquanto
        // nenhum arquivo passou, e não só no primeiro: o primeiro pode já estar no acervo.
        if (passaram === 0 && !/cópia|ficha no acervo|conexão/.test(r.erro)) break
      } else if (!r.jaEstava) {
        passaram++
        if (a.categoria === 'video') videos++
        else fotos++
      }
      setAndamento({ feitos: n + 1, total: fila.length })
    }
    setAndamento(null)
    setFalhas(erros)
    if (fotos + videos > 0 || !erros.length) {
      setResultado(resumoDoLote(fotos, videos))
      setAberto(false)
    }
    router.refresh()
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4" data-ajuda={daBiblioteca ? 'biblioteca.acervo' : 'envios.acervo'}>
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold">Guardar no acervo</h2>
        <p className="text-xs text-muted-foreground">
          {textos.explicacao}
        </p>
      </div>

      {resultado && (
        <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
          {resultado} Para publicar uma foto no site, falta escrever o texto alternativo dela na ficha.{' '}
          <Link href="/acervo" className="font-semibold underline underline-offset-4">Abrir o acervo</Link>
        </p>
      )}
      {falhas.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {falhas.map((f, n) => <li key={n}>{f}</li>)}
        </ul>
      )}

      {!aberto ? (
        <div className="flex flex-col gap-1.5">
          <Button variant="outline" className="h-11 w-full sm:w-fit" disabled={!total} onClick={() => { setAberto(true); setResultado('') }}>
            <Landmark className="size-4" />Mandar para o acervo{total ? ` (${total})` : ''}
          </Button>
          {!total && <p className="text-xs text-muted-foreground">{textos.semMarcados}</p>}
        </div>
      ) : (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void mandar() }}>
          {acervo.conferirImagem && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Quem enviou não confirmou a autorização de imagem de todas as pessoas. Guardar no acervo pode; antes de publicar no site, confira o termo assinado, sobretudo se aparece criança ou adolescente.</span>
            </p>
          )}
          <Campo rotulo="Título" ajuda={total !== 1 ? 'Cada arquivo recebe o título com o número dele: “… — foto 3”.' : undefined}>
            {(id) => <input id={id} className={campo} value={lote.titulo} onChange={mudar('titulo')} required minLength={3} maxLength={140} disabled={rodando} />}
          </Campo>
          <Campo rotulo="Descrição" ajuda={textos.descricao}>
            {(id) => <textarea id={id} className={campo} rows={4} value={lote.descricao} onChange={mudar('descricao')} maxLength={5000} disabled={rodando} />}
          </Campo>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Data da ação">
              {(id) => <input id={id} type="date" className={campo} value={lote.data} onChange={mudar('data')} disabled={rodando} />}
            </Campo>
            <Campo rotulo="Local">
              {(id) => <input id={id} className={campo} value={lote.local} onChange={mudar('local')} maxLength={200} disabled={rodando} />}
            </Campo>
            <Campo rotulo="Quem fotografou">
              {(id) => <input id={id} className={campo} value={lote.autoria} onChange={mudar('autoria')} maxLength={200} disabled={rodando} />}
            </Campo>
            <Campo rotulo="Crédito" ajuda="Como aparece ao lado da foto no site.">
              {(id) => <input id={id} className={campo} value={lote.credito} onChange={mudar('credito')} maxLength={200} disabled={rodando} />}
            </Campo>
          </div>
          <Campo rotulo="Palavras-chave" ajuda="Separe por vírgula: socorro, voluntariado, central do brasil.">
            {(id) => <input id={id} className={campo} value={lote.palavrasChave} onChange={mudar('palavrasChave')} disabled={rodando} />}
          </Campo>

          {demais && <p className="text-xs text-muted-foreground">Vão os {ARQUIVOS_POR_LOTE} primeiros; depois, mande os outros.</p>}
          {rodando && (
            <div className="flex flex-col gap-1" role="status" aria-live="polite">
              <p className="text-sm">Mandando {Math.min(andamento.feitos + 1, andamento.total)} de {andamento.total}… Não feche esta tela.</p>
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(andamento.feitos / andamento.total) * 100}%` }} /></div>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="h-11" disabled={rodando || !total}>
              {rodando ? <Loader2 className="size-4 animate-spin" /> : <Landmark className="size-4" />}
              {rodando ? 'Mandando…' : `Mandar ${Math.min(total, ARQUIVOS_POR_LOTE)} para o acervo`}
            </Button>
            <Button type="button" variant="ghost" className="h-11" disabled={rodando} onClick={() => setAberto(false)}>Cancelar</Button>
          </div>
        </form>
      )}
    </section>
  )
}
