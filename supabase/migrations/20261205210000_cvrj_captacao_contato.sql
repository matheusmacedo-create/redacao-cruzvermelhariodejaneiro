-- Campanha do Desengasgo: o contato depois do cartaz (05/12/2026).
--
-- Depois de cadastrado, cada estabelecimento recebe mensagens automáticas, em
-- quatro fases que se repetem sem ninguém acionar (lib/captacao/contato.ts):
-- colar o cartaz, aproximar, o relatório mensal das leituras do QR e a
-- conferência anual, que tira do mapa quem não responde.
--
--  1. captacao_campanhas.contato_ligado   o interruptor. Nasce DESLIGADO: nada
--                                         sai até um administrador ligar.
--  2. captacao_estabelecimentos           o token dos links das mensagens (sair,
--                                         renovar, pedir ajuda), quando o dono
--                                         parou as mensagens, a última renovação,
--                                         quando a renovação venceu (sai do mapa)
--                                         e quem indicou o cadastro.
--  3. captacao_contatos                   uma linha por mensagem enviada. É o que
--                                         impede a mesma mensagem de sair duas
--                                         vezes (única por estabelecimento, passo
--                                         e ciclo).
--  4. captacao_pedidos                    o que o dono pediu por um botão da
--                                         mensagem: ajuda, treinamento, cartaz
--                                         novo, ou avisou que fechou.
--
-- Só acrescenta. Leitura só para a administração (RLS); escrita só pelo
-- servidor, com a chave de serviço.

alter table public.captacao_campanhas
  add column if not exists contato_ligado boolean not null default false;

alter table public.captacao_estabelecimentos
  add column if not exists token_contato text not null default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  add column if not exists contato_parado_em timestamptz,
  add column if not exists renovado_em timestamptz,
  add column if not exists renovacao_vencida_em timestamptz,
  add column if not exists indicado_por text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'captacao_estabelecimentos_token_contato_formato') then
    alter table public.captacao_estabelecimentos
      add constraint captacao_estabelecimentos_token_contato_formato check (token_contato ~ '^[0-9a-f]{64}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'captacao_estabelecimentos_indicado_por_formato') then
    alter table public.captacao_estabelecimentos
      add constraint captacao_estabelecimentos_indicado_por_formato check (indicado_por is null or indicado_por ~ '^[A-HJKMNP-Z2-9]{6}$');
  end if;
end $$;

create unique index if not exists captacao_estabelecimentos_token_contato_idx
  on public.captacao_estabelecimentos (token_contato);

create table if not exists public.captacao_contatos (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  estabelecimento_id uuid not null references public.captacao_estabelecimentos (id) on delete cascade,
  -- O passo (lib/captacao/contato.ts, PASSOS) e o ciclo: vazio no que sai uma
  -- vez só; o mês ("2027-01") no relatório; a data-base na conferência anual.
  passo              text not null check (passo ~ '^[a-z][a-z-]{1,30}$'),
  ciclo              text not null default '' check (length(ciclo) <= 20),
  canal              text not null default 'email' check (canal in ('email', 'whatsapp')),
  enviado_em         timestamptz not null default now(),
  unique (estabelecimento_id, passo, ciclo)
);
create index if not exists captacao_contatos_ws_idx on public.captacao_contatos (workspace_id, enviado_em desc);

create table if not exists public.captacao_pedidos (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  estabelecimento_id uuid not null references public.captacao_estabelecimentos (id) on delete cascade,
  tipo               text not null check (tipo in ('ajuda', 'treinamento', 'cartaz_novo', 'fechou')),
  situacao           text not null default 'novo' check (situacao in ('novo', 'atendido')),
  created_at         timestamptz not null default now(),
  atendido_em        timestamptz
);
-- Um pedido aberto de cada tipo por estabelecimento: tocar duas vezes no botão não cria dois.
create unique index if not exists captacao_pedidos_aberto_idx
  on public.captacao_pedidos (estabelecimento_id, tipo) where situacao = 'novo';
create index if not exists captacao_pedidos_ws_idx on public.captacao_pedidos (workspace_id, situacao, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['captacao_contatos', 'captacao_pedidos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.workspace_role(workspace_id)) = ''admin'')', t || '_admin', t);
  end loop;
end $$;

comment on table public.captacao_contatos is 'Campanha do Desengasgo: cada mensagem automática enviada a um estabelecimento (lib/captacao/contato.ts).';
comment on table public.captacao_pedidos is 'Campanha do Desengasgo: o que o dono pediu por um botão da mensagem (ajuda, treinamento, cartaz novo, fechou).';
