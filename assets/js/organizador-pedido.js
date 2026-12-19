const TIPOS = ['a4','a5','a6','a7','a8','a8-dupla','a8-quadrupla'];
const NOMES = {a4:'A4',a5:'A5',a6:'A6',a7:'A7',a8:'A8','a8-dupla':'A8 dupla','a8-quadrupla':'A8 quádrupla'};
const cm = mm => (mm/10).toLocaleString('pt-BR',{maximumFractionDigits:1});

export function alturaCaixasOrganizador(alturaGavetaMm) {
  if(!Number.isInteger(alturaGavetaMm) || alturaGavetaMm<30 || alturaGavetaMm>400) throw new Error('Informe a altura interna entre 3 e 40 cm, com até uma casa decimal.');
  if(alturaGavetaMm<47) throw new Error('Sua gaveta precisa de pelo menos 4,7 cm de altura livre.');
  return alturaGavetaMm>=72?70:45;
}

export function validarPedidoOrganizador(pedido, dados) {
  const erros={};
  if(pedido?.v!==1 || pedido?.p!=='organizador') erros.geral='Versão do pedido inválida.';
  if(![45,70].includes(pedido?.a)) erros.a='Altura inválida.';
  if(pedido?.e!==0 && pedido?.e!==1) erros.e='Linha inválida.';
  if(!dados?.cores?.includes(pedido?.c)) erros.c='Cor inválida.';
  if(!Array.isArray(pedido?.g) || ![2,3].includes(pedido.g.length) || pedido.g.slice(0,2).some(n=>!Number.isInteger(n)||n<120||n>1200) || (pedido.g.length===3 && (!Number.isInteger(pedido.g[2])||pedido.g[2]<30||pedido.g[2]>400))) erros.g='Medidas inválidas.';
  if(!erros.g && pedido.g.length===3) {
    try {if(alturaCaixasOrganizador(pedido.g[2])!==pedido.a) erros.a='Altura das caixas incompatível com a gaveta.';}
    catch(error) {erros.g=error.message;}
  }
  if(Object.hasOwn(pedido??{},'m') && pedido.m!==1) erros.m='Origem do kit inválida.';
  if(pedido?.k?.some?.(caixa=>Array.isArray(caixa) && caixa[0]==='a4') && pedido.m!==1) erros.m='A4 só é permitida no kit montado.';
  const linha=pedido?.e===1?'encaixe':pedido?.e===0?'lisa':null;
  const produto=dados?.linhas?.[linha];
  if(!Array.isArray(pedido?.k) || pedido.k.length>900) erros.k='Caixas inválidas.';
  if(!erros.g && !erros.k && produto) {
    const [largura,profundidade]=pedido.g;
    const cols=Math.floor((largura+produto.folgaMm)/produto.moduloMm);
    const rows=Math.floor((profundidade+produto.folgaMm)/produto.moduloMm);
    const ocupado=new Uint8Array(cols*rows);
    for(const caixa of pedido.k) {
      if(!Array.isArray(caixa)||caixa.length!==4) {erros.k='Caixa inválida.';break;}
      const [tipo,x,y,giro]=caixa;
      const p=produto.pecas[tipo];
      if(!p||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||(giro!==0&&giro!==1)) {erros.k='Caixa inválida.';break;}
      const [w,h]=giro?[p[1],p[0]]:p;
      if(x+w>cols||y+h>rows) {erros.k='Caixa fora da grade.';break;}
      for(let yy=y;yy<y+h;yy++) for(let xx=x;xx<x+w;xx++) {
        const pos=yy*cols+xx;
        if(ocupado[pos]) erros.k='Caixas sobrepostas.';
        ocupado[pos]=1;
      }
      if(erros.k) break;
    }
  }
  return erros;
}

function exigir(pedido,dados) {
  const erros=validarPedidoOrganizador(pedido,dados);
  if(Object.keys(erros).length) throw new Error(Object.values(erros).join(' '));
}

function compacto(pedido) {
  return {...pedido,k:pedido.k.map(([tipo,x,y,giro]) => `${TIPOS.indexOf(tipo).toString(36)}${x.toString(36)}${y.toString(36)}${giro}`).join('')};
}

export function codificarPedidoOrganizador(pedido,dados) {
  exigir(pedido,dados);
  const bytes=new TextEncoder().encode(JSON.stringify(compacto(pedido)));
  let binary='';for(const byte of bytes) binary+=String.fromCharCode(byte);
  return 'OG1-'+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export function decodificarPedidoOrganizador(codigo,dados) {
  if(typeof codigo!=='string'||!/^OG1-[A-Za-z0-9_-]+$/.test(codigo)) throw new Error('Código inválido.');
  try {
    const binary=atob(codigo.slice(4).replace(/-/g,'+').replace(/_/g,'/'));
    const payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(binary,c=>c.charCodeAt(0))));
    if(typeof payload.k==='string') {
      if(payload.k.length%4) throw new Error('Caixas inválidas.');
      const k=[];
      for(let i=0;i<payload.k.length;i+=4) {
        const trecho=payload.k.slice(i,i+4);
        if(!/^[0-6][0-9a-t][0-9a-t][01]$/i.test(trecho)) throw new Error('Caixas inválidas.');
        k.push([TIPOS[parseInt(trecho[0],36)],parseInt(trecho[1],36),parseInt(trecho[2],36),+trecho[3]]);
      }
      payload.k=k;
    }
    exigir(payload,dados);
    return payload;
  } catch {throw new Error('Código inválido.');}
}

export function mensagemOrganizador(pedido,dados) {
  exigir(pedido,dados);
  const linha=pedido.e?'encaixe':'lisa';
  const contagem={};for(const [tipo] of pedido.k) contagem[tipo]=(contagem[tipo]??0)+1;
  const linhas=[
    'Olá, Artlumi! Quero orçamento e prazo de um *kit organizador de gaveta*.',
    '',
    `*Travas:* ${pedido.e?'Com travas':'Sem travas'}`,
    `*Cor:* ${pedido.c}`,
    `*Medida interna da gaveta:* ${cm(pedido.g[0])} × ${cm(pedido.g[1])} cm`,
    ...(pedido.g.length===3?[`*Altura da gaveta:* ${cm(pedido.g[2])} cm`]:[]),
    `*Caixas de ${cm(pedido.a)} cm de altura*`,
    '',
    '*Caixas*',
  ];
  for(const tipo of TIPOS) if(contagem[tipo]) linhas.push(`• ${contagem[tipo]}× ${NOMES[tipo]}`);
  if(linha==='lisa'&&pedido.a===70) linhas.push('','Sem travas, caixas de 7 cm em preparação. A Artlumi confirma os detalhes na conversa.');
  linhas.push('','*Código do pedido* (não apague):',codificarPedidoOrganizador(pedido,dados));
  return linhas.join('\n');
}

export function urlWhatsAppOrganizador(pedido,dados) {
  return `https://wa.me/5541991395612?text=${encodeURIComponent(mensagemOrganizador(pedido,dados))}`;
}
