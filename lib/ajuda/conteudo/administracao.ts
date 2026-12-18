import type { GuiaDaArea } from '../tipos'
import { ATIVAR_A_VERIFICACAO, CONFIRMAR_O_EMAIL, ESCOLHER_OS_EMAILS, PARA_QUE_SERVE_O_EMAIL, SAIR_DA_CONTA, TROCAR_A_SENHA } from './geral'
import { RESUMO_DIARIO } from './meu-dia'

/**
 * A ajuda do grupo “Conta e administração” (menu da conta): Acessos (/acessos), Usuários e
 * permissões (/usuarios), Configurações (/configuracoes) e Meu perfil
 * (/perfil). A Central de ajuda (/ajuda) é a própria ajuda e não tem guia.
 *
 * Acessos: app/(app)/acessos, lib/acessos/**, app/actions/entrada.ts, o
 * registro dos voluntários em app/actions/membro.ts, app/auth/signout e a
 * migração 20260928000000_cvrj_acessos (docs/registro-de-acessos.md traz
 * também o que ainda não foi feito: aqui só entra o que está no código).
 *
 * Cada frase tem apoio no código: app/(app)/usuarios, components/admin/
 * usuarios.tsx, app/actions/usuarios.ts e verificacao.ts; app/(app)/
 * configuracoes, components/admin/{integracoes,correio-setores,
 * analytics-do-site,danger-zone}.tsx, app/actions/{integracoes,correio,site,
 * admin}.ts, lib/integracoes/chaves.ts, lib/correio/sincronizar.ts e
 * app/api/google/retorno; app/(app)/perfil, components/auth/{contas,
 * trocar-senha-form,verificacao,verificacao-no-perfil}.tsx,
 * components/app/preferencias-de-notificacao.tsx, lib/notificacoes/regras.ts,
 * app/api/profile/avatar e app/actions/contas.ts. Regras de conta em
 * lib/usuarios/**, lib/contas/** e ARQUITETURA.md §5; permissões em
 * lib/permissoes.ts. Os alvos `acessos.*`, `usuarios.*`, `configuracoes.*` e
 * `perfil.*` são marcados com `data-ajuda` nessas telas. Mudou a tela ou a
 * regra, muda aqui no mesmo PR (docs/AJUDA.md).
 */

// ------------------------------------------------------------------- Acessos

const ACESSOS: GuiaDaArea = {
  href: '/acessos',
  paraQueServe: 'Acessos é o registro de quem entrou no Palácio Virtual e na Área do Voluntário: quando, de onde e com qual aparelho, inclusive as tentativas erradas, os bloqueios e as saídas. Serve para cuidar da segurança das contas.',
  quemUsa: 'Só quem foi escolhido para ler o registro e, além disso, tem o papel “Administrador”: o papel sozinho não basta. Para as outras pessoas, a área não aparece no menu e o endereço não abre. Cada consulta a esta tela também fica registrada.',
  naPratica: {
    titulo: 'Uma senha errada muitas vezes às 3h da manhã',
    passos: [
      'A administração recebe o alerta: muitas tentativas erradas na conta da Carla, de madrugada.',
      'Abre “Acessos” e vê as tentativas, o aparelho e a região.',
      'A conta foi bloqueada sozinha por um tempo, e a Carla recebeu o aviso no e-mail e no WhatsApp: ela confirma que não era ela.',
      'Ela troca a senha e liga a verificação em duas etapas.',
    ],
    resultado: 'Um ataque é notado e contido antes de virar problema.',
  },
  tour: [
    {
      titulo: 'O registro de acessos',
      texto: 'Quem entrou no Palácio Virtual e na Área do Voluntário, quando, de onde e com qual aparelho, inclusive tentativas erradas e bloqueios. Cada consulta a esta tela também fica registrada.',
    },
    {
      alvo: 'acessos.numeros',
      titulo: 'O resumo',
      texto: 'Entradas, tentativas erradas e bloqueios das últimas 24 horas, e os aparelhos vistos pela primeira vez nos últimos 7 dias.',
      lado: 'bottom',
    },
    {
      alvo: 'acessos.filtros',
      titulo: 'Filtrar',
      texto: 'Escolha “Pessoa”, “O que aconteceu” e “Período”, ou marque “Só com alerta”, e toque em “Filtrar”. A tela abre nos “Últimos 7 dias”.',
      lado: 'bottom',
    },
    {
      alvo: 'acessos.lista',
      titulo: 'Cada acesso numa linha',
      texto: 'Quem, o que aconteceu, quando e de onde, com os selos amarelos de alerta. Toque na linha para ver o IP, o mapa, o aparelho, os idiomas e a impressão digital.',
      lado: 'top',
    },
    {
      alvo: 'acessos.aparelhos',
      titulo: 'Aparelhos da equipe',
      texto: 'Cada aparelho reconhecido de cada pessoa da equipe, com a primeira e a última vez. Tocar no nome do aparelho mostra só os acessos dele.',
      lado: 'top',
    },
    {
      alvo: 'acessos.nota',
      titulo: 'O local é aproximado',
      texto: 'O local vem do IP: na rede de celular, a cidade pode sair errada. Dos voluntários, o registro guarda só IP, local e navegador, sem impressão digital.',
      lado: 'top',
    },
  ],
  tarefas: [
    {
      id: 'ver-quem-entrou',
      titulo: 'Ver quem entrou nas últimas 24 horas',
      passos: [
        'Toque na sua foto, no alto à direita, e abra “Acessos” (no celular, fica no fim do menu, em “Conta e administração”).',
        'Em “O que aconteceu”, escolha “Entradas”.',
        'Em “Período”, escolha “Últimas 24 horas”.',
        'Toque em “Filtrar”.',
        'Toque numa linha para ver o IP, o local no mapa e os dados do aparelho.',
      ],
      dica: 'A lista mostra até 300 acessos. Quando o título diz “Os 300 acessos mais recentes do filtro”, pode haver mais: escolha uma pessoa ou um período menor.',
    },
    {
      id: 'investigar-tentativas-erradas',
      titulo: 'Investigar tentativas erradas e bloqueios',
      exemplo: 'Em “Acessos”, a conta da Carla mostra 14 tentativas erradas entre 3h02 e 3h09, de um aparelho desconhecido, e o bloqueio automático logo depois.',
      passos: [
        'Em “O que aconteceu”, escolha “Erros e bloqueios” e toque em “Filtrar”.',
        'Veja em cada linha quem tentou, quando e de onde.',
        'Toque na linha: “Motivo” diz o que deu errado, e “Aparelho” mostra o navegador usado.',
        'Toque no IP para ver tudo o que veio dele, desde o começo.',
      ],
      dica: '“Erros e bloqueios” junta “Tentativa errada”, “Bloqueado” e “Código errado (2 etapas)”.',
    },
    {
      id: 'ver-acessos-de-uma-pessoa',
      titulo: 'Ver os acessos de uma pessoa',
      passos: [
        'Em “Pessoa”, escolha o nome. “Voluntários” junta todos os voluntários.',
        'Em “Período”, escolha “Desde o começo” ou um período menor.',
        'Toque em “Filtrar”.',
        'Para ver os aparelhos que ela usa, procure o nome dela na tabela “Aparelhos da equipe”.',
      ],
      dica: 'A lista “Pessoa” traz toda a equipe; quem é da escola vem com “(escola)” depois do nome. Voluntário não se filtra um por um.',
    },
    {
      id: 'ver-um-aparelho-ou-ip',
      titulo: 'Ver tudo o que veio de um aparelho ou de um IP',
      passos: [
        'Toque na linha de um acesso para abrir os detalhes.',
        'Toque no IP ou, em “Aparelho”, no nome do aparelho, quando ele vier como link. Na tabela “Aparelhos da equipe”, o nome do aparelho também serve.',
        'A lista passa a mostrar só o que veio dali, desde o começo.',
        'Para voltar, toque em “Limpar aparelho ✕” ou “Limpar IP ✕”, ao lado de “Filtrar”.',
      ],
    },
    {
      id: 'conferir-alertas',
      titulo: 'Conferir os acessos com alerta',
      passos: [
        'Marque “Só com alerta” e toque em “Filtrar”.',
        'Leia o selo amarelo de cada linha: “Aparelho novo”, “País novo”, “Muitas tentativas” ou “Fuso diferente do IP”.',
        'Toque na linha para ver o local, o aparelho e, em “Fuso: IP / navegador”, os dois fusos.',
        'Toque no aparelho ou no IP para ver o que mais veio dali.',
      ],
      dica: 'A primeira entrada de cada pessoa no registro também aparece nesse filtro, sem selo: é só o começo do histórico dela.',
    },
  ],
  perguntas: [
    {
      id: 'quem-ve-o-registro',
      pergunta: 'Quem vê o registro de acessos?',
      resposta: 'Só quem foi escolhido para ler o registro e, além disso, tem o papel “Administrador”. A escolha é pessoa a pessoa: o papel sozinho não basta. Para as outras pessoas, “Acessos” não aparece no menu e o endereço não abre (aparece um erro 404).\n\nCada consulta a esta tela também fica registrada, com o filtro usado.',
      termos: ['permissão', 'privacidade', 'quem vigia', 'quem pode ver'],
    },
    {
      id: 'nao-vejo-acessos',
      pergunta: 'Tenho o papel “Administrador” e não vejo “Acessos”. Por quê?',
      resposta: 'Porque o registro não se abre pelo papel, só para quem foi escolhido para lê-lo. Essa escolha não fica em “Usuários e permissões”, e não há botão para ela no Palácio Virtual: fale com quem cuida da ferramenta.',
      termos: ['404', 'sumiu do menu', 'sem acesso', 'não aparece', 'admin'],
    },
    {
      id: 'o-que-entra-no-registro',
      pergunta: 'O que entra no registro?',
      resposta: 'Da equipe, inclusive a da escola: as entradas, as tentativas erradas, os bloqueios, o código da verificação em duas etapas (certo ou errado) e as saídas pelo botão de sair da conta. Da Área do Voluntário: os códigos pedidos por e-mail, as entradas, as tentativas erradas e as saídas.\n\nAs páginas que a pessoa abre e o que ela faz depois de entrar não entram aqui.',
      termos: ['eventos', 'login', 'saída', 'verificação em duas etapas', 'código'],
    },
    // Sem os números do bloqueio nem os critérios dos alertas: o texto da ajuda vai ao navegador de
    // qualquer pessoa logada (components/app/ajuda/carregar.ts), e não precisa ensinar a contorná-los.
    {
      id: 'bloqueio-por-tentativas',
      pergunta: 'Como funciona o bloqueio por tentativas erradas?',
      resposta: 'Na entrada da equipe, várias tentativas erradas seguidas com o mesmo usuário (ou e-mail) bloqueiam novas tentativas com ele por alguns minutos; muitas vindas do mesmo IP, somando todas as contas, bloqueiam o IP. O bloqueio acaba sozinho.\n\nEnquanto isso, a tela de entrada pede para esperar ou usar “Esqueci minha senha”, e quem lê o registro recebe um aviso no sino quando uma conta é bloqueada. A pessoa da conta bloqueada também é avisada, no e-mail e no WhatsApp confirmados, com o local aproximado e a hora (sem o IP); para não virar enxurrada, recebe no máximo um aviso desses a cada algumas horas.',
      termos: ['Muitas tentativas erradas', 'bloqueado', 'senha errada', 'travou', 'Conta bloqueada por tentativas erradas', 'Entrada bloqueada por tentativas erradas'],
    },
    {
      id: 'selos-amarelos',
      pergunta: 'O que significam os selos amarelos?',
      resposta: '“Aparelho novo”: a pessoa entrou de um aparelho que o registro ainda não conhecia para ela. “País novo”: de um país diferente dos das entradas recentes dela. “Muitas tentativas”: houve várias tentativas erradas na conta pouco antes da entrada certa.\n\n“Fuso diferente do IP”: o fuso do navegador não combina com o lugar do IP. Esse e “Muitas tentativas” só marcam a linha, sem aviso a ninguém.',
      termos: ['alerta', 'sinal', 'risco', 'aparelho novo', 'país novo', 'fuso'],
    },
    {
      id: 'quem-e-avisado',
      pergunta: 'Quem é avisado quando aparece algo estranho?',
      resposta: 'Com aparelho novo, país novo ou conta bloqueada, a própria pessoa recebe um aviso de segurança no e-mail confirmado e no WhatsApp confirmado, mesmo que tenha desligado os e-mails de aviso ou pausado o WhatsApp. O aviso diz o aparelho (no bloqueio, não), o local aproximado e a hora, nunca o IP. Com país novo e com conta bloqueada, quem lê o registro também recebe um aviso no sino.\n\nSe esse aviso do sino vai também por e-mail, quem lê escolhe em Meu perfil, no assunto “Trilha pública”.',
      termos: ['notificação', 'e-mail', 'whatsapp', 'Novo acesso à sua conta do Palácio Virtual', 'Acesso de um país novo', 'sino'],
    },
    {
      id: 'como-reconhece-o-aparelho',
      pergunta: 'Como o registro reconhece um aparelho?',
      resposta: 'Na primeira entrada de alguém da equipe num navegador, o Palácio Virtual deixa nele uma marca para reconhecê-lo depois. Se ela foi apagada (aba anônima, limpeza do navegador), o registro ainda tenta reconhecer o aparelho por características do próprio navegador (a “impressão digital” que a linha mostra).',
      termos: ['impressão digital', 'aparelho', 'navegador', 'reconhecer', 'fingerprint'],
    },
    {
      id: 'local-aproximado',
      pergunta: 'O local do acesso está certo?',
      resposta: 'É aproximado: vem do IP, e não do GPS. Na rede de celular, a cidade pode sair errada. O link “mapa”, nos detalhes do acesso, mostra o ponto aproximado.',
      termos: ['cidade errada', 'localização', 'IP', 'mapa'],
    },
    {
      id: 'voluntarios-no-registro',
      pergunta: 'O que aparece dos voluntários?',
      resposta: 'Só IP, local e navegador, sem impressão digital, e eles não entram em “Aparelhos da equipe”. A linha traz o selo “voluntário”; no filtro “Pessoa”, “Voluntários” junta todos.\n\nOs códigos pedidos e as tentativas erradas deles aparecem como “Usuário inexistente”: o registro não liga essas linhas a um cadastro.',
      termos: ['área do voluntário', 'membro', 'código por e-mail'],
    },
    {
      id: 'usuario-inexistente',
      pergunta: 'O que quer dizer “Usuário inexistente”?',
      resposta: 'Que a linha não está ligada a uma conta. Aparece quando alguém digitou um usuário que não existe, em toda linha “Bloqueado” e nos códigos pedidos e nas tentativas erradas da Área do Voluntário. Abra a linha: o “Motivo” ajuda a entender o caso.\n\n“Conta removida” é outra coisa: a conta da equipe daquela linha não existe mais.',
      termos: ['desconhecido', 'sem nome', 'Conta removida', 'quem tentou'],
    },
    {
      id: 'quanto-tempo-fica-guardado',
      pergunta: 'Por quanto tempo o registro fica guardado?',
      resposta: 'Por enquanto, tudo fica guardado: não há rotina que apague acessos antigos. E ninguém apaga nem muda uma linha do registro pelo Palácio Virtual.',
      termos: ['retenção', 'LGPD', 'apagar', 'histórico', 'prazo'],
    },
    {
      id: 'a-pessoa-sabe',
      pergunta: 'A pessoa sabe que o acesso dela é registrado?',
      resposta: 'A tela de entrada da equipe avisa: “Por segurança, registramos data, local aproximado e dados do aparelho de cada acesso.” A pessoa não vê o próprio registro: recebe só o aviso de segurança, no e-mail e no WhatsApp confirmados, quando entra de um aparelho novo ou de um país novo e quando a conta é bloqueada por tentativas erradas. No WhatsApp, se não foi ela, a resposta “NÃO FUI EU”, confirmada, encerra todas as sessões da conta e avisa a administração.\n\nA tela de entrada da Área do Voluntário não traz esse aviso, e os voluntários não recebem o aviso de segurança.',
      termos: ['LGPD', 'privacidade', 'transparência', 'meus acessos', 'aviso'],
    },
  ],
  relacionadas: ['/usuarios', '/perfil'],
}

// ------------------------------------------------------ Usuários e permissões

