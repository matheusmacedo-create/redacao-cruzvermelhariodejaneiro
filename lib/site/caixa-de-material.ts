/**
 * A caixa "Receba a lista do kit de emergência no seu e-mail", no fim de algumas matérias do site (09/11/2026).
 *
 * A pessoa deixa o e-mail, marca a autorização e recebe a lista em PDF (lib/newsletter/materiais.ts). O formulário
 * manda para a mesma rota da newsletter (app/api/newsletter/inscrever), com o campo `material`: as quatro defesas de
 * lá (armadilha, limite por IP, resposta sempre igual e confirmação em duas etapas) valem aqui sem mudar nada.
 *
 * EM QUAIS MATÉRIAS. A lista é explícita, por endereço, e não uma regra de palavras: caixa que aparece sozinha numa
 * matéria nova, porque o título tem "emergência", é surpresa para quem escreveu. O endereço de uma matéria publicada
 * não muda, então a lista não envelhece. Para pôr a caixa em outra matéria: acrescente o endereço dela abaixo e,
 * depois de a mudança estar no ar, toque em "Regerar as páginas das matérias", em Configurações › Site (a matéria que
 * já está publicada só ganha a caixa quando a página é refeita).
 *
 * O critério da ronda de 09/11/2026, nas 89 matérias no ar:
 *  - `emergencia`: chuva forte, alagamento, deslizamento, vendaval, raios, falta de luz, os alertas e as sirenes da
 *    Defesa Civil e o plano da família. É para essas horas que o kit de emergência existe.
 *  - `primeiros-socorros`: o guia de primeiros socorros, a matéria do curso básico (que tem a seção do kit de casa) e
 *    os ferimentos em que o kit de casa é usado (acidente, fratura, sangramento, pancada na cabeça).
 *  - FICARAM DE FORA, de propósito: advertoriais e matérias de curso com botão de matrícula (a caixa disputaria o
 *    clique com a matrícula); Lei Lucas (o kit da escola não é o de casa); AVC, infarto, engasgo, afogamento, desmaio,
 *    choque, calor e picadas (ali o recado é ligar 192 ou ir ao hospital, e um kit não ajuda; na de cobra, o texto
 *    diz que compressa atrapalha); saúde mental e violência; história, direito humanitário, voluntariado e notícias
 *    datadas.
 *
 * QUATRO GUIAS NOVOS (11/11/2026, pedido do Matheus: mais materiais, mais matérias com caixa). De 18 para 27 matérias:
 *  - `quando-ligar-192`: AVC, infarto, engasgo (adulto e bebê) e desmaio. Tinham ficado de fora porque um kit não
 *    ajuda ali; o cartaz diz justamente quando ligar e o que fazer até o socorro chegar.
 *  - `verao`: onda de calor, insolação, afogamento e o helicóptero dos bombeiros na praia.
 *  - `plano-familiar`: o plano da família, os alertas da Defesa Civil (celular e SMS 40199) e os estágios da cidade.
 *    Saíram da variante `emergencia`: a ficha do plano é o passo que essas matérias pedem.
 *  - `mochila`: a sirene e os sinais de deslizamento, as duas matérias em que a ordem é sair de casa. Também saíram
 *    de `emergencia`.
 *
 * MAIS CINCO GRUPOS (12/11/2026, mesmo pedido). De 27 para 58 matérias:
 *  - `cuidador`: banho no leito, Alzheimer, lesão por pressão, a caderneta da pessoa idosa e a sobrecarga de quem cuida.
 *  - `acidentes`: picada de cobra, picada de escorpião e choque elétrico, que não tinham guia nenhum.
 *  - `movimento`: as matérias de história, do Movimento, do direito humanitário e dos emblemas ganham o cartaz
 *    "A Cruz Vermelha em uma página".
 *  - `dengue`: a matéria da prevenção da dengue ganha o checklist da vistoria semanal.
 *  - `lei-lucas`: três matérias de Lei Lucas sem botão de matrícula ganham o kit Lei Lucas para escolas, que já existia.
 *    As de curso e o advertorial do kit escolar continuam de fora (em advertorial a página nem monta a caixa).
 *
 * TRÊS GRUPOS A MAIS (12/11/2026, terceira leva). De 58 para 76 matérias na lista:
 *  - `bombeiro-civil`: as seis matérias de bombeiro civil, brigada e Lei Kiss ganham o guia do bombeiro civil.
 *  - `cursos`: as oito matérias de curso ganham o guia dos cursos. Nas que são advertorial a página não monta caixa
 *    nenhuma (lib/site/artigo-html.ts): o clique ali é o da matrícula.
 *  - `ajuda`: Setembro Amarelo, CAPS, DEAM Digital e Alcoólicos Anônimos ganham o cartaz "Onde buscar ajuda". Tinham
 *    ficado de fora por cuidado com o assunto; entram porque os telefones estão todos na página do cartaz, sem e-mail,
 *    e a caixa só oferece a versão para imprimir.
 *  Continuam sem caixa de material: voluntariado e notícias datadas.
 *
 * TRÊS ENDEREÇOS A MAIS (30/11/2026, pautas em alta). De 76 para 79 matérias na lista:
 *  - `verao`: queimadura de água-viva e desidratação no calor, publicadas em 16 e 23/11 sem caixa de material.
 *  - `plano-familiar`: "Níveis de alerta da Defesa Civil do RJ: o que fazer", matéria nova sobre o plano estadual de
 *    chuvas 2026/2027 (entra na lista antes de ser publicada; o endereço só vale quando ela sair com este slug).
 *
 * A CAIXA SÓ SOBE COM O ARQUIVO NO AR. O PDF é publicado pelo repositório do site; na hora de gerar a página, a
 * publicação confere se ele responde (lib/site/material-no-ar.ts) e, se não, a página sai sem a caixa, com o motivo
 * no aviso. A prévia do hub mostra a caixa sempre: ela não confere o site.
 *
 * Módulo puro (roda também no navegador, na prévia do hub). Conferido em scripts/conferir-caixa-de-material.ts.
 */
