'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertTriangle, ArrowDown, ArrowUp, Check, FileSignature, Loader2, Plus, Trash2, UserPlus, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, campoClass } from '@/components/app/imprensa/comum'
import { emitirAta, excluirRascunhoDeAta, salvarRascunhoDeAta } from '@/app/actions/atas'
import {
  CARATERES, FUNCOES, LIMITES, MODALIDADES, SITUACOES, TIPOS, documentoDoRascunho, faltaParaEmitir,
  type CamposDaAta, type Carater, type Encaminhamento, type Funcao, type Modalidade, type Participante, type Situacao, type Tipo,
} from '@/lib/atas/documento'
import { FolhaDaAta } from './folha'

/**
 * Quem é da equipe do Palácio: entra na lista de participantes com um toque e
 * pode ser escolhido para assinar. Nome, cargo e setor vêm do cadastro da
 * Equipe; sem nome e CPF lá (`fichaCompleta` falso), a pessoa participa, mas
 * não assina — a emissão também recusa, no banco (como nos ofícios).
 */
export type PessoaDaEquipe = { id: string; nome: string; cargo: string | null; setor: string | null; fichaCompleta: boolean }

const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const legenda = 'mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground'
const rotulo = 'flex flex-col gap-1 text-sm font-medium'
const botaoIcone = 'inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30'

/**
 * O rascunho da ata: o formulário (uma parte da reunião em cada quadro) e,
 * ao lado ou na aba “Pré-visualizar”, a folha como vai sair. Salva sozinho um
 * instante depois que a pessoa para de digitar; emitir salva antes.
 */
