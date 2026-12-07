import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { getUserFromToken } from '@/lib/server-auth';
import { listarCatalogoGlobal } from '@/lib/financeiro/catalogo-global';
import { prisma } from '@/lib/prisma';
export const dynamic = 'force-dynamic';
const negar=()=>NextResponse.json({error:'NAO_AUTORIZADO'},{status:403});
export async function GET(){ const u=await getUserFromToken(); if(!u?.isMasterAdmin) return negar(); return NextResponse.json({bancos:await listarCatalogoGlobal(true)}); }
export async function POST(req:NextRequest){
 const u=await getUserFromToken(); if(!u?.isMasterAdmin) return negar();
 const b=await req.json().catch(()=>null);
 if(!b || typeof b.nome!=='string' || !b.nome.trim() || b.nome.length>150 || typeof b.pais!=='string' || !/^(?:[A-Z]{2}|MULTI)$/.test(b.pais) || typeof b.ativa!=='boolean' || typeof b.codigo!=='string' || b.codigo.length>50 || typeof b.aliases!=='string' || b.aliases.length>500) return NextResponse.json({error:'DADOS_INVALIDOS'},{status:400});
 return prisma.$transaction(async tx=>{
 await tx.$executeRaw`LOCK TABLE "BancoCatalogoGlobal" IN SHARE ROW EXCLUSIVE MODE`;
 const atuais=await listarCatalogoGlobal(true,tx);
 if(b.id && (typeof b.id!=='string'||!atuais.some(a=>a.id===b.id))) return NextResponse.json({error:'BANCO_NAO_ENCONTRADO'},{status:404});
 if(atuais.some(a=>a.id!==b.id && a.pais===b.pais && a.nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()===b.nome.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase())) return NextResponse.json({error:'BANCO_DUPLICADO'},{status:409});
 if(b.id && atuais.find(a=>a.id===b.id)?.pais!==b.pais) return NextResponse.json({error:'PAIS_DO_BANCO_NAO_PODE_SER_ALTERADO'},{status:409});
 const id=b.id||'global-'+randomUUID(); const data={nome:b.nome.trim(),pais:b.pais,aliases:b.aliases.split(',').map((x:string)=>x.trim()).filter(Boolean),codigo:b.codigo.trim()||null,ativa:b.ativa};
 await tx.bancoCatalogoGlobal.upsert({where:{id},create:{id,...data},update:data});
 await tx.bancoCatalogoAuditoria.create({data:{administradorId:String(u.id),acao:b.id?"EDICAO":"CADASTRO",detalhes:{id,...data}}});
 return NextResponse.json({ok:true});
 },{timeout:15000});
}
