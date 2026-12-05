import { NextResponse, type NextRequest } from 'next/server'
import { cabecalhosDeCors } from '@/lib/newsletter/contexto'
import { buscarCnpj } from '@/lib/apis-publicas/servidor'
import { cnpjValido } from '@/lib/apis-publicas/regras'
import { UF_DA_CAMPANHA, dadosDaEmpresa } from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * O formulário da campanha pede o CNPJ primeiro e preenche nome e endereço com
 * o que a Receita Federal publica (BrasilAPI), para o dono do bar digitar o
 * mínimo no celular (ARQUITETURA §7.41). Só sai o que é público e do
 * estabelecimento; nada é gravado aqui. A resposta de um CNPJ fica um dia no
 * cache da borda, e a consulta à BrasilAPI também (lib/apis-publicas).
 */
export async function GET(request: NextRequest) {
  const cors = cabecalhosDeCors(request.headers.get('origin'))
  const cnpj = cnpjValido(request.nextUrl.searchParams.get('cnpj') ?? '')
  if (!cnpj) return NextResponse.json({ ok: false, erro: 'Confira os números do CNPJ.' }, { status: 400, headers: cors })
  const empresa = await buscarCnpj(cnpj)
  if (!empresa) return NextResponse.json({ ok: false, erro: 'Não encontramos este CNPJ agora. Preencha os dados à mão.' }, { status: 404, headers: cors })
  return NextResponse.json({ ok: true, ...dadosDaEmpresa(empresa), noEstado: empresa.uf === UF_DA_CAMPANHA, uf: empresa.uf }, { headers: { ...cors, 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } })
}
