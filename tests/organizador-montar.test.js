import test from 'node:test';
import assert from 'node:assert/strict';
import dados from '../assets/organizador/dados.json' with {type:'json'};
import {colocar, girar, remover, validar, espacoLivre} from '../assets/js/organizador-montar.js';

const grade = {colunas:9, linhas:8};
test('coloca A4 e calcula espaço livre por módulos', () => {
  const caixas = colocar([], {tipo:'a4',coluna:0,linha:0,giro:0}, grade, 'encaixe', dados);
  assert.deepEqual(caixas, [{tipo:'a4',coluna:0,linha:0,giro:0}]);
  assert.equal(espacoLivre(caixas, grade, 'encaixe', dados), 24);
  assert.deepEqual(validar(caixas, grade, 'encaixe', dados), {});
  const lisa=colocar([], {tipo:'a4',coluna:0,linha:0,giro:0}, {colunas:8,linhas:6}, 'lisa', dados);
  assert.equal(espacoLivre(lisa,{colunas:8,linhas:6},'lisa',dados),0);
  assert.throws(()=>colocar([], {tipo:'a4',coluna:0,linha:0,giro:0}, {colunas:6,linhas:8}, 'lisa', dados));
});
test('recusa sobreposição, fora da grade e peça de outra linha sem alterar origem', () => {
  const origem = [{tipo:'a5',coluna:0,linha:0,giro:0}];
  for (const nova of [
    {tipo:'a7',coluna:3,linha:2,giro:0},
    {tipo:'a4',coluna:4,linha:0,giro:0},
    {tipo:'a8-dupla',coluna:6,linha:0,giro:0},
  ]) assert.throws(() => colocar(origem,nova,grade,'encaixe',dados));
  assert.deepEqual(origem,[{tipo:'a5',coluna:0,linha:0,giro:0}]);
  assert.ok(Object.keys(validar([...origem,origem[0]],grade,'encaixe',dados)).length);
});
test('giro usa a posição atual e remoção libera os módulos', () => {
  const caixas = colocar([], {tipo:'a8',coluna:0,linha:0,giro:0}, grade, 'lisa', dados);
  const giradas = girar(caixas,0,grade,'lisa',dados);
  assert.equal(giradas[0].giro,1);
  assert.equal(espacoLivre(giradas,grade,'lisa',dados),69);
  assert.deepEqual(remover(giradas,0),[]);
  assert.equal(espacoLivre([],grade,'lisa',dados),72);
  assert.throws(() => girar([{tipo:'a5',coluna:0,linha:3,giro:0}],0,grade,'lisa',dados));
});
