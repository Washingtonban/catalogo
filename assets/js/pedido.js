export const PALETA_IDS = ['branco','branco-osso','preto','azul-marinho','azul-gelo','vermelho','amarelo','laranja','verde-oliva','bege','marrom','rosa-sakura','rosa-barbie'];
export function validarPedido(pedido, letras = null) {
  const e = {};
  if (pedido?.v !== 1 || pedido?.p !== 'letra-nascimento') e.geral = 'Versão do pedido inválida.';
  if (!/^[A-Z]$/.test(pedido?.l ?? '') || (letras && !letras.includes(pedido.l))) e.l = 'Escolha uma letra disponível.';
  const nome = pedido?.n ?? '';
  if (typeof nome !== 'string' || [...nome].length < 1 || [...nome].length > 14 || !/^\p{L}+(?:[ -]\p{L}+)*$/u.test(nome)) e.n = 'Use de 1 a 14 letras, espaços ou hífen.';
  const d = pedido?.d ?? ''; const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m || Number(m[1]) < 1 || new Date(Date.UTC(+m[1],+m[2]-1,+m[3])).toISOString().slice(0,10) !== d) e.d = 'Informe uma data válida.';
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(pedido?.h ?? '')) e.h = 'Informe uma hora válida.';
  if (!Number.isInteger(pedido?.g) || pedido.g < 300 || pedido.g > 6000) e.g = 'Informe de 300 a 6000 g.';
  if (!Number.isFinite(pedido?.a) || pedido.a < 30 || pedido.a > 65) e.a = 'Informe de 30 a 65 cm.';
  for (const k of ['letra','plaquinhas','relevos','nome']) if (!PALETA_IDS.includes(pedido?.c?.[k])) e[`c.${k}`] = 'Escolha uma cor da paleta.';
  return e;
}
function exigirValido(p, letras) { const erros=validarPedido(p,letras); if(Object.keys(erros).length) throw new Error(Object.values(erros).join(' ')); }
export function codificarPedido(p) { exigirValido(p); const bytes=new TextEncoder().encode(JSON.stringify(p)); let binary=''; for(const b of bytes) binary+=String.fromCharCode(b); return 'LN1-'+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); }
export function decodificarPedido(codigo) { if(!/^LN1-[A-Za-z0-9_-]+$/.test(codigo)) throw new Error('Código inválido.'); const payload=codigo.slice(4).replace(/-/g,'+').replace(/_/g,'/'); const binary=atob(payload); const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0)); const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); exigirValido(p); return p; }
export function mensagemPedido(p, paleta=[]) { exigirValido(p); const cor=id=>paleta.find(c=>c.id===id)?.nome ?? id; const [ano,mes,dia]=p.d.split('-'); return `Olá, Artlumi! Quero pedir uma letra de nascimento.\n\nLetra: ${p.l}\nNome: ${p.n}\nData: ${dia}/${mes}/${ano}\nHora: ${p.h}\nPeso: ${(p.g/1000).toLocaleString('pt-BR',{minimumFractionDigits:3,maximumFractionDigits:3})} kg\nAltura: ${p.a} cm\nCor da letra: ${cor(p.c.letra)}\nCor das plaquinhas: ${cor(p.c.plaquinhas)}\nCor dos relevos: ${cor(p.c.relevos)}\nCor do nome: ${cor(p.c.nome)}\n\nCódigo: ${codificarPedido(p)}`; }
export function urlWhatsApp(p,paleta=[]) { return `https://wa.me/5541991395612?text=${encodeURIComponent(mensagemPedido(p,paleta))}`; }
