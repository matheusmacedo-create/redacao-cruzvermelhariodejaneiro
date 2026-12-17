import type { GuiaDaArea } from '../tipos'

/**
 * A ajuda do Público e dos Resultados (no menu: Público e Redação) — quem fala com a Casa
 * e o que aconteceu depois de publicar: Newsletter (/newsletter), Imprensa e
 * contatos (/imprensa), Resultados (/impacto) e Histórico (/registro).
 *
 * Cada frase tem apoio no código: app/(app)/newsletter (page e central.tsx),
 * app/actions/newsletter.ts, lib/newsletter/** (inscrição, decisão, envio,
 * CSV, materiais), lib/site/caixa-de-material.ts (a caixa da lista do kit nas
 * matérias), as rotas app/newsletter/confirmar e app/api/newsletter/exportar e o
 * destino Newsletter em lib/publicacao/canais/newsletter.ts e
 * app/actions/pacotes.ts; app/(app)/imprensa, components/app/imprensa/**,
 * app/actions/imprensa.ts, lib/imprensa/** e as políticas de press_contacts;
 * app/(app)/impacto/page.tsx; app/(app)/registro/page.tsx e
 * components/app/registro/tabela.tsx. Permissões em lib/permissoes.ts
 * (newsletter.apagar, site.configurar, diagnosticos.executar,
 * imprensa.campanhas). Os alvos `newsletter.*`, `imprensa.*`, `resultados.*`
 * e `historico.*` são marcados com `data-ajuda` nessas telas. Mudou a tela ou
 * a regra, muda aqui no mesmo PR (docs/AJUDA.md).
 */

// ---------------------------------------------------------------- Newsletter

