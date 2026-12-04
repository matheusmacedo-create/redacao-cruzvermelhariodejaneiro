/**
 * Confere de onde veio cada inscrição da newsletter (origemDaInscricao, em lib/newsletter/inscricao.ts): o valor que a
 * rota grava em newsletter_inscritos.origem. Desde 02/12/2026 o site manda também "voluntariado" (cadastro de
 * voluntário) e "popup" (convite em janela). Rodar: npx tsx scripts/conferir-newsletter-origens.ts
 */
import { origemDaInscricao, ORIGENS_PEDIDAS } from '../lib/newsletter/inscricao'

let falhas = 0
function ok(condicao: boolean, nome: string) { if (!condicao) falhas++; console.log(`${condicao ? 'ok  ' : 'FALHA'} ${nome}`) }

ok(origemDaInscricao(undefined, false) === 'home', 'sem origem: home (o formulário da página inicial)')
ok(origemDaInscricao('', false) === 'home', 'origem vazia: home')
ok(origemDaInscricao('materia', false) === 'materia', '"Receba as notícias" das matérias: materia')
ok(origemDaInscricao('voluntariado', false) === 'voluntariado', 'cadastro de voluntário: voluntariado')
ok(origemDaInscricao('popup', false) === 'popup', 'convite em janela do site: popup')
ok(origemDaInscricao(' popup ', false) === 'popup', 'espaço em volta não atrapalha')
ok(origemDaInscricao('desengasgo', false) === 'desengasgo', 'cadastro de estabelecimento na Campanha do Desengasgo: desengasgo')
ok(origemDaInscricao('voluntariado', true) === 'materia', 'pedido de material é sempre materia')
ok(origemDaInscricao(undefined, true) === 'materia', 'material sem origem: materia')
ok(origemDaInscricao('manual', false) === 'home', 'manual só pela tela da equipe, nunca pela rota pública')
ok(origemDaInscricao('importado', false) === 'home', 'importado também não vem pela rota pública')
ok(origemDaInscricao('Popup', false) === 'home', 'maiúscula não é o valor combinado: home')
ok(origemDaInscricao({ origem: 'popup' }, false) === 'home', 'valor que não é texto: home')

// A regra do banco (migração 20261204200000_cvrj_captacao_estabelecimentos) aceita estes valores, e a rota
// não pode gravar nenhum fora dela.
const DO_BANCO = ['home', 'materia', 'pagina', 'importado', 'manual', 'voluntariado', 'popup', 'desengasgo']
ok(ORIGENS_PEDIDAS.every((o) => DO_BANCO.includes(o)), 'toda origem aceita pela rota existe na regra do banco')

console.log(falhas ? `\n${falhas} falha(s)` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
