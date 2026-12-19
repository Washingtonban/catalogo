import {grade, sobra, gerarCombinacoes, primeiraPagina, proximaPagina} from './organizador.js?v=2';
import {alturaCaixasOrganizador,urlWhatsAppOrganizador} from './organizador-pedido.js?v=4';
import {colocar, girar, remover, espacoLivre} from './organizador-montar.js?v=1';

const $ = id => document.getElementById(id);
const nomes = {a4:'A4',a5:'A5',a6:'A6',a7:'A7',a8:'A8','a8-dupla':'A8 dupla','a8-quadrupla':'A8 quádrupla'};
const cores = {branco:'#F2EFEA',cinza:'#8A8D8F',preto:'#1E1E1E'};
const cm = valor => valor.toLocaleString('pt-BR',{maximumFractionDigits:1});
const dados = await fetch('/assets/organizador/dados.json').then(r => {if (!r.ok) throw new Error('Dados indisponíveis.'); return r.json();});
const captura = new URLSearchParams(location.search).get('captura') === '1';
if (captura) document.body.classList.add('captura');

let lista = [], exibidas = [], escolhida = null, medidas, g, linha, altura, cor;
let modo3d = false, destruir3d = null, debounce;
let montando = false, caixasMontadas = [], tipoAtivo = null, giroAtivo = 0, indiceAtivo = null;

function configuracao() {
  linha = $('og-linha').value;
  cor = $('og-cor').value;
  const alturaGaveta = Number($('og-altura-gaveta').value.replace(',', '.'));
  const largura = Number($('og-largura').value.replace(',', '.'));
  const profundidade = Number($('og-profundidade').value.replace(',', '.'));
  if (!Number.isFinite(alturaGaveta) || alturaGaveta<3 || alturaGaveta>40 || Math.abs(alturaGaveta*10-Math.round(alturaGaveta*10))>=1e-7) {
    throw new Error('Informe a altura interna entre 3 e 40 cm, com até uma casa decimal.');
  }
  altura = alturaCaixasOrganizador(Math.round(alturaGaveta*10));
  $('og-altura-aviso').textContent = `Caixas de ${cm(altura/10)} cm de altura`;
  if (![largura, profundidade].every(n => Number.isFinite(n) && n >= 12 && n <= 120 && Math.abs(n*10-Math.round(n*10)) < 1e-7)) {
    throw new Error('Informe largura e profundidade internas entre 12 e 120 cm, com até uma casa decimal.');
  }
  medidas = {altura:alturaGaveta, largura, profundidade};
  g = grade(medidas, linha, dados);
}

