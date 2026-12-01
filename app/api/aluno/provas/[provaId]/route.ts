import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { podeUsarProvas } from "@/lib/permissoesPlano";

export async function GET(
  _req: Request,
  { params }: { params: { provaId: string } }
) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (user.role !== "ALUNO") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    if (!podeUsarProvas(user.plano || "ESSENCIAL")) {
      return NextResponse.json(
        { error: "Recurso disponível apenas nos planos Profissional e Enterprise" },
        { status: 403 }
      );
    }

    const aluno = await prisma.aluno.findFirst({
      where: {
        userId: user.id,
        instituicaoId: user.instituicaoId,
      },
      select: {
        id: true,
        ativo: true,
        statusAluno: true,
      },
    });

    if (!aluno) {
      return NextResponse.json({ error: "Aluno não encontrado" }, { status: 404 });
    }
    if (
      !aluno.ativo ||
      [
        "TRANCADO",
        "TRANSFERIDO",
        "DESLIGADO",
        "FORMADO",
        "CANCELADO",
        "SUSPENSO",
      ].includes(
        String(
          aluno.statusAluno || ""
        ).toUpperCase()
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Seu status acad\u00eamico n\u00e3o permite acessar novas provas.",
        },
        {
          status: 403,
        }
      );
    }

    const provaId =
      Number(params.provaId);

    if (!Number.isFinite(provaId) || provaId <= 0) {
      return NextResponse.json({ error: "Prova inválida" }, { status: 400 });
    }

    const prova = await prisma.prova.findFirst({
      where: {
        id:
          provaId,

        instituicaoId:
          user.instituicaoId,

        ativa:
          true,

        status:
          "PUBLICADA" as any,

        publicadaAt: {
          not:
            null,
        },

        OR: [
          {
            tipoPublico:
              "TURMA",
          },
          {
            tipoPublico:
              "ALUNOS_SELECIONADOS",

            alunosLiberados: {
              some: {
                alunoId:
                  aluno.id,

                instituicaoId:
                  user.instituicaoId,
              },
            },
          },
        ],
      },

      include: {
        questoes: {
          orderBy: {
            ordem: "asc",
          },
          include: {
            alternativas: {
              orderBy: {
                ordem: "asc",
              },
              select: {
                id: true,
                texto: true,
              },
            },
          },
        },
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
    });

    if (!prova) {
      return NextResponse.json(
        {
          error:
            "Prova n\u00e3o encontrada ou indispon\u00edvel",
        },
        {
          status: 404,
        }
      );
    }

    if (!prova.disciplinaId) {
      return NextResponse.json(
        {
          error:
            "A prova n\u00e3o possui disciplina definida.",
        },
        {
          status: 409,
        }
      );
    }

    const vinculoOperacional =
      await prisma.itemMatricula.findFirst({
        where: {
          instituicaoId:
            user.instituicaoId,

          turmaId:
            prova.turmaId,

          disciplinaId:
            prova.disciplinaId,

          status: {
            in: [
              "A_CURSAR",
              "EM_CURSO",
            ] as any,
          },

          matricula: {
            alunoId:
              aluno.id,

            instituicaoId:
              user.instituicaoId,

            status: {
              notIn: [
                "CANCELADA",
                "TRANCADA",
                "CONCLUIDA",
                "SUSPENSA",
              ] as any,
            },

            excluidaEm:
              null,
          },
        },

        select: {
          id: true,
        },
      });

    if (vinculoOperacional && prova.disciplinaId !== null) {
      const vinculosPermitidos =
        await filtrarVinculosAcademicosAluno(
          prisma,
          user.instituicaoId,
          [{
            turmaId: prova.turmaId,
            disciplinaId: prova.disciplinaId,
          }]
        );

      if (!vinculosPermitidos.length) {
        return NextResponse.json(
          { error: "Oferta academica indisponivel" },
          { status: 403 }
        );
      }
    }

    if (!vinculoOperacional) {
      return NextResponse.json(
        {
          error:
            "Acesso acad?mico indispon?vel para esta matr?cula.",
        },
        {
          status: 403,
        }
      );
    }

    const agora = new Date();

    if (prova.disponivelEm && new Date(prova.disponivelEm) > agora) {
      return NextResponse.json(
        { error: "Prova ainda não está disponível." },
        { status: 403 }
      );
    }

    if (prova.expiraEm && new Date(prova.expiraEm) < agora) {
      return NextResponse.json(
        { error: "O prazo desta prova já expirou." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      id: prova.id,
      titulo: prova.titulo,
      notaMaxima: prova.notaMaxima ?? 10,
      ativa: prova.ativa,
      questoes: (prova.questoes ?? []).map((q) => ({
        id: q.id,
        pergunta: q.enunciado ?? "",
        tipo: q.tipo,
        valor: q.valor ?? 1,
        alternativas: (q.alternativas ?? []).map((a) => ({
          id: a.id,
          texto: a.texto,
        })),
      })),
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e.message || "Erro ao buscar prova" },
      { status: 500 }
    );
  }
}
