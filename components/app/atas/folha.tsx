import Image from 'next/image'
import { LINHAS_DO_DECRETO, linhasDoRodape } from '@/lib/pdf/timbrado-texto'
import { blocosDoCorpo, momento } from '@/lib/oficios/documento'
import { dataCurta, dataPorExtenso, gruposDePresenca, horario, mesa, nomeComCargo, nomeDaReuniao, ondeFoi, tituloDaAta, type Documento } from '@/lib/atas/documento'

export type AssinaturaNaFolha = {
  ordem: number
  nome: string
  /** CPF mascarado do cadastro da Equipe (***.456.789-**). */
  cpf?: string | null
  cargo: string | null
  setor?: string | null
  estado: 'pendente' | 'assinado' | 'recusado'
  assinadoEm: string | null
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-7 break-inside-avoid-page">
      <h3 className="mb-2 border-b border-neutral-200 pb-1 font-sans text-[12px] font-bold uppercase tracking-wider text-neutral-700">{titulo}</h3>
      {children}
    </section>
  )
}

/**
 * A folha da ata, no papel timbrado da filial (o mesmo dos ofícios,
 * components/app/oficios/documento.tsx) e com o mesmo conteúdo do PDF
 * (lib/atas/pdf.ts): a reunião, quem participou, a pauta, o que foi tratado,
 * as deliberações, os encaminhamentos, o encerramento e as assinaturas.
 * Serve à pré-visualização do rascunho e à ata emitida.
 */