function svgKit(kit, mini = false) {
  const modulo = dados.linhas[linha].moduloMm;
  const width = medidas.largura*10, height = medidas.profundidade*10;
  const fundo = '#d6c3a5', preenchimento = cores[cor], escura = cor === 'preto';
  const texto = escura ? '#fffaf0' : '#292723';
  const id = mini ? `mini-${kit.id.replace(/[^a-z0-9]/gi,'')}` : 'og-hatch';
  const larguraVisivel = mini ? 220 : ($('og-preview').clientWidth || 320);
  const alturaVisivel = mini ? 145 : ($('og-preview').clientHeight || 320);
  const escala = Math.min(larguraVisivel/width,alturaVisivel/height);
  const caixas = kit.caixas.map(c => {
    const [pw,ph] = dados.linhas[linha].pecas[c.tipo];
    const w = (c.giro ? ph : pw)*modulo, h = (c.giro ? pw : ph)*modulo;
    const x = c.coluna*modulo, y = c.linha*modulo;
    const fontPx = mini ? 11 : 16;
    const margemPx = mini ? 5 : 8;
    const cabe = rotulo => rotulo.length*fontPx*.72+2*margemPx <= w*escala && fontPx*1.3+2*margemPx <= h*escala;
    const curto = {'a8-dupla':'A8×2','a8-quadrupla':'A8×4'}[c.tipo] ?? nomes[c.tipo];
    const rotulo = cabe(nomes[c.tipo]) ? nomes[c.tipo] : cabe(curto) ? curto : '';
    return `<g><rect x="${x+1.5}" y="${y+1.5}" width="${w-3}" height="${h-3}" rx="5" fill="${preenchimento}" stroke="${escura?'#666':'#827d70'}" stroke-width="2"/>${rotulo ? `<text x="${x+w/2}" y="${y+h/2}" dominant-baseline="middle" text-anchor="middle" font-family="Avenir Next, sans-serif" font-size="${fontPx/escala}" font-weight="800" fill="${texto}">${rotulo}</text>` : ''}</g>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Caixas organizadoras na gaveta, com sobra hachurada" preserveAspectRatio="xMidYMid meet"><defs><pattern id="${id}" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="12" height="12" fill="#eee2ce"/><rect width="5" height="12" fill="#c8b797"/></pattern></defs><rect width="${width}" height="${height}" rx="9" fill="${fundo}"/><rect x="5" y="5" width="${width-10}" height="${height-10}" fill="url(#${id})"/>${caixas}<rect x="2" y="2" width="${width-4}" height="${height-4}" rx="9" fill="none" stroke="#7b6046" stroke-width="4"/></svg>`;
}

function contagens(kit) {
  return Object.entries(kit.contagem).sort(([a],[b]) => Object.keys(nomes).indexOf(a)-Object.keys(nomes).indexOf(b));
}

function listaCaixas(kit) {
  return contagens(kit).map(([tipo,n]) => `<li>${n}× ${nomes[tipo]}</li>`).join('');
}

function pedido(kit) {
  return {v:1,p:'organizador',a:altura,e:linha==='encaixe'?1:0,c:cor,g:[Math.round(medidas.largura*10),Math.round(medidas.profundidade*10),Math.round(medidas.altura*10)],k:kit.caixas.map(c=>[c.tipo,c.coluna,c.linha,c.giro]),...(kit.manual ? {m:1} : {})};
}

function atualizarEnvio() {
  const botao = $('og-send');
  if (escolhida && $('og-confirmed').checked) {
    botao.href = urlWhatsAppOrganizador(pedido(escolhida),dados);
    botao.setAttribute('aria-disabled','false');
  } else {
    botao.removeAttribute('href');
    botao.setAttribute('aria-disabled','true');
  }
}

function detalhe() {
  if (destruir3d) { destruir3d(); destruir3d = null; }
  modo3d = false;
  $('og-3d-toggle').textContent = 'Ver em 3D';
  $('og-detail').hidden = !escolhida;
  $('og-review').hidden = !escolhida;
  if (!escolhida) return;
  $('og-preview').innerHTML = svgKit(escolhida);
  const s = sobra(medidas,g,linha,dados);
  $('og-summary').innerHTML = `<p><strong>${linha === 'encaixe'?'Com travas':'Sem travas'} · caixas de ${cm(altura/10)} cm de altura · ${cor[0].toUpperCase()+cor.slice(1)}</strong></p><p>Gaveta interna: ${cm(medidas.largura)} × ${cm(medidas.profundidade)} × ${cm(medidas.altura)} cm (largura × profundidade × altura)<br>Sobra: ${cm(s.largura)} cm na largura · ${cm(s.profundidade)} cm na profundidade</p><p>${escolhida.caixas.length} caixas</p><ul class="og-parts">${listaCaixas(escolhida)}</ul>${linha==='lisa'&&altura===70?'<p class="og-hint">Sem travas, caixas de 7 cm em preparação. A Artlumi confirma os detalhes na conversa.</p>':''}`;
  $('og-confirmed').checked = false;
  atualizarEnvio();
}

function renderCartoes() {
  const s = sobra(medidas,g,linha,dados);
  $('og-cards').innerHTML = exibidas.map((kit,i) => `<button class="og-card" type="button" data-id="${kit.id}" aria-pressed="${kit.id===escolhida?.id}"><span class="og-card-number">Opção ${i+1}</span><span class="og-card-parts">${linha==='encaixe'?'Com travas':'Sem travas'} · caixas de ${cm(altura/10)} cm</span><span class="og-mini">${svgKit(kit,true)}</span><span class="og-card-parts">${contagens(kit).map(([tipo,n])=>`${n}× ${nomes[tipo]}`).join(' · ')}</span><span class="og-card-parts">${kit.caixas.length} caixas</span><span class="og-card-spare">Sobra: ${cm(s.largura)} cm na largura · ${cm(s.profundidade)} cm na profundidade</span></button>`).join('');
  $('og-cards').querySelectorAll('.og-card').forEach(card => card.addEventListener('click', () => {
    escolhida = lista.find(kit => kit.id === card.dataset.id);
    renderCartoes(); detalhe();
  }));
  $('og-more').hidden = exibidas.length >= lista.length;
  $('og-count').textContent = `${lista.length} ${lista.length===1?'combinação':'combinações'}`;
}

function recalcular() {
  if (destruir3d) {destruir3d(); destruir3d=null;}
  lista=[]; exibidas=[]; escolhida=null; g=null;
  fecharMontagem();
  $('og-custom-link').hidden=true;
  $('og-cards').innerHTML=''; $('og-count').textContent=''; $('og-more').hidden=true;
  $('og-detail').hidden=true; $('og-review').hidden=true;
  $('og-error').hidden=true;
  $('og-altura-aviso').textContent='';
  try {
    configuracao();
    $('og-custom-link').hidden=false;
    lista=gerarCombinacoes(g,linha,altura,dados);
    if (!lista.length) throw new Error('Não encontramos uma combinação para essas medidas. Experimente uma gaveta maior.');
    exibidas=primeiraPagina(lista);
    escolhida=exibidas[0];
    renderCartoes(); detalhe();
  } catch (error) {
    $('og-error').textContent=error.message;
    $('og-error').hidden=false;
  }
}

async function mostrar3d() {
  if (modo3d) {
    const confirmado = $('og-confirmed').checked;
    detalhe();
    $('og-confirmed').checked = confirmado;
    atualizarEnvio();
    return;
  }
  const container=$('og-preview');
  try {
    const [THREE,{OrbitControls}] = await Promise.all([import('/assets/vendor/three.module.js'),import('/assets/vendor/OrbitControls.js')]);
    if (!escolhida) return;
    const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
    const scene=new THREE.Scene(); scene.background=new THREE.Color('#f7f0e5');
    const w=g.colunas, h=g.linhas, scale=Math.max(w,h);
    const z=altura/dados.linhas[linha].moduloMm;
    const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,scale*20);
    camera.position.set(scale*.12,-scale,scale*.95); camera.lookAt(0,0,z*.15);
    scene.add(new THREE.HemisphereLight(0xffffff,0x8a7865,3));
    const light=new THREE.DirectionalLight(0xffffff,2.8); light.position.set(-10,-12,20); scene.add(light);
    const madeira=new THREE.MeshStandardMaterial({color:0xb28f68,roughness:.8});
    const base=new THREE.Mesh(new THREE.BoxGeometry(w+.6,h+.6,.2),madeira); base.position.z=-.1; scene.add(base);
    for (const [bw,bh,bx,by] of [[w+.6,.18,0,-h/2-.2],[w+.6,.18,0,h/2+.2],[.18,h+.6,-w/2-.2,0],[.18,h+.6,w/2+.2,0]]) {
      const borda=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,z*.5),madeira);
      borda.position.set(bx,by,z*.25); scene.add(borda);
    }
    const mat=new THREE.MeshStandardMaterial({color:cores[cor],roughness:.45,metalness:.04});
    for (const c of escolhida.caixas) {
      const [pw,ph]=dados.linhas[linha].pecas[c.tipo], cw=c.giro?ph:pw, ch=c.giro?pw:ph;
      const box=new THREE.Mesh(new THREE.BoxGeometry(cw-.14,ch-.14,z),mat);
      box.position.set(c.coluna+cw/2-w/2,c.linha+ch/2-h/2,z/2); scene.add(box);
      const edges=new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry),new THREE.LineBasicMaterial({color:cor==='preto'?0x777777:0x625c54}));
      box.add(edges);
    }
    container.replaceChildren(renderer.domElement);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true; controls.target.set(0,0,z*.15); controls.update();
    const fit=()=>{
      const aspect=container.clientWidth/container.clientHeight;
      camera.updateMatrixWorld();
      const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
      const up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
      const corners=[];
      for(const x of [-w/2-.35,w/2+.35]) for(const y of [-h/2-.35,h/2+.35]) for(const zz of [0,z]) corners.push(new THREE.Vector3(x,y,zz).sub(controls.target));
      const width=Math.max(...corners.map(p=>p.dot(right)))-Math.min(...corners.map(p=>p.dot(right)));
      const height=Math.max(...corners.map(p=>p.dot(up)))-Math.min(...corners.map(p=>p.dot(up)));
      const halfH=Math.max(height,width/aspect)/1.7;
      camera.left=-halfH*aspect;camera.right=halfH*aspect;camera.top=halfH;camera.bottom=-halfH;
      camera.updateProjectionMatrix();
    };
    let frame;
    let lastWidth=0,lastHeight=0;
    const draw=()=>{if(container.clientWidth!==lastWidth||container.clientHeight!==lastHeight){lastWidth=container.clientWidth;lastHeight=container.clientHeight;renderer.setSize(lastWidth,lastHeight,false);fit();}controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(draw);};
    draw();
    destruir3d=()=>{cancelAnimationFrame(frame);controls.dispose();renderer.dispose();};
    modo3d=true; $('og-3d-toggle').textContent='Ver de cima';
  } catch (error) {
    $('og-3d-toggle').hidden=true;
    detalhe();
  }
}

