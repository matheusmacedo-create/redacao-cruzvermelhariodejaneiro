'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Landmark, Loader2, TriangleAlert } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { ARQUIVOS_POR_LOTE, CONFIRMACAO_DE_REGISTRO_REAL, chaveDoLote, loteNoPainel, resumoDoLote, type CampoDoLote, type EscritoNoLote, type LoteParaOAcervo } from '@/lib/envios/acervo'
import { cn } from '@/lib/utils'

export type AcervoDoEnvio = { inicial: LoteParaOAcervo; conferirImagem: boolean }

/** O que o painel diz da última rodada: o resumo do que foi ("3 fotos foram para o acervo.") e o que falhou. */
export type AvisoDaRodada = { resumo: string; falhas: string[] }
export const SEM_AVISO: AvisoDaRodada = { resumo: '', falhas: [] }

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
 * O aviso da rodada na tela: o que foi, com o caminho para o acervo num link de 44 px de altura, e a lista do que
 * falhou. É o mesmo no painel e no cartão da fila vazia da triagem da coleta, que fica no lugar do painel
 * quando a fila esvazia.
 */
export function AvisoDaRodadaNaTela({ aviso }: { aviso: AvisoDaRodada }) {
  if (!aviso.resumo && !aviso.falhas.length) return null
  return (
    <div className="flex flex-col gap-2">
      {aviso.resumo && (
        <>
          <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
            {aviso.resumo} Para publicar uma foto no site, falta escrever o texto alternativo dela na ficha.
          </p>
          {/* Um link com cara de botão, e não o Button: o Button daria ao link o papel de botão, e isto é navegação. */}
          <Link href="/acervo" className={cn(buttonVariants({ variant: 'outline' }), 'h-11 w-full text-foreground sm:w-fit')}>Abrir o acervo</Link>
        </>
      )}
      {aviso.falhas.length > 0 && (
        <ul className="flex flex-col gap-1 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
          {aviso.falhas.map((f, n) => <li key={n}>{f}</li>)}
        </ul>
      )}
    </div>
  )
}

/**
 * Mandar para o acervo as fotos e os vídeos marcados do envio (lib/envios/acervo.ts): a ficha vem
 * preenchida com o que a pessoa contou, quem cataloga confere uma vez, e ela vale para todos.
 * Um arquivo de cada vez, com o andamento na tela; o que falhar fica na lista e os outros seguem.
 *
 * O mesmo painel serve à Biblioteca e à triagem da coleta (`onde`). Nos três, nada vai sem a caixa
 * "são registros reais" marcada: o acervo não guarda ilustração nem imagem gerada por IA, e a action
 * recusa o lote sem a confirmação.
 *
 * A ficha da tela e a confirmação são contas do render, e não de um efeito: a ficha é a sugestão de
 * agora com o que a pessoa escreveu por cima (loteNoPainel), e a caixa só vale para o lote em que foi
 * marcada (chaveDoLote). Não existe um instante em que o lote novo apareça com a confirmação do antigo.
 */
