export function transformarPoligono(poligono, {pos=[0,0],giro=0,escala=1}={}) {
  const a=giro*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
  const ponto=([x,y])=>[+(pos[0]+escala*(x*c-y*s)).toFixed(8),+(pos[1]+escala*(x*s+y*c)).toFixed(8)];
  return {exterior:poligono.exterior.map(ponto),furos:(poligono.furos??[]).map(f=>f.map(ponto))};
}
export function poligonoParaShape(poligono, THREE) {
  const caminho=(points, path)=>{points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));return path};
  const shape=caminho(poligono.exterior,new THREE.Shape());
  for(const furo of poligono.furos??[]) shape.holes.push(caminho(furo,new THREE.Path()));
  return shape;
}