import { escapar } from '@/lib/site/esqueleto'
import { ENDERECO_DO_PALACIO } from '@/lib/dominio'
import {
  ACIDENTES_EM_CASA, CARTAZ_DA_CRUZ_VERMELHA, CHECKLIST_DENGUE, GUIA_DO_BOMBEIRO_CIVIL, GUIA_DO_CUIDADOR, GUIA_DOS_CURSOS, ONDE_BUSCAR_AJUDA, KIT_DE_EMERGENCIA, KIT_DE_PRIMEIROS_SOCORROS, KIT_LEI_LUCAS,
  MOCHILA_DE_EMERGENCIA, PLANO_FAMILIAR, QUANDO_LIGAR_192, VERAO_SEGURO, type Material,
  TEXTO_DO_CONSENTIMENTO_WHATSAPP,
} from '@/lib/newsletter/materiais'

/**
 * Por qual lado a matéria chega: muda o título, o texto da caixa e, desde 11/11/2026, o arquivo. As matérias de
 * emergência entregam a lista do kit de emergência; as de primeiros socorros, o guia do kit de primeiros socorros,
 * que ganhou PDF próprio. A caixa só troca na página de cada matéria quando ela é regerada, e só com o PDF novo no ar.
 */
export type Variante =
  | 'emergencia' | 'primeiros-socorros' | 'quando-ligar-192' | 'verao' | 'plano-familiar' | 'mochila'
  | 'cuidador' | 'acidentes' | 'movimento' | 'dengue' | 'lei-lucas'
  | 'bombeiro-civil' | 'cursos' | 'ajuda'

