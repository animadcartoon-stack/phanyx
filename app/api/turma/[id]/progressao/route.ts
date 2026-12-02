import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getUserFromToken,
  isAdminLike,
} from "@/lib/server-auth";
import {
  ErroIntegridadeAcademica,
  idOpcionalOferta,
  respostaErroAcademico,
} from "@/lib/academico/integridade-ofertas";
import {
  prepararProximaEtapa,
} from "@/lib/academico/progressao-turma";

export async function POST(
  request: Request,
  context: { params: { id: string } }
) {
  try {
    const usuario = await getUserFromToken();

    if (!usuario || !isAdminLike(usuario.role)) {
      return NextResponse.json(
        { error: "Sem permissao" },
        { status: 403 }
      );
    }

    if (process.env.PHANYX_PROGRESSAO_ACADEMICA !== "true") {
      return NextResponse.json(
        { error: "Funcionalidade ainda nao habilitada" },
        { status: 503 }
      );
    }

    const turmaId = idOpcionalOferta(context.params.id);

    if (!turmaId) {
      throw new ErroIntegridadeAcademica("TURMA_INVALIDA");
    }

    const body = await request.json();

    const resultado = await prisma.$transaction(
      tx => prepararProximaEtapa(
        tx,
        usuario.instituicaoId,
        turmaId,
        body
      ),
      {
        isolationLevel: "Serializable",
        maxWait: 10000,
        timeout: 30000,
      }
    );

    return NextResponse.json(resultado);
  } catch (error) {
    const resposta = respostaErroAcademico(error);

    if (resposta) return resposta;

    console.error("Erro na progressao da turma:", error);

    return NextResponse.json(
      { error: "Erro ao preparar proxima etapa" },
      { status: 500 }
    );
  }
}
