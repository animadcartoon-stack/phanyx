import { validarCamposModelo } from "@/lib/documentos/campos-interativos";
import { VARIAVEIS_ANUIDADE_CONTRATO } from "@/lib/contratos/anuidade-contrato";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import {
  getLegacyDocumentTagKey,
} from "@/lib/documentos/tags-documentos";

const TAGS_AUTOMATICAS_DOCUMENTO = new Set([
  ...VARIAVEIS_ANUIDADE_CONTRATO,
  "logoInstituicao",
  "nomeInstituicao",
  "cnpjInstituicao",
  "enderecoInstituicao",
  "telefoneInstituicao",
  "emailInstituicao",
  "cidadeInstituicao",
  "estadoInstituicao",
  "cepInstituicao",
  "blocoInstituicao",

  "nomePolo",
  "enderecoPolo",
  "telefonePolo",
  "emailPolo",
  "cidadePolo",
  "estadoPolo",
  "cepPolo",
  "blocoPolo",

  "responsavelLegal",

  // Processo de trancamento de matricula
  "motivoTrancamento",
  "dataTrancamento",
  "dataInicioTrancamento",
  "dataFimTrancamento",
  "tempoTrancamento",
  "previsaoRetorno",
  "responsavelTrancamento",
  "cargoResponsavelTrancamento",
  "observacoesTrancamento",
  "numeroProtocoloTrancamento",
  "situacaoAnteriorMatricula",

  "nomeAluno",
  "cpfAluno",
  "tipoDocumentoIdentidadeAluno",
  "numeroDocumentoIdentidadeAluno",
  "dataNascimentoAluno",
  "nacionalidadeAluno",
  "disciplinasPorSemestre",
  "haTotalAprovada",
  "matriculaAluno",
  "numeroMatricula",
  "statusAluno",

  "curso",
  "cursoNome",
  "cursosContratados",
  "statusMatricula",
  "dataMatricula",
  "dataInicioAluno",
  "dataConclusao",
  "dataConclusaoAluno",
  "etapaAtual",
  "organizacaoCurricular",
  "anoCurricular",
  "semestreAtual",
  "cargaHorariaCurso",
  "cargaHorariaMinimaCurso",
  "cargaHorariaMaximaCurso",
  "percentualConclusao",
  "disciplinas",
  "disciplinasContratadas",
  "disciplinasPorCurso",

  "nomeTitularContrato",
  "cpfTitularContrato",
  "emailTitularContrato",
  "telefoneTitularContrato",
  "parentescoTitularContrato",
  "tipoTitularContrato",

  "assinaturaDiretor",
  "blocoAssinaturaDiretor",

  "cidadeAssinatura",
  "dataAtual",
  "dataEmissao",
  "horaEmissao",
  "dataHoraEmissao",

  "numeroDocumento",
  "codigoValidacao",
  "urlValidacao",
  "tituloDocumento",

  // RH - dados cadastrais jÃ¡ resolvidos automaticamente
  "nomeFuncionario",
  "funcionarioNome",
  "cpfFuncionario",
  "funcionarioCpf",
  "rgFuncionario",
  "funcionarioRg",
  "telefoneFuncionario",
  "emailFuncionario",
  "codigoFuncionario",
  "pisPasepFuncionario",
  "cargoFuncionario",
  "funcionarioCargo",
  "departamentoFuncionario",
  "funcionarioDepartamento",
  "dataAdmissaoFuncionario",
  "funcionarioDataAdmissao",
  "tipoContratoFuncionario",
  "cargaHorariaMensalFuncionario",
  "salarioBaseFuncionario",
  "funcionarioSalario",
  "statusFuncionario",
  "jornadaTrabalhoFuncionario",
  "nomeProfessor",
  "funcionarioDataDesligamento",
  "dataDesligamentoFuncionario",

  // RH - férias
  "periodoAquisitivoInicio",
  "periodoAquisitivoFim",
  "periodoGozoInicio",
  "periodoGozoFim",
  "diasFerias",
  "dataPagamentoFerias",
  "dataRetornoTrabalho",
  "valorFerias",
  "valorTercoConstitucional",
  "valorLiquidoFerias",

  // RH - ASO / medicina ocupacional
  "tipoAso",
  "numeroAso",
  "dataAso",
  "medicoResponsavel",
  "crmMedico",
  "resultadoAso",
  "observacoesAso",

  // RH - rescisão / demissão
  "motivoDemissao",
  "tipoRescisao",
  "dataAdmissao",
  "dataDemissao",
  "saldoSalario",
  "feriasVencidas",
  "feriasProporcionais",
  "decimoTerceiroProporcional",
  "avisoPrevio",
  "multaFgts",
  "descontoInss",
  "descontoIrrf",
  "outrosDescontos",
  "valorBrutoRescisao",
  "valorLiquidoRescisao",
  "valorRescisao",
  "blocoDadosFuncionarioRescisao",
  "blocoEmpregadorColaborador",
  "blocoVerbasRescisorias",
  "blocoValoresRescisao",
  "blocoAssinaturasRescisao",
  "blocoRescisaoAssinaturaCompleto",

  // RH - advertência / suspensão
  "motivoAdvertencia",
  "descricaoAdvertencia",
  "dataAdvertencia",
  "motivoSuspensao",
  "descricaoSuspensao",
  "dataInicioSuspensao",
  "dataFimSuspensao",
  "diasSuspensao",

  // RH - afastamentos
  "tipoAfastamento",
  "motivoAfastamento",
  "cidAfastamento",
  "dataInicioAfastamento",
  "dataFimAfastamento",
  "diasAfastamento",
  "dataPericia",
  "resultadoPericia",


  // RH - holerite selecionado explicitamente
  "competenciaMes",
  "competenciaAno",
  "competenciaHolerite",
  "eventosHolerite",
  "totalVencimentos",
  "totalDescontos",
  "valorLiquido",
  "baseInss",
  "baseFgts",
  "fgtsMes",
  "baseIrrf",

  "valorMatricula",
  "enrollmentFee",
]);