export const MATERIAS_COM_A_LISTA_DO_KIT: Readonly<Record<Variante, readonly string[]>> = {
  emergencia: [
    'o-que-fazer-em-alagamento',
    'diferenca-entre-enchente-inundacao-e-alagamento',
    'leptospirose-depois-da-enchente-como-se-proteger',
    'vendaval-o-que-fazer',
    'como-se-proteger-de-raios-em-casa-e-na-rua',
    'falta-de-luz-o-que-fazer',
  ],
  'primeiros-socorros': [
    'primeiros-socorros-o-que-fazer-nas-emergencias-mais-comuns',
    'curso-de-primeiros-socorros-basico-para-o-dia-a-dia-em-casa',
    'o-que-fazer-ao-presenciar-um-acidente',
    'suspeita-de-fratura-o-que-fazer',
    'sangramento-nasal-o-que-fazer',
    'crianca-bateu-a-cabeca-o-que-fazer',
  ],
  'quando-ligar-192': [
    'sinais-de-avc-como-reconhecer-e-quando-ligar-192',
    'sinais-de-infarto-o-que-nao-ignorar',
    'engasgo-em-adulto-o-que-fazer',
    'o-que-fazer-quando-o-bebe-engasga',
    'o-que-fazer-quando-alguem-desmaia',
  ],
  verao: [
    'onda-de-calor-o-que-fazer-para-se-proteger',
    'insolacao-sintomas-e-o-que-fazer',
    'afogamento-prevencao-e-o-que-fazer',
    'helicoptero-dos-bombeiros-na-praia-o-que-fazer-e-o-que-evitar',
    'queimadura-de-agua-viva-o-que-fazer',
    'desidratacao-sintomas-e-o-que-fazer',
  ],
  'plano-familiar': [
    'plano-familiar-de-emergencia-no-rio',
    'alerta-da-defesa-civil-no-celular-como-funciona-no-rio',
    'sms-40199-como-receber-alertas-da-defesa-civil-no-rio',
    'estagios-operacionais-do-rio-o-que-significa-cada-nivel',
    'niveis-de-alerta-da-defesa-civil-do-rj-o-que-fazer',
  ],
  mochila: [
    'sirene-da-defesa-civil-o-que-fazer-quando-toca',
    'sinais-de-deslizamento-de-terra',
  ],  cuidador: [
    'banho-no-leito-do-idoso',
    'como-cuidar-de-idoso-com-alzheimer-no-dia-a-dia',
    'lesao-por-pressao-em-idoso-acamado',
    'caderneta-da-pessoa-idosa-para-que-serve',
    'sobrecarga-do-cuidador-quem-cuida-tambem-precisa-de-cuidado',
  ],
  acidentes: [
    'picada-de-cobra-o-que-fazer',
    'picada-de-escorpiao-o-que-fazer',
    'choque-eletrico-o-que-fazer',
  ],
  movimento: [
    'batalha-de-solferino-a-origem-da-cruz-vermelha',
    'henry-dunant-quem-foi-o-fundador-da-cruz-vermelha',
    'cicv-o-que-e-o-comite-internacional-da-cruz-vermelha',
    'federacao-internacional-da-cruz-vermelha-o-que-e',
    'cruz-vermelha-e-ong-como-a-instituicao-funciona',
    'convencoes-de-genebra-o-que-sao-e-o-que-protegem',
    'protocolos-adicionais-as-convencoes-de-genebra',
    'prisioneiros-de-guerra-o-que-garante-a-convencao-de-genebra',
    'armas-proibidas-em-guerra-o-que-diz-o-dih',
    'restabelecimento-de-lacos-familiares',
    'crescente-vermelho-o-que-e-e-por-que-existe',
    'cristal-vermelho-o-terceiro-emblema-do-movimento',
    'farmacia-pode-usar-a-cruz-vermelha',
    'cruz-vermelha-brasileira-na-primeira-guerra',
    'cruz-vermelha-brasileira-na-segunda-guerra',
    'escola-de-enfermagem-da-cruz-vermelha-no-rio-a-historia',
    'hospital-da-cruz-vermelha-no-rio-de-janeiro-a-historia',
    'gripe-espanhola-no-rio-de-janeiro-e-a-cruz-vermelha-em-1918',
    'oswaldo-cruz-e-a-cruz-vermelha-brasileira',
  ],
  dengue: [
    'prevencao-da-dengue-no-verao-como-eliminar-focos-em-casa',
  ],
  'lei-lucas': [
    'lei-lucas-na-pratica-checklist-para-escolas-e-creches',
    'primeiros-socorros-em-creche-lei-lucas',
    'quem-pode-ministrar-o-curso-de-primeiros-socorros-da-lei-lucas',
  ],  'bombeiro-civil': [
    'bombeiro-civil-ou-brigadista-qual-a-diferenca',
    'curso-de-bombeiro-civil-o-que-faz-e-como-se-formar',
    'curso-de-bombeiro-civil-credenciado-como-escolher',
    'homologacao-de-bombeiro-civil-no-cbmerj-como-funciona',
    'reciclagem-de-bombeiro-civil-no-rj',
    'lei-kiss-o-que-mudou-na-prevencao-de-incendio',
  ],
  cursos: [
    'curso-de-primeiros-socorros-infantil',
    'curso-de-primeiros-socorros-lei-lucas-o-que-a-lei-exige-das-escolas',
    'curso-de-socorrista-o-que-e-e-o-que-um-curso-livre-ensina',
    'curso-de-suporte-basico-de-vida-o-que-e-e-quem-deveria-fazer',
    'curso-de-puncao-venosa-para-quem-e-e-o-que-aprofunda',
    'curso-de-acesso-venoso-para-quem-e',
    'curso-de-coleta-de-sangue-quem-pode-coletar-e-como-se-capacitar',
    'curso-de-cuidador-de-idosos-o-que-faz-e-como-se-capacitar',
  ],
  ajuda: [
    'setembro-amarelo-cruz-vermelha-rj-e-a-valorizacao-da-vida',
    'caps-e-capsi-atendem-mare-alemao-e-penha-mostra-reportagem',
    'deam-digital-rj-como-denunciar-violencia-domestica-online',
    'alcoolicos-anonimos-reuniao-com-traducao-em-libras-no-leblon-completa-79-anos',
  ],
}

