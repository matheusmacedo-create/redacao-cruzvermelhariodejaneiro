# Coleta de fotos do Acervo 2026 pelo WhatsApp

Voluntários, alunos e equipe encaminham fotos e vídeos de 2026 ao número do
Palácio no WhatsApp. Cada arquivo vai sozinho para a pasta
`Acervo 2026/_entrada` do Google Drive e ganha uma linha na planilha de
controle. A pessoa não precisa escrever nada: no máximo, toca num botão.

Escrito em 14/12/2026. Código: `lib/whatsapp/coleta.ts` (banco, Kapso e
Google), `coleta-nucleo.ts` (o caminho de cada mídia) e `coleta-regras.ts`
(regras puras). Simulação: `npx tsx scripts/conferir-coleta.ts`.

## Privacidade (LGPD)

- A pasta e a planilha são INTERNAS. Acesso restrito, sem link público.
- Não expor telefone em logs públicos. O log da coleta traz só os quatro
  últimos dígitos, o tipo e o tamanho do arquivo.
- Nada desse fluxo torna conteúdo público. Isso será outra etapa, com triagem.

A planilha tem telefone e nome de perfil de quem mandou: compartilhe só com
quem faz a triagem.

## O que muda no número, e o que não muda

**Não muda:** mensagem só de texto, áudio, PDF e os outros documentos seguem o
bot de sempre. A foto do visitante na portaria, a foto do rosto no cadastro de
colaborador e a resposta citando um aviso também.

**Muda, só com a coleta ligada:** foto, vídeo e documento que é imagem ou vídeo
vão para a coleta. Vale para quem não é da equipe (que antes recebia só a
apresentação) e para a equipe. Para a equipe, o envio de fotos para a
comunicação pelo WhatsApp fica em pausa; o envio pela tela "Enviar ação"
continua igual. Desligou a coleta, tudo volta ao que era.

## O caminho de uma foto

1. O webhook responde 200 na hora e processa depois da resposta.
2. A mensagem é registrada em `acervo_coleta_entradas`. O `message_id` é único:
   a entrega repetida para aqui, sem baixar nem subir nada de novo.
3. O arquivo é baixado da Kapso na hora (o link vence em minutos) e passa em
   partes de 8 MiB para o Drive, sem ficar inteiro na memória. Três tentativas,
   com espera de 1 s e 2 s.
4. O nome é `AAAA-MM-DD_HHMMSS_<telefone>_<seq>.<ext>`, no horário de São
   Paulo. `seq` é o contador do banco, com seis dígitos: nunca repete, então um
   arquivo nunca sobrescreve outro.
5. A linha entra na aba `entradas` da planilha. Falhou tudo: a linha entra com
   `status = erro` e o motivo. Nenhuma mídia some em silêncio.
6. Depois de 30 s sem chegar arquivo novo do mesmo número, o lote fecha e sai
   UMA resposta. Quem fecha é o processo que trouxe a última mídia; o banco
   garante que é um só.

### Respostas

| Situação | Mensagem |
| --- | --- |
| Primeiro lote do número | "Recebido, obrigado! 🙏 Chegaram N arquivo(s)." com a dica do HD, e a pergunta "Essas fotos são deste ano (2026)?" com os botões "Sim, são de 2026" e "Não, são antigas" |
| Lotes seguintes | "Recebido ✅ N arquivo(s). Obrigado!" A pergunta volta só se a última pergunta feita ficou sem resposta |
| Toque no botão | Preenche `eh_2026` em todas as linhas do lote mais recente sem resposta e responde "Anotado, obrigado! ❤️" |
| Nenhum arquivo do lote foi guardado | Pede para enviar de novo daqui a pouco |

Tudo sai dentro da janela de 24 h aberta pela própria mensagem da pessoa: sem
modelo (template).

### Colunas da planilha (aba `entradas`)

`message_id | recebido_em | telefone | nome_perfil_whatsapp | tipo | mime |
tamanho_bytes | legenda | encaminhada | arquivo_drive_id | link_drive | lote_id |
eh_2026 | status | erro`

`tipo` é `image`, `video` ou `document` (foto ou vídeo mandado como documento,
sem a compressão do WhatsApp). `encaminhada` só é preenchida quando a Meta
informa. Os valores entram como texto: legenda nenhuma vira fórmula.

### O que a rotina retoma

`rotinaDaColeta` roda na rotina diária do WhatsApp e, em doses pequenas, no fim
de cada entrega do webhook:

- lote que ninguém fechou (o servidor caiu durante a espera);
- arquivo que não foi guardado: tenta de novo pelo id da mídia e atualiza a
  linha da planilha;
- linha que não entrou na planilha (o Google recusou na hora).

### Limites

- 300 arquivos por número em 24 h. Acima disso o arquivo não é baixado, e a
  linha entra com `status = erro`.
- 100 MB por arquivo (o teto da própria Meta).
- Janela do lote: de 5 a 120 s (padrão 30).

## Preparar o Google: o caminho curto (Drive já conectado)

Se o Palácio já tem o Google Drive conectado (Configurações → E-mail dos setores → Google Drive), **não
é preciso conta de serviço nem mexer no Google Cloud**. A coleta usa essa mesma conexão:

