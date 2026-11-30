'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { conferirGoogleAdsAgora } from '@/app/actions/google-ads-conferencia'

/** "Conferir agora": roda a conferência do Google Ads na hora (só lê a conta) e recarrega a tela. */
export function BotaoConferirAgora() {
  const router = useRouter()
  const [recado, setRecado] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null)
  const [ocupado, rodar] = useTransition()
  return (
    <div className="flex flex-col gap-2" data-ajuda="google-ads-conferencia.agora">
      <Button className="h-11 w-full px-4 text-base sm:w-auto" disabled={ocupado}
        onClick={() => rodar(async () => {
          const r = await conferirGoogleAdsAgora()
          setRecado(r.erro ? { tom: 'erro', texto: r.erro } : r.recado ? { tom: 'ok', texto: r.recado } : null)
          router.refresh()
        })}>
        <RefreshCw className={`size-5 ${ocupado ? 'animate-spin' : ''}`} aria-hidden="true" />
        {ocupado ? 'Conferindo… (leva até um minuto)' : 'Conferir agora'}
      </Button>
      {recado && <p role="status" className={`text-base ${recado.tom === 'erro' ? 'text-destructive' : 'text-foreground'}`}>{recado.texto}</p>}
    </div>
  )
}
