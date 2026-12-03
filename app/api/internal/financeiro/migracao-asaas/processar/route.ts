import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { executarPromocaoMigracao, migracaoHabilitada, modoExecucaoMigracao } from "@/lib/migracao/asaas-automatico";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function comparar(a: string, b: string) {
  const aa = Buffer.from(a), bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET || "";
  const autent = req.headers.get("authorization") || "";
  if (!segredo || !comparar(autent, `Bearer ${segredo}`)) {
    return NextResponse.json({ ok: false, error: "Sem autorização" }, { status: 401 });
  }
  if (!migracaoHabilitada()) {
    return NextResponse.json({ ok: true, habilitado: false, executados: 0 });
  }
  try {
    // Lote pequeno para não exceder limites da API/execução serverless.
    // A seleção diária é determinística; erros são retornados para monitoramento.
    const registros = await prisma.solicitacaoMigracaoPhanyx.findMany({
      where: { status: "ATIVA" },
      select: { id: true },
      orderBy: [{ ultimaSincronizacaoEm: { sort: "asc", nulls: "first" } }, { id: "asc" }],
      take: 5,
    });
    const resultados = [];
    for (const item of registros) {
      resultados.push(await executarPromocaoMigracao(item.id));
    }
    const falhas = resultados.filter(x => !x.ok);
    return NextResponse.json({
      ok: falhas.length === 0, habilitado: true, modo: modoExecucaoMigracao(),
      processados: resultados.length, falhas: falhas.length,
      itens: resultados.map(x => ({ id: x.id, ok: x.ok, observacao: x.observacao, alteracoes: x.alteracoes })),
    }, { status: falhas.length ? 503 : 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Cron migracao Asaas: erro de processamento", error instanceof Error ? error.name : "Erro");
    return NextResponse.json({ ok: false, error: "Falha de conciliação" }, { status: 503 });
  }
}
