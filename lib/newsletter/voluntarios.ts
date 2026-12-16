import type { SupabaseClient } from '@supabase/supabase-js'
import { todasAsLinhas } from '@/lib/supabase/paginar'

/**
 * Voluntários ficam fora de toda a newsletter (16/12/2026).
 *
 * Primeiro saíram da venda (a sequência de boas-vindas, a esteira e o disparo do WhatsApp levam a doação e a curso
 * pago). No mesmo dia, para economizar, saíram de tudo: não recebem as boas-vindas, a sequência nem as edições, e
 * ficarão fora do disparo do WhatsApp. O voluntariado vai ter um fluxo próprio, ainda a desenhar. A inscrição e o
 * aceite continuam gravados: é a base desse fluxo. Só o material pedido numa matéria ainda chega, porque foi pedido.
 *
 * Voluntário é quem:
 *  1. entrou na lista pelo cadastro de voluntário do site (origem 'voluntariado'); ou
 *  2. está no cadastro de Voluntários do Palácio (tabela participantes), em qualquer situação, com o mesmo e-mail ou
 *     o mesmo celular. Em 16/12/2026, 12 dos 78 voluntários da lista tinham entrado por uma matéria e se cadastrado
 *     como voluntário depois: pela origem, só os outros 66 apareciam.
 *
 * O celular se compara pelo DDD + número (11 dígitos): a lista grava 55 + DDD + número, e o cadastro de voluntários
 * guarda o telefone como a pessoa digitou. Fixo não conta: o WhatsApp da lista é sempre celular.
 *
 * As regras são puras; a leitura do banco (carregarVoluntarios) recebe o cliente pronto. Conferido em
 * scripts/conferir-newsletter-voluntarios.ts.
 */

export type Voluntarios = { emails: Set<string>; celulares: Set<string> }

/** O e-mail como se compara: sem espaço nas pontas e em minúsculas. Vazio ou sem @ não serve. */
function chaveDoEmail(email: string | null | undefined): string | null {
  const e = String(email ?? '').trim().toLowerCase()
  return e.includes('@') ? e : null
}

/** O celular como se compara: DDD + 9 + 8 dígitos, sem o 55 (ou o 0) da frente. Fixo, curto ou torto devolve null. */
export function chaveDoCelular(numero: string | null | undefined): string | null {
  let d = String(numero ?? '').replace(/\D/g, '')
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2)
  else if (d.length === 12 && d.startsWith('0')) d = d.slice(1)
  return /^[1-9][1-9]9\d{8}$/.test(d) ? d : null
}

/** Monta a lista de comparação a partir das linhas do cadastro de voluntários. */
export function listaDeVoluntarios(cadastro: { email: string | null; telefone: string | null }[]): Voluntarios {
  const emails = new Set<string>()
  const celulares = new Set<string>()
  for (const p of cadastro) {
    const e = chaveDoEmail(p.email)
    if (e) emails.add(e)
    const c = chaveDoCelular(p.telefone)
    if (c) celulares.add(c)
  }
  return { emails, celulares }
}

/** Se o inscrito da newsletter é voluntário, e por isso fica fora da venda. */
export function ehVoluntario(
  inscrito: { origem?: string | null; email?: string | null; whatsapp?: string | null },
  voluntarios: Voluntarios,
): boolean {
  if (inscrito.origem === 'voluntariado') return true
  const e = chaveDoEmail(inscrito.email)
  if (e && voluntarios.emails.has(e)) return true
  const c = chaveDoCelular(inscrito.whatsapp)
  return Boolean(c && voluntarios.celulares.has(c))
}

/**
 * Lê o e-mail e o telefone do cadastro de voluntários de um espaço, inteiro (todasAsLinhas: a API devolve mil linhas
 * por pedido, ARQUITETURA §10.8). Cadastro com os dados apagados (LGPD) fica de fora: não tem mais com o que comparar.
 * Devolve null se a leitura falhar: quem chama não envia nada de venda nessa rodada, em vez de arriscar mandar para
 * um voluntário.
 */
export async function carregarVoluntarios(admin: SupabaseClient, workspaceId: string): Promise<Voluntarios | null> {
  const { data, error } = await todasAsLinhas<{ email: string | null; telefone: string | null }>((de, ate) =>
    admin.from('participantes').select('email, telefone')
      .eq('workspace_id', workspaceId).is('anonimizado_em', null)
      .order('id').range(de, ate))
  if (error) {
    console.error('[newsletter] falha ao ler o cadastro de voluntários:', error.message)
    return null
  }
  return listaDeVoluntarios(data)
}