- No cartão "Coleta de fotos do acervo", o botão **Criar a pasta e a planilha** cria
  `Palácio – Arquivos/Acervo 2026/_entrada` e a planilha "Acervo 2026 – controle da coleta" (aba
  `entradas`, com o cabeçalho), e guarda os dois ids na configuração. A rotina faz o mesmo sozinha quando
  encontra a configuração salva sem pasta ou sem planilha (`prepararDestinoDaColeta`).
- A pasta e a planilha nascem privadas, na conta do Google conectada. Para a equipe de triagem ver,
  compartilhe a pasta "Acervo 2026" **com pessoas específicas**, nunca com "qualquer pessoa com o link".
- A conexão tem o escopo `drive.file`: o Palácio só enxerga o que ele mesmo criou. Por isso, neste modo,
  não adianta colar o endereço de uma pasta ou planilha feita à mão.
- A planilha depende da API do Google Planilhas ativada no projeto do Google Cloud do cliente OAuth do
  Palácio. Se não estiver, o erro aparece no botão e no log (`[coleta] o destino da coleta não foi preparado`),
  a planilha não é criada e a coleta não atende ninguém (fotos e vídeos seguem o caminho de antes) até a
  API ser ativada.

Com uma conta de serviço guardada no cofre (`google_acervo`), ela vale primeiro, e o caminho é o da seção
seguinte (Drive compartilhado).

## Preparar o Google com conta de serviço (Drive compartilhado)

1. **Projeto e APIs.** No Google Cloud, num projeto da Cruz Vermelha Brasileira
   Rio de Janeiro, ative a **Google Drive API** e a **Google Sheets API**.
2. **Conta de serviço.** Em IAM e administrador → Contas de serviço, crie uma
   conta (por exemplo, `acervo-coleta`). Não precisa de papel no projeto. Em
   Chaves → Adicionar chave → JSON, baixe o arquivo.
3. **Guardar a chave no cofre.** No Palácio, Configurações → Integrações,
   cartão "Google (conta de serviço do acervo: Drive e Planilhas)": cole o
   conteúdo do JSON e toque em "Salvar no cofre". A chave nunca vai em chat,
   e-mail, código ou variável da Vercel. Depois de salva, apague o arquivo
   baixado.
4. **Drive compartilhado.** Crie um Drive compartilhado (não "Meu Drive": conta
   de serviço não tem espaço próprio, e o envio falharia). Dentro dele, a pasta
   `Acervo 2026` e, nela, `_entrada`. Em Gerenciar membros, adicione o e-mail
   da conta de serviço como **Gestor de conteúdo**.
5. **Planilha.** Crie a planilha de controle com uma aba chamada `entradas`.
   Compartilhe com o e-mail da conta de serviço como **Editor**.
6. **Sem link público.** Na pasta e na planilha, o acesso geral fica
   "Restrito".

## Ligar, testar e desligar

Tudo em Configurações → WhatsApp, cartão "Coleta de fotos do acervo". Vale a
partir da próxima mensagem, sem deploy.

1. Cole o endereço da pasta `_entrada` e o da planilha. Salve.
2. Toque em "Testar pasta e planilha". O teste confere o acesso e grava o
   cabeçalho na aba `entradas` se ela estiver vazia.
3. **Piloto:** escreva o seu número no campo do piloto, marque "Coleta ligada"
   e salve. Mande uma foto ao número do Palácio e confira a pasta, a planilha e
   a resposta.
4. **Abrir para todos:** apague os números do piloto e salve.
5. **Desligar:** desmarque "Coleta ligada" e salve. Fotos e vídeos voltam ao
   caminho de antes na mensagem seguinte. O que já foi guardado fica onde está.

## Checklist de deploy

- [ ] Migração `20261214120000_cvrj_acervo_coleta.sql` aplicada em produção
      (as três tabelas `acervo_coleta_*`, com RLS e sem acesso para usuário
      comum). A coleta nasce desligada.
- [ ] Código publicado (merge na `main`).
- [ ] APIs do Drive e do Planilhas ativadas no projeto do Google.
- [ ] Chave da conta de serviço no cofre (Integrações).
- [ ] Conta de serviço como Gestor de conteúdo no Drive compartilhado e Editor
      na planilha.
- [ ] Pasta e planilha com acesso "Restrito".
- [ ] Endereços salvos no cartão e "Testar pasta e planilha" com resposta verde.
- [ ] Piloto com um número: 1 foto, várias fotos de uma vez, 1 vídeo, 1 foto
      como documento, toque no botão. Conferir pasta, planilha e respostas.
- [ ] Mensagem só de texto ao número: o bot responde como antes.
- [ ] Piloto apagado, coleta aberta para todos.
- [ ] Mensagem de divulgação enviada com o número certo.

## Testes

`npx tsx scripts/conferir-coleta.ts` simula, com Kapso, Drive, planilha e banco
de mentira: 1 foto; 30 fotos em sequência (uma resposta só); vídeo; foto como
documento; webhook duplicado; toque no botão; mensagem só de texto (não entra
na coleta); Drive falhando duas e três vezes; arquivo grande demais; planilha
fora do ar; teto diário; duas pessoas ao mesmo tempo.

Não coberto pela simulação, só pelo piloto em produção: o download real na
Kapso, o envio real ao Drive compartilhado e a escrita real na planilha.
