import type { PassoDoTour, Pergunta, Tarefa, TopicoGeral } from '../tipos'

/**
 * A ajuda que não é de uma área: o tour de boas-vindas (o da equipe e o da
 * equipe da escola) e os tópicos gerais da Central — conta e acesso, como
 * navegar e como pedir ajuda.
 *
 * Os alvos são os `data-ajuda="shell.*"` do esqueleto da tela
 * (components/app/topbar.tsx, sidebar.tsx, sino.tsx). Cada frase tem apoio
 * no código: components/auth/**, lib/usuarios/**, lib/contas/**,
 * lib/notificacoes/** e ARQUITETURA.md §5 e §7.8. Mudou a tela, mude aqui.
 */

// Menu e busca mudam de lugar com a largura: no computador, a sidebar; no
// celular, o botão de menu e a lupa do topo. Os dois passos de menu são
// 'pular': só o que está na tela aparece, e a contagem fica certa.
// O menu do computador pode estar recolhido (a escolha fica guardada,
// components/app/cookies-do-menu.ts): aí ele mostra só os ícones, sem o nome
// dos grupos, e o texto precisa valer nos dois jeitos.
const MENU_NO_COMPUTADOR: PassoDoTour = {
  alvo: 'shell.menu',
  titulo: 'As áreas, por setor',
  texto: 'O menu junta as áreas por setor e por tipo de trabalho, como “Expediente”, “Redação” e “Gestão”, e só mostra o que o seu papel permite. Cada área aparece uma vez só; o que é parte de uma área vira aba dentro dela. O nome de um grupo abre e fecha a lista, e o botão no pé do menu deixa só os ícones ou volta a abrir tudo.',
  lado: 'right',
  seAusente: 'pular',
}

const MENU_NO_CELULAR: PassoDoTour = {
  alvo: 'shell.abrir-menu',
  titulo: 'As áreas ficam no menu',
  texto: 'O botão de menu, no alto à esquerda, abre as áreas, agrupadas por setor. Você só vê o que o seu papel permite.',
  seAusente: 'pular',
}

// Busca e ajuda também estão no celular (a lupa e o "?" do topo), onde não há
// teclado físico: o atalho de teclado é dito como coisa do computador.
const BUSCA: PassoDoTour = {
  alvo: 'shell.busca',
  titulo: 'Busca rápida',
  texto: 'Digite o nome de uma área, de uma ação ou uma dúvida; os nomes antigos das áreas também valem. No computador, ⌘K (no Mac) ou Ctrl K também abrem a busca, de qualquer tela.',
  lado: 'right',
}

const SINO: PassoDoTour = {
  alvo: 'shell.sino',
  titulo: 'Notificações',
  texto: 'O sino mostra o que aconteceu com você, com o número do que falta ler. Em “E-mails de aviso”, dentro dele, você escolhe o que chega por e-mail; o WhatsApp se liga em “Meu perfil”.',
  lado: 'bottom',
}

// O "?" abre o painel (components/app/ajuda/painel.tsx); o tour sai do botão
// "Fazer o tour desta tela" lá dentro, que só aparece se a tela tem tour.
const AJUDA: PassoDoTour = {
  alvo: 'shell.ajuda',
  titulo: 'Ajuda em qualquer tela',
  texto: 'O “?” mostra a ajuda da tela aberta: para que serve, o tour, “Como fazer” e “Dúvidas”. No fim, “Achei um erro” avisa de um erro, e “Conte para a equipe” manda uma dúvida ou uma ideia; a resposta volta no sino.',
  lado: 'bottom',
}

// O beta com a equipe (components/app/ajuda/beta.tsx): o botão do topo só
// existe do tablet para cima; no fim do painel "?", em qualquer aparelho, ficam
// "Achei um erro" e "Conte para a equipe", e o balão da ajuda diz isso.
const BETA: PassoDoTour = {
  alvo: 'shell.beta',
  titulo: 'Estamos em beta: conte tudo',
  texto: '“Beta” manda para a equipe que está melhorando o Palácio um erro, uma ideia, uma dúvida ou um elogio, com a tela onde você está. A resposta volta no sino.',
  lado: 'bottom',
  seAusente: 'pular',
}

// O menu da foto lista o grupo Administração que a pessoa vê (topbar.tsx →
// MenuDaPessoa): "Configurações" não tem permissão, então toda a equipe da
// Redação vê; "Usuários e permissões" é só de administrador e fica de fora.
const CONTA: PassoDoTour = {
  alvo: 'shell.conta',
  titulo: 'A sua conta',
  texto: 'No menu da sua foto (ou iniciais) ficam “Meu perfil”, “Configurações”, “Ajuda” (a Central de ajuda) e “Sair”. No perfil você troca a senha, confirma o e-mail de recuperação e ativa a verificação em duas etapas.',
  lado: 'bottom',
}

/**
 * Primeiro acesso da equipe da Redação: 8 balões no computador, 6 no celular
 * (lá o menu é um botão e a linha de Aprovações fica dentro dele, fechada).
 * Não há balão de abertura: a janela de boas-vindas (boas-vindas.tsx) já
 * apresenta a Redação, e o tour só sai dela. A ordem segue a tela: o menu e o
 * que está nele, depois a barra do topo, da esquerda para a direita.
 */
export const BOAS_VINDAS: PassoDoTour[] = [
  MENU_NO_COMPUTADOR,
  MENU_NO_CELULAR,
  BUSCA,
  {
    alvo: 'shell.aprovacoes',
    titulo: 'O que espera o seu voto',
    texto: 'Quando pedem a sua aprovação, é em “Aprovações” que você decide. O número ao lado conta só o que ainda espera o seu voto.',
    lado: 'right',
    seAusente: 'pular',
  },
  {
    alvo: 'shell.criar',
    titulo: 'Criar, de qualquer tela',
    texto: 'O botão “Criar” começa o que é mais comum sem passar pelo menu: “Registrar atividade”, “Nova publicação”, “Novo ofício” e “Abrir chamado”.',
    lado: 'bottom',
  },
  BETA,
  SINO,
  AJUDA,
  CONTA,
]

/**
 * Primeiro acesso da equipe da escola (6 balões no computador, 5 no celular): ela não tem "Criar" nem
 * Aprovações (topbar.tsx esconde o Criar; o menu dela é lib/navegacao.ts →
 * gruposDaEquipeDaEscola, sem "Configurações"). Os nomes antigos que a busca
 * aceita são de áreas da Redação, então não entram aqui.
 */
