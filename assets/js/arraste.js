// Igual a plaquinha_apoio_min_fracao da produção (teste de 17/12/2026; layout padrão usa 50%).
export const APOIO_MIN_PLAQUINHA = 0.35;
// Geometria em mm, independente de DOM e de Three.js.
export function ajustarDeslocamento([dx, dy]) {
  return [dx, dy].map(n => Math.max(-220, Math.min(220, Math.round(n * 2) / 2)) || 0);
}

function dentroAnel([x, y], pontos) {
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i], b = pontos[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) dentro = !dentro;
  }
  return dentro;
}

function dentro(point, polys) {
  return polys.some(p => dentroAnel(point, p.exterior) && !(p.furos ?? []).some(h => dentroAnel(point, h)));
}

function bounds(polys) {
  const pontos = polys.flatMap(p => p.exterior);
  return [Math.min(...pontos.map(p => p[0])), Math.min(...pontos.map(p => p[1])),
    Math.max(...pontos.map(p => p[0])), Math.max(...pontos.map(p => p[1]))];
}

function fracaoSobreLetra(polys, letra) {
  if (!polys.length) return 0;
  const [x0,y0,x1,y1] = bounds(polys);
  let total=0, sobre=0;
  for (let x=x0+0.125; x<x1; x+=0.25) for (let y=y0+0.125; y<y1; y+=0.25) {
    const p=[x,y];
    if (dentro(p,polys)) { total++; if (dentro(p,letra)) sobre++; }
  }
  return total ? sobre/total : 0;
}

function segmentos(polys) {
  return polys.flatMap(p => [p.exterior,...(p.furos??[])].flatMap(anel =>
    anel.map((v,i) => [v,anel[(i+1)%anel.length]])));
}

function orient(a,b,c) { return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); }
function cruza(a,b,c,d) {
  const x=orient(a,b,c), y=orient(a,b,d), z=orient(c,d,a), w=orient(c,d,b);
  const sobre=(p,q,r)=>Math.min(p[0],q[0])-1e-9<=r[0] && r[0]<=Math.max(p[0],q[0])+1e-9 &&
    Math.min(p[1],q[1])-1e-9<=r[1] && r[1]<=Math.max(p[1],q[1])+1e-9;
  if (Math.abs(x)<1e-9 && sobre(a,b,c)) return true;
  if (Math.abs(y)<1e-9 && sobre(a,b,d)) return true;
  if (Math.abs(z)<1e-9 && sobre(c,d,a)) return true;
  if (Math.abs(w)<1e-9 && sobre(c,d,b)) return true;
  return x*y<0 && z*w<0;
}
function pontoSegmento(p,a,b) {
  const dx=b[0]-a[0], dy=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
function distancia(a,b) {
  if (!a.length || !b.length) return Infinity;
  if (a.some(p=>dentro(p.exterior[0],b)) || b.some(p=>dentro(p.exterior[0],a))) return 0;
  let menor=Infinity;
  for (const [p,q] of segmentos(a)) for (const [r,s] of segmentos(b)) {
    if (cruza(p,q,r,s)) return 0;
    menor=Math.min(menor,pontoSegmento(p,r,s),pontoSegmento(q,r,s),
      pontoSegmento(r,p,q),pontoSegmento(s,p,q));
  }
  return menor;
}

// Todas as regras são avisos; cada peça pode ter mais de um motivo.
export function avisosPosicao(letra, bases, nome) {
  const avisos = [];
  const adicionar = (peca, regra) => avisos.push({peca, regra});
  if (fracaoSobreLetra(nome, letra) < 0.6 - 1e-6) adicionar('nome', 'area-nome');
  for (const [peca, polys] of Object.entries(bases)) {
    if (fracaoSobreLetra(polys, letra) < APOIO_MIN_PLAQUINHA - 1e-6) adicionar(peca, 'area-plaquinha');
    if (distancia(polys, nome) < 1.7 - 1e-6) {
      adicionar(peca, 'distancia-nome');
      adicionar('nome', `distancia-plaquinha:${peca}`);
    }
  }
  const entradas = Object.entries(bases);
  for (let i = 0; i < entradas.length; i++) {
    for (let j = i + 1; j < entradas.length; j++) {
      const [peca, a] = entradas[i], [outra, b] = entradas[j];
      if (distancia(a, b) < 1.5 - 1e-6) {
        adicionar(peca, `distancia-plaquinhas:${outra}`);
        adicionar(outra, `distancia-plaquinhas:${peca}`);
      }
    }
  }
  return avisos;
}

export function validarPosicao(chave, letra, bases, nome) {
  return avisosPosicao(letra, bases, nome).find(aviso => aviso.peca === chave) ?? null;
}
