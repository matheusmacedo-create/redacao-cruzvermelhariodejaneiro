import { ShieldAlert, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/app/page-header'
import { Card } from '@/components/ui/card'
import { TriagemDaColeta, type VistaDaTriagem } from '@/components/app/acervo/triagem'
import { nomesDasPessoas } from '@/components/app/transparencia/servidor'
import { requireWorkspace } from '@/lib/session'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { pode } from '@/lib/permissoes'
import { bucketDoAcervo } from '@/lib/acervo/dados'
import { filaDaTriagem } from '@/lib/acervo/triagem'
import { TITULO_DA_TRIAGEM, TRIAGEM_SEM_BANCO, entradaNaTela } from '@/lib/acervo/triagem-regras'

export const metadata = { title: TITULO_DA_TRIAGEM }

export const dynamic = 'force-dynamic'
// "Mandar para o acervo" roda como ação desta página: cada arquivo vem do Google Drive e é copiado para o R2.
export const maxDuration = 300

const CAMINHO = [{ label: 'Acervo', href: '/acervo' }, { label: TITULO_DA_TRIAGEM }]

/**
 * A triagem da coleta (docs/acervo.md, "Triagem da coleta"): o que chegou pelo WhatsApp e está
 * guardado no Google Drive, para quem gerencia o acervo decidir o que entra. Só entram registros
 * reais da filial; entrar no acervo não publica nada.
 *
 * A fila é lida com a chave de serviço (as tabelas da coleta não têm política de leitura), DEPOIS
 * de conferir a permissão, e só o que a tela pode mostrar sai daqui: o telefone de quem enviou vai
 * reduzido aos quatro últimos dígitos e o link do Drive não vai (entradaNaTela).
 */
export default async function TriagemDaColetaPage({ searchParams }: { searchParams: Promise<{ ver?: string | string[]; pagina?: string | string[] }> }) {
  const context = await requireWorkspace()

  if (!pode(context.role, 'acervo.gerenciar')) {
    return (
      <div>
        <PageHeader title={TITULO_DA_TRIAGEM} breadcrumbs={CAMINHO} />
        <Card className="flex items-start gap-3 p-6">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">Área restrita</p>
            <p className="mt-1 text-sm text-muted-foreground">Decidir o que entra no acervo é de editores e administradores. Se você recebeu fotos de uma ação, fale com um deles.</p>
          </div>
        </Card>
      </div>
    )
  }

  const { ver, pagina } = await searchParams
  const vista: VistaDaTriagem = (Array.isArray(ver) ? ver[0] : ver) === 'descartadas' ? 'descartadas' : 'fila'
  const cabecalho = (
    <PageHeader
      title={TITULO_DA_TRIAGEM}
      description="As fotos e os vídeos que chegaram pelo WhatsApp ficam guardados no Google Drive. Aqui você olha cada um e decide: vai para o acervo ou é descartado."
      breadcrumbs={CAMINHO}
    />
  )

  const fila = await filaDaTriagem(createAdminClient(), context.workspace.id, { descartadas: vista === 'descartadas', pagina })
  if (!fila.pronta) {
    return (
      <div>
        {cabecalho}
        <Card className="flex items-start gap-3 p-6">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning-foreground" aria-hidden />
          {fila.motivo === 'migracao' ? (
            <div>
              <p className="font-medium">{TRIAGEM_SEM_BANCO}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Falta aplicar a migração da triagem (20261214140000_cvrj_acervo_coleta_triagem, em supabase/migrations). Até lá, o que chega pelo WhatsApp continua sendo guardado no Google Drive, e nada se perde.
              </p>
            </div>
          ) : (
            <div>
              <p className="font-medium">Não foi possível ler a fila da triagem agora</p>
              <p className="mt-1 text-sm text-muted-foreground">Tente de novo em instantes.</p>
            </div>
          )}
        </Card>
      </div>
    )
  }

  // Quem descartou, pelo cliente da pessoa (o RLS de profiles mostra quem divide o espaço).
  const nomes = vista === 'descartadas' ? await nomesDasPessoas(await createClient(), fila.entradas.map((e) => e.triado_por)) : new Map<string, string>()
  const entradas = fila.entradas.map((e) => entradaNaTela(e, vista === 'descartadas' ? { em: e.triado_em, por: e.triado_por ? nomes.get(e.triado_por) ?? null : null } : undefined))

  let configurado = false
  try {
    configurado = Boolean(bucketDoAcervo())
  } catch (causa) {
    console.error('[triagem] configuração do R2:', causa instanceof Error ? causa.message : causa)
  }

  return (
    <div>
      {cabecalho}
      {/*
        A chave recomeça as marcações quando a pessoa muda de página ou de aba. É a página PEDIDA no endereço,
        e não a que o servidor entregou: quando a última página esvazia (tudo foi mandado ou descartado), o
        servidor recua para a anterior, e com a chave igual a tela não recomeça — o aviso do que acabou de ser
        feito continua nela.
      */}
      <TriagemDaColeta
        key={`${vista}-${String((Array.isArray(pagina) ? pagina[0] : pagina) ?? '')}`}
        entradas={entradas}
        vista={vista}
        pagina={fila.pagina}
        paginas={fila.paginas}
        aguardando={fila.aguardando}
        descartadas={fila.descartadas}
        configurado={configurado}
      />
    </div>
  )
}
