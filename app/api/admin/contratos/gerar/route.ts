import { montarDadosAnuidadeContrato } from "@/lib/contratos/anuidade-contrato";
import { ErroContratoMatricula, validarVariaveisContrato } from "@/lib/contratos/validacao-contrato";
import { valoresEtapaDocumento } from "@/lib/academico/organizacao";
import { resumoCursosDocumento } from "@/lib/documentos/cursos-contratados";
import { anexarResumoPrecoIntegral } from "@/lib/contratos/resumo-preco-integral";
import { anexarResumoModalidades } from "@/lib/contratos/resumo-modalidades";
import { nomeContratacaoModalidades } from "@/lib/matriculas/combos";
import { posicionarAssinaturasAntesDoAnexo, renderizarCamposEscolha, selecionarConteudoContrato } from "@/lib/documentos/campos-interativos";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { replaceDocumentTags } from "@/lib/documentos/tags-documentos";
import { montarDadosBolsaDocumento } from "@/lib/documentos/bolsa-documento";
import { montarEscopoContratado } from "@/lib/matriculas/escopo-contratado";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatarDataAtual(localeDocumento) {
  return new Date().toLocaleDateString("pt-BR");
}

function formatarMoeda(valor: number, locale = "pt-BR") {
  return Number(valor || 0).toLocaleString(locale, {
    style: "currency",
    currency: "BRL",
  });
}

function montarEnderecoContrato(
  dados?: any
) {
  const ruaNumero = [
    dados?.endereco,
    dados?.numero,
  ]
    .filter(Boolean)
    .join(", ");

  const cidadeEstado = [
    dados?.cidade,
    dados?.estado,
  ]
    .filter(Boolean)
    .join(" - ");

  return [
    ruaNumero,
    dados?.bairro,
    cidadeEstado,
    dados?.cep
      ? `CEP: ${dados.cep}`
      : "",
  ]
    .filter(Boolean)
    .join(" • ") || "-";
}

function escaparRegex(valor: string) {
  return valor.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
}

function substituirTemplate(
  template: string,
  valores: Record<string, string>
) {
  return replaceDocumentTags(
    template,
    valores
  );
}

function calcularIdade(dataNascimento?: Date | string | null) {
  if (!dataNascimento) return null;

  const nascimento = new Date(dataNascimento);
  if (Number.isNaN(nascimento.getTime())) return null;

  const hoje = new Date();
  let idade = hoje.getFullYear() - nascimento.getFullYear();

  const aindaNaoFezAniversario =
    hoje.getMonth() < nascimento.getMonth() ||
    (hoje.getMonth() === nascimento.getMonth() &&
      hoje.getDate() < nascimento.getDate());

  if (aindaNaoFezAniversario) idade--;

  return idade;
}

function obterTitularContrato(aluno: any) {
  const idade =
    calcularIdade(
      aluno?.dataNascimento
    );

  const alunoEhMenor =
    idade !== null &&
    idade < 18;

  if (alunoEhMenor) {
    return {
      nome:
        aluno?.nomeResponsavel ||
        aluno?.nome ||
        "-",

      cpf:
        aluno?.cpfResponsavel ||
        aluno?.cpf ||
        "-",

      email:
        aluno?.emailResponsavel ||
        "-",

      telefone:
        aluno?.telefoneResponsavel ||
        "-",

      parentesco:
        aluno?.parentescoResponsavel ||
        "Responsável legal",

      tipo:
        "Responsável legal",
    };
  }

  return {
    nome:
      aluno?.nome || "-",

    cpf:
      aluno?.cpf || "-",

    email:
      aluno?.user?.email || "-",

    telefone:
      aluno?.telefone || "-",

    parentesco:
      "O próprio aluno",

    tipo:
      "O próprio aluno",
  };
}

