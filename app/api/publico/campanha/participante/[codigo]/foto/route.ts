import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ipDoPedido } from '@/lib/newsletter/inscricao'
import { notificar } from '@/lib/notificacoes/servidor'
import { ehCodigo } from '@/lib/captacao/estabelecimentos'
import {
  ACEITE_DA_FOTO, LIMITE_DA_FOTO_DO_CARTAZ, LIMITE_DE_FOTOS_POR_DIA, LIMITE_DE_FOTOS_POR_IP, RECADO_DA_FOTO_RECEBIDA, paginaDaFotoRecebida, paginaDeFotoNaoEnviada,
} from '@/lib/captacao/fotos'
import { guardarFotoDoCartaz, normalizarFotoDoCartaz } from '@/lib/captacao/fotos-servidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const marcada = (v: unknown) => v === 'on' || v === 'true' || v === '1'

/**
 * A foto do cartaz no lugar, enviada pelo formulário do comprovante
 * (ARQUITETURA §7.41). Rota aberta, sem sessão: o código de participação está
 * no QR do cartaz, então quem lê o cartaz consegue chegar aqui. Por isso a
 * foto entra PENDENTE e só vai à página da campanha depois que um
 * administrador aprova. As outras defesas: armadilha, cadastro confirmado,
 * limite por estabelecimento e por IP, só JPEG, PNG ou WebP que o sharp abre,
 * e a foto regravada sem metadados (o GPS de onde foi tirada não fica).
 *
 * Responde em JSON a quem pede JSON (o script do comprovante) e com uma
 * página a quem enviou o formulário puro, sem JavaScript.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase()
  const querJson = (request.headers.get('accept') ?? '').includes('application/json')
  const sem = { 'Cache-Control': 'no-store' }
  const erro = (texto: string, status = 400) => querJson
    ? NextResponse.json({ ok: false, erro: texto }, { status, headers: sem })
    : new NextResponse(paginaDeFotoNaoEnviada(ehCodigo(codigo) ? codigo : null, texto), { status, headers: { ...sem, 'Content-Type': 'text/html; charset=utf-8' } })
  const feito = () => querJson
    ? NextResponse.json({ ok: true, recado: RECADO_DA_FOTO_RECEBIDA }, { headers: sem })
    : new NextResponse(paginaDaFotoRecebida(codigo), { headers: { ...sem, 'Content-Type': 'text/html; charset=utf-8' } })

  if (!ehCodigo(codigo)) return erro('Não encontramos este código de participação.', 404)
  // O tamanho declarado, antes de ler o corpo: não carrega na memória o que já se sabe recusado.
  if (Number(request.headers.get('content-length') ?? 0) > LIMITE_DA_FOTO_DO_CARTAZ + 64 * 1024) return erro('A foto chegou grande demais. Tire outra com a câmera do celular e tente de novo.', 413)
  let campos: FormData
  try {
    campos = await request.formData()
  } catch {
    return erro('Não foi possível ler a foto enviada. Tente de novo.')
  }
  // A armadilha: sucesso para o robô, sem gravar nada.
  const armadilha = campos.get('site')
  if (typeof armadilha === 'string' && armadilha.trim()) return feito()
  if (!marcada(campos.get('consentimento'))) return erro('Marque a autorização para enviar a foto.')
  const arquivo = campos.get('foto')
  if (!(arquivo instanceof File) || !arquivo.size) return erro('Escolha a foto do cartaz.')
  if (arquivo.size > LIMITE_DA_FOTO_DO_CARTAZ) return erro('A foto chegou grande demais. Tire outra com a câmera do celular e tente de novo.', 413)

  const admin = createAdminClient()
  const { data: casa, error } = await admin.from('captacao_estabelecimentos').select('id,workspace_id,nome,situacao,confirmado_em').eq('codigo', codigo).maybeSingle()
  if (error) {
    console.error('[captacao] foto, leitura do cadastro:', error.message)
    return erro('Não foi possível receber a foto agora. Tente de novo em instantes.', 503)
  }
  if (!casa || casa.situacao !== 'ativo') return erro('Não encontramos este código de participação.', 404)
  if (!casa.confirmado_em) return erro('Confirme o cadastro antes de enviar a foto: abra o e-mail que enviamos e toque em “Confirmar o cadastro”.', 409)
  const estabelecimentoId = casa.id as string
  const workspaceId = casa.workspace_id as string

  // Os limites, contados no banco: por estabelecimento em 24 horas e por IP em uma hora.
  const ip = ipDoPedido(request.headers)
  const [daCasa, doIp] = await Promise.all([
    admin.from('captacao_fotos').select('id', { count: 'exact', head: true }).eq('estabelecimento_id', estabelecimentoId).gte('created_at', new Date(Date.now() - 86_400_000).toISOString()),
    ip ? admin.from('captacao_fotos').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('created_at', new Date(Date.now() - 3_600_000).toISOString()) : Promise.resolve({ count: 0, error: null }),
  ])
  if (daCasa.error || doIp.error) {
    console.error('[captacao] foto, limites:', daCasa.error?.message ?? doIp.error?.message)
    return erro('Não foi possível receber a foto agora. Tente de novo em instantes.', 503)
  }
  if ((daCasa.count ?? 0) >= LIMITE_DE_FOTOS_POR_DIA) return erro('Este estabelecimento já enviou fotos hoje. A equipe está conferindo; se precisar trocar, tente de novo amanhã.', 429)
  if ((doIp.count ?? 0) >= LIMITE_DE_FOTOS_POR_IP) return erro('Muitas fotos vieram desta conexão na última hora. Tente de novo mais tarde.', 429)

  const foto = await normalizarFotoDoCartaz(new Uint8Array(await arquivo.arrayBuffer()))
  if (!foto) return erro('Este arquivo não é uma foto que conseguimos abrir. Envie uma foto em JPG ou PNG, tirada com a câmera do celular.')

  try {
    const guardada = await guardarFotoDoCartaz(admin, { workspaceId, estabelecimentoId, foto, consentimento: ACEITE_DA_FOTO, ip })
    if ('erro' in guardada) throw new Error(guardada.erro)
  } catch (causa) {
    console.error('[captacao] foto não gravada:', causa instanceof Error ? causa.message : causa)
    return erro('Não foi possível receber a foto agora. Tente de novo em instantes.', 503)
  }

  // Quem cuida da campanha é a administração (a mesma regra da tela). notificar() nunca lança.
  const { data: admins } = await admin.from('workspace_members').select('user_id').eq('workspace_id', workspaceId).eq('role', 'admin')
  await notificar(admin, {
    workspaceId,
    para: (admins ?? []).map((a) => a.user_id as string),
    atorId: null,
    categoria: 'financeiro',
    titulo: `Campanha do Desengasgo: ${casa.nome as string} enviou a foto do cartaz`,
    mensagem: 'A foto só aparece na página da campanha depois de conferida. Veja se mostra o cartaz no lugar e se não há pessoas na imagem.',
    link: '/captacao?aba=estabelecimentos',
    botao: 'Conferir a foto',
  })

  return feito()
}
