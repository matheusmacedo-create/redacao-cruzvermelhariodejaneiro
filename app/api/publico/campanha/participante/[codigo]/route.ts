import QRCode from 'qrcode'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { MODELOS_DA_CASA } from '@/lib/captacao/modelos'
import { PECAS } from '@/lib/captacao/qr'
import { ehCodigo, paginaDeComprovanteNaoEncontrado, paginaDoComprovante, urlDoQr } from '@/lib/captacao/estabelecimentos'
import { estadoDaFoto, secaoDaFoto } from '@/lib/captacao/fotos'
import { lerFotosDaCasa } from '@/lib/captacao/fotos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const html = (corpo: string, status = 200) => new NextResponse(corpo, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })

/**
 * O comprovante de participação de um estabelecimento (ARQUITETURA §7.41). O
 * site manda para cá o endereço /desengasgo/p/<código>. Mostra só o que é do
 * estabelecimento (nome, CNPJ, endereço, data e, depois de ativado, as leituras):
 * nada do responsável. Também é aqui que o dono envia a foto do cartaz no lugar. As leituras de cada casa só aparecem aqui, não no mapa.
 * Cadastro oculto pela equipe responde como código que não existe.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!ehCodigo(codigo)) return html(paginaDeComprovanteNaoEncontrado(), 404)
  const admin = createAdminClient()
  const { data, error } = await admin.from('captacao_estabelecimentos')
    .select('id,codigo,nome,cnpj,endereco,bairro,cidade,uf,created_at,acessos,situacao,confirmado_em,ativado_em').eq('codigo', codigo).maybeSingle()
  if (error) {
    console.error('[captacao] comprovante:', error.message)
    return html(paginaDeComprovanteNaoEncontrado(), 503)
  }
  if (!data || data.situacao !== 'ativo') return html(paginaDeComprovanteNaoEncontrado(), 404)
  // A foto do cartaz no lugar: o pedido, e em que pé está a que foi enviada. Se a leitura falhar, o comprovante sai sem a seção.
  let foto = ''
  try {
    foto = secaoDaFoto({
      confirmado: Boolean(data.confirmado_em), ativado: Boolean(data.ativado_em), estado: estadoDaFoto(await lerFotosDaCasa(admin, data.id as string)),
      urlDeEnvio: `/api/publico/campanha/participante/${codigo}/foto`,
    })
  } catch (causa) {
    console.error('[captacao] comprovante, fotos:', causa instanceof Error ? causa.message : causa)
  }
  const qr = await QRCode.toString(urlDoQr(codigo), { type: 'svg', errorCorrectionLevel: 'M', margin: 0 })
  return html(paginaDoComprovante({
    codigo, nome: data.nome as string, cnpj: data.cnpj as string, endereco: data.endereco as string, bairro: (data.bairro as string) ?? '',
    cidade: data.cidade as string, uf: data.uf as string, criadoEm: data.created_at as string, acessos: Number(data.acessos) || 0,
    confirmadoEm: (data.confirmado_em as string | null) ?? null, ativadoEm: (data.ativado_em as string | null) ?? null,
  }, qr, `/api/publico/campanha/participante/${codigo}/qr`, PECAS, MODELOS_DA_CASA, foto))
}
