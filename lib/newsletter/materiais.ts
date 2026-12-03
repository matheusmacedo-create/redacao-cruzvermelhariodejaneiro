/**
 * Os materiais que o site entrega por e-mail a quem deixa o endereço (09/11/2026).
 *
 * A terceira leva (12/11/2026, não publicada) traz oito: três para as matérias que ainda não tinham caixa (o guia do
 * bombeiro civil, o guia dos cursos e o cartaz "Onde buscar ajuda") e cinco tirados das buscas mais fortes do Google
 * (RCP e manobra de Heimlich, intoxicação alimentar, febre em criança, pressão alta e pressão baixa, queimaduras), que
 * são pedidos só na página de cada um, no site.
 *
 * Do décimo ao décimo terceiro (12/11/2026, não publicados), mais quatro guias no mesmo padrão: o guia do cuidador de
 * idosos, o cartaz "Acidentes em casa" (picadas e choque elétrico), o cartaz "A Cruz Vermelha em uma página" e o
 * checklist contra a dengue. No mesmo dia, o kit Lei Lucas passou a ter caixa em três matérias de Lei Lucas.
 *
 * Do sexto ao nono (11/11/2026, não publicados) são quatro guias no padrão dos guias gratuitos do site
 * (docs/padrao-guias-gratuitos.md, lá): a lista da mochila de emergência, o cartaz "Quando ligar 192", o guia
 * "Verão seguro no Rio" e a ficha do plano familiar de emergência. Cada um é pedido na página dele e na caixa de um
 * grupo de matérias (lib/site/caixa-de-material.ts), que antes ficavam com o kit de emergência ou sem caixa nenhuma.
 *
 * O quarto e o quinto (11/11/2026) são os materiais das páginas para instituições do site: o kit Lei Lucas para escolas,
 * em /lei-lucas-para-escolas/, e o roteiro do plano de contingência, em /plano-de-contingencia/. Seguem o modelo do
 * manual (o formulário da página é a porta do arquivo) e saem no padrão dos guias (scripts/gerar_guia_pdf.py, no site).
 *
 * O terceiro (11/11/2026) é o guia do kit de primeiros socorros, em PDF: duas folhas para imprimir e marcar e uma com
 * as fontes. É pedido na página /kit-de-primeiros-socorros/ do site e na caixa das matérias de primeiros socorros
 * (lib/site/caixa-de-material.ts), que até então entregava a lista do kit de emergência.
 *
 * O segundo (11/11/2026) é o Manual de Identidade Institucional da Cruz Vermelha Brasileira, na página
 * /manual-de-identidade/ do site: lá o formulário é a porta do arquivo (o botão de baixar só aparece depois do e-mail),
 * e a mensagem leva o mesmo arquivo. Vale a decisão 3 abaixo: a porta é um convite, o PDF continua público.
 *
 * O primeiro é a lista do kit de emergência, em PDF: a caixa aparece no fim de algumas matérias do site
 * (lib/site/caixa-de-material.ts), a pessoa informa o e-mail, marca a autorização e recebe UMA mensagem com o botão
 * "Baixar a lista em PDF". O toque nesse botão baixa o arquivo e confirma a inscrição na newsletter: é a confirmação
 * em duas etapas de sempre (app/newsletter/confirmar), com o material no lugar do convite.
 * (19/11/2026: não há mais confirmação. Quem pede o material entra na lista na hora, e o botão abre o arquivo direto:
 * `entraDireto`, em lib/newsletter/modelo.ts. O que se lê aqui sobre confirmar vale para as mensagens já enviadas.)
 *
 * Três decisões que estão aqui, e não espalhadas:
 *
 *  1. O TEXTO DO ACEITE É DO MATERIAL. Quem pede a lista autoriza duas coisas, a lista e depois as notícias, e é esse
 *     texto, e não o da home, que fica gravado na linha da pessoa (LGPD, art. 8º, § 2º). Por isso ele mora ao lado do
 *     material: a caixa mostra e a rota grava a mesma constante.
 *  2. QUEM JÁ ESTÁ NA LISTA TAMBÉM RECEBE, UMA VEZ POR DIA. Quem já confirmou não recebe convite, mas recebe o
 *     material que pediu, numa mensagem sem confirmação e sem mexer no registro dela, no máximo uma a cada 24 horas
 *     (lib/newsletter/decisao.ts, `entregar`). Até 09/11/2026 não recebia nada, e o primeiro pedido de verdade foi
 *     justamente de um inscrito antigo: a caixa disse "a lista vai para o seu e-mail" e nada chegou. O link do guia,
 *     que a caixa mostra depois do envio, continua: é o caminho de quem pede de novo no mesmo dia e de quando o
 *     e-mail não sai.
 *  3. O ARQUIVO É PÚBLICO. O PDF está no site institucional, sem senha. O e-mail em troca da lista é um convite, não
 *     uma cerca: nada aqui depende de o arquivo ser secreto, e por isso o link de baixar pode sempre terminar nele.
 *
 * Módulo puro, sem nada de servidor: é lido pela página da matéria (que também roda no navegador, na prévia), pela
 * rota de inscrição e pela de confirmação. Conferido em scripts/conferir-caixa-de-material.ts.
 */

const SITE = 'https://cruzvermelhariodejaneiro.org'

