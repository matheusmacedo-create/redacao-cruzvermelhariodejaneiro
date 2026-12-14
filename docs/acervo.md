# Acervo da filial

O acervo guarda no Cloudflare R2 (bucket `cvrj-acervo`, docs/armazenamento-r2.md) tudo o que vale
guardar da filial: documentos, fotos, vídeos, recortes de imprensa e a história. A Redação é onde
a equipe envia, cataloga e decide o que vai a público. O que for público aparece em
**cruzvermelhariodejaneiro.org/acervo/**.

| Parte | Endereço | Quem acessa |
| --- | --- | --- |
| privada | tela **Acervo** da Redação (`/acervo`) | ver e baixar: `acervo.ver` (admin, editor, colaborador); enviar, catalogar, fazer a triagem da coleta, publicar e excluir: `acervo.gerenciar` (admin, editor) |
| pública | `cruzvermelhariodejaneiro.org/acervo/`, com as coleções e uma página por item | qualquer pessoa e a busca |
| porta da equipe | `cruzvermelhariodejaneiro.org/acervo/equipe/` | 302 para a tela da Redação; `Disallow` no `robots.txt` |

Tudo nasce privado. Um item só vai ao site quando alguém com `acervo.gerenciar` publica, e a
ficha precisa estar completa para isso.

**Só registros reais (14/12/2026).** No acervo só entram arquivos reais, ligados à Cruz Vermelha
Brasileira Rio de Janeiro e aos eventos dela. Ilustração de matéria e imagem gerada por IA não
entram: ficam na Biblioteca, que é o material de trabalho. O que o sistema faz por essa regra:

- nos três caminhos que levam arquivos em lote ao acervo (o envio da equipe, a Biblioteca e a
  triagem da coleta), o painel "Guardar no acervo" só manda com a caixa "Confirmo que são registros
  reais da Cruz Vermelha Brasileira Rio de Janeiro (não são ilustrações nem imagens geradas por IA)"
  marcada, e a ação do servidor recusa o lote sem ela (`confirmouRegistroReal`, lib/envios/acervo.ts);
- a Biblioteca não deixa mandar o que tem etiqueta de ilustração ou de IA (abaixo, "Da Biblioteca
  para o acervo");
- o que chega pelo WhatsApp não entra sozinho: passa pela triagem, com uma pessoa olhando cada
  arquivo (abaixo, "Triagem da coleta").

A confirmação vale para os arquivos marcados naquele momento: se a pessoa marca ou desmarca um
arquivo com o painel aberto, a caixa desmarca sozinha, e continua desmarcada mesmo que a pessoa
desfaça a mudança. Cada lote é confirmado de novo. O painel guarda para qual lote a caixa foi
marcada (`chaveDoLote`: os arquivos, na ordem, e a ficha sugerida), compara no render e esquece a
confirmação quando o lote muda: no mesmo instante, a caixa aparece desmarcada e o botão,
desligado; e o envio confere de novo antes de chamar o servidor.

A ficha da tela é a sugestão de agora com o que a pessoa escreveu por cima (`loteNoPainel`): o
campo em que ela não mexeu acompanha a sugestão nova, e o campo que ela escreveu fica como ela
deixou, mesmo vazio e mesmo que a sugestão mude depois e fique igual a ele. O campo devolvido ao
texto da sugestão da hora (ela digitou um espaço e apagou, trocou a data e voltou) deixa de contar
como escrito e volta a acompanhar a sugestão (`escreverNoLote`): um toque que não mudou nada não
leva a legenda ou a data de uns arquivos para a ficha de outros. Na triagem, a ajuda embaixo da
descrição e da data diz quando o texto é o que a pessoa escreveu, e não a sugestão.

No fim da rodada, a página é pedida de novo ao servidor. Enquanto ela não chega, a lista da tela
ainda é a de antes: o botão "Mandar para o acervo" fica desligado ("Atualizando a lista…") e, na
triagem, o que acabou de ir sai da seleção na hora (`aoTerminarARodada`). Se a rodada termina sem
nada novo no acervo e com alguma falha, a ficha continua aberta, a lista do que falhou aparece no
alto do bloco e uma linha junto do botão avisa que o motivo está lá em cima. Sem falha (tudo já
estava no acervo), o painel fecha com "Nada novo foi para o acervo".

**O que é barreira de verdade.** A caixa de confirmação é a barreira: é a pessoa que cataloga que
responde por só mandar registro real. A trava por etiqueta da Biblioteca evita o engano mais
comum (mandar em lote o que foi feito para matéria ou gerado por IA), mas depende de a etiqueta
existir: uma imagem de IA feita fora do Palácio e subida pela tela da Biblioteca não tem etiqueta,
e as etiquetas são escritas pelo próprio navegador de quem envia. Não é trava dura.

O envio direto pela tela Acervo ("Enviar arquivos") não tem trava nem caixa: é de quem gerencia o
acervo, vale a mesma regra, e o diálogo de envio a traz escrita. Publicar no site continua sendo
um passo de cada item, com a ficha completa.

## O caminho de um arquivo

1. **Envio.** A tela pede à Redação links de uso único (1 hora, `prepararEnvioAoAcervo`) e o
   navegador manda o arquivo direto ao R2, sem passar pela Vercel (que não aceita corpo grande), em
   `entrada/redacao/AAAA-MM/<8 letras>-<nome>`. Limite: 2 GB por arquivo. Depois do envio,
   `registrarNoAcervo` confere que o arquivo chegou e cria a ficha, com tamanho, tipo e SHA-256
   (até 200 MB). O que entrou no bucket por fora (painel da Cloudflare, Cyberduck, rclone) é
   catalogado na navegação por pastas, com "Catalogar" (`catalogarArquivoDoBucket`). A cópia de
   uma entrada da coleta que ficou em `entrada/coleta/` sem ficha também se cataloga ali, e a
   ficha nasce com o id da entrada (abaixo, "Triagem da coleta").
   As fotos e os vídeos de um envio da equipe (link `/enviar` ou WhatsApp) entram pela tela do
   envio, com "Mandar para o acervo": vários de uma vez, com a ficha já preenchida
   (docs/envio-de-acoes.md §10). As fotos da Biblioteca e o que a coleta do WhatsApp recebeu entram
   do mesmo jeito, cada um pela sua tela (abaixo, "Da Biblioteca para o acervo" e "Triagem da
   coleta").
2. **Ficha.** Título, coleção, descrição, data (ano, mês ou dia, com a precisão guardada), autoria,
   local, direitos (todos reservados, quatro licenças Creative Commons 4.0 ou domínio público),
   crédito, texto alternativo, até 20 palavras-chave e, para vídeo, o link do YouTube ou do Vimeo.
3. **Guardar na coleção.** Copia de `entrada/` para `<coleção>/<ano>/<8 letras>-<nome>`, confere o
   tamanho e apaga o da entrada. Nas pastas das coleções vale a trava de 30 dias do bucket: o
   arquivo não se apaga nem se troca, venha o pedido de quem vier. Publicar faz esse passo sozinho.
4. **Publicar no site.** Confere a ficha (abaixo), prepara os arquivos públicos, grava a página do
   item, as páginas da coleção, a apresentação `/acervo/`, o `.htaccess` do acervo, o
   `sitemap.xml` e o `robots.txt`, tudo por FTP numa sessão só. A partir daí o endereço do item é
   permanente.
5. **Tirar do site.** O banco volta para privado primeiro; depois saem a página e os arquivos
   públicos do item, e a apresentação e as coleções são refeitas. O original continua no R2.
6. **Excluir a ficha.** Só de item privado, e com a retirada do site terminada. Se o arquivo ainda está em `entrada/`, sai junto; se
   já está numa coleção, fica lá (a trava não deixa apagar antes de 30 dias). Se o item veio da
   coleta do WhatsApp (a ficha tem o id de uma entrada: `entradaDaColeta`, lido antes de apagar),
   a entrada volta para a fila da triagem (`devolverAFilaDaColeta`): o original continua no Google
   Drive e pode ser mandado de novo. A devolução é tentada três vezes; se o banco recusar as três,
   a tela avisa que o item não voltou para a fila e o id da entrada vai para o log (abaixo,
   "Triagem da coleta").

### O que a ficha precisa para ir ao site

`faltaParaPublicar` (lib/acervo/regras.ts) lista o que falta, e a tela mostra a lista:

- descrição com pelo menos 40 caracteres (é o que a busca mostra);
- texto alternativo com pelo menos 10 caracteres, se for imagem;
- autoria ou crédito, salvo domínio público;
- para vídeo, o link do YouTube ou do Vimeo: o arquivo de vídeo fica só no acervo;
- de resto, imagem ou PDF (até 60 MB). Áudio, planilha, `.zip` e afins ficam só no acervo interno.
- foto em HEIC (o padrão do iPhone) não vai: o sharp da Vercel não lê HEIC. Exportar como JPEG e
  enviar de novo; o HEIC continua guardado no acervo.

### O que vai para o site, e o que não vai

- **Imagem**: nunca o original. Até 120 MB de entrada; saem três larguras em WebP (480, 960 e
  1600, nunca maiores que o original), com a rotação corrigida e **sem metadados** (a localização
  gravada pela câmera não vaza). O original, com EXIF, fica no R2.
- **PDF**: copiado como está, depois de conferir que começa com `%PDF-`.
- **Vídeo**: não é hospedado. A página mostra a miniatura e só carrega o player
  (`youtube-nocookie.com` ou Vimeo) no clique: a página abre leve e o player não roda sem pedido.
- Os nomes públicos levam o endereço do item e 12 letras do SHA-256
  (`/acervo/arquivos/<endereço>-<hash>-960.webp`): trocar o arquivo muda o nome, e o cache de um
  ano (`immutable`) nunca serve a versão velha.

## Da Biblioteca para o acervo

Desde 14/12/2026, quem gerencia o acervo leva as fotos da Biblioteca para cá sem baixar e subir de novo: na
Biblioteca, marca as fotos da mesma ação e, no painel "Guardar no acervo", escreve a ficha uma vez (título, descrição,
data, local, autoria e crédito). Cada foto ganha a ficha com o número dela ("… — foto 3"), privada, na caixa de
entrada (`entrada/biblioteca/AAAA-MM/`). Só vai a foto com o uso de imagem autorizado; o original continua na
Biblioteca; e a ficha nasce com o id do arquivo (`files.id = acervo_itens.id`), então mandar de novo não duplica.
Publicar no site continua sendo um clique por item, na tela Acervo, depois do texto alternativo
(`app/actions/arquivos.ts`, `mandarDaBibliotecaAoAcervo`; regras em `lib/envios/acervo.ts`).

**Ilustração e IA ficam de fora.** `impedimentoDaBiblioteca` recusa, na tela e de novo no servidor,
o arquivo com etiqueta (`files.tags`) que comece com `ia:` (a arte gerada por IA, lib/ia/etiqueta.ts)
ou que seja `materia`, `artigo-seo`, `redes`, `conteudo`, `importado`, `cerebro` ou
`referencia-de-terceiro`: é o que a Biblioteca põe no que foi feito para uma matéria, um post ou um
conteúdo, no pacote importado e na capa trazida pelo Cérebro. A mensagem é "É ilustração de matéria
ou imagem gerada por IA: o acervo só guarda registros reais da filial." (`ehIlustracaoOuIA`). A
trava erra para o lado seguro: a foto REAL que alguém subiu de dentro de uma matéria ou de um pacote
também leva `materia` ou `redes` e não vai por aqui; ela entra pela tela Acervo, com o arquivo
original. Além disso, o lote só vai com a confirmação de registro real marcada.

## Coleta pelo WhatsApp (Acervo 2026)

Desde 14/12/2026 existe uma porta de entrada em massa: fotos e vídeos mandados ao número do Palácio no WhatsApp vão
para a pasta `Acervo 2026/_entrada` do Google Drive, com uma linha na planilha de controle. É material bruto e
interno: não cria ficha no acervo e não publica nada. Quem escolhe, descreve e traz para o acervo é uma pessoa, na
triagem (a seção seguinte). Tudo o que é da coleta em si está em [`acervo-2026-whatsapp.md`](./acervo-2026-whatsapp.md).

## Triagem da coleta

Desde 14/12/2026. A coleta guarda no Google Drive toda foto e todo vídeo que chega pelo WhatsApp,
e ali vem de tudo: foto de ação, meme, ilustração, imagem gerada por IA. Como o acervo só guarda
registros reais, nada da coleta entra sozinho: uma pessoa com `acervo.gerenciar` olha cada arquivo
e decide, na tela **Triagem da coleta** (`/acervo/coleta`). A tela Acervo mostra, só para quem
gerencia, um cartão com quantos arquivos aguardam e o botão "Abrir a triagem" (aparece depois que
a coleta guardou o primeiro arquivo do espaço).

O aviso fixo da tela resume a regra: "Só entram no acervo registros reais da filial. Entrar no
acervo não publica nada: publicar no site é feito depois, foto a foto, na ficha."

### A tela

- No alto, **o caminho do arquivo** em três passos: guardado no Google Drive (feito, sozinho),
  triagem (esta tela) e site (depois, na ficha). Cada cartão traz o selo "no Drive". Estão ali
  porque "Aguardando" era lido como "ainda não foi guardado" (14/12/2026).
- **Aguardando** é a fila: as entradas que a coleta terminou de guardar (`status = 'ok'`) e que
  ainda não têm decisão, da mais nova para a mais antiga, 30 por página (um álbum inteiro do
  WhatsApp). **Descartadas** mostra o que saiu da fila, com quem descartou e quando.
- Cada cartão traz a miniatura, o selo do que a pessoa respondeu ao "Essas fotos são deste ano
  (2026)?" ("2026", "antiga" ou "sem resposta"), a legenda, quem enviou (o nome do perfil do
  WhatsApp e os quatro últimos dígitos do telefone) e quando chegou.
- O botão no canto da imagem abre a foto maior (1280 px) ou o vídeo, para assistir: é com isso que
  a pessoa decide se é registro real. A caixa do cartão marca o arquivo. O que sai da página (foi
  para o acervo, foi descartado, outra pessoa decidiu) deixa de estar marcado: se voltar para a
  fila na mesma visita, volta desmarcado.
- **Mandar para o acervo** é o painel "Guardar no acervo" do envio e da Biblioteca
  (`components/app/envios/para-o-acervo.tsx`): uma ficha para todos os marcados, e só vai com a
  confirmação de registro real. Por isso a tela pede para marcar juntos só os arquivos da mesma ação.
- **Descartar** pede confirmação e tira os marcados da fila. Nada é apagado: o arquivo continua no
  Drive e a linha, no banco. Em "Descartadas", **Desfazer** devolve o arquivo à fila.

### O que "Mandar para o acervo" faz

Um arquivo de cada vez (`mandarDaColetaAoAcervo` → `mandarEntradaAoAcervo`, lib/acervo/triagem.ts):

1. confere a permissão, a confirmação de registro real e que a entrada é do espaço de quem pede;
2. lê o arquivo do Drive, com o token da coleta (`comTokenDaColeta`), para a memória do servidor.
   Teto de 60 MB, como na Biblioteca: acima disso o cartão avisa, e o original entra pela tela
   Acervo;
3. copia para a caixa de entrada do acervo, em
   `entrada/coleta/AAAA-MM/<id da entrada>-coleta_AAAA-MM-DD_HHMMSS_<seq>.<ext>` (o mês é o do
   recebimento), e confere o tamanho da cópia. O nome é o do Drive **sem o telefone**;
4. cria a ficha privada, na coleção Fotos ou Vídeos, com o tamanho, o tipo e o SHA-256. A ficha
   nasce com o id da entrada (`acervo_coleta_entradas.id = acervo_itens.id`): mandar de novo, ou
   duas pessoas mandarem ao mesmo tempo, não duplica;
5. marca a entrada com `triagem = 'acervo'`, quem decidiu e quando (`marcarAFichaNova`: só a
   entrada que ainda está na fila; abaixo, "Duas pessoas no mesmo arquivo").

A ficha vem com o que a coleta sabe, para quem cataloga conferir: a descrição é a legenda (as
legendas diferentes dos marcados, uma embaixo da outra); a data é o dia em que os arquivos chegaram,
quando é o mesmo para todos e ninguém respondeu "Não, são antigas" (a tela diz que é um palpite);
a palavra-chave `acervo-2026` entra quando todos os marcados vieram com a resposta "Sim, são de
2026"; o crédito sugerido é o nome da filial. O título, o local e quem fotografou a pessoa escreve.
O painel lembra que quem enviou não confirmou a autorização de imagem: guardar pode; antes de
publicar no site, vale o termo assinado.

O que falha num arquivo só (saiu do Drive, é grande demais, o Google demorou) fica na lista de
falhas e a rodada segue com os outros. Credencial ou permissão recusada pelo Google e ficha
inválida valem para todos: se nenhum arquivo passou ainda, a rodada para ali. Se a ficha foi criada
e a marca na entrada não foi gravada, a fila conserta sozinha na leitura seguinte: entrada com
ficha é marcada e sai da página.

Se a criação da ficha esbarra em ficha repetida (23505), o servidor procura a ficha antes de marcar
a entrada: a de mesmo id (outra pessoa mandou no mesmo instante, ou catalogou à mão a cópia que
tinha sobrado) ou, por defesa, a de outro id que aponta para a mesma cópia na caixa de entrada.
Sem achar nenhuma, a entrada não é marcada e o arquivo entra na lista de falhas.

**O arquivo que ficou sem ficha.** Se a ficha falha depois da cópia, o arquivo fica em
`entrada/coleta/` sem ficha, e a entrada continua na fila. E se a ficha de um item já guardado
numa coleção é excluída, o arquivo continua na pasta da coleção (lá nada se apaga antes de 30
dias) e a entrada volta para a fila. Quem der ficha a um desses arquivos à mão, em "Pastas do
acervo", cria a mesma ficha que a triagem criaria: `catalogarArquivoDoBucket` descobre a entrada
pela chave (`entradaDaColetaPelaChave`: o id inteiro, na caixa de entrada; o começo do id e o
contador do nome, na pasta da coleção), confere que ela é do espaço, cria a ficha com o id da
entrada e marca a entrada como `'acervo'`. A ligação é sempre o id, esteja o arquivo na caixa de
entrada ou numa coleção: a chave primária recusa a segunda ficha do mesmo arquivo, e excluir a
ficha devolve a entrada à fila. Se a entrada foi descartada, "Catalogar" recusa: quem muda essa
decisão é a triagem (desfazer o descarte e mandar por lá, com a confirmação).

**Duas pessoas no mesmo arquivo.** Entre a leitura da entrada e a marca, outra pessoa pode decidir
o mesmo arquivo. Quem acabou de criar a ficha (a triagem, ou "Catalogar") marca com
`marcarAFichaNova`, que não passa por cima da decisão dela:

- se ela **descartou**, o descarte vale: ele já foi confirmado na tela dela. A marca só é gravada
  na entrada que ainda está na fila; se a entrada foi descartada, a ficha recém-criada é desfeita
  e quem mandou recebe "foi descartado" (na triagem, o arquivo entra na lista de falhas);
- se ela **excluiu a ficha** que tinha acabado de nascer, a entrada volta para a fila: depois de
  toda marca o servidor confere que a ficha ainda existe (`devolverAsSemFicha`).

A entrada que já tinha ficha (a marca faltou da outra vez, ou outra pessoa criou a ficha no mesmo
instante) é marcada por `marcarNoAcervo`, também só enquanto está na fila: a marca não passa por
cima de um descarte. Depois de marcar pelo id da entrada, o servidor confere de novo que a ficha
existe (`devolverAsSemFicha`); a conferência não se aplica quando a ficha achada tem outro id (a
antiga, feita sobre a cópia). A única marca que passa por cima de um descarte é a de
`marcarAFichaNova` quando o banco se recusa a desfazer a ficha: aí vale a ficha, e a entrada sai
das descartadas.

Ficam de fora, por serem raros e sem perda (o original continua no Drive, e nada disto publica
coisa alguma):

- a ficha recriada no instante em que outra pessoa exclui a anterior pode ficar sem o arquivo na
  caixa de entrada, porque a exclusão apaga a cópia depois de devolver a entrada. O conserto é
  excluir essa ficha na tela Acervo e mandar de novo pela triagem, que refaz a cópia;
- três pessoas no mesmo arquivo no mesmo instante (uma excluindo a ficha, uma mandando de novo e
  uma descartando, as duas últimas com a tela desatualizada) ainda podem terminar com a entrada em
  "Descartados" e uma ficha sem arquivo. Excluir essa ficha na tela Acervo resolve: a entrada
  continua descartada;
- o banco sem responder no instante exato em que outra pessoa descarta o arquivo que está sendo
  mandado: se a marca falha, `marcarAFichaNova` relê a entrada (duas tentativas) e segue o caminho
  normal; sem resposta nas duas, a entrada pode ficar em "Descartados" com a ficha criada, quem
  mandou lê que deu certo, e o log `[triagem] a entrada <id> não foi relida depois de a ficha
  nascer` traz o id. O conserto é pela tela: excluir a ficha na tela Acervo (a entrada continua
  descartada) ou desfazer o descarte (a fila marca a entrada ao abrir).

O servidor fala com o banco por REST, sem transação entre uma chamada e a seguinte. Fechar de vez
esses casos pede uma função no banco, que confira e grave de uma vez só: fica para uma migração
futura.

O aviso da rodada (o resumo "3 fotos foram para o acervo", o link "Abrir o acervo", com cara de
botão e 44 px de altura, e a lista do que falhou: `AvisoDaRodadaNaTela`) fica no painel. Quando a fila esvazia, o painel sai da tela e o
mesmo aviso aparece no cartão da fila vazia: a tela guarda uma cópia, que o painel atualiza a cada
mudança (`aoMudarOAviso`: ao abrir o painel, no começo e no fim de cada rodada). Entre o fim da
rodada e a chegada da página o painel não abre, para um toque não apagar o aviso. A cópia é apagada
quando um descarte termina e quando a fila volta a ter arquivos, para o aviso de uma rodada antiga
não reaparecer. Quando a rodada manda tudo o que havia numa página que não é a primeira, a tela
recua para a página anterior e o aviso continua no próprio painel.

Excluir, na tela Acervo, a ficha de um item que veio da coleta devolve a entrada à fila. A entrada
é a que tem o id da ficha, criada pela triagem ou à mão sobre o arquivo dela (`entradaDaColeta`).
Para a ficha de outro id (a antiga, feita sobre a cópia quando a triagem ainda não estava no banco),
a entrada é a do arquivo, achada pela chave (`entradaDaColetaPelaChave`): a triagem marca a entrada
por causa dessa ficha, então excluí-la também a devolve. Isso vale enquanto o arquivo dessa ficha
está na caixa de entrada: depois de guardada na coleção, a chave dela não leva mais a pista da
entrada, e a exclusão não devolve nada (o conserto é o da devolução que falhou, abaixo). Ficha
assim só existe se alguém catalogou a cópia antes de a triagem estar no banco; o código de hoje
não cria nenhuma. A ação lê a entrada antes de apagar a ficha: se o banco não responde, nada é
excluído; se o item não veio da coleta, não há devolução nem aviso. A entrada que estava
descartada continua descartada. A devolução é tentada três vezes. Se o banco recusar as
três, a ficha já foi excluída e a entrada fica com `triagem = 'acervo'` sem ficha, fora das duas
abas: a tela Acervo avisa a pessoa, e o log `[triagem] a entrada <id> não voltou para a fila` traz
o id. O conserto é pôr `triagem`, `triado_em` e `triado_por` da entrada em nulo, com a autorização
do responsável (regra 2 do AGENTS.md).

### Ver a foto e assistir ao vídeo

- `GET /api/acervo/coleta/<id>/miniatura`: WebP de até 480 px (com `?grande=1`, 1280 px), feito na
  hora pelo sharp a partir do arquivo do Drive, com a rotação corrigida e sem os dados da câmera.
  No máximo 4 de cada vez por servidor (cada uma traz o original para a memória). Responde 204
  quando não há miniatura: vídeo, HEIC (o sharp da Vercel não lê), foto acima de 40 MB ou o Drive
  sem resposta. A tela mostra o ícone.
- `GET /api/acervo/coleta/<id>/video`: o vídeo vem do Drive **em fluxo**, sem passar pela memória
  do servidor, e aos pedaços quando o navegador pede (cabeçalho `Range`, repassado ao Google; o
  Safari do iPhone só toca assim). O tipo da resposta é o que a coleta registrou, nunca o que o
  Drive disser. Se o navegador não aceita o formato (o `.mov` de alguns iPhones, por exemplo), a
  tela avisa e sugere outro aparelho.
- As duas rotas respondem só a quem tem `acervo.gerenciar`, e só para entrada do espaço de quem
  pede (404 nos outros casos). A miniatura fica no cache do navegador de quem pediu; o vídeo, não.

### Privacidade

- O telefone de quem enviou nunca vai inteiro para a tela, para o nome do arquivo no acervo nem
  para o log: só os quatro últimos dígitos (`quemEnviou`, `nomeDaEntrada`, `entradaNaTela`).
- O link do Drive não sai do servidor: a tela recebe só a miniatura e o vídeo, pelas rotas acima.
- As tabelas da coleta continuam sem política de leitura. A fila é lida com a chave de serviço,
  depois de conferir a permissão, sempre filtrada pelo espaço.
- São fotos que ninguém conferiu ainda: quem só consulta o acervo (`acervo.ver`) não as vê.

### Banco

A migração `20261214140000_cvrj_acervo_coleta_triagem.sql` só acrescenta, em
`acervo_coleta_entradas`: `triagem` (`'acervo'`, `'descartada'` ou vazio, que é "na fila"),
`triado_em`, `triado_por` e dois índices: o parcial da fila (`acervo_coleta_entradas_na_fila`) e
o de `triado_por`, para a chave estrangeira. Está em produção desde 14/12/2026.

**Sem a migração, nada quebra.** As leituras respondem "não está pronta" (o cartão da tela Acervo
não aparece, e `/acervo/coleta` mostra "A triagem ainda não está pronta no banco"), as três ações
recusam com a mesma frase e nada é lido do Drive nem gravado. A coleta continua guardando no Drive
como antes. O código reconhece a falta pelos códigos `42703`/`PGRST204` (coluna) e
`42P01`/`PGRST205` (tabela), em `faltaAMigracaoDaTriagem`.

### Onde está o código

| O quê | Onde |
| --- | --- |
| regras puras (o que pode ir, nomes, a ficha sugerida, o que a tela mostra) | `lib/acervo/triagem-regras.ts` |
| banco, Drive e R2 (fila, mandar, descartar, desfazer, miniatura, vídeo) | `lib/acervo/triagem.ts` |
| ações, todas começando por `requirePermissao('acervo.gerenciar')` | `app/actions/acervo-triagem.ts` |
| tela | `app/(app)/acervo/coleta/page.tsx`, `components/app/acervo/triagem.tsx` |
| rotas da miniatura e do vídeo | `app/api/acervo/coleta/[id]/miniatura/route.ts`, `…/video/route.ts` |
| leitura do Drive (`baixarDoDrive`, `abrirNoDrive`) | `lib/google/drive-em-fluxo.ts` |

### Limites conhecidos

- Foto em HEIC não tem miniatura: a pessoa decide pela legenda e por quem enviou, ou deixa na fila.
  Ela pode ir para o acervo, mas não vai ao site nesse formato (acima, "O que a ficha precisa").
- Arquivo acima de 60 MB não vai pela triagem (a cópia passa pela memória do servidor).
- A tela mostra 30 arquivos por vez, e as marcações recomeçam ao mudar de página ou de aba.
- A triagem não mexe na planilha de controle da coleta nem move o arquivo de pasta no Drive: a
  decisão fica só no banco do Palácio.
- Durante uma rodada de envio, a grade e o botão de descartar continuam ligados: a rodada vai até
  o fim com os arquivos e a ficha confirmados na hora do toque. O arquivo desmarcado no meio ainda
  vai, e o marcado no meio não vai.
- Pessoas decidindo o mesmo arquivo no mesmo instante: os dois casos que sobram estão acima, em
  "Duas pessoas no mesmo arquivo".

## Endereço permanente

O endereço é `/acervo/<coleção>/<endereço>/`, gerado do título na primeira publicação (sem repetir
dentro da coleção). O banco (gatilho `acervo_guardar_item`) não deixa mudar coleção, endereço nem
data da primeira publicação depois disso, e recusa apagar item público. Mudar o título depois não
quebra link nenhum: só a página muda. Motivo: um acervo vale pelo link que outros sites, trabalhos
e reportagens fazem para ele.

## Busca (SEO)

O que cada página leva, gerado em `lib/acervo/paginas.ts` sobre o esqueleto do site
(`lib/site/esqueleto.ts`):

- `title`, descrição, canonical, `robots: index, follow, max-image-preview:large`, Open Graph e
  cartão grande do X (a foto do item; PDF e vídeo sem miniatura usam
  `/assets/otim/og-acervo.jpg`, gerada no repositório do site);
- dados estruturados: `CollectionPage` + `Collection` na apresentação; `CollectionPage` +
  `ItemList` em cada coleção (24 itens por página, título com "página N de M" a partir da
  segunda, `rel="prev"`/`"next"`); `ItemPage` em cada item com `ImageObject` (licença, crédito,
  autoria e aviso de direitos, que o Google Imagens mostra como "Detalhes da licença"),
  `VideoObject` ou `DigitalDocument`; `BreadcrumbList` em todas. A organização e o site vão com
  nome e logo em toda citação (`noDaOrganizacao()`/`noDoSite()` do esqueleto), porque o validador
  do site e o Google não seguem um `@id` definido em outra página;
- `hreflang` pt-BR, en, es e x-default na apresentação, casando com `/en/archive/` e
  `/es/acervo/` do repositório do site (o catálogo é em português, a língua do material);
- `sitemap.xml` com a apresentação, as páginas das coleções e os itens, cada um com a data de
  atualização e a maior imagem (extensão de imagem do Google);
- enquanto não houver **nenhum** item público, a apresentação sai com `noindex`, fica fora do
  `sitemap.xml` e do rodapé do site, e não mostra coleção vazia nem "em breve" (o Google Ad Grants
  recusa página "em construção"). Coleção sem item nunca aparece na apresentação. O link "acesse o
  acervo completo" para a porta da equipe saiu da página pública (19/10/2026);
- PDF com o cabeçalho `Link: <página do item>; rel="canonical"` (no `.htaccess`): a busca junta o
  PDF e a página em vez de indexar o PDF solto;
- "Como citar" em cada item, no formato da ABNT, para quem usa o material em trabalhos.

## Configuração

| O quê | Onde |
| --- | --- |
| migração `20260926003000_cvrj_acervo.sql` (tabela `acervo_itens`, gatilho, RLS) | Supabase |
| para a triagem da coleta: as migrações `20261214120000_cvrj_acervo_coleta.sql` (a coleta) e `20261214140000_cvrj_acervo_coleta_triagem.sql` (a decisão), e a coleta com o Google Drive ao alcance do Palácio (docs/acervo-2026-whatsapp.md) | Supabase e Configurações → WhatsApp |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (as mesmas do espelho da trilha) e `R2_BUCKET_ACERVO=cvrj-acervo` | Vercel da Redação |
| FTP do site (as mesmas variáveis da publicação de notícias) | Vercel da Redação |
| CORS do bucket: `PUT`, `GET` e `HEAD` só de `https://palacio.cruzvermelhariodejaneiro.org` e `https://redacao.cruzvermelhariodejaneiro.org` (o antigo, enquanto redirecionar) (e `http://localhost:3000`) | Cloudflare → R2 → `cvrj-acervo` → Settings → CORS |

O token da Vercel precisa de **Object Read & Write** em `cvrj-trilha` e `cvrj-acervo`. Sem
`R2_BUCKET_ACERVO` a tela abre e avisa que o acervo não está configurado.

A tabela só é lida pela equipe do workspace (RLS com `private.is_workspace_member`, que deixa de fora a equipe da escola, perfil desativado e verificação em duas etapas vencida) e só é escrita
pelas ações do servidor, com a chave de serviço, depois de conferir a permissão.

## Operação

- **"Atualizar as páginas do acervo"** refaz tudo o que está no site a partir do banco, em lotes
  que continuam de onde pararam. Usar depois de mudar o modelo das páginas ou quando uma
  publicação avisou que as páginas não foram refeitas (FTP instável). Também limpa do site o que
  ficou de um item que já é privado.
- As páginas do acervo são estáticas: nenhuma consulta ao banco quando alguém visita, e o site
  continua no ar se a Redação ou o Supabase caírem.
- O FTP só grava dentro de `/acervo/`, em caminhos de uma lista fechada (`ARQUIVO_DO_ACERVO` em
  lib/publicacao/ftp.ts), e só remove pasta vazia, nunca de forma recursiva.
- Dado pessoal (CPF, laudo, documento de aluno ou voluntário) não entra no acervo sem motivo, e
  nunca vai ao site. Foto em que apareça criança só vai ao site com autorização dos responsáveis.

## Testes

- `supabase/tests/acervo.test.sql` (pgTAP): privilégios, regras da tabela, RLS, endereço
  permanente, proteção contra apagar item público e unicidade.
- `npx tsx scripts/conferir-envio-acervo.ts`: as regras do painel "Guardar no acervo" (a ficha do
  lote, a confirmação de registro real, a trava de ilustração e de IA da Biblioteca).
- `npx tsx scripts/conferir-triagem-acervo.ts`: as regras da triagem da coleta (o que pode ir, o
  nome sem telefone, a chave no R2, a ficha sugerida, o que a tela mostra, a miniatura, o vídeo e o
  `Range`).
- A triagem foi testada de ponta a ponta em 14/12/2026 com Postgres e PostgREST locais e com o
  Drive e o R2 de mentira (com e sem a migração; mandar, descartar, desfazer, as falhas do Drive, a
  miniatura e o vídeo em pedaços), e a tela em 390 px num navegador. **Não foi testada** com o
  Google Drive, o R2 e o banco de produção, nem num iPhone: isso é do piloto.
- Testado de ponta a ponta em 24/09/2026 com banco local, FTP local e o R2 de verdade: foto, PDF e
  vídeo do YouTube publicados, tirados do site e publicados de novo no mesmo endereço, e as páginas
  regeradas do zero; as páginas geradas passaram no validador de SEO e nas capturas de tela em
  computador e celular.