export const BOAS_VINDAS_ESCOLA: PassoDoTour[] = [
  {
    ...MENU_NO_COMPUTADOR,
    titulo: 'As áreas da Escola',
    texto: 'O menu mostra as áreas da Escola e o Chat. O que o seu acesso não abre não aparece.',
  },
  {
    ...MENU_NO_CELULAR,
    texto: 'O botão de menu, no alto à esquerda, abre as áreas da Escola e o Chat.',
  },
  {
    ...BUSCA,
    texto: 'Digite o nome de uma área ou a sua dúvida. No computador, ⌘K (no Mac) ou Ctrl K também abrem a busca, de qualquer tela.',
  },
  BETA,
  SINO,
  AJUDA,
  {
    ...CONTA,
    texto: 'No menu da sua foto (ou iniciais) ficam “Meu perfil”, “Ajuda” (a Central de ajuda) e “Sair”. No perfil você troca a senha, confirma o e-mail de recuperação e ativa a verificação em duas etapas.',
  },
]

// ------------------------------------------------ o que também mora numa área
//
// Estas tarefas e perguntas aparecem aqui e em Meu perfil ou Notificações
// (administracao.ts, meu-dia.ts). A busca mostra uma vez só o que tem o mesmo
// título (buscarNaAjuda, em lib/ajuda) — a daqui —, então o texto é um só: a
// área importa daqui e troca apenas o id, que é a âncora de cada lugar. Por
// isso o texto não supõe em que tela a pessoa está e diz o caminho até ela.

export const TROCAR_A_SENHA: Omit<Tarefa, 'id'> = {
  titulo: 'Trocar a sua senha',
  passos: [
    'Toque na sua foto (ou iniciais), no alto à direita, e abra “Meu perfil”.',
    'Na parte “Segurança”, digite a “Senha atual”, a “Nova senha” e repita a nova em “Confirmar nova senha”. O ícone de olho mostra o que você digitou.',
    'Siga o aviso embaixo dos campos até ele não apontar mais nenhum problema.',
    'Toque em “Trocar senha”. Aparece “Senha trocada. As outras sessões abertas foram encerradas.”',
  ],
  dica: 'A senha nova precisa de pelo menos 10 caracteres, com letras e números, sem o seu nome nem o seu usuário, e diferente da atual.',
}

export const CONFIRMAR_O_EMAIL: Omit<Tarefa, 'id'> = {
  titulo: 'Cadastrar e confirmar o e-mail de recuperação',
  passos: [
    'Em “Meu perfil”, na parte “E-mail de recuperação”, digite o endereço no campo. Se já houver um e-mail lá, toque antes em “Trocar e-mail”.',
    'Toque em “Enviar confirmação”.',
    'Abra o e-mail que chegou nesse endereço e toque no link. Ele vale por 48 horas.',
    'Na página que abrir, toque em “Confirmar este e-mail”. De volta ao perfil, o endereço aparece como “confirmado”.',
  ],
  dica: 'Nada muda até você tocar em “Confirmar este e-mail”: só então o endereço passa a valer. Se o link não chegou ou venceu, peça outro do mesmo jeito (com o endereço “não confirmado”, também há “Reenviar confirmação”).',
}

export const ATIVAR_A_VERIFICACAO: Omit<Tarefa, 'id'> = {
  titulo: 'Ativar a verificação em duas etapas',
  passos: [
    'Instale no celular um app autenticador, como Google Authenticator, Microsoft Authenticator ou Authy.',
    'Em “Meu perfil”, na parte “Verificação em duas etapas”, toque em “Ativar verificação em duas etapas”.',
    'Em “Nome deste aparelho”, dê um nome que você reconheça (por exemplo, “Celular pessoal”) e toque em “Gerar QR Code”.',
    'No app, adicione uma conta e leia o QR Code. Se não der, digite o código que aparece em “Não dá para ler? Digite este código no app”.',
    'Digite o número de 6 dígitos que o app mostra e toque em “Ativar”. Do próximo login em diante, o Palácio Virtual pede também o código do app.',
  ],
  dica: 'Cadastre também um segundo aparelho com “Adicionar outro aparelho”: se perder o celular, você continua entrando pelo outro. O código do QR Code fica só no app, porque quem tiver esse código consegue gerar os seus números.',
}

export const SAIR_DA_CONTA: Omit<Tarefa, 'id'> = {
  titulo: 'Sair da conta',
  passos: [
    'Toque na sua foto (ou iniciais), no alto à direita.',
    'No fim do menu, escolha “Sair”.',
    'Para voltar, entre de novo com o seu usuário (ou o e-mail confirmado) e a senha.',
  ],
  dica: 'Em “Meu perfil” também há o botão “Sair da conta”, no fim da página.',
}

export const PARA_QUE_SERVE_O_EMAIL: Omit<Pergunta, 'id'> = {
  pergunta: 'Para que serve o e-mail de recuperação?',
  resposta: 'É para ele que vão o link de “Esqueci minha senha” (que também vai para o WhatsApp confirmado), os avisos de segurança da sua conta e os e-mails de notificação que você escolher. Enquanto ele não estiver confirmado, nada disso tem para onde ir, e uma faixa amarela no alto das telas lembra você.\n\nConfirmado, ele também serve para entrar: digite-o em “Usuário ou e-mail”, na tela de entrada.',
  termos: ['e-mail de contato', 'recuperar senha', 'confirmar e-mail', 'faixa amarela', 'aviso amarelo', 'cadastrar agora'],
}

// A lista de assuntos para nos três primeiros: com todos, entraria “Chamados”,
// e o conferir-ajuda cobra o selo SO_DA_REDACAO de tarefa geral que cita
// chamado — mas esta vale também para a equipe da escola.
export const ESCOLHER_OS_EMAILS: Omit<Tarefa, 'id'> = {
  titulo: 'Escolher o que chega por e-mail',
  passos: [
    'Abra as suas preferências: no sino, “E-mails de aviso”; em “Notificações”, “Escolher o que chega por e-mail”; ou, em “Meu perfil”, a parte “E-mails de notificação”.',
    'Cada linha é um assunto, como “Chat”, “Aprovações” e “Mensagens”, com exemplos do que entra nele.',
    'Em cada um, escolha “Na hora”, “Resumo diário” ou “Só no sino”.',
    'Não há botão de salvar: ao tocar, a escolha já vale e aparece “Preferência salva.” embaixo da lista.',
  ],
  dica: 'Os e-mails vão para o seu e-mail de recuperação, e só depois que ele for confirmado. Os avisos de segurança da conta (senha, verificação em duas etapas) chegam sempre. Para receber também no WhatsApp, confirme o número em “Meu perfil”, na parte “WhatsApp”.',
}

export const EMAIL_DE_AVISO_NAO_CHEGOU: Omit<Pergunta, 'id'> = {
  pergunta: 'Por que não recebi o e-mail de uma notificação?',
  resposta: 'Alguns motivos: o seu e-mail de recuperação não está confirmado; o assunto está em “Só no sino” ou “Resumo diário”; ou você estava com o Palácio Virtual aberto, e aí o aviso não sai na hora: se você não abrir, ele vai no resumo do dia.\n\nSobre a mesma coisa, sai no máximo um e-mail a cada 15 minutos. Vale olhar também a caixa de spam.',
  termos: ['e-mail de aviso', 'não chegou', 'notificação por e-mail', 'spam'],
}