const NEWSLETTER: GuiaDaArea = {
  href: '/newsletter',
  paraQueServe: 'A Newsletter guarda a lista de quem pediu para receber as notícias da Cruz Vermelha do Rio de Janeiro: quem está na lista e quem saiu. É também onde se escreve e envia uma edição, em “Nova edição”, e onde se vê o que já saiu. A notícia que vai junto para o site e as redes continua saindo por “Publicações”, com a Newsletter como um dos destinos.',
  quemUsa: 'Toda a equipe do Palácio Virtual vê a lista, acrescenta endereços e escreve edições; enviar uma edição para a lista e exportar são para administradores e editores. Apagar alguém da lista, ver a situação do formulário do site, ligá-lo e ver o diagnóstico completo do envio são só para administradores.',
  naPratica: {
    titulo: 'Quem pediu recebe as notícias, sem spam',
    passos: [
      'Uma pessoa deixa o e-mail no formulário do site pedindo as notícias da filial.',
      'Ela entra na lista na hora e recebe uma mensagem de boas-vindas, com o link para sair.',
      'Para avisar a lista das novas turmas, a Carla toca em “Nova edição”, escreve, manda um teste para ela e envia.',
      'Na mesma tela ela acompanha quantas pessoas entraram no mês e as últimas edições.',
    ],
    resultado: 'A lista cresce só com quem quer receber, dentro da LGPD.',
  },
  tour: [
    {
      titulo: 'A Newsletter',
      texto: 'Aqui você escreve para quem pediu as notícias da filial e acompanha a lista. São três partes: “Edições”, “Inscritos” e “Configuração”.',
    },
    {
      alvo: 'newsletter.nova',
      titulo: 'Nova edição',
      texto: 'Toque aqui para escrever uma edição: o assunto, o texto, a prévia, um teste para o seu e-mail e o envio para a lista.',
      lado: 'bottom',
    },
    {
      alvo: 'newsletter.numeros',
      titulo: 'Os números',
      texto: '“Na lista” é quantas pessoas recebem as edições. “Novas este mês” mostra se a lista está crescendo. “Com WhatsApp” conta quem também deixou o número, e “Última edição” diz quando foi a última que saiu.',
      lado: 'bottom',
    },
    {
      alvo: 'newsletter.abas',
      titulo: 'As três partes',
      texto: '“Edições” mostra o que já saiu. “Inscritos” abre com as inscrições por dia, de onde elas vieram nos últimos 7 dias e as inscrições por mês, e tem a lista de pessoas, com o e-mail e, quando a pessoa deixou, o WhatsApp, o dia e a hora da inscrição e em que parte da sequência de boas-vindas ela está (quantos dos dez e-mails já ficaram para trás e quando sai o próximo; quem estava no meio da sequência antiga aparece como “Da sequência antiga”), além da busca, de “Acrescentar” e de “Exportar”. “Configuração” confere o formulário do site e o envio, e tem a “Sequência de boas-vindas”, os dez e-mails que saem sozinhos para quem se inscreve (menos para voluntários), com os dois pedidos de doação marcados, e o “WhatsApp da newsletter”, o número só dela; um ponto amarelo nela avisa que há algo a resolver.',
    },
    {
      alvo: 'newsletter.edicoes',
      titulo: 'Edições',
      texto: 'As últimas edições, com a data, para quantas pessoas foram e a situação: “Enviada”, “Agendada” ou “Falhou”. Quando falha, o motivo aparece em vermelho.',
    },
  ],
  tarefas: [
    {
      id: 'escrever-edicao',
      titulo: 'Escrever e enviar uma edição',
      exemplo: 'A Carla quer avisar a lista das novas turmas de dezembro: escreve o assunto e três parágrafos, manda um teste para ela mesma, confere no celular e envia.',
      passos: [
        'Na Newsletter, toque em “Nova edição”.',
        'Escreva o “Assunto” (até 90 letras; o principal no começo) e, se quiser, a “Chamada”.',
        'Escreva o “Texto”, com uma linha em branco entre os parágrafos.',
        'Para pôr um botão no fim, abra “Acrescentar um botão” e cole o endereço da página.',
        'No celular, toque em “Ver como fica”; no computador, a prévia fica ao lado. É a mensagem como vai chegar.',
        'Toque em “Enviar um teste para mim” e confira a mensagem no seu e-mail.',
        'Toque em “Enviar para … pessoas” e confirme em “Sim, enviar agora”.',
      ],
      dica: 'Enviar para a lista é para administradores e editores; os demais escrevem e veem a prévia. O rascunho fica guardado no aparelho em que foi escrito. E-mail enviado não se corrige: mande o teste antes. O mesmo assunto não sai duas vezes em 10 minutos.',
    },
    {
      id: 'enviar-edicao',
      titulo: 'Enviar a newsletter junto com a notícia do site',
      exemplo: 'No pacote “Campanha do agasalho: resultados”, o Bruno liga o destino “Newsletter”; a edição sai para os 1.240 inscritos junto com o site.',
      passos: [
        'Abra “Publicações” e o pacote da matéria (ou crie um).',
        'Toque em “Adicionar destino” e, em “Newsletter”, escolha “Edição”.',
        'Revise o texto da edição, que vem da notícia do pacote.',
        'Confira o “Assunto do e-mail” (até 90 caracteres; ele vem preenchido com o título), a “Chamada” e, se quiser, o “Texto do botão”.',
        'Confira a “Prévia do e-mail”: ela mostra a mensagem exatamente como vai sair.',
        'Toque em “Marcar como pronta”, depois em “Publicar prontos” (ou “Agendar prontos”, com horário marcado) e em “Confirmar”.',
        'Volte à Newsletter: a edição aparece em “Edições”.',
      ],
      dica: 'Use este caminho quando a notícia também vai para o site e as redes: a newsletter sai depois da página, já com o botão para a matéria e a foto de capa. Pacote em aprovação só publica depois da decisão. Para um aviso só para a lista, use “Nova edição”.',
    },
    {
      id: 'acrescentar-endereco',
      titulo: 'Acrescentar um endereço à mão',
      passos: [
        'Toque em “Inscritos” e, na caixa da lista, em “Acrescentar”.',
        'Digite o “e-mail” e, se quiser, o “nome (opcional)”.',
        'Marque a declaração de que a pessoa pediu para receber a newsletter. Sem ela, o botão não habilita.',
        'Toque em “Acrescentar”.',
        'Leia o recado no alto da tela. A pessoa entra na lista na hora e recebe a mensagem de boas-vindas.',
      ],
      dica: 'Um endereço por vez, de propósito: não há como colar uma lista. Quem saiu da lista só volta pelo formulário do site, pela própria mão. Se o cartão “Envio” mostra “Sem chave do Resend” (o envio de e-mail não está configurado), o endereço entra na lista do mesmo jeito, só sem a mensagem de boas-vindas.',
    },
    {
      id: 'procurar-na-lista',
      titulo: 'Procurar alguém na lista',
      passos: [
        'Digite no campo “Buscar por e-mail ou nome”.',
        'Em “Inscritos”, para ver só uma situação, toque em “Confirmados”, “Saíram” ou “Inválidos” (o número ao lado diz quantos são). “Todos” volta à lista inteira.',
        'Na linha, “Situação” mostra onde a pessoa está e “Origem” diz de onde ela veio.',
      ],
      dica: 'A tabela mostra as 500 inscrições mais recentes, e a busca procura só nelas. Para a lista inteira, use “Exportar”.',
    },
    {
      id: 'exportar-lista',
      titulo: 'Baixar a lista em planilha',
      passos: [
        'Toque em “Exportar”.',
        'O arquivo CSV baixa com e-mail, nome, situação, origem, as datas de inscrição, confirmação e saída, e o texto do consentimento aceito, com o IP de onde veio.',
        'Abra no Excel ou no Google Planilhas: o arquivo já vem com separador ponto e vírgula e com os acentos certos.',
      ],
      dica: 'O arquivo tem os dados pessoais de toda a lista, inclusive a prova do consentimento de cada pessoa. Guarde com o mesmo cuidado.',
    },
    {
      id: 'apagar-a-pedido',
      titulo: 'Apagar alguém da lista a pedido da pessoa',
      quem: 'Só administradores',
      passos: [
        'Procure a pessoa pelo campo de busca.',
        'Na linha dela, toque no ícone de lixeira.',
        'Toque em “Apagar mesmo” para confirmar, ou em “Não” para desistir.',
      ],
      dica: 'Apagar some com o registro de vez, como pede a LGPD quando a pessoa pede a eliminação dos dados. Se ela só quer parar de receber, basta o link “Sair da lista” de qualquer edição.',
    },
    {
      id: 'ligar-formulario',
      titulo: 'Ligar o formulário da página inicial do site',
      quem: 'Só administradores',
      passos: [
        'Abra a Newsletter, toque em “Configuração” e espere o cartão “Formulário do site” terminar de conferir (“Conferindo…”).',
        'Se aparecer “Não está ligado”, toque em “Ligar o formulário”.',
        'Leia o recado no alto da tela: ele diz se a página inicial do site já está com o formulário ligado.',
        'Para conferir de novo mais tarde, toque em “Ver situação”.',
      ],
      dica: 'Rodar de novo não duplica nada: se o formulário já estiver ligado, nada muda.',
    },
    {
      id: 'conferir-envio',
      titulo: 'Conferir se o envio de e-mail funciona',
      quem: 'Diagnóstico: só administradores',
      passos: [
        'Toque em “Configuração” e, no cartão “Envio”, veja o selo: “Configurado” ou “Sem chave do Resend”.',
        'Toque em “Conferir envio”.',
        'Leia o resultado: ele diz se o domínio de onde a newsletter sai está verificado, ou que não deu para consultar, e o que fazer em seguida.',
      ],
      dica: 'Para quem não é administrador, o botão responde que o diagnóstico completo é restrito a administradores.',
    },
    {
      id: 'whatsapp-da-newsletter',
      titulo: 'Ligar o WhatsApp da newsletter',
      quem: 'Administradores e editores',
      exemplo: 'A filial conectou na Kapso um número só para a newsletter e quer que quem escrever para ele receba a apresentação e consiga sair da lista respondendo SAIR.',
      passos: [
        'Em Configurações → Integrações, no cartão do WhatsApp, salve o Phone number ID do número no campo do número da newsletter.',
        'Abra a Newsletter, toque em “Configuração” e ache o cartão “WhatsApp da newsletter”.',
        'Confira o número e o nome que aparece para quem recebe. Tem de ser o da Cruz Vermelha Brasileira Rio de Janeiro; se for outro, um aviso amarelo pede a troca do nome antes.',
        'Toque em “Ligar o recebimento”. O selo passa a “Recebendo”.',
      ],
      dica: 'O número da newsletter é separado do número do Palácio, que é só da equipe, e do número da campanha. Por enquanto ele só responde a quem escreve. Para quem está na lista, mostra os botões “Continuar recebendo” e “Parar de receber”. Para quem não está, manda o convite com o texto da autorização e o botão “Quero receber”: o toque inscreve só com o número, e a pessoa aparece na lista com a origem “whatsapp”, sem e-mail. Quem toca em parar ou responde SAIR deixa de receber por lá (o e-mail continua, para quem tem). Os envios da newsletter pelo WhatsApp vêm depois.',
    },
  ],
  perguntas: [
    {
      id: 'situacoes',
      pergunta: 'O que quer dizer cada situação da lista?',
      resposta: '“Confirmado”: a pessoa está na lista, e só quem está assim recebe as edições (menos os voluntários, que por enquanto não recebem nada da newsletter). “Aguardando confirmação”: inscrição antiga, de quando era preciso clicar num convite; na linha dela, “Reenviar” manda o convite de novo.\n\n“Saiu da lista”: pediu para não receber mais. “Endereço inválido”: o endereço devolveu a mensagem.',
      termos: ['status', 'confirmado', 'pendente', 'descadastrado', 'inválido', 'aguardando'],
    },
    {
      id: 'por-que-confirmar',
      pergunta: 'A pessoa precisa confirmar o e-mail para entrar na lista?',
      resposta: 'Não. Quem deixa o e-mail no site e marca a autorização entra na lista na hora, e o texto que ela aceitou fica guardado. A primeira mensagem é a de boas-vindas (ou o material que ela pediu), e toda mensagem leva o link “Sair da lista”. Endereço que não existe sai sozinho: quando a mensagem volta, ele passa para “Inválidos”.',
      termos: ['dupla confirmação', 'double opt-in', 'consentimento', 'lgpd', 'convite', 'confirmar'],
    },
    {
      id: 'sequencia-de-boas-vindas',
      pergunta: 'O que a sequência de boas-vindas manda, e quando?',
      resposta: 'Dez e-mails, nas três semanas depois da inscrição, no máximo três por semana. Oito só dão: o engasgo (dia 2), o kit de emergência (dia 4), o emblema (dia 7), a queimadura (dia 9), o plano familiar (dia 14), a história de 1908 (dia 16), como saber se é mesmo a Cruz Vermelha (dia 18) e os sete princípios (dia 21). Dois pedem uma doação: R$ 5 pelo PIX (dia 11) e as respostas de quem vai doar pela primeira vez (dia 23). A mensagem é a mesma para todos.\n\nA boas-vindas, que sai na hora da inscrição, já traz os números de emergência e o WhatsApp da newsletter para salvar. Em “Configuração”, cada e-mail da sequência tem o link “Ver a mensagem”.\n\nQuem estava no meio da sequência antiga (a de quatro mensagens, até 16/12/2026) continua nesta sem receber de novo o que já leu, no mesmo ritmo.',
      termos: ['sequência', 'boas-vindas', 'e-mails automáticos', 'pedido de doação', 'quantos e-mails', 'quando sai'],
    },
    {
      id: 'voluntario-fora-da-sequencia',
      pergunta: 'Por que um voluntário não recebe a newsletter?',
      resposta: 'Desde 16/12/2026, voluntário não recebe nada da newsletter: nem a mensagem de boas-vindas, nem a sequência, nem as edições. O voluntariado vai ter mensagens próprias. Conta como voluntário quem se inscreveu pelo cadastro de voluntário do site e quem está em “Voluntários” com o mesmo e-mail ou o mesmo celular. A inscrição continua na lista, e o material pedido numa matéria ainda chega.\n\nNa lista, quem já tinha recebido parte da sequência aparece como “Recebeu 2 de 10”, por exemplo, e para ali; quem não tinha recebido nada aparece “Fora da sequência”. Em “Nova edição”, a contagem de quem recebe já vem sem os voluntários.',
      termos: ['voluntário', 'voluntariado', 'sequência', 'fora da sequência', 'parada', 'edição', 'boas-vindas', 'não recebe'],
    },
    {
      id: 'lista-nao-cresce',
      pergunta: 'Ninguém novo entra na lista. O que conferir?',
      resposta: 'Veja o cartão “Formulário do site”, em “Configuração” (só administradores veem a situação). “Não está ligado” quer dizer que a conferência não achou, na página inicial do site, o formulário mandando as inscrições para cá: quem se inscreve lá pode estar tendo o endereço descartado sem saber. Um administrador resolve com “Ligar o formulário”.\n\n“Sem resposta agora” quer dizer que a conferência não respondeu naquele momento; toque em “Ver situação” daqui a pouco.',
      termos: ['formulário', 'home', 'site', 'inscrições pararam', 'Não está ligado'],
    },
    {
      id: 'origem-materia',
      pergunta: 'De onde vêm as pessoas com origem “Materia”?',
      resposta: 'Das caixas de e-mail que ficam no fim das matérias do site. São duas, e cada matéria tem uma só.\n\nA caixa “Receba as notícias da Cruz Vermelha do Rio no seu e-mail” está em quase todas as matérias: a pessoa deixa o e-mail, marca a autorização e recebe a mensagem de confirmação, como na página inicial.\n\nA caixa “Receba a lista do kit de emergência no seu e-mail” está em algumas matérias de emergência e Defesa Civil. Nas matérias de primeiros socorros em casa, a caixa é “Receba a lista do kit de primeiros socorros no seu e-mail”, que entrega o guia do kit de primeiros socorros; a mesma lista também é pedida na página do kit de primeiros socorros, no site. Nas duas, a pessoa recebe uma mensagem com o botão “Baixar a lista em PDF”. O toque nesse botão baixa a lista e confirma a inscrição. Até lá ela fica “Aguardando confirmação”, como qualquer outra.\n\nQuem já está confirmado também recebe a lista, no máximo uma vez por dia, mas não muda na tabela: continua com a origem de antes e não aparece como inscrição nova. Quem pede de novo no mesmo dia (ou confirmou a inscrição há menos de um dia) não recebe outra mensagem: o caminho é o link do guia do kit de emergência, que a caixa mostra depois do pedido e onde a lista também está.\n\nO Manual de Identidade Institucional da Cruz Vermelha Brasileira segue o mesmo caminho e também entra como “Materia”, embora não venha de matéria: na página do manual, no site, a pessoa deixa o e-mail para baixar o PDF e recebe uma mensagem com o botão “Baixar o manual em PDF”, que confirma a inscrição.\n\nDesde 11/11/2026, mais dois materiais seguem esse caminho, nas páginas para instituições do site: o kit Lei Lucas para escolas (em “Lei Lucas para escolas”) e o roteiro do plano de contingência (em “Plano de contingência”). Quem pede costuma ser de escola, empresa ou órgão público: vale olhar esses e-mails com atenção.\n\nTambém desde 11/11/2026, quatro guias novos têm caixa própria nas matérias e formulário na página deles, no site: o cartaz “Quando ligar 192” (matérias de AVC, infarto, engasgo e desmaio), o guia “Verão seguro no Rio” (calor, insolação, afogamento e praia), a ficha do plano familiar de emergência (plano da família, alertas da Defesa Civil e estágios da cidade) e a lista da mochila de emergência (sirene e deslizamento). O botão da mensagem muda com o material: “Baixar o cartaz em PDF”, “Baixar o guia em PDF”, “Baixar a ficha em PDF”.\n\nEm 12/11/2026 entraram mais quatro: o guia do cuidador de idosos (matérias de cuidado com idosos), o cartaz “Acidentes em casa” (picadas e choque elétrico), o cartaz “A Cruz Vermelha em uma página” (história, Movimento, direito humanitário e emblemas) e o checklist contra a dengue. O kit Lei Lucas para escolas, que só era pedido na página dele, passou a ter caixa em três matérias de Lei Lucas. Com isso, 58 matérias têm caixa de material.\n\nNa terceira leva, também de 12/11/2026, entraram o guia do bombeiro civil (matérias de bombeiro civil, brigada e Lei Kiss), o guia dos cursos (matérias de curso que não são anúncio) e o cartaz “Onde buscar ajuda” (Setembro Amarelo, CAPS, DEAM Digital e Alcoólicos Anônimos): 76 matérias na lista. Outros cinco guias são pedidos só na página de cada um, no site, e também entram como “Materia”: RCP e manobra de Heimlich, intoxicação alimentar, febre em criança, pressão alta e pressão baixa, e queimaduras.',
      termos: ['lei lucas', 'plano de contingência', 'roteiro', 'escolas', 'kit de emergência', 'kit de primeiros socorros', 'lista do kit', 'pdf', 'origem', 'matéria', 'materia', 'caixa', 'isca', 'baixar a lista', 'manual de identidade', 'manual da marca', 'quando ligar 192', 'cartaz', 'verão seguro', 'plano familiar', 'ficha', 'mochila de emergência', 'cuidador de idosos', 'acidentes em casa', 'dengue', 'checklist', 'cartaz da cruz vermelha', 'bombeiro civil', 'guia dos cursos', 'onde buscar ajuda', 'rcp', 'heimlich', 'intoxicação alimentar', 'febre', 'pressão alta', 'queimaduras'],
    },
    {
      id: 'chave-so-de-envio',
      pergunta: 'O “Conferir envio” diz que a chave é “só de envio”. É problema?',
      resposta: 'Não. É o tipo de chave mais seguro para ficar no servidor: com ela o Palácio envia e-mail, e mais nada.\n\nSó que esse tipo não deixa o Palácio consultar se o domínio de onde as mensagens saem está verificado. Por isso o resultado diz que não consegue consultar, e não que há algo errado. Não precisa trocar a chave.\n\nSe o envio for recusado um dia, a administração recebe um alerta no sino e no WhatsApp. Para ver a situação do domínio, abra o painel do Resend, em “Domains”.',
      termos: ['chave', 'resend', 'só de envio', 'domínio', 'verificado', 'não está verificado', 'conferir envio', 'diagnóstico'],
    },
    {
      id: 'restrito-a-administrador',
      pergunta: 'Por que o formulário do site aparece como “Restrito a administrador”?',
      resposta: 'A conferência do formulário da página inicial do site é visível só para administradores. Para quem tem outro papel, o cartão mostra esse selo em vez de “Ligado” ou “Não está ligado”, e o mesmo vale para o diagnóstico de “Conferir envio”.',
      termos: ['restrito', 'não consigo ver', 'permissão'],
    },
    {
      id: 'nao-consigo-acrescentar',
      pergunta: 'Por que não consigo acrescentar um endereço?',
      resposta: 'O botão “Acrescentar” só habilita com a declaração de consentimento marcada. Se ele reclamar, veja a mensagem: “Este endereço já está na lista” ou “Este endereço pediu para sair da lista”. Quem saiu só volta pelo formulário do site, pela própria mão.',
      termos: ['Este endereço já está na lista.', 'Este endereço pediu para sair da lista.', 'Endereço de e-mail inválido.', 'botão desabilitado'],
    },
    {
      id: 'apagar-ou-sair',
      pergunta: 'Qual a diferença entre apagar alguém e “Saiu da lista”?',
      resposta: '“Saiu da lista” é quem pediu para parar de receber: o endereço continua guardado, e a equipe não consegue inscrevê-lo de novo. Apagar (só administradores) some com o registro de vez, para atender a um pedido de eliminação dos dados; se a pessoa se inscrever depois, entra como nova.\n\nApagar não tem volta.',
      termos: ['descadastrar', 'excluir', 'remover', 'lgpd', 'eliminação', 'desfazer'],
    },
    {
      id: 'quem-recebe',
      pergunta: 'Quem recebe uma edição?',
      resposta: 'Só quem está “Confirmado”. Se não há ninguém na lista, a edição falha em vez de sair para ninguém. Com mais de 1.000 pessoas confirmadas, nada é enviado: o envio de uma vez só não aguenta esse tamanho, e meia remessa seria pior.',
      termos: ['destinatários', 'para quem vai', 'Não há nenhum inscrito confirmado para receber esta edição.', 'limite'],
    },
    {
      id: 'situacao-da-edicao',
      pergunta: 'O que significam “Enviada”, “Agendada” e “Falhou” em “Edições”?',
      resposta: '“Enviada”: a edição saiu, e a linha mostra para quantas pessoas. “Agendada”: a remessa foi entregue ao serviço de envio para sair no horário do pacote, e a linha continua assim mesmo depois desse horário. “Falhou”: não saiu, ou saiu só em parte; o motivo aparece em vermelho, e dá para reprocessar no pacote, em “Publicações”.\n\nEdição ainda em preparo no pacote também aparece, com a situação de lá (como “gerada” ou “pronta”); a lista mostra as 20 mais recentes.',
      termos: ['edição', 'status', 'agendada', 'falhou', 'enviada', 'gerada', 'pronta'],
    },
    {
      id: 'reprocessar-edicao',
      pergunta: 'Reprocessar uma edição que falhou manda de novo para todo mundo?',
      resposta: 'Sim. “Reprocessar”, no pacote, envia a edição outra vez para toda a lista confirmada. Se o motivo em vermelho termina com “Saíram … antes da falha”, parte da lista já recebeu e vai receber de novo; leve isso em conta antes de reprocessar.',
      termos: ['reprocessar', 'reenviar edição', 'duplicado', 'saíram antes da falha', 'tentar de novo'],
    },
    {
      id: 'nao-vejo-todos',
      pergunta: 'Por que não vejo todo mundo na tabela?',
      resposta: 'A tabela carrega as 500 inscrições mais recentes, e os filtros e a busca valem sobre elas. Os números do alto contam a lista inteira. Para ver todas as pessoas, use “Exportar”.',
      termos: ['500', 'faltando', 'sumiu', 'lista incompleta'],
    },
    {
      id: 'grafico-inscricoes',
      pergunta: 'O que conta o gráfico “Inscrições por mês”?',
      resposta: 'Quantas inscrições entraram em cada um dos últimos seis meses, pela data da inscrição, em qualquer situação: inclui quem já saiu. O gráfico só aparece quando há ao menos uma inscrição, em qualquer situação.',
      termos: ['crescimento', 'gráfico', 'mês'],
    },
    {
      id: 'origem',
      pergunta: 'O que quer dizer a coluna “Origem”?',
      resposta: 'De onde a pessoa se inscreveu:\n\n• “Home”: pelo formulário da página inicial do site.\n• “Materia”: pela caixa do fim de uma matéria ou de um guia, muitas vezes pedindo um material, como a lista do kit de emergência.\n• “Voluntariado”: no cadastro de voluntário do site, marcando a caixa da newsletter ou aceitando o convite que aparece no fim do cadastro.\n• “Popup”: pela janela de convite que aparece nas páginas do site.\n• “Manual”: alguém da equipe acrescentou com “Acrescentar”; nesse caso fica registrado quem acrescentou e que declarou ter o consentimento da pessoa.\n\nEm todas, menos a manual, a própria pessoa marcou a autorização, e o texto que ela aceitou fica guardado.',
      termos: ['origem', 'home', 'manual', 'de onde veio', 'voluntariado', 'voluntário', 'popup', 'pop-up', 'janela', 'matéria'],
    },
    {
      id: 'de-onde-vieram',
      pergunta: 'O que mostra o quadro “De onde vieram”?',
      resposta: 'As inscrições de cada um dos últimos 7 dias, pelo horário de Brasília, em três números: “Inscrições” é o total do dia; “Aceitaram a medição” é quem tinha aceitado a medição no aviso de cookies do site na hora de se inscrever; “Do anúncio do Google” é quem, entre essas, chegou ao site por um anúncio do Google.\n\nO site só registra de onde a pessoa veio quando ela aceitou a medição. Um traço no lugar do número quer dizer que nenhuma inscrição daquele dia informa a origem. O quadro só aparece depois que chega a primeira inscrição com essa informação.',
      termos: ['de onde vieram', 'anúncio', 'google', 'medição', 'origem da visita', 'campanha'],
    },
    {
      id: 'google-ads-diferente',
      pergunta: 'Por que o Google Ads mostra menos cadastros do que a Newsletter?',
      resposta: 'Porque o Google Ads só conta quem chegou por um anúncio e aceitou a medição no aviso de cookies. A Newsletter conta todo mundo: quem achou o site pela busca do Google, por outro site, pelas redes ou por um e-mail.\n\nPara comparar, use a coluna “Do anúncio do Google” do quadro “De onde vieram”. Ainda pode haver uma pequena diferença: o Google Ads conta no dia do clique no anúncio, pelo horário de Noronha (uma hora à frente de Brasília), demora algumas horas para mostrar o cadastro e conta também quem clicou num anúncio dias antes e voltou ao site por outro caminho.',
      termos: ['google ads', 'conversão', 'conversões', 'não bate', 'diferente', 'anúncio', 'cadastro no site'],
    },
  ],
  relacionadas: ['/redes', '/imprensa', '/registro'],
}

