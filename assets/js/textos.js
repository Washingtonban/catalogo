export function valorTexto(desc, pedido) {
  const [ano, mes, dia] = pedido.d.split('-');
  const valores = {
    data: { dia_mes: `${dia}/${mes}`, ano, completa: `${dia}/${mes}/${ano}` },
    hora: { completa: pedido.h },
    peso: {
      completo: `${(pedido.g / 1000).toLocaleString('pt-BR', {
        minimumFractionDigits: 3, maximumFractionDigits: 3,
      })} kg`,
    },
    altura: { completa: `${pedido.a} cm` },
  };
  return valores[desc.campo]?.[desc.parte] ?? '';
}

export function giroLegivel(giroItem, giroTexto) {
  const total = (((giroItem + giroTexto) % 360) + 540) % 360 - 180;
  const normalizado = total === -180 ? 180 : total;
  return Math.abs(normalizado) > 90 ? giroTexto + 180 : giroTexto;
}
