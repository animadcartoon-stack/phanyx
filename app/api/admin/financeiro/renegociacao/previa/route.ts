import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { podeUsarFinanceiroCompleto } from '@/lib/permissoesPlano';
import { avaliarDebito } from '@/lib/financeiro/renegociacao-previa';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromToken();
    if (!user?.instituicaoId || !['ADMIN','FINANCEIRO'].includes(user.role)) return NextResponse.json({error:'NAO_AUTORIZADO'}, {status:403});
    if (!podeUsarFinanceiroCompleto(user.plano || 'ESSENCIAL')) return NextResponse.json({error:'NAO_AUTORIZADO'}, {status:403});
    const alunoId=Number(new URL(req.url).searchParams.get('alunoId'));
    if (!Number.isSafeInteger(alunoId) || alunoId<=0) return NextResponse.json({error:'ID_INVALIDO'}, {status:400});
    const instituicaoId=user.instituicaoId;
    const aluno=await prisma.aluno.findFirst({where:{id:alunoId,instituicaoId},select:{id:true,nome:true}});
    if (!aluno) return NextResponse.json({error:'ALUNO_NAO_ENCONTRADO'}, {status:404});
    const registros=await prisma.lancamentoFinanceiro.findMany({where:{instituicaoId,alunoId,status:{in:['PENDENTE','ATRASADO','PARCIAL']}},orderBy:[{vencimento:'asc'},{id:'asc'}],take:201,include:{matricula:{select:{status:true,canceladaEm:true,realizadaPeloAluno:true,moeda:true}},periodoCursoLivre:{select:{id:true}},pagamentos:{select:{moeda:true,valorPago:true,instituicaoId:true,alunoId:true}},cobrancasFinanceiras:{select:{id:true},take:1}}});
    if (registros.length>200) return NextResponse.json({error:'LIMITE'}, {status:409});
    const debitos=registros.map(r=>({id:r.id,versao:r.updatedAt.toISOString(),descricao:r.descricao,vencimento:r.vencimento,moeda:r.moeda,...avaliarDebito(r)}));
    return NextResponse.json({aluno,debitos},{headers:{'Cache-Control':'private, no-store'}});
  } catch { return NextResponse.json({error:'ERRO_CONSULTA'}, {status:500}); }
}
