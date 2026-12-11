import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { validarPreferenciaOferta } from '@/lib/financeiro/moeda-contratacao';
export const dynamic = 'force-dynamic';
async function contexto() {
  const user = await getUserFromToken();
  if (!user) return {status:401,id:0};
  const id = Number(user.instituicaoId);
  return user.role === 'ADMIN' && Number.isSafeInteger(id) && id > 0 ? {status:200,id} : {status:403,id:0};
}
export async function GET(req: Request) {
  try {
    const ctx = await contexto();
    if (ctx.status !== 200) return NextResponse.json({error:'ACESSO_NEGADO'},{status:ctx.status});
    const tipo = new URL(req.url).searchParams.get('tipo');
    if (tipo !== 'polo' && tipo !== 'curso') return NextResponse.json({error:'DADOS_INVALIDOS'},{status:400});
    const config = await prisma.configuracaoInstituicao.findUnique({where:{instituicaoId:ctx.id},select:{moedaPadrao:true}});
    const itens = tipo === 'polo'
      ? (await prisma.polo.findMany({where:{instituicaoId:ctx.id,ativo:true},select:{id:true,nome:true,moedaPadrao:true},orderBy:{nome:'asc'}})).map(p=>({id:p.id,nome:p.nome,moeda:p.moedaPadrao}))
      : await prisma.curso.findMany({where:{instituicaoId:ctx.id,ativo:true,excluidoEm:null},select:{id:true,nome:true,moeda:true},orderBy:{nome:'asc'}});
    return NextResponse.json({itens,moedaInstitucional:config?.moedaPadrao ?? null,operacaoInternacionalHabilitada:false});
  } catch(error) { console.error('MOEDA_OFERTA_GET',error); return NextResponse.json({error:'ERRO_INTERNO'},{status:500}); }
}
export async function POST(req: Request) {
  try {
    const ctx = await contexto();
    if (ctx.status !== 200) return NextResponse.json({error:'ACESSO_NEGADO'},{status:ctx.status});
    let p: ReturnType<typeof validarPreferenciaOferta>;
    try { p = validarPreferenciaOferta(await req.json()); } catch { return NextResponse.json({error:'DADOS_INVALIDOS'},{status:400}); }
    // Não altera valores, matrícula, contrato ou lançamento já existente.
    const result = p.tipo === 'polo'
      ? await prisma.polo.updateMany({where:{id:p.id,instituicaoId:ctx.id,ativo:true},data:{moedaPadrao:p.moeda}})
      : await prisma.curso.updateMany({where:{id:p.id,instituicaoId:ctx.id,ativo:true,excluidoEm:null},data:{moeda:p.moeda}});
    if (result.count !== 1) return NextResponse.json({error:'NAO_ENCONTRADO'},{status:404});
    return NextResponse.json({id:p.id,moeda:p.moeda,operacaoInternacionalHabilitada:false});
  } catch(error) { console.error('MOEDA_OFERTA_POST',error); return NextResponse.json({error:'ERRO_INTERNO'},{status:500}); }
}
