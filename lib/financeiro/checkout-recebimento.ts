import "server-only";
import type { ContaFinanceiraInstituicao } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { descriptografarCredencial } from "@/lib/crypto-credenciais";
import { selecionarContaRecebimento, suportaCanal } from "./roteamento-recebimento";
import { configuracaoConsultaAsaas } from "./verificar-conexao-asaas";
import { exigirMesmaCredencial } from "./credencial-emissao-asaas";
import { confirmarIdentidadeParaEmissaoAsaas } from "./provedores/asaas";

// Transitional bridge: the legacy webhook/reconciliation still authenticates the original wallet.
// No new payment can be routed to a different wallet until account-scoped settlement is implemented.
export async function resolverCheckoutRecebimento(instituicaoId: number, tokenHistorico: string, baseHistorica: string) {
  const contas: ContaFinanceiraInstituicao[] = await prisma.contaFinanceiraInstituicao.findMany({ where: { instituicaoId } });
  const conta = selecionarContaRecebimento(contas, instituicaoId, "CHECKOUT");
  if (!conta || !suportaCanal(conta, "CHECKOUT") || !conta.credenciaisCriptografadas || !conta.conexaoVerificadaEm || !conta.identidadeCarteiraVerificada) throw new Error("CHECKOUT_CONTA_NAO_VERIFICADA");
  const credencial = configuracaoConsultaAsaas(conta.ambienteIntegracao, descriptografarCredencial(conta.credenciaisCriptografadas));
  exigirMesmaCredencial(credencial.token, tokenHistorico, credencial.base, baseHistorica);
  await confirmarIdentidadeParaEmissaoAsaas(conta);
  return { id: conta.id, instituicaoId: conta.instituicaoId, moeda: conta.moeda, atualizadaEm: conta.updatedAt, ...credencial };
}
