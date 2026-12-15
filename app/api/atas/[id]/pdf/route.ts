import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { lerCanonico, nomeDoArquivo } from '@/lib/atas/documento'
import { gerarPdfDaAta, type AssinaturaNoPdf } from '@/lib/atas/pdf'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/** O PDF da ata emitida, com as assinaturas de agora. Só para quem é do espaço; rascunho não tem PDF. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('Não encontrado.', { status: 404 })
  const context = await requireWorkspace()
  const supabase = await createClient()
  const [{ data: a }, { data: assinantes }] = await Promise.all([
    supabase.from('atas').select('id,estado,conteudo_canonico,hash_documento,hash_manifesto,motivo_cancelamento')
      .eq('id', id).eq('workspace_id', context.workspace.id).maybeSingle(),
    supabase.from('ata_assinantes').select('nome,cpf_mascara,cargo,setor,estado,assinado_em,motivo_recusa').eq('ata_id', id).order('ordem'),
  ])
  const doc = a && a.estado !== 'rascunho' ? lerCanonico(a.conteudo_canonico) : null
  if (!a || !doc || !a.hash_documento) return new Response('Não encontrado.', { status: 404 })
  try {
    const bytes = await gerarPdfDaAta({
      doc,
      hashDocumento: a.hash_documento,
      hashManifesto: a.hash_manifesto,
      estado: a.estado as 'em_assinatura' | 'assinada' | 'cancelada',
      motivoCancelamento: a.motivo_cancelamento,
      assinaturas: (assinantes ?? []).map((s): AssinaturaNoPdf => ({
        nome: s.nome, cpf: s.cpf_mascara ?? null, cargo: s.cargo ?? null, setor: s.setor ?? null,
        estado: s.estado as AssinaturaNoPdf['estado'], assinadoEm: s.assinado_em ?? null, motivo: s.motivo_recusa ?? null,
      })),
    })
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nomeDoArquivo(doc.numero)}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (causa) {
    return new Response(causa instanceof Error ? causa.message : 'Não foi possível gerar o PDF.', { status: 500 })
  }
}
