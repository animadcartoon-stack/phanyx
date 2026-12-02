import type { Prisma } from "@prisma/client";
import { ErroIntegridadeAcademica } from "./integridade-ofertas";

export async function vincularDisciplinaNaGrade(
  tx: Prisma.TransactionClient,
  instituicaoId: number,
  disciplinaId: number,
  cursoId: number | null | undefined,
  semestre: number | null | undefined,
) {
  if (
    !cursoId ||
    typeof semestre !== "number" ||
    !Number.isInteger(semestre) ||
    semestre <= 0
  ) {
    throw new ErroIntegridadeAcademica("ETAPA_INVALIDA");
  }

  const curso = await tx.curso.findFirst({
    where: {
      id: cursoId,
      instituicaoId,
      ativo: true,
      excluidoEm: null,
    },
    select: {
      id: true,
      organizacaoCurricular: true,
      quantidadeSemestres: true,
      matriculaDiretaTurma: true,
      publicacaoRedeDestino: {
        select: { id: true },
      },
    },
  });

  if (!curso) {
    throw new ErroIntegridadeAcademica("CURSO_INVALIDO");
  }

  if (
    curso.organizacaoCurricular !== "SEMESTRAL" ||
    curso.matriculaDiretaTurma ||
    curso.publicacaoRedeDestino ||
    (curso.quantidadeSemestres &&
      semestre > curso.quantidadeSemestres)
  ) {
    throw new ErroIntegridadeAcademica("GRADE_INCOMPATIVEL");
  }

  const disciplina = await tx.disciplina.findFirst({
    where: {
      id: disciplinaId,
      instituicaoId,
      cursoId,
      semestre,
      ativo: true,
    },
    select: { id: true },
  });

  if (!disciplina) {
    throw new ErroIntegridadeAcademica("DISCIPLINAS_INVALIDAS");
  }

  const etapa = await tx.cursoSemestre.findFirst({
    where: {
      cursoId,
      instituicaoId,
      numero: semestre,
      organizacaoCurricular: "SEMESTRAL",
    },
    select: { id: true },
  });

  if (!etapa) {
    throw new ErroIntegridadeAcademica("ETAPA_INVALIDA");
  }

  const resultado = await tx.cursoSemestreDisciplina.createMany({
    data: [{
      instituicaoId,
      cursoSemestreId: etapa.id,
      disciplinaId,
    }],
    skipDuplicates: true,
  });

  return resultado.count > 0;
}
