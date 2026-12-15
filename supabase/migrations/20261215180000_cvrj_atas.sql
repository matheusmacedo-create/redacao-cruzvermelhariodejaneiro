-- Atas de reunião: escritas, numeradas, assinadas e guardadas (15/12/2026).
--
-- Pedido de 15/12/2026: "precisamos criar a área de atas", no grupo Expediente,
-- ao lado dos Ofícios. O desenho é o dos ofícios (20260924140000_cvrj_oficios.sql
-- e 20260928110000_cvrj_oficios_assinante_da_equipe.sql), que a equipe já conhece:
--
--   rascunho → (emitir) → em_assinatura → (todos assinam) → assinada
--   em_assinatura | assinada → cancelada (com motivo; nada é apagado)
--
-- Ao emitir, o banco dá o número do ano (001/2026, 002/2026…, uma sequência só
-- das atas), congela a ata numa forma canônica (JSON) e guarda o SHA-256 dela.
-- Quem assina assina aquele hash. Depois da emissão nenhum campo da ata muda,
-- nem pela aplicação, nem por um UPDATE direto: um gatilho barra.
--
-- Quem assina assina com o cadastro da Equipe (nome completo, CPF mascarado,
-- cargo e setor), como nos ofícios. A assinatura é com a senha do Palácio: não
-- há gov.br, selo da filial, Bitcoin nem página pública de conferência nesta
-- primeira versão (ARQUITETURA §7.42).
--
-- Só acrescenta: tabelas e funções novas, nenhum código no ar as conhece.

-- ---------------------------------------------------------------- tabelas

create table if not exists public.atas (
  id                   uuid primary key default gen_random_uuid(),
  -- Para a posteridade: apagar o espaço não pode levar as atas junto.
  workspace_id         uuid not null references public.workspaces (id) on delete restrict,
  estado               text not null default 'rascunho'
                       check (estado in ('rascunho', 'em_assinatura', 'assinada', 'cancelada')),

  ano                  integer,
  numero               integer,
  data_do_documento    date,

  -- A reunião.
  tipo                 text not null default 'diretoria'
                       check (tipo in ('diretoria', 'conselho', 'assembleia', 'setor', 'outra')),
  carater              text check (carater is null or carater in ('ordinaria', 'extraordinaria')),
  titulo               text not null default '' check (length(titulo) <= 200),
  setor                text check (setor is null or length(setor) <= 120),
  data_reuniao         date,
  hora_inicio          time,
  hora_fim             time,
  modalidade           text not null default 'presencial' check (modalidade in ('presencial', 'online', 'hibrida')),
  local                text not null default '' check (length(local) <= 200),

  -- Quem participou: [{nome, cargo, situacao: presente|convidado|ausente, funcao: presidente|secretario|null, user_id}].
  participantes        jsonb not null default '[]'::jsonb
                       check (jsonb_typeof(participantes) = 'array' and jsonb_array_length(participantes) <= 200 and octet_length(participantes::text) <= 60000),
  -- Itens da pauta e deliberações: listas de textos.
  pauta                jsonb not null default '[]'::jsonb
                       check (jsonb_typeof(pauta) = 'array' and jsonb_array_length(pauta) <= 50 and octet_length(pauta::text) <= 30000),
  corpo                text not null default '' check (length(corpo) <= 60000),
  deliberacoes         jsonb not null default '[]'::jsonb
                       check (jsonb_typeof(deliberacoes) = 'array' and jsonb_array_length(deliberacoes) <= 100 and octet_length(deliberacoes::text) <= 60000),
  -- Encaminhamentos: [{tarefa, responsavel, prazo: AAAA-MM-DD|null}].
  encaminhamentos      jsonb not null default '[]'::jsonb
                       check (jsonb_typeof(encaminhamentos) = 'array' and jsonb_array_length(encaminhamentos) <= 100 and octet_length(encaminhamentos::text) <= 60000),
  encerramento         text not null default 'Nada mais havendo a tratar, a reunião foi encerrada, e esta ata vai assinada por quem consta abaixo.'
                       check (length(encerramento) <= 600),

  -- O que foi assinado, exatamente, e o hash disso.
  conteudo_canonico    text,
  hash_documento       text check (hash_documento is null or hash_documento ~ '^[0-9a-f]{64}$'),
  -- Documento + assinaturas, montado quando a última pessoa assina.
  manifesto            text,
  hash_manifesto       text check (hash_manifesto is null or hash_manifesto ~ '^[0-9a-f]{64}$'),

  criado_por           uuid references public.profiles (id) on delete set null,
  emitido_por          uuid references public.profiles (id) on delete set null,
  emitido_em           timestamptz,
  assinada_em          timestamptz,
  cancelado_por        uuid references public.profiles (id) on delete set null,
  cancelado_em         timestamptz,
  motivo_cancelamento  text check (motivo_cancelamento is null or length(motivo_cancelamento) <= 600),

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  unique (workspace_id, ano, numero),
  check ((estado = 'rascunho') = (numero is null)),
  check (estado = 'rascunho' or (hash_documento is not null and conteudo_canonico is not null)),
  check (estado <> 'assinada' or hash_manifesto is not null)
);
create index if not exists atas_workspace_estado_idx on public.atas (workspace_id, estado, updated_at desc);
create index if not exists atas_workspace_numero_idx on public.atas (workspace_id, ano desc, numero desc);
create index if not exists atas_criado_por_idx on public.atas (criado_por);
create index if not exists atas_emitido_por_idx on public.atas (emitido_por);
create index if not exists atas_cancelado_por_idx on public.atas (cancelado_por);

