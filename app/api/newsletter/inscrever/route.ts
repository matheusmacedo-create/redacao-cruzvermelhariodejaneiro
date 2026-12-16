import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  normalizarEmail, normalizarNome, normalizarWhatsapp, ipDoPedido, origemDaInscricao,
  TEXTO_DO_CONSENTIMENTO, TEXTO_ANTIGO_DO_CONSENTIMENTO, TEXTO_ANTIGO_DO_CONSENTIMENTO_WHATSAPP, aceiteAntigoDoMaterial, ehAceiteUnico,
} from '@/lib/newsletter/inscricao'
import {
  espacoDaNewsletter, urlDeSaida, urlDeSaidaEmUmClique, cabecalhosDeCors,
} from '@/lib/newsletter/contexto'
import { emailDeBoasVindas, emailDoMaterial } from '@/lib/newsletter/modelo'
import { materialPorId, urlDaListaDaFamilia } from '@/lib/newsletter/materiais'
import { enviarEmail, emailConfigurado, semChave } from '@/lib/newsletter/resend'
import { decidirInscricao, LIMITE_POR_IP, HORAS_ENTRE_ENTREGAS, type InscritoExistente } from '@/lib/newsletter/decisao'
import { origemDaVisita } from '@/lib/newsletter/origem-da-visita'
import { carregarVoluntarios, ehVoluntario, listaDeVoluntarios } from '@/lib/newsletter/voluntarios'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Inscrição na newsletter, vinda do site institucional.
 *
 * Esta é a PRIMEIRA rota de escrita da aplicação aberta sem sessão. Todas as
 * outras exigem um membro do espaço; esta, por definição, não pode. Por isso
 * ela nasce com as quatro defesas que uma rota assim precisa ter desde o
 * primeiro dia — depois vira dívida:
 *
 *  1. ARMADILHA. Um campo escondido que humano nenhum preenche. Robô de
 *     formulário preenche tudo que encontra; quando vier preenchido, a
 *     resposta é de sucesso e nada é gravado. Enganar o robô é melhor do que
 *     recusá-lo, porque recusa ele tenta de novo, diferente.
 *
 *  2. LIMITE POR ENDEREÇO DE IP, contado no banco. Um contador em memória não
 *     serve: cada instância da função tem a sua, e o atacante cai numa
 *     instância nova a cada chamada. O banco é o único lugar onde a contagem
 *     é compartilhada de verdade.
 *
 *  3. RESPOSTA SEMPRE IGUAL. Se a rota dissesse "este e-mail já está
 *     inscrito", qualquer um descobriria quem é da lista testando endereços,
 *     um a um. A lista de quem apoia uma instituição humanitária não é
 *     informação pública.
 *
 *  4. ACEITE GRAVADO E SAÍDA À MOSTRA. Até 19/11/2026 a quarta defesa era a
 *     confirmação em duas etapas: a pessoa só entrava depois de clicar no
 *     link do convite. Saiu por decisão da filial: de 38 pessoas que pediram
 *     para receber, 28 não clicaram e ficaram de fora, com o aceite marcado.
 *     Agora quem deixa o e-mail e marca o aceite ENTRA NA LISTA NA HORA. O
 *     que protege quem foi inscrito por outra pessoa é o link de saída, no
 *     corpo das boas-vindas e no rodapé de toda mensagem; e o que tira da
 *     lista o endereço que não existe é o webhook do Resend
 *     (app/api/webhooks/resend, que depende de RESEND_WEBHOOK_SECRET).
 *     Vale também para quem um dia saiu: voltar pelo formulário, marcando o
 *     aceite de novo, é um pedido novo.
 *
 * O endereço é SEMPRE gravado antes de tentar enviar a primeira mensagem. Se
 * o Resend estiver fora, a pessoa já está na lista e recebe a próxima edição:
 * perder o endereço de quem quis se inscrever seria o único erro irreversível.
 *
 * PEDIDO DE MATERIAL (09/11/2026). A caixa "Receba a lista do kit de emergência"
 * das matérias (lib/site/caixa-de-material.ts) manda para cá com o campo
 * `material`. É a mesma inscrição, com as mesmas quatro defesas, e três
 * diferenças: o texto do aceite gravado é o do material (a pessoa autorizou a
 * lista e depois as notícias), a origem é "materia" e o convite é a mensagem
 * que entrega o arquivo, cujo botão confirma a inscrição
 * (lib/newsletter/materiais.ts). Quem já está na lista também recebe o
 * arquivo, numa mensagem sem convite e sem mexer no registro dela, no máximo
 * uma vez por dia (decisao.ts, `entregar`). No primeiro pedido de verdade,
 * em 09/11/2026, um inscrito antigo pediu a lista e não recebeu nada: a caixa
 * tinha prometido o que a regra não deixava cumprir.
 *
 * A trava dessa entrega é a janela de um dia POR ENDEREÇO, e não o limite por
 * IP: a entrega não grava o IP de quem pediu (seria reescrever o registro do
 * consentimento de outra pessoa), então a defesa 2 não a conta. O pior que um
 * robô consegue com ela é uma mensagem por dia, com a lista, a quem já
 * escolheu receber mensagens da filial.
 */