const USUARIOS: GuiaDaArea = {
  href: '/usuarios',
  paraQueServe: 'Aqui a administração decide quem entra no Palácio Virtual e o que cada pessoa pode fazer. Você cria acessos (de preferência por convite, pelo WhatsApp e/ou por e-mail), muda papel, coordenação e e-mail, redefine senhas, tira o WhatsApp de alguém, desativa e reativa contas e escolhe quem é obrigado a usar a verificação em duas etapas. Tudo o que muda fica no “Registro de acessos”.',
  quemUsa: 'Só administradores veem esta área. Ninguém muda o próprio papel nem desativa a própria conta (quem faz é outra pessoa da administração), e o Palácio Virtual nunca fica sem pelo menos um administrador ativo.',
  naPratica: {
    titulo: 'A chegada de uma nova pessoa na Comunicação',
    passos: [
      'A administração cria o acesso do Rafael por convite no e-mail dele, com o papel de Editor e a coordenação da Comunicação.',
      'O Rafael abre o convite, cria a senha e já entra vendo só o que o papel dele permite.',
      'Como a Comunicação publica nas redes, a administração exige a verificação em duas etapas para Editores.',
      'Quando alguém sai da filial, o acesso é desativado no mesmo dia, e o WhatsApp da pessoa deixa de receber os avisos do Palácio.',
    ],
    resultado: 'Cada pessoa entra com o acesso certo, e ninguém fica com acesso depois de sair.',
  },
  tour: [
    {
      titulo: 'Usuários e permissões',
      texto: 'Aqui você decide quem entra no Palácio Virtual e com qual papel: cria acessos, redefine senhas, desativa contas e escolhe quem é obrigado a usar a verificação em duas etapas.',
    },
    {
      alvo: 'usuarios.numeros',
      titulo: 'O retrato dos acessos',
      texto: '“Aguardando 1º acesso” conta quem ainda está com senha provisória; “Sem e-mail confirmado”, quem não recebe link de senha nem aviso de segurança por e-mail.',
      lado: 'bottom',
    },
    {
      alvo: 'usuarios.criar',
      titulo: 'Dar acesso',
      texto: '“Novo usuário” cria um acesso por vez; “Convidar várias pessoas” manda vários convites de uma vez e já cria as fichas no RH. Pelo convite, a pessoa cria a própria senha e ninguém mais a conhece.',
      lado: 'bottom',
    },
    {
      alvo: 'usuarios.lista',
      titulo: 'Quem tem acesso',
      texto: 'Busque por nome, usuário ou setor e filtre por papel ou “Desativados”. Toque numa pessoa para mudar dados, papel e e-mail, ver o WhatsApp dela (com o meio do número escondido), redefinir a senha ou desativar o acesso.',
    },
    {
      alvo: 'usuarios.verificacao',
      titulo: 'Verificação obrigatória',
      texto: 'Marque os papéis que precisam usar a verificação em duas etapas e toque em “Salvar exigência”. Quem ainda não tem o app é levado a cadastrar no próximo acesso.',
    },
    {
      alvo: 'usuarios.matriz',
      titulo: 'O que cada papel pode',
      texto: 'A tabela mostra só o que muda de um papel para outro, e é a mesma regra que o sistema aplica. O que todo mundo faz, como registrar, escrever e comentar, não aparece nela.',
    },
    {
      alvo: 'usuarios.registro',
      titulo: 'Registro de acessos',
      texto: 'Cada acesso criado, papel mudado, senha redefinida e conta desativada, com quem fez e quando. Ninguém edita este registro, nem administradores.',
    },
  ],
  tarefas: [
    {
      id: 'dar-acesso-por-convite',
      titulo: 'Dar acesso a uma pessoa por convite',
      exemplo: 'O convite vai para rafael@…, papel Editor, coordenação Comunicação; o Rafael cria a senha pelo link e entra no mesmo dia.',
      passos: [
        'Toque em “Novo usuário”.',
        'Preencha “Nome completo”. O “Usuário (para o login)” vem sugerido a partir do nome, no formato nome.sobrenome; ajuste se precisar.',
        'Digite o “WhatsApp” e/ou o “E-mail” da pessoa e, se quiser, “Cargo ou função” e “Coordenação”.',
        'Escolha o papel: “Administrador”, “Editor”, “Colaborador” ou “Equipe da escola”. Na dúvida, “Colaborador”: dá para mudar depois.',
        'Deixe marcado “Enviar convite (recomendado)” e toque em “Criar acesso”.',
        'O recado no alto confirma para onde o convite foi. A pessoa recebe o usuário e um link para criar a própria senha.',
      ],
      dica: 'O convite sai por todos os canais preenchidos. O link vale por 72 horas e, quando usado, confirma o canal que o recebeu: o e-mail, se foi só por e-mail; o WhatsApp, se foi só pelo WhatsApp. Quem ainda não entrou aparece em “Convites pendentes”, na tela de “Convidar várias pessoas”, onde dá para reenviar ou cancelar o convite. Para já criar a ficha no RH junto, prefira “Convidar várias pessoas”, mesmo para uma pessoa só.',
    },
    {
      id: 'convite-de-primeiro-acesso',
      titulo: 'Mandar o convite de primeiro acesso a quem já tem conta',
      exemplo: 'O acesso do Matheus foi criado com senha temporária e ele nunca entrou: a administração abre a conta dele e manda o convite pelo WhatsApp; ele cria a senha pelo link.',
      passos: [
        'Na lista, toque na pessoa que aparece como “Nunca entrou”.',
        'Toque em “Enviar convite de primeiro acesso”.',
        'Confira o “WhatsApp” (vem do último convite ou do celular pessoal da ficha do RH) e, se quiser, marque “Também por e-mail”.',
        'Toque em “Enviar convite”. O recado confirma por onde saiu.',
      ],
      dica: 'O botão só aparece para quem nunca entrou. O link vale 72 horas, e um convite novo invalida o anterior e qualquer link de senha pendente. Por e-mail, o convite vai para o e-mail salvo no perfil: se ele estiver errado, corrija e salve antes.',
    },
    {
      id: 'dar-acesso-sem-email',
      titulo: 'Dar acesso a quem não tem e-mail',
      passos: [
        'Toque em “Novo usuário” e preencha nome, usuário, coordenação e papel. Deixe o “E-mail” em branco.',
        'Marque “Gerar senha temporária” e toque em “Criar acesso”.',
        'A senha aparece uma única vez, no quadro “Senha temporária de @…”. Toque em “Copiar usuário e senha”.',
        'Repasse pessoalmente ou por um canal privado, nunca num grupo.',
        'No primeiro login, o Palácio Virtual pede que a pessoa crie uma senha só dela.',
      ],
      dica: 'A senha temporária não fica guardada em lugar nenhum. Se o quadro fechar antes de você anotar, abra a pessoa na lista e gere outra em “Redefinir senha”.',
    },
    {
      id: 'criar-acesso-da-lista',
      titulo: 'Criar o acesso de alguém da lista da equipe',
      passos: [
        'Desça até “Da equipe, ainda sem acesso”. A seção só aparece quando falta alguém.',
        'Na linha da pessoa, toque em “Criar acesso”.',
        'A página volta ao alto e o formulário abre já com nome, usuário, cargo, coordenação e o papel sugerido pelo setor.',
        'Confira o papel, digite o “E-mail” e escolha como a pessoa recebe a senha.',
        'Toque em “Criar acesso”.',
      ],
    },
    {
      id: 'mudar-papel',
      titulo: 'Mudar o papel, a coordenação ou os dados de alguém',
      passos: [
        'Na lista, toque na linha da pessoa para abrir os dados dela.',
        'Toque no cartão do novo papel e, se for o caso, escolha outra “Coordenação”.',
        'Se precisar, corrija também “Nome completo” ou “Cargo ou função”.',
        'Toque em “Salvar alterações”.',
        'Se a pessoa tem e-mail confirmado, ela recebe um aviso da mudança de papel.',
      ],
      dica: 'Mudar a coordenação também acerta o E-mail do setor: a pessoa sai do setor com o nome da coordenação antiga e entra no setor com o nome da nova, quando eles existem. A tabela “O que cada papel pode fazer”, mais abaixo nesta página, mostra o que muda com cada papel.',
    },
    {
      id: 'cadastrar-email-de-alguem',
      titulo: 'Cadastrar ou trocar o e-mail de alguém',
      passos: [
        'Abra a pessoa na lista.',
        'Digite o endereço em “E-mail” e toque em “Salvar alterações”.',
        'Vai um link de confirmação para o endereço novo. O e-mail só passa a valer quando alguém abre esse link e toca em “Confirmar este e-mail”.',
        'Se o e-mail aparece como “(não confirmado)”, tocar em “Salvar alterações” sem mudar nada reenvia a confirmação.',
      ],
      dica: 'Assim, um erro de digitação não desvia os links de senha de ninguém. O link de confirmação vale por 48 horas.',
    },
    {
      id: 'redefinir-senha',
      titulo: 'Redefinir a senha de alguém',
      passos: [
        'Abra a pessoa na lista e toque em “Redefinir senha”.',
        'Escolha “Enviar link por e-mail (recomendado)”, “Gerar senha temporária” ou “Definir uma senha”.',
        'Toque em “Redefinir”.',
        'Com o link, a senha atual continua valendo até a pessoa escolher a nova; o link vale por 24 horas.',
        'Com a senha temporária ou definida por você, as sessões abertas da pessoa são encerradas e ela troca a senha no próximo login.',
      ],
      dica: 'O link por e-mail só aparece para quem tem e-mail confirmado. A sua própria senha você troca em “Meu perfil”.',
    },
    {
      id: 'desativar-acesso',
      titulo: 'Desativar o acesso de quem saiu',
      passos: [
        'Abra a pessoa na lista.',
        'Toque em “Desativar acesso” e confirme.',
        'A pessoa perde o acesso na hora e sai de todas as sessões. Ela recebe o aviso no e-mail e no WhatsApp confirmados.',
        'Se ela tinha WhatsApp confirmado, o número é liberado logo depois desse aviso: os avisos do Palácio param de ir para ele, o que esperava na fila para ela é descartado (inclusive um convite pelo WhatsApp que ainda não tinha saído), e o número pode ser confirmado em outra conta.',
        'Ela passa a aparecer como “Desativado” e no filtro “Desativados”.',
      ],
      dica: 'Desativar não apaga nada: o nome da pessoa continua nas pautas, nos votos e no histórico, e dá para reativar depois.',
    },
    {
      id: 'reativar-conta',
      titulo: 'Reativar uma conta',
      passos: [
        'Toque no filtro “Desativados” e abra a pessoa.',
        'Toque em “Reativar e enviar link de senha” (aparece para quem tem e-mail confirmado) ou em “Reativar com senha temporária”, e confirme.',
        'Com o link, a pessoa escolhe a senha nova pelo e-mail, que vale por 24 horas. Com a temporária, a senha aparece na tela para você repassar.',
      ],
      dica: 'A senha antiga não volta a valer: quem ficou fora pode ter perdido o controle dela. O WhatsApp também não volta sozinho: a pessoa confirma o número de novo em “Meu perfil”.',
    },
    {
      id: 'remover-whatsapp-de-alguem',
      titulo: 'Tirar o WhatsApp de alguém',
      exemplo: 'O Rafael trocou de celular e o número antigo passou para a Carla: ela não consegue confirmar o WhatsApp porque o número ainda está na conta dele.',
      passos: [
        'Abra a pessoa na lista. Nos dados do alto aparece “WhatsApp” com o número, com o meio escondido (e “avisos pausados”, se for o caso).',
        'Toque em “Remover WhatsApp” e confirme.',
        'Os avisos param de ir para aquele número, e ele fica livre para ser confirmado em outra conta.',
        'A pessoa recebe um aviso de segurança no e-mail confirmado, dizendo quem removeu. O número removido não recebe nada: ele pode já ser de outra pessoa, como a Carla.',
      ],
      dica: 'O botão aparece também nas contas desativadas: as que foram desativadas antes de o Palácio liberar o número sozinho ainda podem prender um WhatsApp. O seu próprio número você tira em “Meu perfil”.',
    },
    {
      id: 'remover-verificacao',
      titulo: 'Tirar a verificação em duas etapas de quem perdeu o celular',
      passos: [
        'Confirme com a própria pessoa, por outro canal, que ela perdeu ou trocou de celular. Quando ela usa “Perdi ou troquei de celular — avisar os administradores”, na tela do código, quem é da administração e tem e-mail confirmado recebe um e-mail.',
        'Abra a pessoa na lista e toque em “Remover verificação em 2 etapas”.',
        'Confirme. Os aparelhos dela são removidos e as sessões abertas, encerradas.',
        'Se o papel dela é obrigado a usar a verificação, o cadastro do app novo é pedido no próximo acesso. Se não, ela cadastra de novo em “Meu perfil”, quando quiser.',
      ],
      dica: 'O pedido por e-mail não remove nada sozinho, de propósito: se bastasse pedir, a segunda etapa valeria o mesmo que a senha.',
    },
    {
      id: 'exigir-verificacao',
      titulo: 'Tornar a verificação em duas etapas obrigatória para um papel',
      passos: [
        'Em “Verificação em duas etapas”, veja em cada papel quantas pessoas já usam o app.',
        'Marque o papel que deve ser obrigado, como “Exigir de administradores”.',
        'Toque em “Salvar exigência”.',
        'Se alguém desse papel ainda não tem o app, o Palácio Virtual diz quantas pessoas serão levadas a cadastrar e pede confirmação.',
        'Quem ainda não tem o app cadastra no próximo acesso, antes de conseguir usar o Palácio Virtual.',
      ],
      dica: 'Peça que cada pessoa cadastre também um segundo aparelho: não há códigos de recuperação, e quem perde o celular depende da administração para voltar.',
    },
  ],
  perguntas: [
    {
      id: 'diferenca-entre-papeis',
      pergunta: 'Qual a diferença entre os papéis?',
      resposta: '“Administrador” controla o Palácio Virtual inteiro: pessoas, acessos, integrações, site e dados; “Editor” toca a produção: publica, dispara campanhas e cuida da Biblioteca. “Colaborador” registra, escreve, comenta e vota nas aprovações para as quais recebe convite; “Equipe da escola” vê só a Escola de Educação e Saúde.\n\nO detalhe está na tabela “O que cada papel pode fazer”, mais abaixo nesta página.',
      termos: ['admin', 'editor', 'colaborador', 'escola', 'permissão', 'nível de acesso'],
    },
    {
      id: 'mudar-o-proprio-papel',
      pergunta: 'Por que não consigo mudar o meu próprio papel nem desativar a minha conta?',
      resposta: 'Para ninguém se trancar fora desta tela por engano, num clique. Peça a outra pessoa da administração.',
      termos: ['Você não pode mudar o seu próprio papel', 'Você não pode desativar a sua própria conta', 'papel bloqueado'],
    },
    {
      id: 'convite-ou-senha-temporaria',
      pergunta: 'Convite, senha temporária ou definir uma senha: qual usar?',
      resposta: 'Prefira o convite, pelo WhatsApp e/ou por e-mail: a pessoa cria a própria senha pelo link e ninguém mais a conhece.\n\nA senha temporária é para quem não tem nem WhatsApp nem e-mail: aparece uma vez na tela, você repassa pessoalmente e a pessoa troca no primeiro login. “Definir uma senha” funciona igual, mas quem escolhe a senha é você.',
      termos: ['senha provisória', 'primeiro acesso', 'como dar acesso'],
    },
    {
      id: 'convite-nao-aparece',
      pergunta: 'Por que a opção “Enviar convite” não aparece?',
      resposta: 'Ela só aparece com um canal que funcione: um e-mail válido no campo “E-mail”, com o envio de e-mail do Palácio Virtual configurado, ou um celular com DDD no campo “WhatsApp”, com o WhatsApp do Palácio ligado (sem ele, o campo nem aparece). Sem o envio de e-mail, a tela mostra um aviso amarelo no alto.',
      termos: ['Convite por e-mail indisponível', 'Convite indisponível', 'Informe o e-mail para poder enviar o convite', 'Informe o WhatsApp', 'envio de e-mail não está configurado', 'RESEND_API_KEY'],
    },
    {
      id: 'convite-nao-chegou',
      pergunta: 'O convite não chegou. E agora?',
      resposta: 'Pelo e-mail, peça para a pessoa olhar o spam; pelo WhatsApp, convite criado entre 22h e 7h sai de manhã, e, com a cota diária do WhatsApp no limite, no dia seguinte (o recado da tela diz). Para mandar um link novo, toque na pessoa aqui e em “Enviar convite de primeiro acesso” (dá para trocar o WhatsApp), ou use “Reenviar” em “Convites pendentes”, na tela de “Convidar várias pessoas”. O link anterior deixa de valer.\n\nSe o convite não sair de jeito nenhum, abra a pessoa aqui, toque em “Redefinir senha” e gere uma senha temporária.',
      termos: ['reenviar convite', 'convite expirou', 'link expirou', 'o convite NÃO saiu'],
    },
    {
      id: 'aguardando-troca-de-senha',
      pergunta: 'O que significa “Aguardando troca de senha”?',
      resposta: 'A pessoa está com uma senha provisória (gerada ou definida pela administração) e ainda não criou a dela. No próximo login, o Palácio Virtual pede a troca antes de qualquer outra coisa. O número “Aguardando 1º acesso”, no alto, conta essas pessoas.\n\nQuem recebeu convite e ainda não entrou aparece como “Nunca entrou”; para mandar o link de novo, toque na pessoa e em “Enviar convite de primeiro acesso”.',
      termos: ['senha provisória', 'aguardando 1º acesso', 'primeiro acesso', 'nunca entrou'],
    },
    {
      id: 'escudo',
      pergunta: 'O que é o escudo ao lado do papel?',
      resposta: 'Escudo verde: a pessoa usa a verificação em duas etapas. Escudo cinza e cortado: não usa. Ao abrir a pessoa, aparece quantos aparelhos ela tem cadastrados.',
      termos: ['2fa', 'ícone', 'verificação em duas etapas ativada', 'sem verificação em duas etapas'],
    },
    {
      id: 'sem-email-confirmado',
      pergunta: 'Por que importa a pessoa ter e-mail confirmado?',
      resposta: 'Sem e-mail confirmado, o link de “Esqueci minha senha” só chega se a pessoa tiver o WhatsApp confirmado (o do convite, ou o confirmado em “Meu perfil”). Também não há para onde mandar o link de nova senha que você envia, os avisos de segurança por e-mail nem os e-mails de notificação (se a pessoa confirmou o WhatsApp, os avisos de segurança chegam por lá). Nesse caso, para redefinir a senha só restam a senha temporária ou uma senha definida por você.',
      termos: ['não confirmado', 'sem e-mail', 'Link por e-mail indisponível'],
    },
    {
      id: 'desativar-apaga',
      pergunta: 'Desativar apaga a pessoa?',
      resposta: 'Não. Desativar tira o acesso na hora, encerra as sessões, bloqueia o login e libera o WhatsApp dela, mas o nome dela continua nas pautas, nos votos e no histórico. Esta tela não apaga contas; para devolver o acesso, reative.',
      termos: ['excluir usuário', 'apagar conta', 'remover acesso', 'bloquear'],
    },
    {
      id: 'senha-temporaria-perdida',
      pergunta: 'Fechei o quadro da senha temporária sem anotar. Dá para ver de novo?',
      resposta: 'Não: ela não fica guardada em lugar nenhum, nem para administradores. Abra a pessoa na lista, toque em “Redefinir senha”, escolha “Gerar senha temporária” e repasse a nova.',
      termos: ['perdi a senha temporária', 'copiar usuário e senha'],
    },
    {
      id: 'registro-de-acessos',
      pergunta: 'O que aparece no “Registro de acessos”?',
      resposta: 'O que muda nos acessos, com quem fez e quando: contas criadas, papéis e coordenações alterados, senhas redefinidas ou trocadas, contas desativadas e reativadas, convites, e-mails confirmados, mudanças na verificação em duas etapas, WhatsApp confirmado, trocado ou removido (com o meio do número escondido) e entradas bloqueadas por tentativas erradas. A tela mostra os 60 mais recentes, e ninguém edita o registro, nem administradores.',
      termos: ['auditoria', 'log', 'histórico de acessos', 'quem mudou'],
    },
    {
      id: 'da-equipe-sem-acesso',
      pergunta: 'De onde vem a lista “Da equipe, ainda sem acesso”?',
      resposta: 'São as pessoas da lista oficial de setores da filial que ainda não têm login. O papel vem sugerido pelo setor, e você confirma na criação. Estar na lista não cria conta: o acesso só existe depois de “Criar acesso”.',
      termos: ['sem login', 'lista da equipe', 'sugestão de papel'],
    },
    {
      id: 'a-pessoa-e-avisada',
      pergunta: 'A pessoa fica sabendo quando mudo o papel ou a senha dela?',
      resposta: 'Fica: o Palácio Virtual manda um aviso de segurança quando o papel muda, quando a senha é redefinida, quando a conta é desativada ou reativada, quando a verificação em duas etapas é removida e quando você tira o WhatsApp dela. O aviso vai ao e-mail confirmado e ao WhatsApp confirmado (mesmo com os avisos pausados); o da remoção do WhatsApp vai só ao e-mail confirmado, porque o número removido pode já ser de outra pessoa. Sem e-mail nem WhatsApp confirmados, não há para onde mandar.',
      termos: ['aviso de segurança', 'e-mail de aviso', 'notificação', 'whatsapp'],
    },
    {
      id: 'numero-em-outra-conta',
      pergunta: 'O WhatsApp de alguém “já está confirmado em outra conta”. O que faço?',
      resposta: 'Cada número fica em uma conta só. Ache a conta que está com ele (pode ser uma desativada, ou a de quem passou o celular adiante), abra a pessoa e toque em “Remover WhatsApp”. Depois disso, quem precisa do número confirma em “Meu perfil”.',
      termos: ['Esse número já está confirmado em outra conta do Palácio Virtual', 'número de outra pessoa', 'remover whatsapp', 'liberar número'],
    },
    {
      id: 'conta-criada-pelo-whatsapp',
      pergunta: 'Apareceu “Conta de … criada pelo WhatsApp do Palácio”. O que é?',
      resposta: 'É o cadastro que alguém que gerencia os usuários pediu pelo WhatsApp do Palácio (“colaborador:” e o nome) e confirmou no Palácio, com “Confirmar o cadastro”. A conta é igual à de “Adicionar pessoas”: nasce em modo convite, com a ficha do RH ligada ou criada, e fica no “Registro de acessos” como qualquer conta criada, com a indicação de que veio do WhatsApp.\n\nO aviso diz por onde o convite foi. Se disser que o convite não saiu, ou que só foi pelo WhatsApp a quem nunca escreveu ao Palácio, cadastre o e-mail da pessoa aqui e, depois de confirmado, use “Enviar convite de primeiro acesso”.',
      termos: ['criada pelo WhatsApp do Palácio', 'colaborador:', 'cadastro pelo whatsapp', 'Confirmar o cadastro'],
    },
    {
      id: 'convidar-varias-pessoas',
      pergunta: 'Dá para dar acesso a várias pessoas de uma vez?',
      resposta: 'Dá, por convite: toque em “Convidar várias pessoas”. Na tela “Adicionar pessoas ao Palácio Virtual”, você marca quem vai receber acesso, confere WhatsApp e/ou e-mail, setor e papel e envia os convites, até 30 de uma vez; as fichas no RH são criadas junto. Quem não tem nem WhatsApp nem e-mail entra por aqui, com senha temporária.',
      termos: ['em lote', 'vários convites', 'adicionar pessoas'],
    },
    {
      id: 'onde-estao-os-desativados',
      pergunta: 'Onde estão as contas desativadas?',
      resposta: 'Em “Todos”, no fim da lista, e no filtro “Desativados”. Os filtros de papel (“Administrador”, “Editor”…) mostram só quem está ativo.',
      termos: ['sumiu da lista', 'não acho a pessoa', 'conta desativada', 'ex-funcionário'],
    },
    {
      id: 'salvar-apagado',
      pergunta: 'Por que o botão “Salvar alterações” está apagado?',
      resposta: 'Ele só acende quando algo mudou nos dados, no papel, na coordenação ou no e-mail. A exceção é o e-mail “(não confirmado)”: aí dá para salvar sem mudar nada, e a confirmação é reenviada. Com um e-mail em formato inválido no campo, ele também fica apagado.',
      termos: ['não consigo salvar', 'botão desabilitado', 'botão cinza'],
    },
    {
      id: 'nao-fui-eu-recebido',
      pergunta: 'Recebi “Não fui eu: sessões de … encerradas”. O que faço?',
      resposta: 'Alguém respondeu “NÃO FUI EU” a um aviso de segurança da conta pelo WhatsApp (do número dela ou do número que ela usava antes), e o Palácio já encerrou todas as sessões da conta, em qualquer aparelho, e cancelou os links de senha e de convite pendentes. A senha não mudou e a conta continua ativa.\n\nFale com a pessoa por outro canal (pessoalmente ou por telefone). Se alguém mesmo entrou na conta, redefina a senha dela aqui e, se precisar, desative o acesso. O evento fica no “Registro de acessos”, com o número (o meio escondido).',
      termos: ['não fui eu', 'sessões encerradas', 'alerta de segurança', 'conta invadida', 'alguém entrou na conta'],
    },
    {
      id: 'desativar-pelo-whatsapp',
      pergunta: 'Dá para desativar um acesso pelo WhatsApp?',
      resposta: 'Dá começar por lá: mande “desativar conta:” e o nome ou o usuário ao WhatsApp do Palácio (só quem gerencia os usuários). O Palácio responde com um link “Confirme no Palácio”, que vale 15 minutos e só abre na sua conta, com a verificação em duas etapas se você usa. A tela mostra a pessoa, o usuário e o papel, e “Confirmar a desativação” faz o mesmo que “Desativar acesso” aqui. Com mais de uma pessoa com o nome, ele lista os usuários.\n\nMudar papel, redefinir senha e tirar a verificação em duas etapas continuam só aqui.',
      termos: ['desativar pelo whatsapp', 'desativar conta', 'whatsapp', 'confirme no palácio'],
    },
  ],
  relacionadas: ['/pessoas', '/configuracoes', '/perfil'],
}