/**
 * O texto que a pessoa aceita ao deixar o WhatsApp (29/11/2026). Mora aqui, no módulo puro, porque as caixas do site
 * (que também rodam no navegador, na prévia) mostram este texto e a rota grava a mesma constante.
 */
export const TEXTO_DO_CONSENTIMENTO_WHATSAPP =
  'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar mensagens para este número pelo WhatsApp, '
  + 'com avisos de cursos, campanhas e orientações. Sei que posso pedir para parar a qualquer momento, respondendo à mensagem.'

export type Material = {
  /** Vai no formulário, no link do e-mail e no evento de medição. Só letras minúsculas, números e hífen. */
  id: string
  /** Como o material entra numa frase, com artigo: "a lista do kit de emergência". */
  nome: string
  /** O arquivo, no site institucional. */
  arquivo: string
  /** A página do site que explica o material e também o entrega, com a âncora do botão de baixar. */
  guia: string
  /** O texto do link para o guia. */
  rotuloDoGuia: string
  /** O que a pessoa autoriza ao pedir. Uma cópia fica gravada na linha dela. */
  consentimento: string
  /** O que a caixa diz quando o pedido foi aceito (e nos caminhos que respondem igual, sem gravar). */
  recado: string
  /** O que a caixa diz quando o pedido foi gravado, mas o e-mail não saiu. */
  recadoSemEnvio: string
  /** O evento do GA4 que a caixa manda quando o pedido é aceito (docs/rastreamento.md, no repositório do site). */
  evento: string
  email: {
    assunto: string
    /** A linha que a caixa de entrada mostra ao lado do assunto. */
    chamada: string
    titulo: string
    /** O que é o arquivo, em uma frase. */
    descricao: string
    botao: string
    /** O arquivo em duas palavras, com artigo, nas frases sobre o botão: "a lista", "o manual". */
    objeto: string
    /** A pergunta que leva ao guia, antes de "Veja o <rotuloDoGuia>". */
    convite: string
  }
}

export const KIT_DE_EMERGENCIA: Material = {
  id: 'kit-de-emergencia',
  nome: 'a lista do kit de emergência',
  arquivo: `${SITE}/kit-de-emergencia/kit-de-emergencia-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/kit-de-emergencia/#baixar`,
  rotuloDoGuia: 'guia do kit de emergência',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail a lista do kit de '
    + 'emergência e, depois, notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer '
    + 'momento pelo link presente em todas as mensagens.',
  recado: 'Pronto! A lista vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar a lista em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. A lista também está no guia do kit de emergência, no nosso site.',
  evento: 'kit_pedir',
  email: {
    assunto: 'Sua lista do kit de emergência (PDF)',
    chamada: 'Toque no botão para baixar as duas folhas e marcar o que já tem em casa.',
    titulo: 'Sua lista do kit de emergência',
    descricao: 'São duas folhas em PDF para imprimir e marcar o que já tem em casa: o kit de emergência, o kit de primeiros socorros e os telefones da família.',
    botao: 'Baixar a lista em PDF',
    objeto: 'a lista',
    convite: 'Quer entender cada item da lista?',
  },
}

export const MANUAL_DE_IDENTIDADE: Material = {
  id: 'manual-de-identidade',
  nome: 'o Manual de Identidade Institucional da Cruz Vermelha Brasileira',
  arquivo: `${SITE}/manual-de-identidade/manual-de-identidade-institucional-cruz-vermelha-brasileira.pdf`,
  guia: `${SITE}/manual-de-identidade/#baixar`,
  rotuloDoGuia: 'página do manual de identidade',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o Manual de Identidade '
    + 'Institucional e, depois, notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer '
    + 'momento pelo link presente em todas as mensagens.',
  recado: 'Pronto! O manual vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o manual em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O manual também está na página do manual de identidade, no nosso site.',
  evento: 'manual_pedir',
  email: {
    assunto: 'Seu Manual de Identidade da Cruz Vermelha (PDF)',
    chamada: 'Toque no botão para baixar o manual: emblema, logotipo, cores, tipografia e aplicações.',
    titulo: 'Seu Manual de Identidade Institucional',
    descricao: 'É o manual da Cruz Vermelha Brasileira em PDF, na edição de 2022 (85 páginas, cerca de 4 MB): o emblema, o logotipo, as cores, a tipografia e as aplicações em papelaria, trajes e veículos.',
    botao: 'Baixar o manual em PDF',
    objeto: 'o manual',
    convite: 'Quer um resumo da cor, do logotipo e de quem pode usar o emblema?',
  },
}

export const KIT_DE_PRIMEIROS_SOCORROS: Material = {
  id: 'kit-de-primeiros-socorros',
  nome: 'a lista do kit de primeiros socorros',
  arquivo: `${SITE}/kit-de-primeiros-socorros/kit-de-primeiros-socorros-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/kit-de-primeiros-socorros/#baixar`,
  rotuloDoGuia: 'guia do kit de primeiros socorros',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail a lista do kit de '
    + 'primeiros socorros e, depois, notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a '
    + 'qualquer momento pelo link presente em todas as mensagens.',
  recado: 'Pronto! A lista vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar a lista em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. A lista também está no guia do kit de primeiros socorros, no nosso site.',
  evento: 'primeiros_socorros_pedir',
  email: {
    assunto: 'Sua lista do kit de primeiros socorros (PDF)',
    chamada: 'Toque no botão para baixar as folhas e marcar o que já tem na caixa.',
    titulo: 'Sua lista do kit de primeiros socorros',
    descricao: 'São três folhas em PDF: duas para imprimir e marcar o que já tem na caixa de primeiros socorros, com o que fazer num corte que sangra e os telefones de emergência, e uma com todas as fontes.',
    botao: 'Baixar a lista em PDF',
    objeto: 'a lista',
    convite: 'Quer entender para que serve cada item?',
  },
}


