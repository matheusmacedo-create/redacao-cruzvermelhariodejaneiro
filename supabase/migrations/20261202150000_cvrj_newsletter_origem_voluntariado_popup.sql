-- Newsletter: duas origens novas de inscrição, "voluntariado" e "popup" (02/12/2026).
--
-- Pedido do Matheus: mandar a newsletter também para quem se cadastra como voluntário no site (só os próximos: quem
-- já se cadastrou não autorizou) e um convite em janela (pop-up) para os visitantes do site. As duas caixas mandam
-- para a mesma rota pública (app/api/newsletter/inscrever), com o mesmo aceite gravado, e a tela da Newsletter precisa
-- distinguir de onde veio cada pessoa:
--
--   voluntariado: a caixa opcional do cadastro de voluntário (cruzvermelhariodejaneiro.org/voluntariado/cadastro/)
--                 e o convite que abre no fim dele, com o e-mail da ficha já preenchido;
--   popup:        o convite em janela das páginas do site (site/newsletter/popup.js, no repositório do site).
--
-- O que muda é só a lista de valores aceitos em `origem`: a regra antiga sai e entra outra que aceita tudo o que ela
-- aceitava e mais os dois valores. Nenhuma linha muda e nenhuma coluna sai. O código no ar só grava "home" e
-- "materia", que continuam valendo, então a migração convive com ele. As duas instruções rodam na mesma transação
-- da migração: não há instante sem regra. Rodar de novo dá o mesmo resultado.

alter table public.newsletter_inscritos
  drop constraint if exists newsletter_inscritos_origem_check;

alter table public.newsletter_inscritos
  add constraint newsletter_inscritos_origem_check
  check (origem in ('home', 'materia', 'pagina', 'importado', 'manual', 'voluntariado', 'popup'));