async function processarContrato(req: Request, atualizar = false) {
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const matriculaIdParam = Number(searchParams.get("matriculaId"));
    const alunoIdParam = Number(searchParams.get("alunoId"));

    const localesDocumento =
      new Set([
        "pt-BR",
        "pt-PT",
        "en-US",
        "es-ES",
        "fr-FR",
      ]);

    const localeDocumento =
      localesDocumento.has(
        String(
          searchParams.get("locale") ||
          ""
        )
      )
        ? String(
            searchParams.get("locale")
          )
        : "pt-BR";

    let matricula = null as any;

    if (Number.isFinite(matriculaIdParam) && matriculaIdParam > 0) {
      matricula = await prisma.matricula.findFirst({
        where: {
          id: matriculaIdParam,
          instituicaoId: user.instituicaoId,
        },
        include: {
          turmaPrincipal: { select: { dataFim: true } },
          aluno: {
            include: {
              instituicao: true,

              polo: true,

              user: {
                select: {
                  email: true,
                },
              },
            },
          },
          curso: {
            include: {
              semestres: {
                orderBy: { numero: "asc" },
                include: {
                  disciplinas: {
                    include: {
                      disciplina: true,
                    },
                  },
                },
              },
            },
          },
          disciplinasContratadas: {
            orderBy: [
              { semestreNumeroSnapshot: "asc" },
              { ordemSnapshot: "asc" },
              { disciplinaNomeSnapshot: "asc" },
            ],
          },
          itens: {
            include: {
              disciplina: true,
              turma: true,
            },
          },
          lancamentosFinanceiros: {
            where: {
              status: {
                in: ["PENDENTE", "PARCIAL", "PAGO", "ATRASADO"] as any,
              },
            },
          },
          contratos: {
            where: {
              status: {
                not: "CANCELADO",
              },
            },
            include: {
              assinatura: true,
            },
            orderBy: {
              id: "desc",
            },
            take: 1,
          },
        },
      });
    } else if (Number.isFinite(alunoIdParam) && alunoIdParam > 0) {
      matricula = await prisma.matricula.findFirst({
        where: {
          alunoId: alunoIdParam,
          instituicaoId: user.instituicaoId,
        },
        include: {
          turmaPrincipal: { select: { dataFim: true } },
          aluno: {
            include: {
              instituicao: true,

              polo: true,

              user: {
                select: {
                  email: true,
                },
              },
            },
          },
          curso: {
            include: {
              semestres: {
                orderBy: { numero: "asc" },
                include: {
                  disciplinas: {
                    include: {
                      disciplina: true,
                    },
                  },
                },
              },
            },
          },
          disciplinasContratadas: {
            orderBy: [
              { semestreNumeroSnapshot: "asc" },
              { ordemSnapshot: "asc" },
              { disciplinaNomeSnapshot: "asc" },
            ],
          },
          itens: {
            include: {
              disciplina: true,
              turma: true,
            },
          },
          lancamentosFinanceiros: {
            where: {
              status: {
                in: ["PENDENTE", "PARCIAL", "PAGO", "ATRASADO"] as any,
              },
            },
          },
          contratos: {
            where: {
              status: {
                not: "CANCELADO",
              },
            },
            include: {
              assinatura: true,
            },
            orderBy: {
              id: "desc",
            },
            take: 1,
          },
        },
        orderBy: {
          id: "desc",
        },
      });
    }

    if (!matricula) {
      return NextResponse.json(
        { error: "Matrícula não encontrada" },
        { status: 404 }
      );
    }

    const config = await prisma.configuracaoInstituicao.findUnique({
      where: {
        instituicaoId: user.instituicaoId,
      },
    });

    const templateContrato = await prisma.documentoTemplate.findFirst({
      where: {
        instituicaoId: user.instituicaoId,
        tipo: "CONTRATO",
        ativo: true,
        OR: [
          { contexto: "MATRICULA" },
          { contexto: "Matrícula" },
          { contexto: "matricula" },
          { contexto: "Enrollment" },
          { contexto: null },
        ],
      },
      orderBy: {
        atualizadoEm: "desc",
      },
    });

    const logosInstitucionais =
      await prisma.instituicaoLogo.findMany({
        where: {
          instituicaoId:
            user.instituicaoId,
          ativa: true,
        },

        select: {
          id: true,
          tipo: true,
          arquivoUrl: true,
          principal: true,
        },

        orderBy: [
          {
            principal: "desc",
          },
          {
            id: "asc",
          },
        ],
      });

    const modoLogo =
      String(
        templateContrato?.modoLogo ||
        "AUTOMATICA"
      ).toUpperCase();

    const estiloDocumento =
      String(
        config?.estiloDocumento ||
        "INSTITUCIONAL"
      ).toUpperCase();

    const cabecalhoEscuro =
      estiloDocumento ===
      "PHANYX_CLASSICO" ||
      estiloDocumento ===
      "PHANYX_MODERNO";

    const encontrarPorTipo = (
      tipoLogo: string
    ) =>
      logosInstitucionais.find(
        (logo) =>
          String(logo.tipo) ===
          tipoLogo
      ) || null;

    const logoPrincipal =
      logosInstitucionais.find(
        (logo) =>
          logo.principal
      ) ||
      encontrarPorTipo(
        "PRINCIPAL"
      );

    const logoPersonalizada =
      templateContrato
        ?.logoInstituicaoId
        ? logosInstitucionais.find(
          (logo) =>
            logo.id ===
            templateContrato.logoInstituicaoId
        ) || null
        : null;

    let logoDocumentoUrl:
      | string
      | null =
      config?.logoUrl || null;

    if (
      modoLogo ===
      "SEM_LOGO"
    ) {
      logoDocumentoUrl = null;
    } else if (
      modoLogo ===
      "PERSONALIZADA"
    ) {
      logoDocumentoUrl =
        logoPersonalizada
          ?.arquivoUrl ||
        logoPrincipal
          ?.arquivoUrl ||
        config?.logoUrl ||
        null;
    } else if (
      modoLogo ===
      "FUNDO_ESCURO"
    ) {
      logoDocumentoUrl =
        encontrarPorTipo(
          "FUNDO_ESCURO"
        )?.arquivoUrl ||
        logoPrincipal
          ?.arquivoUrl ||
        config?.logoUrl ||
        null;
    } else if (
      modoLogo ===
      "FUNDO_CLARO"
    ) {
      logoDocumentoUrl =
        encontrarPorTipo(
          "FUNDO_CLARO"
        )?.arquivoUrl ||
        logoPrincipal
          ?.arquivoUrl ||
        config?.logoUrl ||
        null;
    } else if (
      modoLogo ===
      "PRINCIPAL"
    ) {
      logoDocumentoUrl =
        logoPrincipal
          ?.arquivoUrl ||
        config?.logoUrl ||
        null;
    } else {
      /*
       * AUTOMÁTICA:
       * cabeçalho escuro procura primeiro
       * a versão FUNDO_ESCURO.
       */
      logoDocumentoUrl =
        (
          cabecalhoEscuro
            ? encontrarPorTipo(
              "FUNDO_ESCURO"
            )
            : encontrarPorTipo(
              "FUNDO_CLARO"
            )
        )?.arquivoUrl ||
        logoPrincipal
          ?.arquivoUrl ||
        config?.logoUrl ||
        null;
    }

    const disciplinasLista = Array.from(
      new Set(
        matricula.itens
          .map((item) => item.disciplina?.nome?.trim())
          .filter(Boolean) as string[]
      )
    );

    const turmasLista = Array.from(
      new Set(
        matricula.itens
          .map((item: any) => item.turma?.nome?.trim())
          .filter(Boolean) as string[]
      )
    );

    const dadosCursosContratados = resumoCursosDocumento(matricula.contratacaoModalidades, matricula.curso?.nome);

    const cursoNome =
      nomeContratacaoModalidades(matricula.contratacaoModalidades) || matricula.curso?.nome?.trim() ||
      "Curso não informado";

    const disciplinasTexto =
      disciplinasLista.length > 0
        ? disciplinasLista.map((d) => `- ${d}`).join("\n")
        : "- Não informado";


    let disciplinasContratadasBase =
      Array.isArray(
        matricula.disciplinasContratadas
      )
        ? matricula.disciplinasContratadas
        : [];

    if (
      disciplinasContratadasBase.length === 0 &&
      matricula.cursoId
    ) {
      try {
        disciplinasContratadasBase =
          await montarEscopoContratado({
            instituicaoId:
              user.instituicaoId,
            cursoId:
              matricula.cursoId,
            tipoContratacao:
              "CURSO_COMPLETO",
          });
      } catch {
        disciplinasContratadasBase = [];
      }
    }

    const gruposDisciplinasContratadas =
      new Map<
        string,
        {
          numero: number | null;
          titulo: string;
          nomes: string[];
        }
      >();

    for (
      const item
      of disciplinasContratadasBase
    ) {
      const numero =
        item.semestreNumeroSnapshot ??
        null;

      const titulo =
        item.semestreTituloSnapshot
          ?.trim() ||
        (
          numero
            ? `${numero}º Módulo`
            : "Disciplinas contratadas"
        );

      const chave =
        numero !== null
          ? `modulo-${numero}`
          : `sem-modulo-${titulo}`;

      if (
        !gruposDisciplinasContratadas.has(
          chave
        )
      ) {
        gruposDisciplinasContratadas.set(
          chave,
          {
            numero,
            titulo,
            nomes: [],
          }
        );
      }

      const nome =
        item.disciplinaNomeSnapshot
          ?.trim();

      if (nome) {
        const grupo =
          gruposDisciplinasContratadas.get(
            chave
          );

        if (
          grupo &&
          !grupo.nomes.includes(nome)
        ) {
          grupo.nomes.push(nome);
        }
      }
    }

    const disciplinasContratadasTexto =
      gruposDisciplinasContratadas.size >
      0
        ? Array.from(
            gruposDisciplinasContratadas.values()
          )
            .sort((a, b) => {
              if (
                a.numero === null &&
                b.numero !== null
              ) {
                return 1;
              }

              if (
                a.numero !== null &&
                b.numero === null
              ) {
                return -1;
              }

              return (
                (a.numero ?? 0) -
                (b.numero ?? 0)
              );
            })
            .map((grupo) => {
              const nomes =
                [...grupo.nomes].sort(
                  (a, b) =>
                    a.localeCompare(
                      b,
                      "pt-BR"
                    )
                );

              return `${grupo.titulo}\n${nomes
                .map(
                  (nome) =>
                    `- ${nome}`
                )
                .join("\n")}`;
            })
            .join("\n\n")
        : "- Não informado";
    const valorLancamentos = matricula.lancamentosFinanceiros.reduce(
      (acc: number, item: any) =>
        acc + Number(item.valorFinal ?? item.valorOriginal ?? 0),
      0
    );

    const valorContrato =
      valorLancamentos ||
      Number(matricula.valorMatricula || 0) ||
      Number((Number(matricula.bolsaPercentual) === 100 ? 0 : matricula.valorMensalidade) || 0) ||
      0;

    const template =
      templateContrato?.conteudo ||
      config?.contratoTemplate ||
      `CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS

A instituição {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, neste ato representada por {{responsavelLegal}}, celebra contrato com o(a) aluno(a) {{nomeAluno}}, CPF {{cpfAluno}}, matrícula {{matriculaAluno}}, para o curso {{curso}}.

Disciplinas contratadas:
{{disciplinas}}

Valor contratado:
{{valorContrato}}

E por estarem de pleno acordo, firmam o presente contrato.

{{cidadeAssinatura}}, {{dataAtual}}.`;

    const dadosAnuidade = montarDadosAnuidadeContrato(template, matricula, localeDocumento);
    if (dadosAnuidade.pendencia) {
      throw new ErroContratoMatricula(dadosAnuidade.pendencia);
    }

    let numeroMatriculaOficial =
      matricula.numeroMatricula || matricula.aluno?.matricula || "";

    if (!numeroMatriculaOficial) {
      const novoNumero = String(matricula.id).padStart(8, "0");

      await prisma.matricula.update({
        where: { id: matricula.id },
        data: { numeroMatricula: novoNumero },
      });

      numeroMatriculaOficial = novoNumero;
    }

    const titularContrato = obterTitularContrato(matricula.aluno);

    const agora =
      new Date();

    const polo =
      matricula.aluno?.polo || null;

    const nomeUnidadeDocumento =
      polo?.nome?.trim() ||
      config?.nomeUnidadePrincipal?.trim() ||
      (config?.cidade?.trim()
        ? `SEDE - ${config.cidade.trim()}`
        : "SEDE");

    const dadosUnidadeDocumento =
      polo || config;

    const enderecoInstituicao =
      montarEnderecoContrato(
        config
      );

    const enderecoPolo =
      montarEnderecoContrato(
        dadosUnidadeDocumento
      );

    const cargaHorariaCursoCadastrada =
      Number(
        (matricula.curso as any)
          ?.cargaHoraria || 0
      );

    const cargaHorariaDisciplinas =
      matricula.itens.reduce(
        (
          total: number,
          item: any
        ) =>
          total +
          Number(
            item.disciplina
              ?.cargaHoraria || 0
          ),
        0
      );

    const cargaHorariaCurso =
      cargaHorariaCursoCadastrada ||
      cargaHorariaDisciplinas;

    const numeroDocumento =
      `CONTRATO-${agora.getFullYear()}-${String(
        matricula.id
      ).padStart(6, "0")}`;

    const dadosBolsaDocumento =
      montarDadosBolsaDocumento(
        matricula,
        localeDocumento
      );

    const contratoBase =
      substituirTemplate(template, {
        ...dadosBolsaDocumento,
        ...dadosAnuidade.valores,
        logoInstituicao: "",

        nomeInstituicao:
          config?.nomeFantasia ||
          matricula.aluno
            ?.instituicao?.nome ||
          "Instituição",

        cnpjInstituicao:
          config?.cnpj || "-",

        enderecoInstituicao,

        telefoneInstituicao:
          config?.telefone || "-",

        emailInstituicao:
          config?.email || "-",

        cidadeInstituicao:
          config?.cidade || "-",

        estadoInstituicao:
          config?.estado || "-",

        cepInstituicao:
          config?.cep || "-",

        responsavelLegal:
          config?.responsavelNome ||
          "-",

        nomeAluno:
          matricula.aluno?.nome ||
          "-",

        cpfAluno:
          matricula.aluno?.cpf ||
          "-",

        matriculaAluno:
          numeroMatriculaOficial,

        numeroMatricula:
          numeroMatriculaOficial,

        statusAluno:
          matricula.aluno
            ?.statusAluno || "-",

        dataNascimentoAluno:
          matricula.aluno
            ?.dataNascimento
            ? new Date(
              matricula.aluno
                .dataNascimento
            ).toLocaleDateString(
              "pt-BR"
            )
            : "-",

        nomeTitularContrato:
          titularContrato.nome,

        cpfTitularContrato:
          titularContrato.cpf,

        emailTitularContrato:
          titularContrato.email,

        telefoneTitularContrato:
          titularContrato.telefone,

        parentescoTitularContrato:
          titularContrato.parentesco,

        tipoTitularContrato:
          titularContrato.tipo,

        curso:
          cursoNome,

        cursoNome,
        cursosContratados: dadosCursosContratados.cursosContratados,
        disciplinasPorCurso: dadosCursosContratados.disciplinasPorCurso,

        disciplinas:
          disciplinasTexto,
        disciplinasContratadas:
          disciplinasContratadasTexto,

        disciplinasPorSemestre:
          disciplinasContratadasTexto,

        statusMatricula:
          matricula.status || "-",

        dataMatricula:
          matricula.createdAt
            ? new Date(
              matricula.createdAt
            ).toLocaleDateString(
              "pt-BR"
            )
            : "-",

        dataInicioAluno:
          matricula.createdAt
            ? new Date(
              matricula.createdAt
            ).toLocaleDateString(
              "pt-BR"
            )
            : "-",

        ...valoresEtapaDocumento(matricula, localeDocumento),
        semestreAtual:
          matricula.semestre !==
            null &&
            matricula.semestre !==
            undefined
            ? String(
              matricula.semestre
            )
            : "-",

        cargaHorariaCurso:
          cargaHorariaCurso > 0
            ? `${cargaHorariaCurso}h`
            : "-",

        nomePolo:
          nomeUnidadeDocumento,

        enderecoPolo,

        telefonePolo:
          dadosUnidadeDocumento?.telefone || "-",

        emailPolo:
          dadosUnidadeDocumento?.email || "-",

        cidadePolo:
          dadosUnidadeDocumento?.cidade || "-",

        estadoPolo:
          dadosUnidadeDocumento?.estado || "-",

        cepPolo:
          dadosUnidadeDocumento?.cep || "-",

        valorContrato:
          formatarMoeda(
            valorContrato
          ),

        valorMatricula:
          formatarMoeda(
            Number(
              matricula.valorMatricula ??
              matricula.curso
                ?.valorMatricula ??
              0
            ),
            localeDocumento
          ),

        cidadeAssinatura:
          config?.cidadeAssinatura ||
          config?.cidade ||
          "-",

        dataAtual:
          agora.toLocaleDateString(
            "pt-BR"
          ),

        dataEmissao:
          agora.toLocaleDateString(
            "pt-BR"
          ),

        horaEmissao:
          agora.toLocaleTimeString(
            "pt-BR"
          ),

        dataHoraEmissao:
          agora.toLocaleString(
            "pt-BR"
          ),

        numeroDocumento,

        tituloDocumento:
          templateContrato?.nome ||
          "Contrato educacional",

        assinaturaDiretor: "",

        blocoAssinaturaDiretor: "",
      });

    const contratoComModalidades = await anexarResumoModalidades(contratoBase, matricula.contratacaoModalidades, localeDocumento);
    const contratoGerado = await anexarResumoPrecoIntegral(contratoComModalidades, matricula.planoPagamentoContratado, localeDocumento);
    validarVariaveisContrato(contratoGerado, true);

    let contratoExistente = matricula.contratos?.[0] || null;

    if (!contratoExistente) {
      const instituicaoId = user.instituicaoId;
      contratoExistente = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Matricula" WHERE "id" = ${matricula.id} AND "instituicaoId" = ${instituicaoId} FOR UPDATE`;
        const atual = await tx.matricula.findFirst({
          where: { id: matricula.id, instituicaoId },
          select: { updatedAt: true },
        });
        if (!atual || atual.updatedAt.getTime() !== matricula.updatedAt.getTime()) return null;
        const existente = await tx.contrato.findFirst({
          where: { matriculaId: matricula.id, instituicaoId, status: { not: "CANCELADO" } },
          include: { assinatura: true }, orderBy: { id: "desc" },
        });
        return existente ?? tx.contrato.create({
          data: { alunoId: matricula.aluno.id, instituicaoId, matriculaId: matricula.id,
            conteudo: contratoGerado, status: "PENDENTE" },
          include: { assinatura: true },
        });
      });
      if (!contratoExistente) {
        return NextResponse.json({ error: "A matrícula mudou. Abra o contrato novamente." }, { status: 409 });
      }
    }

    if (atualizar) {
      const atualizado = await prisma.contrato.updateMany({
        where: {
          id: contratoExistente.id,
          instituicaoId: user.instituicaoId,
          status: "PENDENTE",
          dataAssinatura: null,
          assinaturaSecretariaEm: null,
          assinatura: { is: null },
          conteudo: contratoExistente.conteudo,
          tokenAssinatura: contratoExistente.tokenAssinatura,
        },
        data: {
          conteudo: contratoGerado,
          tokenAssinatura: crypto.randomUUID(),
        },
      });

      if (atualizado.count !== 1) {
        return NextResponse.json({
          error: "Contrato assinado ou alterado. Atualizacao nao permitida."
        }, { status: 409 });
      }

      contratoExistente = await prisma.contrato.findUniqueOrThrow({
        where: { id: contratoExistente.id },
        include: { assinatura: true },
      });
    }

    const contratoFinal = renderizarCamposEscolha(
      posicionarAssinaturasAntesDoAnexo(selecionarConteudoContrato(contratoExistente.conteudo, contratoGerado)),
      contratoExistente.assinatura?.respostasCampos as Record<string, number> | null ?? {},
    );
    return NextResponse.json({
      matricula: {
        id: matricula.id,
        status: matricula.status,
        semestre: matricula.semestre,
      },
      contrato: contratoExistente
        ? {
          id: contratoExistente.id,
          status: contratoExistente.status,
          tokenAssinatura: contratoExistente.tokenAssinatura,
          dataCriacao: contratoExistente.dataCriacao,
          dataAssinatura: contratoExistente.dataAssinatura,
          assinatura: contratoExistente.assinatura || null,
          assinaturaSecretariaImagem:
            contratoExistente.assinaturaSecretariaImagem || null,
          assinaturaSecretariaNome:
            contratoExistente.assinaturaSecretariaNome || null,
          assinaturaSecretariaEm:
            contratoExistente.assinaturaSecretariaEm || null,
        }
        : null,
      aluno: {
        id: matricula.aluno.id,
        nome: matricula.aluno.nome,
        cpf: matricula.aluno.cpf,
        matricula: numeroMatriculaOficial,
      },
      instituicao: {
        nomeFantasia:
          config?.nomeFantasia || matricula.aluno?.instituicao?.nome || "Instituição",
        cnpj: config?.cnpj || "-",

        telefone:
          config?.telefone || "-",

        email:
          config?.email || "-",

        endereco:
          config?.endereco || "-",

        numero:
          config?.numero || "-",

        bairro:
          config?.bairro || "-",

        cidade:
          config?.cidade || "-",

        estado:
          config?.estado || "-",

        cep:
          config?.cep || "-",

        responsavelNome: config?.responsavelNome || "-",
        responsavelCargo: config?.responsavelCargo || "-",
        cidadeAssinatura: config?.cidadeAssinatura || config?.cidade || "-",
        logoUrl:
          logoDocumentoUrl,
        modoLogo:
          modoLogo,

        logoInstituicaoId:
          templateContrato
            ?.logoInstituicaoId ||
          null,
        estiloDocumento: config?.estiloDocumento || "INSTITUCIONAL",
        assinaturaDiretorUrl: config?.certificadoAssinaturaUrl || null,
        enderecoCompleto: [
          config?.endereco,
          config?.numero,
          config?.cidade,
          config?.estado,
          config?.cep,
        ]
          .filter(Boolean)
          .join(" • "),
      },
      curso: cursoNome,
      turmas: turmasLista,
      disciplinas: disciplinasLista,
      valorContrato,
      contratoFinal,
      titularContrato: { nome: titularContrato.nome },

      template: templateContrato
        ? {
          id: templateContrato.id,
          nome: templateContrato.nome,
          camposVisuais: templateContrato.camposVisuais || [],
        }
        : null,

      camposVisuais: templateContrato?.camposVisuais || [],

      observacoesContrato: config?.observacoesContrato || "",
    });
  } catch (error: any) {
    if (error instanceof ErroContratoMatricula) {
      return NextResponse.json({ codigo: error.codigo, error: error.message }, { status: error.status });
    }
    console.error("Erro ao gerar contrato:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao gerar contrato" },
      { status: 500 }
    );
  }
}


export async function GET(req: Request) {
  return processarContrato(req);
}

export async function POST(req: Request) {
  return processarContrato(req, true);
}
