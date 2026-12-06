import 'server-only'

import { createHash, randomBytes } from 'node:crypto'
import type { createAdminClient } from '@/lib/supabase/admin'
import { DOMINIO_DO_PALACIO } from '@/lib/dominio'
import { localizar } from '@/lib/apis-publicas/servidor'
import type { OrigemDaVisita } from '@/lib/newsletter/origem-da-visita'
import { configDaCampanha, perfilConectado } from '@/lib/whatsapp/servidor'
import {
  chaveDeBytes, codigoDeBytes, ehSituacaoDoEstabelecimento, enderecoEmLinha, linkDoWhatsapp, pontoValido,
  type Adesao, type CanalDaAdesao, type EstabelecimentoNoBanco,
} from './estabelecimentos'
import type { SlugDaCampanha } from './regras'

type Cliente = ReturnType<typeof createAdminClient>
type Linha = Record<string, unknown>
const cadeia = (v: unknown) => (typeof v === 'string' ? v : '')
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export const estabelecimentoDaLinha = (l: Linha): EstabelecimentoNoBanco | null => (ehSituacaoDoEstabelecimento(l.situacao) ? {
  id: l.id as string, codigo: cadeia(l.codigo), nome: cadeia(l.nome), cnpj: cadeia(l.cnpj), responsavel: cadeia(l.responsavel), email: (l.email as string | null) ?? null,
  telefone: cadeia(l.telefone), endereco: cadeia(l.endereco), bairro: cadeia(l.bairro), cidade: cadeia(l.cidade), uf: cadeia(l.uf), cep: (l.cep as string | null) ?? null,
  no_mapa: l.no_mapa === true, lat: numero(l.lat), lng: numero(l.lng), situacao: l.situacao, acessos: Number(l.acessos) || 0, criadoEm: cadeia(l.created_at),
  canal: l.canal === 'whatsapp' ? 'whatsapp' : 'site', whatsapp: (l.whatsapp as string | null) ?? null,
  confirmadoEm: (l.confirmado_em as string | null) ?? null, confirmadoPor: (l.confirmado_por as string | null) ?? null, ativadoEm: (l.ativado_em as string | null) ?? null,
  contatoParadoEm: (l.contato_parado_em as string | null) ?? null, renovadoEm: (l.renovado_em as string | null) ?? null,
  renovacaoVencidaEm: (l.renovacao_vencida_em as string | null) ?? null, indicadoPor: (l.indicado_por as string | null) ?? null,
  visita: {
    medicao: typeof l.medicao_aceita === 'boolean' ? l.medicao_aceita : null, fonte: (l.visita_fonte as string | null) ?? null, meio: (l.visita_meio as string | null) ?? null,
    campanha: (l.visita_campanha as string | null) ?? null, anuncio: l.visita_anuncio === 'google' || l.visita_anuncio === 'meta' ? l.visita_anuncio : null,
  },
} : null)

/** Tudo menos os resumos das chaves de confirmação e o token dos links das mensagens, que não saem do banco. */
const COLUNAS = 'id,codigo,nome,cnpj,responsavel,email,telefone,endereco,bairro,cidade,uf,cep,no_mapa,lat,lng,situacao,acessos,created_at,canal,whatsapp,confirmado_em,confirmado_por,ativado_em,medicao_aceita,visita_fonte,visita_meio,visita_campanha,visita_anuncio,contato_parado_em,renovado_em,renovacao_vencida_em,indicado_por'

const PAGINA = 1000

/**
 * Todos os estabelecimentos da campanha, do mais novo ao mais antigo. Lê em
 * páginas de mil (o teto do PostgREST, ARQUITETURA §10.8): a campanha é
 * estadual e pode passar disso.
 */
