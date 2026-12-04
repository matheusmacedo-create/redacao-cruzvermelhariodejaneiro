-- Captação com empresas e prestação de contas de campanha (04/12/2026).
--
-- Nasce com a Campanha do Desengasgo (Lei 15.556/2026: cartaz de desobstrução
-- das vias aéreas em bares, restaurantes e lanchonetes). A página do site
-- (/desengasgo/) é gerada pelo Palácio a partir destas tabelas: quem apoia,
-- o que já foi entregue, o que vem nos próximos meses e para onde foi o
-- dinheiro, até o fechamento.
--
-- Seis tabelas, só acréscimos:
--
--  1. captacao_campanhas   uma linha por campanha: metas, cotas, publicação e fechamento.
--  2. captacao_apoiadores  as empresas (nome, cota, valor, logo), públicas ou não.
--  3. captacao_resultados  cada entrega: data, local, cartazes, estabelecimentos, pessoas.
--  4. captacao_etapas      o cronograma até o fechamento.
--  5. captacao_aplicacoes  o uso do dinheiro, por categoria.
--  6. captacao_propostas   os pedidos de proposta que chegam pelo formulário do site.
--
-- Leitura só para a administração (RLS); escrita só pelo servidor, com a chave
-- de serviço, depois de conferir a permissão captacao.gerenciar. O formulário
-- público grava em captacao_propostas pela rota /api/publico/campanha/proposta.
-- As listas dos CHECK são as mesmas de lib/captacao/regras.ts.

create table if not exists public.captacao_campanhas (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces (id) on delete restrict,
  slug             text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  meta_valor       numeric(14, 2) check (meta_valor is null or meta_valor >= 0),
  meta_cartazes    integer check (meta_cartazes is null or meta_cartazes >= 0),
  meta_estabelecimentos integer check (meta_estabelecimentos is null or meta_estabelecimentos >= 0),
  meta_pessoas     integer check (meta_pessoas is null or meta_pessoas >= 0),
  -- [{nome, valor, contrapartidas}] conferido pela aplicação (lib/captacao/regras.ts).
  cotas            jsonb not null default '[]'::jsonb check (jsonb_typeof(cotas) = 'array' and jsonb_array_length(cotas) <= 8),
  -- O total arrecadado e a lista de aplicações aparecem na página só com isto ligado.
  mostrar_valores  boolean not null default true,
  -- A página existe no site desde a primeira publicação; o formulário fecha no encerramento.
  publicada_em     timestamptz,
  atualizada_no_site_em timestamptz,
  encerrada_em     date,
  fechamento       text check (fechamento is null or length(fechamento) <= 4000),
  relatorio_url    text check (relatorio_url is null or (relatorio_url ~ '^https://' and length(relatorio_url) <= 500)),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (workspace_id, slug)
);

