import type { Prisma } from "@prisma/client";
import { etapaDaOferta } from "./organizacao";
import {
  ErroIntegridadeAcademica,
  idOpcionalOferta,
  idsOferta,
  validarCursoAtivoParaMatricula,
  validarEtapaDoCurso,
  validarDisciplinasDaOferta,
  validarResponsaveisDaOferta,
} from "./integridade-ofertas";

type EntradaProgressao = {
  disciplinaIds: unknown;
  professoresPorDisciplina?: Record<string, unknown>;
};

export async function prepararProximaEtapa(
  tx: Prisma.TransactionClient,
  instituicaoId: number,
  turmaId: number,
  entrada: EntradaProgressao,
) {
  const turma = await tx.turma.findFirst({
    where: {
      id: turmaId,
      instituicaoId,
      ativa: true,
    },
    include: {
      curso: true,
      semestres: {
        where: { instituicaoId },
      },
      disciplinas: {
        where: { instituicaoId },
      },
    },
  });

  if (!turma) {
    throw new ErroIntegridadeAcademica("TURMA_INVALIDA");
  }

  if (
    !turma.cursoId ||
    !turma.curso ||
    turma.curso.matriculaDiretaTurma ||
    turma.organizacaoCurricular !== "SEMESTRAL" ||
    turma.curso.organizacaoCurricular !== "SEMESTRAL"
  ) {
    throw new ErroIntegridadeAcademica("GRADE_INCOMPATIVEL");
  }

  await validarCursoAtivoParaMatricula(
    tx, instituicaoId, turma.cursoId
  );

  const atual = etapaDaOferta(turma);

  if (atual === null) {
    throw new ErroIntegridadeAcademica("ETAPA_INVALIDA");
  }

  const proxima = atual + 1;

  const etapa = await validarEtapaDoCurso(
    tx,
    instituicaoId,
    turma.cursoId,
    proxima,
    "SEMESTRAL"
  );

  if (turma.semestres.some(s => s.numero === proxima)) {
    throw new ErroIntegridadeAcademica("DADOS_ALTERADOS");
  }

  const grade = await tx.cursoSemestre.findFirst({
    where: {
      instituicaoId,
      cursoId: turma.cursoId,
      numero: proxima,
      organizacaoCurricular: "SEMESTRAL",
    },
    include: {
      disciplinas: {
        where: { instituicaoId },
      },
    },
  });

  if (!grade || grade.disciplinas.length === 0) {
    throw new ErroIntegridadeAcademica("GRADE_INCOMPATIVEL");
  }

  const disciplinaIds = idsOferta(entrada.disciplinaIds);

  if (disciplinaIds.length === 0) {
    throw new ErroIntegridadeAcademica("DISCIPLINAS_INVALIDAS");
  }

  const existentes = new Set(
    turma.disciplinas.map(d => d.disciplinaId)
  );

  if (disciplinaIds.some(id => existentes.has(id))) {
    throw new ErroIntegridadeAcademica("GRADE_INCOMPATIVEL");
  }

  await validarDisciplinasDaOferta(
    tx,
    instituicaoId,
    turma.cursoId,
    proxima,
    disciplinaIds
  );

  const professores =
    entrada.professoresPorDisciplina ?? {};

  await validarResponsaveisDaOferta(
    tx,
    instituicaoId,
    turma.poloId,
    null,
    disciplinaIds,
    professores
  );

  const novaEtapa = await tx.turmaSemestre.create({
    data: {
      turmaId,
      instituicaoId,
      numero: proxima,
      organizacaoCurricular: etapa.organizacaoCurricular,
      status: "A_INICIAR",
    },
  });

  await tx.turmaDisciplina.createMany({
    data: disciplinaIds.map(disciplinaId => ({
      turmaId,
      instituicaoId,
      disciplinaId,
      professorId: idOpcionalOferta(
        professores[disciplinaId]
      ),
      turmaSemestreId: novaEtapa.id,
      status: "A_INICIAR",
    })),
  });

  return {
    turmaId,
    etapaAnterior: atual,
    etapaPreparada: proxima,
    turmaSemestreId: novaEtapa.id,
    disciplinasCriadas: disciplinaIds.length,
  };
}
