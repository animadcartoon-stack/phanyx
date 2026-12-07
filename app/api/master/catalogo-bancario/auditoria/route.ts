import {NextResponse} from 'next/server';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
async function master(){const u=await getUserFromToken();if(!u?.isMasterAdmin)return null;const db=await prisma.user.findUnique({where:{id:u.id},select:{isMasterAdmin:true}});return db?.isMasterAdmin?u:null;}

export const dynamic='force-dynamic';
export async function GET(){if(!await master())return NextResponse.json({error:'NAO_AUTORIZADO'},{status:403});const registros=await prisma.bancoCatalogoAuditoria.findMany({take:100,orderBy:[{criadoEm:'desc'},{id:'desc'}]});return NextResponse.json({registros});}
