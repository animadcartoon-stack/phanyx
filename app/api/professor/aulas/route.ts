import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { montarFiltroEscopoDocenteProtegido } from "@/lib/professor-escopo-academico";

export const dynamic = "force-dynamic";

function inicioDoDia(data: Date) {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function GET(req: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || String(user.role).toUpperCase() !== "PROFESSOR") {
      return NextResponse.json({ error: "NAO_AUTORIZADO" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filtros: { disciplinaId?: number; turmaId?: number } = {};
    for (const campo of ["disciplinaId", "turmaId"] as const) {
      const valor = searchParams.get(campo);
      if (valor === null) continue;

      const id = Number(valor);
      if (!/^\d+$/.test(valor) || id <= 0 || id > 2_147_483_647) {
        return NextResponse.json({ error: "FILTRO_INVALIDO" }, { status: 400 });
      }

      filtros[campo] = id;
    }

    const professor = await prisma.professor.findFirst({
      where: {
        userId: user.id,
        instituicaoId: user.instituicaoId,
      },
      select: {
        id: true,
        nome: true,
      },
    });

    if (!professor) {
      return NextResponse.json(
        { error: "Professor não encontrado" },
        { status: 404 }
      );
    }

    const hoje = inicioDoDia(new Date());

    const substituicoesAtivas = await prisma.substituicaoDocente.findMany({
      where: {
        instituicaoId: user.instituicaoId,
        professorSubstitutoId: professor.id,
        status: {
          notIn: ["CANCELADA", "ENCERRADA", "SUSPENSA"],
        },
        dataInicio: {
          lte: hoje,
        },
        OR: [
          {
            dataFim: null,
          },
          {
            dataFim: {
              gte: hoje,
            },
          },
        ],
      },
      select: {
        id: true,
        professorTitularId: true,
        turmaId: true,
        disciplinaId: true,
        dataInicio: true,
        dataFim: true,
        professorTitular: {
          select: {
            id: true,
            nome: true,
          },
        },
      },
    });

    const filtrosSubstituicao = substituicoesAtivas.map((sub) => ({
      turmaId: sub.turmaId,
      disciplinaId: sub.disciplinaId,
    }));

    const vinculosDocentes = await prisma.turmaDisciplina.findMany({
      where: {
        instituicaoId: user.instituicaoId,
        ...filtros,
        OR: [
          { professorId: professor.id },
          { professorId: null, turma: { professorId: professor.id } },
        ],
      },
      select: { turmaId: true, disciplinaId: true },
      distinct: ["turmaId", "disciplinaId"],
    });

    const where: Prisma.AulaWhereInput = {
      dataEncontro: null,
      instituicaoId: user.instituicaoId,
      ...filtros,
      OR: [
        {
          disciplina: {
            instituicaoId: user.instituicaoId,
            OR: [
              { professorId: professor.id },
              {
                professoresHabilitados: {
                  some: {
                    professorId: professor.id,
                  },
                },
              },
            ],
          },
        },
        ...vinculosDocentes,
        ...filtrosSubstituicao,
      ],
    };

    if (searchParams.get("opcoes") === "1") {
      const filtroOfertas = await montarFiltroEscopoDocenteProtegido({
        instituicaoId: user.instituicaoId,
        professorId: professor.id,
      });
      const selecao = {
        turma: { select: { id: true, nome: true } },
        disciplina: { select: { id: true, nome: true } },
      } as const;
      const [comAulas, ofertas] = await Promise.all([
        prisma.aula.findMany({
          where,
          distinct: ["disciplinaId", "turmaId"],
          select: selecao,
        }),
        prisma.turmaDisciplina.findMany({
          where: { ...filtroOfertas, ...filtros },
          distinct: ["disciplinaId", "turmaId"],
          select: selecao,
        }),
      ]);

      return NextResponse.json({ comAulas, ofertas });
    }

    const aulas = await prisma.aula.findMany({
      where,
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        titulo: true,
        ordem: true,
        descricao: true,
        duracaoMin: true,
        videoUrl: true,
        createdAt: true,
        turmaId: true,
        disciplinaId: true,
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
      },
    });

    const aulasComContexto = aulas.map((aula) => {
      const substituicao = substituicoesAtivas.find(
        (sub) =>
          sub.turmaId === aula.turmaId &&
          sub.disciplinaId === aula.disciplinaId
      );

      return {
        ...aula,
        substituicaoAtiva: substituicao
          ? {
              id: substituicao.id,
              professorTitular: substituicao.professorTitular,
              dataInicio: substituicao.dataInicio,
              dataFim: substituicao.dataFim,
            }
          : null,
      };
    });

    return NextResponse.json({
      ok: true,
      professor,
      substituicoesAtivas,
      aulas: aulasComContexto,
    });
  } catch (e: any) {
    console.error("ERRO AO LISTAR AULAS DO PROFESSOR:", e);

    return NextResponse.json(
      { error: e?.message || "Erro ao listar aulas" },
      { status: 500 }
    );
  }
}
