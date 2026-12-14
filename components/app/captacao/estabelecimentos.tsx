'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { BadgeCheck, Camera, Check, ExternalLink, Loader2, MapPin, MapPinOff, MessageCircle, Save, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { campoClass } from '@/components/app/imprensa/comum'
import { Campo, FALHA_DE_REDE, OCUPADO_SEM_PERDER_FOCO, diaEHora, recadoDe, type Recado } from '@/components/app/transparencia/comum'
import { formatarCnpj } from '@/lib/transparencia/regras'
import { atualizarEstabelecimento, confirmarEstabelecimento, decidirFoto, excluirEstabelecimento, ligarWhatsappDaCampanha } from '@/app/actions/captacao'
import {
  enderecoEmLinha, etapaDoFunil, funilDosEstabelecimentos, pontoValido, rotuloDaOrigem, urlDoComprovante,
  type EstabelecimentoNoBanco, type EtapaDoFunil, type LinhaDoFunil, type SituacaoDoEstabelecimento, type WhatsappDaCampanha,
} from '@/lib/captacao/estabelecimentos'
import { inteiro, type SlugDaCampanha } from '@/lib/captacao/regras'
import type { FotoNoBanco } from '@/lib/captacao/fotos'

const ROTULO: Record<SituacaoDoEstabelecimento, string> = { ativo: 'Ativo', oculto: 'Oculto (fora do mapa e sem comprovante)' }
const telefoneLegivel = (t: string) => t.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3')
const ETAPA: Record<EtapaDoFunil, string> = { cadastrado: 'Falta confirmar', confirmado: 'Confirmado, falta a primeira leitura', ativado: 'Cartaz ativo' }
const POR: Record<string, string> = { email: 'pelo e-mail', whatsapp: 'pelo WhatsApp', equipe: 'pela equipe' }
const parte = (n: number, de: number) => (de ? ` (${Math.round((n / de) * 100)}%)` : '')

/** O funil numa tabela pequena: quantos passaram de cada marco, no total e por origem do cadastro. */
function Funil({ total, porOrigem }: { total: LinhaDoFunil; porOrigem: LinhaDoFunil[] }) {
  const linhas = porOrigem.length > 1 ? [total, ...porOrigem] : [total]
  return (
    <Card className="overflow-x-auto p-4" data-ajuda="captacao-funil">
      <table className="w-full min-w-[26rem] text-sm">
        <caption className="mb-2 text-left font-medium">O funil: de quem se cadastra a quem põe o cartaz na parede</caption>
        <thead><tr className="text-left text-muted-foreground"><th scope="col" className="py-1 pr-3 font-normal">Origem</th><th scope="col" className="py-1 pr-3 font-normal">Cadastrados</th><th scope="col" className="py-1 pr-3 font-normal">Confirmados</th><th scope="col" className="py-1 font-normal">Cartaz ativo</th></tr></thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.origem} className="border-t">
              <th scope="row" className="py-2 pr-3 text-left font-medium">{l.origem}</th>
              <td className="py-2 pr-3 tabular-nums">{inteiro(l.cadastrados)}</td>
              <td className="py-2 pr-3 tabular-nums">{inteiro(l.confirmados)}<span className="text-muted-foreground">{parte(l.confirmados, l.cadastrados)}</span></td>
              <td className="py-2 tabular-nums">{inteiro(l.ativados)}<span className="text-muted-foreground">{parte(l.ativados, l.confirmados)}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-muted-foreground">Confirmado: tocou no link do e-mail ou mandou a mensagem pelo WhatsApp. Cartaz ativo: o QR foi lido pelo menos uma vez. A origem da visita só é gravada de quem aceitou a medição no aviso de cookies.</p>
    </Card>
  )
}

/**
 * Os estabelecimentos que se cadastraram sozinhos pela página da campanha. A
 * equipe não lança nada aqui: confere, corrige o ponto de quem o mapa não
 * achou e oculta cadastro falso.
 */
