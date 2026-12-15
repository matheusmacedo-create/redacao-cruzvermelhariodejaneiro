-- Testes das atas de reunião (supabase/migrations/20261215120000_cvrj_atas.sql).
-- Só em banco local (supabase/tests/montar-banco-local.sh), numa transação desfeita no fim.
-- Não precisa de pgTAP: cada conferência levanta erro se falhar, e o fim imprime "atas: ok".
--
--   sudo -u postgres psql -v ON_ERROR_STOP=1 -d redacao_local < supabase/tests/atas.test.sql

\set QUIET 1
\pset format unaligned
\pset tuples_only on
\pset pager off

begin;
set local search_path = public, extensions;

select id as ws from public.workspaces where slug = 'producao' \gset
\set admin '00000000-0000-4000-8000-0000000000a1'
\set autor '00000000-0000-4000-8000-0000000000e1'
\set secretaria '00000000-0000-4000-8000-0000000000c1'
\set semficha '00000000-0000-4000-8000-0000000000c2'
insert into auth.users (id, email) values (:'admin', 'admin.atas@teste.invalid'), (:'autor', 'autor.atas@teste.invalid'),
  (:'secretaria', 'secretaria.atas@teste.invalid'), (:'semficha', 'semficha.atas@teste.invalid');
insert into public.profiles (id, username, full_name) values (:'admin', 'admin.atas', 'Pessoa Admin'), (:'autor', 'autor.atas', 'Pessoa Autora'),
  (:'secretaria', 'secretaria.atas', 'Pessoa Secretária'), (:'semficha', 'semficha.atas', 'Pessoa Sem Ficha');
insert into public.workspace_members (workspace_id, user_id, role) values (:'ws', :'admin', 'admin'), (:'ws', :'autor', 'editor'),
  (:'ws', :'secretaria', 'colaborador'), (:'ws', :'semficha', 'colaborador');
insert into public.equipe_membros (workspace_id, user_id, nome, cpf_mascara, cargo, setor) values
  (:'ws', :'autor', 'Pessoa Autora da Silva', '***.111.222-**', 'Diretora', 'Diretoria'),
  (:'ws', :'secretaria', 'Pessoa Secretária Souza', '***.333.444-**', 'Secretária', 'Administrativo');

