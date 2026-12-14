/**
 * Simula a coleta do Acervo 2026 pelo WhatsApp, sem banco e sem rede: `npx tsx scripts/conferir-coleta.ts`.
 * A Kapso, o Drive, a planilha e o banco são de mentira (em memória), mas com as mesmas travas do banco
 * de verdade (message_id único, um lote aberto por número, fechar só se ainda é a última mídia).
 * O tempo corre mil vezes mais rápido: a janela de 30 s dura 30 ms. Sai com código 1 se algo estiver errado.
 */
import { lerEventoDaKapso, type MensagemRecebida } from '../lib/whatsapp/regras'
import {
  ARQUIVOS_POR_DIA, parouNoTeto, BOTAO_NAO, BOTAO_SIM, COLUNAS_DA_PLANILHA, PERGUNTA_DO_ANO, TEXTO_ANOTADO, coletaAtende, ehMidiaDaColeta, idDoGoogle, lerBotaoDaColeta, lerConfigDaColeta, lerPiloto,
  linhaDaPlanilha, nomeDoArquivoDaColeta, telefoneNoLog, textoDoLote, textoDoPrimeiroLote, type ConfigDaColeta, type Saida,
} from '../lib/whatsapp/coleta-regras'
import { TEXTO_NAO_GUARDOU, fecharDepois, receber, responderBotao, type Conclusao, type NovaEntrada, type Portas } from '../lib/whatsapp/coleta-nucleo'

let falhas = 0
function igual<T>(obtido: T, esperado: T, rotulo: string) {
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) {
    falhas++
    console.error(`✗ ${rotulo}\n   esperado: ${JSON.stringify(esperado)}\n   obtido:   ${JSON.stringify(obtido)}`)
  }
}

// ------------------------------------------------------------------ o mundo de mentira

type Entrada = NovaEntrada & { id: string; seq: number; loteId: string | null; conclusao: Conclusao | null }
type Lote = { id: string; numero: string; ultimaSeq: number; fechado: boolean; perguntou: boolean; eh2026: 'sim' | 'nao' | null }