// ---------------------------------------------------------------- Imprensa e contatos

const IMPRENSA: GuiaDaArea = {
  href: '/imprensa',
  paraQueServe: 'O banco de contatos da filial: jornalistas e outros contatos relevantes, com o veículo, as editorias que cada um cobre e a situação do e-mail. As abas “Veículos” e “Listas” ajudam a enviar só a quem cobre o assunto. Daqui saem campanhas por e-mail, na hora ou agendadas, e a tela mostra quem abriu, clicou, saiu da lista ou devolveu. Com a Hunter.io ligada, dá para achar e verificar e-mails.',
  quemUsa: 'Toda a equipe vê o banco, cadastra, edita e importa contatos, cadastra e edita veículos, cria e edita listas, usa a Hunter.io (quando ligada) e vê todas as campanhas. Criar e enviar campanhas é para administradores e editores, assim como juntar e apagar veículos. Remover um contato: administradores e quem o cadastrou. Apagar uma lista: quem a criou, administradores e editores.',
  naPratica: {
    titulo: 'O release da campanha chega aos jornalistas certos',
    passos: [
      'A Carla importa a planilha com 80 contatos de imprensa do Rio; as colunas de editoria e de cidade entram junto.',
      'Na aba “Veículos”, ela diz o que é cada veículo novo: TV, rádio, jornal ou site.',
      'Em “Contatos”, filtra a editoria “Saúde” e salva o filtro como a lista “Saúde no Rio”.',
      'Ela monta a campanha “Release: campanha do agasalho”, manda um teste para o próprio e-mail e agenda para a manhã seguinte, para essa lista.',
      'Dois dias depois, vê quem abriu e manda um lembrete só para quem não abriu.',
    ],
    resultado: 'O release vai para quem importa, e você sabe quem leu.',
  },
  tour: [
    {
      titulo: 'Imprensa e contatos',
      texto: 'O banco de contatos da filial, o cadastro dos veículos e as listas para enviar só a quem cobre o assunto. Daqui saem campanhas por e-mail, e a tela mostra quem abriu e quem clicou.',
    },
    {
      alvo: 'imprensa.abas',
      titulo: 'Quatro abas',
      texto: '“Contatos” é o banco de pessoas. “Veículos” diz o que cada veículo é e onde circula. “Listas” guarda seleções prontas. “Campanhas” mostra o que saiu e as taxas, para toda a equipe.',
      lado: 'bottom',
    },
    {
      alvo: 'imprensa.barra',
      titulo: 'Busca e filtros',
      texto: 'Busque por nome, veículo ou e-mail. “Filtros” abre as escolhas: lista, editoria, praça, tipo de veículo, situação do e-mail e leitura. Com editoria, praça ou tipo escolhidos, “Salvar filtro como lista” guarda a seleção.',
    },
    {
      alvo: 'imprensa.novo-contato',
      titulo: 'Como um contato entra',
      texto: '“Novo contato” cadastra à mão. “Importar planilha” traz um CSV e, com a Hunter.io ligada, “Buscar por domínio” e “Encontrar e-mail” acham contatos pelo site do veículo. No celular, esses ficam em “Mais opções”.',
    },
    {
      alvo: 'imprensa.tabela',
      titulo: 'Abra a ficha, marque e aja',
      texto: 'Toque no nome para abrir a ficha do contato. Marque as caixas para enviar uma campanha (administradores e editores), pôr numa lista ou remover.',
      seAusente: 'pular',
    },
    {
      alvo: 'imprensa.veiculos',
      titulo: 'O cadastro de veículos',
      texto: 'Na aba “Veículos”, cada veículo tem tipo, praça e relevância. Ele entra sozinho quando um contato chega com um nome novo, e fica “A classificar” até alguém dizer o que ele é.',
      seAusente: 'pular',
    },
    {
      alvo: 'imprensa.listas',
      titulo: 'Listas salvas',
      texto: 'Na aba “Listas”, “Nova lista” cria uma lista por filtro (entra quem atende a ele, inclusive quem for cadastrado depois) ou fixa (só quem você puser). As de plantão aparecem primeiro.',
      seAusente: 'pular',
    },
    {
      alvo: 'imprensa.fila',
      titulo: 'Na fila de envio',
      texto: 'Na aba “Campanhas”, este quadro mostra o que ainda vai sair: a campanha em envio, com o andamento, e as agendadas, com a hora e o botão “Cancelar agendamento”.',
      seAusente: 'pular',
    },
  ],
  telas: [
    {
      caminho: '/imprensa/contatos/[id]',
      rotulo: 'Ficha do contato',
      tour: [
        {
          titulo: 'A ficha do contato',
          texto: 'Tudo sobre uma pessoa numa tela: como falar com ela, o que cobre, as listas em que está, o que já recebeu e de onde veio o dado.',
        },
        {
          alvo: 'imprensa.ficha',
          titulo: 'Fale pelo canal certo',
          texto: '“E-mail”, “WhatsApp” e “Ligar” abrem a conversa pelo seu aparelho. O botão colorido, com “prefere este”, é o canal que a pessoa prefere. Embaixo ficam os dados e o botão “Editar”.',
        },
        {
          alvo: 'imprensa.historico',
          titulo: 'O que já recebeu',
          texto: 'As últimas campanhas enviadas a este contato e o que aconteceu com cada uma: entregue, abriu, clicou, devolveu. A abertura é uma estimativa.',
        },
      ],
    },
  ],
  tarefas: [
    {
      id: 'cadastrar-contato',
      titulo: 'Cadastrar um contato à mão',
      passos: [
        'Na aba “Contatos”, toque em “Novo contato”.',
        'Preencha “Nome”, “Veículo ou organização”, “Cargo”, “E-mail” e “Telefone”. Basta o nome ou o e-mail; o resto pode ficar em branco.',
        'Em “Editorias que cobre”, toque em todas as que valem. Se faltar alguma, escreva em “Outra editoria” e toque em “Adicionar”.',
        'Em “Praça”, escolha onde a pessoa cobre. Em “A do veículo”, vale a praça do veículo.',
        'Se quiser, abra “Mais campos”: tipo de contato, como prefere ser procurado, etiquetas e de onde veio o contato.',
        'Toque em “Salvar”.',
      ],
      dica: 'Cada e-mail só pode estar uma vez no banco. Se já existir, a tela avisa “Já existe um contato com este e-mail neste espaço.” Veículo com nome novo entra sozinho na aba “Veículos”, a classificar.',
    },
    {
      id: 'editar-contato',
      titulo: 'Corrigir os dados de um contato',
      passos: [
        'Ache o contato pela busca ou pelos filtros.',
        'Toque no nome para abrir a ficha e toque em “Editar”. No computador, o lápis da coluna “Ações” abre o mesmo formulário.',
        'Corrija o que precisar em “Editar contato”.',
        'Toque em “Salvar”.',
      ],
      dica: 'Trocou o e-mail? A situação ao lado continua a do endereço antigo: verifique de novo com “Verificar e-mail”, na ficha, com a Hunter.io ligada. Editar não tira ninguém de “Saiu da lista”.',
    },
    {
      id: 'importar-planilha',
      titulo: 'Importar uma planilha de contatos',
      passos: [
        'Salve a planilha como CSV (no Excel ou no Google Planilhas: Arquivo → Salvar como / Fazer download → CSV).',
        'Toque em “Importar planilha” (no celular, dentro de “Mais opções”) e escolha o arquivo em “Arquivo .csv”.',
        'Confira o que foi entendido: quantos e-mails, quais colunas viraram e-mail, nome, veículo, cargo, telefone, editoria, praça e tipo de veículo, e as primeiras linhas.',
        'Em “Que tipo de contato é esta planilha”, diga se são jornalistas, parceiros ou outro tipo. Em “De onde veio esta planilha”, escolha a origem: sem ela, o botão de importar não habilita.',
        'Se quiser, preencha “Etiqueta desta importação”: ela marca todos os contatos da planilha, para achá-los depois no filtro “Etiqueta”.',
        'Toque em “Importar” (o botão mostra quantos e-mails) e espere o resultado.',
      ],
      dica: 'Até 20.000 e-mails por arquivo; acima disso, divida. E-mail repetido não duplica: quem já existe ganha a etiqueta nova e só tem preenchidos os campos que estavam vazios, e quem saiu da lista continua fora. Os veículos novos entram na aba “Veículos”; sem coluna de tipo na planilha, ficam “A classificar”. Antes do primeiro envio para uma lista de origem incerta (comprada ou copiada da internet), vale verificar os e-mails.',
    },
    {
      id: 'buscar-por-dominio',
      titulo: 'Achar contatos de um veículo pelo domínio',
      quem: 'Com a Hunter.io ligada',
      passos: [
        'Toque em “Buscar por domínio”.',
        'Em “Domínio do veículo”, digite o endereço do site (por exemplo, oglobo.globo.com) e toque em “Buscar”.',
        'Confira quem vai entrar: quem ainda não está no banco já vem marcado; quem já está aparece como “já cadastrado” e não pode ser marcado.',
        'Confira o campo “Nome do veículo, para salvar junto com os contatos”.',
        'Toque em “Adicionar … selecionado(s)”.',
      ],
      dica: 'Cada busca traz até 20 e-mails e gasta uma consulta do plano da Hunter.io. Quando restam poucas buscas no mês, a tela avisa quantas sobram.',
    },
    {
      id: 'encontrar-email',
      titulo: 'Descobrir o e-mail de uma pessoa',
      quem: 'Com a Hunter.io ligada',
      passos: [
        'Toque em “Encontrar e-mail”.',
        'Preencha “Nome”, “Sobrenome” e “Domínio do veículo”. Veículo, cargo, telefone e notas são opcionais.',
        'Toque em “Encontrar e cadastrar”.',
        'Se a Hunter.io achar, o contato já entra no banco, com a situação do e-mail e a confiança ao lado. Se não vier “Válido”, confira o endereço antes de usar para algo importante.',
        'Se ela não achar, a tela diz isso em vermelho e nada é cadastrado; se você souber o e-mail por outra via, use “Novo contato”.',
      ],
      dica: 'A consulta gasta crédito do plano da Hunter.io mesmo quando não acha o e-mail.',
    },
    {
      id: 'verificar-email',
      titulo: 'Verificar se um e-mail existe',
      quem: 'Com a Hunter.io ligada',
      passos: [
        'Abra a ficha do contato e toque em “Verificar e-mail”. No computador, o ícone de escudo da coluna “Ações” (“Verificar e-mail com a Hunter.io”) faz o mesmo.',
        'Espere o ícone parar de girar. Se algo der errado, o motivo aparece em vermelho.',
        'Veja a nova situação ao lado do e-mail: “Válido”, “Arriscado” ou “Inválido”, com a confiança em porcentagem.',
      ],
      dica: 'Cada verificação gasta crédito do plano da Hunter.io. E-mail “Inválido” fica de fora de todas as campanhas.',
    },
    {
      id: 'achar-quem-cobre',
      titulo: 'Achar quem cobre um assunto e guardar como lista',
      exemplo: 'Quem cobre saúde nas rádios da Baixada? A lista “Saúde na Baixada” fica pronta para o próximo release.',
      passos: [
        'Na aba “Contatos”, toque em “Filtros”.',
        'Escolha a “Editoria” (por exemplo, “Saúde”), a “Praça” e o “Tipo de veículo”.',
        'A tela mostra só quem atende a tudo o que foi escolhido. Cada filtro ligado aparece ao lado da contagem; toque nele para tirar.',
        'Para usar a mesma seleção de novo, toque em “Salvar filtro como lista”.',
        'Dê o “Nome da lista”, confira a linha que diz quantos contatos atendem ao filtro hoje e toque em “Salvar”.',
      ],
      dica: 'A lista por filtro recebe sozinha quem for cadastrado depois e atender ao filtro. Também dá para criá-la pela aba “Listas”, em “Nova lista”: dentro de um grupo do filtro, basta atender a uma das escolhas; entre grupos, precisa atender a todos. Os filtros de editoria, praça e etiqueta só mostram o que já está em uso no banco.',
    },
    {
      id: 'criar-lista-fixa',
      titulo: 'Montar uma lista fixa, pessoa por pessoa',
      exemplo: 'Os convidados de uma coletiva.',
      passos: [
        'Na aba “Contatos”, marque as caixas de quem vai para a lista.',
        'Toque em “Pôr numa lista”.',
        'Em “Lista”, escolha uma lista fixa que já existe, ou “Criar uma lista nova…” e dê o nome.',
        'Toque em “Pôr … contatos”.',
      ],
      dica: 'Para tirar alguém: em “Filtros”, escolha a lista em “Lista”, marque a pessoa e toque em “Tirar da lista”. Ela sai da lista e continua no banco. O tipo da lista (fixa ou por filtro) se escolhe ao criar e não muda depois.',
    },
    {
      id: 'enviar-campanha',
      titulo: 'Enviar uma campanha',
      exemplo: 'A campanha “Release: campanha do agasalho 2026” vai para 62 contatos válidos; os 18 com e-mail inválido ficam de fora sozinhos.',
      quem: 'Administradores e editores',
      passos: [
        'Na aba “Campanhas”, toque em “Nova campanha”. (Ou, na aba “Listas”, toque em “Enviar campanha” no cartão da lista; ou, em “Contatos”, marque as pessoas e toque em “Enviar campanha”.)',
        'Em “Destinatários”, escolha a “Lista”. Para afinar, use “Leitura”, como “Engajados (abriram o último envio)”. A linha de baixo diz quantas pessoas vão receber.',
        'Escreva o “Assunto” e a “Mensagem”. {nome} vira o primeiro nome de cada contato; linha em branco separa parágrafos.',
        'Para medir cliques, preencha “Link” e “Texto do link”.',
        'Para ver como chega, toque em “Enviar teste para mim”: a mensagem vai só para o e-mail da sua conta, com “[Teste]” no começo do assunto.',
        'Em “Quando enviar”, deixe “Agora”.',
        'Toque em “Enviar para …” e confirme. O botão só habilita com assunto, mensagem e ao menos uma pessoa que pode receber.',
      ],
      dica: 'Até 300 contatos, a tela espera o envio terminar e mostra o resultado. Acima disso, a campanha aparece em “Na fila de envio”, na aba “Campanhas”, com o andamento. Quer revisar com calma? “Salvar rascunho” guarda a campanha em “Campanhas” → “Rascunhos”. Depois de enviada, não dá para desfazer. O teste não conta como envio, e o “Sair da lista” dele não tira ninguém da lista. Um aviso amarelo em “Destinatários” é só um lembrete: o envio continua liberado.',
    },
    {
      id: 'agendar-campanha',
      titulo: 'Agendar uma campanha',
      exemplo: 'A Carla escreve o release à tarde e agenda para as 9h do dia seguinte.',
      quem: 'Administradores e editores',
      passos: [
        'Monte a campanha como sempre: destinatários, “Assunto” e “Mensagem”.',
        'Em “Quando enviar”, toque em “Agendar”.',
        'Em “Dia e hora”, escolha quando ela sai. O horário é o de Brasília.',
        'Toque em “Agendar para …” e confira a data na pergunta de confirmação.',
        'Na aba “Campanhas”, a campanha fica em “Na fila de envio” até a hora marcada.',
      ],
      dica: 'O agendamento vai até 90 dias à frente. Quem sair da lista ou tiver o e-mail devolvido até a hora marcada fica de fora sozinho. Para desistir, toque em “Cancelar agendamento”, em “Na fila de envio”: a campanha volta para “Rascunhos”, com o texto como estava. Só dá para cancelar enquanto ela espera.',
    },
    {
      id: 'continuar-rascunho',
      titulo: 'Continuar um rascunho de campanha',
      quem: 'Administradores e editores',
      passos: [
        'Na aba “Campanhas”, toque em “Rascunhos”.',
        'Toque no assunto do rascunho (ou no ícone “Editar e enviar”, no fim da linha).',
        'Em “Destinatários”, escolha de novo a lista: o rascunho guarda o texto, não quem vai receber.',
        'Ajuste o texto e toque em “Enviar para …”, ou em “Salvar rascunho” para continuar depois.',
      ],
      dica: 'Para descartar, use a lixeira (“Apagar rascunho”) na linha dele. Rascunho enviado some de “Rascunhos” e passa a ser a própria campanha.',
    },
    {
      id: 'follow-up',
      titulo: 'Mandar um follow-up para quem não abriu',
      exemplo: 'Dois dias depois, 25 abriram; a Carla manda um lembrete curto só para os 37 que não abriram.',
      quem: 'Administradores e editores',
      passos: [
        'Na aba “Campanhas”, ache a campanha na lista.',
        'Na coluna “Follow-up”, toque em “Criar”.',
        'A nova campanha abre com o mesmo texto e só com quem recebeu e não abriu. Ajuste o assunto e a mensagem.',
        'Toque em “Enviar para …” e confirme.',
      ],
      dica: 'O “Criar” só aparece quando alguém que recebeu ainda não abriu. Quem saiu da lista ou tem e-mail “Inválido” fica de fora do follow-up também.',
    },
    {
      id: 'ver-quem-abriu',
      titulo: 'Ver quem abriu e clicou numa campanha',
      passos: [
        'Na aba “Campanhas”, toque no assunto da campanha (ou na seta do fim da linha).',
        'Em “Mensagem”, releia o que saiu.',
        'Em “Destinatários”, veja cada pessoa com “abriu”, “clicou”, “não abriu”, “devolveu” (o endereço recusou a mensagem), “denunciou spam”, “ficou de fora” (não podia receber na hora do envio), “falhou” ou “saiu”. Enquanto a campanha espera ou está saindo, aparecem “na fila” e “enviando”.',
      ],
      dica: 'O seletor de período no alto muda as taxas do painel (“Taxa de abertura”, “Taxa de cliques” e as outras), não a lista de campanhas.',
    },
    {
      id: 'tirar-quem-nao-le',
      titulo: 'Tirar do banco quem não lê',
      quem: 'Administradores e quem cadastrou o contato',
      passos: [
        'Na aba “Contatos”, toque em “Filtros” e, em “Leitura”, escolha “Não leem (3+ envios sem abrir)”.',
        'Marque todos: a caixa do cabeçalho da tabela ou, no celular, a caixa “Marcar os …”.',
        'Toque em “Remover” e confirme.',
      ],
      dica: 'Remover não tem volta, e cada remoção leva no máximo 1.000 contatos. Para só deixar essas pessoas fora de um envio, escolha “Todos, menos quem não lê” em “Leitura”, na campanha.',
    },
    {
      id: 'baixar-contatos',
      titulo: 'Baixar os contatos em planilha',
      passos: [
        'Na aba “Contatos”, use a busca e os filtros para chegar ao grupo que você quer.',
        'Toque em “Baixar CSV” (no celular, dentro de “Mais opções”).',
        'Abra o arquivo no Excel ou no Google Planilhas: ele traz nome, veículo e tipo de veículo, cargo, e-mail, situação, confiança, telefone, WhatsApp, canal preferido, editorias, praça, tipo de contato, etiquetas, origem do dado, notas, envios, aberturas, envios seguidos sem abrir, a data de saída da lista e a data em que o e-mail devolveu.',
      ],
      dica: 'O arquivo leva todos os contatos do filtro, mesmo quando a tabela mostra só os 300 primeiros.',
    },
  ],
  perguntas: [
    {
      id: 'situacao-do-email',
      pergunta: 'O que querem dizer “Válido”, “Arriscado”, “Inválido” e “Não verificado”?',
      resposta: 'É o resultado da verificação pela Hunter.io: “Válido” foi confirmado; “Inválido” não existe e fica de fora de todas as campanhas; “Arriscado” não pôde ser confirmado (recebe campanhas, mas vale revisar); “Não verificado” ainda não passou pela verificação, como quem foi cadastrado à mão ou por planilha.\n\nA porcentagem ao lado é a confiança que a Hunter.io deu ao e-mail.',
      termos: ['status do e-mail', 'confiança', 'verificação', 'hunter'],
    },
    {
      id: 'quem-fica-de-fora',
      pergunta: 'Por que alguns contatos não entram na campanha?',
      resposta: 'Contato sem e-mail, com e-mail “Inválido” ou devolvido, ou que saiu da lista fica de fora sempre, e isso é conferido de novo na hora de enviar. Quando você marca contatos, a barra de seleção mostra quantos “podem receber”.\n\nNa campanha agendada, a conferência vale na hora marcada: quem deixou de poder receber durante a espera aparece como “ficou de fora” entre os destinatários.',
      termos: ['Nenhum dos contatos selecionados pode receber', 'podem receber', 'de fora', 'não recebeu'],
    },
    {
      id: 'saiu-da-lista',
      pergunta: 'Um contato saiu da lista. Dá para pôr de volta?',
      resposta: 'Não pela tela. A pessoa pediu para sair pelo link “Sair da lista”, que vai no rodapé de toda campanha, e nem editar o contato nem importar a planilha de novo mudam isso: ela continua no banco, marcada como “Saiu da lista” (o filtro “Saíram da lista” mostra quem está assim).\n\nPor isso, não remova quem saiu: o contato é o registro da saída. Removido, o mesmo e-mail volta como contato novo, apto a receber, se alguém importar a planilha de novo.',
      termos: ['descadastrou', 'descadastrado', 'reinscrever', 'voltar para a lista', 'remover quem saiu'],
    },
    {
      id: 'nao-leem',
      pergunta: 'O que é “Não leem” e “seguidos sem abrir”?',
      resposta: 'É a conta de campanhas seguidas que a pessoa recebeu sem abrir. A partir de 3, o contato ganha o selo “… seguidos sem abrir” e entra no filtro “Não leem (3+ envios sem abrir)”. Abrir qualquer campanha zera a conta.',
      termos: ['engajamento', 'não abre', 'inativos', 'limpar lista'],
    },
    {
      id: 'abertura-e-estimativa',
      pergunta: 'A taxa de abertura é exata?',
      resposta: 'Não, é uma estimativa. Alguns programas de e-mail abrem a mensagem sozinhos e outros bloqueiam imagens, o que conta aberturas a mais ou a menos. Cliques só são medidos quando a campanha tem “Link”.',
      termos: ['abertura', 'taxa', 'métricas', 'cliques', 'pixel'],
    },
    {
      id: 'nao-vejo-nova-campanha',
      pergunta: 'Por que não vejo “Nova campanha” nem “Enviar campanha”?',
      resposta: 'Criar e enviar campanhas é para administradores e editores. Com outro papel, você cadastra contatos, importa planilhas e acompanha as campanhas, mas não dispara. Se “Enviar campanha” aparece desabilitado, ou o envio de e-mail ainda não foi configurado, ou nenhum dos contatos marcados pode receber.',
      termos: ['Campanhas são para administradores e editores.', 'Disparar campanha é para administradores e editores.', 'permissão', 'disparar'],
    },
    {
      id: 'quem-remove',
      pergunta: 'Quem pode remover um contato?',
      resposta: 'Administradores e a pessoa que cadastrou o contato (numa planilha, quem importou). Na remoção de vários de uma vez, só saem os que você pode remover; os outros continuam no banco. Não dá para desfazer.',
      termos: ['Nenhum contato removido. Só administradores ou quem cadastrou podem remover.', 'apagar', 'excluir'],
    },
    {
      id: 'quem-ve-campanhas',
      pergunta: 'Quem vê as campanhas enviadas?',
      resposta: 'Toda a equipe. A aba “Campanhas” é o registro do que saiu, com quem enviou, a data, as taxas e a lista de destinatários. Os rascunhos também aparecem ali, mas só administradores e editores os editam, enviam ou apagam.',
      termos: ['histórico', 'rascunho', 'visibilidade'],
    },
    {
      id: 'situacao-da-campanha',
      pergunta: 'O que significam “Enviada”, “Parcial” e “Falhou” numa campanha?',
      resposta: '“Agendada”: espera a hora marcada; “Enviando”: as mensagens estão saindo, e a campanha aparece em “Na fila de envio” com o andamento; “Enviada”: todas saíram; “Parcial”: parte saiu e parte não; “Falhou”: nenhuma saiu; “Rascunho”: ainda não foi enviada. A aba “Com falha” junta as parciais e as que falharam.\n\nSe uma campanha antiga continuar em “Enviando”, o envio parou no meio: abra a campanha e veja quem ficou “sem confirmação”.',
      termos: ['status da campanha', 'parcial', 'falhou', 'erro no envio', 'enviando', 'travada', 'agendada', 'na fila'],
    },
    {
      id: 'busca-desligada',
      pergunta: 'O que é “Busca automática desligada”?',
      resposta: 'Sem a chave da Hunter.io, “Buscar por domínio”, “Encontrar e-mail” e a verificação de e-mail não aparecem. Um administrador cola a chave em Configurações → Integrações. O cadastro à mão e a importação de planilha continuam funcionando.',
      termos: ['hunter', 'chave', 'integração', 'buscar por domínio sumiu'],
    },
    {
      id: 'hunter-gasta',
      pergunta: 'Buscar e verificar pela Hunter.io gasta alguma coisa?',
      resposta: 'Sim: cada busca por domínio, cada “Encontrar e cadastrar” (ache ou não) e cada verificação gastam crédito do plano da Hunter.io. Cadastrar à mão e importar planilha não gastam.',
      termos: ['cota', 'créditos', 'plano', 'limite da hunter'],
    },
    {
      id: 'limite-por-campanha',
      pergunta: 'Tem limite de destinatários por campanha?',
      resposta: 'Sim, 5.000 contatos por campanha. Com mais do que isso, o botão de envio não habilita e a tela pede uma lista menor. Para alcançar mais gente, divida o envio em mais de uma campanha.\n\nLista grande demais costuma ser sinal de mensagem pouco dirigida: quem recebe pauta fora do seu assunto tende a marcar como spam. Por isso a tela avisa, em amarelo, quando a campanha vai para o banco inteiro (30 contatos ou mais, sem lista, etiqueta nem recorte de leitura) e quando a seleção mistura tipos de contato, como jornalistas e parceiros. São lembretes: o envio continua liberado.',
      termos: ['No máximo 5000 por campanha', 'No máximo 5000 contatos por campanha.', 'teto', 'limite', 'Esta seleção mistura tipos de contato', 'o banco inteiro', 'aviso amarelo'],
    },
    {
      id: 'enviados-no-mes',
      pergunta: 'O que é “Enviados este mês”?',
      resposta: 'A soma das mensagens que saíram nas campanhas enviadas no mês corrente, no horário de Brasília. Quando aparece um segundo número depois da barra, ele é o limite mensal configurado para a filial, mostrado como referência: a tela não trava o envio por causa dele.',
      termos: ['limite mensal', 'cota', 'mês', 'quantos enviamos'],
    },
    {
      id: 'listas',
      pergunta: 'O que são as listas? E as etiquetas?',
      resposta: 'Uma lista é uma seleção de contatos com nome, guardada na aba “Listas”, para não refazer o filtro a cada envio. A lista por filtro guarda a escolha (editoria, praça, tipo de veículo…): quem for cadastrado depois entra sozinho, e quem deixar de atender ao filtro sai. A lista fixa guarda só as pessoas que alguém pôs nela, com “Pôr numa lista”. Na campanha, você escolhe a lista em “Destinatários”.\n\nEtiqueta é outra coisa: uma marca livre no contato, escrita no cadastro (em “Mais campos”) ou dada pela importação a todos os contatos de uma planilha. Ela serve de filtro na aba “Contatos”, na campanha e dentro de uma lista.\n\nCriar e editar listas é de toda a equipe; apagar, de quem criou a lista, de administradores e de editores. Apagar a lista não apaga os contatos.',
      termos: ['tags', 'tag', 'etiquetas', 'segmento', 'grupo', 'mailing', 'lista salva', 'lista dinâmica', 'lista fixa', 'Nome da lista',
        'Esta lista é por filtro: quem entra nela é quem atende ao critério. Para mudar, edite o filtro.', 'Só quem criou a lista, administradores e editores podem apagá-la.'],
    },
    {
      id: 'veiculo-entrou-sozinho',
      pergunta: 'Apareceu um veículo que ninguém cadastrou, ou o mesmo veículo duas vezes. O que houve?',
      resposta: 'O veículo vem do campo “Veículo ou organização” de um contato. Quando um contato é cadastrado, importado ou achado pela Hunter.io com um nome novo, o Palácio cria o veículo na aba “Veículos”, marcado como “A classificar”. Para dizer o que ele é, toque em “Editar” no cartão e escolha o “Tipo” e a “Praça”.\n\nMaiúsculas e minúsculas não criam veículo repetido, mas nomes diferentes sim: “Globo” e “O Globo” viram dois. Para unir (administradores e editores): toque em “Editar” no veículo com o nome errado, abra “Juntar a outro veículo ou apagar”, escolha o veículo que fica e toque em “Juntar”. Os contatos passam para o que fica, e não dá para desfazer.',
      termos: ['veículo duplicado', 'veículo repetido', 'a classificar', 'classificar veículo', 'juntar veículos', 'unir veículos', 'apagar veículo', 'renomear veículo',
        'Já existe um veículo com este nome.', 'Já existe um veículo com este nome. Para unir os dois, use “Juntar a outro veículo ou apagar”.', 'Juntar veículos é para administradores e editores.',
        'Este veículo ainda tem contatos. Junte-o a outro veículo, ou troque o veículo dos contatos, antes de apagar.', 'Apagar veículo é para administradores e editores.'],
    },
    {
      id: 'origem-do-dado',
      pergunta: 'Por que a tela pergunta de onde veio o contato?',
      resposta: 'Porque guardar de onde veio cada dado é parte do cuidado que a LGPD pede de quem envia e-mail. A resposta fica na ficha do contato, em “Sobre este cadastro”. Na importação de planilha ela é obrigatória; no cadastro à mão, fica em “Mais campos”.\n\nQuem “Pediu para receber” fica registrado com a base legal “Consentimento”; os demais, com “Legítimo interesse”.',
      termos: ['LGPD', 'origem do dado', 'base legal', 'consentimento', 'legítimo interesse', 'privacidade', 'Diga de onde veio a planilha antes de importar.'],
    },
    {
      id: 'desfazer-envio',
      pergunta: 'Dá para cancelar uma campanha depois de enviada?',
      resposta: 'Depois de enviada, não. A tela pede confirmação antes de enviar justamente por isso. Para revisar com calma ou pedir a opinião de alguém, use “Salvar rascunho” ou “Enviar teste para mim”.\n\nCampanha agendada dá para cancelar até a hora marcada: na aba “Campanhas”, em “Na fila de envio”, toque em “Cancelar agendamento”.',
      termos: ['cancelar', 'desfazer', 'voltar atrás', 'Esta campanha já começou a sair ou não está mais agendada.'],
    },
    {
      id: 'devolveu',
      pergunta: 'O que quer dizer “Devolveu em …: não recebe mais”?',
      resposta: 'O servidor de e-mail da pessoa recusou a mensagem em definitivo: o endereço não existe mais ou foi desativado. O contato passa a “Inválido” e fica de fora de todas as campanhas. Se o mesmo endereço estiver na newsletter, sai de lá também.\n\nCaixa cheia ou servidor fora do ar não contam: aquela mensagem pode não chegar, mas o contato continua valendo para o próximo envio. Se a devolução foi engano, um administrador tira o endereço da lista de supressão no painel do Resend, e o contato volta a “Não verificado”.',
      termos: ['devolução', 'devolvido', 'bounce', 'e-mail voltou', 'endereço não existe', 'supressão'],
    },
    {
      id: 'denunciou-spam',
      pergunta: 'O que acontece quando alguém marca a campanha como spam?',
      resposta: 'A pessoa sai da lista, como se tivesse tocado em “Sair da lista”, e aparece como “denunciou spam” entre os destinatários da campanha.\n\nNem todo programa de e-mail avisa quando isso acontece. O Gmail não avisa, então o número real costuma ser maior que o da tela.',
      termos: ['spam', 'denúncia', 'denunciou', 'lixo eletrônico', 'reclamação'],
    },
    {
      id: 'aviso-de-entrega',
      pergunta: 'O que é o aviso amarelo de devoluções ou de denúncias no painel?',
      resposta: 'Ele aparece quando, no período escolhido, mais de 4% das mensagens foram devolvidas ou mais de 0,3% foram marcadas como spam, com pelo menos 50 envios. Acima disso, os serviços de e-mail passam a desconfiar do remetente e as próximas mensagens tendem a cair no spam, inclusive a newsletter.\n\nAntes do próximo envio, verifique os e-mails da lista e mande só para quem cobre o assunto.',
      termos: ['Devoluções em', 'Denúncias de spam em', 'devolvidas', 'reputação', 'caiu no spam'],
    },
    {
      id: 'horario-do-agendamento',
      pergunta: 'A campanha agendada sai exatamente na hora marcada?',
      resposta: 'Sai no minuto marcado ou logo depois: o Palácio confere a fila de minuto em minuto. Campanha grande leva alguns minutos para terminar, e a aba “Campanhas” mostra o andamento.\n\nO horário do campo “Dia e hora” é sempre o de Brasília, mesmo que o seu aparelho esteja em outro fuso.',
      termos: ['Esse horário já passou ou está em cima da hora. Para enviar já, escolha "Agora".', 'O agendamento vai até 90 dias à frente.', 'agendar', 'hora marcada', 'fuso', 'atrasou'],
    },
  ],
  relacionadas: ['/newsletter', '/correio', '/configuracoes'],
}

