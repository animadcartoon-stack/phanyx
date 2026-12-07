import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { listarCatalogoGlobal } from '@/lib/financeiro/catalogo-global';
import { lerCsvBancos, verificarImportacao } from '@/lib/financeiro/catalogo-importacao';
export const dynamic='force-dynamic';
export async function POST(req:NextRequest){
 const u=await getUserFromToken();
 if(!u?.isMasterAdmin || !(await prisma.user.findUnique({where:{id:u.id},select:{isMasterAdmin:true}}))?.isMasterAdmin)return NextResponse.json({error:'NAO_AUTORIZADO'},{status:403});
 if(req.headers.get('sec-fetch-site')==='cross-site')return NextResponse.json({error:'NAO_AUTORIZADO'},{status:403});
 const body=await req.json().catch(()=>null);
 if(!body||typeof body.csv!=='string'||typeof body.confirmar!=='boolean')return NextResponse.json({error:'DADOS_INVALIDOS'},{status:400});
 let linhas;try{linhas=lerCsvBancos(body.csv);}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'CSV_INVALIDO'},{status:400});}
 try{
 if(!body.confirmar)return NextResponse.json({linhas:verificarImportacao(linhas,await listarCatalogoGlobal(true))});
 const resultado=await prisma.$transaction(async tx=>{
  await tx.$executeRaw`LOCK TABLE "BancoCatalogoGlobal" IN SHARE ROW EXCLUSIVE MODE`;
  const revisao=verificarImportacao(linhas,await listarCatalogoGlobal(true,tx));
  if(revisao.some(l=>l.erro))return {linhas:revisao,importados:0};
  const dados=linhas.map(l=>({id:'global-'+randomUUID(),pais:l.pais,nome:l.nome,codigo:l.codigo||null,aliases:l.aliases,ativa:true}));
  await tx.bancoCatalogoGlobal.createMany({data:dados});
  await tx.bancoCatalogoAuditoria.create({data:{administradorId:String(u.id),acao:'IMPORTACAO_CSV',detalhes:{bancos:dados}}});
  return {linhas:revisao,importados:dados.length};
 },{timeout:15000});
 return NextResponse.json(resultado,{status:resultado.importados?200:409});
 }catch(e){console.error('Importacao catalogo bancario',e);return NextResponse.json({error:'IMPORTACAO_FALHOU'},{status:500});}
}
