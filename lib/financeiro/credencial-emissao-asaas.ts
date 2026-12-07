export function identidadeAptaParaEmissao(identidade: unknown, verificadaEm: unknown): boolean {
  return typeof identidade === "string" && /^[a-f0-9]{64}$/.test(identidade) && verificadaEm instanceof Date && Number.isFinite(verificadaEm.getTime()) && verificadaEm.getTime() <= Date.now();
}
export function baseOficialAsaas(ambiente: string, url?: string): string {
  const base = ambiente === "PRODUCAO" ? "https://api.asaas.com/v3" : ["SANDBOX", "HOMOLOGACAO"].includes(ambiente) ? "https://api-sandbox.asaas.com/v3" : null;
  if (!base || (url && url.replace(/\/+$/, "") !== base)) throw new Error("ENDERECO_ASAAS_NAO_AUTORIZADO");
  return base;
}
export function exigirMesmaCredencial(local: string, efetiva: string, baseLocal: string, baseEfetiva: string): void {
  if (!local || local !== efetiva || baseLocal !== baseEfetiva) throw new Error("INTEGRACAO_REQUER_MIGRACAO");
}
