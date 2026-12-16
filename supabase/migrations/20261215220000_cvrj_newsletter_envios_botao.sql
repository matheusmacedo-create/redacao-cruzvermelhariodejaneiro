-- Newsletter: qual botão a pessoa tocou em cada mensagem do WhatsApp (15/12/2026).
--
-- O disparo da newsletter pelo WhatsApp manda modelos da Meta com botões de resposta rápida ("Quero ler", "Quero
-- doar", "Continuar recebendo", "Parar de receber"). O toque volta ao Palácio pelo webhook da Kapso, com o código da
-- mensagem tocada, e é por ele que a linha de newsletter_envios é achada (newsletter_envios_externo_idx).
--
-- O momento do toque vai em clicado_em, a mesma coluna do clique no e-mail: interesse é clicar num e-mail ou tocar num
-- botão, e as regras do funil (frequência, reengajamento, quem sai do ciclo) leem uma coluna só. O que faltava era
-- saber QUAL botão: esta coluna guarda o primeiro tocado, pelo código curto do botão ('ler', 'doar', 'continuar',
-- 'sair'...), nunca o texto digitado pela pessoa.
--
-- Só acrescenta: coluna nova e anulável, que o código no ar não lê nem grava. A permissão e a RLS da tabela não mudam.

alter table public.newsletter_envios
  add column if not exists botao text;

do $$
begin
  alter table public.newsletter_envios
    add constraint newsletter_envios_botao_check
    check (botao is null or (length(botao) between 1 and 40 and canal = 'whatsapp' and clicado_em is not null));
exception when duplicate_object then null;
end $$;

comment on column public.newsletter_envios.clicado_em is
  'E-mail: o primeiro clique num link que o Resend avisou. WhatsApp: o primeiro toque num botão da mensagem (qual, em botao).';
comment on column public.newsletter_envios.botao is
  'Só WhatsApp: o código do primeiro botão tocado na mensagem (ler, doar, continuar, sair...), junto de clicado_em. Nunca o texto digitado.';