export const KIT_LEI_LUCAS: Material = {
  id: 'lei-lucas-escolas',
  nome: 'o kit Lei Lucas para escolas',
  arquivo: `${SITE}/lei-lucas-para-escolas/lei-lucas-para-escolas-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/lei-lucas-para-escolas/#baixar`,
  rotuloDoGuia: 'guia da Lei Lucas para escolas',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o kit Lei Lucas para escolas '
    + 'e, depois, notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo '
    + 'link presente em todas as mensagens.',
  recado: 'Pronto! O kit vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o kit em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O kit também está no guia da Lei Lucas para escolas, no nosso site.',
  evento: 'leilucas_pedir',
  email: {
    assunto: 'Seu kit Lei Lucas para escolas (PDF)',
    chamada: 'Toque no botão para baixar o checklist, a ficha dos capacitados e o cartaz de emergência.',
    titulo: 'Seu kit Lei Lucas para escolas',
    descricao: 'São três folhas em PDF: duas para imprimir, com o checklist de adequação à Lei Lucas, a ficha dos profissionais capacitados para afixar na escola e o cartaz de emergência da sala dos professores, e uma com as fontes.',
    botao: 'Baixar o kit em PDF',
    objeto: 'o kit',
    convite: 'Quer saber o que a lei pede e como capacitar a equipe?',
  },
}

export const ROTEIRO_PLANO_DE_CONTINGENCIA: Material = {
  id: 'plano-de-contingencia',
  nome: 'o roteiro do plano de contingência',
  arquivo: `${SITE}/plano-de-contingencia/plano-de-contingencia-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/plano-de-contingencia/#baixar`,
  rotuloDoGuia: 'guia do plano de contingência',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o roteiro do plano de '
    + 'contingência e, depois, notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer '
    + 'momento pelo link presente em todas as mensagens.',
  recado: 'Pronto! O roteiro vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o roteiro em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O roteiro também está no guia do plano de contingência, no nosso site.',
  evento: 'contingencia_pedir',
  email: {
    assunto: 'Seu roteiro do plano de contingência (PDF)',
    chamada: 'Toque no botão para baixar as perguntas do plano e a ficha de quem faz o quê.',
    titulo: 'Seu roteiro do plano de contingência',
    descricao: 'São três folhas em PDF: duas para imprimir e preencher em reunião, com as perguntas que o plano precisa responder e a ficha de quem faz o quê, os níveis de alerta e os telefones, e uma com as fontes.',
    botao: 'Baixar o roteiro em PDF',
    objeto: 'o roteiro',
    convite: 'Quer ver o que um bom plano precisa ter?',
  },
}

export const MOCHILA_DE_EMERGENCIA: Material = {
  id: 'mochila-de-emergencia',
  nome: 'a lista da mochila de emergência',
  arquivo: `${SITE}/mochila-de-emergencia/mochila-de-emergencia-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/mochila-de-emergencia/#baixar`,
  rotuloDoGuia: 'guia da mochila de emergência',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail a lista da mochila de emergência e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! A lista vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar a lista em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. A lista também está no guia da mochila de emergência, no nosso site.',
  evento: 'mochila_pedir',
  email: {
    assunto: 'Sua lista da mochila de emergência (PDF)',
    chamada: 'Toque no botão para baixar as folhas e marcar o que já está na mochila.',
    titulo: 'Sua lista da mochila de emergência',
    descricao: 'São três folhas em PDF: duas para imprimir e marcar o que já está na mochila, com os documentos, o que fazer na hora de sair e os telefones da família, e uma com todas as fontes.',
    botao: 'Baixar a lista em PDF',
    objeto: 'a lista',
    convite: 'Quer entender cada item da mochila?',
  },
}

export const QUANDO_LIGAR_192: Material = {
  id: 'quando-ligar-192',
  nome: 'o cartaz Quando ligar 192',
  arquivo: `${SITE}/quando-ligar-192/quando-ligar-192-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/quando-ligar-192/#baixar`,
  rotuloDoGuia: 'guia Quando ligar 192',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz Quando ligar 192 e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia Quando ligar 192, no nosso site.',
  evento: 'quandoligar_pedir',
  email: {
    assunto: 'Seu cartaz Quando ligar 192 (PDF)',
    chamada: 'Toque no botão para baixar o cartaz com os sinais de AVC, infarto e engasgo.',
    titulo: 'Seu cartaz Quando ligar 192',
    descricao: 'São três folhas em PDF: duas para imprimir e deixar à vista, com os sinais de AVC, de infarto e de engasgo, o que fazer até o socorro chegar e o que dizer ao atendente, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer entender cada sinal com calma?',
  },
}

