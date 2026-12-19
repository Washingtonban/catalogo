import { validarPedido, mensagemPedido, urlWhatsApp, PLAQUINHAS, PALETA_IDS } from './pedido.js?v=11';
import { areaAssinada, classificarContornos, transformarPoligono, poligonoParaShape, deslocamentoNomeApoio } from './geometria.js?v=6';
import { valorTexto, giroLegivel } from './textos.js?v=6';
import { ajustarDeslocamento, avisosPosicao } from './arraste.js?v=3';

const $ = id => document.getElementById(id);
const [layout, paletaCompleta] = await Promise.all([
  fetch('/assets/letra/layout.json?v=4').then(response => response.json()),
  fetch('/assets/paleta.json').then(response => response.json()),
]);
const paleta = paletaCompleta.filter(item => PALETA_IDS.includes(item.id));
const letras = Object.entries(layout.letras).filter(([, item]) => item.ok).map(([letra]) => letra);
const escolhidas = {
  letra: 'branco-osso', plaquinhas: 'azul-gelo', relevos: 'azul-marinho', nome: 'azul-marinho',
};
const captura = new URLSearchParams(location.search).get('captura') === '1';
if (captura) document.body.classList.add('captura');
const rotulos = {
  letra: 'Cor da letra', plaquinhas: 'Cor das plaquinhas',
  relevos: 'Cor dos relevos', nome: 'Cor do nome',
};

$('l').innerHTML = letras.map(letra => `<option value="${letra}">${letra}</option>`).join('');
const inicial = new URLSearchParams(location.search).get('letra');
// Primeira tela: letra A com o nome Alice (index.html), salvo ?letra= na URL.
$('l').value = letras.includes(inicial) ? inicial : (letras.includes('A') ? 'A' : letras[0]);
const cor = id => paleta.find(item => item.id === id)?.hex ?? '#888';

for (const [tipo, rotulo] of Object.entries(rotulos)) {
  const grupo = document.createElement('div');
  grupo.innerHTML = `<label id="label-${tipo}">${rotulo}</label>
    <div class="swatches" role="group" aria-labelledby="label-${tipo}"></div>
    <small class="error" id="error-c.${tipo}"></small>`;
  for (const item of paleta) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'swatch';
    botao.style.setProperty('--swatch', item.hex);
    botao.title = item.nome;
    botao.setAttribute('aria-label', item.nome + (item.aproximada ? ' (cor aproximada)' : ''));
    botao.setAttribute('aria-pressed', String(escolhidas[tipo] === item.id));
    botao.addEventListener('click', () => {
      escolhidas[tipo] = item.id;
      grupo.querySelectorAll('button').forEach(button => {
        button.setAttribute('aria-pressed', String(button === botao));
      });
      changed();
    });
    grupo.querySelector('.swatches').append(botao);
  }
  $('colors').append(grupo);
}

function pedido() {
  const p = {
    v: 1, p: 'letra-nascimento', l: $('l').value, n: $('n').value.trim(),
    d: $('d').value, h: $('h').value, g: Number($('g').value),
    a: Number($('a').value), c: { ...escolhidas },
  };
  const removidas = PLAQUINHAS.filter(chave => !$(`plaque-${chave}`).checked);
  if (removidas.length) p.s = removidas;
  const extras = ['extra-1', 'extra-2'].filter(chave => $(chave).checked)
    .map(chave => ({t: $(`${chave}-text`).value.trim()}));
  if (extras.length) p.x = extras;
  if (Object.keys(deslocamentos).length) p.o = { ...deslocamentos };
  return p;
}

function pecasPresentes(p, item) {
  const placas = PLAQUINHAS.filter(chave => !p.s?.includes(chave) && item.itens[chave])
    .map(chave => [chave, layout.plaquinhas[chave], item.itens[chave]]);
  for (let i = 0; i < (p.x?.length ?? 0); i++) {
    const chave = `extra-${i + 1}`;
    if (layout.extras?.base && item.itens[chave])
      placas.push([chave, layout.extras, item.itens[chave]]);
  }
  return placas;
}