create function pg_temp.como(p_usuario uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_usuario, 'role', 'authenticated', 'aal', 'aal2')::text, true)
$$;
create function pg_temp.confere(p_ok boolean, p_o_que text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALHOU: %', p_o_que; end if;
end $$;
-- Roda um comando que deve falhar e confere o começo da mensagem.
create function pg_temp.recusa(p_sql text, p_mensagem text, p_o_que text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALHOU (não recusou): %', p_o_que;
exception when others then
  if sqlerrm like 'FALHOU%' then raise; end if;
  if position(p_mensagem in sqlerrm) = 0 then raise exception 'FALHOU: % (veio: %)', p_o_que, sqlerrm; end if;
end $$;
grant execute on function pg_temp.confere(boolean, text), pg_temp.recusa(text, text, text), pg_temp.como(uuid) to authenticated;

-- ================================================================ rascunho

select pg_temp.como(:'autor');
set local role authenticated;
insert into public.atas (workspace_id, criado_por, tipo, carater, titulo, setor, data_reuniao, hora_inicio, hora_fim, local, participantes, pauta, corpo, deliberacoes, encaminhamentos)
values (:'ws', :'autor', 'diretoria', 'ordinaria', '  Reunião de dezembro  ', 'Diretoria', (now() at time zone 'America/Sao_Paulo')::date, '14:00', '16:30', 'Sede da filial',
  '[{"nome":"Pessoa Autora","cargo":"Diretora","situacao":"presente","funcao":"presidente"},{"nome":"  ","situacao":"presente"},{"nome":"Pessoa Secretária","situacao":"presente","funcao":"secretario"},{"nome":"Convidada","situacao":"convidado"},{"nome":"Ausente","situacao":"ausente"}]',
  '["  Abertura  ", "", "Campanha de inverno"]', 'Relato da reunião com mais de dez letras.', '["Aprovar a campanha", "  "]',
  '[{"tarefa":"Comprar cobertores","responsavel":"Logística","prazo":"2027-01-10"},{"tarefa":"  ","responsavel":"x"}]')
returning id as ata \gset
select pg_temp.confere((select estado from public.atas where id = :'ata') = 'rascunho', 'nasce rascunho');
update public.atas set titulo = 'Reunião ordinária de dezembro' where id = :'ata';
select pg_temp.confere((select titulo from public.atas where id = :'ata') = 'Reunião ordinária de dezembro', 'quem criou edita o rascunho');
select pg_temp.recusa(format('update public.atas set estado = %L where id = %L', 'assinada', :'ata'), 'permission denied', 'estado não se muda direto');
select pg_temp.recusa(format('update public.atas set numero = 7 where id = %L', :'ata'), 'permission denied', 'número não se muda direto');
reset role;

-- Outra pessoa do espaço não edita o rascunho de quem criou (a política filtra: nada muda).
select pg_temp.como(:'secretaria');
set local role authenticated;
update public.atas set titulo = 'Mexi' where id = :'ata';
select pg_temp.confere((select titulo from public.atas where id = :'ata') = 'Reunião ordinária de dezembro', 'outra pessoa não edita o rascunho');
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000c1"}]'), 'Só quem criou a ata', 'outra pessoa não emite');
reset role;

-- ================================================================ emissão

select pg_temp.como(:'autor');
set local role authenticated;
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000c2"}]'), 'Falta completar: Pessoa Sem Ficha', 'quem não tem ficha na Equipe não assina');
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[]'), 'Escolha de 1 a 30', 'precisa de quem assina');
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"},{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'duas vezes', 'a mesma pessoa duas vezes');
update public.atas set data_reuniao = (now() at time zone 'America/Sao_Paulo')::date + 3 where id = :'ata';
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'no futuro', 'reunião no futuro não vira ata');
update public.atas set data_reuniao = (now() at time zone 'America/Sao_Paulo')::date - 2, participantes = '[{"nome":"X","situacao":"talvez"}]' where id = :'ata';
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'item inválido', 'situação desconhecida');
update public.atas set participantes = '[{"nome":"X","situacao":"ausente"}]' where id = :'ata';
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'ao menos uma pessoa presente', 'precisa de alguém presente');
update public.atas set participantes = '[{"nome":"A","situacao":"presente","funcao":"presidente"},{"nome":"B","situacao":"presente","funcao":"presidente"}]' where id = :'ata';
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'Só uma pessoa preside', 'dois presidentes');
update public.atas set
  participantes = '[{"nome":"Pessoa Autora","cargo":"Diretora","situacao":"presente","funcao":"presidente"},{"nome":"  ","situacao":"presente"},{"nome":"Pessoa Secretária","situacao":"presente","funcao":"secretario"},{"nome":"Convidada","situacao":"convidado"},{"nome":"Ausente","situacao":"ausente"}]',
  corpo = 'curto', deliberacoes = '[]' where id = :'ata';
select pg_temp.recusa(format('select public.emitir_ata(%L, %L)', :'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1"}]'), 'o que foi tratado', 'sem relato nem deliberação');
update public.atas set corpo = 'Relato da reunião com mais de dez letras.', deliberacoes = '["Aprovar a campanha", "  "]' where id = :'ata';

