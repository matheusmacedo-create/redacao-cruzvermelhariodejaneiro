'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Loader2, Power, PowerOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FALHA_DE_REDE, diaEHora, recadoDe, type Recado } from '@/components/app/transparencia/comum'
import { atenderPedidoDoEstabelecimento, ligarContatoDaCampanha } from '@/app/actions/captacao'
import { FASE_DO_PASSO, NOME_DA_FASE, PASSOS, ROTULO_DO_PASSO } from '@/lib/captacao/contato'
import { inteiro, type SlugDaCampanha } from '@/lib/captacao/regras'

export type PedidoNaTela = {
  id: string; tipo: 'ajuda' | 'treinamento' | 'cartaz_novo' | 'fechou'; criadoEm: string
  nome: string; responsavel: string; email: string | null; telefone: string; whatsapp: string | null
}
export type ContatoNaTela = {
  ligado: boolean
  /** Mensagens enviadas nos últimos 7 dias. */
  enviadasNaSemana: number
  pararam: number
  foraDoMapa: number
  pedidos: PedidoNaTela[]
}

const TIPO: Record<PedidoNaTela['tipo'], string> = {
  ajuda: 'Pediu ajuda com o cartaz', treinamento: 'Quer saber do treinamento para a equipe', cartaz_novo: 'Pediu um cartaz novo', fechou: 'Avisou que o estabelecimento fechou',
}
const QUANDO: Record<1 | 2 | 3 | 4, string> = {
  1: 'Até 30 dias depois da confirmação, só para quem ainda não teve o QR lido.',
  2: 'Os primeiros 45 dias depois da primeira leitura do QR.',
  3: 'Todo mês, com as leituras do QR do mês anterior.',
  4: 'Uma vez por ano. Sem resposta em 30 dias, sai do mapa.',
}
const telefoneLegivel = (t: string) => (t.length === 11 ? `(${t.slice(0, 2)}) ${t.slice(2, 7)}-${t.slice(7)}` : t.length === 10 ? `(${t.slice(0, 2)}) ${t.slice(2, 6)}-${t.slice(6)}` : t)

/**
 * A aba "Depois do cartaz": as mensagens automáticas que cada estabelecimento
 * recebe (lib/captacao/contato.ts). A equipe liga ou desliga, lê cada mensagem
 * na prévia e responde ao que os donos pedem pelos botões.
 */
export function ContatoDepoisDoCartaz({ contato, campanha, aoRecado }: { contato: ContatoNaTela; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [ocupado, iniciar] = useTransition()
  const rodar = (acao: () => Promise<{ erro?: string; aviso?: string }>, certo: string) => iniciar(async () => {
    try {
      aoRecado(recadoDe(await acao(), certo))
      router.refresh()
    } catch {
      aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
  })
  const fases = ([1, 2, 3, 4] as const).map((f) => ({ f, passos: PASSOS.filter((p) => FASE_DO_PASSO[p] === f) }))

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-pretty text-sm text-muted-foreground">
        Depois de confirmado, cada estabelecimento recebe mensagens por e-mail, sozinhas: lembretes para colar o cartaz, o relatório mensal das leituras do QR e, uma vez por ano, a pergunta se continua aberto e com o cartaz. No máximo uma por semana, com um link para parar em todas.
      </p>

      <Card className={`flex flex-col gap-3 p-4 ${contato.ligado ? 'border-success/50 bg-success/5' : 'border-warning/50 bg-warning/5'}`} data-ajuda="captacao-contato-ligar">
        <div>
          <p className="text-lg font-semibold">{contato.ligado ? 'Mensagens automáticas ligadas' : 'Mensagens automáticas desligadas'}</p>
          <p className="text-sm text-muted-foreground">{contato.ligado ? 'A rotina envia todo dia, de manhã. Desligar não apaga nada: ao religar, continua de onde parou.' : 'Nada é enviado. Leia as mensagens abaixo antes de ligar.'}</p>
        </div>
        <div>
          <Button type="button" variant={contato.ligado ? 'outline' : 'default'} disabled={ocupado} className="min-h-11"
            onClick={() => rodar(() => ligarContatoDaCampanha(campanha, !contato.ligado), contato.ligado ? 'Mensagens automáticas desligadas.' : 'Mensagens automáticas ligadas. A primeira rodada sai amanhã de manhã.')}>
            {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : contato.ligado ? <PowerOff className="size-4" aria-hidden /> : <Power className="size-4" aria-hidden />}
            {contato.ligado ? 'Desligar as mensagens' : 'Ligar as mensagens'}
          </Button>
        </div>
      </Card>

      <ul className="grid gap-3 sm:grid-cols-3">
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(contato.enviadasNaSemana)}</p><p className="text-sm text-muted-foreground">mensagens nos últimos 7 dias</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(contato.foraDoMapa)}</p><p className="text-sm text-muted-foreground">fora do mapa por não renovar</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(contato.pararam)}</p><p className="text-sm text-muted-foreground">pediram para não receber</p></Card></li>
      </ul>

      <section className="flex flex-col gap-3" data-ajuda="captacao-contato-pedidos">
        <h3 className="text-base font-semibold">Pedidos esperando resposta</h3>
        {!contato.pedidos.length && <Card className="p-6 text-center text-sm text-muted-foreground">Nenhum pedido. Quando um dono tocar em “Quero ajuda” ou “Quero saber mais” numa mensagem, aparece aqui.</Card>}
        <ul className="flex flex-col gap-3">
          {contato.pedidos.map((p) => (
            <li key={p.id}>
              <Card className="flex flex-col gap-2 p-4">
                <p className="font-medium">{TIPO[p.tipo]}</p>
                <p className="text-sm">{p.nome} <span className="text-muted-foreground">· {p.responsavel} · {diaEHora(p.criadoEm)}</span></p>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                  {p.email ? <a className="underline underline-offset-2" href={`mailto:${p.email}`}>{p.email}</a> : null}
                  {p.telefone ? <a className="underline underline-offset-2" href={`tel:+55${p.telefone}`}>{telefoneLegivel(p.telefone)}</a> : null}
                  {p.whatsapp ? <a className="underline underline-offset-2" href={`https://wa.me/${p.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a> : null}
                </p>
                <div>
                  <Button type="button" variant="outline" disabled={ocupado} className="min-h-11" onClick={() => rodar(() => atenderPedidoDoEstabelecimento(campanha, p.id), 'Pedido marcado como atendido.')}>
                    <Check className="size-4" aria-hidden />Marcar como atendido
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3" data-ajuda="captacao-contato-mensagens">
        <h3 className="text-base font-semibold">As mensagens</h3>
        {fases.map(({ f, passos }) => (
          <Card key={f} className="flex flex-col gap-2 p-4">
            <p className="font-medium">Fase {f}: {NOME_DA_FASE[f]}</p>
            <p className="text-sm text-muted-foreground">{QUANDO[f]}</p>
            <ul className="flex flex-col">
              {passos.map((p) => (
                <li key={p}>
                  <a href={`/captacao/previa-contato?passo=${p}`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-between gap-3 border-t py-2 text-sm underline-offset-2 hover:underline">
                    <span>{ROTULO_DO_PASSO[p]}</span><ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </section>
    </div>
  )
}
