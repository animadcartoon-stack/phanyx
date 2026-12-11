import { decimalMonetario, unidadesMinimas, conferirMoeda, dividirParcelas } from './nucleo-multimoeda';
import { moedaCronograma, ErroMoedaCronograma } from './moeda-cronograma';
export { ErroMoedaCronograma };

// Calculos puros em unidades minimas. Nao habilitam operacoes internacionais.
function naoNegativo(valor: string, moeda: string): bigint {
  const n = unidadesMinimas(valor, moeda);
  if (n < BigInt(0)) throw Error('VALOR_NEGATIVO');
  return n;
}
export function encargoPercentualMoeda(valor: string, percentual: string, moeda: string): string {
  const base = naoNegativo(valor, moeda);
  if (!/^\d{1,6}(?:\.\d{1,6})?$/.test(percentual)) throw Error('PERCENTUAL_INVALIDO');
  const [i, f = ''] = percentual.split('.');
  const taxa = BigInt(i + f.padEnd(6, '0'));
  const divisor = BigInt(100000000);
  return decimalMonetario((base * taxa + divisor / BigInt(2)) / divisor, moeda);
}
export function calcularSaldoMoeda(moeda: string, original: string, desconto: string, juros: string, multa: string,
    pagamentos: readonly {moeda: string; valor: string}[]) {
  const final = naoNegativo(original, moeda) - naoNegativo(desconto, moeda) + naoNegativo(juros, moeda) + naoNegativo(multa, moeda);
  if (final < BigInt(0)) throw Error('DESCONTO_EXCEDE_TOTAL');
  let pago = BigInt(0);
  for (const p of pagamentos) { conferirMoeda(moeda, p.moeda); pago += naoNegativo(p.valor, moeda); }
  return { valorFinal: decimalMonetario(final, moeda), totalPago: decimalMonetario(pago, moeda), saldo: decimalMonetario(final - pago, moeda) };
}
export function parcelarSaldoMoeda(moeda: string, dividas: readonly {moeda: string; valor: string}[], quantidade: number): string[] {
  if (!dividas.length) throw Error('DIVIDAS_AUSENTES');
  let total = BigInt(0);
  for (const d of dividas) { conferirMoeda(moeda, d.moeda); total += naoNegativo(d.valor, moeda); }
  return dividirParcelas(decimalMonetario(total, moeda), moeda, quantidade);
}
// Adaptadores do fluxo atual: somente BRL explicito ou legado sem classificacao.
export function moedaBaixaManual(moeda: unknown, historico: readonly {moeda?: string | null}[]): string | null {
  const atual = moedaCronograma(moeda);
  for (const p of historico) {
    // Um pagamento historico sem classificacao permanece sem classificacao.
    if (p.moeda != null && moedaCronograma(p.moeda) !== atual)
      throw new ErroMoedaCronograma('MOEDAS_DIVERGENTES', 'O historico possui moeda divergente da cobranca. Confira o Financeiro.');
  }
  return atual;
}
export function decimalBRL(valor: number): string {
  if (!Number.isFinite(valor) || valor < 0 || !Number.isSafeInteger(Math.round(valor * 100)) || Number(valor.toFixed(2)) !== valor)
    throw new ErroMoedaCronograma('PRECISAO_MONETARIA_INVALIDA', 'Informe valores em reais com no maximo duas casas decimais.');
  return valor.toFixed(2);
}
function numeroSeguroBRL(texto: string): number {
  const n = Number(texto);
  if (!Number.isSafeInteger(Math.round(n * 100)) || n.toFixed(2) !== texto)
    throw new ErroMoedaCronograma('VALOR_MONETARIO_INVALIDO', 'Valor excede a precisao do financeiro atual.');
  return n;
}
export function encargoBRL(valor: number, percentual: number): number {
  try { return numeroSeguroBRL(encargoPercentualMoeda(decimalBRL(valor), String(percentual), 'BRL')); }
  catch (e) { if (e instanceof ErroMoedaCronograma) throw e; throw new ErroMoedaCronograma('PERCENTUAL_INVALIDO', 'Confira o percentual de juros ou multa.'); }
}
export function totaisBaixaBRL(original: number, desconto: number, juros: number, multa: number, pagamentos: readonly number[], recebimento: number) {
  try {
    const base = calcularSaldoMoeda('BRL', decimalBRL(original), decimalBRL(desconto), decimalBRL(juros), decimalBRL(multa), pagamentos.map(valor => ({moeda:'BRL',valor:decimalBRL(valor)})));
    const novo = calcularSaldoMoeda('BRL', decimalBRL(original), decimalBRL(desconto), decimalBRL(juros), decimalBRL(multa), [...pagamentos, recebimento].map(valor => ({moeda:'BRL',valor:decimalBRL(valor)})));
    return { valorFinal: numeroSeguroBRL(base.valorFinal), totalJaPago: numeroSeguroBRL(base.totalPago), saldoAntes: numeroSeguroBRL(base.saldo), novoTotalPago: numeroSeguroBRL(novo.totalPago), saldoRestante: numeroSeguroBRL(novo.saldo) };
  } catch (e) { if (e instanceof ErroMoedaCronograma) throw e; throw new ErroMoedaCronograma('VALOR_MONETARIO_INVALIDO', 'Confira os valores e encargos da cobranca.'); }
}
