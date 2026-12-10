import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { validarPreferencia } from "@/lib/financeiro/preferencia-multimoeda";
export const dynamic = "force-dynamic";
async function contexto() {
  const user = await getUserFromToken();
  if (!user) return { status: 401, id: 0 };
  if (String(user.role || "").trim().toUpperCase() !== "ADMIN") return { status: 403, id: 0 };
  const id = Number(user.instituicaoId);
  return Number.isSafeInteger(id) && id > 0 ? { status: 200, id } : { status: 403, id: 0 };
}
export async function GET() {
  try {
    const ctx = await contexto();
    if (ctx.status !== 200) return NextResponse.json({error:"ACESSO_NEGADO"},{status:ctx.status});
    const config = await prisma.configuracaoInstituicao.findUnique({where:{instituicaoId:ctx.id},select:{moedaPadrao:true}});
    return NextResponse.json({moedaPadrao:config?.moedaPadrao ?? null, operacaoInternacionalHabilitada:false});
  } catch (error) { console.error("MOEDA_INSTITUCIONAL_GET",error); return NextResponse.json({error:"ERRO_INTERNO"},{status:500}); }
}
export async function POST(req: Request) {
  try {
    const ctx = await contexto();
    if (ctx.status !== 200) return NextResponse.json({error:"ACESSO_NEGADO"},{status:ctx.status});
    const body = await req.json().catch(()=>null);
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.prototype.hasOwnProperty.call(body,"moedaPadrao")) return NextResponse.json({error:"DADOS_INVALIDOS"},{status:400});
    let moedaPadrao: string | null;
    try { moedaPadrao = validarPreferencia(body.moedaPadrao); } catch { return NextResponse.json({error:"MOEDA_INVALIDA"},{status:400}); }
    // Apenas preferência institucional. Não atualiza cursos, matrículas, caixa ou contas.
    const config = await prisma.configuracaoInstituicao.upsert({where:{instituicaoId:ctx.id},update:{moedaPadrao},create:{instituicaoId:ctx.id,moedaPadrao},select:{moedaPadrao:true}});
    return NextResponse.json({moedaPadrao:config.moedaPadrao,operacaoInternacionalHabilitada:false});
  } catch (error) { console.error("MOEDA_INSTITUCIONAL_POST",error); return NextResponse.json({error:"ERRO_INTERNO"},{status:500}); }
}
