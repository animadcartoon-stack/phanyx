import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
export const dynamic='force-dynamic';
export const revalidate=0;
export async function GET(){try{const u=await getUserFromToken();if(!u)return NextResponse.json({codigo:'NAO_AUTENTICADO'},{status:401});if(!u.instituicaoId||u.impersonacao||!['ADMIN','SUPER_ADMIN'].includes(u.role))return NextResponse.json({codigo:'SEM_PERMISSAO'},{status:403});const instituicaoId=u.instituicaoId;const [cursos,polos,matriculas]=await Promise.all([prisma.curso.findMany({where:{instituicaoId,ativo:true,excluidoEm:null},select:{id:true,nome:true},orderBy:{nome:'asc'}}),prisma.polo.findMany({where:{instituicaoId,ativo:true},select:{id:true,nome:true},orderBy:{nome:'asc'}}),prisma.matricula.findMany({where:{instituicaoId},distinct:['periodoLetivo'],select:{periodoLetivo:true},orderBy:{periodoLetivo:'desc'}})]);return NextResponse.json({cursos,polos,periodos:matriculas.map(x=>x.periodoLetivo).filter(Boolean)});}catch{return NextResponse.json({codigo:'ERRO_CATALOGOS_TERMOS'},{status:500});}}