select public.emitir_ata(:'ata', '[{"user_id":"00000000-0000-4000-8000-0000000000e1","cargo":"Presidente da mesa"},{"user_id":"00000000-0000-4000-8000-0000000000c1"}]') as numero \gset
select pg_temp.confere(:'numero' = '001/' || extract(year from (now() at time zone 'America/Sao_Paulo'))::text, 'a primeira ata do ano é a 001');
select pg_temp.confere((select estado from public.atas where id = :'ata') = 'em_assinatura', 'emitida vai para assinatura');
select pg_temp.confere((select hash_documento = encode(extensions.digest(convert_to(conteudo_canonico, 'UTF8'), 'sha256'), 'hex') from public.atas where id = :'ata'), 'o hash é o do texto congelado');
select conteudo_canonico::jsonb as canon from public.atas where id = :'ata' \gset
select pg_temp.confere((:'canon'::jsonb ->> 'formato') = 'ata/1', 'formato ata/1');
select pg_temp.confere((:'canon'::jsonb ->> 'titulo') = 'Reunião ordinária de dezembro', 'título aparado');
select pg_temp.confere(jsonb_array_length(:'canon'::jsonb -> 'participantes') = 4, 'participante sem nome sai');
select pg_temp.confere((:'canon'::jsonb -> 'participantes' -> 0 ->> 'funcao') = 'presidente' and (:'canon'::jsonb -> 'participantes' -> 2 -> 'funcao') = 'null'::jsonb, 'função de quem não tem fica nula');
select pg_temp.confere((:'canon'::jsonb -> 'pauta') = '["Abertura", "Campanha de inverno"]'::jsonb, 'pauta limpa');
select pg_temp.confere((:'canon'::jsonb -> 'deliberacoes') = '["Aprovar a campanha"]'::jsonb, 'deliberações limpas');
select pg_temp.confere(jsonb_array_length(:'canon'::jsonb -> 'encaminhamentos') = 1 and (:'canon'::jsonb -> 'encaminhamentos' -> 0 ->> 'prazo') = '2027-01-10', 'encaminhamento sem tarefa sai');
select pg_temp.confere((:'canon'::jsonb ->> 'hora_inicio') = '14:00' and (:'canon'::jsonb ->> 'hora_fim') = '16:30', 'horas no formato HH:MM');
select pg_temp.confere((:'canon'::jsonb -> 'assinantes' -> 0 ->> 'nome') = 'Pessoa Autora da Silva' and (:'canon'::jsonb -> 'assinantes' -> 0 ->> 'cargo') = 'Presidente da mesa'
  and (:'canon'::jsonb -> 'assinantes' -> 0 ->> 'cpf') = '***.111.222-**', 'quem assina vem da ficha da Equipe, com o cargo da tela');
select pg_temp.confere((:'canon'::jsonb -> 'assinantes' -> 1 ->> 'cargo') = 'Secretária', 'sem cargo na tela, vale o da ficha');

update public.atas set titulo = 'Mudei' where id = :'ata';
select pg_temp.confere((select titulo from public.atas where id = :'ata') = 'Reunião ordinária de dezembro', 'emitida não se edita pela tela');
delete from public.atas where id = :'ata';
select pg_temp.confere(exists (select 1 from public.atas where id = :'ata'), 'emitida não se apaga pela tela');
reset role;

-- Nem por fora da tela: o gatilho barra.
select pg_temp.recusa(format('update public.atas set corpo = %L where id = %L', 'outro texto', :'ata'), 'Ata emitida não pode ser alterada', 'gatilho barra a edição');
select pg_temp.recusa(format('delete from public.atas where id = %L', :'ata'), 'Ata emitida não se apaga', 'gatilho barra o apagar');
select pg_temp.recusa(format('update public.atas set estado = %L where id = %L', 'rascunho', :'ata'), 'Mudança de estado inválida', 'não volta para rascunho');

-- ================================================================ assinatura

select hash_documento as hash from public.atas where id = :'ata' \gset
select pg_temp.como(:'semficha');
set local role authenticated;
select pg_temp.recusa(format('select public.assinar_ata(%L, %L, %L, %L)', :'ata', :'hash', '1.1.1.1', 'teste'), 'não está entre quem assina', 'quem não foi escolhido não assina');
reset role;

select pg_temp.como(:'secretaria');
set local role authenticated;
select pg_temp.recusa(format('select public.assinar_ata(%L, %L, %L, %L)', :'ata', repeat('0', 64), '1.1.1.1', 'teste'), 'não é a que está registrada', 'hash errado não assina');
select pg_temp.confere(public.assinar_ata(:'ata', :'hash', '1.1.1.1', 'teste') = false, 'a primeira assinatura não conclui');
select pg_temp.recusa(format('select public.assinar_ata(%L, %L, %L, %L)', :'ata', :'hash', '1.1.1.1', 'teste'), 'já assinou', 'não assina duas vezes');
reset role;