// "e\u2011mail" leva o hífen que não quebra: no celular o título partia em "e-" no fim da linha e "mail" na de baixo.
const MATERIAL_DA_VARIANTE: Readonly<Record<Variante, Material>> = {
  emergencia: KIT_DE_EMERGENCIA,
  'primeiros-socorros': KIT_DE_PRIMEIROS_SOCORROS,
  'quando-ligar-192': QUANDO_LIGAR_192,
  verao: VERAO_SEGURO,
  'plano-familiar': PLANO_FAMILIAR,
  mochila: MOCHILA_DE_EMERGENCIA,
  cuidador: GUIA_DO_CUIDADOR,
  acidentes: ACIDENTES_EM_CASA,
  movimento: CARTAZ_DA_CRUZ_VERMELHA,
  dengue: CHECKLIST_DENGUE,
  'lei-lucas': KIT_LEI_LUCAS,
  'bombeiro-civil': GUIA_DO_BOMBEIRO_CIVIL,
  cursos: GUIA_DOS_CURSOS,
  ajuda: ONDE_BUSCAR_AJUDA,
}

const TEXTOS: Readonly<Record<Variante, { titulo: string; texto: string }>> = {
  emergencia: {
    titulo: 'Receba a lista do kit de emergência no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e marcar o que já tem em casa: o kit de emergência para 3 dias, o kit de primeiros socorros e os telefones da família.',
  },
  'primeiros-socorros': {
    titulo: 'Receba a lista do kit de primeiros socorros no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e marcar o que já tem na caixa: os itens do kit, o que fazer num corte que sangra e os telefones de emergência. E uma folha com todas as fontes.',
  },
  'quando-ligar-192': {
    titulo: 'Receba o cartaz “Quando ligar 192” no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e deixar à vista: os sinais de AVC, de infarto e de engasgo, o que fazer até o socorro chegar e o que dizer ao atendente. E uma folha com todas as fontes.',
  },
  verao: {
    titulo: 'Receba o guia “Verão seguro no Rio” no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: o que fazer nos dias de calor forte, os sinais de alerta no corpo e os cuidados na praia. E uma folha com todas as fontes.',
  },
  'plano-familiar': {
    titulo: 'Receba a ficha do plano familiar de emergência no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e preencher com a família: os telefones, os pontos de encontro e quem ajuda quem. E uma folha com todas as fontes.',
  },
  mochila: {
    titulo: 'Receba a lista da mochila de emergência no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e marcar o que já está na mochila: o que levar para 3 dias, os documentos e o que fazer na hora de sair. E uma folha com todas as fontes.',
  },  cuidador: {
    titulo: 'Receba o guia do cuidador de idosos no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: a rotina de cuidados do dia, a ficha dos remédios e os sinais de alerta. E uma folha com todas as fontes.',
  },
  acidentes: {
    titulo: 'Receba o cartaz “Acidentes em casa” no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e deixar à vista: o que fazer e o que não fazer em picada de cobra, picada de escorpião e choque elétrico. E uma folha com todas as fontes.',
  },
  movimento: {
    titulo: 'Receba o cartaz “A Cruz Vermelha em uma página” no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e afixar: os 7 Princípios Fundamentais, os três emblemas, quem é quem no Movimento e uma linha do tempo. E uma folha com todas as fontes.',
  },
  dengue: {
    titulo: 'Receba o checklist contra a dengue no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: a vistoria semanal da casa para marcar, os sintomas e os sinais de alarme. E uma folha com todas as fontes.',
  },
  'lei-lucas': {
    titulo: 'Receba o kit Lei Lucas para escolas no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: o checklist de adequação à Lei Lucas, a ficha dos profissionais capacitados e o cartaz de emergência. E uma folha com as fontes.',
  },  'bombeiro-civil': {
    titulo: 'Receba o guia do bombeiro civil no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: o caminho da formação à homologação no Rio de Janeiro, os documentos, a reciclagem e as perguntas para fazer antes de escolher um curso. E uma folha com todas as fontes.',
  },
  cursos: {
    titulo: 'Receba o guia dos cursos no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir: o quadro dos cursos presenciais de saúde e primeiros socorros, para quem é cada um e as perguntas para fazer antes de se matricular. E uma folha com as fontes.',
  },
  ajuda: {
    titulo: 'Receba o cartaz “Onde buscar ajuda” no seu e\u2011mail',
    texto: 'Duas folhas em PDF para imprimir e afixar: os telefones e os serviços gratuitos de apoio emocional, de proteção contra a violência e de emergência no Rio de Janeiro. E uma folha com todas as fontes.',
  },
}