function mundo(opcoes: { falhasDoDrive?: number; kapso?: 'ok' | 'grande' | 'fora'; planilhaFora?: boolean; jaNoDia?: number } = {}) {
  const entradas: Entrada[] = []
  const lotes: Lote[] = []
  const drive: { nome: string; mime: string; bytes: number }[] = []
  const planilha: string[][] = [[...COLUNAS_DA_PLANILHA]]
  const enviadas: { numero: string; saida: Saida }[] = []
  const logs: string[] = []
  let falhasDoDrive = opcoes.falhasDoDrive ?? 0
  let aberturas = 0
  const espera = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms / 1000))
  const portas: Portas = {
    agora: () => new Date('2026-12-14T18:30:45Z'),
    dormir: espera,
    log: (mensagem, dados) => { logs.push(`${mensagem} ${JSON.stringify(dados ?? {})}`) },
    async criarEntrada(e) {
      await espera(1)
      if (entradas.some((x) => x.messageId === e.messageId)) return null
      const nova = { ...e, id: `e${entradas.length + 1}`, seq: entradas.length + 1, loteId: null, conclusao: null }
      entradas.push(nova)
      return { id: nova.id, seq: nova.seq }
    },
    async arquivosNoDia(numero, menosEsta) {
      return (opcoes.jaNoDia ?? 0) + entradas.filter((e) => e.numero === numero && e.id !== menosEsta).length
    },
    async anexarAoLote(numero, entradaId, seq) {
      let lote = lotes.find((l) => l.numero === numero && !l.fechado)
      if (!lote) { lote = { id: `l${lotes.length + 1}`, numero, ultimaSeq: 0, fechado: false, perguntou: false, eh2026: null }; lotes.push(lote) }
      if (lote.ultimaSeq < seq) lote.ultimaSeq = seq
      entradas.find((e) => e.id === entradaId)!.loteId = lote.id
      return lote.id
    },
    async concluirEntrada(id, c) { entradas.find((e) => e.id === id)!.conclusao = c },
    async fecharLote(loteId, seq) {
      const lote = lotes.find((l) => l.id === loteId)!
      if (lote.fechado || lote.ultimaSeq !== seq) return false
      lote.fechado = true
      return true
    },
    async resumoDoLote(numero, loteId) {
      const perguntado = lotes.filter((l) => l.numero === numero && l.id !== loteId && l.perguntou).at(-1)
      return {
        arquivos: entradas.filter((e) => e.loteId === loteId && e.conclusao?.status !== 'erro').length,
        primeiro: !lotes.some((l) => l.numero === numero && l.id !== loteId), jaRespondeu: Boolean(perguntado?.eh2026),
      }
    },
    async marcarPergunta(loteId) { lotes.find((l) => l.id === loteId)!.perguntou = true },
    async loteSemResposta(numero) {
      const lote = lotes.filter((l) => l.numero === numero && l.perguntou && !l.eh2026).at(-1)
      return lote ? { id: lote.id, mensagens: entradas.filter((e) => e.loteId === lote.id).map((e) => e.messageId) } : null
    },
    async gravarResposta(loteId, resposta) { lotes.find((l) => l.id === loteId)!.eh2026 = resposta },
    async abrirMidia(midiaId) {
      aberturas++
      if (opcoes.kapso === 'grande') return { ok: false, erro: 'Arquivo grande demais.' }
      if (opcoes.kapso === 'fora' || !midiaId) return { ok: false, erro: 'A Kapso não entregou o arquivo (503).' }
      const bytes = new TextEncoder().encode(`conteudo de ${midiaId}`)
      return { ok: true, corpo: new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes); c.close() } }), mime: null, tamanho: bytes.length }
    },
    async subirAoDrive(p, corpo) {
      let bytes = 0
      const leitor = corpo.getReader()
      for (;;) { const { done, value } = await leitor.read(); if (done) break; bytes += value.length }
      await espera(300)
      if (falhasDoDrive > 0) { falhasDoDrive--; throw new Error('O Google Drive recusou o envio (503).') }
      if (drive.some((d) => d.nome === p.nome)) throw new Error('nome repetido no Drive')
      drive.push({ nome: p.nome, mime: p.mime, bytes })
      return { id: `drive-${drive.length}`, link: `https://drive.google.com/file/d/drive-${drive.length}/view`, tamanho: bytes }
    },
    async acrescentarNaPlanilha(linha) {
      if (opcoes.planilhaFora) throw new Error('O Google Planilhas recusou o pedido (429).')
      planilha.push(linha)
    },
    async marcarAnoNaPlanilha(mensagens, resposta) {
      for (const l of planilha) if (mensagens.includes(l[0])) l[12] = resposta
    },
    async enviar(numero, saida) { enviadas.push({ numero, saida }) },
  }
  return { portas, entradas, lotes, drive, planilha, enviadas, logs, aberturas: () => aberturas }
}

const CONFIG: ConfigDaColeta = { ligado: true, pastaId: 'pasta_entrada_0001', planilhaId: 'planilha_controle_01', janelaSeg: 30, piloto: [] }
const ANA = '5521987654321'
const evento = (message: Record<string, unknown>): MensagemRecebida => lerEventoDaKapso({ message: { from: ANA, ...message }, conversation: { contact_name: 'Ana Souza' } }, 'whatsapp.message.received', null).mensagens[0]
const foto = (id: string, extra: Record<string, unknown> = {}, de = ANA) => evento({ id, from: de, type: 'image', image: { id: `midia_${id}`, mime_type: 'image/jpeg', ...extra } })

/** O que o webhook faz com uma mensagem de mídia: guarda e, depois, tenta fechar o lote. */
async function chegar(m: ReturnType<typeof mundo>, mensagem: MensagemRecebida) {
  const r = await receber(m.portas, mensagem)
  if (r && mensagem.numero) await fecharDepois(m.portas, CONFIG, mensagem.numero, r.loteId, r.seq)
  return r
}
const textos = (m: ReturnType<typeof mundo>) => m.enviadas.map((e) => e.saida.texto)

