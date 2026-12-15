import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { requireWorkspace } from '@/lib/session'
import { pode } from '@/lib/permissoes'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ESTADOS, camposDaLinha, ehEstado, hojeEmBrasilia, lerCanonico, nomeDaReuniao, tituloDaAta, type EstadoDaAta } from '@/lib/atas/documento'
import { EditorDeAta, type PessoaDaEquipe } from '@/components/app/atas/editor'
import { FolhaDaAta } from '@/components/app/atas/folha'
import { PainelDaAta, type AssinanteNoPainel } from '@/components/app/atas/painel'
import { tituloDaArea } from '@/lib/navegacao'

export const dynamic = 'force-dynamic'

export const metadata = { title: tituloDaArea('/atas') }

export default async function AtaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const context = await requireWorkspace()
  const supabase = await createClient()

  const [{ data: a }, { data: assinantes }] = await Promise.all([
    supabase.from('atas').select('*').eq('id', id).eq('workspace_id', context.workspace.id).maybeSingle(),
    supabase.from('ata_assinantes').select('user_id,nome,cpf_mascara,cargo,setor,ordem,estado,assinado_em,motivo_recusa').eq('ata_id', id).order('ordem'),
  ])
  if (!a || !ehEstado(a.estado)) notFound()

  const voltar = (
    <Link href="/atas" className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" />Atas</Link>
  )
  const podeMexer = a.criado_por === context.user.id || pode(context.role, 'atas.gerenciar_de_outros')

  if (a.estado === 'rascunho') {
    // A ficha da Equipe é lida com a chave de serviço (quem escreve a ata nem
    // sempre vê o RH), mas só sai daqui nome, cargo, setor e se está completa
    // — a mesma regra dos ofícios: só assina quem tem nome e CPF na Equipe.
    const [{ data: membros }, { data: fichas }] = await Promise.all([
      supabase.from('workspace_members').select('user_id,profiles(full_name,job_title,active)').eq('workspace_id', context.workspace.id),
      createAdminClient().from('equipe_membros').select('user_id,nome,cargo,setor,cpf_mascara,situacao,updated_at')
        .eq('workspace_id', context.workspace.id).not('user_id', 'is', null).neq('situacao', 'desligado').order('updated_at', { ascending: true }),
    ])
    const fichaDe = new Map((fichas ?? []).map((f) => [f.user_id as string, f]))
    const pessoas: PessoaDaEquipe[] = (membros ?? []).flatMap((m) => {
      const p = (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles) as { full_name?: string; job_title?: string | null; active?: boolean } | null
      if (!p || p.active === false) return []
      const f = fichaDe.get(m.user_id as string)
      const completa = Boolean(f && String(f.nome ?? '').trim().length >= 2 && f.cpf_mascara)
      return [{
        id: m.user_id as string,
        nome: completa ? String(f!.nome).trim() : p.full_name || 'Colaborador',
        cargo: (completa ? f!.cargo : null) ?? p.job_title ?? null,
        setor: completa ? (f!.setor ?? null) : null,
        fichaCompleta: completa,
      }]
    }).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Nova ata</h1>
          <p className="text-sm text-muted-foreground">Rascunho: ainda sem número. O número do ano vem na emissão, quando o texto é congelado para assinatura.</p>
        </div>
        <EditorDeAta
          id={a.id}
          emitente={context.workspace.name}
          inicial={camposDaLinha(a)}
          atualizadoEm={a.updated_at}
          pessoas={pessoas}
          eu={context.user.id}
          podeEditar={podeMexer}
          hoje={hojeEmBrasilia()}
        />
      </div>
    )
  }

  const doc = lerCanonico(a.conteudo_canonico)
  if (!doc || !a.hash_documento) notFound()
  const estado = a.estado as Exclude<EstadoDaAta, 'rascunho'>

  const lista = (assinantes ?? []).map((s) => ({
    userId: s.user_id as string | null,
    nome: s.nome as string,
    cpf: (s.cpf_mascara as string | null) ?? null,
    cargo: (s.cargo as string | null) ?? null,
    setor: (s.setor as string | null) ?? null,
    estado: s.estado as AssinanteNoPainel['estado'],
    assinadoEm: (s.assinado_em as string | null) ?? null,
    motivo: (s.motivo_recusa as string | null) ?? null,
  }))

  return (
    <div className="flex flex-col gap-4">
      {voltar}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-2xl font-bold tracking-tight">{tituloDaAta(doc.numero)}</h1>
        <span className="text-sm text-muted-foreground">{ESTADOS[estado].rotulo}</span>
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">{nomeDaReuniao(doc.tipo, doc.carater)} · {doc.titulo}</p>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <FolhaDaAta
          doc={doc}
          marcaDagua={estado === 'cancelada' ? 'Cancelada' : undefined}
          assinaturas={lista.map((s, i) => ({ ordem: i + 1, nome: s.nome, cpf: s.cpf, cargo: s.cargo, setor: s.setor, estado: s.estado, assinadoEm: s.assinadoEm }))}
          rodape={<span>Código do documento (SHA-256): <span className="break-all font-mono">{a.hash_documento}</span></span>}
        />
        <PainelDaAta
          id={a.id}
          estado={estado}
          hashDocumento={a.hash_documento}
          hashManifesto={a.hash_manifesto}
          eu={context.user.id}
          podeCancelar={podeMexer}
          assinantes={lista}
          motivoCancelamento={a.motivo_cancelamento}
        />
      </div>
    </div>
  )
}
