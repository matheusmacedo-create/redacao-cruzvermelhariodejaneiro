'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import {
  AlertTriangle, CheckCircle2, Download, Info, Loader2, Mail, MailCheck, MessageCircle, PenLine, Plus,
  Globe, ListOrdered, RefreshCw, Search, Send, Settings, Trash2, Users, X,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { rotuloDoEstado } from '@/lib/newsletter/csv'
import {
  adicionarInscrito, apagarInscrito, definirSequenciaDeBoasVindas, ligarFormularioDoSite, ligarWhatsappDaNewsletter,
  reenviarConvite, reenviarConvitesPendentes,
} from '@/app/actions/newsletter'
import { DIAS_DA_SEQUENCIA, TOTAL_DE_PASSOS, etapaNoFunil, mensagemDaSequencia, type NoFunil } from '@/lib/newsletter/sequencia'
import { resumoDosDias, temOrigemInformada, type Dia, type OrigemDoDia } from '@/lib/newsletter/crescimento'
import type { WhatsappDaNewsletter } from '@/lib/newsletter/whatsapp-regras'

export type Inscrito = {
  id: string
  /** Null em quem se inscreveu pela conversa do WhatsApp (só o número). */
  email: string | null
  nome: string
  estado: 'pendente' | 'confirmado' | 'descadastrado' | 'invalido'
  origem: string
  created_at: string
  confirmado_em: string | null
  descadastrado_em: string | null
  /** 55 + DDD + número, quando a pessoa deixou o WhatsApp (com a autorização própria até 06/12/2026; depois, pelo aceite único). */
  whatsapp?: string | null
  /** A linha da sequência de boas-vindas, quando a pessoa entrou nela. */
  funil?: NoFunil | null
  /** É voluntário (lib/newsletter/voluntarios.ts): fica fora da sequência, que leva à venda. */
  voluntario?: boolean
}

/** O número como se lê: (21) 98765-4321. O que não estiver no formato gravado aparece como veio. */
/** Como a pessoa aparece na lista: o nome; sem ele, o e-mail; sem os dois (inscrição pelo WhatsApp), o número. */
function quem(i: { nome: string; email: string | null; whatsapp?: string | null }): string {
  return i.nome || i.email || (i.whatsapp ? `WhatsApp ${whatsappLegivel(i.whatsapp)}` : '—')
}

function whatsappLegivel(numero: string): string {
  const m = /^55(\d{2})(\d{5})(\d{4})$/.exec(numero)
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : numero
}

export type Edicao = {
  id: string
  assunto: string
  estado: string
  destinatarios: string
  erro: string
  quando: string
}

type Contagens = { total: number; confirmados: number; pendentes: number; descadastrados: number; invalidos: number; comWhatsapp: number }
type Mes = { chave: string; rotulo: string; quantos: number }
type Sequencia = { ligada: boolean; ligadaEm: string | null; agora: string; emAndamento: number; doRio: number; deFora: number; voluntarios: number; podeLigar: boolean }

/**
 * O tom de cada situação.
 *
 * Cor SEMPRE acompanhada do rótulo. Situação comunicada só por cor é
 * ilegível para quem não distingue verde de vermelho — e "confirmado" e
 * "endereço inválido" são exatamente o par que se confunde.
 */
const TOM: Record<Inscrito['estado'], string> = {
  confirmado: 'bg-success/14 text-success',
  pendente: 'bg-warning/20 text-warning-foreground',
  descadastrado: 'bg-secondary text-secondary-foreground',
  invalido: 'bg-destructive/12 text-destructive',
}

const FILTROS = [
  { id: 'todos', rotulo: 'Todos' },
  { id: 'confirmado', rotulo: 'Confirmados' },
  { id: 'pendente', rotulo: 'Aguardando' },
  { id: 'descadastrado', rotulo: 'Saíram' },
  { id: 'invalido', rotulo: 'Inválidos' },
] as const

// Sempre no horário do Rio: a página é montada no servidor (em UTC) e depois no navegador; sem o fuso fixo, a hora
// de uma inscrição feita às 22h mudaria de dia entre um e outro.
const FUSO = 'America/Sao_Paulo'

function dataCurta(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: FUSO })
}

/** "14:32", no horário do Rio. */
function hora(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO })
}