async function simular() {
  // ---------------------------------------------------------------- 1. uma foto
  {
    const m = mundo()
    await chegar(m, foto('wamid.1', { caption: 'Mutirão em Madureira' }))
    igual(m.drive.map((d) => d.nome), ['2026-12-14_153045_5521987654321_000001.jpg'], '1 foto: o arquivo vai para o Drive com o nome combinado (horário de São Paulo)')
    igual(m.planilha.length, 2, '1 foto: uma linha na planilha')
    igual(m.planilha[1], ['wamid.1', '2026-12-14 15:30:45', ANA, 'Ana Souza', 'image', 'image/jpeg', String('conteudo de midia_wamid.1'.length), 'Mutirão em Madureira', '', 'drive-1',
      'https://drive.google.com/file/d/drive-1/view', 'l1', '', 'ok', ''], '1 foto: a linha tem as 15 colunas na ordem')
    igual(textos(m), [textoDoPrimeiroLote(1), PERGUNTA_DO_ANO], '1 foto: o primeiro lote agradece com a dica do HD e pergunta o ano')
    const interativo = m.enviadas[1].saida.interativo
    const botoes = interativo?.tipo === 'botoes' ? interativo.botoes : []
    igual(botoes.map((b) => b.titulo), ['Sim, são de 2026', 'Não, são antigas'], '1 foto: a pergunta sai com os dois botões')
    igual(botoes.every((b) => b.titulo.length <= 20 && b.id.length <= 40), true, 'os botões cabem no limite da Meta')
    igual(m.entradas[0].conclusao?.naPlanilha, true, '1 foto: o banco sabe que a linha entrou')
  }

  // ---------------------------------------------------------------- 2. trinta fotos em sequência
  {
    const m = mundo()
    // Cada foto é uma entrega do webhook; chegam com 0,2 s de intervalo e são processadas ao mesmo tempo.
    await Promise.all(Array.from({ length: 30 }, (_, i) => new Promise<void>((ok) => setTimeout(ok, i * 0.2)).then(() => chegar(m, foto(`wamid.lote.${i}`)))))
    igual(m.drive.length, 30, '30 fotos: 30 arquivos no Drive')
    igual(new Set(m.drive.map((d) => d.nome)).size, 30, '30 fotos: nenhum nome repetido (nunca sobrescreve)')
    igual(m.planilha.length - 1, 30, '30 fotos: 30 linhas na planilha')
    igual(m.lotes.length, 1, '30 fotos: um lote só')
    igual(textos(m), [textoDoPrimeiroLote(30), PERGUNTA_DO_ANO], '30 fotos: UMA resposta para o lote inteiro, com a contagem certa')
    igual(new Set(m.planilha.slice(1).map((l) => l[11])).size, 1, '30 fotos: todas as linhas com o mesmo lote_id')
  }

  // ---------------------------------------------------------------- 3. vídeo
  {
    const m = mundo()
    await chegar(m, evento({ id: 'wamid.v', type: 'video', video: { id: 'midia_v', mime_type: 'video/mp4', caption: 'Simulado de resgate' } }))
    igual([m.drive[0].nome.endsWith('.mp4'), m.drive[0].mime, m.planilha[1][4], m.planilha[1][5]], [true, 'video/mp4', 'video', 'video/mp4'], 'vídeo: guardado como .mp4, tipo "video"')
    igual(textos(m)[0], textoDoPrimeiroLote(1), 'vídeo: recebe o mesmo agradecimento')
  }

  // ---------------------------------------------------------------- 4. foto mandada como documento
  {
    const m = mundo()
    const doc = evento({ id: 'wamid.d', type: 'document', document: { id: 'midia_d', mime_type: 'image/png', filename: 'IMG_0042.PNG' } })
    igual([ehMidiaDaColeta(doc), doc.midia?.comoDocumento], [true, true], 'documento-imagem: entra na coleta')
    await chegar(m, doc)
    igual([m.drive[0].nome.endsWith('.png'), m.planilha[1][4], m.planilha[1][13]], [true, 'document', 'ok'], 'documento-imagem: guardado como .png, tipo "document"')
    const pdf = evento({ id: 'wamid.pdf', type: 'document', document: { id: 'midia_p', mime_type: 'application/pdf', filename: 'oficio.pdf' } })
    igual(ehMidiaDaColeta(pdf), false, 'PDF não entra na coleta: segue para o Drive da equipe, como sempre')
    const audio = evento({ id: 'wamid.a', type: 'audio', audio: { id: 'midia_a', mime_type: 'audio/ogg' } })
    igual(ehMidiaDaColeta(audio), false, 'áudio não entra na coleta')
  }

  // ---------------------------------------------------------------- 5. webhook duplicado
  {
    const m = mundo()
    const mesma = foto('wamid.dup')
    const [a, b] = await Promise.all([chegar(m, mesma), chegar(m, mesma)])
    const c = await chegar(m, mesma)
    igual([Boolean(a) !== Boolean(b), c], [true, null], 'duplicado: só uma das entregas segue; a terceira também para')
    igual([m.drive.length, m.planilha.length - 1, m.aberturas()], [1, 1, 1], 'duplicado: um download, um arquivo, uma linha')
    igual(textos(m).length, 2, 'duplicado: as respostas do lote saem uma vez só')
  }

  // ---------------------------------------------------------------- 6. o toque no botão
  {
    const m = mundo()
    await Promise.all([chegar(m, foto('wamid.b1')), chegar(m, foto('wamid.b2')), chegar(m, foto('wamid.b3'))])
    const toque = evento({ id: 'wamid.toque', type: 'interactive', context: { id: 'wamid.PERGUNTA' }, interactive: { type: 'button_reply', button_reply: { id: BOTAO_SIM, title: 'Sim, são de 2026' } } })
    igual(lerBotaoDaColeta(toque), 'sim', 'botão: o toque é lido como "sim"')
    await responderBotao(m.portas, ANA, 'sim')
    igual(m.planilha.slice(1).map((l) => l[12]), ['sim', 'sim', 'sim'], 'botão: eh_2026 preenchido em todas as linhas do lote')
    igual([m.lotes[0].eh2026, textos(m).at(-1)], ['sim', TEXTO_ANOTADO], 'botão: o lote guarda a resposta e a pessoa recebe o "Anotado"')

    // O lote seguinte: só a confirmação, sem perguntar de novo (o anterior foi respondido).
    await chegar(m, foto('wamid.b4'))
    igual(textos(m).slice(-1), [textoDoLote(1)], 'lote seguinte: "Recebido ✅", sem a pergunta')
    igual(m.planilha.at(-1)?.[12], '', 'lote seguinte: eh_2026 fica vazio (não foi perguntado)')
    // Um segundo toque sem pergunta aberta não altera nada.
    await responderBotao(m.portas, ANA, 'nao')
    igual(m.planilha.slice(1).map((l) => l[12]), ['sim', 'sim', 'sim', ''], 'toque sem pergunta aberta: nada muda na planilha')

    // Quem não respondeu é perguntado de novo no lote seguinte, e a resposta vale para o lote mais recente.
    const n = mundo()
    await chegar(n, foto('wamid.c1'))
    await chegar(n, foto('wamid.c2'))
    igual(textos(n), [textoDoPrimeiroLote(1), PERGUNTA_DO_ANO, textoDoLote(1), PERGUNTA_DO_ANO], 'sem resposta: o lote seguinte pergunta de novo')
    await responderBotao(n.portas, ANA, 'nao')
    igual(n.planilha.slice(1).map((l) => l[12]), ['', 'nao'], 'a resposta vale para o lote mais recente sem resposta')
    igual(lerBotaoDaColeta(evento({ id: 'x', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: BOTAO_NAO, title: 'Não, são antigas' } } })), 'nao', 'botão: "não"')
  }

  // ---------------------------------------------------------------- 7. só texto: o fluxo antigo, intacto
  {
    const texto = evento({ id: 'wamid.t', type: 'text', text: { body: 'Bom dia, como faço para ser voluntária?' } })
    igual([ehMidiaDaColeta(texto), lerBotaoDaColeta(texto)], [false, null], 'texto: não é mídia nem botão da coleta, então o bot de sempre responde')
    igual(lerBotaoDaColeta(evento({ id: 'wamid.t2', type: 'text', text: { body: BOTAO_SIM } })), null, 'o id do botão digitado como texto não vale como toque')
    const m = mundo()
    igual(await receber(m.portas, texto), null, 'texto: mesmo se chegasse à coleta, nada é registrado')
    igual([m.entradas.length, m.drive.length, m.planilha.length - 1, m.enviadas.length], [0, 0, 0, 0], 'texto: nada no banco, no Drive, na planilha, nem resposta')
  }

  // ---------------------------------------------------------------- confiabilidade
  {
    // O Drive falha duas vezes e aceita na terceira.
    const m = mundo({ falhasDoDrive: 2 })
    await chegar(m, foto('wamid.r1'))
    igual([m.drive.length, m.entradas[0].conclusao?.tentativas, m.planilha[1][13]], [1, 3, 'ok'], 'falha passageira: guardado na 3.ª tentativa')

    // Falha as três: a linha sai com status "erro" e o motivo. Nada some em silêncio.
    const f = mundo({ falhasDoDrive: 99 })
    await chegar(f, foto('wamid.r2'))
    igual([f.drive.length, f.planilha[1][13], f.planilha[1][14], f.entradas[0].conclusao?.status, f.aberturas()], [0, 'erro', 'O Google Drive recusou o envio (503).', 'erro', 3],
      'falha definitiva: três tentativas e a linha com status "erro" e o motivo')
    igual(textos(f), [TEXTO_NAO_GUARDOU], 'falha definitiva: a pessoa é avisada para mandar de novo (nada de "recebido")')

    // Arquivo grande demais: não adianta tentar de novo.
    const g = mundo({ kapso: 'grande' })
    await chegar(g, foto('wamid.r3'))
    igual([g.aberturas(), g.planilha[1][14]], [1, 'Arquivo grande demais.'], 'arquivo grande demais: uma tentativa só, e a linha diz o motivo')

    // A planilha fora do ar: o arquivo é guardado e o banco lembra que falta a linha (a rotina escreve depois).
    const p = mundo({ planilhaFora: true })
    await chegar(p, foto('wamid.r4'))
    igual([p.drive.length, p.entradas[0].conclusao?.status, p.entradas[0].conclusao?.naPlanilha], [1, 'ok', false], 'planilha fora do ar: arquivo guardado e a linha fica pendente no banco')

    // O teto diário por número.
    const t = mundo({ jaNoDia: ARQUIVOS_POR_DIA })
    await chegar(t, foto('wamid.r5'))
    igual([t.aberturas(), t.drive.length, t.planilha[1][13]], [0, 0, 'erro'], 'teto diário: o arquivo não é baixado, mas a linha fica registrada')

    // O que parou no teto volta pela rotina; o resto, não.
    const noTeto = { status: 'erro', tentativas: 0, erro: t.planilha[1][14] as string, midia_id: 'm1' }
    igual([
      parouNoTeto(noTeto), parouNoTeto({ ...noTeto, erro: 'Passou do limite de 300 arquivos por dia deste número: o arquivo não foi baixado.' }),
      parouNoTeto({ ...noTeto, midia_id: null }), parouNoTeto({ ...noTeto, tentativas: 3 }), parouNoTeto({ ...noTeto, status: 'ok' }), parouNoTeto({ ...noTeto, erro: 'grande demais' }),
    ], [true, true, false, false, false, false], 'teto diário: só a entrada nunca tentada e com o id da mídia volta pela rotina (a do teto antigo também)')

    // O log nunca traz o telefone inteiro.
    igual(m.logs.concat(f.logs, g.logs).some((l) => l.includes(ANA)), false, 'o telefone não aparece inteiro em nenhum log')
    igual(telefoneNoLog(ANA), '…4321', 'no log, só os quatro últimos dígitos')

    // Duas pessoas ao mesmo tempo: um lote e uma resposta para cada.
    const d = mundo()
    await Promise.all([chegar(d, foto('wamid.p1')), chegar(d, foto('wamid.p2', {}, '5521911112222')), chegar(d, foto('wamid.p3'))])
    igual([d.lotes.length, d.enviadas.filter((e) => e.numero === ANA).length, d.enviadas.filter((e) => e.numero === '5521911112222').length], [2, 2, 2], 'duas pessoas: cada uma com o seu lote e a sua resposta')
    igual(d.enviadas.find((e) => e.numero === ANA)?.saida.texto, textoDoPrimeiroLote(2), 'duas pessoas: a contagem é só dos arquivos de cada uma')
  }
}

