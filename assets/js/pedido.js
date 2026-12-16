export const PALETA_IDS = [
  'branco', 'branco-osso', 'preto', 'azul-marinho', 'azul-gelo',
  'vermelho', 'amarelo', 'laranja', 'verde-oliva', 'bege',
  'marrom', 'rosa-sakura', 'rosa-barbie',
];

export function validarPedido(pedido, letras = null) {
  const erros = {};
  if (pedido?.v !== 1 || pedido?.p !== 'letra-nascimento') {
    erros.geral = 'Versão do pedido inválida.';
  }
  if (!/^[A-Z]$/.test(pedido?.l ?? '') || (letras && !letras.includes(pedido.l))) {
    erros.l = 'Escolha uma letra disponível.';
  }

  const nome = pedido?.n ?? '';
  if (typeof nome !== 'string' || [...nome].length < 1 || [...nome].length > 14 ||
      !/^\p{L}+(?:[ -]\p{L}+)*$/u.test(nome)) {
    erros.n = 'Use de 1 a 14 letras, espaços ou hífen.';
  }

  const data = pedido?.d ?? '';
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!partes || Number(partes[1]) < 1 ||
      new Date(Date.UTC(+partes[1], +partes[2] - 1, +partes[3])).toISOString().slice(0, 10) !== data) {
    erros.d = 'Informe uma data válida.';
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(pedido?.h ?? '')) {
    erros.h = 'Informe uma hora válida.';
  }
  if (!Number.isInteger(pedido?.g) || pedido.g < 300 || pedido.g > 6000) {
    erros.g = 'Informe de 300 a 6000 g.';
  }
  if (!Number.isFinite(pedido?.a) || pedido.a < 30 || pedido.a > 65) {
    erros.a = 'Informe de 30 a 65 cm.';
  }
  for (const campo of ['letra', 'plaquinhas', 'relevos', 'nome']) {
    if (!PALETA_IDS.includes(pedido?.c?.[campo])) {
      erros[`c.${campo}`] = 'Escolha uma cor da paleta.';
    }
  }
  return erros;
}

function exigirValido(pedido, letras) {
  const erros = validarPedido(pedido, letras);
  if (Object.keys(erros).length) throw new Error(Object.values(erros).join(' '));
}

export function codificarPedido(pedido) {
  exigirValido(pedido);
  const bytes = new TextEncoder().encode(JSON.stringify(pedido));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return 'LN1-' + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodificarPedido(codigo) {
  if (!/^LN1-[A-Za-z0-9_-]+$/.test(codigo)) throw new Error('Código inválido.');
  const payload = codigo.slice(4).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(payload);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  const pedido = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  exigirValido(pedido);
  return pedido;
}

export function mensagemPedido(pedido, paleta = []) {
  exigirValido(pedido);
  const cor = id => paleta.find(item => item.id === id)?.nome ?? id;
  const [ano, mes, dia] = pedido.d.split('-');
  const peso = (pedido.g / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 3, maximumFractionDigits: 3,
  });
  return `Olá, Artlumi! Quero pedir uma letra de nascimento.

Letra: ${pedido.l}
Nome: ${pedido.n}
Data: ${dia}/${mes}/${ano}
Hora: ${pedido.h}
Peso: ${peso} kg
Altura: ${pedido.a} cm
Cor da letra: ${cor(pedido.c.letra)}
Cor das plaquinhas: ${cor(pedido.c.plaquinhas)}
Cor dos relevos: ${cor(pedido.c.relevos)}
Cor do nome: ${cor(pedido.c.nome)}

Código: ${codificarPedido(pedido)}`;
}

export function urlWhatsApp(pedido, paleta = []) {
  return `https://wa.me/5541991395612?text=${encodeURIComponent(mensagemPedido(pedido, paleta))}`;
}
