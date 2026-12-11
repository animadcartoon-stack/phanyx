import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const TAMANHO_PAGINA = 50;

export async function GET(req: Request) {
  const user = await getUserFromToken();
  if (!user || user.role !== "ALUNO" || !user.instituicaoId) {
    return NextResponse.json({ codigo: "NAO_AUTORIZADO" }, { status: 401, headers });
  }
  if (process.env.PHANYX_HISTORICO_IMPORTADO !== "true") {
    return NextResponse.json({ habilitado: false, notas: [], proxima: null }, { headers });
  }

  const cursor = new URL(req.url).searchParams.get("antes");
  const antes = cursor === null ? undefined : Number(cursor);
  if (antes !== undefined && (!Number.isSafeInteger(antes) || antes < 1)) {
    return NextResponse.json({ codigo: "PAGINA_INVALIDA" }, { status: 400, headers });
  }

  try {
    const instituicaoId = user.instituicaoId;
    const notas = await prisma.notaHistoricaImportada.findMany({
      where: {
        instituicaoId,
        visivelAlunoEm: { lte: new Date() },
        ...(antes ? { id: { lt: antes } } : {}),
        itemMatricula: {
          instituicaoId,
          disciplina: { instituicaoId },
          matricula: {
            instituicaoId,
            excluidaEm: null,
            aluno: { instituicaoId, userId: user.id },
          },
        },
      },
      select: {
        id: true, valor: true, escalaMaxima: true, dataCorte: true,
        itemMatricula: { select: { disciplina: { select: { nome: true } } } },
      },
      orderBy: { id: "desc" },
      take: TAMANHO_PAGINA + 1,
    });
    const pagina = notas.slice(0, TAMANHO_PAGINA);
    return NextResponse.json({
      habilitado: true,
      notas: pagina.map(n => ({
        id: n.id,
        valor: n.valor.toString(),
        escalaMaxima: n.escalaMaxima.toString(),
        dataCorte: n.dataCorte.toISOString().slice(0, 10),
        disciplina: n.itemMatricula.disciplina.nome,
      })),
      proxima: notas.length > TAMANHO_PAGINA ? pagina[pagina.length - 1].id : null,
    }, { headers });
  } catch {
    return NextResponse.json({ codigo: "ERRO_CONSULTA_HISTORICO_IMPORTADO" }, { status: 500, headers });
  }
}
