-- Radar CVB-RJ: avisos, notícias quentes e novidades do Movimento, para a
-- equipe aprovar (17/12/2026).
--
-- O radar nasceu como piloto fora do Palácio (página com base de dados própria,
-- desde 01/12/2026). Esta migração traz os dados dele para cá, no mesmo
-- formato, para a tela /radar substituir o "Radar de pautas" do Cérebro, que
-- está em desuso. Nada é publicado sozinho: o radar sugere, uma pessoa decide,
-- e a ação nas redes é manual.
--
--   radar_itens     o que cada rodada achou (a skill `radar` grava, 2x/dia)
--   radar_rodadas   o resumo de cada rodada (lidos, descartados e por quê)
--   radar_decisoes  a última decisão da equipe sobre cada item, com quem decidiu
--   radar_alertas   lugar reservado para os alertas oficiais (INMET, COR Rio,
--                   Alerta Rio); fica vazio até existir o script que os lê
--
-- Quem grava os itens e as rodadas não é uma pessoa logada: é a tarefa
-- agendada do Claude, sem conta no Palácio. Ela chama public.radar_gravar()
-- com a chave pública do Supabase e uma chave própria do radar, guardada no
-- Vault (radar_chave). A chave nasce aqui, sorteada, e nunca é digitada nem
-- passa por conversa: quem configura a tarefa copia o valor do Vault direto
-- para o ambiente dela. A função só escreve no radar e confere a chave antes
-- de tudo. É a primeira função do banco que anon pode chamar; por isso ela não
-- lê nada e não devolve dado nenhum além da contagem do que gravou.
--
-- Itens e rodadas com mais de 60 dias são apagados a cada gravação (as
-- decisões vão junto). O radar é fonte de pauta, não arquivo.
--
-- Os valores (agir, aprovado, usar…) são os da página do piloto, em português,
-- como nas atas: a versão 1 da tela é igual à página de hoje.
--
-- Só acrescenta: tabelas e funções novas, nenhum código no ar as conhece.

-- ---------------------------------------------------------------- chave

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'radar_chave') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'radar_chave',
      'Chave da tarefa agendada do Radar para gravar itens e rodadas (public.radar_gravar).');
  end if;
end $$;

create or replace function private.chave_radar()
returns text language sql security definer set search_path = '' stable as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'radar_chave' limit 1
$$;
revoke all on function private.chave_radar() from public, anon, authenticated;

-- ---------------------------------------------------------------- tabelas