create table if not exists public.ata_numeracao (
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  ano          integer not null,
  ultimo       integer not null,
  primary key (workspace_id, ano)
);

create table if not exists public.ata_assinantes (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces (id) on delete restrict,
  ata_id         uuid not null references public.atas (id) on delete restrict,
  -- Nome, CPF, cargo e setor ficam copiados do cadastro da Equipe: a ata
  -- guarda quem assinou como era naquele dia, mesmo que a ficha mude depois.
  user_id        uuid references public.profiles (id) on delete set null,
  nome           text not null,
  cpf_mascara    text check (cpf_mascara is null or length(cpf_mascara) <= 20),
  cargo          text check (cargo is null or length(cargo) <= 120),
  setor          text check (setor is null or length(setor) <= 120),
  ordem          integer not null,
  estado         text not null default 'pendente' check (estado in ('pendente', 'assinado', 'recusado')),
  assinado_em    timestamptz,
  hash_assinado  text check (hash_assinado is null or hash_assinado ~ '^[0-9a-f]{64}$'),
  ip             text,
  user_agent     text,
  motivo_recusa  text check (motivo_recusa is null or length(motivo_recusa) <= 600),
  created_at     timestamptz not null default now(),
  unique (ata_id, user_id),
  unique (ata_id, ordem)
);
create index if not exists ata_assinantes_user_idx on public.ata_assinantes (user_id, estado);
create index if not exists ata_assinantes_workspace_idx on public.ata_assinantes (workspace_id);

-- ---------------------------------------------------------------- imutabilidade

create or replace function private.ata_imutavel()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.estado <> 'rascunho' then
      raise exception 'Ata emitida não se apaga. Cancele-a com um motivo.' using errcode = 'P0001';
    end if;
    return old;
  end if;

  if new.estado is distinct from old.estado and not (
       (old.estado = 'rascunho' and new.estado = 'em_assinatura')
    or (old.estado = 'em_assinatura' and new.estado in ('assinada', 'cancelada'))
    or (old.estado = 'assinada' and new.estado = 'cancelada')
  ) then
    raise exception 'Mudança de estado inválida (% → %).', old.estado, new.estado using errcode = 'P0001';
  end if;

  if old.estado <> 'rascunho' and (
       new.workspace_id is distinct from old.workspace_id
    or new.ano is distinct from old.ano
    or new.numero is distinct from old.numero
    or new.data_do_documento is distinct from old.data_do_documento
    or new.tipo is distinct from old.tipo
    or new.carater is distinct from old.carater
    or new.titulo is distinct from old.titulo
    or new.setor is distinct from old.setor
    or new.data_reuniao is distinct from old.data_reuniao
    or new.hora_inicio is distinct from old.hora_inicio
    or new.hora_fim is distinct from old.hora_fim
    or new.modalidade is distinct from old.modalidade
    or new.local is distinct from old.local
    or new.participantes is distinct from old.participantes
    or new.pauta is distinct from old.pauta
    or new.corpo is distinct from old.corpo
    or new.deliberacoes is distinct from old.deliberacoes
    or new.encaminhamentos is distinct from old.encaminhamentos
    or new.encerramento is distinct from old.encerramento
    or new.conteudo_canonico is distinct from old.conteudo_canonico
    or new.hash_documento is distinct from old.hash_documento
    or new.emitido_em is distinct from old.emitido_em
  ) then
    raise exception 'Ata emitida não pode ser alterada.' using errcode = 'P0001';
  end if;

  if old.hash_manifesto is not null and (
       new.manifesto is distinct from old.manifesto
    or new.hash_manifesto is distinct from old.hash_manifesto
    or new.assinada_em is distinct from old.assinada_em
  ) then
    raise exception 'As assinaturas de uma ata não podem ser alteradas.' using errcode = 'P0001';
  end if;

  if old.estado = 'cancelada' and (
       new.cancelado_em is distinct from old.cancelado_em
    or new.motivo_cancelamento is distinct from old.motivo_cancelamento
  ) then
    raise exception 'O cancelamento não pode ser alterado.' using errcode = 'P0001';
  end if;

  return new;
