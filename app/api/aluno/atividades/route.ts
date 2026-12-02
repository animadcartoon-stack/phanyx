import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuth, assertAluno } from "@/lib/auth/getAuth";

export async function GET(_req: NextRequest) {
  try {
    const auth = getAuth(_req);
    assertAluno(auth);

    const aluno = await prisma.aluno.findFirst({
      where: {
        userId: auth.userId,
        instituicaoId: auth.instituicaoId,
      },
      select: {
        id: true,
      },
    });

    if (!aluno) {
      return NextResponse.json(
        { error: "Aluno não encontrado" },
        { status: 404 }
      );
    }

    const matriculas = await prisma.matricula.findMany({
      where: {
        alunoId: aluno.id,
        instituicaoId: auth.instituicaoId,
      status: {
          not: "CANCELADA",
        },
        excluidaEm: null,
        },
      select: {
        itens: {
          where: {
            instituicaoId: auth.instituicaoId,
          },
          select: {
            turmaId: true,
            disciplinaId: true,
          },
        },
      },
    });

    const vinculosAutorizados =
      await filtrarVinculosAcademicosAluno(
        prisma,
        auth.instituicaoId,
        matriculas.flatMap(m => m.itens)
      );

    const turmaIds = Array.from(new Set(
      vinculosAutorizados.map(item => item.turmaId)
    ));

    const filtroAtividades = [
      ...vinculosAutorizados.map(item => ({
        turmaId: item.turmaId,
        disciplinaId: item.disciplinaId,
      })),
      {
        turmaId: { in: turmaIds },
        disciplinaId: null,
      },
    ];

    const atividades = await prisma.atividade.findMany({
      where: {
        instituicaoId: auth.instituicaoId,
        OR: filtroAtividades,
        turmaId: { in: turmaIds },
      },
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

  anexos: true,

        entregas: {
          where: {
            alunoId: aluno.id,
          },
          select: {
            id: true,
            texto: true,
            link: true,
            arquivoUrl: true,
            entregueEm: true,
            nota: true,
            feedback: true,
            corrigidaEm: true,
          },
          orderBy: {
            entregueEm: "desc",
          },
        },
      },
      orderBy: {
        prazo: "asc",
      },
    });

    const items = atividades.map((atividade) => {
      const entrega = atividade.entregas[0] || null;

      return {
        id: atividade.id,
        titulo: atividade.titulo,
        descricao: atividade.descricao,
        prazo: atividade.prazo,
        status: atividade.status,
        notaMaxima: atividade.notaMaxima,
        anexos: atividade.anexos || [],
        turmaNome: atividade.turma?.nome || null,
        disciplinaNome:
        atividade.disciplina?.nome ||
        atividade.turma?.disciplinas?.[0]?.disciplina?.nome ||
      null,
        entrega,
      };
    });

    return NextResponse.json({
      ok: true,
      total: items.length,
      items,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Erro ao carregar atividades do aluno" },
      { status: 401 }
    );
  }
}
