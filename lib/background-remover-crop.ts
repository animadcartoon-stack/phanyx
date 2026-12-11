type Dimensoes = { largura: number; altura: number };
export type Corte = Dimensoes & { x: number; y: number };

function limitar(valor: number, min: number, max: number) {
  return Math.min(max, Math.max(min, valor));
}

export function corteInicial(caixa: Dimensoes): Corte {
  return {
    x: caixa.largura / 10,
    y: caixa.altura / 10,
    largura: caixa.largura * 0.8,
    altura: caixa.altura * 0.8,
  };
}

export function limitarCorte(corte: Corte, caixa: Dimensoes): Corte {
  const largura = limitar(corte.largura, Math.min(24, Math.max(1, caixa.largura / 4)), caixa.largura);
  const altura = limitar(corte.altura, Math.min(24, Math.max(1, caixa.altura / 4)), caixa.altura);
  return {
    x: limitar(corte.x, 0, caixa.largura - largura),
    y: limitar(corte.y, 0, caixa.altura - altura),
    largura,
    altura,
  };
}

export function corteParaPixels(corte: Corte, caixa: Dimensoes, original: Dimensoes): Corte {
  const seguro = limitarCorte(corte, caixa);
  const escalaX = original.largura / caixa.largura;
  const escalaY = original.altura / caixa.altura;
  const x = limitar(Math.round(seguro.x * escalaX), 0, original.largura - 1);
  const y = limitar(Math.round(seguro.y * escalaY), 0, original.altura - 1);
  const fimX = limitar(Math.round((seguro.x + seguro.largura) * escalaX), x + 1, original.largura);
  const fimY = limitar(Math.round((seguro.y + seguro.altura) * escalaY), y + 1, original.altura);
  return { x, y, largura: fimX - x, altura: fimY - y };
}
