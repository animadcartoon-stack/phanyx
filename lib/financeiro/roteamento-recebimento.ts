export type ContaRoteavel = { id: number; instituicaoId: number; ativa: boolean; padraoRecebimentos: boolean; provedor: string; moeda: string; integracaoAtiva: boolean; suportaBoleto: boolean };
export type CanalRecebimento = "BOLETO" | "CHECKOUT";
// Only advertise channels actually implemented. A bank entry is not an API integration.
export function suportaCanal(conta: ContaRoteavel, canal: CanalRecebimento): boolean {
  return conta.provedor === "ASAAS" && conta.moeda === "BRL" && conta.ativa && conta.integracaoAtiva && (canal !== "BOLETO" || conta.suportaBoleto);
}
export function selecionarContaRecebimento<T extends ContaRoteavel>(contas: readonly T[], instituicaoId: number, canal: CanalRecebimento, id: number | null = null): T | null {
  if (!Number.isSafeInteger(instituicaoId) || instituicaoId <= 0) return null;
  const locais = contas.filter(c => c.instituicaoId === instituicaoId);
  if (id !== null) return locais.find(c => c.id === id) ?? null;
  const padroes = locais.filter(c => c.padraoRecebimentos);
  if (padroes.length) return padroes.length === 1 ? padroes[0] : null;
  const elegiveis = locais.filter(c => suportaCanal(c, canal));
  return elegiveis.length === 1 ? elegiveis[0] : null;
}
// A historical record without a route snapshot must never be silently re-emitted on another wallet.
export function rotaRegistrada(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const rota = (metadata as Record<string, unknown>).identidadeRoteamento;
  return typeof rota === "string" && /^[a-f0-9]{64}$/.test(rota) ? rota : null;
}
export function reservaPodeProsseguir(status: string, proprietaria: boolean, versaoIgual: boolean): boolean {
  if (!versaoIgual) return false;
  return status === "EM_PROCESSAMENTO" ? proprietaria : status === "PENDENTE" || status === "FALHA" || status === "VENCIDO";
}