// -------------------------------------------------------------- Configurações

const CONFIGURACOES: GuiaDaArea = {
  href: '/configuracoes',
  paraQueServe: 'Configurações é o mapa de tudo o que se ajusta no Palácio Virtual. A visão geral mostra a sua conta, onde fica o ajuste de cada área e, para a administração, a situação de cada seção do espaço. No submenu, cada assunto tem a sua tela: E-mail dos setores, Integrações, Site, WhatsApp e Zona de risco.',
  quemUsa: 'Todo mundo abre a visão geral, com os atalhos da própria conta. O submenu e as seções do espaço são de administradores. Criar logins e mudar papéis fica em “Usuários e permissões”; a lista de setores, em Diretório › Setores.',
  naPratica: {
    titulo: 'Ligar o e-mail do setor de Compras',
    passos: [
      'A administração conecta a conta Google da filial em “E-mail do setor”.',
      'Cria o setor Compras e ativa o endereço compras@… para ele.',
      'Define a assinatura do setor, que sai em todo e-mail.',
      'A partir daí, o Financeiro manda os pedidos de proposta e as ordens de compra por esse endereço.',
    ],
    resultado: 'O Palácio conversa com as ferramentas de fora pelos endereços oficiais.',
  },
  tour: [
    {
      titulo: 'Configurações do Palácio Virtual',
      texto: 'A visão geral aponta onde fica cada ajuste. Para quem administra, o submenu separa cada assunto numa tela.',
    },
    {
      alvo: 'configuracoes.restrito',
      titulo: 'O resto é da administração',
      texto: 'Pessoas, e-mail dos setores, integrações e site são ajustados por administradores. O que é seu fica em “Sua conta”.',
      seAusente: 'pular',
    },
    {
      alvo: 'configuracoes.submenu',
      titulo: 'Uma tela por assunto',
      texto: 'Visão geral, E-mail dos setores, Integrações, WhatsApp, Site e Zona de risco (onde “Reiniciar dados” apaga tudo de vez, sem volta). Cada tela cuida só do seu assunto, e tem o próprio tour.',
      seAusente: 'pular',
    },
    {
      alvo: 'configuracoes.espaco',
      titulo: 'A situação do espaço',
      texto: 'Cada cartão mostra como está a seção: se a conta Google está conectada, quantos endereços estão ativos e quais chaves faltam. Amarelo pede atenção.',
      seAusente: 'pular',
    },
    {
      alvo: 'configuracoes.pessoas',
      titulo: 'Pessoas e acessos',
      texto: 'Os logins e papéis (Usuários e permissões), a lista de setores da filial e, para quem foi liberado, o registro de acessos.',
      seAusente: 'pular',
    },
    {
      alvo: 'configuracoes.areas',
      titulo: 'Ajustes de cada área',
      texto: 'Filas dos chamados, contas e categorias do financeiro, locais do patrimônio, contas da escola e o QR da portaria ficam dentro da própria área. Aqui estão os atalhos.',
      seAusente: 'pular',
    },
    {
      alvo: 'configuracoes.conta',
      titulo: 'Sua conta',
      texto: 'Perfil, crachá, avisos por e-mail e e-mail de recuperação. Cada pessoa resolve os seus, sem depender da administração.',
      seAusente: 'pular',
    },
  ],
  // As telas do submenu (components/admin/submenu-configuracoes.tsx), cada uma com o seu tour.
  telas: [
    {
      caminho: '/configuracoes/email',
      rotulo: 'E-mail dos setores',
      tour: [
        {
          alvo: 'configuracoes.correio',
          titulo: 'E-mail dos setores',
          texto: 'Quatro passos: conectar a conta Google dona dos endereços, dizer quem envia por cada setor, ligar cada endereço ao seu setor e dizer o que mais chega a cada caixa (etiquetas e filtros do Gmail). Endereço novo chega inativo.',
        },
        {
          alvo: 'configuracoes.quem-envia',
          titulo: 'Quem envia por cada setor',
          texto: 'Em “Membros”, marque quem envia pelo endereço do setor. Criar, renomear ou desativar setores é em Diretório › Setores.',
        },
        {
          alvo: 'configuracoes.etiquetas',
          titulo: 'O que chega a cada caixa',
          texto: 'Os endereços dos setores são da mesma conta do Gmail. Para levar a uma caixa e-mails de outro endereço (como contato@), ligue uma etiqueta à caixa e crie filtros que a ponham: tudo o que tem a etiqueta aparece também na caixa do setor.',
          seAusente: 'pular',
        },
        {
          alvo: 'configuracoes.google-drive',
          titulo: 'Google Drive',
          texto: '“Conectar Google Drive” liga a conta Google da filial onde o Palácio guarda arquivos, na pasta “Palácio – Arquivos”: a cópia dos envios que chegam pelo WhatsApp e os documentos que a equipe guarda por lá. O Palácio só enxerga o que ele mesmo criou. O cartão mostra a situação, a conta e a pasta raiz; “Desconectar” para tudo.',
          seAusente: 'pular',
        },
        {
          alvo: 'configuracoes.google-ads',
          titulo: 'Google Ads',
          texto: '“Conectar Google Ads” liga a conta Google que administra o Google Ads da filial (a do Ad Grants). Com a conta de anúncios escolhida, aparece uma campanha por página (hoje, os guias de primeiros socorros e da Lei Lucas): “Conferir no Google” pede ao Google que valide a campanha sem gravar nada, e “Criar campanha (pausada)” a cria de verdade — pausada: ativar é no painel do Google, depois de revisar.',
          seAusente: 'pular',
        },
      ],
    },
    {
      caminho: '/configuracoes/integracoes',
      rotulo: 'Integrações',
      tour: [
        {
          alvo: 'configuracoes.integracoes',
          titulo: 'Integrações',
          texto: 'As chaves das ferramentas externas. Ficam guardadas no cofre e valem na hora; depois de salva, a chave não aparece mais para ninguém. Para trocar, cole a nova por cima.',
        },
        {
          alvo: 'configuracoes.redes',
          titulo: 'Redes sociais',
          texto: '“Conectar ou revisar as contas” abre o Upload-Post, onde quem administra cada página autoriza o Palácio Virtual a publicar.',
          seAusente: 'pular',
        },
        {
          alvo: 'configuracoes.hospedagem',
          titulo: 'Configuradas na hospedagem',
          texto: 'Chaves que ficam na Vercel, como a do envio de e-mails. Aqui só aparece se estão ligadas.',
          seAusente: 'pular',
        },
      ],
    },
    {
      caminho: '/configuracoes/site',
      rotulo: 'Site',
      tour: [
        {
          alvo: 'configuracoes.site',
          titulo: 'O site',
          texto: 'O Google Analytics, a central de notícias com o mapa do site e “Regerar as páginas das matérias”, que refaz o que está no ar com o molde atual.',
        },
        {
          alvo: 'configuracoes.no-ar',
          titulo: 'No ar em /noticias/',
          texto: 'O que o público vê agora na central de notícias. “Tirar do ar” apaga a página do servidor; “Republicar” a traz de volta no mesmo endereço.',
          seAusente: 'pular',
        },
      ],
    },
  ],
  tarefas: [
    {
      id: 'guardar-chave',
      titulo: 'Guardar ou trocar a chave de uma integração',
      quem: 'Só administradores',
      passos: [
        'Em Configurações, abra “Integrações” no submenu e ache o cartão da ferramenta: “Hunter.io”, “Google (cliente OAuth do Gmail)”, “Meta Ads (token do usuário do sistema)”, “Google Analytics (conta de serviço)” ou “WhatsApp (Kapso — API oficial)”.',
        'Pegue a chave no painel da ferramenta. O endereço dele está no pé do cartão, em “A chave fica em …”.',
        'Cole no campo. No cartão do Google, preencha “ID do cliente” e “Chave secreta do cliente”. No da Kapso, a chave da API, o Phone number ID e, se houver, os nomes dos modelos aprovados (avisos, código e segurança da conta); preencha também o “ID da conta do WhatsApp Business — WABA”, que está no painel da Kapso: com ele, o Palácio lê a situação dos modelos da portaria mesmo se não achar a conta pelo número. Os campos do número da campanha e do número da newsletter são opcionais e recebem o Phone number ID de outros números, nunca o do Palácio. No do Google Analytics, o conteúdo inteiro do arquivo JSON da conta de serviço.',
        'Toque em “Salvar no cofre”.',
        'O cartão passa a mostrar “Configurada no cofre em …”, com a data.',
      ],
      dica: 'Nunca cole chave no chat, em e-mail ou em documento, só aqui. Depois de salva, ela não aparece mais para ninguém: para trocar, cole a nova por cima.',
    },
    {
      id: 'conectar-conta-google',
      titulo: 'Conectar a conta Google do E-mail do setor',
      quem: 'Só administradores',
      passos: [
        'Em Configurações, abra “E-mail dos setores” no submenu. Em “1. Conta do Google”, siga uma vez o passo a passo do Google Cloud que aparece ali. O endereço de retorno que ele pede está na tela, com o botão “Copiar”.',
        'Cole o ID e a chave secreta no cartão “Google (cliente OAuth do Gmail)”, em “Integrações” (o passo a passo tem o link), e toque em “Salvar no cofre”.',
        'Toque em “Conectar conta Google” e entre com a conta dona dos endereços dos setores, a que tem a lista “Enviar e-mail como” no Gmail. Aceite as permissões: enviar, ler e organizar os e-mails (a caixa de entrada de cada setor) e ler as assinaturas. Nada é apagado de vez.',
        'De volta ao Palácio Virtual, o cartão mostra “Conectada:” com a conta, e os endereços do Gmail já aparecem em “3. Endereços (aliases do Gmail)”.',
      ],
      dica: 'Se a autorização vencer ou for revogada, o cartão avisa, e nenhum setor envia até alguém tocar em “Reconectar”. Conta conectada antes da caixa de entrada existir: toque em “Reconectar” uma vez para liberar a leitura.',
    },
    {
      id: 'conectar-google-drive',
      titulo: 'Conectar o Google Drive da filial',
      quem: 'Só administradores',
      passos: [
        'Com o cliente OAuth do Google já em “Integrações” (o mesmo do e-mail dos setores), abra Configurações › E-mail dos setores e desça até “6. Google Drive”.',
        'Toque em “Conectar Google Drive” e entre com a conta Google da filial (hoje, a do contato@). O Google pede uma permissão só: ver e guardar os arquivos que o Palácio criar.',
        'De volta ao Palácio, o cartão mostra “Ativa”, a conta conectada e o link da pasta “Palácio – Arquivos”, que já nasce no Meu Drive dessa conta.',
        'No Google Drive da conta conectada, abra “Palácio – Arquivos”, toque em “Compartilhar” e dê acesso à equipe (o grupo ou o domínio da filial; ou, quando as pastas dos setores existirem, cada uma com o seu setor). O que o Palácio cria lá dentro herda o acesso; sem isso, o link que o WhatsApp devolve e o da ficha do envio só abrem para a conta conectada.',
        'Pronto: os envios que chegam pelo WhatsApp passam a ser copiados para “Envios do WhatsApp”, e a equipe guarda documentos pelo WhatsApp nas pastas dos setores.',
      ],
      dica: 'Se a autorização vencer, os administradores recebem um alerta de integração e o cartão pede “Reconectar”. Desconectar para as cópias, mas o que já está no Drive continua lá. Não revogue o acesso em myaccount.google.com se o e-mail dos setores usa a mesma conta: lá a revogação derruba todas as conexões do Palácio.',
    },
    {
      id: 'conectar-google-ads',
      titulo: 'Conectar o Google Ads e criar a campanha do Ad Grants',
      quem: 'Só administradores',
      passos: [
        'No Google Cloud, ative a “Google Ads API” e, na página “Google Ads API › Visão geral”, peça o acesso Explorer (sem ele a API só fala com contas de teste). Não existe mais developer token: o acesso é do projeto. Se o projeto do cliente do Gmail não for aprovado, peça num projeto da filial, crie nele um cliente OAuth (Aplicativo da Web, com o mesmo endereço de retorno do Gmail) e cole em Integrações → “Google Ads (cliente OAuth do projeto com acesso à API)”.',
        'Abra Configurações › E-mail dos setores e desça até “7. Google Ads”. Toque em “Conectar Google Ads” e entre com a conta Google que administra o Google Ads da filial (hoje, a do contato@). O Google pede a permissão de gerenciar as campanhas e o e-mail da conta.',
        'De volta ao Palácio, o cartão mostra “Ativa”, a conta e as contas de anúncios que a autorização alcança. Se houver mais de uma, digite a do Ad Grants (10 dígitos, como no painel) e toque em “Usar esta conta”.',
        'Cada página tem a sua campanha, com orçamento próprio. No bloco da campanha, toque em “Conferir no Google”: o mesmo pedido da criação vai com validateOnly, e o Google confere limites, políticas e segmentação sem gravar nada. Se recusar, o cartão diz o quê.',
        'Toque em “Criar campanha (pausada)” no mesmo bloco. A campanha, os grupos, as palavras-chave, os anúncios e os sitelinks nascem pausados. Revise tudo no painel do Google Ads e ative por lá. Repita para cada página.',
        'No GA4, marque “purchase” e “generate_lead” como eventos principais e vincule a propriedade à conta do Google Ads; no Google Ads, importe os dois como conversões. Com conversão medida, dá para trocar o lance para “Maximizar conversões”.',
      ],
      dica: 'A conta do Ad Grants é em dólar e tem regras próprias: só pesquisa, lance de até US$ 2, dois grupos por campanha e dois anúncios por grupo, e 5% de taxa de cliques ao mês — abaixo disso o Google suspende a conta. Nenhuma campanha leva à página de matrícula: a política do programa aceita venda só quando não é o foco da página, e por isso os anúncios levam aos guias, que apresentam o curso e a doação no fim.',
    },
    {
      id: 'criar-setor',
      titulo: 'Dizer quem envia pelo endereço de um setor',
      quem: 'Só administradores',
      passos: [
        'Se o setor ainda não existe, crie em Diretório › Setores (o link está no cartão “2. Quem envia por cada setor”).',
        'Em Configurações › E-mail dos setores, no cartão “2. Quem envia por cada setor”, toque em “Membros” na linha do setor.',
        'Marque quem é do setor e toque em “Salvar membros”.',
      ],
      dica: 'Só envia pelo endereço de um setor quem é membro dele (quem tem o papel “Administrador” envia por qualquer um). A lista de setores é uma só, a de Diretório › Setores; mudar a coordenação de alguém em “Usuários e permissões” também muda o setor de mesmo nome.',
    },
    {
      id: 'ativar-endereco',
      titulo: 'Ligar um endereço a um setor e ativar',
      exemplo: 'O endereço compras@cruzvermelhariodejaneiro.org é ativado para o setor Compras; quem é do setor já vê a caixa em “E-mail do setor”.',
      quem: 'Só administradores',
      passos: [
        'Endereço criado (e confirmado) no Gmail depois da conexão só aparece depois de “Sincronizar endereços”. Ele chega inativo.',
        'Em Configurações › E-mail dos setores, no cartão “3. Endereços (aliases do Gmail)”, escolha na lista ao lado de cada endereço o setor dele.',
        'Marque “Ativa”. Só dá para ativar endereço com setor e que ainda está no Gmail.',
        'Para ativar de uma vez todos os que já têm setor, use o botão “Ativar … com setor”, que aparece quando há algum pronto.',
        'Confira o “Nome do remetente”, que é o nome que quem recebe vê. Digite e aperte Enter, ou use o botão que começa com “Dar nome de remetente” para os que estão sem nome.',
      ],
      dica: 'A sincronização sugere o setor pelo endereço, mas não ativa nada sozinha: ativar é sempre decisão de um administrador.',
    },
    {
      id: 'mudar-assinatura',
      titulo: 'Mudar a assinatura de um setor',
      quem: 'Só administradores',
      passos: [
        'No Gmail da conta dona dos endereços, abra Configurações → Geral → Assinatura e crie ou edite a assinatura do setor.',
        'Em “Padrões de assinatura”, escolha essa assinatura para o endereço do setor e salve no Gmail.',
        'De volta ao Palácio Virtual, toque em “Sincronizar endereços”.',
        'Na linha do endereço, toque em “Assinatura” para conferir como ficou.',
      ],
      dica: 'Ninguém edita a assinatura na hora de enviar: vale sempre a que está no Gmail.',
    },
    {
      id: 'tirar-do-ar',
      titulo: 'Tirar uma matéria do site',
      quem: 'Só administradores',
      passos: [
        'Em Configurações › Site, desça até “No ar em /noticias/” e ache a matéria na lista.',
        'Toque em “Tirar do ar”. Na pergunta “Apagar do servidor?”, toque em “Tirar do ar” de novo.',
        'A página sai do servidor, da central de notícias e do mapa do site para os buscadores (sitemap) na mesma hora.',
        'A matéria passa para “Arquivadas — fora do ar”. Para trazê-la de volta, toque em “Republicar”: ela volta no mesmo endereço.',
      ],
    },
    {
      id: 'regerar-materias',
      titulo: 'Refazer as páginas das matérias com o molde atual',
      quem: 'Só administradores',
      passos: [
        'Em Configurações › Site, ache “Regerar as páginas das matérias” e toque no botão de mesmo nome.',
        'Na pergunta “Regravar todas as matérias no site?”, toque em “Regerar agora”.',
        'Deixe a página aberta: o trabalho é feito aos poucos enquanto a tela está aberta, e o botão mostra quantas já foram (“Regerando… 12 de 40”, por exemplo).',
        'No fim, veja o balanço: quantas foram regeradas, puladas e com falha, com o motivo de cada uma.',
      ],
      dica: 'Endereços e datas não mudam. Se a conexão cair no meio, o que já foi feito continua no ar: rode de novo para terminar.',
    },
    {
      id: 'publicar-paginas-de-base',
      titulo: 'Publicar a central de notícias e o mapa do site',
      quem: 'Só administradores',
      passos: [
        'Em Configurações › Site, dentro de “Google Analytics no site”, ache “Páginas de base e vitrine”.',
        'Toque em “Publicar páginas do site” (ou em “Publicar de novo (regrava tudo)”, se já foi feito).',
        'Espere o “Publicando…” terminar e leia o recado, com a lista do que foi publicado.',
      ],
      dica: 'Depois disso, a central de notícias e o mapa do site para os buscadores (sitemap) se atualizam sozinhos a cada matéria publicada. A Política de Privacidade e os Termos de Uso não saem daqui: são publicados com o resto do site.',
    },
  ],
  perguntas: [
    {
      id: 'tela-quase-vazia',
      pergunta: 'Por que eu não vejo o submenu das Configurações?',
      resposta: 'As seções do espaço (e-mail dos setores, integrações, site e zona de risco) são só de administradores. Para os outros papéis, a tela mostra os atalhos da sua conta e o aviso “O resto é da administração”. Os ajustes de cada área ficam dentro da própria área, para quem cuida dela.',
      termos: ['sem acesso', 'Preferências do espaço', 'restrito', 'tela vazia'],
    },
    {
      id: 'chave-sumiu',
      pergunta: 'Salvei a chave e ela sumiu do campo. Deu certo?',
      resposta: 'Deu, se o cartão mostra “Configurada no cofre em …”. Depois de salva, a chave não volta para a tela de ninguém, nem mascarada. Para trocar, cole a nova por cima e toque em “Salvar no cofre”.',
      termos: ['ver a chave', 'chave escondida', 'cofre'],
    },
    {
      id: 'cgu-recusou-a-chave',
      pergunta: 'A consulta de sanções diz “A CGU recusou a chave”. O que faço?',
      resposta: 'A chave do Portal da Transparência tem 32 letras e números e chega por e-mail depois do cadastro com a conta gov.br (prata ou ouro, ou CPF e senha com verificação em duas etapas). Em Integrações, cole só esses 32 caracteres, sem o “chave-api-dados” nem colchetes, e salve: a chave é testada na CGU antes de ir para o cofre, e a tela diz se foi aceita.\n\nSe o Portal recusar uma chave recém-criada, espere alguns minutos e salve de novo. Chave que apareceu em chat, e-mail ou documento deve ser trocada por uma nova no Portal.',
      termos: ['cgu', 'portal da transparência', 'chave-api-dados', 'sanções', 'verificação do candidato', 'chave recusada'],
    },
    {
      id: 'variavel-de-ambiente',
      pergunta: 'O que quer dizer “Usando a variável de ambiente da Vercel”?',
      resposta: 'A chave foi configurada por fora, direto na hospedagem do Palácio Virtual, e está valendo. Se você salvar uma chave aqui, a daqui passa a valer no lugar dela.',
      termos: ['vercel', 'variável de ambiente', 'chave configurada'],
    },
    {
      id: 'remover-chave',
      pergunta: 'O que acontece se eu remover uma chave?',
      resposta: '“Remover” (só aparece quando a chave está no cofre) tira a chave de lá. Se houver uma chave configurada direto na hospedagem, ela volta a valer; se não, a ferramenta para de funcionar no Palácio Virtual até alguém colar uma chave nova.',
      termos: ['apagar chave', 'desligar integração'],
    },
    {
      id: 'setores-do-diretorio',
      pergunta: 'Onde crio um setor novo?',
      resposta: 'Em Diretório › Setores. A lista de setores da filial é uma só, usada também em Usuários e permissões, Recursos humanos, Voluntários, “Registrar atividade” e no e-mail. Em E-mail dos setores, “Membros” só decide quem envia pelo endereço de cada setor.',
      termos: ['coordenação', 'lista de setores', 'setor'],
    },
    {
      id: 'setor-sem-membros',
      pergunta: 'O que significa “o setor não tem membros: ninguém envia por aqui”?',
      resposta: 'O endereço está ativo, mas o setor dele não tem ninguém. Fora quem tem o papel “Administrador”, só envia por um endereço quem é membro do setor dono dele: toque em “Membros” no setor e marque as pessoas.',
      termos: ['Sem membros — ninguém envia por este setor', 'ninguém consegue enviar'],
    },
    {
      id: 'apagar-setor',
      pergunta: 'Como tiro um setor de uso?',
      resposta: 'Em Diretório › Setores, edite o setor e marque a situação “Desativado”. Ele some das listas de escolha, e quem já está nele continua. Os endereços de e-mail dele, se houver, você desativa em E-mail dos setores.',
      termos: ['excluir setor', 'remover setor', 'Apagar o setor', 'desativar setor'],
    },
    {
      id: 'onde-foi-parar',
      pergunta: 'Onde foi parar o que ficava na página de Configurações?',
      resposta: 'Nada saiu, só mudou de tela. A equipe e os papéis estão em “Pessoas e acessos”, na visão geral. As chaves estão em Integrações; a conta Google, os setores e os endereços, em E-mail dos setores; o Google Analytics e as matérias no ar, em Site; “Reiniciar dados”, em Zona de risco.',
      termos: ['mudou', 'sumiu', 'não acho', 'antes ficava'],
    },
    {
      id: 'conectar-redes',
      pergunta: 'Como conecto as contas das redes sociais?',
      resposta: 'Em Configurações › Integrações, no cartão “Redes sociais”, toque em “Conectar ou revisar as contas”. Abre o Upload-Post, onde quem administra cada página autoriza a publicação; no fim, você volta para cá.',
      termos: ['instagram', 'facebook', 'upload-post', 'publicar nas redes', 'conta desconectada'],
    },
    {
      id: 'nao-esta-no-gmail',
      pergunta: 'O que significa “não está mais no Gmail — não envia”?',
      resposta: 'O endereço sumiu da lista “Enviar e-mail como” da conta Google, ou perdeu a confirmação lá. Ele continua na lista, para não perder o histórico, mas não envia. Se foi engano, confirme o endereço no Gmail e toque em “Sincronizar endereços”.',
      termos: ['alias', 'endereço sumiu', 'Ainda sem confirmação no Gmail'],
    },
    {
      id: 'nome-de-remetente-generico',
      pergunta: 'O que é “nome de remetente genérico”?',
      resposta: 'O nome que sai no e-mail está vazio ou é igual ao começo do endereço (por exemplo, “comunicacao”). É o que quem recebe vê como remetente, então vale dar um nome de verdade em “Nome do remetente”.\n\nEsse nome vale para o que sai pelo Palácio Virtual. Para o que a equipe envia direto pelo Gmail, use o mesmo nome no Gmail, em Configurações → Contas → Enviar e-mail como.',
      termos: ['nome do remetente', 'de quem vem o e-mail'],
    },
    {
      id: 'o-que-vai-para-o-drive',
      pergunta: 'O que o Palácio guarda no Google Drive, e o que ele enxerga lá?',
      resposta: 'Tudo fica dentro da pasta “Palácio – Arquivos”, no Drive da conta conectada. Em “Envios do WhatsApp/AAAA-MM/título do envio (ENV-…)” cai a cópia de cada envio de fotos e vídeos que chegou pelo WhatsApp, com a autorização de imagem na descrição de cada arquivo; a ficha do envio ganha o link “Cópia no Google Drive”. Nas pastas dos setores ficam os documentos que a equipe guarda pelo WhatsApp: cada pessoa só na pasta do próprio setor (o nome do setor no Palácio), e quem administra em qualquer lugar.\n\nA permissão é a menor que o Google oferece: o Palácio vê e mexe só no que ele mesmo criou. O resto do Drive da conta continua invisível para ele, e nada é apagado por ele.',
      termos: ['google drive', 'drive', 'pasta', 'palácio – arquivos', 'cópia dos envios', 'drive.file', 'documentos'],
    },
    {
      id: 'campanha-do-google-ads',
      pergunta: 'O Palácio liga anúncios no Google sozinho?',
      resposta: 'Não. Ele só confere e cria as campanhas do Ad Grants, e elas nascem pausadas: nada é veiculado até alguém revisar e ativar no painel do Google Ads. É uma campanha por página, cada uma com o seu orçamento diário: hoje, o guia de primeiros socorros e o guia da Lei Lucas na prática, com anúncios de pesquisa para a cidade do Rio de Janeiro que respondem a dúvidas como “o que fazer em caso de convulsão” ou “lei lucas escolas”. Nenhuma leva à página de matrícula: os guias apresentam o curso e a doação no fim do texto.\n\nSe a autorização expirar, os administradores recebem um alerta e o cartão pede “Reconectar”; as campanhas continuam no Google como estão.',
      termos: ['google ads', 'ad grants', 'campanha', 'anúncio', 'palavras-chave', 'conferir no google', 'criar campanha', 'pausada', 'orçamento'],
    },
    {
      id: 'link-do-drive-pede-acesso',
      pergunta: 'O link do Google Drive pede “Solicitar acesso”. O que fazer?',
      resposta: 'O que o Palácio cria no Drive nasce privado da conta conectada: o link que o WhatsApp devolve e o da ficha do envio só abrem para quem tem acesso à pasta. No Google Drive dessa conta, abra “Palácio – Arquivos”, toque em “Compartilhar” e dê acesso à equipe (o grupo ou o domínio da filial, ou a pasta de cada setor com o seu setor). O que nasce lá dentro herda o acesso.',
      termos: ['solicitar acesso', 'compartilhar', 'permissão', 'link não abre', 'google drive', 'acesso negado'],
    },
    {
      id: 'autorizacao-expirou',
      pergunta: 'Apareceu que a autorização da conta Google “expirou ou foi revogada”. O que faço?',
      resposta: 'Toque em “Reconectar” e entre de novo com a conta dona dos endereços. Até lá, nenhum setor consegue enviar.\n\n“Desconectar” tem o mesmo efeito: ninguém envia até reconectar.',
      termos: ['Reconecte para voltar a enviar', 'desconectar', 'e-mail do setor parou'],
    },
    {
      id: 'tirar-do-ar-apaga',
      pergunta: '“Tirar do ar” apaga a matéria?',
      resposta: 'Apaga a página do servidor do site e a tira da central de notícias e do mapa do site para os buscadores (sitemap), mas o texto continua guardado no Palácio Virtual. Ela vai para “Arquivadas — fora do ar”, e “Republicar” a põe de volta no mesmo endereço.',
      termos: ['despublicar', 'remover do site', 'matéria de teste'],
    },
    {
      id: 'regerar-ou-republicar',
      pergunta: 'Qual a diferença entre regerar e republicar?',
      resposta: 'Regerar refaz as páginas que já estão no ar com o molde atual do site (cabeçalho, rodapé, dados para o Google, fotos otimizadas), sem mudar endereço nem data. Republicar põe de volta no ar uma matéria que tinha saído.',
      termos: ['atualizar páginas', 'molde', 'layout do site'],
    },
    {
      id: 'materia-pulada',
      pergunta: 'Por que uma matéria foi pulada na regeração?',
      resposta: 'O motivo aparece ao lado de cada uma. Um deles: o texto foi editado depois da última publicação. Ela fica de fora para não ir ao ar uma versão que ninguém revisou; revise e republique pela tela da própria matéria.',
      termos: ['pulada', 'regeração', 'o texto foi editado depois da última publicação'],
    },
    {
      id: 'analytics-em-cada-materia',
      pergunta: 'Preciso ligar o Analytics a cada matéria nova?',
      resposta: 'Não. Toda página que o Palácio Virtual cria já nasce com o Analytics. “Ligar o Analytics nas páginas do site” só serve para páginas antigas ou colocadas no servidor por fora, e pula as que já têm.',
      termos: ['google analytics', 'estatísticas do site', 'varredura'],
    },
    {
      id: 'reiniciar-dados',
      pergunta: 'O que faz “Reiniciar dados”?',
      resposta: 'Apaga de vez projetos, pautas, matérias, aprovações, agendamentos, mensagens e arquivos; as contas das pessoas continuam funcionando. Não dá para desfazer: para confirmar, é preciso digitar o nome que a tela pede e tocar em “Apagar tudo definitivamente”.\n\nAs páginas que já estão no site não saem do ar com isso: se alguma precisa sair, use antes “Tirar do ar”, em “No ar em /noticias/”, porque depois de reiniciar ela some dessa lista.',
      termos: ['zona de risco', 'apagar tudo', 'começar do zero', 'resetar'],
    },
  ],
  relacionadas: ['/usuarios', '/correio', '/redes', '/configuracoes/whatsapp'],
}

