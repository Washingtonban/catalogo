const arredondar = n => Math.round((n + Number.EPSILON) * 1000) / 1000;

export function grade(medidas, linha, dados) {
  const produto = dados.linhas[linha];
  if (!produto) throw new Error('Linha inválida.');
  const {largura, profundidade} = medidas ?? {};
  if (![largura, profundidade].every(n => Number.isFinite(n) && n >= 12 && n <= 120 && Number.isInteger(n * 10))) throw new Error('Medidas inválidas.');
  return {
    colunas: Math.floor((largura * 10 + produto.folgaMm) / produto.moduloMm),
    linhas: Math.floor((profundidade * 10 + produto.folgaMm) / produto.moduloMm),
  };
}

export function sobra(medidas, g, linha, dados) {
  const {moduloMm, folgaMm} = dados.linhas[linha];
  return {
    largura: arredondar(Math.max(0, medidas.largura - (g.colunas * moduloMm - folgaMm) / 10)),
    profundidade: arredondar(Math.max(0, medidas.profundidade - (g.linhas * moduloMm - folgaMm) / 10)),
  };
}

export function precoKit(kit, linha, altura, dados) {
  const tabela = dados.linhas[linha]?.precos[String(altura)];
  if (!tabela) throw new Error('Preço indisponível.');
  let centavos = 0;
  for (const caixa of kit.caixas) {
    const preco = tabela[caixa.tipo];
    if (preco == null) return null;
    centavos += Math.round(preco * 100);
  }
  return centavos / 100;
}

function referencia(kit, linha, altura, dados) {
  return precoKit(kit, linha, linha === 'lisa' && altura === 70 ? 45 : altura, dados);
}

export function ordenar(lista, linha, altura, dados) {
  return [...lista].sort((a,b) => referencia(b,linha,altura,dados) - referencia(a,linha,altura,dados) || a.caixas.length - b.caixas.length || a.id.localeCompare(b.id));
}

const assinatura = contagem => Object.entries(contagem).sort(([a],[b])=>a.localeCompare(b)).map(([t,n])=>`${t}:${n}`).join('|');

function empacotar(g, tipos, pecas, quantidades, area, limite = 25000) {
  const w=g.colunas,h=g.linhas, ocupado=new Uint8Array(w*h), restantes=quantidades.slice(), caixas=[];
  const formas=tipos.map(tipo => {
    const [a,b]=pecas[tipo];
    return a===b?[[a,b,0]]:[[a,b,0],[b,a,1]];
  });
  let passos=0;
  function buscar(inicio, livre) {
    if (++passos>limite) return false;
    if (!livre) return restantes.every(n=>n===0);
    let pos=inicio;
    while(pos<ocupado.length&&ocupado[pos]) pos++;
    if(pos===ocupado.length) return false;
    const x=pos%w,y=(pos/w)|0;
    for(let i=0;i<tipos.length;i++) {
      if(!restantes[i]) continue;
      for(const [cw,ch,giro] of formas[i]) {
        if(x+cw>w||y+ch>h) continue;
        let cabe=true;
        for(let yy=y;yy<y+ch&&cabe;yy++) for(let xx=x;xx<x+cw;xx++) if(ocupado[yy*w+xx]) {cabe=false;break;}
        if(!cabe) continue;
        for(let yy=y;yy<y+ch;yy++) for(let xx=x;xx<x+cw;xx++) ocupado[yy*w+xx]=1;
        restantes[i]--; caixas.push({tipo:tipos[i],coluna:x,linha:y,giro});
        if(buscar(pos+1,livre-cw*ch)) return true;
        caixas.pop(); restantes[i]++;
        for(let yy=y;yy<y+ch;yy++) for(let xx=x;xx<x+cw;xx++) ocupado[yy*w+xx]=0;
      }
    }
    if(livre>area) {
      ocupado[pos]=1;
      if(buscar(pos+1,livre-1)) return true;
      ocupado[pos]=0;
    }
    return false;
  }
  return buscar(0,w*h)?caixas:null;
}

function selecionarIndices(lista) {
  const n=lista.length;
  if(n<=12) return Array.from({length:n},(_,i)=>i);
  const indices=new Set([0,Math.floor((n-1)/2),Math.floor((n-1)/2)+1,n-1]);
  const maior=lista[0].valor,menor=lista[n-1].valor;
  for(let i=1;i<=8;i++) {
    const alvo=maior-(maior-menor)*i/9;
    let melhor=1,distancia=Infinity;
    for(let j=1;j<n-1;j++) {
      if(indices.has(j)) continue;
      const d=Math.abs(lista[j].valor-alvo);
      if(d<distancia) {melhor=j;distancia=d;}
    }
    indices.add(melhor);
  }
  for(let i=0;indices.size<12&&i<n;i++) indices.add(i);
  return [...indices].sort((a,b)=>a-b).slice(0,12);
}

