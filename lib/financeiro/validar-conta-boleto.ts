// A emissao atual de boletos Asaas utiliza BRL; nao converte moedas.
export type ContaParaBoleto = { instituicaoId: number; ativa: boolean; suportaBoleto: boolean; integracaoAtiva: boolean; credenciaisCriptografadas: string | null; provedor: string; moeda: string };
export function validarContaBoleto(conta: ContaParaBoleto, instituicaoId: number): string | null {
  if (conta.instituicaoId !== instituicaoId) return "CONTA_OUTRA_INSTITUICAO";
  if (!conta.ativa) return "CONTA_INATIVA";
  if (!conta.suportaBoleto) return "CONTA_NAO_SUPORTA_BOLETO";
  if (conta.provedor !== "ASAAS") return "PROVEDOR_NAO_HOMOLOGADO";
  if (conta.moeda !== "BRL") return "MOEDA_NAO_SUPORTADA";
  if (!conta.integracaoAtiva || !conta.credenciaisCriptografadas) return "INTEGRACAO_FINANCEIRA_NAO_CONFIGURADA";
  return null;
}
