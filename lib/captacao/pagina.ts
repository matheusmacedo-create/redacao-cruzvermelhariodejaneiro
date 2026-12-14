/**
 * A página pública da Campanha do Desengasgo (/desengasgo/), gerada aqui e
 * enviada ao site por FTP (ARQUITETURA §7.41). É o centro da campanha: o
 * pedido de apoio às empresas e a prestação de contas no mesmo endereço, para
 * quem apoia ver o próprio nome ao lado do que foi entregue.
 *
 * O texto fixo (a lei, o que a campanha faz, as perguntas) mora neste arquivo;
 * o que muda com o tempo (apoiadores, entregas, cronograma, uso do dinheiro,
 * cotas, fechamento) vem do banco, lançado pela equipe em /captacao.
 *
 * Três regras de conteúdo que este arquivo guarda:
 *  - A Lei 15.556/2026 manda afixar o cartaz "na forma do disposto em
 *    regulamento", e o regulamento não saiu. Nenhum cartaz, nem o nosso, é
 *    chamado de "oficial" ou "conforme a lei".
 *  - A data em que a lei passa a valer (29/05/2027) é conta nossa a partir do
 *    art. 5º (180 dias da publicação, em 30/11/2026). A página diz "fim de maio
 *    de 2027" e mostra a conta.
 *  - Número só entra se alguém lançou a entrega. Sem entrega, a página diz que
 *    a campanha está começando; não há estimativa nem "até X pessoas".
 *
 * Módulo puro (sem banco, sem rede), conferido por
 * `npx tsx scripts/conferir-captacao.ts`.
 */

import { escapar, montarPaginaDoSite, noDaOrganizacao, noDoSite, NOME_DO_SITE } from '@/lib/site/esqueleto'
import { DADOS_DA_FILIAL } from '@/lib/site/juridico'
import { ENDERECO_DO_PALACIO } from '@/lib/dominio'
import { FUNCAO_ORIGEM_DA_VISITA } from '@/lib/newsletter/origem-da-visita'
import { ACEITE_UNICO_DA_ADESAO } from './estabelecimentos'
import { VITRINE_DOS_MODELOS } from './modelos'
import {
  ACEITE_DA_PROPOSTA, ROTULO_DA_APLICACAO, ROTULO_DA_ETAPA, ROTULO_DO_TIPO, CATEGORIAS_DE_APLICACAO, inteiro, percentual, reaisDeCentavos,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Configuracao, type EtapaNoBanco, type Resultado as Entrega, type Resumo,
} from './regras'

export const CAMINHO_DA_CAMPANHA = '/desengasgo/'
export const TITULO_DA_CAMPANHA = 'Campanha do Desengasgo'
const URL_DA_LEI = 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/L15556.htm'
const URL_DO_CARTAZ = '/rcp-e-manobra-de-heimlich/'

export type DadosDaCampanha = {
  config: Configuracao
  /** Já filtrados e ordenados por apoiadoresDaPagina(). */
  apoiadores: ApoiadorNoBanco[]
  /** Da mais recente para a mais antiga. */
  entregas: Entrega[]
  /** Em ordem de mês. */
  etapas: EtapaNoBanco[]
  aplicacoes: AplicacaoNoBanco[]
  resumo: Resumo
  /** Endereço completo da rota que recebe o pedido de proposta. */
  urlDaRota: string
  /**
   * A pasta das miniaturas dos cartazes, no Palácio (public/images/desengasgo). Com ela, a página ganha a vitrine
   * "Baixe o cartaz" e o cartaz no topo; sem ela, sai sem as duas.
   */
  urlDasMiniaturas?: string
  /**
   * As rotas do cadastro de estabelecimentos (adesão, pontos do mapa e a
   * inscrição na newsletter de quem marca as ofertas). Sem elas, a página sai
   * sem a seção do mapa.
   */
  participacao?: { urlDaAdesao: string; urlDoMapa: string; urlDaNewsletter: string; urlDoCnpj: string; /** O link que abre o WhatsApp da campanha (número só dela) com a mensagem de cadastro pronta; null sem esse número conectado. */ urlDoWhatsapp: string | null }
  agora?: Date
  indexar?: boolean
}

const FONTES: { nome: string; url: string }[] = [
  { nome: 'Lei nº 15.556, de 27 de novembro de 2026 (Presidência da República)', url: URL_DA_LEI },
  { nome: 'Ministério da Saúde: mais de 94% dos casos de asfixia por engasgo ocorrem em crianças menores de sete anos', url: 'https://www.gov.br/saude/pt-br/assuntos/noticias/2022/dezembro/mais-de-94-dos-casos-de-asfixia-por-engasgo-ocorrem-em-criancas-menores-de-sete-anos' },
  { nome: 'Ministério da Saúde: Protocolo de Suporte Básico de Vida do SAMU 192', url: 'https://www.gov.br/saude/pt-br/composicao/saes/samu-192/publicacoes/protocolo-de-suporte-basico-de-vida-1-2.pdf' },
  { nome: 'Federação Internacional da Cruz Vermelha e do Crescente Vermelho: diretrizes de primeiros socorros (2020, em inglês)', url: 'https://www.ifrc.org/sites/default/files/2022-02/EN_GFARC_GUIDELINES_2020.pdf' },
]

const dia = (iso: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(`${iso.slice(0, 10)}T12:00:00Z`))
const diaPorExtenso = (d: Date) => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(d)
const mesPorExtenso = (iso: string) => {
  const t = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 7)}-01T12:00:00Z`))
  return t.charAt(0).toUpperCase() + t.slice(1)
}
const plural = (n: number, um: string, varios: string) => `${inteiro(n)} ${n === 1 ? um : varios}`
/** Parágrafos a partir de texto digitado pela equipe (linha em branco separa). */
const paragrafos = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escapar(p).replace(/\n/g, '<br>')}</p>`).join('\n          ')