export const VERAO_SEGURO: Material = {
  id: 'verao-seguro',
  nome: 'o guia Verão seguro no Rio',
  arquivo: `${SITE}/verao-seguro/verao-seguro-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/verao-seguro/#baixar`,
  rotuloDoGuia: 'guia Verão seguro no Rio',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia Verão seguro no Rio e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia Verão seguro no Rio, no nosso site.',
  evento: 'verao_pedir',
  email: {
    assunto: 'Seu guia Verão seguro no Rio (PDF)',
    chamada: 'Toque no botão para baixar o guia do calor, do sol e da praia.',
    titulo: 'Seu guia Verão seguro no Rio',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que fazer nos dias de calor forte, os sinais de alerta no corpo e os cuidados na praia, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada cuidado explicado?',
  },
}

export const PLANO_FAMILIAR: Material = {
  id: 'plano-familiar-de-emergencia',
  nome: 'a ficha do plano familiar de emergência',
  arquivo: `${SITE}/plano-familiar-de-emergencia/plano-familiar-de-emergencia-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/plano-familiar-de-emergencia/#baixar`,
  rotuloDoGuia: 'guia do plano familiar de emergência',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail a ficha do plano familiar de emergência e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! A ficha vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar a ficha em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. A ficha também está no guia do plano familiar de emergência, no nosso site.',
  evento: 'planofamiliar_pedir',
  email: {
    assunto: 'Sua ficha do plano familiar de emergência (PDF)',
    chamada: 'Toque no botão para baixar a ficha e preencher com a família.',
    titulo: 'Sua ficha do plano familiar de emergência',
    descricao: 'São três folhas em PDF: duas para imprimir e preencher com a família, com os telefones, os pontos de encontro e quem ajuda quem, e uma com todas as fontes.',
    botao: 'Baixar a ficha em PDF',
    objeto: 'a ficha',
    convite: 'Quer ver como montar o plano, passo a passo?',
  },
}

export const GUIA_DO_CUIDADOR: Material = {
  id: 'cuidador-de-idosos',
  nome: 'o guia do cuidador de idosos',
  arquivo: `${SITE}/cuidador-de-idosos/cuidador-de-idosos-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/cuidador-de-idosos/#baixar`,
  rotuloDoGuia: 'guia do cuidador de idosos',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia do cuidador de idosos e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia do cuidador de idosos, no nosso site.',
  evento: 'cuidador_pedir',
  email: {
    assunto: 'Seu guia do cuidador de idosos (PDF)',
    chamada: 'Toque no botão para baixar a rotina do dia e a ficha dos remédios.',
    titulo: 'Seu guia do cuidador de idosos',
    descricao: 'São três folhas em PDF: duas para imprimir, com a rotina de cuidados do dia, a ficha dos remédios e os sinais de alerta, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada cuidado explicado?',
  },
}

export const ACIDENTES_EM_CASA: Material = {
  id: 'acidentes-em-casa',
  nome: 'o cartaz Acidentes em casa',
  arquivo: `${SITE}/acidentes-em-casa/acidentes-em-casa-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/acidentes-em-casa/#baixar`,
  rotuloDoGuia: 'guia Acidentes em casa',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz Acidentes em casa e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia Acidentes em casa, no nosso site.',
  evento: 'acidentes_pedir',
  email: {
    assunto: 'Seu cartaz Acidentes em casa (PDF)',
    chamada: 'Toque no botão para baixar o cartaz das picadas e do choque elétrico.',
    titulo: 'Seu cartaz Acidentes em casa',
    descricao: 'São três folhas em PDF: duas para imprimir e deixar à vista, com o que fazer e o que não fazer em picada de cobra, picada de escorpião e choque elétrico, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer entender cada orientação?',
  },
}

export const CARTAZ_DA_CRUZ_VERMELHA: Material = {
  id: 'cartaz-da-cruz-vermelha',
  nome: 'o cartaz A Cruz Vermelha em uma página',
  arquivo: `${SITE}/cartaz-da-cruz-vermelha/cartaz-da-cruz-vermelha-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/cartaz-da-cruz-vermelha/#baixar`,
  rotuloDoGuia: 'guia A Cruz Vermelha em uma página',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz A Cruz Vermelha em uma página e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia A Cruz Vermelha em uma página, no nosso site.',
  evento: 'movimento_pedir',
  email: {
    assunto: 'Seu cartaz A Cruz Vermelha em uma página (PDF)',
    chamada: 'Toque no botão para baixar os 7 princípios, os emblemas e a linha do tempo.',
    titulo: 'Seu cartaz A Cruz Vermelha em uma página',
    descricao: 'São três folhas em PDF: duas para imprimir e afixar, com os 7 Princípios Fundamentais, os três emblemas, quem é quem no Movimento e uma linha do tempo, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer ler a história completa?',
  },
}

export const CHECKLIST_DENGUE: Material = {
  id: 'checklist-dengue',
  nome: 'o checklist contra a dengue',
  arquivo: `${SITE}/checklist-dengue/checklist-dengue-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/checklist-dengue/#baixar`,
  rotuloDoGuia: 'guia do checklist contra a dengue',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o checklist contra a dengue e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O checklist vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o checklist em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O checklist também está no guia do checklist contra a dengue, no nosso site.',
  evento: 'dengue_pedir',
  email: {
    assunto: 'Seu checklist contra a dengue (PDF)',
    chamada: 'Toque no botão para baixar a vistoria de 10 minutos da casa.',
    titulo: 'Seu checklist contra a dengue',
    descricao: 'São três folhas em PDF: duas para imprimir, com a vistoria semanal da casa para marcar, os sintomas e os sinais de alarme, e uma com todas as fontes.',
    botao: 'Baixar o checklist em PDF',
    objeto: 'o checklist',
    convite: 'Quer ver por que cada item entra na vistoria?',
  },
}

