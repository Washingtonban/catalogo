import test from 'node:test';
import assert from 'node:assert/strict';
import dados from '../assets/organizador/dados.json' with { type: 'json' };
import { grade, gerarCombinacoes, precoKit, ordenar, primeiraPagina, proximaPagina, sobra } from '../assets/js/organizador.js';

const encaixe = grade({largura:60, profundidade:32}, 'encaixe', dados);
test('grade e sobra seguem módulo e folga', () => {
  assert.equal(encaixe.colunas, 15);
  assert.equal(encaixe.linhas, 8);
  assert.deepEqual(sobra({largura:60, profundidade:32}, encaixe, 'encaixe', dados), {largura:1.165, profundidade:0.64});
});
test('combinações são determinísticas, válidas, equilibradas e de área máxima', () => {
  const lista = gerarCombinacoes(encaixe, 'encaixe', 45, dados);
  assert.equal(lista.length, 12);
  assert.deepEqual(lista[0].contagem, {a6:1,a7:8,a8:20});
  assert.equal(precoKit(lista[0],'encaixe',45,dados),786.1);
  assert.deepEqual(lista.at(-1).contagem, {a5:4,a6:1,a7:2});
  assert.equal(precoKit(lista.at(-1),'encaixe',45,dados),298.3);
  assert.equal(lista[0].areaCoberta, 120);
  assert.ok(!primeiraPagina(lista).includes(lista.at(-1)));
  assert.deepEqual(gerarCombinacoes(encaixe, 'encaixe', 45, dados), lista);
  assert.equal(new Set(lista.map(k => JSON.stringify(k.contagem))).size, lista.length);
  assert.ok(lista.every(k => k.areaCoberta === lista[0].areaCoberta));
  for (const kit of lista) {
    assert.ok(!kit.caixas.some(c => c.tipo === 'a4'));
    assert.ok(Object.values(kit.contagem).filter(Boolean).length >= 3);
    assert.ok((kit.contagem.a8 ?? 0) * 3 <= kit.areaCoberta / 2);
    const ocupadas = new Set();
    for (const caixa of kit.caixas) {
      const p = dados.linhas.encaixe.pecas[caixa.tipo];
      const [w,h] = caixa.giro ? [p[1],p[0]] : p;
      assert.ok(caixa.coluna >= 0 && caixa.linha >= 0 && caixa.coluna+w <= 15 && caixa.linha+h <= 8);
      for (let y=caixa.linha;y<caixa.linha+h;y++) for(let x=caixa.coluna;x<caixa.coluna+w;x++) {
        const id = `${x},${y}`; assert.ok(!ocupadas.has(id)); ocupadas.add(id);
      }
    }
    assert.equal(ocupadas.size, kit.areaCoberta);
  }
});
test('preços, ordenação e páginas', () => {
  const kit = {caixas:[{tipo:'a5'},{tipo:'a8'},{tipo:'a8'}]};
  assert.equal(precoKit(kit,'encaixe',45,dados),102.7);
  assert.equal(precoKit(kit,'lisa',70,dados),null);
  const lisa = gerarCombinacoes(grade({largura:60,profundidade:32},'lisa',dados),'lisa',70,dados);
  assert.ok(lisa.length);
  assert.ok(lisa.every(k => k.preco === null));
  assert.deepEqual(ordenar(lisa,'lisa',70,dados),lisa);
  for(let n=1;n<=12;n++) {
    const lista=Array.from({length:n},(_,i)=>({id:String(i)}));
    const primeira=primeiraPagina(lista);
    assert.equal(primeira.length,Math.min(n,3));
    if(n>=4) assert.ok(!primeira.some(x=>x.id===String(n-1)));
    const vistas=new Set(primeira.map(x=>x.id));
    while(vistas.size<n) {
      const pagina=proximaPagina(lista,[...vistas]);
      assert.ok(pagina.length>0 && pagina.length<=3);
      for(const x of pagina) {assert.ok(!vistas.has(x.id));vistas.add(x.id);}
    }
  }
});
test('grade 30 por 30 termina em menos de 200 ms nas duas linhas', () => {
  for (const linha of ['encaixe','lisa']) {
    const inicio=performance.now();
    const lista=gerarCombinacoes({colunas:30,linhas:30},linha,45,dados);
    assert.ok(lista.length);
    assert.ok(performance.now()-inicio<200,`${linha}: ${performance.now()-inicio} ms`);
  }
});
