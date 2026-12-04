import QRCode from 'qrcode'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ehCodigo, paginaDeComprovanteNaoEncontrado, paginaDoComprovante, urlDoQr } from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const html = (corpo: string, status = 200) => new NextResponse(corpo, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })

/**
 * O comprovante de participação de um estabelecimento (ARQUITETURA §7.41). O
 * site manda para cá o endereço /desengasgo/p/<código>. Mostra só o que é do
 * estabelecimento (nome, CNPJ, endereço, data, leituras): nada do responsável.
 * Cadastro oculto pela equipe responde como código que não existe.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  if (!ehCodigo(codigo)) return html(paginaDeComprovanteNaoEncontrado(), 404)
  const { data, error } = await createAdminClient().from('captacao_estabelecimentos')
    .select('codigo,nome,cnpj,endereco,bairro,cidade,uf,created_at,acessos,situacao').eq('codigo', codigo).maybeSingle()
  if (error) {
    console.error('[captacao] comprovante:', error.message)
    return html(paginaDeComprovanteNaoEncontrado(), 503)
  }
  if (!data || data.situacao !== 'ativo') return html(paginaDeComprovanteNaoEncontrado(), 404)
  const qr = await QRCode.toString(urlDoQr(codigo), { type: 'svg', errorCorrectionLevel: 'M', margin: 0 })
  return html(paginaDoComprovante({
    codigo, nome: data.nome as string, cnpj: data.cnpj as string, endereco: data.endereco as string, bairro: (data.bairro as string) ?? '',
    cidade: data.cidade as string, uf: data.uf as string, criadoEm: data.created_at as string, acessos: Number(data.acessos) || 0,
  }, qr, `/api/publico/campanha/participante/${codigo}/qr`))
}
