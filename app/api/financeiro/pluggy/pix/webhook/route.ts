import { NextResponse } from "next/server";
import { autenticarWebhookPixOpenFinance, solicitacaoEventoPixOpenFinance } from "@/lib/financeiro/pluggy-pix";
import { processarPixOpenFinanceProfetasMenores } from "@/lib/ibe/profetas-menores-pix-open-finance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!autenticarWebhookPixOpenFinance(req.headers.get("x-phanyx-pluggy-secret"))) {
    return NextResponse.json({ codigo: "NAO_AUTORIZADO" }, { status: 401 });
  }
  const dados = await req.json().catch(() => null);
  const id = solicitacaoEventoPixOpenFinance(dados);
  if (!id) return NextResponse.json({ recebido: true });

  try {
    await processarPixOpenFinanceProfetasMenores(id);
    return NextResponse.json({ recebido: true });
  } catch (erro) {
    console.error("Falha ao processar confirmação Pix Open Finance.", erro instanceof Error ? erro.name : "Erro");
    return NextResponse.json({ codigo: "FALHA_CONCILIACAO" }, { status: 503 });
  }
}
