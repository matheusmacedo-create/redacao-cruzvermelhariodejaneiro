-- Newsletter: de onde veio a visita de quem se inscreve (30/11/2026).
--
-- Em 30/11/2026 a tela da Newsletter mostrava 9 inscrições no dia, e o Google Ads, 1 conversão. Conferido à mão, uma
-- a uma, pelo GA4: a única inscrição vinda de anúncio foi contada; as outras chegaram pela busca orgânica, pelo
-- ChatGPT ou de quem não aceitou a medição no aviso de cookies. Para essa conferência não depender do GA4 (que só vê
-- quem aceitou e leva horas para processar o dia), a inscrição passa a guardar de onde veio a visita.
--
-- LGPD. A caixa só manda a origem com "sim" para estatística no aviso de cookies, a mesma regra do chat e do cadastro
-- de voluntário do site. Sem esse "sim", chega só medicao_aceita = false. Fica a campanha (utm_source, utm_medium,
-- utm_campaign, utm_content) e se a chegada foi por clique num anúncio; o identificador do clique (gclid, fbclid)
-- não é guardado. medicao_aceita nulo é inscrição que não informou: as anteriores a esta migração, as manuais, as
-- importadas e as de página antiga ainda em cache.
--
-- Só acrescenta colunas, todas opcionais: o código no ar não as conhece e continua funcionando. Nenhuma política
-- muda: a tabela segue escrita só pela service role (a rota pública de inscrição).

alter table public.newsletter_inscritos
  add column if not exists medicao_aceita  boolean,
  add column if not exists visita_fonte    text,
  add column if not exists visita_meio     text,
  add column if not exists visita_campanha text,
  add column if not exists visita_conteudo text,
  add column if not exists visita_anuncio  text;

-- De qual anúncio: só os dois que a filial usa. Outro valor é erro de quem gravou.
do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_visita_anuncio_valor
    check (visita_anuncio is null or visita_anuncio in ('google', 'meta'));
exception when duplicate_object then null;
end $$;

-- A aplicação corta cada valor em 160 caracteres; o banco garante o mesmo para um caminho de escrita futuro.
do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_visita_tamanho
    check (
      coalesce(char_length(visita_fonte), 0) <= 160
      and coalesce(char_length(visita_meio), 0) <= 160
      and coalesce(char_length(visita_campanha), 0) <= 160
      and coalesce(char_length(visita_conteudo), 0) <= 160
    );
exception when duplicate_object then null;
end $$;

-- Origem da visita sem o "sim" para estatística não pode existir: é ele que permite guardá-la.
do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_visita_com_medicao
    check (
      medicao_aceita is true
      or (visita_fonte is null and visita_meio is null and visita_campanha is null
          and visita_conteudo is null and visita_anuncio is null)
    );
exception when duplicate_object then null;
end $$;

comment on column public.newsletter_inscritos.medicao_aceita is
  'Se a pessoa tinha "sim" para estatística no aviso de cookies ao se inscrever. Nulo: a caixa não informou (inscrição antiga, manual, importada ou página em cache).';
comment on column public.newsletter_inscritos.visita_fonte is
  'utm_source da visita em que a pessoa se inscreveu. Só com medicao_aceita.';
comment on column public.newsletter_inscritos.visita_meio is
  'utm_medium da visita em que a pessoa se inscreveu. Só com medicao_aceita.';
comment on column public.newsletter_inscritos.visita_campanha is
  'utm_campaign da visita em que a pessoa se inscreveu. Só com medicao_aceita.';
comment on column public.newsletter_inscritos.visita_conteudo is
  'utm_content da visita (o anúncio ou o link). Só com medicao_aceita.';
comment on column public.newsletter_inscritos.visita_anuncio is
  'google ou meta quando a visita veio de clique num anúncio (identificador do clique no endereço, ou utm de mídia paga). O identificador em si não é guardado.';