const DEFINICOES_CAMPOS_MANUAIS: Record<
  string,
  {
    label: string;
    tipo:
      | "texto"
      | "textarea"
      | "moeda"
      | "data"
      | "select";
    placeholder?: string;
    opcoes?: string[];
  }
> = {
  motivoCancelamentoMatricula: {
    label: "Motivo do cancelamento",
    tipo: "textarea",
    placeholder: "Informe o motivo formal do cancelamento.",
  },
  dataSolicitacaoCancelamentoMatricula: {
    label: "Data da solicitação",
    tipo: "data",
  },
  dataEfetivaCancelamentoMatricula: {
    label: "Data efetiva do cancelamento",
    tipo: "data",
  },
  responsavelCancelamentoMatricula: {
    label: "Responsável pelo processo",
    tipo: "texto",
  },
  numeroProtocoloCancelamentoMatricula: {
    label: "Protocolo do cancelamento",
    tipo: "texto",
  },
  regraContratualCancelamento: {
    label: "Regra contratual aplicada",
    tipo: "textarea",
  },
  baseCalculoMultaCancelamento: {
    label: "Base de cálculo da multa",
    tipo: "moeda",
  },
  percentualMultaCancelamento: {
    label: "Percentual da multa",
    tipo: "texto",
    placeholder: "Ex.: 10%",
  },
  valorParcelasVencidasCancelamento: {
    label: "Parcelas/valores vencidos",
    tipo: "moeda",
  },
  valorMultaCancelamento: {
    label: "Multa contratual",
    tipo: "moeda",
  },
  valorJurosCancelamento: {
    label: "Juros e encargos",
    tipo: "moeda",
  },
  valorCreditoCancelamento: {
    label: "Créditos/descontos",
    tipo: "moeda",
  },
  valorDevolucaoCancelamento: {
    label: "Valor a devolver",
    tipo: "moeda",
  },
  valorTotalCancelamento: {
    label: "Total para encerramento",
    tipo: "moeda",
  },
  situacaoFinanceiraCancelamento: {
    label: "Situação financeira",
    tipo: "select",
    opcoes: ["PENDENTE", "QUITADO", "ISENTO", "VALOR_A_DEVOLVER"],
  },
  observacoesCancelamentoMatricula: {
    label: "Observações do cancelamento",
    tipo: "textarea",
  },

  descricaoDocumento: {
    label: "Descrição ou corpo do documento",
    tipo: "textarea",
    placeholder:
      "Descreva o serviço, pagamento, finalidade ou conteúdo específico desta emissão.",
  },

  finalidadeDocumento: {
    label: "Finalidade do documento",
    tipo: "textarea",
    placeholder:
      "Informe para qual finalidade este documento está sendo emitido.",
  },

  destinatarioDocumento: {
    label: "Destinatário",
    tipo: "texto",
    placeholder:
      "Ex.: À empresa, órgão, pessoa ou setor responsável",
  },

  assuntoDocumento: {
    label: "Assunto",
    tipo: "texto",
    placeholder:
      "Ex.: Prestação de serviços audiovisuais",
  },

  observacoesDocumento: {
    label: "Observações",
    tipo: "textarea",
    placeholder:
      "Informações complementares desta emissão.",
  },

  periodoReferencia: {
    label: "Período de referência",
    tipo: "texto",
    placeholder:
      "Ex.: Agosto de 2026",
  },

  competencia: {
    label: "Competência",
    tipo: "texto",
    placeholder:
      "Ex.: Agosto de 2026",
  },

  valorDocumento: {
    label: "Valor",
    tipo: "moeda",
    placeholder:
      "Ex.: 150,00",
  },

  valorRecebido: {
    label: "Valor recebido",
    tipo: "moeda",
    placeholder:
      "Ex.: 150,00",
  },

  valor: {
    label: "Valor",
    tipo: "moeda",
    placeholder:
      "Ex.: 150,00",
  },

  nomePagador: {
    label: "Nome do pagador",
    tipo: "texto",
    placeholder:
      "Nome completo ou razão social",
  },

  documentoPagador: {
    label: "CPF ou CNPJ do pagador",
    tipo: "texto",
    placeholder:
      "Informe o CPF ou CNPJ",
  },

  formaPagamento: {
    label: "Forma de pagamento",
    tipo: "select",
    opcoes: [
      "PIX",
      "Dinheiro",
      "Cartão de crédito",
      "Cartão de débito",
      "Transferência bancária",
      "Boleto",
      "Cheque",
      "Outro",
    ],
  },

  dataPagamento: {
    label: "Data do pagamento",
    tipo: "data",
  },

  referenciaPagamento: {
    label: "Referência do pagamento",
    tipo: "texto",
    placeholder:
      "Ex.: código PIX, E2E, número do recibo ou identificação interna",
  },

  nomePrestador: {
    label: "Nome do prestador",
    tipo: "texto",
    placeholder:
      "Nome da pessoa ou empresa que realizou o serviço",
  },

  documentoPrestador: {
    label: "CPF ou CNPJ do prestador",
    tipo: "texto",
    placeholder:
      "Informe o CPF ou CNPJ",
  },

  descricaoServico: {
    label: "Descrição do serviço",
    tipo: "textarea",
    placeholder:
      "Descreva o serviço realizado.",
  },
};