function fecharMontagem() {
  montando=false; caixasMontadas=[]; tipoAtivo=null; indiceAtivo=null;
  $('monte-kit').hidden=true;
}

function avisarMontagem(mensagem='') {
  $('og-build-error').textContent=mensagem;
  $('og-build-error').hidden=!mensagem;
}

function renderMontagem() {
  if (!montando) return;
  const pecas=dados.linhas[linha].pecas;
  $('og-palette').innerHTML=Object.keys(pecas).map(tipo=>`<button class="og-palette-item" type="button" draggable="true" data-tipo="${tipo}" aria-pressed="${tipo===tipoAtivo}"><strong>${nomes[tipo]}</strong><small>${pecas[tipo].join(' × ')} módulos</small></button>`).join('');
  $('og-palette').querySelectorAll('button').forEach(botao=>{
    botao.addEventListener('click',()=>{tipoAtivo=botao.dataset.tipo;indiceAtivo=null;renderMontagem();});
    botao.addEventListener('dragstart',event=>{tipoAtivo=botao.dataset.tipo;event.dataTransfer.setData('text/plain',tipoAtivo);event.dataTransfer.effectAllowed='copy';});
  });
  $('og-build-rotate-palette').disabled=!tipoAtivo;
  $('og-build-rotate-palette').textContent=`Girar próxima caixa${giroAtivo?' · girada':''}`;
  $('og-build-tools').hidden=indiceAtivo===null;
  if (indiceAtivo!==null) $('og-build-selected').textContent=nomes[caixasMontadas[indiceAtivo].tipo];
  const cells=[];
  for(let y=0;y<g.linhas;y++) for(let x=0;x<g.colunas;x++) cells.push(`<rect data-coluna="${x}" data-linha="${y}" x="${x}" y="${y}" width="1" height="1" fill="transparent" stroke="#8d765a" stroke-opacity=".35" stroke-width=".025"/>`);
  const caixas=caixasMontadas.map((c,i)=>{
    const [pw,ph]=pecas[c.tipo],w=c.giro?ph:pw,h=c.giro?pw:ph;
    const nome=nomes[c.tipo],curto={'a8-dupla':'A8×2','a8-quadrupla':'A8×4'}[c.tipo]??nome;
    const escala=Math.min(($('og-build-grid').clientWidth||320)/g.colunas,420/g.linhas);
    const cabe=t=>t.length*11*.64+10<=w*escala && 21<=h*escala;
    const rotulo=cabe(nome)?nome:cabe(curto)?curto:'';
    return `<g data-index="${i}"><rect x="${c.coluna+.035}" y="${c.linha+.035}" width="${w-.07}" height="${h-.07}" rx=".08" fill="${cores[cor]}" stroke="${i===indiceAtivo?'#bb5c24':'#514a41'}" stroke-width="${i===indiceAtivo?'.09':'.045'}"/>${rotulo?`<text x="${c.coluna+w/2}" y="${c.linha+h/2}" dominant-baseline="middle" text-anchor="middle" font-family="Avenir Next, sans-serif" font-size="${11/escala}" font-weight="800" fill="${cor==='preto'?'#fff':'#292723'}" pointer-events="none">${rotulo}</text>`:''}</g>`;
  }).join('');
  $('og-build-grid').innerHTML=`<svg viewBox="0 0 ${g.colunas} ${g.linhas}" aria-label="Grade de ${g.colunas} por ${g.linhas} módulos">${cells.join('')}${caixas}</svg>`;
  $('og-build-grid').style.aspectRatio=`${g.colunas}/${g.linhas}`;
  const livre=espacoLivre(caixasMontadas,g,linha,dados);
  $('og-build-count').textContent=`${caixasMontadas.length} ${caixasMontadas.length===1?'caixa usada':'caixas usadas'} · ${livre} de ${g.colunas*g.linhas} módulos livres`;
  const contagem={}; for(const c of caixasMontadas) contagem[c.tipo]=(contagem[c.tipo]??0)+1;
  $('og-build-parts').textContent=Object.entries(contagem).map(([tipo,n])=>`${n}× ${nomes[tipo]}`).join(' · ') || 'Nenhuma caixa ainda.';
  $('og-build-use').disabled=caixasMontadas.length===0;
}

