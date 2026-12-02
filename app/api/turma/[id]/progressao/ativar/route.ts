import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  respostaErroAcademico
} from "@/lib/academico/integridade-ofertas";
import {
  getUserFromToken,
  isAdminLike
} from "@/lib/server-auth";

import {
  ativarProximaEtapaTurma
} from "@/lib/academico/ativar-etapa-turma";

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json(
        { error: "Nao autenticado" },
        { status: 401 }
      );
    }

    if (!isAdminLike(user.role)) {
      return NextResponse.json(
        { error: "Sem permissao" },
        { status: 403 }
      );
    }

    if (
      process.env.PHANYX_PROGRESSAO_ACADEMICA !== "true"
    ) {
      return NextResponse.json(
        {
          codigo: "PROGRESSAO_DESABILITADA",
          error: "Progressao academica indisponivel."
        },
        { status: 503 }
      );
    }

    const turmaId = Number(context.params.id);

    if (
      !Number.isSafeInteger(turmaId) ||
      turmaId <= 0
    ) {
      return NextResponse.json(
        { codigo: "TURMA_INVALIDA" },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);

    if (!body || body.confirmar !== true) {
      return NextResponse.json(
        { codigo: "CONFIRMACAO_NECESSARIA" },
        { status: 400 }
      );
    }

    const etapa = body.etapaNumero;

    if (
      typeof etapa !== "number" ||
      !Number.isSafeInteger(etapa) ||
      etapa <= 0
    ) {
      return NextResponse.json(
        { codigo: "ETAPA_INVALIDA" },
        { status: 400 }
      );
    }

    const resultado = await prisma.$transaction(
      tx => ativarProximaEtapaTurma(
        tx,
        user.instituicaoId,
        turmaId,
        etapa,
        body.encerrarOfertasAtuais === true
      ),
      {
        isolationLevel: "Serializable"
      }
    );

    return NextResponse.json({
      ok: true,
      ...resultado
    });

  } catch (error) {
    const respostaAcademica = respostaErroAcademico(error);

    if (respostaAcademica) {
      return respostaAcademica;
    }

    const conflitos = [
      "TURMA_INVALIDA",
      "CURSO_INVALIDO",
      "PROGRESSAO_FORA_DA_SEQUENCIA",
      "ETAPAS_INCONSISTENTES",
      "ETAPA_NAO_DISPONIVEL",
      "OFERTAS_SEM_ETAPA_VALIDA",
      "ETAPA_SEM_DISCIPLINAS",
      "OFERTAS_NAO_DISPONIVEIS",
      "PROGRESSAO_CONCORRENTE",
      "ETAPA_INVALIDA",
      "ETAPA_FORA_DA_DURACAO",
      "ETAPA_ANTERIOR_NAO_ENCERRADA",
      "GRADE_DESTINO_INEXISTENTE",
      "OFERTA_SEM_PROFESSOR"
    ];

    if (
      error instanceof Error &&
      conflitos.includes(error.message)
    ) {
      return NextResponse.json(
        { codigo: error.message },
        { status: 409 }
      );
    }

    const erroBanco = error as { code?: string; meta?: { code?: string } } | null;
    // O PostgreSQL pode sinalizar a concorrência no SELECT FOR UPDATE.
    if (erroBanco?.code === "P2034" ||
        (erroBanco?.code === "P2010" && erroBanco.meta?.code === "40001")) {
      return NextResponse.json(
        { codigo: "PROGRESSAO_CONCORRENTE" },
        { status: 409 }
      );
    }

    console.error(
      "Erro na ativacao da etapa academica:",
      error
    );

    return NextResponse.json(
      { codigo: "ERRO_ATIVACAO_ETAPA" },
      { status: 500 }
    );
  }
}
