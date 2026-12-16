import test from 'node:test';
import assert from 'node:assert/strict';
import { valorTexto, giroLegivel } from '../assets/js/textos.js';
import fs from 'node:fs';

const layout = JSON.parse(fs.readFileSync(new URL('../assets/letra/layout.json', import.meta.url)));
const pedido = { d: '2026-03-05', h: '14:30', g: 3250, a: 49 };
const esperado = {
  'data/dia_mes': '05/03',
  'data/ano': '2026',
  'hora/completa': '14:30',
  'peso/completo': '3,250 kg',
  'altura/completa': '49 cm',
};

test('todos os campos e partes presentes no layout têm o formato do contrato', () => {
  const encontrados = Object.values(layout.plaquinhas)
    .flatMap(plaquinha => plaquinha.textos ?? [])
    .map(desc => `${desc.campo}/${desc.parte}`);
  assert.deepEqual([...new Set(encontrados)].sort(), Object.keys(esperado).sort());
  for (const desc of Object.values(layout.plaquinhas).flatMap(plaquinha => plaquinha.textos ?? [])) {
    assert.equal(valorTexto(desc, pedido), esperado[`${desc.campo}/${desc.parte}`]);
  }
});

test('giroLegivel desvira texto que ficaria de cabeça para baixo', () => {
  assert.equal(giroLegivel(0, 90), 90);
  assert.equal(giroLegivel(-90, 90), 90);
  assert.equal(giroLegivel(90, 90), 270);
  assert.equal(giroLegivel(-90, -90), 90);
  assert.equal(giroLegivel(0, 0), 0);
  assert.equal(giroLegivel(180, 0), 180);
});
