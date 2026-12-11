import { moedaBaixaManual, ErroMoedaCronograma } from './moeda-encargos';
import { conferirMoedaCronograma } from './moeda-cronograma';
export { ErroMoedaCronograma };
// A operacao bancaria atual aceita apenas BRL ou legado sem classificacao.
// O valor historico nao recebe classificacao nova implicitamente.
export function conferirDividaBoleto(moeda: unknown, pagamentos: readonly { moeda?: string | null }[]): string | null {
  return moedaBaixaManual(moeda, pagamentos);
}
export function conferirMoedaBoleto(cobranca: unknown, original: unknown, ...destinos: unknown[]): string | null {
  return conferirMoedaCronograma(cobranca, [original, ...destinos]);
}