export const AVISOS_NO_WHATSAPP: Omit<Pergunta, 'id'> = {
  pergunta: 'Dá para receber os avisos no WhatsApp?',
  resposta: 'Dá. Em “Meu perfil”, na parte “WhatsApp”, digite o seu número com DDD, toque em “Gerar código” e mande o código que aparece ao WhatsApp do Palácio pelo botão “Abrir o WhatsApp” (a mensagem já vai pronta); a tela confirma sozinha. A partir daí, os avisos do sino chegam também no WhatsApp, e em “O que chega pelo WhatsApp” você desliga os assuntos que não quer receber por lá.\n\nPara não repetir o que você já está vendo, o aviso não sai no WhatsApp enquanto você está com o Palácio Virtual aberto, e de 22h às 7h ele espera até de manhã. As exceções são as que não podem esperar: a chegada de um visitante na portaria sai na hora, mesmo à noite, e a resposta do seu chamado sai mesmo com o Palácio aberto.',
  termos: ['whatsapp', 'zap', 'celular', 'mensagem no celular', 'aviso no whatsapp', 'não chegou no whatsapp'],
}

export const WHATSAPP_DO_SEU_JEITO: Omit<Pergunta, 'id'> = {
  pergunta: 'Dá para pedir coisas ao WhatsApp do Palácio escrevendo normalmente?',
  resposta: 'Dá, se a administração ligou o assistente para você (começa por um piloto). Além dos comandos do menu, você escreve do seu jeito ao número do Palácio — “o que tenho pra aprovar?”, “como está meu chamado do ar?”, “tem despesa pra eu aprovar?”, “como troco a senha?” — e o assistente consulta o Palácio com as suas permissões (inclusive as áreas que você abre) e responde por lá, com os links. Com a verificação em duas etapas, ele lê só o que é seu. Se as ações também estão ligadas, dá para pedir votos, mensagens, chamados e guardar documentos no Drive (veja a pergunta sobre o plano e o *confirmo*).\n\nCom ele ligado, “cancelar” e “li” soltos não pausam nem marcam os avisos: use “parar” e “marcar como lidas” (ou “3” e “2”). “esquece” recomeça a conversa. O Palácio não guarda o texto das conversas, só o comando e os números de uso. A equipe da escola fica de fora por enquanto.',
  termos: ['assistente', 'inteligência artificial', 'ia', 'claude', 'escrever do meu jeito', 'linguagem natural', 'conversar com o whatsapp', 'bot entende'],
}

export const WHATSAPP_PLANO_E_CONFIRMO: Omit<Pergunta, 'id'> = {
  pergunta: 'Pedi uma ação ao WhatsApp do Palácio e chegou um plano. O que faço?',
  resposta: 'Com as ações do assistente ligadas para você, um pedido como “aprova as duas e avisa o Daniel que foi aprovado” não é feito na hora: chega um plano escrito pelo Palácio, com cada passo, as pessoas com o @usuário, o texto exato das mensagens e os botões Confirmar e Cancelar. Toque em Confirmar (ou responda *confirmo* depois de o plano chegar) para fazer tudo; “sim” e “ok” não confirmam, e *cancelar* desiste. Vale por 15 minutos, e o botão de um plano antigo não vale mais. Se um passo não der, os seguintes não são feitos, e o recibo diz onde parou.\n\nAté 3 votos por plano e 10 mensagens diretas por dia; a mensagem chega no sino do colega marcada “pelo WhatsApp do Palácio”. O texto do plano é apagado quando ele sai. A equipe da escola fica de fora por enquanto.',
  termos: ['confirmo', 'plano', 'pedir pelo whatsapp', 'assistente', 'aprovar pelo whatsapp', 'mensagem pelo whatsapp', 'cancelar plano', 'botão confirmar'],
}

export const WHATSAPP_PLANO_NO_PALACIO: Omit<Pergunta, 'id'> = {
  pergunta: 'O plano do WhatsApp mandou um link para confirmar no Palácio. Por quê?',
  resposta: 'Aprovar ou recusar despesa ou compra, e o plano de quem usa a verificação em duas etapas, nunca são feitos pelo WhatsApp, que não pede o código do app. Nesses casos, o *confirmo* manda um link de uso único, que vale 15 minutos e só abre na sua conta: lá aparecem os mesmos passos do plano (e a conferência do setor, se tem voto “aprovado”), e “Confirmar e fazer tudo” (ou “Confirmar e fazer”, quando é um passo só) faz tudo com a sua sessão. Dois cliques não fazem duas vezes, e se a matéria mudou no meio-tempo, nada é feito. O recibo aparece na tela e no WhatsApp.\n\nO recibo do plano confirmado pelo WhatsApp traz o “Não fui eu”: se não foi você quem confirmou, responda e o Palácio encerra as sessões da conta, avisa a administração e para o assistente no seu número até você confirmar o número de novo: em “Meu perfil”, no WhatsApp, toque em “Trocar número” e confirme o mesmo número.',
  termos: ['confirmar no palácio', 'link do plano', 'não fui eu', 'despesa pelo whatsapp', 'compra pelo whatsapp', 'verificação em duas etapas', 'assistente'],
}

export const WHATSAPP_AUDIO: Omit<Pergunta, 'id'> = {
  pergunta: 'Posso mandar áudio para o WhatsApp do Palácio?',
  resposta: 'Com o assistente ligado para você, sim — quando o WhatsApp traz a transcrição do áudio. A resposta começa por “Entendi do áudio: …”, para você conferir o que foi entendido. Áudio nunca faz nada sozinho: no máximo prepara um plano, que só é feito com o *confirmo* por escrito ou o botão Confirmar (o “confirmo” falado não vale). Sem o assistente, ou durante um envio de fotos, o áudio segue como sempre. O pedido de socorro, não: com a transcrição, quem pede socorro por áudio recebe na hora os telefones de emergência, com ou sem o assistente (como por escrito, uma vez a cada 10 minutos para o mesmo número).\n\nCom a voz da filial ligada para o WhatsApp, a resposta ao seu áudio vem por escrito e, logo depois, falada. Prefere ouvir sem gravar? Escreva a pergunta e peça junto: “me explica por áudio” ou “responde em áudio”. Aí o áudio lê a resposta mais completa, até cerca de um minuto. Links, códigos e planos ficam só no texto.',
  termos: ['áudio', 'audio', 'mensagem de voz', 'gravar áudio', 'transcrição', 'assistente', 'ouvir a resposta', 'responder em áudio', 'explicar por áudio'],
}