export type CaixaDaMateria = { material: Material; variante: Variante }

/** A caixa desta matéria, pelo endereço dela; null para todas as outras. */
export function caixaDaMateria(slug: string | null | undefined): CaixaDaMateria | null {
  const s = (slug ?? '').trim()
  if (!s) return null
  for (const variante of Object.keys(MATERIAS_COM_A_LISTA_DO_KIT) as Variante[]) {
    if (MATERIAS_COM_A_LISTA_DO_KIT[variante].includes(s)) return { material: MATERIAL_DA_VARIANTE[variante], variante }
  }
  return null
}

/**
 * A rota de inscrição quando ninguém informa outra: a do endereço fixo do Palácio. A publicação passa a dela
 * (`urlBase()`, que respeita NEWSLETTER_URL_BASE); a prévia do hub, que roda no navegador, fica com esta.
 */
export const ROTA_DE_INSCRICAO_PADRAO = `${ENDERECO_DO_PALACIO}/api/newsletter/inscrever`

/**
 * O HTML da caixa.
 *
 * Pensada para o celular de quem tem mais de 50 anos: um campo só (o e-mail), rótulo escrito e não só exemplo dentro
 * do campo, letra de 17 px no campo (abaixo de 16 px o iPhone dá zoom ao tocar), botão e campo com 52 px de altura e
 * o aceite inteiro clicável. O formulário funciona sem JavaScript: navega para a página de resposta do Palácio.
 *
 * O texto do aceite é o do material, igual ao que a rota grava: é o que a pessoa leu que fica registrado.
 */
/**
 * O campo opcional de WhatsApp das caixas das matérias, com a autorização própria (29/11/2026), igual ao das caixas
 * dos guias do site. O texto é o que a rota grava (TEXTO_DO_CONSENTIMENTO_WHATSAPP). Com JavaScript, a autorização só
 * aparece quando a pessoa começa a digitar o número; sem ele, os dois aparecem e a rota confere.
 *
 * Desde 29/11/2026 o campo e a autorização são dois trechos: os dois campos (e-mail e WhatsApp) vêm primeiro, lado a
 * lado no computador, e as autorizações ficam juntas logo acima do botão.
 */
export const CAMPO_DO_WHATSAPP = `<label class="news-material-rotulo news-material-rotulo-zap" for="news-material-whatsapp">Seu WhatsApp, com DDD <span class="news-material-opcional">(opcional)</span></label>
              <input id="news-material-whatsapp" type="tel" name="whatsapp" autocomplete="tel-national" inputmode="tel" placeholder="(21) 99999-9999" maxlength="20">`

/** A autorização do WhatsApp: vem depois da do e-mail, as duas logo acima do botão. */
export const ACEITE_DO_WHATSAPP = `<label class="news-material-aceite news-material-aceite-zap">
                <input type="checkbox" name="consentimento_whatsapp" value="1">
                <span>${escapar(TEXTO_DO_CONSENTIMENTO_WHATSAPP)}</span>
              </label>`

