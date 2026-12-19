// Operações imutáveis da grade. Posições e dimensões são módulos inteiros.
export function validar(caixas, grade, linha, dados) {
  const erros = {};
  const pecas = dados?.linhas?.[linha]?.pecas;
  if (!pecas || !Number.isInteger(grade?.colunas) || !Number.isInteger(grade?.linhas) || grade.colunas < 1 || grade.linhas < 1 || !Array.isArray(caixas)) return {grade:'Grade inválida.'};
  const ocupadas = new Set();
  for (const caixa of caixas) {
    const p = pecas[caixa?.tipo];
    const {coluna:x,linha:y,giro} = caixa ?? {};
    if (!p || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || (giro !== 0 && giro !== 1)) return {caixas:'Caixa inválida.'};
    const [w,h] = giro ? [p[1],p[0]] : p;
    if (x+w > grade.colunas || y+h > grade.linhas) return {caixas:'A caixa não cabe nessa posição.'};
    for (let yy=y; yy<y+h; yy++) for (let xx=x; xx<x+w; xx++) {
      const pos = yy*grade.colunas+xx;
      if (ocupadas.has(pos)) return {caixas:'Essa posição já está ocupada.'};
      ocupadas.add(pos);
    }
  }
  return erros;
}

function exigir(caixas, grade, linha, dados) {
  const erros=validar(caixas,grade,linha,dados);
  if (Object.keys(erros).length) throw new Error(Object.values(erros)[0]);
  return caixas;
}

export function colocar(caixas, caixa, grade, linha, dados) {
  return exigir([...caixas,{...caixa}],grade,linha,dados);
}

export function girar(caixas, indice, grade, linha, dados) {
  if (!Number.isInteger(indice) || indice<0 || indice>=caixas.length) throw new Error('Caixa não encontrada.');
  return exigir(caixas.map((c,i)=>i===indice?{...c,giro:1-c.giro}:c),grade,linha,dados);
}

export function remover(caixas, indice) {
  if (!Number.isInteger(indice) || indice<0 || indice>=caixas.length) throw new Error('Caixa não encontrada.');
  return caixas.filter((_,i)=>i!==indice);
}

export function espacoLivre(caixas, grade, linha, dados) {
  exigir(caixas,grade,linha,dados);
  return grade.colunas*grade.linhas-caixas.reduce((total,c)=>{
    const [w,h]=dados.linhas[linha].pecas[c.tipo];
    return total+w*h;
  },0);
}
