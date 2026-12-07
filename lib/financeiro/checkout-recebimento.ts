import "server-only";
import type { ContaFinanceiraInstituicao } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { descriptografarCredencial } from "@/lib/crypto-credenciais";
import { selecionarContaRecebimento, suportaCanal } from "./roteamento-recebimento";
import { configuracaoConsultaAsaas } from "./verificar-conexao-asaas";
import { exigirMesmaCredencial } from "./credencial-emissao-asaas";
import { confirmarIdentidadeParaEmissaoAsaas } from "./provedores/asaas";
import { exigirMesmaCarteiraHistorica } from "./carteira-asaas-producao";

export function origemHistoricaAutorizada(instituicaoId: number, origem: string, instituicaoOriginal: number): boolean {
  return Number.isSafeInteger(instituicaoOriginal) && instituicaoOriginal > 0 && instituicaoId === instituicaoOriginal &&
    ["CHECKOUT_PUBLICO", "CHECKOUT_PROFETAS_MENORES", "BOLETO_MASTER", "BOLETO_ADMIN"].includes(origem);
}

// Only flows with an implemented account-scoped settlement processor can use a different wallet.
// Other historical academic flows preserve their compatibility gate.
export async function resolverCheckoutRecebimento(instituicaoId: number, tokenHistorico: string, baseHistorica: string, confirmacaoIndividual = false, permitirTransicaoHistorica = false) {
  const contas: ContaFinanceiraInstituicao[] = await prisma.contaFinanceiraInstituicao.findMany({ where: { instituicaoId } });
  const conta = selecionarContaRecebimento(contas, instituicaoId, "CHECKOUT");
  if (!conta || !suportaCanal(conta, "CHECKOUT") || !conta.credenciaisCriptografadas) throw new Error("CHECKOUT_CONTA_NAO_VERIFICADA");
  const credencial = configuracaoConsultaAsaas(conta.ambienteIntegracao, descriptografarCredencial(conta.credenciaisCriptografadas));
  if (conta.ambienteIntegracao !== "PRODUCAO" || process.env.VERCEL_ENV === "preview") throw new Error("CHECKOUT_EXIGE_PRODUCAO");
  const historica = { token: tokenHistorico, base: baseHistorica };
  async function conferirCompatibilidadeHistorica() {
    try { exigirMesmaCredencial(credencial.token, tokenHistorico, credencial.base, baseHistorica); }
    catch { await exigirMesmaCarteiraHistorica(credencial, historica); }
  }
  if (!conta.identidadeCarteiraVerificada && !conta.conexaoVerificadaEm && permitirTransicaoHistorica) {
    // Checkout anteriormente existente, mesma carteira original. Nunca marcar como verificada uma conta incompleta.
    await conferirCompatibilidadeHistorica();
    return { id: null, instituicaoId: null, moeda: null, atualizadaEm: conta.updatedAt, ...historica };
  }
  if (!conta.identidadeCarteiraVerificada || !conta.conexaoVerificadaEm) throw new Error("CHECKOUT_CONTA_NAO_VERIFICADA");
  if (!confirmacaoIndividual || !conta.webhookAtivo || !conta.webhookSecretCriptografado) {
    await conferirCompatibilidadeHistorica();
  }
  await confirmarIdentidadeParaEmissaoAsaas(conta);
  return { id: conta.id, instituicaoId: conta.instituicaoId, moeda: conta.moeda, atualizadaEm: conta.updatedAt, ...credencial };
}
