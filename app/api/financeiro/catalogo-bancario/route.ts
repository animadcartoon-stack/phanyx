import { NextResponse } from 'next/server';
import { getUserFromToken } from '@/lib/server-auth';
import { listarCatalogoGlobal } from '@/lib/financeiro/catalogo-global';
export const dynamic = 'force-dynamic';
export async function GET(){
 const usuario=await getUserFromToken();
 if(!usuario) return NextResponse.json({error:'NAO_AUTORIZADO'},{status:401});
 return NextResponse.json({bancos:await listarCatalogoGlobal()});
}
