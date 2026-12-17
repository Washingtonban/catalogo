import test from 'node:test';
import assert from 'node:assert/strict';
import { validarPedido, codificarPedido, decodificarPedido, mensagemPedido, urlWhatsApp } from '../assets/js/pedido.js';
const cores = {letra:'azul-gelo',plaquinhas:'branco',relevos:'azul-marinho',nome:'azul-marinho'};
const pedido = {v:1,p:'letra-nascimento',l:'S',n:'Maria',d:'2025-10-22',h:'11:55',g:3108,a:48.5,c:cores};
test('valida limites e data real',()=>{assert.deepEqual(validarPedido(pedido),{});assert.ok(validarPedido({...pedido,n:''}).n);assert.ok(validarPedido({...pedido,n:'A'.repeat(15)}).n);assert.ok(validarPedido({...pedido,n:'Ana 2'}).n);assert.ok(validarPedido({...pedido,d:'2026-02-30'}).d);assert.ok(validarPedido({...pedido,h:'24:00'}).h);assert.ok(validarPedido({...pedido,g:299}).g);assert.ok(validarPedido({...pedido,a:66}).a);assert.ok(validarPedido({...pedido,a:48.55}).a)});
test('código LN1 faz ida e volta sem padding',()=>{const code=codificarPedido(pedido);assert.match(code,/^LN1-[A-Za-z0-9_-]+$/);assert.ok(!code.includes('='));assert.deepEqual(decodificarPedido(code),pedido)});
test('deslocamentos opcionais preservam o código antigo e fazem ida e volta',()=>{
  const antigo=codificarPedido(pedido);
  assert.equal(codificarPedido({...pedido}),antigo);
  const movido={...pedido,o:{nome:[-0.5,2],relogio:[80,-80]}};
  assert.deepEqual(decodificarPedido(codificarPedido(movido)),movido);
  assert.deepEqual(decodificarPedido(antigo),pedido);
});
test('rejeita deslocamentos fora do contrato',()=>{
  for(const o of [{}, {nome:[0,0]}, {desconhecido:[1,1]}, {nome:[0.1,0]}, {nome:[80.5,0]}, {nome:[NaN,0]}, {nome:[1]}, {nome:'1,2'}, null, []]) {
    assert.ok(validarPedido({...pedido,o}).o,JSON.stringify(o));
    assert.throws(()=>codificarPedido({...pedido,o}));
  }
});
test('mensagem e URL incluem todos os dados',()=>{const msg=mensagemPedido(pedido);for(const part of ['Maria','22-10-2025','11:55','3,108 kg','48,5 cm','azul-gelo','branco','azul-marinho','Código: LN1-']) assert.ok(msg.includes(part),part);assert.equal(new URL(urlWhatsApp(pedido)).host,'wa.me');assert.equal(new URL(urlWhatsApp(pedido)).pathname,'/5541991395612')});