const CSS = `
.cd{color:var(--text)}
.cd a{color:var(--blue);text-decoration:underline;text-underline-offset:2px}
.cd a:focus-visible,.cd button:focus-visible,.cd input:focus-visible,.cd select:focus-visible,.cd textarea:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.cd-dentro{max-width:var(--max);margin:0 auto;padding:0 20px}
.cd-topo{background:linear-gradient(180deg,#fff 0%,var(--soft) 100%);border-bottom:1px solid var(--line)}
.cd-topo .cd-dentro{padding-top:44px;padding-bottom:40px}
.cd-olho{color:var(--red);font-size:13px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;margin:0 0 10px}
.cd h1{font-size:clamp(32px,6vw,52px);line-height:1.06;letter-spacing:-.8px;margin:0 0 16px;color:var(--ink);max-width:18ch;text-wrap:balance}
.cd-lead{font-size:clamp(18px,2.4vw,21px);line-height:1.55;max-width:60ch;margin:0 0 24px;color:#2d3748}
.cd-botoes{display:flex;flex-wrap:wrap;gap:12px;margin:0}
.cd .cd-botao{display:inline-flex;align-items:center;justify-content:center;min-height:52px;padding:0 26px;border-radius:999px;font-weight:800;font-size:17px;text-decoration:none;border:2px solid var(--red);cursor:pointer;font-family:inherit}
.cd .cd-botao-cheio{background:var(--red);color:#fff}
.cd .cd-botao-cheio:hover{background:var(--red-dark);border-color:var(--red-dark)}
.cd .cd-botao-vazado{background:#fff;color:var(--red)}
.cd-aviso{border:1px solid var(--line);border-left:5px solid var(--ink);border-radius:12px;background:#fff;padding:18px 20px;margin:0 0 28px;max-width:70ch}
.cd-aviso h2{font-size:20px;margin:0 0 6px;color:var(--ink)}
.cd-aviso p{margin:6px 0;font-size:16.5px;line-height:1.6}
.cd-atualizada{color:#4a5568;font-size:14.5px;margin:18px 0 0}
.cd-secao{padding:48px 0;border-bottom:1px solid var(--line)}
.cd-secao:last-of-type{border-bottom:0}
.cd-secao.cd-suave{background:var(--soft)}
.cd h2{font-size:clamp(25px,3.6vw,33px);line-height:1.15;letter-spacing:-.4px;margin:0 0 10px;color:var(--ink);scroll-margin-top:96px}
.cd-sub{font-size:17.5px;line-height:1.6;max-width:66ch;margin:0 0 24px;color:#2d3748}
.cd p,.cd li{font-size:17px;line-height:1.65}
.cd-numeros{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.cd-numeros li{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px}
.cd-numeros b{display:block;font-size:clamp(30px,4.4vw,40px);line-height:1.05;color:var(--ink);font-variant-numeric:tabular-nums;letter-spacing:-.5px}
.cd-numeros span{display:block;color:#4a5568;font-size:15.5px;line-height:1.35;margin-top:6px}
.cd-meta{margin-top:12px}
.cd-barra{height:8px;border-radius:999px;background:var(--line);overflow:hidden}
.cd-barra i{display:block;height:100%;background:var(--red);border-radius:999px}
.cd-meta small{display:block;color:#4a5568;font-size:13.5px;margin-top:5px}
.cd-vazio{border:1px dashed #cbd5e0;border-radius:14px;padding:22px;background:#fff;font-size:17px;color:#2d3748;max-width:70ch}
.cd-grade{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.cd-cartao{background:#fff;border:1px solid var(--line);border-radius:14px;padding:20px}
.cd-cartao h3{font-size:19px;line-height:1.25;margin:0 0 8px;color:var(--ink)}
.cd-cartao p{margin:0;font-size:16.5px}
.cd-cartao .cd-preco{font-size:24px;font-weight:800;color:var(--red);margin:0 0 8px;font-variant-numeric:tabular-nums}
.cd-lei{list-style:none;padding:0;margin:0;display:grid;gap:12px;max-width:74ch}
.cd-lei li{border-left:4px solid var(--red);background:#fff;border-radius:0 12px 12px 0;padding:14px 18px;border-top:1px solid var(--line);border-right:1px solid var(--line);border-bottom:1px solid var(--line)}
.cd-lei b{color:var(--ink)}
.cd-apoiadores{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.cd-apoiadores li{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:132px;gap:8px}
.cd-apoiadores img{max-height:64px;max-width:100%;width:auto;height:auto;object-fit:contain}
.cd-apoiadores .cd-nome{font-weight:800;font-size:17px;line-height:1.25;color:var(--ink)}
.cd-apoiadores .cd-como{font-size:14px;color:#4a5568;line-height:1.35}
.cd .cd-apoiadores a{color:inherit;text-decoration:none;display:contents}
.cd-cota{font-size:14px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#4a5568;margin:26px 0 10px}
.cd-cota:first-of-type{margin-top:0}
.cd-linha{list-style:none;padding:0;margin:0;max-width:74ch;border-left:3px solid var(--line)}
.cd-linha li{position:relative;padding:0 0 22px 22px}
.cd-linha li::before{content:'';position:absolute;left:-9.5px;top:5px;width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #a0aec0}
.cd-linha li.cd-feita::before{background:var(--ink);border-color:var(--ink)}
.cd-linha li.cd-agora::before{background:var(--red);border-color:var(--red)}
.cd-linha .cd-quando{display:block;font-size:14.5px;font-weight:800;color:#4a5568;letter-spacing:.04em;text-transform:uppercase}
.cd-linha h3{font-size:19px;margin:2px 0 4px;color:var(--ink)}
.cd-linha p{margin:0;font-size:16.5px}
.cd-selo{display:inline-block;font-size:13px;font-weight:800;border-radius:999px;padding:2px 10px;margin-left:8px;vertical-align:2px;border:1px solid var(--line);color:#2d3748;background:#fff;text-transform:none;letter-spacing:0}
.cd-agora .cd-selo{border-color:var(--red);color:var(--red)}
.cd-entregas{list-style:none;padding:0;margin:0;border:1px solid var(--line);border-radius:14px;background:#fff;max-width:80ch}
.cd-entregas li{padding:14px 18px;border-top:1px solid var(--line)}
.cd-entregas li:first-child{border-top:0}
.cd-entregas .cd-quando{font-size:14.5px;color:#4a5568;font-weight:700}
.cd-entregas .cd-titulo{display:block;font-weight:800;font-size:17px;color:var(--ink);margin:2px 0}
.cd-entregas .cd-conta{font-size:15.5px;color:#2d3748}
.cd-contas{list-style:none;padding:0;margin:0 0 22px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;max-width:80ch}
.cd-contas li{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px}
.cd-contas b{display:block;font-size:26px;line-height:1.1;color:var(--ink);font-variant-numeric:tabular-nums}
.cd-contas span{display:block;font-size:15px;color:#4a5568;margin-top:4px}
.cd-tabela{width:100%;max-width:80ch;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;font-size:16.5px}
.cd-tabela caption{text-align:left;font-weight:800;color:var(--ink);padding:0 0 8px;font-size:17px}
.cd-tabela th,.cd-tabela td{padding:12px 16px;border-top:1px solid var(--line);text-align:left}
.cd-tabela thead th{border-top:0;font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:#4a5568}
.cd-tabela td:last-child,.cd-tabela th:last-child{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.cd-tabela tfoot td{font-weight:800;color:var(--ink)}
.cd-form{background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px;max-width:720px;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.cd-form .cd-inteiro{grid-column:1/-1}
.cd-form label{display:block;font-weight:700;font-size:16px;color:var(--ink);margin:0 0 6px}
.cd-form label small{font-weight:400;color:#4a5568;font-size:14.5px}
.cd-form input[type=text],.cd-form input[type=email],.cd-form input[type=tel],.cd-form select,.cd-form textarea{width:100%;min-height:50px;padding:10px 14px;border:1.5px solid #a0aec0;border-radius:10px;font:inherit;font-size:17px;color:var(--text);background:#fff}
.cd-form textarea{min-height:110px;resize:vertical}
.cd-form .cd-aceite{display:flex;gap:12px;align-items:flex-start;font-weight:400;font-size:16px;line-height:1.5}
.cd-form .cd-aceite input{width:24px;height:24px;margin:1px 0 0;flex:none;accent-color:var(--red)}
.cd-form .cd-armadilha{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.cd-form .cd-recado{margin:0;font-size:16.5px;font-weight:700;border-radius:10px;padding:12px 14px}
.cd-form .cd-recado[data-tipo=ok]{background:#edf7ed;color:#1d5b1d;border:1px solid #b7dfb7}
.cd-form .cd-recado[data-tipo=erro]{background:#fdecec;color:#8a1c1c;border:1px solid #f1b9b9}
.cd-form .cd-miudo{font-size:14.5px;color:#4a5568;margin:0}
.cd-perguntas{max-width:74ch}
.cd-perguntas details{border:1px solid var(--line);border-radius:12px;background:#fff;margin:0 0 10px}
.cd-perguntas summary{cursor:pointer;padding:16px 18px;font-weight:800;font-size:17.5px;color:var(--ink);min-height:52px}
.cd-perguntas details p{margin:0;padding:0 18px 16px}
.cd-leia{list-style:none;margin:0;padding:0;max-width:74ch}
.cd-leia li{margin:0 0 10px}
.cd-leia a{display:block;padding:14px 16px;min-height:48px;border:1px solid var(--line);border-radius:12px;background:#fff;font-weight:700;font-size:17px}
.cd-fontes{max-width:80ch;padding-left:20px}
.cd-fontes li{font-size:15.5px;margin:0 0 6px;word-break:break-word}
.cd-filial{font-size:15px;color:#4a5568;max-width:80ch;margin:18px 0 0}
.cd-atalhos{position:sticky;top:var(--cd-cab,76px);z-index:900;background:rgba(255,255,255,.97);border-bottom:1px solid var(--line);box-shadow:0 2px 10px rgba(26,32,44,.06)}
.cd-atalhos ul{list-style:none;margin:0 auto;max-width:var(--max);padding:8px 20px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.cd-atalhos ul::-webkit-scrollbar{display:none}
.cd-atalhos li{flex:none}
.cd .cd-atalhos a{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font-weight:700;font-size:15.5px;text-decoration:none;white-space:nowrap}
.cd .cd-atalhos a:hover{border-color:var(--red);color:var(--red)}
.cd .cd-atalhos a.cd-forte{background:var(--red);border-color:var(--red);color:#fff}
.cd .cd-atalhos a.cd-forte:hover{background:var(--red-dark);border-color:var(--red-dark);color:#fff}
.cd-atalhos svg{width:18px;height:18px;flex:none}
.cd h2,.cd h3[id]{scroll-margin-top:calc(var(--cd-cab,76px) + 76px)}
.cd-topo-grade{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,340px);gap:48px;align-items:center}
.cd-topo-cartaz{display:block;position:relative;margin:0 12px 0 0}
.cd-topo-cartaz img{display:block;width:100%;height:auto;border-radius:10px;background:#fff;box-shadow:0 24px 50px -18px rgba(26,32,44,.45),0 2px 6px rgba(26,32,44,.12);transform:rotate(2.5deg);transition:transform .25s}
.cd-topo-cartaz:hover img{transform:rotate(0)}
.cd-topo-cartaz span{position:absolute;left:-14px;bottom:26px;background:var(--ink);color:#fff;font-weight:800;font-size:14.5px;padding:8px 14px;border-radius:999px;box-shadow:0 6px 16px rgba(26,32,44,.3)}
.cd-vitrine{list-style:none;padding:0;margin:0 0 26px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.cd-vitrine li{background:#fff;border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:box-shadow .2s,transform .2s}
.cd-vitrine li:hover{box-shadow:0 14px 30px -14px rgba(26,32,44,.35);transform:translateY(-2px)}
.cd-vitrine .cd-moldura{display:flex;align-items:center;justify-content:center;height:230px;padding:18px;background:linear-gradient(160deg,#f3f5f8 0%,#e6eaf0 100%);position:relative}
.cd-vitrine img{display:block;max-width:100%;max-height:100%;width:auto;height:auto;background:#fff;border-radius:4px;box-shadow:0 10px 22px -10px rgba(26,32,44,.5),0 1px 3px rgba(26,32,44,.15)}
.cd-vitrine .cd-formato{position:absolute;top:12px;left:12px;background:var(--red);color:#fff;font-weight:800;font-size:14px;line-height:1;padding:7px 11px;border-radius:999px}
.cd-vitrine .cd-texto{padding:16px 16px 0;flex:1}
.cd-vitrine h3{font-size:18.5px;line-height:1.25;margin:0 0 4px;color:var(--ink)}
.cd-vitrine p{margin:0;font-size:15.5px;line-height:1.4;color:#4a5568}
.cd .cd-vitrine .cd-botao{margin:14px 16px 16px;min-height:48px;padding:0 16px;gap:8px;font-size:16.5px}
.cd-vitrine .cd-botao svg{width:19px;height:19px;flex:none}
.cd-com-qr{background:var(--ink);color:#fff;border-radius:18px;padding:26px 28px;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px 36px;align-items:center}
.cd-com-qr h3{font-size:23px;line-height:1.2;margin:0 0 8px;color:#fff}
.cd-com-qr p{margin:0 0 16px;font-size:16.5px;line-height:1.55;color:#e2e8f0}
.cd .cd-com-qr .cd-botao-cheio{border-color:#fff;background:#fff;color:var(--red);text-align:center;line-height:1.25;padding:10px 22px}
.cd-codigo{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:18px}
.cd-codigo label{display:block;font-weight:700;font-size:16px;margin:0 0 8px;color:#fff}
.cd-codigo div{display:flex;gap:8px}
.cd-codigo input{flex:1;min-width:0;min-height:50px;padding:8px 12px;border:0;border-radius:10px;font:inherit;font-size:20px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--ink);background:#fff}
.cd .cd-codigo .cd-botao{min-height:50px;padding:0 18px;border-color:#fff;background:transparent;color:#fff;width:auto}
.cd-codigo small{display:block;margin-top:8px;font-size:14px;color:#cbd5e0}
@media (max-width:900px){.cd-topo-grade{grid-template-columns:1fr}.cd-topo-cartaz{display:none}.cd-vitrine{grid-template-columns:repeat(2,minmax(0,1fr))}.cd-com-qr{grid-template-columns:minmax(0,1fr);padding:22px 20px}}
@media (max-width:560px){.cd-vitrine{gap:12px}.cd-vitrine .cd-moldura{height:168px;padding:14px}.cd-vitrine .cd-texto{padding:12px 12px 0}.cd-vitrine h3{font-size:17px}.cd-vitrine p{font-size:14.5px}.cd .cd-vitrine .cd-botao{margin:12px;width:auto;padding:0 10px;font-size:16px;white-space:nowrap}.cd-atalhos ul{padding:8px 14px}}
@media (prefers-reduced-motion:reduce){.cd-topo-cartaz img,.cd-vitrine li{transition:none}}
@media (max-width:900px){.cd-numeros{grid-template-columns:repeat(2,minmax(0,1fr))}.cd-grade{grid-template-columns:1fr}.cd-apoiadores{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:560px){.cd-topo .cd-dentro{padding-top:30px;padding-bottom:30px}.cd-secao{padding:36px 0}.cd .cd-botao{width:100%}.cd-contas{grid-template-columns:1fr}.cd-form{grid-template-columns:1fr;padding:18px}.cd-numeros li{padding:14px}.cd-tabela th,.cd-tabela td{padding:10px 12px}}
.cd [hidden]{display:none!important}
.cd-mapa-numeros{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 20px;padding:0;list-style:none}
.cd-mapa-numeros li{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 18px;min-width:150px}
.cd-mapa-numeros strong{display:block;font-size:30px;line-height:1.1;color:var(--ink)}
.cd-mapa-numeros span{font-size:15.5px;color:#4a5568}
.cd-mapa-quadro{height:min(70vh,520px);border:1px solid var(--line);border-radius:16px;overflow:hidden;margin:16px 0 0;background:#e8eef3}
.cd-mapa-lista{list-style:none;margin:20px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.cd-mapa-lista li{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:16px;line-height:1.4}
.cd-mapa-lista b{display:block;color:var(--ink)}
.cd-mapa-lista span{color:#4a5568;font-size:15px}
.cd-fotos{margin:28px 0 0}
.cd-fotos h3{font-size:22px;line-height:1.25;margin:0 0 4px;color:var(--ink)}
.cd-fotos-lista{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
.cd-fotos-lista figure{margin:0;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}
.cd-fotos-lista img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#e8eef3}
.cd-fotos-lista figcaption{padding:10px 14px 12px;font-size:16px;line-height:1.4}
.cd-fotos-lista figcaption b{display:block;color:var(--ink)}
.cd-fotos-lista figcaption span{color:#4a5568;font-size:15px}
.cd-mapa-nota{font-size:14.5px;color:#4a5568;margin:12px 0 0;max-width:70ch}
.cd-secao h3#participar{font-size:24px;line-height:1.2;margin:36px 0 12px;color:var(--ink)}
.cd-passos{margin:0 0 24px;padding:0 0 0 22px;max-width:70ch;font-size:17px;line-height:1.6}
.cd-passos li{margin:0 0 6px}
.cd-zap{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:0 0 24px}
.cd-zap .cd-miudo{font-size:15px;color:#4a5568}
.cd-form .cd-grupo{border:0;border-top:1px solid var(--line);margin:4px 0 0;padding:16px 0 0;display:grid;gap:14px}
.cd-form .cd-grupo legend{font-weight:800;font-size:17px;color:var(--ink);padding:0 8px 0 0}
.cd-feito{background:#edf7ed;border:1px solid #b7dfb7;border-radius:16px;padding:22px;max-width:720px}
.cd-feito h3{margin:0 0 8px;font-size:22px;color:#1d5b1d}
.cd-feito p{margin:8px 0;font-size:17px}
.cd-feito code{font-size:22px;font-weight:800;letter-spacing:.12em}
`

