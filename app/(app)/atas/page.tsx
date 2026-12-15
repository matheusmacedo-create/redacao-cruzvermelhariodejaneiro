import Link from 'next/link'
import { ChevronRight, Plus, Search, Signature } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/app/page-header'
import { campoClass } from '@/components/app/imprensa/campos'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { criarAta } from '@/app/actions/atas'
import { ESTADOS, TIPOS, dataCurta, ehEstado, lerCanonico, nomeDaReuniao, type EstadoDaAta, type Tipo } from '@/lib/atas/documento'
import { tituloDaArea } from '@/lib/navegacao'

export const metadata = { title: tituloDaArea('/atas') }

export const dynamic = 'force-dynamic'

const TETO = 3000

const CLASSE_DO_ESTADO: Record<EstadoDaAta, string> = {
  rascunho: 'bg-muted text-muted-foreground',
  em_assinatura: 'bg-warning/20 text-warning-foreground',
  assinada: 'bg-success/15 text-success',
  cancelada: 'bg-destructive/10 text-destructive',
}

type Linha = {
  id: string
  estado: string
  ano: number | null
  numero: number | null
  tipo: string
  carater: string | null
  titulo: string
  data_reuniao: string | null
  conteudo_canonico: string | null
  updated_at: string
  ata_assinantes: { user_id: string | null; estado: string }[]
}

/**
 * O livro de atas: todas as atas do espaço, da mais nova à mais antiga, com o
 * que espera a minha assinatura no topo. Nada sai daqui — cancelada continua
 * listada, com o número que usou. Em cartões, e não em tabela: a maior parte
 * da equipe abre no celular.
 */
