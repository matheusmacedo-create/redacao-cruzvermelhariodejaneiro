-- Campanha do Desengasgo: um código único em cada QR e o rastreio da leitura (05/12/2026).
--
-- Pedido do Matheus: rastrear o máximo possível pelo QR. A arte ganhou várias
-- peças (cartaz, banheiro, display de mesa, jogo americano, faixa de balcão) e
-- cada QR impresso passa a ter o seu próprio código: dá para saber de qual
-- peça, e de qual exemplar dela (a mesa 7), veio cada leitura, a que horas, de
-- que tipo de aparelho e o que a pessoa tocou depois. Peças impressas em lote
-- por um parceiro, para casas que ainda não se cadastraram, ganham um código do
-- lote.
--
-- Nada de quem leu é gravado: nem IP, nem navegador, nem cookie. De cada
-- leitura fica a hora, a peça, o tipo de aparelho (iOS, Android ou outro) e os
-- toques nos botões da página que o QR abre.
--
-- Só acréscimos:
--
--  1. captacao_qrs                 cada QR impresso: de uma casa (peça + exemplar) ou de um lote.
--  2. captacao_visitas             cada leitura contada, com a hora e os toques que vieram depois.
--  3. captacao_registrar_leitura() conta a leitura e devolve a visita; só o servidor chama.
--  4. captacao_registrar_toque()   marca um toque numa visita recente; só o servidor chama.
--
-- O código antigo (o da casa, em captacao_estabelecimentos.codigo) continua
-- valendo como QR geral, e captacao_leituras e captacao_contar_leitura()
-- continuam como estão: o código que está no ar não muda de comportamento.

create table if not exists public.captacao_qrs (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  campanha           text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  -- O código impresso neste QR, do mesmo alfabeto do código da casa. A rota
  -- sorteia e confere que não repete o de nenhuma casa.
  codigo             text not null check (codigo ~ '^[A-HJKMNP-Z2-9]{6}$'),
  -- A casa dona do QR. Nulo: QR de lote, impresso antes de a casa se cadastrar.
  estabelecimento_id uuid references public.captacao_estabelecimentos (id) on delete cascade,
  peca               text not null check (peca in ('cartaz', 'banheiro', 'mesa', 'jogo', 'balcao')),
  -- O exemplar da peça na casa: a mesa 7, o segundo banheiro.
  exemplar           smallint not null default 1 check (exemplar between 1 and 60),
  -- O nome do lote (o parceiro, a remessa). Só em QR sem casa.
  lote               text check (lote is null or length(btrim(lote)) between 2 and 120),
  situacao           text not null default 'ativo' check (situacao in ('ativo', 'oculto')),
  leituras           integer not null default 0 check (leituras >= 0),
  primeira_leitura_em timestamptz,
  ultima_leitura_em   timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check ((estabelecimento_id is null) = (lote is not null)),
  unique (codigo)
);
create unique index if not exists captacao_qrs_exemplar_idx on public.captacao_qrs (estabelecimento_id, peca, exemplar) where estabelecimento_id is not null;
create index if not exists captacao_qrs_ws_idx on public.captacao_qrs (workspace_id, campanha, created_at desc);

create table if not exists public.captacao_visitas (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  campanha           text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  -- Leitura de QR de lote não tem casa; leitura do código geral da casa não tem QR.
  estabelecimento_id uuid references public.captacao_estabelecimentos (id) on delete cascade,
  qr_id              uuid references public.captacao_qrs (id) on delete cascade,
  -- A peça lida (copiada do QR, para o resumo não precisar cruzar). 'geral': o código da casa.
  peca               text not null check (peca in ('geral', 'cartaz', 'banheiro', 'mesa', 'jogo', 'balcao')),
  aparelho           text not null default 'outro' check (aparelho in ('ios', 'android', 'outro')),
  lida_em            timestamptz not null default now(),
  -- Os toques na página que o QR abre. Cada um guarda só o primeiro.
  guia_em            timestamptz,
  curso_em           timestamptz,
  doacao_em          timestamptz,
  compartilhou_em    timestamptz,
  cadastro_em        timestamptz,
  check (estabelecimento_id is not null or qr_id is not null)
);
create index if not exists captacao_visitas_ws_idx on public.captacao_visitas (workspace_id, campanha, lida_em desc);
create index if not exists captacao_visitas_casa_idx on public.captacao_visitas (estabelecimento_id, lida_em desc) where estabelecimento_id is not null;
create index if not exists captacao_visitas_qr_idx on public.captacao_visitas (qr_id, lida_em desc) where qr_id is not null;

do $$
declare t text;
begin
  foreach t in array array['captacao_qrs', 'captacao_visitas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.workspace_role(workspace_id)) = ''admin'')', t || '_admin', t);
  end loop;
end $$;
drop trigger if exists captacao_qrs_touch on public.captacao_qrs;
create trigger captacao_qrs_touch before update on public.captacao_qrs for each row execute function public.touch_social_publications();

