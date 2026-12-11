import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { podeUsarFinanceiroCompleto } from '@/lib/permissoesPlano';
import { diaFinanceiro } from '@/lib/financeiro/desconto-pontualidade';
import { ErroProposta, validarPedidoProposta, montarProposta } from '@/lib/financeiro/renegociacao-proposta';
export const dynamic='force-dynamic';
const resposta=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:NextRequest){
  try {
    const user=await getUserFromToken();
    if(!user?.instituicaoId || !['ADMIN','FINANCEIRO'].includes(user.role) || !podeUsarFinanceiroCompleto(user.plano||'ESSENCIAL')) return resposta({error:'FORBIDDEN'},403);
    const instituicaoId=user.instituicaoId;
    const pedido=validarPedidoProposta(await req.json().catch(()=>null));
    const resultado=await prisma.$transaction(async tx=>{
      const aluno=await tx.aluno.findFirst({where:{id:pedido.alunoId,instituicaoId},select:{id:true}});
      const responsavel=await tx.user.findFirst({where:{id:user.id,instituicaoId},select:{id:true,nome:true}});
      if(!aluno || !responsavel) throw new ErroProposta('STALE');
      const registros=await tx.lancamentoFinanceiro.findMany({where:{instituicaoId,alunoId:pedido.alunoId,id:{in:pedido.origens.map(o=>o.id)}},include:{matricula:{select:{status:true,canceladaEm:true,realizadaPeloAluno:true,moeda:true}},periodoCursoLivre:{select:{id:true}},pagamentos:{select:{moeda:true,valorPago:true,instituicaoId:true,alunoId:true}},cobrancasFinanceiras:{select:{id:true},take:1}}});
      const {p,origens,chave}=montarProposta(instituicaoId,pedido,registros,diaFinanceiro(new Date()));
      // Upsert vazio: repetir a mesma proposta não altera o operador original.
      // Não há alteração de lançamento, pagamento, caixa ou cobrança.
      return tx.acordoRenegociacao.upsert({where:{instituicaoId_chave:{instituicaoId,chave}},update:{},create:{instituicaoId,alunoId:aluno.id,responsavelId:responsavel.id,responsavelNome:responsavel.nome,estado:'PROPOSTA',moeda:'BRL',total:p.total,desconto:p.desconto,entrada:p.entrada,liquido:p.liquido,restante:p.restante,origens,parcelas:p.parcelas,justificativa:pedido.justificativa,chave},select:{id:true,estado:true,createdAt:true}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:10000,timeout:30000});
    return resposta(resultado);
  } catch(e){
    if(e instanceof ErroProposta) return resposta({error:e.codigo},e.codigo==='INVALID'?400:409);
    if(e instanceof Prisma.PrismaClientKnownRequestError){
      if(e.code==='P2021'||e.code==='P2022')return resposta({error:'MIGRATION'},503);
      if(e.code==='P2034'||e.code==='P2002')return resposta({error:'RETRY'},409);
    }
    return resposta({error:'ERROR'},500);
  }
}
