import test from 'node:test';
import assert from 'node:assert/strict';
import { ajustarDeslocamento, avisosPosicao, validarPosicao } from '../assets/js/arraste.js';
import { readFileSync } from 'node:fs';
const fixture = JSON.parse(readFileSync(new URL('./layout-extras.fixture.json', import.meta.url)));

const quad = (x1,y1,x2,y2) => ({exterior:[[x1,y1],[x2,y1],[x2,y2],[x1,y2]],furos:[]});
const letra=[quad(0,0,20,20)];
const bases={relogio:[quad(2,2,4,4)],regua:[quad(10,2,12,4)]};
const nome=[quad(7,10,13,12)];
const validar=(chave,alteracoes={})=>{
  const {nome:novoNome,...novasBases}=alteracoes;
  return validarPosicao(chave,letra,{...bases,...novasBases},novoNome??nome);
};

test('arredonda a 0,5 mm e limita deslocamentos a 220 mm',()=>{
  assert.deepEqual(ajustarDeslocamento([0.26,-100]),[0.5,-100]);
  assert.deepEqual(ajustarDeslocamento([80.4,-0.24]),[80.5,0]);
  assert.deepEqual(ajustarDeslocamento([221,-221]),[220,-220]);
});
test('plaquinha precisa ter 35% da base sobre a letra',()=>{
  assert.equal(validar('relogio',{relogio:[quad(19,2,21,4)]}),null);
  assert.equal(validar('relogio',{relogio:[quad(19.2,2,21.2,4)]}),null);
  assert.equal(validar('relogio',{relogio:[quad(19.4,2,21.4,4)]})?.regra,'area-plaquinha');
  assert.equal(validar('relogio',{relogio:[quad(19.5,2,21.5,4)]})?.regra,'area-plaquinha');
});
test('nome precisa ter 60% sobre a letra',()=>{
  assert.equal(validar('nome',{nome:[quad(19,10,21,12)]})?.regra,'area-nome');
  assert.equal(validar('nome',{nome:[quad(18.5,10,20.5,12)]}),null);
});
test('bases das plaquinhas guardam 1,5 mm',()=>{
  assert.equal(validar('relogio',{relogio:[quad(7,2,8.6,4)]})?.regra,'distancia-plaquinhas:regua');
  assert.equal(validar('relogio',{relogio:[quad(6,2,8,4)]}),null);
});
test('plaquinha guarda 1,5 mm do contorno do nome com folga de 0,2 mm',()=>{
  assert.equal(validar('relogio',{relogio:[quad(7,7.5,9,8.4)]})?.regra,'distancia-nome');
  assert.equal(validar('relogio',{relogio:[quad(7,7.2,9,8.2)]}),null);
});

test('avisos são listados por peça sem invalidar a posição',()=>{
  const avisos=avisosPosicao(letra,{relogio:[quad(30,2,32,4)],regua:[quad(31,2,33,4)]},nome);
  assert.ok(avisos.some(a=>a.peca==='relogio' && a.regra==='area-plaquinha'));
  assert.ok(avisos.some(a=>a.peca==='regua' && a.regra==='area-plaquinha'));
  assert.ok(avisos.some(a=>a.peca==='relogio' && a.regra==='distancia-plaquinhas:regua'));
  assert.ok(avisos.some(a=>a.peca==='regua' && a.regra==='distancia-plaquinhas:relogio'));
});
test('extras usam as mesmas regras e peças removidas não geram avisos',()=>{
  const base = fixture.extras.base;
  const mover = (x,y) => base.map(poly => ({...poly,exterior:poly.exterior.map(([a,b])=>[a+x,b+y])}));
  const contorno = fixture.letras.S.contorno;
  const afastado = avisosPosicao(contorno,{'extra-1':mover(30,3)},nome);
  assert.ok(afastado.some(a=>a.peca==='extra-1' && a.regra==='area-plaquinha'));
  const somentePresentes = avisosPosicao(contorno,{'extra-1':mover(3,3)},nome);
  assert.ok(!somentePresentes.some(a=>a.peca==='relogio' || a.peca==='extra-2'));
  const proximos = avisosPosicao(contorno,{'extra-1':mover(3,3),'extra-2':mover(4,3)},nome);
  assert.ok(proximos.some(a=>a.peca==='extra-1' && a.regra==='distancia-plaquinhas:extra-2'));
  assert.equal(fixture.letras.I.itens['extra-2'],undefined);
});
