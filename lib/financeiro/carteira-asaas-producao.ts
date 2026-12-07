import { hashCarteiraAsaas } from "./identidade-conta-asaas";
export type CredencialConsultaAsaas = { base: string; token: string };
const BASE = "https://api.asaas.com/v3";
export async function consultarHashCarteiraProducao(credencial: CredencialConsultaAsaas, requisitar: typeof fetch = fetch): Promise<string> {
  if (credencial.base !== BASE || !credencial.token || /[\r\n]/.test(credencial.token)) throw new Error("CONSULTA_CARTEIRA_INVALIDA");
  const resposta = await requisitar(`${BASE}/wallets/`, { method: "GET", redirect: "error", cache: "no-store", headers: { accept: "application/json", access_token: credencial.token, "User-Agent": "PHANYX/1.0" }, signal: AbortSignal.timeout(12000) });
  if (!resposta.ok) throw new Error("CONSULTA_CARTEIRA_RECUSADA");
  const dados = await resposta.json();
  const identidade = hashCarteiraAsaas("PRODUCAO", dados?.id || dados?.walletId);
  if (!identidade) throw new Error("CARTEIRA_ASAAS_NAO_IDENTIFICADA");
  return identidade;
}
export async function exigirMesmaCarteiraHistorica(local: CredencialConsultaAsaas, historica: CredencialConsultaAsaas, requisitar: typeof fetch = fetch) {
  if (local.base !== BASE || historica.base !== BASE || !local.token || !historica.token) throw new Error("INTEGRACAO_REQUER_MIGRACAO");
  if (local.token === historica.token) return;
  const [a,b] = await Promise.all([consultarHashCarteiraProducao(local,requisitar), consultarHashCarteiraProducao(historica,requisitar)]);
  if (a !== b) throw new Error("INTEGRACAO_REQUER_MIGRACAO");
}