// -------------------------------------------------------------------- WhatsApp

const WHATSAPP: GuiaDaArea = {
  href: '/configuracoes/whatsapp',
  paraQueServe: 'WhatsApp liga um número de WhatsApp ao Palácio Virtual, pela Kapso (a API oficial do WhatsApp). Com ele conectado, os avisos do sino chegam também no WhatsApp de quem confirmou o número em “Meu perfil”, e um bot responde a quem escreve: mostra os avisos sem abrir, marca como lidos e pausa os avisos. Administradores também conferem o canal por lá, com “status”.',
  quemUsa: 'Só administradores abrem esta aba. Cada pessoa liga o próprio WhatsApp em “Meu perfil”, sem depender da administração.',
  naPratica: {
    titulo: 'O WhatsApp do Palácio no ar',
    passos: [
      'A administração guarda a chave da Kapso e o Phone number ID no cartão “WhatsApp (Kapso — API oficial)”, em Integrações.',
      'Nesta aba, confere que a conexão aparece como “Conectado”, com o número do Palácio.',
      'Toca em “Ligar o recebimento de mensagens”, para o bot passar a responder.',
      'A Ana confirma o WhatsApp dela em “Meu perfil”: toca em “Gerar código” e manda o código ao número do Palácio pelo botão “Abrir o WhatsApp”.',
      'Quando alguém pede a aprovação dela, o aviso chega no sino e no WhatsApp; ela responde “1” e vê o que falta abrir.',
    ],
    resultado: 'Os avisos chegam onde a equipe já está, sem trocar o sino.',
  },
  tour: [
    {
      titulo: 'O WhatsApp do Palácio Virtual',
      texto: 'Aqui a administração conecta o número do Palácio e confere se ele está mandando e recebendo. Cada pessoa liga o próprio WhatsApp em “Meu perfil”.',
    },
    {
      alvo: 'whatsapp.conexao',
      titulo: 'Conexão',
      texto: 'Mostra se o número está conectado na Kapso, com o número e o nome verificado. O número se conecta no painel da Kapso; aqui só se confere.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.modelos',
      titulo: 'Modelos para fora das 24 horas',
      texto: 'Quais modelos aprovados estão em Integrações: o dos avisos, o do código (categoria Autenticação) e o de segurança da conta. Sem o modelo, o que é daquele tipo não sai para quem não escreveu ao número nas últimas 24 horas.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.recebimento',
      titulo: 'Receber mensagens (bot)',
      texto: 'Sem isto ligado, o número só manda. “Ligar o recebimento de mensagens” faz a Kapso entregar ao Palácio o que chega, e o bot responde.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.fila',
      titulo: 'Fila e horário de silêncio',
      texto: 'De 22h às 7h os avisos comuns esperam e saem às 7h. O que falhou porque a Kapso estava fora volta a ser tentado sozinho; “Enviar a fila agora” adianta o que já pode sair (pelo WhatsApp, mande “fila” ao número do Palácio).',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.cota',
      titulo: 'Cota diária de conversas',
      texto: 'Quantas pessoas o Palácio procurou nas últimas 24 horas sem que tivessem escrito antes, de 250 (o limite da Meta). A partir de 220, avisos comuns, convites e anúncios ficam para o dia seguinte; segurança, códigos, portaria, alertas e respostas do bot continuam saindo.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.teste',
      titulo: 'Testar',
      texto: '“Mandar mensagem de teste” manda uma mensagem para o seu WhatsApp confirmado. Responda “menu” por lá para ver o bot.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.registro',
      titulo: 'Últimas mensagens',
      texto: 'O que saiu e o que chegou, com o motivo de cada falha. Do que chega, fica só o comando que o bot entendeu, nunca o texto.',
      seAusente: 'pular',
    },
    {
      alvo: 'whatsapp.coleta',
      titulo: 'Coleta de fotos do acervo',
      texto: 'Ligada, toda foto e todo vídeo que chegam ao número vão para a pasta do Google Drive e ganham uma linha na planilha de controle. A pessoa recebe um agradecimento por remessa. Desmarque “Coleta ligada” e salve para desligar na hora.',
      seAusente: 'pular',
    },
  ],
  tarefas: [
    {
      id: 'conectar-whatsapp',
      titulo: 'Conectar o número do Palácio',
      exemplo: 'A administração cola a chave da Kapso numa segunda de manhã; na mesma hora, quem já confirmou o WhatsApp em “Meu perfil” começa a receber os pedidos de aprovação por lá.',
      quem: 'Só administradores',
      passos: [
        'Em Integrações, no cartão “WhatsApp (Kapso — API oficial)”, cole a “Chave da API (X-API-Key)” (app.kapso.ai → Integrations → API keys) e o “Phone number ID” (na tela do número, no painel da Kapso). Toque em “Salvar no cofre”.',
        'Abra a aba “WhatsApp”: a conexão aparece como “Conectado”, com o número e o nome verificado.',
        'Toque em “Ligar o recebimento de mensagens”. Pronto: não há QR code nem celular para manter ligado.',
      ],
      dica: 'Para os avisos chegarem a quem não escreveu ao número nas últimas 24 horas, aprove os modelos de mensagem na Kapso (o dos avisos e, para o código, um da categoria Autenticação) e informe os nomes no mesmo cartão (veja a pergunta sobre a janela de 24 horas).',
    },
    {
      id: 'ligar-coleta-do-acervo',
      titulo: 'Receber as fotos de todos pelo WhatsApp (coleta do acervo)',
      exemplo: 'No fim do ano, a comunicação pede a voluntários e alunos que encaminhem as fotos de 2026 ao número do Palácio. Cada foto cai sozinha na pasta “Acervo 2026/_entrada” do Drive, com uma linha na planilha.',
      quem: 'Só administradores',
      passos: [
        'Confira se o Google Drive do Palácio está conectado (E-mail dos setores → Google Drive). Com ele conectado, não precisa de mais nada no Google.',
        'Nesta aba, no cartão “Coleta de fotos do acervo”, toque em “Criar a pasta e a planilha”: o Palácio cria a pasta “Acervo 2026/_entrada” e a planilha de controle, as duas privadas, e preenche os campos.',
        'Toque em “Testar pasta e planilha” para conferir.',
        'Ponha o seu número no piloto, marque “Coleta ligada”, salve e mande uma foto ao número do Palácio. Deu certo? Apague o piloto e salve de novo: a coleta passa a valer para todos.',
      ],
      dica: 'A pasta e a planilha são internas, sem link público, e nada da coleta vai sozinho para o acervo nem para o site: quem gerencia o acervo olha cada arquivo e decide, na tela Acervo, em “Abrir a triagem”. Com a coleta ligada, as fotos da equipe também vão para a pasta, e o envio de fotos para a comunicação pelo WhatsApp fica em pausa; o envio pela tela “Enviar ação” continua igual. Quem prefere um Drive compartilhado usa uma conta de serviço do Google: o passo a passo está em docs/acervo-2026-whatsapp.md.',
    },
    {
      id: 'ligar-o-assistente',
      titulo: 'Ligar o assistente para um piloto',
      exemplo: 'A administração liga o assistente só para a Carla e o Rafael numa segunda; na quarta, depois de três dias sem problema, passa para todos os administradores.',
      quem: 'Só administradores',
      passos: [
        'No cartão “Assistente”, confira que a chave da Anthropic aparece como configurada.',
        'Em “Quem o assistente atende”, escolha “Piloto” e marque as pessoas (só funciona para quem confirmou o WhatsApp em Meu perfil).',
        'Para o piloto também pedir ações (votos, mensagens, chamados, portaria, decisões do Financeiro), marque “Deixar o assistente preparar ações para a pessoa confirmar”. Nada é feito sem o *confirmo* (ou o botão Confirmar) da pessoa a um plano exato; a decisão de despesa ou compra termina sempre no Palácio.',
        'Ajuste os tetos, se quiser, e toque em “Salvar o assistente”. Vale a partir da próxima mensagem, sem publicar nada.',
        'Para desligar, escolha “Desligado” e salve: o bot volta a responder só aos comandos do menu no mesmo minuto. Desmarcar as ações deixa o assistente só consultando.',
      ],
      dica: 'O assistente usa a mesma chave da Anthropic do resto do Palácio. O modelo e o esforço mudam nas variáveis WHATSAPP_IA_MODELO e WHATSAPP_IA_ESFORCO, na Vercel. Passe as ações para todos os administradores só depois de ver, no piloto, o recibo com o “Não fui eu” e a confirmação no Palácio (a linha “Confirmação no Palácio” do cartão diz se ela está ligada).',
    },
    {
      id: 'testar-whatsapp',
      titulo: 'Testar se está funcionando',
      quem: 'Só administradores',
      passos: [
        'Confirme antes o seu WhatsApp em “Meu perfil”.',
        'Aqui, em “Testar”, toque em “Mandar mensagem de teste”.',
        'No seu WhatsApp, responda “menu”. O bot responde com as opções e o botão “Ver as opções”.',
        'Em “Últimas mensagens”, toque em “Atualizar” e confira o envio e a resposta.',
      ],
    },
  ],
  perguntas: [
    {
      id: 'janela-de-24-horas',
      pergunta: 'Por que um aviso falhou com “Fora da janela de 24 horas”?',
      resposta: 'É uma regra da API oficial do WhatsApp: o número só manda texto livre para quem escreveu para ele nas últimas 24 horas. Para os outros, só sai modelo de mensagem aprovado pela Meta. Crie os modelos em português no painel da Kapso, espere a aprovação e informe os nomes em Configurações → Integrações, no cartão da Kapso. São três, todos opcionais:\n\nAvisos (e o teste): uma variável no corpo, como “Aviso do Palácio Virtual: {{1}}”; o texto inteiro vai no lugar dela.\n\nCódigo: da categoria Autenticação da Meta, a que a Meta exige para códigos. O texto é fixo da Meta, com o botão de copiar o código. Sem ele, o código não sai fora da janela (“Gerar código” não depende disso).\n\nSegurança da conta: como o dos avisos (nunca o de Autenticação); vazio, vai pelo dos avisos.\n\nAs respostas do bot nunca vão por modelo. Modelo recusado (nome errado, pausado) aparece em “Últimas mensagens” com o motivo.',
      termos: ['24 horas', 'janela', 'modelo', 'template', 'kapso', '131047', 'autenticação', 'código', 'segurança', '132001', '132015'],
    },
    {
      id: 'modelos-da-portaria',
      pergunta: 'Quais modelos a portaria usa fora da janela de 24 horas?',
      resposta: 'Os dela, cadastrados pelo Palácio na Kapso: não há nome de modelo a informar (mas preencha o WABA no cartão da Kapso; veja a próxima pergunta). A ficha da visita, para quem é visitado, vai pelo portaria_visita_v2 ou, sem ele, pelo portaria_visita, com os três botões (“Pode subir”, “Aguarde na recepção”, “Não pode agora”) e sem a foto. A resposta ao visitante vai pelo portaria_resposta_visitante_v2 ou pelo portaria_resposta_visitante.\n\nSó vale o que a Meta aprovou como Utilidade; o que ela passar para Marketing, ou ainda espera aprovação, não sai. Sem a ficha aprovada, quem é visitado recebe o aviso de sempre pelo modelo dos avisos. Sem a resposta aprovada, o visitante não recebe nada, e quem registrou é avisado de que ele não pôde ser avisado. A aprovação chega ao Palácio em até 10 minutos.',
      termos: ['portaria', 'modelo', 'template', 'ficha', 'visitante', 'utilidade', 'marketing', 'portaria_visita'],
    },
    {
      id: 'waba-dos-modelos',
      pergunta: 'Onde o Palácio vê se os modelos da portaria foram aprovados?',
      resposta: 'Na conta do WhatsApp Business (WABA) do número do Palácio. Para garantir a leitura, preencha o “ID da conta do WhatsApp Business — WABA” no cartão da Kapso, em Configurações → Integrações: ele está no painel da Kapso (ou no da Meta). Sem ele, o Palácio tenta achar a conta pelo número.\n\nSe não achar a conta, ou se a leitura falhar, vale como se nenhum modelo da portaria estivesse aprovado: a ficha vai pelo caminho de antes (o aviso de sempre) e o visitante não recebe a resposta.',
      termos: ['waba', 'conta do whatsapp business', 'modelo', 'aprovado', 'portaria', 'kapso'],
    },
    {
      id: 'url-do-webhook',
      pergunta: 'Preciso colar a URL do webhook no painel da Kapso?',
      resposta: 'Não. “Ligar o recebimento de mensagens” configura o endereço, a senha e os eventos na Kapso. Uma URL colada à mão no painel vai sem a senha, e o Palácio recusa as entregas.\n\nSe a chave mudar em Integrações, toque em “Ligar de novo”.',
      termos: ['webhook', 'url', 'eventos', 'painel da kapso'],
    },
    {
      id: 'aviso-nao-chegou',
      pergunta: 'Por que um aviso não chegou no WhatsApp de alguém?',
      resposta: 'O aviso só vai para quem confirmou o número em “Meu perfil”, não pausou e deixou o assunto ligado. Não sai para quem está com o Palácio aberto naquela hora (já está vendo o sino), numa conversa movimentada sai no máximo uma mensagem a cada 15 minutos, cada pessoa recebe no máximo 40 avisos por dia pelo WhatsApp e, com a cota diária no limite, o aviso comum fica para o dia seguinte (veja a pergunta sobre a cota). As exceções são o desfecho do chamado para quem abriu (resolvido, pedido de informação, cancelado) e a portaria (a chegada do visitante e a resposta de quem é visitado): esses saem mesmo com o Palácio aberto.\n\nNinguém é avisado do que ele mesmo fez: quem resolve o próprio chamado não recebe a réplica. Só a visita registrada na portaria para quem registrou avisa a própria pessoa.',
      termos: ['não chegou', 'não recebi', 'mensagem não chega'],
    },
    {
      id: 'avisos-a-noite',
      pergunta: 'Os avisos saem à noite?',
      resposta: 'Os comuns, não: de 22h às 7h eles esperam na fila e saem às 7h. Os da portaria saem na hora. Se a Kapso estava fora, o aviso fica na fila e sai quando a conexão voltar. Com a cota diária no limite, o aviso comum fica para o dia seguinte (veja a pergunta sobre a cota). Falhas aparecem em “Últimas mensagens”.',
      termos: ['madrugada', 'horário', 'fila', 'atrasado', 'de manhã'],
    },
    {
      id: 'quem-escreve-para-o-numero',
      pergunta: 'E quem não é da equipe e escreve para o número?',
      resposta: 'Recebe, no máximo uma vez por dia, uma resposta automática dizendo que o número é de avisos do sistema interno e indicando o site para falar com a Cruz Vermelha. Ninguém lê essas mensagens.',
      termos: ['público', 'atendimento', 'desconhecido'],
    },
    {
      id: 'aviso-caiu-no-sino',
      pergunta: 'Como fico sabendo que o WhatsApp do Palácio caiu?',
      resposta: 'Os administradores recebem no sino e no e-mail o aviso “O WhatsApp do Palácio caiu”, uma vez, e “O WhatsApp do Palácio voltou” quando a conexão volta. Nunca pelo WhatsApp, que é justamente o que caiu. O Palácio percebe por um envio que falhou ou pela conferência de todo dia às 7h05, que também confere o recebimento de mensagens e as falhas por falta de modelo (veja a pergunta seguinte).',
      termos: ['caiu', 'fora do ar', 'alerta', 'créditos'],
    },
    {
      id: 'alertas-da-conferencia-diaria',
      pergunta: 'Que outros alertas a conferência das 7h05 manda?',
      resposta: 'Dois, também só no sino e no e-mail dos administradores, uma vez por problema (enquanto ele continua, não repete todo dia):\n\n“O WhatsApp do Palácio parou de receber mensagens”: o recebimento está desligado na Kapso ou aponta para outro endereço. O bot fica mudo e o código mandado ao Palácio não confirma ninguém. Toque em “Ligar o recebimento de mensagens” nesta aba. Se voltar sem ninguém tocar no botão, chega “voltou a receber mensagens”.\n\n“Mensagens do WhatsApp sem modelo aprovado”: nas últimas 24 horas, 5 ou mais mensagens não saíram por estarem fora da janela de 24 horas ou por recusa do modelo. É a hora de aprovar os modelos (veja a pergunta sobre a janela de 24 horas). As respostas do bot não contam: nunca saem por modelo (no “status”, aparecem à parte).',
      termos: ['parou de receber mensagens', 'voltou a receber mensagens', 'sem modelo aprovado', 'webhook', 'recebimento', 'alerta', '7h05'],
    },
    {
      id: 'cota-diaria',
      pergunta: 'Por que um aviso ficou “para amanhã pela cota diária”?',
      resposta: 'A Meta limita quantas pessoas diferentes o número do Palácio procura por dia sem que elas tenham escrito ao número nas últimas 24 horas: hoje, 250 em 24 horas. Passou disso, a Meta recusa o resto.\n\nO Palácio conta essas conversas e, a partir de 220, segura o que pode esperar: avisos comuns do sino, anúncios de oportunidades aos voluntários, convites de acesso e da ficha e pedidos de documentos. Eles ficam na fila e tentam de novo 24 horas depois (de madrugada, às 7h). A reserva fica para o que não espera: segurança da conta, códigos, portaria, alertas da administração e respostas do bot. Quem escreveu ao número nas últimas 24 horas, ou já recebeu algo do Palácio nesse tempo, não conta de novo e recebe na hora.\n\nA contagem aparece em “Fila e horário de silêncio” e no “status”.',
      termos: ['cota', 'cota diária', 'limite diário', '250', 'para amanhã', 'tier', 'conversas iniciadas', 'limite da meta'],
    },
    {
      id: 'alertas-de-integracoes',
      pergunta: 'Que alertas de integrações chegam pelo WhatsApp?',
      resposta: 'Quando uma integração para, os administradores recebem um aviso no assunto “Integrações”, no sino, no e-mail e também no WhatsApp, com o que fazer: a conta Google do e-mail dos setores, a de administrador ou a do Google Drive expirou ou foi revogada (reconecte em Configurações → E-mail dos setores); o Drive ficou sem espaço; o Google recusou o cliente OAuth (confira em Integrações); o Resend recusou a chave ou o domínio, saiu do ar ou limitou os envios (os e-mails não saem); o Cloudflare R2 não gravou (as fotos que chegam pelo WhatsApp e o espelho da trilha pública).\n\nÉ no máximo um aviso por integração a cada 6 horas, e o da conta Google só na hora em que ela expira. Quando a conta Google é reconectada com sucesso em Configurações → E-mail dos setores, os avisos que isso resolve somem do sino de todos os administradores (e o assistente do WhatsApp deixa de citá-los). A queda do próprio WhatsApp continua no assunto “Sistema”, só no sino e no e-mail.',
      termos: ['integrações', 'alerta', 'google expirou', 'conta google', 'resend', 'e-mail parou', 'r2', 'armazenamento', 'google drive'],
    },
    {
      id: 'comandos-de-administrador',
      pergunta: 'Dá para conferir o WhatsApp do Palácio pelo próprio WhatsApp?',
      resposta: 'Dá, para administradores com o WhatsApp confirmado em “Meu perfil”. Mande “status” ao número do Palácio: vêm a conexão com a Kapso, o recebimento, a fila, as conversas iniciadas em 24 horas (a cota diária), as falhas de envio de 24 horas por motivo, as integrações sem chave (só quais, nunca as chaves), as contas Google expiradas, o Google Drive, o assistente (o modo e os números de hoje), a última leitura de cada conta da Escola (em dia, atrasada ou com o erro) e a última conferência diária.\n\n“fila” faz a fila andar na hora, como “Enviar a fila agora”, e diz quantas saíram e quantas esperam.\n\nOs dois aparecem no “menu” só de administrador; para os outros, o bot responde que não entendeu. Ficam em “Últimas mensagens” como os demais.\n\nQuem gerencia os usuários também manda “desativar conta:” e o nome ou o usuário, e “colaborador:” e o nome para cadastrar alguém (as perguntas vêm uma por vez, como em “Adicionar pessoas”): nos dois, chega o link para confirmar no Palácio (veja “Confirme no Palácio”). O “colaborador:” aparece no “menu” de quem gerencia os usuários.',
      termos: ['status', 'fila', 'comandos de administrador', 'diagnóstico', 'saúde do whatsapp', 'bot', 'sincronização da escola', 'únicopag'],
    },
    {
      id: 'botoes-no-whatsapp',
      pergunta: 'Por que algumas mensagens do bot vêm com botões e outras não?',
      resposta: 'Para quem escreveu ao número nas últimas 24 horas, o Palácio manda botões e listas: o menu (“Ver as opções”), as conferências (“Confirmo” e “Cancelar”), as escolhas numeradas (equipe, assunto e urgência do chamado, pessoa visitada, ação, veículo, condutor e finalidade), “Pular” nos detalhes, “Todos vieram” na chamada da ação, “Manter” no hodômetro, na ficha da portaria “Pode subir”, “Aguarde na recepção” e “Não pode agora” e, nos avisos de segurança, “Não fui eu”. Tocar é o mesmo que digitar: o botão manda a resposta que o bot já entende, e digitar continua valendo.\n\nVão sem botões o aviso a quem não escreveu nas últimas 24 horas (vai pelo modelo dos avisos; só o da ficha da portaria tem botões), o que esperou na fila (menos a ficha e o “Não fui eu”), o texto longo demais e o que a Meta recusar com botões (sai o mesmo texto). Botão de pergunta que já passou diz que ela não vale mais.',
      termos: ['botões', 'lista', 'ver as opções', 'confirmo', 'pode subir', 'interativo', 'sem botão'],
    },
    {
      id: 'confirmar-no-palacio',
      pergunta: 'O que é o link “Confirme no Palácio” que o WhatsApp manda?',
      resposta: 'É como o Palácio faz o que é sensível e foi pedido pelo WhatsApp: decidir uma despesa ou uma compra (“financeiro”, depois “aprovar 2” ou “recusar 2:” e o motivo), o voto de quem usa a verificação em duas etapas, o “desativar conta:” e o cadastro de colaborador (“colaborador:” e o nome) da administração. Nada disso acontece no WhatsApp: o link abre uma tela do Palácio com o que vai ser feito e o botão de confirmar (“Confirmar a aprovação”, “Confirmar o voto”, “Confirmar a desativação”, “Confirmar o cadastro”…). No cadastro, a conta só nasce aí (dá para mudar o usuário e o papel antes).\n\nO link vale por 15 minutos e uma vez só, e só abre na conta de quem pediu, logada, com a mesma verificação das telas (com o app autenticador, o Palácio pede o código antes). Confirmado, vale o mesmo caminho da tela da área, com as mesmas regras, e a resposta volta pelo WhatsApp. Pagar, conciliar, fechar o mês, assinar ofício, mudar papel e mexer em chaves não têm caminho pelo WhatsApp.',
      termos: ['confirme no palácio', 'link de confirmação', 'confirmar', 'financeiro pelo whatsapp', 'desativar conta', 'aprovar pelo whatsapp', 'cadastrar colaborador'],
    },
    {
      id: 'nao-fui-eu',
      pergunta: 'Como funciona o “Não fui eu” nos avisos de segurança?',
      resposta: 'O aviso de segurança de algo que a própria pessoa faria (acesso de um aparelho ou país novo, entrada bloqueada, senha trocada, verificação em duas etapas mexida, e-mail trocado e o recado ao número antigo quando o WhatsApp da conta muda) termina com “Responda NÃO FUI EU se não foi você” e, para quem escreveu ao número nas últimas 24 horas, com o botão “Não fui eu”. Vale respondendo o aviso ou até 24 horas depois dele, mesmo com a verificação em duas etapas e do número antigo.\n\nDepois do “confirmo”, o Palácio encerra todas as sessões da conta, cancela os links de senha e de convite pendentes, avisa os administradores (no sino e, conforme as preferências, no e-mail e no WhatsApp, no assunto “Trilha pública”) e a pessoa, por e-mail, e registra no “Registro de acessos”. A senha não muda e a conta não é desativada. Cada aviso protege uma vez só; do número antigo, uma vez a cada 24 horas.',
      termos: ['não fui eu', 'nao fui eu', 'aviso de segurança', 'sessões encerradas', 'alguém entrou na minha conta', 'número trocado'],
    },
    {
      id: 'assistente-do-whatsapp',
      pergunta: 'O que o assistente do WhatsApp faz?',
      resposta: 'Ligado, ele responde a quem escreve do próprio jeito, consultando o Palácio com as permissões da pessoa: avisos, aprovações, chamados, agenda, colegas, a Central de ajuda e as áreas que ela abre (Financeiro, frota, estoque, portaria). Quem usa a verificação em duas etapas, ou não confirma o número nem entra no Palácio há muito tempo, só lê o que é seu. Trocou o nome de perfil do WhatsApp (ou respondeu “Não fui eu”), o assistente para naquele número até a pessoa confirmar o número de novo: em “Meu perfil”, no WhatsApp, ela toca em “Trocar número” e confirma o mesmo número.',
      termos: ['assistente', 'inteligência artificial', 'ia', 'claude', 'piloto', 'linguagem natural', 'parou no número', 'trocar número'],
    },
    {
      id: 'quanto-custa-o-assistente',
      pergunta: 'Quanto custa o assistente do WhatsApp, e o que acontece se a Anthropic falhar?',
      resposta: 'Cada conversa custa uns poucos centavos de dólar. Os tetos ficam no cartão; aos 80% e aos 100% do teto do espaço, os administradores são avisados. Se a Anthropic falha três vezes em 10 minutos, ele pausa sozinho por 10 minutos; chave recusada, falta de crédito na Anthropic ou modelo inexistente pausam o assistente e viram alerta de integração. Nada do que se escreve fica guardado: só o comando e os números de uso, que o comando “status” também mostra.',
      termos: ['assistente', 'anthropic', 'custo', 'teto', 'crédito', 'pausado', 'alerta de integração'],
    },
    {
      id: 'assistente-faz-acoes',
      pergunta: 'O assistente do WhatsApp pode fazer coisas em nome da pessoa?',
      resposta: 'Só com “Deixar o assistente preparar ações para a pessoa confirmar” marcado no cartão, e sempre por um plano exato, escrito pelo Palácio, feito só com o *confirmo* da pessoa ou o botão Confirmar (o de um plano antigo não vale): votos, mensagens diretas, comentários, chamados novos, assumir, resolver e transferir chamados (quem atende a fila), registrar visitas e responder à portaria, marcar avisos como lidos, decidir despesas e compras e guardar documentos no Drive. Na hora de fazer, o Palácio confere tudo de novo e para no primeiro passo que não der.\n\nA decisão de despesa ou compra, e o plano de quem usa a verificação em duas etapas, terminam no Palácio, por um link de uso único (15 minutos) que faz tudo com a sessão da pessoa. Limites: 3 votos por plano, as mensagens diretas do teto e 20 planos por dia. O recibo traz o “Não fui eu”, e cada passo fica no histórico da atividade.',
      termos: ['assistente', 'plano', 'confirmo', 'ações', 'votar pelo assistente', 'mensagem pelo assistente', 'escrita', 'confirmar no palácio', 'despesa pelo whatsapp', 'não fui eu'],
    },
    {
      id: 'desconectou-sozinho',
      pergunta: 'O número desconectou sozinho. O que faço?',
      resposta: 'Confira o número no painel da Kapso e a chave e o Phone number ID em Integrações. Enquanto estiver desconectado, nada sai pelo WhatsApp; os avisos continuam no sino e no e-mail.',
      termos: ['desconectado', 'caiu', 'parou'],
    },
  ],
  relacionadas: ['/configuracoes', '/perfil', '/notificacoes'],
}