const ICONE_DE_BAIXAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>'

/**
 * A barra de atalhos, presa logo abaixo do cabeçalho do site: leva às partes da página que as pessoas mais procuram.
 * Só entra o atalho da seção que existe nesta página. No celular, a barra rola de lado.
 */
function barraDeAtalhos(d: DadosDaCampanha): string {
  const encerrada = Boolean(d.config.encerrada_em)
  const atalhos = [
    d.urlDasMiniaturas ? `<a class="cd-forte" href="#cartaz">${ICONE_DE_BAIXAR}Baixar o cartaz</a>` : '',
    d.participacao && !encerrada ? '<a href="#participar">Cadastrar estabelecimento</a>' : '',
    d.participacao ? '<a href="#cd-mapa">Mapa</a>' : '',
    encerrada ? '' : '<a href="#cd-apoio">Apoiar</a>',
    '<a href="#cd-lei">O que a lei pede</a>',
    '<a href="#cd-contas">Prestação de contas</a>',
    '<a href="#cd-perguntas">Dúvidas</a>',
  ].filter(Boolean)
  return `<nav class="cd-atalhos" aria-label="Atalhos desta página">
      <ul>
        ${atalhos.map((a) => `<li>${a}</li>`).join('\n        ')}
      </ul>
    </nav>`
}

/**
 * A vitrine dos downloads. Cada cartão baixa a arte pelo endereço /desengasgo/cartaz/<modelo>.pdf, que o .htaccess
 * da pasta manda ao Palácio: é o cartaz com o QR do guia, para qualquer pessoa. O quadro escuro leva o dono de
 * estabelecimento ao cartaz com o QR dele: o cadastro, ou o comprovante de quem já tem o código.
 */
function secaoDoCartaz(d: DadosDaCampanha): string {
  if (!d.urlDasMiniaturas) return ''
  const base = d.urlDasMiniaturas
  const cadastro = d.participacao && !d.config.encerrada_em
  return `<section class="cd-secao" aria-labelledby="cartaz">
      <div class="cd-dentro">
        <h2 id="cartaz">Baixe o cartaz, é de graça</h2>
        <p class="cd-sub">Escolha a posição e o tamanho, baixe o PDF e imprima. Serve para o bar, o restaurante, a escola, o condomínio ou a cozinha de casa.</p>
        <ul class="cd-vitrine">
          ${VITRINE_DOS_MODELOS.map((m) => `<li>
            <div class="cd-moldura"><span class="cd-formato">${m.formato}</span><img src="${escapar(base)}/${m.miniatura}" alt="${escapar(m.rotulo)} do desengasgo, ${m.formato}: os passos ilustrados e os telefones 192 e 193" width="${m.largura}" height="${m.altura}" loading="lazy" decoding="async"></div>
            <div class="cd-texto"><h3>${escapar(m.rotulo)} ${m.formato}</h3><p>${escapar(m.paraQue)}</p></div>
            <a class="cd-botao cd-botao-cheio" href="${CAMINHO_DA_CAMPANHA}cartaz/${m.id}.pdf" data-cd-baixar="${m.id}">${ICONE_DE_BAIXAR}Baixar PDF</a>
          </li>`).join('\n          ')}
        </ul>${d.participacao ? `
        <div class="cd-com-qr">
          <div>
            <h3>Tem bar, restaurante ou lanchonete?</h3>
            <p>${cadastro ? 'Cadastre o estabelecimento e baixe o cartaz com um QR só seu. Você acompanha quantas vezes ele foi lido e, se autorizar, aparece no mapa da campanha.' : 'Quem se cadastrou baixa o cartaz com um QR só seu, pelo código de participação.'}</p>
            ${cadastro ? '<a class="cd-botao cd-botao-cheio" href="#participar">Cadastrar e baixar com o meu QR</a>' : ''}
          </div>
          <form class="cd-codigo" data-cd-codigo hidden>
            <label for="cd-codigo">Já se cadastrou? Digite o código de participação</label>
            <div><input id="cd-codigo" name="codigo" type="text" required minlength="6" maxlength="6" pattern="[A-Za-z0-9]{6}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="cd-codigo-dica"><button class="cd-botao" type="submit">Abrir</button></div>
            <small id="cd-codigo-dica">São 6 letras e números. Está no e-mail e na conversa do cadastro.</small>
          </form>
        </div>` : ''}
      </div>
    </section>`
}

/**
 * A altura do cabeçalho do site (a barra de atalhos gruda logo abaixo dele), o campo do código, que abre o
 * comprovante, e o aviso do download à medição (só existe gtag com o "sim" no aviso de cookies).
 */
const SCRIPT_DOS_ATALHOS = `<script>
    (function(){
      var b=document.querySelector('.cd-atalhos'),h=document.querySelector('header');
      function medir(){if(b&&h){document.documentElement.style.setProperty('--cd-cab',h.offsetHeight+'px');}}
      medir();window.addEventListener('resize',medir);
      var f=document.querySelector('[data-cd-codigo]');
      if(f){f.hidden=false;f.addEventListener('submit',function(e){e.preventDefault();var c=(f.codigo.value||'').trim().toUpperCase();if(/^[A-Z0-9]{6}$/.test(c)){location.href='${CAMINHO_DA_CAMPANHA}p/'+c;}});}
      document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('[data-cd-baixar]'):null;if(a&&typeof window.gtag==='function'){window.gtag('event','file_download',{campanha:'desengasgo',file_name:a.getAttribute('data-cd-baixar')});}});
    })();
    </script>`

function cartaoDeNumero(valor: number, rotulo: string, meta: number | null, rotuloDaMeta: string): string {
  const p = percentual(valor, meta)
  return `<li><b>${inteiro(valor)}</b><span>${escapar(rotulo)}</span>${p === null ? '' : `
            <div class="cd-meta"><div class="cd-barra" role="img" aria-label="${p}% da meta de ${inteiro(meta!)} ${escapar(rotuloDaMeta)}"><i style="width:${p}%"></i></div><small>${p}% da meta de ${inteiro(meta!)}</small></div>`}</li>`
}