export function EditorDeAta({ id, emitente, inicial, atualizadoEm, pessoas, eu, podeEditar, hoje }: {
  id: string
  emitente: string
  inicial: CamposDaAta
  atualizadoEm: string
  pessoas: PessoaDaEquipe[]
  eu: string
  podeEditar: boolean
  hoje: string
}) {
  const router = useRouter()
  const [campos, setCampos] = useState<CamposDaAta>(inicial)
  const [salvo, setSalvo] = useState<{ quando: string | null; pendente: boolean; erro: string }>({ quando: atualizadoEm, pendente: false, erro: '' })
  const [aba, setAba] = useState<'editar' | 'ver'>('editar')
  const [emitindo, setEmitindo] = useState(false)
  const [apagando, setApagando] = useState(false)
  const [ocupado, iniciar] = useTransition()
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null)
  const versao = useRef(0)

  async function salvarAgora(valores: CamposDaAta): Promise<boolean> {
    const minha = ++versao.current
    const r = await salvarRascunhoDeAta(id, valores)
    if (minha !== versao.current) return !r.erro
    setSalvo({ quando: r.salvoEm ?? null, pendente: false, erro: r.erro ?? '' })
    return !r.erro
  }

  function mudar(novos: CamposDaAta) {
    setCampos(novos)
    setSalvo((s) => ({ ...s, pendente: true }))
    if (temporizador.current) clearTimeout(temporizador.current)
    temporizador.current = setTimeout(() => { void salvarAgora(novos) }, 1200)
  }
  const campo = <K extends keyof CamposDaAta>(k: K, v: CamposDaAta[K]) => mudar({ ...campos, [k]: v })

  useEffect(() => () => { if (temporizador.current) clearTimeout(temporizador.current) }, [])

  const doc = documentoDoRascunho(campos, emitente)
  const falta = faltaParaEmitir(campos, hoje)

  // ---- participantes
  const participantes = campos.participantes
  const mudarParticipante = (i: number, p: Partial<Participante>) => {
    let lista = participantes.map((x, k) => (k === i ? { ...x, ...p } : x))
    // Só uma pessoa preside e só uma secretaria: escolher tira a função de quem tinha.
    if (p.funcao) lista = lista.map((x, k) => (k !== i && x.funcao === p.funcao ? { ...x, funcao: null } : x))
    campo('participantes', lista)
  }
  const naLista = new Set(participantes.map((p) => p.userId).filter(Boolean))
  const daEquipeFora = pessoas.filter((p) => !naLista.has(p.id)).sort((a, b) => Number(b.id === eu) - Number(a.id === eu) || a.nome.localeCompare(b.nome, 'pt-BR'))

  const mudarEncaminhamento = (i: number, x: Partial<Encaminhamento>) => campo('encaminhamentos', campos.encaminhamentos.map((e, n) => (n === i ? { ...e, ...x } : e)))
  const nomesDosParticipantes = participantes.map((p) => p.nome.trim()).filter(Boolean)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {salvo.erro ? <span className="font-medium text-destructive">{salvo.erro}</span>
            : salvo.pendente ? <span className="inline-flex items-center gap-1"><Loader2 className="size-3.5 animate-spin" />Salvando…</span>
              : salvo.quando ? <span className="inline-flex items-center gap-1"><Check className="size-3.5 text-success" />Rascunho salvo às {HORA.format(new Date(salvo.quando))}</span> : null}
        </p>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="flex w-full overflow-hidden rounded-lg border border-border sm:w-auto xl:hidden" role="tablist">
            {(['editar', 'ver'] as const).map((a) => (
              <button key={a} type="button" role="tab" aria-selected={aba === a} onClick={() => setAba(a)}
                className={`min-h-11 flex-1 px-4 text-sm sm:flex-none ${aba === a ? 'bg-primary/10 font-semibold text-primary' : 'text-muted-foreground'}`}>{a === 'editar' ? 'Editar' : 'Pré-visualizar'}</button>
            ))}
          </div>
          {podeEditar && <Button variant="ghost" className="min-h-11" onClick={() => setApagando(true)}><Trash2 className="size-4" />Apagar</Button>}
          {podeEditar && <Button data-ajuda="atas.emitir" className="min-h-11 flex-1 sm:flex-none" onClick={() => setEmitindo(true)}><FileSignature className="size-4" />Emitir para assinatura</Button>}
        </div>
      </div>

      {!podeEditar && (
        <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">Só quem criou este rascunho, ou um admin, pode editá-lo.</p>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,30rem)_minmax(0,1fr)]">
        <div data-ajuda="atas.formulario" className={`flex min-w-0 flex-col gap-4 ${aba === 'ver' ? 'hidden xl:flex' : ''}`}>
          <Card className="p-4 sm:p-5">
            <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2" disabled={!podeEditar}>
              <legend className={legenda}>A reunião</legend>
              <label className={rotulo}>Tipo de reunião
                <select value={campos.tipo} onChange={(e) => campo('tipo', e.target.value as Tipo)} className={campoClass}>
                  {(Object.keys(TIPOS) as Tipo[]).map((t) => <option key={t} value={t}>{TIPOS[t]}</option>)}
                </select>
              </label>
              <label className={rotulo}>Caráter
                <select value={campos.carater ?? ''} onChange={(e) => campo('carater', (e.target.value || null) as Carater | null)} className={campoClass}>
                  <option value="">Não informar</option>
                  {(Object.keys(CARATERES) as Carater[]).map((c) => <option key={c} value={c}>{CARATERES[c]}</option>)}
                </select>
              </label>
              <label className={`${rotulo} sm:col-span-2`}>Assunto da reunião
                <input value={campos.titulo} onChange={(e) => campo('titulo', e.target.value)} maxLength={LIMITES.titulo} placeholder="Ex.: Planejamento da campanha de inverno" className={campoClass} />
              </label>
              <label className={`${rotulo} sm:col-span-2`}>Setor <span className="text-xs font-normal text-muted-foreground">opcional; sai no alto da folha</span>
                <input value={campos.setor} onChange={(e) => campo('setor', e.target.value)} maxLength={LIMITES.setor} placeholder="Ex.: Diretoria" className={campoClass} />
              </label>
              <label className={`${rotulo} sm:col-span-2`}>Data da reunião
                <input type="date" value={campos.dataReuniao ?? ''} max={hoje} onChange={(e) => campo('dataReuniao', e.target.value || null)} className={campoClass} />
              </label>
              <label className={rotulo}>Começou às
                <input type="time" value={campos.horaInicio ?? ''} onChange={(e) => campo('horaInicio', e.target.value || null)} className={campoClass} />
              </label>
              <label className={rotulo}>Terminou às
                <input type="time" value={campos.horaFim ?? ''} onChange={(e) => campo('horaFim', e.target.value || null)} className={campoClass} />
              </label>
              <label className={rotulo}>Como foi
                <select value={campos.modalidade} onChange={(e) => campo('modalidade', e.target.value as Modalidade)} className={campoClass}>
                  {(Object.keys(MODALIDADES) as Modalidade[]).map((m) => <option key={m} value={m}>{MODALIDADES[m]}</option>)}
                </select>
              </label>
              <label className={rotulo}>Local
                <input value={campos.local} onChange={(e) => campo('local', e.target.value)} maxLength={LIMITES.local} placeholder="Ex.: Sede, sala de reuniões" className={campoClass} />
              </label>
            </fieldset>
          </Card>

          <Card data-ajuda="atas.participantes" className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>Quem participou</legend>
              {participantes.length ? (
                <ul className="flex flex-col gap-3">
                  {participantes.map((p, i) => (
                    <li key={i} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                      <div className="flex items-start gap-2">
                        <label className={`${rotulo} min-w-0 flex-1`}>Nome
                          <input value={p.nome} onChange={(e) => mudarParticipante(i, { nome: e.target.value })} maxLength={LIMITES.nome} className={campoClass} />
                        </label>
                        <button type="button" onClick={() => campo('participantes', participantes.filter((_, k) => k !== i))} aria-label={`Tirar ${p.nome || 'esta pessoa'} da lista`} className={`${botaoIcone} mt-6`}><X className="size-5" /></button>
                      </div>
                      <label className={rotulo}>Cargo <span className="text-xs font-normal text-muted-foreground">opcional</span>
                        <input value={p.cargo} onChange={(e) => mudarParticipante(i, { cargo: e.target.value })} maxLength={LIMITES.cargo} placeholder="Ex.: Diretora de Voluntariado" className={campoClass} />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={rotulo}>Presença
                          <select value={p.situacao} onChange={(e) => mudarParticipante(i, { situacao: e.target.value as Situacao })} className={campoClass}>
                            {(Object.keys(SITUACOES) as Situacao[]).map((s) => <option key={s} value={s}>{SITUACOES[s]}</option>)}
                          </select>
                        </label>
                        <label className={rotulo}>Na reunião
                          <select value={p.funcao ?? ''} onChange={(e) => mudarParticipante(i, { funcao: (e.target.value || null) as Funcao | null })} className={campoClass}>
                            <option value="">Participou</option>
                            {(Object.keys(FUNCOES) as Funcao[]).map((f) => <option key={f} value={f}>{FUNCOES[f]}</option>)}
                          </select>
                        </label>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">Ninguém na lista ainda.</p>}
              {participantes.length < LIMITES.participantes && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <label className="sr-only" htmlFor="ata-da-equipe">Adicionar da equipe</label>
                  <select id="ata-da-equipe" value="" onChange={(e) => {
                    const p = pessoas.find((x) => x.id === e.target.value)
                    if (p) campo('participantes', [...participantes, { nome: p.nome, cargo: p.cargo ?? '', situacao: 'presente', funcao: null, userId: p.id }])
                  }} className={`${campoClass} sm:flex-1`}>
                    <option value="">Adicionar da equipe…</option>
                    {daEquipeFora.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.id === eu ? ' (você)' : ''}{p.cargo ? ` — ${p.cargo}` : ''}</option>)}
                  </select>
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => campo('participantes', [...participantes, { nome: '', cargo: '', situacao: 'presente', funcao: null, userId: null }])}>
                    <UserPlus className="size-4" />Adicionar outra pessoa
                  </Button>
                </div>
              )}
            </fieldset>
          </Card>

          <Card className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>Pauta</legend>
              <ItensDeTexto itens={campos.pauta} rotuloDoItem="Item" max={LIMITES.itemDaPauta} aoMudar={(v) => campo('pauta', v)} linhas={1} />
              {campos.pauta.length < LIMITES.pauta && (
                <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => campo('pauta', [...campos.pauta, ''])}><Plus className="size-4" />Adicionar item da pauta</Button>
              )}
            </fieldset>
          </Card>

          <Card className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>O que foi tratado</legend>
              <label className={rotulo}>Relato da reunião
                <span className="text-xs font-normal text-muted-foreground">Deixe uma linha em branco entre os parágrafos. Linhas que começam com “-” ou “1)” viram lista.</span>
                <textarea value={campos.corpo} onChange={(e) => campo('corpo', e.target.value)} rows={10} maxLength={LIMITES.corpo} className={`${campoClass} leading-relaxed`} />
              </label>
            </fieldset>
          </Card>

          <Card className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>Deliberações</legend>
              <p className="-mt-1 text-xs text-muted-foreground">O que a reunião decidiu, uma decisão por item.</p>
              <ItensDeTexto itens={campos.deliberacoes} rotuloDoItem="Deliberação" max={LIMITES.deliberacao} aoMudar={(v) => campo('deliberacoes', v)} linhas={2} />
              {campos.deliberacoes.length < LIMITES.deliberacoes && (
                <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => campo('deliberacoes', [...campos.deliberacoes, ''])}><Plus className="size-4" />Adicionar deliberação</Button>
              )}
            </fieldset>
          </Card>

          <Card className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>Encaminhamentos</legend>
              <p className="-mt-1 text-xs text-muted-foreground">O que alguém ficou de fazer depois da reunião, com quem e até quando.</p>
              <datalist id="ata-nomes">{nomesDosParticipantes.map((n) => <option key={n} value={n} />)}</datalist>
              {campos.encaminhamentos.map((x, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-lg border border-border p-3">
                  <div className="flex items-start gap-2">
                    <label className={`${rotulo} min-w-0 flex-1`}>O que fazer
                      <input value={x.tarefa} onChange={(e) => mudarEncaminhamento(i, { tarefa: e.target.value })} maxLength={LIMITES.tarefa} className={campoClass} />
                    </label>
                    <button type="button" onClick={() => campo('encaminhamentos', campos.encaminhamentos.filter((_, n) => n !== i))} aria-label={`Tirar o encaminhamento ${i + 1}`} className={`${botaoIcone} mt-6`}><X className="size-5" /></button>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className={rotulo}>Responsável
                      <input value={x.responsavel} list="ata-nomes" onChange={(e) => mudarEncaminhamento(i, { responsavel: e.target.value })} maxLength={LIMITES.responsavel} className={campoClass} />
                    </label>
                    <label className={rotulo}>Prazo <span className="text-xs font-normal text-muted-foreground">opcional</span>
                      <input type="date" value={x.prazo ?? ''} onChange={(e) => mudarEncaminhamento(i, { prazo: e.target.value || null })} className={campoClass} />
                    </label>
                  </div>
                </div>
              ))}
              {campos.encaminhamentos.length < LIMITES.encaminhamentos && (
                <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => campo('encaminhamentos', [...campos.encaminhamentos, { tarefa: '', responsavel: '', prazo: null }])}>
                  <Plus className="size-4" />Adicionar encaminhamento
                </Button>
              )}
            </fieldset>
          </Card>

          <Card className="p-4 sm:p-5">
            <fieldset className="flex flex-col gap-3" disabled={!podeEditar}>
              <legend className={legenda}>Encerramento</legend>
              <label className={rotulo}>Texto de encerramento
                <textarea value={campos.encerramento} onChange={(e) => campo('encerramento', e.target.value)} rows={3} maxLength={LIMITES.encerramento} className={campoClass} />
              </label>
            </fieldset>
          </Card>
        </div>

        <div className={`min-w-0 ${aba === 'editar' ? 'hidden xl:block' : ''}`}>
          <FolhaDaAta doc={doc} marcaDagua="Rascunho" />
        </div>
      </div>

      {emitindo && (
        <DialogEmitir
          pessoas={pessoas}
          participantes={participantes}
          eu={eu}
          falta={falta}
          ocupado={ocupado}
          aoFechar={() => setEmitindo(false)}
          aoEmitir={(assinantes, aoErrar) => iniciar(async () => {
            if (temporizador.current) clearTimeout(temporizador.current)
            if (!(await salvarAgora(campos))) { aoErrar('Não foi possível salvar o rascunho antes de emitir.'); return }
            const r = await emitirAta(id, assinantes)
            if (r.erro) { aoErrar(r.erro); return }
            setEmitindo(false)
            router.refresh()
          })}
        />
      )}

      {apagando && (
        <Dialog titulo="Apagar este rascunho?" descricao="Rascunho ainda não tem número; apagar não deixa rastro no livro de atas." onFechar={() => setApagando(false)} podeFechar={!ocupado}>
          {salvo.erro && <p className="text-sm text-destructive" role="alert">{salvo.erro}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setApagando(false)} disabled={ocupado}>Manter</Button>
            <Button variant="destructive" className="min-h-11" disabled={ocupado} onClick={() => iniciar(async () => {
              const r = await excluirRascunhoDeAta(id)
              if (r?.erro) setSalvo((s) => ({ ...s, erro: r.erro ?? '' }))
            })}>{ocupado && <Loader2 className="size-4 animate-spin" />}Apagar rascunho</Button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

/** Uma lista de textos (pauta, deliberações) com subir, descer e tirar. */
function ItensDeTexto({ itens, rotuloDoItem, max, aoMudar, linhas }: {
  itens: string[]
  rotuloDoItem: string
  max: number
  aoMudar: (itens: string[]) => void
  linhas: 1 | 2
}) {
  const lista = {
    mudar: (i: number, v: string) => aoMudar(itens.map((x, n) => (n === i ? v : x))),
    tirar: (i: number) => aoMudar(itens.filter((_, n) => n !== i)),
    mover: (i: number, d: -1 | 1) => {
      const j = i + d
      if (j < 0 || j >= itens.length) return
      const copia = [...itens]
      ;[copia[i], copia[j]] = [copia[j], copia[i]]
      aoMudar(copia)
    },
  }
  if (!itens.length) return <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">Nenhum item ainda.</p>
  return (
    <ol className="flex flex-col gap-2">
      {itens.map((t, i) => (
        <li key={i} className="flex items-start gap-1">
          <span className="mt-3 w-6 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}.</span>
          <label className="min-w-0 flex-1">
            <span className="sr-only">{rotuloDoItem} {i + 1}</span>
            {linhas === 1
              ? <input value={t} onChange={(e) => lista.mudar(i, e.target.value)} maxLength={max} className={campoClass} />
              : <textarea value={t} onChange={(e) => lista.mudar(i, e.target.value)} maxLength={max} rows={2} className={campoClass} />}
          </label>
          <span className="flex shrink-0 flex-col sm:flex-row">
            <button type="button" onClick={() => lista.mover(i, -1)} disabled={i === 0} aria-label={`Subir ${rotuloDoItem.toLowerCase()} ${i + 1}`} className={`${botaoIcone} max-sm:hidden`}><ArrowUp className="size-4" /></button>
            <button type="button" onClick={() => lista.mover(i, 1)} disabled={i === itens.length - 1} aria-label={`Descer ${rotuloDoItem.toLowerCase()} ${i + 1}`} className={`${botaoIcone} max-sm:hidden`}><ArrowDown className="size-4" /></button>
            <button type="button" onClick={() => lista.tirar(i)} aria-label={`Tirar ${rotuloDoItem.toLowerCase()} ${i + 1}`} className={botaoIcone}><X className="size-5" /></button>
          </span>
        </li>
      ))}
    </ol>
  )
}

function DialogEmitir({ pessoas, participantes, eu, falta, ocupado, aoFechar, aoEmitir }: {
  pessoas: PessoaDaEquipe[]
  participantes: Participante[]
  eu: string
  falta: string[]
  ocupado: boolean
  aoFechar: () => void
  aoEmitir: (assinantes: { userId: string; cargo: string }[], aoErrar: (m: string) => void) => void
}) {
  const porId = new Map(pessoas.map((p) => [p.id, p]))
  const daEquipe = (p: Participante) => (p.userId ? porId.get(p.userId) : undefined)
  // Quem presidiu e quem secretariou já vêm escolhidos, se são da equipe e podem assinar.
  const [escolhidos, setEscolhidos] = useState<{ userId: string; cargo: string }[]>(() => (['presidente', 'secretario'] as const)
    .map((f) => participantes.find((p) => p.funcao === f))
    .flatMap((p) => {
      const q = p ? daEquipe(p) : undefined
      return p && q?.fichaCompleta ? [{ userId: q.id, cargo: p.cargo.trim() || q.cargo || '' }] : []
    })
    .filter((e, i, todos) => todos.findIndex((x) => x.userId === e.userId) === i))
  const [erro, setErro] = useState('')
  const restantes = pessoas.filter((p) => !escolhidos.some((e) => e.userId === p.id))
    .sort((a, b) => Number(b.id === eu) - Number(a.id === eu) || a.nome.localeCompare(b.nome, 'pt-BR'))
  const presentesQuePodem = participantes.filter((p, i, todos) => p.situacao === 'presente' && daEquipe(p)?.fichaCompleta
    && !escolhidos.some((e) => e.userId === p.userId) && todos.findIndex((x) => x.userId === p.userId) === i)

  function mover(i: number, d: -1 | 1) {
    const j = i + d
    if (j < 0 || j >= escolhidos.length) return
    const copia = [...escolhidos]
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
    setEscolhidos(copia)
  }

  return (
    <Dialog titulo="Emitir para assinatura" descricao="A ata recebe o próximo número do ano e o texto fica congelado." largura="max-w-xl" onFechar={aoFechar} podeFechar={!ocupado}>
      {falta.length > 0 && (
        <p className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 px-3 py-2 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />Antes de emitir, preencha {falta.join(', ')}.
        </p>
      )}
      <div>
        <p className="mb-2 text-sm font-medium">Quem assina, na ordem da folha</p>
        {escolhidos.length ? (
          <ol className="flex flex-col gap-2">
            {escolhidos.map((e, i) => (
              <li key={e.userId} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2">
                <span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}.</span>
                <span className="min-w-32 flex-1 text-sm font-medium">{porId.get(e.userId)?.nome}</span>
                <input aria-label={`Cargo de ${porId.get(e.userId)?.nome}`} value={e.cargo} maxLength={120} placeholder="Cargo na folha"
                  onChange={(ev) => setEscolhidos(escolhidos.map((x) => (x.userId === e.userId ? { ...x, cargo: ev.target.value } : x)))}
                  className={`${campoClass} sm:!w-44`} />
                <span className="flex">
                  <button type="button" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir" className={botaoIcone}><ArrowUp className="size-4" /></button>
                  <button type="button" onClick={() => mover(i, 1)} disabled={i === escolhidos.length - 1} aria-label="Descer" className={botaoIcone}><ArrowDown className="size-4" /></button>
                  <button type="button" onClick={() => setEscolhidos(escolhidos.filter((x) => x.userId !== e.userId))} className="min-h-11 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted">Tirar</button>
                </span>
              </li>
            ))}
          </ol>
        ) : <p className="rounded-lg border border-dashed border-border px-3 py-3 text-sm text-muted-foreground">Ninguém escolhido ainda.</p>}
      </div>
      {presentesQuePodem.length > 0 && escolhidos.length < LIMITES.assinantes && (
        <Button type="button" variant="outline" className="min-h-11 self-start" onClick={() => setEscolhidos([
          ...escolhidos,
          ...presentesQuePodem.slice(0, LIMITES.assinantes - escolhidos.length).map((p) => ({ userId: p.userId as string, cargo: p.cargo.trim() || daEquipe(p)?.cargo || '' })),
        ])}><Users className="size-4" />Incluir os presentes da equipe ({presentesQuePodem.length})</Button>
      )}
      {escolhidos.length < LIMITES.assinantes && (
        <label className={rotulo}>Adicionar pessoa
          <select value="" onChange={(e) => {
            const p = porId.get(e.target.value)
            if (p?.fichaCompleta) setEscolhidos([...escolhidos, { userId: p.id, cargo: p.cargo ?? '' }])
          }} className={campoClass}>
            <option value="">Escolha…</option>
            {restantes.map((p) => (
              <option key={p.id} value={p.id} disabled={!p.fichaCompleta}>
                {p.nome}{p.id === eu ? ' (você)' : ''}{p.fichaCompleta ? (p.cargo ? ` — ${p.cargo}` : '') : ' — falta nome e CPF na Equipe'}
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="text-xs text-muted-foreground">
        A folha leva o nome completo, o CPF (mascarado), o cargo e o setor do cadastro da <Link href="/equipe" className="underline">Equipe</Link>. Quem não tem nome e CPF lá não pode assinar até completar. Cada pessoa assina com a própria senha do Palácio Virtual.
      </p>
      {erro && <p className="text-sm text-destructive" role="alert">{erro}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button variant="outline" className="min-h-11" onClick={aoFechar} disabled={ocupado}>Voltar</Button>
        <Button className="min-h-11" disabled={ocupado || !escolhidos.length || falta.length > 0} onClick={() => { setErro(''); aoEmitir(escolhidos, setErro) }}>
          {ocupado && <Loader2 className="size-4 animate-spin" />}Emitir e enviar para assinatura
        </Button>
      </div>
    </Dialog>
  )
}
