/**
 * Confere a normalização do WhatsApp das caixas de material e as colunas novas do CSV (29/11/2026).
 * Rodar: npx tsx scripts/conferir-newsletter-whatsapp.ts
 */
import { normalizarWhatsapp, TEXTO_DO_CONSENTIMENTO_WHATSAPP } from '../lib/newsletter/inscricao'
import { montarCsv } from '../lib/newsletter/csv'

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

const base = { email: 'a@b.org', nome: 'Ana', estado: 'confirmado', origem: 'materia', created_at: '2026-11-29T12:00:00Z', confirmado_em: null, descadastrado_em: null, consentimento_texto: 't', consentimento_ip: null }
const csv = montarCsv([{ ...base, whatsapp: '5521987654321', whatsapp_consentido_em: '2026-11-29T12:00:00Z', whatsapp_consentimento_texto: 'x' }, base])
const [cab, l1, l2] = csv.replace('﻿', '').trim().split('\r\n')
igual('CSV: cabeçalho ganha o WhatsApp', cab.endsWith('WhatsApp;WhatsApp (autorizado em);WhatsApp (texto aceito)'), true)
igual('CSV: linha com número', l1.endsWith('5521987654321;2026-11-29 12:00:00;x'), true)
igual('CSV: linha sem número fica vazia', l2.endsWith(';;;'), true)

if (falhas) { console.error(`\n${falhas} falha(s)`); process.exit(1) }
console.log('\ntudo certo')