function secaoDosNumeros(d: DadosDaCampanha): string {
  const { resumo: r, config: c } = d
  const semEntrega = r.entregas === 0
  return `<section class="cd-secao" aria-labelledby="cd-numeros">
      <div class="cd-dentro">
        <h2 id="cd-numeros">${d.config.encerrada_em ? 'O que a campanha entregou' : 'O que já foi entregue'}</h2>
        ${semEntrega ? `<p class="cd-vazio">A campanha está começando. Cada entrega de cartazes, cada treinamento e cada ação em escola entra aqui com data e local, assim que acontece. Não publicamos estimativas.</p>` : `<p class="cd-sub">Números contados em cada entrega, um a um. As pessoas são as que estiveram presentes nos treinamentos e nas ações; não somamos estimativa de público.</p>
        <ul class="cd-numeros">
          ${cartaoDeNumero(r.cartazes, 'cartazes entregues', c.meta_cartazes, 'cartazes')}
          ${cartaoDeNumero(r.estabelecimentos, 'bares, restaurantes e lanchonetes atendidos', c.meta_estabelecimentos, 'estabelecimentos')}
          ${cartaoDeNumero(r.pessoas, 'pessoas em treinamentos e ações', c.meta_pessoas, 'pessoas')}
          <li><b>${inteiro(d.apoiadores.length)}</b><span>${d.apoiadores.length === 1 ? 'empresa apoiadora' : 'empresas apoiadoras'}</span></li>
        </ul>`}
      </div>
    </section>`
}

function secaoDaLei(): string {
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-lei">
      <div class="cd-dentro">
        <h2 id="cd-lei">O que a lei pede, e a partir de quando</h2>
        <p class="cd-sub">A <a href="${URL_DA_LEI}" rel="noopener">Lei nº 15.556, de 27 de novembro de 2026</a>, vale para o Brasil inteiro. Em resumo:</p>
        <ul class="cd-lei">
          <li><b>Quem:</b> restaurantes, bares, lanchonetes e estabelecimentos similares (art. 3º).</li>
          <li><b>O quê:</b> manter afixados, em local visível, cartazes que ilustrem as manobras de desobstrução das vias aéreas, o desengasgo.</li>
          <li><b>Quando:</b> a lei entra em vigor 180 dias depois da publicação oficial (art. 5º). Ela foi publicada em 30 de novembro de 2026; pela nossa conta, isso leva ao fim de maio de 2027.</li>
          <li><b>O que falta:</b> a lei diz que o cartaz será afixado “na forma do disposto em regulamento”, e esse regulamento ainda não foi publicado. Por isso nenhum cartaz, nem o nosso, pode ser chamado de oficial. O da campanha segue os protocolos de primeiros socorros citados nas fontes desta página; quando o regulamento sair, ajustamos o que for preciso e avisamos aqui.</li>
        </ul>
        <p class="cd-sub" style="margin-top:20px">A mesma lei autoriza a campanha nacional permanente “Recrutando Anjos”, de prevenção do engasgo e de primeiros socorros. Segundo o Ministério da Saúde, mais de 94% dos casos de asfixia por engasgo acontecem com crianças menores de sete anos.</p>
      </div>
    </section>`
}

function secaoDoQueFaz(urlDoCartaz: string): string {
  return `<section class="cd-secao" aria-labelledby="cd-faz">
      <div class="cd-dentro">
        <h2 id="cd-faz">O que a campanha faz com o apoio</h2>
        <p class="cd-sub">O cartaz em PDF é gratuito e continua sendo: qualquer pessoa pode <a href="${urlDoCartaz}">baixar e imprimir</a>. O apoio das empresas leva o cartaz impresso, e quem sabe usá-lo, a quem não vai imprimir sozinho.</p>
        <ul class="cd-grade">
          <li class="cd-cartao"><h3>Cartaz impresso, de graça</h3><p>Impressão e entrega do cartaz a bares, restaurantes e lanchonetes do estado do Rio de Janeiro, antes de a lei entrar em vigor.</p></li>
          <li class="cd-cartao"><h3>Treinamento das equipes</h3><p>Aulas práticas de desengasgo para quem trabalha no salão e na cozinha. Cartaz na parede ajuda; gente treinada ajuda mais.</p></li>
          <li class="cd-cartao"><h3>Escolas e comunidade</h3><p>Oficinas e distribuição do cartaz em escolas, creches e comunidades, onde estão as crianças pequenas, as que mais engasgam.</p></li>
        </ul>
      </div>
    </section>`
}

function secaoDoApoio(d: DadosDaCampanha): string {
  const cotas = d.config.cotas
  const cartoes = cotas.length
    ? cotas.map((c) => `<li class="cd-cartao"><h3>${escapar(c.nome)}</h3>${c.valor ? `<p class="cd-preco">${reaisDeCentavos(Math.round(Number(c.valor) * 100))}</p>` : ''}${c.contrapartidas ? `<p>${escapar(c.contrapartidas).replace(/\n/g, '<br>')}</p>` : ''}</li>`).join('\n          ')
    : `<li class="cd-cartao"><h3>Apoio em dinheiro</h3><p>A empresa escolhe o valor e a filial diz, antes de fechar, quantos cartazes e quantas turmas ele paga.</p></li>
          <li class="cd-cartao"><h3>Apoio em serviço</h3><p>Gráficas, transportadoras e agências podem apoiar com impressão, entrega ou divulgação.</p></li>
          <li class="cd-cartao"><h3>Levar à sua rede</h3><p>Associações, redes e franquias podem levar o cartaz e o treinamento a todas as suas unidades.</p></li>`
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-apoio">
      <div class="cd-dentro">
        <h2 id="cd-apoio">Como a sua empresa apoia</h2>
        <p class="cd-sub">Toda empresa apoiadora tem o nome nesta página, ao lado do que o apoio pagou, e recebe a prestação de contas até o fechamento da campanha. O apoio é combinado por escrito com a filial antes de qualquer pagamento.</p>
        <ul class="cd-grade">
          ${cartoes}
        </ul>
        ${d.config.encerrada_em ? '' : `<p class="cd-botoes" style="margin-top:24px"><a class="cd-botao cd-botao-cheio" href="#apoiar">Pedir uma proposta</a></p>`}
      </div>
    </section>`
}

function cartaoDoApoiador(a: ApoiadorNoBanco): string {
  const miolo = `${a.logo_arquivo ? `<img src="${CAMINHO_DA_CAMPANHA}apoiadores/${escapar(a.logo_arquivo)}" alt="${escapar(a.nome)}" loading="lazy" decoding="async">` : `<span class="cd-nome">${escapar(a.nome)}</span>`}${a.logo_arquivo ? `<span class="cd-como">${escapar(a.nome)}</span>` : ''}${a.apoio_em ? `<span class="cd-como">${escapar(a.apoio_em)}</span>` : ''}`
  return `<li>${a.site ? `<a href="${escapar(a.site)}" rel="noopener nofollow">${miolo}</a>` : miolo}</li>`
}

function secaoDosApoiadores(d: DadosDaCampanha): string {
  const grupos = new Map<string, ApoiadorNoBanco[]>()
  for (const a of d.apoiadores) grupos.set(a.cota, [...(grupos.get(a.cota) ?? []), a])
  const comTitulo = grupos.size > 1 || [...grupos.keys()].some(Boolean)
  const lista = [...grupos.entries()].map(([cota, lista]) => `${comTitulo ? `<h3 class="cd-cota">${escapar(cota || 'Apoio')}</h3>` : ''}
        <ul class="cd-apoiadores">
          ${lista.map(cartaoDoApoiador).join('\n          ')}
        </ul>`).join('\n        ')
  return `<section class="cd-secao" aria-labelledby="cd-apoiadores">
      <div class="cd-dentro">
        <h2 id="cd-apoiadores">Quem apoia</h2>
        ${d.apoiadores.length ? `<p class="cd-sub">${plural(d.apoiadores.length, 'empresa apoia', 'empresas apoiam')} a campanha${d.config.encerrada_em ? '' : ' até agora'}. Só aparece aqui quem confirmou o apoio e autorizou a divulgação do nome.</p>
        ${lista}` : `<p class="cd-vazio">${d.config.encerrada_em ? 'Nenhuma empresa autorizou a divulgação do nome.' : 'As primeiras empresas apoiadoras aparecem aqui assim que o apoio for confirmado. A sua pode ser a primeira.'}</p>`}
      </div>
    </section>`
}

