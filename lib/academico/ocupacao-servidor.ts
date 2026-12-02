import type { Prisma } from "@prisma/client";

import { etapaDaOferta } from "./organizacao";
import { ofertaCorrespondeEtapa } from "./oferta-por-etapa";

import {
  agruparOcupacaoAcademica,
  type VinculoOcupacaoAcademica,
} from "./ocupacao-por-etapa";

type BancoOcupacao = Pick<
  Prisma.TransactionClient,
  "turmaDisciplina" | "itemMatricula"
>;

export async function consultarOcupacaoPorEtapa(
  db: BancoOcupacao,
  instituicaoId: number,
  turmaIds: number[],
  matriculaIdIgnorada?: number
): Promise<Map<string, Set<number>>> {
  const ids = [...new Set(turmaIds)];

  if (!ids.length) return new Map();

  const [ofertas, itens] = await Promise.all([
    db.turmaDisciplina.findMany({
      where: {
        instituicaoId,
        turmaId: { in: ids },
        turma: { instituicaoId },
        disciplina: { instituicaoId },
      },
      select: {
        instituicaoId: true,
        turmaId: true,
        disciplinaId: true,
        turmaSemestreId: true,
        turma: {
          select: {
            id: true,
            instituicaoId: true,
            organizacaoCurricular: true,
            etapaNumero: true,
            semestre: true,
          },
        },
        turmaSemestre: {
          select: {
            id: true,
            instituicaoId: true,
            turmaId: true,
            numero: true,
            organizacaoCurricular: true,
          },
        },
      },
    }),

    db.itemMatricula.findMany({
      where: {
        instituicaoId,
        turmaId: { in: ids },
        status: {
          in: ["A_CURSAR", "EM_CURSO"],
        },
        matricula: {
          instituicaoId,
          excluidaEm: null,
          canceladaEm: null,
          ...(matriculaIdIgnorada !== undefined
            ? { id: { not: matriculaIdIgnorada } }
            : {}),
          status: {
            notIn: [
              "CANCELADA",
              "TRANCADA",
              "CONCLUIDA",
              "SUSPENSA",
            ],
          },
        },
      },
      select: {
        turmaId: true,
        disciplinaId: true,
        matricula: {
          select: {
            alunoId: true,
          },
        },
      },
    }),
  ]);

  const etapasPorOferta = new Map<
    string,
    number | null
  >();

  for (const oferta of ofertas) {
    const etapa =
      oferta.turmaSemestreId != null
        ? oferta.turmaSemestre?.numero ?? null
        : etapaDaOferta(oferta.turma);

    if (
      etapa !== null &&
      !ofertaCorrespondeEtapa(
        oferta,
        instituicaoId,
        etapa
      )
    ) {
      continue;
    }

    if (
      oferta.turmaSemestreId != null &&
      etapa === null
    ) {
      continue;
    }

    etapasPorOferta.set(
      `${oferta.turmaId}:${oferta.disciplinaId}`,
      etapa
    );
  }

  const vinculos: VinculoOcupacaoAcademica[] = [];

  for (const item of itens) {
    const chave =
      `${item.turmaId}:${item.disciplinaId}`;

    if (!etapasPorOferta.has(chave)) {
      throw new Error("OCUPACAO_ACADEMICA_INCONSISTENTE");
    }

    vinculos.push({
      turmaId: item.turmaId,
      etapaNumero: etapasPorOferta.get(chave) ?? null,
      alunoId: item.matricula.alunoId,
    });
  }

  return agruparOcupacaoAcademica(vinculos);
}

export async function consultarOcupacaoComReservas(
  db: BancoOcupacao & Pick<
    Prisma.TransactionClient,
    "rematriculaSemestralItem"
  >,
  instituicaoId: number,
  turmaIds: number[],
  matriculaIdIgnorada?: number
): Promise<Map<string, Set<number>>> {
  const ids = [...new Set(turmaIds)];

  if (!ids.length) return new Map();

  const ocupacoes = await consultarOcupacaoPorEtapa(
    db,
    instituicaoId,
    ids,
    matriculaIdIgnorada
  );

  const reservas = await db.rematriculaSemestralItem.findMany({
    where: {
      instituicaoId,
      rematricula: {
        instituicaoId,
        matriculaGeradaId: null,
        status: {
          in: ["ENVIADA", "EM_ANALISE", "APROVADA"],
        },
      },
      turmaDisciplina: {
        instituicaoId,
        turmaId: { in: ids },
        turma: { instituicaoId },
        disciplina: { instituicaoId },
      },
    },
    select: {
      disciplinaId: true,
      rematricula: {
        select: {
          alunoId: true,
        },
      },
      turmaDisciplina: {
        select: {
          instituicaoId: true,
          turmaId: true,
          disciplinaId: true,
          turmaSemestreId: true,
          turma: {
            select: {
              id: true,
              instituicaoId: true,
              organizacaoCurricular: true,
              etapaNumero: true,
              semestre: true,
            },
          },
          turmaSemestre: {
            select: {
              id: true,
              instituicaoId: true,
              turmaId: true,
              numero: true,
              organizacaoCurricular: true,
            },
          },
        },
      },
    },
  });

  const vinculos: VinculoOcupacaoAcademica[] = [];

  for (const reserva of reservas) {
    const oferta = reserva.turmaDisciplina;

    if (reserva.disciplinaId !== oferta.disciplinaId) {
      throw new Error("RESERVA_ACADEMICA_INCONSISTENTE");
    }

    const etapa =
      oferta.turmaSemestreId != null
        ? oferta.turmaSemestre?.numero ?? null
        : etapaDaOferta(oferta.turma);

    if (
      (oferta.turmaSemestreId != null && etapa === null) ||
      (etapa !== null &&
        !ofertaCorrespondeEtapa(
          oferta,
          instituicaoId,
          etapa
        ))
    ) {
      throw new Error("ETAPA_DA_RESERVA_INCONSISTENTE");
    }

    vinculos.push({
      turmaId: oferta.turmaId,
      etapaNumero: etapa,
      alunoId: reserva.rematricula.alunoId,
    });
  }

  const reservasAgrupadas =
    agruparOcupacaoAcademica(vinculos);

  for (const [chave, alunos] of reservasAgrupadas) {
    const ocupantes =
      ocupacoes.get(chave) ?? new Set<number>();

    for (const alunoId of alunos) {
      ocupantes.add(alunoId);
    }

    ocupacoes.set(chave, ocupantes);
  }

  return ocupacoes;
}
