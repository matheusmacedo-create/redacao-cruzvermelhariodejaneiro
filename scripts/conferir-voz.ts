// Confere as regras puras da voz da instituição (lib/voz) e o "Ouça esta matéria" da página. Sem rede e sem banco.
// Uso: npx tsx scripts/conferir-voz.ts
import {
  FECHO_DO_AUDIO_CORTADO, MINIMO_DO_WHATSAPP, MODELO_DO_WHATSAPP, TAMANHO_DO_TRECHO, TETOS_DE_AUDIO_POR_DIA, TETO_DO_AUDIO_PEDIDO, TETO_DO_WHATSAPP, audioNoTeto, daTempoDoAudio, pedeRespostaEmAudio, encurtarParaFalar, dividirEmTrechos, ehAudioDeNarracao, ehMp3, ehOgg, lerConfigDaVoz, textoParaFalarNoWhatsapp, textoParaNarrar,
} from '../lib/voz/regras'
import { nomeDoAudio } from '../lib/voz/nome-do-audio'
import { montarPaginaDoArtigo } from '../lib/site/artigo-html'
import { problemasDaPagina } from '../lib/site/guarda-da-pagina'

let erros = 0
let casos = 0
const conferir = (ok: boolean, m: string) => { casos++; if (!ok) { erros++; console.error('✗', m) } }
const semEspaco = (t: string) => t.replace(/\s+/g, '')

