import { NextResponse } from "next/server";

// Historical demonstration route. Never simulate a payment or create academic access in production.
export async function POST() {
  return NextResponse.json({ codigo: "FLUXO_DEMONSTRACAO_DESATIVADO", error: "Utilize o checkout oficial da instituição." }, { status: 410 });
}