export function htmlDaCaixaDeMaterial(caixa: CaixaDaMateria, rota: string = ROTA_DE_INSCRICAO_PADRAO): string {
  const { material, variante } = caixa
  const t = TEXTOS[variante]
  // O guia sai a partir da raiz (a página é do mesmo site), como os outros links internos da matéria.
  const guia = material.guia.replace(/^https?:\/\/[^/]+/i, '')
  // "a lista", "o cartaz", "a ficha": o botão e o recado falam do material desta caixa (até 11/11/2026 era sempre "a lista").
  const objeto = material.email.objeto
  const Objeto = objeto.charAt(0).toUpperCase() + objeto.slice(1)
  return `<aside class="news-material" id="${ANCORA_DA_CAIXA}" aria-labelledby="news-material-titulo" data-material="${escapar(material.id)}" data-variante="${escapar(variante)}" data-evento="${escapar(material.evento)}">
            <p class="news-material-olho">Para imprimir</p>
            <h2 id="news-material-titulo">${escapar(t.titulo)}</h2>
            <p class="news-material-texto">${escapar(t.texto)}</p>
            <form class="news-material-form" action="${escapar(rota)}" method="post">
              <input type="hidden" name="material" value="${escapar(material.id)}">
              <label class="news-material-armadilha" aria-hidden="true">Não preencha este campo
                <input type="text" name="site" tabindex="-1" autocomplete="off"></label>
              <label class="news-material-rotulo" for="news-material-email">Seu e-mail</label>
              <input id="news-material-email" type="email" name="email" autocomplete="email" inputmode="email" placeholder="nome@exemplo.com" required>
              ${CAMPO_DO_WHATSAPP}
              <label class="news-material-aceite">
                <input type="checkbox" name="consentimento" value="1" required>
                <span>${escapar(material.consentimento)}</span>
              </label>
              ${ACEITE_DO_WHATSAPP}
              <button type="submit">Enviar ${escapar(objeto)} para o meu e-mail</button>
            </form>
            <p class="news-material-recado" role="status" aria-live="polite"></p>
            <p class="news-material-guia" hidden>Não chegou? ${escapar(Objeto)} também está no <a href="${escapar(guia)}">${escapar(material.rotuloDoGuia)}</a>.</p>
          </aside>`
}

/** O endereço da caixa dentro da matéria: é para onde o atalho do alto leva. */
export const ANCORA_DA_CAIXA = 'receber-material'

/**
 * A conversão "Cadastro no site (e-mail e WhatsApp)" do Google Ads (30/11/2026): ação principal, meta "Enviar
 * formulário de lead", contagem uma por clique. As caixas mandam direto pela tag, com o pedido aceito, sem depender
 * da importação do GA4; por isso o `material_pedido` NÃO deve ser importado no Google Ads (contaria duas vezes). A
 * caixa dos guias do site manda a mesma (scripts/gerar_institucional.py, no repositório do site); a home não manda:
 * lá a inscrição já conta pelo `newsletter_signup`, que é principal. Não é segredo: está no código de toda página.
 */
export const CONVERSAO_DO_GOOGLE_ADS = { conta: 'AW-18530820790', enviarPara: 'AW-18530820790/iEQbCL-JhMIdELbFl4RF' } as const

/**
 * O atalho do alto da matéria (27/11/2026): uma linha, logo antes do texto, que leva à caixa do fim.
 *
 * No celular, a caixa fica a 70% da página ou mais (de 8 a 13 telas abaixo do título), e de 12 a 27/11/2026 só 20 de
 * 170 leitores medidos chegaram ao fim: 3 pedidos em 47 matérias. Nas páginas dos guias, a que tem um atalho assim
 * no alto (a da mochila) teve 15 pedidos de 41 visitantes. O atalho não repete o formulário: é um link, com área de
 * toque de 52 px, para a caixa que já existe. Sem a caixa de material (advertorial, caixa de notícias) ele não sai.
 */
export function htmlDoAtalhoDoMaterial(caixa: CaixaDaMateria): string {
  const t = TEXTOS[caixa.variante]
  return `<p class="news-material-atalho"><a href="#${ANCORA_DA_CAIXA}"><span class="news-material-atalho-olho">Gratuito, para imprimir</span><span class="news-material-atalho-texto">${escapar(t.titulo)}</span></a></p>`
}

/**
 * O estilo da caixa: a mesma família da matéria e do índice (filete preto em cima e embaixo, título e texto na serifa
 * da matéria, o quadrado vermelho dos rótulos), sem imagem e sem cor de fundo forte, para não parecer anúncio de
 * terceiros.
 *
 * Redesenhada em 29/11/2026. Antes, no computador, o texto ficava de um lado e o formulário espremido do outro: a
 * autorização virava uma coluna de sete linhas no meio dos campos. Agora o convite ocupa a largura toda, com o
 * envelope da marca ao lado; os dois campos ficam lado a lado, as autorizações em largura cheia logo acima do botão,
 * e o botão ocupa a largura da caixa. No celular é tudo um sob o outro, na mesma ordem: e-mail, WhatsApp,
 * autorização, botão. O recado de depois do envio ganhou fundo próprio (verde no aceite, vermelho no erro).
 * `[hidden]` precisa da regra própria: o `display` das classes abaixo ganharia do atributo, e o formulário não
 * sumiria depois do envio.
 */