// ----------------------------------------------------------------- Meu perfil

const PERFIL: GuiaDaArea = {
  href: '/perfil',
  paraQueServe: 'Meu perfil reúne a sua conta: foto e dados, o crachá virtual, o e-mail de recuperação, o que chega por e-mail e pelo WhatsApp, a senha e a verificação em duas etapas. Quase tudo o que é da sua conta você resolve aqui, sem depender de um administrador.',
  quemUsa: 'Cada pessoa vê e muda só o próprio perfil. Usuário e coordenação não se mudam aqui: a coordenação é definida pela administração.',
  naPratica: {
    titulo: 'Deixar a conta segura e com a sua cara',
    passos: [
      'No primeiro acesso, a Ana põe uma foto e confere o cargo.',
      'Confirma o e-mail de recuperação, para o “Esqueci minha senha” funcionar.',
      'Liga a verificação em duas etapas com o app de autenticação do celular.',
      'Escolhe o que chega por e-mail e o que fica só no sino.',
    ],
    resultado: 'Você resolve a sua conta sozinho e fica protegido.',
  },
  tour: [
    {
      alvo: 'perfil.identidade',
      titulo: 'A sua conta num lugar só',
      texto: 'Aqui ficam sua foto e seus dados, o e-mail de recuperação, os e-mails de aviso, a senha e a verificação em duas etapas. “Trocar foto” aceita JPEG, PNG ou WebP, e você ajusta o corte antes de salvar.',
      lado: 'bottom',
    },
    {
      alvo: 'perfil.cracha',
      titulo: 'O seu crachá virtual',
      texto: 'O crachá funcional no modelo do Manual de Identidade da Cruz Vermelha Brasileira: frente com foto e nome, verso com os dados e um QR. Quem lê o QR vê se você está ativo na filial. “Baixar para imprimir (PDF)” entrega frente e verso no tamanho de crachá.',
    },
    {
      alvo: 'perfil.email',
      titulo: 'E-mail de recuperação',
      texto: 'Recebe o link de “Esqueci minha senha” e os avisos de segurança da conta. Ele só vale depois de confirmado, pelo link que chega nele.',
    },
    {
      alvo: 'perfil.notificacoes',
      titulo: 'O que chega por e-mail',
      texto: 'Tudo aparece no sino. Aqui você escolhe, por assunto, se também chega por e-mail: “Na hora”, “Resumo diário” ou “Só no sino”. A escolha vale na hora.',
    },
    {
      alvo: 'perfil.whatsapp',
      titulo: 'Avisos no WhatsApp',
      texto: 'Os mesmos avisos do sino, no seu WhatsApp. Para confirmar o número, toque em “Gerar código” e mande o código ao WhatsApp do Palácio pelo botão “Abrir o WhatsApp” (a mensagem vai pronta): a tela confirma sozinha. Dá para pausar e escolher os assuntos.',
    },
    {
      alvo: 'perfil.dados',
      titulo: 'Dados pessoais',
      texto: '“Nome completo” e “Cargo” você corrige aqui, em “Salvar alterações”. “Usuário” e “Coordenação” ficam travados: a coordenação quem muda é a administração.',
    },
    {
      alvo: 'perfil.senha',
      titulo: 'Trocar a senha',
      texto: 'Digite a senha atual e a nova duas vezes. A nova precisa de 10 caracteres ou mais, com letras e números. Ao trocar, as outras sessões abertas são encerradas.',
    },
    {
      alvo: 'perfil.verificacao',
      titulo: 'Verificação em duas etapas',
      texto: 'Com ela, o login pede também o código de 6 dígitos de um app no celular. Cadastre um segundo aparelho para não ficar de fora se perder o celular.',
    },
  ],
  tarefas: [
    {
      id: 'trocar-foto',
      titulo: 'Trocar a sua foto',
      exemplo: 'A Ana escolhe uma foto do celular e ajusta o enquadramento; a foto aparece no Chat, nas pautas e no Diretório.',
      passos: [
        'No alto, toque em “Trocar foto” e escolha uma imagem JPEG, PNG ou WebP.',
        'Em “Ajustar foto”, arraste a imagem para posicionar e use o controle para aproximar. O que fica dentro do círculo é o que aparece.',
        'Toque em “Usar esta foto”.',
      ],
      dica: 'Para voltar às iniciais, toque em “Remover”, ao lado de “Trocar foto”.',
    },
    {
      id: 'usar-o-cracha',
      titulo: 'Mostrar ou imprimir o crachá virtual',
      exemplo: 'Na portaria do evento na Central do Brasil, a Ana mostra o crachá no celular; o segurança lê o QR e vê “Crachá válido: pessoa ativa na filial”, com a foto dela.',
      passos: [
        'Em “Crachá virtual”, confira a frente (foto, nome e cargo) e o verso (dados e QR).',
        'Para mostrar, abra esta tela no celular: quem precisar confere lendo o QR do verso com a câmera.',
        'Para imprimir, toque em “Baixar para imprimir (PDF)”. Saem duas páginas no tamanho de crachá (54 × 86 mm): frente e verso.',
        'Para ver o que aparece para quem lê o QR, toque em “Ver a verificação do QR”.',
      ],
      dica: 'A verificação mostra só nome, função, vínculo e foto — nunca CPF, tipo sanguíneo ou contato. Se você sair da filial, o mesmo QR passa a dizer “Crachá inativo”.',
    },
    {
      id: 'mudar-nome-ou-cargo',
      titulo: 'Mudar o seu nome ou cargo',
      passos: [
        'Em “Dados pessoais”, corrija o “Nome completo” ou o “Cargo”.',
        'Toque em “Salvar alterações”.',
        'As iniciais que aparecem no lugar da foto acompanham o novo nome.',
      ],
      dica: '“Usuário” e “Coordenação” aparecem travados. Para mudar a coordenação, peça à administração.',
    },
    { id: 'confirmar-email', ...CONFIRMAR_O_EMAIL },
    { id: 'escolher-emails-de-aviso', ...ESCOLHER_OS_EMAILS },
    {
      id: 'ligar-whatsapp',
      titulo: 'Receber os avisos no WhatsApp',
      exemplo: 'A Ana confirma o celular dela e desliga “Chat” em “O que chega pelo WhatsApp”: recebe por lá só aprovações, chamados e o resto.',
      passos: [
        'Em “WhatsApp”, digite o seu número com DDD e toque em “Gerar código”. Aparecem um código de 6 números e o número do Palácio.',
        'Toque em “Abrir o WhatsApp”: abre a conversa com o Palácio, com a mensagem e o código prontos. Envie do número que você digitou (no computador, abre o WhatsApp Web). O código vale por 10 minutos.',
        'Volte ao Palácio: em alguns segundos aparece “WhatsApp confirmado”, sem digitar nada. O Palácio também responde por lá.',
        'Em “O que chega pelo WhatsApp”, desmarque os assuntos que você não quer receber por lá.',
      ],
      dica: 'Prefere receber o código? Toque em “Prefiro receber o código pelo WhatsApp” e digite o que chegar; ele só chega se você escreveu ao WhatsApp do Palácio nas últimas 24 horas (ou se a administração tiver aprovado o modelo de código). Se não sair, o código que estava na tela deixa de valer e a tela volta ao número: toque em “Gerar código” de novo. Por lá, responda “menu” para ver as opções. De 22h às 7h os avisos esperam e chegam de manhã, menos os da portaria e os de segurança da conta. “Pausar”, “Trocar número” e “Remover” também ficam aqui; trocar ou remover o número avisa o seu e-mail confirmado, e o número antigo recebe só um recado curto, sem o seu nome.',
    },
    { id: 'trocar-senha', ...TROCAR_A_SENHA },
    { id: 'ativar-verificacao', ...ATIVAR_A_VERIFICACAO },
    {
      id: 'segundo-aparelho',
      titulo: 'Cadastrar um segundo aparelho',
      exemplo: 'O Bruno troca de celular e cadastra o novo aparelho na verificação em duas etapas antes de apagar o antigo.',
      passos: [
        'Com a verificação ativada, toque em “Adicionar outro aparelho”.',
        'Dê ao aparelho um nome diferente dos que já existem (a tela sugere “Celular 2”) e toque em “Gerar QR Code”.',
        'Leia o QR Code no app do outro aparelho, digite o número de 6 dígitos e toque em “Ativar”.',
      ],
      dica: 'Não há códigos de recuperação. Com um segundo aparelho, se você perder o celular, continua entrando sem depender de um administrador.',
    },
    {
      id: 'remover-aparelho',
      titulo: 'Remover um aparelho ou desligar a verificação',
      passos: [
        'Na lista de aparelhos, toque em “Remover” ao lado do que você quer tirar.',
        'Confirme. O aparelho deixa de gerar códigos válidos.',
        'Se era o último, a verificação é desligada e você passa a entrar só com a senha.',
      ],
      dica: 'Se o seu papel é obrigado a usar a verificação, cadastre outro aparelho antes de remover o último.',
    },
    { id: 'sair-da-conta', ...SAIR_DA_CONTA },
  ],
  perguntas: [
    { id: 'para-que-serve-o-email', ...PARA_QUE_SERVE_O_EMAIL },
    {
      id: 'borda-amarela',
      pergunta: 'Por que o quadro do e-mail está com a borda amarela?',
      resposta: 'Porque a sua conta ainda não tem um e-mail de recuperação confirmado. Enquanto for assim, “Esqueci minha senha” só manda o link pelo WhatsApp, se ele estiver confirmado. Cadastre o endereço e abra o link de confirmação que chega nele.',
      termos: ['faixa amarela', 'não confirmado', 'aviso amarelo'],
    },
    {
      id: 'email-antigo-continua',
      pergunta: 'Troquei o e-mail, mas o antigo continua aparecendo. Por quê?',
      resposta: 'O endereço novo só passa a valer quando você abre o link que chegou nele e toca em “Confirmar este e-mail” (o link vale por 48 horas). Até lá aparece “Aguardando confirmação de …”, e o anterior continua valendo. Depois da troca, o endereço antigo, se estava confirmado, recebe um aviso.',
      termos: ['trocar e-mail', 'Aguardando confirmação', 'e-mail novo'],
    },
    {
      id: 'cracha-dados',
      pergunta: 'De onde vêm os dados do meu crachá? Algo está errado.',
      resposta: 'Da sua ficha em Recursos humanos, se você é da equipe contratada (cargo, setor, admissão e CPF); senão, do seu cadastro de voluntário, se a sua conta estiver ligada a ele; senão, do seu perfil (nome, cargo e coordenação). A foto é a do perfil. Nome e cargo do perfil você corrige aqui mesmo; o que vem do RH ou do cadastro de voluntário, peça a quem cuida dele.',
      termos: ['crachá', 'cracha', 'identificação', 'dados errados', 'admissão', 'cpf no crachá'],
    },
    {
      id: 'cracha-fator-rh',
      pergunta: 'Por que o “Fator RH” do meu crachá diz “Não informado”?',
      resposta: 'O tipo sanguíneo é dado de saúde e só aparece no seu próprio crachá quando está no seu cadastro de voluntário. A ficha do RH não guarda tipo sanguíneo. Ele nunca aparece para quem lê o QR.',
      termos: ['tipo sanguíneo', 'sangue', 'fator rh', 'crachá'],
    },
    {
      id: 'usuario-travado',
      pergunta: 'Por que não consigo mudar o meu usuário nem a coordenação?',
      resposta: 'O usuário é o seu nome de login: ele é definido quando o acesso é criado e não muda depois, nem pela administração. A coordenação é definida pela administração, em “Usuários e permissões”.',
      termos: ['campo bloqueado', 'setor', 'login', 'nome de usuário'],
    },
    {
      id: 'senha-atual-nao-confere',
      pergunta: 'Aparece “A senha atual não confere”. O que faço?',
      resposta: 'Confira a senha com que você entra hoje; o ícone de olho, no campo “Senha atual”, mostra o que foi digitado. Se esqueceu, saia e use “Esqueci minha senha” na tela de entrada, ou peça à administração uma senha nova.',
      termos: ['A senha atual não confere', 'senha errada'],
    },
    {
      id: 'senha-recusada',
      pergunta: 'Por que a minha senha nova foi recusada?',
      resposta: 'A senha nova precisa de pelo menos 10 caracteres (e no máximo 72), com letras e números. Não pode conter o seu usuário nem o seu nome, não pode ser um caractere repetido nem uma senha comum demais, e precisa ser diferente da atual.\n\nO aviso embaixo dos campos diz o que falta enquanto você digita.',
      termos: ['A senha precisa de pelo menos 10 caracteres', 'Use letras e números na senha', 'Essa senha é comum demais', 'A senha não pode conter o nome de usuário', 'A senha não pode conter o seu nome', 'A nova senha precisa ser diferente da atual', 'A confirmação não confere'],
    },
    {
      id: 'desconectado-apos-trocar',
      pergunta: 'Troquei a senha e fui desconectado no celular. É normal?',
      resposta: 'É. Ao trocar a senha, todas as outras sessões abertas são encerradas, para que quem tivesse a senha antiga saia também. Entre de novo com a senha nova.',
      termos: ['sessão encerrada', 'deslogado', 'saiu sozinho'],
    },
    { id: 'resumo-diario', ...RESUMO_DIARIO },
    {
      id: 'so-no-sino',
      pergunta: 'Com “Só no sino” ou com o WhatsApp pausado, eu deixo de receber algum aviso?',
      resposta: 'Não. Tudo continua aparecendo no sino e em “Notificações”; só deixa de chegar por e-mail (ou pelo WhatsApp).\n\nOs avisos de segurança da conta chegam sempre no seu e-mail confirmado e no seu WhatsApp confirmado, pausado ou não, até de madrugada: senha trocada, verificação em duas etapas, papel mudado, conta desativada, acesso de um aparelho ou país novo, entrada bloqueada por tentativas erradas e WhatsApp trocado ou removido. Quando o número é trocado ou removido, o aviso vai ao e-mail confirmado; o número antigo, que pode já ser de outra pessoa, recebe só um recado curto, sem o seu nome (e, se foi a administração que removeu, nem isso). Se um desses avisos fala de algo que você não fez, responda “NÃO FUI EU” no WhatsApp (confirmando, o Palácio encerra todas as sessões da conta e avisa a administração), troque a sua senha aqui e fale com a administração.',
      termos: ['desligar e-mails', 'parar de receber e-mail', 'sino', 'whatsapp pausado', 'chegou mesmo pausado', 'aviso de segurança', 'WhatsApp da conta trocado', 'WhatsApp da conta removido', 'não fui eu'],
    },
    {
      id: 'preferencia-padrao',
      pergunta: 'Nunca mexi nas preferências. O que está valendo?',
      resposta: '“Na hora”, em todos os assuntos. Mas o e-mail só sai se o seu e-mail de recuperação estiver confirmado, e, se você estiver com o Palácio Virtual aberto, o aviso que você não abrir vai para o resumo do dia em vez de sair na hora.',
      termos: ['padrão', 'e-mail não chegou', 'na hora'],
    },
    {
      id: 'ultimo-aparelho',
      pergunta: 'Por que não consigo remover o meu último aparelho?',
      resposta: 'Para o seu papel, a verificação em duas etapas é obrigatória. Cadastre outro aparelho com “Adicionar outro aparelho” e depois remova o antigo.',
      termos: ['Para o seu papel a verificação é obrigatória', 'desligar verificação', '2fa obrigatória'],
    },
    {
      id: 'perdi-o-celular',
      pergunta: 'Perdi o celular com o app autenticador. Como entro?',
      resposta: 'Se você cadastrou um segundo aparelho, use o código dele. Se não, na tela do código toque em “Perdi ou troquei de celular — avisar os administradores”: alguém da administração confirma com você e tira a verificação da sua conta. Depois, cadastre o app no celular novo aqui.',
      termos: ['celular novo', 'troquei de celular', 'código do app', '2fa'],
    },
    {
      id: 'whatsapp-nao-confirmou',
      pergunta: 'Mandei o código pelo WhatsApp e não confirmou. O que faço?',
      resposta: 'Confira três coisas: a mensagem saiu do mesmo número que você digitou (quem tem dois WhatsApps no celular costuma mandar do outro); o código é o que está na tela agora (só o último vale, por 10 minutos); e foi para o número do Palácio que aparece na tela. O Palácio responde por lá: “não confere” é código errado (são 5 tentativas), e “já está confirmado em outra conta” quer dizer que o número está na conta de outra pessoa no Palácio (se era de alguém que passou o celular adiante, a administração tira de lá).\n\nSe aparecer “O código não vale mais”, toque em “Gerar outro código”. Sem o botão “Abrir o WhatsApp”, escreva o código numa mensagem para o número do Palácio.',
      termos: ['não confirmou', 'código do whatsapp', 'gerar código', 'abrir o whatsapp', 'O código não vale mais', 'Esse código não confere', 'confirmar número'],
    },
    {
      id: 'o-que-faz-o-whatsapp',
      pergunta: 'O que dá para fazer pelo WhatsApp do Palácio?',
      resposta: 'Depois de confirmar o número aqui, mande “menu” para o número do Palácio e toque em “Ver as opções”, ou responda com o número: “1” os avisos que você não abriu, “2” marca todos como lidos, “3” pausa ou retoma os avisos, “4” a sua agenda de hoje e amanhã, “5” os seus chamados abertos (e os da fila, para quem atende) e “6” o que espera o seu voto.\n\nPara uma dúvida, escreva “ajuda” e a pergunta (“ajuda como troco a senha”): a resposta vem da Central de ajuda, só das áreas que você abre. Cada área entra no menu de quem a tela dela deixa: “portaria”, “financeiro”, “presença” (a chamada da ação de hoje), “veículos”, “saída” e “retorno” (a Frota) e “estoque” e o material; administradores têm “status” e “fila”.\n\nAs perguntas por lá vêm com botões ou lista: tocar é o mesmo que digitar. Os avisos também se respondem por lá; fotos viram envio e documentos, o Drive: veja as perguntas seguintes.',
      termos: ['bot', 'menu do whatsapp', 'agenda pelo whatsapp', 'chamados pelo whatsapp', 'dúvida pelo whatsapp', 'botões do whatsapp', 'ver as opções', 'portaria pelo whatsapp', 'quem está aqui', 'presença pelo whatsapp', 'frota pelo whatsapp', 'estoque pelo whatsapp'],
    },
    {
      id: 'responder-pelo-whatsapp',
      pergunta: 'Como respondo um aviso pelo WhatsApp?',
      resposta: 'Responda a própria mensagem do aviso no WhatsApp (segure a mensagem e toque em “Responder”): num aviso de chamado, do Chat ou de mensagem, o texto entra no chamado ou na conversa com o seu nome. No aviso de aprovação, responda “aprovar” (o Palácio manda a conferência do setor e você toca em “Confirmo”) ou “ajustes:” e o que precisa mudar. Ofício não se assina por lá: o aviso traz o link do Palácio. Para abrir um chamado, escreva “chamado:” e o problema; o Palácio pergunta a equipe, o assunto, o quanto atrapalha e se quer detalhar (“pular” abre só com o que já disse). Quem atende a fila também assume, resolve e transfere por lá (ajuda de Chamados).\n\nNa ficha da portaria, toque no botão ou responda “1” (pode subir), “2” (aguarde) ou “3” (não posso agora), com um recado depois do número se quiser. Se só uma visita espera por você, vale mandar o número sem responder a mensagem.',
      termos: ['aprovação pelo whatsapp', 'responder pelo whatsapp', 'abrir chamado pelo whatsapp', 'votar pelo whatsapp', 'portaria pelo whatsapp', 'pode subir', 'assumir chamado pelo whatsapp', 'resolver chamado pelo whatsapp'],
    },
    {
      id: 'fotos-pelo-whatsapp',
      pergunta: 'Dá para mandar fotos ou guardar documentos pelo WhatsApp?',
      resposta: 'Dá. Fotos e vídeos mandados para o número do Palácio viram um envio para a comunicação: mande todos, escreva “pronto” e responda o título e se as pessoas autorizaram o uso da imagem. Arquivos de até 64 MB; maiores, pelo link de envio.\n\nCom o Google Drive conectado pela administração, um documento (PDF, planilha, texto ou apresentação) com a legenda “guardar em Financeiro/2026” vai para a pasta “Palácio – Arquivos”, que é criada se não existir, e a resposta traz o link. Sem a legenda, o Palácio pergunta a pasta; com o assistente ligado, dá para dizer do seu jeito, e só o *confirmo* guarda. Cada pessoa guarda só sob a pasta do próprio setor; quem administra, em qualquer lugar. Com a verificação em duas etapas, isso fica de fora.',
      termos: ['fotos pelo whatsapp', 'envio pelo whatsapp', 'vídeo pelo whatsapp', 'mandar fotos', 'google drive', 'guardar documento', 'guardar em', 'pdf pelo whatsapp', 'pasta do setor'],
    },
    {
      id: 'whatsapp-com-verificacao',
      pergunta: 'Por que o WhatsApp não me deixa responder, e o voto vem com um link?',
      resposta: 'Porque a sua conta usa a verificação em duas etapas (ou o seu papel é obrigado a usar), e o WhatsApp não pede o código do app autenticador. Para quem é assim, o WhatsApp consulta (avisos, agenda, chamados, aprovações, visitas da portaria, veículos, saldo do estoque e dúvidas), abre chamado e responde à portaria (1, 2 ou 3).\n\nPara votar, responda o aviso de aprovação com “aprovar” ou “ajustes:”, como sempre: chega um link “Confirme no Palácio”, e o voto se confirma lá, depois do código do app. As decisões do “financeiro” vêm do mesmo jeito. Responder os outros avisos, atender chamados (assumir, resolver, transferir), registrar visitas, marcar presença, registrar saída e retorno de veículo e mandar fotos de uma ação ficam no Palácio (as fotos, pelo link de envio); guardar documentos no Google Drive pelo WhatsApp também fica de fora.',
      termos: ['verificação em duas etapas', 'não deixa responder', 'não consigo votar pelo whatsapp', '2fa whatsapp', 'confirme no palácio'],
    },
    {
      id: 'perfil-publico',
      pergunta: 'Qual a diferença entre “Meu perfil” e o perfil público?',
      resposta: '“Meu perfil” cuida da conta: foto, nome, cargo, e-mails, senha e segurança. “Ver meu perfil público →” abre a sua página no Diretório, a que a equipe vê, com apresentação e contatos; essa página só você edita.',
      termos: ['perfil público', 'diretório', 'apresentação', 'contatos'],
    },
  ],
  relacionadas: ['/notificacoes', '/pessoas'],
}

