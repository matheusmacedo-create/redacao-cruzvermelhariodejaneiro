'use client'

import { useEffect, useId, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, Check, ChevronLeft, ChevronRight, Film, Globe, ImageOff, Info, ListChecks, Loader2, Maximize2, Play, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { AvisoDaRodadaNaTela, ParaOAcervo, SEM_AVISO, type AvisoDaRodada } from '@/components/app/envios/para-o-acervo'
import { Dialogo, FALHA_DE_REDE, OCUPADO_SEM_PERDER_FOCO, RegiaoDeRecados, Rodape, useRecado } from '@/components/app/transparencia/comum'
import { descartarDaColeta, desfazerDescarte, mandarDaColetaAoAcervo } from '@/app/actions/acervo-triagem'
import { AVISO_DA_TRIAGEM, loteDaColeta, type EntradaNaTela, type SeloDoAno } from '@/lib/acervo/triagem-regras'
import { cn } from '@/lib/utils'

/** O que a tela mostra: a fila (o que aguarda a decisão) ou o que foi descartado. */
export type VistaDaTriagem = 'fila' | 'descartadas'

const SELO = 'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold'
const TOM_DO_SELO: Record<SeloDoAno, string> = {
  '2026': 'bg-success/15 text-success',
  antiga: 'bg-warning/25 text-warning-foreground',
  'sem resposta': 'bg-muted text-muted-foreground',
}
/** Para o leitor de tela: o que o selo quer dizer. */
const LEITURA_DO_SELO: Record<SeloDoAno, string> = {
  '2026': 'quem enviou respondeu que as fotos são de 2026',
  antiga: 'quem enviou respondeu que as fotos são de outros anos',
  'sem resposta': 'quem enviou não respondeu se as fotos são de 2026',
}
const ABA = 'flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted'
const ABA_ATIVA = 'border-primary bg-primary/10 text-primary hover:bg-primary/10'
const SOBRE_A_FOTO = 'absolute flex size-11 items-center justify-center rounded-md bg-card/90 shadow'
// No celular, a foto ou o vídeo aberto deixa os botões do diálogo na tela.
const ABERTO = 'mx-auto max-h-[55vh] max-w-full rounded-lg sm:max-h-[70vh]'

const enderecoDaMiniatura = (id: string, grande?: boolean) => `/api/acervo/coleta/${id}/miniatura${grande ? '?grande=1' : ''}`
const enderecoDoVideo = (id: string) => `/api/acervo/coleta/${id}/video`
const oQueE = (e: Pick<EntradaNaTela, 'categoria'>) => (e.categoria === 'video' ? 'o vídeo' : e.categoria === 'foto' ? 'a foto' : 'o arquivo')
const textoDaFoto = (e: Pick<EntradaNaTela, 'legenda'>) => (e.legenda ? `Foto com a legenda: ${e.legenda}` : 'Foto sem legenda')
const endereco = (vista: VistaDaTriagem, pagina: number) => {
  const p = new URLSearchParams()
  if (vista === 'descartadas') p.set('ver', 'descartadas')
  if (pagina > 1) p.set('pagina', String(pagina))
  const consulta = p.toString()
  return consulta ? `/acervo/coleta?${consulta}` : '/acervo/coleta'
}

/**
 * A imagem do cartão. A miniatura vem da rota (o servidor lê o arquivo do Google Drive e devolve
 * um WebP pequeno; o link do Drive nunca chega aqui). Vídeo, foto que o servidor não abre (o HEIC
 * do iPhone) e miniatura que falhou mostram o ícone.
 */
function Miniatura({ entrada }: { entrada: EntradaNaTela }) {
  const [falhou, setFalhou] = useState(false)
  const imagem = useRef<HTMLImageElement>(null)
  // A página vem pronta do servidor: a miniatura pode ter falhado antes de o React chegar, e aí o
  // onError não é chamado. Imagem que terminou de carregar sem largura é imagem que falhou.
  useEffect(() => {
    if (imagem.current?.complete && imagem.current.naturalWidth === 0) setFalhou(true)
  }, [])
  if (!entrada.miniatura || falhou) {
    const Icone = entrada.categoria === 'video' ? Film : ImageOff
    return (
      <span className="flex size-full flex-col items-center justify-center gap-1.5 p-3 text-center text-xs text-muted-foreground">
        <Icone className="size-8" aria-hidden />
        {entrada.video ? 'Vídeo: toque no botão do canto para assistir' : entrada.categoria === 'video' ? 'Vídeo sem prévia' : entrada.categoria === 'foto' ? 'Foto sem prévia' : 'Arquivo sem prévia'}
      </span>
    )
  }
  return (
    <img
      ref={imagem}
      src={enderecoDaMiniatura(entrada.id)}
      alt={textoDaFoto(entrada)}
      loading="lazy"
      decoding="async"
      onError={() => setFalhou(true)}
      className="size-full object-cover"
    />
  )
}

/**
 * A foto aberta: é com ela que a pessoa decide se é registro real. Começa com a miniatura do
 * cartão, que o navegador já tem, e troca pela imagem maior quando ela chega do servidor.
 */
function FotoAberta({ entrada }: { entrada: EntradaNaTela }) {
  const [maior, setMaior] = useState<'chegando' | 'chegou' | 'falhou'>('chegando')
  const [semPequena, setSemPequena] = useState(false)
  useEffect(() => {
    const imagem = new Image()
    imagem.onload = () => setMaior('chegou')
    imagem.onerror = () => setMaior('falhou')
    imagem.src = enderecoDaMiniatura(entrada.id, true)
    return () => { imagem.onload = null; imagem.onerror = null }
  }, [entrada.id])
  if (maior === 'chegou') return <img src={enderecoDaMiniatura(entrada.id, true)} alt={textoDaFoto(entrada)} decoding="async" className={cn(ABERTO, 'w-auto')} />
  if (!semPequena) return <img src={enderecoDaMiniatura(entrada.id)} alt={textoDaFoto(entrada)} decoding="async" onError={() => setSemPequena(true)} className={cn(ABERTO, 'w-auto')} />
  if (maior === 'chegando') return <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 animate-spin" aria-hidden />Abrindo a foto…</p>
  return (
    <p className="flex items-start gap-2 rounded-lg bg-warning/15 p-3 text-sm text-warning-foreground" role="alert">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      A foto não abriu agora: o Google Drive pode não ter respondido. Feche e tente de novo em instantes; na dúvida, deixe a foto na fila.
    </p>
  )
}

/**
 * O vídeo aberto, para assistir antes de decidir. Vem da rota em pedaços, direto do Google Drive
 * (o link do Drive nunca chega aqui); só o começo é pedido antes de a pessoa tocar em tocar.
 */
function VideoAberto({ entrada }: { entrada: EntradaNaTela }) {
  const [falhou, setFalhou] = useState(false)
  if (falhou) {
    return (
      <p className="flex items-start gap-2 rounded-lg bg-warning/15 p-3 text-sm text-warning-foreground" role="alert">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
        O vídeo não tocou neste aparelho: o navegador pode não aceitar o formato, ou o Google Drive não respondeu agora. Tente de novo mais tarde ou em outro aparelho; na dúvida, deixe o vídeo na fila.
      </p>
    )
  }
  return (
    <video
      src={enderecoDoVideo(entrada.id)}
      controls
      playsInline
      preload="metadata"
      onError={() => setFalhou(true)}
      aria-label={entrada.legenda ? `Vídeo com a legenda: ${entrada.legenda}` : 'Vídeo sem legenda'}
      className={cn(ABERTO, 'w-full bg-black')}
    />
  )
}

/** O que o cartão diz do arquivo: o selo do ano, quem enviou (nome e final do telefone), quando chegou e a legenda. */
function DadosDoArquivo({ entrada }: { entrada: EntradaNaTela }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn(SELO, 'bg-success/15 text-success')}><Check className="size-3" aria-hidden />no Drive<span className="sr-only">: o arquivo já está guardado no Google Drive</span></span>
        <span className={cn(SELO, TOM_DO_SELO[entrada.selo])}>{entrada.selo}<span className="sr-only">: {LEITURA_DO_SELO[entrada.selo]}</span></span>
        {entrada.categoria === 'video' && <span className={cn(SELO, 'bg-muted text-muted-foreground')}><Film className="size-3" aria-hidden />vídeo</span>}
      </div>
      <p className="text-sm font-medium wrap-anywhere">{entrada.quem}</p>
      {/* Dois pedaços que não se partem: no cartão estreito do celular, o tamanho desce inteiro para a linha de baixo. */}
      <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
        <span className="whitespace-nowrap">{entrada.recebido}</span>
        {entrada.tamanho && <span className="whitespace-nowrap">{entrada.tamanho}</span>}
      </p>
      {entrada.legenda
        ? <p className="line-clamp-4 whitespace-pre-line text-sm wrap-anywhere">{entrada.legenda}</p>
        : <p className="text-xs text-muted-foreground">Sem legenda</p>}
    </>
  )
}