export function gerarCombinacoes(g, linha, altura, dados) {
  const produto = dados.linhas[linha];
  if (!produto?.precos[String(altura)] || !Number.isInteger(g?.colunas) || !Number.isInteger(g?.linhas) || g.colunas < 1 || g.linhas < 1 || g.colunas > 30 || g.linhas > 30) throw new Error('Grade inválida.');
  const w = g.colunas, h = g.linhas, total = w * h;
  const pecas=produto.pecas, tabela=produto.precos[linha==='lisa'&&altura===70?'45':String(altura)];
  const tipos=Object.keys(pecas).filter(t=>t!=='a4'&&(total<=240||!t.includes('-'))&&pecas[t].some((_,i)=>pecas[t][i]<=w&&pecas[t][1-i]<=h));
  const areas=tipos.map(t=>pecas[t][0]*pecas[t][1]);
  const precos=tipos.map(t=>Math.round(tabela[t]*100));
  if(!tipos.length) return [];
  // Em grades grandes divisíveis por três, a densidade de preço torna A8 + A7
  // com uma A6 a combinação mais cara. Amostramos essa família para manter o prazo.
  if(total>240&&w%3===0&&h%3===0&&tipos.includes('a6')&&tipos.includes('a7')&&tipos.includes('a8')) {
    const grandes=[];
    const maxA8=Math.floor(total/6);
    for(let j=0;j<12;j++) {
      const n8=2*Math.max(1,Math.round(maxA8*(11-j)/22));
      const n7=(total-12-3*n8)/6;
      if(!Number.isInteger(n7)||n7<1) continue;
      const contagem={a6:1,a7:n7,a8:n8};
      const quantidades=tipos.map(t=>contagem[t]??0);
      const caixas=empacotar(g,tipos,pecas,quantidades,total,4000);
      if(caixas) grandes.push({id:assinatura(contagem),contagem,caixas,areaCoberta:total,preco:precoKit({caixas},linha,altura,dados)});
    }
    if(grandes.length>=3) return ordenar(grandes,linha,altura,dados);
  }
  const quantidades=new Array(tipos.length).fill(0);
  for(let alvo=total;alvo>=3;alvo--) {
    let candidatos=[];
    function enumerar(i,restante,a8,distintos,valor,caixas) {
      if(i===tipos.length) {
        if(restante||a8*2>alvo) return;
        const contagem={};
        tipos.forEach((t,j)=>{if(quantidades[j])contagem[t]=quantidades[j];});
        candidatos.push({contagem,quantidades:quantidades.slice(),valor,caixas,areaCoberta:alvo,id:assinatura(contagem),distintos});
        return;
      }
      const area=areas[i],max=Math.floor(restante/area);
      for(let n=0;n<=max;n++) {
        const proxA8=a8+(tipos[i].startsWith('a8')?n*area:0);
        if(proxA8*2>alvo) break;
        quantidades[i]=n;
        enumerar(i+1,restante-n*area,proxA8,distintos+(n>0),valor+n*precos[i],caixas+n);
      }
      quantidades[i]=0;
    }
    enumerar(0,alvo,0,0,0,0);
    if(!candidatos.length) continue;
    candidatos.sort((a,b)=>b.valor-a.valor||a.caixas-b.caixas||a.id.localeCompare(b.id));
    if(total<=120) {
      candidatos=candidatos.flatMap(k=>{
        const caixas=empacotar(g,tipos,pecas,k.quantidades,alvo,25000);
        return caixas?[{...k,caixas,preco:precoKit({caixas},linha,altura,dados)}]:[];
      });
      for(const minimo of [3,2]) {
        const filtrados=candidatos.filter(k=>k.distintos>=minimo);
        if(filtrados.length) {candidatos=filtrados;break;}
      }
      if(candidatos.length) return selecionarIndices(candidatos).map(i=>candidatos[i]);
      continue;
    }
    for(const minimo of [3,2]) {
      const filtrados=candidatos.filter(k=>k.distintos>=minimo);
      if(filtrados.length) {candidatos=filtrados;break;}
    }
    const escolhidos=[],usados=new Set();
    for(const indice of selecionarIndices(candidatos)) {
      for(let delta=0;delta<candidatos.length;delta++) {
        const opcoes=delta?[indice-delta,indice+delta]:[indice];
        let achou=false;
        for(const pos of opcoes) {
          if(pos<0||pos>=candidatos.length||usados.has(pos)) continue;
          const k=candidatos[pos],caixas=empacotar(g,tipos,pecas,k.quantidades,alvo,total>240?1500:25000);
          if(caixas) {
            usados.add(pos);
            escolhidos.push({...k,caixas,preco:precoKit({caixas},linha,altura,dados)});
            achou=true;break;
          }
        }
        if(achou) break;
      }
    }
    if(escolhidos.length) return ordenar(escolhidos,linha,altura,dados);
  }
  return [];
}

export function primeiraPagina(lista) {
  if(lista.length<=3) return lista.slice();
  const m=Math.floor((lista.length-1)/2);
  return [lista[0],lista[m],lista[m+1]];
}

export function proximaPagina(lista, exibidasIds) {
  const exibidas=new Set(exibidasIds);
  return lista.filter(item=>!exibidas.has(item.id)).slice(0,3);
}
