export const propriedadesParagrafo = {
  recuoEsquerdo: 'margin-left', recuoDireito: 'margin-right',
  primeiraLinha: 'text-indent', antes: 'margin-top', depois: 'margin-bottom',
} as const;
export type PropriedadeParagrafo = keyof typeof propriedadesParagrafo;
export function medidaParagrafo(valor: string, unidade: 'cm' | 'pt'): string | null {
  const texto = valor.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,3})?$/.test(texto)) return null;
  const n = Number(texto);
  if (!Number.isFinite(n) || n < 0 || n > (unidade === 'cm' ? 5 : 72)) return null;
  return String(Math.round(n * (unidade === 'cm' ? 72 / 2.54 : 1) * 100) / 100) + 'pt';
}

// A primeira linha usa deslocamento relativo ao recuo esquerdo (pode ser negativo).
export function medidaPrimeiraLinha(valor: string): string | null {
  const texto=valor.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d{1,3})?$/.test(texto)) return null;
  const n=Number(texto);
  if (!Number.isFinite(n)||Math.abs(n)>5) return null;
  return String(Math.round(n*72/2.54*100)/100)+'pt';
}

// Mesma representação utilizada pelo TipTap e pelo HTML persistido do termo.
export function estiloAtributoParagrafo(chave:PropriedadeParagrafo,valor:unknown):{style?:string}{
 const formato=chave==='primeiraLinha'?/^-?\d+(?:\.\d+)?(?:pt|px|cm|em|rem|%)$/:/^\d+(?:\.\d+)?(?:pt|px|cm|em|rem|%)$/;
 return typeof valor==='string'&&formato.test(valor)?{style:propriedadesParagrafo[chave]+': '+valor}:{};
}
