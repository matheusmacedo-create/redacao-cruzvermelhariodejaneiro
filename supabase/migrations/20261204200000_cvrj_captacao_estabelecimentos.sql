-- Campanha do Desengasgo: estabelecimentos participantes, QR por cartaz e mapa (04/12/2026).
--
-- Pedido do Matheus: o dono do bar, restaurante ou lanchonete entra na página
-- da campanha, cadastra o estabelecimento, recebe o cartaz com um QR só dele,
-- aceita (ou não) aparecer no mapa e receber ofertas de cursos, e cada leitura
-- do QR conta um acesso daquele cartaz. Tudo sozinho, sem a equipe lançar.
--
-- Só acréscimos:
--
--  1. captacao_estabelecimentos  quem aderiu: dados, endereço, ponto no mapa, código do QR.
--  2. captacao_leituras          leituras do QR por estabelecimento e por dia (só a contagem;
--                                nada de quem leu: nem IP, nem navegador).
--  3. captacao_contar_leitura()  soma uma leitura; só o servidor chama.
--  4. newsletter_inscritos       a origem "desengasgo" entra na lista de valores aceitos
--                                (quem marca as ofertas no cadastro entra na newsletter
--                                pela rota de sempre, com o aceite de sempre).
--
-- O funil (05/12/2026, depois da crítica do desenho): o cadastro passa por três
-- marcos, cada um com a sua data. Cadastrado (created_at), confirmado
-- (confirmado_em: um toque no link do e-mail ou uma mensagem pelo WhatsApp, que
-- prova que quem cadastrou responde por aquele contato) e ativado (ativado_em:
-- a primeira leitura do QR, que prova o cartaz na parede). Só o ativado vai ao
-- mapa. O cadastro também pode nascer pelo WhatsApp (canal), já confirmado.
--
-- Leitura só para a administração (RLS); escrita só pelo servidor, com a chave
-- de serviço. O mapa público lê por uma rota do servidor, que só devolve quem
-- autorizou aparecer (no_mapa) e não foi ocultado.

