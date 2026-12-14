-- Newsletter: cada mensagem enviada, por canal, e o que aconteceu com ela (14/12/2026).
--
-- Até aqui a sequência de boas-vindas só guardava em que passo cada pessoa estava (newsletter_sequencia). O Resend
-- já avisava o Palácio de entrega, devolução e denúncia (app/api/webhooks/resend), mas a sequência não guardava o
-- código de cada envio, então esses avisos não chegavam a ela; abertura e clique eram descartados. Em 14/12/2026
-- não dava para dizer se uma mensagem tinha sido aberta: a primeira mensagem trouxe zero visitas ao site.
--
-- Esta tabela é o registro de cada mensagem que sai para um inscrito, por e-mail ou por WhatsApp, e o que se soube
-- dela depois: entregue, aberta (no WhatsApp, lida), clicada, falhou. É a base da medição dos disparos e das regras
-- do funil (quem não clica há 90 dias sai do ciclo, quem comprou sai da oferta).
--
-- Só acrescenta: tabela nova, nenhum código no ar a conhece. Escrita só pelo servidor (service role): a rotina da
-- sequência e as rotas dos webhooks. Quem está logado só lê, e só a do próprio espaço.

create table if not exists public.newsletter_envios (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  inscrito_id  uuid not null references public.newsletter_inscritos (id) on delete cascade,
  canal        text not null check (canal in ('email', 'whatsapp')),
  -- Que mensagem foi: 'sequencia-1' a 'sequencia-4', 'boas-vindas', 'material', 'edicao:<id>'.
  peca         text not null check (length(peca) between 1 and 120),
  -- O código que o Resend ou o WhatsApp devolveu no envio: é por ele que os avisos de depois acham a linha.
  id_externo   text,
  enviado_em   timestamptz not null default now(),
  entregue_em  timestamptz,
  -- No WhatsApp, "lido".
  aberto_em    timestamptz,
  clicado_em   timestamptz,
  falhou_em    timestamptz,
  falha        text
);

comment on table public.newsletter_envios is
  'Cada mensagem da newsletter enviada a um inscrito, por canal (e-mail ou WhatsApp), e o que aconteceu com ela. Escrita só pelo servidor.';
comment on column public.newsletter_envios.aberto_em is
  'E-mail: a primeira abertura que o Resend avisou (o Mail Privacy Protection da Apple abre sozinho, conte com isso). WhatsApp: lida.';

-- Um aviso do Resend ou do WhatsApp acha a linha pelo código do envio.
create unique index if not exists newsletter_envios_externo_idx
  on public.newsletter_envios (canal, id_externo)
  where id_externo is not null;

-- O que saiu de cada mensagem, por espaço e período.
create index if not exists newsletter_envios_peca_idx
  on public.newsletter_envios (workspace_id, peca, enviado_em);

-- O histórico de uma pessoa, e a chave estrangeira apagando em cascata.
create index if not exists newsletter_envios_inscrito_idx
  on public.newsletter_envios (inscrito_id, enviado_em);

alter table public.newsletter_envios enable row level security;
revoke all on public.newsletter_envios from anon, authenticated;
grant select on public.newsletter_envios to authenticated;

drop policy if exists newsletter_envios_select_member on public.newsletter_envios;
create policy newsletter_envios_select_member on public.newsletter_envios
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
