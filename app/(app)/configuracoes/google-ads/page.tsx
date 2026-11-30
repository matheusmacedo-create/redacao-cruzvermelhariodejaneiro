import Link from 'next/link'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { BotaoConferirAgora } from '@/components/admin/ads-conferencia'
import { exigirAdministracao } from '@/lib/configuracoes/servidor'
import { createAdminClient } from '@/lib/supabase/admin'
import { conferenciasGravadas } from '@/lib/google/ads-rotina'
import { CTR_MINIMO, dolares, porcento, situacaoDoAnuncio, type Conferencia, type Taxa } from '@/lib/google/ads-conferencia'

export const metadata = { title: 'Google Ads — Configurações' }

const quando = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
const diaCurto = (data: string) => data.split('-').reverse().slice(0, 2).join('/')
const CORRESPONDENCIA: Record<string, string> = { EXACT: 'exata', PHRASE: 'frase', BROAD: 'ampla' }

function CaixaDaTaxa({ rotulo, t }: { rotulo: string; t: Taxa }) {
  const abaixo = t.ctr != null && t.ctr < CTR_MINIMO
  return (
    <div className={`rounded-lg border p-3 ${abaixo ? 'border-destructive/50 bg-destructive/5' : 'border-border'}`}>
      <p className="text-sm text-muted-foreground">{rotulo}</p>
      <p className={`text-3xl font-semibold ${abaixo ? 'text-destructive' : ''}`}>{porcento(t.ctr)}</p>
      <p className="text-sm text-muted-foreground">{t.cliques.toLocaleString('pt-BR')} cliques em {t.impressoes.toLocaleString('pt-BR')} vezes que o anúncio apareceu</p>
    </div>
  )
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h2 className="text-lg font-semibold">{titulo}</h2>
      {children}
    </Card>
  )
}

