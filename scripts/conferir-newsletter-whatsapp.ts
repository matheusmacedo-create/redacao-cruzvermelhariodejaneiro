/**
 * Confere a normalização do WhatsApp das caixas de material e as colunas novas do CSV (29/11/2026).
 * Rodar: npx tsx scripts/conferir-newsletter-whatsapp.ts
 */
import { normalizarWhatsapp, textosDoAceite, TEXTO_DO_CONSENTIMENTO, TEXTO_DO_CONSENTIMENTO_UNICO, TEXTO_DO_CONSENTIMENTO_WHATSAPP } from '../lib/newsletter/inscricao'
import { montarCsv } from '../lib/newsletter/csv'
import { KIT_DE_EMERGENCIA, MANUAL_DE_IDENTIDADE, urlDaListaDaFamilia } from '../lib/newsletter/materiais'
import { emailDoMaterial } from '../lib/newsletter/modelo'
import { blocoLigado } from '../lib/site/formulario-newsletter'

let falhas = 0
function igual(nome: string, obtido: unknown, esperado: unknown) {
  const ok = obtido === esperado
  if (!ok) falhas++
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome}${ok ? '' : `: obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`}`)
}

// O que as pessoas digitam.
igual('com parênteses e traço', normalizarWhatsapp('(21) 98765-4321'), '5521987654321')
igual('só dígitos', normalizarWhatsapp('21987654321'), '5521987654321')
igual('com +55', normalizarWhatsapp('+55 21 98765 4321'), '5521987654321')
igual('com 55 colado', normalizarWhatsapp('5521987654321'), '5521987654321')
igual('zero antes do DDD', normalizarWhatsapp('021 98765-4321'), '5521987654321')
igual('celular antigo ganha o 9', normalizarWhatsapp('21 8765-4321'), '5521987654321')
igual('DDD 55 não é confundido com o código do país', normalizarWhatsapp('55 99876-5432'), '5555998765432')
// Campo opcional.
igual('vazio', normalizarWhatsapp(''), '')
igual('só espaços', normalizarWhatsapp('   '), '')
igual('ausente', normalizarWhatsapp(undefined), '')
// O que não serve.
igual('fixo', normalizarWhatsapp('(21) 2222-3333'), null)
igual('sem DDD', normalizarWhatsapp('98765-4321'), null)
igual('dígito a mais', normalizarWhatsapp('219876543210'), null)
igual('DDD com zero', normalizarWhatsapp('10 98765-4321'), null)
igual('texto', normalizarWhatsapp('não tenho'), null)
igual('não é texto', normalizarWhatsapp(21987654321), null)
// O que sai tem de passar na regra do banco (a migração cvrj_newsletter_whatsapp).
igual('formato do banco', /^55[1-9][1-9]9[0-9]{8}$/.test(normalizarWhatsapp('21 98765-4321') ?? ''), true)
igual('o aceite cita o canal', TEXTO_DO_CONSENTIMENTO_WHATSAPP.includes('WhatsApp'), true)

// O aceite único do convite em janela do site: uma caixa, um texto, gravado nas duas colunas.
igual('aceite único cita os dois canais', TEXTO_DO_CONSENTIMENTO_UNICO.includes('WhatsApp') && TEXTO_DO_CONSENTIMENTO_UNICO.includes('e-mail'), true)
igual('aceite único diz como parar nos dois', TEXTO_DO_CONSENTIMENTO_UNICO.includes('respondendo') && TEXTO_DO_CONSENTIMENTO_UNICO.includes('link'), true)
igual('único com número: e-mail', textosDoAceite('unico', true).email, TEXTO_DO_CONSENTIMENTO_UNICO)
igual('único com número: WhatsApp', textosDoAceite('unico', true).whatsapp, TEXTO_DO_CONSENTIMENTO_UNICO)
igual('único sem número não vale', textosDoAceite('unico', false).email, TEXTO_DO_CONSENTIMENTO)
igual('único sem número não dispensa a caixa do WhatsApp', textosDoAceite('unico', false).unico, false)
igual('sem o campo, textos separados', textosDoAceite(undefined, true).whatsapp, TEXTO_DO_CONSENTIMENTO_WHATSAPP)
igual('valor estranho, textos separados', textosDoAceite(true, true).unico, false)
igual('material fica com o texto dele', textosDoAceite('unico', true, 'texto do material').email, 'texto do material')
igual('material não aceita o único', textosDoAceite('unico', true, 'texto do material').unico, false)

const base = { email: 'a@b.org', nome: 'Ana', estado: 'confirmado', origem: 'materia', created_at: '2026-11-29T12:00:00Z', confirmado_em: null, descadastrado_em: null, consentimento_texto: 't', consentimento_ip: null }
const csv = montarCsv([{ ...base, whatsapp: '5521987654321', whatsapp_consentido_em: '2026-11-29T12:00:00Z', whatsapp_consentimento_texto: 'x' }, base])
const [cab, l1, l2] = csv.replace('﻿', '').trim().split('\r\n')
igual('CSV: cabeçalho ganha o WhatsApp', cab.endsWith('WhatsApp;WhatsApp (autorizado em);WhatsApp (texto aceito)'), true)
igual('CSV: linha com número', l1.endsWith('5521987654321;2026-11-29 12:00:00;x'), true)
igual('CSV: linha sem número fica vazia', l2.endsWith(';;;'), true)

// A lista do kit montada para a família: só o kit, só no formato certo, e o link entra na mensagem.
const url = urlDaListaDaFamilia(KIT_DE_EMERGENCIA, '4-1-0-1')
igual('lista: endereço', url, 'https://cruzvermelhariodejaneiro.org/kit-de-emergencia/?lista=4-1-0-1#minha-lista')
igual('lista: 12 pessoas vale', urlDaListaDaFamilia(KIT_DE_EMERGENCIA, '12-0-0-0') !== null, true)
igual('lista: 13 pessoas não', urlDaListaDaFamilia(KIT_DE_EMERGENCIA, '13-0-0-0'), null)
igual('lista: zero pessoas não', urlDaListaDaFamilia(KIT_DE_EMERGENCIA, '0-0-0-0'), null)
igual('lista: texto forjado não', urlDaListaDaFamilia(KIT_DE_EMERGENCIA, '4-1-0-1"><script>'), null)
igual('lista: outro material não', urlDaListaDaFamilia(MANUAL_DE_IDENTIDADE, '4-1-0-1'), null)
igual('lista: ausente', urlDaListaDaFamilia(KIT_DE_EMERGENCIA, undefined), null)
const saida = 'https://palacio.cruzvermelhariodejaneiro.org/newsletter/sair?t=' + 'b'.repeat(48)
const com = emailDoMaterial({ material: KIT_DE_EMERGENCIA, urlBaixar: KIT_DE_EMERGENCIA.arquivo, urlDeSaida: saida, entraDireto: true, urlDaLista: url })
const sem = emailDoMaterial({ material: KIT_DE_EMERGENCIA, urlBaixar: KIT_DE_EMERGENCIA.arquivo, urlDeSaida: saida, entraDireto: true })
igual('mensagem com lista: link no HTML', com.html.includes('?lista=4-1-0-1#minha-lista'), true)
igual('mensagem com lista: link no texto', com.texto.includes('?lista=4-1-0-1#minha-lista'), true)
igual('mensagem com lista: o PDF continua', com.html.includes(KIT_DE_EMERGENCIA.arquivo), true)
igual('mensagem sem lista: nada muda', sem.html.includes('lista da minha família') || sem.texto.includes('?lista='), false)

// A home mede a inscrição aceita como as outras caixas: material_pedido (o que o Google Ads conta) e, com número,
// whatsapp_deixado. Nada disso pode sair no erro.
const home = blocoLigado('https://palacio.cruzvermelhariodejaneiro.org/api/newsletter/inscrever')
const sucesso = home.slice(home.indexOf('if(resp&&resp.ok){'), home.indexOf('else{r.setAttribute'))
igual('home: material_pedido no sucesso', sucesso.includes("window.gtag('event','material_pedido',{origem:'home',tipo:'newsletter'})"), true)
igual('home: whatsapp_deixado só com número', sucesso.includes("if(/[0-9]/.test(String(d.get('whatsapp')||'')))window.gtag('event','whatsapp_deixado',{origem:'home'})"), true)
igual('home: nada medido no erro', home.slice(home.indexOf('else{r.setAttribute')).includes('material_pedido'), false)
// Origem da visita (30/11/2026): a home manda medicao e visita, lidas antes do envio, como as caixas das matérias.
igual('home: leva a função da origem da visita', (home.match(/function origemDaVisita\(\)/g) ?? []).length, 1)
igual('home: o pedido leva medicao e visita', home.includes(",medicao:o.medicao,visita:o.visita})})") && home.indexOf('o=origemDaVisita()') < home.indexOf('fetch(f.action'), true)

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
