// Registro interno, não extrato bancário: não estima saldo, tarifas nem valores líquidos.
export type ItemExtratoConta = { id: string; origem: "BOLETO" | "ONLINE"; moeda: string; valor: string; recebido: string | null; status: string; baixa: string | null; data: string; referencia: string | null };
export function moedaHistoricaCobranca(provedor: string, tipo: string): string {
  // O único emissor institucional homologado até aqui é o boleto Asaas em BRL.
  return provedor === "ASAAS" && tipo === "BOLETO" ? "BRL" : "";
}
export function moedaValidaConta(moeda: string): boolean {
  return /^[A-Z]{3}$/.test(moeda) && moeda !== "XXX" && moeda !== "XTS";
}
export function podeAlterarMoedaConta(anterior: string, nova: string, protegida: boolean): boolean {
  return moedaValidaConta(nova) && (anterior === nova || !protegida);
}
export function ordenarExtrato(a: ItemExtratoConta[], b: ItemExtratoConta[], limite = 100) {
  return [...a, ...b].sort((x,y)=>y.data.localeCompare(x.data)||x.id.localeCompare(y.id)).slice(0,limite);
}
