export function formatarData(data) {
  const [ano, mes, dia] = data.split('-');
  return `${dia}-${mes}-${ano}`;
}

export function formatarAltura(altura) {
  return `${altura.toFixed(1).replace('.', ',')} cm`;
}

export function formatarPeso(gramas) {
  return `${(gramas / 1000).toFixed(3).replace('.', ',')} kg`;
}

export function valorTexto(desc, pedido) {
  const valores = {
    data: { completa: formatarData(pedido.d) },
    hora: { completa: pedido.h },
    peso: { completa: formatarPeso(pedido.g) },
    altura: { completa: formatarAltura(pedido.a) },
  };
  return valores[desc.campo]?.[desc.parte] ?? '';
}

export function giroLegivel(giroItem, giroTexto) {
  const total = (((giroItem + giroTexto) % 360) + 540) % 360 - 180;
  const normalizado = total === -180 ? 180 : total;
  return Math.abs(normalizado) > 90 ? giroTexto + 180 : giroTexto;
}