export const GUIA_DO_BOMBEIRO_CIVIL: Material = {
  id: 'guia-do-bombeiro-civil',
  nome: 'o guia do bombeiro civil',
  arquivo: `${SITE}/guia-do-bombeiro-civil/guia-do-bombeiro-civil-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/guia-do-bombeiro-civil/#baixar`,
  rotuloDoGuia: 'guia do bombeiro civil',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia do bombeiro civil e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia do bombeiro civil, no nosso site.',
  evento: 'bombeirocivil_pedir',
  email: {
    assunto: 'Seu guia do bombeiro civil (PDF)',
    chamada: 'Toque no botão para baixar o caminho até a homologação e os prazos.',
    titulo: 'Seu guia do bombeiro civil',
    descricao: 'São três folhas em PDF: duas para imprimir, com o caminho da formação à homologação no Rio de Janeiro, os documentos, a reciclagem e as perguntas para fazer antes de escolher um curso, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada etapa explicada?',
  },
}

export const GUIA_DOS_CURSOS: Material = {
  id: 'guia-dos-cursos',
  nome: 'o guia dos cursos',
  arquivo: `${SITE}/guia-dos-cursos/guia-dos-cursos-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/guia-dos-cursos/#baixar`,
  rotuloDoGuia: 'guia dos cursos',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia dos cursos e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia dos cursos, no nosso site.',
  evento: 'guiacursos_pedir',
  email: {
    assunto: 'Seu guia dos cursos de saúde e primeiros socorros (PDF)',
    chamada: 'Toque no botão para baixar o quadro dos cursos e para quem é cada um.',
    titulo: 'Seu guia dos cursos',
    descricao: 'São três folhas em PDF: duas para imprimir, com o quadro dos cursos presenciais, para quem é cada um e as perguntas para fazer antes de se matricular, e uma com as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada curso com calma?',
  },
}

export const ONDE_BUSCAR_AJUDA: Material = {
  id: 'onde-buscar-ajuda',
  nome: 'o cartaz Onde buscar ajuda',
  arquivo: `${SITE}/onde-buscar-ajuda/onde-buscar-ajuda-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/onde-buscar-ajuda/#baixar`,
  rotuloDoGuia: 'guia Onde buscar ajuda',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz Onde buscar ajuda e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia Onde buscar ajuda, no nosso site.',
  evento: 'ajuda_pedir',
  email: {
    assunto: 'Seu cartaz Onde buscar ajuda (PDF)',
    chamada: 'Toque no botão para baixar o cartaz com os telefones e serviços gratuitos.',
    titulo: 'Seu cartaz Onde buscar ajuda',
    descricao: 'São três folhas em PDF: duas para imprimir e afixar, com os telefones e os serviços gratuitos de apoio emocional, de proteção contra a violência e de emergência no Rio de Janeiro, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer saber como funciona cada serviço?',
  },
}

export const RCP_E_HEIMLICH: Material = {
  id: 'rcp-e-manobra-de-heimlich',
  nome: 'o cartaz RCP e manobra de Heimlich',
  arquivo: `${SITE}/rcp-e-manobra-de-heimlich/rcp-e-manobra-de-heimlich-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/rcp-e-manobra-de-heimlich/#baixar`,
  rotuloDoGuia: 'guia RCP e manobra de Heimlich',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz RCP e manobra de Heimlich e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia RCP e manobra de Heimlich, no nosso site.',
  evento: 'rcp_pedir',
  email: {
    assunto: 'Seu cartaz RCP e manobra de Heimlich (PDF)',
    chamada: 'Toque no botão para baixar o passo a passo da massagem cardíaca e do desengasgo.',
    titulo: 'Seu cartaz RCP e manobra de Heimlich',
    descricao: 'São três folhas em PDF: duas para imprimir e deixar à vista, com o passo a passo da massagem cardíaca só com as mãos e do desengasgo em adulto, criança e bebê, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer entender cada passo?',
  },
}

export const INTOXICACAO_ALIMENTAR: Material = {
  id: 'intoxicacao-alimentar',
  nome: 'o guia da intoxicação alimentar',
  arquivo: `${SITE}/intoxicacao-alimentar/intoxicacao-alimentar-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/intoxicacao-alimentar/#baixar`,
  rotuloDoGuia: 'guia da intoxicação alimentar',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da intoxicação alimentar e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da intoxicação alimentar, no nosso site.',
  evento: 'intoxicacao_pedir',
  email: {
    assunto: 'Seu guia da intoxicação alimentar (PDF)',
    chamada: 'Toque no botão para baixar a cozinha segura e os sinais de alerta.',
    titulo: 'Seu guia da intoxicação alimentar',
    descricao: 'São três folhas em PDF: duas para imprimir, com os cuidados da cozinha para afixar na geladeira, o que fazer quando alguém passa mal e os sinais de alerta, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada cuidado explicado?',
  },
}

