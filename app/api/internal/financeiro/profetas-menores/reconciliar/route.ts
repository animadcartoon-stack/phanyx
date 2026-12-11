import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { reconciliarPagamentosProfetasMenores } from "@/lib/ibe/profetas-menores-compensacao";

import { reconciliarPixOpenFinanceProfetasMenores } from "@/lib/ibe/profetas-menores-pix-open-finance";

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
    const [asaas, pixOpenFinance] = await Promise.allSettled([
      reconciliarPagamentosProfetasMenores(),
      reconciliarPixOpenFinanceProfetasMenores(),
    ]);
    const resultadoAsaas = asaas.status === "fulfilled" ? asaas.value : { inspecionados: 0, regularizados: 0, falhas: 1 };
    const resultadoPix = pixOpenFinance.status === "fulfilled" ? pixOpenFinance.value : { inspecionados: 0, regularizados: 0, falhas: 1 };
    return NextResponse.json({ ...resultadoAsaas, pixOpenFinance: resultadoPix }, {
      status: resultadoAsaas.falhas || resultadoPix.falhas ? 503 : 200,
    });
  } catch (error) {
    console.error("Cron de conciliação de Profetas Menores", error instanceof Error ? error.name : "Erro");
    return NextResponse.json({ codigo: "FALHA_RECONCILIACAO" }, { status: 503 });
  }
}
