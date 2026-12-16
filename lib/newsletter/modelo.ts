import { escapar } from '@/lib/site/artigo-html'
import { ENDERECO_DO_PALACIO } from '@/lib/dominio'
import type { Material } from '@/lib/newsletter/materiais'

/**
 * Os modelos de e-mail da newsletter.
 *
 * Escritos com tabela e estilo em linha de propósito, o que em qualquer outro
 * lugar deste projeto seria erro. E-mail não é página: o Gmail remove a folha
 * de estilo, o Outlook renderiza com o motor do Word (sem flex, sem grid, sem
 * border-radius em elemento de bloco) e metade dos leitores abre em cliente
 * que ignora media query. Layout moderno aqui vira mensagem quebrada.
 *
 * Três regras que valem para todo modelo daqui:
 *
 *  - Toda mensagem leva versão em texto puro. Sem ela, os filtros pontuam a
 *    mensagem como spam antes mesmo de alguém ler.
 *  - Toda mensagem leva o link de saída visível no rodapé, além do cabeçalho
 *    List-Unsubscribe. Um esconde o outro não substitui.
 *  - Cor escrita por extenso, nunca herdada. Cliente de e-mail no modo escuro
 *    inverte o que não estiver declarado, e texto cinza sobre fundo invertido
 *    some.
 */

const SITE = 'https://cruzvermelhariodejaneiro.org'
const LOGO = `${SITE}/assets/logo-cvb-rj.png`

/** A paleta do site institucional, para o e-mail não parecer de outro lugar. */
const VERMELHO = '#cc0000'
const TINTA = '#1a202c'
const SUAVE = '#718096'
const LINHA = '#e2e8f0'
/** O fundo da caixa de doação: o vermelho da marca bem claro, com a cor do texto escrita por extenso. */
const ROSADO = '#fdf2f2'

/**
 * As fotos dos e-mails ficam no próprio Palácio (public/images/email), que as serve sem login: o proxy.ts deixa
 * /images/ passar. São JPG, e não WebP, porque o Outlook do Windows não abre WebP. Sobem junto com o código, sem
 * depender de publicar o site.
 */
const FOTOS = `${ENDERECO_DO_PALACIO}/images/email`

export type Modelo = { assunto: string; html: string; texto: string }

/** Por que a pessoa recebe a mensagem: a frase do rodapé, quando ninguém informa outra. */
const MOTIVO_PADRAO = 'Você recebe esta mensagem porque se inscreveu para receber as nossas notícias.'

