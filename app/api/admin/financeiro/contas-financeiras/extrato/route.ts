import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken, temAlgumaPermissao } from "@/lib/server-auth";
import { planoTemRecurso } from "@/lib/plano-acesso";
import { moedaHistoricaCobranca, ordenarExtrato, type ItemExtratoConta } from "@/lib/financeiro/extrato-conta";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const usuario = await getUserFromToken();
    if (!usuario?.instituicaoId || !(usuario.isMasterAdmin || ["ADMIN","GERENCIA","SUPER_ADMIN","FINANCEIRO"].includes(usuario.role) || temAlgumaPermissao(usuario,["financeiro.ver","financeiro.recebimentos","caixa.ver"]))) return NextResponse.json({error:"NAO_AUTORIZADO"},{status:401});
    if (!planoTemRecurso(usuario.plano || "ESSENCIAL", "FINANCEIRO")) return NextResponse.json({error:"PLANO_SEM_FINANCEIRO"},{status:403});
    const instituicaoId = usuario.instituicaoId;
    const id = Number(req.nextUrl.searchParams.get("contaId"));
    if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({error:"CONTA_INVALIDA"},{status:400});
    const conta = await prisma.contaFinanceiraInstituicao.findFirst({where:{id,instituicaoId},select:{id:true,moeda:true}});
    if (!conta) return NextResponse.json({error:"CONTA_NAO_ENCONTRADA"},{status:404});
    const [boletos,online,semVinculo] = await Promise.all([
      prisma.cobrancaFinanceira.findMany({where:{instituicaoId,contaFinanceiraId:id},orderBy:[{emitidoEm:"desc"},{id:"desc"}],take:101,select:{id:true,provedor:true,tipo:true,valorCobrado:true,valorCompensado:true,statusBancario:true,statusOperacional:true,emitidoEm:true,cobrancaExternaId:true}}),
      prisma.matriculaOnlineIbePagamento.findMany({where:{instituicaoRecebimentoId:instituicaoId,contaRecebimentoId:id,matriculaOnlineIbe:{instituicaoId}},orderBy:[{createdAt:"desc"},{id:"desc"}],take:101,select:{id:true,moedaRecebimento:true,valor:true,status:true,createdAt:true,asaasPaymentId:true}}),
      prisma.matriculaOnlineIbePagamento.count({where:{instituicaoRecebimentoId:null,contaRecebimentoId:null,matriculaOnlineIbe:{instituicaoId}}})
    ]);
    const a: ItemExtratoConta[] = boletos.map(x=>({id:`b-${x.id}`,origem:"BOLETO",moeda:moedaHistoricaCobranca(x.provedor,x.tipo),valor:x.valorCobrado.toString(),recebido:x.valorCompensado?.toString()??null,status:x.statusBancario,baixa:x.statusOperacional,data:x.emitidoEm.toISOString(),referencia:x.cobrancaExternaId}));
    const b: ItemExtratoConta[] = online.map(x=>({id:`o-${x.id}`,origem:"ONLINE",moeda:x.moedaRecebimento||"",valor:x.valor.toString(),recebido:null,status:x.status,baixa:null,data:x.createdAt.toISOString(),referencia:x.asaasPaymentId}));
    return NextResponse.json({moeda:conta.moeda,itens:ordenarExtrato(a,b),maisRegistros:a.length+b.length>100,semVinculo},{headers:{"Cache-Control":"private, no-store"}});
  } catch { return NextResponse.json({error:"ERRO_AO_CONSULTAR_EXTRATO"},{status:500}); }
}