// ---------------------------------------------------------------- Resultados

const RESULTADOS: GuiaDaArea = {
  href: '/impacto',
  paraQueServe: 'Resultados mostra o que aconteceu depois da publicação: quantos pacotes e publicações saíram nos últimos 30 dias, em quais canais, quanta gente visitou o site (pelo Google Analytics) e como andam os projetos ativos. Alcance e engajamento das redes sociais entram quando essas fontes forem conectadas, sem números estimados.',
  quemUsa: 'Toda a equipe vê os mesmos números, da filial inteira. É uma tela só de leitura: nada se edita aqui.',
  naPratica: {
    titulo: 'O que saiu no mês, para a reunião da Diretoria',
    passos: [
      'Antes da reunião mensal, a Carla abre Resultados.',
      'Vê quantos pacotes e publicações saíram nos últimos 30 dias e em quais canais.',
      'Em “O site”, vê quantas pessoas visitaram o site no mês e quais matérias foram mais lidas.',
      'Confere como andam os projetos ativos, com a situação de cada um.',
      'Leva esses números para a reunião, sem montar planilha.',
    ],
    resultado: 'A prestação de contas da comunicação sai pronta.',
  },
  tour: [
    {
      alvo: 'resultados.aviso',
      titulo: 'O que esta tela mostra',
      texto: 'O efeito do que já saiu: a atividade que o Palácio Virtual registrou nos últimos 30 dias e as visitas do site, pelo Google Analytics. Alcance e engajamento das redes chegam quando essas fontes forem conectadas.',
      lado: 'bottom',
    },
    {
      alvo: 'resultados.atividade',
      titulo: 'Atividade registrada',
      texto: '“Pacotes publicados”, “Publicações por canal”, “Canais ativos” e “Projetos ativos”. Os três primeiros contam só o que de fato foi publicado no período; o que falhou fica de fora.',
    },
    {
      alvo: 'resultados.canais',
      titulo: 'Distribuição por canal',
      texto: 'Quantas publicações cada canal teve nos últimos 30 dias, do que mais publicou ao que menos.',
    },
    {
      alvo: 'resultados.site',
      titulo: 'O site',
      texto: 'As visitas do site, pelo Google Analytics: pessoas, visitas, páginas vistas e tempo de leitura, cada um comparado com o período anterior. Abaixo, as pessoas por dia, de onde vieram, o aparelho, as cidades e as páginas mais vistas.',
    },
    {
      alvo: 'resultados.periodo',
      titulo: 'Período do site',
      texto: '“7 dias”, “28 dias” ou “90 dias”. O período termina ontem, porque o dia de hoje ainda está chegando ao Analytics. Vale só para “O site”; a atividade continua nos últimos 30 dias.',
    },
    {
      alvo: 'resultados.proximas',
      titulo: 'Próximas métricas',
      texto: 'O que ainda vai chegar: alcance, crescimento de seguidores e engajamento nas redes, e as buscas no Google. Até lá, a tela não mostra nenhum número estimado.',
    },
    {
      alvo: 'resultados.projetos',
      titulo: 'Projetos em andamento',
      texto: 'Os projetos ativos, cada um com as pautas ligadas a ele (“Demandas”) e as que chegaram a “Pronto” (“Concluídas”). O cartão abre o projeto.',
    },
  ],
  tarefas: [
    {
      id: 'ver-o-que-saiu',
      titulo: 'Ver o que saiu nos últimos 30 dias',
      exemplo: 'Em setembro saíram 18 pacotes e 52 publicações, a maior parte no Instagram e no site; a Carla leva esse resumo para a Diretoria.',
      passos: [
        'Abra “Resultados”, no grupo Redação do menu.',
        'Em “Atividade registrada”, leia quantos pacotes e quantas publicações saíram e em quantos canais.',
        'Em “Distribuição por canal”, veja quanto cada canal publicou.',
        'Para ver cada publicação, com data e endereço, toque na aba “Histórico”. O botão “Ver publicações”, no alto, leva aos pacotes, em “Publicações”.',
      ],
    },
    {
      id: 'ver-visitas-do-site',
      titulo: 'Ver quanta gente visitou o site e o que leu',
      exemplo: 'Nos últimos 28 dias, 3.400 pessoas visitaram o site, 12% a mais que no período anterior; a matéria da campanha do agasalho foi a mais vista, e a maior parte chegou pelas redes sociais.',
      passos: [
        'Abra “Resultados” e desça até “O site”.',
        'Escolha o período no alto da seção: “7 dias”, “28 dias” ou “90 dias”.',
        'Leia os quatro números: pessoas, visitas, páginas vistas e tempo de leitura. Embaixo de cada um, a seta mostra quanto mudou em relação ao período anterior, do mesmo tamanho.',
        'No gráfico “Pessoas por dia”, passe o mouse ou o dedo para ver cada dia. “Ver em tabela” mostra os números dia a dia.',
        'Em “Páginas mais vistas”, o título abre a página no site. Nas matérias publicadas pelo Palácio, “Ver a pauta” leva à pauta de origem.',
      ],
      dica: 'O site só mede quem aceita os cookies, então os números ficam abaixo das visitas reais. Use para comparar períodos e matérias entre si.',
    },
    {
      id: 'ligar-google-analytics',
      titulo: 'Ligar o Google Analytics ao Palácio',
      quem: 'Só administradores',
      passos: [
        'No Google Cloud, no mesmo projeto do Gmail, ative a “Google Analytics Data API”.',
        'Em “Contas de serviço”, crie uma conta sem papéis no projeto e, nela, crie uma chave do tipo JSON. O arquivo é baixado no computador.',
        'No Google Analytics, em Administrador → Gerenciamento de acesso à propriedade, adicione o e-mail da conta de serviço (termina em .iam.gserviceaccount.com) com o papel “Leitor”.',
        'Em Configurações → Integrações, abra o arquivo JSON, copie tudo e cole no cartão “Google Analytics (conta de serviço)”. Toque em “Salvar no cofre”.',
        'Volte a Resultados: “O site” passa a mostrar os números. Se aparecer um aviso, ele diz o passo que falta.',
      ],
      dica: 'A mesma lista, com os links, aparece em “O site” enquanto o Analytics não está ligado. Nunca mande o arquivo JSON por chat ou e-mail: ele é uma chave.',
    },
    {
      id: 'acompanhar-projetos',
      titulo: 'Acompanhar os projetos em andamento',
      passos: [
        'Desça até “Projetos em andamento”.',
        'Em cada cartão, compare “Demandas” (todas as pautas do projeto) com “Concluídas” (as que chegaram a “Pronto”).',
        'Toque no cartão para abrir o projeto, ou em “Abrir projetos” para ver todos.',
      ],
    },
    {
      id: 'ver-outro-periodo',
      titulo: 'Ver um período diferente de 30 dias',
      passos: [
        'Abra o “Histórico”.',
        'No seletor de período, escolha “Últimos 90 dias” ou “Tudo”.',
        'Se quiser, filtre por canal: a contagem de publicações e falhas acima da tabela acompanha o filtro.',
        'Para levar os números para uma planilha, toque em “Baixar CSV”.',
      ],
      dica: 'A atividade de Resultados é sempre dos últimos 30 dias. O seletor de período da tela vale só para “O site”.',
    },
  ],
  perguntas: [
    {
      id: 'sem-alcance',
      pergunta: 'Por que não vejo alcance nem curtidas das redes?',
      resposta: 'Porque essas fontes ainda não estão conectadas. Resultados usa o que o Palácio Virtual registra e, para o site, o Google Analytics. Alcance, visualizações, seguidores e engajamento das redes vão aparecer quando essas fontes forem ligadas, sem números estimados ou inventados.',
      termos: ['alcance', 'curtidas', 'engajamento', 'seguidores', 'visualizações', 'instagram'],
    },
    {
      id: 'site-desligado',
      pergunta: 'Por que “O site” pede para ligar o Google Analytics, ou mostra um aviso?',
      resposta: 'Sem a chave da conta de serviço em Configurações → Integrações, o Palácio não consegue ler o Analytics, e a seção mostra o passo a passo para um administrador. Com a chave, um aviso diz o que falta: ativar a “Google Analytics Data API” no Google Cloud, ou dar acesso de “Leitor” à conta de serviço na propriedade do site.',
      termos: ['google analytics', 'analytics', 'visitas do site', 'ligar', 'conta de serviço', 'GA4', 'acesso de leitor'],
    },
    {
      id: 'site-numeros-baixos',
      pergunta: 'Por que o Analytics mostra menos visitas do que o site teve?',
      resposta: 'Porque o site só mede quem aceita os cookies no aviso (é a regra da LGPD). Quem recusa ou ignora o aviso não é contado. Por isso, os números servem para comparar períodos e matérias entre si, não como a contagem exata de visitantes. Os números também são atualizados a cada meia hora, e o período termina ontem.',
      termos: ['cookies', 'LGPD', 'poucas visitas', 'números baixos', 'diferente', 'atualização'],
    },
    {
      id: 'mudar-periodo',
      pergunta: 'Dá para mudar o período?',
      resposta: 'Para o site, sim: “7 dias”, “28 dias” ou “90 dias”, no alto de “O site”. A atividade registrada fica sempre nos últimos 30 dias; para outros períodos, use o “Histórico”, que tem “Últimos 90 dias” e “Tudo”, e baixe o CSV se precisar.',
      termos: ['período', 'mês passado', 'ano', 'datas'],
    },
    {
      id: 'pacote-ou-publicacao',
      pergunta: 'Qual a diferença entre “Pacotes publicados” e “Publicações por canal”?',
      resposta: 'O pacote é o conteúdo; cada destino dele (site, Instagram, newsletter…) é uma publicação. Um pacote que saiu no site e no Instagram conta 1 em “Pacotes publicados” e 2 em “Publicações por canal”.',
      termos: ['pacote', 'destino', 'contagem'],
    },
    {
      id: 'o-que-conta-no-periodo',
      pergunta: 'Uma matéria publicada há meses e editada ontem entra na conta?',
      resposta: 'Não. O corte é pela data em que o destino foi publicado, não pela última edição. E só conta o que consta como publicado: o que falhou fica de fora (as falhas estão no “Histórico”), e o que ainda está agendado também.',
      termos: ['recorte', 'data', 'editada', 'falhas', 'agendada'],
    },
    {
      id: 'canais-ativos',
      pergunta: 'O que conta como “Canais ativos”?',
      resposta: 'Os canais com pelo menos uma publicação registrada nos últimos 30 dias. Canal conectado que não publicou nada no período não entra.',
      termos: ['canais', 'redes', 'ativos'],
    },
    {
      id: 'projetos-na-tela',
      pergunta: 'Quais projetos aparecem em “Projetos em andamento”, em Resultados?',
      resposta: 'Os projetos ativos (ainda não concluídos), dos atualizados mais recentemente para os mais antigos, até 8. O número em “Projetos ativos” vem da mesma lista, então também para em 8. Para ver todos, toque em “Abrir projetos”.',
      termos: ['projetos', 'demandas', 'concluídas', 'campanhas', 'eventos'],
    },
  ],
  relacionadas: ['/registro', '/redes', '/projetos', '/dashboard'],
}

