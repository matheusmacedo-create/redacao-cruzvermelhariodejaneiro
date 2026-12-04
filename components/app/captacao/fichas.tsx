'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { campoClass } from '@/components/app/imprensa/comum'
import {
  Campo, Confirmacao, Dialogo, FALHA_DE_REDE, OCUPADO_SEM_PERDER_FOCO, Rodape, data, recadoDe, type Recado, type Resultado,
} from '@/components/app/transparencia/comum'
import { formatarCnpj } from '@/lib/transparencia/regras'
import {
  excluirAplicacao, excluirApoiador, excluirEtapa, excluirResultado, salvarAplicacao, salvarApoiador, salvarEtapa, salvarResultado,
} from '@/app/actions/captacao'
import {
  CATEGORIAS_DE_APLICACAO, ROTULO_DA_APLICACAO, ROTULO_DA_ETAPA, ROTULO_DA_SITUACAO_DO_APOIO, ROTULO_DO_TIPO, SITUACOES_DA_ETAPA, SITUACOES_DO_APOIO,
  TAMANHO_MAXIMO_DO_LOGO, TIPOS_DE_RESULTADO, inteiro, lerAplicacao, lerApoiador, lerEtapa, lerResultado, reaisDeCentavos,
  type AplicacaoNoBanco, type ApoiadorNoBanco, type Cota, type EtapaNoBanco, type ResultadoNoBanco, type SlugDaCampanha,
} from '@/lib/captacao/regras'

/**
 * As quatro listas da campanha (apoiadores, entregas, cronograma e uso do
 * dinheiro). Todas funcionam igual: um cartão por linha, com Editar e
 * Excluir, e a ficha num diálogo. Pensadas primeiro para o celular: uma
 * coluna, campos de 44 px e um assunto por diálogo.
 */

export type Comum = { campanha: SlugDaCampanha; hoje: string; aoRecado: (r: Recado) => void }

const valorNoCampo = (v: string | null | undefined) =>
  v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? '' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const reais = (v: string | null) => (v ? reaisDeCentavos(Math.round(Number(v) * 100)) : null)
const mesLegivel = (mes: string) => {
  const t = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${mes.slice(0, 7)}-01T12:00:00Z`))
  return t.charAt(0).toUpperCase() + t.slice(1)
}

function Selo({ children, tom = 'neutro' }: { children: React.ReactNode; tom?: 'neutro' | 'ok' | 'atencao' }) {
  const cor = tom === 'ok' ? 'border-success/50 text-success' : tom === 'atencao' ? 'border-warning/70 text-warning-foreground' : 'border-border text-muted-foreground'
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cor}`}>{children}</span>
}

