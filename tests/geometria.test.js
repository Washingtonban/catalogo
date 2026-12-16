import test from 'node:test';
import assert from 'node:assert/strict';
import { transformarPoligono, poligonoParaShape } from '../assets/js/geometria.js';
test('aplica escala, giro e translação também aos furos',()=>{const p={exterior:[[1,0],[0,1],[0,0]],furos:[[[.5,0],[0,.5],[0,0]]]};const t=transformarPoligono(p,{pos:[10,20],giro:90,escala:2});assert.deepEqual(t.exterior.map(v=>v.map(Math.round)),[[10,22],[8,20],[10,20]]);assert.deepEqual(t.furos[0][0].map(Math.round),[10,21])});
test('converte exterior e furos para Shape',()=>{class Path{points=[];moveTo(x,y){this.points.push([x,y])}lineTo(x,y){this.points.push([x,y])}}class Shape extends Path{holes=[]}const s=poligonoParaShape({exterior:[[0,0],[3,0],[0,3]],furos:[[[1,1],[1,2],[2,1]]]}, {Shape,Path});assert.deepEqual(s.points,[[0,0],[3,0],[0,3]]);assert.equal(s.holes.length,1);assert.equal(s.holes[0].points.length,3)});
