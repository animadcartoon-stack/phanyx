import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken, isAdminLike } from "@/lib/server-auth";
import { notaDeProvaLiberada } from "@/lib/academico/boletim-indicador";

export const dynamic = "force-dynamic";

function responder(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  try {
    const user = await getUserFromToken();
    if (!user) return responder({ codigo: "NAO_AUTENTICADO" }, 401);
    if (!user.instituicaoId || !isAdminLike(user.role)) return responder({ codigo: "SEM_PERMISSAO" }, 403);
    const instituicaoId = user.instituicaoId;
    const turmaParam = new URL(request.url).searchParams.get("turmaId");
    if (turmaParam === null) {
      const turmas = await prisma.turma.findMany({
        where: { instituicaoId },
        orderBy: [{ nome: "asc" }, { id: "asc" }],
        select: { id: true, nome: true, codigo: true },
      });
      return responder({ turmas });
    }

    const turmaId = /^\d+$/.test(turmaParam) ? Number(turmaParam) : NaN;
    if (!Number.isInteger(turmaId) || turmaId < 1 || turmaId > 2147483647) {
      return responder({ codigo: "TURMA_INVALIDA" }, 400);
    }
    const turma = await prisma.turma.findFirst({
      where: { id: turmaId, instituicaoId },
      select: { id: true },
    });
    if (!turma) return responder({ codigo: "TURMA_INDISPONIVEL" }, 404);

    const [tentativas, entregas] = await Promise.all([
      prisma.tentativaProva.findMany({
        where: { instituicaoId, aluno: { instituicaoId }, finalizada: true,
          prova: { instituicaoId, turmaId } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true, alunoId: true, provaId: true, notaFinal: true, finalizada: true,
          aluno: { select: { nome: true } },
          prova: { select: { titulo: true, notaMaxima: true, notaDisponivelEm: true, mostrarNotaAoFinal: true } },
        },
      }),
      prisma.entregaAtividade.findMany({
        where: { instituicaoId, aluno: { instituicaoId }, nota: { not: null },
          atividade: { instituicaoId, turmaId } },
        orderBy: [{ entregueEm: "desc" }, { id: "desc" }],
        select: {
          id: true, nota: true, aluno: { select: { nome: true } },
          atividade: { select: { titulo: true, notaMaxima: true } },
        },
      }),
    ]);

    const agora = new Date();
    const vistos = new Set<string>();
    const provas = tentativas.flatMap((item) => {
      const chave = `${item.alunoId}:${item.provaId}`;
      if (vistos.has(chave)) return [];
      vistos.add(chave);
      return [{
        id: `prova-${item.id}`, tipo: "PROVA", aluno: item.aluno.nome,
        titulo: item.prova.titulo, nota: item.notaFinal, notaMaxima: item.prova.notaMaxima,
        liberada: notaDeProvaLiberada({ ...item, ...item.prova }, agora),
      }];
    });
    const atividades = entregas.map((item) => ({
      id: `atividade-${item.id}`, tipo: "ATIVIDADE", aluno: item.aluno.nome,
      titulo: item.atividade.titulo, nota: item.nota, notaMaxima: item.atividade.notaMaxima, liberada: true,
    }));
    return responder({ registros: [...provas, ...atividades] });
  } catch {
    return responder({ codigo: "ERRO_CONSULTA_NOTAS" }, 500);
  }
}

// Lançamento e correção pertencem ao fluxo de atividades/provas do docente autorizado.
export function POST() {
  return NextResponse.json({ codigo: "CORRECAO_NO_PORTAL_DOCENTE" }, {
    status: 405,
    headers: { Allow: "GET, HEAD, OPTIONS", "Cache-Control": "no-store" },
  });
}
