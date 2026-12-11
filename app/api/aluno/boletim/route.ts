import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { indicadorNotasLiberadas, notaDeProvaLiberada } from "@/lib/academico/boletim-indicador";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getUserFromToken();
    if (!user || user.role !== "ALUNO" || !user.instituicaoId) {
      return NextResponse.json({ codigo: "NAO_AUTORIZADO" }, { status: 401 });
    }
    const aluno = await prisma.aluno.findFirst({
      where: { userId: user.id, instituicaoId: user.instituicaoId },
      select: { id: true, userId: true, instituicaoId: true },
    });

    if (!aluno) {
      return NextResponse.json(
        { error: "Perfil de aluno não encontrado" },
        { status: 404 }
      );
    }

    const tentativas: any[] = await prisma.tentativaProva.findMany({
      where: {
        alunoId: aluno.id,
        instituicaoId: aluno.instituicaoId,
        prova: { instituicaoId: aluno.instituicaoId, turma: { instituicaoId: aluno.instituicaoId } },
        finalizada: true,
      },
      include: {
        prova: {
          include: {
            disciplina: true,
            turma: {
  include: {
    disciplinas: {
      include: {
        disciplina: true,
      },
    },
  },
},
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const entregasAtividades: any[] = await prisma.entregaAtividade.findMany({
  where: {
    alunoId: aluno.id,
    instituicaoId: aluno.instituicaoId,
    atividade: { instituicaoId: aluno.instituicaoId, turma: { instituicaoId: aluno.instituicaoId } },
    nota: {
      not: null,
    },
  },
  include: {
    atividade: {
      include: {
        disciplina: true,
        turma: {
          include: {
            disciplinas: {
              include: {
                disciplina: true,
              },
            },
          },
        },
      },
    },
  },
  orderBy: {
    entregueEm: "desc",
  },
});

    const provasMap = new Map<number, any>();

    for (const tentativa of tentativas) {
      const provaId = tentativa.provaId;

      if (!provasMap.has(provaId)) {
        provasMap.set(provaId, tentativa);
      }
    }

    const tentativasUnicas = Array.from(provasMap.values());

    const disciplinasMap = new Map<number, any>();

    const agora = new Date();
    for (const tentativa of tentativasUnicas) {
      const disciplina = tentativa.prova?.disciplina;
      if (!disciplina) continue;

      const disciplinaId = disciplina.id;

      if (!disciplinasMap.has(disciplinaId)) {
        disciplinasMap.set(disciplinaId, {
          disciplinaId,
          disciplinaNome:
            disciplina.nome ||
            disciplina.titulo ||
            `Disciplina ${disciplina.id}`,
          provas: [],
          });
      }

      const item = disciplinasMap.get(disciplinaId);

      const notaLiberada = notaDeProvaLiberada({
        finalizada: tentativa.finalizada,
        notaFinal: tentativa.notaFinal,
        mostrarNotaAoFinal: tentativa.prova?.mostrarNotaAoFinal,
        notaDisponivelEm: tentativa.prova?.notaDisponivelEm,
      }, agora);

      item.provas.push({
        tentativaId: tentativa.id,
        provaId: tentativa.provaId,
        titulo: tentativa.prova?.titulo || `Prova ${tentativa.provaId}`,
        nota: notaLiberada ? tentativa.notaFinal : null,
        notaLiberada,
        notaDisponivelEm: tentativa.prova?.notaDisponivelEm ?? null,
        notaMaxima: tentativa.prova?.notaMaxima ?? 10,
        finalizada: tentativa.finalizada,
        startedAt: tentativa.startedAt,
        finishedAt: tentativa.finishedAt,
        status:
          tentativa.finalizada === true ? "FINALIZADA" : "EM_ANDAMENTO",
      });
    }

    for (const entrega of entregasAtividades) {
  const disciplina =
    entrega.atividade?.disciplina ||
    entrega.atividade?.turma?.disciplinas?.[0]?.disciplina;

  if (!disciplina) continue;

  const disciplinaId = disciplina.id;

  if (!disciplinasMap.has(disciplinaId)) {
    disciplinasMap.set(disciplinaId, {
      disciplinaId,
      disciplinaNome:
        disciplina.nome ||
        disciplina.titulo ||
        `Disciplina ${disciplina.id}`,
      provas: [],
    });
  }

  const item = disciplinasMap.get(disciplinaId);

  item.provas.push({
    tentativaId: `atividade-${entrega.id}`,
    provaId: entrega.atividadeId,
    tipo: "ATIVIDADE",
    titulo: entrega.atividade?.titulo || `Atividade ${entrega.atividadeId}`,
    nota: entrega.nota,
    notaLiberada: true,
    notaDisponivelEm: null,
    notaMaxima: entrega.atividade?.notaMaxima ?? 10,
    finalizada: true,
    startedAt: entrega.createdAt,
    finishedAt: entrega.entregueEm,
    status: "FINALIZADA",
    feedback: entrega.feedback || null,
  });
}

    const boletim = Array.from(disciplinasMap.values()).map((item) => ({
      ...item,
      ...indicadorNotasLiberadas(item.provas),
    }));
    const indicadorGeral = indicadorNotasLiberadas(boletim.flatMap((item) => item.provas));

    return NextResponse.json({
      aluno: {
        id: aluno.id,
        userId: aluno.userId,
      },
      totalDisciplinas: boletim.length,
      indicadorGeral,
      boletim,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ codigo: "ERRO_CONSULTA_BOLETIM" }, { status: 500 });
  }
}