// ---------------------------------------------------------------- Histórico

const HISTORICO: GuiaDaArea = {
  href: '/registro',
  paraQueServe: 'O Histórico é o registro de tudo o que o Palácio Virtual colocou no ar: uma linha para cada destino de um pacote que foi publicado ou que falhou, com a data, o canal e o endereço. Serve para conferir o que saiu, achar o que ficou pelo caminho e prestar contas.',
  quemUsa: 'Toda a equipe vê o mesmo Histórico e pode filtrar, baixar o CSV e usar “Conferir situação”. Tentar de novo o que falhou é feito no pacote, em “Publicações”.',
  naPratica: {
    titulo: 'Conferir se a matéria saiu em todos os canais',
    passos: [
      'A Diretoria pergunta se a matéria da vacinação saiu no Facebook.',
      'O Bruno abre o Histórico e busca pelo título.',
      'Vê que saiu no site e no Instagram, mas o Facebook “falhou” por causa do login da página.',
      'Ele reconecta a página, toca em “Tentar de novo” e a linha passa a “Publicado”, com o link.',
    ],
    resultado: 'Você sabe exatamente o que foi ao ar, quando e onde.',
  },
  tour: [
    {
      titulo: 'O Histórico',
      texto: 'Uma linha para cada destino que foi ao ar ou falhou: quando, em qual canal e em qual endereço. É o lugar para conferir e prestar contas do que saiu.',
    },
    {
      alvo: 'historico.filtros',
      titulo: 'Busca e filtros',
      texto: 'Procure por título, canal ou endereço e filtre por canal e período (abre em “Últimos 30 dias”). “Baixar CSV” leva para a planilha exatamente o que o filtro mostra.',
      seAusente: 'pular',
    },
    {
      alvo: 'historico.conferir',
      titulo: 'Conferir situação',
      texto: 'Aparece quando há envio às redes cujo resultado ainda não voltou. O botão pergunta de novo ao serviço que publica nas redes (o Upload-Post) e atualiza o endereço e a situação.',
      seAusente: 'pular',
    },
    {
      alvo: 'historico.tabela',
      titulo: 'Cada linha',
      texto: '“Quando”, “Canal”, “O que saiu” (abre o pacote em “Publicações”), “Situação” e “Endereço”. Nas falhas, o motivo aparece em vermelho embaixo do título.',
      seAusente: 'pular',
    },
  ],
  tarefas: [
    {
      id: 'achar-publicacao',
      titulo: 'Achar quando e onde algo foi publicado',
      passos: [
        'Abra “Resultados”, no grupo Redação do menu, e toque na aba “Histórico”.',
        'Digite parte do título, do canal ou do endereço em “Buscar por título, canal ou endereço…”.',
        'Se precisar, troque “Todos os canais” por um canal e o período por “Últimos 90 dias” ou “Tudo”.',
        'Na linha, “Quando” diz a data e a hora, e “Abrir” leva ao endereço publicado.',
      ],
    },
    {
      id: 'tentar-de-novo',
      titulo: 'Ver o que falhou e tentar de novo',
      exemplo: 'O destino Facebook da matéria da vacinação aparece “Falhou”; depois de reconectar a página, o Bruno toca em “Tentar de novo” e o post sai.',
      passos: [
        'Procure as linhas com “Falhou” na coluna “Situação”. O total de falhas aparece em vermelho acima da tabela.',
        'Leia o motivo, em vermelho embaixo do título.',
        'Toque no título para abrir o pacote em “Publicações”.',
        'No destino que falhou, toque em “Reprocessar”.',
      ],
      dica: 'Num envio às redes, “Reprocessar” confere antes se o post já saiu, para não publicar duas vezes. Numa edição da newsletter, não: ela sai de novo para toda a lista confirmada, e quem recebeu antes da falha recebe outra vez.',
    },
    {
      id: 'conferir-situacao',
      titulo: 'Atualizar envios que ainda não voltaram',
      passos: [
        'Quando há envio às redes sem resposta, o botão “Conferir situação” aparece ao lado dos filtros.',
        'Toque nele e espere.',
        'Leia o recado: “… atualizado(s).” quando algo mudou, ou “Nada mudou ainda.”',
      ],
    },
    {
      id: 'prestar-contas',
      titulo: 'Baixar o histórico para prestar contas',
      passos: [
        'Ajuste a busca, o canal e o período até a tabela mostrar o que você quer.',
        'Toque em “Baixar CSV”.',
        'Abra o arquivo no Excel ou no Google Planilhas: ele traz data, canal, formato, título, situação, endereço e erro.',
      ],
    },
  ],
  perguntas: [
    {
      id: 'o-que-aparece',
      pergunta: 'O que aparece no Histórico?',
      resposta: 'Cada destino de um pacote (site, cada rede, newsletter) que consta como publicado ou que falhou. O que ainda está em preparo ou agendado não aparece. A tela carrega os 300 registros mais recentes.',
      termos: ['registro', 'log', 'o que saiu', 'lista de publicações'],
    },
    {
      id: 'data-em-quando',
      pergunta: 'Qual data aparece em “Quando”?',
      resposta: 'No que foi publicado, a hora em que saiu. No que falhou, a hora da tentativa. As horas estão no horário de Brasília, e a lista vem do mais recente para o mais antigo.',
      termos: ['data', 'hora', 'ordem'],
    },
    {
      id: 'sem-link-do-canal',
      pergunta: 'O que quer dizer “sem link do canal”?',
      resposta: 'Que o canal não devolveu o endereço do post. Nem todo canal devolve. Numa rede, pode ser que o resultado do envio ainda não tenha voltado: nesse caso aparece o botão “Conferir situação”, que pergunta de novo.',
      termos: ['link', 'endereço', 'url', 'sem endereço'],
    },
    {
      id: 'agendado-nao-aparece',
      pergunta: 'Agendei uma publicação e ela não aparece. Por quê?',
      resposta: 'O Histórico só mostra o que consta como publicado ou que falhou. Enquanto espera o horário, a publicação está no pacote, em “Publicações” (com “Agendado para…” na barra de baixo, quando a página do site espera junto), e no “Calendário”. Nas redes, ela entra aqui quando a saída é confirmada.\n\nA edição da newsletter agendada é um caso à parte: continua como “Agendada” em “Edições enviadas”, na Newsletter, e não entra no Histórico.',
      termos: ['agendada', 'na fila', 'programada', 'sumiu'],
    },
    {
      id: 'historico-ou-publicacoes',
      pergunta: 'Qual a diferença entre o Histórico e “Publicações”?',
      resposta: '“Publicações” é onde se monta e se publica o pacote. O Histórico é só o registro do resultado: uma linha por destino que saiu ou falhou, de todos os pacotes juntos, para conferir e prestar contas.',
      termos: ['publicações', 'pacotes', 'hub', 'redes'],
    },
    {
      id: 'apagar-linha',
      pergunta: 'Dá para apagar uma linha do Histórico?',
      resposta: 'Não. O Histórico não tem botão de apagar: ele é o registro do que aconteceu, inclusive das falhas. Quando uma falha é resolvida com “Reprocessar”, a mesma linha passa a aparecer como “Publicado”.',
      termos: ['apagar', 'excluir', 'limpar', 'remover'],
    },
  ],
  relacionadas: ['/redes', '/impacto', '/calendario'],
}

export const guias: GuiaDaArea[] = [NEWSLETTER, IMPRENSA, RESULTADOS, HISTORICO]