// ---------------------------------------------------------------- o texto da matéria
const corpo = [
  '![Voluntários na sede](https://exemplo.invalido/foto.jpg)',
  'A filial abriu as inscrições para o curso de [primeiros socorros](https://cruzvermelhariodejaneiro.org/cursos/) neste sábado',
  '## Como participar',
  '- Leve um documento com foto\n- Chegue 15 minutos antes',
  '> A formação salva vidas, disse a coordenadora.',
  'Mais em https://cruzvermelhariodejaneiro.org/noticias/ e no site.',
].join('\n\n')
const narrado = textoParaNarrar({ titulo: 'Curso de primeiros socorros', subtitulo: 'Inscrições abertas', corpo })
conferir(narrado.startsWith('Curso de primeiros socorros.\n\nInscrições abertas.'), `título e linha fina primeiro, com ponto: ${JSON.stringify(narrado.slice(0, 60))}`)
conferir(!/https?:|www\.|\.jpg|!\[|\]\(/.test(narrado), `sem endereço, foto nem Markdown: ${narrado}`)
conferir(narrado.includes('primeiros socorros neste sábado.'), 'o texto do link fica, o endereço sai')
conferir(narrado.includes('Leve um documento com foto. Chegue 15 minutos antes.'), `lista vira frases: ${narrado}`)
conferir(narrado.includes('Como participar.'), 'intertítulo entra, com ponto')
conferir(!narrado.includes('Voluntários na sede'), 'a legenda da foto não é lida')
conferir(textoParaNarrar({ titulo: '  ', corpo: '' }) === '', 'matéria vazia: nada a narrar')

// ---------------------------------------------------------------- os trechos
const paragrafo = (n: number) => `Parágrafo ${n}. ` + 'A Cruz Vermelha atua no Rio de Janeiro com voluntários formados na sede. '.repeat(20)
const longo = Array.from({ length: 30 }, (_, i) => paragrafo(i + 1)).join('\n\n')
const trechos = dividirEmTrechos(longo)
conferir(trechos.length > 1, 'texto longo vira vários trechos')
conferir(trechos.every((t) => t.length <= TAMANHO_DO_TRECHO), `nenhum trecho passa do tamanho: ${Math.max(...trechos.map((t) => t.length))}`)
conferir(semEspaco(trechos.join('')) === semEspaco(longo), 'nada se perde nem se repete entre os trechos')
conferir(trechos.every((t) => /^Parágrafo \d+\./.test(t)), 'o corte cai no começo de parágrafo')
const gigante = 'Frase com bastante coisa dentro dela para encher. '.repeat(400)
const deGigante = dividirEmTrechos(gigante, 1000)
conferir(deGigante.every((t) => t.length <= 1000) && semEspaco(deGigante.join('')) === semEspaco(gigante), 'parágrafo gigante é cortado em frases sem perda')
const semPonto = 'palavra '.repeat(1000).trim()
const deSemPonto = dividirEmTrechos(semPonto, 500)
conferir(deSemPonto.every((t) => t.length <= 500) && semEspaco(deSemPonto.join('')) === semEspaco(semPonto), 'frase sem ponto é cortada no espaço sem perda')
conferir(dividirEmTrechos('').length === 0, 'texto vazio: nenhum trecho')
conferir(dividirEmTrechos('Curto.').length === 1, 'texto curto: um trecho')

// ---------------------------------------------------------------- o nome do arquivo
const n1 = nomeDoAudio('texto', 'voz12345', 'eleven_v4')
conferir(ehAudioDeNarracao(n1), `nome no padrão: ${n1}`)
conferir(nomeDoAudio('texto', 'voz12345', 'eleven_v4') === n1, 'mesmo texto, mesmo nome (republicar não gasta)')
conferir(nomeDoAudio('texto editado', 'voz12345', 'eleven_v4') !== n1, 'texto mudou, nome muda')
conferir(nomeDoAudio('texto', 'outraVoz99', 'eleven_v4') !== n1, 'voz mudou, nome muda')
conferir(nomeDoAudio('texto', 'voz12345', 'eleven_flash_v2_5') !== n1, 'modelo mudou, nome muda')
conferir(!ehAudioDeNarracao('index.html') && !ehAudioDeNarracao('../ouvir-aaaaaaaaaaaa.mp3') && !ehAudioDeNarracao('ouvir-AAAAAAAAAAAA.mp3'), 'só o padrão exato é narração')

// ---------------------------------------------------------------- o que se fala no WhatsApp
const resposta = 'Você tem *2 aprovações* pendentes:\n1. Matéria da campanha de inverno\n2. Post do Dia do Voluntário\nAbra em https://palacio.cruzvermelhariodejaneiro.org/aprovacoes 👍'
const falada = textoParaFalarNoWhatsapp(resposta)
conferir(falada !== null && !/https?:|\*|👍/.test(falada), `sem link, marcação nem emoji: ${falada}`)
conferir(Boolean(falada?.includes('Matéria da campanha de inverno. Post do Dia do Voluntário.')), `itens viram frases: ${falada}`)
conferir(textoParaFalarNoWhatsapp('Pronto.') === null, 'curto demais não vira áudio')
const comprida = Array.from({ length: 30 }, (_, i) => `A frase número ${['um', 'dois', 'três'][i % 3]} da resposta comprida do assistente.`).join(' ')
const curta = textoParaFalarNoWhatsapp(comprida)
conferir(curta !== null && curta.length <= TETO_DO_WHATSAPP, `resposta longa vira fala de até ${TETO_DO_WHATSAPP}: ${curta?.length}`)
conferir(Boolean(curta?.endsWith(FECHO_DO_AUDIO_CORTADO)) && Boolean(curta?.startsWith('A frase número um da resposta comprida do assistente.')), `corta em fim de frase, com o fecho: ${curta}`)
const semPontoLongo = encurtarParaFalar('palavra '.repeat(80).trim())
conferir(semPontoLongo.length <= TETO_DO_WHATSAPP && semPontoLongo.includes('…') && semPontoLongo.endsWith(FECHO_DO_AUDIO_CORTADO), `frase única longa corta no espaço, com reticências: ${semPontoLongo.length}`)
// O ponto entre números ("R$ 1.500", "3.2") não termina a frase. O "R$ 1." cabe no teto e o "500" não: antes, a
// fala parava em "R$ 1.".
const valorNoTeto = encurtarParaFalar(`${'Uma frase. '.repeat(27)}R$ 1.500 de repasse para a filial. ${'Mais texto depois. '.repeat(4)}`)
conferir(valorNoTeto === `${'Uma frase. '.repeat(27).trim()} ${FECHO_DO_AUDIO_CORTADO}`, `o corte para antes do valor, sem "R$ 1.": ${valorNoTeto.slice(-90)}`)
// O mesmo texto com o valor sem ponto chega até o valor: o corte acima cai de fato no ponto do milhar.
conferir(encurtarParaFalar(`${'Uma frase. '.repeat(27)}R$ 1 de repasse. ${'Mais texto depois. '.repeat(4)}`).includes('R$ 1 de repasse.'), 'o caso do milhar cai no limite do corte')
conferir(textoParaFalarNoWhatsapp('Pronto, sua mensagem foi enviada para a Ana.') === null, `abaixo de ${MINIMO_DO_WHATSAPP} caracteres fica só no texto`)
conferir(!audioNoTeto({ pessoa: 0, espaco: 0 }) && audioNoTeto({ pessoa: TETOS_DE_AUDIO_POR_DIA.pessoa, espaco: 0 }) && audioNoTeto({ pessoa: 0, espaco: TETOS_DE_AUDIO_POR_DIA.espaco }), 'teto do dia: da pessoa e do espaço')
conferir(audioNoTeto({ pessoa: null, espaco: 0 }) && audioNoTeto({ pessoa: 0, espaco: null }), 'sem conseguir contar, não manda (sem conta, sem gasto)')
conferir(MODELO_DO_WHATSAPP === 'eleven_flash_v2_5', 'WhatsApp no modelo mais barato')
conferir(textoParaFalarNoWhatsapp('Seu código é 482 913 e o protocolo 2026-10-23-0042-7781.') === null, 'quase só número não vira áudio')
conferir(textoParaFalarNoWhatsapp('https://palacio.cruzvermelhariodejaneiro.org/chamados/123') === null, 'só um link não vira áudio')

// ---------------------------------------------------------------- formatos
conferir(ehOgg(Uint8Array.from([0x4f, 0x67, 0x67, 0x53, 0x00])), 'OggS é Ogg')
conferir(!ehOgg(Uint8Array.from([0x49, 0x44, 0x33, 0x04, 0x00])), 'ID3 não é Ogg')
conferir(ehMp3(Uint8Array.from([0x49, 0x44, 0x33, 0x04])) && ehMp3(Uint8Array.from([0xff, 0xfb, 0x90])), 'ID3 e quadro de sincronia são MP3')
conferir(!ehMp3(Uint8Array.from([0x4f, 0x67, 0x67, 0x53])), 'Ogg não é MP3')

// ---------------------------------------------------------------- a configuração da tela
conferir(lerConfigDaVoz({ materias: true }).ok === false, 'ligar sem voz é recusado')
conferir(lerConfigDaVoz({ vozId: '../etc', materias: false }).ok === false, 'id de voz inválido é recusado')
conferir(lerConfigDaVoz({ vozId: '21m00Tcm4TlvDq8ikWAM', modelo: 'gpt-4' }).ok === false, 'modelo desconhecido é recusado')
const lida = lerConfigDaVoz({ vozId: '21m00Tcm4TlvDq8ikWAM', vozNome: '  Rachel  ', materias: true, whatsapp: 'sim' })
conferir(lida.ok && lida.valor.materias && !lida.valor.whatsapp && lida.valor.modelo === 'eleven_v4' && lida.valor.vozNome === 'Rachel', 'leitura padrão (só true liga; modelo padrão; nome limpo)')
conferir(lerConfigDaVoz({}).ok, 'tudo desligado e sem voz vale')

// ---------------------------------------------------------------- a página
const base = { titulo: 'Curso de primeiros socorros', subtitulo: 'Inscrições abertas', corpo: 'A filial abriu as inscrições.', slug: 'curso', baseUrl: 'https://cruzvermelhariodejaneiro.org/noticias', publicadoEm: new Date('2026-10-23T12:00:00Z') }
const comAudio = montarPaginaDoArtigo({ ...base, audio: { nome: n1 } })
const semAudio0 = () => montarPaginaDoArtigo(base)
conferir(comAudio.includes(`<audio controls preload="none" src="${n1}">`), 'a página toca o MP3 da própria pasta')
conferir(comAudio.includes('Ouça esta matéria') && comAudio.includes('voz gerada por inteligência artificial'), 'título e aviso de IA')
conferir(comAudio.includes('"AudioObject"') && comAudio.includes(`https://cruzvermelhariodejaneiro.org/noticias/curso/${n1}`), 'JSON-LD com o áudio no endereço público')
conferir(['1', '1.25', '1.5', '2'].every((v) => comAudio.includes(`data-velocidade="${v}"`)) && comAudio.includes('1,25×') && comAudio.includes('playbackRate'), 'botões de velocidade e o script deles')
conferir(comAudio.includes('data-velocidade="1" aria-pressed="true"'), 'começa em 1×, marcado')
conferir(['audio_play', 'audio_25', 'audio_50', 'audio_75', 'audio_completo', 'audio_velocidade'].every((e) => comAudio.includes(`'${e}'`)) && comAudio.includes("window.gtag('event', nome)"),
  'medição do áudio: play, 25/50/75%, completo e velocidade pelo gtag do site')
conferir(!semAudio0().includes('audio_play'), 'sem narração, sem a medição do áudio')
conferir(problemasDaPagina(comAudio).length === 0, `a guarda da página aceita: ${problemasDaPagina(comAudio).join('; ')}`)
const semAudio = montarPaginaDoArtigo(base)
conferir(!semAudio.includes('<audio') && !semAudio.includes('news-ouvir') && !semAudio.includes('playbackRate'), 'sem narração, nada de player, CSS nem script dele')
const malicioso = montarPaginaDoArtigo({ ...base, audio: { nome: '"><script>alert(1)</script>.mp3' } })
conferir(!malicioso.includes('<audio') && !malicioso.includes('alert(1)'), 'nome fora do padrão não entra na página')

// O áudio pedido por escrito (16/12/2026): o pedido explícito vale; falar DE áudio, não.
for (const t of ['responde em áudio', 'me explica por áudio como abrir um chamado', 'pode mandar num áudio?', 'manda um áudio', 'quero ouvir',
  'o que tenho hoje? responde em áudio', 'me fala por mensagem de voz', 'grava um audiozinho explicando',
  // Revisão do PR 465: o infinitivo pedido, a negação de outra frase e o pedido no fim de uma mensagem longa.
  'pode me mandar um áudio?', 'pode enviar um áudio explicando', 'Não entendi. Me explica por áudio?',
  'prefiro ouvir em vez de ler', 'quero ouvir, pode ser?', 'lê em voz alta pra mim', 'Não. Me explica por áudio', 'já manda em áudio', 'me explica isso no áudio', 'o senhor me manda um áudio?', 'a senhora me explica por áudio?', 'e o resto manda em áudio', 'posso pedir pra você responder em áudio?', 'dá pra responder em áudio?', 'eu quero ouvir', 'eu quero a resposta em áudio', 'eu prefiro ouvir', 'queria a resposta em áudio', `${'Bom dia, tudo certo por aí? '.repeat(45)}responde em áudio`, 'conta por áudio o que houve', 'fala por áudio comigo', 'me conta por áudio']) conferir(pedeRespostaEmAudio(t), `pede áudio: "${t}"`)
for (const t of ['o áudio da matéria não toca', 'recebi o áudio da Maria', 'a Ana mandou por áudio o pedido de ontem', 'quais são meus avisos?', 'áudio', '',
  'não precisa responder em áudio', 'não precisa me mandar um áudio', 'não quero ouvir', 'nem manda áudio, só escreve', 'o locutor fala no áudio da matéria', 'vou te mandar um áudio agora', 'já vou responder em áudio',
  'vou falar por áudio depois', 'posso ouvir sua proposta amanhã', 'quero ouvir o podcast da Cruz Vermelha', 'o professor fala em voz alta',
  'Não quero que você me mande um áudio', 'me conta o que o cara falou no áudio ontem', 'me explica. A Ana falou no áudio ontem', 'acabei de mandar um áudio',
  // Quarta rodada: a recusa com "é preciso" e "é necessário".
  'Não é preciso mandar áudio', 'não é necessário responder em áudio', 'não é preciso me mandar um áudio',
  // Quinta rodada: o áudio de outra pessoa, contado na terceira pessoa.
  'Minha mãe manda um áudio toda manhã', 'Meu filho fala por áudio', 'ela manda um áudio', 'pede pra ela me mandar um áudio', 'minha chefe sempre manda um áudio', 'meu filho pode mandar um áudio',
  // Oitava rodada: quem pergunta se pode mandar o áudio não pede a resposta em áudio.
  'Posso mandar um áudio?', 'posso te mandar um áudio?', 'posso falar por áudio?', 'dá pra eu mandar por áudio?', 'eu posso gravar um áudio?',
  // Décima rodada: "conta" e "fala" com o artigo ou o possessivo antes são o nome, não o verbo.
  'Minha conta por áudio chegou', 'Sua fala por áudio ficou ótima', 'a conta em áudio do mês']) {
  conferir(!pedeRespostaEmAudio(t), `não pede áudio: "${t}"`)
}
{
  const longa = 'Você tem três avisos hoje. O primeiro é a aprovação da matéria sobre a campanha de vacinação. O segundo é um chamado da TI sobre a impressora. O terceiro é a reunião de coordenação às três da tarde. '.repeat(5)
  const resumo = textoParaFalarNoWhatsapp(longa)
  const pedida = textoParaFalarNoWhatsapp(longa, { teto: TETO_DO_AUDIO_PEDIDO })
  conferir(resumo !== null && resumo.length <= TETO_DO_WHATSAPP, `sem pedido, o áudio é o começo (${resumo?.length})`)
  conferir(pedida !== null && pedida.length <= TETO_DO_AUDIO_PEDIDO && pedida.length > TETO_DO_WHATSAPP * 2 && pedida.endsWith(FECHO_DO_AUDIO_CORTADO), `pedido, o áudio vai mais longe (${pedida?.length})`)
  // Revisão do PR 465 (nona rodada): o áudio pedido, mais longo, só começa com o tempo de gravá-lo inteiro no turno.
  const comum = textoParaFalarNoWhatsapp(longa) ?? ''
  conferir(daTempoDoAudio(13_000, comum), 'o áudio comum começa com 13 s sobrando')
  conferir(!daTempoDoAudio(11_000, comum), 'o áudio comum não começa com 11 s sobrando')
  conferir(!daTempoDoAudio(13_000, pedida ?? ''), `o áudio pedido (${pedida?.length} caracteres) não começa com 13 s sobrando`)
  conferir(daTempoDoAudio(21_000, pedida ?? ''), 'o áudio pedido começa com 21 s sobrando')
}

console.log(erros ? `${erros} erro(s) em ${casos} casos` : `ok: ${casos} casos`)
process.exit(erros ? 1 : 0)