export function Estabelecimentos({ estabelecimentos, fotos, whatsapp, campanha, aoRecado }: { estabelecimentos: EstabelecimentoNoBanco[]; fotos: FotoNoBanco[]; whatsapp: WhatsappDaCampanha; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const [busca, setBusca] = useState('')
  const porId = new Map(estabelecimentos.map((e) => [e.id, e]))
  const pendentes = fotos.filter((f) => f.situacao === 'pendente' && f.temArquivo && porId.has(f.estabelecimentoId))
  const publicada = new Map(fotos.filter((f) => f.situacao === 'aprovada' && f.temArquivo).map((f) => [f.estabelecimentoId, f]))
  const ativos = estabelecimentos.filter((e) => e.situacao === 'ativo')
  const semPonto = ativos.filter((e) => e.no_mapa && !pontoValido(e.lat, e.lng)).length
  const funil = funilDosEstabelecimentos(estabelecimentos)
  const termo = busca.trim().toLowerCase()
  const visiveis = termo
    ? estabelecimentos.filter((e) => [e.nome, e.cnpj, e.codigo, e.bairro, e.cidade, e.responsavel, e.email ?? '', e.whatsapp ?? ''].some((v) => v.toLowerCase().includes(termo)))
    : estabelecimentos
  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-3xl text-pretty text-sm text-muted-foreground">
        Bares, restaurantes e lanchonetes que se cadastraram pela página da campanha ou pelo WhatsApp. Cada um recebe um QR próprio para o cartaz; o número é de leituras desse QR, não de pessoas que viram o cartaz. Só aparece no mapa quem autorizou, tem o ponto localizado e já teve o QR lido pelo menos uma vez.
      </p>
      <ul className="grid gap-3 sm:grid-cols-3">
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(ativos.length)}</p><p className="text-sm text-muted-foreground">cadastros</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(ativos.filter((e) => e.ativadoEm && e.no_mapa && pontoValido(e.lat, e.lng)).length)}</p><p className="text-sm text-muted-foreground">no mapa do site</p></Card></li>
        <li><Card className="p-4"><p className="text-2xl font-semibold tabular-nums">{inteiro(ativos.reduce((s, e) => s + e.acessos, 0))}</p><p className="text-sm text-muted-foreground">leituras do QR</p></Card></li>
      </ul>
      {pendentes.length > 0 && <FotosEmConferencia fotos={pendentes} casas={porId} campanha={campanha} aoRecado={aoRecado} />}
      {ativos.length > 0 && <Funil total={funil.total} porOrigem={funil.porOrigem} />}
      <NumeroDaCampanha whatsapp={whatsapp} campanha={campanha} aoRecado={aoRecado} />
      {semPonto > 0 && (
        <Card className="border-warning/50 bg-warning/5 p-4 text-sm">
          <p className="font-medium">{semPonto} {semPonto === 1 ? 'estabelecimento autorizou o mapa, mas o endereço não foi localizado' : 'estabelecimentos autorizaram o mapa, mas o endereço não foi localizado'}.</p>
          <p className="mt-1 text-muted-foreground">Abra o endereço no Google Maps, toque e segure no local, copie os dois números e cole no campo “Ponto no mapa”.</p>
        </Card>
      )}
      {estabelecimentos.length > 5 && (
        <Campo rotulo="Procurar" complemento="por nome, CNPJ, código, bairro ou e-mail" opcional>{(c) => <input {...c} type="search" value={busca} onChange={(e) => setBusca(e.target.value)} className={campoClass} />}</Campo>
      )}
      {!estabelecimentos.length && <Card className="p-8 text-center text-sm text-muted-foreground">Nenhum estabelecimento ainda. Quando alguém preencher o cadastro na página da campanha, ele aparece aqui sozinho.</Card>}
      {estabelecimentos.length > 0 && !visiveis.length && <p className="text-sm text-muted-foreground">Nada encontrado para “{busca}”.</p>}
      <ul className="flex flex-col gap-3">
        {visiveis.slice(0, 200).map((e) => <li key={e.id}><Cartao e={e} foto={publicada.get(e.id) ?? null} campanha={campanha} aoRecado={aoRecado} /></li>)}
      </ul>
      {visiveis.length > 200 && <p className="text-sm text-muted-foreground">Mostrando 200 de {inteiro(visiveis.length)}. Use a busca para achar os demais.</p>}
    </div>
  )
}