create table if not exists public.radar_itens (
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  -- Id fixo tirado do link: o mesmo link não entra duas vezes.
  id            text not null check (id ~ '^[A-Za-z0-9-]{1,120}$'),
  rodada        timestamptz not null,
  publicado_em  timestamptz,
  faixa         text not null check (faixa in ('agir', 'avaliar', 'acompanhar')),
  origem        text not null check (origem in ('Alerta oficial', 'Movimento', 'Imprensa')),
  area          text not null check (area in ('RJ', 'Petrópolis', 'Brasil', 'Mundo')),
  tema          text not null default '' check (length(tema) <= 80),
  fonte         text not null check (length(trim(fonte)) between 1 and 120),
  titulo        text not null check (length(trim(titulo)) between 1 and 300),
  fato          text not null default '' check (length(fato) <= 2000),
  sugestao      text not null default '' check (length(sugestao) <= 2000),
  link          text not null check (link ~ '^https://\S+$' and length(link) <= 2000),
  aviso         text check (aviso is null or length(aviso) <= 600),
  -- A avaliação do Claude: usar, talvez ou não usar, e o porquê.
  veredito      text check (veredito is null or veredito in ('usar', 'talvez', 'nao')),
  motivo        text check (motivo is null or length(motivo) <= 600),
  -- Teste de 11 a 24/12/2026: página nossa (do sitemap, sem UTM) e texto de story.
  link_nosso    text check (link_nosso is null or (
                  link_nosso ~ '^https://(www\.)?cruzvermelhariodejaneiro\.org/\S*$'
                  and link_nosso !~* '[?&]utm_' and length(link_nosso) <= 500)),
  story         text check (story is null or length(story) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (workspace_id, id)
);
create index if not exists radar_itens_rodada_idx on public.radar_itens (workspace_id, rodada desc);

create table if not exists public.radar_rodadas (
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  -- AAAA-MM-DDTHHMM, no horário de Brasília (ex.: 2026-12-18T0730).
  id            text not null check (id ~ '^\d{4}-\d{2}-\d{2}T\d{4}$'),
  quando        timestamptz not null,
  proxima       timestamptz,
  lidos         integer not null default 0 check (lidos >= 0),
  fontes        integer not null default 0 check (fontes >= 0),
  no_radar      integer not null default 0 check (no_radar >= 0),
  descartados   integer not null default 0 check (descartados >= 0),
  -- {repetidos, foraDoLexico, antigos, usoInterno}: contagens por motivo.
  motivos       jsonb not null default '{}'::jsonb
                check (jsonb_typeof(motivos) = 'object' and octet_length(motivos::text) <= 2000),
  created_at    timestamptz not null default now(),
  primary key (workspace_id, id)
);
create index if not exists radar_rodadas_quando_idx on public.radar_rodadas (workspace_id, quando desc);

create table if not exists public.radar_decisoes (
  workspace_id  uuid not null,
  item_id       text not null,
  status        text not null check (status in ('aprovado', 'recusado', 'feito')),
  -- Preenchidos pelo gatilho abaixo: quem decidiu e quando, nunca pela tela.
  por           uuid references public.profiles (id) on delete set null,
  em            timestamptz not null default now(),
  -- Só a última decisão de cada item; "Desfazer" apaga a linha.
  primary key (workspace_id, item_id),
  foreign key (workspace_id, item_id) references public.radar_itens (workspace_id, id) on delete cascade
);
create index if not exists radar_decisoes_por_idx on public.radar_decisoes (por);

-- Reservado. O script dos alertas oficiais (sem IA, a cada 15–30 min) ainda
-- não existe; quando existir, ganha uma função de gravação própria.
create table if not exists public.radar_alertas (
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  -- inmet, cor, alerta-rio…
  id             text not null check (id ~ '^[a-z0-9-]{1,40}$'),
  fonte          text not null check (length(trim(fonte)) between 1 and 120),
  nivel          text not null default '' check (length(nivel) <= 120),
  cor            text not null default 'cinza' check (cor in ('verde', 'amarelo', 'laranja', 'vermelho', 'cinza')),
  detalhe        text not null default '' check (length(detalhe) <= 1000),
  verificado_em  timestamptz,
  mudou_em       timestamptz,
  antes          text check (antes is null or length(antes) <= 120),
  primary key (workspace_id, id)
);

-- ---------------------------------------------------------------- quem decidiu

create or replace function private.radar_decisao_autor()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- Pela sessão de quem clicou; a service role (sem sessão) informa o autor.
  new.por := coalesce((select auth.uid()), new.por);
  new.em := now();
  if new.por is null then
    raise exception 'Decisão sem autor.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists radar_decisoes_autor on public.radar_decisoes;
create trigger radar_decisoes_autor before insert or update on public.radar_decisoes
  for each row execute function private.radar_decisao_autor();

-- ---------------------------------------------------------------- acesso

alter table public.radar_itens enable row level security;
alter table public.radar_rodadas enable row level security;
alter table public.radar_decisoes enable row level security;
alter table public.radar_alertas enable row level security;

-- A equipe lê tudo; só decide. Itens, rodadas e alertas só entram pela função.
revoke all on public.radar_itens, public.radar_rodadas, public.radar_decisoes, public.radar_alertas from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.radar_itens, public.radar_rodadas, public.radar_alertas from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.radar_decisoes from authenticated;
grant insert (workspace_id, item_id, status) on public.radar_decisoes to authenticated;
grant update (status) on public.radar_decisoes to authenticated;
grant delete on public.radar_decisoes to authenticated;

drop policy if exists radar_itens_select_member on public.radar_itens;
create policy radar_itens_select_member on public.radar_itens
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));
drop policy if exists radar_rodadas_select_member on public.radar_rodadas;
create policy radar_rodadas_select_member on public.radar_rodadas
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));
drop policy if exists radar_alertas_select_member on public.radar_alertas;
create policy radar_alertas_select_member on public.radar_alertas
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));

drop policy if exists radar_decisoes_select_member on public.radar_decisoes;
create policy radar_decisoes_select_member on public.radar_decisoes
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));
drop policy if exists radar_decisoes_insert_member on public.radar_decisoes;
create policy radar_decisoes_insert_member on public.radar_decisoes
  for insert to authenticated with check ((select private.is_workspace_member(workspace_id)));
drop policy if exists radar_decisoes_update_member on public.radar_decisoes;
create policy radar_decisoes_update_member on public.radar_decisoes
  for update to authenticated
  using ((select private.is_workspace_member(workspace_id)))
  with check ((select private.is_workspace_member(workspace_id)));
drop policy if exists radar_decisoes_delete_member on public.radar_decisoes;
create policy radar_decisoes_delete_member on public.radar_decisoes
  for delete to authenticated using ((select private.is_workspace_member(workspace_id)));

-- ---------------------------------------------------------------- gravação