export default async function AtasPage({ searchParams }: { searchParams: Promise<{ estado?: string; q?: string }> }) {
  const { estado: estadoParam, q } = await searchParams
  const context = await requireWorkspace()
  const supabase = await createClient()

  const linhas: Linha[] = []
  for (let de = 0; de < TETO; de += 1000) {
    const { data } = await supabase.from('atas')
      .select('id,estado,ano,numero,tipo,carater,titulo,data_reuniao,conteudo_canonico,updated_at,ata_assinantes(user_id,estado)')
      .eq('workspace_id', context.workspace.id)
      .order('ano', { ascending: false, nullsFirst: true }).order('numero', { ascending: false, nullsFirst: true }).order('updated_at', { ascending: false })
      .range(de, de + 999)
    linhas.push(...((data ?? []) as unknown as Linha[]))
    if (!data || data.length < 1000) break
  }

  const estado = estadoParam && ehEstado(estadoParam) ? estadoParam : null
  const termo = (q ?? '').trim().toLowerCase()
  const codigo = (l: Linha) => (l.numero && l.ano ? `${String(l.numero).padStart(3, '0')}/${l.ano}` : null)
  // Depois de emitida, o que vale é o texto congelado.
  const visivel = (l: Linha) => {
    const doc = lerCanonico(l.conteudo_canonico)
    const tipo = (doc?.tipo ?? (Object.hasOwn(TIPOS, l.tipo) ? l.tipo : 'outra')) as Tipo
    const carater = doc ? doc.carater : l.carater === 'ordinaria' || l.carater === 'extraordinaria' ? l.carater : null
    return { titulo: doc?.titulo ?? l.titulo, reuniao: nomeDaReuniao(tipo, carater), data: doc?.dataReuniao ?? l.data_reuniao }
  }
  const filtradas = linhas.filter((l) => (!estado || l.estado === estado)
    && (!termo || [codigo(l) ?? '', visivel(l).titulo, visivel(l).reuniao, dataCurta(visivel(l).data)].join(' ').toLowerCase().includes(termo)))
  const esperandoMim = linhas.filter((l) => l.estado === 'em_assinatura' && l.ata_assinantes.some((a) => a.user_id === context.user.id && a.estado === 'pendente'))
  const contagem = (e: EstadoDaAta | null) => (e ? linhas.filter((l) => l.estado === e).length : linhas.length)
  const link = (e: EstadoDaAta | null) => `/atas${e ? `?estado=${e}` : ''}${termo ? `${e ? '&' : '?'}q=${encodeURIComponent(q ?? '')}` : ''}`

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Atas"
        description="O registro das reuniões da filial: quem participou, o que se tratou e o que se decidiu. Numeradas por ano e assinadas com senha. Emitida não se apaga: cancelada fica guardada com o motivo."
        actions={<form action={criarAta}><Button data-ajuda="atas.nova" type="submit" className="min-h-11 w-full sm:w-auto"><Plus className="size-4" />Nova ata</Button></form>}
      />

      {esperandoMim.length > 0 && (
        <Card data-ajuda="atas.esperando" className="border-primary/40 bg-primary/5 p-0">
          <p className="flex items-center gap-2 border-b border-primary/20 px-4 py-3 text-sm font-semibold"><Signature className="size-4 text-primary" />Esperando a sua assinatura</p>
          <ul className="divide-y divide-primary/10">
            {esperandoMim.map((l) => (
              <li key={l.id}><Link href={`/atas/${l.id}`} className="flex min-h-11 items-center gap-3 px-4 py-3 text-sm hover:bg-primary/10">
                <span className="shrink-0 font-semibold tabular-nums">{codigo(l)}</span>
                <span className="min-w-0 flex-1 truncate">{visivel(l).titulo}</span>
                <span className="shrink-0 text-sm font-medium text-primary">Assinar →</span>
              </Link></li>
            ))}
          </ul>
        </Card>
      )}

      <div data-ajuda="atas.filtros" className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <nav className="flex overflow-x-auto rounded-lg border border-border" aria-label="Filtrar por estado">
          {([null, 'rascunho', 'em_assinatura', 'assinada', 'cancelada'] as (EstadoDaAta | null)[]).map((e) => (
            <Link key={e ?? 'todos'} href={link(e)} aria-current={estado === e ? 'page' : undefined}
              className={`flex min-h-11 shrink-0 items-center whitespace-nowrap border-r border-border px-3 text-sm last:border-r-0 ${estado === e ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
              {e ? ESTADOS[e].rotulo : 'Todas'}&nbsp;<span className="text-xs tabular-nums">({contagem(e)})</span>
            </Link>
          ))}
        </nav>
        <form className="relative min-w-52 flex-1" role="search">
          {estado && <input type="hidden" name="estado" value={estado} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input name="q" type="search" defaultValue={q ?? ''} placeholder="Buscar por número, assunto ou data" aria-label="Buscar atas" className={`${campoClass} pl-9`} />
        </form>
      </div>

      <div data-ajuda="atas.lista">
        {!filtradas.length ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">
            {linhas.length ? 'Nenhuma ata neste filtro.' : 'Nenhuma ata ainda. Escreva a primeira: ela ganha número quando for emitida para assinatura.'}
          </Card>
        ) : (
          <ul className="flex flex-col gap-2">
            {filtradas.map((l) => {
              const v = visivel(l)
              const e = ehEstado(l.estado) ? l.estado : 'rascunho'
              const assinadas = l.ata_assinantes.filter((a) => a.estado === 'assinado').length
              return (
                <li key={l.id}>
                  <Link href={`/atas/${l.id}`} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-primary/40 hover:bg-muted/30">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-semibold tabular-nums">{codigo(l) ?? <span className="font-normal italic text-muted-foreground">sem número</span>}</span>
                        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${CLASSE_DO_ESTADO[e]}`}>{ESTADOS[e].rotulo}</span>
                      </div>
                      <p className="mt-0.5 truncate font-medium">{v.titulo || <span className="italic text-muted-foreground">(sem assunto)</span>}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {[v.reuniao, v.data ? dataCurta(v.data) : null, l.ata_assinantes.length ? `${assinadas} de ${l.ata_assinantes.length} assinaturas` : null].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
