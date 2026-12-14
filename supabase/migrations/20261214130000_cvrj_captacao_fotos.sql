-- Campanha do Desengasgo: a foto do cartaz no lugar onde ficou (14/12/2026).
--
-- Pedido do Matheus: no comprovante, o dono do estabelecimento manda uma foto
-- de onde colou o cartaz. A foto, depois de conferida pela equipe, aparece na
-- página da campanha com o nome da casa: incentiva o vizinho e divulga quem
-- participa.
--
-- Só acréscimo: uma tabela.
--
--  captacao_fotos  cada foto enviada pelo comprovante, com o aceite de
--                  divulgação como a pessoa leu e a decisão da equipe.
--
-- Por que conferir antes de publicar: o código de participação está impresso
-- no QR do cartaz, então qualquer pessoa que lê o cartaz consegue abrir o
-- comprovante. Nada vai ao site sem um administrador aprovar.
--
-- O arquivo fica no Blob privado (caminho). Foto recusada ou retirada perde o
-- arquivo e fica só a linha, para o dono ler no comprovante que ela não foi
-- aceita. Leitura só para a administração (RLS); escrita só pelo servidor,
-- com a chave de serviço. A página pública lê por uma rota do servidor, que
-- só entrega foto aprovada de cadastro ativo.

create table if not exists public.captacao_fotos (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete restrict,
  estabelecimento_id uuid not null references public.captacao_estabelecimentos (id) on delete cascade,
  -- O arquivo no Blob privado. Nulo depois de recusada ou retirada (o arquivo é apagado).
  caminho            text check (caminho is null or (caminho like 'captacao/fotos/%' and length(caminho) <= 300)),
  largura            integer check (largura is null or largura between 1 and 10000),
  altura             integer check (altura is null or altura between 1 and 10000),
  situacao           text not null default 'pendente' check (situacao in ('pendente', 'aprovada', 'recusada')),
  -- O texto da autorização de divulgação exatamente como a pessoa leu (LGPD).
  consentimento      text not null check (length(consentimento) between 10 and 1200),
  -- Só para o limite de envios da rota pública.
  ip                 inet,
  decidida_em        timestamptz,
  decidida_por       uuid,
  check ((situacao = 'pendente') = (decidida_em is null)),
  check (situacao = 'recusada' or caminho is not null),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists captacao_fotos_estabelecimento_idx on public.captacao_fotos (estabelecimento_id, created_at desc);
create index if not exists captacao_fotos_ws_idx on public.captacao_fotos (workspace_id, situacao, created_at desc);
-- O limite por endereço de IP da rota pública conta por aqui.
create index if not exists captacao_fotos_ip_idx on public.captacao_fotos (ip, created_at desc) where ip is not null;
-- Uma foto publicada por estabelecimento: aprovar outra troca a anterior.
create unique index if not exists captacao_fotos_uma_aprovada_idx on public.captacao_fotos (estabelecimento_id) where situacao = 'aprovada';

alter table public.captacao_fotos enable row level security;
revoke all on public.captacao_fotos from anon, authenticated;
grant select on public.captacao_fotos to authenticated;
drop policy if exists captacao_fotos_admin on public.captacao_fotos;
create policy captacao_fotos_admin on public.captacao_fotos for select to authenticated
  using ((select private.workspace_role(workspace_id)) = 'admin');
drop trigger if exists captacao_fotos_touch on public.captacao_fotos;
create trigger captacao_fotos_touch before update on public.captacao_fotos
  for each row execute function public.touch_social_publications();

comment on table public.captacao_fotos is 'Fotos do cartaz afixado, enviadas pelo comprovante do estabelecimento. Só a aprovada pela equipe (uma por estabelecimento) vai à página da campanha. O arquivo mora no Blob privado; recusada ou retirada, o arquivo é apagado. Só administração lê.';
