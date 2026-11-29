-- Newsletter: a sequência de boas-vindas (29/11/2026).
--
-- Quem deixa o e-mail no site recebia uma mensagem (as boas-vindas ou o material) e mais nada: em 29/11/2026 a lista
-- tinha 69 pessoas e nenhuma edição enviada. A sequência manda, nos 14 dias seguintes à inscrição, quatro mensagens
-- curtas e úteis (lib/newsletter/sequencia.ts), e pergunta se a pessoa mora no estado do Rio, para o que vem depois
-- servir a ela: curso e voluntariado para quem é daqui, leitura e doação para quem não é.
--
-- Duas tabelas novas, só acréscimos:
--
--  1. newsletter_config: os ajustes da newsletter por espaço. Hoje, um só: a sequência ligada ou não. NASCE
--     DESLIGADA: nada é enviado até alguém ligar na tela (Newsletter › Configuração).
--
--  2. newsletter_sequencia: em que passo cada inscrito está, e a região que ele informou. Fica FORA de
--     newsletter_inscritos de propósito: cada escrita naquela tabela mexe no updated_at (gatilho
--     newsletter_inscritos_touch), que é a trava de um dia da entrega de material a quem já está na lista
--     (app/api/newsletter/inscrever). Marcar o passo lá faria a pessoa pedir um guia no dia de uma mensagem da
--     sequência e não receber.
--
-- Escrita só pelo servidor (service role): a rota de inscrição, a rotina diária e a página da pergunta. Quem está
-- logado só lê, e só o do próprio espaço.

create table if not exists public.newsletter_config (
  workspace_id        uuid primary key references public.workspaces (id) on delete cascade,
  sequencia_ligada    boolean not null default false,
  -- Só quem se inscreve DEPOIS de ligar entra na sequência: a lista antiga não recebe quatro mensagens de surpresa.
  sequencia_ligada_em timestamptz,
  atualizado_por      uuid,
  atualizado_em       timestamptz not null default now()
);

comment on table public.newsletter_config is
  'Ajustes da newsletter por espaço. A sequência de boas-vindas nasce desligada. Escrita só pelo servidor.';

alter table public.newsletter_config enable row level security;
revoke all on public.newsletter_config from anon, authenticated;
grant select on public.newsletter_config to authenticated;

drop policy if exists newsletter_config_select_member on public.newsletter_config;
create policy newsletter_config_select_member on public.newsletter_config
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));

create table if not exists public.newsletter_sequencia (
  inscrito_id   uuid primary key references public.newsletter_inscritos (id) on delete cascade,
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  -- Os dias de cada mensagem contam daqui.
  inicio        timestamptz not null default now(),
  -- Quantas mensagens da sequência já saíram para a pessoa (0 = nenhuma ainda).
  passo         smallint not null default 0 check (passo between 0 and 20),
  enviado_em    timestamptz,
  -- rj: mora no estado do Rio de Janeiro. fora: mora em outro lugar. Vazio: ainda não respondeu.
  regiao        text check (regiao in ('rj', 'fora')),
  regiao_em     timestamptz
);

comment on table public.newsletter_sequencia is
  'Sequência de boas-vindas da newsletter: o passo de cada inscrito e a região que ele informou. Escrita só pelo servidor.';

-- A rotina diária lê por espaço, na ordem de entrada, só quem ainda tem mensagem a receber.
create index if not exists newsletter_sequencia_a_enviar_idx
  on public.newsletter_sequencia (workspace_id, inicio)
  where passo < 4;

alter table public.newsletter_sequencia enable row level security;
revoke all on public.newsletter_sequencia from anon, authenticated;
grant select on public.newsletter_sequencia to authenticated;

drop policy if exists newsletter_sequencia_select_member on public.newsletter_sequencia;
create policy newsletter_sequencia_select_member on public.newsletter_sequencia
  for select to authenticated
  using ((select private.is_workspace_member(workspace_id)));
