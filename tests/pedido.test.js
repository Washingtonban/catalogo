import test from 'node:test';
import assert from 'node:assert/strict';
import { validarPedido, codificarPedido, decodificarPedido, mensagemPedido, urlWhatsApp } from '../assets/js/pedido.js';
const cores = {letra:'azul-gelo',plaquinhas:'branco',relevos:'azul-marinho',nome:'azul-marinho'};
const pedido = {v:1,p:'letra-nascimento',l:'S',n:'Maria',d:'2026-03-05',h:'14:30',g:3250,a:49,c:cores};
test('valida limites e data real',()=>{assert.deepEqual(validarPedido(pedido),{});assert.ok(validarPedido({...pedido,n:''}).n);assert.ok(validarPedido({...pedido,n:'A'.repeat(15)}).n);assert.ok(validarPedido({...pedido,n:'Ana 2'}).n);assert.ok(validarPedido({...pedido,d:'2026-02-30'}).d);assert.ok(validarPedido({...pedido,h:'24:00'}).h);assert.ok(validarPedido({...pedido,g:299}).g);assert.ok(validarPedido({...pedido,a:66}).a)});
test('código LN1 faz ida e volta sem padding',()=>{const code=codificarPedido(pedido);assert.match(code,/^LN1-[A-Za-z0-9_-]+$/);assert.ok(!code.includes('='));assert.deepEqual(decodificarPedido(code),pedido)});
test('mensagem e URL incluem todos os dados',()=>{const msg=mensagemPedido(pedido);for(const part of ['Maria','05/03/2026','14:30','3,250 kg','49 cm','azul-gelo','branco','azul-marinho','Código: LN1-']) assert.ok(msg.includes(part),part);assert.equal(new URL(urlWhatsApp(pedido)).host,'wa.me');assert.equal(new URL(urlWhatsApp(pedido)).pathname,'/5541991395612')});
