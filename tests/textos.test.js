import test from 'node:test';
import assert from 'node:assert/strict';
import { valorTexto, giroLegivel } from '../assets/js/textos.js';
import fs from 'node:fs';

const layout = JSON.parse(fs.readFileSync(new URL('../assets/letra/layout.json', import.meta.url)));
const pedido = { d: '2025-10-22', h: '11:55', g: 3108, a: 48.5 };
const esperado = {
  'data/completa': '22-10-2025',
  'hora/completa': '11:55',
  'peso/completa': '3,108 kg',
  'altura/completa': '48,5 cm',
};

test('todos os campos e partes presentes no layout têm o formato do contrato', () => {
  assert.deepEqual(Object.keys(layout.plaquinhas).sort(),
    ['relogio', 'nuvem-data', 'regua', 'cartao-peso-x'].sort());
  const encontrados = Object.values(layout.plaquinhas)
    .flatMap(plaquinha => plaquinha.textos ?? [])
    .map(desc => `${desc.campo}/${desc.parte}`);
  assert.deepEqual([...new Set(encontrados)].sort(), Object.keys(esperado).sort());
  for (const desc of Object.values(layout.plaquinhas).flatMap(plaquinha => plaquinha.textos ?? [])) {
    assert.equal(valorTexto(desc, pedido), esperado[`${desc.campo}/${desc.parte}`]);
  }
});

test('altura inteira mantém uma casa decimal e peso mantém três', () => {
  assert.equal(valorTexto({ campo: 'altura', parte: 'completa' }, { ...pedido, a: 49 }), '49,0 cm');
  assert.equal(valorTexto({ campo: 'peso', parte: 'completa' }, { ...pedido, g: 3000 }), '3,000 kg');
});

test('giroLegivel desvira texto que ficaria de cabeça para baixo', () => {
  assert.equal(giroLegivel(0, 90), 90);
  assert.equal(giroLegivel(-90, 90), 90);
  assert.equal(giroLegivel(90, 90), 270);
  assert.equal(giroLegivel(-90, -90), 90);
  assert.equal(giroLegivel(0, 0), 0);
  assert.equal(giroLegivel(180, 0), 180);
});