function secaoDoCronograma(d: DadosDaCampanha): string {
  if (!d.etapas.length) return ''
  const classe = { prevista: '', em_andamento: ' class="cd-agora"', concluida: ' class="cd-feita"' } as const
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-cronograma">
      <div class="cd-dentro">
        <h2 id="cd-cronograma">${d.config.encerrada_em ? 'Como foi, mês a mês' : 'Os próximos meses'}</h2>
        <p class="cd-sub">O plano da campanha até o fechamento. Cada etapa muda de situação aqui quando começa e quando termina.</p>
        <ol class="cd-linha">
          ${d.etapas.map((e) => `<li${classe[e.situacao]}><span class="cd-quando">${escapar(mesPorExtenso(e.mes))}<span class="cd-selo">${ROTULO_DA_ETAPA[e.situacao]}</span></span><h3>${escapar(e.titulo)}</h3>${e.descricao ? `<p>${escapar(e.descricao)}</p>` : ''}</li>`).join('\n          ')}
        </ol>
      </div>
    </section>`
}

/** As 12 entregas mais recentes; o total está nos números do alto. */
function secaoDasEntregas(d: DadosDaCampanha): string {
  if (!d.entregas.length) return ''
  const conta = (e: Entrega) => [
    e.cartazes ? plural(e.cartazes, 'cartaz', 'cartazes') : '',
    e.estabelecimentos ? plural(e.estabelecimentos, 'estabelecimento', 'estabelecimentos') : '',
    e.pessoas ? plural(e.pessoas, 'pessoa', 'pessoas') : '',
  ].filter(Boolean).join(' · ')
  const mostradas = d.entregas.slice(0, 12)
  return `<section class="cd-secao" aria-labelledby="cd-entregas">
      <div class="cd-dentro">
        <h2 id="cd-entregas">Entregas, uma a uma</h2>
        <p class="cd-sub">${d.entregas.length > mostradas.length ? `As ${mostradas.length} mais recentes, de ${inteiro(d.entregas.length)} no total.` : 'Da mais recente para a mais antiga.'}</p>
        <ul class="cd-entregas">
          ${mostradas.map((e) => `<li><span class="cd-quando">${dia(e.data)} · ${ROTULO_DO_TIPO[e.tipo]}${e.local ? ` · ${escapar(e.local)}` : ''}</span><span class="cd-titulo">${escapar(e.titulo)}</span><span class="cd-conta">${conta(e)}${e.link ? ` · <a href="${escapar(e.link)}">ver como foi</a>` : ''}</span></li>`).join('\n          ')}
        </ul>
      </div>
    </section>`
}

function secaoDasContas(d: DadosDaCampanha): string {
  const { resumo: r, config: c } = d
  if (!c.mostrar_valores) {
    return `<section class="cd-secao cd-suave" aria-labelledby="cd-contas">
      <div class="cd-dentro">
        <h2 id="cd-contas">Prestação de contas</h2>
        <p class="cd-sub">Os valores recebidos e o uso de cada real entram nesta página no relatório de fechamento da campanha. Até lá, as entregas acima são atualizadas a cada ação.</p>
      </div>
    </section>`
  }
  const porCategoria = CATEGORIAS_DE_APLICACAO
    .map((cat) => ({ cat, total: d.aplicacoes.filter((a) => a.categoria === cat).reduce((s, a) => s + Math.round(Number(a.valor) * 100), 0) }))
    .filter((l) => l.total > 0)
  const meta = c.meta_valor ? Math.round(Number(c.meta_valor) * 100) : null
  const p = percentual(r.recebido, meta)
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-contas">
      <div class="cd-dentro">
        <h2 id="cd-contas">Prestação de contas</h2>
        <p class="cd-sub">Quanto entrou, quanto já foi usado e em quê. “Recebido” é o dinheiro que já está na conta da filial; apoio confirmado e ainda não pago aparece à parte.</p>
        <ul class="cd-contas">
          <li><b>${reaisDeCentavos(r.recebido)}</b><span>recebido${p === null ? '' : ` (${p}% da meta de ${reaisDeCentavos(meta!)})`}</span></li>
          <li><b>${reaisDeCentavos(r.aplicado)}</b><span>já usado na campanha</span></li>
          <li><b>${reaisDeCentavos(r.saldo)}</b><span>${r.saldo < 0 ? 'adiantado pela filial' : 'a usar nas próximas etapas'}</span></li>
        </ul>
        ${r.confirmado ? `<p class="cd-sub">Além disso, ${reaisDeCentavos(r.confirmado)} em apoio confirmado ainda não foram recebidos.</p>` : ''}
        ${porCategoria.length ? `<table class="cd-tabela">
          <caption>Em que o dinheiro foi usado</caption>
          <thead><tr><th scope="col">Destino</th><th scope="col">Valor</th></tr></thead>
          <tbody>
            ${porCategoria.map((l) => `<tr><th scope="row">${ROTULO_DA_APLICACAO[l.cat]}</th><td>${reaisDeCentavos(l.total)}</td></tr>`).join('\n            ')}
          </tbody>
          <tfoot><tr><td>Total usado</td><td>${reaisDeCentavos(r.aplicado)}</td></tr></tfoot>
        </table>` : `<p class="cd-vazio">Nenhum gasto lançado até agora. Cada gasto entra aqui, por destino, quando acontece.</p>`}
        <p class="cd-filial">Apoio em serviço ou em material (impressão, entrega, divulgação) não entra nos valores acima; aparece ao lado do nome da empresa, em “Quem apoia”.</p>
      </div>
    </section>`
}

function secaoDoFormulario(d: DadosDaCampanha): string {
  if (d.config.encerrada_em) return ''
  const opcoes = d.config.cotas.length ? d.config.cotas.map((c) => c.nome) : ['Apoio em dinheiro', 'Apoio em serviço', 'Levar à minha rede']
  return `<section class="cd-secao" aria-labelledby="apoiar">
      <div class="cd-dentro">
        <h2 id="apoiar">Peça uma proposta</h2>
        <p class="cd-sub">Deixe o contato da empresa. A equipe da filial responde por e-mail ou telefone com a proposta e os próximos passos. Nenhum pagamento é feito por esta página.</p>
        <form class="cd-form" method="post" action="${escapar(d.urlDaRota)}" data-cd-proposta>
          <div class="cd-inteiro"><label for="cd-empresa">Empresa</label><input id="cd-empresa" name="empresa" type="text" required minlength="2" maxlength="160" autocomplete="organization"></div>
          <div><label for="cd-contato">Seu nome</label><input id="cd-contato" name="contato" type="text" required minlength="2" maxlength="120" autocomplete="name"></div>
          <div><label for="cd-cnpj">CNPJ <small>(se tiver à mão)</small></label><input id="cd-cnpj" name="cnpj" type="text" inputmode="numeric" maxlength="18" autocomplete="off"></div>
          <div><label for="cd-email">E-mail</label><input id="cd-email" name="email" type="email" required maxlength="254" autocomplete="email"></div>
          <div><label for="cd-telefone">Telefone com DDD <small>(opcional)</small></label><input id="cd-telefone" name="telefone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel"></div>
          <div class="cd-inteiro"><label for="cd-interesse">Como a empresa quer apoiar</label><select id="cd-interesse" name="interesse"><option value="">Ainda não sei</option>${opcoes.map((o) => `<option>${escapar(o)}</option>`).join('')}</select></div>
          <div class="cd-inteiro"><label for="cd-mensagem">Mensagem <small>(opcional)</small></label><textarea id="cd-mensagem" name="mensagem" maxlength="2000"></textarea></div>
          <div class="cd-armadilha" aria-hidden="true"><label for="cd-site">Não preencha este campo</label><input id="cd-site" name="site" type="text" tabindex="-1" autocomplete="off"></div>
          <label class="cd-aceite cd-inteiro" for="cd-aceite"><input id="cd-aceite" name="consentimento" type="checkbox" required><span>${escapar(ACEITE_DA_PROPOSTA)} <a href="/privacidade/">Política de privacidade</a>.</span></label>
          <p class="cd-recado cd-inteiro" role="status" aria-live="polite" hidden></p>
          <div class="cd-inteiro"><button class="cd-botao cd-botao-cheio" type="submit">Enviar pedido de proposta</button></div>
          <p class="cd-miudo cd-inteiro">Prefere falar direto? Escreva para <a href="mailto:${escapar(DADOS_DA_FILIAL.email)}?subject=Campanha%20do%20Desengasgo">${escapar(DADOS_DA_FILIAL.email)}</a>.</p>
        </form>
      </div>
    </section>`
}

/**
 * O envio pelo JavaScript mantém a pessoa na página; sem JavaScript o <form>
 * comum vai à rota, que responde com uma página de confirmação. O evento de
 * medição só sai se a tag do Google já estiver carregada (ela só carrega com o
 * "sim" no aviso de cookies).
 */
const SCRIPT_DO_FORMULARIO = `<script>
    (function(){
      var f=document.querySelector('[data-cd-proposta]');if(!f||!window.fetch)return;
      var r=f.querySelector('.cd-recado'),b=f.querySelector('button[type=submit]');
      function dizer(tipo,texto){r.hidden=false;r.setAttribute('data-tipo',tipo);r.textContent=texto;}
      f.addEventListener('submit',function(e){
        e.preventDefault();
        if(!f.reportValidity())return;
        var d={};new FormData(f).forEach(function(v,k){d[k]=v;});
        d.consentimento=f.querySelector('[name=consentimento]').checked;
        b.disabled=true;var antes=b.textContent;b.textContent='Enviando…';
        fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
          .then(function(x){return x.json().then(function(j){return{ok:x.ok,j:j};});})
          .then(function(x){
            if(x.ok&&x.j&&x.j.ok){
              dizer('ok',x.j.recado||'Pedido recebido.');f.reset();
              if(typeof window.gtag==='function'){window.gtag('event','generate_lead',{campanha:'desengasgo'});}
            }else{dizer('erro',(x.j&&x.j.erro)||'Não foi possível enviar agora. Tente de novo ou escreva para o e-mail abaixo.');}
          })
          .catch(function(){dizer('erro','Não foi possível enviar agora. Confira a conexão e tente de novo, ou escreva para o e-mail abaixo.');})
          .then(function(){b.disabled=false;b.textContent=antes;});
      });
    })();
    </script>`