-- p_rodada: {id, quando, proxima, lidos, fontes, noRadar, descartados, motivos}
-- p_itens:  [{id, rodada, publicadoEm, faixa, origem, area, tema, fonte, titulo,
--             fato, sugestao, link, aviso, avaliacao: {veredito, motivo},
--             linkNosso, story}]
-- O formato é o da página do piloto, para a skill mudar só o destino.
-- Tudo ou nada: um item inválido desfaz a rodada inteira.
create or replace function public.radar_gravar(p_chave text, p_rodada jsonb, p_itens jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_segredo text := private.chave_radar();
  v_ws uuid;
  v_quando timestamptz;
  v_itens integer;
  v_apagados_itens integer;
  v_apagados_rodadas integer;
begin
  -- Compara os hashes, e não os textos, para o tempo da resposta não dizer nada.
  if v_segredo is null or p_chave is null
     or extensions.digest(p_chave, 'sha256') <> extensions.digest(v_segredo, 'sha256') then
    raise exception 'Chave do radar inválida.' using errcode = '28000';
  end if;

  select id into v_ws from public.workspaces where slug = 'producao';
  if v_ws is null then
    raise exception 'Espaço de produção não encontrado.' using errcode = 'P0001';
  end if;

  if p_rodada is null or jsonb_typeof(p_rodada) <> 'object' then
    raise exception 'Rodada inválida.' using errcode = 'P0001';
  end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 100 then
    raise exception 'Itens inválidos: mande uma lista de até 100.' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(p_itens) e where jsonb_typeof(e) <> 'object') then
    raise exception 'Cada item precisa ser um objeto.' using errcode = 'P0001';
  end if;
  if (select count(distinct e->>'id') from jsonb_array_elements(p_itens) e) <> jsonb_array_length(p_itens) then
    raise exception 'Há itens sem id ou com id repetido.' using errcode = 'P0001';
  end if;

  v_quando := (p_rodada->>'quando')::timestamptz;

  insert into public.radar_rodadas as r (workspace_id, id, quando, proxima, lidos, fontes, no_radar, descartados, motivos)
  values (v_ws, p_rodada->>'id', v_quando, nullif(p_rodada->>'proxima', '')::timestamptz,
          coalesce((p_rodada->>'lidos')::integer, 0), coalesce((p_rodada->>'fontes')::integer, 0),
          coalesce((p_rodada->>'noRadar')::integer, 0), coalesce((p_rodada->>'descartados')::integer, 0),
          coalesce(p_rodada->'motivos', '{}'::jsonb))
  on conflict (workspace_id, id) do update set
    quando = excluded.quando, proxima = excluded.proxima, lidos = excluded.lidos, fontes = excluded.fontes,
    no_radar = excluded.no_radar, descartados = excluded.descartados, motivos = excluded.motivos;

  insert into public.radar_itens as i (workspace_id, id, rodada, publicado_em, faixa, origem, area, tema, fonte,
                                       titulo, fato, sugestao, link, aviso, veredito, motivo, link_nosso, story)
  select v_ws, e->>'id',
         coalesce(nullif(e->>'rodada', '')::timestamptz, v_quando),
         nullif(e->>'publicadoEm', '')::timestamptz,
         e->>'faixa', e->>'origem', e->>'area', coalesce(e->>'tema', ''), e->>'fonte', e->>'titulo',
         coalesce(e->>'fato', ''), coalesce(e->>'sugestao', ''), e->>'link', nullif(e->>'aviso', ''),
         nullif(e #>> '{avaliacao,veredito}', ''), nullif(e #>> '{avaliacao,motivo}', ''),
         nullif(e->>'linkNosso', ''), nullif(e->>'story', '')
    from jsonb_array_elements(p_itens) e
  on conflict (workspace_id, id) do update set
    rodada = excluded.rodada, publicado_em = excluded.publicado_em, faixa = excluded.faixa,
    origem = excluded.origem, area = excluded.area, tema = excluded.tema, fonte = excluded.fonte,
    titulo = excluded.titulo, fato = excluded.fato, sugestao = excluded.sugestao, link = excluded.link,
    aviso = excluded.aviso, veredito = excluded.veredito, motivo = excluded.motivo,
    link_nosso = excluded.link_nosso, story = excluded.story, updated_at = now();
  get diagnostics v_itens = row_count;

  -- Limpeza: o que passou de 60 dias sai (as decisões vão junto, em cascata).
  delete from public.radar_itens where workspace_id = v_ws and rodada < now() - interval '60 days';
  get diagnostics v_apagados_itens = row_count;
  delete from public.radar_rodadas where workspace_id = v_ws and quando < now() - interval '60 days';
  get diagnostics v_apagados_rodadas = row_count;

  return jsonb_build_object(
    'rodada', p_rodada->>'id',
    'itens', v_itens,
    'apagados', jsonb_build_object('itens', v_apagados_itens, 'rodadas', v_apagados_rodadas)
  );
end $$;

-- Só a tarefa agendada chama, com a chave pública do Supabase (anon).
revoke all on function public.radar_gravar(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.radar_gravar(text, jsonb, jsonb) to anon;
revoke all on function private.radar_decisao_autor() from public, anon, authenticated;

comment on table public.radar_itens is 'Radar CVB-RJ: itens achados pelas rodadas da skill radar. Gravados só por public.radar_gravar(); apagados após 60 dias.';
comment on table public.radar_rodadas is 'Radar CVB-RJ: resumo de cada rodada (lidos, fontes, no radar, descartados por motivo).';
comment on table public.radar_decisoes is 'Radar CVB-RJ: última decisão da equipe por item (aprovado, recusado, feito); autor e hora gravados pelo gatilho.';
comment on table public.radar_alertas is 'Radar CVB-RJ: reservado para os alertas oficiais (INMET, COR Rio, Alerta Rio). Vazio até existir o script que os lê.';
comment on function public.radar_gravar(text, jsonb, jsonb) is 'Grava uma rodada do Radar e seus itens; exige a chave radar_chave do Vault. Limpa o que passou de 60 dias.';