export async function lerEstabelecimentos(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha): Promise<EstabelecimentoNoBanco[]> {
  const todos: EstabelecimentoNoBanco[] = []
  for (let de = 0; de < 20 * PAGINA; de += PAGINA) {
    const { data, error } = await cliente.from('captacao_estabelecimentos').select(COLUNAS).eq('workspace_id', workspaceId).eq('campanha', slug)
      .order('created_at', { ascending: false }).order('id').range(de, de + PAGINA - 1)
    if (error) throw new Error(`Não foi possível ler os estabelecimentos: ${error.message}`)
    const linhas = (data ?? []) as Linha[]
    for (const l of linhas) { const e = estabelecimentoDaLinha(l); if (e) todos.push(e) }
    if (linhas.length < PAGINA) break
  }
  return todos
}

// ---------------------------------------------------------------- cadastro e confirmação (rota do site e bot do WhatsApp)

/** O que fica no banco no lugar da chave de confirmação. */
export const resumoDaChave = (chave: string) => createHash('sha256').update(`captacao-confirmacao:${chave}`).digest('hex')

export const urlDeConfirmacao = (chaveDoEmail: string) => `https://${DOMINIO_DO_PALACIO}/api/publico/campanha/confirmar/${chaveDoEmail}`

/**
 * O link que abre o WhatsApp da campanha (o número só dela, nunca o do Palácio) com a mensagem pronta. null sem o
 * número da campanha configurado ou conectado: a página e a resposta do cadastro saem sem o botão do WhatsApp.
 */
export async function linkParaOWhatsapp(workspaceId: string, texto: string): Promise<string | null> {
  try {
    const config = await configDaCampanha(workspaceId)
    if (!config) return null
    const { numero } = await perfilConectado(config)
    return numero ? linkDoWhatsapp(numero, texto) : null
  } catch (causa) {
    console.warn('[captacao] WhatsApp da campanha indisponível:', causa instanceof Error ? causa.message : causa)
    return null
  }
}

export async function campanhaEncerrada(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha): Promise<boolean> {
  const { data } = await cliente.from('captacao_campanhas').select('encerrada_em').eq('workspace_id', workspaceId).eq('slug', slug).maybeSingle()
  return Boolean(data?.encerrada_em)
}

export type CadastroQueJaExiste = { codigo: string; nome: string; situacao: string; confirmadoEm: string | null; ativadoEm: string | null }

export async function cadastroDoCnpj(cliente: Cliente, workspaceId: string, slug: SlugDaCampanha, cnpj: string): Promise<CadastroQueJaExiste | null> {
  const { data } = await cliente.from('captacao_estabelecimentos').select('codigo,nome,situacao,confirmado_em,ativado_em')
    .eq('workspace_id', workspaceId).eq('campanha', slug).eq('cnpj', cnpj).maybeSingle()
  return data ? { codigo: data.codigo as string, nome: data.nome as string, situacao: data.situacao as string, confirmadoEm: (data.confirmado_em as string | null) ?? null, ativadoEm: (data.ativado_em as string | null) ?? null } : null
}

export type NovoCadastro = {
  workspaceId: string; campanha: SlugDaCampanha; dados: Adesao; canal: CanalDaAdesao; consentimento: string
  ip?: string | null; whatsapp?: string | null; origem?: OrigemDaVisita | null
  /** O código de quem indicou (link "Indique o vizinho"). */
  indicadoPor?: string | null
  /** Pelo WhatsApp o cadastro já nasce confirmado: quem escreveu é o dono do número. */
  confirmadoPor?: 'whatsapp' | null
}
export type CadastroCriado =
  | { ok: true; codigo: string; chaveDoEmail: string; chaveDoWhatsapp: string; comPonto: boolean }
  | { ok: false; jaExiste: CadastroQueJaExiste }
  | { ok: false; erro: string }

/**
 * Grava o estabelecimento: localiza o endereço (Nominatim; se não achar, fica
 * sem ponto e a equipe corrige na tela), sorteia o código do QR e as duas
 * chaves de confirmação. O CNPJ é único por campanha: se já existe, devolve o
 * cadastro que existe e nada muda nele.
 */
