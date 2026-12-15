-- Newsletter: inscrição só com o WhatsApp, pela conversa do número da newsletter (15/12/2026).
--
-- Até aqui toda inscrição precisava de e-mail: a lista nasceu das caixas do site, e o WhatsApp era um campo opcional
-- ao lado (20261129180000). Com o número próprio da newsletter (14/12/2026), quem escreve para ele e ainda não está
-- na lista recebe o convite com o texto da autorização e o botão "Quero receber"; o toque é a autorização, e a pessoa
-- entra na lista só com o número. Para o público da filial, quase todo acima de 50 anos e no celular, pedir o e-mail
-- no meio da conversa faz mais gente desistir do que entrar.
--
-- O que muda:
--
--  1. `email` deixa de ser obrigatório. Toda linha continua precisando de um canal: o e-mail, o WhatsApp ou os dois
--     (newsletter_inscritos_email_ou_whatsapp). A regra do formato do e-mail e o índice único por espaço seguem
--     valendo para quem tem e-mail; linhas sem e-mail não entram no índice (null não repete).
--  2. A origem 'whatsapp', para a tela e a exportação dizerem de onde veio a inscrição.
--  3. Um índice para achar a pessoa pelo número: cada mensagem que chega ao número da newsletter procura a inscrição
--     de quem escreveu.
--  4. Uma inscrição confirmada só com o WhatsApp por número, em cada espaço: a mesma mensagem entregue duas vezes
--     pela Kapso não inscreve duas vezes.
--
-- Só relaxa e acrescenta: as linhas de hoje têm todas e-mail e passam na regra nova. O código no ar continua
-- funcionando; o que lê o e-mail passa a ignorar as linhas sem ele no deploy que vem junto. Quem sai pelo WhatsApp
-- tendo só o número fica como 'descadastrado', com o número guardado, para provar quando saiu e não ser chamado de
-- novo (o SAIR de quem tem e-mail segue apagando só o número).

alter table public.newsletter_inscritos alter column email drop not null;

do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_email_ou_whatsapp
    check (email is not null or whatsapp is not null);
exception when duplicate_object then null;
end $$;

alter table public.newsletter_inscritos
  drop constraint if exists newsletter_inscritos_origem_check;
alter table public.newsletter_inscritos
  add constraint newsletter_inscritos_origem_check
  check (origem in ('home', 'materia', 'pagina', 'importado', 'manual', 'voluntariado', 'popup', 'desengasgo', 'whatsapp'));

create index if not exists newsletter_inscritos_whatsapp_idx
  on public.newsletter_inscritos (workspace_id, whatsapp)
  where whatsapp is not null;

create unique index if not exists newsletter_inscritos_so_whatsapp_idx
  on public.newsletter_inscritos (workspace_id, whatsapp)
  where email is null and estado = 'confirmado';

comment on column public.newsletter_inscritos.email is
  'Opcional desde 15/12/2026: a inscrição pela conversa do WhatsApp da newsletter tem só o número. Toda linha tem e-mail, WhatsApp ou os dois.';
