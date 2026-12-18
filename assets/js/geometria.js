export function transformarPoligono(poligono, { pos = [0, 0], giro = 0, escala = 1 } = {}) {
  const angulo = giro * Math.PI / 180;
  const c = Math.cos(angulo);
  const s = Math.sin(angulo);
  const ponto = ([x, y]) => [
    +(pos[0] + escala * (x * c - y * s)).toFixed(8),
    +(pos[1] + escala * (x * s + y * c)).toFixed(8),
  ];
  return {
    exterior: poligono.exterior.map(ponto),
    furos: (poligono.furos ?? []).map(furo => furo.map(ponto)),
  };
}

// Recebe os contornos já escalados, posicionados e girados em mm.
export function deslocamentoNomeApoio(poligonos) {
  const ys = poligonos.flatMap(poligono => poligono.exterior.map(([, y]) => y));
  return ys.length ? -Math.min(...ys) : 0;
}

export function areaAssinada(contorno) {
  return contorno.reduce((area, [x, y], i) => {
    const [nx, ny] = contorno[(i + 1) % contorno.length];
    return area + x * ny - nx * y;
  }, 0) / 2;
}

function orientacao(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function cruza(a, b, c, d) {
  const abC = orientacao(a, b, c);
  const abD = orientacao(a, b, d);
  const cdA = orientacao(c, d, a);
  const cdB = orientacao(c, d, b);
  return abC * abD <= 0 && cdA * cdB <= 0;
}

function pontoDentro([x, y], contorno) {
  let dentro = false;
  for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
    const a = contorno[i];
    const b = contorno[j];
    if ((a[1] > y) !== (b[1] > y) &&
        x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) {
      dentro = !dentro;
    }
  }
  return dentro;
}

function contem(exterior, interior) {
  if (!interior.every(ponto => pontoDentro(ponto, exterior))) return false;
  for (let i = 0; i < exterior.length; i++) {
    const a = exterior[i];
    const b = exterior[(i + 1) % exterior.length];
    for (let j = 0; j < interior.length; j++) {
      if (cruza(a, b, interior[j], interior[(j + 1) % interior.length])) return false;
    }
  }
  return true;
}

function sentido(contorno, horario) {
  return (areaAssinada(contorno) < 0) === horario ? [...contorno] : [...contorno].reverse();
}

// A classificação é por contenção geométrica, sem depender da ordem do arquivo.
export function classificarContornos(contornos) {
  const itens = contornos
    .filter(contorno => contorno.length >= 3 && Math.abs(areaAssinada(contorno)) > 1e-8)
    .map(contorno => ({ contorno, area: Math.abs(areaAssinada(contorno)), pai: -1 }));

  for (let i = 0; i < itens.length; i++) {
    let menor = Infinity;
    for (let j = 0; j < itens.length; j++) {
      if (i === j || itens[j].area <= itens[i].area || itens[j].area >= menor) continue;
      if (contem(itens[j].contorno, itens[i].contorno)) {
        itens[i].pai = j;
        menor = itens[j].area;
      }
    }
  }

  const profundidade = i => itens[i].pai < 0 ? 0 : 1 + profundidade(itens[i].pai);
  const formas = [];
  for (let i = 0; i < itens.length; i++) {
    if (profundidade(i) % 2) continue;
    formas.push({
      exterior: sentido(itens[i].contorno, true),
      furos: itens
        .filter((item, j) => item.pai === i && profundidade(j) % 2 === 1)
        .map(item => sentido(item.contorno, false)),
    });
  }
  return formas;
}

export function poligonoParaShape(poligono, THREE) {
  const caminho = (pontos, path) => {
    pontos.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y));
    return path;
  };
  const shape = caminho(poligono.exterior, new THREE.Shape());
  for (const furo of poligono.furos ?? []) {
    shape.holes.push(caminho(furo, new THREE.Path()));
  }
  return shape;
}
