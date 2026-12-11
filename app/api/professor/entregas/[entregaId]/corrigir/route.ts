import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { corrigirEntregaSchema } from "@/lib/validators/atividade";
import { atividadePertenceAoProfessor } from "@/lib/services/atividadeProfessor.service";
import { solicitarReanalisePorAlteracaoAcademica } from "@/lib/student-success/solicitar-reanalise-por-alteracao-academica";

export async function PATCH(
  req: NextRequest,
  ctx: { params: { entregaId: string } }
) {
  try {
    const user = await getUserFromToken();
    if (!user) return NextResponse.json({ codigo: "NAO_AUTENTICADO" }, { status: 401 });
    if (user.role !== "PROFESSOR" || !user.instituicaoId) {
      return NextResponse.json({ codigo: "SEM_PERMISSAO" }, { status: 403 });
    }
    const instituicaoId = user.instituicaoId;
    const professor = await prisma.professor.findFirst({
      where: { userId: user.id, instituicaoId, ativo: true },
      select: { id: true },
    });
    if (!professor) return NextResponse.json({ codigo: "SEM_PERMISSAO" }, { status: 403 });

    const entregaId = Number(ctx.params.entregaId);

    if (
      !Number.isInteger(entregaId) || entregaId <= 0 || entregaId > 2147483647
    ) {
      return NextResponse.json(
        { codigo: "ENTREGA_INVALIDA" },
        { status: 400 }
      );
    }

    const entrega =
      await prisma.entregaAtividade.findFirst({
        where: {
          id: entregaId,
          instituicaoId,
          aluno: { instituicaoId },
          atividade: { instituicaoId },
        },
        include: {
          atividade: true,
        },
      });

    if (!entrega) {
      return NextResponse.json(
        { codigo: "ENTREGA_INDISPONIVEL" },
        { status: 404 }
      );
    }

    try {
      await atividadePertenceAoProfessor({
        atividadeId: entrega.atividadeId,
        professorId: professor.id,
        instituicaoId,
      });
    } catch {
      return NextResponse.json(
        { codigo: "ENTREGA_INDISPONIVEL" },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ codigo: "NOTA_INVALIDA" }, { status: 400 });
    }

    const parsed =
      corrigirEntregaSchema.safeParse({
        nota: body.nota,
        feedback:
          body.feedback ?? "",
      });

    if (!parsed.success) {
      return NextResponse.json(
        {
          codigo: "NOTA_INVALIDA",
          details:
            parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const notaMaxima = entrega.atividade.notaMaxima;
    if (!Number.isFinite(notaMaxima) || notaMaxima <= 0) {
      return NextResponse.json({ codigo: "ESCALA_INVALIDA" }, { status: 409 });
    }
    if (parsed.data.nota > notaMaxima) {
      return NextResponse.json(
        {
          codigo: "NOTA_ACIMA_MAXIMA",
          notaMaxima,
        },
        { status: 400 }
      );
    }

    const updated =
      await prisma.entregaAtividade.update({
        where: {
          id: entregaId,
        },
        data: {
          nota: parsed.data.nota,
          feedback:
            parsed.data.feedback || null,
          corrigidaEm: new Date(),
        },
      });

    /*
     * Uma correcao altera o desempenho academico
     * e deve solicitar nova analise do Student Success.
     *
     * Uma eventual falha nessa reanalise nao deve
     * desfazer nem impedir a correcao da entrega.
     */
    try {
      await solicitarReanalisePorAlteracaoAcademica({
        instituicaoId,

        alunoIds: [
          entrega.alunoId,
        ],

        executadoPorId:
          user.id,
      });
    } catch (error) {
      console.error(
        "[STUDENT_SUCCESS_CORRECAO_ATIVIDADE_REANALISE]",
        error
      );
    }

    return NextResponse.json(
      updated
    );
  } catch {
    return NextResponse.json({ codigo: "ERRO_CORRIGIR_ENTREGA" }, { status: 500 });
  }
}