end $$;

drop trigger if exists atas_imutavel on public.atas;
create trigger atas_imutavel before update or delete on public.atas
  for each row execute function private.ata_imutavel();

create or replace function private.ata_assinante_imutavel()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Assinatura de ata não se apaga.' using errcode = 'P0001';
  end if;
  if old.estado <> 'pendente' and (
       new.estado is distinct from old.estado
    or new.assinado_em is distinct from old.assinado_em
    or new.hash_assinado is distinct from old.hash_assinado
    or new.nome is distinct from old.nome
    or new.cpf_mascara is distinct from old.cpf_mascara
    or new.cargo is distinct from old.cargo
    or new.setor is distinct from old.setor
    or new.ordem is distinct from old.ordem
    or new.ata_id is distinct from old.ata_id
    or new.ip is distinct from old.ip
    or new.user_agent is distinct from old.user_agent
    or new.motivo_recusa is distinct from old.motivo_recusa
    -- user_id pode virar nulo (perfil removido); o nome copiado fica.
    or (new.user_id is distinct from old.user_id and new.user_id is not null)
  ) then
    raise exception 'Assinatura registrada não pode ser alterada.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists ata_assinantes_imutavel on public.ata_assinantes;
create trigger ata_assinantes_imutavel before update or delete on public.ata_assinantes
  for each row execute function private.ata_assinante_imutavel();

-- ---------------------------------------------------------------- acesso

alter table public.atas enable row level security;
alter table public.ata_numeracao enable row level security;
alter table public.ata_assinantes enable row level security;

-- Escrita direta só no rascunho, e só nos campos da ata. Número, hash,
-- estado e assinaturas passam pelas funções abaixo.
revoke all on public.atas, public.ata_numeracao, public.ata_assinantes from anon;
revoke insert, update, delete, truncate, references, trigger on public.atas from authenticated;
revoke all on public.ata_numeracao from authenticated;
revoke insert, update, delete, truncate, references, trigger on public.ata_assinantes from authenticated;

grant insert (workspace_id, criado_por, tipo, carater, titulo, setor, data_reuniao, hora_inicio, hora_fim, modalidade, local,
              participantes, pauta, corpo, deliberacoes, encaminhamentos, encerramento)
  on public.atas to authenticated;
grant update (tipo, carater, titulo, setor, data_reuniao, hora_inicio, hora_fim, modalidade, local,
              participantes, pauta, corpo, deliberacoes, encaminhamentos, encerramento, updated_at)
  on public.atas to authenticated;
grant delete on public.atas to authenticated;

drop policy if exists atas_select_member on public.atas;
create policy atas_select_member on public.atas
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));
drop policy if exists atas_insert_member on public.atas;
create policy atas_insert_member on public.atas
  for insert to authenticated with check (
    (select private.is_workspace_member(workspace_id)) and criado_por = (select auth.uid()) and estado = 'rascunho'
  );