export const CSS_DA_CAIXA_DE_MATERIAL = `.news-material{margin:40px 0 0;padding:30px 32px 32px;border-top:3px solid var(--news-ink);border-bottom:1px solid var(--news-ink);background:var(--box);font-family:var(--sans)}.news-material [hidden]{display:none}.news-material-olho{display:flex;align-items:center;gap:10px;margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--brand)}.news-material-olho::before{content:'';width:10px;height:10px;background:var(--brand);flex:none}.news-material h2{margin:0 0 10px;font-family:var(--serif);font-size:30px;line-height:1.16;font-weight:800;letter-spacing:-.015em;color:var(--news-ink);text-wrap:balance}.news-material-texto{margin:0;font-family:var(--serif);font-size:18px;line-height:1.5;color:var(--ink-2)}.news-material-form{display:grid;grid-template-columns:minmax(0,1fr);margin-top:24px}.news-material-rotulo{margin:0 0 7px;font-size:16px;font-weight:700;color:var(--news-ink)}.news-material-rotulo-zap{margin-top:16px}.news-material-opcional{font-weight:400;color:var(--ink-2)}.news-material input[type=email],.news-material input[type=tel]{width:100%;min-height:56px;padding:12px 16px;border:1.5px solid #6b7480;border-radius:6px;background:#fff;color:var(--news-ink);font:inherit;font-size:18px}.news-material input[type=email]:focus-visible,.news-material input[type=tel]:focus-visible{outline:3px solid rgba(200,16,46,.28);outline-offset:1px;border-color:var(--brand)}.news-material-aceite{display:flex;gap:12px;align-items:flex-start;margin-top:18px;font-size:15px;line-height:1.5;color:var(--ink-2);cursor:pointer}.news-material-aceite-zap{margin-top:12px}.news-material-aceite input{flex:0 0 auto;width:24px;height:24px;margin:0;accent-color:var(--brand)}.news-material button{min-height:56px;margin-top:20px;padding:12px 24px;border:0;border-radius:6px;background:var(--brand);color:#fff;font:inherit;font-size:18px;font-weight:700;cursor:pointer}.news-material button:hover{background:var(--brand-dark)}.news-material button:focus-visible{outline:3px solid var(--news-ink);outline-offset:2px}.news-material button[disabled]{opacity:.7;cursor:progress}.news-material-armadilha{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}.news-material-recado{margin:20px 0 0;padding:14px 16px;border-left:4px solid #14532d;background:#e7f4ea;font-size:17px;line-height:1.5;font-weight:600;color:#14532d}.news-material-recado:empty{display:none}.news-material-recado[data-erro]{border-left-color:#991b1b;background:#fdecec;color:#991b1b}.news-material-guia{margin:10px 0 0;font-size:15.5px;line-height:1.5;color:var(--ink-2)}.news-material-guia a{color:var(--brand);font-weight:600;text-decoration:underline;text-underline-offset:2px}@media(min-width:700px){.news-material{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:20px}.news-material::before{content:'';grid-column:1;grid-row:1/span 3;width:56px;height:56px;background:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 56'%3E%3Crect width='56' height='56' rx='28' fill='%23C8102E'/%3E%3Cpath d='M15 20h26v17H15zM15.5 20.5 28 30.5l12.5-10' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linejoin='round' stroke-linecap='round'/%3E%3C/svg%3E\") center/contain no-repeat}.news-material-olho,.news-material h2,.news-material-texto{grid-column:2}.news-material-form,.news-material-recado,.news-material-guia{grid-column:1/-1}.news-material-form{grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:20px}.news-material-rotulo{grid-row:1;align-self:end}.news-material-rotulo-zap{grid-column:2;margin-top:0}.news-material input[type=email],.news-material input[type=tel]{grid-row:2}.news-material input[type=tel]{grid-column:2}.news-material-aceite,.news-material button{grid-column:1/-1}}@media(max-width:699px){.news-material{padding:24px 20px 26px}.news-material h2{font-size:25px}}.news-material{scroll-margin-top:96px}.news-material-atalho{margin:0 0 28px;font-family:var(--sans)}.news-material-atalho a{display:grid;gap:4px;min-height:52px;padding:14px 44px 14px 16px;border:1.5px solid var(--news-ink);border-left:6px solid var(--brand);background:var(--box) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='20' height='20' viewBox='0 0 20 20'%3E%3Cpath d='M10 3v12M4.5 10 10 15.5 15.5 10' fill='none' stroke='%23111' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 14px center;color:var(--news-ink);text-decoration:none}.news-material-atalho a:hover .news-material-atalho-texto,.news-material-atalho a:focus-visible .news-material-atalho-texto{text-decoration:underline;text-underline-offset:3px}.news-material-atalho-olho{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--brand)}.news-material-atalho-texto{font-size:18px;line-height:1.35;font-weight:700}`

