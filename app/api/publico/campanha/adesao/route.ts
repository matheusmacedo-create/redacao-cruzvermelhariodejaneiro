import { randomBytes } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cabecalhosDeCors, espacoDaNewsletter } from '@/lib/newsletter/contexto'
import { ipDoPedido } from '@/lib/newsletter/inscricao'
import { emailConfigurado, enviarEmailDeConta } from '@/lib/newsletter/resend'
import { localizar } from '@/lib/apis-publicas/servidor'
import { ehCampanha } from '@/lib/captacao/regras'
import {
  LIMITE_DE_ADESOES_POR_IP, codigoDeBytes, consentimentoDaAdesao, emailDaAdesao, enderecoEmLinha, lerAdesao, pontoValido, urlDoComprovante,
} from '@/lib/captacao/estabelecimentos'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Cadastro de um estabelecimento na campanha, vindo do formulário da página
 * /desengasgo/ do site (ARQUITETURA §7.41). Rota aberta, sem sessão, com as
 * defesas do pedido de proposta: armadilha, limite por IP contado no banco e o
 * aceite gravado como a pessoa leu.
 *
 * Tudo acontece sozinho: o código do QR nasce aqui, o endereço vira ponto no
 * mapa (Nominatim; se não achar, fica sem ponto e a equipe corrige na tela) e o
 * comprovante segue por e-mail. O CNPJ é único por campanha: quem cadastra de
 * novo recebe o comprovante que já existe, e nada do cadastro antigo muda.
 */

const INDISPONIVEL = 'O cadastro está indisponível neste momento. Tente de novo em instantes ou escreva para contato@cruzvermelhariodejaneiro.org.'
const marcada = (v: unknown) => v === true || v === 'on' || v === 'true' || v === '1'

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cabecalhosDeCors(request.headers.get('origin')) })
}

export async function POST(request: NextRequest) {
  const cors = cabecalhosDeCors(request.headers.get('origin'))
  const erro = (texto: string, status = 400) => NextResponse.json({ ok: false, erro: texto }, { status, headers: cors })
  const campos = await request.json().catch(() => ({})) as Record<string, unknown>

  // Defesa 1: a armadilha. Sucesso para o robô, sem gravar nada.
  if (typeof campos.site === 'string' && campos.site.trim()) return NextResponse.json({ ok: true, recado: 'Cadastro recebido.' }, { headers: cors })

  const campanha = typeof campos.campanha === 'string' && campos.campanha ? campos.campanha : 'desengasgo'
  if (!ehCampanha(campanha)) return erro('Este formulário está desatualizado. Recarregue a página e tente de novo.')

  const { dados, erros } = lerAdesao(campos)
  if (!dados) return erro(erros.join(' '))
  if (!marcada(campos.consentimento)) return erro('Marque a autorização de uso dos dados para concluir o cadastro.')

  const espaco = await espacoDaNewsletter()
  if ('erro' in espaco) {
    console.error('[captacao]', espaco.erro)
    return erro(INDISPONIVEL, 503)
  }
  const admin = createAdminClient()

  const { data: linha } = await admin.from('captacao_campanhas').select('encerrada_em').eq('workspace_id', espaco.id).eq('slug', campanha).maybeSingle()
  if (linha?.encerrada_em) return erro('A campanha foi encerrada e não recebe novos cadastros.', 410)

  // CNPJ que já está na campanha: devolve o comprovante que existe, sem mexer no cadastro.
  const jaExiste = async () => {
    const { data } = await admin.from('captacao_estabelecimentos').select('codigo,situacao').eq('workspace_id', espaco.id).eq('campanha', campanha).eq('cnpj', dados.cnpj).maybeSingle()
    if (!data) return null
    if (data.situacao !== 'ativo') return erro('Este CNPJ já foi cadastrado e o cadastro está suspenso. Fale com a filial em contato@cruzvermelhariodejaneiro.org.', 409)
    return NextResponse.json({ ok: true, repetido: true, codigo: data.codigo, comprovante: urlDoComprovante(data.codigo as string), recado: 'Este CNPJ já está na campanha. O comprovante e o QR são os mesmos do primeiro cadastro.' }, { headers: cors })
  }
  const repetido = await jaExiste()
  if (repetido) return repetido

  // Defesa 2: limite por IP na última hora.
  const ip = ipDoPedido(request.headers)
  if (ip) {
    const { count } = await admin.from('captacao_estabelecimentos').select('id', { count: 'exact', head: true })
      .eq('workspace_id', espaco.id).eq('ip', ip).gte('created_at', new Date(Date.now() - 3600_000).toISOString())
    if ((count ?? 0) >= LIMITE_DE_ADESOES_POR_IP) {
      console.warn(`[captacao] limite de ${LIMITE_DE_ADESOES_POR_IP} cadastros/hora atingido pelo IP ${ip}`)
      return erro('Muitos cadastros vieram desta conexão na última hora. Tente de novo mais tarde ou escreva para contato@cruzvermelhariodejaneiro.org.', 429)
    }
  }

  // O ponto no mapa. Falha ou endereço não achado não impede o cadastro.
  let lat: number | null = null
  let lng: number | null = null
  try {
    const ponto = await localizar(`${enderecoEmLinha(dados)}, Brasil`)
    if (ponto && pontoValido(ponto.lat, ponto.lng)) { lat = ponto.lat; lng = ponto.lng }
  } catch (causa) {
    console.warn('[captacao] endereço não localizado:', causa instanceof Error ? causa.message : causa)
  }

  // O código é sorteado; a colisão (rara) tenta de novo com outro.
  let codigo: string | null = null
  for (let tentativa = 0; tentativa < 5 && !codigo; tentativa++) {
    const candidato = codigoDeBytes(randomBytes(24))
    if (!candidato) continue
    const { error } = await admin.from('captacao_estabelecimentos').insert({
      workspace_id: espaco.id, campanha, codigo: candidato, ...dados, lat, lng, consentimento: consentimentoDaAdesao(dados.no_mapa), ip,
    })
    if (!error) { codigo = candidato; break }
    if (error.code === '23505') {
      // Ou o código colidiu, ou o mesmo CNPJ chegou duas vezes ao mesmo tempo.
      const agora = await jaExiste()
      if (agora) return agora
      continue
    }
    console.error('[captacao] falha ao gravar o estabelecimento:', error.message)
    return erro(INDISPONIVEL, 503)
  }
  if (!codigo) return erro(INDISPONIVEL, 503)

  // O e-mail é um conforto: o comprovante já volta na resposta. Falha de envio não desfaz o cadastro.
  if (emailConfigurado()) {
    try {
      await enviarEmailDeConta({ para: dados.email, ...emailDaAdesao({ nome: dados.nome, responsavel: dados.responsavel, codigo }) })
    } catch (causa) {
      console.error('[captacao] o e-mail do cadastro não saiu:', causa instanceof Error ? causa.message : causa)
    }
  }

  return NextResponse.json({
    ok: true, codigo, comprovante: urlDoComprovante(codigo), noMapa: dados.no_mapa && lat !== null,
    recado: dados.no_mapa && lat === null
      ? 'Cadastro feito. Não conseguimos achar o endereço no mapa sozinhos: a equipe confere e marca o ponto.'
      : 'Cadastro feito.',
  }, { headers: cors })
}