/** A mesma resposta para todo caminho de sucesso — inclusive os que não gravam. */
const RECADO = 'Inscrição feita! Você passa a receber as novidades da Cruz Vermelha do Rio de Janeiro no seu e-mail.'

/**
 * O recado de quando a primeira mensagem NÃO saiu (sem chave do Resend, ou a chamada falhou).
 *
 * Na inscrição comum é o mesmo recado: a pessoa está na lista de qualquer jeito, e as boas-vindas não carregam nada
 * de que ela precise. No pedido de material é outro (o do material): ali a mensagem é o que ela pediu, e dizer "vai
 * para o seu e-mail" de uma mensagem que comprovadamente não saiu é mandar esperar pelo que não vem.
 */
const RECADO_SEM_ENVIO = RECADO

type Campos = {
  email: unknown; nome: unknown; armadilha: unknown; consentimento: unknown; material: unknown; origem: unknown
  whatsapp: unknown; consentimentoWhatsapp: unknown; lista: unknown
  /** `unico` nos formulários de uma caixa só (06/12/2026); ausente nas páginas antigas, de duas caixas. */
  aceite: unknown
  /** O "sim" para estatística no aviso de cookies e a origem da visita (lib/newsletter/origem-da-visita.ts). Só por JSON. */
  medicao: unknown; visita: unknown
}

/**
 * Aceita JSON e formulário comum.
 *
 * O formulário comum importa: o site institucional é HTML estático, e um
 * <form> que funcione sem JavaScript é o caminho que nunca quebra — inclusive
 * para quem navega com script bloqueado.
 */
async function lerCampos(request: NextRequest): Promise<Campos> {
  const tipo = request.headers.get('content-type') ?? ''
  if (tipo.includes('application/json')) {
    const corpo = await request.json().catch(() => ({})) as Record<string, unknown>
    return { email: corpo.email, nome: corpo.nome, armadilha: corpo.site, consentimento: corpo.consentimento, material: corpo.material, origem: corpo.origem,
      whatsapp: corpo.whatsapp, consentimentoWhatsapp: corpo.consentimento_whatsapp, lista: corpo.lista, aceite: corpo.aceite,
      medicao: corpo.medicao, visita: corpo.visita }
  }
  const form = await request.formData().catch(() => null)
  return {
    email: form?.get('email') ?? undefined,
    nome: form?.get('nome') ?? undefined,
    armadilha: form?.get('site') ?? undefined,
    consentimento: form?.get('consentimento') ?? undefined,
    material: form?.get('material') ?? undefined,
    origem: form?.get('origem') ?? undefined,
    whatsapp: form?.get('whatsapp') ?? undefined,
    consentimentoWhatsapp: form?.get('consentimento_whatsapp') ?? undefined,
    lista: form?.get('lista') ?? undefined,
    aceite: form?.get('aceite') ?? undefined,
    // Sem JavaScript a caixa não lê o aviso de cookies: a inscrição fica sem a informação (medicao_aceita nulo).
    medicao: undefined,
    visita: undefined,
  }
}

/** Caixa marcada, do jeito que chega por JSON (true) e por formulário comum ('on', '1'). */
function caixaMarcada(valor: unknown): boolean {
  return valor === true || valor === 'on' || valor === 'true' || valor === '1'
}

