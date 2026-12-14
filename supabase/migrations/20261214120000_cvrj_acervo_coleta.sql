-- Coleta do Acervo 2026 pelo WhatsApp (14/12/2026).
--
-- Voluntários, alunos e equipe encaminham fotos e vídeos ao número do Palácio.
-- Cada arquivo vai para o Google Drive (pasta "Acervo 2026/_entrada") e ganha
-- uma linha na planilha de controle (lib/whatsapp/coleta.ts,
-- docs/acervo-2026-whatsapp.md). Aqui fica só o estado que precisa sobreviver
-- a uma queda do servidor:
--
--  1. acervo_coleta_config    o interruptor (nasce DESLIGADO), a pasta, a
--                             planilha, a janela do lote e os números do piloto.
--  2. acervo_coleta_lotes     as mídias de um número que chegaram juntas: uma
--                             resposta por lote, e a resposta aos botões
--                             ("é de 2026?"). Um lote aberto por número.
--  3. acervo_coleta_entradas  uma linha por mensagem com mídia. O message_id
--                             único é o que impede o arquivo repetido quando a
--                             entrega do webhook vem duas vezes; `seq` é o
--                             número que vai no nome do arquivo.
--
-- Só acrescenta. Sem política de leitura: as três tabelas são lidas e escritas
-- só pelo servidor, com a chave de serviço (têm telefone e nome de perfil).

create table if not exists public.acervo_coleta_config (
  workspace_id   uuid primary key references public.workspaces(id) on delete cascade,
  ligado         boolean not null default false,
  pasta_id       text check (pasta_id is null or pasta_id ~ '^[A-Za-z0-9_-]{10,120}$'),
  planilha_id    text check (planilha_id is null or planilha_id ~ '^[A-Za-z0-9_-]{10,120}$'),
  janela_seg     integer not null default 30 check (janela_seg between 5 and 120),
  piloto         text[] not null default '{}' check (cardinality(piloto) <= 50),
  atualizado_por uuid references auth.users(id) on delete set null,
  atualizado_em  timestamptz not null default now()
);

create table if not exists public.acervo_coleta_lotes (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  numero          text not null check (numero ~ '^[0-9]{8,20}$'),
  aberto_em       timestamptz not null default now(),
  ultima_midia_em timestamptz not null default now(),
  ultima_seq      bigint not null default 0,
  fechado_em      timestamptz,
  arquivos        integer check (arquivos is null or arquivos >= 0),
  perguntou       boolean not null default false,
  eh_2026         text check (eh_2026 is null or eh_2026 in ('sim', 'nao')),
  respondido_em   timestamptz
);

create unique index if not exists acervo_coleta_lotes_um_aberto on public.acervo_coleta_lotes (workspace_id, numero) where fechado_em is null;
create index if not exists acervo_coleta_lotes_do_numero on public.acervo_coleta_lotes (workspace_id, numero, fechado_em desc);

create table if not exists public.acervo_coleta_entradas (
  id               uuid primary key default gen_random_uuid(),
  seq              bigint generated always as identity,
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  message_id       text not null check (char_length(message_id) between 1 and 128),
  lote_id          uuid references public.acervo_coleta_lotes(id) on delete set null,
  numero           text not null check (numero ~ '^[0-9]{8,20}$'),
  nome_perfil      text check (nome_perfil is null or char_length(nome_perfil) <= 80),
  tipo             text not null check (tipo in ('image', 'video', 'document')),
  mime             text check (mime is null or char_length(mime) <= 120),
  tamanho          bigint check (tamanho is null or tamanho >= 0),
  legenda          text check (legenda is null or char_length(legenda) <= 4000),
  encaminhada      text check (encaminhada is null or encaminhada in ('sim', 'muitas_vezes')),
  midia_id         text check (midia_id is null or char_length(midia_id) <= 128),
  nome_arquivo     text check (nome_arquivo is null or char_length(nome_arquivo) <= 200),
  drive_arquivo_id text check (drive_arquivo_id is null or char_length(drive_arquivo_id) <= 200),
  drive_link       text check (drive_link is null or char_length(drive_link) <= 500),
  status           text not null default 'recebendo' check (status in ('recebendo', 'ok', 'erro')),
  erro             text check (erro is null or char_length(erro) <= 500),
  tentativas       integer not null default 0,
  na_planilha      boolean not null default false,
  recebido_em      timestamptz not null default now(),
  concluido_em     timestamptz,
  constraint acervo_coleta_entradas_mensagem_unica unique (workspace_id, message_id),
  constraint acervo_coleta_entradas_seq_unica unique (seq)
);

create index if not exists acervo_coleta_entradas_do_lote on public.acervo_coleta_entradas (lote_id);
create index if not exists acervo_coleta_entradas_do_numero on public.acervo_coleta_entradas (workspace_id, numero, recebido_em desc);
create index if not exists acervo_coleta_entradas_pendentes on public.acervo_coleta_entradas (workspace_id, recebido_em) where status <> 'ok' or not na_planilha;
create index if not exists acervo_coleta_config_atualizado_por on public.acervo_coleta_config (atualizado_por);

alter table public.acervo_coleta_config enable row level security;
alter table public.acervo_coleta_lotes enable row level security;
alter table public.acervo_coleta_entradas enable row level security;

revoke all on public.acervo_coleta_config, public.acervo_coleta_lotes, public.acervo_coleta_entradas from public, anon, authenticated;
grant all on public.acervo_coleta_config, public.acervo_coleta_lotes, public.acervo_coleta_entradas to service_role;