create table if not exists public.captacao_apoiadores (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete restrict,
  campanha      text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  nome          text not null check (length(btrim(nome)) between 2 and 160),
  cnpj          text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  cota          text not null default '' check (length(cota) <= 80),
  valor         numeric(14, 2) check (valor is null or valor >= 0),
  -- Como a empresa apoia quando não é em dinheiro (impressão, espaço, divulgação).
  apoio_em      text not null default '' check (length(apoio_em) <= 300),
  site          text check (site is null or (site ~ '^https://' and length(site) <= 300)),
  -- Nome do arquivo em /<campanha>/apoiadores/ no site (sobe por FTP junto com o cadastro).
  logo_arquivo  text check (logo_arquivo is null or logo_arquivo ~ '^[0-9a-f]{12}\.(png|jpg|webp)$'),
  situacao      text not null default 'negociacao' check (situacao in ('negociacao', 'confirmado', 'recebido')),
  -- Só aparece na página com o apoio confirmado E a autorização da empresa.
  publico       boolean not null default false,
  desde         date,
  observacao    text not null default '' check (length(observacao) <= 2000),
  criado_por    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists captacao_apoiadores_ws_idx on public.captacao_apoiadores (workspace_id, campanha, situacao);
create index if not exists captacao_apoiadores_criado_por_idx on public.captacao_apoiadores (criado_por);

create table if not exists public.captacao_resultados (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces (id) on delete restrict,
  campanha          text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  data              date not null,
  tipo              text not null check (tipo in ('cartazes', 'treinamento', 'acao_educativa')),
  titulo            text not null check (length(btrim(titulo)) between 3 and 200),
  local             text not null default '' check (length(local) <= 200),
  cartazes          integer not null default 0 check (cartazes between 0 and 1000000),
  estabelecimentos  integer not null default 0 check (estabelecimentos between 0 and 1000000),
  pessoas           integer not null default 0 check (pessoas between 0 and 1000000),
  -- Matéria ou álbum no site que mostra a entrega.
  link              text check (link is null or (link ~ '^https://' and length(link) <= 500)),
  criado_por        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists captacao_resultados_ws_idx on public.captacao_resultados (workspace_id, campanha, data desc);
create index if not exists captacao_resultados_criado_por_idx on public.captacao_resultados (criado_por);

create table if not exists public.captacao_etapas (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete restrict,
  campanha      text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  -- Primeiro dia do mês da etapa: ordena o cronograma e vira "março de 2027" na página.
  mes           date not null check (extract(day from mes) = 1),
  titulo        text not null check (length(btrim(titulo)) between 3 and 160),
  descricao     text not null default '' check (length(descricao) <= 600),
  situacao      text not null default 'prevista' check (situacao in ('prevista', 'em_andamento', 'concluida')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists captacao_etapas_ws_idx on public.captacao_etapas (workspace_id, campanha, mes);

create table if not exists public.captacao_aplicacoes (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete restrict,
  campanha      text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  data          date not null,
  categoria     text not null check (categoria in ('impressao', 'treinamento', 'logistica', 'comunicacao', 'administracao', 'outros')),
  descricao     text not null check (length(btrim(descricao)) between 3 and 300),
  valor         numeric(14, 2) not null check (valor > 0),
  criado_por    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists captacao_aplicacoes_ws_idx on public.captacao_aplicacoes (workspace_id, campanha, data desc);
create index if not exists captacao_aplicacoes_criado_por_idx on public.captacao_aplicacoes (criado_por);

create table if not exists public.captacao_propostas (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete restrict,
  campanha      text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  empresa       text not null check (length(btrim(empresa)) between 2 and 160),
  cnpj          text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  contato       text not null check (length(btrim(contato)) between 2 and 120),
  email         text not null check (length(email) between 5 and 254),
  telefone      text not null default '' check (length(telefone) <= 20),
  interesse     text not null default '' check (length(interesse) <= 80),
  mensagem      text not null default '' check (length(mensagem) <= 2000),
  -- O texto do aceite exatamente como a pessoa leu (LGPD).
  consentimento text not null check (length(consentimento) between 10 and 600),
  ip            inet,
  situacao      text not null default 'nova' check (situacao in ('nova', 'em_contato', 'fechada', 'descartada')),
  anotacao      text not null default '' check (length(anotacao) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists captacao_propostas_ws_idx on public.captacao_propostas (workspace_id, campanha, created_at desc);
-- O limite por endereço de IP da rota pública conta por aqui.
create index if not exists captacao_propostas_ip_idx on public.captacao_propostas (ip, created_at desc);

-- ---------------------------------------------------------------- RLS e gatilhos

do $$
declare t text;
begin
  foreach t in array array['captacao_campanhas', 'captacao_apoiadores', 'captacao_resultados', 'captacao_etapas', 'captacao_aplicacoes', 'captacao_propostas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.workspace_role(workspace_id)) = ''admin'')', t || '_admin', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_social_publications()', t || '_touch', t);
  end loop;
end $$;

comment on table public.captacao_campanhas is 'Campanhas de captação com empresas (a primeira: desengasgo). Metas, cotas, publicação da página e fechamento. Escrita só pelo servidor.';
comment on table public.captacao_apoiadores is 'Empresas apoiadoras de uma campanha. Só vai à página pública com situacao confirmado/recebido e publico = true.';
comment on table public.captacao_resultados is 'Entregas da campanha (cartazes, treinamentos, ações educativas). A soma é o impacto mostrado na página.';
comment on table public.captacao_etapas is 'Cronograma da campanha até o fechamento.';
comment on table public.captacao_aplicacoes is 'Uso do dinheiro da campanha, por categoria.';
comment on table public.captacao_propostas is 'Pedidos de proposta de empresas, vindos do formulário público da página da campanha. Dado pessoal: só administração lê.';