select pg_temp.como(:'autor');
set local role authenticated;
select pg_temp.confere(public.assinar_ata(:'ata', :'hash', '2.2.2.2', 'teste') = true, 'a última assinatura conclui');
select pg_temp.confere((select estado = 'assinada' and hash_manifesto is not null and assinada_em is not null from public.atas where id = :'ata'), 'assinada, com o manifesto');
select pg_temp.confere((select hash_manifesto = encode(extensions.digest(convert_to(manifesto, 'UTF8'), 'sha256'), 'hex') from public.atas where id = :'ata'), 'o hash do manifesto confere');
select pg_temp.confere((select count(*) from public.ata_assinantes where ata_id = :'ata' and estado = 'assinado' and hash_assinado = :'hash') = 2, 'as duas assinaturas guardam o hash');
reset role;

select pg_temp.recusa(format('update public.ata_assinantes set nome = %L where ata_id = %L', 'Outra', :'ata'), 'Assinatura registrada não pode ser alterada', 'assinatura não muda');
select pg_temp.recusa(format('delete from public.ata_assinantes where ata_id = %L', :'ata'), 'Assinatura de ata não se apaga', 'assinatura não se apaga');

-- ================================================================ cancelamento

select pg_temp.como(:'secretaria');
set local role authenticated;
select pg_temp.recusa(format('select public.cancelar_ata(%L, %L)', :'ata', 'motivo qualquer'), 'Só quem criou a ata', 'quem não criou não cancela');
reset role;
select pg_temp.como(:'autor');
set local role authenticated;
select pg_temp.recusa(format('select public.cancelar_ata(%L, %L)', :'ata', 'x'), 'motivo do cancelamento', 'cancelar pede motivo');
select public.cancelar_ata(:'ata', 'A data da reunião estava errada.');
select pg_temp.confere((select estado = 'cancelada' and motivo_cancelamento = 'A data da reunião estava errada.' from public.atas where id = :'ata'), 'cancelada, com o motivo');
reset role;
select pg_temp.recusa(format('update public.atas set motivo_cancelamento = %L where id = %L', 'outro', :'ata'), 'O cancelamento não pode ser alterado', 'motivo não muda');

-- ================================================================ recusa e numeração

select pg_temp.como(:'autor');
set local role authenticated;
insert into public.atas (workspace_id, criado_por, titulo, data_reuniao, local, participantes, deliberacoes)
values (:'ws', :'autor', 'Segunda reunião', (now() at time zone 'America/Sao_Paulo')::date, 'Google Meet', '[{"nome":"A","situacao":"presente"}]', '["Uma decisão"]')
returning id as ata2 \gset
select public.emitir_ata(:'ata2', '[{"user_id":"00000000-0000-4000-8000-0000000000c1"}]') as numero2 \gset
select pg_temp.confere(:'numero2' = '002/' || extract(year from (now() at time zone 'America/Sao_Paulo'))::text, 'a segunda ata é a 002');
reset role;
select pg_temp.como(:'secretaria');
set local role authenticated;
select pg_temp.recusa(format('select public.recusar_assinatura_de_ata(%L, %L)', :'ata2', 'não'), 'Explique', 'recusar pede motivo');
select public.recusar_assinatura_de_ata(:'ata2', 'O relato não bate com o que foi decidido.');
select pg_temp.confere((select estado = 'cancelada' and motivo_cancelamento like 'Assinatura recusada por Pessoa Secretária Souza:%' from public.atas where id = :'ata2'), 'a recusa cancela, com o nome e o motivo');
reset role;

-- Rascunho se apaga; o admin também apaga o de outra pessoa.
select pg_temp.como(:'autor');
set local role authenticated;
insert into public.atas (workspace_id, criado_por, titulo) values (:'ws', :'autor', 'Rascunho para apagar') returning id as ata3 \gset
reset role;
select pg_temp.como(:'admin');
set local role authenticated;
delete from public.atas where id = :'ata3';
select pg_temp.confere(not exists (select 1 from public.atas where id = :'ata3'), 'admin apaga rascunho de outra pessoa');
reset role;

-- Quem é de fora do espaço não vê nada.
select pg_temp.como('00000000-0000-4000-8000-0000000000ff');
set local role authenticated;
select pg_temp.confere((select count(*) from public.atas) = 0 and (select count(*) from public.ata_assinantes) = 0, 'quem não é do espaço não vê atas');
select pg_temp.recusa(format('select * from public.ata_numeracao'), 'permission denied', 'a numeração não se lê');
reset role;

select 'atas: ok';
rollback;
