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