/** "02/12, por volta das 10:40", para a próxima mensagem da sequência (a rotina diária leva alguns minutos). */
function diaEHora(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO })}, por volta das ${hora(iso)}`
}

/**
 * As três partes da tela (19/11/2026). Antes era uma página só, de cima a baixo: números, formulário do site, envio,
 * gráfico, lista e, lá no fim, as edições, sem botão para escrever uma. Quem abria a Newsletter para mandar um aviso
 * à lista não achava por onde. A ordem agora é a do trabalho: o botão "Nova edição" no alto, o que saiu, quem recebe,
 * e a configuração por último, porque ninguém mexe nela no dia a dia.
 */
const ABAS = [
  { id: 'edicoes', rotulo: 'Edições', icone: Send },
  { id: 'inscritos', rotulo: 'Inscritos', icone: Users },
  { id: 'configuracao', rotulo: 'Configuração', icone: Settings },
] as const

type Aba = (typeof ABAS)[number]['id']

export function Central({
  contagens, inscritos, truncada, limiteDaTela, meses, dias, origem, historico, envio, sequencia, whatsapp, podeApagar, podeExportar, abaInicial,
}: {
  contagens: Contagens
  inscritos: Inscrito[]
  truncada: boolean
  limiteDaTela: number
  meses: Mes[]
  dias: Dia[]
  origem: OrigemDoDia[]
  historico: Edicao[]
  envio: { configurado: boolean; remetente: string; responderPara: string }
  sequencia: Sequencia
  whatsapp: WhatsappDaNewsletter
  podeApagar: boolean
  podeExportar: boolean
  abaInicial?: string
}) {
  const [aba, setAba] = useState<Aba>(ABAS.some((a) => a.id === abaInicial) ? (abaInicial as Aba) : 'edicoes')
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('todos')
  const [busca, setBusca] = useState('')
  const [recado, setRecado] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null)
  const [abrindoForm, setAbrindoForm] = useState(false)
  const [processando, comecar] = useTransition()
  // O que a conferência do formulário do site respondeu (o cartão fica na aba Configuração, e a conferência roda
  // sozinha ao abrir a tela): formulário desligado é o tipo de problema que não pode ficar escondido atrás de uma aba.
  const [formularioDesligado, setFormularioDesligado] = useState(false)

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const digitos = termo.replace(/\D/g, '')
    return inscritos
      .filter((i) => filtro === 'todos' || i.estado === filtro)
      .filter((i) => !termo || (i.email ?? '').includes(termo) || i.nome.toLowerCase().includes(termo)
        || (digitos.length >= 3 && (i.whatsapp ?? '').includes(digitos)))
  }, [inscritos, filtro, busca])

  const executar = (acao: () => Promise<{ erro?: string; recado?: string }>) => {
    comecar(async () => {
      const r = await acao()
      setRecado(r.erro ? { tom: 'erro', texto: r.erro } : { tom: 'ok', texto: r.recado ?? 'Pronto.' })
    })
  }

  const irPara = (id: Aba) => {
    setAba(id)
    // O endereço acompanha a aba, para "voltar" e "atualizar" caírem no mesmo lugar. Sem navegação: é só o endereço.
    try { window.history.replaceState(null, '', id === 'edicoes' ? '/newsletter' : `/newsletter?aba=${id}`) } catch { /* só conveniência */ }
  }

  const contagemDoFiltro: Record<(typeof FILTROS)[number]['id'], number> = {
    todos: contagens.total,
    confirmado: contagens.confirmados,
    pendente: contagens.pendentes,
    descadastrado: contagens.descadastrados,
    invalido: contagens.invalidos,
  }
  // "Aguardando" é de inscrição antiga (de quando havia o clique de confirmação): só aparece enquanto houver alguma.
  const filtros = FILTROS.filter((f) => f.id !== 'pendente' || contagens.pendentes > 0)
  const precisaDeAtencao = !envio.configurado || formularioDesligado

  return (
    <div className="space-y-5">
      {recado && (
        <div className={cn(
          'flex items-start gap-2 rounded-lg px-4 py-3 text-sm',
          recado.tom === 'erro' ? 'bg-destructive/10 text-destructive' : 'bg-success/12 text-success',
        )}>
          {recado.tom === 'erro' ? <AlertTriangle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
          <p className="flex-1">{recado.texto}</p>
          <button type="button" onClick={() => setRecado(null)} aria-label="Fechar aviso" className="-m-2 p-2"><X className="size-4" /></button>
        </div>
      )}

      {precisaDeAtencao && aba !== 'configuracao' && (
        <button
          type="button" onClick={() => irPara('configuracao')}
          className="flex w-full items-start gap-3 rounded-xl bg-warning/15 px-4 py-3 text-left text-sm text-warning-foreground"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <span>
            <strong className="block text-base">{!envio.configurado ? 'O envio de e-mail não está configurado' : 'O formulário do site não está ligado'}</strong>
            {!envio.configurado ? 'Nenhuma mensagem sai até isso ser resolvido.' : 'Quem se inscreve no site pode estar ficando de fora.'} Toque para ver em Configuração.
          </span>
        </button>
      )}

      <Numeros contagens={contagens} meses={meses} historico={historico} />

      <div data-ajuda="newsletter.abas" role="tablist" aria-label="Partes da Newsletter" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {ABAS.map(({ id, rotulo, icone: Icone }) => (
          <button
            key={id} type="button" role="tab" aria-selected={aba === id} aria-controls={`painel-${id}`}
            onClick={() => irPara(id)}
            className={cn(
              'relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-sm font-medium transition-colors sm:flex-row sm:gap-2 sm:text-base',
              aba === id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icone className="size-4" />
            <span>{rotulo}</span>
            {id === 'configuracao' && precisaDeAtencao && (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-warning" aria-label="precisa de atenção" />
            )}
          </button>
        ))}
      </div>

      {/* Os três painéis ficam montados e só um aparece: trocar de aba não perde a busca digitada, e a conferência do
          formulário do site (na Configuração) roda ao abrir a tela, esteja a aba aberta ou não. */}
      <div id="painel-edicoes" role="tabpanel" hidden={aba !== 'edicoes'}>
        <Historico edicoes={historico} naLista={contagens.confirmados} />
      </div>

      <div id="painel-inscritos" role="tabpanel" hidden={aba !== 'inscritos'} className="space-y-5">
        <PorDia dias={dias} total={contagens.total} />
        <DeOndeVieram origem={origem} />
        <Crescimento meses={meses} total={contagens.total} />

        <Card>
          <div data-ajuda="newsletter.lista" className="space-y-3 border-b border-border p-4">
            <div className="flex flex-wrap gap-2">
              {filtros.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFiltro(f.id)}
                  aria-pressed={filtro === f.id}
                  className={cn(
                    'flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors',
                    filtro === f.id ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f.rotulo}
                  <span className="tabular-nums opacity-70">{contagemDoFiltro[f.id]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por e-mail, nome ou WhatsApp"
                  aria-label="Buscar na lista"
                  className="h-11 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-base outline-none focus:border-primary sm:text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <Button variant="outline" className="h-11 px-4" onClick={() => setAbrindoForm((v) => !v)}>
                  <Plus className="size-4" />Acrescentar
                </Button>
                {podeExportar && <Button variant="outline" className="h-11 px-4" render={<a href="/api/newsletter/exportar" />}>
                  <Download className="size-4" />Exportar
                </Button>}
              </div>
            </div>
          </div>

          {abrindoForm && <FormularioManual executar={executar} processando={processando} fechar={() => setAbrindoForm(false)} />}

          <Tabela
            lista={lista}
            vazia={inscritos.length === 0}
            buscando={busca.trim().length > 0}
            podeApagar={podeApagar}
            executar={executar}
            processando={processando}
            sequencia={sequencia}
          />

          {truncada && (
            <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
              A tela mostra os {limiteDaTela} mais recentes de {contagens.total}. Use <strong>Exportar</strong> para a lista inteira.
            </p>
          )}
        </Card>
      </div>

      <div id="painel-configuracao" role="tabpanel" hidden={aba !== 'configuracao'} className="space-y-5">
        <FormularioDaHome podeLigar={podeApagar} executar={executar} processando={processando} aoConferir={setFormularioDesligado} />
        <SequenciaDeBoasVindas sequencia={sequencia} executar={executar} processando={processando} />
        <NumeroDaNewsletter whatsapp={whatsapp} podeLigar={sequencia.podeLigar} executar={executar} processando={processando} />
        <EstadoDoEnvio envio={envio} pendentes={contagens.pendentes} executar={executar} processando={processando} />
      </div>
    </div>
  )
}

/**
 * Os números.
 *
 * Contagem não vira gráfico: é um valor único, e o número escrito é a forma
 * mais legível que existe para um valor único. Gráfico aqui seria decoração.
 */
function Numeros({ contagens, meses, historico }: { contagens: Contagens; meses: Mes[]; historico: Edicao[] }) {
  // Três números que respondem ao que se quer saber ao abrir a tela: quantos recebem, se a lista está crescendo e
  // quando saiu a última edição. "Saíram" e "Inválidos" foram para os filtros da lista, onde dá para ver quem são.
  const noMes = meses[meses.length - 1]?.quantos ?? 0
  const ultima = historico.find((e) => e.estado === 'publicada')
  const tiles = [
    { rotulo: 'Na lista', valor: String(contagens.confirmados), dica: contagens.confirmados === 1 ? 'pessoa' : 'pessoas', destaque: true },
    { rotulo: 'Novas este mês', valor: String(noMes), dica: noMes === 1 ? 'inscrição' : 'inscrições' },
    { rotulo: 'Com WhatsApp', valor: String(contagens.comWhatsapp), dica: contagens.comWhatsapp === 1 ? 'pessoa deixou o número' : 'pessoas deixaram o número' },
    { rotulo: 'Última edição', valor: ultima?.quando ? dataCurta(ultima.quando).slice(0, 5) : '—', dica: ultima ? ultima.assunto : 'Nenhuma enviada ainda' },
  ]
  return (
    <div data-ajuda="newsletter.numeros" className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <Card key={t.rotulo} className="min-w-0 p-3 sm:p-5">
          <p className="text-[0.7rem] font-semibold uppercase leading-tight tracking-wide text-muted-foreground sm:text-xs">{t.rotulo}</p>
          <p className={cn('mt-1.5 text-2xl font-bold tabular-nums sm:text-3xl', t.destaque && 'text-primary')}>{t.valor}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted-foreground">{t.dica}</p>
        </Card>
      ))}
    </div>
  )
}

/**
 * O formulário da home: saber se está ligado — e só então falar.
 *
 * A primeira versão esperava um clique em "Ver situação" para conferir, e até
 * lá abria no aviso de perigo com o botão "Ligar o formulário" — TODA visita à
 * Central recomeçava do susto, mesmo com o formulário ligado há dias. Alarme
 * que dispara sem conferir ensina a ser ignorado, e o dia em que o formulário
 * cair de verdade ninguém vai acreditar nele.
 *
 * Agora a conferência roda sozinha ao abrir o cartão. Ela lê a home pública
 * pela rota de diagnóstico, mas não segura a tela: o resto da Central abre na
 * hora, e este cartão diz "conferindo…" até saber — e só acusa quando SABE
 * que está desligado.
 */
function FormularioDaHome({ podeLigar, executar, processando, aoConferir }: {
  podeLigar: boolean
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
  /** Diz à Central se a conferência achou o formulário desligado (só o que foi conferido e deu errado). */
  aoConferir?: (desligado: boolean) => void
}) {
  const [estado, setEstado] = useState<string | null>(null)
  const [olhando, setOlhando] = useState(false)

  const olhar = useCallback(async () => {
    setOlhando(true)
    try {
      // Só a leitura da home: esta conferência roda sozinha a cada abertura, e não chama o Resend para isso.
      const r = await fetch('/api/admin/newsletter-check?so=formulario')
      const d = await r.json()
      setEstado(r.status === 403 ? 'restrito' : (d.formularioDaHome ?? 'sem-resposta'))
    } catch {
      setEstado('sem-resposta')
    } finally {
      setOlhando(false)
    }
  }, [])

  // No modo estrito o efeito roda duas vezes; a trava evita a chamada dupla.
  const jaOlhou = useRef(false)
  useEffect(() => {
    if (jaOlhou.current) return
    jaOlhou.current = true
    olhar()
  }, [olhar])

  const ligado = estado === 'ligado'
  // Só é problema o que foi CONFERIDO e deu errado. Conferência que não
  // respondeu é dúvida, e dúvida não veste vermelho.
  const desligado = estado !== null && !ligado && estado !== 'restrito' && estado !== 'sem-resposta'

  useEffect(() => { aoConferir?.(desligado) }, [desligado, aoConferir])

  return (
    <Card data-ajuda="newsletter.formulario" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Globe className="size-4 text-muted-foreground" />
            <h2 className="font-semibold">Formulário do site</h2>
            {estado === null && (
              <span className="flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                <Loader2 className="size-3 animate-spin" />Conferindo…
              </span>
            )}
            {estado !== null && (
              <span className={cn(
                'rounded-md px-2 py-0.5 text-xs font-medium',
                ligado ? 'bg-success/14 text-success'
                  : desligado ? 'bg-warning/20 text-warning-foreground'
                    : 'bg-muted text-muted-foreground',
              )}>
                {ligado ? 'Ligado'
                  : estado === 'restrito' ? 'Restrito a administrador'
                    : estado === 'sem-resposta' ? 'Sem resposta agora'
                      : 'Não está ligado'}
              </span>
            )}
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {estado === null
              ? 'Conferindo se o formulário da home aponta para cá…'
              : ligado
                ? 'A home de cruzvermelhariodejaneiro.org envia as inscrições para cá.'
                : estado === 'restrito'
                  ? 'A situação do formulário é visível para administradores.'
                  : estado === 'sem-resposta'
                    ? 'Não consegui ler a home do site agora. Isso costuma ser instabilidade passageira — confira de novo daqui a pouco.'
                    : 'A home promete "Receba novidades da Cruz Vermelha RJ". Enquanto o formulário de lá não apontar para cá, quem se inscreve tem o endereço descartado sem saber.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-11 px-4" onClick={olhar} disabled={olhando}>
            {olhando ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Ver situação
          </Button>
          {podeLigar && desligado && (
            <Button
              className="h-11 px-4"
              disabled={processando}
              onClick={() => executar(async () => {
                const r = await ligarFormularioDoSite()
                if (!r.erro) setEstado('ligado')
                return r
              })}
            >
              {processando ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />}
              Ligar o formulário
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

/**
 * A sequência de boas-vindas: quatro mensagens que o Palácio envia sozinho a quem se inscreve
 * (lib/newsletter/sequencia.ts). O cartão diz se está ligada, mostra cada mensagem com o dia em que sai e um link
 * para ver como ela chega, e tem o interruptor. Ligar é escrever em nome da filial sem ninguém apertar "enviar" a
 * cada vez: por isso o botão é de quem pode enviar uma edição, e as mensagens ficam à vista antes de ligar.
 */
function SequenciaDeBoasVindas({ sequencia, executar, processando }: {
  sequencia: Sequencia
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
}) {
  const previa = (passo: number, regiao?: 'rj' | 'fora') => `/api/newsletter/sequencia/previa?passo=${passo}${regiao ? `&regiao=${regiao}` : ''}`
  const passos = DIAS_DA_SEQUENCIA.map((dia, i) => {
    const passo = i + 1
    const rio = mensagemDaSequencia(passo, { regiao: 'rj', urlDaRegiao: '#' })
    const fora = mensagemDaSequencia(passo, { regiao: 'fora', urlDaRegiao: '#' })
    return { passo, dia, rio, fora, muda: rio?.assunto !== fora?.assunto }
  })
  const link = 'inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-2'
  return (
    <Card data-ajuda="newsletter.sequencia" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ListOrdered className="size-4 text-muted-foreground" />
            <h2 className="font-semibold">Sequência de boas-vindas</h2>
            <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', sequencia.ligada ? 'bg-success/14 text-success' : 'bg-muted text-muted-foreground')}>
              {sequencia.ligada ? 'Ligada' : 'Desligada'}
            </span>
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Quatro mensagens curtas que saem sozinhas nos 14 dias depois da inscrição. Quem é do estado do Rio recebe o convite para os cursos e o voluntariado; quem não é recebe os guias e o convite para doar. A região vem do DDD do WhatsApp; só quem não deixou o celular recebe, na primeira mensagem, a pergunta se mora no estado do Rio. Só entra quem se inscrever depois de ligar. Voluntário não recebe: ela leva a curso pago e a doação, e o voluntariado terá um fluxo próprio.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {sequencia.emAndamento === 1 ? '1 pessoa recebendo' : `${sequencia.emAndamento} pessoas recebendo`} · {sequencia.doRio} do estado do Rio · {sequencia.deFora} de fora
            {sequencia.voluntarios > 0 && ` · ${sequencia.voluntarios === 1 ? '1 voluntário, que não recebe' : `${sequencia.voluntarios} voluntários, que não recebem`}`}
          </p>
        </div>
        {sequencia.podeLigar && (
          <Button
            variant={sequencia.ligada ? 'outline' : 'default'} className="h-11 px-4" disabled={processando}
            onClick={() => executar(() => definirSequenciaDeBoasVindas(!sequencia.ligada))}
          >
            {processando ? <Loader2 className="size-4 animate-spin" /> : <ListOrdered className="size-4" />}
            {sequencia.ligada ? 'Desligar a sequência' : 'Ligar a sequência'}
          </Button>
        )}
      </div>
      <ol className="mt-4 divide-y divide-border border-t border-border">
        {passos.map((p) => (
          <li key={p.passo} className="py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{p.dia} dias depois</p>
            {p.muda ? (
              <div className="mt-1 space-y-1 text-sm">
                <p><span className="text-muted-foreground">Quem mora no Rio:</span> {p.rio?.assunto} · <a className={link} href={previa(p.passo, 'rj')} target="_blank" rel="noreferrer">Ver a mensagem</a></p>
                <p><span className="text-muted-foreground">Quem mora fora:</span> {p.fora?.assunto} · <a className={link} href={previa(p.passo, 'fora')} target="_blank" rel="noreferrer">Ver a mensagem</a></p>
              </div>
            ) : (
              <p className="mt-1 text-sm">{p.rio?.assunto} · <a className={link} href={previa(p.passo)} target="_blank" rel="noreferrer">Ver a mensagem</a></p>
            )}
          </li>
        ))}
      </ol>
    </Card>
  )
}

/**
 * O número de WhatsApp só da newsletter (14/12/2026): outro número da mesma conta da Kapso, nunca o do Palácio nem o da
 * campanha. Por enquanto ele só responde a quem escreve: apresenta a newsletter e atende o SAIR, que tira o número da
 * lista. O cartão mostra qual é o número, o nome que aparece para quem recebe e se o recebimento está ligado.
 *
 * O nome conta: o aceite da pessoa foi para a Cruz Vermelha Brasileira Rio de Janeiro, e um número que aparece com
 * outro nome parece golpe. Por isso o aviso quando o nome não é o da filial.
 */
function NumeroDaNewsletter({ whatsapp, podeLigar, executar, processando }: {
  whatsapp: WhatsappDaNewsletter
  podeLigar: boolean
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
}) {
  const ligado = whatsapp?.recebimento === 'ligado'
  // Sem o nome (a Kapso não respondeu), não dá para afirmar que é o da filial: o cartão pede a conferência.
  const nomeDaFilial = !!whatsapp?.nome && /cruz vermelha/i.test(whatsapp.nome)
  const situacao = !whatsapp ? 'Sem número' : ligado ? 'Recebendo' : whatsapp.recebimento === 'desconhecido' ? 'Sem resposta da Kapso' : 'Desligado'
  return (
    <Card data-ajuda="newsletter.whatsapp" className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <MessageCircle className="size-4 text-muted-foreground" aria-hidden />
        <h2 className="font-semibold">WhatsApp da newsletter</h2>
        <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', ligado ? 'bg-success/14 text-success' : 'bg-muted text-muted-foreground')}>{situacao}</span>
      </div>
      {!whatsapp ? (
        <div className="mt-2 max-w-2xl space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>A newsletter usa um número de WhatsApp só dela, separado do número do Palácio e do número da campanha. Quem assina nunca conversa com o número da equipe.</p>
          <p>Para ligar: conecte o número na Kapso e salve o Phone number ID dele em <Link href="/configuracoes/integracoes" className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-2">Integrações</Link>, no cartão do WhatsApp, no campo do número da newsletter. Depois volte aqui.</p>
        </div>
      ) : (
        <div className="mt-2 max-w-2xl space-y-2 text-sm leading-relaxed">
          <p>{whatsapp.numero ? <>Número: <span className="font-semibold">{whatsapp.numero}</span></> : 'O número está salvo, mas a Kapso não respondeu qual é agora.'}</p>
          <p>Nome que aparece para quem recebe: {whatsapp.nome ? <span className="font-semibold">{whatsapp.nome}</span> : <span className="text-muted-foreground">a Kapso não informou agora</span>}</p>
          {!nomeDaFilial && (
            <p className="flex items-start gap-2 rounded-md bg-warning/14 p-3 text-warning-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {whatsapp.nome
                  ? 'Esse não é o nome da Cruz Vermelha Brasileira Rio de Janeiro. Quem autorizou receber pelo WhatsApp autorizou a filial: antes de usar o número, peça na Kapso a troca do nome que aparece.'
                  : 'Confira no painel da Kapso se o nome que aparece é o da Cruz Vermelha Brasileira Rio de Janeiro antes de usar o número. Quem autorizou receber pelo WhatsApp autorizou a filial.'}
              </span>
            </p>
          )}
          <p className="text-muted-foreground">
            {ligado
              ? 'Quem escreve para este número recebe a apresentação da newsletter, e quem responde SAIR deixa de receber por lá.'
              : whatsapp.recebimento === 'desconhecido'
                ? 'Não foi possível conferir o recebimento agora. Tente de novo em instantes.'
                : 'Recebimento desligado: quem escreve para este número fica sem resposta, e o SAIR não é atendido.'}
            {' '}Por enquanto o número só responde a quem escreve; os envios da newsletter pelo WhatsApp vêm depois.
          </p>
          {podeLigar && !ligado && (
            <Button type="button" className="h-11 px-4" disabled={processando} onClick={() => executar(() => ligarWhatsappDaNewsletter())}>
              {processando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}Ligar o recebimento
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}

/**
 * O estado do envio, e o que fazer com os pendentes.
 *
 * A conferência do domínio é sob demanda, não no carregamento: é uma chamada
 * ao Resend, e a tela não pode abrir na velocidade dele.
 *
 * O ícone do resultado segue o tom que o diagnóstico devolve
 * (lib/newsletter/diagnostico.ts): certo, atenção, ou neutro quando não deu
 * para conferir. Não dar para conferir não é problema, e não veste o alerta.
 */
function EstadoDoEnvio({ envio, pendentes, executar, processando }: {
  envio: { configurado: boolean; remetente: string; responderPara: string }
  pendentes: number
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
}) {
  const [conferindo, setConferindo] = useState(false)
  const [diagnostico, setDiagnostico] = useState<{ veredito?: string; oQueFazer?: string[]; tom?: 'ok' | 'neutro' | 'atencao' } | null>(null)

  const conferir = async () => {
    setConferindo(true)
    try {
      const r = await fetch('/api/admin/newsletter-check')
      setDiagnostico(r.status === 403
        ? { veredito: 'O diagnóstico completo é restrito a administradores.', tom: 'neutro' }
        : await r.json())
    } catch {
      setDiagnostico({ veredito: 'Não foi possível conferir agora.', tom: 'neutro' })
    } finally {
      setConferindo(false)
    }
  }

  return (
    <Card data-ajuda="newsletter.envio" className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Mail className="size-4 text-muted-foreground" />
            <h2 className="font-semibold">Envio</h2>
            <span className={cn(
              'rounded-md px-2 py-0.5 text-xs font-medium',
              envio.configurado ? 'bg-success/14 text-success' : 'bg-warning/20 text-warning-foreground',
            )}>
              {envio.configurado ? 'Configurado' : 'Sem chave do Resend'}
            </span>
          </div>
          <p className="mt-2 break-all text-sm text-muted-foreground">
            Sai de <strong className="text-foreground">{envio.remetente}</strong>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {envio.responderPara
              ? <>Respostas vão para {envio.responderPara}.</>
              : <>Sem endereço de resposta configurado: quem responder a uma edição escreve para o vazio.</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="h-11 px-4" onClick={conferir} disabled={conferindo}>
            {conferindo ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            Conferir envio
          </Button>
          {pendentes > 0 && (
            <Button
              className="h-11 px-4"
              disabled={processando || !envio.configurado}
              onClick={() => executar(() => reenviarConvitesPendentes())}
            >
              <Send className="size-4" />
              Reenviar {pendentes} convite{pendentes === 1 ? '' : 's'}
            </Button>
          )}
        </div>
      </div>

      {diagnostico && (
        <div className="mt-4 space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
          {diagnostico.veredito && (
            <p className="flex items-start gap-2">
              {diagnostico.tom === 'ok'
                ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                : diagnostico.tom === 'neutro'
                  ? <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />}
              <span className="min-w-0 break-words">{diagnostico.veredito}</span>
            </p>
          )}
          {diagnostico.oQueFazer?.map((item, i) => (
            <p key={i} className="break-words pl-6 text-xs leading-relaxed text-muted-foreground">• {item}</p>
          ))}
        </div>
      )}
    </Card>
  )
}

/**
 * Quantas pessoas entraram em cada dia, nos últimos 30 (lib/newsletter/crescimento.ts).
 *
 * É o gráfico de quem quer saber se o que mudou ontem trouxe gente: um anúncio, uma caixa nova no site. Os números
 * que mais importam vão escritos acima (hoje, ontem, a semana contra a anterior), porque trinta barras num celular
 * não cabem com o valor em cima de cada uma. No celular aparecem os últimos 14 dias; no computador, os 30, com o
 * valor sobre a barra. A parte escura da barra é quem também deixou o WhatsApp. Cada barra tem o texto completo
 * para leitor de tela e para quem para o dedo ou o mouse nela.
 */
function PorDia({ dias, total }: { dias: Dia[]; total: number }) {
  if (!total || !dias.length) return null
  const teto = Math.max(...dias.map((d) => d.quantos), 1)
  const r = resumoDosDias(dias)
  const comWhatsapp = dias.reduce((s, d) => s + d.comWhatsapp, 0)
  const numeros = [
    { rotulo: 'Hoje', valor: r.hoje },
    { rotulo: 'Ontem', valor: r.ontem },
    { rotulo: 'Últimos 7 dias', valor: r.seteDias },
    { rotulo: '7 dias anteriores', valor: r.seteAnteriores },
  ]
  return (
    <Card data-ajuda="newsletter.por-dia" className="p-5">
      <h2 className="font-semibold">Inscrições por dia</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        <span className="sm:hidden">Últimos 14 dias.</span><span className="hidden sm:inline">Últimos 30 dias.</span> Horário de Brasília.
        {comWhatsapp > 0 && <> A parte escura é quem também deixou o WhatsApp ({comWhatsapp} em 30 dias).</>}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {numeros.map((n) => (
          <div key={n.rotulo}>
            <dt className="text-xs text-muted-foreground">{n.rotulo}</dt>
            <dd className="text-2xl font-bold tabular-nums">{n.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex items-end gap-1 sm:gap-1.5" role="img" aria-label={`Inscrições por dia: ${dias.map((d) => `${d.rotulo}, ${d.quantos}`).join('; ')}`}>
        {dias.map((d, i) => {
          const altura = Math.max((d.quantos / teto) * 96, d.quantos ? 6 : 2)
          // O rótulo do dia aparece de 5 em 5, contando de hoje para trás: hoje sempre tem rótulo.
          const comRotulo = (dias.length - 1 - i) % 5 === 0
          return (
            <div
              key={d.chave} title={`${d.rotulo}: ${d.quantos === 1 ? '1 inscrição' : `${d.quantos} inscrições`}${d.comWhatsapp ? `, ${d.comWhatsapp} com WhatsApp` : ''}`}
              className={cn('min-w-0 flex-1 flex-col items-center gap-1.5', i < dias.length - 14 ? 'hidden sm:flex' : 'flex')}
            >
              <span className="hidden h-4 text-[11px] font-semibold tabular-nums text-foreground sm:block">{d.quantos || ''}</span>
              <div className={cn('flex w-full max-w-8 flex-col justify-end overflow-hidden rounded-t', d.quantos ? 'bg-primary' : 'bg-border')} style={{ height: `${altura}px` }}>
                {d.comWhatsapp > 0 && <div className="w-full bg-foreground" style={{ height: `${(d.comWhatsapp / d.quantos) * 100}%` }} />}
              </div>
              <span className="h-4 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">{comRotulo ? d.rotulo : ''}</span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

/**
 * De onde vieram as inscrições dos últimos 7 dias (lib/newsletter/crescimento.ts, origemPorDia), para comparar com o
 * Google Ads (30/11/2026).
 *
 * Uma tabela de quatro colunas curtas, que cabe em 390 px: o dia, o total, quem aceitou a medição no aviso de
 * cookies e, destes, quem veio de anúncio do Google. A última coluna é a que se compara com a conversão "Cadastro no
 * site" do Google Ads; o texto abaixo diz por que os dois podem diferir um pouco. Dia em que nenhuma inscrição informa
 * a origem (antes da mudança, manual, página antiga) mostra um traço, e não zero: zero diria que ninguém veio.
 * Só aparece depois que a primeira inscrição com a origem chegou.
 */
function DeOndeVieram({ origem }: { origem: OrigemDoDia[] }) {
  if (!temOrigemInformada(origem)) return null
  const linhas = [...origem].reverse()
  const semInformacao = origem.reduce((s, d) => s + d.semInformacao, 0)
  const daMeta = origem.reduce((s, d) => s + d.anuncioMeta, 0)
  return (
    <Card data-ajuda="newsletter.origem" className="p-5">
      <h2 className="font-semibold">De onde vieram</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Últimos 7 dias, horário de Brasília. A origem só fica registrada para quem aceitou a medição no aviso de cookies do site.
      </p>
      <table className="mt-4 w-full text-left text-base">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th scope="col" className="py-2 pr-2 font-medium">Dia</th>
            <th scope="col" className="py-2 pr-2 text-right font-medium">Inscrições</th>
            <th scope="col" className="py-2 pr-2 text-right font-medium">Aceitaram a medição</th>
            <th scope="col" className="py-2 text-right font-medium">Do anúncio do Google</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((d) => {
            const informado = d.comMedicao + d.semMedicao > 0
            return (
              <tr key={d.chave} className="border-b border-border last:border-0">
                <th scope="row" className="py-2.5 pr-2 font-medium tabular-nums">{d.rotulo}</th>
                <td className="py-2.5 pr-2 text-right tabular-nums">{d.quantos}</td>
                <td className="py-2.5 pr-2 text-right tabular-nums">{informado ? d.comMedicao : '—'}</td>
                <td className="py-2.5 text-right text-lg font-bold tabular-nums">{informado ? d.anuncioGoogle : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <div className="mt-4 space-y-2 text-sm text-muted-foreground">
        <p>
          <strong className="font-semibold text-foreground">Para comparar com o Google Ads,</strong> use a última coluna: ela é o que a conversão
          “Cadastro no site” deve mostrar. Pode diferir um pouco, porque o Google Ads conta no dia do clique no anúncio, no horário de Noronha
          (uma hora à frente de Brasília), e conta também quem clicou num anúncio dias antes e voltou ao site por outro caminho.
        </p>
        <p>O Google não vê quem não aceitou a medição, e por isso não conta essas inscrições.</p>
        {daMeta > 0 && <p>{daMeta === 1 ? '1 inscrição veio de anúncio da Meta (Facebook ou Instagram): ela não entra' : `${daMeta} inscrições vieram de anúncio da Meta (Facebook ou Instagram): elas não entram`} no Google Ads.</p>}
        {semInformacao > 0 && (
          <p>{semInformacao === 1 ? '1 inscrição não informa' : `${semInformacao} inscrições não informam`} a origem: são de antes desta mudança, feitas à mão ou de página antiga ainda guardada no navegador.</p>
        )}
      </div>
    </Card>
  )
}

/**
 * Como a lista cresceu.
 *
 * Barras de série única, com o valor escrito em cima de cada uma. O rótulo
 * direto vale mais do que uma dica ao passar o mouse: o número fica legível
 * sempre, inclusive para quem navega por toque ou por leitor de tela, e a
 * altura da barra vira reforço em vez de ser a única informação.
 *
 * Só aparece quando há alguém na base. Seis barras zeradas não informam nada
 * que a frase "ainda não há inscrições" não diga melhor.
 */
function Crescimento({ meses, total }: { meses: Mes[]; total: number }) {
  if (!total) return null
  const teto = Math.max(...meses.map((m) => m.quantos), 1)

  return (
    <Card className="p-5">
      <h2 className="font-semibold">Inscrições por mês</h2>
      <p className="mt-1 text-xs text-muted-foreground">Últimos seis meses.</p>
      <div className="mt-5 flex items-end gap-2" role="img" aria-label={`Inscrições por mês: ${meses.map((m) => `${m.rotulo}, ${m.quantos}`).join('; ')}`}>
        {meses.map((m) => (
          <div key={m.chave} className="flex flex-1 flex-col items-center gap-1.5">
            <span className="text-xs font-semibold tabular-nums text-foreground">{m.quantos || ''}</span>
            {/* Barra estreita, não bloco: a marca fina deixa a diferença de
                altura ser lida como comparação, e não como área colorida.
                Mês sem inscrição vira um traço na linha de base — o buraco na
                sequência informa mais do que a ausência da barra. */}
            <div
              className={cn('w-full max-w-14 rounded-t bg-primary', !m.quantos && 'bg-border')}
              style={{ height: `${Math.max((m.quantos / teto) * 96, m.quantos ? 6 : 2)}px` }}
            />
            <span className="text-xs capitalize text-muted-foreground">{m.rotulo}</span>
          </div>
        ))}
      </div>
    </Card>
  )
}

function FormularioManual({ executar, processando, fechar }: {
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
  fechar: () => void
}) {
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [confirmou, setConfirmou] = useState(false)

  return (
    <form
      className="border-b border-border bg-muted/30 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        const dados = new FormData()
        dados.set('email', email)
        dados.set('nome', nome)
        executar(async () => {
          const r = await adicionarInscrito(dados)
          if (!r.erro) { setEmail(''); setNome(''); setConfirmou(false); fechar() }
          return r
        })
      }}
    >
      <div className="flex flex-wrap gap-2">
        <input
          type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="e-mail" aria-label="E-mail"
          className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
        />
        <input
          value={nome} onChange={(e) => setNome(e.target.value)}
          placeholder="nome (opcional)" aria-label="Nome"
          className="h-9 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary"
        />
        <Button type="submit" className="h-11 px-4" disabled={processando || !confirmou}>
          {processando ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Acrescentar
        </Button>
        <Button type="button" variant="ghost" className="h-11 px-4" onClick={fechar}>Cancelar</Button>
      </div>

      {/* A trava do consentimento. Sem esta afirmação o botão não habilita:
          acrescentar endereço de quem não pediu é o caminho mais curto para a
          instituição inteira ser marcada como spam. */}
      <label className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
        <input type="checkbox" checked={confirmou} onChange={(e) => setConfirmou(e.target.checked)} className="mt-0.5" />
        <span>
          Declaro que esta pessoa pediu para receber a newsletter. Ela entra na lista na hora e
          recebe uma mensagem de boas-vindas, com o link para sair. Um endereço por vez, de propósito.
        </span>
      </label>
    </form>
  )
}

/**
 * Em que parte da sequência de boas-vindas a pessoa está (30/11/2026): quatro marcas, uma por mensagem, cheias as que
 * já saíram, e embaixo o que vem a seguir. As marcas nunca falam sozinhas: o rótulo diz o mesmo em palavras.
 */
function EtapaDoFunil({ inscrito, sequencia, compacta }: { inscrito: Inscrito; sequencia: Sequencia; compacta?: boolean }) {
  const ligadaEm = sequencia.ligadaEm ? new Date(sequencia.ligadaEm).getTime() : null
  const etapa = etapaNoFunil({
    funil: inscrito.funil ?? null,
    estado: inscrito.estado,
    ligada: sequencia.ligada,
    entrouAntes: ligadaEm === null || new Date(inscrito.created_at).getTime() < ligadaEm,
    voluntario: inscrito.voluntario,
  })
  const proxima = etapa.proximaEm
    ? (new Date(etapa.proximaEm).getTime() <= new Date(sequencia.agora).getTime() ? `${etapa.detalhe}: sai no próximo envio` : `${etapa.detalhe} em ${diaEHora(etapa.proximaEm)}`)
    : etapa.detalhe
  const cor = etapa.tipo === 'concluiu' ? 'bg-success' : etapa.tipo === 'parada' ? 'bg-muted-foreground' : 'bg-primary'
  return (
    <div className={cn('text-xs text-muted-foreground', compacta && 'mt-1.5')}>
      {etapa.tipo !== 'fora' && (
        <span className="mb-1 flex gap-1" aria-hidden>
          {Array.from({ length: TOTAL_DE_PASSOS }, (_, n) => (
            <span key={n} className={cn('h-1.5 w-5 rounded-full', n < etapa.recebidas ? cor : 'bg-border')} />
          ))}
        </span>
      )}
      <p className={cn('font-medium', etapa.tipo === 'fora' ? 'text-muted-foreground' : 'text-foreground')}>{etapa.rotulo}</p>
      {proxima && <p>{proxima}</p>}
      {etapa.regiao && <p>{etapa.regiao}</p>}
    </div>
  )
}

function Tabela({ lista, vazia, buscando, podeApagar, executar, processando, sequencia }: {
  sequencia: Sequencia
  lista: Inscrito[]
  vazia: boolean
  /** Há termo de busca digitado — muda o que a lista vazia significa. */
  buscando: boolean
  podeApagar: boolean
  executar: (a: () => Promise<{ erro?: string; recado?: string }>) => void
  processando: boolean
}) {
  const [confirmandoApagar, setConfirmandoApagar] = useState<string | null>(null)

  if (vazia) {
    return (
      <div className="p-10 text-center">
        <MailCheck className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 font-medium">Ainda não há ninguém na lista</p>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
          As inscrições chegam pelo formulário do site institucional. Se ele já está publicado e
          nada aparece aqui, use <strong>Conferir envio</strong> acima — o diagnóstico diz se o
          formulário da home está ligado nesta rota ou se ainda é o decorativo.
        </p>
      </div>
    )
  }

  if (!lista.length) {
    // A frase muda conforme a causa. "Nenhum inscrito nesta situação" com o
    // filtro em Todos e uma busca digitada manda procurar no lugar errado.
    return (
      <p className="p-10 text-center text-sm text-muted-foreground">
        {buscando ? 'Nenhum inscrito corresponde à busca.' : 'Nenhum inscrito nesta situação.'}
      </p>
    )
  }

  const acoes = (i: Inscrito) => (
    <div className="flex items-center justify-end gap-1">
      {i.estado === 'pendente' && (
        <Button
          variant="ghost" className="h-11 px-3" disabled={processando}
          onClick={() => {
            const dados = new FormData(); dados.set('id', i.id)
            executar(() => reenviarConvite(dados))
          }}
        >
          <Send className="size-4" />Reenviar
        </Button>
      )}
      {podeApagar && (
        confirmandoApagar === i.id ? (
          <span className="flex items-center gap-1">
            <Button
              variant="ghost" disabled={processando}
              className="h-11 px-3 text-destructive"
              onClick={() => {
                const dados = new FormData(); dados.set('id', i.id)
                setConfirmandoApagar(null)
                executar(() => apagarInscrito(dados))
              }}
            >
              Apagar mesmo
            </Button>
            <Button variant="ghost" className="h-11 px-3" onClick={() => setConfirmandoApagar(null)}>Não</Button>
          </span>
        ) : (
          <Button
            variant="ghost" className="size-11"
            aria-label={`Apagar ${quem(i)}`}
            onClick={() => setConfirmandoApagar(i.id)}
          >
            <Trash2 className="size-4" />
          </Button>
        )
      )}
    </div>
  )

  return (
    <>
    {/* No celular, uma pessoa por linha, em cartão: tabela de seis colunas em 390 px obriga a arrastar de lado para
        ler a situação, que é a coluna que mais importa. */}
    <ul className="divide-y divide-border md:hidden">
      {lista.map((i) => (
        <li key={i.id} className="flex items-start gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="break-all text-base font-medium">{quem(i)}</p>
            {i.nome && i.email && <p className="break-all text-sm text-muted-foreground">{i.email}</p>}
            {i.whatsapp && <p className="text-sm tabular-nums text-muted-foreground">WhatsApp {whatsappLegivel(i.whatsapp)}</p>}
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className={cn('rounded-md px-2 py-0.5 font-medium', TOM[i.estado])}>{rotuloDoEstado(i.estado)}</span>
              <span className="tabular-nums">desde {dataCurta(i.created_at)} às {hora(i.created_at)}</span>
              <span className="capitalize">· {i.origem}</span>
            </p>
            <EtapaDoFunil inscrito={i} sequencia={sequencia} compacta />
          </div>
          {acoes(i)}
        </li>
      ))}
    </ul>
    <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="px-4 py-3 font-semibold">Pessoa</th>
            <th className="px-4 py-3 font-semibold">Situação</th>
            <th className="px-4 py-3 font-semibold">Origem</th>
            <th className="px-4 py-3 font-semibold">Inscrição</th>
            <th className="px-4 py-3 font-semibold">Confirmação</th>
            <th className="px-4 py-3 font-semibold">Sequência</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {lista.map((i) => (
            <tr key={i.id} className="border-b border-border last:border-0">
              <td className="px-4 py-3">
                <p className="font-medium">{i.nome || '—'}</p>
                {i.email && <p className="break-all text-xs text-muted-foreground">{i.email}</p>}
                {i.whatsapp && <p className="text-xs tabular-nums text-muted-foreground">WhatsApp {whatsappLegivel(i.whatsapp)}</p>}
              </td>
              <td className="px-4 py-3">
                <span className={cn('inline-block rounded-md px-2 py-0.5 text-xs font-medium', TOM[i.estado])}>
                  {rotuloDoEstado(i.estado)}
                </span>
              </td>
              <td className="px-4 py-3 text-xs capitalize text-muted-foreground">{i.origem}</td>
              <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                {dataCurta(i.created_at)}<br />{hora(i.created_at)}
              </td>
              <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                {dataCurta(i.confirmado_em)}{i.confirmado_em && <><br />{hora(i.confirmado_em)}</>}
              </td>
              <td className="px-4 py-3"><EtapaDoFunil inscrito={i} sequencia={sequencia} /></td>
              <td className="px-4 py-3">{acoes(i)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}

function Historico({ edicoes, naLista }: { edicoes: Edicao[]; naLista: number }) {
  return (
    <Card data-ajuda="newsletter.edicoes">
      <div className="border-b border-border p-4">
        <h2 className="text-base font-semibold">Edições</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          O que já saiu para a lista, da mais recente para a mais antiga.
        </p>
      </div>
      {edicoes.length === 0 ? (
        <div className="p-8 text-center">
          <PenLine className="mx-auto size-9 text-muted-foreground" />
          <p className="mt-3 text-lg font-semibold">Nenhuma edição enviada ainda</p>
          <p className="mx-auto mt-1 max-w-md text-base leading-relaxed text-muted-foreground">
            {naLista > 0
              ? `${naLista} pessoa${naLista === 1 ? ' espera' : 's esperam'} notícias da filial. Escreva a primeira: assunto, texto e pronto.`
              : 'Quando houver gente na lista, é aqui que você escreve para ela.'}
          </p>
          <Button className="mt-5 h-12 px-5 text-base" render={<Link href="/newsletter/nova" />}>
            <PenLine className="size-5" />Escrever a primeira edição
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {edicoes.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-base font-medium leading-snug">{e.assunto}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {e.quando ? dataCurta(e.quando) : '—'}
                  {e.destinatarios ? ` · ${e.destinatarios}` : ''}
                </p>
                {e.erro && <p className="mt-1 text-sm text-destructive">{e.erro}</p>}
              </div>
              <span className={cn(
                'shrink-0 rounded-md px-2 py-0.5 text-xs font-medium',
                e.estado === 'publicada' ? 'bg-success/14 text-success'
                  : e.estado === 'na_fila' ? 'bg-info/12 text-info'
                  : e.estado === 'falhou' ? 'bg-destructive/12 text-destructive'
                  : 'bg-secondary text-secondary-foreground',
              )}>
                {ROTULO_DA_EDICAO[e.estado] ?? e.estado}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">
        A notícia que também vai para o site e para as redes continua saindo por{' '}
        <Link href="/redes" className="font-medium text-foreground underline underline-offset-2">Publicações</Link>, com a Newsletter como um dos destinos.
      </p>
    </Card>
  )
}

/** A situação da edição, em palavras de quem lê (os nomes do banco são os do pacote de Publicações). */
const ROTULO_DA_EDICAO: Record<string, string> = {
  publicada: 'Enviada',
  na_fila: 'Agendada',
  falhou: 'Falhou',
  publicando: 'Enviando…',
  gerada: 'Rascunho',
  em_ajuste: 'Rascunho',
  pronta: 'Pronta para sair',
  bloqueada: 'Bloqueada',
  ignorada: 'Fora desta rodada',
}
