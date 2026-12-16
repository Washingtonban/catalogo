import test from 'node:test';
import assert from 'node:assert/strict';
import { classificarContornos, areaAssinada } from '../assets/js/geometria.js';

const quadrado = (x1, y1, x2, y2) => [
  [x1, y1], [x2, y1], [x2, y2], [x1, y2],
];

test('O: contorno interno vira furo independentemente da ordem e do sentido', () => {
  const [o] = classificarContornos([
    quadrado(2, 2, 8, 8),
    quadrado(0, 0, 10, 10).reverse(),
  ]);
  assert.equal(o.furos.length, 1);
  assert.ok(areaAssinada(o.exterior) < 0);
  assert.ok(areaAssinada(o.furos[0]) > 0);
});

test('i: dois contornos separados continuam sólidos', () => {
  const formas = classificarContornos([
    quadrado(0, 0, 2, 6),
    quadrado(0, 8, 2, 10),
  ]);
  assert.equal(formas.length, 2);
  assert.ok(formas.every(forma => forma.furos.length === 0));
});

test('cursiva: contornos sobrepostos não viram furos', () => {
  const formas = classificarContornos([
    quadrado(0, 0, 6, 6),
    quadrado(4, 2, 10, 8),
  ]);
  assert.equal(formas.length, 2);
  assert.ok(formas.every(forma => forma.furos.length === 0));
});
