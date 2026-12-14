/**
 * A foto do cartaz no lugar onde ficou (ARQUITETURA §7.41, 14/12/2026): o dono
 * do estabelecimento manda pelo comprovante, a equipe confere e a foto aprovada
 * aparece na página da campanha com o nome da casa.
 *
 * Três regras que este arquivo guarda:
 *  - NADA VAI AO SITE SEM A EQUIPE APROVAR. O código de participação está no
 *    QR do cartaz: quem lê o cartaz consegue abrir o comprovante e mandar uma
 *    foto qualquer.
 *  - A autorização de divulgação é própria (ACEITE_DA_FOTO), gravada como a
 *    pessoa leu, e vale mesmo para quem não autorizou o mapa: a foto sai com o
 *    nome, o bairro e a cidade, nunca com o endereço.
 *  - A foto só aparece de cadastro ativo e com o cartaz ativado (QR lido), a
 *    mesma régua do mapa.
 *
 * Módulo puro (sem banco, sem rede), conferido por
 * `npx tsx scripts/conferir-captacao.ts`.
 */

import { ENDERECO_DO_PALACIO } from '@/lib/dominio'
import { escapar } from '@/lib/site/esqueleto'
import { moldura, urlDoComprovante, type EstabelecimentoNoBanco } from './estabelecimentos'

/** A autorização de divulgação, gravada como a pessoa leu. O comprovante e a rota usam esta mesma constante. */
export const ACEITE_DA_FOTO =
  'Declaro que respondo por este estabelecimento e que posso enviar esta foto. Autorizo a Cruz Vermelha Brasileira Rio de Janeiro a divulgá-la, '
  + 'com o nome, o bairro e a cidade do estabelecimento, na página da Campanha do Desengasgo e nos canais oficiais da filial, sem custo, '
  + 'para divulgar a campanha e incentivar outros estabelecimentos a participar. Posso pedir a retirada da foto a qualquer momento.'

export const SITUACOES_DA_FOTO = ['pendente', 'aprovada', 'recusada'] as const
export type SituacaoDaFoto = (typeof SITUACOES_DA_FOTO)[number]
export const ehSituacaoDaFoto = (v: unknown): v is SituacaoDaFoto => SITUACOES_DA_FOTO.includes(v as SituacaoDaFoto)

/** O que a rota aceita, em bytes. Abaixo do teto de 4,5 MB do corpo de um pedido na Vercel; o comprovante reduz a foto antes de enviar. */
export const LIMITE_DA_FOTO_DO_CARTAZ = 4 * 1024 * 1024
/** O maior lado da foto guardada, em pixels. */
export const LADO_DA_FOTO_DO_CARTAZ = 1600
/** Envios por estabelecimento em 24 horas, e por endereço de IP em uma hora. */
export const LIMITE_DE_FOTOS_POR_DIA = 3
export const LIMITE_DE_FOTOS_POR_IP = 6
/** Quantas fotos a página da campanha mostra. */
export const FOTOS_NA_PAGINA = 24

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const ehIdDeFoto = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)

/** Onde o arquivo mora no Blob privado. O prefixo é o mesmo do CHECK no banco. */
export const caminhoDaFotoDoCartaz = (workspaceId: string, estabelecimentoId: string, id: string) => `captacao/fotos/${workspaceId}/${estabelecimentoId}/${id}.jpg`

/** O endereço público da foto aprovada (a rota só entrega aprovada, de cadastro ativo). */
export const urlDaFotoDoCartaz = (id: string) => `${ENDERECO_DO_PALACIO}/api/publico/campanha/foto/${id}`

export type FotoNoBanco = {
  id: string; estabelecimentoId: string; situacao: SituacaoDaFoto; temArquivo: boolean
  largura: number | null; altura: number | null; criadaEm: string; decididaEm: string | null
}

// ---------------------------------------------------------------- o que o comprovante mostra

/** O estado das fotos de uma casa, para o comprovante: a publicada, se há alguma em conferência e se a última não foi aceita. */
export type EstadoDaFoto = { aprovada: string | null; pendentes: number; ultimaRecusada: boolean }

export function estadoDaFoto(fotos: Pick<FotoNoBanco, 'id' | 'situacao' | 'criadaEm'>[]): EstadoDaFoto {
  const ordem = [...fotos].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
  return {
    aprovada: ordem.find((f) => f.situacao === 'aprovada')?.id ?? null,
    pendentes: ordem.filter((f) => f.situacao === 'pendente').length,
    ultimaRecusada: ordem[0]?.situacao === 'recusada',
  }
}

/**
 * A seção do comprovante que pede a foto. `urlDeEnvio` é a rota que recebe
 * (mesma origem do comprovante). Sem a confirmação do cadastro não há envio:
 * é ela que prova que quem cadastrou responde pelo contato.
 *
 * O celular tira fotos de 5 a 12 MB e o pedido aceita 4: o script reduz a
 * foto no navegador (o maior lado em LADO_DA_FOTO_DO_CARTAZ, JPEG) antes de
 * enviar. Sem JavaScript o formulário envia o arquivo como está.
 */
