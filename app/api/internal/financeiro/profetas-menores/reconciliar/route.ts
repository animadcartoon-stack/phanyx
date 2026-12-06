import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { reconciliarPagamentosProfetasMenores } from "@/lib/ibe/profetas-menores-compensacao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 240;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const informado = Buffer.from(req.headers.get("authorization") || "");
  const esperado = Buffer.from(`Bearer ${secret || ""}`);
  if (!secret || informado.length !== esperado.length || !timingSafeEqual(informado, esperado)) {
    return NextResponse.json({ codigo: "NAO_AUTORIZADO" }, { status: 401 });
  }

  try {
    const resumo = await reconciliarPagamentosProfetasMenores();
    return NextResponse.json(resumo, { status: resumo.falhas ? 503 : 200 });
  } catch (error) {
    console.error("Cron de conciliação de Profetas Menores", error instanceof Error ? error.name : "Erro");
    return NextResponse.json({ codigo: "FALHA_RECONCILIACAO" }, { status: 503 });
  }
}