const preview = $('preview');
let THREE, renderer, scene, camera, controls, fontNome, fontTexto, fallbackCanvas, piece, floor, plaNormal;
const materiais = new Map();
let ready3d = false;
let deslocamentos = {};
let nomePoligonos = [];
let raycaster, drag = null;
let avisosAtuais = [];
const origem = { x: 0, y: 0, altura: layout.letra.altura_mm };
const posicao = (fit, chave) => {
  const base = fit.pos ?? fit.centro;
  const [dx,dy] = deslocamentos[chave] ?? [0,0];
  return [base[0]+dx,base[1]+dy];
};

function limitesLetra(item) {
  const pontos = item.contorno.flatMap(poly => poly.exterior);
  const xs = pontos.map(p => p[0]);
  const ys = pontos.map(p => p[1]);
  return {
    minX: Math.min(...xs), maxX: Math.max(...xs),
    minY: Math.min(...ys), maxY: Math.max(...ys),
  };
}

function posicionarOrigem(item) {
  const bounds = limitesLetra(item);
  origem.x = (bounds.minX + bounds.maxX) / 2;
  origem.y = (bounds.minY + bounds.maxY) / 2;
  origem.altura = bounds.maxY - bounds.minY;
  return bounds;
}

function pontoLocal([x, y]) {
  return [x - origem.x, y - origem.y];
}

function enquadrar() {
  if (!piece) return;
  // Inclui todas as geometrias renderizadas: letra, nome, plaquinhas e relevos.
  const box = new THREE.Box3().setFromObject(piece);
  const centro = box.getCenter(new THREE.Vector3());
  const direcao = new THREE.Vector3(0.34, 0.13, 0.94).normalize();
  const direita = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), direcao).normalize();
  const cima = new THREE.Vector3().crossVectors(direcao, direita).normalize();
  const aspecto = preview.clientWidth / preview.clientHeight;
  const tanV = Math.tan(camera.fov * Math.PI / 360);
  const tanH = tanV * aspecto;
  let distancia = 0;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) {
    for (const z of [box.min.z, box.max.z]) {
      const ponto = new THREE.Vector3(x, y, z).sub(centro);
      distancia = Math.max(distancia, ponto.dot(direcao) + Math.abs(ponto.dot(direita)) / tanH,
        ponto.dot(direcao) + Math.abs(ponto.dot(cima)) / tanV);
    }
  }
  distancia = Math.max(distancia * 1.12, 1);
  camera.position.copy(centro).addScaledVector(direcao, distancia);
  camera.near = Math.max(0.1, distancia / 100);
  camera.far = distancia * 5;
  camera.updateProjectionMatrix();
  controls.target.copy(centro);
  controls.update();
}

async function carregarFonte(nome) {
  return new Promise((resolve, reject) => {
    opentype.load('/assets/fonts/' + nome, (error, font) => error ? reject(error) : resolve(font));
  });
}

