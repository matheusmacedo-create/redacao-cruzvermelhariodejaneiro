-- Newsletter: o WhatsApp de quem pede um material, quando a pessoa quiser deixar (29/11/2026).
--
-- As caixas de material do site (guias, kit de emergência) passam a ter um campo opcional de WhatsApp, com uma
-- autorização própria, separada da do e-mail. Motivo: a maior parte de quem chega aos guias lê pelo celular e tem
-- mais de 50 anos, e nessa faixa o uso de mensagem é bem maior que o de e-mail.
--
-- Só acrescenta colunas, todas opcionais: o código no ar não as conhece e continua funcionando. Nenhuma política
-- muda: a tabela segue escrita só pela service role (a rota pública de inscrição).
--
-- O aceite do WhatsApp é gravado à parte, como o do e-mail (LGPD, art. 8º, § 2º): o texto exato que a pessoa leu,
-- quando e de qual IP. São dois canais e duas autorizações; uma não vale pela outra.

alter table public.newsletter_inscritos
  add column if not exists whatsapp text,
  add column if not exists whatsapp_consentimento_texto text,
  add column if not exists whatsapp_consentido_em timestamptz,
  add column if not exists whatsapp_consentimento_ip inet;

-- Guardado já normalizado pela aplicação: 55 + DDD + 9 dígitos, só números. A regra fica também no banco, para um
-- caminho de escrita futuro não gravar número que nenhum envio aproveita.
do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_whatsapp_formato
    check (whatsapp is null or whatsapp ~ '^55[1-9][1-9]9[0-9]{8}$');
exception when duplicate_object then null;
end $$;

-- Número sem autorização gravada não pode existir: é a autorização que permite usá-lo.
do $$
begin
  alter table public.newsletter_inscritos
    add constraint newsletter_inscritos_whatsapp_com_aceite
    check (whatsapp is null or (whatsapp_consentimento_texto is not null and whatsapp_consentido_em is not null));
exception when duplicate_object then null;
end $$;

comment on column public.newsletter_inscritos.whatsapp is
  'Opcional. 55 + DDD + número, só dígitos. Só existe com a autorização própria gravada nas colunas whatsapp_consentimento_*.';
comment on column public.newsletter_inscritos.whatsapp_consentimento_texto is
  'O texto exato da autorização do WhatsApp que a pessoa marcou. É separada da autorização do e-mail.';
