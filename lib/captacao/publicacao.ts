import 'server-only'
import { MENSAGEM_DE_CADASTRO } from './estabelecimentos'
import { linkParaOWhatsapp } from './estabelecimentos-servidor'

import type { Client } from 'basic-ftp'
import { createAdminClient } from '@/lib/supabase/admin'
import { enviarArquivoDaCampanha, enviarPastaFixaNaRaiz, removerLogoDaCampanha, withFtp } from '@/lib/publicacao/ftp'
import { descobrirRaizDoSite } from '@/lib/site/vitrine'
import { prepararChatDoSite } from '@/lib/site/chat-do-site'
import { DOMINIO_DO_PALACIO } from '@/lib/dominio'
import { CAMINHO_DA_CAMPANHA, htaccessDaCampanha, paginaDaCampanha, type DadosDaCampanha } from './pagina'
import {
  apoiadoresDaPagina, ehCategoriaDeAplicacao, ehSituacaoDaEtapa, ehSituacaoDoApoio, ehTipoDeResultado, lerCotasDoBanco, resumir,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Configuracao, type EtapaNoBanco, type ResultadoNoBanco, type SlugDaCampanha,
} from './regras'

/**
 * A ponte entre o banco e a página da campanha no site (ARQUITETURA §7.41).
 * Quem chama já conferiu a permissão; aqui a leitura é com a chave de serviço.
 */

type Admin = ReturnType<typeof createAdminClient>
type Linha = Record<string, unknown>

const valor = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v).toFixed(2))
const cadeia = (v: unknown) => (typeof v === 'string' ? v : '')

export const CONFIGURACAO_VAZIA: Configuracao = {
  meta_valor: null, meta_cartazes: null, meta_estabelecimentos: null, meta_pessoas: null,
  cotas: [], mostrar_valores: true, encerrada_em: null, fechamento: null, relatorio_url: null,
}

export function configuracaoDaLinha(l: Linha | null): Configuracao {
  if (!l) return CONFIGURACAO_VAZIA
  const inteiroOuNulo = (v: unknown) => (typeof v === 'number' ? v : null)
  return {
    meta_valor: valor(l.meta_valor), meta_cartazes: inteiroOuNulo(l.meta_cartazes), meta_estabelecimentos: inteiroOuNulo(l.meta_estabelecimentos),
    meta_pessoas: inteiroOuNulo(l.meta_pessoas), cotas: lerCotasDoBanco(l.cotas), mostrar_valores: l.mostrar_valores !== false,
    encerrada_em: (l.encerrada_em as string | null) ?? null, fechamento: (l.fechamento as string | null) ?? null, relatorio_url: (l.relatorio_url as string | null) ?? null,
  }
}

export const apoiadorDaLinha = (l: Linha): ApoiadorNoBanco | null => (ehSituacaoDoApoio(l.situacao) ? {
  id: l.id as string, nome: cadeia(l.nome), cnpj: (l.cnpj as string | null) ?? null, cota: cadeia(l.cota), valor: valor(l.valor), apoio_em: cadeia(l.apoio_em),
  site: (l.site as string | null) ?? null, logo_arquivo: (l.logo_arquivo as string | null) ?? null, situacao: l.situacao, publico: l.publico === true,
  desde: (l.desde as string | null) ?? null, observacao: cadeia(l.observacao),
} : null)

export const resultadoDaLinha = (l: Linha): ResultadoNoBanco | null => (ehTipoDeResultado(l.tipo) ? {
  id: l.id as string, data: cadeia(l.data), tipo: l.tipo, titulo: cadeia(l.titulo), local: cadeia(l.local),
  cartazes: Number(l.cartazes) || 0, estabelecimentos: Number(l.estabelecimentos) || 0, pessoas: Number(l.pessoas) || 0, link: (l.link as string | null) ?? null,
} : null)

export const etapaDaLinha = (l: Linha): EtapaNoBanco | null => (ehSituacaoDaEtapa(l.situacao) ? {
  id: l.id as string, mes: cadeia(l.mes), titulo: cadeia(l.titulo), descricao: cadeia(l.descricao), situacao: l.situacao,
} : null)

export const aplicacaoDaLinha = (l: Linha): AplicacaoNoBanco | null => (ehCategoriaDeAplicacao(l.categoria) ? {
  id: l.id as string, data: cadeia(l.data), categoria: l.categoria, descricao: cadeia(l.descricao), valor: valor(l.valor) ?? '0.00',
} : null)

export type TudoDaCampanha = {
  linha: Linha | null
  config: Configuracao
  apoiadores: ApoiadorNoBanco[]
  resultados: ResultadoNoBanco[]
  etapas: EtapaNoBanco[]
  aplicacoes: AplicacaoNoBanco[]
}

/**
 * Tudo o que a campanha tem no banco. As listas são pequenas (dezenas, no
 * máximo centenas de linhas), mas o teto de mil linhas do PostgREST é dito às
 * claras: campanha que passar disso precisa de paginação aqui (ARQUITETURA §10.8).
 */