export const FEBRE_EM_CRIANCA: Material = {
  id: 'febre-em-crianca',
  nome: 'o guia da febre em criança',
  arquivo: `${SITE}/febre-em-crianca/febre-em-crianca-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/febre-em-crianca/#baixar`,
  rotuloDoGuia: 'guia da febre em criança',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da febre em criança e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da febre em criança, no nosso site.',
  evento: 'febre_pedir',
  email: {
    assunto: 'Seu guia da febre em criança (PDF)',
    chamada: 'Toque no botão para baixar o que fazer, os sinais de alerta e a ficha da febre.',
    titulo: 'Seu guia da febre em criança',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que fazer e o que não fazer, os sinais de alerta e a ficha para anotar a temperatura e levar ao médico, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada orientação explicada?',
  },
}

export const PRESSAO_ALTA_E_BAIXA: Material = {
  id: 'pressao-alta-e-pressao-baixa',
  nome: 'o guia da pressão alta e da pressão baixa',
  arquivo: `${SITE}/pressao-alta-e-pressao-baixa/pressao-alta-e-pressao-baixa-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/pressao-alta-e-pressao-baixa/#baixar`,
  rotuloDoGuia: 'guia da pressão alta e da pressão baixa',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da pressão alta e da pressão baixa e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da pressão alta e da pressão baixa, no nosso site.',
  evento: 'pressao_pedir',
  email: {
    assunto: 'Seu guia da pressão alta e da pressão baixa (PDF)',
    chamada: 'Toque no botão para baixar como medir, o que fazer e o diário da pressão.',
    titulo: 'Seu guia da pressão alta e da pressão baixa',
    descricao: 'São três folhas em PDF: duas para imprimir, com o jeito certo de medir, o que fazer na pressão alta e na baixa, os sinais de emergência e o diário da pressão para preencher, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada orientação explicada?',
  },
}

export const QUEIMADURAS: Material = {
  id: 'queimaduras',
  nome: 'o cartaz das queimaduras',
  arquivo: `${SITE}/queimaduras/queimaduras-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/queimaduras/#baixar`,
  rotuloDoGuia: 'guia das queimaduras',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz das queimaduras e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia das queimaduras, no nosso site.',
  evento: 'queimaduras_pedir',
  email: {
    assunto: 'Seu cartaz das queimaduras (PDF)',
    chamada: 'Toque no botão para baixar o que fazer e o que não fazer numa queimadura.',
    titulo: 'Seu cartaz das queimaduras',
    descricao: 'São três folhas em PDF: duas para imprimir e deixar na cozinha, com o que fazer e o que não fazer numa queimadura e quando procurar o hospital, e uma com todas as fontes.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer entender cada orientação?',
  },
}

/**
 * O guia do El Niño (24/11/2026, não publicado): página /el-nino/ do site, no padrão dos guias gratuitos. É pedido só na
 * página dele; as matérias de El Niño ganham a caixa quando forem ao ar (lib/site/caixa-de-material.ts).
 */
export const EL_NINO: Material = {
  id: 'el-nino',
  nome: 'o guia El Niño: como se preparar',
  arquivo: `${SITE}/el-nino/el-nino-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/el-nino/#baixar`,
  rotuloDoGuia: 'guia do El Niño',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia El Niño: como se preparar e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia do El Niño, no nosso site.',
  evento: 'elnino_pedir',
  email: {
    assunto: 'Seu guia El Niño: como se preparar (PDF)',
    chamada: 'Toque no botão para baixar o checklist da casa pronta para o calor e a chuva forte.',
    titulo: 'Seu guia El Niño: como se preparar',
    descricao: 'São três folhas em PDF: duas para imprimir, com o checklist da casa pronta e o que fazer no calor forte, na chuva forte e na fumaça, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver o que os órgãos oficiais preveem?',
  },
}

/**
 * Sete guias de profissão e curso (27/11/2026, não publicados), no padrão dos guias gratuitos do site: nasceram das buscas
 * por curso no Google (Brasil) e são as páginas de destino dos anúncios do Ad Grants. São pedidos só na página de cada um.
 */
export const CURSO_DE_PRIMEIROS_SOCORROS: Material = {
  id: 'curso-de-primeiros-socorros',
  nome: 'o guia para escolher um curso de primeiros socorros',
  arquivo: `${SITE}/curso-de-primeiros-socorros/curso-de-primeiros-socorros-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/curso-de-primeiros-socorros/#baixar`,
  rotuloDoGuia: 'guia do curso de primeiros socorros',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia para escolher um curso de primeiros socorros e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia do curso de primeiros socorros, no nosso site.',
  evento: 'cursosocorros_pedir',
  email: {
    assunto: 'Seu guia para escolher o curso (PDF)',
    chamada: 'Toque no botão para baixar as perguntas para fazer antes de se matricular.',
    titulo: 'Seu guia para escolher um curso de primeiros socorros',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que um curso de primeiros socorros deve ensinar e as perguntas para fazer antes de se matricular, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada ponto explicado?',
  },
}

export const CURSO_DE_CUIDADOR_DE_IDOSOS: Material = {
  id: 'curso-de-cuidador-de-idosos',
  nome: 'o guia para escolher um curso de cuidador de idosos',
  arquivo: `${SITE}/curso-de-cuidador-de-idosos/curso-de-cuidador-de-idosos-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/curso-de-cuidador-de-idosos/#baixar`,
  rotuloDoGuia: 'guia do curso de cuidador de idosos',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia para escolher um curso de cuidador de idosos e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia do curso de cuidador de idosos, no nosso site.',
  evento: 'cursocuidador_pedir',
  email: {
    assunto: 'Seu guia do curso de cuidador de idosos (PDF)',
    chamada: 'Toque no botão para baixar as perguntas para fazer antes de se matricular.',
    titulo: 'Seu guia para escolher um curso de cuidador de idosos',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que um curso de cuidador de idosos deve ensinar e as perguntas para fazer antes de se matricular, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada ponto explicado?',
  },
}

