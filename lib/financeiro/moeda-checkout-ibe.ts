// Os checkouts existentes do IBE são denominados em reais, não na moeda do cartão do comprador.
export const MOEDA_CHECKOUT_IBE = "BRL" as const;
// Não presume moeda para pré-matrículas históricas. Não faz conversão.
export function moedaCheckoutIbeCompativel(moeda: unknown): moeda is "BRL" | null {
  return moeda === null || moeda === MOEDA_CHECKOUT_IBE;
}
export function moedaCheckoutIbeSnapshot(moeda: unknown): "BRL" | null {
  if (!moedaCheckoutIbeCompativel(moeda)) throw new Error("MOEDA_CHECKOUT_NAO_HOMOLOGADA");
  return moeda;
}
