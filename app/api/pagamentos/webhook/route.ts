import { NextResponse } from "next/server";

// Former demonstration webhook did not authenticate the sender. Do not mark any payment as paid here.
export async function POST() {
  return NextResponse.json({ codigo: "FLUXO_DEMONSTRACAO_DESATIVADO" }, { status: 410 });
}
