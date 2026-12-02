import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuth, assertAluno } from "@/lib/auth/getAuth";

export async function GET(
  req: NextRequest,
  ctx: { params: { id: string } }
) {
  try {
    const auth = getAuth(req);
    assertAluno(auth);

    const disciplinaId = Number(ctx.params.id);

    const { searchParams } = new URL(req.url);
    const turmaId = Number(searchParams.get("turmaId"));

    if (!Number.isFinite(disciplinaId) || disciplinaId <= 0) {
      return NextResponse.json(
        { error: "Disciplina inválida" },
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
    nome: true,
  },
});

    if (!aluno) {
      return NextResponse.json(
        { error: "Aluno não encontrado" },
        { status: 404 }
      );
    }

    const matricula = await prisma.matricula.findFirst({
  where: {
    alunoId: aluno.id,
    instituicaoId: auth.instituicaoId,
  status: {
      not: "CANCELADA",
    },
    excluidaEm: null,
    },
  include: {
    itens: {
      where: {
        disciplinaId,
        instituicaoId: auth.instituicaoId,
        status: {
          in: ["A_CURSAR", "EM_CURSO"] as any,
        },
        ...(Number.isFinite(turmaId) && turmaId > 0 ? { turmaId } : {}),
      },
      select: {
        id: true,
        status: true,
        disciplinaId: true,
        turmaId: true,
      },
    },
  },
  orderBy: {
    createdAt: "desc",
  },
});

const itemMatricula = matricula?.itens?.[0];

    const turmaIdDaMatricula = (itemMatricula as any)?.turmaId;

    if (!itemMatricula) {
      return NextResponse.json(
        { error: "Disciplina não vinculada ao aluno" },
        { status: 403 }
      );
    }

    const vinculosPermitidos =
      await filtrarVinculosAcademicosAluno(
        prisma,
        auth.instituicaoId,
        [itemMatricula]
      );

    if (!vinculosPermitidos.length) {
      return NextResponse.json(
        { error: "Oferta academica indisponivel" },
        { status: 403 }
      );
    }

    const disciplina = await prisma.disciplina.findFirst({
      where: {
        id: disciplinaId,
        instituicaoId: auth.instituicaoId,
      },
      include: {
  aulas: {
    where: {
      turmaId: turmaIdDaMatricula,
      instituicaoId: auth.instituicaoId,
      publicada: true,
    },
    orderBy: [
      { ordem: "asc" },
      { id: "asc" },
    ],
    select: {
      id: true,
      titulo: true,
      descricao: true,
      duracaoMin: true,
      ordem: true,
      videoUrl: true,
      materiais: true,
    },
  },
},
    });

    if (!disciplina) {
      return NextResponse.json(
        { error: "Disciplina não encontrada" },
        { status: 404 }
      );
    }

    const progresso = await prisma.progressoAula.findMany({
      where: {
        alunoId: aluno.id,
        instituicaoId: auth.instituicaoId,
        aula: {
          disciplinaId,
          turmaId: turmaIdDaMatricula,
          instituicaoId: auth.instituicaoId,
        },
      },
      select: {
        id: true,
        aulaId: true,
        concluida: true,
        tempoAssistidoSegundos: true,
        concluidaEm: true,
      },
    });

    return NextResponse.json({
      id: disciplina.id,
      nome: disciplina.nome,
      descricao: disciplina.descricao,
      aulas: disciplina.aulas,
      progresso,
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Erro ao carregar disciplina do aluno" },
      { status: 401 }
    );
  }
}