/**
 * O WhatsApp da campanha é um número só dela: o dono do bar não conversa com o número do Palácio, que é da equipe.
 * Sem esse número, a página e o cadastro saem sem o botão do WhatsApp (o e-mail continua confirmando).
 */
function NumeroDaCampanha({ whatsapp, campanha, aoRecado }: { whatsapp: WhatsappDaCampanha; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [ocupado, iniciar] = useTransition()
  const ligar = () => iniciar(async () => {
    try {
      aoRecado(recadoDe(await ligarWhatsappDaCampanha(campanha), 'Recebimento ligado. Toque em “Atualizar a página no site” para o botão do WhatsApp aparecer lá.'))
      router.refresh()
    } catch {
      aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
  })
  const ligado = whatsapp?.recebimento === 'ligado'
  return (
    <Card className="flex flex-col gap-2 p-4 text-sm" data-ajuda="captacao-whatsapp">
      <p className="flex items-center gap-2 font-medium"><MessageCircle className="size-4 shrink-0" aria-hidden />WhatsApp da campanha</p>
      {!whatsapp ? (
        <>
          <p className="text-muted-foreground">Ainda sem número. A campanha usa um número de WhatsApp só dela, separado do número do Palácio. Enquanto ele não estiver aqui, a página e o cadastro ficam sem o botão do WhatsApp, e a confirmação segue pelo e-mail.</p>
          <p className="text-muted-foreground">Para ligar: conecte o número novo na Kapso e salve o Phone number ID dele em <Link href="/configuracoes/integracoes" className="text-primary underline underline-offset-2">Integrações</Link>, no cartão do WhatsApp, no campo do número da campanha. Depois volte aqui.</p>
        </>
      ) : (
        <>
          <p>{whatsapp.numero ? <>Número: <span className="font-semibold">{whatsapp.numero}</span></> : 'O número está salvo, mas a Kapso não respondeu qual é agora.'} <span className="text-muted-foreground">· {ligado ? 'recebendo mensagens' : whatsapp.recebimento === 'desconhecido' ? 'não foi possível conferir o recebimento agora' : 'recebimento desligado: quem escreve fica sem resposta'}</span></p>
          {!ligado && (
            <div>
              <Button type="button" onClick={ligar} disabled={ocupado} className="min-h-11">
                {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <MessageCircle className="size-4" aria-hidden />}Ligar o recebimento
              </Button>
            </div>
          )}
          <p className="text-muted-foreground">Este número só cadastra e confirma estabelecimentos. Depois de trocar de número, toque em “Atualizar a página no site”.</p>
        </>
      )}
    </Card>
  )
}

/**
 * As fotos do cartaz que os estabelecimentos enviaram pelo comprovante e que esperam a conferência. Nada vai à página
 * da campanha sem passar por aqui: o código de participação está no QR do cartaz, então qualquer pessoa consegue enviar.
 */
function FotosEmConferencia({ fotos, casas, campanha, aoRecado }: { fotos: FotoNoBanco[]; casas: Map<string, EstabelecimentoNoBanco>; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const [ocupada, setOcupada] = useState<string | null>(null)
  const [, iniciar] = useTransition()
  const decidir = (id: string, decisao: 'aprovar' | 'recusar') => {
    setOcupada(id)
    iniciar(async () => {
      try {
        aoRecado(recadoDe(await decidirFoto(campanha, id, decisao), decisao === 'aprovar' ? 'Foto publicada na página da campanha.' : 'Foto recusada. O comprovante avisa o estabelecimento para enviar outra.'))
        router.refresh()
      } catch {
        aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
      } finally {
        setOcupada(null)
      }
    })
  }
  return (
    <Card className="flex flex-col gap-3 border-primary/40 p-4" data-ajuda="captacao-fotos">
      <div>
        <p className="flex items-center gap-2 font-medium"><Camera className="size-4 shrink-0" aria-hidden />{fotos.length === 1 ? '1 foto de cartaz espera a conferência' : `${fotos.length} fotos de cartaz esperam a conferência`}</p>
        <p className="mt-1 text-pretty text-sm text-muted-foreground">Aprove só a foto que mostra o cartaz da campanha no lugar e não tem pessoas que se possa reconhecer. A foto aprovada aparece na página da campanha com o nome, o bairro e a cidade do estabelecimento, depois que o cartaz dele estiver ativo.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {fotos.map((f) => {
          const e = casas.get(f.estabelecimentoId)!
          return (
            <li key={f.id} className="flex flex-col gap-2 rounded-lg border p-3">
              <a href={`/captacao/foto/${f.id}`} target="_blank" rel="noopener noreferrer" className="block">
                <img src={`/captacao/foto/${f.id}`} alt={`Foto enviada por ${e.nome}; toque para ampliar`} loading="lazy" className="aspect-[4/3] w-full rounded-md bg-muted object-contain" />
              </a>
              <p className="text-sm"><span className="font-medium">{e.nome}</span><span className="text-muted-foreground"> · enviada em {diaEHora(f.criadaEm)}{e.ativadoEm ? '' : ' · cartaz ainda sem a primeira leitura'}</span></p>
              <div className="flex flex-wrap gap-2">
                <Button className="min-h-11" disabled={ocupada !== null} onClick={() => decidir(f.id, 'aprovar')}>
                  {ocupada === f.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}Aprovar
                </Button>
                <Button variant="outline" className="min-h-11" disabled={ocupada !== null} onClick={() => decidir(f.id, 'recusar')}><X className="size-4" aria-hidden />Recusar</Button>
              </div>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function Cartao({ e, foto, campanha, aoRecado }: { e: EstabelecimentoNoBanco; foto: FotoNoBanco | null; campanha: SlugDaCampanha; aoRecado: (r: Recado) => void }) {
  const router = useRouter()
  const pontoInicial = pontoValido(e.lat, e.lng) ? `${e.lat}, ${e.lng}` : ''
  const [situacao, setSituacao] = useState(e.situacao)
  const [noMapa, setNoMapa] = useState(e.no_mapa)
  const [ponto, setPonto] = useState(pontoInicial)
  const [confirmando, setConfirmando] = useState(false)
  const [ocupado, iniciar] = useTransition()
  const mudou = situacao !== e.situacao || noMapa !== e.no_mapa || ponto.trim() !== pontoInicial
  const rodar = (acao: () => Promise<{ erro?: string; aviso?: string }>, certo: string) => iniciar(async () => {
    try {
      aoRecado(recadoDe(await acao(), certo))
      router.refresh()
    } catch {
      aoRecado({ tipo: 'erro', texto: FALHA_DE_REDE })
    }
  })
  const temPonto = pontoValido(e.lat, e.lng)
  const etapa = etapaDoFunil(e)
  return (
    <Card className={`flex flex-col gap-3 p-4 ${e.situacao === 'oculto' ? 'opacity-70' : ''}`}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-medium">{e.nome} <span className="font-normal text-muted-foreground">· CNPJ {formatarCnpj(e.cnpj)}</span></p>
          <p className="text-sm">{enderecoEmLinha(e)}</p>
          <p className="text-sm text-muted-foreground">
            {e.responsavel}
            {e.email ? <> · <a className="underline underline-offset-2" href={`mailto:${e.email}`}>{e.email}</a></> : null}
            {e.whatsapp ? <> · <a className="underline underline-offset-2" href={`https://wa.me/${e.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></> : null}
            {e.telefone ? <> · <a className="underline underline-offset-2" href={`tel:+55${e.telefone}`}>{telefoneLegivel(e.telefone)}</a></> : null}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Cadastro em {diaEHora(e.criadoEm)} · {rotuloDaOrigem(e)} · código <span className="font-mono font-semibold text-foreground">{e.codigo}</span></p>
          <p className="text-sm"><span className="font-medium">{ETAPA[etapa]}</span><span className="text-muted-foreground">{e.confirmadoEm ? ` · confirmado ${POR[e.confirmadoPor ?? ''] ?? ''} em ${diaEHora(e.confirmadoEm)}` : ''}{e.ativadoEm ? ` · primeira leitura em ${diaEHora(e.ativadoEm)}` : ''}</span></p>
        </div>
        <div className="flex shrink-0 flex-col gap-1 text-sm sm:items-end">
          <p className="text-lg font-semibold tabular-nums">{inteiro(e.acessos)} <span className="text-sm font-normal text-muted-foreground">{e.acessos === 1 ? 'leitura' : 'leituras'}</span></p>
          <p className="flex items-center gap-1 text-muted-foreground">
            {e.no_mapa && temPonto && e.ativadoEm ? <MapPin className="size-4" aria-hidden /> : <MapPinOff className="size-4" aria-hidden />}
            {!e.no_mapa ? 'Não autorizou o mapa' : !temPonto ? 'Sem ponto no mapa' : e.ativadoEm ? 'No mapa' : 'Vai ao mapa na primeira leitura'}
          </p>
          {e.situacao === 'ativo' && <a className="inline-flex min-h-11 items-center gap-1 underline underline-offset-2" href={urlDoComprovante(e.codigo)} target="_blank" rel="noopener noreferrer">Comprovante e QR<ExternalLink className="size-3.5" aria-hidden /></a>}
        </div>
      </div>
      {foto && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
          <a href={`/captacao/foto/${foto.id}`} target="_blank" rel="noopener noreferrer" className="shrink-0">
            <img src={`/captacao/foto/${foto.id}`} alt={`Foto do cartaz em ${e.nome}; toque para ampliar`} loading="lazy" className="h-20 w-28 rounded-md bg-muted object-cover" />
          </a>
          <p className="min-w-0 flex-1"><span className="font-medium">Foto do cartaz publicada</span><span className="text-muted-foreground">{e.ativadoEm ? ' na página da campanha' : ': aparece na página depois da primeira leitura do QR'}{foto.decididaEm ? ` · aprovada em ${diaEHora(foto.decididaEm)}` : ''}</span></p>
          <Button variant="outline" className="min-h-11" disabled={ocupado} onClick={() => rodar(() => decidirFoto(campanha, foto.id, 'recusar'), 'Foto retirada da página.')}><X className="size-4" aria-hidden />Retirar a foto</Button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,14rem)_1fr] sm:items-end">
        <Campo rotulo="Situação" complemento={`de ${e.nome}`}>{(c) => (
          <select {...c} value={situacao} onChange={(ev) => setSituacao(ev.target.value as SituacaoDoEstabelecimento)} className={campoClass}>
            <option value="ativo">{ROTULO.ativo}</option>
            <option value="oculto">{ROTULO.oculto}</option>
          </select>
        )}</Campo>
        <Campo rotulo="Ponto no mapa" complemento={`de ${e.nome}: latitude e longitude`} opcional>{(c) => <input {...c} value={ponto} onChange={(ev) => setPonto(ev.target.value)} placeholder="-22.9068, -43.1729" inputMode="text" className={campoClass} />}</Campo>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={noMapa} onChange={(ev) => setNoMapa(ev.target.checked)} />
          Aparece no mapa (só com a autorização do dono)
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button className={`min-h-11 ${OCUPADO_SEM_PERDER_FOCO.className}`} focusableWhenDisabled disabled={!mudou || ocupado}
          onClick={() => rodar(() => atualizarEstabelecimento(campanha, e.id, { situacao, noMapa, ponto }), 'Estabelecimento atualizado.')}>
          {ocupado ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />}Salvar
        </Button>
        {etapa === 'cadastrado' && e.situacao === 'ativo' && (
          <Button variant="outline" className="min-h-11" disabled={ocupado} onClick={() => rodar(() => confirmarEstabelecimento(campanha, e.id), 'Cadastro confirmado.')}>
            <BadgeCheck className="size-4" aria-hidden />Confirmar pela equipe
          </Button>
        )}
        {confirmando ? (
          <>
            <span className="text-sm">Apagar o cadastro e as leituras? O QR impresso deixa de contar.</span>
            <Button variant="destructive" className="min-h-11" disabled={ocupado} onClick={() => rodar(() => excluirEstabelecimento(campanha, e.id), 'Estabelecimento excluído.')}>Apagar</Button>
            <Button variant="outline" className="min-h-11" onClick={() => setConfirmando(false)}>Cancelar</Button>
          </>
        ) : (
          <Button variant="outline" className="min-h-11" onClick={() => setConfirmando(true)}><Trash2 className="size-4" aria-hidden />Excluir</Button>
        )}
      </div>
    </Card>
  )
}
