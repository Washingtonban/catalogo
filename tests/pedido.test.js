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
  const movido={...pedido,o:{nome:[-0.5,2],relogio:[220,-220]}};
  assert.deepEqual(decodificarPedido(codificarPedido(movido)),movido);
  assert.deepEqual(decodificarPedido(antigo),pedido);
});
test('rejeita deslocamentos fora do contrato',()=>{
  for(const o of [{}, {nome:[0,0]}, {desconhecido:[1,1]}, {nome:[0.1,0]}, {nome:[220.5,0]}, {nome:[NaN,0]}, {nome:[1]}, {nome:'1,2'}, null, []]) {
    assert.ok(validarPedido({...pedido,o}).o,JSON.stringify(o));
    assert.throws(()=>codificarPedido({...pedido,o}));
  }
});
test('mensagem e URL incluem todos os dados',()=>{const msg=mensagemPedido(pedido);for(const part of ['Maria','22-10-2025','11:55','3,108 kg','48,5 cm','azul-gelo','branco','azul-marinho','*Código do pedido* (não apague):\nLN1-']) assert.ok(msg.includes(part),part);assert.equal(new URL(urlWhatsApp(pedido)).host,'wa.me');assert.equal(new URL(urlWhatsApp(pedido)).pathname,'/5541991395612')});
test('plaquinhas opcionais e extras fazem ida e volta sem alterar o código antigo',()=>{
  const antigo=codificarPedido(pedido);
  const novo={...pedido,s:['relogio','regua'],x:[{t:'carrinho vermelho'},{t:'trem (azul) 2'}],o:{'extra-1':[220,-0.5],'extra-2':[-220,1]}};
  assert.deepEqual(validarPedido(novo),{});
  assert.deepEqual(decodificarPedido(codificarPedido(novo)),novo);
  assert.equal(codificarPedido(pedido),antigo);
  const msg=mensagemPedido(novo);
  assert.ok(msg.includes('🏷️ *Plaquinhas*\n• Data, Peso'));
  assert.ok(msg.includes('• Plaquinha extra 1: carrinho vermelho'));
  assert.ok(msg.includes('📎 Vou enviar nesta conversa uma imagem de referência para cada plaquinha extra.'));
});
test('rejeita s e x inválidos e deslocamentos de peças ausentes',()=>{
  for(const s of [[],['regua','relogio'],['regua','regua'],['nome'],null]) assert.ok(validarPedido({...pedido,s}).s);
  for(const x of [[],[{t:''}],[{t:'a'.repeat(41)}],[{t:'coração ❤️'}],[{t:'a',foo:1}],null]) assert.ok(validarPedido({...pedido,x}).x);
  assert.ok(validarPedido({...pedido,s:['relogio'],o:{relogio:[1,0]}}).o);
  assert.ok(validarPedido({...pedido,o:{'extra-1':[1,0]}}).o);
  assert.ok(validarPedido({...pedido,x:[{t:'trem'}],o:{'extra-2':[1,0]}}).o);
});

test('mensagem lista avisos de posição antes do código', () => {
  const msg = mensagemPedido(pedido, [], ['Relógio: pouca área sobre a letra']);
  assert.ok(msg.includes('⚠️ *Avisos de posição*\n• Relógio: pouca área sobre a letra\n\n*Código do pedido*'));
  assert.ok(!mensagemPedido(pedido).includes('Avisos'));
});