export async function criarEstabelecimento(cliente: Cliente, n: NovoCadastro): Promise<CadastroCriado> {
  const antes = await cadastroDoCnpj(cliente, n.workspaceId, n.campanha, n.dados.cnpj)
  if (antes) return { ok: false, jaExiste: antes }

  let lat: number | null = null
  let lng: number | null = null
  try {
    const ponto = await localizar(`${enderecoEmLinha(n.dados)}, Brasil`)
    if (ponto && pontoValido(ponto.lat, ponto.lng)) { lat = ponto.lat; lng = ponto.lng }
  } catch (causa) {
    console.warn('[captacao] endereço não localizado:', causa instanceof Error ? causa.message : causa)
  }

  const chaveDoEmail = randomBytes(16).toString('hex')
  const chaveDoWhatsapp = chaveDeBytes(randomBytes(32))
  if (!chaveDoWhatsapp) return { ok: false, erro: 'sorteio da chave falhou' }
  const agora = new Date().toISOString()
  // O código é sorteado; a colisão (rara) tenta de novo com outro.
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const codigo = codigoDeBytes(randomBytes(24))
    if (!codigo) continue
    // O código da casa não pode ser o de um QR único (a leitura procura primeiro entre eles).
    const { data: deUmQr } = await cliente.from('captacao_qrs').select('id').eq('codigo', codigo).maybeSingle()
    if (deUmQr) continue
    const { error } = await cliente.from('captacao_estabelecimentos').insert({
      workspace_id: n.workspaceId, campanha: n.campanha, codigo, ...n.dados, lat, lng, consentimento: n.consentimento, ip: n.ip ?? null,
      canal: n.canal, whatsapp: n.whatsapp ?? null, chave_email: resumoDaChave(chaveDoEmail), chave_whatsapp: resumoDaChave(chaveDoWhatsapp),
      ...(n.confirmadoPor ? { confirmado_em: agora, confirmado_por: n.confirmadoPor } : {}),
      ...(n.origem ?? {}),
      ...(n.indicadoPor ? { indicado_por: n.indicadoPor } : {}),
    })
    if (!error) return { ok: true, codigo, chaveDoEmail, chaveDoWhatsapp, comPonto: lat !== null }
    if (error.code === '23505') {
      // Ou o código colidiu, ou o mesmo CNPJ chegou duas vezes ao mesmo tempo.
      const agoraExiste = await cadastroDoCnpj(cliente, n.workspaceId, n.campanha, n.dados.cnpj)
      if (agoraExiste) return { ok: false, jaExiste: agoraExiste }
      continue
    }
    return { ok: false, erro: error.message }
  }
  return { ok: false, erro: 'código do QR não sorteado' }
}

export type Confirmado = { codigo: string; nome: string; ativado: boolean }

/**
 * Confirma o cadastro pela chave (a do e-mail ou a da mensagem do WhatsApp).
 * Quem já está confirmado continua como está, e a resposta é a mesma: o link
 * do e-mail pode ser aberto duas vezes. Cadastro oculto pela equipe não confirma.
 */
export async function confirmarCadastro(cliente: Cliente, p: { por: 'email'; chave: string } | { por: 'whatsapp'; chave: string; numero: string; workspaceId: string }): Promise<Confirmado | null> {
  const coluna = p.por === 'email' ? 'chave_email' : 'chave_whatsapp'
  let busca = cliente.from('captacao_estabelecimentos').select('id,codigo,nome,situacao,confirmado_em,ativado_em,whatsapp').eq(coluna, resumoDaChave(p.chave))
  if (p.por === 'whatsapp') busca = busca.eq('workspace_id', p.workspaceId)
  const { data, error } = await busca.maybeSingle()
  if (error) throw new Error(error.message)
  if (!data || data.situacao !== 'ativo') return null
  if (!data.confirmado_em) {
    const { error: falha } = await cliente.from('captacao_estabelecimentos')
      .update({ confirmado_em: new Date().toISOString(), confirmado_por: p.por, ...(p.por === 'whatsapp' && !data.whatsapp ? { whatsapp: p.numero } : {}) })
      .eq('id', data.id as string).is('confirmado_em', null)
    if (falha) throw new Error(falha.message)
  }
  return { codigo: data.codigo as string, nome: data.nome as string, ativado: Boolean(data.ativado_em) }
}