export const PROFISSAO_CUIDADOR_DE_IDOSOS: Material = {
  id: 'profissao-cuidador-de-idosos',
  nome: 'o guia da profissão de cuidador de idosos',
  arquivo: `${SITE}/profissao-cuidador-de-idosos/profissao-cuidador-de-idosos-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/profissao-cuidador-de-idosos/#baixar`,
  rotuloDoGuia: 'guia da profissão de cuidador de idosos',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da profissão de cuidador de idosos e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da profissão de cuidador de idosos, no nosso site.',
  evento: 'profcuidador_pedir',
  email: {
    assunto: 'Seu guia da profissão de cuidador (PDF)',
    chamada: 'Toque no botão para baixar a ficha de combinados e a lista dos direitos.',
    titulo: 'Seu guia da profissão de cuidador de idosos',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que o cuidador de idosos faz, os direitos de quem trabalha em residência e uma ficha de combinados com a família, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada direito explicado?',
  },
}

export const CURSO_DE_BOMBEIRO_CIVIL: Material = {
  id: 'curso-de-bombeiro-civil',
  nome: 'o guia da profissão de bombeiro civil',
  arquivo: `${SITE}/curso-de-bombeiro-civil/curso-de-bombeiro-civil-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/curso-de-bombeiro-civil/#baixar`,
  rotuloDoGuia: 'guia da profissão de bombeiro civil',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da profissão de bombeiro civil e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da profissão de bombeiro civil, no nosso site.',
  evento: 'cursobombeiro_pedir',
  email: {
    assunto: 'Seu guia da profissão de bombeiro civil (PDF)',
    chamada: 'Toque no botão para baixar os direitos da profissão e as perguntas do curso.',
    titulo: 'Seu guia da profissão de bombeiro civil',
    descricao: 'São três folhas em PDF: duas para imprimir, com o que a lei garante ao bombeiro civil, o caminho da formação e as perguntas para fazer antes de pagar a matrícula, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada etapa explicada?',
  },
}

export const BRIGADA_DE_INCENDIO: Material = {
  id: 'brigada-de-incendio',
  nome: 'o guia da brigada de incêndio',
  arquivo: `${SITE}/brigada-de-incendio/brigada-de-incendio-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/brigada-de-incendio/#baixar`,
  rotuloDoGuia: 'guia da brigada de incêndio',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da brigada de incêndio e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da brigada de incêndio, no nosso site.',
  evento: 'brigada_pedir',
  email: {
    assunto: 'Seu guia da brigada de incêndio (PDF)',
    chamada: 'Toque no botão para baixar o checklist de quem precisa montar a brigada.',
    titulo: 'Seu guia da brigada de incêndio',
    descricao: 'São três folhas em PDF: duas para imprimir, com o checklist de quem precisa montar a brigada de incêndio e uma ficha dos brigadistas para preencher, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada passo explicado?',
  },
}

export const COMO_SER_SOCORRISTA: Material = {
  id: 'como-ser-socorrista',
  nome: 'o guia Como ser socorrista',
  arquivo: `${SITE}/como-ser-socorrista/como-ser-socorrista-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/como-ser-socorrista/#baixar`,
  rotuloDoGuia: 'guia Como ser socorrista',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia Como ser socorrista e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia Como ser socorrista, no nosso site.',
  evento: 'socorrista_pedir',
  email: {
    assunto: 'Seu guia Como ser socorrista (PDF)',
    chamada: 'Toque no botão para baixar os caminhos para trabalhar com socorro e resgate.',
    titulo: 'Seu guia Como ser socorrista',
    descricao: 'São três folhas em PDF: duas para imprimir, com os caminhos para trabalhar com atendimento de emergência, o que cada um pede e as perguntas para fazer antes de pagar um curso, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada caminho explicado?',
  },
}

export const CURSO_DE_BABA: Material = {
  id: 'curso-de-baba',
  nome: 'o guia da babá e do cuidador infantil',
  arquivo: `${SITE}/curso-de-baba/curso-de-baba-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/curso-de-baba/#baixar`,
  rotuloDoGuia: 'guia da babá e do cuidador infantil',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o guia da babá e do cuidador infantil e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O guia vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o guia em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O guia também está no guia da babá e do cuidador infantil, no nosso site.',
  evento: 'baba_pedir',
  email: {
    assunto: 'Seu guia da babá e do cuidador infantil (PDF)',
    chamada: 'Toque no botão para baixar a ficha da criança e a lista da casa segura.',
    titulo: 'Seu guia da babá e do cuidador infantil',
    descricao: 'São três folhas em PDF: duas para imprimir, com a ficha da criança para deixar com quem cuida, a lista da casa segura e o que um curso deve ensinar, e uma com todas as fontes.',
    botao: 'Baixar o guia em PDF',
    objeto: 'o guia',
    convite: 'Quer ver cada cuidado explicado?',
  },
}

