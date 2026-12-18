import { PageHeader } from '@/components/app/page-header'
import { TelaDoRadar } from '@/components/app/radar/tela'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { todasAsLinhas } from '@/lib/supabase/paginar'
import { tituloDaArea } from '@/lib/navegacao'
import {
  AREAS, FAIXAS, ORIGENS, ehStatusDeDecisao,
  type AlertaDoRadar, type AreaDoRadar, type DecisaoDoRadar, type Faixa, type ItemDoRadar, type Origem, type RodadaDoRadar, type Veredito,
} from '@/lib/radar/regras'

export const metadata = { title: tituloDaArea('/radar') }

export const dynamic = 'force-dynamic'

/** A tela do piloto lia os 400 mais recentes; o resto continua no banco até fazer 60 dias. */
const TETO_DE_ITENS = 400

type LinhaDeItem = {
  id: string; rodada: string; publicado_em: string | null; faixa: string; origem: string; area: string; tema: string | null
  fonte: string; titulo: string; fato: string | null; sugestao: string | null; link: string; aviso: string | null
  veredito: string | null; motivo: string | null; link_nosso: string | null; story: string | null
}

/** Fora do componente: a regra de pureza do React não aceita Date.now() no corpo. */
const agoraEmMs = () => Date.now()

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)

/**
 * Radar CVB-RJ (substitui o "Radar de pautas" do Cérebro no menu, 17/12/2026).
 *
 * Avisos, notícias quentes e novidades do Movimento que a skill `radar` grava
 * duas vezes por dia (public.radar_gravar). A página só lê; as decisões da
 * equipe passam por app/actions/radar.ts. Regras e textos fixos em
 * lib/radar/regras.ts.
 */
export default async function RadarPage() {
  const context = await requireWorkspace()
  const supabase = await createClient()
  const ws = context.workspace.id

  const [itensR, decisoesR, rodadaR, alertasR] = await Promise.all([
    supabase.from('radar_itens')
      .select('id,rodada,publicado_em,faixa,origem,area,tema,fonte,titulo,fato,sugestao,link,aviso,veredito,motivo,link_nosso,story')
      .eq('workspace_id', ws).order('rodada', { ascending: false }).limit(TETO_DE_ITENS),
    // Todas, de mil em mil (ARQUITETURA §10.8): com duas rodadas por dia e 60 dias de guarda, passam de mil, e item
    // decidido cuja decisão ficasse de fora voltaria a parecer pendente. Uma linha por item (chave primária).
    todasAsLinhas<{ item_id: string; status: string; por: string | null; em: string }>((de, ate) =>
      supabase.from('radar_decisoes').select('item_id,status,por,em').eq('workspace_id', ws).order('item_id').range(de, ate)),
    supabase.from('radar_rodadas').select('quando,proxima,lidos,fontes,no_radar,descartados,motivos').eq('workspace_id', ws).order('quando', { ascending: false }).limit(1).maybeSingle(),
    supabase.from('radar_alertas').select('id,fonte,nivel,cor,detalhe,verificado_em,mudou_em,antes').eq('workspace_id', ws),
  ])

  const falhou = Boolean(itensR.error || decisoesR.error || rodadaR.error || alertasR.error)

  const itens: ItemDoRadar[] = ((itensR.data ?? []) as LinhaDeItem[])
    .filter((l) => FAIXAS.some((f) => f.chave === l.faixa))
    .map((l) => ({
      id: l.id,
      rodada: l.rodada,
      publicadoEm: l.publicado_em,
      faixa: l.faixa as Faixa,
      origem: (ORIGENS.includes(l.origem as Origem) ? l.origem : 'Imprensa') as Origem,
      area: (AREAS.includes(l.area as AreaDoRadar) ? l.area : 'Brasil') as AreaDoRadar,
      tema: l.tema ?? '',
      fonte: l.fonte,
      titulo: l.titulo,
      fato: l.fato ?? '',
      sugestao: l.sugestao ?? '',
      link: l.link,
      aviso: l.aviso,
      veredito: (l.veredito === 'usar' || l.veredito === 'talvez' || l.veredito === 'nao' ? l.veredito : null) as Veredito | null,
      motivo: l.motivo,
      linkNosso: l.link_nosso,
      story: l.story,
    }))

  const linhasDeDecisao = (decisoesR.data ?? []) as { item_id: string; status: string; por: string | null; em: string }[]
  const autores = [...new Set(linhasDeDecisao.map((d) => d.por).filter((p): p is string => Boolean(p)))]
  const { data: perfis } = autores.length
    ? await supabase.from('profiles').select('id,full_name').in('id', autores)
    : { data: [] as { id: string; full_name: string | null }[] }
  const nomes = new Map((perfis ?? []).map((p) => [p.id, (p.full_name ?? '').trim()]))

  const decisoes: Record<string, DecisaoDoRadar> = {}
  for (const d of linhasDeDecisao) {
    if (!ehStatusDeDecisao(d.status)) continue
    decisoes[d.item_id] = { status: d.status, em: d.em, porNome: d.por ? nomes.get(d.por) || 'Alguém da equipe' : null }
  }

  const r = rodadaR.data as null | { quando: string; proxima: string | null; lidos: number; fontes: number; no_radar: number; descartados: number; motivos: Record<string, unknown> | null }
  const rodada: RodadaDoRadar | null = r
    ? {
        quando: r.quando, proxima: r.proxima, lidos: n(r.lidos), fontes: n(r.fontes), noRadar: n(r.no_radar), descartados: n(r.descartados),
        motivos: { repetidos: n(r.motivos?.repetidos), foraDoLexico: n(r.motivos?.foraDoLexico), antigos: n(r.motivos?.antigos), usoInterno: n(r.motivos?.usoInterno) },
      }
    : null

  const alertas: AlertaDoRadar[] = ((alertasR.data ?? []) as { id: string; fonte: string; nivel: string; cor: string; detalhe: string; verificado_em: string | null; mudou_em: string | null; antes: string | null }[])
    .map((a) => ({
      id: a.id, fonte: a.fonte, nivel: a.nivel, detalhe: a.detalhe, antes: a.antes, verificadoEm: a.verificado_em, mudouEm: a.mudou_em,
      cor: (['verde', 'amarelo', 'laranja', 'vermelho', 'cinza'].includes(a.cor) ? a.cor : 'cinza') as AlertaDoRadar['cor'],
    }))
    .sort((a, b) => ordemDoAlerta(a.id) - ordemDoAlerta(b.id))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Radar de pautas"
        description="Avisos oficiais, notícias quentes e novidades do Movimento que o radar achou nas fontes que acompanha. O radar sugere e a equipe decide: nada aqui é publicado sozinho."
      />
      <TelaDoRadar itens={itens} decisoes={decisoes} rodada={rodada} alertas={alertas} agora={agoraEmMs()} falhou={falhou} />
    </div>
  )
}

function ordemDoAlerta(id: string) {
  const i = ['inmet', 'cor', 'alerta-rio'].indexOf(id)
  return i < 0 ? 99 : i
}