function extrairTagsDoConteudo(
  conteudo?: string | null
) {
  const encontradas = Array.from(
    String(conteudo || "").matchAll(
      /{{\s*([^{}]+?)\s*}}/g
    )
  ).map((resultado) =>
    String(resultado[1] || "").trim()
  );

  return Array.from(
    new Set(encontradas)
  );
}

function montarCamposManuais(
  tags: string[]
) {
  return tags
    .filter(
      (tag) =>
        !TAGS_AUTOMATICAS_DOCUMENTO.has(
          getLegacyDocumentTagKey(
            tag
          )
        )
    )
    .map((tag) => {
      const definicao =
        DEFINICOES_CAMPOS_MANUAIS[getLegacyDocumentTagKey(tag)];

      return {
        tag,

        label:
          definicao?.label ||
          tag
            .replace(/([a-z])([A-Z])/g, "$1 $2")
            .replace(/^./, (letra) =>
              letra.toUpperCase()
            ),

        tipo:
          definicao?.tipo ||
          "texto",

        placeholder:
          definicao?.placeholder ||
          `Informe ${tag}`,

        opcoes:
          definicao?.opcoes ||
          [],
      };
    });
}

export async function GET(
  req: Request
) {
  try {
    const user =
      await getUserFromToken();

    if (
      !user ||
      user.role !== "ADMIN"
    ) {
      return NextResponse.json(
        {
          error:
            "Sem permissão",
        },
        {
          status: 403,
        }
      );
    }

    const { searchParams } =
      new URL(req.url);

    const somenteAtivos =
      searchParams.get(
        "somenteAtivos"
      ) === "1";

    const templates =
      await prisma.documentoTemplate.findMany({
        where: {
          instituicaoId:
            user.instituicaoId,

          ...(somenteAtivos
            ? {
                ativo: true,
              }
            : {}),
        },

        orderBy: [
          {
            ativo: "desc",
          },
          {
            tipo: "asc",
          },
          {
            nome: "asc",
          },
        ],
      });

    const templatesComCampos =
      templates.map((template) => {
        const tags =
          extrairTagsDoConteudo(
            template.conteudo
          );

        const tagsAutomaticas =
          tags.filter((tag) =>
            TAGS_AUTOMATICAS_DOCUMENTO.has(
              getLegacyDocumentTagKey(
                tag
              )
            )
          );

        const camposManuais =
          montarCamposManuais(tags);

        return {
          ...template,

          tags,

          tagsAutomaticas,

          tagsManuais:
            camposManuais.map(
              (campo) =>
                campo.tag
            ),

          camposManuais,

          formatoImpressao:
            template.formatoImpressao ||
            "A4_INTEIRA",
        };
      });

    return NextResponse.json(
      templatesComCampos
    );
  } catch (error: any) {
    console.error(
      "Erro ao listar templates:",
      error
    );

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Erro ao listar templates",
      },
      {
        status: 500,
      }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();

    const nome = String(body?.nome || "").trim();
    const descricao = body?.descricao ? String(body.descricao).trim() : null;
    const tipo = String(body?.tipo || "").trim();
    const contexto = body?.contexto ? String(body.contexto).trim() : null;
    const conteudo = String(body?.conteudo || "").trim();
    const ativo = Boolean(body?.ativo ?? true);
    const exigeAssinatura = Boolean(body?.exigeAssinatura ?? false);

    const formatoImpressao =
        body?.formatoImpressao === "DUAS_VIAS_A4"
    ? "DUAS_VIAS_A4"
    : "A4_INTEIRA";

    const camposVisuais = Array.isArray(body?.camposVisuais)
  ? body.camposVisuais
  : [];

    if (!nome) {
      return NextResponse.json(
        { error: "Nome é obrigatório" },
        { status: 400 }
      );
    }

    if (!tipo) {
      return NextResponse.json(
        { error: "Tipo é obrigatório" },
        { status: 400 }
      );
    }

    if (!conteudo) {
      return NextResponse.json(
        { error: "Conteúdo do template é obrigatório" },
        { status: 400 }
      );
    }

    const erroCampos = validarCamposModelo(conteudo ?? "");
    if (erroCampos) {
      return NextResponse.json({ codigo: erroCampos }, { status: 422 });
    }

    const template = await prisma.documentoTemplate.create({
      data: {
        nome,
        descricao,
        tipo: tipo as any,
        contexto,
        conteudo,
        ativo,
        exigeAssinatura,
        formatoImpressao,
        camposVisuais,
        instituicaoId: user.instituicaoId,
      },
    });

    return NextResponse.json(template, { status: 201 });
  } catch (error: any) {
    console.error("Erro ao criar template:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao criar template" },
      { status: 500 }
    );
  }
}