// ------------------------------------------------------------------ regras soltas

igual(coletaAtende({ ...CONFIG, ligado: false }, ANA), false, 'coleta desligada: não atende ninguém (o fluxo antigo vale)')
igual(coletaAtende(null, ANA), false, 'sem configuração (ou sem a migração): não atende')
igual(coletaAtende({ ...CONFIG, planilhaId: '' }, ANA), false, 'sem planilha: não atende')
igual(coletaAtende(CONFIG, ANA), true, 'ligada e sem piloto: atende todos')
igual([coletaAtende({ ...CONFIG, piloto: ['5521987654321'] }, ANA), coletaAtende({ ...CONFIG, piloto: ['5521987654321'] }, '5521900001111')], [true, false], 'piloto: só os números da lista')
igual(coletaAtende({ ...CONFIG, piloto: ['552187654321'] }, ANA), true, 'piloto: o mesmo celular com e sem o nono dígito')
igual(lerPiloto('21 98765-4321\n(21) 91111-2222, 21 98765-4321'), ['5521987654321', '5521911112222'], 'piloto: lê um por linha, põe o 55 e tira o repetido')
igual(idDoGoogle('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz?usp=sharing'), '1AbCdEfGhIjKlMnOpQrStUvWxYz', 'id da pasta a partir do endereço')
igual(idDoGoogle('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz_-12/edit#gid=0'), '1AbCdEfGhIjKlMnOpQrStUvWxYz_-12', 'id da planilha a partir do endereço')
igual(idDoGoogle('minha pasta'), null, 'texto qualquer não é id')
igual(nomeDoArquivoDaColeta({ recebidoEm: new Date('2026-01-01T02:05:09Z'), telefone: '+55 21 98765-4321', seq: 42, extensao: 'jpg' }), '2025-12-31_230509_5521987654321_000042.jpg', 'nome do arquivo: a virada do dia segue São Paulo')
igual(linhaDaPlanilha({ messageId: 'w', recebidoEm: new Date('2026-12-14T18:30:45Z'), telefone: ANA, nomePerfil: '=HYPERLINK("x")', tipo: 'image', mime: null, tamanho: null, legenda: '+55 é nosso', encaminhada: 'muitas_vezes',
  driveId: null, link: null, loteId: null, eh2026: null, status: 'erro', erro: '-falhou' }).filter((c) => /^[=+\-@]/.test(c)), [], 'planilha: nome, legenda e erro nunca viram fórmula')