export function secaoDaFoto(d: { confirmado: boolean; ativado: boolean; estado: EstadoDaFoto; urlDeEnvio: string }): string {
  const titulo = '<h2 id="foto">Mostre onde o cartaz ficou</h2>'
  if (!d.confirmado) {
    return `${titulo}
<p>Depois de confirmar o cadastro e afixar o cartaz, você pode enviar aqui uma foto dele no lugar. Ela aparece na página da campanha com o nome do estabelecimento.</p>`
  }
  const { aprovada, pendentes, ultimaRecusada } = d.estado
  const situacao = [
    aprovada ? `<p class="ok"><strong>A foto está publicada${d.ativado ? ' na página da campanha' : ''}.</strong>${d.ativado ? '' : ' Ela aparece na página da campanha depois da primeira leitura do QR do cartaz.'}</p>
<img class="foto-enviada" src="/api/publico/campanha/foto/${aprovada}" alt="Foto do cartaz afixado no estabelecimento" loading="lazy">` : '',
    pendentes ? `<p class="aviso"><strong>Recebemos a foto.</strong> A equipe confere antes de publicar${aprovada ? '; até lá, a foto atual continua' : ''}.</p>` : '',
    !pendentes && ultimaRecusada ? '<p class="aviso"><strong>A última foto enviada não foi publicada.</strong> Envie outra, mostrando o cartaz no lugar e sem pessoas na imagem.</p>' : '',
  ].filter(Boolean).join('\n')
  const convite = aprovada
    ? '<p>Mudou o cartaz de lugar ou tirou uma foto melhor? Envie outra: depois de conferida, ela entra no lugar da atual.</p>'
    : '<p>Tire uma foto do cartaz já afixado e envie. Depois de conferida pela equipe, ela aparece na página da campanha com o nome do estabelecimento: divulga a sua casa como participante e anima o vizinho a colar o dele.</p>'
  return `${titulo}
${situacao}
${convite}
<form class="foto" method="post" action="${escapar(d.urlDeEnvio)}" enctype="multipart/form-data" data-foto data-lado="${LADO_DA_FOTO_DO_CARTAZ}" data-limite="${LIMITE_DA_FOTO_DO_CARTAZ}">
<label for="foto-arquivo"><strong>${aprovada ? 'Nova foto do cartaz' : 'Foto do cartaz no lugar'}</strong></label>
<input id="foto-arquivo" name="foto" type="file" accept="image/*" required>
<p class="miudo">Mostre o cartaz e um pouco do ambiente. Evite pessoas na foto: clientes e funcionários só podem aparecer se autorizarem.</p>
<div class="armadilha" aria-hidden="true"><label for="foto-site">Não preencha este campo</label><input id="foto-site" name="site" type="text" tabindex="-1" autocomplete="off"></div>
<label class="aceite" for="foto-aceite"><input id="foto-aceite" name="consentimento" type="checkbox" required><span>${escapar(ACEITE_DA_FOTO)} <a href="https://cruzvermelhariodejaneiro.org/privacidade/">Política de privacidade</a>.</span></label>
<p class="recado" role="status" aria-live="polite" hidden></p>
<p><button class="botao" type="submit">Enviar a foto</button></p>
</form>
<p class="miudo">Para retirar uma foto publicada, escreva para contato@cruzvermelhariodejaneiro.org com o código de participação.</p>
${SCRIPT_DO_ENVIO}`
}

/**
 * Reduz a foto no navegador e envia sem sair da página. Tudo o que a rota
 * responde entra como texto (textContent). Se o navegador não conseguir
 * reduzir (formato que ele não abre), o arquivo segue como está, desde que
 * caiba no limite.
 */