// -------------------------------------------------------------------- Voz

const VOZ: GuiaDaArea = {
  href: '/configuracoes/voz',
  paraQueServe: 'Voz dá à filial uma voz própria, pela ElevenLabs. Com ela ligada, as matérias publicadas no site ganham o “Ouça esta matéria”, e o assistente do WhatsApp responde também em áudio a quem falou com ele por áudio ou escreveu pedindo o áudio. Os dois usos começam desligados e ligam separados.',
  quemUsa: 'Só administradores abrem esta aba. Quem publica matérias não precisa fazer nada: com a narração ligada, o áudio sai junto com a página.',
  naPratica: {
    titulo: 'A matéria que também se ouve',
    passos: [
      'A administração guarda a chave da ElevenLabs no cartão “ElevenLabs (voz da instituição)”, em Integrações.',
      'Nesta aba, escolhe a voz, ouve a amostra em português e marca “Narrar as matérias do site”.',
      'A Carla publica a matéria da campanha de inverno. A página sai com o “Ouça esta matéria” logo abaixo do título.',
      'Quem lê pelo celular no ônibus toca no play e ouve a matéria inteira; quem tem pressa toca em “1,5×” ou “2×” para acelerar.',
    ],
    resultado: 'A matéria chega também a quem enxerga mal, a quem lê com dificuldade e a quem está com as mãos ocupadas.',
  },
  tour: [
    {
      titulo: 'A voz da instituição',
      texto: 'Aqui a administração escolhe a voz da filial e onde ela fala: nas matérias do site e nas respostas em áudio do WhatsApp.',
    },
    {
      alvo: 'voz.escolha',
      titulo: 'Voz e modelo',
      texto: 'As vozes são as da conta da ElevenLabs. A amostra da própria ElevenLabs não gasta crédito; “Ouvir em português com este modelo” gasta uns 100 caracteres.',
      seAusente: 'pular',
    },
    {
      alvo: 'voz.materias',
      titulo: 'Narrar as matérias',
      texto: 'Ligado, publicar ou republicar uma matéria gera o áudio e a página ganha o “Ouça esta matéria”. Republicar sem mudar o texto não gasta crédito de novo.',
      seAusente: 'pular',
    },
    {
      alvo: 'voz.whatsapp',
      titulo: 'Áudio no WhatsApp',
      texto: 'Ligado, quem fala com o assistente por áudio recebe a resposta por escrito e, logo depois, o começo dela falado. Quem escreve pedindo “me explica por áudio” ouve mais, até cerca de um minuto. Links, códigos e planos ficam só no texto.',
      seAusente: 'pular',
    },
  ],
  tarefas: [
    {
      id: 'ligar-a-voz',
      titulo: 'Ligar a voz da instituição',
      exemplo: 'A administração cola a chave da ElevenLabs, escolhe uma voz feminina pronta, ouve a amostra e liga a narração das matérias numa segunda de manhã.',
      quem: 'Só administradores',
      passos: [
        'Em elevenlabs.io → Developers → API keys, crie uma chave com acesso a “Text to Speech” e “Voices”.',
        'Em Integrações, no cartão “ElevenLabs (voz da instituição)”, cole a chave e toque em “Salvar no cofre”. O Palácio testa a chave antes de guardar.',
        'Abra a aba “Voz”, escolha a voz e o modelo e toque em “Ouvir em português com este modelo”.',
        'Marque onde a voz fala (as matérias, o WhatsApp ou os dois) e toque em “Salvar a voz”. Vale na próxima publicação ou na próxima mensagem.',
      ],
      dica: 'Use uma voz pronta da ElevenLabs ou uma criada para a filial. Voz clonada de uma pessoa real só com a autorização dela por escrito, e nunca imitando alguém.',
    },
    {
      id: 'dar-voz-a-materia-antiga',
      titulo: 'Dar voz às matérias que já estavam no ar',
      quem: 'Administradores (todas de uma vez) ou quem publica (uma a uma)',
      passos: [
        'Todas de uma vez: com a narração ligada, abra Configurações → Site e toque em “Regerar e narrar as que faltam”. Confirme.',
        'A tela mostra a barra de avanço, a matéria da vez, o tempo decorrido, quanto falta e cada matéria que terminou (narrada, regerada, pulada ou com falha). Narrar leva perto de um minuto por matéria; deixe a aba aberta até o fim.',
        'Uma a uma: abra a publicação da matéria e toque em “Atualizar a página no site”. A página volta no mesmo endereço, agora com o “Ouça esta matéria”.',
      ],
      dica: 'O que já tem áudio não é narrado de novo, então rodar outra vez só completa o que faltou. O “Regerar” comum mantém os áudios que existem, mas não cria novos: assim ele não gasta crédito em lote. Matéria editada depois da última publicação fica de fora até ser republicada pela própria tela.',
    },
  ],
  perguntas: [
    {
      id: 'materia-sem-audio',
      pergunta: 'Por que a matéria saiu sem o “Ouça esta matéria”?',
      resposta: 'O aviso da publicação diz o motivo, em “Ficou fora da página: a narração em áudio (…)”. Os mais comuns: a conta da ElevenLabs está sem créditos, a chave foi recusada, a voz não está mais na conta, ou a matéria passa de 30 mil caracteres. Sem aviso nenhum, a narração está desligada nesta aba (ou falta a chave em Integrações). Corrigido o motivo, republique a matéria.',
      termos: ['sem áudio', 'ouça esta matéria', 'narração', 'não narrou', 'elevenlabs', 'créditos'],
    },
    {
      id: 'audio-quem-ouviu',
      pergunta: 'Como sei quantas pessoas ouviram o áudio de uma matéria?',
      resposta: 'No Google Analytics do site, nos eventos de cada página da matéria: audio_play (apertou o play), audio_25, audio_50 e audio_75 (ouviu um quarto, metade e três quartos) e audio_completo (ouviu até o fim). Conta só o que tocou de verdade: arrastar a barra até o fim não vale como ouvido. audio_velocidade diz quem trocou a velocidade. As matérias publicadas antes de 06/11/2026 só passam a medir depois de “Regerar as páginas das matérias”, em Configurações → Site.',
      termos: ['quem ouviu', 'ouviram', 'audiência do áudio', 'métrica do áudio', 'analytics', 'play', 'reproduções'],
    },
    {
      id: 'audio-gasta-credito',
      pergunta: 'Quanto crédito a voz gasta?',
      resposta: 'A ElevenLabs cobra por caractere. Uma matéria de 4 mil caracteres gasta uns 4 mil na primeira publicação; republicar sem mudar o texto não gasta nada, porque o áudio que está no ar é reaproveitado. Mudou o texto, a voz ou o modelo, o áudio é gerado de novo. No WhatsApp, a voz lê só o começo da resposta (até uns 350 caracteres, e avisa que o restante está no texto), num modelo que gasta metade do crédito. Quando a pessoa pediu o áudio por escrito (“me explica por áudio”), ela lê mais, até uns 900 caracteres. Sai só para quem mandou áudio ou pediu por escrito, no máximo 15 por pessoa e 150 no total por dia.',
      termos: ['crédito', 'custo', 'caracteres', 'saldo', 'preço da voz'],
    },
    {
      id: 'audio-no-whatsapp',
      pergunta: 'Quando o WhatsApp responde em áudio?',
      resposta: 'Só quando quatro coisas valem juntas: o assistente está ligado para a pessoa (Configurações → WhatsApp), “Responder em áudio no WhatsApp” está ligado aqui, a pessoa falou por áudio ou escreveu pedindo a resposta em áudio (“me explica por áudio”, “responde em áudio”), e a resposta é uma resposta comum do assistente, com pelo menos uns 60 caracteres. A resposta escrita sai sempre antes e vale sozinha. Para quem mandou áudio, o áudio lê só o começo dela (até uns 350 caracteres) e termina com “O restante está na mensagem escrita”; para quem pediu por escrito, lê até uns 900 caracteres. Plano para confirmar, pergunta com opções, link e código ficam só no texto. Cada pessoa recebe no máximo 15 áudios por dia, e o espaço todo, 150; depois disso, só o texto até a meia-noite. O áudio nunca confirma nada, e o “confirmo” falado também não vale.',
      termos: ['áudio no whatsapp', 'mensagem de voz', 'responder em áudio', 'voz no whatsapp', 'resposta falada'],
    },
    {
      id: 'voz-e-privacidade',
      pergunta: 'O que vai para a ElevenLabs?',
      resposta: 'Só o texto que vira voz: o da matéria publicada (que já é público) e, com o áudio no WhatsApp ligado, o texto da resposta do assistente, que pode citar colegas, chamados e avisos. A ElevenLabs guarda o histórico dos áudios na conta; dá para apagar o histórico no painel dela. A página da matéria avisa que a narração é feita com voz gerada por inteligência artificial.',
      termos: ['privacidade', 'elevenlabs', 'dados', 'lgpd', 'histórico'],
    },
  ],
  relacionadas: ['/configuracoes', '/configuracoes/whatsapp'],
}

