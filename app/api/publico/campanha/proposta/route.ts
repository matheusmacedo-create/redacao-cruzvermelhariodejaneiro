import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { cabecalhosDeCors, espacoDaNewsletter } from '@/lib/newsletter/contexto'
import { ipDoPedido } from '@/lib/newsletter/inscricao'
import { notificar } from '@/lib/notificacoes/servidor'
import { escapar } from '@/lib/site/esqueleto'
import { ACEITE_DA_PROPOSTA, LIMITE_DE_PROPOSTAS_POR_IP, ehCampanha, lerProposta } from '@/lib/captacao/regras'
import { CAMINHO_DA_CAMPANHA, TITULO_DA_CAMPANHA } from '@/lib/captacao/pagina'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Pedido de proposta de uma empresa, vindo do formulário da página da campanha
 * no site (/desengasgo/). Rota aberta, sem sessão, com as defesas da inscrição
 * na newsletter (app/api/newsletter/inscrever):
 *
 *  1. ARMADILHA: campo escondido que só robô preenche. Resposta de sucesso, nada gravado.
 *  2. LIMITE POR IP, contado no banco (a única contagem que as instâncias compartilham).
 *     Passou do limite, a resposta também é de sucesso e nada é gravado.
 *  3. ACEITE gravado com o texto que a pessoa leu (ACEITE_DA_PROPOSTA).
 *
 * Aqui o erro de preenchimento é dito (não há lista a proteger: o pedido é
 * sempre novo, e a pessoa precisa saber o que corrigir). O pedido é gravado
 * ANTES do aviso à equipe: se o aviso falhar, ele está em /captacao.
 *
 * Nenhum dinheiro passa por aqui. É só o contato; a equipe fecha por fora.
 */

const RECADO = 'Pedido recebido. A equipe da Cruz Vermelha Brasileira Rio de Janeiro vai responder no e-mail informado.'

async function lerCampos(request: NextRequest): Promise<Record<string, unknown>> {
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    return await request.json().catch(() => ({})) as Record<string, unknown>
  }
  const form = await request.formData().catch(() => null)
  return form ? Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string')) : {}
}

const marcada = (v: unknown) => v === true || v === 'on' || v === 'true' || v === '1'

/** Sem JavaScript o <form> navega até aqui: a resposta é uma página pequena, com a volta para a campanha. */
function paginaDeResposta(ok: boolean, recado: string, status: number): NextResponse {
  const volta = `https://cruzvermelhariodejaneiro.org${CAMINHO_DA_CAMPANHA}`
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${ok ? 'Pedido recebido' : 'Não foi possível enviar'} | ${TITULO_DA_CAMPANHA}</title>
<style>body{font-family:Inter,Arial,sans-serif;margin:0;padding:48px 20px;color:#1a202c;line-height:1.6}main{max-width:560px;margin:0 auto}h1{font-size:28px;line-height:1.2;margin:0 0 12px}p{font-size:18px}a{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border-radius:999px;background:#cc0000;color:#fff;font-weight:800;text-decoration:none}</style></head>
<body><main><h1>${ok ? 'Pedido recebido' : 'Não foi possível enviar'}</h1><p>${escapar(recado)}</p><p><a href="${volta}${ok ? '' : '#apoiar'}">${ok ? 'Voltar à campanha' : 'Voltar e corrigir'}</a></p></main></body></html>`
  return new NextResponse(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cabecalhosDeCors(request.headers.get('origin')) })
}

export async function POST(request: NextRequest) {
  const cors = cabecalhosDeCors(request.headers.get('origin'))
  const querHtml = !(request.headers.get('content-type') ?? '').includes('application/json') && (request.headers.get('accept') ?? '').includes('text/html')
  const responder = (ok: boolean, recado: string, status = 200) =>
    querHtml ? paginaDeResposta(ok, recado, status) : NextResponse.json(ok ? { ok: true, recado } : { ok: false, erro: recado }, { status, headers: cors })

  const campos = await lerCampos(request)

  // Defesa 1: a armadilha (o campo se chama "site", como na newsletter).
  if (typeof campos.site === 'string' && campos.site.trim()) return responder(true, RECADO)

  // Uma campanha só, por enquanto; o campo existe para a segunda não precisar de outra rota.
  const campanha = typeof campos.campanha === 'string' && campos.campanha ? campos.campanha : 'desengasgo'
  if (!ehCampanha(campanha)) return responder(false, 'Este formulário está desatualizado. Recarregue a página e tente de novo.', 400)

  const { dados, erros } = lerProposta(campos)
  if (!dados) return responder(false, erros.join(' '), 400)
  if (!marcada(campos.consentimento)) return responder(false, 'Marque a autorização para a filial entrar em contato.', 400)

  const espaco = await espacoDaNewsletter()
  if ('erro' in espaco) {
    console.error('[captacao]', espaco.erro)
    return responder(false, 'O formulário está indisponível neste momento. Escreva para contato@cruzvermelhariodejaneiro.org.', 503)
  }
  const admin = createAdminClient()

  const { data: linha } = await admin.from('captacao_campanhas').select('encerrada_em').eq('workspace_id', espaco.id).eq('slug', campanha).maybeSingle()
  if (linha?.encerrada_em) return responder(false, 'A campanha foi encerrada e não recebe novos pedidos. Para falar com a filial, escreva para contato@cruzvermelhariodejaneiro.org.', 410)

  // Defesa 2: limite por IP na última hora.
  const ip = ipDoPedido(request.headers)
  if (ip) {
    const { count } = await admin.from('captacao_propostas').select('id', { count: 'exact', head: true })
      .eq('workspace_id', espaco.id).eq('ip', ip).gte('created_at', new Date(Date.now() - 3600_000).toISOString())
    if ((count ?? 0) >= LIMITE_DE_PROPOSTAS_POR_IP) {
      console.warn(`[captacao] limite de ${LIMITE_DE_PROPOSTAS_POR_IP} pedidos/hora atingido pelo IP ${ip}`)
      return responder(true, RECADO)
    }
  }

  const { error } = await admin.from('captacao_propostas').insert({ workspace_id: espaco.id, campanha, ...dados, consentimento: ACEITE_DA_PROPOSTA, ip })
  if (error) {
    console.error('[captacao] falha ao gravar o pedido de proposta:', error.message)
    return responder(false, 'Não foi possível registrar o pedido agora. Tente de novo em instantes ou escreva para contato@cruzvermelhariodejaneiro.org.', 503)
  }

  // Quem cuida da captação é a administração (a mesma regra da tela). notificar() nunca lança.
  const { data: admins } = await admin.from('workspace_members').select('user_id').eq('workspace_id', espaco.id).eq('role', 'admin')
  await notificar(admin, {
    workspaceId: espaco.id,
    para: (admins ?? []).map((a) => a.user_id as string),
    atorId: null,
    categoria: 'financeiro',
    titulo: `${TITULO_DA_CAMPANHA}: ${dados.empresa} pediu uma proposta`,
    mensagem: `${dados.contato}, da ${dados.empresa}, quer apoiar a campanha${dados.interesse ? ` (${dados.interesse})` : ''}.`,
    link: '/captacao?aba=pedidos',
    botao: 'Ver o pedido',
    importante: true,
  })

  return responder(true, RECADO)
}
