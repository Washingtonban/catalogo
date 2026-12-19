import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import dados from '../assets/organizador/dados.json' with { type:'json' };
import {alturaCaixasOrganizador,validarPedidoOrganizador,codificarPedidoOrganizador,decodificarPedidoOrganizador,mensagemOrganizador,urlWhatsAppOrganizador} from '../assets/js/organizador-pedido.js';

const pedido={v:1,p:'organizador',a:45,e:1,c:'cinza',g:[600,320],k:[['a5',0,0,0],['a7',6,0,1]]};
test('OG1 faz ida e volta e mensagem contém dados e código',()=>{
  assert.deepEqual(validarPedidoOrganizador(pedido,dados),{});
  const codigo=codificarPedidoOrganizador(pedido,dados);
  assert.match(codigo,/^OG1-[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodificarPedidoOrganizador(codigo,dados),pedido);
  const mensagem=mensagemOrganizador(pedido,dados);
  for(const trecho of ['orçamento e prazo','Com travas','4,5 cm','cinza','60 × 32 cm','A5','A7','*Código do pedido* (não apague):\nOG1-']) assert.ok(mensagem.includes(trecho),trecho);
  assert.doesNotMatch(mensagem,/R\$|preço sob consulta|\*Total:\*/);
  assert.equal(new URL(urlWhatsAppOrganizador(pedido,dados)).pathname,'/5541991395612');
});
test('rejeita sobreposição, fora da grade, tipo da outra linha e cor inválida',()=>{
  for(const p of [
    {...pedido,k:[['a5',0,0,0],['a7',0,0,0]]},
    {...pedido,k:[['a5',14,0,0]]},
    {...pedido,k:[['a8-dupla',0,0,0]]},
    {...pedido,k:[['a5',0,0,2]]},
    {...pedido,c:'azul'},
  ]) {assert.ok(Object.keys(validarPedidoOrganizador(p,dados)).length);assert.throws(()=>codificarPedidoOrganizador(p,dados));}
  for(const k of [
    [['a5',0,0,0],['a7',0,0,0]],
    [['a5',14,0,0]],
    [['a8-dupla',0,0,0]],
  ]) {
    const codigo='OG1-'+btoa(JSON.stringify({...pedido,k})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    assert.throws(()=>decodificarPedidoOrganizador(codigo,dados));
  }
});
test('lisa 7 informa preparação sem preço',()=>{
  const p={...pedido,a:70,e:0,k:[['a8-dupla',0,0,0]],m:1};
  assert.deepEqual(decodificarPedidoOrganizador(codificarPedidoOrganizador(p,dados),dados),p);
  const msg=mensagemOrganizador(p,dados);
  assert.doesNotMatch(msg,/R\$|preço sob consulta|\*Total:\*/);
  assert.ok(msg.includes('Sem travas, caixas de 7 cm em preparação. A Artlumi confirma os detalhes na conversa.'));
});
test('pedido manual com grade 30 por 30 cabe no WhatsApp',()=>{
  const k=[];for(let y=0;y<30;y++)for(let x=0;x<30;x+=3)k.push(['a8',x,y,0]);
  const p={v:1,p:'organizador',a:45,e:1,c:'preto',g:[1178,1178],k,m:1};
  assert.deepEqual(validarPedidoOrganizador(p,dados),{});
  assert.deepEqual(decodificarPedidoOrganizador(codificarPedidoOrganizador(p,dados),dados),p);
  assert.ok(urlWhatsAppOrganizador(p,dados).length<8000);
});
test('A4 exige kit montado e preserva m:1 no código',()=>{
  const manual={...pedido,m:1,k:[['a4',0,0,0]]};
  assert.deepEqual(validarPedidoOrganizador(manual,dados),{});
  assert.deepEqual(decodificarPedidoOrganizador(codificarPedidoOrganizador(manual,dados),dados),manual);
  const {m,...semOrigem}=manual;
  assert.ok(validarPedidoOrganizador(semOrigem,dados).m);
});
test('página mostra convite ao WhatsApp e omite valores',()=>{
  const pagina=readFileSync(new URL('../organizador/index.html',import.meta.url),'utf8');
  const app=readFileSync(new URL('../assets/js/organizador-app.js',import.meta.url),'utf8');
  assert.ok(pagina.includes('Escolha seu kit e envie pelo WhatsApp: respondemos com preço e prazo.'));
  assert.doesNotMatch(app,/preço sob consulta|R\$|og-card-price|og-total/);
  assert.ok(app.includes('caixas</span>'));
});
test('altura da gaveta define caixas nas duas faixas e rejeita gaveta baixa',()=>{
  assert.equal(alturaCaixasOrganizador(47),45);
  assert.equal(alturaCaixasOrganizador(71),45);
  assert.equal(alturaCaixasOrganizador(72),70);
  assert.equal(alturaCaixasOrganizador(400),70);
  assert.throws(()=>alturaCaixasOrganizador(46),/pelo menos 4,7 cm de altura livre/);
  assert.throws(()=>alturaCaixasOrganizador(401));
});
test('OG1 novo inclui altura da gaveta e exige altura das caixas compatível',()=>{
  const novo={...pedido,a:70,g:[600,320,80]};
  assert.deepEqual(validarPedidoOrganizador(novo,dados),{});
  assert.deepEqual(decodificarPedidoOrganizador(codificarPedidoOrganizador(novo,dados),dados),novo);
  const mensagem=mensagemOrganizador(novo,dados);
  for(const trecho of ['Com travas','*Altura da gaveta:* 8 cm','Caixas de 7 cm de altura']) assert.ok(mensagem.includes(trecho),trecho);
  for(const g of [[600,320,29],[600,320,401],[600,320,47,8]]) assert.ok(validarPedidoOrganizador({...novo,g},dados).g);
  assert.ok(validarPedidoOrganizador({...novo,a:45},dados).a);
});
test('código antigo com duas medidas continua aceito',()=>{
  assert.deepEqual(decodificarPedidoOrganizador(codificarPedidoOrganizador(pedido,dados),dados),pedido);
});
test('formulário tem dois grupos, dimensões e altura derivada',()=>{
  const pagina=readFileSync(new URL('../organizador/index.html',import.meta.url),'utf8');
  const app=readFileSync(new URL('../assets/js/organizador-app.js',import.meta.url),'utf8');
  for(const trecho of ['Estilo do organizador','Dimensões da gaveta','Travas','id="og-altura-gaveta"','value="8"','Caixas de 7 cm de altura']) assert.ok(pagina.includes(trecho),trecho);
  assert.doesNotMatch(pagina,/Altura das caixas|<select id="og-altura"|Com encaixe|Sem encaixe/);
  assert.ok(app.includes('alturaCaixasOrganizador'));
});