drop policy if exists atas_update_rascunho on public.atas;
create policy atas_update_rascunho on public.atas
  for update to authenticated
  using (
    estado = 'rascunho' and (select private.is_workspace_member(workspace_id))
    and (criado_por = (select auth.uid()) or (select private.workspace_role(workspace_id)) = 'admin')
  )
  with check (estado = 'rascunho');
drop policy if exists atas_delete_rascunho on public.atas;
create policy atas_delete_rascunho on public.atas
  for delete to authenticated using (
    estado = 'rascunho' and (select private.is_workspace_member(workspace_id))
    and (criado_por = (select auth.uid()) or (select private.workspace_role(workspace_id)) = 'admin')
  );

drop policy if exists ata_assinantes_select_member on public.ata_assinantes;
create policy ata_assinantes_select_member on public.ata_assinantes
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));

-- ---------------------------------------------------------------- funções

create or replace function private.codigo_da_ata(p_numero integer, p_ano integer)
returns text language sql immutable set search_path = '' as $$
  select lpad(p_numero::text, 3, '0') || '/' || p_ano::text
$$;

create or replace function public.emitir_ata(p_ata_id uuid, p_assinantes jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.atas;
  v_qtd integer;
  v_ano integer;
  v_num integer;
  v_hoje date;
  v_canon text;
  v_faltam text;
  v_participantes jsonb;
  v_pauta jsonb;
  v_deliberacoes jsonb;
  v_encaminhamentos jsonb;
begin
  select * into v from public.atas where id = p_ata_id for update;
  if not found or not (select private.is_workspace_member(v.workspace_id)) then
    raise exception 'Ata não encontrada.' using errcode = 'P0001';
  end if;
  if v.criado_por is distinct from (select auth.uid()) and (select private.workspace_role(v.workspace_id)) is distinct from 'admin' then
    raise exception 'Só quem criou a ata, ou um admin, pode emiti-la.' using errcode = 'P0001';
  end if;
  if v.estado <> 'rascunho' then
    raise exception 'Esta ata já foi emitida.' using errcode = 'P0001';
  end if;

  v_hoje := (now() at time zone 'America/Sao_Paulo')::date;
  if length(trim(v.titulo)) < 3 then
    raise exception 'Escreva o assunto da reunião antes de emitir.' using errcode = 'P0001';
  end if;
  if v.data_reuniao is null then
    raise exception 'Informe a data da reunião antes de emitir.' using errcode = 'P0001';
  end if;
  if v.data_reuniao > v_hoje then
    raise exception 'A data da reunião está no futuro. A ata registra uma reunião que já aconteceu.' using errcode = 'P0001';
  end if;
  if length(trim(v.local)) < 2 then
    raise exception 'Informe o local da reunião antes de emitir.' using errcode = 'P0001';
  end if;

  -- O que vai para a ata sai das listas do rascunho já limpo: textos aparados,
  -- itens vazios fora, situação e função só dos valores conhecidos.
  if exists (select 1 from jsonb_array_elements(v.participantes) e
             where jsonb_typeof(e) <> 'object'
                or coalesce(e->>'situacao', '') not in ('presente', 'convidado', 'ausente')
                or coalesce(e->>'funcao', '') not in ('', 'presidente', 'secretario')) then
    raise exception 'A lista de quem participou tem um item inválido. Recarregue a página e confira.' using errcode = 'P0001';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'nome', left(trim(e->>'nome'), 200),
           'cargo', nullif(left(trim(coalesce(e->>'cargo', '')), 120), ''),
           'situacao', e->>'situacao',
           'funcao', nullif(e->>'funcao', '')) order by x.o), '[]'::jsonb)
    into v_participantes
    from jsonb_array_elements(v.participantes) with ordinality as x(e, o)
   where length(trim(coalesce(e->>'nome', ''))) > 0;
  if not exists (select 1 from jsonb_array_elements(v_participantes) e where e->>'situacao' = 'presente') then
    raise exception 'Registre ao menos uma pessoa presente antes de emitir.' using errcode = 'P0001';
  end if;
  if (select count(*) from jsonb_array_elements(v_participantes) e where e->>'funcao' = 'presidente') > 1
     or (select count(*) from jsonb_array_elements(v_participantes) e where e->>'funcao' = 'secretario') > 1 then
    raise exception 'Só uma pessoa preside e só uma secretaria a reunião.' using errcode = 'P0001';
  end if;

  select coalesce(jsonb_agg(left(trim(e #>> '{}'), 600) order by x.o), '[]'::jsonb) into v_pauta
    from jsonb_array_elements(v.pauta) with ordinality as x(e, o)
   where jsonb_typeof(e) = 'string' and length(trim(e #>> '{}')) > 0;
  select coalesce(jsonb_agg(left(trim(e #>> '{}'), 2000) order by x.o), '[]'::jsonb) into v_deliberacoes
    from jsonb_array_elements(v.deliberacoes) with ordinality as x(e, o)
   where jsonb_typeof(e) = 'string' and length(trim(e #>> '{}')) > 0;
  if exists (select 1 from jsonb_array_elements(v.encaminhamentos) e
             where jsonb_typeof(e) <> 'object'
                or (coalesce(e->>'prazo', '') <> '' and (e->>'prazo') !~ '^\d{4}-\d{2}-\d{2}$')) then
    raise exception 'A lista de encaminhamentos tem um item inválido. Recarregue a página e confira.' using errcode = 'P0001';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'tarefa', left(trim(e->>'tarefa'), 600),
           'responsavel', nullif(left(trim(coalesce(e->>'responsavel', '')), 200), ''),
           'prazo', nullif(e->>'prazo', '')) order by x.o), '[]'::jsonb)
    into v_encaminhamentos
    from jsonb_array_elements(v.encaminhamentos) with ordinality as x(e, o)
   where length(trim(coalesce(e->>'tarefa', ''))) > 0;

  if length(trim(v.corpo)) < 10 and jsonb_array_length(v_deliberacoes) = 0 then
    raise exception 'Escreva o que foi tratado ou registre ao menos uma deliberação antes de emitir.' using errcode = 'P0001';
  end if;

  if p_assinantes is null or jsonb_typeof(p_assinantes) <> 'array' then
    raise exception 'Escolha quem assina.' using errcode = 'P0001';
  end if;
  v_qtd := jsonb_array_length(p_assinantes);
  if v_qtd < 1 or v_qtd > 30 then
    raise exception 'Escolha de 1 a 30 pessoas para assinar.' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(p_assinantes) e
             where coalesce(e->>'user_id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                or length(coalesce(e->>'cargo', '')) > 120) then
    raise exception 'Lista de quem assina inválida.' using errcode = 'P0001';
  end if;
  if (select count(distinct e->>'user_id') from jsonb_array_elements(p_assinantes) e) <> v_qtd then
    raise exception 'A mesma pessoa aparece duas vezes na lista de quem assina.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_assinantes) e
    where not exists (
      select 1 from public.workspace_members m join public.profiles p on p.id = m.user_id
      where m.workspace_id = v.workspace_id and m.user_id = (e->>'user_id')::uuid and p.active
    )
  ) then
    raise exception 'Quem assina precisa ser membro ativo deste espaço.' using errcode = 'P0001';
  end if;

  -- Como nos ofícios: quem assina assina com o nome e o CPF do cadastro da Equipe.
  select string_agg(coalesce(p.full_name, 'alguém sem nome'), ', ' order by p.full_name) into v_faltam
  from jsonb_array_elements(p_assinantes) e
  join public.profiles p on p.id = (e->>'user_id')::uuid
  where not exists (
    select 1 from public.equipe_membros q
    where q.workspace_id = v.workspace_id and q.user_id = p.id and q.situacao <> 'desligado'
      and length(trim(q.nome)) >= 2 and q.cpf_mascara is not null
  );
  if v_faltam is not null then
    raise exception 'Para assinar, a pessoa precisa ter nome completo e CPF no cadastro da Equipe. Falta completar: %.', v_faltam using errcode = 'P0001';
  end if;

  v_ano := extract(year from (now() at time zone 'America/Sao_Paulo'))::integer;
  insert into public.ata_numeracao as n (workspace_id, ano, ultimo) values (v.workspace_id, v_ano, 1)
    on conflict (workspace_id, ano) do update set ultimo = n.ultimo + 1
    returning ultimo into v_num;

  insert into public.ata_assinantes (workspace_id, ata_id, user_id, nome, cpf_mascara, cargo, setor, ordem)
  select v.workspace_id, v.id, p.id, trim(q.nome), q.cpf_mascara,
         nullif(trim(coalesce(nullif(trim(x.e->>'cargo'), ''), q.cargo, p.job_title, '')), ''),
         nullif(trim(coalesce(q.setor, '')), ''), x.o::integer
  from jsonb_array_elements(p_assinantes) with ordinality as x(e, o)
  join public.profiles p on p.id = (x.e->>'user_id')::uuid
  join lateral (
    select q.nome, q.cpf_mascara, q.cargo, q.setor from public.equipe_membros q
    where q.workspace_id = v.workspace_id and q.user_id = p.id and q.situacao <> 'desligado'
    order by q.updated_at desc nulls last limit 1
  ) q on true;

  v_canon := jsonb_build_object(
    'formato', 'ata/1',
    'emitente', (select w.name from public.workspaces w where w.id = v.workspace_id),
    'numero', private.codigo_da_ata(v_num, v_ano),
    'data', v_hoje,
    'tipo', v.tipo,
    'carater', v.carater,
    'titulo', trim(v.titulo),
    'setor', nullif(trim(coalesce(v.setor, '')), ''),
    'data_reuniao', v.data_reuniao,
    'hora_inicio', to_char(v.hora_inicio, 'HH24:MI'),
    'hora_fim', to_char(v.hora_fim, 'HH24:MI'),
    'modalidade', v.modalidade,
    'local', trim(v.local),
    'participantes', v_participantes,
    'pauta', v_pauta,
    'corpo', v.corpo,
    'deliberacoes', v_deliberacoes,
    'encaminhamentos', v_encaminhamentos,
    'encerramento', trim(v.encerramento),
    'assinantes', (select jsonb_agg(jsonb_build_object('ordem', a.ordem, 'nome', a.nome, 'cpf', a.cpf_mascara, 'cargo', a.cargo, 'setor', a.setor, 'usuario', a.user_id) order by a.ordem)
                   from public.ata_assinantes a where a.ata_id = v.id)
  )::text;

  update public.atas set
    estado = 'em_assinatura', ano = v_ano, numero = v_num, data_do_documento = v_hoje,
    conteudo_canonico = v_canon,
    hash_documento = encode(extensions.digest(convert_to(v_canon, 'UTF8'), 'sha256'), 'hex'),
    emitido_por = (select auth.uid()), emitido_em = now(), updated_at = now()
  where id = v.id;

  return private.codigo_da_ata(v_num, v_ano);
end $$;

create or replace function public.assinar_ata(p_ata_id uuid, p_hash text, p_ip text, p_user_agent text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v public.atas;
  v_manifesto text;
  v_hash text;
begin
  select * into v from public.atas where id = p_ata_id for update;
  if not found or not (select private.is_workspace_member(v.workspace_id)) then
    raise exception 'Ata não encontrada.' using errcode = 'P0001';
  end if;
  if v.estado <> 'em_assinatura' then
    raise exception 'Esta ata não está aguardando assinatura.' using errcode = 'P0001';
  end if;
  if p_hash is distinct from v.hash_documento then
    raise exception 'A ata que você viu não é a que está registrada. Recarregue a página e confira antes de assinar.' using errcode = 'P0001';
  end if;

  update public.ata_assinantes
     set estado = 'assinado', assinado_em = now(), hash_assinado = v.hash_documento,
         ip = left(p_ip, 64), user_agent = left(p_user_agent, 300)
   where ata_id = v.id and user_id = (select auth.uid()) and estado = 'pendente';
  if not found then
    raise exception 'Você não está entre quem assina esta ata, ou já assinou.' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.ata_assinantes where ata_id = v.id and estado <> 'assinado') then
    return false;
  end if;

  v_manifesto := jsonb_strip_nulls(jsonb_build_object(
    'formato', 'manifesto-de-assinaturas-da-ata/1',
    'numero', private.codigo_da_ata(v.numero, v.ano),
    'documento_sha256', v.hash_documento,
    'assinaturas', (select jsonb_agg(jsonb_build_object(
                       'ordem', a.ordem, 'nome', a.nome, 'cpf', a.cpf_mascara, 'cargo', a.cargo, 'setor', a.setor, 'usuario', a.user_id,
                       'assinado_em', to_char(a.assinado_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
                       'documento_sha256', a.hash_assinado) order by a.ordem)
                    from public.ata_assinantes a where a.ata_id = v.id)
  ))::text;
  v_hash := encode(extensions.digest(convert_to(v_manifesto, 'UTF8'), 'sha256'), 'hex');

  update public.atas set estado = 'assinada', assinada_em = now(), manifesto = v_manifesto, hash_manifesto = v_hash, updated_at = now()
   where id = v.id;
  return true;
end $$;

create or replace function public.recusar_assinatura_de_ata(p_ata_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.atas;
  v_nome text;
begin
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Explique em poucas palavras por que não vai assinar.' using errcode = 'P0001';
  end if;
  select * into v from public.atas where id = p_ata_id for update;
  if not found or not (select private.is_workspace_member(v.workspace_id)) then
    raise exception 'Ata não encontrada.' using errcode = 'P0001';
  end if;
  if v.estado <> 'em_assinatura' then
    raise exception 'Esta ata não está aguardando assinatura.' using errcode = 'P0001';
  end if;
  update public.ata_assinantes set estado = 'recusado', motivo_recusa = left(trim(p_motivo), 600), assinado_em = now()
   where ata_id = v.id and user_id = (select auth.uid()) and estado = 'pendente'
  returning nome into v_nome;
  if not found then
    raise exception 'Você não está entre quem assina esta ata, ou já decidiu.' using errcode = 'P0001';
  end if;
  -- Número emitido não volta para rascunho: a ata fica cancelada, com o
  -- motivo, e uma nova pode ser feita a partir dela, corrigida.
  update public.atas set estado = 'cancelada', cancelado_por = (select auth.uid()), cancelado_em = now(),
         motivo_cancelamento = left('Assinatura recusada por ' || v_nome || ': ' || trim(p_motivo), 600), updated_at = now()
   where id = v.id;
end $$;

create or replace function public.cancelar_ata(p_ata_id uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v public.atas;
begin
  if length(trim(coalesce(p_motivo, ''))) < 5 then
    raise exception 'Escreva o motivo do cancelamento.' using errcode = 'P0001';
  end if;
  select * into v from public.atas where id = p_ata_id for update;
  if not found or not (select private.is_workspace_member(v.workspace_id)) then
    raise exception 'Ata não encontrada.' using errcode = 'P0001';
  end if;
  if v.criado_por is distinct from (select auth.uid()) and (select private.workspace_role(v.workspace_id)) is distinct from 'admin' then
    raise exception 'Só quem criou a ata, ou um admin, pode cancelá-la.' using errcode = 'P0001';
  end if;
  if v.estado not in ('em_assinatura', 'assinada') then
    raise exception 'Só uma ata emitida pode ser cancelada. Rascunho se apaga.' using errcode = 'P0001';
  end if;
  update public.atas set estado = 'cancelada', cancelado_por = (select auth.uid()), cancelado_em = now(),
         motivo_cancelamento = left(trim(p_motivo), 600), updated_at = now()
   where id = v.id;
end $$;

revoke all on function public.emitir_ata(uuid, jsonb) from public, anon;
revoke all on function public.assinar_ata(uuid, text, text, text) from public, anon;
revoke all on function public.recusar_assinatura_de_ata(uuid, text) from public, anon;
revoke all on function public.cancelar_ata(uuid, text) from public, anon;
revoke all on function private.codigo_da_ata(integer, integer) from public, anon;
grant execute on function public.emitir_ata(uuid, jsonb) to authenticated;
grant execute on function public.assinar_ata(uuid, text, text, text) to authenticated;
grant execute on function public.recusar_assinatura_de_ata(uuid, text) to authenticated;
grant execute on function public.cancelar_ata(uuid, text) to authenticated;
grant execute on function private.codigo_da_ata(integer, integer) to authenticated;

comment on table public.atas is 'Atas de reunião do espaço. Depois de emitida, a ata é imutável (gatilho atas_imutavel) e o hash_documento é o que se assina.';
comment on table public.ata_assinantes is 'Quem assina cada ata, com nome, CPF mascarado, cargo e setor copiados do cadastro da Equipe na emissão.';
