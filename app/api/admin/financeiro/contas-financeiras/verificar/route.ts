import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { planoTemRecurso } from "@/lib/plano-acesso";
import { descriptografarCredencial } from "@/lib/crypto-credenciais";
import { consultarContaAsaas } from "@/lib/financeiro/verificar-conexao-asaas";
import { identidadeCarteira, podeVincularIdentidade } from "@/lib/financeiro/identidade-conta-asaas";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const falha = (codigo: string, status: number) => NextResponse.json({codigo}, {status, headers:{"Cache-Control":"no-store"}});
  try {
    const usuario = await getUserFromToken();
    if (!usuario?.instituicaoId) return falha("NAO_AUTORIZADO",401);
    if (!usuario.isMasterAdmin && !["ADMIN","GERENCIA","SUPER_ADMIN"].includes(usuario.role)) return falha("SEM_PERMISSAO",403);
    if (!planoTemRecurso(usuario.plano || "ESSENCIAL","FINANCEIRO")) return falha("SEM_PERMISSAO",403);
    const body = await req.json().catch(()=>null);
    if (!Number.isSafeInteger(body?.id) || body.id <= 0) return falha("CONTA_INVALIDA",400);
    const conta = await prisma.contaFinanceiraInstituicao.findFirst({where:{id:body.id,instituicaoId:usuario.instituicaoId}});
    if (!conta) return falha("CONTA_NAO_ENCONTRADA",404);
    if (conta.provedor !== "ASAAS" || !conta.credenciaisCriptografadas) return falha("CREDENCIAL_NAO_CONFIGURADA",409);
    let carteira: unknown;
    const resultado = await consultarContaAsaas(conta.ambienteIntegracao,descriptografarCredencial(conta.credenciaisCriptografadas),conta.titularDocumento,fetch,id=>{carteira=id;});
    const identidade = identidadeCarteira(conta.ambienteIntegracao,carteira,resultado.documento,resultado.situacao);
    if (identidade && !podeVincularIdentidade(conta.identidadeCarteiraVerificada,identidade)) return falha("IDENTIDADE_DIVERGENTE",409);
    const gravado = await prisma.contaFinanceiraInstituicao.updateMany({where:{id:conta.id,instituicaoId:usuario.instituicaoId,updatedAt:conta.updatedAt},data:identidade?{identidadeCarteiraVerificada:identidade,conexaoVerificadaEm:new Date(resultado.consultadoEm)}:{conexaoVerificadaEm:null}});
    if (gravado.count !== 1) return falha("CONTA_ALTERADA",409);
    return NextResponse.json({...resultado,verificacaoRegistrada:!!identidade},{headers:{"Cache-Control":"no-store"}});
  } catch { return falha("VERIFICACAO_INDISPONIVEL",502); }
}
