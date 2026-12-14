'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FolderPlus, Images, Loader2, PlugZap, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { prepararColetaDoAcervo, salvarColetaDoAcervo, testarColetaDoAcervo } from '@/app/actions/whatsapp'
import { JANELA_MAXIMA_SEG, JANELA_MINIMA_SEG, JANELA_PADRAO_SEG } from '@/lib/whatsapp/coleta-regras'
import { formatarNumero } from '@/lib/whatsapp/regras'
import type { ColetaNaTela } from '@/lib/whatsapp/coleta'

type Recado = { tom: 'ok' | 'erro'; texto: string } | null

const campo = 'min-h-11 w-full rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-ring focus:ring-2 focus:ring-ring/30'

/**
 * O cartão "Coleta de fotos do acervo" de Configurações → WhatsApp (lib/whatsapp/coleta.ts): liga e desliga a coleta
 * do Acervo 2026, sem deploy. Ligada, a foto e o vídeo que chegam ao número do Palácio vão para a pasta do Google
 * Drive e ganham uma linha na planilha de controle; o texto continua com o bot de sempre. A action confere de novo
 * a permissão. Feito para o celular: uma coisa por linha, campos e botões altos.
 */
export function CartaoDaColeta({ c }: { c: ColetaNaTela }) {
  const router = useRouter()
  const [recado, setRecado] = useState<Recado>(null)
  const [ocupado, rodar] = useTransition()
  const inicial = c.config
  const [ligado, setLigado] = useState(inicial?.ligado ?? false)
  const [pasta, setPasta] = useState(inicial?.pastaId ?? '')
  const [planilha, setPlanilha] = useState(inicial?.planilhaId ?? '')
  const [janelaSeg, setJanelaSeg] = useState(String(inicial?.janelaSeg ?? JANELA_PADRAO_SEG))
  const [piloto, setPiloto] = useState((inicial?.piloto ?? []).map((n) => formatarNumero(n)).join('\n'))

  function acao(fn: () => Promise<{ erro?: string; recado?: string }>) {
    setRecado(null)
    rodar(async () => {
      const r = await fn()
      setRecado(r.erro ? { tom: 'erro', texto: r.erro } : { tom: 'ok', texto: r.recado ?? 'Pronto.' })
      if (!r.erro) router.refresh()
    })
  }

  const noAr = Boolean(inicial?.ligado)
  const faltaDestino = !inicial?.pastaId || !inicial.planilhaId
  // A tela recarregada depois de o Palácio criar a pasta e a planilha: os campos mostram o que foi guardado.
  const [vistos, setVistos] = useState({ pasta: inicial?.pastaId ?? '', planilha: inicial?.planilhaId ?? '' })
  if ((inicial?.pastaId ?? '') !== vistos.pasta || (inicial?.planilhaId ?? '') !== vistos.planilha) {
    setVistos({ pasta: inicial?.pastaId ?? '', planilha: inicial?.planilhaId ?? '' })
    setPasta(inicial?.pastaId ?? '')
    setPlanilha(inicial?.planilhaId ?? '')
  }
  const n = c.numeros

  return (
    <Card data-ajuda="whatsapp.coleta" className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"><Images className="size-4 shrink-0" aria-hidden="true" />Coleta de fotos do acervo</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ligada, toda foto e todo vídeo que chegam ao número do Palácio vão para a pasta do Google Drive e ganham uma linha na planilha de controle.
            A pessoa recebe um agradecimento por remessa e a pergunta “são deste ano?”. Mensagem só de texto continua com o bot de sempre.
          </p>
        </div>
        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${!c.pronto ? 'bg-muted text-muted-foreground' : noAr ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
          {!c.pronto ? 'Indisponível' : noAr ? (inicial?.piloto.length ? 'Ligada (piloto)' : 'Ligada') : 'Desligada'}
        </span>
      </div>

      {!c.pronto ? (
        <p className="text-sm text-muted-foreground">A coleta ainda não está pronta no banco (falta aplicar a migração dela). Enquanto isso, fotos e vídeos seguem o caminho de antes.</p>
      ) : (
        <>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>Google: {c.modo === 'conta'
              ? <>conta de serviço <span className="break-all text-foreground">{c.conta}</span>. É este endereço que entra como Gestor de conteúdo no Drive compartilhado e como Editor na planilha.</>
              : c.modo === 'drive'
                ? <><span className="text-foreground">o Google Drive já conectado ao Palácio</span>. A pasta e a planilha são as que o próprio Palácio cria, dentro de “Palácio – Arquivos”.</>
                : <span className="text-destructive">falta. Conecte o Google Drive em Configurações → E-mail dos setores → Google Drive.</span>}</li>
            {n && <li>Últimos 7 dias: <span className="text-foreground">{n.guardados} {n.guardados === 1 ? 'arquivo guardado' : 'arquivos guardados'}</span> de {n.pessoas} {n.pessoas === 1 ? 'pessoa' : 'pessoas'}
              {n.comErro > 0 && <> · <span className="text-destructive">{n.comErro} com erro</span></>}
              {n.foraDaPlanilha > 0 && <> · {n.foraDaPlanilha} esperando a planilha</>}.</li>}
          </ul>

          {c.modo === 'drive' && faltaDestino && (
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <p className="text-sm">O Palácio pode criar sozinho a pasta “Acervo 2026/_entrada” e a planilha de controle, as duas privadas.</p>
              <Button className="min-h-11 sm:self-start" disabled={ocupado} onClick={() => acao(() => prepararColetaDoAcervo())}>
                {ocupado ? <Loader2 className="size-4 animate-spin" /> : <FolderPlus className="size-4" />}Criar a pasta e a planilha
              </Button>
            </div>
          )}

          <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border p-3 text-base">
            <input type="checkbox" className="size-6 shrink-0" checked={ligado} onChange={(e) => setLigado(e.target.checked)} />
            <span><strong className="font-medium">Coleta ligada</strong><span className="block text-sm text-muted-foreground">Desmarque e salve para desligar na hora, sem publicar nada.</span></span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Pasta do Drive (a “_entrada”)</span>
            <input className={campo} value={pasta} onChange={(e) => setPasta(e.target.value)} placeholder="Cole o endereço da pasta" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <span className="text-xs text-muted-foreground">{c.modo === 'drive' ? 'Preenchida pelo botão “Criar a pasta e a planilha”. Com o Drive do Palácio, só serve a pasta que ele mesmo criou.' : 'Abra a pasta “Acervo 2026/_entrada” no Drive compartilhado e copie o endereço do navegador.'}</span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Planilha de controle</span>
            <input className={campo} value={planilha} onChange={(e) => setPlanilha(e.target.value)} placeholder="Cole o endereço da planilha" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <span className="text-xs text-muted-foreground">A planilha precisa de uma aba chamada <strong>entradas</strong>. O cabeçalho é gravado no primeiro teste.</span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Espera para fechar a remessa (segundos)</span>
            <input type="number" inputMode="numeric" min={JANELA_MINIMA_SEG} max={JANELA_MAXIMA_SEG} step={1} className={`${campo} sm:max-w-40`} value={janelaSeg} onChange={(e) => setJanelaSeg(e.target.value)} />
            <span className="text-xs text-muted-foreground">Depois desse tempo sem chegar arquivo novo da mesma pessoa, sai uma resposta só. O padrão é {JANELA_PADRAO_SEG}.</span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Piloto: só estes números (opcional)</span>
            <textarea className={`${campo} min-h-24`} value={piloto} onChange={(e) => setPiloto(e.target.value)} placeholder={'21 99999-0000\n21 98888-0000'} inputMode="tel" />
            <span className="text-xs text-muted-foreground">Um número por linha, com DDD. Com a lista preenchida, a coleta vale só para eles; vazia, vale para todo mundo que escrever.</span>
          </label>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="min-h-11" disabled={ocupado} onClick={() => acao(() => salvarColetaDoAcervo({ ligado, pasta, planilha, janelaSeg, piloto }))}>
              {ocupado ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Salvar a coleta
            </Button>
            <Button className="min-h-11" variant="outline" disabled={ocupado || !inicial?.pastaId || !inicial.planilhaId} onClick={() => acao(testarColetaDoAcervo)}>
              <PlugZap className="size-4" />Testar pasta e planilha
            </Button>
          </div>
          {c.modo === 'drive' && !faltaDestino && (
            <button type="button" className="min-h-11 self-start text-left text-sm text-muted-foreground underline underline-offset-4" disabled={ocupado}
              onClick={() => { if (confirm('Criar pasta e planilha novas? Use só se o Google Drive foi reconectado com outra conta. As antigas continuam no Drive, mas a coleta passa a usar as novas.')) acao(() => prepararColetaDoAcervo({ novas: true })) }}>
              Criar pasta e planilha novas (só se o Drive mudou de conta)
            </button>
          )}
          <p className="text-xs text-muted-foreground">
            A pasta e a planilha são internas: acesso restrito, sem link público. Nada daqui vai para o site; publicar é outra etapa, com triagem.
            Com a coleta ligada, as fotos da equipe também vão para a pasta, e o envio de fotos para a comunicação pelo WhatsApp fica em pausa.
          </p>
        </>
      )}
      {recado && <p role={recado.tom === 'erro' ? 'alert' : 'status'} className={`text-sm ${recado.tom === 'erro' ? 'text-destructive' : 'text-success'}`}>{recado.texto}</p>}
    </Card>
  )
}
