/**
 * O número público do WhatsApp da newsletter, para quem lê: o e-mail de boas-vindas mostra o número e leva à conversa
 * (16/12/2026). Módulo à parte, sem importar nada, para o modelo de e-mail não carregar as regras do WhatsApp.
 *
 * O que a Kapso usa para enviar é o phone_number_id das integrações (lib/integracoes/chaves.ts), e não este texto:
 * trocou o número lá, troca aqui também.
 */
export const NUMERO_DA_NEWSLETTER = {
  /** Como o número aparece escrito para a pessoa. */
  naTela: '(21) 92367-9249',
  /** Só dígitos, com o 55, para o endereço wa.me. */
  noLink: '5521923679249',
} as const

/**
 * O endereço que abre a conversa com o número, com um "Oi" já escrito. Quem manda o oi recebe a resposta do número
 * (lib/newsletter/whatsapp-regras.ts): o convite com o botão "Quero receber", para quem ainda não está na lista, ou a
 * apresentação, para quem está.
 */
export const CONVERSA_DA_NEWSLETTER = `https://wa.me/${NUMERO_DA_NEWSLETTER.noLink}?text=Oi`
