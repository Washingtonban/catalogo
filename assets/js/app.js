import { validarPedido, mensagemPedido, urlWhatsApp } from './pedido.js?v=4';
import { areaAssinada, classificarContornos, transformarPoligono, poligonoParaShape } from './geometria.js?v=4';
import { valorTexto, giroLegivel } from './textos.js?v=4';

const $ = id => document.getElementById(id);
const [layout, paleta] = await Promise.all([
  fetch('/assets/letra/layout.json').then(response => response.json()),
  fetch('/assets/paleta.json').then(response => response.json()),
]);
const letras = Object.entries(layout.letras).filter(([, item]) => item.ok).map(([letra]) => letra);
const escolhidas = {
  letra: 'azul-gelo', plaquinhas: 'branco', relevos: 'azul-marinho', nome: 'azul-marinho',
};
const rotulos = {
  letra: 'Cor da letra', plaquinhas: 'Cor das plaquinhas',
  relevos: 'Cor dos relevos', nome: 'Cor do nome',
};

$('l').innerHTML = letras.map(letra => `<option value="${letra}">${letra}</option>`).join('');
const inicial = new URLSearchParams(location.search).get('letra');
if (letras.includes(inicial)) $('l').value = inicial;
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
  return {
    v: 1, p: 'letra-nascimento', l: $('l').value, n: $('n').value.trim(),
    d: $('d').value, h: $('h').value, g: Number($('g').value),
    a: Number($('a').value), c: { ...escolhidas },
  };
}

const preview = $('preview');
let THREE, renderer, scene, camera, controls, fontNome, fontTexto, fallbackCanvas, piece;
let ready3d = false;
const origem = { x: 0, y: 0, altura: layout.letra.altura_mm };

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

function enquadrar(item) {
  const b = limitesLetra(item);
  const largura = b.maxX - b.minX;
  const altura = b.maxY - b.minY;
  const aspecto = preview.clientWidth / preview.clientHeight;
  const fov = camera.fov * Math.PI / 180;
  const distancia = Math.max(altura / 2, largura / (2 * aspecto)) / Math.tan(fov / 2) * 1.2;
  camera.position.set(distancia * 0.12, distancia * 0.08, distancia);
  camera.near = Math.max(0.1, distancia / 100);
  camera.far = distancia * 5;
  camera.updateProjectionMatrix();
  controls.target.set(0, 0, layout.letra.espessura_mm / 2);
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
  const { OrbitControls } = await import('/assets/vendor/OrbitControls.js');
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

  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(preview.clientWidth, preview.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  preview.append(renderer.domElement);
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#eee8dd');
  camera = new THREE.PerspectiveCamera(35, preview.clientWidth / preview.clientHeight, 0.1, 2000);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8b806f, 2));
  const light = new THREE.DirectionalLight(0xffffff, 2.6);
  light.position.set(-90, 170, 210);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.camera.left = -220;
  light.shadow.camera.right = 220;
  light.shadow.camera.top = 220;
  light.shadow.camera.bottom = -220;
  scene.add(light);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 500),
    new THREE.MeshStandardMaterial({ color: '#e4dacb', roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  new ResizeObserver(() => {
    renderer.setSize(preview.clientWidth, preview.clientHeight);
    camera.aspect = preview.clientWidth / preview.clientHeight;
    if (piece) enquadrar(layout.letras[$('l').value]);
    else camera.updateProjectionMatrix();
  }).observe(preview);
  function frame() {
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();
  return true;
}

function material(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.74, side: THREE.DoubleSide });
}

function addShape(shape, depth, color, z, parent) {
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.z = z;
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

function textMeshes(text, font, center, height, maxWidth, depth, color, z, parent, giro = 0) {
  const poligonos = [];
  font.forEachGlyph(text, 0, 0, height * 1.5, {}, (glyph, x, y, size) => {
    poligonos.push(...classificarContornos(contornosDoGlifo(glyph, x, y, size)));
  });
  if (!poligonos.length) return;
  const shapes = poligonos.map(poly => poligonoParaShape(poly, THREE));
  const geometry = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false, curveSegments: 5 });
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const width = box.max.x - box.min.x;
  const tall = box.max.y - box.min.y;
  if (!width || !tall) return;
  const scale = Math.min(height / tall, maxWidth / width);
  geometry.translate(-(box.min.x + box.max.x) / 2, -(box.min.y + box.max.y) / 2, 0);
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.scale.set(scale, -scale, 1);
  mesh.position.set(...pontoLocal(center), z);
  mesh.rotation.z = giro * Math.PI / 180;
  mesh.castShadow = true;
  parent.add(mesh);
}

function slotNome(nome) {
  const largura = nome.largura_max_mm;
  const altura = nome.altura_mm;
  const pontos = [
    [-largura / 2, -altura / 2], [largura / 2, -altura / 2],
    [largura / 2, altura / 2], [-largura / 2, altura / 2],
  ];
  return transformarPoligono({ exterior: pontos, furos: [] }, {
    pos: pontoLocal(nome.centro), giro: nome.giro,
  });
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
    addShape(shape, depth, color, z, piece);
  }
}

