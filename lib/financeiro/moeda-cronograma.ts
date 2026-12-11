import { decimalMonetario, unidadesMinimas } from './nucleo-multimoeda';

export class ErroMoedaCronograma extends Error {
  constructor(public readonly codigo: string, mensagem: string) { super(mensagem); }
}
// O legado sem classificação permanece nulo. A operação internacional ainda não foi homologada.
export function moedaCronograma(moeda: unknown): string | null {
  if (moeda === null) return null;
  if (moeda === 'BRL') return 'BRL';
  throw new ErroMoedaCronograma('MOEDA_NAO_HOMOLOGADA', 'Moeda do cronograma não homologada. Revise a contratação.');
}
export function conferirMoedaCronograma(moeda: unknown, outras: readonly unknown[]): string | null {
  const original = moedaCronograma(moeda);
  for (const outra of outras) {
    if (moedaCronograma(outra) !== original) throw new ErroMoedaCronograma('MOEDAS_DIVERGENTES', 'A moeda do preço ou do lançamento diverge da matrícula. Não houve alteração.');
  }
  return original;
}
// Percentual decimal exato, arredondamento half-up do valor líquido na unidade mínima.
// Puro: não libera moedas no fluxo operacional.
export function valorLiquidoMonetario(valor: string, percentual: string, moeda: string): string {
  const base = unidadesMinimas(valor, moeda);
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(percentual) || base < BigInt(0)) throw Error('DESCONTO_INVALIDO');
  const [inteiro, fracao = ''] = percentual.split('.');
  const p = BigInt(inteiro) * BigInt(100) + BigInt(fracao.padEnd(2, '0'));
  if (p > BigInt(10000)) throw Error('DESCONTO_INVALIDO');
  return decimalMonetario((base * (BigInt(10000) - p) + BigInt(5000)) / BigInt(10000), moeda);
}
export function mensalidadeLiquidaCronograma(valor: number, percentual: number, moeda: string | null): number {
  moedaCronograma(moeda);
  if (!Number.isFinite(valor) || valor <= 0 || !Number.isFinite(percentual) || percentual < 0 || percentual > 100) throw Error('VALOR_MONETARIO_INVALIDO');
  // Não modificar arredondamento histórico sem classificação.
  if (moeda === null) return Number((valor * (1 - percentual / 100)).toFixed(2));
  if (!Number.isSafeInteger(Math.round(valor * 100)) || Number(valor.toFixed(2)) !== valor || Number(percentual.toFixed(2)) !== percentual) throw Error('PRECISAO_MONETARIA_INVALIDA');
  return Number(valorLiquidoMonetario(valor.toFixed(2), percentual.toFixed(2), moeda));
}
