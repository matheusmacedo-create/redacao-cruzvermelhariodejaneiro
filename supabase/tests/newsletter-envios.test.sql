-- Testes do registro de envios da newsletter (cvrj_newsletter_envios). Nunca rode em produção.
--   sudo supabase/tests/montar-banco-local.sh
--   sudo -u postgres psql -v ON_ERROR_STOP=1 -d redacao_local < supabase/tests/newsletter-envios.test.sql
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset pager off

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select id as ws from public.workspaces where slug = 'producao' \gset
\set membro '00000000-0000-4000-8000-0000000000b1'
\set fora '00000000-0000-4000-8000-0000000000b2'
\set outro_ws '00000000-0000-4000-8000-0000000000b3'
\set pessoa '00000000-0000-4000-8000-0000000000b4'
\set pessoa2 '00000000-0000-4000-8000-0000000000b5'
insert into auth.users (id, email) values (:'membro', 'membro.envios@teste.invalid'), (:'fora', 'fora.envios@teste.invalid');
insert into public.profiles (id, username, full_name) values (:'membro', 'membro.envios', 'Pessoa do Espaço'), (:'fora', 'fora.envios', 'Pessoa de Fora');
insert into public.workspace_members (workspace_id, user_id, role) values (:'ws', :'membro', 'editor');
insert into public.workspaces (id, name, slug, kind) values (:'outro_ws', 'Outro espaço', 'outro-espaco-envios', 'demo');
insert into public.workspace_members (workspace_id, user_id, role) values (:'outro_ws', :'fora', 'admin');
insert into public.newsletter_inscritos (id, workspace_id, email) values (:'pessoa', :'ws', 'leitora.envios@teste.invalid');
insert into public.newsletter_inscritos (id, workspace_id, email) values (:'pessoa2', :'outro_ws', 'outra.envios@teste.invalid');

create function pg_temp.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', 'aal2')::text, true)
$$;

-- ================================================================ privilégios

select ok(not has_table_privilege('anon', 'public.newsletter_envios', 'select'), 'visitante sem sessão não lê');
select ok(has_table_privilege('authenticated', 'public.newsletter_envios', 'select'), 'quem está logado lê (o RLS filtra)');
select ok(not has_table_privilege('authenticated', 'public.newsletter_envios', 'insert') and not has_table_privilege('authenticated', 'public.newsletter_envios', 'update')
  and not has_table_privilege('authenticated', 'public.newsletter_envios', 'delete'), 'quem está logado não grava: só o servidor');
select ok((select relrowsecurity from pg_class where oid = 'public.newsletter_envios'::regclass), 'RLS ligado');

-- ================================================================ regras da linha

insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca, id_externo) values (:'ws', :'pessoa', 'email', 'sequencia-1', 're_123');
insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca, id_externo) values (:'ws', :'pessoa', 'whatsapp', 'sequencia-1', 'wamid.123');
insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca) values (:'ws', :'pessoa', 'email', 'boas-vindas');
insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca) values (:'ws', :'pessoa', 'email', 'material');
insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca, id_externo) values (:'outro_ws', :'pessoa2', 'email', 'sequencia-1', 're_999');
select is((select count(*)::int from public.newsletter_envios where inscrito_id = :'pessoa'), 4, 'envios sem código convivem: o código só é único quando existe');
select throws_ok(format($$insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca, id_externo) values (%L, %L, 'email', 'sequencia-2', 're_123')$$, :'ws', :'pessoa'), '23505', null, 'o mesmo código do Resend não entra duas vezes');
select lives_ok(format($$insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca, id_externo) values (%L, %L, 'whatsapp', 'sequencia-2', 're_123')$$, :'ws', :'pessoa'), 'o mesmo código em outro canal é outro envio');
select throws_ok(format($$insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca) values (%L, %L, 'sms', 'sequencia-1')$$, :'ws', :'pessoa'), '23514', null, 'canal que não é e-mail nem WhatsApp é recusado');
select throws_ok(format($$insert into public.newsletter_envios (workspace_id, inscrito_id, canal, peca) values (%L, %L, 'email', '')$$, :'ws', :'pessoa'), '23514', null, 'mensagem sem nome é recusada');
select ok((select enviado_em is not null and entregue_em is null and aberto_em is null and clicado_em is null from public.newsletter_envios where id_externo = 're_123' and canal = 'email'), 'nasce enviado, sem entrega, abertura nem clique');

-- ================================================================ quem lê

set local role authenticated;
select pg_temp.como(:'membro');
select is((select count(*)::int from public.newsletter_envios), 5, 'quem é do espaço lê os envios do espaço');
select pg_temp.como(:'fora');
select is((select count(*)::int from public.newsletter_envios), 1, 'quem é de outro espaço lê só os do espaço dele');
reset role;
set local role anon;
select throws_ok('select count(*) from public.newsletter_envios', '42501', null, 'visitante sem sessão é barrado');
reset role;

-- ================================================================ exclusão do inscrito

delete from public.newsletter_inscritos where id = :'pessoa';
select is((select count(*)::int from public.newsletter_envios where workspace_id = :'ws'), 0, 'apagar o inscrito leva os envios junto');

select * from finish();
rollback;