const PASSO = 'flex items-start gap-3 rounded-xl border border-border bg-card p-3'
const MARCA_DO_PASSO = 'flex size-9 shrink-0 items-center justify-center rounded-full'

/**
 * O caminho de cada arquivo, em três passos: guardar (já aconteceu, sozinho), decidir (esta tela) e
 * publicar (depois, na ficha). Está aqui porque "Aguardando" era lido como "ainda não foi guardado".
 */
function CaminhoDoArquivo({ aguardando }: { aguardando: number }) {
  return (
    <ol aria-label="O caminho de cada arquivo" data-ajuda="acervo.triagem-caminho" className="grid gap-2 sm:grid-cols-3">
      <li className={PASSO}>
        <span className={cn(MARCA_DO_PASSO, 'bg-success/15 text-success')}><Check className="size-5" aria-hidden /></span>
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-semibold">1. Guardado no Google Drive <span className="font-normal text-success">(feito)</span></p>
          <p className="text-sm text-muted-foreground text-pretty">Acontece sozinho, quando o arquivo chega pelo WhatsApp. Tudo o que aparece nesta tela já está salvo lá.</p>
        </div>
      </li>
      <li aria-current="step" className={cn(PASSO, 'border-primary bg-primary/5')}>
        <span className={cn(MARCA_DO_PASSO, 'bg-primary text-primary-foreground')}><ListChecks className="size-5" aria-hidden /></span>
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-semibold">2. Triagem <span className="font-normal text-primary">(você está aqui)</span></p>
          <p className="text-sm text-muted-foreground text-pretty">
            {aguardando === 0 ? 'Nada espera a sua decisão agora.' : `${aguardando === 1 ? '1 arquivo espera' : `${aguardando.toLocaleString('pt-BR')} arquivos esperam`} a sua decisão: entra no acervo ou é descartado.`} Não tem prazo: pode ficar em “Aguardando” o tempo que precisar.
          </p>
        </div>
      </li>
      <li className={PASSO}>
        <span className={cn(MARCA_DO_PASSO, 'bg-muted text-muted-foreground')}><Globe className="size-5" aria-hidden /></span>
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-semibold">3. Site <span className="font-normal text-muted-foreground">(depois)</span></p>
          <p className="text-sm text-muted-foreground text-pretty">Só o que entrou no acervo pode ir ao site, e uma foto de cada vez, na ficha. Nada é publicado sozinho.</p>
        </div>
      </li>
    </ol>
  )
}