/** O esqueleto de cada lista: explicação, botão de novo, cartões, e os diálogos de ficha e de exclusão. */
function Lista<T extends { id: string }>({ itens, explicacao, vazio, rotuloDoNovo, ajuda, nomeDo, cartao, ficha, excluir, aoRecado }: {
  itens: T[]
  explicacao: React.ReactNode
  vazio: string
  rotuloDoNovo: string
  ajuda: string
  nomeDo: (item: T) => string
  cartao: (item: T) => React.ReactNode
  ficha: (item: T | null, fechar: () => void, salvo: (r: Resultado) => void) => React.ReactNode
  excluir: (id: string) => Promise<Resultado>
  aoRecado: (r: Recado) => void
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState<{ tipo: 'ficha'; item: T | null } | { tipo: 'excluir'; item: T } | null>(null)
  const fechar = () => setAberto(null)
  const concluir = (r: Resultado, ok: string) => { setAberto(null); aoRecado(recadoDe(r, ok)); router.refresh() }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-3xl text-pretty text-sm text-muted-foreground">{explicacao}</p>
        <Button className="min-h-11 self-start" onClick={() => setAberto({ tipo: 'ficha', item: null })} data-ajuda={ajuda}><Plus className="size-4" aria-hidden />{rotuloDoNovo}</Button>
      </div>
      {!itens.length && <Card className="p-8 text-center text-sm text-muted-foreground">{vazio}</Card>}
      {itens.length > 0 && (
        <ul className="flex flex-col gap-3">
          {itens.map((item) => (
            <li key={item.id}>
              <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">{cartao(item)}</div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" className="min-h-11" onClick={() => setAberto({ tipo: 'ficha', item })}><Pencil className="size-4" aria-hidden />Editar<span className="sr-only"> {nomeDo(item)}</span></Button>
                  <Button variant="outline" className="min-h-11" onClick={() => setAberto({ tipo: 'excluir', item })}><Trash2 className="size-4" aria-hidden />Excluir<span className="sr-only"> {nomeDo(item)}</span></Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {aberto?.tipo === 'ficha' && ficha(aberto.item, fechar, (r) => concluir(r, 'Salvo.'))}
      {aberto?.tipo === 'excluir' && (
        <Confirmacao
          titulo="Excluir?"
          confirmar={{ rotulo: 'Excluir', icone: <Trash2 className="size-4" aria-hidden /> }}
          destrutivo
          andamento="Excluindo…"
          executar={() => excluir(aberto.item.id)}
          onFeito={(r) => concluir(r, 'Excluído.')}
          onFechar={fechar}
        >
          <p><strong>{nomeDo(aberto.item)}</strong> sai da lista e, se a página da campanha já está no ar, sai dela também. Não dá para desfazer.</p>
        </Confirmacao>
      )}
    </div>
  )
}

/** A ficha em diálogo: confere no navegador com a mesma regra do servidor, envia e mostra os erros no pé. */
function Ficha({ titulo, descricao, conferir, salvar, onFechar, onSalvo, children }: {
  titulo: string
  descricao?: string
  conferir: (f: FormData) => string[]
  salvar: (f: FormData) => Promise<Resultado>
  onFechar: () => void
  onSalvo: (r: Resultado) => void
  children: React.ReactNode
}) {
  const [erros, setErros] = useState<string[]>([])
  const [salvando, iniciar] = useTransition()
  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (salvando) return
    const f = new FormData(e.currentTarget)
    const problemas = conferir(f)
    if (problemas.length) { setErros(problemas); return }
    setErros([])
    iniciar(async () => {
      try {
        const r = await salvar(f)
        if (r.erro) { setErros([r.erro]); return }
        onSalvo(r)
      } catch {
        setErros([FALHA_DE_REDE])
      }
    })
  }
  return (
    <Dialogo titulo={titulo} descricao={descricao} largura="max-w-xl" onFechar={onFechar} podeFechar={!salvando}>
      <form onSubmit={enviar} className="flex flex-col gap-4" noValidate>
        {children}
        <Rodape erros={erros} andamento={salvando ? 'Salvando…' : ''}>
          <Button type="button" variant="outline" className="min-h-11" onClick={onFechar} disabled={salvando}>Cancelar</Button>
          <Button type="submit" className={`min-h-11 ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled disabled={salvando}>
            {salvando ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}{salvando ? 'Salvando…' : 'Salvar'}
          </Button>
        </Rodape>
      </form>
    </Dialogo>
  )
}

// ---------------------------------------------------------------- apoiadores

export function Apoiadores({ apoiadores, cotas, campanha, aoRecado }: Comum & { apoiadores: ApoiadorNoBanco[]; cotas: Cota[] }) {
  const ordem = { negociacao: 0, confirmado: 1, recebido: 2 } as const
  const lista = [...apoiadores].sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.nome.localeCompare(b.nome, 'pt-BR'))
  return (
    <Lista
      itens={lista}
      explicacao="As empresas que apoiam a campanha, desde a negociação. Na página do site só aparece quem está com o apoio confirmado ou recebido e autorizou a divulgação do nome. O valor de cada empresa nunca aparece; a página mostra só o total."
      vazio="Nenhuma empresa cadastrada. Cadastre cada apoiadora assim que a conversa começar: ela fica só aqui até você marcar que pode aparecer na página."
      rotuloDoNovo="Novo apoiador"
      ajuda="captacao.novo-apoiador"
      nomeDo={(a) => a.nome}
      aoRecado={aoRecado}
      excluir={(id) => excluirApoiador(campanha, id)}
      cartao={(a) => (
        <>
          <p className="font-medium">{a.nome}</p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5">
            <Selo tom={a.situacao === 'recebido' ? 'ok' : a.situacao === 'confirmado' ? 'atencao' : 'neutro'}>{ROTULO_DA_SITUACAO_DO_APOIO[a.situacao]}</Selo>
            <Selo tom={a.publico ? 'ok' : 'neutro'}>{a.publico ? 'Aparece na página' : 'Não aparece na página'}</Selo>
            {a.logo_arquivo && <Selo>Com logo</Selo>}
          </p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {[a.cota || null, reais(a.valor), a.apoio_em || null, a.cnpj ? `CNPJ ${formatarCnpj(a.cnpj)}` : null, a.desde ? `desde ${data(a.desde)}` : null].filter(Boolean).join(' · ') || 'Sem cota nem valor informados.'}
          </p>
          {a.observacao && <p className="mt-1 text-sm text-muted-foreground">Anotação interna: {a.observacao}</p>}
        </>
      )}
      ficha={(a, fechar, salvo) => (
        <Ficha
          key={a?.id ?? 'novo'}
          titulo={a ? 'Editar apoiador' : 'Novo apoiador'}
          descricao={a ? a.nome : 'Fica só aqui até você marcar que pode aparecer na página.'}
          conferir={(f) => {
            const logo = f.get('logo')
            const problemas = lerApoiador(f).erros
            if (logo instanceof File && logo.size > TAMANHO_MAXIMO_DO_LOGO) problemas.push('O logo pode ter até 400 KB.')
            return problemas
          }}
          salvar={(f) => salvarApoiador(campanha, a?.id ?? null, f)}
          onFechar={fechar}
          onSalvo={salvo}
        >
          <Campo rotulo="Empresa">{(p) => <input {...p} name="nome" defaultValue={a?.nome ?? ''} required maxLength={160} className={campoClass} data-autofocus />}</Campo>
          <Campo rotulo="CNPJ" opcional>{(p) => <input {...p} name="cnpj" defaultValue={a?.cnpj ? formatarCnpj(a.cnpj) : ''} inputMode="numeric" maxLength={18} className={campoClass} />}</Campo>
          <Campo rotulo="Situação do apoio">{(p) => (
            <select {...p} name="situacao" defaultValue={a?.situacao ?? 'negociacao'} className={campoClass}>
              {SITUACOES_DO_APOIO.map((s) => <option key={s} value={s}>{ROTULO_DA_SITUACAO_DO_APOIO[s]}</option>)}
            </select>
          )}</Campo>
          <Campo rotulo="Cota" opcional ajuda={cotas.length ? 'As cotas são definidas na aba “Metas e fechamento”.' : 'Nenhuma cota definida ainda; pode deixar em branco.'}>{(p) => (
            cotas.length ? (
              <select {...p} name="cota" defaultValue={a?.cota ?? ''} className={campoClass}>
                <option value="">Sem cota</option>
                {cotas.map((c) => <option key={c.nome} value={c.nome}>{c.nome}</option>)}
                {a?.cota && !cotas.some((c) => c.nome === a.cota) && <option value={a.cota}>{a.cota}</option>}
              </select>
            ) : <input {...p} name="cota" defaultValue={a?.cota ?? ''} maxLength={80} className={campoClass} />
          )}</Campo>
          <Campo rotulo="Valor em dinheiro (R$)" opcional ajuda="Entra no total “recebido” quando a situação for Recebido. O valor de cada empresa não aparece na página.">{(p) => <input {...p} name="valor" defaultValue={valorNoCampo(a?.valor)} inputMode="decimal" placeholder="5.000,00" className={campoClass} />}</Campo>
          <Campo rotulo="Apoio em serviço ou material" opcional ajuda="Aparece na página, abaixo do nome. Ex.: “Impressão de 2.000 cartazes”.">{(p) => <input {...p} name="apoio_em" defaultValue={a?.apoio_em ?? ''} maxLength={300} className={campoClass} />}</Campo>
          <Campo rotulo="Site da empresa" opcional>{(p) => <input {...p} name="site" defaultValue={a?.site ?? ''} inputMode="url" placeholder="empresa.com.br" maxLength={300} className={campoClass} />}</Campo>
          <Campo rotulo="Apoia desde" opcional>{(p) => <input {...p} name="desde" type="date" defaultValue={a?.desde ?? ''} className={campoClass} />}</Campo>
          <Campo rotulo="Logo" opcional ajuda={`PNG, JPG ou WebP, até 400 KB. ${a?.logo_arquivo ? 'Já tem um logo; enviar outro troca.' : 'Sem logo, a página mostra o nome em texto.'}`}>{(p) => <input {...p} name="logo" type="file" accept="image/png,image/jpeg,image/webp" className={campoClass} />}</Campo>
          {a?.logo_arquivo && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="remover_logo" className="size-5" />Tirar o logo e mostrar só o nome</label>}
          <label className="flex min-h-11 items-start gap-3 rounded-lg border border-border p-3 text-sm">
            <input type="checkbox" name="publico" defaultChecked={a?.publico ?? false} className="mt-0.5 size-5 shrink-0" />
            <span><strong>Pode aparecer na página do site.</strong> Marque só com a autorização da empresa para divulgar o nome e o logo.</span>
          </label>
          <Campo rotulo="Anotação interna" opcional ajuda="Não aparece no site.">{(p) => <textarea {...p} name="observacao" defaultValue={a?.observacao ?? ''} maxLength={2000} rows={3} className={campoClass} />}</Campo>
        </Ficha>
      )}
    />
  )
}

// ---------------------------------------------------------------- entregas

export function Entregas({ resultados, campanha, hoje, aoRecado }: Comum & { resultados: ResultadoNoBanco[] }) {
  return (
    <Lista
      itens={resultados}
      explicacao="Cada entrega de cartazes, cada treinamento e cada ação em escola ou comunidade, no dia em que aconteceu. A soma destas linhas é o que a página mostra como resultado. Conte só o que foi contado de verdade: cartazes entregues em mãos e pessoas presentes."
      vazio="Nenhuma entrega lançada. Enquanto esta lista estiver vazia, a página diz que a campanha está começando."
      rotuloDoNovo="Nova entrega"
      ajuda="captacao.nova-entrega"
      nomeDo={(r) => r.titulo}
      aoRecado={aoRecado}
      excluir={(id) => excluirResultado(campanha, id)}
      cartao={(r) => (
        <>
          <p className="text-sm text-muted-foreground">{data(r.data)} · {ROTULO_DO_TIPO[r.tipo]}{r.local ? ` · ${r.local}` : ''}</p>
          <p className="font-medium">{r.titulo}</p>
          <p className="mt-1 text-sm">{[r.cartazes ? `${inteiro(r.cartazes)} cartazes` : null, r.estabelecimentos ? `${inteiro(r.estabelecimentos)} estabelecimentos` : null, r.pessoas ? `${inteiro(r.pessoas)} pessoas` : null].filter(Boolean).join(' · ')}</p>
        </>
      )}
      ficha={(r, fechar, salvo) => (
        <Ficha
          key={r?.id ?? 'nova'}
          titulo={r ? 'Editar entrega' : 'Nova entrega'}
          conferir={(f) => lerResultado(f, hoje).erros}
          salvar={(f) => salvarResultado(campanha, r?.id ?? null, f)}
          onFechar={fechar}
          onSalvo={salvo}
        >
          <Campo rotulo="Dia">{(p) => <input {...p} name="data" type="date" defaultValue={r?.data ?? hoje} max={hoje} required className={campoClass} />}</Campo>
          <Campo rotulo="Tipo">{(p) => (
            <select {...p} name="tipo" defaultValue={r?.tipo ?? 'cartazes'} className={campoClass}>
              {TIPOS_DE_RESULTADO.map((t) => <option key={t} value={t}>{ROTULO_DO_TIPO[t]}</option>)}
            </select>
          )}</Campo>
          <Campo rotulo="O que foi feito" ajuda="Uma linha, como vai aparecer na página. Ex.: “Entrega nos bares da Lapa”.">{(p) => <input {...p} name="titulo" defaultValue={r?.titulo ?? ''} required maxLength={200} className={campoClass} data-autofocus />}</Campo>
          <Campo rotulo="Local" opcional ajuda="Bairro ou cidade.">{(p) => <input {...p} name="local" defaultValue={r?.local ?? ''} maxLength={200} className={campoClass} />}</Campo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Campo rotulo="Cartazes entregues">{(p) => <input {...p} name="cartazes" defaultValue={r?.cartazes || ''} inputMode="numeric" className={campoClass} />}</Campo>
            <Campo rotulo="Estabelecimentos">{(p) => <input {...p} name="estabelecimentos" defaultValue={r?.estabelecimentos || ''} inputMode="numeric" className={campoClass} />}</Campo>
            <Campo rotulo="Pessoas presentes">{(p) => <input {...p} name="pessoas" defaultValue={r?.pessoas || ''} inputMode="numeric" className={campoClass} />}</Campo>
          </div>
          <Campo rotulo="Link da matéria ou do álbum" opcional>{(p) => <input {...p} name="link" defaultValue={r?.link ?? ''} inputMode="url" maxLength={500} className={campoClass} />}</Campo>
        </Ficha>
      )}
    />
  )
}

// ---------------------------------------------------------------- cronograma

export function Cronograma({ etapas, campanha, aoRecado }: Comum & { etapas: EtapaNoBanco[] }) {
  return (
    <Lista
      itens={etapas}
      explicacao="O plano da campanha, mês a mês, até o fechamento. A página mostra as etapas em ordem; mude a situação quando a etapa começar e quando terminar."
      vazio="Nenhuma etapa cadastrada. Sem cronograma, a página não mostra a seção “Os próximos meses”."
      rotuloDoNovo="Nova etapa"
      ajuda="captacao.nova-etapa"
      nomeDo={(e) => e.titulo}
      aoRecado={aoRecado}
      excluir={(id) => excluirEtapa(campanha, id)}
      cartao={(e) => (
        <>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">{mesLegivel(e.mes)}<Selo tom={e.situacao === 'concluida' ? 'ok' : e.situacao === 'em_andamento' ? 'atencao' : 'neutro'}>{ROTULO_DA_ETAPA[e.situacao]}</Selo></p>
          <p className="font-medium">{e.titulo}</p>
          {e.descricao && <p className="mt-1 text-sm text-muted-foreground">{e.descricao}</p>}
        </>
      )}
      ficha={(e, fechar, salvo) => (
        <Ficha
          key={e?.id ?? 'nova'}
          titulo={e ? 'Editar etapa' : 'Nova etapa'}
          conferir={(f) => lerEtapa(f).erros}
          salvar={(f) => salvarEtapa(campanha, e?.id ?? null, f)}
          onFechar={fechar}
          onSalvo={salvo}
        >
          <Campo rotulo="Mês">{(p) => <input {...p} name="mes" type="month" defaultValue={e?.mes.slice(0, 7) ?? ''} required className={campoClass} />}</Campo>
          <Campo rotulo="Etapa" ajuda="Ex.: “Entrega dos cartazes no Centro e na Zona Sul”.">{(p) => <input {...p} name="titulo" defaultValue={e?.titulo ?? ''} required maxLength={160} className={campoClass} data-autofocus />}</Campo>
          <Campo rotulo="Descrição" opcional>{(p) => <textarea {...p} name="descricao" defaultValue={e?.descricao ?? ''} maxLength={600} rows={3} className={campoClass} />}</Campo>
          <Campo rotulo="Situação">{(p) => (
            <select {...p} name="situacao" defaultValue={e?.situacao ?? 'prevista'} className={campoClass}>
              {SITUACOES_DA_ETAPA.map((s) => <option key={s} value={s}>{ROTULO_DA_ETAPA[s]}</option>)}
            </select>
          )}</Campo>
        </Ficha>
      )}
    />
  )
}

// ---------------------------------------------------------------- uso do dinheiro

export function UsoDoDinheiro({ aplicacoes, campanha, hoje, aoRecado, mostrarValores }: Comum & { aplicacoes: AplicacaoNoBanco[]; mostrarValores: boolean }) {
  return (
    <Lista
      itens={aplicacoes}
      explicacao={<>Cada gasto pago com o dinheiro da campanha. {mostrarValores ? 'A página soma por destino (impressão, treinamentos, entrega…) e mostra o total; a descrição de cada gasto fica só aqui.' : 'Os valores estão ocultos na página (aba “Metas e fechamento”); continue lançando, para o relatório de fechamento.'}</>}
      vazio="Nenhum gasto lançado."
      rotuloDoNovo="Novo gasto"
      ajuda="captacao.novo-gasto"
      nomeDo={(a) => a.descricao}
      aoRecado={aoRecado}
      excluir={(id) => excluirAplicacao(campanha, id)}
      cartao={(a) => (
        <>
          <p className="text-sm text-muted-foreground">{data(a.data)} · {ROTULO_DA_APLICACAO[a.categoria]}</p>
          <p className="font-medium">{a.descricao}</p>
          <p className="mt-1 text-sm tabular-nums">{reais(a.valor)}</p>
        </>
      )}
      ficha={(a, fechar, salvo) => (
        <Ficha
          key={a?.id ?? 'novo'}
          titulo={a ? 'Editar gasto' : 'Novo gasto'}
          conferir={(f) => lerAplicacao(f, hoje).erros}
          salvar={(f) => salvarAplicacao(campanha, a?.id ?? null, f)}
          onFechar={fechar}
          onSalvo={salvo}
        >
          <Campo rotulo="Dia">{(p) => <input {...p} name="data" type="date" defaultValue={a?.data ?? hoje} max={hoje} required className={campoClass} />}</Campo>
          <Campo rotulo="Em que foi usado">{(p) => (
            <select {...p} name="categoria" defaultValue={a?.categoria ?? 'impressao'} className={campoClass}>
              {CATEGORIAS_DE_APLICACAO.map((c) => <option key={c} value={c}>{ROTULO_DA_APLICACAO[c]}</option>)}
            </select>
          )}</Campo>
          <Campo rotulo="Descrição" ajuda="Não aparece no site. Ex.: “Gráfica X, 3.000 cartazes A3”.">{(p) => <input {...p} name="descricao" defaultValue={a?.descricao ?? ''} required maxLength={300} className={campoClass} data-autofocus />}</Campo>
          <Campo rotulo="Valor (R$)">{(p) => <input {...p} name="valor" defaultValue={valorNoCampo(a?.valor)} inputMode="decimal" placeholder="1.250,00" required className={campoClass} />}</Campo>
        </Ficha>
      )}
    />
  )
}