export function FolhaDaAta({ doc, assinaturas, rodape, marcaDagua }: {
  doc: Documento
  assinaturas?: AssinaturaNaFolha[]
  rodape?: React.ReactNode
  marcaDagua?: string
}) {
  const blocos = blocosDoCorpo(doc.corpo)
  const assinantes = assinaturas ?? doc.assinantes.map((a) => ({ ...a, estado: 'pendente' as const, assinadoEm: null }))
  const { presidente, secretario } = mesa(doc.participantes)
  const quando = [dataPorExtenso(doc.dataReuniao), horario(doc.horaInicio, doc.horaFim)].filter(Boolean).join(', ')
  const vazio = (t: string) => <span className="text-neutral-400">{t}</span>
  return (
    <article className="folha-ata papel relative mx-auto w-full max-w-[52rem] overflow-hidden rounded-md border border-border bg-white px-5 py-7 font-sans text-[15px] leading-relaxed text-neutral-900 shadow-sm sm:px-14 sm:py-12 print:max-w-none print:rounded-none print:border-0 print:px-0 print:py-0 print:shadow-none">
      {marcaDagua && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="-rotate-[24deg] select-none font-sans text-6xl font-black uppercase tracking-widest text-neutral-900/[0.06] sm:text-8xl">{marcaDagua}</span>
        </div>
      )}
      <header>
        <div className="flex items-start justify-between gap-4">
          <Image src="/images/logo-cvrj.png" alt="Cruz Vermelha Brasileira – Rio de Janeiro" width={1844} height={752} sizes="190px" className="-ml-[3%] h-auto w-[120px] shrink-0 sm:w-[190px]" />
          <p className="mt-1 text-right text-[9px] leading-snug text-neutral-500 sm:text-[10px]">{LINHAS_DO_DECRETO.map((l) => <span key={l} className="block whitespace-nowrap">{l}</span>)}</p>
        </div>
        {doc.setor && <p className="mt-1 text-center text-lg font-semibold uppercase tracking-tight text-neutral-900 [font-stretch:condensed]">{doc.setor}</p>}
      </header>

      <div className="mt-8 text-center">
        <p className="font-sans text-[15px] font-bold uppercase">{tituloDaAta(doc.numero)}</p>
        <h2 className="mt-1 text-lg font-bold leading-snug">{nomeDaReuniao(doc.tipo, doc.carater)}</h2>
        <p className="mt-1 text-neutral-700">{doc.titulo || vazio('(assunto da reunião)')}</p>
      </div>

      <dl className="mt-6 grid gap-x-4 gap-y-1.5 text-[14px] sm:grid-cols-[9rem_1fr]">
        <dt className="font-semibold">Data</dt>
        <dd>{quando || vazio('(data da reunião)')}</dd>
        <dt className="font-semibold">Local</dt>
        <dd>{ondeFoi(doc.modalidade, doc.local) || vazio('(local)')}</dd>
        {presidente && <><dt className="font-semibold">Presidida por</dt><dd>{presidente}</dd></>}
        {secretario && <><dt className="font-semibold">Secretariada por</dt><dd>{secretario}</dd></>}
      </dl>

      <Secao titulo="Participantes">
        {doc.participantes.length ? (
          <div className="flex flex-col gap-1.5 text-[14px]">
            {gruposDePresenca(doc.participantes).map((g) => (
              <p key={g.rotulo}><span className="font-semibold">{g.rotulo}:</span> {g.pessoas.map(nomeComCargo).join('; ')}.</p>
            ))}
          </div>
        ) : <p>{vazio('(quem participou aparece aqui)')}</p>}
      </Secao>

      {doc.pauta.length > 0 && (
        <Secao titulo="Pauta">
          <ol className="flex list-decimal flex-col gap-1 pl-6 marker:font-semibold">
            {doc.pauta.map((item, i) => <li key={i}>{item}</li>)}
          </ol>
        </Secao>
      )}

      <Secao titulo="O que foi tratado">
        <div className="flex flex-col gap-3 text-justify [hyphens:auto]" lang="pt-BR">
          {blocos.length ? blocos.map((b, i) => b.tipo === 'titulo'
            ? <h4 key={i} className="mt-2 break-after-avoid font-bold">{b.texto}</h4>
            : b.tipo === 'lista'
              ? (
                <ul key={i} className="flex flex-col gap-1 pl-6 text-left">
                  {b.itens.map((it, k) => (
                    <li key={k} className="flex gap-3">
                      <span className={`w-5 shrink-0 ${it.marcador ? '' : 'text-[#e32219]'}`}>{it.marcador ?? '•'}</span>
                      <span>{it.texto}</span>
                    </li>
                  ))}
                </ul>
              )
              : <p key={i} className="indent-10">{b.texto}</p>)
            : <p>{vazio(doc.deliberacoes.length ? '(sem relato: a ata registra só as deliberações)' : '(o relato da reunião aparece aqui)')}</p>}
        </div>
      </Secao>

      {doc.deliberacoes.length > 0 && (
        <Secao titulo="Deliberações">
          <ol className="flex list-decimal flex-col gap-1.5 pl-6 marker:font-semibold">
            {doc.deliberacoes.map((d, i) => <li key={i} className="whitespace-pre-line">{d}</li>)}
          </ol>
        </Secao>
      )}

      {doc.encaminhamentos.length > 0 && (
        <Secao titulo="Encaminhamentos">
          <ol className="flex list-decimal flex-col gap-2 pl-6 marker:font-semibold">
            {doc.encaminhamentos.map((x, i) => (
              <li key={i}>
                <span>{x.tarefa}</span>
                {(x.responsavel || x.prazo) && (
                  <span className="block text-[13px] text-neutral-600">
                    {[x.responsavel && `Responsável: ${x.responsavel}`, x.prazo && `Prazo: ${dataCurta(x.prazo)}`].filter(Boolean).join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </Secao>
      )}

      {doc.encerramento && <p className="mt-7 indent-10">{doc.encerramento}</p>}

      <div className={`mt-10 grid gap-8 ${assinantes.length > 1 ? 'sm:grid-cols-2' : ''}`}>
        {assinantes.length ? assinantes.map((a) => (
          <div key={a.ordem} className="break-inside-avoid text-center text-sm">
            <div className={`mx-auto mb-2 flex min-h-12 max-w-64 items-end justify-center border-b pb-1 font-sans text-[11px] ${a.estado === 'assinado' ? 'border-neutral-900' : 'border-dashed border-neutral-400'}`}>
              {a.estado === 'assinado' && a.assinadoEm
                ? <span className="text-emerald-800">Assinado eletronicamente em {momento(a.assinadoEm)}</span>
                : a.estado === 'recusado' ? <span className="text-red-700">Assinatura recusada</span> : <span className="text-neutral-400">Aguardando assinatura</span>}
            </div>
            <p className="font-bold">{a.nome}</p>
            {a.cpf && <p className="font-sans text-xs text-neutral-600">CPF {a.cpf}</p>}
            {(a.cargo || a.setor) && <p className="text-neutral-700">{[a.cargo, a.setor].filter(Boolean).join(' · ')}</p>}
          </div>
        )) : <p className="text-center text-sm text-neutral-400">Quem assina é escolhido na emissão.</p>}
      </div>

      <div className="mt-12 text-center text-[10.5px] leading-snug text-balance text-neutral-600">
        {linhasDoRodape().map((l, i) => <p key={l} className={i === 0 ? 'font-semibold text-neutral-900' : undefined}>{l}</p>)}
      </div>
      {rodape && <footer className="mt-4 border-t border-neutral-200 pt-3 font-sans text-[11px] leading-relaxed text-neutral-600">{rodape}</footer>}
    </article>
  )
}