/**
 * A confirmação do descarte. É a Confirmacao do kit (components/app/transparencia/comum.tsx: o foco
 * começa em "Voltar", o erro aparece acima dos botões) com os botões de 44 px: esta tela é usada no
 * celular, e o botão do kit fica pequeno para o dedo.
 */
function ConfirmarDescarte({ quantos, executar, onFeito, onFechar }: {
  quantos: number
  executar: () => Promise<{ erro?: string; descartados?: number }>
  onFeito: (descartados: number) => void
  onFechar: () => void
}) {
  const [erro, setErro] = useState('')
  const [ocupado, iniciar] = useTransition()
  const agir = () => iniciar(async () => {
    setErro('')
    try {
      const r = await executar()
      if (r.erro) { setErro(r.erro); return }
      onFeito(r.descartados ?? 0)
    } catch {
      setErro(FALHA_DE_REDE)
    }
  })
  const um = quantos === 1
  return (
    <Dialogo papel="alertdialog" titulo={um ? 'Descartar 1 arquivo?' : `Descartar ${quantos} arquivos?`} onFechar={onFechar} podeFechar={!ocupado}>
      <div className="flex flex-col gap-3 text-sm">
        <p>{um ? 'O arquivo marcado sai' : 'Os arquivos marcados saem'} da fila e não {um ? 'entra' : 'entram'} no acervo. Use para o que não é registro real da filial.</p>
        <p>Nada é apagado: {um ? 'o arquivo continua' : 'os arquivos continuam'} no Google Drive, e dá para desfazer em “Descartadas”.</p>
      </div>
      <Rodape erros={erro ? [erro] : []} andamento={ocupado ? 'Descartando…' : ''}>
        <Button type="button" variant="outline" className="h-11" onClick={onFechar} disabled={ocupado} data-autofocus>Voltar</Button>
        <Button type="button" variant="destructive" onClick={agir} disabled={ocupado} focusableWhenDisabled className={cn('h-11', OCUPADO_SEM_PERDER_FOCO.className)}>
          {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}{ocupado ? 'Descartando…' : 'Descartar'}
        </Button>
      </Rodape>
    </Dialogo>
  )
}