function secaoDaParticipacao(d: DadosDaCampanha): string {
  const p = d.participacao
  if (!p) return ''
  const formulario = d.config.encerrada_em ? '' : `
        <h3 id="participar">Cadastre o seu estabelecimento</h3>
        <ol class="cd-passos">
          <li>Informe o CNPJ. O nome e o endereço são preenchidos com o que a Receita Federal publica; você só confere.</li>
          <li>Confirme o cadastro com um toque, no e-mail ou no WhatsApp, e receba o QR do seu cartaz.</li>
          <li>Afixe o cartaz e leia o QR com o seu celular. A primeira leitura ativa o cadastro e, se você autorizar, põe o estabelecimento no mapa.</li>
        </ol>${p.urlDoWhatsapp ? `
        <p class="cd-zap"><a class="cd-botao cd-botao-vazado" href="${escapar(p.urlDoWhatsapp)}" rel="noopener" data-cd-zap>Prefiro cadastrar pelo WhatsApp</a><span class="cd-miudo">Abre a conversa com a filial. Você manda o CNPJ e confirma por lá.</span></p>` : ''}
        <form class="cd-form" method="post" action="${escapar(p.urlDaAdesao)}" data-cd-adesao data-cd-newsletter="${escapar(p.urlDaNewsletter)}" data-cd-cnpj="${escapar(p.urlDoCnpj)}">
          <div class="cd-inteiro"><label for="ce-cnpj">CNPJ do estabelecimento</label><input id="ce-cnpj" name="cnpj" type="text" inputmode="numeric" required minlength="14" maxlength="18" autocomplete="off" aria-describedby="ce-cnpj-nota"><p class="cd-miudo" id="ce-cnpj-nota" role="status" aria-live="polite">Digite os 14 números. O restante é preenchido sozinho.</p></div>
          <div class="cd-inteiro"><label for="ce-nome">Nome do estabelecimento</label><input id="ce-nome" name="nome" type="text" required minlength="2" maxlength="160" autocomplete="organization"></div>
          <div class="cd-inteiro"><label for="ce-endereco">Rua e número</label><input id="ce-endereco" name="endereco" type="text" required minlength="3" maxlength="200" autocomplete="street-address"></div>
          <div><label for="ce-cidade">Cidade <small>(estado do Rio de Janeiro)</small></label><input id="ce-cidade" name="cidade" type="text" required minlength="2" maxlength="100" value="Rio de Janeiro" autocomplete="address-level2"></div>
          <div><label for="ce-cep">CEP <small>(opcional)</small></label><input id="ce-cep" name="cep" type="text" inputmode="numeric" maxlength="9" autocomplete="postal-code"></div>
          <div><label for="ce-responsavel">Seu nome</label><input id="ce-responsavel" name="responsavel" type="text" required minlength="2" maxlength="120" autocomplete="name"></div>
          <div><label for="ce-email">E-mail</label><input id="ce-email" name="email" type="email" required maxlength="254" autocomplete="email"></div>
          <div class="cd-inteiro"><label for="ce-telefone">Celular com DDD <small>(opcional)</small></label><input id="ce-telefone" name="telefone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel"></div>
          <input type="hidden" name="bairro" value="">
          <div class="cd-armadilha" aria-hidden="true"><label for="ce-site">Não preencha este campo</label><input id="ce-site" name="site" type="text" tabindex="-1" autocomplete="off"></div>
          <label class="cd-aceite cd-inteiro" for="ce-aceite"><input id="ce-aceite" name="consentimento" type="checkbox" required><span>${escapar(ACEITE_UNICO_DA_ADESAO)} <a href="/privacidade/">Política de privacidade</a>.</span></label>
          <p class="cd-recado cd-inteiro" role="status" aria-live="polite" hidden></p>
          <div class="cd-inteiro"><button class="cd-botao cd-botao-cheio" type="submit">Cadastrar e receber o QR do cartaz</button></div>
          <p class="cd-miudo cd-inteiro">O comprovante registra a participação na campanha. Ele não substitui a fiscalização do poder público nem atesta o cumprimento da lei.</p>
        </form>
        <div class="cd-feito" data-cd-feito hidden tabindex="-1"></div>`
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-mapa" data-cd-mapa="${escapar(p.urlDoMapa)}">
      <div class="cd-dentro">
        <h2 id="cd-mapa">Onde o cartaz já está</h2>
        <p class="cd-sub">Cada estabelecimento que entra na campanha recebe um cartaz com um QR só dele. Ele entra no mapa quando o QR é lido pela primeira vez, com o cartaz já na parede, e só se autorizou aparecer. O total é de leituras do QR, não de pessoas que viram o cartaz.</p>
        <ul class="cd-mapa-numeros" hidden>
          <li><strong data-cd-n="participantes">0</strong><span>estabelecimentos com o cartaz ativo</span></li>
          <li><strong data-cd-n="acessos">0</strong><span>leituras do QR dos cartazes</span></li>
        </ul>
        <p class="cd-mapa-vazio" hidden>Ainda não há estabelecimentos no mapa. ${d.config.encerrada_em ? '' : 'A campanha começa pelo Centro do Rio de Janeiro, ao redor da nossa sede, na Praça da Cruz Vermelha, e avança a partir dali. O primeiro pode ser o seu.'}</p>
        <p><button class="cd-botao cd-botao-vazado cd-mapa-abrir" type="button" data-cd-sede="${SEDE_NO_MAPA.lat},${SEDE_NO_MAPA.lng}">Abrir o mapa</button></p>
        <div class="cd-mapa-quadro" hidden></div>
        <p class="cd-mapa-nota" hidden>O mapa usa o OpenStreetMap. Ao abrir, o seu navegador busca as imagens do mapa nos servidores do OpenStreetMap e o programa do mapa em unpkg.com.</p>
        <ul class="cd-mapa-lista" aria-label="Estabelecimentos no mapa"></ul>
        <div class="cd-fotos" hidden>
          <h3>O cartaz na parede de quem participa</h3>
          <p class="cd-mapa-nota">Fotos enviadas pelos próprios estabelecimentos, com autorização, e conferidas pela equipe antes de entrar aqui.</p>
          <ul class="cd-fotos-lista"></ul>
        </div>${formulario}
      </div>
    </section>`
}

/**
 * O mapa e o cadastro. Os números e a lista vêm da rota do Palácio; o mapa
 * (Leaflet + OpenStreetMap) só carrega quando a pessoa pede, porque busca
 * arquivos em outros servidores. Tudo o que vem da rota entra na página como
 * texto (textContent), nunca como HTML. O formulário tem uma caixa só de aceite
 * (06/12/2026), que cobre o cadastro, o mapa e as novidades: depois do cadastro
 * a pessoa é inscrita na newsletter pela rota de sempre, com a origem "desengasgo",
 * e o celular só segue junto quando é um celular com DDD (fixo não recebe WhatsApp).
 */
/** A sede (Praça da Cruz Vermelha, 10), o ponto de referência do mapa: a campanha começa pelo Centro, em volta dela. */
const SEDE_NO_MAPA = { lat: -22.9113, lng: -43.1878 }

const SCRIPT_DA_PARTICIPACAO = `<script>
    (function(){
      ${FUNCAO_ORIGEM_DA_VISITA}
      var s=document.querySelector('[data-cd-mapa]');if(!s||!window.fetch)return;
      var nums=s.querySelector('.cd-mapa-numeros'),vazio=s.querySelector('.cd-mapa-vazio'),lista=s.querySelector('.cd-mapa-lista'),abrir=s.querySelector('.cd-mapa-abrir'),quadro=s.querySelector('.cd-mapa-quadro'),nota=s.querySelector('.cd-mapa-nota'),pontos=[];
      function n(v){return Number(v||0).toLocaleString('pt-BR');}
      function el(t,x){var e=document.createElement(t);e.textContent=x;return e;}
      function carregar(){
        fetch(s.getAttribute('data-cd-mapa')).then(function(r){return r.json();}).then(function(j){
          if(!j||!j.ok)return;
          pontos=j.pontos||[];
          s.querySelector('[data-cd-n=participantes]').textContent=n(j.participantes);
          s.querySelector('[data-cd-n=acessos]').textContent=n(j.acessos);
          nums.hidden=!j.participantes;vazio.hidden=pontos.length>0;
          lista.textContent='';
          pontos.slice(0,30).forEach(function(p){var li=document.createElement('li');li.appendChild(el('b',p.nome));li.appendChild(el('span',[p.bairro,p.cidade].filter(Boolean).join(', ')));lista.appendChild(li);});
          // As fotos dos cartazes: só endereço https do Palácio entra como imagem; o nome e o lugar entram como texto.
          var fotos=(j.fotos||[]).filter(function(x){return x&&typeof x.url==='string'&&x.url.indexOf(${JSON.stringify(`${ENDERECO_DO_PALACIO}/api/publico/campanha/foto/`)})===0;}),caixa=s.querySelector('.cd-fotos'),grade=s.querySelector('.cd-fotos-lista');
          if(caixa&&grade){
            grade.textContent='';
            fotos.forEach(function(x){
              var li=document.createElement('li'),fig=document.createElement('figure'),img=document.createElement('img'),leg=document.createElement('figcaption');
              img.src=x.url;img.alt='Cartaz do desengasgo afixado em '+x.nome;img.loading='lazy';img.decoding='async';
              if(x.largura&&x.altura){img.width=x.largura;img.height=x.altura;}
              leg.appendChild(el('b',x.nome));if(x.lugar)leg.appendChild(el('span',x.lugar));
              fig.appendChild(img);fig.appendChild(leg);li.appendChild(fig);grade.appendChild(li);
            });
            caixa.hidden=!fotos.length;
          }
        }).catch(function(){});
      }
      carregar();
      function desenhar(){
        var L=window.L;if(!L)return;
        quadro.hidden=false;nota.hidden=false;abrir.hidden=true;
        var sede=abrir.getAttribute('data-cd-sede').split(',').map(Number);
        var m=L.map(quadro,{scrollWheelZoom:false}).setView(sede,15);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
        // A sede é o ponto de referência: sem estabelecimentos, o mapa abre no Centro do Rio, em volta dela.
        var cs=document.createElement('div');cs.appendChild(el('strong','Sede da Cruz Vermelha Brasileira Rio de Janeiro'));cs.appendChild(document.createElement('br'));cs.appendChild(el('span','Praça da Cruz Vermelha, 10, Centro. A campanha começa aqui em volta.'));
        var ms=L.circleMarker(sede,{radius:11,color:'#1a202c',weight:3,fillColor:'#fff',fillOpacity:1}).addTo(m).bindPopup(cs);
        var area=[];
        pontos.forEach(function(p){
          var c=document.createElement('div');c.appendChild(el('strong',p.nome));c.appendChild(document.createElement('br'));
          c.appendChild(el('span',[p.endereco,p.bairro,p.cidade].filter(Boolean).join(', ')));
          L.circleMarker([p.lat,p.lng],{radius:9,color:'#990000',weight:2,fillColor:'#cc0000',fillOpacity:.85}).addTo(m).bindPopup(c);
          area.push([p.lat,p.lng]);
        });
        if(area.length)m.fitBounds(area.concat([sede]),{padding:[30,30],maxZoom:15});else ms.openPopup();
      }
      abrir.addEventListener('click',function(){
        if(window.L){desenhar();return;}
        abrir.disabled=true;abrir.textContent='Abrindo o mapa…';
        var c=document.createElement('link');c.rel='stylesheet';c.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';c.integrity='sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H';c.crossOrigin='anonymous';
        var j=document.createElement('script');j.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';j.integrity='sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH';j.crossOrigin='anonymous';
        j.onload=desenhar;j.onerror=function(){abrir.disabled=false;abrir.textContent='Não foi possível abrir o mapa. Tentar de novo';};
        // O programa só entra depois do estilo: sem o estilo aplicado, o mapa mede o quadro errado e o balão da sede sai fora do lugar.
        c.onload=c.onerror=function(){document.head.appendChild(j);};
        document.head.appendChild(c);
      });

      var f=s.querySelector('[data-cd-adesao]');if(!f)return;
      var r=f.querySelector('.cd-recado'),b=f.querySelector('button[type=submit]'),feito=s.querySelector('[data-cd-feito]');
      function dizer(tipo,texto){r.hidden=false;r.setAttribute('data-tipo',tipo);r.textContent=texto;}
      function marcado(nome){return f.querySelector('[name='+nome+']').checked;}
      function campo(nome){return f.querySelector('[name='+nome+']');}
      var zapDaPagina=s.querySelector('[data-cd-zap]');
      if(zapDaPagina){zapDaPagina.addEventListener('click',function(){if(typeof window.gtag==='function'){window.gtag('event','cadastro_pelo_whatsapp',{campanha:'desengasgo'});}});}
      // O CNPJ preenche nome e endereço com o que a Receita publica. O que a pessoa já digitou não é trocado.
      var notaDoCnpj=f.querySelector('#ce-cnpj-nota'),ultimoCnpj='',digitado={};
      ['nome','endereco','cidade','cep'].forEach(function(k){campo(k).addEventListener('input',function(){digitado[k]=true;});});
      function buscarCnpj(){
        var num=campo('cnpj').value.replace(/\\D/g,'');
        if(num.length!==14||num===ultimoCnpj)return;
        ultimoCnpj=num;notaDoCnpj.textContent='Buscando os dados na Receita Federal…';
        fetch(f.getAttribute('data-cd-cnpj')+'?cnpj='+num).then(function(x){return x.json();}).then(function(j){
          if(!j||!j.ok){notaDoCnpj.textContent=(j&&j.erro)||'Não encontramos este CNPJ agora. Preencha os dados à mão.';return;}
          if(!j.noEstado){notaDoCnpj.textContent='Este CNPJ é de '+(j.uf||'outro estado')+'. Por enquanto a campanha cadastra só estabelecimentos do estado do Rio de Janeiro.';return;}
          ['nome','endereco','cidade','cep'].forEach(function(k){if(j[k]&&!digitado[k])campo(k).value=j[k];});
          notaDoCnpj.textContent='Dados preenchidos com o que a Receita Federal publica. Confira e corrija o que for preciso.';
        }).catch(function(){notaDoCnpj.textContent='Não foi possível buscar os dados agora. Preencha à mão.';});
      }
      campo('cnpj').addEventListener('input',buscarCnpj);campo('cnpj').addEventListener('blur',buscarCnpj);
      function origem(){try{return typeof origemDaVisita==='function'?origemDaVisita():{};}catch(e){return {};}}
      f.addEventListener('submit',function(e){
        e.preventDefault();
        if(!f.reportValidity())return;
        var d={};new FormData(f).forEach(function(v,k){d[k]=v;});
        d.consentimento=marcado('consentimento');d.aceite='unico';
        var cel=String(d.telefone||'').replace(/\\D/g,'');
        if((cel.length===12||cel.length===13)&&cel.indexOf('55')===0)cel=cel.slice(2);
        if(cel.charAt(0)==='0')cel=cel.slice(1);
        var zap=/^[1-9][1-9]9\\d{8}$/.test(cel)||/^[1-9][1-9][6-9]\\d{7}$/.test(cel);
        var o=origem();if('medicao' in o){d.medicao=o.medicao;if(o.visita)d.visita=o.visita;}
        try{var ind=new URLSearchParams(location.search).get('indicacao');if(ind)d.indicacao=ind;}catch(e){}
        b.disabled=true;var antes=b.textContent;b.textContent='Cadastrando…';
        fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
          .then(function(x){return x.json().then(function(j){return{ok:x.ok,j:j};});})
          .then(function(x){
            if(!(x.ok&&x.j&&x.j.ok&&x.j.codigo)){
              if(x.ok&&x.j&&x.j.ok){dizer('ok',x.j.recado||'Cadastro recebido.');return;}
              dizer('erro',(x.j&&x.j.erro)||'Não foi possível cadastrar agora. Tente de novo em instantes.');return;
            }
            feito.textContent='';
            feito.appendChild(el('h3',x.j.repetido?'Este estabelecimento já está na campanha':x.j.confirmado?'Cadastro feito':'Falta um toque: confirme o cadastro'));
            if(x.j.recado&&x.j.recado!=='Cadastro recebido.'){feito.appendChild(el('p',x.j.recado));}
            if(!x.j.confirmado&&!x.j.repetido){
              feito.appendChild(el('p',x.j.emailEnviado?'Enviamos um e-mail para '+d.email+'. Abra e toque em “Confirmar o cadastro”.'+(x.j.whatsapp?' Se preferir, confirme pelo WhatsApp:':''):(x.j.whatsapp?'Confirme pelo WhatsApp: o botão abre a conversa com a mensagem pronta, é só enviar.':'O e-mail de confirmação não saiu agora. Escreva para contato@cruzvermelhariodejaneiro.org e a equipe confirma o cadastro.')));
              if(x.j.whatsapp){var pz=document.createElement('p'),z=el('a','Confirmar pelo WhatsApp');z.className='cd-botao cd-botao-cheio';z.href=x.j.whatsapp;z.rel='noopener';pz.appendChild(z);feito.appendChild(pz);}
              feito.appendChild(el('p','Sem a confirmação, as leituras do QR não contam e o estabelecimento não aparece no mapa.'));
            }
            var pc=document.createElement('p');pc.appendChild(document.createTextNode('Código de participação: '));pc.appendChild(el('code',x.j.codigo));feito.appendChild(pc);
            var pl=document.createElement('p'),a=el('a','Abrir o comprovante e o QR do cartaz');a.className='cd-botao '+(x.j.confirmado||x.j.repetido||!x.j.whatsapp?'cd-botao-cheio':'cd-botao-vazado');a.href=x.j.comprovante;pl.appendChild(a);feito.appendChild(pl);
            feito.appendChild(el('p','Depois de confirmar, afixe o cartaz e leia o QR com o seu celular: a primeira leitura ativa o cadastro. O cartaz pronto para imprimir, já com o QR, está no comprovante.'));
            var aviso=el('p','');feito.appendChild(aviso);
            feito.hidden=false;f.hidden=true;feito.focus();
            if(typeof window.gtag==='function'){window.gtag('event','sign_up',{campanha:'desengasgo'});}
            if(!x.j.repetido){
              var nl={email:d.email,nome:d.responsavel,consentimento:true,aceite:'unico',origem:'desengasgo',site:''};
              if(zap){nl.whatsapp=d.telefone;}
              fetch(f.getAttribute('data-cd-newsletter'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(nl)})
                .then(function(y){return y.json().then(function(k){return{ok:y.ok,k:k};});})
                .then(function(y){aviso.textContent=y.ok&&y.k&&y.k.ok?'Inscrição nas novidades: '+(y.k.recado||'feita.'):'A inscrição nas novidades não foi concluída: '+((y.k&&y.k.erro)||'tente de novo pela página inicial do site.');})
                .catch(function(){aviso.textContent='A inscrição nas novidades não foi concluída agora. O cadastro do estabelecimento está feito.';});
            }
            carregar();
          })
          .catch(function(){dizer('erro','Não foi possível cadastrar agora. Confira a conexão e tente de novo.');})
          .then(function(){b.disabled=false;b.textContent=antes;});
      });
    })();
    </script>`

function secaoDasPerguntas(urlDoCartaz: string): string {
  const perguntas: [string, string][] = [
    ['Meu bar ou restaurante precisa esperar a campanha para cumprir a lei?', `Não. O cartaz em PDF é gratuito: <a href="${urlDoCartaz}">baixe e imprima agora</a>. A campanha existe para levar o cartaz impresso e o treinamento a quem não vai fazer isso sozinho.`],
    ['O cartaz da campanha é o modelo oficial da lei?', 'Não existe modelo oficial ainda: a lei remete a forma do cartaz a um regulamento que não foi publicado. O nosso segue protocolos de primeiros socorros reconhecidos, e será ajustado se o regulamento pedir algo diferente.'],
    ['O apoio da empresa tem benefício fiscal?', 'Depende do regime tributário de cada empresa e da forma do apoio. Converse com a contabilidade da empresa antes; a filial informa os dados necessários na proposta.'],
    ['Quem recebe o dinheiro?', `A ${escapar(DADOS_DA_FILIAL.nome)}, CNPJ ${escapar(DADOS_DA_FILIAL.cnpj)}. O uso aparece nesta página, por destino, até o fechamento da campanha.`],
    ['Pessoa física pode ajudar?', 'Pode: imprimindo o cartaz e levando ao bar, à lanchonete ou à escola do seu bairro, e sendo voluntário nas entregas. O <a href="/voluntariado/">cadastro de voluntários</a> está aberto.'],
  ]
  return `<section class="cd-secao cd-suave" aria-labelledby="cd-perguntas">
      <div class="cd-dentro">
        <h2 id="cd-perguntas">Perguntas comuns</h2>
        <div class="cd-perguntas">
          ${perguntas.map(([p, r]) => `<details><summary>${escapar(p)}</summary><p>${r}</p></details>`).join('\n          ')}
        </div>
      </div>
    </section>`
}

/**
 * As páginas do site que explicam a lei e ensinam o desengasgo. A campanha só
 * apontava para o guia; sem estes links no texto, a busca não vê que as
 * páginas tratam do mesmo assunto. Só endereços que existem no ar.
 */
const LEITURAS: [string, string][] = [
  ['/rcp-e-manobra-de-heimlich/#engasgo', 'Manobra de Heimlich e desengasgo: passo a passo em adulto, criança e bebê'],
  ['/noticias/lei-15556-cartaz-de-desengasgo/', 'Lei 15.556/2026: o que diz a lei do cartaz de desengasgo'],
  ['/noticias/cartaz-de-desengasgo/', 'Cartaz de desengasgo: o que a lei pede e onde afixar'],
  ['/noticias/lei-do-engasgo-bares-e-restaurantes/', 'Cartaz de engasgo em bares e restaurantes: a lei federal e a da cidade do Rio'],
  ['/noticias/treinamento-de-desengasgo/', 'Treinamento de desengasgo: a lei obriga o restaurante?'],
  ['/noticias/recrutando-anjos/', 'Recrutando Anjos: o que é a campanha nacional da lei do engasgo'],
  ['/noticias/engasgo-em-adulto-o-que-fazer/', 'Engasgo em adulto: o que fazer e quando pedir ajuda'],
  ['/noticias/o-que-fazer-quando-o-bebe-engasga/', 'O que fazer quando o bebê engasga'],
]

function secaoDasLeituras(): string {
  return `<section class="cd-secao" aria-labelledby="cd-leia">
      <div class="cd-dentro">
        <h2 id="cd-leia">Entenda a lei e aprenda o desengasgo</h2>
        <p class="cd-sub">O cartaz lembra os passos; estas páginas explicam cada um, com as fontes.</p>
        <ul class="cd-leia">
          ${LEITURAS.map(([url, texto]) => `<li><a href="${url}">${escapar(texto)}</a></li>`).join('\n          ')}
        </ul>
      </div>
    </section>`
}

function secaoDasFontes(): string {
  return `<section class="cd-secao" aria-labelledby="cd-fontes">
      <div class="cd-dentro">
        <h2 id="cd-fontes">Fontes</h2>
        <ol class="cd-fontes">
          ${FONTES.map((f) => `<li><a href="${escapar(f.url)}" rel="noopener">${escapar(f.nome)}</a></li>`).join('\n          ')}
        </ol>
        <p class="cd-filial">${escapar(DADOS_DA_FILIAL.nome)} · CNPJ ${escapar(DADOS_DA_FILIAL.cnpj)} · ${escapar(DADOS_DA_FILIAL.endereco)}. Esta página não substitui treinamento presencial; numa emergência, ligue 192.</p>
      </div>
    </section>`
}

export function paginaDaCampanha(d: DadosDaCampanha): string {
  const agora = d.agora ?? new Date()
  const c = d.config
  const encerrada = Boolean(c.encerrada_em)
  const descricao = encerrada
    ? 'Campanha do Desengasgo da Cruz Vermelha Brasileira Rio de Janeiro: o que foi entregue, quem apoiou e a prestação de contas do fechamento.'
    : 'Baixe grátis o cartaz de desengasgo em PDF, em A4 e A3, para imprimir. A Lei 15.556 exige o cartaz em bares, restaurantes e lanchonetes a partir de 2027.'
  const comCartaz = Boolean(d.urlDasMiniaturas)
  const corpo = `<main id="conteudo" class="cd">
    ${barraDeAtalhos(d)}
    <div class="cd-topo">
      <div class="cd-dentro${comCartaz ? ' cd-topo-grade' : ''}">
        <div>
        <p class="cd-olho">${encerrada ? 'Campanha encerrada' : 'Campanha'}</p>
        <h1>${encerrada ? 'Campanha do Desengasgo: o que foi feito' : 'Um cartaz na parede pode salvar quem engasga'}</h1>
        ${encerrada ? `<div class="cd-aviso">
          <h2>Campanha encerrada em ${dia(c.encerrada_em!)}</h2>
          ${paragrafos(c.fechamento ?? '')}
          ${c.relatorio_url ? `<p><a href="${escapar(c.relatorio_url)}">Ler o relatório final</a></p>` : ''}
        </div>` : `<p class="cd-lead">A partir do fim de maio de 2027, bares, restaurantes e lanchonetes do Brasil terão de manter à vista o cartaz que ensina a desengasgar. A Cruz Vermelha Brasileira Rio de Janeiro quer que ele chegue a todos, de graça, e com gente treinada para usá-lo.</p>
        <p class="cd-botoes">${d.participacao ? '<a class="cd-botao cd-botao-cheio" href="#participar">Tenho um bar ou restaurante</a>' : comCartaz ? '' : `<a class="cd-botao cd-botao-cheio" href="${URL_DO_CARTAZ}">Baixar o cartaz grátis</a>`}${comCartaz ? `<a class="cd-botao ${d.participacao ? 'cd-botao-vazado' : 'cd-botao-cheio'}" href="#cartaz">Baixar o cartaz grátis</a>` : ''}<a class="cd-botao cd-botao-vazado" href="#apoiar">Quero que a minha empresa apoie</a></p>`}
        <p class="cd-atualizada">Página atualizada em ${diaPorExtenso(agora)}.</p>
        </div>${comCartaz ? `
        <a class="cd-topo-cartaz" href="#cartaz" aria-label="Ver os modelos do cartaz para baixar"><img src="${escapar(d.urlDasMiniaturas!)}/cartaz-em-pe.webp" alt="Cartaz de desengasgo da Cruz Vermelha Brasileira Rio de Janeiro, modelo em pé" width="560" height="791" decoding="async"><span>Grátis, em PDF</span></a>` : ''}
      </div>
    </div>
    ${secaoDoCartaz(d)}
    ${secaoDosNumeros(d)}
    ${secaoDaLei()}
    ${secaoDoQueFaz(comCartaz ? '#cartaz' : URL_DO_CARTAZ)}
    ${secaoDaParticipacao(d)}
    ${secaoDoApoio(d)}
    ${secaoDosApoiadores(d)}
    ${secaoDoCronograma(d)}
    ${secaoDasEntregas(d)}
    ${secaoDasContas(d)}
    ${secaoDoFormulario(d)}
    ${secaoDasPerguntas(comCartaz ? '#cartaz' : URL_DO_CARTAZ)}
    ${secaoDasLeituras()}
    ${secaoDasFontes()}
  </main>`.replace(/\n\s*\n/g, '\n')

  const origem = 'https://cruzvermelhariodejaneiro.org'
  return montarPaginaDoSite({
    titulo: encerrada ? 'Campanha do Desengasgo: prestação de contas' : 'Cartaz de desengasgo grátis em PDF: Campanha do Desengasgo',
    // A aba é o que a busca mostra: leva as palavras de quem procura o cartaz
    // (baixar, imprimir, PDF), e não só o nome da campanha.
    assuntoDaAba: encerrada ? TITULO_DA_CAMPANHA : 'Cartaz de desengasgo para baixar e imprimir em PDF',
    descricao,
    caminho: CAMINHO_DA_CAMPANHA,
    corpo,
    cssExtra: CSS,
    agora,
    indexar: d.indexar,
    scriptsDoFim: [SCRIPT_DOS_ATALHOS, encerrada ? '' : SCRIPT_DO_FORMULARIO, d.participacao ? SCRIPT_DA_PARTICIPACAO : ''].filter(Boolean).join('\n    ') || undefined,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        noDaOrganizacao(),
        noDoSite(),
        {
          '@type': 'WebPage',
          '@id': `${origem}${CAMINHO_DA_CAMPANHA}#pagina`,
          url: `${origem}${CAMINHO_DA_CAMPANHA}`,
          name: encerrada ? `${TITULO_DA_CAMPANHA} | ${NOME_DO_SITE}` : `Cartaz de desengasgo para baixar e imprimir em PDF | ${TITULO_DA_CAMPANHA}`,
          description: descricao,
          inLanguage: 'pt-BR',
          dateModified: agora.toISOString(),
          isPartOf: { '@id': `${origem}/#site` },
          about: { '@id': `${origem}/#organizacao` },
        },
      ],
    },
  })
}