/** Formulário sem JavaScript navega para a resposta; a de JSON fica em JSON. */
function querHtml(request: NextRequest): boolean {
  const tipo = request.headers.get('content-type') ?? ''
  const aceita = request.headers.get('accept') ?? ''
  return !tipo.includes('application/json') && aceita.includes('text/html')
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cabecalhosDeCors(request.headers.get('origin')) })
}

export async function POST(request: NextRequest) {
  const cors = cabecalhosDeCors(request.headers.get('origin'))
  const html = querHtml(request)

  const responder = (ok: boolean, recado: string, status = 200) => {
    if (html) {
      const destino = new URL(ok ? '/newsletter/quase-la' : '/newsletter/erro', request.nextUrl.origin)
      // O recado viaja também no sucesso: sem envio configurado ele é outro, e
      // a página não tem como saber disso sozinha.
      destino.searchParams.set(ok ? 'recado' : 'motivo', recado)
      return NextResponse.redirect(destino, { status: 303 })
    }
    return NextResponse.json(ok ? { ok: true, recado } : { ok: false, erro: recado }, { status, headers: cors })
  }

  const campos = await lerCampos(request)

  // O material pedido, quando o formulário é a caixa de uma matéria. Campo ausente ou vazio é a inscrição comum.
  const pediuMaterial = typeof campos.material === 'string' && campos.material.trim() !== ''
  const material = pediuMaterial ? materialPorId(campos.material) : null
  // Os recados deste pedido: os do material, ou os da inscrição comum. Todo caminho de sucesso usa o mesmo.
  const recado = material?.recado ?? RECADO
  const recadoSemEnvio = material?.recadoSemEnvio ?? RECADO_SEM_ENVIO
  // A lista do kit montada para a família: só vira um link na mensagem; as respostas não são gravadas.
  const urlDaLista = urlDaListaDaFamilia(material, campos.lista)

  // Defesa 1: a armadilha. Sucesso para o robô, sem gravar nada.
  if (typeof campos.armadilha === 'string' && campos.armadilha.trim()) {
    return responder(true, recado)
  }

  // Material que não existe: página antiga em cache ou formulário forjado. Não vira inscrição comum, porque o aceite
  // que a pessoa leu na caixa não é o da newsletter, e gravar um texto que ela não viu seria registrar o que não houve.
  if (pediuMaterial && !material) {
    return responder(false, 'Este formulário está desatualizado. Recarregue a página e tente de novo.', 400)
  }

  const email = normalizarEmail(campos.email)
  if (!email) return responder(false, 'Confira o endereço de e-mail digitado.', 400)

  // O aceite é obrigatório e explícito. Ausente = não há consentimento a
  // registrar, e sem consentimento a instituição não pode enviar nada.
  const aceitou = caixaMarcada(campos.consentimento)
  if (!aceitou) {
    return responder(false, 'É preciso autorizar o envio para concluir a inscrição.', 400)
  }

  // ACEITE ÚNICO (06/12/2026): o formulário de uma caixa só manda `aceite=unico`, e a caixa marcada autoriza o
  // e-mail e, para quem informa o celular, o WhatsApp. Pedido sem o campo veio de página antiga, ainda com as duas
  // caixas: ali vale a regra antiga (autorização própria do WhatsApp) e grava-se o texto que aquela página mostrava.
  const unico = ehAceiteUnico(campos.aceite)
  const textoDoAceite = unico
    ? material?.consentimento ?? TEXTO_DO_CONSENTIMENTO
    : material ? aceiteAntigoDoMaterial(material) : TEXTO_ANTIGO_DO_CONSENTIMENTO

  // O WhatsApp é opcional. Número digitado errado volta com o recado, em vez de ser descartado em silêncio: a pessoa
  // quis deixar o número.
  const whatsapp = normalizarWhatsapp(campos.whatsapp)
  if (whatsapp === null) {
    return responder(false, 'Confira o WhatsApp digitado, com o DDD. Se preferir, deixe o campo em branco.', 400)
  }
  if (whatsapp && !unico && !caixaMarcada(campos.consentimentoWhatsapp)) {
    return responder(false, 'Marque a autorização do WhatsApp ou apague o número.', 400)
  }

  const nome = normalizarNome(campos.nome)
  const ip = ipDoPedido(request.headers)
  const agente = request.headers.get('user-agent')?.slice(0, 300) ?? null

  const espaco = await espacoDaNewsletter()
  if ('erro' in espaco) {
    console.error('[newsletter]', espaco.erro)
    return responder(false, 'A inscrição está indisponível neste momento. Tente mais tarde.', 503)
  }

  const admin = createAdminClient()

  // As colunas do WhatsApp, só quando a pessoa deixou o número com a autorização. Vazio não apaga o que já existe.
  const colunasDoWhatsapp: {
    whatsapp?: string; whatsapp_consentimento_texto?: string; whatsapp_consentido_em?: string; whatsapp_consentimento_ip?: string | null
  } = whatsapp
    ? {
        whatsapp,
        whatsapp_consentimento_texto: unico ? textoDoAceite : TEXTO_ANTIGO_DO_CONSENTIMENTO_WHATSAPP,
        whatsapp_consentido_em: new Date().toISOString(),
        whatsapp_consentimento_ip: ip,
      }
    : {}

  // Defesa 2: limite por IP, contado no banco — o único lugar onde a contagem
  // é compartilhada entre as instâncias da função. Conta por updated_at (o
  // gatilho newsletter_inscritos_touch o atualiza): o reenvio de um endereço
  // que já existe também gasta a cota — senão bastava repetir o mesmo e-mail
  // para mandar convites sem limite.
  let inscricoesDoIpNaHora = 0
  if (ip) {
    const desde = new Date(Date.now() - 3600_000).toISOString()
    const { count } = await admin
      .from('newsletter_inscritos')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', espaco.id)
      .eq('consentimento_ip', ip)
      .gte('updated_at', desde)
    inscricoesDoIpNaHora = count ?? 0
  }

  const { data: existente } = await admin
    .from('newsletter_inscritos')
    .select('id, estado, token_descadastro, updated_at')
    .eq('workspace_id', espaco.id)
    .eq('email', email)
    .maybeSingle()

  const decisao = decidirInscricao({
    existente: (existente ?? null) as InscritoExistente,
    inscricoesDoIpNaHora,
    pedeMaterial: Boolean(material),
  })

  // Defesa 3: todo caminho silenciado responde igual ao de sucesso. O motivo
  // fica no log do servidor e nunca na resposta.
  if (decisao.acao === 'silenciar') {
    if (decisao.porque === 'limite-de-ip') {
      console.warn(`[newsletter] limite de ${LIMITE_POR_IP} inscrições/hora atingido pelo IP ${ip}`)
    }
    // Já está na lista pelo e-mail e deixou o WhatsApp agora (02/12/2026: o convite em janela e o cadastro de voluntário
    // do site pedem os dois, porque e-mail rende pouco com o público da filial). Até aqui o número se perdia. Grava só
    // se a linha continua confirmada e ainda não tem número, a mesma regra da entrega do material: o que ela autorizou
    // antes fica como está, e um número já gravado não é trocado por um pedido sem sessão. A resposta não muda.
    if (decisao.porque === 'ja-confirmado' && whatsapp && existente) {
      const { error: erroDoWhatsapp } = await admin.from('newsletter_inscritos')
        .update(colunasDoWhatsapp).eq('id', existente.id as string).eq('estado', 'confirmado').is('whatsapp', null)
      if (erroDoWhatsapp) console.error('[newsletter] falha ao gravar o WhatsApp de quem já estava na lista:', erroDoWhatsapp.message)
    }
    return responder(true, recado)
  }

  // Já está na lista e pediu o material: recebe só o arquivo. Nada do registro dela muda (nem o aceite, nem a origem).
  if (decisao.acao === 'entregar') {
    // `entregar` só sai com material; a conferência é para o compilador e para um engano futuro na decisão.
    if (!material) return responder(true, recado)
    if (!emailConfigurado()) {
      console.warn('[newsletter] material pedido por quem já está na lista, mas RESEND_API_KEY não está configurada')
      return responder(true, recadoSemEnvio)
    }
    // A hora da entrega é marcada ANTES de enviar, e é ela que fecha a janela de um dia (decisao.ts). Não há coluna
    // própria para isso: a marca é o updated_at da linha, e nenhum outro valor dela muda.
    //
    // A marca leva a regra junto, de propósito: só grava se a linha CONTINUA confirmada (quem saiu da lista entre a
    // leitura e agora não é tocado) e se a última mudança dela tem mais de um dia. É o banco que decide, e não a
    // leitura feita acima: dois pedidos que chegam juntos leram a mesma hora antiga, e só o primeiro consegue marcar.
    // Sem a marca nada é enviado, e a resposta é a de sempre.
    //
    // O custo de marcar antes: se o envio falhar, a janela já fechou e a pessoa só recebe pedindo de novo amanhã
    // (o gatilho newsletter_inscritos_touch não deixa devolver a hora antiga). O recado desse caso diz que o envio
    // está fora do ar e aponta o guia, onde o arquivo está.
    const limite = new Date(Date.now() - HORAS_ENTRE_ENTREGAS * 3600_000).toISOString()
    const { data: marcado, error: erroDaMarca } = await admin
      .from('newsletter_inscritos')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', decisao.inscrito).eq('estado', 'confirmado').lt('updated_at', limite)
      .select('token_descadastro').maybeSingle()
    if (erroDaMarca) {
      console.error('[newsletter] falha ao marcar a entrega do material:', erroDaMarca.message)
      return responder(true, recadoSemEnvio)
    }
    if (!marcado) return responder(true, recado)
    // Quem já está na lista e deixou o WhatsApp agora: grava só se a linha ainda não tem número. O que ela autorizou
    // antes (e-mail, aceite, origem) continua intocado, e um número já gravado não é trocado por um pedido sem sessão.
    if (whatsapp) {
      const { error: erroDoWhatsapp } = await admin.from('newsletter_inscritos')
        .update(colunasDoWhatsapp).eq('id', decisao.inscrito).is('whatsapp', null)
      if (erroDoWhatsapp) console.error('[newsletter] falha ao gravar o WhatsApp:', erroDoWhatsapp.message)
    }
    try {
      const modelo = emailDoMaterial({
        material,
        // Sem confirmação a fazer, o botão vai direto ao arquivo.
        urlBaixar: material.arquivo,
        urlDeSaida: urlDeSaida(marcado.token_descadastro as string),
        jaInscrito: true,
        urlDaLista,
      })
      await enviarEmail({
        para: email,
        assunto: modelo.assunto,
        html: modelo.html,
        texto: modelo.texto,
        urlDeSaidaEmUmClique: urlDeSaidaEmUmClique(marcado.token_descadastro as string),
      })
    } catch (causa) {
      console.error('[newsletter] material não saiu:', semChave(causa instanceof Error ? causa.message : String(causa)))
      return responder(true, recadoSemEnvio)
    }
    return responder(true, recado)
  }

  const linha = {
    workspace_id: espaco.id,
    email,
    nome: nome || (decisao.atualizar ? undefined : ''),
    // Entra na lista na hora, sem clique de confirmação (defesa 4, acima). Convite antigo que estivesse pendente
    // deixa de valer: o token sai junto.
    estado: 'confirmado' as const,
    confirmado_em: new Date().toISOString(),
    token_confirmacao: null,
    token_confirmacao_expira_em: null,
    // Quem saiu e voltou tem o registro de saída limpo: marcou o aceite de novo, e o pedido novo é o que vale.
    descadastrado_em: null,
    // De onde veio: a caixa de material e a caixa "Receba as notícias" (lib/site/convites-da-materia.ts, que manda
    // origem=materia) ficam no fim das matérias; o cadastro de voluntário do site manda "voluntariado", e o convite em
    // janela das páginas do site, "popup" (02/12/2026); a inscrição comum, na home. Qualquer outro valor conta como home
    // (origemDaInscricao, em lib/newsletter/inscricao.ts).
    origem: origemDaInscricao(campos.origem, Boolean(material)),
    // O texto que a pessoa leu e aceitou: o do material, quando o pedido veio da caixa dele; o antigo, de página antiga.
    consentimento_texto: textoDoAceite,
    consentimento_ip: ip,
    consentimento_agente: agente,
    ...colunasDoWhatsapp,
    // De onde veio a visita (30/11/2026): só com "sim" para estatística no aviso de cookies; sem ele, só
    // medicao_aceita = false. É o que a tela compara com o Google Ads. Vai sempre, inteira: no reingresso de quem
    // saiu, a visita que vale é a do pedido novo, e origem sem medição o banco recusa.
    ...origemDaVisita(campos.medicao, campos.visita),
  }

  const { data: gravado, error } = decisao.atualizar
    ? await admin.from('newsletter_inscritos').update(linha).eq('id', decisao.atualizar)
        .select('id, token_descadastro').single()
    : await admin.from('newsletter_inscritos').insert(linha)
        .select('id, token_descadastro').single()

  if (error || !gravado) {
    console.error('[newsletter] falha ao gravar a inscrição:', error?.message)
    return responder(false, 'Não foi possível concluir a inscrição agora. Tente mais tarde.', 500)
  }

  // Voluntário fica fora de toda a newsletter (lib/newsletter/voluntarios.ts, 16/12/2026): não recebe as boas-vindas
  // nem entra na sequência; o voluntariado vai ter um fluxo próprio. A inscrição e o aceite ficam gravados, e o
  // material pedido numa matéria ainda vai, porque foi pedido. Sem conseguir ler o cadastro, vale só a origem.
  if (!material) {
    const cadastro = await carregarVoluntarios(admin, espaco.id)
    if (ehVoluntario({ origem: linha.origem, email, whatsapp }, cadastro ?? listaDeVoluntarios([]))) return responder(true, recado)
  }

  // Sequência de boas-vindas (lib/newsletter/sequencia.ts): quem acabou de entrar na lista entra nela, se estiver
  // ligada em Newsletter › Configuração. Quem já tem linha (saiu e voltou) não recomeça. Falha aqui não desfaz a
  // inscrição nem a primeira mensagem: fica no log.
  const { data: ajustes } = await admin.from('newsletter_config').select('sequencia_ligada').eq('workspace_id', espaco.id).maybeSingle()
  if (ajustes?.sequencia_ligada) {
    const { error: erroDaSequencia } = await admin.from('newsletter_sequencia')
      .upsert({ inscrito_id: gravado.id as string, workspace_id: espaco.id }, { onConflict: 'inscrito_id', ignoreDuplicates: true })
    if (erroDaSequencia) console.error('[newsletter] falha ao pôr o inscrito na sequência:', erroDaSequencia.message)
  }

  // A primeira mensagem: boas-vindas, ou o material pedido. Falha aqui NÃO desfaz o cadastro: a pessoa já está na
  // lista.
  if (!emailConfigurado()) {
    console.warn('[newsletter] inscrição gravada, mas RESEND_API_KEY não está configurada: a primeira mensagem não saiu para', email)
    return responder(true, recadoSemEnvio)
  }

  try {
    // Com material, a mensagem entrega o arquivo (o botão vai direto a ele) e avisa que as notícias passam a chegar.
    const modelo = material
      ? emailDoMaterial({
          material,
          urlBaixar: material.arquivo,
          urlDeSaida: urlDeSaida(gravado.token_descadastro as string),
          entraDireto: true,
          urlDaLista,
          comWhatsapp: Boolean(whatsapp),
        })
      : emailDeBoasVindas({ nome, urlDeSaida: urlDeSaida(gravado.token_descadastro as string), comWhatsapp: Boolean(whatsapp) })
    await enviarEmail({
      para: email,
      assunto: modelo.assunto,
      html: modelo.html,
      texto: modelo.texto,
      urlDeSaidaEmUmClique: urlDeSaidaEmUmClique(gravado.token_descadastro as string),
    })
  } catch (causa) {
    // O cadastro fica: perder o endereço de quem quis se inscrever seria o
    // único erro irreversível aqui. Mas a resposta muda — dizer "enviamos" de
    // um e-mail que não saiu é a promessa que este projeto começou consertando.
    console.error('[newsletter] a primeira mensagem não saiu:', semChave(causa instanceof Error ? causa.message : String(causa)))
    return responder(true, recadoSemEnvio)
  }

  return responder(true, recado)
}
