import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { etapaDaOferta } from "@/lib/academico/organizacao";
import { ofertaDisponivelParaConsulta } from "@/lib/academico/escopo-etapas-turma";

export type ParTurmaDisciplinaProfessor = {
  turmaId: number;
  disciplinaId: number;
};

type ParametrosEscopoProfessor = {
  instituicaoId: number;
  professorId: number;
  referencia?: Date;
};

const STATUS_SUBSTITUICAO_INATIVOS = [
  "CANCELADA",
  "ENCERRADA",
  "SUSPENSA",
];

export async function obterSubstituicoesAtivasProfessor({
  instituicaoId,
  professorId,
  referencia = new Date(),
}: ParametrosEscopoProfessor): Promise<ParTurmaDisciplinaProfessor[]> {
  const hoje = new Date(referencia);
  hoje.setHours(0, 0, 0, 0);

  return prisma.substituicaoDocente.findMany({
    where: {
      instituicaoId,
      professorSubstitutoId: professorId,
      status: {
        notIn: STATUS_SUBSTITUICAO_INATIVOS,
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
      turmaId: true,
      disciplinaId: true,
    },
  });
}

export function montarFiltroTurmaDisciplinaProfessor({
  instituicaoId,
  professorId,
  substituicoes = [],
}: {
  instituicaoId: number;
  professorId: number;
  substituicoes?: ParTurmaDisciplinaProfessor[];
}): Prisma.TurmaDisciplinaWhereInput {
  return {
    instituicaoId,

    OR: [
      /*
       * Regra principal:
       * professor atribuido especificamente a esta disciplina
       * dentro desta turma.
       */
      {
        professorId,
      },

      /*
       * Se a oferta nao possui professor especifico,
       * o professor da turma funciona como padrao.
       */
      {
        professorId: null,
        turma: {
          professorId,
        },
      },

      /*
       * Compatibilidade com estrutura antiga:
       * somente quando nem a oferta nem a turma possuem
       * professor definido.
       */
      {
        professorId: null,
        turma: {
          professorId: null,
        },
        disciplina: {
          professorId,
        },
      },

      /*
       * A substituicao ativa concede acesso somente ao
       * par turma + disciplina correspondente.
       */
      ...substituicoes.map((substituicao) => ({
        turmaId: substituicao.turmaId,
        disciplinaId: substituicao.disciplinaId,
      })),
    ],
  };
}

export async function obterParesTurmaDisciplinaProfessor(
  parametros: ParametrosEscopoProfessor
): Promise<ParTurmaDisciplinaProfessor[]> {
  const substituicoes =
    await obterSubstituicoesAtivasProfessor(parametros);

  const filtro =
    montarFiltroTurmaDisciplinaProfessor({
      instituicaoId: parametros.instituicaoId,
      professorId: parametros.professorId,
      substituicoes,
    });

  const itens = await prisma.turmaDisciplina.findMany({
    where: filtro,
    select: {
      turmaId: true,
      disciplinaId: true,
      turmaSemestreId: true,
      turma: {
        select: {
          instituicaoId: true,
          organizacaoCurricular: true,
          etapaNumero: true,
          semestre: true,
        },
      },
      turmaSemestre: {
        select: {
          instituicaoId: true,
          turmaId: true,
          numero: true,
          organizacaoCurricular: true,
        },
      },
    },
  });

  const pares = new Map<string, ParTurmaDisciplinaProfessor>();

  for (const item of itens) {
    if (item.turma.instituicaoId !== parametros.instituicaoId) {
      continue;
    }

    const etapaAtual = etapaDaOferta(item.turma);
    const etapaVinculada = item.turmaSemestre;

    if (item.turmaSemestreId != null) {
      if (
        !etapaVinculada ||
        etapaVinculada.instituicaoId !== parametros.instituicaoId ||
        etapaVinculada.turmaId !== item.turmaId ||
        etapaVinculada.organizacaoCurricular !== item.turma.organizacaoCurricular ||
        etapaAtual === null ||
        !Number.isSafeInteger(etapaVinculada.numero) ||
        etapaVinculada.numero <= 0
      ) {
        continue;
      }
    }

    if (!ofertaDisponivelParaConsulta(
      etapaAtual,
      etapaVinculada?.numero
    )) {
      continue;
    }

    pares.set(
      `${item.turmaId}:${item.disciplinaId}`,
      {
        turmaId: item.turmaId,
        disciplinaId: item.disciplinaId,
      }
    );
  }

  return Array.from(pares.values());
}

export function criarFiltroParesTurmaDisciplina(
  pares: ParTurmaDisciplinaProfessor[]
): Prisma.TurmaDisciplinaWhereInput[] {
  return pares.map((par) => ({
    turmaId: par.turmaId,
    disciplinaId: par.disciplinaId,
  }));
}

export async function montarFiltroEscopoDocenteProtegido(
  parametros: ParametrosEscopoProfessor
): Promise<Prisma.TurmaDisciplinaWhereInput> {
  const pares = await obterParesTurmaDisciplinaProfessor(
    parametros
  );

  if (pares.length === 0) {
    return {
      instituicaoId: parametros.instituicaoId,
      id: { in: [] },
    };
  }

  return {
    instituicaoId: parametros.instituicaoId,
    turma: {
      instituicaoId: parametros.instituicaoId,
    },
    disciplina: {
      instituicaoId: parametros.instituicaoId,
    },
    OR: criarFiltroParesTurmaDisciplina(pares),
  };
}
