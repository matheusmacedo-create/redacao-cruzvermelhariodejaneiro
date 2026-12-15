import { Folha, iniciar } from '@/lib/pdf/folha'
import { blocosDoCorpo, momento } from '@/lib/oficios/documento'
import { dataPorExtenso, gruposDePresenca, horario, mesa, nomeComCargo, nomeDaReuniao, ondeFoi, tituloDaAta, type Documento } from './documento'

/**
 * A ata em PDF, no papel timbrado da filial (lib/pdf/folha.ts): o mesmo
 * conteúdo da folha da tela (components/app/atas/folha.tsx), tirado do texto
 * congelado na emissão — o que tem o código SHA-256 —, e as assinaturas como
 * estão no momento em que o arquivo é gerado. Por isso o PDF não é guardado:
 * baixado antes da última assinatura, ele diz quem ainda falta; baixado
 * depois, traz todas e o código do manifesto.
 */
export type AssinaturaNoPdf = {
  nome: string
  cpf: string | null
  cargo: string | null
  setor: string | null
  estado: 'pendente' | 'assinado' | 'recusado'
  assinadoEm: string | null
  motivo: string | null
}

export type DadosDoPdfDaAta = {
  doc: Documento
  hashDocumento: string
  hashManifesto: string | null
  estado: 'em_assinatura' | 'assinada' | 'cancelada'
  motivoCancelamento: string | null
  assinaturas: AssinaturaNoPdf[]
}

export async function gerarPdfDaAta(d: DadosDoPdfDaAta): Promise<Uint8Array> {
  const { doc } = d
  const titulo = tituloDaAta(doc.numero)
  const { pdf, f } = await iniciar(`${titulo} — ${doc.titulo}`)
  pdf.setSubject(nomeDaReuniao(doc.tipo, doc.carater))
  pdf.setKeywords([`sha256:${d.hashDocumento}`])
  const folha = new Folha(pdf, f, 'ATA DE REUNIÃO', doc.numero ? `Nº ${doc.numero}` : 'SEM NÚMERO', doc.setor ?? undefined)
  const secao = (t: string) => { folha.paragrafo(' ', 4, false, 0); folha.paragrafo(t.toUpperCase(), 9, true, 3) }

  if (d.estado === 'cancelada') {
    folha.paragrafo(`ATA CANCELADA${d.motivoCancelamento ? `. Motivo: ${d.motivoCancelamento}` : ''}`, 10, true, 8)
  }

  folha.paragrafo(nomeDaReuniao(doc.tipo, doc.carater), 12, true, 2)
  folha.paragrafo(doc.titulo, 11, false, 8)
  const quando = [dataPorExtenso(doc.dataReuniao), horario(doc.horaInicio, doc.horaFim)].filter(Boolean).join(', ')
  const { presidente, secretario } = mesa(doc.participantes)
  for (const [rotulo, valor] of [['Data', quando], ['Local', ondeFoi(doc.modalidade, doc.local)], ['Presidida por', presidente], ['Secretariada por', secretario]] as const) {
    if (valor) folha.paragrafo(`${rotulo}: ${valor}`, 9.5, false, 1)
  }

  secao('Participantes')
  for (const g of gruposDePresenca(doc.participantes)) folha.paragrafo(`${g.rotulo}: ${g.pessoas.map(nomeComCargo).join('; ')}.`, 9.5, false, 4)

  if (doc.pauta.length) {
    secao('Pauta')
    doc.pauta.forEach((item, i) => folha.paragrafo(`${i + 1}. ${item}`, 10, false, 1))
  }

  if (doc.corpo.trim()) {
    secao('O que foi tratado')
    for (const b of blocosDoCorpo(doc.corpo)) {
      if (b.tipo === 'titulo') folha.paragrafo(b.texto, 10, true, 3)
      else if (b.tipo === 'paragrafo') folha.paragrafo(b.texto, 10, false, 6)
      else { for (const it of b.itens) folha.paragrafo(`${it.marcador ?? '•'}  ${it.texto}`, 10, false, 1); folha.paragrafo(' ', 3, false, 0) }
    }
  }

  if (doc.deliberacoes.length) {
    secao('Deliberações')
    doc.deliberacoes.forEach((item, i) => folha.paragrafo(`${i + 1}. ${item}`, 10, false, 2))
  }

  if (doc.encaminhamentos.length) {
    secao('Encaminhamentos')
    folha.tabela(
      [{ titulo: 'O que fazer', largura: 285 }, { titulo: 'Responsável', largura: 135 }, { titulo: 'Prazo', largura: 75 }],
      doc.encaminhamentos.map((e) => [e.tarefa, e.responsavel ?? '—', e.prazo ? e.prazo.split('-').reverse().join('/') : '—']),
    )
  }

  folha.paragrafo(' ', 6, false, 0)
  folha.paragrafo(doc.encerramento, 10, false, 6)

  // As assinaturas são eletrônicas, com a senha de cada um no Palácio Virtual:
  // em texto, e não em linha para caneta, para o PDF não parecer pedir outra.
  secao('Assinaturas')
  for (const a of d.assinaturas) {
    folha.garantir(40)
    folha.paragrafo([a.nome, a.cargo, a.setor].filter(Boolean).join(' · '), 10, true, 0)
    if (a.cpf) folha.paragrafo(`CPF ${a.cpf}`, 8.5, false, 0)
    const situacao = a.estado === 'assinado' && a.assinadoEm
      ? `Assinou eletronicamente em ${momento(a.assinadoEm)} (horário de Brasília), com a senha pessoal no Palácio Virtual.`
      : a.estado === 'recusado' ? `Recusou a assinatura${a.motivo ? `: ${a.motivo}` : '.'}` : 'Aguardando a assinatura.'
    folha.paragrafo(situacao, 8.5, false, 8)
  }

  secao('Integridade')
  folha.paragrafo('Código do texto da ata (SHA-256), registrado na emissão. Qualquer mudança no texto muda este código:', 8.5, false, 1)
  folha.paragrafo(d.hashDocumento, 8.5, true, 6)
  if (d.hashManifesto) {
    folha.paragrafo('Código do manifesto de assinaturas (SHA-256), registrado quando a última pessoa assinou:', 8.5, false, 1)
    folha.paragrafo(d.hashManifesto, 8.5, true, 6)
  }

  folha.rodapes(`${titulo} · ${doc.emitente} · Palácio Virtual · SHA-256 ${d.hashDocumento.slice(0, 16)}…`)
  return pdf.save()
}
