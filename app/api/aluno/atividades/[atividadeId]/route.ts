import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuth, assertAluno } from "@/lib/auth/getAuth";

export async function GET(
  req: NextRequest,
  ctx: { params: { atividadeId: string } }
) {
  try {
    const auth = getAuth(req);
    assertAluno(auth);

    const atividadeId = Number(ctx.params.atividadeId);

    if (!Number.isFinite(atividadeId) || atividadeId <= 0) {
      return NextResponse.json(
        { error: "Atividade inválida" },
        { status: 400 }
      );
    }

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

    const atividade = await prisma.atividade.findFirst({
      where: {
        id: atividadeId,
        instituicaoId: auth.instituicaoId,
        OR: filtroAtividades,
        turmaId: {
          in: turmaIds,
        },
        status: "PUBLICADA",
      },
      include: {
        turma: {
          select: {
            id: true,
            nome: true,
          },
        },
        disciplina: {
          select: {
            id: true,
            nome: true,
          },
        },
        anexos: {
          orderBy: {
            createdAt: "asc",
          },
        },
        entregas: {
          where: {
            alunoId: aluno.id,
          },
          orderBy: {
            entregueEm: "desc",
          },
          take: 1,
        },
      },
    });

    if (!atividade) {
      return NextResponse.json(
        { error: "Atividade não encontrada ou indisponível" },
        { status: 404 }
      );
    }

    return NextResponse.json(atividade);
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Erro ao carregar atividade" },
      { status: 401 }
    );
  }
}