/** Envolve o conteúdo no cabeçalho e rodapé comuns. `motivo` troca a frase do rodapé (texto puro, escapado aqui). */
function moldura(opcoes: {
  miolo: string
  urlDeSaida: string
  preheader: string
  motivo?: string
  /** Uma foto de ponta a ponta do cartão, logo abaixo do logotipo, com legenda curta (texto puro, escapado aqui). */
  topo?: { src: string; alt: string; largura: number; altura: number; legenda?: string }
}): string {
  const topo = opcoes.topo
    ? `
    <tr><td style="padding:24px 0 0;">
      <img src="${escapar(opcoes.topo.src)}" width="${opcoes.topo.largura}" height="${opcoes.topo.altura}" alt="${escapar(opcoes.topo.alt)}" style="display:block;width:100%;max-width:${opcoes.topo.largura}px;height:auto;border:0;">
    </td></tr>${opcoes.topo.legenda ? `
    <tr><td style="padding:8px 32px 0;font-family:Arial,Helvetica,sans-serif;color:${SUAVE};font-size:13px;line-height:1.5;">${escapar(opcoes.topo.legenda)}</td></tr>` : ''}`
    : ''
  return `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Cruz Vermelha Brasileira — Rio de Janeiro</title>
</head>
<body style="margin:0;padding:0;background:#f7f8fa;">
<!-- O preheader é o trecho que a caixa de entrada mostra ao lado do assunto.
     Sem ele, o cliente pega a primeira frase que encontrar — costuma ser
     "não consegue ver esta mensagem?". Escondido no corpo, visível na lista. -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapar(opcoes.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f8fa;">
<tr><td align="center" style="padding:24px 12px;">
  <!-- Largura fluida: até 600 px, e menos no celular. Com width="600" fixo, o celular encolhe a mensagem inteira
       para caber e a letra fica miúda. O Outlook do Windows ignora max-width; para ele, a tabela fantasma de 600. -->
  <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${LINHA};border-radius:8px;">

    <tr><td style="padding:28px 32px 0;border-top:4px solid ${VERMELHO};border-radius:8px 8px 0 0;">
      <img src="${LOGO}" width="132" alt="Cruz Vermelha Brasileira — Rio de Janeiro" style="height:auto;display:block;border:0;">
    </td></tr>
${topo}

    <tr><td style="padding:24px 32px 8px;font-family:Arial,Helvetica,sans-serif;color:${TINTA};font-size:16px;line-height:1.6;">
${opcoes.miolo}
    </td></tr>

    <tr><td style="padding:24px 32px 28px;border-top:1px solid ${LINHA};font-family:Arial,Helvetica,sans-serif;color:${SUAVE};font-size:12px;line-height:1.6;">
      <p style="margin:0 0 8px;">Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro</p>
      <p style="margin:0 0 12px;"><a href="${SITE}" style="color:${SUAVE};">cruzvermelhariodejaneiro.org</a></p>
      <p style="margin:0;">${escapar(opcoes.motivo?.trim() || MOTIVO_PADRAO)}
        <a href="${escapar(opcoes.urlDeSaida)}" style="color:${VERMELHO};font-weight:bold;">Sair da lista</a>.</p>
    </td></tr>

  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body></html>`
}