/**
 * O script da caixa: melhoria progressiva sobre o formulário comum. Envia em JSON para a rota (como o formulário da
 * home), mostra o recado que a rota devolve, some com o formulário e mostra o link do guia: é por ali que chega ao
 * arquivo quem pediu de novo no mesmo dia (quem já está na lista recebe uma entrega por dia, lib/newsletter/materiais.ts)
 * e quem ficou sem a mensagem porque o e-mail não saiu.
 *
 * Medição: com o pedido aceito, o evento do material (`kit_pedir`) vai ao GA4 pelo gtag que a página já carrega, com
 * `origem` = "materia" e `tipo` = a variante da caixa; a matéria é a página do evento. Junto vai `material_pedido`
 * (`tipo` = o material, ou "newsletter" na caixa de notícias, que não tem material): é o evento comum a todas as caixas
 * de e-mail do site — guias, matérias e home —, para o GA4. Para o Google Ads vai, também só com o pedido aceito, a
 * conversão direta `CONVERSAO_DO_GOOGLE_ADS` (acima); nenhum evento do GA4 desta caixa deve ser importado lá, senão o
 * mesmo pedido conta duas vezes. Sem gtag, nada é enviado.
 */
export const SCRIPT_DA_CAIXA_DE_MATERIAL = `<script>
      (function(){
        var caixa = document.querySelector('.news-material'); if (!caixa || !window.fetch) return;
        var f = caixa.querySelector('form'), r = caixa.querySelector('.news-material-recado'), guia = caixa.querySelector('.news-material-guia');
        if (!f || !r) return;
        var zap = f.querySelector('input[name=whatsapp]'), zapAceite = f.querySelector('.news-material-aceite-zap');
        if (zap && zapAceite) {
          var zapCaixa = zapAceite.querySelector('input');
          var verZap = function(){ var tem = zap.value.replace(/\\D/g, '').length > 0; zapAceite.hidden = !tem; zapCaixa.required = tem; if (!tem) zapCaixa.checked = false; };
          zap.addEventListener('input', verZap); verZap();
        }
        f.addEventListener('submit', function(ev){
          ev.preventDefault();
          var b = f.querySelector('button[type=submit]'), rotulo = b.textContent, d = new FormData(f);
          b.disabled = true; b.textContent = 'Enviando…'; r.removeAttribute('data-erro'); r.textContent = '';
          fetch(f.action, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: d.get('email'), site: d.get('site'), consentimento: d.get('consentimento') === '1', material: d.get('material'), origem: 'materia', whatsapp: String(d.get('whatsapp') || ''), consentimento_whatsapp: d.get('consentimento_whatsapp') === '1' }) })
            .then(function(x){ return x.json().catch(function(){ return {}; }); })
            .then(function(resp){
              if (resp && resp.ok) {
                r.textContent = resp.recado || 'Pronto! Confira o seu e-mail.';
                f.hidden = true; if (guia) guia.hidden = false;
                try { if (typeof window.gtag === 'function') window.gtag('event', caixa.getAttribute('data-evento'), { origem: 'materia', tipo: caixa.getAttribute('data-variante') }); } catch (e) {}
                try { if (typeof window.gtag === 'function') window.gtag('event', 'material_pedido', { origem: 'materia', tipo: String(d.get('material') || '') || 'newsletter' }); } catch (e) {}
                try { if (typeof window.gtag === 'function') { window.gtag('config', '${CONVERSAO_DO_GOOGLE_ADS.conta}', { send_page_view: false }); window.gtag('event', 'conversion', { send_to: '${CONVERSAO_DO_GOOGLE_ADS.enviarPara}' }); } } catch (e) {}
                try { if (typeof window.gtag === 'function' && String(d.get('whatsapp') || '').replace(/\\D/g, '')) window.gtag('event', 'whatsapp_deixado', { origem: 'materia' }); } catch (e) {}
              } else {
                r.setAttribute('data-erro', '1'); r.textContent = (resp && resp.erro) || 'Não foi possível concluir agora. Tente de novo.';
              }
            })
            .catch(function(){ r.setAttribute('data-erro', '1'); r.textContent = 'Não foi possível concluir agora. Confira a sua conexão e tente de novo.'; })
            .then(function(){ b.disabled = false; b.textContent = rotulo; });
        });
      })();
    </script>`