async function init3D() {
  const vendor = await fetch('/assets/vendor/manifest.json').then(response => response.json());
  if (!vendor.three || !vendor.opentype) return false;
  THREE = await import('/assets/vendor/three.module.js');
  const [{ OrbitControls }, { RoomEnvironment }] = await Promise.all([
    import('/assets/vendor/OrbitControls.js'), import('/assets/vendor/RoomEnvironment.js'),
  ]);
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/assets/vendor/opentype.min.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  [fontNome, fontTexto] = await Promise.all([
    carregarFonte(layout.fontes.nome), carregarFonte(layout.fontes.texto),
  ]);

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(preview.clientWidth, preview.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  preview.append(renderer.domElement);
  scene = new THREE.Scene();
  if (captura) {
    scene.background = new THREE.Color('#faf8f3');
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 256, 256);
    gradient.addColorStop(0, '#fffdf8');
    gradient.addColorStop(1, '#e9e2d7');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const background = new THREE.CanvasTexture(canvas);
    background.colorSpace = THREE.SRGBColorSpace;
    scene.background = background;
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.65;
  room.dispose();
  pmrem.dispose();
  camera = new THREE.PerspectiveCamera(35, preview.clientWidth / preview.clientHeight, 0.1, 2000);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !captura;
  controls.enabled = !captura;
  raycaster = new THREE.Raycaster();
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.addEventListener('pointerdown', iniciarArraste);
  renderer.domElement.addEventListener('pointermove', moverArraste);
  renderer.domElement.addEventListener('pointerup', terminarArraste);
  renderer.domElement.addEventListener('pointercancel', terminarArraste);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb6aa98, 0.35));
  const light = new THREE.DirectionalLight(0xfff8ec, 2.1);
  light.position.set(-90, 170, 210);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.00015;
  light.shadow.normalBias = 0.02;
  light.shadow.camera.left = -220;
  light.shadow.camera.right = 220;
  light.shadow.camera.top = 220;
  light.shadow.camera.bottom = -220;
  scene.add(light);
  floor = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 500),
    new THREE.ShadowMaterial({ color: '#716b63', opacity: 0.14 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  new ResizeObserver(() => {
    renderer.setSize(preview.clientWidth, preview.clientHeight);
    camera.aspect = preview.clientWidth / preview.clientHeight;
    if (piece) enquadrar();
    else camera.updateProjectionMatrix();
    if (captura && piece) renderer.render(scene, camera);
  }).observe(preview);
  function frame() {
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  if (!captura) frame();
  return true;
}

function normalDeCamadas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,255)';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = 'rgb(128,121,255)';
    ctx.fillRect(0, y, 128, 1);
    ctx.fillStyle = 'rgb(128,135,255)';
    ctx.fillRect(0, y + 1, 128, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / 32, 1 / 3);
  return texture;
}

function material(color) {
  if (!plaNormal) plaNormal = normalDeCamadas();
  if (!materiais.has(color)) {
    materiais.set(color, new THREE.MeshStandardMaterial({
      color, roughness: 0.52, metalness: 0, normalMap: plaNormal,
      normalScale: new THREE.Vector2(0.07, 0.07), side: THREE.DoubleSide,
    }));
  }
  return materiais.get(color);
}

function extrusao(shape, depth, bevel, curveSegments) {
  const borda = Math.min(bevel, depth / 4);
  return new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * borda, bevelEnabled: true,
    bevelThickness: borda, bevelSize: borda, bevelSegments: 2, curveSegments,
  });
}

