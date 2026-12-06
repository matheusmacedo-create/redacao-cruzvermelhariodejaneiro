import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cabecalhosDeCors, espacoDaNewsletter } from '@/lib/newsletter/contexto'
import { ipDoPedido } from '@/lib/newsletter/inscricao'
import { emailConfigurado, enviarEmailDeConta } from '@/lib/newsletter/resend'
import { origemDaVisita } from '@/lib/newsletter/origem-da-visita'
import { ehCampanha } from '@/lib/captacao/regras'
import {
  ACEITE_UNICO_DA_ADESAO, LIMITE_DE_ADESOES_POR_IP, codigoDeQuemIndicou, consentimentoDaAdesao, ehAceiteUnicoDaAdesao, emailDaAdesao, lerAdesao, mensagemDeConfirmacao, urlDoComprovante,
} from '@/lib/captacao/estabelecimentos'
import {
  cadastroDoCnpj, campanhaEncerrada, criarEstabelecimento, linkParaOWhatsapp, urlDeConfirmacao, type CadastroQueJaExiste,
} from '@/lib/captacao/estabelecimentos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Cadastro de um estabelecimento na campanha, vindo do formulário da página
 * /desengasgo/ do site (ARQUITETURA §7.41). Rota aberta, sem sessão, com as
 * defesas do pedido de proposta: armadilha, limite por IP contado no banco e o
 * aceite gravado como a pessoa leu.
 *
 * Tudo acontece sozinho: o código do QR nasce aqui, o endereço vira ponto no
 * mapa (Nominatim; se não achar, fica sem ponto e a equipe corrige na tela) e a
 * pessoa confirma por um toque, no link do e-mail ou na mensagem pronta do
 * WhatsApp. Só o cadastro confirmado conta leituras, e só depois da primeira
 * leitura ele vai ao mapa. O CNPJ é único por campanha: quem cadastra de novo
 * recebe o comprovante que já existe, e nada do cadastro antigo muda.
 *
 * Aceite único (06/12/2026): o formulário tem uma caixa só e manda `aceite=unico`.
 * Com ele o estabelecimento vai ao mapa e o texto gravado é ACEITE_UNICO_DA_ADESAO;
 * sem ele o pedido veio da página antiga, e valem a caixa do mapa e os textos de antes.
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

  if (await campanhaEncerrada(admin, espaco.id, campanha)) return erro('A campanha foi encerrada e não recebe novos cadastros.', 410)

  // CNPJ que já está na campanha: devolve o comprovante que existe, sem mexer no cadastro.
  const repetido = (c: CadastroQueJaExiste) => c.situacao !== 'ativo'
    ? erro('Este CNPJ já foi cadastrado e o cadastro está suspenso. Fale com a filial em contato@cruzvermelhariodejaneiro.org.', 409)
    : NextResponse.json({
      ok: true, repetido: true, codigo: c.codigo, comprovante: urlDoComprovante(c.codigo), confirmado: Boolean(c.confirmadoEm),
      recado: c.confirmadoEm
        ? 'Este CNPJ já está na campanha. O comprovante e o QR são os mesmos do primeiro cadastro.'
        : 'Este CNPJ já foi cadastrado e espera a confirmação: abra o e-mail enviado no primeiro cadastro e toque em “Confirmar o cadastro”.',
    }, { headers: cors })
  const antes = await cadastroDoCnpj(admin, espaco.id, campanha, dados.cnpj)
  if (antes) return repetido(antes)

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

  const criado = await criarEstabelecimento(admin, {
    workspaceId: espaco.id, campanha, dados, canal: 'site', ip, consentimento: ehAceiteUnicoDaAdesao(campos) ? ACEITE_UNICO_DA_ADESAO : consentimentoDaAdesao(dados.no_mapa), origem: origemDaVisita(campos.medicao, campos.visita),
    indicadoPor: codigoDeQuemIndicou(campos.indicacao),
  })
  if (!criado.ok) {
    if ('jaExiste' in criado) return repetido(criado.jaExiste)
    console.error('[captacao] falha ao gravar o estabelecimento:', criado.erro)
    return erro(INDISPONIVEL, 503)
  }
  const { codigo } = criado

  // Sem a confirmação o cadastro não conta leituras nem vai ao mapa. Dois caminhos: o link do e-mail e a mensagem
  // pronta do WhatsApp. Falha de envio não desfaz o cadastro: sobra o WhatsApp, e a equipe pode confirmar na tela.
  let emailEnviado = false
  if (emailConfigurado() && dados.email) {
    try {
      await enviarEmailDeConta({ para: dados.email, ...emailDaAdesao({ nome: dados.nome, responsavel: dados.responsavel, codigo, urlDeConfirmacao: urlDeConfirmacao(criado.chaveDoEmail) }) })
      emailEnviado = true
    } catch (causa) {
      console.error('[captacao] o e-mail do cadastro não saiu:', causa instanceof Error ? causa.message : causa)
    }
  }
  const whatsapp = await linkParaOWhatsapp(espaco.id, mensagemDeConfirmacao(criado.chaveDoWhatsapp))

  return NextResponse.json({
    ok: true, codigo, comprovante: urlDoComprovante(codigo), confirmado: false, emailEnviado, whatsapp,
    recado: dados.no_mapa && !criado.comPonto
      ? 'Cadastro recebido. Não conseguimos achar o endereço no mapa sozinhos: a equipe confere e marca o ponto.'
      : 'Cadastro recebido.',
  }, { headers: cors })
}