/** Botão em tabela: <a> com padding não é clicável inteiro no Outlook. */
function botao(url: string, rotulo: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
  <tr><td align="center" bgcolor="${VERMELHO}" style="border-radius:6px;">
    <a href="${escapar(url)}" style="display:inline-block;padding:14px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;">${escapar(rotulo)}</a>
  </td></tr>
</table>`
}

/**
 * Uma mensagem da sequência de boas-vindas (lib/newsletter/sequencia.ts): olho, título, parágrafos, uma lista curta
 * quando há, um botão só e, às vezes, uma linha com um link depois dele. O conteúdo vem pronto do módulo da
 * sequência; aqui ele só ganha a moldura das outras mensagens.
 */
export function emailDaSequencia(dados: {
  mensagem: {
    assunto: string; chamada: string; olho: string; titulo: string; paragrafos: string[]
    lista?: [string, string][]; botao: { rotulo: string; url: string }
    rodape?: { texto: string; rotulo: string; url: string }
    /** A pergunta da primeira mensagem (a da região, ou a do guia do 192): vem antes do botão. */
    pergunta?: string
  }
  urlDeSaida: string
}): Modelo {
  const m = dados.mensagem
  const lista = m.lista?.length
    ? `<ul style="margin:0 0 16px;padding:0 0 0 20px;">${m.lista.map(([forte, resto]) => `<li style="margin:0 0 8px;"><strong>${escapar(forte)}</strong> ${escapar(resto)}</li>`).join('')}</ul>`
    : ''
  const pergunta = m.pergunta ? `<p style="margin:0 0 4px;font-size:18px;font-weight:bold;color:#0f1318;">${escapar(m.pergunta)}</p>` : ''
  const rodape = m.rodape
    ? `<p style="margin:0;font-size:14px;color:${SUAVE};">${escapar(m.rodape.texto)} <a href="${escapar(m.rodape.url)}" style="color:${VERMELHO};font-weight:bold;">${escapar(m.rodape.rotulo)}</a>.</p>`
    : ''
  const miolo = `
      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${VERMELHO};">${escapar(m.olho)}</p>
      <h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;color:#0f1318;">${escapar(m.titulo)}</h1>
      ${m.paragrafos.map((p) => `<p style="margin:0 0 16px;">${escapar(p)}</p>`).join('\n      ')}
      ${lista}${pergunta}
      ${botao(m.botao.url, m.botao.rotulo)}
      ${rodape}`

  const texto = [
    m.titulo.toUpperCase(),
    '',
    ...m.paragrafos.flatMap((p) => [p, '']),
    ...(m.lista ?? []).map(([forte, resto]) => `- ${forte} ${resto}`),
    ...(m.lista?.length ? [''] : []),
    ...(m.pergunta ? [m.pergunta] : []),
    `${m.botao.rotulo}:`,
    m.botao.url,
    '',
    ...(m.rodape ? [`${m.rodape.texto} ${m.rodape.rotulo}:`, m.rodape.url, ''] : []),
    '--',
    'Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro',
    SITE,
    `Sair da lista: ${dados.urlDeSaida}`,
  ].join('\n')

  return { assunto: m.assunto, html: moldura({ miolo, urlDeSaida: dados.urlDeSaida, preheader: m.chamada }), texto }
}

/**
 * As boas-vindas: a primeira mensagem de quem se inscreveu (19/11/2026).
 *
 * Desde essa data não há mais o clique de confirmação: quem deixa o e-mail e marca o aceite entra na lista na hora
 * (app/api/newsletter/inscrever). Esta mensagem diz que a inscrição valeu, o que a pessoa vai receber e, logo no
 * corpo, como sair. A saída à mostra é o que sobrou de defesa para quem foi inscrito por outra pessoa: ela precisa de
 * um caminho que não seja o botão de spam.
 *
 * Desde 16/12/2026 ela também é a primeira oferta do funil de venda da newsletter: depois de dizer que a newsletter é
 * gratuita e o que chega por ela, convida a doar, e o botão é "Quero doar". O que ela promete vem da página /doe/:
 * valor a partir de R$ 5, uma vez só ou todo mês, por PIX ou cartão. Mudou a página, muda este texto.
 *
 * As fotos são reais, as mesmas da home do site, com as descrições de lá. Sem imagem (o Outlook bloqueia até o clique),
 * a mensagem continua inteira: cada foto tem texto alternativo e nenhuma frase depende dela.
 */
export function emailDeBoasVindas(dados: { nome: string; urlDeSaida: string }): Modelo {
  const ola = dados.nome ? `Olá, ${escapar(dados.nome.split(' ')[0])}!` : 'Olá!'
  const urlDeDoar = `${SITE}/doe/?utm_source=newsletter&utm_medium=email&utm_campaign=boas-vindas`
  const novidades = 'Você pediu, no nosso site, para receber as novidades da Cruz Vermelha Brasileira Rio de Janeiro. A partir de agora elas chegam neste e-mail. A newsletter é gratuita, e vai continuar assim.'
  const assuntos: { foto: string; alt: string; titulo: string; texto: string }[] = [
    {
      foto: 'boas-vindas-primeiros-socorros.jpg',
      alt: 'Instrutor demonstrando a manobra de Heimlich em uma aluna durante a aula',
      titulo: 'Primeiros socorros e prevenção',
      texto: 'O que fazer no engasgo, na queimadura e na chuva forte.',
    },
    {
      foto: 'boas-vindas-noticias.jpg',
      alt: 'Voluntário da filial, de colete vermelho, fala ao microfone numa capacitação na sede',
      titulo: 'Notícias da filial',
      texto: 'As ações e os voluntários da Cruz Vermelha Brasileira Rio de Janeiro.',
    },
    {
      foto: 'boas-vindas-cursos.jpg',
      alt: 'Instrutor de colete vermelho dá aula com um manequim de treino',
      titulo: 'Campanhas e cursos',
      texto: 'As campanhas da filial e as turmas dos cursos da escola.',
    },
  ]
  const convite = 'É a filial, com voluntários e com o apoio de quem doa. Se quiser ajudar desde já, dá para doar a partir de R$ 5, uma vez só ou todo mês, por PIX ou cartão.'

  // Cada assunto numa linha: foto quadrada de 88 px à esquerda, texto à direita. Cabe em 390 px sem empilhar.
  const linhas = assuntos.map((a) => `
      <tr>
        <td width="88" valign="top" style="width:88px;padding:0 0 16px;">
          <img src="${FOTOS}/${a.foto}" width="88" height="88" alt="${escapar(a.alt)}" style="display:block;width:88px;height:88px;border:0;border-radius:6px;">
        </td>
        <td valign="top" style="padding:0 0 16px 16px;font-family:Arial,Helvetica,sans-serif;color:${TINTA};">
          <p style="margin:0 0 4px;font-size:17px;line-height:1.3;font-weight:bold;color:#0f1318;">${escapar(a.titulo)}</p>
          <p style="margin:0;font-size:16px;line-height:1.5;color:${TINTA};">${escapar(a.texto)}</p>
        </td>
      </tr>`).join('')

  const miolo = `
      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${VERMELHO};">Inscrição feita</p>
      <h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;color:#0f1318;">Que bom ter você por perto</h1>
      <p style="margin:0 0 16px;">${ola}</p>
      <p style="margin:0 0 24px;">${escapar(novidades)}</p>
      <p style="margin:0 0 16px;font-size:19px;line-height:1.3;font-weight:bold;color:#0f1318;">O que chega por aqui</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;">${linhas}
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${ROSADO}" style="width:100%;margin:16px 0 24px;background:${ROSADO};border-radius:8px;">
        <tr><td style="padding:0;">
          <img src="${FOTOS}/boas-vindas-doacao.jpg" width="536" height="268" alt="Três voluntárias da filial, de colete e camiseta com a cruz vermelha, sorrindo num corredor do Palácio da Cruz Vermelha" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:8px 8px 0 0;">
        </td></tr>
        <tr><td style="padding:20px 20px 4px;font-family:Arial,Helvetica,sans-serif;color:${TINTA};font-size:16px;line-height:1.6;">
          <p style="margin:0 0 4px;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${VERMELHO};">Faça parte</p>
          <p style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:bold;color:#0f1318;">Quem mantém esse trabalho</p>
          <p style="margin:0;color:${TINTA};">${escapar(convite)}</p>
          ${botao(urlDeDoar, 'Quero doar')}
        </td></tr>
      </table>
      <p style="margin:0;font-size:14px;color:${SUAVE};"><strong>Não foi você, ou mudou de ideia?</strong> <a href="${escapar(dados.urlDeSaida)}" style="color:${VERMELHO};font-weight:bold;">Saia da lista aqui</a> e nada mais é enviado.</p>`

  const texto = [
    'INSCRIÇÃO FEITA',
    '',
    dados.nome ? `Olá, ${dados.nome.split(' ')[0]}!` : 'Olá!',
    '',
    novidades,
    '',
    'O QUE CHEGA POR AQUI',
    ...assuntos.map((a) => `- ${a.titulo}: ${a.texto}`),
    '',
    'QUEM MANTÉM ESSE TRABALHO',
    convite,
    '',
    'Quero doar:',
    urlDeDoar,
    '',
    'Não foi você, ou mudou de ideia? Saia da lista neste endereço e nada mais é',
    'enviado:',
    dados.urlDeSaida,
    '',
    '--',
    'Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro',
    SITE,
  ].join('\n')

  return {
    assunto: 'Sua inscrição na newsletter da Cruz Vermelha Brasileira Rio de Janeiro está feita',
    html: moldura({
      miolo,
      urlDeSaida: dados.urlDeSaida,
      preheader: 'Você passa a receber as nossas novidades neste e-mail.',
      motivo: 'Você recebe esta mensagem porque pediram a nossa newsletter no site com este endereço de e-mail.',
      topo: {
        src: `${FOTOS}/boas-vindas-topo.jpg`,
        alt: 'Voluntários da Cruz Vermelha Brasileira Rio de Janeiro, de camiseta branca e coletes vermelhos, reunidos no auditório da sede, sob a grande cruz vermelha da parede',
        largura: 600,
        altura: 280,
        legenda: 'Voluntários da filial no auditório da sede, o Palácio da Cruz Vermelha.',
      },
    }),
    texto,
  }
}

/**
 * O convite de confirmação. Desde 19/11/2026 o formulário não o envia mais (quem se inscreve entra direto e recebe
 * `emailDeBoasVindas`); ele ficou para o "Reenviar" das inscrições antigas que ainda aguardam o clique.
 *
 * O texto diz de onde veio o pedido e o que fazer se não foi a pessoa: quem
 * recebe um convite que não pediu precisa de uma saída que não seja o botão
 * de spam, senão é a reputação do domínio que paga.
 */
export function emailDeConfirmacao(dados: {
  nome: string
  urlConfirmar: string
  urlDeSaida: string
}): Modelo {
  const ola = dados.nome ? `Olá, ${escapar(dados.nome.split(' ')[0])}!` : 'Olá!'

  const miolo = `
      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${VERMELHO};">Falta um passo</p>
      <h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;color:#0f1318;">Confirme sua inscrição</h1>
      <p style="margin:0 0 16px;">${ola}</p>
      <p style="margin:0 0 16px;">Alguém — esperamos que você — pediu para receber as novidades da Cruz Vermelha do Rio de Janeiro: cursos, campanhas e o destino das doações.</p>
      <p style="margin:0 0 16px;">Para começar a receber, é só confirmar:</p>
      ${botao(dados.urlConfirmar, 'Confirmar inscrição')}
      <p style="margin:0 0 16px;font-size:14px;color:${SUAVE};">O link vale por 3 dias. Se o botão não funcionar, copie e cole este endereço no navegador:<br>
        <span style="word-break:break-all;color:${SUAVE};">${escapar(dados.urlConfirmar)}</span></p>
      <p style="margin:0;font-size:14px;color:${SUAVE};"><strong>Não foi você?</strong> Então não faça nada: sem a confirmação, nada é enviado e o pedido expira sozinho.</p>`

  const texto = [
    'CONFIRME SUA INSCRIÇÃO',
    '',
    dados.nome ? `Olá, ${dados.nome.split(' ')[0]}!` : 'Olá!',
    '',
    'Alguém — esperamos que você — pediu para receber as novidades da Cruz',
    'Vermelha do Rio de Janeiro: cursos, campanhas e o destino das doações.',
    '',
    'Para começar a receber, confirme neste endereço:',
    dados.urlConfirmar,
    '',
    'O link vale por 3 dias.',
    '',
    'Não foi você? Então não faça nada: sem a confirmação, nada é enviado e o',
    'pedido expira sozinho.',
    '',
    '--',
    'Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro',
    SITE,
    `Sair da lista: ${dados.urlDeSaida}`,
  ].join('\n')

  return {
    assunto: 'Confirme sua inscrição na newsletter da Cruz Vermelha RJ',
    html: moldura({
      miolo,
      urlDeSaida: dados.urlDeSaida,
      preheader: 'Falta um clique para você começar a receber as novidades.',
    }),
    texto,
  }
}

/**
 * A mensagem que entrega um material pedido no site (lib/newsletter/materiais.ts): a lista do kit de emergência e,
 * desde 11/11/2026, o Manual de Identidade Institucional. As frases que mudam de um para o outro vêm do material.
 *
 * É o convite de confirmação com outro corpo. O botão "Baixar a lista em PDF" é o link de confirmação com o material
 * junto (app/newsletter/confirmar): o toque baixa o arquivo e confirma a inscrição. Como o toque faz as duas coisas,
 * a mensagem DIZ as duas coisas, logo abaixo do botão, com as mesmas palavras do aceite que a pessoa marcou e na letra
 * do corpo, não em letra miúda. Entregar o arquivo e inscrever em silêncio seria o tipo de truque que este projeto não
 * faz.
 *
 * O rodapé troca de frase: esta mensagem não é uma edição da newsletter, é a resposta a um pedido feito no site.
 *
 * `jaInscrito`: a pessoa já está na lista e pediu o material (decisao.ts, `entregar`). Não há o que confirmar: o
 * botão vai direto ao arquivo e a mensagem diz isso no lugar da explicação da confirmação. O rodapé é o mesmo das
 * duas: a mensagem saiu porque pediram o material com aquele endereço, esteja ele na lista ou não.
 */
export function emailDoMaterial(dados: {
  material: Material
  /** O link de confirmação, já com o material (termina no arquivo). Com `jaInscrito`, o próprio arquivo. */
  urlBaixar: string
  urlDeSaida: string
  jaInscrito?: boolean
  /**
   * A pessoa acabou de entrar na lista por este pedido, sem clique de confirmação (19/11/2026). O botão vai direto
   * ao arquivo, e a mensagem diz, com as palavras do aceite que ela marcou, que as notícias passam a chegar.
   */
  entraDireto?: boolean
  /** O endereço da lista do kit montada para a família (materiais.ts, `urlDaListaDaFamilia`), quando o pedido trouxe uma. */
  urlDaLista?: string | null
}): Modelo {
  const m = dados.material
  const lista = dados.urlDaLista
    ? `<p style="margin:0 0 16px;">A lista que você montou para a sua casa fica guardada neste endereço. Abra quando quiser conferir o que falta: <a href="${escapar(dados.urlDaLista)}" style="color:${VERMELHO};font-weight:bold;">abrir a lista da minha família</a>.</p>`
    : ''
  const aviso = 'Como você autorizou ao pedir, passa a receber também as notícias, campanhas e informações sobre cursos da Cruz Vermelha do Rio de Janeiro. Dá para sair quando quiser, pelo link no fim de cada mensagem.'
  const oQueOBotaoFaz = dados.jaInscrito
    ? `Você já recebe as nossas notícias, então não há nada a confirmar: o botão abre ${m.email.objeto} direto.`
    : dados.entraDireto ? `O botão abre ${m.email.objeto} direto. ${aviso}`
    : `Ao tocar no botão, você baixa ${m.email.objeto} e confirma o seu e-mail: passa a receber também as notícias, campanhas e informações sobre cursos da Cruz Vermelha do Rio de Janeiro. Dá para sair quando quiser, pelo link no fim de cada mensagem.`
  const seNaoFoiVoce = dados.jaInscrito
    ? 'Pode ignorar esta mensagem: nada muda na sua inscrição.'
    : dados.entraDireto ? 'Toque em “Sair da lista”, no fim desta mensagem, e nada mais é enviado.'
    : 'Então não faça nada: sem o toque no botão, nada mais é enviado e o pedido expira sozinho.'

  const miolo = `
      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:${VERMELHO};">Você pediu, aqui está</p>
      <h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;color:#0f1318;">${escapar(m.email.titulo)}</h1>
      <p style="margin:0 0 16px;">Olá!</p>
      <p style="margin:0 0 16px;">Você pediu ${escapar(m.nome)} no nosso site. ${escapar(m.email.descricao)}</p>
      ${botao(dados.urlBaixar, m.email.botao)}
      <p style="margin:0 0 16px;">${escapar(oQueOBotaoFaz)}</p>${lista}
      <p style="margin:0 0 16px;font-size:14px;color:${SUAVE};">${escapar(m.email.convite)} Veja o <a href="${escapar(m.guia)}" style="color:${VERMELHO};font-weight:bold;">${escapar(m.rotuloDoGuia)}</a>, no nosso site.</p>
      <p style="margin:0 0 16px;font-size:14px;color:${SUAVE};">Se o botão não funcionar, copie e cole este endereço no navegador:<br>
        <span style="word-break:break-all;color:${SUAVE};">${escapar(dados.urlBaixar)}</span></p>
      <p style="margin:0;font-size:14px;color:${SUAVE};"><strong>Não foi você?</strong> ${escapar(seNaoFoiVoce)}</p>`

  const texto = [
    m.email.titulo.toUpperCase(),
    '',
    'Olá!',
    '',
    `Você pediu ${m.nome} no nosso site. ${m.email.descricao}`,
    '',
    `${m.email.botao}:`,
    dados.urlBaixar,
    '',
    ...(dados.urlDaLista ? ['A lista que você montou para a sua casa fica guardada neste endereço:', dados.urlDaLista, ''] : []),
    ...(dados.jaInscrito
      ? ['Você já recebe as nossas notícias, então não há nada a confirmar: o endereço', `acima abre ${m.email.objeto} direto.`]
      : dados.entraDireto ? [`O endereço acima abre ${m.email.objeto} direto.`, '', aviso]
      : [
          `Ao abrir esse endereço, você baixa ${m.email.objeto} e confirma o seu e-mail: passa a`,
          'receber também as notícias, campanhas e informações sobre cursos da Cruz',
          'Vermelha do Rio de Janeiro. Dá para sair quando quiser, pelo link no fim de',
          'cada mensagem.',
        ]),
    '',
    `${m.email.convite} Veja o ${m.rotuloDoGuia}:`,
    m.guia,
    '',
    ...(dados.jaInscrito
      ? ['Não foi você? Pode ignorar esta mensagem: nada muda na sua inscrição.']
      : dados.entraDireto ? ['Não foi você? Abra o endereço de "Sair da lista", logo abaixo, e nada mais é enviado.']
      : ['Não foi você? Então não faça nada: sem abrir o endereço acima, nada mais é', 'enviado e o pedido expira sozinho.']),
    '',
    '--',
    'Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro',
    SITE,
    `Sair da lista: ${dados.urlDeSaida}`,
  ].join('\n')

  return {
    assunto: m.email.assunto,
    html: moldura({
      miolo,
      urlDeSaida: dados.urlDeSaida,
      preheader: m.email.chamada,
      motivo: `Você recebe esta mensagem porque pediram ${m.nome} no nosso site com este endereço de e-mail.`,
    }),
    texto,
  }
}

/**
 * Uma edição da newsletter.
 *
 * `paragrafos` chega já em texto puro, vindo do texto-mestre da matéria — o
 * mesmo caminho que alimenta as redes sociais. O escape acontece aqui, e não
 * antes: é aqui que o texto vira HTML.
 */
export function emailDaNewsletter(dados: {
  titulo: string
  chamada?: string
  paragrafos: string[]
  urlDaMateria?: string
  rotuloDoBotao?: string
  imagemUrl?: string
  urlDeSaida: string
}): Modelo {
  const corpo = dados.paragrafos
    .filter((p) => p.trim())
    .map((p) => `      <p style="margin:0 0 16px;">${escapar(p)}</p>`)
    .join('\n')

  const imagem = dados.imagemUrl
    ? `      <img src="${escapar(dados.imagemUrl)}" width="536" alt="${escapar(dados.titulo)}" style="width:100%;max-width:536px;height:auto;display:block;border:0;border-radius:6px;margin:0 0 20px;">\n`
    : ''

  const chamada = dados.chamada?.trim()
    ? `      <p style="margin:0 0 20px;font-size:18px;line-height:1.5;color:${SUAVE};">${escapar(dados.chamada)}</p>\n`
    : ''

  const acao = dados.urlDaMateria
    ? botao(dados.urlDaMateria, dados.rotuloDoBotao?.trim() || 'Ler a matéria completa')
    : ''

  const miolo = `
${imagem}      <h1 style="margin:0 0 12px;font-family:Arial,Helvetica,sans-serif;font-size:26px;line-height:1.25;color:#0f1318;">${escapar(dados.titulo)}</h1>
${chamada}${corpo}
      ${acao}`

  const texto = [
    dados.titulo.toUpperCase(),
    '',
    ...(dados.chamada?.trim() ? [dados.chamada, ''] : []),
    ...dados.paragrafos.filter((p) => p.trim()),
    ...(dados.urlDaMateria ? ['', `Leia a matéria completa: ${dados.urlDaMateria}`] : []),
    '',
    '--',
    'Cruz Vermelha Brasileira — Filial do Estado do Rio de Janeiro',
    SITE,
    `Sair da lista: ${dados.urlDeSaida}`,
  ].join('\n')

  return {
    assunto: dados.titulo,
    html: moldura({
      miolo,
      urlDeSaida: dados.urlDeSaida,
      // A chamada é o melhor preheader que existe; sem ela, o começo do corpo.
      preheader: (dados.chamada?.trim() || dados.paragrafos[0] || '').slice(0, 140),
    }),
    texto,
  }
}
