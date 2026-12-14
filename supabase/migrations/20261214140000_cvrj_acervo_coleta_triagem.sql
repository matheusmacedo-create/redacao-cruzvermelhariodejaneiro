-- Triagem da coleta do Acervo 2026 (14/12/2026).
--
-- A coleta pelo WhatsApp (20261214120000_cvrj_acervo_coleta.sql) guarda no
-- Google Drive tudo o que chega. Nada disso entra no acervo sozinho: o acervo
-- só guarda registros REAIS da filial e dos eventos dela, e é uma pessoa da
-- equipe que olha cada arquivo e decide, na tela /acervo/coleta
-- (lib/acervo/triagem.ts, docs/acervo.md, "Triagem da coleta").
--
-- Em acervo_coleta_entradas:
--
--  1. triagem     a decisão. 'acervo': ganhou ficha em acervo_itens, com o
--                 mesmo id da entrada. 'descartada': não é registro da filial;
--                 o arquivo continua no Drive, nada é apagado. Vazio: na fila.
--  2. triado_em   quando foi decidido.
--  3. triado_por  quem decidiu.
--
-- O índice parcial é o da fila: as entradas já guardadas (status 'ok') que
-- esperam a decisão, da mais nova para a mais antiga.
--
-- Só acrescenta. As tabelas da coleta continuam sem política de leitura: são
-- lidas e escritas só pelo servidor, com a chave de serviço.

alter table public.acervo_coleta_entradas
  add column if not exists triagem    text check (triagem is null or triagem in ('acervo', 'descartada')),
  add column if not exists triado_em  timestamptz,
  add column if not exists triado_por uuid references auth.users(id) on delete set null;

create index if not exists acervo_coleta_entradas_na_fila on public.acervo_coleta_entradas (workspace_id, recebido_em desc) where triagem is null and status = 'ok';
create index if not exists acervo_coleta_entradas_triado_por on public.acervo_coleta_entradas (triado_por);
