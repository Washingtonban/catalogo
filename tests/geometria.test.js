import test from 'node:test';
import assert from 'node:assert/strict';
import { transformarPoligono, poligonoParaShape, deslocamentoNomeApoio } from '../assets/js/geometria.js';
test('aplica escala, giro e translação também aos furos',()=>{const p={exterior:[[1,0],[0,1],[0,0]],furos:[[[.5,0],[0,.5],[0,0]]]};const t=transformarPoligono(p,{pos:[10,20],giro:90,escala:2});assert.deepEqual(t.exterior.map(v=>v.map(Math.round)),[[10,22],[8,20],[10,20]]);assert.deepEqual(t.furos[0][0].map(Math.round),[10,21])});
test('converte exterior e furos para Shape',()=>{class Path{points=[];moveTo(x,y){this.points.push([x,y])}lineTo(x,y){this.points.push([x,y])}}class Shape extends Path{holes=[]}const s=poligonoParaShape({exterior:[[0,0],[3,0],[0,3]],furos:[[[1,1],[1,2],[2,1]]]}, {Shape,Path});assert.deepEqual(s.points,[[0,0],[3,0],[0,3]]);assert.equal(s.holes.length,1);assert.equal(s.holes[0].points.length,3)});
test('apoio encosta o ponto mais baixo do contorno girado na mesa', () => {
  const contorno = [
    { exterior: [[10, 12], [20, 10], [20, -4], [10, 8]], furos: [] },
    { exterior: [[30, 5], [35, 9], [35, 12]], furos: [] },
  ];
  assert.equal(deslocamentoNomeApoio(contorno), 4);
  assert.equal(Math.min(...contorno.flatMap(p => p.exterior.map(([, y]) => y + deslocamentoNomeApoio(contorno)))), 0);
});
test('apoio usa a fixture e soma o arraste somente depois de encostar', async () => {
  const { default: layout } = await import('./layout-apoio.fixture.json', { with: { type: 'json' } });
  const nome = layout.letras.T.itens.nome;
  const contorno = [transformarPoligono(layout.nome_contorno, { pos: [nome.centro[0], 0], giro: nome.giro })];
  const dy = deslocamentoNomeApoio(contorno);
  assert.equal(nome.apoio, true);
  assert.equal(dy, 3);
  assert.equal(Math.min(...contorno[0].exterior.map(([, y]) => y + dy)), 0);
  assert.equal(Math.min(...contorno[0].exterior.map(([, y]) => y + dy + 2.5)), 2.5);
  assert.equal(nome.centro[1], 80);
});