export const WHATSAPP_EMERGENCIA: Omit<Pergunta, 'id'> = {
  pergunta: 'O WhatsApp do Palácio atende emergência?',
  resposta: 'Não. O número não é acompanhado o tempo todo e não chama socorro. Se alguém pede socorro por escrito, ou por áudio quando o WhatsApp traz a transcrição (alguém desmaiou, não respira, se engasgou, um incêndio), o Palácio responde na hora com os telefones que resolvem: 192 (SAMU), 193 (Bombeiros) e 190 (Polícia Militar). Para quem fala em tirar a própria vida, vai o CVV, no 188. Áudio sem transcrição não é lido: numa emergência, ligue direto.\n\nO aviso sai uma vez a cada 10 minutos para o mesmo número: se a situação continua, ligue para os telefones que já vieram. Para quem é da equipe, a mensagem segue depois o caminho de sempre, e o pedido que veio junto não se perde.',
  termos: ['socorro', 'emergência', 'urgência', 'samu', 'bombeiros', 'polícia', '192', '193', '190', 'cvv', '188'],
}

export const TOPICOS_GERAIS: TopicoGeral[] = [
  {
    id: 'como-o-palacio-funciona',
    titulo: 'Como imaginamos o Palácio funcionando',
    resumo: 'O Palácio Virtual não é um monte de telas soltas: cada área passa o trabalho para a próxima. Estas quatro histórias mostram o caminho de ponta a ponta, com um caso de verdade. Cada área também tem o seu “Na prática”, no “?” e na Central.',
    naPratica: [
      {
        titulo: 'Da ação na rua à notícia no ar',
        passos: [
          'A Comunicação cria o evento em “Envios da equipe” e manda o link aos voluntários que vão à ação na Central do Brasil.',
          'Os voluntários mandam fotos, áudio e relato pelo celular, sem login; tudo chega em “Envios da equipe”.',
          '“Criar matéria e posts” abre a pauta em “Pautas”, a matéria em rascunho e o pacote em “Publicações”, com as fotos na “Biblioteca”.',
          'As pessoas que aparecem nas fotos assinam a autorização de imagem por link; a matéria vai para “Aprovações”.',
          'Aprovado, o pacote sai no site, na newsletter e nas redes; o “Histórico” registra cada destino e a “Trilha pública” guarda a prova.',
          'Quem mandou é avisado por e-mail, com o link da matéria e o do álbum do evento.',
        ],
        resultado: 'Do celular do voluntário ao site da filial sem planilha, sem grupo de fotos e com cada passo registrado.',
      },
      {
        titulo: 'Da necessidade do setor ao material na prateleira',
        passos: [
          'Um setor pede papel e canetas em “Pedidos de compra”.',
          'O Financeiro pede as propostas aos fornecedores habituais, que respondem por um link, sem login.',
          'A proposta mais vantajosa vai para aprovação; aprovada, sai a ordem de compra por e-mail.',
          'Quem pediu registra o que chegou; o Patrimônio dá entrada no estoque, e a conta a pagar entra no “Financeiro”.',
          'No fim do mês, o relatório de compras vai para o portal de “Transparência”.',
        ],
        resultado: 'Cada real gasto tem pedido, propostas, aprovação e nota, juntos.',
      },
      {
        titulo: 'Do formulário do site ao certificado do voluntário',
        passos: [
          'A pessoa se inscreve pelo site; a coordenação aprova em “Voluntários”.',
          'Ela entra na Área do Voluntário, vê as oportunidades e se candidata a uma ação.',
          'Faz o curso de primeiros socorros pela Área do Voluntário.',
          'A coordenação marca a presença na ação e registra as horas.',
          'O certificado sai com código de verificação, e a conversa com a coordenação fica em “Mensagens dos voluntários”.',
        ],
        resultado: 'O voluntário tem tudo num lugar, e a filial sabe quem fez o quê, por quantas horas.',
      },
      {
        titulo: 'Do dinheiro que entra ao fechamento do mês',
        passos: [
          'As matrículas pagas na Únicopag entram sozinhas como receita no Financeiro da Escola.',
          'As contas da filial são lançadas com categoria, fonte e comprovante; o sino avisa o que vence.',
          'O extrato do banco é importado e conciliado com os lançamentos.',
          'O mês é fechado e o pacote vai para o contador; os balanços aprovados vão para o portal de “Transparência”.',
        ],
        resultado: 'O caixa bate com o banco e a prestação de contas sai pronta.',
      },
    ],
    tarefas: [],
    perguntas: [
      {
        id: 'por-onde-comecar',
        pergunta: 'Sou novo no Palácio Virtual. Por onde começo?',
        resposta: 'Pelo guia para começar: na Central de ajuda, em “Comece por aqui”, ou na tela de entrada, em “Primeira vez aqui?”. Ele explica, com letra grande, áudio e vídeos curtos, como conseguir o e-mail da Cruz Vermelha e o acesso, como entrar, onde fica cada coisa e o que dá para fazer no seu setor.\n\nDepois, abra o Início, que diz em uma frase o que é seu hoje, e o “?” de cada tela que for usar. Se algo não fizer sentido, é exatamente o que queremos saber: use o “Beta” para contar.',
        termos: ['começar', 'primeiro dia', 'novo', 'iniciante', 'como usar', 'guia', 'tutorial', 'vídeo', 'letra grande', 'idoso', 'imprimir'],
      },
    ],
  },
  {
    id: 'beta',
    titulo: 'O beta: conte o que achou',
    resumo: 'O Palácio Virtual está em beta com a equipe: estamos melhorando a ferramenta todos os dias, a partir do que vocês contam. Cada opinião, dúvida, problema ou ideia chega direto a quem está construindo o Palácio, com a tela e o aparelho de onde veio.',
    tarefas: [
      {
        id: 'avisar-um-erro',
        titulo: 'Avisar que achei um erro',
        passos: [
          'Na tela onde aconteceu, toque no “?”, no alto.',
          'No fim do painel, toque em “Achei um erro”.',
          'Em “O que aconteceu?”, conte com as suas palavras: o que você fez, o que esperava e o que apareceu.',
          'Toque em “Enviar”.',
        ],
        exemplo: '“Em Pedidos de compra, no celular, toquei em Pedir propostas e o botão Enviar ficou escondido embaixo do teclado.” Junto vai sozinho: a tela, “Celular · 390×844 · Chrome no Android” e, se a tela deu erro, a mensagem técnica dele.',
        dica: 'Se a tela inteira mostrar “Algo deu errado ao carregar esta página”, o aviso já está ali: toque em “Avisar sobre este erro”. Escrever o que estava fazendo é opcional.',
      },
      {
        id: 'contar-um-problema',
        titulo: 'Contar uma ideia, uma dúvida ou um elogio',
        passos: [
          'Na tela onde aconteceu, toque em “Beta”, no alto (ou abra o “?” e, no fim do painel, toque em “Conte para a equipe”).',
          'Escolha “Tenho uma ideia”, “Tenho uma dúvida” ou “Gostei!” (no “Beta” também dá para escolher “Achei um erro”).',
          'Conte com as suas palavras o que você quer dizer.',
          'Se quiser, dê uma nota para a tela e toque em “Enviar”.',
        ],
        exemplo: '“Tenho uma ideia”: “Seria bom avisar o setor quando a compra chegar.” Junto vai sozinho: a tela e o aparelho, “Celular · 390×844 · Chrome no Android”.',
        dica: 'Não precisa de print nem de explicar o aparelho: a tela e o tamanho da janela vão juntos. Nada do que está digitado na tela é enviado.',
      },
      {
        id: 'avaliar-a-tela',
        titulo: 'Dizer o que achou de uma tela',
        passos: [
          'Abra o “?” na tela e, no fim do painel, toque em “Conte para a equipe” (ou em “Beta”, no alto).',
          'Escolha o que quer contar (“Gostei!” para um elogio) e escreva, se quiser.',
          'Em “E esta tela, de modo geral?”, toque numa das cinco notas, de “Muito ruim” a “Ótima”.',
          'Toque em “Enviar”.',
        ],
        exemplo: 'A Ana dá “Ruim” para Pedidos de compra e escreve: “Não achei onde ficam as propostas”. A administração vê essa tela subir na lista das piores avaliadas e sabe por onde começar.',
      },
      {
        id: 'votar-numa-resposta',
        titulo: 'Dizer se uma resposta da ajuda ajudou',
        passos: [
          'Abra uma pergunta frequente, no “?” ou na Central de ajuda.',
          'Embaixo da resposta, toque em “Sim” ou “Não” em “Isso ajudou?”.',
          'Se tocar em “Não”, conte o que faltou e toque em “Enviar”.',
        ],
        exemplo: 'Em “Onde ficam as propostas de um pedido?”, o Bruno toca “Não” e escreve “faltou dizer que no celular fica mais embaixo”. A resposta é reescrita, e as que mais ajudam sobem em “Perguntas mais frequentes”.',
      },
      {
        id: 'ver-a-resposta',
        titulo: 'Ver a resposta da equipe',
        passos: [
          'Quando a equipe responde, chega um aviso no sino: “A equipe respondeu o seu retorno do beta”.',
          'Toque no aviso, ou abra a Central de ajuda e desça até “Seus retornos do beta”.',
          'Lá ficam tudo o que você mandou, a situação (“Novo”, “Em análise”, “Resolvido”) e a resposta.',
        ],
      },
    ],
    perguntas: [
      {
        id: 'quem-ve-o-que-eu-mando',
        pergunta: 'Quem vê o que eu mando pelo Beta?',
        resposta: 'A administração do Palácio Virtual, que cuida das melhorias. Os erros (“Achei um erro”) são lidos também pelo Claude, o assistente que cuida do código. As outras pessoas da equipe não veem o que você mandou; nas “Perguntas mais frequentes”, a Central mostra só quantas pessoas acharam uma resposta útil, nunca quem votou.',
        termos: ['privacidade', 'anônimo', 'quem lê', 'feedback'],
      },
      {
        id: 'o-que-acontece-com-um-erro',
        pergunta: 'O que acontece quando eu aviso um erro?',
        resposta: 'A administração recebe um aviso no sino na hora. E, de hora em hora, o Claude, o assistente que cuida do código do Palácio, lê os erros novos, procura a causa e, quando é defeito do programa, prepara a correção.\n\nA correção só vai ao ar depois que alguém da administração confere e aprova. Quando estiver resolvido, a resposta chega no seu sino e fica em “Seus retornos do beta”, na Central de ajuda.',
        termos: ['erro', 'bug', 'defeito', 'não funciona', 'travou', 'correção', 'claude', 'achei um erro'],
      },
      {
        id: 'o-que-acontece-depois',
        pergunta: 'O que acontece com o que eu mando?',
        resposta: 'Erro, dúvida, ideia e nota ruim avisam a administração na hora; o erro vai também para o Claude, que prepara a correção. Cada retorno ganha uma situação (“Novo”, “Em análise”, “Resolvido” ou “Arquivado”) e, quando precisa, uma resposta, que chega no seu sino.\n\nOs retornos também viram prioridade: as telas com pior avaliação e as respostas da ajuda que não ajudaram vêm primeiro na fila de melhorias.',
        termos: ['depois de enviar', 'resposta', 'melhoria', 'prazo'],
      },
      {
        id: 'nao-vejo-o-beta',
        pergunta: 'Não vejo o botão “Beta”. Onde ele está?',
        resposta: 'No computador e no tablet, ele fica no alto, ao lado do sino. No celular o topo não tem espaço: abra o “?” e, no fim do painel, toque em “Achei um erro” (para um erro) ou em “Conte para a equipe” (para uma dúvida, uma ideia ou um elogio).',
        termos: ['botão beta', 'celular', 'não aparece', 'opinião'],
      },
    ],
  },
  {
    id: 'conta-e-acesso',
    titulo: 'Conta e acesso',
    resumo: 'Entrar, trocar e recuperar a senha, o e-mail de recuperação e a verificação em duas etapas.',
    tarefas: [
      {
        id: 'entrar',
        titulo: 'Entrar no Palácio Virtual',
        passos: [
          'Abra a página inicial do Palácio Virtual.',
          'Em “Usuário ou e-mail”, digite o seu usuário (nome.sobrenome) ou o seu e-mail de recuperação.',
          'Digite a sua senha e toque em “Entrar”.',
          'Se você usa a verificação em duas etapas, digite o código de 6 dígitos que o app autenticador mostra.',
        ],
        dica: 'Entrar com o e-mail só funciona depois que ele foi confirmado em “Meu perfil”. Até lá, use o usuário.',
      },
      {
        id: 'esqueci-a-senha',
        titulo: 'Criar uma senha nova pelo “Esqueci minha senha”',
        passos: [
          'Na tela de entrada, toque em “Esqueci minha senha”.',
          'Em “Usuário, e-mail ou WhatsApp”, informe o seu usuário, o seu e-mail de recuperação ou o seu número de WhatsApp e toque em “Enviar link”.',
          'Abra o link que chegou no seu e-mail de recuperação (confira também o spam) ou no WhatsApp, pelo número do Palácio. Ele vale por 1 hora e funciona uma vez só.',
          'Digite a senha em “Nova senha”, repita em “Confirmar senha” e toque em “Salvar nova senha”.',
          'Entre de novo com o seu usuário e a senha nova.',
        ],
        dica: 'O link só vai para o e-mail de recuperação já confirmado e para o WhatsApp confirmado na conta (o do convite, ou o que você confirmou em “Meu perfil”). Sua senha antiga continua valendo até você salvar a nova; ao salvar, as sessões abertas em outros aparelhos são encerradas.',
      },
      { id: 'trocar-a-senha', ...TROCAR_A_SENHA },
      { id: 'confirmar-o-email', ...CONFIRMAR_O_EMAIL },
      { id: 'ativar-a-verificacao', ...ATIVAR_A_VERIFICACAO },
      { id: 'sair-da-conta', ...SAIR_DA_CONTA },
      {
        id: 'modo-escuro',
        titulo: 'Ligar o modo escuro',
        passos: [
          'Toque na sua foto (ou iniciais), no alto à direita.',
          'Em “Aparência”, escolha “Escuro”. A tela muda na hora.',
          '“Automático” segue o modo claro ou escuro do seu celular ou computador e muda junto com ele; “Claro” volta ao normal.',
        ],
        dica: 'A escolha vale para este navegador. A conferência de ofício, os crachás e os cartazes continuam claros, porque são o documento (e saem assim na impressão).',
      },
    ],
    perguntas: [
      {
        id: 'senha-provisoria',
        pergunta: 'Recebi uma senha provisória. E agora?',
        resposta: 'A senha que um administrador definiu só vale para o primeiro acesso. Logo depois de entrar, o Palácio Virtual pede que você crie uma senha só sua: repita a temporária em “Senha temporária (a que você acabou de usar)” e escolha a nova. Nada funciona antes disso.',
        termos: ['senha temporária', 'primeiro acesso', 'criar a sua senha', 'crie a sua senha'],
      },
      {
        id: 'convite-por-email',
        pergunta: 'Recebi um convite por e-mail. Como faço o primeiro acesso?',
        resposta: 'Abra o link do convite, preencha “Sua senha” e “Confirmar senha” e toque em “Criar senha e continuar”. Depois, entre com o usuário que aparece na página e a senha nova; o e-mail do convite já fica confirmado como e-mail de recuperação.\n\nO link vale por 72 horas e funciona uma vez só: se vencer, peça outro a um administrador.',
        termos: ['convite', 'primeiro acesso', 'link expirou', 'criar senha', 'conta nova'],
      },
      {
        id: 'sem-email-de-recuperacao',
        pergunta: 'Esqueci a senha e não tenho e-mail de recuperação. O que faço?',
        resposta: 'Peça a um administrador uma senha temporária para entrar. Depois, cadastre e confirme o seu e-mail de recuperação em “Meu perfil”, para da próxima vez resolver sozinho.',
        termos: ['não consigo entrar', 'bloqueado', 'recuperar acesso'],
      },
      { id: 'por-que-confirmar-o-email', ...PARA_QUE_SERVE_O_EMAIL },
      {
        id: 'perdi-o-celular',
        pergunta: 'Perdi ou troquei de celular e não tenho o código. Como entro?',
        resposta: 'Se você cadastrou outro aparelho, escolha-o em “Aparelho”, na tela do código. Se não, toque em “Perdi ou troquei de celular — avisar os administradores”. Um administrador confirma com você e tira a verificação da sua conta; depois, você cadastra o app no celular novo.',
        termos: ['código do app', 'autenticador', 'celular novo', '2fa'],
      },
      {
        id: 'verificacao-obrigatoria',
        pergunta: 'A verificação em duas etapas é obrigatória?',
        resposta: 'Depende do seu papel: um administrador pode torná-la obrigatória para alguns papéis, e aí o Palácio Virtual pede o cadastro logo depois do login. Para os outros, é opcional — mas quem cadastrou o app passa a digitar o código sempre.',
        termos: ['2fa', 'código', 'autenticador', 'segurança'],
      },
      {
        id: 'redefinir-e-verificacao',
        pergunta: 'Criar uma senha nova desliga a verificação em duas etapas?',
        resposta: 'Não. Com a senha nova, o login continua pedindo o código do app.',
        termos: ['2fa', 'esqueci minha senha'],
      },
      {
        id: 'conta-desativada',
        pergunta: 'Aparece “Esta conta está desativada” ao entrar. Por quê?',
        resposta: 'Um administrador desativou o seu acesso. Só um administrador pode reativá-lo, em “Usuários e permissões”.',
        termos: ['não consigo entrar', 'acesso bloqueado', 'reativar'],
      },
    ],
  },
  {
    // A página aberta /seguranca (lib/ajuda/seguranca.ts, docs/AJUDA.md §18) explica tudo com calma; aqui ficam as
    // respostas curtas, para a busca, o ⌘K e o painel "?" acharem.
    id: 'seguranca',
    titulo: 'Segurança e privacidade',
    resumo: 'Como o Palácio protege os seus dados, quem pode ver o quê e como ele é construído, com o Claude. A página “Segurança do Palácio” explica tudo com calma, com o botão “Ouvir”.',
    tarefas: [
      {
        id: 'ver-a-pagina-de-seguranca',
        titulo: 'Ler a página “Segurança do Palácio”',
        passos: [
          'Na tela de entrada, toque em “Seus dados estão seguros?”. Ou, na Central de ajuda, em “Comece por aqui”, toque em “Segurança do Palácio”.',
          'Em cada parte, toque em “Ouvir” para escutar o texto em voz alta.',
          'Para levar no papel, toque em “Imprimir esta página”.',
        ],
        dica: 'A página é aberta: dá para mandar o endereço a quem ainda não tem acesso.',
      },
    ],
    perguntas: [
      {
        id: 'por-que-o-palacio-existe',
        pergunta: 'Por que a filial criou o Palácio?',
        resposta: 'Para levar a Cruz Vermelha do Rio de Janeiro para o digital. Um objetivo importante é o Google Ad Grants, em que o Google doa anúncios gratuitos na pesquisa a organizações sem fins lucrativos: eles levam as pessoas ao site, para virar voluntário, doar e conhecer a filial. Para isso, o Google exige uma organização séria, com site seguro, resultados medidos e regras seguidas, e o Palácio ajuda em tudo isso.\n\nÉ também uma aposta para reconstruir e fortalecer a filial pelo digital. A página “Segurança do Palácio” começa por aí.',
        termos: ['por que', 'objetivo', 'google ad grants', 'google grants', 'anúncios', 'digital', 'reconstruir', 'para que serve o palácio'],
      },
      {
        id: 'por-que-cada-setor',
        pergunta: 'Se o Palácio faz tanta coisa, ainda precisa de cada setor?',
        resposta: 'Precisa. O Palácio é construído rápido, mas não trabalha sozinho: quem faz a Cruz Vermelha acontecer são as pessoas de cada setor, no dia a dia. Ele existe para facilitar a conversa entre elas, para que a informação chegue a quem precisa sem se perder.\n\nO que antes ficava no papel passa a ser registrado desde o início, com clareza: quem pediu, quem aprovou e o que foi feito. É assim que a filial ganha força.',
        termos: ['setor', 'pessoas', 'papel', 'substituir', 'tecnologia substitui', 'por que registrar'],
      },
      {
        id: 'meus-dados-estao-seguros',
        pergunta: 'Os meus dados estão seguros no Palácio?',
        resposta: 'Estão protegidos com as regras que as empresas sérias seguem: cada pessoa vê só o que o trabalho dela pede, ninguém vê a sua senha, a conta tranca depois de muitas senhas erradas, você recebe aviso quando alguém entra de um aparelho novo e há uma cópia de segurança todo dia.\n\nA página “Segurança do Palácio” explica cada trava com calma.',
        termos: ['segurança', 'privacidade', 'dados', 'lgpd', 'proteção', 'roubo de dados', 'vazamento'],
      },
      {
        id: 'alguem-ve-a-minha-senha',
        pergunta: 'Alguém consegue ver a minha senha?',
        resposta: 'Não, nem a administração. A senha fica guardada embaralhada, de um jeito que não tem como desfazer. Se você esquecer, a administração só consegue criar uma senha nova, e você troca no primeiro acesso.\n\nPor isso, ninguém da filial precisa da sua senha. Se alguém pedir, não passe.',
        termos: ['senha', 'administração', 'golpe', 'pediram minha senha'],
      },
      {
        id: 'o-claude-ve-os-meus-dados',
        pergunta: 'O Claude, a inteligência artificial, pode ver ou tirar os meus dados?',
        resposta: 'O Claude ajuda a construir o Palácio, mas não age sozinho: ele só trabalha quando alguém da equipe que constrói o Palácio abre uma sessão de trabalho, e cada passo fica registrado. Ele segue regras escritas que proíbem tirar dados das pessoas, e o que ele constrói só entra no ar depois que o responsável confere e aprova.\n\nA página “Segurança do Palácio” conta, com exemplos de verdade, por que ele não faz tudo o que pedem a ele.',
        termos: ['claude', 'inteligência artificial', 'ia', 'robô', 'quem constrói', 'roubar dados'],
      },
      {
        id: 'aviso-de-novo-acesso',
        pergunta: 'Recebi um aviso de “Novo acesso à sua conta” e não fui eu. E agora?',
        resposta: 'Troque a senha agora, em “Meu perfil”: ao trocar, as outras sessões abertas são encerradas. Depois, avise a administração. Se ainda não usa, ligue a verificação em duas etapas, também em “Meu perfil”.',
        termos: ['novo acesso', 'aparelho novo', 'invasão', 'não fui eu', 'conta invadida'],
      },
    ],
  },
  {
    id: 'navegar',
    titulo: 'Como se achar',
    resumo: 'O menu, a busca, o botão “Criar”, o caminho no alto da tela e as notificações — o que é igual em todas as telas.',
    tarefas: [
      {
        id: 'usar-a-busca',
        titulo: 'Achar uma área ou uma resposta pela busca',
        passos: [
          'Toque em “Buscar…”, no alto do menu (no celular, na lupa do topo), ou use ⌘K / Ctrl K.',
          'Digite o nome de uma área, de uma ação ou a sua dúvida.',
          'Ande pelos resultados com as setas e abra com Enter (ou toque no resultado).',
        ],
        dica: 'Nomes antigos também valem: “Cérebro” acha o Radar de pautas, “Impacto” acha Resultados e “Registro” acha Histórico.',
      },
      {
        id: 'recolher-o-menu',
        titulo: 'Recolher o menu para ganhar espaço',
        passos: [
          'No pé do menu, toque no botão “Recolher menu” (o ícone de painel).',
          'O menu fica só com os ícones; pare o mouse sobre um deles para ver o nome.',
          'Para abrir de novo, toque em “Expandir menu”, no mesmo lugar.',
        ],
        dica: 'O Palácio Virtual lembra a sua escolha neste navegador. No celular o menu não recolhe: ele abre e fecha pelo botão de menu.',
      },
      {
        id: 'usar-o-criar',
        titulo: 'Começar algo pelo botão “Criar”',
        passos: [
          'Toque em “Criar”, no alto à direita.',
          'Escolha “Registrar atividade”, “Nova publicação”, “Novo ofício” ou “Abrir chamado”.',
          '“Nova publicação” já cria o pacote e abre a tela dele; “Novo ofício” cria o rascunho do ofício e abre.',
        ],
        quem: 'Equipe do Palácio Virtual',
      },
      { id: 'avisos-por-email', ...ESCOLHER_OS_EMAILS },
    ],
    perguntas: [
      {
        // A reorganização do menu de 27/09/2026 (docs/NAVEGACAO.md §5). Os endereços não mudaram.
        id: 'onde-foi-parar',
        pergunta: 'O menu mudou. Onde foi parar cada área?',
        resposta: 'O menu agora segue os setores, e cada área aparece uma vez só. Chat e Calendário subiram para o topo, junto do Início e das Aprovações. Chamados, Pedidos de compra, Ofícios e E-mail do setor ficam em “Expediente”. A comunicação se divide em “Redação” (Radar de pautas, Pautas, Projetos, Publicações e Resultados), “Mídia” (Biblioteca, Envios da equipe e Acervo) e “Público” (Direct das redes, Newsletter e Imprensa). Financeiro, Patrimônio e Transparência ficam em “Gestão”. O que era parte de outra área virou aba dentro dela: o Histórico é uma aba de Resultados; Canais oficiais e Trilha pública, abas de Transparência; as Mensagens dos voluntários, um atalho em Voluntários; e os Advertoriais, uma aba do Marketing da escola. Os links antigos continuam abrindo, e a busca (Ctrl K) acha tudo pelo nome antigo.',
        termos: ['menu novo', 'sumiu', 'mudou de lugar', 'barra lateral', 'sidebar', 'histórico', 'canais oficiais', 'trilha pública', 'mensagens dos voluntários', 'advertoriais', 'institucional', 'relacionamento', 'análise'],
      },
      {
        id: 'area-nao-aparece',
        pergunta: 'Por que não vejo uma área que um colega vê?',
        resposta: 'O menu e a busca mostram só o que o seu papel permite abrir. Se você precisa de uma área que não aparece, peça a um administrador.',
        termos: ['sumiu', 'permissão', 'acesso', 'papel'],
      },
      {
        id: 'grupos-do-menu',
        pergunta: 'Como fecho um grupo do menu?',
        resposta: 'Toque no nome do grupo (por exemplo, “Redação”) para fechar ou abrir a lista. O grupo da tela em que você está fica sempre aberto, para você não perder onde está. O Palácio Virtual lembra neste navegador os grupos que você fechou.',
        termos: ['esconder', 'sidebar', 'barra lateral'],
      },
      {
        id: 'migalhas',
        pergunta: 'O que é o nome ao lado do ícone, no alto da tela?',
        resposta: 'É onde você está: a área (e, em telas largas, o grupo antes dela). Numa tela de dentro da área, o nome vira um link que volta para o começo dela.',
        termos: ['migalhas', 'caminho', 'breadcrumb', 'voltar'],
      },
      {
        id: 'numero-do-sino',
        pergunta: 'O que é o número no sino?',
        resposta: 'É quanto você ainda não leu. Uma notificação conta como lida quando você toca nela, quando abre a página de que ela fala ou quando usa “Marcar todas como lidas”. Todas ficam em “Ver todas”.',
        termos: ['notificações', 'avisos', 'não lidas', 'alertas'],
      },
      { id: 'sem-email-de-aviso', ...EMAIL_DE_AVISO_NAO_CHEGOU },
      { id: 'avisos-no-whatsapp', ...AVISOS_NO_WHATSAPP },
      { id: 'whatsapp-do-seu-jeito', ...WHATSAPP_DO_SEU_JEITO },
      { id: 'whatsapp-plano-e-confirmo', ...WHATSAPP_PLANO_E_CONFIRMO },
      { id: 'whatsapp-plano-no-palacio', ...WHATSAPP_PLANO_NO_PALACIO },
      { id: 'whatsapp-audio', ...WHATSAPP_AUDIO },
      { id: 'whatsapp-emergencia', ...WHATSAPP_EMERGENCIA },
      {
        id: 'nomes-antigos',
        pergunta: 'Os nomes das áreas mudaram. Os links antigos ainda funcionam?',
        resposta: 'Sim. Os endereços continuam os mesmos, e a busca aceita os nomes antigos, como “Cérebro”, “Impacto”, “Registro” e “Correio”.',
        termos: ['link antigo', 'favorito', 'nome antigo'],
      },
    ],
  },
  {
    id: 'pedir-ajuda',
    titulo: 'Ajuda e suporte',
    resumo: 'O painel “?”, os tours, a Central de ajuda, o glossário e o que fazer quando a dúvida continua.',
    tarefas: [
      {
        id: 'ajuda-da-tela',
        titulo: 'Ver a ajuda da tela em que você está',
        passos: [
          'Toque no “?”, no alto à direita (ou aperte a tecla ? fora de um campo de texto).',
          'Veja para que serve a tela e, nas abas, o passo a passo, as perguntas frequentes e as palavras que ela usa.',
          'Para outra dúvida, use a busca no alto do painel.',
          'Feche com o X ou com Esc.',
        ],
        dica: 'Numa tela que ainda não tem guia próprio, o painel mostra o que vale em todo o Palácio Virtual: conta e acesso, como se achar e como pedir ajuda.',
      },
      {
        id: 'fazer-um-tour',
        titulo: 'Fazer o tour de uma tela',
        passos: [
          'Abra a tela e toque no “?”.',
          'Toque em “Fazer o tour desta tela”.',
          'Avance com “Próximo” (ou a seta →) e volte com “Voltar” (ou ←).',
          'Feche quando quiser com o X ou com Esc; no último balão, “Concluir”.',
        ],
        dica: 'Na primeira visita a uma tela com tour, um cartão no canto da tela oferece o tour. “Agora não” não pergunta de novo naquela tela.',
      },
      {
        id: 'chamado-para-a-ti',
        titulo: 'Pedir ajuda à TI com um chamado',
        passos: [
          'Toque em “Criar” → “Abrir chamado”, ou no link “Computador, impressora ou internet? Chamado para a TI”, no pé do painel “?” (esse link já escolhe a TI).',
          'Se a equipe ainda não estiver escolhida, escolha “Tecnologia da Informação”.',
          'Em “Qual é o assunto?”, escolha o que mais combina.',
          'Preencha “Resumo” e “Descreva com detalhes”: o que tentou fazer, em que tela, e o que apareceu.',
          'Em “Quanto isso atrapalha?”, marque a opção do seu caso.',
          'Se ajudar, anexe um print da tela em “Anexar foto, print ou arquivo”.',
          'Toque em “Abrir chamado”. As respostas chegam no sino e ficam em “Chamados”.',
        ],
        quem: 'Equipe do Palácio Virtual',
      },
      {
        id: 'recomecar-os-tours',
        titulo: 'Ver de novo as boas-vindas e os tours',
        passos: [
          'Abra a Central de ajuda (menu da sua foto → “Ajuda”).',
          'Em “Mais ajuda”, toque em “Rever as boas-vindas” para ver só as boas-vindas de novo.',
          'Ou toque em “Recomeçar as boas-vindas e os tours”: as boas-vindas abrem na hora e cada tela volta a oferecer o tour dela.',
        ],
      },
    ],
    perguntas: [
      {
        id: 'onde-fica-a-central',
        pergunta: 'Onde encontro todas as respostas juntas?',
        resposta: 'Na Central de ajuda: no menu da sua foto, em “Ajuda”, no link “Central de ajuda” do pé do painel “?” ou pela busca (⌘K). Ela junta o passo a passo e as perguntas de todas as áreas que você pode abrir, com uma busca própria.',
        termos: ['faq', 'manual', 'tutorial', 'central de ajuda'],
      },
      {
        id: 'o-que-quer-dizer-uma-palavra',
        pergunta: 'Não sei o que uma palavra quer dizer. Onde vejo?',
        resposta: 'No glossário: no pé do painel “?”, em “Glossário”, ou na Central de ajuda, em “Mais ajuda”. Ele explica, em poucas frases, as palavras próprias do trabalho nas áreas que você abre. Na busca da ajuda e no ⌘K, escreva a palavra, ou “o que é” e a palavra.\n\nNo painel “?”, a aba “Palavras” mostra só as da área em que você está.',
        termos: ['glossário', 'significado', 'termo', 'vocabulário', 'dicionário', 'o que é', 'sigla'],
      },
      {
        id: 'desligar-a-tecla',
        pergunta: 'A ajuda abre quando aperto “?” sem querer. Dá para desligar?',
        resposta: 'Dá. Na Central de ajuda, em “Atalhos de teclado”, desmarque “Abrir a ajuda com a tecla ?”. O botão “?” no alto continua funcionando, e a escolha vale para a sua conta.',
        termos: ['atalho', 'tecla', 'teclado', 'ditado', 'interrogação'],
      },
      {
        id: 'rever-um-tour',
        pergunta: 'Fechei o tour sem querer. Dá para ver de novo?',
        resposta: 'Dá. Toque no “?” e em “Fazer o tour desta tela”, ou use “Fazer o tour” na página da área, na Central de ajuda.',
        termos: ['tour', 'rever', 'repetir'],
      },
      {
        id: 'clicar-durante-o-tour',
        pergunta: 'Por que não consigo clicar na tela durante o tour?',
        resposta: 'Enquanto o tour está aberto, a tela fica só para olhar: um clique fora do lugar mudaria de página no meio da explicação. Feche o tour com o X ou com Esc, e tudo volta a funcionar.',
        termos: ['tour travado', 'não clica', 'tela escura', 'sair do tour'],
      },
      {
        id: 'duvida-continua',
        pergunta: 'A ajuda não respondeu a minha dúvida. E agora?',
        resposta: 'Se é sobre o trabalho, pergunte à equipe no Chat. Se é um erro do Palácio (um botão que não responde, uma tela que não abre), abra o “?” e toque em “Achei um erro”, no fim do painel. Se é o computador, a impressora ou a internet, abra um chamado para a TI contando o que tentou fazer e o que apareceu.\n\nA equipe da escola não abre chamados: para ela, o caminho é o Chat (e o “Achei um erro”, para erro do Palácio).',
        termos: ['suporte', 'problema', 'erro', 'bug', 'ti'],
      },
    ],
  },
]
