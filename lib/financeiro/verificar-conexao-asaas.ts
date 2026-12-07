// Consulta pontual: nunca utiliza credencial global nem URL arbitraria.
export function configuracaoConsultaAsaas(ambiente: string, segredo: string) {
  const base = ambiente === "PRODUCAO" ? "https://api.asaas.com/v3" : ambiente === "SANDBOX" || ambiente === "HOMOLOGACAO" ? "https://api-sandbox.asaas.com/v3" : "";
  if (!base) throw new Error("AMBIENTE_INVALIDO");
  const texto = segredo.trim();
  let token = texto;
  if (texto.startsWith("{") || texto.startsWith("[")) {
    const dados = JSON.parse(texto);
    token = String(dados.apiKey || dados.accessToken || dados.token || "").trim();
    if (dados.baseUrl && String(dados.baseUrl).replace(/\/+$/, "") !== base) throw new Error("URL_DIVERGENTE");
  }
  if (!token || /[\r\n]/.test(token)) throw new Error("CREDENCIAL_INVALIDA");
  return { base, token };
}
export function mascararIdentificador(valor: unknown) {
  const s = typeof valor === "string" || typeof valor === "number" ? String(valor).trim() : "";
  return s.length > 4 ? "••••" + s.slice(-4) : s ? "••••" : null;
}
export function compararDocumento(cadastrado: unknown, recebido: unknown) {
  const limpar = (v: unknown) => typeof v === "string" ? v.replace(/\D/g, "") : "";
  const a = limpar(cadastrado), b = limpar(recebido);
  return ![11,14].includes(a.length) || ![11,14].includes(b.length) ? "NAO_COMPARADO" : a === b ? "COINCIDE" : "DIVERGENTE";
}
export async function consultarContaAsaas(ambiente: string, segredo: string, documento: unknown, requisitar: typeof fetch = fetch, receberCarteira?: (id: unknown) => void) {
  const {base, token} = configuracaoConsultaAsaas(ambiente, segredo);
  async function get(p: string) {
    const r = await requisitar(base + p, {method:"GET", headers:{accept:"application/json", "User-Agent":"PHANYX/1.0", access_token:token}, redirect:"error", cache:"no-store", signal:AbortSignal.timeout(12000)});
    if (!r.ok) throw new Error("CONSULTA_RECUSADA");
    const d = await r.json();
    if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("RESPOSTA_INVALIDA");
    return d;
  }
  const [numero, comercial, status, carteira] = await Promise.all([get("/myAccount/accountNumber"),get("/myAccount/commercialInfo/"),get("/myAccount/status/"),get("/wallets/")]);
  const situacao = ["APPROVED","PENDING","AWAITING_APPROVAL","REJECTED"].includes(status.general) ? status.general as string : "UNKNOWN";
  receberCarteira?.(carteira.id || carteira.walletId);
  return { agencia:mascararIdentificador(numero.agency), conta:mascararIdentificador(numero.account), carteira:mascararIdentificador(carteira.id || carteira.walletId), situacao, documento:compararDocumento(documento, comercial.cpfCnpj), consultadoEm:new Date().toISOString(), ambiente };
}
