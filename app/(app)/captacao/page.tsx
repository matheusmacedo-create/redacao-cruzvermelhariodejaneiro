import { ShieldAlert, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/app/page-header'
import { AbasDaArea } from '@/components/app/abas-da-area'
import { Card } from '@/components/ui/card'
import { PainelDaCaptacao, type PropostaNaTela } from '@/components/app/captacao/painel'
import { ehAba, type Aba } from '@/lib/captacao/abas'
import { requireWorkspace } from '@/lib/session'
import { createClient } from '@/lib/supabase/server'
import { pode } from '@/lib/permissoes'
import { tituloDaArea } from '@/lib/navegacao'
import { origemDoSite } from '@/lib/auditoria/consulta'
import { CAMINHO_DA_CAMPANHA } from '@/lib/captacao/pagina'
import { lerCampanha } from '@/lib/captacao/publicacao'
import { lerEstabelecimentos } from '@/lib/captacao/estabelecimentos-servidor'
import { configDaCampanha, perfilConectado, situacaoDoWebhookDaCampanha } from '@/lib/whatsapp/servidor'
import { formatarNumero } from '@/lib/whatsapp/regras'
import type { WhatsappDaCampanha } from '@/lib/captacao/estabelecimentos'
import type { ContatoNaTela, PedidoNaTela } from '@/components/app/captacao/contato'
import type { LeiturasNaTela } from '@/components/app/captacao/leituras'
import { TETO_DE_VISITAS, lerQrs, lerVisitas } from '@/lib/captacao/qr-servidor'
import { resumoDasVisitas } from '@/lib/captacao/qr'
import type { EstabelecimentoNoBanco } from '@/lib/captacao/estabelecimentos'
import type { FotoNoBanco } from '@/lib/captacao/fotos'
import { lerFotosDoCartaz } from '@/lib/captacao/fotos-servidor'
import { ehSituacaoDaProposta, resumir, type SlugDaCampanha } from '@/lib/captacao/regras'

export const metadata = { title: tituloDaArea('/captacao') }

export const dynamic = 'force-dynamic'

// As ações desta tela regravam a página /desengasgo/ no site por FTP (publicarCampanha), o que pode passar do
// tempo padrão. (O "Algo deu errado" depois de salvar, de 06 e 10/12/2026, tinha outra causa: ARQUITETURA §10.9.)
export const maxDuration = 120

const CAMPANHA: SlugDaCampanha = 'desengasgo'
const hojeEmSaoPaulo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

/**
 * A Campanha do Desengasgo por dentro (ARQUITETURA §7.41): empresas
 * apoiadoras, entregas, cronograma, uso do dinheiro, pedidos de proposta e as
 * metas. O que se lança aqui é o que a página /desengasgo/ do site mostra.
 */
const haUmaSemana = () => new Date(Date.now() - 7 * 86_400_000).toISOString()
/** O período da aba "Leituras do QR". */
const DIAS_DAS_LEITURAS = 30
const inicioDasLeituras = () => new Date(Date.now() - DIAS_DAS_LEITURAS * 86_400_000).toISOString()

export default async function CaptacaoPage({ searchParams }: { searchParams: Promise<{ aba?: string | string[] }> }) {
  const context = await requireWorkspace()
  if (!pode(context.role, 'captacao.gerenciar')) {
    return <div><PageHeader title="Campanha do Desengasgo" /><Card className="flex items-start gap-3 p-6"><ShieldAlert className="mt-0.5 size-5 text-muted-foreground" /><div><p className="font-medium">Área restrita a administradores</p><p className="mt-1 text-sm text-muted-foreground">Aqui ficam os valores de apoio de cada empresa e o contato de quem pediu proposta. Se você tem uma entrega ou um apoiador para lançar, passe os dados a um administrador do espaço.</p></div></Card></div>
  }

  const { aba } = await searchParams
  const supabase = await createClient()
  const workspaceId = context.workspace.id as string
  const cabecalho = <><PageHeader title="Campanha do Desengasgo" description="A campanha que leva o cartaz do desengasgo e o treinamento a bares, restaurantes, lanchonetes e escolas, com o apoio de empresas. O que você lança aqui aparece na página da campanha no site: quem apoia, o que foi entregue, os próximos meses e o uso do dinheiro." /><AbasDaArea atual="/captacao" papel={context.role} /></>

  // Leitura pelo cliente da pessoa: o RLS dessas tabelas só deixa admin ler.
  let tudo: Awaited<ReturnType<typeof lerCampanha>>
  let propostas: PropostaNaTela[]
  let estabelecimentos: EstabelecimentoNoBanco[]
  let contato: ContatoNaTela
  let leituras: LeiturasNaTela
  try {
    const [campanha, pedidos, cadastrados, pedidosDosDonos, enviadas, qrs, visitas] = await Promise.all([
      lerCampanha(supabase as unknown as Parameters<typeof lerCampanha>[0], workspaceId, CAMPANHA),
      supabase.from('captacao_propostas').select('id,empresa,cnpj,contato,email,telefone,interesse,mensagem,situacao,anotacao,created_at')
        .eq('workspace_id', workspaceId).eq('campanha', CAMPANHA).order('created_at', { ascending: false }).limit(300),
      lerEstabelecimentos(supabase as unknown as Parameters<typeof lerEstabelecimentos>[0], workspaceId, CAMPANHA),
      // O contato depois do cartaz: o que os donos pediram pelos botões das mensagens e quantas mensagens saíram na semana.
      supabase.from('captacao_pedidos').select('id,tipo,created_at,estabelecimento_id').eq('workspace_id', workspaceId).eq('situacao', 'novo').order('created_at', { ascending: false }).limit(200),
      supabase.from('captacao_contatos').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId).gte('enviado_em', haUmaSemana()),
      // O rastreio pelo QR: os QRs únicos (das casas e dos lotes) e as leituras do período.
      lerQrs(supabase as unknown as Parameters<typeof lerQrs>[0], workspaceId, CAMPANHA),
      lerVisitas(supabase as unknown as Parameters<typeof lerVisitas>[0], workspaceId, CAMPANHA, inicioDasLeituras()),
    ])
    if (pedidos.error) throw new Error(pedidos.error.message)
    tudo = campanha
    estabelecimentos = cadastrados
    if (pedidosDosDonos.error) throw new Error(pedidosDosDonos.error.message)
    const porId = new Map(cadastrados.map((e) => [e.id, e]))
    contato = {
      ligado: tudo.linha?.contato_ligado === true,
      enviadasNaSemana: enviadas.count ?? 0,
      pararam: cadastrados.filter((e) => e.contatoParadoEm).length,
      foraDoMapa: cadastrados.filter((e) => e.renovacaoVencidaEm).length,
      pedidos: (pedidosDosDonos.data ?? []).flatMap((p): PedidoNaTela[] => {
        const e = porId.get(p.estabelecimento_id as string)
        return e ? [{ id: p.id as string, tipo: p.tipo as PedidoNaTela['tipo'], criadoEm: p.created_at as string, nome: e.nome, responsavel: e.responsavel, email: e.email, telefone: e.telefone, whatsapp: e.whatsapp }] : []
      }),
    }
    const resumoDasLeituras = resumoDasVisitas(visitas)
    const qrPorId = new Map(qrs.map((q) => [q.id, q]))
    leituras = {
      dias: DIAS_DAS_LEITURAS,
      resumo: resumoDasLeituras,
      cortado: visitas.length >= TETO_DE_VISITAS,
      origens: resumoDasLeituras.porOrigem.slice(0, 10).map((o) => {
        const lote = o.chave.startsWith('qr:') ? qrPorId.get(o.chave.slice(3)) : null
        return { nome: lote ? `Lote: ${lote.lote ?? lote.codigo}` : porId.get(o.chave)?.nome ?? 'Cadastro retirado', total: o.total }
      }),
      lotes: qrs.filter((q) => q.lote).map((q) => ({
        codigo: q.codigo, lote: q.lote!, peca: q.peca, leituras: q.leituras, criadoEm: q.criadoEm,
        cadastros: cadastrados.filter((e) => e.indicadoPor === q.codigo).length,
      })),
      qrsDasCasas: qrs.filter((q) => q.estabelecimentoId).length,
    }
    propostas = (pedidos.data ?? []).filter((p) => ehSituacaoDaProposta(p.situacao)).map((p) => ({
      id: p.id as string, empresa: p.empresa as string, cnpj: (p.cnpj as string | null) ?? null, contato: p.contato as string, email: p.email as string,
      telefone: (p.telefone as string) ?? '', interesse: (p.interesse as string) ?? '', mensagem: (p.mensagem as string) ?? '',
      situacao: p.situacao as PropostaNaTela['situacao'], anotacao: (p.anotacao as string) ?? '', criadoEm: p.created_at as string,
    }))
  } catch (causa) {
    console.error('[captacao] leitura:', causa instanceof Error ? causa.message : causa)
    return <div>{cabecalho}<Card className="flex items-start gap-3 p-6"><TriangleAlert className="mt-0.5 size-5 text-warning-foreground" /><div><p className="font-medium">Não foi possível ler a campanha agora</p><p className="mt-1 text-sm text-muted-foreground">Tente de novo em instantes. Se persistir, confira se as migrações da captação (cvrj_captacao_campanha, cvrj_captacao_estabelecimentos, cvrj_captacao_contato, cvrj_captacao_qr_rastreio e cvrj_captacao_fotos, em supabase/migrations) já foram aplicadas neste banco.</p></div></Card></div>
  }

  // O número só da campanha (nunca o do Palácio): qual é e se o recebimento está ligado. Falha de rede não derruba a tela.
  let whatsapp: WhatsappDaCampanha = null
  try {
    const doNumero = await configDaCampanha(workspaceId)
    if (doNumero) {
      const [perfil, recebimento] = await Promise.all([perfilConectado(doNumero), situacaoDoWebhookDaCampanha(doNumero, workspaceId)])
      whatsapp = { numero: perfil.numero ? formatarNumero(perfil.numero) : null, recebimento }
    }
  } catch (causa) {
    console.warn('[captacao] número da campanha:', causa instanceof Error ? causa.message : causa)
  }

  // As fotos dos cartazes em conferência e as publicadas. Falha de leitura não derruba a tela: a aba sai sem elas.
  let fotos: FotoNoBanco[] = []
  try {
    const casas = new Set(estabelecimentos.map((e) => e.id))
    fotos = (await lerFotosDoCartaz(supabase as unknown as Parameters<typeof lerFotosDoCartaz>[0], workspaceId)).filter((f) => casas.has(f.estabelecimentoId))
  } catch (causa) {
    console.error('[captacao] fotos:', causa instanceof Error ? causa.message : causa)
  }

  const abaInicial: Aba = ehAba(aba) ? aba : 'resumo'

  return (
    <div>
      {cabecalho}
      <PainelDaCaptacao
        campanha={CAMPANHA}
        config={tudo.config}
        apoiadores={tudo.apoiadores}
        resultados={tudo.resultados}
        etapas={tudo.etapas}
        aplicacoes={tudo.aplicacoes}
        propostas={propostas}
        estabelecimentos={estabelecimentos}
        fotos={fotos}
        whatsapp={whatsapp}
        contato={contato}
        leituras={leituras}
        resumo={resumir(tudo)}
        publicadaEm={(tudo.linha?.publicada_em as string | null) ?? null}
        atualizadaEm={(tudo.linha?.atualizada_no_site_em as string | null) ?? null}
        endereco={`${origemDoSite()}${CAMINHO_DA_CAMPANHA}`}
        hoje={hojeEmSaoPaulo()}
        abaInicial={abaInicial}
      />
    </div>
  )
}