igual(foto('wamid.f', { }, ANA).encaminhada ?? null, null, 'sem o contexto de encaminhada, a coluna fica vazia')
igual(evento({ id: 'wamid.f2', type: 'image', context: { forwarded: true }, image: { id: 'm', mime_type: 'image/jpeg' } }).encaminhada, 'sim', 'encaminhada: lida do contexto da Meta')

const salva = lerConfigDaColeta({ ligado: true, pasta: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz', planilha: '1AbCdEfGhIjKlMnOpQrStUvWxYz_-12', janelaSeg: '30', piloto: '21 98765-4321' })
igual(salva, { ok: true, valor: { ligado: true, pastaId: '1AbCdEfGhIjKlMnOpQrStUvWxYz', planilhaId: '1AbCdEfGhIjKlMnOpQrStUvWxYz_-12', janelaSeg: 30, piloto: ['5521987654321'] } }, 'configuração: lida do cartão')
igual(lerConfigDaColeta({ ligado: true, pasta: '', planilha: '', janelaSeg: 30, piloto: '' }).ok, false, 'configuração: não liga sem pasta e planilha')
igual(lerConfigDaColeta({ ligado: false, pasta: '', planilha: '', janelaSeg: 30, piloto: '' }).ok, true, 'configuração: desligar não exige nada')
igual(lerConfigDaColeta({ ligado: false, pasta: '', planilha: '', janelaSeg: 500, piloto: '' }).ok, false, 'configuração: a espera tem limite')
igual(lerConfigDaColeta({ ligado: false, pasta: '', planilha: '', janelaSeg: 30, piloto: '123' }).ok, false, 'configuração: número de piloto inválido é recusado, não ignorado')

simular().then(() => {
  if (falhas) { console.error(`\nColeta do acervo: ${falhas} conferência(s) falharam.`); process.exit(1) }
  console.log('Coleta do acervo: tudo certo (1 foto, 30 fotos, vídeo, documento-imagem, webhook duplicado, botão, só texto, falhas e teto).')
}).catch((causa) => { console.error(causa); process.exit(1) })