const SCRIPT_DO_ENVIO = `<script>(function(){
var f=document.querySelector('[data-foto]');if(!f||!window.fetch||!window.FormData)return;
var r=f.querySelector('.recado'),b=f.querySelector('button[type=submit]'),a=f.querySelector('input[type=file]'),lado=Number(f.getAttribute('data-lado')),limite=Number(f.getAttribute('data-limite'));
function dizer(tipo,texto){r.hidden=false;r.setAttribute('data-tipo',tipo);r.textContent=texto;}
function reduzir(arquivo){return new Promise(function(ok){
  var u=URL.createObjectURL(arquivo),i=new Image();
  i.onload=function(){try{
    var w=i.naturalWidth,h=i.naturalHeight,e=Math.min(1,lado/Math.max(w,h)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(w*e));c.height=Math.max(1,Math.round(h*e));
    var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);
    URL.revokeObjectURL(u);c.toBlob(function(s){ok(s||arquivo);},'image/jpeg',.85);
  }catch(_){URL.revokeObjectURL(u);ok(arquivo);}};
  i.onerror=function(){URL.revokeObjectURL(u);ok(arquivo);};
  i.src=u;
});}
f.addEventListener('submit',function(ev){
  ev.preventDefault();
  var arquivo=a.files&&a.files[0];
  if(!arquivo){dizer('erro','Escolha a foto do cartaz.');return;}
  if(!f.querySelector('[name=consentimento]').checked){dizer('erro','Marque a autorização para enviar a foto.');return;}
  b.disabled=true;var rotulo=b.textContent;b.textContent='Enviando…';dizer('info','Enviando a foto…');
  function voltar(){b.disabled=false;b.textContent=rotulo;}
  reduzir(arquivo).then(function(foto){
    if(foto.size>limite){dizer('erro','A foto ficou grande demais para enviar. Tire outra, com a câmera do celular, e tente de novo.');voltar();return;}
    var d=new FormData();d.append('foto',foto,'cartaz.jpg');d.append('consentimento','on');d.append('site',f.querySelector('[name=site]').value);
    return fetch(f.getAttribute('action'),{method:'POST',body:d,headers:{Accept:'application/json'}}).then(function(p){return p.json().catch(function(){return null;}).then(function(j){
      if(j&&j.ok){f.hidden=true;var n=document.createElement('p');n.className='ok';n.setAttribute('role','status');n.tabIndex=-1;n.textContent=j.recado||'Foto recebida.';f.parentNode.insertBefore(n,f);n.focus();return;}
      dizer('erro',(j&&j.erro)||'Não foi possível enviar a foto agora. Tente de novo em instantes.');voltar();
    });});
  }).catch(function(){dizer('erro','Não foi possível enviar a foto agora. Confira a conexão e tente de novo.');voltar();});
});
})();</script>`

/** O que a pessoa lê depois de enviar. O mesmo texto na resposta da rota e na página de quem enviou sem JavaScript. */
export const RECADO_DA_FOTO_RECEBIDA = 'Foto recebida. A equipe confere antes de publicar na página da campanha.'

/** As páginas de resposta para quem enviou sem JavaScript (o formulário puro). */
export const paginaDaFotoRecebida = (codigo: string) => moldura('Foto recebida', `<p class="olho">Campanha do Desengasgo</p>
<h1>Foto recebida</h1>
<p>Obrigado. A equipe da Cruz Vermelha Brasileira Rio de Janeiro confere a foto antes de publicar na página da campanha.</p>
<p><a class="botao" href="${urlDoComprovante(codigo)}">Voltar ao comprovante</a></p>`)

export const paginaDeFotoNaoEnviada = (codigo: string | null, motivo: string) => moldura('A foto não foi enviada', `<p class="olho">Campanha do Desengasgo</p>
<h1>A foto não foi enviada</h1>
<p>${escapar(motivo)}</p>
<p><a class="botao" href="${codigo ? `${urlDoComprovante(codigo)}#foto` : 'https://cruzvermelhariodejaneiro.org/desengasgo/'}">${codigo ? 'Voltar e tentar de novo' : 'Ir para a campanha'}</a></p>`)

// ---------------------------------------------------------------- o que a página da campanha mostra

/** O que a página pública recebe de cada foto. Nada do responsável, e o endereço não sai: só o nome, o bairro e a cidade. */
export type FotoDaPagina = { nome: string; lugar: string; url: string; largura: number | null; altura: number | null }

/**
 * As fotos aprovadas que vão à página, da aprovação mais nova para a mais
 * antiga. Só de cadastro ativo, com o cartaz ativado e com a conferência anual
 * em dia: a mesma régua do mapa. Não depende de a casa ter autorizado o mapa
 * (a autorização da foto é outra, e a foto não leva o endereço).
 */
export function fotosDaPagina(estabelecimentos: EstabelecimentoNoBanco[], fotos: FotoNoBanco[]): FotoDaPagina[] {
  const casas = new Map(estabelecimentos.filter((e) => e.situacao === 'ativo' && e.ativadoEm && !e.renovacaoVencidaEm).map((e) => [e.id, e]))
  return fotos
    .filter((f) => f.situacao === 'aprovada' && f.temArquivo && casas.has(f.estabelecimentoId))
    .sort((a, b) => (b.decididaEm ?? '').localeCompare(a.decididaEm ?? '') || a.id.localeCompare(b.id))
    .slice(0, FOTOS_NA_PAGINA)
    .map((f) => {
      const e = casas.get(f.estabelecimentoId)!
      return { nome: e.nome, lugar: [e.bairro, e.cidade].filter(Boolean).join(', '), url: urlDaFotoDoCartaz(f.id), largura: f.largura, altura: f.altura }
    })
}
