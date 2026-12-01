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
  turmaIds: number[]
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

    if (!etapasPorOferta.has(chave)) continue;

    vinculos.push({
      turmaId: item.turmaId,
      etapaNumero: etapasPorOferta.get(chave) ?? null,
      alunoId: item.matricula.alunoId,
    });
  }

  return agruparOcupacaoAcademica(vinculos);
}
