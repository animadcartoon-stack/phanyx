import type { Prisma } from "@prisma/client";
import { etapaDaOferta } from "./organizacao";
import { ofertaDisponivelParaConsulta } from "./escopo-etapas-turma";

type VinculoAcademico = {
  turmaId: number;
  disciplinaId: number;
};

export async function filtrarVinculosAcademicosAluno<
  T extends VinculoAcademico
>(
  db: Pick<Prisma.TransactionClient, "turmaDisciplina">,
  instituicaoId: number,
  vinculosOperacionais: T[],
): Promise<T[]> {
  if (!vinculosOperacionais.length) return [];

    const ofertasVinculadas = await db.turmaDisciplina.findMany({
      where: {
        instituicaoId: instituicaoId,
        OR: vinculosOperacionais.map(item => ({
          turmaId: item.turmaId,
          disciplinaId: item.disciplinaId,
        })),
      },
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

    const ofertasFuturas = new Set<string>();

    for (const oferta of ofertasVinculadas) {
      const atual = etapaDaOferta(oferta.turma);
      const etapa = oferta.turmaSemestre;

      const inconsistente =
        oferta.turma.instituicaoId !== instituicaoId ||
        (oferta.turmaSemestreId != null && (
          !etapa ||
          etapa.instituicaoId !== instituicaoId ||
          etapa.turmaId !== oferta.turmaId ||
          etapa.organizacaoCurricular !== oferta.turma.organizacaoCurricular ||
          atual === null ||
          !Number.isSafeInteger(etapa.numero) ||
          etapa.numero <= 0
        ));

      if (
        inconsistente ||
        !ofertaDisponivelParaConsulta(atual, etapa?.numero)
      ) {
        ofertasFuturas.add(
          `${oferta.turmaId}:${oferta.disciplinaId}`
        );
      }
    }

    const vinculosVisiveis = vinculosOperacionais.filter(
      item => !ofertasFuturas.has(
        `${item.turmaId}:${item.disciplinaId}`
      )
    );


  return vinculosVisiveis;
}