export function ParaOAcervo({ mandarUm, marcados, acervo, textos = TEXTOS_DO_ENVIO, onde = 'envio', aoMudarOAviso }: {
  /**
   * O aviso da rodada, a cada vez que ele muda aqui dentro: ao abrir o painel, no começo e no fim de cada
   * rodada. Para a tela que tira o painel de cena quando a lista esvazia (a triagem da coleta) mostrar o
   * mesmo aviso no lugar dele. É chamado na hora, e não por efeito: vale mesmo se o painel já saiu da tela.
   */
  aoMudarOAviso?: (aviso: AvisoDaRodada) => void
  /**
   * A action que manda um arquivo (a do envio, a da Biblioteca ou a da coleta), com a posição dele entre os marcados.
   * `soDesteArquivo`: a falha é só deste arquivo (sumiu do Drive, por exemplo), e a rodada segue com os outros.
   */
  mandarUm: (arquivoId: string, lote: LoteParaOAcervo, posicao: number, total: number) => Promise<{ erro?: string; jaEstava?: boolean; soDesteArquivo?: boolean }>
  /** Os marcados que ainda não estão no acervo. */
  marcados: { id: string; nome: string; categoria: 'foto' | 'video' }[]
  acervo: AcervoDoEnvio
  textos?: { explicacao: string; semMarcados: string; descricao: string; data?: string }
  /** Em que tela o painel está: muda a marca da ajuda e, na coleta, a ficha recomeça a cada rodada completa. */
  onde?: 'envio' | 'biblioteca' | 'coleta'
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  // O que a pessoa escreveu, campo a campo. O campo em que ela não mexeu acompanha a sugestão.
  const [escrito, setEscrito] = useState<EscritoNoLote>({})
  // Para qual lote a caixa de registro real foi marcada (chaveDoLote). null: não foi.
  const [confirmadoPara, setConfirmadoPara] = useState<string | null>(null)
  const [andamento, setAndamento] = useState<{ feitos: number; total: number } | null>(null)
  const [aviso, setAviso] = useState<AvisoDaRodada>(SEM_AVISO)
  const lote = loteNoPainel(acervo.inicial, escrito)
  // A pessoa marcou ou desmarcou arquivos, ou a sugestão mudou: é outro lote, e a caixa aparece desmarcada
  // e o botão, desligado, no mesmo render em que o lote muda.
  const loteDeAgora = chaveDoLote(marcados.map((m) => m.id), acervo.inicial)
  const confirmado = confirmadoPara === loteDeAgora
  const mudar = (campo: CampoDoLote) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const texto = e.target.value
    setEscrito((atual) => ({ ...atual, [campo]: texto }))
  }
  const rodando = andamento !== null
  const total = marcados.length
  const demais = total > ARQUIVOS_POR_LOTE

  /** O aviso muda aqui e, na mesma hora, na tela que guarda a cópia dele. */
  function avisar(novo: AvisoDaRodada) {
    setAviso(novo)
    aoMudarOAviso?.(novo)
  }

  function abrir() {
    // Cada abertura pede a confirmação de novo. O resumo da rodada anterior sai da tela; o que falhou continua à vista.
    setConfirmadoPara(null)
    setAberto(true)
    avisar(aviso.falhas.length ? { resumo: '', falhas: aviso.falhas } : SEM_AVISO)
  }

  async function mandar() {
    // A trava de fato da confirmação: o botão já vem desligado sem ela, mas o pedido pode não vir do botão.
    // Só vale a caixa marcada para o lote que está na tela agora. O servidor confere de novo.
    if (!confirmado || rodando || !total) return
    // A rodada vai até o fim com os arquivos e a ficha desta hora, mesmo que a tela mude no meio.
    const ficha: LoteParaOAcervo = { ...lote, registroReal: true }
    const fila = marcados.slice(0, ARQUIVOS_POR_LOTE)
    avisar(SEM_AVISO)
    const erros: string[] = []
    let fotos = 0
    let passaram = 0
    let videos = 0
    setAndamento({ feitos: 0, total: fila.length })
    for (const [n, a] of fila.entries()) {
      // Queda de rede no meio: o arquivo entra na lista do que falhou e a rodada segue.
      const r = await mandarUm(a.id, ficha, n + 1, fila.length).catch(() => ({ erro: `${a.nome}: sem conexão. Tente de novo.` } as { erro?: string; jaEstava?: boolean; soDesteArquivo?: boolean }))
      if (r.erro) {
        erros.push(r.erro)
        // A ficha do lote está errada (título curto, data inválida): os outros falhariam igual. Vale enquanto
        // nenhum arquivo passou, e não só no primeiro: o primeiro pode já estar no acervo.
        if (passaram === 0 && !r.soDesteArquivo && !/cópia|ficha no acervo|conexão/.test(r.erro)) break
      } else if (!r.jaEstava) {
        passaram++
        if (a.categoria === 'video') videos++
        else fotos++
      }
      setAndamento({ feitos: n + 1, total: fila.length })
    }
    setAndamento(null)
    // Sem nada novo e com falha, não há resumo: só a lista do que falhou, e o painel continua aberto.
    const resumo = fotos + videos > 0 || !erros.length ? resumoDoLote(fotos, videos) : ''
    avisar({ resumo, falhas: erros })
    if (resumo) {
      setAberto(false)
      // Na triagem da coleta, a rodada seguinte é de outra ação: sem nada pendente, a ficha volta à sugestão.
      if (onde === 'coleta' && !erros.length) setEscrito({})
    }
    router.refresh()
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4" data-ajuda={onde === 'coleta' ? 'acervo.triagem-mandar' : onde === 'biblioteca' ? 'biblioteca.acervo' : 'envios.acervo'}>
      <div className="flex flex-col gap-1">
        <h2 className="text-sm font-semibold">Guardar no acervo</h2>
        <p className="text-xs text-muted-foreground">
          {textos.explicacao}
        </p>
      </div>

      <AvisoDaRodadaNaTela aviso={aviso} />

      {!aberto ? (
        <div className="flex flex-col gap-1.5">
          <Button variant="outline" className="h-11 w-full sm:w-fit" disabled={!total} onClick={abrir}>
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
            <Campo rotulo="Data da ação" ajuda={textos.data}>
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

          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border bg-background p-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]" checked={confirmado} onChange={(e) => setConfirmadoPara(e.target.checked ? loteDeAgora : null)} required disabled={rodando} />
            <span className="text-pretty">{CONFIRMACAO_DE_REGISTRO_REAL}.</span>
          </label>

          {demais && <p className="text-xs text-muted-foreground">Vão os {ARQUIVOS_POR_LOTE} primeiros; depois, mande os outros.</p>}
          {rodando && (
            <div className="flex flex-col gap-1" role="status" aria-live="polite">
              <p className="text-sm">Mandando {Math.min(andamento.feitos + 1, andamento.total)} de {andamento.total}… Não feche esta tela.</p>
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${(andamento.feitos / andamento.total) * 100}%` }} /></div>
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="h-11" disabled={rodando || !total || !confirmado}>
              {rodando ? <Loader2 className="size-4 animate-spin" /> : <Landmark className="size-4" />}
              {rodando ? 'Mandando…' : `Mandar ${Math.min(total, ARQUIVOS_POR_LOTE)} para o acervo`}
            </Button>
            <Button type="button" variant="ghost" className="h-11" disabled={rodando} onClick={() => setAberto(false)}>Cancelar</Button>
          </div>
          {!confirmado && !rodando && <p className="text-xs text-muted-foreground">O botão libera quando a confirmação acima estiver marcada.</p>}
        </form>
      )}
    </section>
  )
}