/** .htaccess da pasta da campanha: HTML sempre revalidado e logos com cache longo (o nome muda com o conteúdo). */
export function htaccessDaCampanha(dominioDoPalacio = 'palacio.cruzvermelhariodejaneiro.org'): string {
  return `# Gerado pelo Palácio Virtual — cruzvermelhariodejaneiro.org
# HTML sempre revalidado: os números mudam a cada entrega.
<IfModule mod_headers.c>
  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache, must-revalidate"
  </FilesMatch>
  <FilesMatch "\\.(png|jpg|webp)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>
</IfModule>
# Os endereços curtos do cartaz: a leitura do QR (c/) e o comprovante (p/).
# Quem conta a leitura e mostra o comprovante é o Palácio.
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteRule ^c/([A-Za-z0-9]{6})/?$ https://${dominioDoPalacio}/api/publico/campanha/c/$1 [R=302,L]
  RewriteRule ^p/([A-Za-z0-9]{6})/?$ https://${dominioDoPalacio}/api/publico/campanha/participante/$1 [R=302,L]
  # O download do cartaz da vitrine da página: a arte fica no Palácio.
  RewriteRule ^cartaz/([a-z0-9-]{3,40})\\.pdf$ https://${dominioDoPalacio}/api/publico/campanha/modelo?m=$1 [R=302,L]
</IfModule>
`
}
