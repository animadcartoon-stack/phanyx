import "server-only";
import type { MatriculaOnlineIbePagamento } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { descriptografarCredencial } from "@/lib/crypto-credenciais";
import { configuracaoConsultaAsaas } from "./verificar-conexao-asaas";
import { consultarHashCarteiraProducao } from "./carteira-asaas-producao";

export type VinculoOnline = Pick<MatriculaOnlineIbePagamento, "matriculaOnlineIbeId" | "instituicaoRecebimentoId" | "contaRecebimentoId" | "moedaRecebimento">;
export function tipoVinculoOnline(parte: VinculoOnline): "HISTORICO" | "CONTA" {
  const { instituicaoRecebimentoId: instituicao, contaRecebimentoId: conta, moedaRecebimento: moeda } = parte;
  if (instituicao == null && conta == null && moeda == null) return "HISTORICO";
  if (typeof instituicao !== "number" || !Number.isSafeInteger(instituicao) || instituicao <= 0 || typeof conta !== "number" || !Number.isSafeInteger(conta) || conta <= 0 || moeda !== "BRL") throw new Error("VINCULO_FINANCEIRO_ONLINE_INVALIDO");
  return "CONTA";
}

// A consulta segue a conta ORIGINAL, não a atual conta padrão da instituição.
export async function resolverConsultaRecebimentoOnline(parte: VinculoOnline): Promise<{base: string; token: string}> {
  if (tipoVinculoOnline(parte) === "HISTORICO") {
    const token = process.env.ASAAS_API_KEY;
    if (!token || process.env.ASAAS_ENV !== "production" || process.env.VERCEL_ENV === "preview") throw new Error("CONSULTA_HISTORICA_INDISPONIVEL");
    return { base: "https://api.asaas.com/v3", token };
  }
  if (process.env.VERCEL_ENV === "preview") throw new Error("CONSULTA_FINANCEIRA_INDISPONIVEL_EM_PREVIEW");
  const origem = await prisma.matriculaOnlineIbe.findFirst({ where: { id: parte.matriculaOnlineIbeId, instituicaoId: parte.instituicaoRecebimentoId }, select: { id: true } });
  if (!origem) throw new Error("ORIGEM_FINANCEIRA_ONLINE_DIVERGENTE");
  const conta = await prisma.contaFinanceiraInstituicao.findFirst({ where: { id: parte.contaRecebimentoId!, instituicaoId: parte.instituicaoRecebimentoId! } });
  if (!conta || conta.provedor !== "ASAAS" || conta.moeda !== parte.moedaRecebimento || conta.ambienteIntegracao !== "PRODUCAO" || !conta.credenciaisCriptografadas) throw new Error("CONTA_ORIGINAL_INDISPONIVEL");
  // Conta inativa pode receber confirmação de cobranças anteriores, mas não emitir novas.
  const credencial = configuracaoConsultaAsaas(conta.ambienteIntegracao, descriptografarCredencial(conta.credenciaisCriptografadas));
  if (!conta.identidadeCarteiraVerificada || await consultarHashCarteiraProducao(credencial) !== conta.identidadeCarteiraVerificada) throw new Error("IDENTIDADE_FINANCEIRA_DIVERGENTE");
  return credencial;
}
