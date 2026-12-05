import { ShieldAlert, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/app/page-header'
import { AbasDaArea } from '@/components/app/abas-da-area'
import { Card } from '@/components/ui/card'
import { ABAS_VALIDAS, PainelDaCaptacao, type Aba, type PropostaNaTela } from '@/components/app/captacao/painel'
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
import type { EstabelecimentoNoBanco } from '@/lib/captacao/estabelecimentos'
import { ehSituacaoDaProposta, resumir, type SlugDaCampanha } from '@/lib/captacao/regras'

export const metadata = { title: tituloDaArea('/captacao') }

export const dynamic = 'force-dynamic'

const CAMPANHA: SlugDaCampanha = 'desengasgo'
const hojeEmSaoPaulo = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())

/**
 * A Campanha do Desengasgo por dentro (ARQUITETURA §7.41): empresas
 * apoiadoras, entregas, cronograma, uso do dinheiro, pedidos de proposta e as
 * metas. O que se lança aqui é o que a página /desengasgo/ do site mostra.
 */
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
  try {
    const [campanha, pedidos, cadastrados] = await Promise.all([
      lerCampanha(supabase as unknown as Parameters<typeof lerCampanha>[0], workspaceId, CAMPANHA),
      supabase.from('captacao_propostas').select('id,empresa,cnpj,contato,email,telefone,interesse,mensagem,situacao,anotacao,created_at')
        .eq('workspace_id', workspaceId).eq('campanha', CAMPANHA).order('created_at', { ascending: false }).limit(300),
      lerEstabelecimentos(supabase as unknown as Parameters<typeof lerEstabelecimentos>[0], workspaceId, CAMPANHA),
    ])
    if (pedidos.error) throw new Error(pedidos.error.message)
    tudo = campanha
    estabelecimentos = cadastrados
    propostas = (pedidos.data ?? []).filter((p) => ehSituacaoDaProposta(p.situacao)).map((p) => ({
      id: p.id as string, empresa: p.empresa as string, cnpj: (p.cnpj as string | null) ?? null, contato: p.contato as string, email: p.email as string,
      telefone: (p.telefone as string) ?? '', interesse: (p.interesse as string) ?? '', mensagem: (p.mensagem as string) ?? '',
      situacao: p.situacao as PropostaNaTela['situacao'], anotacao: (p.anotacao as string) ?? '', criadoEm: p.created_at as string,
    }))
  } catch (causa) {
    console.error('[captacao] leitura:', causa instanceof Error ? causa.message : causa)
    return <div>{cabecalho}<Card className="flex items-start gap-3 p-6"><TriangleAlert className="mt-0.5 size-5 text-warning-foreground" /><div><p className="font-medium">Não foi possível ler a campanha agora</p><p className="mt-1 text-sm text-muted-foreground">Tente de novo em instantes. Se persistir, confira se as migrações da captação (cvrj_captacao_campanha e cvrj_captacao_estabelecimentos, em supabase/migrations) já foram aplicadas neste banco.</p></div></Card></div>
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

  const abaInicial: Aba = typeof aba === 'string' && (ABAS_VALIDAS as string[]).includes(aba) ? (aba as Aba) : 'resumo'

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
        whatsapp={whatsapp}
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