/**
 * A triagem da coleta (docs/acervo.md, "Triagem da coleta"): o que chegou pelo WhatsApp e está no
 * Google Drive, para quem gerencia o acervo decidir. Na fila, a pessoa abre a foto ou assiste ao
 * vídeo, marca os arquivos e manda para o acervo (o mesmo painel do envio e da Biblioteca, com a
 * confirmação de registro real) ou descarta. Em "Descartadas", desfaz o descarte.
 *
 * Nada aqui leva o telefone inteiro nem o link do Drive: o servidor já entrega só o nome do perfil
 * e os quatro últimos dígitos (lib/acervo/triagem-regras.ts, entradaNaTela).
 */
export function TriagemDaColeta({ entradas, vista, pagina, paginas, aguardando, descartadas, configurado }: {
  entradas: EntradaNaTela[]
  vista: VistaDaTriagem
  pagina: number
  paginas: number
  aguardando: number
  descartadas: number
  /** O R2 do acervo está configurado: sem ele, dá para descartar, mas não para mandar. */
  configurado: boolean
}) {
  const id = useId()
  const router = useRouter()
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set())
  const [aberta, setAberta] = useState<EntradaNaTela | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [desfazendo, setDesfazendo] = useState<string | null>(null)
  const [recado, setRecado] = useRecado()
  // A cópia do aviso do painel "Guardar no acervo": o que foi na última rodada e o que falhou. O painel
  // mostra o dele, mas sai da tela quando a fila esvazia: aí é esta cópia que aparece, no cartão da fila
  // vazia. O painel avisa a cada vez que o aviso dele muda (ao abrir, no começo e no fim de cada rodada).
  const [aviso, setAviso] = useState<AvisoDaRodada>(SEM_AVISO)
  const decidir = useRef<HTMLElement>(null)
  const naFila = vista === 'fila'
  const temEntradas = entradas.length > 0

  // A lista da página chegou de novo do servidor: o estado que depende dela é acertado aqui, durante o
  // render (e não num efeito), para a tela nunca ser pintada com o estado da lista de antes.
  const [entradasDeAntes, setEntradasDeAntes] = useState(entradas)
  if (entradasDeAntes !== entradas) {
    setEntradasDeAntes(entradas)
    // A fila voltou a ter arquivos: o painel entra de novo na tela, sem aviso nenhum, e a cópia daqui também
    // recomeça. Sem isso, o aviso de uma rodada antiga reapareceria quando a fila esvaziasse outra vez.
    if (temEntradas && !entradasDeAntes.length) setAviso(SEM_AVISO)
    // O que saiu da página (foi para o acervo, foi descartado, outra pessoa decidiu) deixa de estar marcado:
    // se o arquivo voltar para a fila nesta mesma visita, volta desmarcado.
    const naPagina = new Set(entradas.map((e) => e.id))
    const ficam = [...marcados].filter((entradaId) => naPagina.has(entradaId))
    if (ficam.length !== marcados.size) setMarcados(new Set(ficam))
  }

  // Só o que ainda está na página: o que já foi decidido saiu da lista e deixa de contar.
  const escolhidas = useMemo(() => entradas.filter((e) => marcados.has(e.id)), [entradas, marcados])
  const paraOAcervo = useMemo(() => escolhidas.filter((e) => !e.impedimento), [escolhidas])
  const inicial = useMemo(() => loteDaColeta(paraOAcervo.map((e) => e.sugestao)), [paraOAcervo])
  const marcadosDoPainel = useMemo(() => paraOAcervo.map((e) => ({ id: e.id, nome: e.nome, categoria: (e.categoria === 'video' ? 'video' : 'foto') as 'foto' | 'video' })), [paraOAcervo])
  const quantos = escolhidas.length
  const ficamDeFora = quantos - paraOAcervo.length

  const alternar = (entradaId: string) => setMarcados((atual) => {
    const novo = new Set(atual)
    if (novo.has(entradaId)) novo.delete(entradaId)
    else novo.add(entradaId)
    return novo
  })

  // O painel avisa, no fim da rodada, o que foi para o acervo (ou já estava lá): sai da seleção na hora. A
  // página só chega de novo do servidor um instante depois, e até lá esses arquivos ainda estão na grade.
  const desmarcar = (foram: string[]) => setMarcados((atual) => {
    const ficam = [...atual].filter((entradaId) => !foram.includes(entradaId))
    return ficam.length === atual.size ? atual : new Set(ficam)
  })

  function irParaAsAcoes() {
    decidir.current?.scrollIntoView({ block: 'start' })
    decidir.current?.focus({ preventScroll: true })
  }

  async function desfazer(entrada: EntradaNaTela) {
    setDesfazendo(entrada.id)
    try {
      const r = await desfazerDescarte([entrada.id])
      if (r.erro) setRecado({ tipo: 'erro', texto: r.erro })
      else {
        setRecado({ tipo: 'ok', texto: r.devolvidos ? 'O arquivo voltou para a fila da triagem, em “Aguardando”.' : 'O arquivo já não estava entre os descartados.' })
        router.refresh()
      }
    } catch {
      setRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
    setDesfazendo(null)
  }

  return (
    <div className="flex flex-col gap-5">
      <CaminhoDoArquivo aguardando={aguardando} />
      <Card data-ajuda="acervo.triagem-aviso" className="flex items-start gap-3 border-primary/30 bg-primary/5 p-4">
        <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p className="text-sm font-medium text-pretty">{AVISO_DA_TRIAGEM}</p>
      </Card>

      <nav aria-label="O que mostrar" data-ajuda="acervo.triagem-abas" className="grid grid-cols-2 gap-2 sm:flex">
        <Link href={endereco('fila', 1)} aria-current={naFila ? 'page' : undefined} className={cn(ABA, naFila && ABA_ATIVA)}>
          Aguardando <span className="tabular-nums">({aguardando.toLocaleString('pt-BR')})</span>
        </Link>
        <Link href={endereco('descartadas', 1)} aria-current={naFila ? undefined : 'page'} className={cn(ABA, !naFila && ABA_ATIVA)}>
          Descartadas <span className="tabular-nums">({descartadas.toLocaleString('pt-BR')})</span>
        </Link>
      </nav>

      {!temEntradas ? (
        <Card className="flex flex-col gap-3 p-6 text-sm text-muted-foreground">
          {naFila && <AvisoDaRodadaNaTela aviso={aviso} />}
          {naFila && aguardando > 0 ? (
            <>
              <p>A fila mudou enquanto esta página abria.</p>
              <Button variant="outline" className="h-11 w-full sm:w-fit" render={<Link href={endereco('fila', 1)} />}>Ver a fila de novo</Button>
            </>
          ) : naFila
            ? <p>Nada aguardando agora. As fotos e os vídeos que chegarem pelo WhatsApp aparecem aqui.</p>
            : <p>Nenhum arquivo descartado.</p>}
        </Card>
      ) : (
        <>
          {naFila && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground text-pretty">
                Abra a foto ou assista ao vídeo pelo botão no canto da imagem. Marque o que é da mesma ação e decida embaixo. O selo diz o que a pessoa respondeu ao “Essas fotos são deste ano (2026)?”.
              </p>
              <div className="flex shrink-0 gap-2">
                <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={() => setMarcados(new Set(entradas.map((e) => e.id)))}>Marcar todas</Button>
                <Button variant="ghost" className="h-11 flex-1 sm:flex-none" disabled={!quantos} onClick={() => setMarcados(new Set())}>Limpar</Button>
              </div>
            </div>
          )}

          {naFila && quantos > 0 && (
            <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-card/95 p-3 shadow-sm">
              <span className="text-sm font-medium" role="status">{quantos === 1 ? '1 marcado' : `${quantos} marcados`}</span>
              <Button className="h-11" onClick={irParaAsAcoes}><ArrowDown className="size-4" aria-hidden />Decidir</Button>
            </div>
          )}

          <ul data-ajuda="acervo.triagem-grade" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {entradas.map((e) => {
              const marcado = naFila && marcados.has(e.id)
              return (
                <li key={e.id} className={cn('flex flex-col overflow-hidden rounded-lg border bg-card', marcado ? 'border-primary ring-2 ring-primary/30' : 'border-border')}>
                  <div className="relative">
                    {naFila ? (
                      <label className="relative block aspect-square cursor-pointer bg-muted">
                        <Miniatura entrada={e} />
                        <span className={cn(SOBRE_A_FOTO, 'left-1.5 top-1.5')}>
                          <input type="checkbox" checked={marcado} onChange={() => alternar(e.id)} className="size-6 accent-[var(--primary)]" aria-label={`Marcar ${oQueE(e)} de ${e.quem}, de ${e.recebido}`} />
                        </span>
                      </label>
                    ) : (
                      <div className="aspect-square bg-muted"><Miniatura entrada={e} /></div>
                    )}
                    {(e.miniatura || e.video) && (
                      <button type="button" onClick={() => setAberta(e)} className={cn(SOBRE_A_FOTO, 'bottom-1.5 right-1.5 text-foreground hover:bg-card')} aria-label={`${e.video ? 'Assistir ao vídeo' : 'Ver maior a foto'} de ${e.quem}, de ${e.recebido}`}>
                        {e.video ? <Play className="size-5" aria-hidden /> : <Maximize2 className="size-5" aria-hidden />}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-2.5">
                    <DadosDoArquivo entrada={e} />
                    {naFila && e.impedimento && (
                      <p className="flex items-start gap-1.5 rounded-md bg-warning/15 p-2 text-xs text-warning-foreground">
                        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />{e.impedimento}
                      </p>
                    )}
                    {!naFila && (
                      <>
                        {e.descartada && <p className="text-xs text-muted-foreground">{e.descartada}</p>}
                        <Button variant="outline" className="mt-auto h-11 w-full" disabled={desfazendo !== null} onClick={() => void desfazer(e)}>
                          {desfazendo === e.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Undo2 className="size-4" aria-hidden />}
                          {desfazendo === e.id ? 'Desfazendo…' : 'Desfazer'}<span className="sr-only"> o descarte d{oQueE(e)} de {e.quem}, de {e.recebido}</span>
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
          {pagina > 1
            ? <Button variant="outline" className="h-11" render={<Link href={endereco(vista, pagina - 1)} />}><ChevronLeft className="size-4" aria-hidden />Anteriores</Button>
            : <span />}
          <span className="text-sm text-muted-foreground">Página {pagina} de {paginas}</span>
          {pagina < paginas
            ? <Button variant="outline" className="h-11" render={<Link href={endereco(vista, pagina + 1)} />}>Próximas<ChevronRight className="size-4" aria-hidden /></Button>
            : <span />}
        </nav>
      )}

      {naFila && temEntradas && (
        <section ref={decidir} tabIndex={-1} aria-labelledby={`${id}-decidir`} className="flex scroll-mt-4 flex-col gap-4 outline-none">
          {/* Um parágrafo, e não um título: os dois blocos de baixo ("Guardar no acervo" e "Descartar") já são os títulos deste nível. */}
          <div className="flex flex-col gap-1">
            <p id={`${id}-decidir`} className="text-base font-semibold">O que fazer com os marcados</p>
            {paraOAcervo.length > 0 && ficamDeFora > 0 && (
              <p className="text-sm text-muted-foreground text-pretty">
                Dos {quantos} marcados, {ficamDeFora === 1 ? '1 não pode ir' : `${ficamDeFora} não podem ir`} para o acervo por aqui: o cartão {ficamDeFora === 1 ? 'dele' : 'de cada um'} diz por quê. O descarte vale para todos os marcados.
              </p>
            )}
          </div>

          {configurado ? (
            <ParaOAcervo
              onde="coleta"
              aoMudarOAviso={setAviso}
              aoTerminarARodada={desmarcar}
              mandarUm={mandarDaColetaAoAcervo}
              marcados={marcadosDoPainel}
              acervo={{ inicial, conferirImagem: true }}
              textos={{
                explicacao: 'Para o que é registro real da filial. Os marcados ganham ficha no acervo: escreva a ficha uma vez, e ela vale para todos, por isso marque juntos só os da mesma ação. O arquivo é copiado do Google Drive, e o original continua lá. Tudo entra privado: ir para o site é outro passo, foto a foto, na tela Acervo.',
                semMarcados: quantos ? 'Dos marcados, nenhum pode ir para o acervo por aqui: o cartão de cada um diz por quê.' : 'Marque em cima as fotos e os vídeos que são registros reais da filial.',
                descricao: 'Vem com a legenda que a pessoa escreveu no WhatsApp: confira. Conte o que foi a ação, para quem e com quem. Para ir ao site, precisa de pelo menos 40 letras.',
                data: inicial.data
                  ? 'Veio o dia em que os arquivos chegaram pelo WhatsApp: troque pelo dia da ação.'
                  : 'Em branco: os marcados chegaram em dias diferentes ou são de outros anos. Escreva o dia da ação, se souber.',
                // O campo que a pessoa escreveu não acompanha mais os marcados: a ajuda dele diz isso, e não de onde a sugestão viria.
                descricaoEscrita: 'Foi você quem escreveu esta descrição: ela fica como está, mesmo que os arquivos marcados mudem. Para ir ao site, precisa de pelo menos 40 letras.',
                dataEscrita: 'Foi você quem escreveu esta data: ela fica como está, mesmo que os arquivos marcados mudem.',
              }}
            />
          ) : (
            <Card className="flex items-start gap-3 border-warning/50 bg-warning/5 p-4 text-sm">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning-foreground" aria-hidden />
              <p className="text-pretty">O armazenamento do acervo não está configurado: por enquanto dá para descartar, mas não para mandar para o acervo. A tela Acervo diz o que falta.</p>
            </Card>
          )}

          <div data-ajuda="acervo.triagem-descartar" className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold">Descartar</h2>
              <p className="text-xs text-muted-foreground">
                Para o que não é registro real da filial: ilustração, imagem gerada por IA, meme, foto que veio por engano. Os marcados saem desta fila e não entram no acervo. Nada é apagado: os arquivos continuam no Google Drive, e dá para desfazer em “Descartadas”.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Button variant="destructive" className="h-11 w-full sm:w-fit" disabled={!quantos} onClick={() => setConfirmando(true)}>
                <Trash2 className="size-4" aria-hidden />Descartar{quantos ? ` (${quantos})` : ''}
              </Button>
              {!quantos && <p className="text-xs text-muted-foreground">Marque em cima o que vai ser descartado.</p>}
            </div>
          </div>
        </section>
      )}

      {confirmando && (
        <ConfirmarDescarte
          quantos={quantos}
          executar={() => descartarDaColeta(escolhidas.map((e) => e.id))}
          onFeito={(n) => {
            setConfirmando(false)
            setMarcados(new Set())
            // O aviso da rodada anterior não volta a aparecer se for este descarte que esvaziar a fila.
            setAviso(SEM_AVISO)
            setRecado({
              tipo: 'ok',
              texto: n === 0
                ? 'Nada foi descartado: os arquivos marcados já tinham sido decididos por outra pessoa.'
                : `${n === 1 ? '1 arquivo descartado' : `${n} arquivos descartados`}${n < quantos ? ` (de ${quantos} marcados; os outros já tinham sido decididos)` : ''}. Nada foi apagado: para voltar atrás, abra “Descartadas”.`,
            })
            router.refresh()
          }}
          onFechar={() => setConfirmando(false)}
        />
      )}

      {aberta && (
        <Dialogo titulo={aberta.quem} descricao={`Recebido em ${aberta.recebido}`} largura="max-w-3xl" onFechar={() => setAberta(null)}>
          {aberta.video ? <VideoAberto key={aberta.id} entrada={aberta} /> : <FotoAberta key={aberta.id} entrada={aberta} />}
          {aberta.legenda && <p className="whitespace-pre-line text-sm wrap-anywhere">{aberta.legenda}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" className="h-11" onClick={() => setAberta(null)} data-autofocus>Fechar</Button>
            {naFila && (
              <Button className="h-11" onClick={() => { alternar(aberta.id); setAberta(null) }}>
                {marcados.has(aberta.id) ? 'Desmarcar' : 'Marcar'} {aberta.video ? 'este vídeo' : 'esta foto'}
              </Button>
            )}
          </div>
        </Dialogo>
      )}

      <RegiaoDeRecados recado={recado} onFechar={() => setRecado(null)} />
    </div>
  )
}
