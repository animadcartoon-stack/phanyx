import { createHash } from "node:crypto";
export function identidadeCarteira(ambiente: string, carteira: unknown, documento: string, situacao: string): string | null {
  if (documento !== "COINCIDE" || situacao !== "APPROVED") return null;
  return hashCarteiraAsaas(ambiente, carteira);
}
// Identidade imutável: consultar uma cobrança anterior não equivale a aprovar nova emissão.
export function hashCarteiraAsaas(ambiente: string, carteira: unknown): string | null {
  if (!["PRODUCAO", "SANDBOX", "HOMOLOGACAO"].includes(ambiente)) return null;
  if (typeof carteira !== "string" || !carteira.trim() || carteira.length > 200) return null;
  return createHash("sha256").update("ASAAS\0" + (ambiente === "PRODUCAO" ? "PRODUCAO" : "SANDBOX") + "\0" + carteira.trim()).digest("hex");
}
export function podeVincularIdentidade(anterior: string | null, nova: string | null): boolean {
  return !!nova && (!anterior || anterior === nova);
}
export function alteracaoInvalidaVerificacao(dados: Record<string, unknown>, anterior: Record<string, unknown>): boolean {
  return ["credenciaisCriptografadas", "provedor", "ambienteIntegracao", "titularDocumento", "titularNome", "contaExternaId", "bancoCodigo", "agencia", "conta", "contaDigito", "paisBanco", "nomeBanco", "swiftBic", "iban", "routingNumber", "moeda"].some(c => Object.prototype.hasOwnProperty.call(dados,c) && dados[c] !== anterior[c]);
}
