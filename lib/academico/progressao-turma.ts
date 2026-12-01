import { validarHorariosTurmaAvulsa } from "./validar-turma-avulsa";
﻿import type { Prisma } from "@prisma/client";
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
  dataInicio?: unknown;
  dataFim?: unknown;
  horariosPorDisciplina?: Record<string, unknown>;
};

export function dataProgressao(valor: unknown): Date | null {
  if (valor === undefined || valor === null || valor === "") {
    return null;
  }

  if (typeof valor !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
  }

  const data = new Date(valor + "T00:00:00.000Z");

  if (Number.isNaN(data.getTime()) ||
      data.toISOString().slice(0, 10) !== valor) {
    throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
  }

  return data;
}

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

  const dataInicio = dataProgressao(entrada.dataInicio);
  const dataFim = dataProgressao(entrada.dataFim);

  if (dataInicio && dataFim && dataFim < dataInicio) {
    throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
  }

  const horariosEntrada = entrada.horariosPorDisciplina;

  if (horariosEntrada !== undefined &&
      (horariosEntrada === null ||
       typeof horariosEntrada !== "object" ||
       Array.isArray(horariosEntrada))) {
    throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
  }

  const horariosValidados = disciplinaIds.map(disciplinaId => {
    const entrada = horariosEntrada?.[disciplinaId];

    if (entrada === undefined ||
        (Array.isArray(entrada) && entrada.length === 0)) {
      return { disciplinaId, horarios: [] };
    }

    try {
      return {
        disciplinaId,
        horarios: validarHorariosTurmaAvulsa(entrada),
      };
    } catch {
      throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
    }
  });

  // Impede sobreposicao entre disciplinas da mesma etapa.
  const agendaNovaEtapa = horariosValidados.flatMap(item =>
    item.horarios.map(h => ({
      ...h,
      disciplinaId: item.disciplinaId,
    }))
  );

  for (let i = 0; i < agendaNovaEtapa.length; i++) {
    for (let j = i + 1; j < agendaNovaEtapa.length; j++) {
      const a = agendaNovaEtapa[i];
      const b = agendaNovaEtapa[j];

      if (
        a.disciplinaId !== b.disciplinaId &&
        a.diaSemana === b.diaSemana &&
        a.horaInicio < b.horaFim &&
        b.horaInicio < a.horaFim
      ) {
        throw new ErroIntegridadeAcademica("VINCULO_INVALIDO");
      }
    }
  }

  const novaEtapa = await tx.turmaSemestre.create({
    data: {
      turmaId,
      instituicaoId,
      numero: proxima,
      dataInicio,
      dataFim,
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
      dataInicio,
      dataFim,
      status: "A_INICIAR",
    })),
  });

  for (const item of horariosValidados) {
    if (!item.horarios.length) continue;

    const oferta = await tx.turmaDisciplina.findFirst({
      where: {
        turmaId,
        instituicaoId,
        disciplinaId: item.disciplinaId,
        turmaSemestreId: novaEtapa.id,
      },
      select: { id: true },
    });

    if (!oferta) {
      throw new ErroIntegridadeAcademica("DISCIPLINAS_INVALIDAS");
    }

    await tx.turmaDisciplinaHorario.createMany({
      data: item.horarios.map(h => ({
        turmaDisciplinaId: oferta.id,
        instituicaoId,
        diaSemana: h.diaSemana,
        horaInicio: h.horaInicio,
        horaFim: h.horaFim,
        ativo: true,
      })),
    });
  }

  return {
    turmaId,
    etapaAnterior: atual,
    etapaPreparada: proxima,
    turmaSemestreId: novaEtapa.id,
    disciplinasCriadas: disciplinaIds.length,
  };
}
