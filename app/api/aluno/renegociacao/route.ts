import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { diaFinanceiro } from '@/lib/financeiro/desconto-pontualidade';
import { acompanharAcordo } from '@/lib/financeiro/renegociacao-historico';
export const dynamic='force-dynamic';
const resposta=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:NextRequest){
  try {
    const user=await getUserFromToken();
    if(!user || user.role!=='ALUNO' || user.impersonacao || user.precisaTrocarSenha || !user.instituicaoId || !Number.isSafeInteger(user.id) || user.id<=0)return resposta({error:'FORBIDDEN'},403);
    const q=new URL(req.url).searchParams;
    let invalido=false; q.forEach((_v,k)=>{if(k!=='pagina')invalido=true;});
    const pagina=Number(q.get('pagina')??'1');
    if(invalido||q.getAll('pagina').length>1||!Number.isSafeInteger(pagina)||pagina<1||pagina>10000)return resposta({error:'INVALID'},400);
    const instituicaoId=user.instituicaoId;
    const resultado=await prisma.$transaction(async tx=>{
      const aluno=await tx.aluno.findFirst({where:{userId:user.id,instituicaoId,ativo:true},select:{id:true}});
      if(!aluno)return null;
      const config=await tx.configuracaoFinanceiraInstituicao.findUnique({where:{instituicaoId},select:{diasTolerancia:true}});
      const acordos=await tx.acordoRenegociacao.findMany({where:{instituicaoId,alunoId:aluno.id,estado:'EFETIVADO'},orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(pagina-1)*20,take:21,select:{id:true,estado:true,moeda:true,instituicaoId:true,alunoId:true,total:true,desconto:true,entrada:true,liquido:true,restante:true,origens:true,parcelas:true,efetivadoEm:true,vinculosEfetivacao:{include:{lancamento:{select:{id:true,tipo:true,moeda:true,status:true,valorOriginal:true,valorFinal:true,valorPago:true,descontoValor:true,jurosValor:true,multaValor:true,instituicaoId:true,alunoId:true,vencimento:true,pagamentos:{select:{moeda:true,valorPago:true,instituicaoId:true,alunoId:true}},renegociacaoVinculo:{select:{papel:true,acordo:{select:{estado:true}}}}}}}}}});
      const hoje=diaFinanceiro(new Date());
      return {pagina,mais:acordos.length>20,acordos:acordos.slice(0,20).map(a=>{
        const base={id:a.id,estado:a.estado,moeda:a.moeda,efetivadoEm:a.efetivadoEm};
        try{return {...base,conferencia:false,financeiro:acompanharAcordo(a,hoje,Number(config?.diasTolerancia??0))};}
        catch{return {...base,conferencia:true,financeiro:null};}
      })};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,maxWait:10000,timeout:30000});
    return resultado?resposta(resultado):resposta({error:'NOT_FOUND'},404);
  } catch {return resposta({error:'ERROR'},500);}
}