function abrirMontagem(vazio=false) {
  if (!g) return;
  montando=true; caixasMontadas=vazio?[]:(escolhida?.caixas.map(c=>({...c}))??[]);
  tipoAtivo=null; giroAtivo=0; indiceAtivo=null; avisarMontagem();
  $('monte-kit').hidden=false; renderMontagem(); $('monte-kit').scrollIntoView({behavior:'smooth',block:'start'});
}

function tentarMontagem(operacao) {
  try {caixasMontadas=operacao(); indiceAtivo=null; avisarMontagem();renderMontagem();}
  catch(error) {avisarMontagem(error.message);}
}

function posicaoSvg(event) {
  const svg=$('og-build-grid').querySelector('svg');
  const pt=svg.createSVGPoint();pt.x=event.clientX;pt.y=event.clientY;
  const local=pt.matrixTransform(svg.getScreenCTM().inverse());
  return {coluna:Math.floor(local.x),linha:Math.floor(local.y)};
}

$('og-custom-link').addEventListener('click',event=>{event.preventDefault();abrirMontagem();});
$('og-build-empty').addEventListener('click',()=>abrirMontagem(true));
$('og-build-close').addEventListener('click',fecharMontagem);
$('og-build-rotate-palette').addEventListener('click',()=>{giroAtivo=1-giroAtivo;renderMontagem();});
$('og-build-rotate').addEventListener('click',()=>tentarMontagem(()=>girar(caixasMontadas,indiceAtivo,g,linha,dados)));
$('og-build-remove').addEventListener('click',()=>tentarMontagem(()=>remover(caixasMontadas,indiceAtivo)));
$('og-build-grid').addEventListener('click',event=>{
  const alvo=event.target.closest('[data-index]');
  if(alvo){indiceAtivo=Number(alvo.dataset.index);tipoAtivo=null;avisarMontagem();renderMontagem();return;}
  if(!tipoAtivo)return;
  const {coluna,linha:y}=posicaoSvg(event);
  tentarMontagem(()=>colocar(caixasMontadas,{tipo:tipoAtivo,coluna,linha:y,giro:giroAtivo},g,linha,dados));
});
$('og-build-grid').addEventListener('dragover',event=>event.preventDefault());
$('og-build-grid').addEventListener('drop',event=>{
  event.preventDefault();
  const tipo=event.dataTransfer.getData('text/plain');
  if(!dados.linhas[linha].pecas[tipo])return;
  const {coluna,linha:y}=posicaoSvg(event);
  tentarMontagem(()=>colocar(caixasMontadas,{tipo,coluna,linha:y,giro:giroAtivo},g,linha,dados));
});
$('og-build-use').addEventListener('click',()=>{
  escolhida={id:'manual',manual:true,caixas:caixasMontadas.map(c=>({...c})),contagem:{}};
  for(const c of escolhida.caixas) escolhida.contagem[c.tipo]=(escolhida.contagem[c.tipo]??0)+1;
  fecharMontagem();renderCartoes();detalhe();$('og-detail').scrollIntoView({behavior:'smooth',block:'start'});
});

for (const id of ['og-linha','og-cor']) $(id).addEventListener('change',recalcular);
for (const id of ['og-altura-gaveta','og-largura','og-profundidade']) $(id).addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(recalcular,300);});
$('og-more').addEventListener('click',()=>{exibidas.push(...proximaPagina(lista,exibidas.map(k=>k.id)));renderCartoes();});
$('og-confirmed').addEventListener('change',atualizarEnvio);
$('og-send').addEventListener('click',event=>{if ($('og-send').getAttribute('aria-disabled')==='true') event.preventDefault();});
$('og-3d-toggle').addEventListener('click',mostrar3d);
recalcular();
try {
  const manifest=await fetch('/assets/vendor/manifest.json').then(r=>r.json());
  if (manifest.three) $('og-3d-toggle').hidden=false;
} catch { /* A prévia 2D continua disponível. */ }
