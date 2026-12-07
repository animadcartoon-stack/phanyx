export type ReferenciasCheckoutOnline = { checkoutId: string; pagamentoId: string; referencia: string };
function texto(valor: unknown): string { return typeof valor === "string" ? valor.trim() : ""; }
export function referenciasCheckoutOnline(body: any): ReferenciasCheckoutOnline {
  const sessaoPagamento = texto(body?.payment?.checkoutSession);
  const sessaoCheckout = texto(body?.checkout?.id);
  const referenciaPagamento = texto(body?.payment?.externalReference);
  const referenciaCheckout = texto(body?.checkout?.externalReference);
  if (sessaoPagamento && sessaoCheckout && sessaoPagamento !== sessaoCheckout) throw new Error("WEBHOOK_SESSAO_DIVERGENTE");
  if (referenciaPagamento && referenciaCheckout && referenciaPagamento !== referenciaCheckout) throw new Error("WEBHOOK_REFERENCIA_DIVERGENTE");
  return { checkoutId: sessaoPagamento || sessaoCheckout, pagamentoId: texto(body?.payment?.id), referencia: referenciaPagamento || referenciaCheckout };
}
export function referenciasCoincidem(parte: { asaasCheckoutId: string | null; asaasPaymentId: string | null; externalReference: string }, refs: ReferenciasCheckoutOnline): boolean {
  if (refs.checkoutId && refs.checkoutId !== parte.asaasCheckoutId) return false;
  if (refs.referencia && refs.referencia !== parte.externalReference) return false;
  if (refs.pagamentoId && parte.asaasPaymentId && refs.pagamentoId !== parte.asaasPaymentId) return false;
  return Boolean((refs.checkoutId && refs.checkoutId === parte.asaasCheckoutId) || (refs.referencia && refs.referencia === parte.externalReference) || (refs.pagamentoId && refs.pagamentoId === parte.asaasPaymentId));
}