create table if not exists public.captacao_estabelecimentos (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete restrict,
  campanha      text not null check (campanha ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  -- O código impresso no QR. Sem 0/O/1/I/L, para ser ditado ao telefone sem erro.
  codigo        text not null check (codigo ~ '^[A-HJKMNP-Z2-9]{6}$'),
  nome          text not null check (length(btrim(nome)) between 2 and 160),
  cnpj          text not null check (cnpj ~ '^[0-9]{14}$'),
  responsavel   text not null check (length(btrim(responsavel)) between 2 and 120),
  -- Quem se cadastra pelo WhatsApp não informa e-mail; pelo site, o e-mail é pedido.
  email         text check (email is null or length(email) between 5 and 254),
  -- O número do WhatsApp que confirmou (ou cadastrou), só os dígitos, com o 55.
  whatsapp      text check (whatsapp is null or whatsapp ~ '^[0-9]{10,15}$'),
  canal         text not null default 'site' check (canal in ('site', 'whatsapp')),
  telefone      text not null default '' check (length(telefone) <= 20),
  endereco      text not null check (length(btrim(endereco)) between 3 and 200),
  bairro        text not null default '' check (length(bairro) <= 100),
  cidade        text not null check (length(btrim(cidade)) between 2 and 100),
  uf            text not null default 'RJ' check (uf ~ '^[A-Z]{2}$'),
  cep           text check (cep is null or cep ~ '^[0-9]{8}$'),
  -- O ponto no mapa. Nulo quando o endereço não foi localizado: a equipe corrige na tela.
  lat           double precision check (lat is null or lat between -34 and 6),
  lng           double precision check (lng is null or lng between -74 and -28),
  -- A autorização para aparecer no mapa público, com nome e endereço.
  no_mapa       boolean not null default false,
  -- O texto dos aceites exatamente como a pessoa leu (LGPD).
  consentimento text not null check (length(consentimento) between 10 and 1200),
  ip            inet,
  -- oculto: a equipe tirou do mapa e do comprovante (cadastro falso, pedido do dono).
  situacao      text not null default 'ativo' check (situacao in ('ativo', 'oculto')),
  -- Total de leituras do QR (a soma de captacao_leituras, mantida pela função).
  acessos       integer not null default 0 check (acessos >= 0),
  -- A confirmação: o resumo (SHA-256) da chave que foi no e-mail e o da chave da
  -- mensagem pronta do WhatsApp. A chave em si não fica no banco.
  chave_email    text check (chave_email is null or chave_email ~ '^[0-9a-f]{64}$'),
  chave_whatsapp text check (chave_whatsapp is null or chave_whatsapp ~ '^[0-9a-f]{64}$'),
  confirmado_em  timestamptz,
  confirmado_por text check (confirmado_por is null or confirmado_por in ('email', 'whatsapp', 'equipe')),
  -- A primeira leitura do QR depois da confirmação: o cartaz está na parede.
  ativado_em     timestamptz,
  -- De onde veio a visita (as mesmas colunas e a mesma regra da newsletter:
  -- só com "sim" para estatística no aviso de cookies).
  medicao_aceita  boolean,
  visita_fonte    text check (visita_fonte is null or length(visita_fonte) <= 160),
  visita_meio     text check (visita_meio is null or length(visita_meio) <= 160),
  visita_campanha text check (visita_campanha is null or length(visita_campanha) <= 160),
  visita_conteudo text check (visita_conteudo is null or length(visita_conteudo) <= 160),
  visita_anuncio  text check (visita_anuncio is null or visita_anuncio in ('google', 'meta')),
  check (email is not null or whatsapp is not null),
  check ((confirmado_em is null) = (confirmado_por is null)),
  check (ativado_em is null or confirmado_em is not null),
  check (medicao_aceita is true or (visita_fonte is null and visita_meio is null and visita_campanha is null
         and visita_conteudo is null and visita_anuncio is null)),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (codigo),
  unique (workspace_id, campanha, cnpj)
);
create index if not exists captacao_estabelecimentos_ws_idx on public.captacao_estabelecimentos (workspace_id, campanha, created_at desc);
-- O limite por endereço de IP da rota pública conta por aqui.
create index if not exists captacao_estabelecimentos_ip_idx on public.captacao_estabelecimentos (ip, created_at desc);
-- A confirmação acha o cadastro pelo resumo da chave.
create unique index if not exists captacao_estabelecimentos_chave_email_idx on public.captacao_estabelecimentos (chave_email) where chave_email is not null;
create unique index if not exists captacao_estabelecimentos_chave_whatsapp_idx on public.captacao_estabelecimentos (chave_whatsapp) where chave_whatsapp is not null;
-- O limite de cadastros por número, no caminho do WhatsApp.
create index if not exists captacao_estabelecimentos_whatsapp_idx on public.captacao_estabelecimentos (whatsapp, created_at desc) where whatsapp is not null;

create table if not exists public.captacao_leituras (
  estabelecimento_id uuid not null references public.captacao_estabelecimentos (id) on delete cascade,
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  dia                date not null,
  total              integer not null default 0 check (total >= 0),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (estabelecimento_id, dia)
);
create index if not exists captacao_leituras_ws_idx on public.captacao_leituras (workspace_id, dia desc);

do $$
declare t text;
begin
  foreach t in array array['captacao_estabelecimentos', 'captacao_leituras'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select private.workspace_role(workspace_id)) = ''admin'')', t || '_admin', t);
    execute format('drop trigger if exists %I on public.%I', t || '_touch', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_social_publications()', t || '_touch', t);
  end loop;
end $$;

-- Soma uma leitura do QR, no dia de São Paulo. Devolve false para código que
-- não existe, está oculto ou ainda não foi confirmado (a rota atende a pessoa
-- do mesmo jeito, sem contar). A primeira leitura contada ativa o cadastro.
create or replace function public.captacao_contar_leitura(p_codigo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_ws uuid;
begin
  select id, workspace_id into v_id, v_ws
    from public.captacao_estabelecimentos
   where codigo = p_codigo and situacao = 'ativo' and confirmado_em is not null;
  if v_id is null then
    return false;
  end if;
  insert into public.captacao_leituras (estabelecimento_id, workspace_id, dia, total)
  values (v_id, v_ws, (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (estabelecimento_id, dia) do update set total = public.captacao_leituras.total + 1;
  update public.captacao_estabelecimentos set acessos = acessos + 1, ativado_em = coalesce(ativado_em, now()) where id = v_id;
  return true;
end $$;

revoke all on function public.captacao_contar_leitura(text) from public, anon, authenticated;
grant execute on function public.captacao_contar_leitura(text) to service_role;

-- A newsletter passa a aceitar a origem "desengasgo". A regra antiga sai e entra
-- outra que aceita tudo o que ela aceitava e mais este valor, na mesma transação.
alter table public.newsletter_inscritos
  drop constraint if exists newsletter_inscritos_origem_check;

alter table public.newsletter_inscritos
  add constraint newsletter_inscritos_origem_check
  check (origem in ('home', 'materia', 'pagina', 'importado', 'manual', 'voluntariado', 'popup', 'desengasgo'));

comment on table public.captacao_estabelecimentos is 'Estabelecimentos que aderiram a uma campanha pelo formulário público (cartaz com QR próprio). Marcos do funil: created_at, confirmado_em, ativado_em. Só vai ao mapa com no_mapa = true, situacao = ativo e ativado_em preenchido. Dado pessoal do responsável: só administração lê.';
comment on table public.captacao_leituras is 'Leituras do QR do cartaz, por estabelecimento e por dia. Só a contagem; nenhum dado de quem leu.';
comment on function public.captacao_contar_leitura(text) is 'Soma uma leitura do QR do cartaz (dia de São Paulo) de cadastro confirmado; a primeira ativa o cadastro. Só o servidor chama.';
