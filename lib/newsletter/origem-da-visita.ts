/**
 * De onde veio a visita de quem se inscreve na newsletter (30/11/2026).
 *
 * Em 30/11/2026 a tela da Newsletter mostrava 9 inscrições no dia e o Google Ads, 1 conversão. Conferido à mão pelo
 * GA4, uma a uma: a única vinda de anúncio tinha sido contada; as outras chegaram pela busca orgânica, pelo ChatGPT ou
 * de quem não aceitou a medição. Para essa conta sair da própria inscrição, as caixas mandam junto a origem da visita,
 * e a tela compara "vindas de anúncio do Google" com o número do Google Ads.
 *
 * LGPD. A caixa só manda a origem com "sim" para estatística no aviso de cookies (`window.cvrjMedicao.ler()`), a
 * mesma regra do chat e do cadastro de voluntário do site. Sem o "sim", manda só `medicao: false`. A rota confere de
 * novo: origem que chegue sem `medicao: true` é descartada (e o banco recusa, newsletter_inscritos_visita_com_medicao).
 * Fica a campanha (utm_source, utm_medium, utm_campaign, utm_content) e se a chegada foi por clique num anúncio; o
 * identificador do clique (gclid, gbraid, wbraid, fbclid) nem sai do navegador: a caixa manda só "google" ou "meta".
 *
 * Módulo puro, conferido em scripts/conferir-newsletter-origem.ts.
 */

export type Anuncio = 'google' | 'meta'

/** As colunas de newsletter_inscritos (migração 20261130204000), prontas para gravar. */
export type OrigemDaVisita = {
  /** true: tinha "sim" para estatística. false: não tinha (recusou ou não escolheu). null: a caixa não informou. */
  medicao_aceita: boolean | null
  visita_fonte: string | null
  visita_meio: string | null
  visita_campanha: string | null
  visita_conteudo: string | null
  visita_anuncio: Anuncio | null
}

/** O mesmo limite da trava newsletter_inscritos_visita_tamanho. */
export const TAMANHO_MAXIMO = 160

const SEM_ORIGEM = {
  visita_fonte: null, visita_meio: null, visita_campanha: null, visita_conteudo: null, visita_anuncio: null,
} as const

// utm_medium de mídia paga, do jeito que as campanhas da filial e as plataformas costumam escrever.
const MEIOS_PAGOS = new Set(['cpc', 'ppc', 'cpm', 'paid', 'paidsearch', 'paid_search', 'paid-search', 'paidsocial', 'paid_social', 'paid-social', 'ads', 'ad'])
const FONTES_DO_GOOGLE = new Set(['google', 'adwords', 'googleads', 'google_ads', 'google-ads'])
const FONTES_DA_META = new Set(['facebook', 'fb', 'instagram', 'ig', 'meta'])

/** Texto curto e limpo, ou null: sem caracteres de controle, espaços juntados, no máximo TAMANHO_MAXIMO. */
export function textoDaVisita(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const limpo = valor.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TAMANHO_MAXIMO).trim()
  return limpo || null
}

/** O "sim" para estatística, do jeito que chega por JSON (true/false) ou como texto. Outro valor: não informado. */
export function lerMedicao(valor: unknown): boolean | null {
  if (valor === true || valor === 'true' || valor === '1' || valor === 'on') return true
  if (valor === false || valor === 'false' || valor === '0') return false
  return null
}

/**
 * Se a visita veio de clique num anúncio, e de quem.
 *
 * Primeiro o que a caixa viu no endereço (gclid/gbraid/wbraid = google, fbclid = meta, mandado só como o nome);
 * sem isso, a utm de mídia paga (utm_medium cpc e afins, com utm_source do Google ou da Meta). Instagram sem meio
 * pago ("ig / social") é publicação, não anúncio.
 */
export function anuncioDaVisita(clique: string | null, fonte: string | null, meio: string | null): Anuncio | null {
  if (clique === 'google' || clique === 'meta') return clique
  if (!meio || !MEIOS_PAGOS.has(meio) || !fonte) return null
  if (FONTES_DO_GOOGLE.has(fonte)) return 'google'
  if (FONTES_DA_META.has(fonte)) return 'meta'
  return null
}

/** Lê `medicao` e `visita` do pedido e devolve as colunas a gravar. Origem sem medição aceita é descartada. */
export function origemDaVisita(medicao: unknown, visita: unknown): OrigemDaVisita {
  const aceita = lerMedicao(medicao)
  if (aceita !== true) return { medicao_aceita: aceita, ...SEM_ORIGEM }
  const v = visita && typeof visita === 'object' && !Array.isArray(visita) ? (visita as Record<string, unknown>) : {}
  const fonte = textoDaVisita(v.utm_source)?.toLowerCase() ?? null
  const meio = textoDaVisita(v.utm_medium)?.toLowerCase() ?? null
  return {
    medicao_aceita: true,
    visita_fonte: fonte,
    visita_meio: meio,
    visita_campanha: textoDaVisita(v.utm_campaign),
    visita_conteudo: textoDaVisita(v.utm_content),
    visita_anuncio: anuncioDaVisita(textoDaVisita(v.clique)?.toLowerCase() ?? null, fonte, meio),
  }
}

/**
 * A função que as caixas levam para o navegador (caixa de material e de notícias das matérias, modelo da home). O
 * site institucional tem uma cópia igual, texto por texto, na caixa dos guias (`scripts/gerar_institucional.py`) e na
 * home (`site/index.html`): mudou aqui, muda lá.
 *
 * Devolve `{}` se a página não tem o aviso de cookies (não dá para saber), `{ medicao: false }` sem o "sim" para
 * estatística e, com ele, `{ medicao: true, visita: {...} }`. Lê o endereço e, se houver, a origem que o checkout
 * guardou na sessão (`mcp_origem`, categoria Estatística na Política de Cookies). Não grava nada no navegador.
 * Escrita sem barra invertida, para caber igual num texto do TypeScript e num do Python.
 */
export const FUNCAO_ORIGEM_DA_VISITA = `function origemDaVisita(){
          var m=window.cvrjMedicao,c=null;if(!m||typeof m.ler!=='function')return{};
          try{c=m.ler()}catch(e){c=null}
          if(!c||!c.estatistica)return{medicao:false};
          var q=null,s={};try{q=new URLSearchParams(location.search)}catch(e){q=null}
          try{s=JSON.parse(sessionStorage.getItem('mcp_origem')||'{}')||{}}catch(e){s={}}
          function v(k){var x=(q&&q.get(k))||(typeof s[k]==='string'?s[k]:'');return String(x||'').slice(0,160)}
          return{medicao:true,visita:{utm_source:v('utm_source'),utm_medium:v('utm_medium'),utm_campaign:v('utm_campaign'),utm_content:v('utm_content'),clique:(v('gclid')||v('gbraid')||v('wbraid'))?'google':(v('fbclid')?'meta':'')}}
        }`