function draw3D(p) {
  if (piece) {
    scene.remove(piece);
    piece.traverse(obj => { obj.geometry?.dispose(); obj.material?.dispose(); });
  }
  const item = layout.letras[p.l];
  const bounds = posicionarOrigem(item);
  piece = new THREE.Group();
  scene.add(piece);
  const face = layout.letra.espessura_mm;
  const nameDepth = layout.letra.rebaixo_nome_mm;
  const plaqueDepth = layout.letra.rebaixo_plaquinha_mm;
  const nameSlot = item.itens.nome ? [slotNome(item.itens.nome)] : [];
  const plaqueSlots = [];
  for (const [key, plaque] of Object.entries(layout.plaquinhas)) {
    const fit = item.itens[key];
    if (!fit) continue;
    for (const poly of plaque.base) {
      plaqueSlots.push(transformarPoligono(poly, {
        ...fit, escala: fit.escala * 1.006, pos: pontoLocal(fit.pos),
      }));
    }
  }
  letraCamada(item, 0, face - nameDepth, [], cor(p.c.letra));
  letraCamada(item, face - nameDepth, nameDepth - plaqueDepth, nameSlot, cor(p.c.letra));
  letraCamada(item, face - plaqueDepth, plaqueDepth, [...nameSlot, ...plaqueSlots], cor(p.c.letra));

  for (const [key, plaque] of Object.entries(layout.plaquinhas)) {
    const fit = item.itens[key];
    if (!fit) continue;
    const move = poly => transformarPoligono(poly, { ...fit, pos: pontoLocal(fit.pos) });
    for (const poly of plaque.base) {
      addPolygon(move(poly), plaque.espessura_mm, cor(p.c.plaquinhas), face - plaqueDepth, piece);
    }
    const top = face - plaqueDepth + plaque.espessura_mm;
    for (const poly of plaque.relevos_fixos ?? []) {
      addPolygon(move(poly), plaque.relevo_mm, cor(p.c.relevos), top + 0.05, piece);
    }
    for (const desc of plaque.textos ?? []) {
      const angle = fit.giro * Math.PI / 180;
      const [x, y] = desc.centro.map(value => value * fit.escala);
      const center = [
        fit.pos[0] + x * Math.cos(angle) - y * Math.sin(angle),
        fit.pos[1] + x * Math.sin(angle) + y * Math.cos(angle),
      ];
      textMeshes(valorTexto(desc, p), fontTexto, center,
        desc.altura_mm * fit.escala, desc.largura_max_mm * fit.escala,
        plaque.relevo_mm, cor(p.c.relevos), top + 0.1, piece,
        fit.giro + giroLegivel(fit.giro, desc.giro));
    }
  }
  const nome = item.itens.nome;
  if (nome) {
    textMeshes(p.n, fontNome, nome.centro, nome.altura_mm, nome.largura_max_mm,
      layout.nome.espessura_mm, cor(p.c.nome), face - nameDepth + 0.05, piece, nome.giro);
  }
  const floor = scene.children.find(obj => obj.geometry?.type === 'PlaneGeometry');
  if (floor) floor.position.y = bounds.minY - origem.y - 0.5;
  enquadrar(item);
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
  for (const [key, plaque] of Object.entries(layout.plaquinhas)) {
    const fit = item.itens[key];
    if (!fit) continue;
    for (const poly of plaque.base) {
      trace(transformarPoligono(poly, fit));
      ctx.fillStyle = cor(p.c.plaquinhas);
      ctx.fill();
      ctx.strokeStyle = cor(p.c.relevos);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (const desc of plaque.textos ?? []) {
      const angle = fit.giro * Math.PI / 180;
      const [x, y] = desc.centro.map(value => value * fit.escala);
      ctx.save();
      ctx.translate(fit.pos[0] + x * Math.cos(angle) - y * Math.sin(angle),
        fit.pos[1] + x * Math.sin(angle) + y * Math.cos(angle));
      ctx.rotate(-angle - giroLegivel(fit.giro, desc.giro) * Math.PI / 180);
      ctx.scale(1, -1);
      ctx.fillStyle = cor(p.c.relevos);
      ctx.font = `bold ${desc.altura_mm * fit.escala}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(valorTexto(desc, p), 0, 0, desc.largura_max_mm * fit.escala);
      ctx.restore();
    }
  }
  const nome = item.itens.nome;
  ctx.save();
  ctx.translate(...nome.centro);
  ctx.rotate(-nome.giro * Math.PI / 180);
  ctx.scale(1, -1);
  ctx.fillStyle = cor(p.c.nome);
  ctx.font = `italic bold ${nome.altura_mm}px cursive`;
  ctx.textAlign = 'center';
  ctx.fillText(p.n, 0, 0, nome.largura_max_mm);
  ctx.restore();
}

try {
  ready3d = await init3D();
} catch (error) {
  console.error('Prévia 3D:', error);
}
$('preview-status').textContent = ready3d ? 'Arraste para girar a peça.' : 'Prévia ilustrativa disponível.';

function redraw() {
  const p = pedido();
  if (Object.keys(validarPedido(p, letras)).length) return;
  try {
    ready3d ? draw3D(p) : drawFallback(p);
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
$('l').addEventListener('change', changed);
redraw();

function snapshot() {
  return (ready3d ? renderer.domElement : fallbackCanvas).toDataURL('image/png');
}
function setSend(enabled, p) {
  const send = $('send');
  send.setAttribute('aria-disabled', String(!enabled));
  if (enabled) send.href = urlWhatsApp(p, paleta);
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
    document.getElementById(Object.keys(errors)[0])?.focus();
    return;
  }
  redraw();
  $('snapshot').src = snapshot();
  $('summary').textContent = mensagemPedido(p, paleta).split('\n\nCódigo:')[0];
  $('review').hidden = false;
  $('confirmed').checked = false;
  setSend(false, p);
  $('confirmed').onchange = () => setSend($('confirmed').checked, p);
  $('review').scrollIntoView({ behavior: 'smooth' });
});
$('send').addEventListener('click', event => {
  if ($('send').getAttribute('aria-disabled') === 'true') event.preventDefault();
});
