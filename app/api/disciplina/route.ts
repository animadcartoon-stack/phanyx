import { vincularDisciplinaNaGrade } from "@/lib/academico/vincular-disciplina-grade";
import { respostaErroAcademico } from "@/lib/academico/integridade-ofertas";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken, isAdminLike } from "@/lib/server-auth";
import { sincronizarPublicacoesAtivasDoCurso } from "@/lib/publicacao-cursos-rede";


// LISTAR DISCIPLINAS
export async function GET() {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json(
        { error: "Não autenticado" },
        { status: 401 }
      );
    }

    if (!isAdminLike(user.role) && user.role !== "PROFESSOR") {
      return NextResponse.json(
        { error: "Sem permissão" },
        { status: 403 }
      );
    }

    const disciplinas = await prisma.disciplina.findMany({
      where: {
        instituicaoId: user.instituicaoId,
      },
      include: {
        curso: true,
        professor: {
          select: { id: true, nome: true },
        },
      },
      orderBy: {
        nome: "asc",
      },
    });

    return NextResponse.json(disciplinas);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Erro ao listar disciplinas" },
      { status: 500 }
    );
  }
}

// CRIAR DISCIPLINA
export async function POST(request: Request) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json(
        { error: "Não autenticado" },
        { status: 401 }
      );
    }

    if (!isAdminLike(user.role)) {
      return NextResponse.json(
        { error: "Sem permissão" },
        { status: 403 }
      );
    }

    const body = await request.json();

    if (!body.nome || String(body.nome).trim() === "") {
      return NextResponse.json(
        { error: "Nome da disciplina é obrigatório" },
        { status: 400 }
      );
    }

    let cursoIdFinal: number | null = null;
    let cursoAnual = false;

let professorIdFinal: number | null = null;

if (body.professorId) {
  const professorId = Number(body.professorId);

  const professor = await prisma.professor.findFirst({
    where: {
      id: professorId,
      instituicaoId: user.instituicaoId,
    },
  });

  if (!professor) {
    return NextResponse.json(
      { error: "Professor inválido para esta instituição" },
      { status: 400 }
    );
  }

  professorIdFinal = professor.id;
}

    if (body.cursoId) {
      const cursoId = Number(body.cursoId);

      const curso = await prisma.curso.findFirst({
  where: {
    id: cursoId,
    instituicaoId: user.instituicaoId,
    ativo: true,
    excluidoEm: null,
  },
  select: {
    id: true,
    organizacaoCurricular: true,
    publicacaoRedeDestino: {
      select: {
        id: true,
      },
    },
  },
});

      if (!curso) {
        return NextResponse.json(
          { error: "Curso inativo, excluído ou inválido para esta instituição" },
          { status: 400 }
        );
      }

      if (curso.publicacaoRedeDestino) {
  return NextResponse.json(
    {
      error:
        "Não é permitido criar disciplinas diretamente em um curso recebido da rede.",
    },
    { status: 403 }
  );
}

      cursoIdFinal = curso.id;
      cursoAnual = curso.organizacaoCurricular === "ANUAL" || curso.organizacaoCurricular === "LIVRE";
    }

    const usuarioId = Number(user.id);
const instituicaoId = Number(
  user.instituicaoId
);

const resultado =
  await prisma.$transaction(
    async (tx) => {
      const novaDisciplina =
        await tx.disciplina.create({
          data: {
            nome: String(
              body.nome
            ).trim(),

            codigo: body.codigo
              ? String(
                  body.codigo
                ).trim()
              : null,

            descricao: body.descricao
              ? String(
                  body.descricao
                ).trim()
              : null,

            cargaHoraria:
              body.cargaHoraria !==
                null &&
              body.cargaHoraria !==
                undefined &&
              body.cargaHoraria !== ""
                ? Number(
                    body.cargaHoraria
                  )
                : null,

            semestre:
              cursoAnual ? null : body.semestre !== null &&
              body.semestre !==
                undefined &&
              body.semestre !== ""
                ? Number(
                    body.semestre
                  )
                : null,

            cursoId:
              cursoIdFinal,

            professorId:
              professorIdFinal,

            instituicaoId,
          },

          include: {
            curso: true,

            professor: {
              select: {
                id: true,
                nome: true,
              },
            },
          },
        });

      if (body.vincularGrade === true) {
        await vincularDisciplinaNaGrade(
          tx, instituicaoId, novaDisciplina.id,
          cursoIdFinal, novaDisciplina.semestre
        );
      }

      let unidadesAtualizadas = 0;

      if (cursoIdFinal) {
        const publicacoes =
          await sincronizarPublicacoesAtivasDoCurso(
            {
              tx,

              cursoOrigemId:
                cursoIdFinal,

              instituicaoOrigemId:
                instituicaoId,

              atualizadoPorId:
                usuarioId,
            }
          );

        unidadesAtualizadas =
          publicacoes.length;
      }

      return {
        novaDisciplina,
        unidadesAtualizadas,
      };
    },
    {
      maxWait: 10000,
      timeout: 30000,
      isolationLevel: "Serializable",
    }
  );

return NextResponse.json(
  {
    ...resultado.novaDisciplina,

    resumoSincronizacao: {
      unidadesAtualizadas:
        resultado.unidadesAtualizadas,
    },
  },
  { status: 201 }
);
  } catch (error) {
    const erroAcademico = respostaErroAcademico(error);
    if (erroAcademico) return erroAcademico;
  console.error("ERRO REAL AO CRIAR DISCIPLINA:", error);

  let mensagem = "Erro desconhecido";

  if (error instanceof Error) {
    mensagem = error.message;
  } else {
    mensagem = String(error);
  }

  return NextResponse.json(
    {
      error: mensagem,
    },
    { status: 500 }
  );
}
}