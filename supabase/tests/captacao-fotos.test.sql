-- Testes da foto do cartaz (cvrj_captacao_fotos). Nunca rode em produção.
--   sudo supabase/tests/montar-banco-local.sh
--   sudo -u postgres psql -v ON_ERROR_STOP=1 -d redacao_local < supabase/tests/captacao-fotos.test.sql
\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on
\pset pager off

begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

select id as ws from public.workspaces where slug = 'producao' \gset
\set adm '00000000-0000-4000-8000-0000000000a1'
\set editor '00000000-0000-4000-8000-0000000000a2'
\set fora '00000000-0000-4000-8000-0000000000a3'
\set casa '00000000-0000-4000-8000-0000000000c1'
\set f1 '00000000-0000-4000-8000-0000000000f1'
\set f2 '00000000-0000-4000-8000-0000000000f2'
insert into auth.users (id, email) values (:'adm', 'adm.fotos@teste.invalid'), (:'editor', 'editor.fotos@teste.invalid'), (:'fora', 'fora.fotos@teste.invalid');
insert into public.profiles (id, username, full_name) values (:'adm', 'adm.fotos', 'Pessoa Administradora'), (:'editor', 'editor.fotos', 'Pessoa Editora'), (:'fora', 'fora.fotos', 'Pessoa de Fora');
insert into public.workspace_members (workspace_id, user_id, role) values (:'ws', :'adm', 'admin'), (:'ws', :'editor', 'editor');
insert into public.captacao_estabelecimentos (id, workspace_id, campanha, codigo, nome, cnpj, responsavel, email, endereco, cidade, consentimento)
values (:'casa', :'ws', 'desengasgo', 'ABCDEF', 'Lanchonete de Teste', '11222333000181', 'Pessoa Responsável', 'dono@teste.invalid', 'Rua de Teste, 1', 'Rio de Janeiro', 'Aceite de teste do cadastro.');

create function pg_temp.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', 'aal2')::text, true)
$$;

-- ================================================================ privilégios

select ok(not has_table_privilege('anon', 'public.captacao_fotos', 'select'), 'visitante sem sessão não lê');
select ok(has_table_privilege('authenticated', 'public.captacao_fotos', 'select'), 'quem está logado lê (o RLS filtra)');
select ok(not has_table_privilege('authenticated', 'public.captacao_fotos', 'insert') and not has_table_privilege('authenticated', 'public.captacao_fotos', 'update')
  and not has_table_privilege('authenticated', 'public.captacao_fotos', 'delete'), 'quem está logado não grava: só o servidor');
select ok((select relrowsecurity from pg_class where oid = 'public.captacao_fotos'::regclass), 'RLS ligado');

-- ================================================================ regras da linha

insert into public.captacao_fotos (id, workspace_id, estabelecimento_id, caminho, largura, altura, consentimento)
values (:'f1', :'ws', :'casa', 'captacao/fotos/ws/casa/f1.jpg', 1600, 1200, 'Autorizo divulgar a foto de teste.');
select is((select situacao from public.captacao_fotos where id = :'f1'), 'pendente', 'a foto nasce pendente');
select throws_ok($$insert into public.captacao_fotos (workspace_id, estabelecimento_id, caminho, consentimento) select workspace_id, id, 'voluntarios/x.jpg', 'Autorizo divulgar a foto de teste.' from public.captacao_estabelecimentos where codigo = 'ABCDEF'$$, '23514', null, 'caminho fora da pasta das fotos é recusado');
select throws_ok($$insert into public.captacao_fotos (workspace_id, estabelecimento_id, caminho, consentimento) select workspace_id, id, 'captacao/fotos/a.jpg', 'curto' from public.captacao_estabelecimentos where codigo = 'ABCDEF'$$, '23514', null, 'sem o texto do aceite não grava');
select throws_ok($$update public.captacao_fotos set situacao = 'aprovada' where caminho = 'captacao/fotos/ws/casa/f1.jpg'$$, '23514', null, 'decisão sem data é recusada');
select throws_ok($$update public.captacao_fotos set caminho = null where caminho = 'captacao/fotos/ws/casa/f1.jpg'$$, '23514', null, 'pendente sem arquivo é recusada');
update public.captacao_fotos set situacao = 'aprovada', decidida_em = now(), decidida_por = :'adm' where id = :'f1';
insert into public.captacao_fotos (id, workspace_id, estabelecimento_id, caminho, consentimento)
values (:'f2', :'ws', :'casa', 'captacao/fotos/ws/casa/f2.jpg', 'Autorizo divulgar a foto de teste.');
select throws_ok(format($$update public.captacao_fotos set situacao = 'aprovada', decidida_em = now() where id = %L$$, :'f2'), '23505', null, 'uma foto publicada por estabelecimento');
update public.captacao_fotos set situacao = 'recusada', caminho = null, decidida_em = now(), decidida_por = :'adm' where id = :'f2';
select is((select count(*)::int from public.captacao_fotos where estabelecimento_id = :'casa'), 2, 'recusada fica sem o arquivo, só com a linha');

-- ================================================================ quem lê

set local role authenticated;
select pg_temp.como(:'adm');
select is((select count(*)::int from public.captacao_fotos), 2, 'administrador do espaço lê');
select pg_temp.como(:'editor');
select is((select count(*)::int from public.captacao_fotos), 0, 'editor não lê');
select pg_temp.como(:'fora');
select is((select count(*)::int from public.captacao_fotos), 0, 'quem não é do espaço não lê');
reset role;
set local role anon;
select throws_ok('select count(*) from public.captacao_fotos', '42501', null, 'visitante sem sessão é barrado');
reset role;

-- ================================================================ exclusão do cadastro

delete from public.captacao_estabelecimentos where id = :'casa';
select is((select count(*)::int from public.captacao_fotos), 0, 'excluir o estabelecimento leva as fotos junto');

select * from finish();
rollback;