/**
 * O cartaz de desengasgo (03/12/2026), da série da Lei nº 15.556/2026 no site institucional. Pedido só na página
 * /cartaz-de-desengasgo/: nenhuma matéria ganha a caixa. É um cartaz provisório da filial, e não o modelo oficial
 * da lei (a forma depende de regulamento): nenhum texto daqui pode chamá-lo de "cartaz da lei" nem de "oficial".
 */
export const CARTAZ_DE_DESENGASGO: Material = {
  id: 'cartaz-de-desengasgo',
  nome: 'o cartaz de desengasgo',
  arquivo: `${SITE}/cartaz-de-desengasgo/cartaz-de-desengasgo-cruz-vermelha-rj.pdf`,
  guia: `${SITE}/cartaz-de-desengasgo/#baixar`,
  rotuloDoGuia: 'guia do cartaz de desengasgo',
  consentimento:
    'Autorizo a Cruz Vermelha Brasileira — Filial Rio de Janeiro a enviar para o meu e-mail o cartaz de desengasgo e, depois, '
    + 'notícias, campanhas e informações sobre cursos. Sei que posso sair da lista a qualquer momento pelo link '
    + 'presente em todas as mensagens.',
  recado: 'Pronto! O cartaz vai para o seu e-mail em instantes. Abra a mensagem e toque em “Baixar o cartaz em PDF”. Confira também a caixa de spam.',
  recadoSemEnvio: 'Recebemos o seu pedido, mas o nosso envio de e-mail está fora do ar agora. O cartaz também está no guia do cartaz de desengasgo, no nosso site.',
  evento: 'desengasgo_pedir',
  email: {
    assunto: 'Seu cartaz de desengasgo (PDF)',
    chamada: 'Toque no botão para baixar o passo a passo do desengasgo em adulto, criança e bebê.',
    titulo: 'Seu cartaz de desengasgo',
    descricao: 'São três folhas em PDF: duas para imprimir e afixar, com o passo a passo do desengasgo em adulto, criança e bebê e um lugar para escrever o endereço do local, e uma com todas as fontes. É um cartaz provisório da filial, e não o modelo oficial da Lei nº 15.556/2026.',
    botao: 'Baixar o cartaz em PDF',
    objeto: 'o cartaz',
    convite: 'Quer entender cada passo?',
  },
}

const MATERIAIS: readonly Material[] = [
  KIT_DE_EMERGENCIA, MANUAL_DE_IDENTIDADE, KIT_DE_PRIMEIROS_SOCORROS, KIT_LEI_LUCAS, ROTEIRO_PLANO_DE_CONTINGENCIA,
  MOCHILA_DE_EMERGENCIA, QUANDO_LIGAR_192, VERAO_SEGURO, PLANO_FAMILIAR,
  GUIA_DO_CUIDADOR, ACIDENTES_EM_CASA, CARTAZ_DA_CRUZ_VERMELHA, CHECKLIST_DENGUE,
  GUIA_DO_BOMBEIRO_CIVIL, GUIA_DOS_CURSOS, ONDE_BUSCAR_AJUDA, RCP_E_HEIMLICH, INTOXICACAO_ALIMENTAR, FEBRE_EM_CRIANCA,
  PRESSAO_ALTA_E_BAIXA, QUEIMADURAS, EL_NINO,
  CURSO_DE_PRIMEIROS_SOCORROS, CURSO_DE_CUIDADOR_DE_IDOSOS, PROFISSAO_CUIDADOR_DE_IDOSOS, CURSO_DE_BOMBEIRO_CIVIL,
  BRIGADA_DE_INCENDIO, COMO_SER_SOCORRISTA, CURSO_DE_BABA,
  CARTAZ_DE_DESENGASGO,
]

/** O id vai em endereço e em atributo de HTML: nada além disto. */
const ID_VALIDO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * O material com este id, ou null. O valor vem de formulário público e de endereço de link: só texto, só no formato
 * do id e só o que está na lista (nunca uma chave herdada de objeto, como "constructor").
 */
/**
 * A lista do kit montada para a família (29/11/2026).
 *
 * Na página do kit de emergência a pessoa responde quantas pessoas moram na casa e se há bebê, idoso ou animal, e a
 * página monta a lista dela na tela. O pedido chega aqui com o campo `lista` ("4-1-0-1": pessoas, bebê, idoso,
 * animal), e a mensagem leva, além do PDF, um link que abre a página com a mesma lista. As respostas NÃO são gravadas:
 * só passam para o link. Devolve o endereço, ou null quando o material não é o kit ou o campo não tem esse formato
 * (campo de formulário público: nada dele vai para a mensagem sem passar pela regra).
 */
export function urlDaListaDaFamilia(material: Material | null, lista: unknown): string | null {
  if (material?.id !== KIT_DE_EMERGENCIA.id || typeof lista !== 'string') return null
  const limpa = lista.trim()
  if (!/^([1-9]|1[0-2])-[01]-[01]-[01]$/.test(limpa)) return null
  return `${SITE}/kit-de-emergencia/?lista=${limpa}#minha-lista`
}

export function materialPorId(id: unknown): Material | null {
  if (typeof id !== 'string') return null
  const limpo = id.trim()
  if (limpo.length > 60 || !ID_VALIDO.test(limpo)) return null
  return MATERIAIS.find((m) => m.id === limpo) ?? null
}

/** Todos os materiais, para a conferência. */
export function todosOsMateriais(): readonly Material[] {
  return MATERIAIS
}
