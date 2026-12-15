'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Ban, Check, Clock, Copy, Download, Files, Loader2, ShieldCheck, Signature, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, campoClass } from '@/components/app/imprensa/comum'
import { assinarAta, cancelarAta, duplicarAtaComoRascunho, recusarAssinaturaDeAta } from '@/app/actions/atas'
import { hashLegivel, momento } from '@/lib/oficios/documento'

export type AssinanteNoPainel = {
  userId: string | null
  nome: string
  estado: 'pendente' | 'assinado' | 'recusado'
  assinadoEm: string | null
  motivo: string | null
}

function Copiar({ valor, rotulo }: { valor: string; rotulo: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" aria-label={rotulo} title={rotulo} className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      onClick={() => navigator.clipboard?.writeText(valor).then(() => { setOk(true); setTimeout(() => setOk(false), 1500) }).catch(() => undefined)}>
      {ok ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
    </button>
  )
}

/**
 * O lado da ata emitida: assinar (com a senha), recusar, cancelar, o PDF e o
 * código que identifica o texto assinado.
 */
export function PainelDaAta(props: {
  id: string
  estado: 'em_assinatura' | 'assinada' | 'cancelada'
  hashDocumento: string
  hashManifesto: string | null
  eu: string
  podeCancelar: boolean
  assinantes: AssinanteNoPainel[]
  motivoCancelamento: string | null
}) {
  const router = useRouter()
  const [dialogo, setDialogo] = useState<'assinar' | 'recusar' | 'cancelar' | null>(null)
  const [senha, setSenha] = useState('')
  const [concordo, setConcordo] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, iniciar] = useTransition()
  const minha = props.assinantes.find((a) => a.userId === props.eu)
  const devoAssinar = props.estado === 'em_assinatura' && minha?.estado === 'pendente'
  const assinaram = props.assinantes.filter((a) => a.estado === 'assinado').length

  const fechar = () => { if (!ocupado) { setDialogo(null); setErro(''); setSenha(''); setMotivo(''); setConcordo(false) } }
  const executar = (acao: () => Promise<{ erro?: string }>, depois?: () => void) => iniciar(async () => {
    setErro('')
    const r = await acao()
    if (r.erro) { setErro(r.erro); return }
    setDialogo(null); setSenha(''); setMotivo(''); setConcordo(false)
    depois?.()
    router.refresh()
  })

  return (
    <div className="flex flex-col gap-4">
      {devoAssinar && (
        <Card data-ajuda="atas.assinar" className="flex flex-col gap-3 border-primary/50 bg-primary/5 p-4">
          <p className="text-base font-semibold">Esta ata espera a sua assinatura.</p>
          <p className="text-sm text-muted-foreground">Leia a folha inteira. Ao assinar, você confirma este texto, identificado pelo código abaixo, com a sua senha do Palácio Virtual.</p>
          <div className="flex flex-wrap gap-2">
            <Button className="min-h-11 flex-1 sm:flex-none" onClick={() => setDialogo('assinar')}><Signature className="size-4" />Assinar</Button>
            <Button variant="outline" className="min-h-11 flex-1 sm:flex-none" onClick={() => setDialogo('recusar')}>Recusar</Button>
          </div>
        </Card>
      )}
      {aviso && <p className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm" role="status">{aviso}</p>}

      <Card data-ajuda="atas.assinaturas" className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Assinaturas</p>
          <span className="text-sm tabular-nums text-muted-foreground">{assinaram} de {props.assinantes.length}</span>
        </div>
        <ul className="flex flex-col gap-3">
          {props.assinantes.map((a, i) => (
            <li key={i} className="flex items-start gap-2 text-sm">
              {a.estado === 'assinado' ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-label="Assinou" />
                : a.estado === 'recusado' ? <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-label="Recusou" />
                  : <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Pendente" />}
              <div className="min-w-0">
                <p className="font-medium">{a.nome}{a.userId === props.eu ? ' (você)' : ''}</p>
                <p className="text-xs text-muted-foreground">
                  {a.estado === 'assinado' && a.assinadoEm ? `Assinou em ${momento(a.assinadoEm)}` : a.estado === 'recusado' ? `Recusou${a.motivo ? `: ${a.motivo}` : ''}` : props.estado === 'cancelada' ? 'Não assinou' : 'Aguardando'}
                </p>
              </div>
            </li>
          ))}
        </ul>
        {props.estado === 'cancelada' && props.motivoCancelamento && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"><span className="font-semibold">Cancelada:</span> {props.motivoCancelamento}</p>
        )}
      </Card>

      <Card data-ajuda="atas.integridade" className="flex flex-col gap-3 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">PDF e integridade</p>
        <Button variant="outline" className="min-h-11 self-start" render={<a href={`/api/atas/${props.id}/pdf`} />}><Download className="size-4" />Baixar PDF da ata</Button>
        <div className="text-xs">
          <p className="flex items-center justify-between gap-2 font-medium">Código do texto assinado (SHA-256)<Copiar valor={props.hashDocumento} rotulo="Copiar o código do texto" /></p>
          <p className="break-all font-mono text-[11px] text-muted-foreground">{hashLegivel(props.hashDocumento)}</p>
        </div>
        {props.hashManifesto && (
          <div className="text-xs">
            <p className="flex items-center justify-between gap-2 font-medium">Código do protocolo de assinaturas (SHA-256)<Copiar valor={props.hashManifesto} rotulo="Copiar o código do protocolo" /></p>
            <p className="break-all font-mono text-[11px] text-muted-foreground">{hashLegivel(props.hashManifesto)}</p>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <form action={duplicarAtaComoRascunho.bind(null, props.id)}>
          <Button type="submit" variant="outline" className="min-h-11"><Files className="size-4" />Duplicar como rascunho</Button>
        </form>
        {props.podeCancelar && props.estado !== 'cancelada' && (
          <Button variant="ghost" className="min-h-11" onClick={() => setDialogo('cancelar')}><Ban className="size-4" />Cancelar ata</Button>
        )}
      </div>
      {erro && !dialogo && <p className="text-sm text-destructive" role="alert">{erro}</p>}

      {dialogo === 'assinar' && (
        <Dialog titulo="Assinar a ata" descricao="A assinatura fica registrada com data, hora, o código do texto e o seu acesso." onFechar={fechar} podeFechar={!ocupado}>
          <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); executar(() => assinarAta(props.id, props.hashDocumento, senha, concordo), () => setAviso('Assinatura registrada.')) }}>
            <p className="rounded-md bg-muted/60 px-3 py-2 font-mono text-[11px] text-muted-foreground">{hashLegivel(props.hashDocumento)}</p>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={concordo} onChange={(e) => setConcordo(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" />
              <span>Li a ata e concordo com o texto identificado pelo código acima.</span>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">Sua senha do Palácio Virtual
              <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={campoClass} />
            </label>
            {erro && <p className="text-sm text-destructive" role="alert">{erro}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={fechar} disabled={ocupado}>Voltar</Button>
              <Button type="submit" className="min-h-11" disabled={ocupado || !concordo || !senha}>{ocupado ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}Assinar</Button>
            </div>
          </form>
        </Dialog>
      )}

      {(dialogo === 'recusar' || dialogo === 'cancelar') && (
        <Dialog
          titulo={dialogo === 'recusar' ? 'Recusar assinatura' : 'Cancelar ata'}
          descricao={dialogo === 'recusar'
            ? 'A ata é cancelada com o seu motivo. O número fica registrado como cancelado, e dá para duplicar o texto num novo rascunho.'
            : 'A ata continua guardada, com o número, as assinaturas e o motivo. Nada é apagado.'}
          onFechar={fechar} podeFechar={!ocupado}
        >
          <form className="flex flex-col gap-4" onSubmit={(e) => {
            e.preventDefault()
            executar(() => (dialogo === 'recusar' ? recusarAssinaturaDeAta(props.id, motivo) : cancelarAta(props.id, motivo)))
          }}>
            <label className="flex flex-col gap-1 text-sm font-medium">Motivo
              <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={600} className={campoClass} />
            </label>
            {erro && <p className="text-sm text-destructive" role="alert">{erro}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="min-h-11" onClick={fechar} disabled={ocupado}>Voltar</Button>
              <Button type="submit" variant="destructive" className="min-h-11" disabled={ocupado || motivo.trim().length < 5}>{ocupado && <Loader2 className="size-4 animate-spin" />}{dialogo === 'recusar' ? 'Recusar e cancelar' : 'Cancelar ata'}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  )
}