function addShape(shape, depth, color, z, parent, bevel = 0.25) {
  const borda = Math.min(bevel, depth / 4);
  const geometry = extrusao(shape, depth, borda, 8);
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.z = z + borda;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addPolygon(poly, depth, color, z, parent) {
  return addShape(poligonoParaShape(poly, THREE), depth, color, z, parent);
}

// Cada chamada do opentype é para um glifo: letras vizinhas nunca podem criar furos umas nas outras.
function contornosDoGlifo(glyph, x, y, size) {
  const path = glyph.getPath(x, y, size);
  const contornos = [];
  let atual = null;
  const fechar = () => {
    if (!atual) return;
    const pontos = atual.getPoints(10).map(p => [p.x, p.y]);
    if (pontos.length > 1 && pontos[0][0] === pontos.at(-1)[0] && pontos[0][1] === pontos.at(-1)[1]) {
      pontos.pop();
    }
    if (pontos.length >= 3) contornos.push(pontos);
    atual = null;
  };
  for (const command of path.commands) {
    if (command.type === 'M') {
      fechar();
      atual = new THREE.Path();
      atual.moveTo(command.x, command.y);
    } else if (command.type === 'L') {
      atual.lineTo(command.x, command.y);
    } else if (command.type === 'Q') {
      atual.quadraticCurveTo(command.x1, command.y1, command.x, command.y);
    } else if (command.type === 'C') {
      atual.bezierCurveTo(command.x1, command.y1, command.x2, command.y2, command.x, command.y);
    } else if (command.type === 'Z') {
      fechar();
    }
  }
  fechar();
  return contornos;
}

function textMeshes(text, font, center, height, maxWidth, depth, color, z, parent, giro = 0, apoio = false, arrasteY = 0) {
  const poligonos = [];
  font.forEachGlyph(text, 0, 0, height * 1.5, {}, (glyph, x, y, size) => {
    poligonos.push(...classificarContornos(contornosDoGlifo(glyph, x, y, size)));
  });
  if (!poligonos.length) return null;
  const shapes = poligonos.map(poly => poligonoParaShape(poly, THREE));
  const borda = Math.min(0.25, depth / 4);
  const geometry = extrusao(shapes, depth, borda, 5);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const width = box.max.x - box.min.x;
  const tall = box.max.y - box.min.y;
  if (!width || !tall) return null;
  const scale = Math.min(height / tall, maxWidth / width);
  const cx=(box.min.x+box.max.x)/2, cy=(box.min.y+box.max.y)/2;
  geometry.translate(-cx, -cy, 0);
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.scale.set(scale, -scale, 1);
  mesh.position.set(...pontoLocal(center), z + borda);
  mesh.rotation.z = giro * Math.PI / 180;
  mesh.castShadow = true;
  parent.add(mesh);
  const a=giro*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  const ponto=([x,y])=>{
    const px=(x-cx)*scale, py=-(y-cy)*scale;
    return [center[0]+px*c-py*s,center[1]+px*s+py*c];
  };
  const contornos = poligonos.map(poly=>({
    exterior:poly.exterior.map(ponto),furos:poly.furos.map(hole=>hole.map(ponto)),
  }));
  if (apoio) {
    const dy = deslocamentoNomeApoio(contornos) + arrasteY;
    mesh.position.y += dy;
    return contornos.map(poly => transformarPoligono(poly, { pos: [0, dy] }));
  }
  return contornos;
}

function inside(point, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if ((a[1] > point[1]) !== (b[1] > point[1]) &&
        point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}

function letraCamada(item, z, depth, slots, color) {
  for (const poly of item.contorno) {
    const moved = transformarPoligono(poly, { pos: [-origem.x, -origem.y] });
    const shape = poligonoParaShape(moved, THREE);
    for (const slot of slots) {
      if (slot.exterior.every(point => inside(point, moved.exterior)) &&
          !moved.furos.some(hole => slot.exterior.some(point => inside(point, hole)))) {
        const hole = new THREE.Path();
        const pontos = areaAssinada(slot.exterior) < 0 ? [...slot.exterior].reverse() : slot.exterior;
        pontos.forEach(([x, y], i) => i ? hole.lineTo(x, y) : hole.moveTo(x, y));
        shape.holes.push(hole);
      }
    }
    addShape(shape, depth, color, z, piece, 0.4);
  }
}

function draw3D(p, reframe = true, invalidKey = null) {
  if (piece) {
    scene.remove(piece);
    piece.traverse(obj => obj.geometry?.dispose());
  }
  const item = layout.letras[p.l];
  const bounds = posicionarOrigem(item);
  piece = new THREE.Group();
  scene.add(piece);
  const face = layout.letra.espessura_mm;
  const nameDepth = layout.letra.rebaixo_nome_mm;
  const plaqueDepth = layout.letra.rebaixo_plaquinha_mm;
  const plaqueSlots = [];
  const nome = item.itens.nome;
  let nameSlots = [];
  if (nome) {
    const grupo = new THREE.Group();
    grupo.userData.arraste = 'nome';
    piece.add(grupo);
    const [dx, dy] = deslocamentos.nome ?? [0, 0];
    const centroNome = nome.apoio ? [nome.centro[0] + dx, 0] : posicao(nome, 'nome');
    nameSlots = textMeshes(p.n, fontNome, centroNome, nome.altura_mm,
      nome.largura_max_mm, layout.nome.espessura_mm,
      invalidKey === 'nome' ? '#e33b35' : cor(p.c.nome),
      face - nameDepth + 0.05, grupo, nome.giro, nome.apoio, dy) ?? [];
  }
  nomePoligonos = nameSlots;
  for (const [key, plaque, fit] of pecasPresentes(p, item)) {
    for (const poly of plaque.base) {
      plaqueSlots.push(transformarPoligono(poly, {
        ...fit, escala: fit.escala * 1.006, pos: pontoLocal(posicao(fit,key)),
      }));
    }
  }
  letraCamada(item, 0, face - nameDepth, [], cor(p.c.letra));
  const slotsNome = nameSlots.map(poly=>transformarPoligono(poly,{pos:[-origem.x,-origem.y]}));
  letraCamada(item, face - nameDepth, nameDepth - plaqueDepth, slotsNome, cor(p.c.letra));
  letraCamada(item, face - plaqueDepth, plaqueDepth, [...plaqueSlots,...slotsNome], cor(p.c.letra));

  for (const [key, plaque, fit] of pecasPresentes(p, item)) {
    const grupo = new THREE.Group();
    grupo.userData.arraste = key;
    piece.add(grupo);
    const fitPos = posicao(fit,key);
    const move = poly => transformarPoligono(poly, { ...fit, pos: pontoLocal(fitPos) });
    for (const poly of plaque.base) {
      addPolygon(move(poly), plaque.espessura_mm,
        invalidKey === key ? '#e33b35' : cor(p.c.plaquinhas), face - plaqueDepth, grupo);
    }
    const top = face - plaqueDepth + plaque.espessura_mm;
    for (const poly of plaque.relevos_fixos ?? []) {
      addPolygon(move(poly), plaque.relevo_mm, cor(p.c.relevos), top + 0.05, grupo);
    }
    for (const desc of plaque.textos ?? []) {
      const angle = fit.giro * Math.PI / 180;
      const [x, y] = desc.centro.map(value => value * fit.escala);
      const center = [
        fitPos[0] + x * Math.cos(angle) - y * Math.sin(angle),
        fitPos[1] + x * Math.sin(angle) + y * Math.cos(angle),
      ];
      textMeshes(valorTexto(desc, p), fontTexto, center,
        desc.altura_mm * fit.escala, desc.largura_max_mm * fit.escala,
        plaque.relevo_mm, cor(p.c.relevos), top + 0.1, grupo,
        fit.giro + giroLegivel(fit.giro, desc.giro));
    }
  }
  floor.position.y = bounds.minY - origem.y - 0.5;
  if (reframe) enquadrar();
  if (captura) {
    renderer.render(scene, camera);
    requestAnimationFrame(() => {
      renderer.render(scene, camera);
      document.body.dataset.pronto = '1';
    });
  }
}

function drawFallback(p) {
  if (!fallbackCanvas) {
    fallbackCanvas = document.createElement('canvas');
    preview.append(fallbackCanvas);
  }
  const dpr = Math.min(devicePixelRatio, 2);
  const w = preview.clientWidth;
  const h = preview.clientHeight;
  fallbackCanvas.width = w * dpr;
  fallbackCanvas.height = h * dpr;
  const ctx = fallbackCanvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#e9dfcf';
  ctx.fillRect(0, 0, w, h);
  const item = layout.letras[p.l];
  const bounds = posicionarOrigem(item);
  const scale = Math.min(w / ((bounds.maxX - bounds.minX) * 1.2), h / (origem.altura * 1.2));
  ctx.translate(w / 2 - origem.x * scale, h / 2 + origem.y * scale);
  ctx.scale(scale, -scale);
  const trace = poly => {
    ctx.beginPath();
    for (const [i, point] of poly.exterior.entries()) i ? ctx.lineTo(...point) : ctx.moveTo(...point);
    ctx.closePath();
    for (const hole of poly.furos ?? []) {
      for (const [i, point] of hole.entries()) i ? ctx.lineTo(...point) : ctx.moveTo(...point);
      ctx.closePath();
    }
  };
  for (const poly of item.contorno) {
    trace(poly);
    ctx.fillStyle = cor(p.c.letra);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#5a6778';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  for (const [key, plaque, fit] of pecasPresentes(p, item)) {
    const fitAtual = {...fit,pos:posicao(fit,key)};
    for (const poly of plaque.base) {
      const base = transformarPoligono(poly, fitAtual);
      trace(base);
      ctx.strokeStyle = '#5a5147';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      trace(base);
      ctx.fillStyle = cor(p.c.plaquinhas);
      ctx.fill('evenodd');
      ctx.strokeStyle = cor(p.c.relevos);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const poly of plaque.relevos_fixos ?? []) {
      trace(transformarPoligono(poly, fitAtual));
      ctx.fillStyle = cor(p.c.relevos);
      ctx.fill('evenodd');
    }
    for (const desc of plaque.textos ?? []) {
      const angle = fit.giro * Math.PI / 180;
      const [x, y] = desc.centro.map(value => value * fit.escala);
      ctx.save();
      ctx.translate(fitAtual.pos[0] + x * Math.cos(angle) - y * Math.sin(angle),
        fitAtual.pos[1] + x * Math.sin(angle) + y * Math.cos(angle));
      ctx.rotate(-angle - giroLegivel(fit.giro, desc.giro) * Math.PI / 180);
      ctx.scale(1, -1);
      ctx.fillStyle = cor(p.c.relevos);
      ctx.font = `500 ${desc.altura_mm * fit.escala}px "Barlow Condensed"`;
      ctx.textAlign = 'center';
      ctx.fillText(valorTexto(desc, p), 0, 0, desc.largura_max_mm * fit.escala);
      ctx.restore();
    }
  }
  const nome = item.itens.nome;
  ctx.save();
  ctx.font = `${nome.altura_mm}px Pacifico`;
  ctx.textAlign = 'center';
  const [dx, dy] = deslocamentos.nome ?? [0, 0];
  let centroNome = posicao(nome, 'nome');
  if (nome.apoio) {
    const medida = ctx.measureText(p.n);
    const escalaX = medida.width ? Math.min(1, nome.largura_max_mm / medida.width) : 1;
    const caixa = transformarPoligono({ exterior: [
      [-medida.actualBoundingBoxLeft * escalaX, -medida.actualBoundingBoxDescent],
      [medida.actualBoundingBoxRight * escalaX, -medida.actualBoundingBoxDescent],
      [medida.actualBoundingBoxRight * escalaX, medida.actualBoundingBoxAscent],
      [-medida.actualBoundingBoxLeft * escalaX, medida.actualBoundingBoxAscent],
    ] }, { pos: [nome.centro[0], 0], giro: nome.giro });
    centroNome = [nome.centro[0] + dx, deslocamentoNomeApoio([caixa]) + dy];
  }
  ctx.translate(...centroNome);
  ctx.rotate(-nome.giro * Math.PI / 180);
  ctx.scale(1, -1);
  ctx.fillStyle = cor(p.c.nome);
  ctx.fillText(p.n, 0, 0, nome.largura_max_mm);
  ctx.restore();
}

function setDeslocamento(chave, offset) {
  if (offset.every(n=>n===0)) delete deslocamentos[chave];
  else deslocamentos[chave]=offset;
}

function apontar(event) {
  const rect=renderer.domElement.getBoundingClientRect();
  const mouse=new THREE.Vector2(
    (event.clientX-rect.left)/rect.width*2-1,
    -(event.clientY-rect.top)/rect.height*2+1,
  );
  raycaster.setFromCamera(mouse,camera);
  return raycaster;
}

function chaveSobPonteiro(event) {
  if (!piece) return null;
  for (const hit of apontar(event).intersectObjects(piece.children,true)) {
    let obj=hit.object;
    while (obj && obj !== piece) {
      if (obj.userData.arraste) return obj.userData.arraste;
      obj=obj.parent;
    }
  }
  return null;
}

function pontoNaFace(event) {
  const plano=new THREE.Plane(new THREE.Vector3(0,0,1),-layout.letra.espessura_mm);
  const ponto=new THREE.Vector3();
  return apontar(event).ray.intersectPlane(plano,ponto) ? ponto : null;
}

function iniciarArraste(event) {
  if (captura || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const chave=chaveSobPonteiro(event);
  const ponto=chave && pontoNaFace(event);
  if (!ponto) return;
  drag={id:event.pointerId,chave,inicio:ponto.clone(),
    original:[...(deslocamentos[chave]??[0,0])]};
  controls.enabled=false;
  renderer.domElement.setPointerCapture(event.pointerId);
  renderer.domElement.style.cursor='grabbing';
  event.preventDefault();
}

function moverArraste(event) {
  if (!drag || drag.id !== event.pointerId) {
    renderer.domElement.style.cursor=chaveSobPonteiro(event)?'grab':'auto';
    return;
  }
  const ponto=pontoNaFace(event);
  if (!ponto) return;
  const offset=ajustarDeslocamento([
    drag.original[0]+ponto.x-drag.inicio.x,
    drag.original[1]+ponto.y-drag.inicio.y,
  ]);
  const anterior=deslocamentos[drag.chave]??[0,0];
  if (offset[0]===anterior[0] && offset[1]===anterior[1]) return;
  setDeslocamento(drag.chave,offset);
  atualizarAvisos(true);
  event.preventDefault();
}

function terminarArraste(event) {
  if (!drag || drag.id !== event.pointerId) return;
  drag=null;
  controls.enabled=!captura;
  renderer.domElement.style.cursor='auto';
  atualizarAvisos(false);
  $('review').hidden=true;
  $('confirmed').checked=false;
  event.preventDefault();
}

try {
  ready3d = await init3D();
} catch (error) {
  console.error('Prévia 3D:', error);
}
if (!ready3d) {
  try {
    await Promise.all([
      document.fonts.load('20px Pacifico'),
      document.fonts.load('500 20px "Barlow Condensed"'),
    ]);
  } catch (error) {
    console.error('Fontes da prévia 2D:', error);
  }
}
$('preview-status').textContent = ready3d
  ? 'Arraste o nome e as plaquinhas para mudar a posição.'
  : 'Prévia ilustrativa disponível.';

const nomesPecas = {nome:'Nome',relogio:'Relógio','nuvem-data':'Nuvem (data)',regua:'Régua','cartao-peso-x':'Peso','extra-1':'Plaquinha extra 1','extra-2':'Plaquinha extra 2'};
function textoAviso({peca,regra}) {
  let motivo = regra === 'area-nome' || regra === 'area-plaquinha' ? 'pouca área sobre a letra'
    : regra === 'distancia-nome' ? 'perto demais do nome'
    : regra.startsWith('distancia-plaquinha:') ? `perto demais de ${nomesPecas[regra.split(':')[1]]}`
    : regra.startsWith('distancia-plaquinhas:') ? `perto demais de ${nomesPecas[regra.split(':')[1]]}` : regra;
  return `${nomesPecas[peca]}: ${motivo}`;
}
function atualizarAvisos(redesenhar = true) {
  if (!ready3d || !piece) return;
  if (redesenhar) draw3D(pedido(), false);
  const item = layout.letras[$('l').value];
  const bases = {};
  for (const [chave, placa, fit] of pecasPresentes(pedido(), item)) {
    bases[chave] = placa.base.map(poly => transformarPoligono(poly, {...fit, pos:posicao(fit,chave)}));
  }
  avisosAtuais = avisosPosicao(item.contorno, bases, nomePoligonos);
  const destacadas = new Set(avisosAtuais.map(aviso => aviso.peca));
  for (const grupo of piece.children) {
    if (!destacadas.has(grupo.userData.arraste)) continue;
    grupo.traverse(obj => { if (obj.isMesh) obj.material = material('#e33b35'); });
  }
  $('preview-status').textContent = avisosAtuais.length
    ? avisosAtuais.map(textoAviso).join('; ')
    : 'Arraste o nome e as plaquinhas para mudar a posição.';
}

function redraw() {
  const p = pedido();
  // A descrição pode ser preenchida depois de ligar a caixa; a peça já aparece na prévia.
  if (Object.keys(validarPedido(p, letras)).some(chave => chave !== 'x')) return;
  try {
    if (ready3d) { draw3D(p); atualizarAvisos(false); }
    else drawFallback(p);
  } catch (error) {
    console.error('Atualização da prévia:', error);
    $('preview-status').textContent = 'Não foi possível atualizar a prévia.';
  }
}

let timer;
function changed() {
  clearTimeout(timer);
  $('review').hidden = true;
  $('confirmed').checked = false;
  timer = setTimeout(redraw, 250);
}
$('form').addEventListener('input', changed);
function atualizarOpcoesExtras() {
  const itens = layout.letras[$('l').value]?.itens ?? {};
  for (const chave of ['extra-1', 'extra-2']) {
    const checkbox = $(chave);
    const disponivel = Boolean(layout.extras?.base && itens[chave]) &&
      (chave === 'extra-1' || $('extra-1').checked);
    checkbox.disabled = !disponivel;
    if (!disponivel) checkbox.checked = false;
    $(`${chave}-unavailable`).hidden = Boolean(layout.extras?.base && itens[chave]);
    $(`${chave}-description`).hidden = !checkbox.checked;
    $(`${chave}-text`).required = checkbox.checked;
    if (!checkbox.checked) delete deslocamentos[chave];
  }
}
for (const chave of PLAQUINHAS) {
  $(`plaque-${chave}`).addEventListener('change', () => {
    if (!$(`plaque-${chave}`).checked) delete deslocamentos[chave];
    changed();
  });
}
for (const chave of ['extra-1', 'extra-2']) {
  $(chave).addEventListener('change', () => { atualizarOpcoesExtras(); changed(); });
}
// A geometria da letra e do texto muda; começar do layout evita carregar offsets inválidos.
for (const campo of ['l','n']) {
  $(campo).addEventListener(campo==='l'?'change':'input',()=>{
    deslocamentos={};
    if (campo === 'l') atualizarOpcoesExtras();
    changed();
  });
}
$('reset-positions').addEventListener('click',()=>{
  deslocamentos={};
  changed();
  redraw();
});
atualizarOpcoesExtras();
redraw();

function snapshot() {
  if (ready3d) renderer.render(scene, camera);
  return (ready3d ? renderer.domElement : fallbackCanvas).toDataURL('image/png');
}
function setSend(enabled, p) {
  const send = $('send');
  send.setAttribute('aria-disabled', String(!enabled));
  if (enabled) send.href = urlWhatsApp(p, paleta, avisosAtuais.map(textoAviso));
  else send.removeAttribute('href');
}
$('form').addEventListener('submit', event => {
  event.preventDefault();
  const p = pedido();
  const errors = validarPedido(p, letras);
  document.querySelectorAll('.error').forEach(el => { el.textContent = ''; });
  for (const [key, message] of Object.entries(errors)) {
    const el = document.getElementById(`error-${key}`);
    if (el) el.textContent = message;
  }
  if (Object.keys(errors).length) {
    if (errors.x) {
      const indice = p.x?.findIndex(extra => !extra.t) ?? -1;
      if (indice >= 0) $(`error-extra-${indice + 1}`).textContent = errors.x;
    }
    (errors.x ? document.getElementById(`extra-${(p.x?.findIndex(extra => !extra.t) ?? 0) + 1}-text`) :
      document.getElementById(Object.keys(errors)[0]))?.focus();
    return;
  }
  redraw();
  $('snapshot').src = snapshot();
  const avisos = avisosAtuais.map(textoAviso);
  $('summary').textContent = mensagemPedido(p, paleta, avisos).split('\n\n*Código do pedido*')[0].replace(/\*/g, '');
  $('review').hidden = false;
  $('confirmed').checked = false;
  setSend(false, p);
  $('confirmed').onchange = () => setSend($('confirmed').checked, p);
  $('review').scrollIntoView({ behavior: 'smooth' });
});
$('send').addEventListener('click', event => {
  if ($('send').getAttribute('aria-disabled') === 'true') event.preventDefault();
});