function Painel({ c }: { c: Conferencia }) {
  const o = c.ontemContraMedia
  const atencao = c.situacao === 'atencao'
  return (
    <div className="flex flex-col gap-4">
      <Card className={`flex flex-col gap-2 p-5 ${atencao ? 'border-destructive/60' : 'border-emerald-600/50'}`} data-ajuda="google-ads-conferencia.veredito">
        <p className="flex items-center gap-2 text-xl font-semibold">
          {atencao ? <AlertTriangle className="size-6 text-destructive" aria-hidden="true" /> : <CheckCircle2 className="size-6 text-emerald-600" aria-hidden="true" />}
          {atencao ? 'Precisa de atenção' : 'Tudo certo'}
        </p>
        <p className="text-sm text-muted-foreground">Conferido em {quando.format(new Date(c.geradaEm))}, olhando o dia {diaCurto(c.ontem)}.</p>
        {c.motivos.length > 0 && <ul className="list-disc space-y-1 pl-5 text-base">{c.motivos.map((m) => <li key={m}>{m}</li>)}</ul>}
        {c.sugestao && (
          <div className="mt-1 rounded-lg bg-muted p-3 text-base">
            <p className="font-medium">O que fazer</p>
            <p>{c.sugestao}</p>
            <p className="mt-1 text-sm text-muted-foreground">O Palácio só confere: a mudança é feita no painel do Google Ads, por uma pessoa.</p>
          </div>
        )}
      </Card>

      <Bloco titulo="Taxa de cliques (mínimo do Grants: 5%)">
        <div className="grid gap-3 sm:grid-cols-3" data-ajuda="google-ads-conferencia.taxa">
          <CaixaDaTaxa rotulo={`Ontem (${diaCurto(c.ontem)})`} t={c.ctr.ontem} />
          <CaixaDaTaxa rotulo="Últimos 7 dias" t={c.ctr.semana} />
          <CaixaDaTaxa rotulo="No mês até ontem" t={c.ctr.mes} />
        </div>
        <p className="text-sm text-muted-foreground">Se a conta fechar dois meses seguidos abaixo de 5%, o Google suspende o Ad Grants.</p>
      </Bloco>

      <Bloco titulo="Ontem contra a média dos 7 dias">
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['Gasto', dolares(o.custo), dolares(o.mediaCusto)],
            ['Cliques', String(o.cliques), o.mediaCliques.toFixed(0)],
            ['Resultados', o.conversoes.toFixed(0), o.mediaConversoes.toFixed(1).replace('.', ',')],
          ].map(([rotulo, valor, media]) => (
            <div key={rotulo} className="rounded-lg border border-border p-2">
              <dt className="text-sm text-muted-foreground">{rotulo}</dt>
              <dd className="text-xl font-semibold">{valor}</dd>
              <dd className="text-sm text-muted-foreground">média {media}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">O gasto é da verba doada pelo Google (Ad Grants), em dólar.</p>
      </Bloco>

      <Bloco titulo="Palavras que puxam a taxa para baixo">
        {c.palavrasFracas.length === 0
          ? <p className="text-base" data-ajuda="google-ads-conferencia.palavras">Nenhuma palavra ligada com mais de 100 aparições ficou abaixo de 3% na semana.</p>
          : <>
            <ul className="flex flex-col gap-2" data-ajuda="google-ads-conferencia.palavras">
              {c.palavrasFracas.map((w) => (
                <li key={`${w.grupoId}-${w.palavraId}`} className="rounded-lg border border-border p-3">
                  <p className="text-base font-medium">“{w.palavra}” <span className="text-sm font-normal text-muted-foreground">({CORRESPONDENCIA[w.correspondencia] ?? w.correspondencia})</span></p>
                  <p className="text-sm text-muted-foreground">{w.campanha} › {w.grupo}</p>
                  <p className="text-base">{porcento(w.ctr)} · {w.cliques} cliques em {w.impressoes.toLocaleString('pt-BR')} aparições</p>
                </li>
              ))}
            </ul>
            {c.semanaSemAsFracas != null && <p className="text-base">Sem estas palavras, a semana teria ficado em <strong>{porcento(c.semanaSemAsFracas)}</strong> em vez de {porcento(c.ctr.semana.ctr)}.</p>}
          </>}
      </Bloco>

      <Bloco titulo="Buscas que mais gastaram sem trazer resultado (7 dias)">
        {c.buscasCaras.length === 0
          ? <p className="text-base">Nenhuma.</p>
          : <ul className="flex flex-col gap-2">{c.buscasCaras.map((b) => (
            <li key={`${b.campanha}-${b.busca}`} className="flex items-start justify-between gap-3 border-b border-border pb-2 last:border-0">
              <span className="min-w-0"><span className="block text-base">“{b.busca}”</span><span className="block text-sm text-muted-foreground">{b.campanha} · {b.cliques} cliques</span></span>
              <span className="shrink-0 text-base font-medium">{dolares(b.custo)}</span>
            </li>
          ))}</ul>}
      </Bloco>

      <Bloco titulo="Anúncios barrados ou limitados">
        {c.anunciosBarrados.length === 0
          ? <p className="text-base">Nenhum anúncio ligado está reprovado ou limitado.</p>
          : <ul className="flex flex-col gap-2">{c.anunciosBarrados.map((a) => (
            <li key={a.anuncioId} className="rounded-lg border border-border p-3">
              <p className="text-base font-medium">{a.grupo} <span className="text-sm font-normal text-muted-foreground">({a.campanha})</span></p>
              <p className="text-base">{situacaoDoAnuncio(a.situacao)}{a.motivos.length ? `: ${a.motivos.join(', ')}` : ''}</p>
            </li>
          ))}</ul>}
      </Bloco>

      <Bloco titulo="Quem mexeu na conta nas últimas 24 horas">
        {c.mudancas.length === 0
          ? <p className="text-base">Ninguém.</p>
          : <ul className="flex flex-col gap-2">{c.mudancas.map((g) => (
            <li key={g.quem} className="text-base">
              <strong>{g.quem}</strong>: {g.quantas} {g.quantas === 1 ? 'mudança' : 'mudanças'}{g.campanhas.length ? ` em ${g.campanhas.slice(0, 4).join(', ')}${g.campanhas.length > 4 ? ` e mais ${g.campanhas.length - 4}` : ''}` : ''}.
            </li>
          ))}</ul>}
      </Bloco>
    </div>
  )
}

/**
 * A conferência diária do Google Ads (lib/google/ads-rotina.ts): o resultado da rotina das 8h07 dos dias úteis e o
 * botão para conferir na hora. Só da administração (exigirAdministracao). A tela só lê o registro; nada aqui muda a
 * conta do Google.
 */
export default async function GoogleAdsPage() {
  const context = await exigirAdministracao()
  const admin = createAdminClient()
  const [{ data: conexao }, gravadas] = await Promise.all([
    admin.from('google_ads_conexao').select('estado, customer_id').eq('workspace_id', context.workspace.id).maybeSingle(),
    conferenciasGravadas(admin, context.workspace.id, 10),
  ])
  const ultima = gravadas?.[0] ?? null
  const ultimaBoa = gravadas?.find((c): c is Conferencia => c.ok) ?? null
  const conectada = conexao?.estado === 'ativa' && Boolean(conexao?.customer_id)

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <p className="text-base text-muted-foreground">
        Toda manhã de dia útil, às 8h07, o Palácio confere a conta do Google Ad Grants: a taxa de cliques contra o mínimo de 5%,
        o gasto de ontem, as palavras e buscas que atrapalham, os anúncios barrados e quem mexeu na conta. Quando algo pede
        atenção, os administradores recebem um aviso.
      </p>

      {!conectada
        ? (
          <Card className="flex flex-col gap-2 p-5">
            <h2 className="text-lg font-semibold">Falta conectar o Google Ads</h2>
            <p className="text-base">Abra <Link href="/configuracoes/email#google-ads" className="text-primary underline">E-mail dos setores › 7. Google Ads</Link>, conecte a conta Google da filial e escolha a conta de anúncios.</p>
          </Card>
        )
        : <BotaoConferirAgora />}

      {gravadas === null && <p className="text-base text-destructive">Não foi possível ler as conferências gravadas. Recarregue a página.</p>}

      {ultima && !ultima.ok && (
        <Card className="flex flex-col gap-2 border-destructive/60 p-5">
          <p className="flex items-center gap-2 text-lg font-semibold"><AlertTriangle className="size-5 text-destructive" aria-hidden="true" />A última conferência não rodou</p>
          <p className="text-sm text-muted-foreground">{quando.format(new Date(ultima.geradaEm))}</p>
          <p className="text-base">{ultima.erro}</p>
          {ultimaBoa && <p className="text-sm text-muted-foreground">Abaixo, a última que deu certo.</p>}
        </Card>
      )}

      {ultimaBoa ? <Painel c={ultimaBoa} /> : conectada && gravadas?.length === 0 && (
        <p className="text-base">Ainda não há conferência gravada. Toque em “Conferir agora” para fazer a primeira.</p>
      )}

      {gravadas && gravadas.length > 1 && (
        <Bloco titulo="Conferências anteriores">
          <ul className="flex flex-col gap-1 text-base">
            {gravadas.slice(1).map((c) => (
              <li key={c.geradaEm} className="flex justify-between gap-3 border-b border-border py-1 last:border-0">
                <span>{quando.format(new Date(c.geradaEm))}</span>
                <span className={!c.ok || c.situacao === 'atencao' ? 'text-destructive' : ''}>
                  {!c.ok ? 'não rodou' : `${c.situacao === 'atencao' ? 'atenção' : 'tudo certo'} · ${porcento(c.ctr.ontem.ctr)}`}
                </span>
              </li>
            ))}
          </ul>
        </Bloco>
      )}
    </div>
  )
}
