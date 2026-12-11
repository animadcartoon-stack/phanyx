import type { Prisma } from '@prisma/client';
import { ErroMoedaContratacao, resolverMoedaMatriculaConvencional, moedaParaContratacaoConvencional } from './moeda-contratacao';

// A moeda histórica nunca é preenchida por uma preferência posterior.
export function moedaRenovacao(moedaAnterior: string | null, moedaOferta: string | null): string | null {
  moedaParaContratacaoConvencional(moedaAnterior, null, null);
  moedaParaContratacaoConvencional(moedaOferta, null, null);
  if (moedaAnterior !== null && moedaAnterior !== moedaOferta)
    throw new ErroMoedaContratacao('MOEDA_RENOVACAO_DIVERGENTE', 'A moeda da oferta mudou ou não está definida. Revise a contratação antes de renovar.');
  return moedaAnterior;
}
export function moedaUnicaOfertas(moedas: readonly (string | null)[]): string | null {
  if (moedas.length === 0) throw new ErroMoedaContratacao('MOEDA_OFERTA_INVALIDA', 'Nenhuma oferta selecionada.');
  for (const m of moedas) moedaParaContratacaoConvencional(m, null, null);
  if (moedas.some(m => m !== moedas[0]))
    throw new ErroMoedaContratacao('MOEDAS_DIVERGENTES', 'As ofertas precisam ter a mesma moeda definida, ou todas permanecer sem classificação. Revise os cadastros.');
  return moedas[0];
}
export async function resolverMoedaOfertas(db: Prisma.TransactionClient, instituicaoId: number, ofertas: readonly {cursoId: number | null; poloId: number | null}[]) {
  const moedas: (string | null)[] = [];
  for (const o of ofertas) {
    if (o.cursoId === null) throw new ErroMoedaContratacao('CURSO_INVALIDO', 'Oferta sem curso válido.');
    moedas.push(await resolverMoedaMatriculaConvencional(db, instituicaoId, o.cursoId, o.poloId));
  }
  return moedaUnicaOfertas(moedas);
}