-- Conta uma leitura e devolve a visita. Procura primeiro o código entre os QRs
-- únicos e depois entre os códigos das casas (o QR geral). Regras da contagem,
-- as mesmas de captacao_contar_leitura(): casa oculta ou não confirmada não
-- conta; a primeira leitura contada ativa o cadastro. QR de lote conta sempre.
-- Devolve {contou, visita, nome, casa, peca, lote}: `nome` e `casa` (o código
-- da casa) só de casa ativa e confirmada.
create or replace function public.captacao_registrar_leitura(p_codigo text, p_aparelho text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_qr       public.captacao_qrs%rowtype;
  v_casa     public.captacao_estabelecimentos%rowtype;
  v_peca     text := 'geral';
  v_aparelho text := case when p_aparelho in ('ios', 'android') then p_aparelho else 'outro' end;
  v_visita   uuid;
  v_ws       uuid;
  v_campanha text;
begin
  select * into v_qr from public.captacao_qrs where codigo = p_codigo and situacao = 'ativo';
  if v_qr.id is not null then
    v_peca := v_qr.peca;
    v_ws := v_qr.workspace_id;
    v_campanha := v_qr.campanha;
    if v_qr.estabelecimento_id is not null then
      select * into v_casa from public.captacao_estabelecimentos where id = v_qr.estabelecimento_id;
    end if;
  else
    select * into v_casa from public.captacao_estabelecimentos where codigo = p_codigo;
    v_ws := v_casa.workspace_id;
    v_campanha := v_casa.campanha;
  end if;

  if v_casa.id is not null and (v_casa.situacao <> 'ativo' or v_casa.confirmado_em is null) then
    return jsonb_build_object('contou', false);
  end if;
  if v_casa.id is null and v_qr.id is null then
    return jsonb_build_object('contou', false);
  end if;

  if v_casa.id is not null then
    insert into public.captacao_leituras (estabelecimento_id, workspace_id, dia, total)
    values (v_casa.id, v_ws, (now() at time zone 'America/Sao_Paulo')::date, 1)
    on conflict (estabelecimento_id, dia) do update set total = public.captacao_leituras.total + 1;
    update public.captacao_estabelecimentos set acessos = acessos + 1, ativado_em = coalesce(ativado_em, now()) where id = v_casa.id;
  end if;
  if v_qr.id is not null then
    update public.captacao_qrs set leituras = leituras + 1, primeira_leitura_em = coalesce(primeira_leitura_em, now()), ultima_leitura_em = now() where id = v_qr.id;
  end if;
  insert into public.captacao_visitas (workspace_id, campanha, estabelecimento_id, qr_id, peca, aparelho)
  values (v_ws, v_campanha, v_casa.id, v_qr.id, v_peca, v_aparelho)
  returning id into v_visita;

  return jsonb_build_object('contou', true, 'visita', v_visita, 'nome', v_casa.nome, 'casa', v_casa.codigo, 'peca', v_peca, 'lote', v_qr.lote);
end $$;

-- Marca um toque (guia, curso, doacao, compartilhou, cadastro) numa visita das
-- últimas 6 horas. Guarda só o primeiro de cada tipo.
create or replace function public.captacao_registrar_toque(p_visita uuid, p_toque text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linhas integer;
begin
  if p_toque not in ('guia', 'curso', 'doacao', 'compartilhou', 'cadastro') then
    return false;
  end if;
  update public.captacao_visitas set
    guia_em         = case when p_toque = 'guia'         then coalesce(guia_em, now())         else guia_em end,
    curso_em        = case when p_toque = 'curso'        then coalesce(curso_em, now())        else curso_em end,
    doacao_em       = case when p_toque = 'doacao'       then coalesce(doacao_em, now())       else doacao_em end,
    compartilhou_em = case when p_toque = 'compartilhou' then coalesce(compartilhou_em, now()) else compartilhou_em end,
    cadastro_em     = case when p_toque = 'cadastro'     then coalesce(cadastro_em, now())     else cadastro_em end
  where id = p_visita and lida_em > now() - interval '6 hours';
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end $$;

revoke all on function public.captacao_registrar_leitura(text, text) from public, anon, authenticated;
grant execute on function public.captacao_registrar_leitura(text, text) to service_role;
revoke all on function public.captacao_registrar_toque(uuid, text) from public, anon, authenticated;
grant execute on function public.captacao_registrar_toque(uuid, text) to service_role;

comment on table public.captacao_qrs is 'Cada QR impresso da campanha, com código próprio: de uma casa (peça + exemplar) ou de um lote de um parceiro. Só administração lê.';
comment on table public.captacao_visitas is 'Cada leitura contada de um QR: hora, peça, tipo de aparelho e os toques na página que o QR abre. Nenhum dado de quem leu (sem IP, sem navegador, sem cookie).';
comment on function public.captacao_registrar_leitura(text, text) is 'Conta a leitura de um QR (único ou o geral da casa) e devolve a visita. A primeira leitura contada ativa o cadastro. Só o servidor chama.';
comment on function public.captacao_registrar_toque(uuid, text) is 'Marca o primeiro toque de cada tipo numa visita recente. Só o servidor chama.';
