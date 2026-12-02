import type { Prisma } from "@prisma/client";
import { etapaDaOferta } from "./organizacao";
import {
  validarDisciplinasDaOferta,
  validarResponsaveisDaOferta
} from "./integridade-ofertas";
import { ofertaCorrespondeEtapa } from "./oferta-por-etapa";

export async function ativarProximaEtapaTurma(
  tx: Prisma.TransactionClient,
  instituicaoId: number,
  turmaId: number,
  etapaEsperada: number,
  encerrarOfertasAtuais = false
) {
  if (
    !Number.isSafeInteger(etapaEsperada) ||
    etapaEsperada <= 0
  ) {
    throw new Error("ETAPA_INVALIDA");
  }

  const bloqueio = await tx.$queryRaw<Array<{
    id: number;
  }>>`
    SELECT "id" FROM "Turma"
    WHERE "id" = ${turmaId}
      AND "instituicaoId" = ${instituicaoId}
    FOR UPDATE
  `;

  if (bloqueio.length !== 1) {
    throw new Error("TURMA_INVALIDA");
  }

  const turma = await tx.turma.findFirst({
    where: {
      id: turmaId,
      instituicaoId,
      ativa: true,
      organizacaoCurricular: "SEMESTRAL",
      statusTurma: {
        in: ["ATIVA", "A_INICIAR", "AGUARDANDO"]
      }
    },
    include: {
      curso: true,
      semestres: true,
      disciplinas: {
        include: {
          turmaSemestre: true
        }
      }
    }
  });

  if (!turma || !turma.curso) {
    throw new Error("TURMA_INVALIDA");
  }

  if (
    turma.curso.instituicaoId !== instituicaoId ||
    turma.curso.organizacaoCurricular !== "SEMESTRAL" ||
    !turma.curso.ativo
  ) {
    throw new Error("CURSO_INVALIDO");
  }

  const atual = etapaDaOferta(turma);

  if (atual === null || etapaEsperada !== atual + 1) {
    throw new Error("PROGRESSAO_FORA_DA_SEQUENCIA");
  }

  const duracao = turma.curso.quantidadeSemestres;

  if (
    duracao === null ||
    !Number.isSafeInteger(duracao) ||
    etapaEsperada > duracao
  ) {
    throw new Error("ETAPA_FORA_DA_DURACAO");
  }

  const anteriores = turma.semestres.filter(
    e => e.numero === atual
  );

  const proximas = turma.semestres.filter(
    e => e.numero === etapaEsperada
  );

  if (
    anteriores.length !== 1 ||
    proximas.length !== 1
  ) {
    throw new Error("ETAPAS_INCONSISTENTES");
  }

  const anterior = anteriores[0];
  const proxima = proximas[0];

  if (
    anterior.instituicaoId !== instituicaoId ||
    proxima.instituicaoId !== instituicaoId ||
    anterior.organizacaoCurricular !== "SEMESTRAL" ||
    proxima.organizacaoCurricular !== "SEMESTRAL"
  ) {
    throw new Error("ETAPAS_INCONSISTENTES");
  }

  if (proxima.status !== "A_INICIAR") {
    throw new Error("ETAPA_NAO_DISPONIVEL");
  }

  for (const oferta of turma.disciplinas) {
    const numero = oferta.turmaSemestre?.numero;

    if (
      oferta.turmaSemestreId === null ||
      numero === undefined ||
      !ofertaCorrespondeEtapa(
        { ...oferta, turma },
        instituicaoId,
        numero
      )
    ) {
      throw new Error("OFERTAS_SEM_ETAPA_VALIDA");
    }
  }

  const ofertasDestino = turma.disciplinas.filter(
    d => d.turmaSemestreId === proxima.id
  );

  if (!ofertasDestino.length) {
    throw new Error("ETAPA_SEM_DISCIPLINAS");
  }

  if (
    ofertasDestino.some(
      d => d.status !== "A_INICIAR"
    )
  ) {
    throw new Error("OFERTAS_NAO_DISPONIVEIS");
  }

  const ofertasAnteriores = turma.disciplinas.filter(
    d => d.turmaSemestreId === anterior.id
  );
  const ofertasEmAberto = ofertasAnteriores.filter(
    d => !["CONCLUIDA", "CONCLUIDO"].includes(
      String(d.status ?? "").trim().toUpperCase()
    )
  );

  if (
    !ofertasAnteriores.length ||
    (ofertasEmAberto.length > 0 && !encerrarOfertasAtuais)
  ) {
    throw new Error("ETAPA_ANTERIOR_NAO_ENCERRADA");
  }

  const gradeDestino = await tx.cursoSemestre.findFirst({
    where: {
      cursoId: turma.curso.id,
      instituicaoId,
      numero: etapaEsperada
    },
    select: { id: true }
  });

  if (!gradeDestino) {
    throw new Error("GRADE_DESTINO_INEXISTENTE");
  }

  if (ofertasDestino.some(d => d.professorId === null)) {
    throw new Error("OFERTA_SEM_PROFESSOR");
  }

  const disciplinaIds = ofertasDestino.map(
    d => d.disciplinaId
  );

  await validarDisciplinasDaOferta(
    tx,
    instituicaoId,
    turma.curso.id,
    etapaEsperada,
    disciplinaIds
  );

  const disciplinasAtivas = await tx.disciplina.count({
    where: {
      instituicaoId,
      id: { in: disciplinaIds },
      ativo: true
    }
  });

  if (disciplinasAtivas !== disciplinaIds.length) {
    throw new Error("DISCIPLINAS_INVALIDAS");
  }

  await validarResponsaveisDaOferta(
    tx,
    instituicaoId,
    turma.poloId,
    null,
    disciplinaIds,
    Object.fromEntries(
      ofertasDestino.map(d => [
        String(d.disciplinaId),
        d.professorId
      ])
    )
  );

  if (ofertasEmAberto.length > 0) {
    const encerradas = await tx.turmaDisciplina.updateMany({
      where: {
        id: { in: ofertasEmAberto.map(oferta => oferta.id) },
        turmaId,
        instituicaoId,
        turmaSemestreId: anterior.id
      },
      data: { status: "CONCLUIDA" }
    });

    if (encerradas.count !== ofertasEmAberto.length) {
      throw new Error("PROGRESSAO_CONCORRENTE");
    }
  }

  const encerrada = await tx.turmaSemestre.updateMany({
    where: {
      id: anterior.id,
      turmaId,
      instituicaoId
    },
    data: {
      status: "CONCLUIDA"
    }
  });

  if (encerrada.count !== 1) {
    throw new Error("ETAPAS_INCONSISTENTES");
  }

  const ativada = await tx.turmaSemestre.updateMany({
    where: {
      id: proxima.id,
      turmaId,
      instituicaoId,
      status: "A_INICIAR"
    },
    data: {
      status: "EM_CURSO"
    }
  });

  if (ativada.count !== 1) {
    throw new Error("ETAPA_NAO_DISPONIVEL");
  }

  const ofertasAtivadas =
    await tx.turmaDisciplina.updateMany({
      where: {
        turmaId,
        instituicaoId,
        turmaSemestreId: proxima.id,
        status: "A_INICIAR"
      },
      data: {
        status: "EM_CURSO"
      }
    });

  if (
    ofertasAtivadas.count !== ofertasDestino.length
  ) {
    throw new Error("OFERTAS_NAO_DISPONIVEIS");
  }

  const atualizada = await tx.turma.updateMany({
    where: {
      id: turmaId,
      instituicaoId,
      etapaNumero: turma.etapaNumero,
      semestre: turma.semestre
    },
    data: {
      etapaNumero: etapaEsperada,
      semestre: String(etapaEsperada),
      statusTurma: "ATIVA"
    }
  });

  if (atualizada.count !== 1) {
    throw new Error("PROGRESSAO_CONCORRENTE");
  }

  return {
    turmaId,
    etapaAnterior: atual,
    etapaAtivada: etapaEsperada,
    turmaSemestreId: proxima.id,
    disciplinasAtivadas: ofertasAtivadas.count
  };
}