// ------------------------------------------------------------ Google Ads

const GOOGLE_ADS: GuiaDaArea = {
  href: '/configuracoes/google-ads',
  paraQueServe: 'Google Ads mostra a conferência diária da conta do Google Ad Grants, a verba de anúncios que o Google doa à filial. Toda manhã de dia útil, às 8h07, o Palácio confere a taxa de cliques contra o mínimo de 5% do programa, o gasto de ontem, as palavras e buscas que atrapalham, os anúncios barrados e quem mexeu na conta. No fim vem uma sugestão só.',
  quemUsa: 'Só administradores abrem esta aba e recebem o aviso. O Palácio só lê a conta: qualquer mudança, como pausar uma palavra, é feita por uma pessoa no painel do Google Ads.',
  naPratica: {
    titulo: 'A taxa que caiu num fim de semana',
    passos: [
      'Na segunda, às 8h07, o Palácio confere a conta: a taxa de cliques de domingo ficou em 4,2%, abaixo dos 5% do Grants.',
      'A administração recebe o aviso “Google Ads: precisa de atenção” no celular, com a sugestão: pausar três palavras do guia do El Niño que quase ninguém clica.',
      'Ela abre esta aba, confere a lista e pausa as três no painel do Google Ads.',
      'Na terça, a conferência volta com “Tudo certo” e a taxa de ontem em 5,3%.',
    ],
    resultado: 'A conta não corre o risco de ser suspensa por dois meses seguidos abaixo de 5%.',
  },
  tour: [
    {
      titulo: 'A conferência diária do Google Ads',
      texto: 'Aqui fica o resultado da conferência da conta do Ad Grants, feita toda manhã de dia útil. O Palácio só lê a conta; quem muda alguma coisa é uma pessoa, no painel do Google.',
    },
    {
      alvo: 'google-ads-conferencia.agora',
      titulo: 'Conferir agora',
      texto: 'Faz a mesma conferência na hora, sem esperar a manhã seguinte. Leva até um minuto e não avisa ninguém.',
      seAusente: 'pular',
    },
    {
      alvo: 'google-ads-conferencia.veredito',
      titulo: 'Tudo certo ou precisa de atenção',
      texto: 'O resumo do dia, com o motivo de cada alerta e a única sugestão que vale fazer primeiro.',
      seAusente: 'pular',
    },
    {
      alvo: 'google-ads-conferencia.taxa',
      titulo: 'A taxa de cliques',
      texto: 'De cada 100 vezes que um anúncio aparece, quantas pessoas clicam. O Grants exige 5% no mês; em vermelho, o que está abaixo.',
      seAusente: 'pular',
    },
    {
      alvo: 'google-ads-conferencia.palavras',
      titulo: 'As palavras que puxam para baixo',
      texto: 'As palavras ligadas que apareceram mais de 100 vezes na semana com menos de 3% de cliques, da que mais pesa para a que menos pesa.',
      seAusente: 'pular',
    },
  ],
  tarefas: [
    {
      id: 'agir-na-conferencia-do-google-ads',
      titulo: 'Agir quando a conferência pede atenção',
      exemplo: 'A conferência de segunda diz: pausar “previsao el nino” (2,7%) e “el nino quando acaba” (0,8%). A semana iria de 4,3% para 5,1%.',
      quem: 'Só administradores',
      passos: [
        'Toque no aviso “Google Ads: precisa de atenção” ou abra Configurações › Google Ads.',
        'Leia “O que fazer”: é a sugestão que mais ajuda, com os números de ontem.',
        'Abra o painel do Google Ads (ads.google.com) com a conta da filial e faça a mudança: pausar a palavra, corrigir o anúncio ou bloquear a busca.',
        'No dia seguinte, confira aqui se a taxa voltou para cima de 5%. Para ver na hora, toque em “Conferir agora”.',
      ],
      dica: 'Pausar não apaga: para desfazer, basta ligar a palavra de novo no painel do Google Ads.',
    },
  ],
  perguntas: [
    {
      id: 'por-que-5-por-cento',
      pergunta: 'Por que 5% de taxa de cliques?',
      resposta: 'É regra do Google Ad Grants: a conta precisa ter pelo menos 5% de cliques por vez que o anúncio aparece, em cada mês. Se ficar dois meses seguidos abaixo, o Google suspende a conta até ela ser corrigida. Por isso a conferência olha ontem, a semana e o mês.',
      termos: ['ctr', 'taxa de cliques', 'grants', 'suspensão', 'mínimo', 'cinco por cento'],
    },
    {
      id: 'conferencia-nao-rodou',
      pergunta: 'A conferência diz que não rodou. O que faço?',
      resposta: 'A frase em vermelho diz o motivo. Se a autorização expirou, reconecte em Configurações › E-mail dos setores › 7. Google Ads. Se o Google diz que o projeto não tem acesso à API, é preciso pedir o acesso Explorer no Google Cloud (veja “Conectar o Google Ads”). O aviso dessa falha chega uma vez só, não todo dia.',
      termos: ['erro', 'falhou', 'não rodou', 'explorer', 'acesso à api', 'expirou'],
    },
    {
      id: 'conferencia-muda-a-conta',
      pergunta: 'A conferência mexe nos anúncios?',
      resposta: 'Não. Ela só lê a conta do Google Ads. Toda mudança é feita por uma pessoa no painel do Google, depois de olhar a sugestão.',
      termos: ['pausa sozinho', 'automático', 'altera', 'muda'],
    },
  ],
  relacionadas: ['/configuracoes'],
}

export const guias: GuiaDaArea[] = [ACESSOS, USUARIOS, CONFIGURACOES, WHATSAPP, VOZ, GOOGLE_ADS, PERFIL]
