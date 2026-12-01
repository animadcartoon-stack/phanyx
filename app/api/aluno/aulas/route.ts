import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const aluno = await prisma.aluno.findFirst({
      where: {
        userId: user.id,
        instituicaoId: user.instituicaoId,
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

    const matriculas = await prisma.matricula.findMany({
      where: {
        alunoId: aluno.id,
        instituicaoId: user.instituicaoId,
      status: {
          not: "CANCELADA",
        },
        excluidaEm: null,
        },
      include: {
        curso: true,
        itens: {
          where: {
            instituicaoId: user.instituicaoId,
            status: {
              in: ["A_CURSAR", "EM_CURSO"] as any,
            },
          },
          include: {
            disciplina: true,
            turma: {
              include: {
                aulas: {
                  where: {
                    instituicaoId: user.instituicaoId,
                    publicada: true,

                  },
                  include: {
                    presencas: {
                      where: {
                        alunoId: aluno.id,
                        instituicaoId: user.instituicaoId,
                      },
                    },
                  },
                  orderBy: {
                    id: "asc",
                  },
                },
              },
            },
          },
          orderBy: {
            id: "asc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const itensOriginais = matriculas.flatMap(
      matricula => matricula.itens || []
    );

    const todosItens =
      await filtrarVinculosAcademicosAluno<
        (typeof matriculas)[number]["itens"][number]
      >(
        prisma,
        user.instituicaoId,
        itensOriginais
      );

    const disciplinas =
      todosItens
        ?.map((item) => {
          const turma = item.turma;
          const disciplina = item.disciplina;
          if (!turma || !disciplina) return null;

          const aulasDaDisciplina = turma.aulas.filter(
            (aula) => aula.disciplinaId === disciplina.id
          );

          const totalAulas = aulasDaDisciplina.length;
          const totalPresencas = aulasDaDisciplina.filter(
            (aula) => (aula.presencas?.length || 0) > 0
          ).length;

          const bloqueadaPorAulas = totalAulas === 0;

          return {
            id: disciplina.id,
            nome: disciplina.nome,
            turmaId: turma.id,
            turmaNome: turma.nome,
            totalAulas,
            totalPresencas,
            bloqueadaPorAulas,
            codigoBloqueio: bloqueadaPorAulas
              ? "AULAS_NAO_PUBLICADAS"
              : null,

            // Mantido temporariamente para compatibilidade com as páginas atuais.
            mensagemBloqueio: null,
            aulas: aulasDaDisciplina.map((aula) => ({
              id: aula.id,
              titulo: aula.titulo,
              presenca: aula.presencas?.[0]
                ? {
                  id: aula.presencas[0].id,
                  status: aula.presencas[0].status,
                  observacao: aula.presencas[0].observacao,
                }
                : null,
            })),
          };
        })
        .filter(Boolean) || [];

    return NextResponse.json({
      curso: matriculas?.[0]?.curso || null,
      disciplinas,
    });
  } catch (error) {
    console.error("Erro ao buscar aulas do aluno:", error);

    return NextResponse.json(
      { error: "Erro ao buscar aulas" },
      { status: 500 }
    );
  }
}
