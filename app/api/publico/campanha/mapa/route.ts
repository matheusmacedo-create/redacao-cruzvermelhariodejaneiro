import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cabecalhosDeCors, espacoDaNewsletter } from '@/lib/newsletter/contexto'
import { ehCampanha } from '@/lib/captacao/regras'
import { dadosDoMapa } from '@/lib/captacao/estabelecimentos'
import { lerEstabelecimentos } from '@/lib/captacao/estabelecimentos-servidor'
import { fotosDaPagina, type FotoDaPagina } from '@/lib/captacao/fotos'
import { lerFotosDoCartaz } from '@/lib/captacao/fotos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Os pontos do mapa da campanha, para a página /desengasgo/ do site
 * (ARQUITETURA §7.41). Só sai o que é público: nome, endereço, ponto e leituras
 * de quem autorizou aparecer, e as fotos dos cartazes que a equipe aprovou
 * (nome, bairro e cidade; a autorização da foto é própria). Nada do responsável. A resposta fica cinco
 * minutos no cache da borda, para o mapa não bater no banco a cada visita.
 */
export async function GET(request: NextRequest) {
  const cors = cabecalhosDeCors(request.headers.get('origin'))
  const campanha = request.nextUrl.searchParams.get('campanha') ?? 'desengasgo'
  if (!ehCampanha(campanha)) return NextResponse.json({ ok: false }, { status: 404, headers: cors })
  const espaco = await espacoDaNewsletter()
  if ('erro' in espaco) return NextResponse.json({ ok: false }, { status: 503, headers: cors })
  try {
    const admin = createAdminClient()
    const estabelecimentos = await lerEstabelecimentos(admin, espaco.id, campanha)
    const dados = dadosDoMapa(estabelecimentos)
    // As fotos dos cartazes, aprovadas pela equipe. Se a leitura falhar, o mapa sai sem elas.
    let fotos: FotoDaPagina[] = []
    try {
      fotos = fotosDaPagina(estabelecimentos, await lerFotosDoCartaz(admin, espaco.id))
    } catch (causa) {
      console.error('[captacao] mapa, fotos:', causa instanceof Error ? causa.message : causa)
    }
    return NextResponse.json({ ok: true, ...dados, fotos }, { headers: { ...cors, 'Cache-Control': 'public, max-age=60, s-maxage=300' } })
  } catch (causa) {
    console.error('[captacao] mapa:', causa instanceof Error ? causa.message : causa)
    return NextResponse.json({ ok: false }, { status: 503, headers: cors })
  }
}
