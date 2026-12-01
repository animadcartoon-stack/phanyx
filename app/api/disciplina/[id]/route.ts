import { vincularDisciplinaNaGrade } from "@/lib/academico/vincular-disciplina-grade";
import { idsOferta, ErroIntegridadeAcademica, respostaErroAcademico, protegerHistoricoDasOfertas, sincronizarTurmasDaDisciplina } from "@/lib/academico/integridade-ofertas";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { getUserFromToken, isAdminLike } from "@/lib/server-auth";
import { sincronizarPublicacoesAtivasDoCurso } from "@/lib/publicacao-cursos-rede";

function disciplinaPertenceAInstituicao(
  disciplina: {
    instituicaoId?: number | null;
    curso?: { instituicaoId?: number | null } | null;
    turmaDisciplinas?:
    | Array<{
      instituicaoId?: number | null;
      turma?: { instituicaoId?: number | null } | null;
    }>
    | null;
  } | null,
  instituicaoId: number
) {
  if (!disciplina) return false;

  const disciplinaDaInstituicao = disciplina.instituicaoId === instituicaoId;

  const cursoDaInstituicao = disciplina.curso?.instituicaoId === instituicaoId;

  const turmaDaInstituicao =
    Array.isArray(disciplina.turmaDisciplinas) &&
    disciplina.turmaDisciplinas.some(
      (vinculo) =>
        vinculo.instituicaoId === instituicaoId ||
        vinculo.turma?.instituicaoId === instituicaoId
    );

  return disciplinaDaInstituicao || cursoDaInstituicao || turmaDaInstituicao;
}

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    if (user.role === "ALUNO") {
      const aluno = await prisma.aluno.findFirst({
        where: {
          userId: user.id,
          instituicaoId: user.instituicaoId,
        },
        select: {
          id: true,
        },
      });

      if (!aluno) {
        return NextResponse.json(
          { error: "Aluno não encontrado" },
          { status: 404 }
        );
      }

      const matricula = await prisma.matricula.findFirst({
        where: {
          alunoId: aluno.id,
          instituicaoId: user.instituicaoId,
        },
        include: {
          itens: {
            where: {
              instituicaoId: user.instituicaoId,
              disciplinaId: id,
            },
            include: {
              disciplina: {
                include: {
                  curso: true,
                },
              },
              turma: {
                include: {
                  aulas: {
                    where: {
                      dataEncontro: null,
                      instituicaoId: user.instituicaoId,
                    },
                    orderBy: {
                      ordem: "asc",
                    },
                    include: {
                      materiais: true,
                      presencas: {
                        where: {
                          alunoId: aluno.id,
                          instituicaoId: user.instituicaoId,
                        },
                        orderBy: {
                          createdAt: "desc",
                        },
                        take: 1,
                      },
                    },
                  },
                },
              },
            },
            orderBy: {
              id: "asc",
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      const itemMatricula = matricula?.itens?.[0];
      const turma = itemMatricula?.turma ?? null;
      const disciplina = itemMatricula?.disciplina ?? null;

      if (!disciplina) {
        return NextResponse.json(
          { error: "Disciplina não encontrada" },
          { status: 404 }
        );
      }

      const aulas = (turma?.aulas ?? []).map((aula) => {
        const presenca = aula.presencas?.[0] ?? null;

        return {
          id: aula.id,
          titulo: aula.titulo,
          descricao: aula.descricao,
          videoUrl: aula.videoUrl,
          duracaoMin: aula.duracaoMin,
          ordem: aula.ordem,
          publicada: aula.publicada,
          materiais: (aula.materiais ?? []).map((material) => ({
            id: material.id,
            titulo: material.titulo,
            tipo: material.tipo,
            url: material.url,
            arquivoNome: material.arquivoNome,
            mimeType: material.mimeType,
            tamanho: material.tamanho,
          })),
          progresso: {
            aulaId: aula.id,
            concluida: !!presenca,
            concluidaEm: presenca ? presenca.createdAt : null,
            tempoAssistidoSegundos: 0,
            tempoMinimoSegundos: 0,
          },
        };
      });

      const totalAulas = aulas.length;
      const aulasConcluidas = aulas.filter(
        (aula) => aula.progresso?.concluida
      ).length;
      const progressoPercentual =
        totalAulas > 0 ? Math.round((aulasConcluidas / totalAulas) * 100) : 0;

      return NextResponse.json({
        id: disciplina.id,
        nome: disciplina.nome,
        codigo: disciplina.codigo,
        descricao: disciplina.descricao,
        cargaHoraria: disciplina.cargaHoraria,
        semestre: disciplina.semestre,
        curso: disciplina.curso,
        turma: turma
          ? {
            id: turma.id,
            nome: turma.nome,
            semestre: turma.semestre,
          }
          : null,
        aulas,
        provaLiberada: totalAulas === 0 ? true : progressoPercentual === 100,
        progressoPercentual,
      });
    }

    if (user.role !== "ADMIN" && user.role !== "PROFESSOR") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const disciplina = await prisma.disciplina.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
      },
      include: {
        curso: true,
        professor: {
          select: {
            id: true,
            nome: true,
          },
        },
        prerequisitosDaDisciplina: {
          include: {
            prerequisito: true,
          },
        },
        professoresHabilitados: {
          include: {
            professor: {
              select: {
                id: true,
                nome: true,
              },
            },
          },
        },
        turmaDisciplinas: {
          include: {
            turma: {
              include: {
                _count: {
                  select: {
                    atividades: true,
                    itensMatricula: true,
                    modulos: true,
                    notas: true,
                    provas: true,
                    resultadosFinais: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !disciplina ||
      !disciplinaPertenceAInstituicao(disciplina, user.instituicaoId)
    ) {
      return NextResponse.json(
        { error: "Disciplina não encontrada" },
        { status: 404 }
      );
    }

    return NextResponse.json(disciplina);
  } catch (error: any) {
    console.error("ERRO API DISCIPLINA GET:", error);
    return NextResponse.json(
      { error: error.message || "Erro ao buscar disciplina" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (!isAdminLike(user.role)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const body = await request.json();

    const disciplinaExistente = await prisma.disciplina.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
      },
      include: {
        curso: {
          include: {
            publicacaoRedeDestino: {
              select: {
                id: true,
              },
            },
          },
        },
        turmaDisciplinas: {
          include: {
            turma: {
              include: {
                professor: true,
              },
            },
          },
        },
      },
    });

    if (
      !disciplinaExistente ||
      !disciplinaPertenceAInstituicao(disciplinaExistente, user.instituicaoId)
    ) {
      return NextResponse.json(
        { error: "Disciplina não encontrada" },
        { status: 404 }
      );
    }

    if (
      disciplinaExistente.disciplinaOrigemRedeId ||
      disciplinaExistente.curso?.publicacaoRedeDestino
    ) {
      return NextResponse.json(
        {
          error:
            "Não é permitido editar uma disciplina recebida da rede.",
        },
        { status: 403 }
      );
    }

    let cursoIdFinal: number | null | undefined = disciplinaExistente.cursoId;

    if (
      body.cursoId !== undefined &&
      body.cursoId !== null &&
      body.cursoId !== ""
    ) {
      // É permitido conservar um vínculo histórico, mas não criar outro
      // com curso inativo ou excluído.
      const mantemCursoOriginal = Number(body.cursoId) === disciplinaExistente.cursoId;
      const curso = await prisma.curso.findFirst({
        where: {
          id: Number(body.cursoId),
          instituicaoId: user.instituicaoId,
          ...(mantemCursoOriginal ? {} : { ativo: true, excluidoEm: null }),
        },
      });

      if (!curso) {
        return NextResponse.json(
          { error: "Curso inativo, excluído ou inválido para esta instituição" },
          { status: 400 }
        );
      }

      cursoIdFinal = curso.id;
    }

    if (body.cursoId === null || body.cursoId === "") {
      cursoIdFinal = null;
    }

    let professorIdFinal: number | null = disciplinaExistente.professorId ?? null;

    if (
      body.professorId !== undefined &&
      body.professorId !== null &&
      body.professorId !== ""
    ) {
      const professor = await prisma.professor.findFirst({
        where: {
          id: Number(body.professorId),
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

    if (body.professorId === null || body.professorId === "") {
      professorIdFinal = null;
    }

    const turmaIds = body.turmaIds === undefined ? undefined : idsOferta(body.turmaIds);
    const professoresHabilitadosIds = body.professoresHabilitadosIds === undefined
      ? undefined : idsOferta(body.professoresHabilitadosIds);
    const preRequisitoIds = body.preRequisitoIds === undefined ? undefined : idsOferta(body.preRequisitoIds);
    if (preRequisitoIds?.includes(id)) throw new ErroIntegridadeAcademica("PRE_REQUISITO_INVALIDO");
    if (preRequisitoIds?.length) {
      const validos = await prisma.disciplina.count({
        where: { id: { in: preRequisitoIds }, instituicaoId: user.instituicaoId },
      });
      if (validos !== preRequisitoIds.length) throw new ErroIntegridadeAcademica("PRE_REQUISITO_INVALIDO");
    }
    if (professoresHabilitadosIds?.length) {
      const professoresValidos = await prisma.professor.findMany({
        where: {
          id: { in: professoresHabilitadosIds },
          instituicaoId: user.instituicaoId,
        },
        select: { id: true },
      });

      if (professoresValidos.length !== professoresHabilitadosIds.length) {
        return NextResponse.json(
          { error: "Um ou mais professores são inválidos para esta instituição." },
          { status: 400 }
        );
      }
    }

    const cursoIdAnterior =
      disciplinaExistente.cursoId;

    const nomeFinal =
      String(
        body.nome ??
        disciplinaExistente.nome
      ).trim();

    const codigoFinal =
      body.codigo !== undefined ? body.codigo : disciplinaExistente.codigo;

    const descricaoFinal =
      body.descricao !== undefined ? body.descricao : disciplinaExistente.descricao;

    const cargaHorariaFinal = body.cargaHoraria === undefined ? disciplinaExistente.cargaHoraria :
      body.cargaHoraria !== null &&
        body.cargaHoraria !== undefined &&
        body.cargaHoraria !== ""
        ? Number(body.cargaHoraria)
        : null;

    const cursoDaClassificacao = cursoIdFinal ? await prisma.curso.findFirst({ where: { id: cursoIdFinal, instituicaoId: user.instituicaoId }, select: { organizacaoCurricular: true } }) : null;
    const semestreFinal = (cursoDaClassificacao?.organizacaoCurricular === "ANUAL" || cursoDaClassificacao?.organizacaoCurricular === "LIVRE") ? null : body.semestre === undefined ? disciplinaExistente.semestre :
      body.semestre !== null &&
        body.semestre !== undefined &&
        body.semestre !== ""
        ? Number(body.semestre)
        : null;

    /*
     * Só precisa sincronizar a rede quando
     * alguma informação acadêmica publicada
     * para as unidades realmente mudou.
     *
     * Professor, professores habilitados,
     * pré-requisitos e turmas são vínculos
     * locais e não precisam republicar o curso.
     */
    const deveSincronizarRede =
      nomeFinal !== disciplinaExistente.nome ||
      codigoFinal !== disciplinaExistente.codigo ||
      descricaoFinal !== disciplinaExistente.descricao ||
      cargaHorariaFinal !== disciplinaExistente.cargaHoraria ||
      semestreFinal !== disciplinaExistente.semestre ||
      cursoIdFinal !== disciplinaExistente.cursoId;

    const resultadoSincronizacao =
      await prisma.$transaction(
        async (tx) => {
          if (cursoIdFinal !== disciplinaExistente.cursoId || semestreFinal !== disciplinaExistente.semestre) {
            const ofertas = await tx.turmaDisciplina.findMany({ where: { instituicaoId: user.instituicaoId, disciplinaId: id } });
            await protegerHistoricoDasOfertas(tx, user.instituicaoId, ofertas, "ETAPA_COM_HISTORICO");
          }
          await tx.disciplina.update({
            where: {
              id,
            },
            data: {
              nome: nomeFinal,
              codigo: codigoFinal,
              descricao: descricaoFinal,
              cargaHoraria: cargaHorariaFinal,
              semestre: semestreFinal,
              cursoId: cursoIdFinal,
              professorId: professorIdFinal,
            },
          });

          if (professoresHabilitadosIds !== undefined) {
            await tx.professorDisciplina.deleteMany({ where: { disciplinaId: id, instituicaoId: user.instituicaoId } });
            if (professoresHabilitadosIds.length) await tx.professorDisciplina.createMany({
              data: professoresHabilitadosIds.map(professorId => ({ professorId, disciplinaId: id, instituicaoId: user.instituicaoId })),
              skipDuplicates: true,
            });
          }
          if (preRequisitoIds !== undefined) {
            await tx.disciplinaPreRequisito.deleteMany({ where: { disciplinaId: id, instituicaoId: user.instituicaoId } });
            if (preRequisitoIds.length) await tx.disciplinaPreRequisito.createMany({
              data: preRequisitoIds.map(prerequisitoId => ({ prerequisitoId, disciplinaId: id, instituicaoId: user.instituicaoId })),
              skipDuplicates: true,
            });
          }
          const gradeAlterada = body.vincularGrade === true
            ? await vincularDisciplinaNaGrade(
                tx, user.instituicaoId, id,
                cursoIdFinal, semestreFinal
              )
            : false;

          if (turmaIds !== undefined) {
            await sincronizarTurmasDaDisciplina(tx, user.instituicaoId, id, turmaIds, professorIdFinal);
          }

          let unidadesAtualizadas = 0;

          if (deveSincronizarRede || gradeAlterada) {
            const cursoIdsParaSincronizar = Array.from(
              new Set(
                [cursoIdAnterior, cursoIdFinal].filter(
                  (cursoId): cursoId is number =>
                    typeof cursoId === "number" &&
                    Number.isInteger(cursoId) &&
                    cursoId > 0
                )
              )
            );

            for (const cursoId of cursoIdsParaSincronizar) {
              const publicacoes =
                await sincronizarPublicacoesAtivasDoCurso({
                  tx,
                  cursoOrigemId: cursoId,
                  instituicaoOrigemId: user.instituicaoId,
                  atualizadoPorId: user.id,
                });

              unidadesAtualizadas += publicacoes.length;
            }
          }

          return {
            unidadesAtualizadas,
          };
        },
        {
          maxWait: 10000,
          timeout: 60000,
          isolationLevel: "Serializable",
        }
      );

    const disciplinaAtualizada =
      await prisma.disciplina.findFirst({
        where: {
          id,
          instituicaoId: user.instituicaoId,
        },
        include: {
          curso: true,

          professoresHabilitados: {
            include: {
              professor: {
                select: {
                  id: true,
                  nome: true,
                },
              },
            },
          },

          prerequisitosDaDisciplina: {
            include: {
              prerequisito: true,
            },
          },

          turmaDisciplinas: {
            include: {
              turma: true,
            },
          },
        },
      });

    if (!disciplinaAtualizada) {
      return NextResponse.json(
        {
          error:
            "A disciplina foi atualizada, mas não pôde ser carregada novamente.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ...disciplinaAtualizada,

      resumoSincronizacao: {
        unidadesAtualizadas:
          resultadoSincronizacao.unidadesAtualizadas,
      },
    });
  } catch (error: any) {
    const erroAcademico = respostaErroAcademico(error);
    if (erroAcademico) return erroAcademico;
    console.error("ERRO API DISCIPLINA PUT:", error);

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Erro ao atualizar disciplina",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }

    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const id = Number(params.id);

    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const disciplina = await prisma.disciplina.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
      },
      include: {
        curso: {
          select: {
            publicacaoRedeDestino: {
              select: {
                id: true,
              },
            },
          },
        },

        turmaDisciplinas: {
          select: {
            id: true,
          },
        },
      },
    });

    if (!disciplina) {
      return NextResponse.json(
        { error: "Disciplina não encontrada" },
        { status: 404 }
      );
    }

    if (
      disciplina.disciplinaOrigemRedeId !== null ||
      disciplina.curso?.publicacaoRedeDestino
    ) {
      return NextResponse.json(
        {
          error:
            "Não é permitido excluir uma disciplina recebida da rede.",
        },
        { status: 403 }
      );
    }

    const cursoIdOrigem =
      disciplina.cursoId;

    const possuiPublicacoesRede =
      cursoIdOrigem
        ? (await prisma.cursoPublicacaoRede.count({
          where: {
            cursoOrigemId:
              cursoIdOrigem,
          },
        })) > 0
        : false;

    const resultadoExclusao =
      await prisma.$transaction(
        async (tx) => {
          if (
            disciplina.turmaDisciplinas
              .length > 0
          ) {
            await tx.turmaDisciplina.deleteMany({
              where: {
                disciplinaId: id,
                instituicaoId:
                  user.instituicaoId,
              },
            });
          }

          /*
           * Cursos publicados não podem perder
           * definitivamente o registro de origem.
           * A disciplina é desativada e removida
           * da grade, preservando o vínculo.
           */
          if (
            possuiPublicacoesRede &&
            cursoIdOrigem
          ) {
            await tx.cursoSemestreDisciplina.deleteMany(
              {
                where: {
                  disciplinaId: id,
                  instituicaoId:
                    user.instituicaoId,
                },
              }
            );

            await tx.professorDisciplina.deleteMany({
              where: {
                disciplinaId: id,
                instituicaoId:
                  user.instituicaoId,
              },
            });

            await tx.disciplinaPreRequisito.deleteMany(
              {
                where: {
                  instituicaoId:
                    user.instituicaoId,

                  OR: [
                    {
                      disciplinaId:
                        id,
                    },
                    {
                      prerequisitoId:
                        id,
                    },
                  ],
                },
              }
            );

            await tx.disciplina.update({
              where: {
                id,
              },

              data: {
                ativo: false,
                cursoId: null,
                professorId: null,
              },
            });

            const publicacoes =
              await sincronizarPublicacoesAtivasDoCurso(
                {
                  tx,

                  cursoOrigemId:
                    cursoIdOrigem,

                  instituicaoOrigemId:
                    user.instituicaoId,

                  atualizadoPorId:
                    user.id,
                }
              );

            return {
              arquivada: true,
              unidadesAtualizadas:
                publicacoes.length,
            };
          }

          await tx.disciplina.delete({
            where: {
              id,
            },
          });

          return {
            arquivada: false,
            unidadesAtualizadas: 0,
          };
        },
          {
          maxWait: 10000,
          timeout: 30000,
        }
      );
      
    return NextResponse.json({
      ok: true,

      arquivada:
        resultadoExclusao.arquivada,

      mensagem:
        resultadoExclusao.arquivada
          ? "A disciplina foi retirada do curso e desativada. O histórico e os vínculos de publicação foram preservados."
          : "Disciplina excluída com sucesso.",

      resumoSincronizacao: {
        unidadesAtualizadas:
          resultadoExclusao
            .unidadesAtualizadas,
      },
    });
  } catch (error: any) {
    console.error("ERRO API DISCIPLINA DELETE:", error);

    return NextResponse.json(
      {
        error: error?.message || "Erro ao excluir disciplina",
      },
      { status: 500 }
    );
  }
}
