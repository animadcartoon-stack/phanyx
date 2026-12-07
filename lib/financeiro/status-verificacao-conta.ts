export type EstadoConta = "INATIVA" | "MANUAL" | "NAO_SUPORTADA" | "NAO_VERIFICADA" | "INVALIDADA" | "VERIFICADA";
export type DadosEstadoConta = { ativa: boolean; provedor: string; integracaoAtiva: boolean; credenciaisConfiguradas: boolean; identidadeFinanceiraVinculada: boolean; conexaoVerificadaEm: string | null };
export function estadoVerificacaoConta(c: DadosEstadoConta, agora = Date.now()): EstadoConta {
 if (!c.ativa) return "INATIVA";
 if (c.provedor !== "ASAAS") return c.integracaoAtiva ? "NAO_SUPORTADA" : "MANUAL";
 if (!c.integracaoAtiva) return "MANUAL";
 const data = c.conexaoVerificadaEm ? Date.parse(c.conexaoVerificadaEm) : NaN;
 if (c.identidadeFinanceiraVinculada && c.credenciaisConfiguradas && Number.isFinite(data) && data <= agora) return "VERIFICADA";
 return c.identidadeFinanceiraVinculada ? "INVALIDADA" : "NAO_VERIFICADA";
}
