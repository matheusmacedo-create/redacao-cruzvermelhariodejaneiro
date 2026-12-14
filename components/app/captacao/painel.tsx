'use client'

import { useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarRange, ChartNoAxesColumn, Eye, Globe, HandCoins, Handshake, Inbox, Loader2, MapPinned, PackageCheck, QrCode, RefreshCw, Repeat, Save, Settings2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { campoClass } from '@/components/app/imprensa/comum'
import { Campo, Erros, FALHA_DE_REDE, OCUPADO_SEM_PERDER_FOCO, RegiaoDeRecados, diaEHora, recadoDe, useRecado, type Recado } from '@/components/app/transparencia/comum'
import { formatarCnpj } from '@/lib/transparencia/regras'
import { atualizarProposta, publicarPaginaDaCampanha, salvarConfiguracao } from '@/app/actions/captacao'
import {
  MAXIMO_DE_COTAS, ROTULO_DA_PROPOSTA, SITUACOES_DA_PROPOSTA, inteiro, lerConfiguracao, percentual, reaisDeCentavos,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Configuracao, type EtapaNoBanco, type Resumo, type ResultadoNoBanco, type SituacaoDaProposta, type SlugDaCampanha,
} from '@/lib/captacao/regras'
import { Apoiadores, Cronograma, Entregas, UsoDoDinheiro } from './fichas'
import { Estabelecimentos } from './estabelecimentos'
import { ContatoDepoisDoCartaz, type ContatoNaTela } from './contato'
import { LeiturasDoQr, type LeiturasNaTela } from './leituras'
import type { EstabelecimentoNoBanco, WhatsappDaCampanha } from '@/lib/captacao/estabelecimentos'
import type { FotoNoBanco } from '@/lib/captacao/fotos'
import type { Aba } from '@/lib/captacao/abas'


export type PropostaNaTela = {
  id: string; empresa: string; cnpj: string | null; contato: string; email: string; telefone: string
  interesse: string; mensagem: string; situacao: SituacaoDaProposta; anotacao: string; criadoEm: string
}

const ABAS: { id: Aba; rotulo: string; Icone: typeof Globe }[] = [
  { id: 'resumo', rotulo: 'Resumo', Icone: ChartNoAxesColumn },
  { id: 'estabelecimentos', rotulo: 'Estabelecimentos', Icone: MapPinned },
  { id: 'leituras', rotulo: 'Leituras do QR', Icone: QrCode },
  { id: 'contato', rotulo: 'Depois do cartaz', Icone: Repeat },
  { id: 'apoiadores', rotulo: 'Apoiadores', Icone: Handshake },
  { id: 'entregas', rotulo: 'Entregas', Icone: PackageCheck },
  { id: 'cronograma', rotulo: 'Cronograma', Icone: CalendarRange },
  { id: 'dinheiro', rotulo: 'Uso do dinheiro', Icone: HandCoins },
  { id: 'pedidos', rotulo: 'Pedidos de proposta', Icone: Inbox },
  { id: 'metas', rotulo: 'Metas e fechamento', Icone: Settings2 },
]

const valorNoCampo = (v: string | null) => (v ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '')

/**
 * A tela /captacao: a Campanha do Desengasgo por dentro. O que se lança aqui é
 * o que a página /desengasgo/ do site mostra; depois da primeira publicação,
 * cada lançamento refaz a página sozinho.
 */
export function PainelDaCaptacao({ campanha, config, estabelecimentos, fotos, whatsapp, contato, leituras, apoiadores, resultados, etapas, aplicacoes, propostas, resumo, publicadaEm, atualizadaEm, endereco, hoje, abaInicial }: {
  campanha: SlugDaCampanha
  config: Configuracao
  apoiadores: ApoiadorNoBanco[]
  resultados: ResultadoNoBanco[]
  etapas: EtapaNoBanco[]
  aplicacoes: AplicacaoNoBanco[]
  propostas: PropostaNaTela[]
  estabelecimentos: EstabelecimentoNoBanco[]
  fotos: FotoNoBanco[]
  whatsapp: WhatsappDaCampanha
  contato: ContatoNaTela
  leituras: LeiturasNaTela
  resumo: Resumo
  publicadaEm: string | null
  atualizadaEm: string | null
  endereco: string
  hoje: string
  abaInicial: Aba
}) {
  const id = useId()
  const router = useRouter()
  const [aba, setAba] = useState<Aba>(abaInicial)
  const [recado, setRecado] = useRecado()
  const [publicando, iniciar] = useTransition()
  const botoes = useRef<Partial<Record<Aba, HTMLButtonElement | null>>>({})

  const publicar = () => iniciar(async () => {
    try {
      setRecado(recadoDe(await publicarPaginaDaCampanha(campanha), publicadaEm ? 'Página refeita no site com o que está lançado aqui.' : 'Página publicada no site. A partir de agora, cada lançamento atualiza a página sozinho.'))
      router.refresh()
    } catch {
      setRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
  })

  function trocar(nova: Aba, focar: boolean) {
    setAba(nova)
    if (focar) botoes.current[nova]?.focus()
    const url = new URL(window.location.href)
    if (nova === 'resumo') url.searchParams.delete('aba')
    else url.searchParams.set('aba', nova)
    window.history.replaceState(null, '', url)
  }
  function teclado(e: React.KeyboardEvent) {
    const i = ABAS.findIndex((a) => a.id === aba)
    const destino = e.key === 'ArrowRight' ? ABAS[(i + 1) % ABAS.length]
      : e.key === 'ArrowLeft' ? ABAS[(i - 1 + ABAS.length) % ABAS.length]
        : e.key === 'Home' ? ABAS[0] : e.key === 'End' ? ABAS[ABAS.length - 1] : null
    if (!destino) return
    e.preventDefault()
    trocar(destino.id, true)
  }

  const novas = propostas.filter((p) => p.situacao === 'nova').length
  const contagem: Partial<Record<Aba, number>> = { estabelecimentos: estabelecimentos.length, apoiadores: apoiadores.length, entregas: resultados.length, cronograma: etapas.length, dinheiro: aplicacoes.length, pedidos: novas, contato: contato.pedidos.length }
  const comum = { campanha, hoje, aoRecado: (r: Recado) => setRecado(r) }
  const legivel = endereco.replace(/^https?:\/\//, '')
  const painel = (a: Aba) => ({ role: 'tabpanel' as const, id: `${id}-painel-${a}`, 'aria-labelledby': `${id}-aba-${a}`, hidden: aba !== a, tabIndex: -1, className: 'outline-none' })

  return (
    <div className="flex flex-col gap-5">
      <Card className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between ${publicadaEm ? '' : 'border-warning/50 bg-warning/5'}`} data-ajuda="captacao.publicacao">
        <div className="min-w-0 text-sm">
          <p className="font-semibold">{config.encerrada_em ? 'Campanha encerrada' : publicadaEm ? 'Página no ar' : 'Página ainda não publicada'}</p>
          {publicadaEm
            ? <p className="mt-0.5 text-pretty text-muted-foreground">O endereço <a href={endereco} target="_blank" rel="noopener noreferrer" className="font-medium text-foreground underline underline-offset-2">{legivel}</a> mostra o que está lançado aqui. Cada lançamento refaz a página sozinho{atualizadaEm ? `; a última vez foi em ${diaEHora(atualizadaEm)}` : ''}.</p>
            : <p className="mt-0.5 text-pretty text-muted-foreground">Monte a campanha com calma: nada vai ao site até você publicar. Veja a prévia, confira os textos e publique quando estiver pronta. O endereço será {legivel}.</p>}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <Button variant="outline" className="min-h-11 self-start sm:self-end" render={<a href="/captacao/previa" target="_blank" rel="noopener noreferrer" />}><Eye className="size-4" aria-hidden />Ver a prévia</Button>
          <Button variant={publicadaEm ? 'outline' : 'default'} className={`min-h-11 self-start sm:self-end ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled onClick={publicar} disabled={publicando}>
            {publicando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : publicadaEm ? <RefreshCw className="size-4" aria-hidden /> : <Upload className="size-4" aria-hidden />}
            {publicando ? 'Enviando ao site…' : publicadaEm ? 'Atualizar a página no site' : 'Publicar a página no site'}
          </Button>
        </div>
      </Card>

      <div className="flex gap-1 overflow-x-auto border-b border-border" role="tablist" aria-label="Partes da campanha" onKeyDown={teclado} data-ajuda="captacao.abas">
        {ABAS.map(({ id: a, rotulo, Icone }) => (
          <button
            key={a}
            ref={(el) => { botoes.current[a] = el }}
            type="button"
            role="tab"
            id={`${id}-aba-${a}`}
            aria-selected={aba === a}
            aria-controls={`${id}-painel-${a}`}
            tabIndex={aba === a ? 0 : -1}
            onClick={() => trocar(a, false)}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${aba === a ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            <Icone className="size-4" aria-hidden />{rotulo}
            {contagem[a] !== undefined && (a !== 'pedidos' || novas > 0) && (a !== 'contato' || contato.pedidos.length > 0) && <span className={`text-xs tabular-nums ${a === 'pedidos' || a === 'contato' ? 'rounded-full bg-primary px-1.5 py-0.5 font-semibold text-primary-foreground' : 'text-muted-foreground'}`}>{a === 'pedidos' ? `${novas} ${novas === 1 ? 'novo' : 'novos'}` : `(${contagem[a]})`}</span>}
          </button>
        ))}
      </div>

      <div {...painel('resumo')}><ResumoDaCampanha resumo={resumo} config={config} etapas={etapas} irPara={(a) => trocar(a, true)} novas={novas} fotosPendentes={fotos.filter((f) => f.situacao === 'pendente').length} /></div>
      <div {...painel('estabelecimentos')}><Estabelecimentos {...comum} estabelecimentos={estabelecimentos} fotos={fotos} whatsapp={whatsapp} /></div>
      <div {...painel('leituras')}><LeiturasDoQr {...comum} leituras={leituras} /></div>
      <div {...painel('contato')}><ContatoDepoisDoCartaz {...comum} contato={contato} /></div>
      <div {...painel('apoiadores')}><Apoiadores {...comum} apoiadores={apoiadores} cotas={config.cotas} /></div>
      <div {...painel('entregas')}><Entregas {...comum} resultados={resultados} /></div>
      <div {...painel('cronograma')}><Cronograma {...comum} etapas={etapas} /></div>
      <div {...painel('dinheiro')}><UsoDoDinheiro {...comum} aplicacoes={aplicacoes} mostrarValores={config.mostrar_valores} /></div>
      <div {...painel('pedidos')}><Pedidos {...comum} propostas={propostas} /></div>
      <div {...painel('metas')}><Metas {...comum} config={config} /></div>

      <RegiaoDeRecados
        recado={recado}
        onFechar={() => setRecado(null)}
        acaoDoAviso={
          <Button size="sm" variant="outline" className={`self-start ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled onClick={publicar} disabled={publicando}>
            {publicando ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}Atualizar a página no site
          </Button>
        }
      />
    </div>
  )
}

// ---------------------------------------------------------------- resumo

function Numero({ valor, rotulo, meta, feito }: { valor: string; rotulo: string; meta?: number | null; feito?: number }) {
  const p = meta && feito !== undefined ? percentual(feito, meta) : null
  return (
    <Card className="p-4">
      <p className="text-2xl font-semibold tabular-nums">{valor}</p>
      <p className="mt-0.5 text-sm text-muted-foreground">{rotulo}</p>
      {p !== null && (
        <div className="mt-2">
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${p}% da meta`}><div className="h-full rounded-full bg-primary" style={{ width: `${p}%` }} /></div>
          <p className="mt-1 text-xs text-muted-foreground">{p}% da meta</p>
        </div>
      )}
    </Card>
  )
}

function ResumoDaCampanha({ resumo: r, config: c, etapas, irPara, novas, fotosPendentes }: { resumo: Resumo; config: Configuracao; etapas: EtapaNoBanco[]; irPara: (a: Aba) => void; novas: number; fotosPendentes: number }) {
  const metaValor = c.meta_valor ? Math.round(Number(c.meta_valor) * 100) : null
  const proxima = etapas.find((e) => e.situacao !== 'concluida')
  // O que falta para a página ficar completa, na ordem em que faz sentido resolver.
  const pendencias: { texto: string; aba: Aba }[] = [
    ...(novas ? [{ texto: `${novas} ${novas === 1 ? 'pedido de proposta espera' : 'pedidos de proposta esperam'} resposta.`, aba: 'pedidos' as Aba }] : []),
    ...(fotosPendentes ? [{ texto: `${fotosPendentes} ${fotosPendentes === 1 ? 'foto de cartaz espera' : 'fotos de cartaz esperam'} a conferência para ir à página.`, aba: 'estabelecimentos' as Aba }] : []),
    ...(!c.cotas.length ? [{ texto: 'Defina as cotas de apoio (nome, valor e o que a empresa recebe). Sem elas, a página mostra só as formas gerais de apoio.', aba: 'metas' as Aba }] : []),
    ...(!etapas.length ? [{ texto: 'Cadastre o cronograma: os próximos meses até o fechamento.', aba: 'cronograma' as Aba }] : []),
    ...(!c.meta_cartazes && !c.meta_valor ? [{ texto: 'Defina as metas da campanha, para a página mostrar o quanto já foi atingido.', aba: 'metas' as Aba }] : []),
  ]
  return (
    <div className="flex flex-col gap-5" data-ajuda="captacao.resumo">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero valor={inteiro(r.cartazes)} rotulo="cartazes entregues" meta={c.meta_cartazes} feito={r.cartazes} />
        <Numero valor={inteiro(r.estabelecimentos)} rotulo="estabelecimentos atendidos" meta={c.meta_estabelecimentos} feito={r.estabelecimentos} />
        <Numero valor={inteiro(r.pessoas)} rotulo="pessoas em treinamentos e ações" meta={c.meta_pessoas} feito={r.pessoas} />
        <Numero valor={inteiro(r.apoiadoresPublicos)} rotulo="empresas na página" />
        <Numero valor={reaisDeCentavos(r.recebido)} rotulo="recebido" meta={metaValor} feito={r.recebido} />
        <Numero valor={reaisDeCentavos(r.confirmado)} rotulo="confirmado, a receber" />
        <Numero valor={reaisDeCentavos(r.aplicado)} rotulo="já usado" />
        <Numero valor={reaisDeCentavos(r.saldo)} rotulo={r.saldo < 0 ? 'adiantado pela filial' : 'saldo a usar'} />
      </div>
      {proxima && <p className="text-sm text-muted-foreground">Próxima etapa do cronograma: <strong className="text-foreground">{proxima.titulo}</strong>.</p>}
      {pendencias.length > 0 && (
        <Card className="p-4">
          <h2 className="text-sm font-semibold">O que falta</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {pendencias.map((p) => (
              <li key={p.texto} className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="text-pretty">{p.texto}</span>
                <Button variant="outline" className="min-h-11 shrink-0 self-start" onClick={() => irPara(p.aba)}>Resolver</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- pedidos de proposta

function Pedidos({ propostas, campanha, aoRecado }: { propostas: PropostaNaTela[]; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-pretty text-sm text-muted-foreground">
        Os pedidos que chegam pelo formulário da página do site. Responda por e-mail ou telefone e mude a situação aqui, para ninguém responder duas vezes. Quando o apoio fechar, cadastre a empresa na aba Apoiadores.
      </p>
      {!propostas.length && <Card className="p-8 text-center text-sm text-muted-foreground">Nenhum pedido ainda. Quando uma empresa preencher o formulário da página, o pedido aparece aqui e a administração recebe um aviso.</Card>}
      <ul className="flex flex-col gap-3">
        {propostas.map((p) => <li key={p.id}><CartaoDoPedido p={p} campanha={campanha} aoRecado={aoRecado} /></li>)}
      </ul>
    </div>
  )
}

function CartaoDoPedido({ p, campanha, aoRecado }: { p: PropostaNaTela; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [situacao, setSituacao] = useState(p.situacao)
  const [anotacao, setAnotacao] = useState(p.anotacao)
  const [salvando, iniciar] = useTransition()
  const mudou = situacao !== p.situacao || anotacao !== p.anotacao
  const salvar = () => iniciar(async () => {
    try {
      aoRecado(recadoDe(await atualizarProposta(campanha, p.id, situacao, anotacao), 'Pedido atualizado.'))
      router.refresh()
    } catch {
      aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
  })
  return (
    <Card className={`flex flex-col gap-3 p-4 ${p.situacao === 'nova' ? 'border-primary/50' : ''}`}>
      <div>
        <p className="text-sm text-muted-foreground">{diaEHora(p.criadoEm)}{p.interesse ? ` · ${p.interesse}` : ''}</p>
        <p className="font-medium">{p.empresa}{p.cnpj ? <span className="font-normal text-muted-foreground"> · CNPJ {formatarCnpj(p.cnpj)}</span> : null}</p>
        <p className="text-sm">{p.contato} · <a className="underline underline-offset-2" href={`mailto:${p.email}`}>{p.email}</a>{p.telefone ? <> · <a className="underline underline-offset-2" href={`tel:+55${p.telefone}`}>{p.telefone.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3')}</a></> : null}</p>
        {p.mensagem && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{p.mensagem}</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,12rem)_1fr_auto] sm:items-end">
        <Campo rotulo="Situação" complemento={`do pedido de ${p.empresa}`}>{(c) => (
          <select {...c} value={situacao} onChange={(e) => setSituacao(e.target.value as SituacaoDaProposta)} className={campoClass}>
            {SITUACOES_DA_PROPOSTA.map((s) => <option key={s} value={s}>{ROTULO_DA_PROPOSTA[s]}</option>)}
          </select>
        )}</Campo>
        <Campo rotulo="Anotação" complemento={`do pedido de ${p.empresa}`} opcional>{(c) => <input {...c} value={anotacao} onChange={(e) => setAnotacao(e.target.value)} maxLength={2000} className={campoClass} />}</Campo>
        <Button className={`min-h-11 ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled onClick={salvar} disabled={!mudou || salvando}>
          {salvando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}Salvar
        </Button>
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------- metas, cotas e fechamento

function Metas({ config: c, campanha, aoRecado }: { config: Configuracao; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [erros, setErros] = useState<string[]>([])
  const [salvando, iniciar] = useTransition()
  // Sempre uma linha vazia a mais do que as cotas que existem, até o máximo.
  const [linhas, setLinhas] = useState(Math.min(MAXIMO_DE_COTAS, Math.max(3, c.cotas.length + 1)))

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const { dados, erros: problemas } = lerConfiguracao(f)
    if (!dados) { setErros(problemas); return }
    setErros([])
    iniciar(async () => {
      try {
        const r = await salvarConfiguracao(campanha, f)
        if (r.erro) { setErros([r.erro]); return }
        aoRecado(recadoDe(r, 'Campanha salva.'))
        router.refresh()
      } catch {
        setErros([FALHA_DE_REDE])
      }
    })
  }

  const grupo = 'grid gap-4 rounded-lg border border-border p-4'
  const legenda = 'px-1 text-sm font-semibold'
  return (
    <form onSubmit={enviar} className="flex max-w-3xl flex-col gap-5" noValidate data-ajuda="captacao.metas">
      <fieldset className={`${grupo} sm:grid-cols-2`}>
        <legend className={legenda}>Metas</legend>
        <p className="text-sm text-muted-foreground sm:col-span-2">Com meta, a página mostra uma barra com o quanto já foi atingido. Em branco, mostra só o número.</p>
        <Campo rotulo="Arrecadação (R$)" opcional>{(p) => <input {...p} name="meta_valor" defaultValue={valorNoCampo(c.meta_valor)} inputMode="decimal" placeholder="50.000,00" className={campoClass} />}</Campo>
        <Campo rotulo="Cartazes entregues" opcional>{(p) => <input {...p} name="meta_cartazes" defaultValue={c.meta_cartazes ?? ''} inputMode="numeric" className={campoClass} />}</Campo>
        <Campo rotulo="Estabelecimentos atendidos" opcional>{(p) => <input {...p} name="meta_estabelecimentos" defaultValue={c.meta_estabelecimentos ?? ''} inputMode="numeric" className={campoClass} />}</Campo>
        <Campo rotulo="Pessoas em treinamentos e ações" opcional>{(p) => <input {...p} name="meta_pessoas" defaultValue={c.meta_pessoas ?? ''} inputMode="numeric" className={campoClass} />}</Campo>
        <label className="flex min-h-11 items-start gap-3 text-sm sm:col-span-2">
          <input type="checkbox" name="mostrar_valores" defaultChecked={c.mostrar_valores} className="mt-0.5 size-5 shrink-0" />
          <span><strong>Mostrar os valores na página</strong> (total recebido, total usado e o uso por destino). Desmarcado, a página diz que os valores saem no relatório de fechamento.</span>
        </label>
      </fieldset>

      <fieldset className={grupo}>
        <legend className={legenda}>Cotas de apoio</legend>
        <p className="text-sm text-muted-foreground">Da maior para a menor. Aparecem na página, em “Como a sua empresa apoia”, e ordenam os apoiadores. Escreva só contrapartida que a filial vai cumprir.</p>
        {Array.from({ length: linhas }, (_, i) => (
          <div key={i} className="grid gap-3 border-t border-border pt-4 first:border-t-0 first:pt-0 sm:grid-cols-[1fr_10rem]">
            <Campo rotulo="Nome da cota" complemento={`da linha ${i + 1}`} opcional>{(p) => <input {...p} name={`cota_nome_${i}`} defaultValue={c.cotas[i]?.nome ?? ''} maxLength={80} placeholder={i === 0 ? 'Ex.: Apoiador master' : ''} className={campoClass} />}</Campo>
            <Campo rotulo="Valor (R$)" complemento={`da linha ${i + 1}`} opcional>{(p) => <input {...p} name={`cota_valor_${i}`} defaultValue={valorNoCampo(c.cotas[i]?.valor ?? null)} inputMode="decimal" className={campoClass} />}</Campo>
            <Campo rotulo="O que a empresa recebe" complemento={`da linha ${i + 1}`} opcional className="sm:col-span-2">{(p) => <textarea {...p} name={`cota_contrapartidas_${i}`} defaultValue={c.cotas[i]?.contrapartidas ?? ''} maxLength={600} rows={2} className={campoClass} />}</Campo>
          </div>
        ))}
        {linhas < MAXIMO_DE_COTAS && <Button type="button" variant="outline" className="min-h-11 self-start justify-self-start" onClick={() => setLinhas((n) => n + 1)}>Mais uma cota</Button>}
      </fieldset>

      <fieldset className={grupo}>
        <legend className={legenda}>Fechamento da campanha</legend>
        <p className="text-sm text-muted-foreground">Preencha só quando a campanha terminar. Com a data de encerramento, a página troca o pedido de apoio pelo texto de fechamento e o formulário deixa de receber pedidos. Os números, os apoiadores e as contas continuam lá.</p>
        <Campo rotulo="Encerrada em" opcional>{(p) => <input {...p} name="encerrada_em" type="date" defaultValue={c.encerrada_em ?? ''} className={campoClass} />}</Campo>
        <Campo rotulo="Texto de fechamento" opcional ajuda="O que foi feito, em poucas linhas. Uma linha em branco separa os parágrafos.">{(p) => <textarea {...p} name="fechamento" defaultValue={c.fechamento ?? ''} maxLength={4000} rows={6} className={campoClass} />}</Campo>
        <Campo rotulo="Link do relatório final" opcional ajuda="O PDF publicado em Transparência, na seção “Campanhas e doações”.">{(p) => <input {...p} name="relatorio_url" defaultValue={c.relatorio_url ?? ''} inputMode="url" maxLength={500} className={campoClass} />}</Campo>
      </fieldset>

      <div>
        <Erros erros={erros} />
        <p className="sr-only" aria-live="polite">{salvando ? 'Salvando…' : ''}</p>
        <Button type="submit" className={`min-h-11 ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled disabled={salvando}>
          {salvando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}{salvando ? 'Salvando…' : 'Salvar'}
        </Button>
      </div>
    </form>
  )
}