export async function lerCampanha(cliente: Admin, workspaceId: string, slug: SlugDaCampanha): Promise<TudoDaCampanha> {
  const da = (tabela: string) => cliente.from(tabela).select('*').eq('workspace_id', workspaceId).eq('campanha', slug).limit(1000)
  const [campanha, apoiadores, resultados, etapas, aplicacoes] = await Promise.all([
    cliente.from('captacao_campanhas').select('*').eq('workspace_id', workspaceId).eq('slug', slug).maybeSingle(),
    da('captacao_apoiadores').order('nome'),
    da('captacao_resultados').order('data', { ascending: false }).order('created_at', { ascending: false }),
    da('captacao_etapas').order('mes').order('created_at'),
    da('captacao_aplicacoes').order('data', { ascending: false }).order('created_at', { ascending: false }),
  ])
  const falha = campanha.error ?? apoiadores.error ?? resultados.error ?? etapas.error ?? aplicacoes.error
  if (falha) throw new Error(`Não foi possível ler a campanha: ${falha.message}`)
  const limpar = <T,>(linhas: unknown[] | null, de: (l: Linha) => T | null) => ((linhas ?? []) as Linha[]).map(de).filter((x): x is T => x !== null)
  return {
    linha: (campanha.data as Linha | null) ?? null,
    config: configuracaoDaLinha(campanha.data as Linha | null),
    apoiadores: limpar(apoiadores.data, apoiadorDaLinha),
    resultados: limpar(resultados.data, resultadoDaLinha),
    etapas: limpar(etapas.data, etapaDaLinha),
    aplicacoes: limpar(aplicacoes.data, aplicacaoDaLinha),
  }
}

/** O endereço da rota pública do pedido de proposta, no domínio do Palácio. */
export const urlDaRotaDeProposta = () => `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/proposta`

/**
 * `urlDoWhatsapp`: o link "Prefiro cadastrar pelo WhatsApp" (linkParaOWhatsapp com MENSAGEM_DE_CADASTRO); null tira o botão.
 */
export function dadosDaPagina(t: TudoDaCampanha, urlDoWhatsapp: string | null = null): DadosDaCampanha {
  return {
    config: t.config,
    apoiadores: apoiadoresDaPagina(t.apoiadores, t.config.cotas),
    entregas: t.resultados,
    etapas: t.etapas,
    aplicacoes: t.aplicacoes,
    resumo: resumir(t),
    urlDaRota: urlDaRotaDeProposta(),
    urlDasMiniaturas: `https://${DOMINIO_DO_PALACIO}/images/desengasgo`,
    participacao: {
      urlDaAdesao: `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/adesao`,
      urlDoMapa: `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/mapa`,
      urlDaNewsletter: `https://${DOMINIO_DO_PALACIO}/api/newsletter/inscrever`,
      urlDoCnpj: `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/cnpj`,
      urlDoWhatsapp,
    },
  }
}

async function raizDoSite(client: Client, config: Parameters<typeof descobrirRaizDoSite>[1]): Promise<string> {
  const raiz = await descobrirRaizDoSite(client, config)
  if (!raiz) throw new Error('Não achei a pasta do site no FTP (confira em /api/admin/ftp-check).')
  return raiz
}

/**
 * Regera a página da campanha no site com o que está no banco agora e marca a
 * hora. `logo`, quando vem, sobe na mesma sessão de FTP, ANTES da página: a
 * página nunca aponta para um arquivo que ainda não chegou. `logoAntigo` sai
 * depois dela, pelo mesmo motivo ao contrário.
 */
export async function publicarCampanha(workspaceId: string, slug: SlugDaCampanha, arquivos?: { logo?: { nome: string; bytes: Buffer }; logoAntigo?: string | null }): Promise<void> {
  const admin = createAdminClient()
  const tudo = await lerCampanha(admin, workspaceId, slug)
  await prepararChatDoSite()
  const html = paginaDaCampanha(dadosDaPagina(tudo, await linkParaOWhatsapp(workspaceId, MENSAGEM_DE_CADASTRO)))
  await withFtp(async (client, config) => {
    const raiz = await raizDoSite(client, config)
    if (arquivos?.logo) await enviarArquivoDaCampanha(client, raiz, slug, `apoiadores/${arquivos.logo.nome}`, arquivos.logo.bytes)
    await enviarArquivoDaCampanha(client, raiz, slug, '.htaccess', htaccessDaCampanha(DOMINIO_DO_PALACIO))
    await enviarPastaFixaNaRaiz(client, raiz, slug, html)
    if (arquivos?.logoAntigo && arquivos.logoAntigo !== arquivos.logo?.nome) await removerLogoDaCampanha(client, raiz, slug, arquivos.logoAntigo)
  })
  const agora = new Date().toISOString()
  const { error } = await admin.from('captacao_campanhas').upsert(
    { workspace_id: workspaceId, slug, atualizada_no_site_em: agora, ...(tudo.linha?.publicada_em ? {} : { publicada_em: agora }) },
    { onConflict: 'workspace_id,slug' },
  )
  if (error) console.error('[captacao] a página subiu, mas a hora da publicação não foi gravada:', error.message)
}

/**
 * A página só é regerada sozinha depois da primeira publicação: antes disso a
 * equipe monta a campanha sem nada ir ao ar. Devolve false quando não publicou.
 */
export async function atualizarSeNoAr(workspaceId: string, slug: SlugDaCampanha, arquivos?: Parameters<typeof publicarCampanha>[2]): Promise<boolean> {
  const admin = createAdminClient()
  const { data } = await admin.from('captacao_campanhas').select('publicada_em').eq('workspace_id', workspaceId).eq('slug', slug).maybeSingle()
  if (!data?.publicada_em) {
    // Sem página no ar, o logo novo ainda precisa chegar ao site: a ficha já guarda o nome dele.
    if (arquivos?.logo || arquivos?.logoAntigo) {
      await withFtp(async (client, config) => {
        const raiz = await raizDoSite(client, config)
        if (arquivos.logo) await enviarArquivoDaCampanha(client, raiz, slug, `apoiadores/${arquivos.logo.nome}`, arquivos.logo.bytes)
        if (arquivos.logoAntigo && arquivos.logoAntigo !== arquivos.logo?.nome) await removerLogoDaCampanha(client, raiz, slug, arquivos.logoAntigo)
      })
    }
    return false
  }
  await publicarCampanha(workspaceId, slug, arquivos)
  return true
}
