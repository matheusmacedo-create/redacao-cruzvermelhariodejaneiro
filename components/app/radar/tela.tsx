'use client'

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react'
import { Check, Copy, ExternalLink, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { decidirNoRadar, desfazerNoRadar } from '@/app/actions/radar'
import {
  AREAS, FAIXAS, FILTROS_PADRAO, ORIGENS, STATUS, VEREDITOS,
  diaEHora, filtrar, hora, lerFiltros, linhaDaRodada, linkSeguro, motivosDoDescarte, separar, storyDoItem,
  type AlertaDoRadar, type DecisaoDoRadar, type Faixa, type Filtros, type ItemDoRadar, type LinhaDoHistorico, type RodadaDoRadar,
  type StatusDaDecisao, type StatusNoHistorico, type Veredito,
} from '@/lib/radar/regras'

/**
 * A tela do Radar: "Para decidir" (as três faixas) e "Histórico".
 *
 * Celular primeiro (AGENTS.md): cartões em vez de tabela, botões de 44 px,
 * uma coluna. A decisão aparece na hora (useOptimistic) e a página volta do
 * servidor com o nome de quem decidiu. Os filtros ficam guardados no
 * aparelho, como na página do piloto.
 */

const CHAVE_DOS_FILTROS = 'radar-filtros-v1'

const SELO_DA_FAIXA: Record<Faixa, string> = {
  agir: 'bg-primary text-primary-foreground',
  avaliar: 'bg-warning/20 text-warning-foreground',
  acompanhar: 'bg-muted text-muted-foreground',
}

const SELO_DO_VEREDITO: Record<Veredito, string> = {
  usar: 'bg-success/14 text-success',
  talvez: 'bg-warning/20 text-warning-foreground',
  nao: 'bg-muted text-muted-foreground',
}

const SELO_DO_STATUS: Record<StatusNoHistorico, string> = {
  aprovado: 'bg-success/14 text-success',
  recusado: 'bg-muted text-muted-foreground',
  feito: 'bg-info/12 text-info',
  expirado: 'bg-secondary text-muted-foreground',
}

const COR_DO_ALERTA: Record<AlertaDoRadar['cor'], string> = {
  verde: 'bg-green-600',
  amarelo: 'bg-yellow-400',
  laranja: 'bg-orange-500',
  vermelho: 'bg-red-600',
  cinza: 'bg-gray-400',
}

type Mudanca = { id: string; status: StatusDaDecisao | null }

export function TelaDoRadar({ itens, decisoes, rodada, alertas, agora, falhou }: {
  itens: ItemDoRadar[]
  decisoes: Record<string, DecisaoDoRadar>
  rodada: RodadaDoRadar | null
  alertas: AlertaDoRadar[]
  agora: number
  falhou: boolean
}) {
  const [aba, setAba] = useState<'decidir' | 'historico'>('decidir')
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_PADRAO)
  const [erro, setErro] = useState('')
  const [ocupados, setOcupados] = useState<string[]>([])
  const [, iniciar] = useTransition()

  const [vistas, aplicar] = useOptimistic(decisoes, (atual: Record<string, DecisaoDoRadar>, m: Mudanca) => {
    const proximo = { ...atual }
    if (m.status) proximo[m.id] = { status: m.status, em: new Date().toISOString(), porNome: 'Você' }
    else delete proximo[m.id]
    return proximo
  })

  // Lido depois de montar, para o servidor e o navegador desenharem igual na primeira vez.
  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CHAVE_DOS_FILTROS)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (guardado) setFiltros(lerFiltros(JSON.parse(guardado)))
    } catch { /* sem armazenamento: fica o padrão */ }
  }, [])

  function mudarFiltro(novo: Filtros) {
    setFiltros(novo)
    try { localStorage.setItem(CHAVE_DOS_FILTROS, JSON.stringify(novo)) } catch { /* idem */ }
  }

  function decidir(id: string, status: StatusDaDecisao | null) {
    setErro('')
    setOcupados((o) => [...o, id])
    iniciar(async () => {
      aplicar({ id, status })
      // A action devolve { erro } nas recusas, mas a rede pode cair no meio: sem o finally, os botões do item ficariam travados.
      try {
        const r = status ? await decidirNoRadar(id, status) : await desfazerNoRadar(id)
        if (r.erro) setErro(r.erro)
      } catch {
        setErro(status ? 'Não deu para gravar a decisão agora. Tente de novo em instantes.' : 'Não deu para desfazer agora. Tente de novo em instantes.')
      } finally {
        setOcupados((o) => o.filter((x) => x !== id))
      }
    })
  }

  const { pendentes, historico } = separar(itens, vistas, agora)
  const visiveis = filtrar(pendentes, filtros)

  return (
    <div className="flex flex-col gap-6 text-base">
      {falhou && <Aviso>Não deu para carregar parte do radar. Recarregue a página mais tarde.</Aviso>}
      {erro && <Aviso>{erro}</Aviso>}

      <p className="text-sm text-muted-foreground tabular-nums">{linhaDaRodada(rodada)}</p>

      {alertas.length > 0 && (
        <section aria-label="Alertas oficiais" className="grid gap-2 sm:grid-cols-3">
          {alertas.map((a) => (
            <Card key={a.id} className="grid gap-1 p-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{a.fonte}{a.verificadoEm ? ` · verificado às ${hora(a.verificadoEm)}` : ''}</span>
              <span className="flex items-center gap-2 text-lg font-semibold"><span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${COR_DO_ALERTA[a.cor]}`} />{a.nivel || 'Sem informação'}</span>
              {(a.detalhe || a.mudouEm || a.antes) && (
                <span className="text-sm text-muted-foreground">
                  {[a.detalhe, a.mudouEm ? `mudou às ${hora(a.mudouEm)}${a.antes ? ` · antes: ${a.antes}` : ''}` : a.antes ? `antes: ${a.antes}` : ''].filter(Boolean).join(' · ')}
                </span>
              )}
            </Card>
          ))}
        </section>
      )}

      <div data-ajuda="radar.abas" role="tablist" aria-label="O que ver" className="grid grid-cols-2 rounded-lg border border-border">
        {([['decidir', 'Para decidir', pendentes.length], ['historico', 'Histórico', historico.length]] as const).map(([chave, nome, total]) => (
          <button key={chave} type="button" role="tab" aria-selected={aba === chave} onClick={() => setAba(chave)}
            className={`flex min-h-12 items-center justify-center gap-2 px-3 text-base first:rounded-l-lg first:border-r first:border-border last:rounded-r-lg ${aba === chave ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
            {nome}<span className="rounded-full bg-muted px-2 text-sm tabular-nums text-foreground">{total}</span>
          </button>
        ))}
      </div>

      {aba === 'decidir' ? (
        <>
          <div data-ajuda="radar.filtros" className="flex flex-col gap-3">
            <GrupoDeFiltro rotulo="Origem" opcoes={['Todos', ...ORIGENS]} valor={filtros.origem} escolher={(v) => mudarFiltro({ ...filtros, origem: v as Filtros['origem'] })} />
            <GrupoDeFiltro rotulo="Área" opcoes={['Todas', ...AREAS]} valor={filtros.area} escolher={(v) => mudarFiltro({ ...filtros, area: v as Filtros['area'] })} />
          </div>

          {!itens.length ? (
            <Card className="p-8 text-center text-muted-foreground">Nenhum item ainda. A primeira rodada do radar grava os itens aqui.</Card>
          ) : (
            <div data-ajuda="radar.faixas" className="flex flex-col gap-8">
              {FAIXAS.map((f, iFaixa) => {
                const daFaixa = visiveis.filter((i) => i.faixa === f.chave)
                const haSemFiltro = pendentes.some((i) => i.faixa === f.chave)
                return (
                  <section key={f.chave} aria-label={f.nome} className="flex flex-col gap-3">
                    <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className={`rounded-md px-2.5 py-1 text-sm font-semibold uppercase tracking-wide ${SELO_DA_FAIXA[f.chave]}`}>{f.nome}</span>
                      <span className="text-sm font-normal text-muted-foreground">{daFaixa.length} {daFaixa.length === 1 ? 'item' : 'itens'} · {f.explica}</span>
                    </h2>
                    {daFaixa.length ? daFaixa.map((it, i) => (
                      <CartaoDoItem key={it.id} item={it} primeiro={iFaixa === faixaDoPrimeiro(visiveis) && i === 0} ocupado={ocupados.includes(it.id)} decidir={decidir} />
                    )) : (
                      <p className="text-sm text-muted-foreground">Nada nesta faixa{haSemFiltro ? ' com os filtros escolhidos' : ''}.</p>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <Historico linhas={historico} ocupados={ocupados} desfazer={(id) => decidir(id, null)} />
      )}

      <footer data-ajuda="radar.rodape" className="flex flex-col gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
        {rodada && (
          <>
            <p className="flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
              <span><b className="font-semibold text-foreground">{rodada.lidos}</b> itens lidos de {rodada.fontes} fontes</span>
              <span><b className="font-semibold text-foreground">{rodada.noRadar}</b> no radar</span>
              <span><b className="font-semibold text-foreground">{rodada.descartados}</b> descartados</span>
            </p>
            {motivosDoDescarte(rodada.motivos).length > 0 && (
              <p className="flex flex-wrap gap-x-5 gap-y-1 tabular-nums">{motivosDoDescarte(rodada.motivos).map((t) => <span key={t}>{t}</span>)}</p>
            )}
          </>
        )}
        <p>Nada aqui é publicado sozinho. Aprovar só marca o item para a equipe fazer a peça. Item sem decisão sai da lista depois de 3 dias e fica no histórico como expirado.</p>
      </footer>
    </div>
  )
}

/** Índice da primeira faixa com item visível: é nela que o tour aponta o cartão. */
function faixaDoPrimeiro(visiveis: ItemDoRadar[]) {
  return FAIXAS.findIndex((f) => visiveis.some((i) => i.faixa === f.chave))
}

function Aviso({ children }: { children: React.ReactNode }) {
  return <p role="status" className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-base text-destructive">{children}</p>
}

function GrupoDeFiltro({ rotulo, opcoes, valor, escolher }: { rotulo: string; opcoes: string[]; valor: string; escolher: (v: string) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{rotulo}</span>
      <div className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <button key={o} type="button" aria-pressed={valor === o} onClick={() => escolher(o)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-base ${valor === o ? 'border-foreground bg-foreground text-background' : 'border-border bg-background hover:bg-muted'}`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

function CartaoDoItem({ item, primeiro, ocupado, decidir }: { item: ItemDoRadar; primeiro: boolean; ocupado: boolean; decidir: (id: string, s: StatusDaDecisao) => void }) {
  const fonte = linkSeguro(item.link)
  const story = storyDoItem(item)
  return (
    <Card data-ajuda={primeiro ? 'radar.cartao' : undefined} className={`flex flex-col gap-3 p-4 ${item.faixa === 'agir' ? 'border-primary' : ''}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground tabular-nums">
        <span className="font-semibold text-foreground">{item.fonte}</span>
        {item.publicadoEm && <span>{hora(item.publicadoEm)}</span>}
        {item.tema && <span className="rounded bg-muted px-1.5">{item.tema}</span>}
        <span className="rounded bg-muted px-1.5">{item.area}</span>
        {item.aviso && <span className="rounded bg-warning/20 px-1.5 text-warning-foreground">{item.aviso}</span>}
      </div>
      <h3 className="text-xl font-semibold leading-snug text-balance">{item.titulo}</h3>
      {item.fato && <p className="max-w-prose">{item.fato}</p>}
      {item.sugestao && (
        <div className="max-w-prose rounded-lg bg-muted/60 px-3 py-2">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sugestão</span>
          {item.sugestao}
        </div>
      )}
      {story && <QuadroDoStory story={story} />}
      {item.veredito && (
        <div className="flex max-w-prose items-start gap-3 border-l-4 border-border pl-3">
          <span className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold ${SELO_DO_VEREDITO[item.veredito]}`}>{VEREDITOS[item.veredito]}</span>
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Avaliação do Claude</span>
            {item.motivo}
          </span>
        </div>
      )}
      <div data-ajuda={primeiro ? 'radar.acoes' : undefined} className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Button type="button" disabled={ocupado} onClick={() => decidir(item.id, 'aprovado')} className="min-h-11 text-base sm:px-4">Aprovar</Button>
        <Button type="button" variant="outline" disabled={ocupado} onClick={() => decidir(item.id, 'recusado')} className="min-h-11 text-base sm:px-4">Recusar</Button>
        <Button type="button" variant="outline" disabled={ocupado} onClick={() => decidir(item.id, 'feito')} className="min-h-11 text-base sm:px-4">Já feito</Button>
        {fonte && (
          <a href={fonte} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center gap-1.5 text-base underline underline-offset-4 sm:ml-auto">
            Abrir a fonte<ExternalLink className="size-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </Card>
  )
}

function QuadroDoStory({ story }: { story: NonNullable<ReturnType<typeof storyDoItem>> }) {
  return (
    <div className="flex max-w-prose flex-col gap-3 rounded-lg border border-dashed border-primary px-3 py-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Story (teste) · link para página nossa</span>
      <p className="whitespace-pre-line">{story.texto}</p>
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <BotaoCopiar valor={story.texto} rotulo="Copiar texto" />
        <a href={story.pagina} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center gap-1.5 underline underline-offset-4">
          Ver a página nossa<ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
      <LinkParaCopiar nome="Stories" valor={story.stories} />
      <LinkParaCopiar nome="X" valor={story.x} />
    </div>
  )
}

function LinkParaCopiar({ nome, valor }: { nome: string; valor: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm text-muted-foreground">
      Link para o {nome}
      <span className="flex gap-2">
        <input readOnly value={valor} onFocus={(e) => e.currentTarget.select()}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 text-sm text-foreground" />
        <BotaoCopiar valor={valor} rotulo="Copiar" />
      </span>
    </label>
  )
}

function BotaoCopiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [estado, setEstado] = useState<'' | 'ok' | 'falhou'>('')
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (relogio.current) clearTimeout(relogio.current) }, [])
  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor)
      setEstado('ok')
    } catch {
      setEstado('falhou')
    }
    // Um toque novo recomeça a contagem, para o "Copiado" não sumir antes da hora.
    if (relogio.current) clearTimeout(relogio.current)
    relogio.current = setTimeout(() => setEstado(''), 2000)
  }
  return (
    <Button type="button" variant="outline" onClick={copiar} className="min-h-11 shrink-0 text-base sm:px-4">
      {estado === 'ok' ? <Check className="size-4" /> : <Copy className="size-4" />}
      {estado === 'ok' ? 'Copiado' : estado === 'falhou' ? 'Selecione e copie' : rotulo}
    </Button>
  )
}

function Historico({ linhas, ocupados, desfazer }: { linhas: LinhaDoHistorico[]; ocupados: string[]; desfazer: (id: string) => void }) {
  if (!linhas.length) {
    return <Card className="p-8 text-center text-muted-foreground">Nenhuma decisão ainda. Aprove, recuse ou marque um item como feito para ele aparecer aqui.</Card>
  }
  return (
    <ul className="flex flex-col gap-2">
      {linhas.map((h) => {
        const faixa = FAIXAS.find((f) => f.chave === h.item.faixa)
        return (
          <li key={h.item.id}>
            <Card className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground tabular-nums">
                <span className={`rounded-md px-2 py-0.5 font-semibold ${SELO_DO_STATUS[h.status]}`}>{STATUS[h.status]}</span>
                <span>{diaEHora(h.quando)}</span>
                {h.porNome && <span>{h.porNome}</span>}
              </div>
              <p className="font-medium leading-snug">{h.item.titulo}</p>
              <p className="text-sm text-muted-foreground">{h.item.fonte}{faixa ? ` · ${faixa.nome}` : ''}</p>
              {h.decidido && (
                <Button type="button" variant="outline" disabled={ocupados.includes(h.item.id)} onClick={() => desfazer(h.item.id)} className="min-h-11 self-start text-base sm:px-4">
                  <Undo2 className="size-4" />Desfazer
                </Button>
              )}
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
