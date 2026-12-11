import { exameCompativel, moedaRhConfirmada, paisRhInternacional, requisitosRegistroRh } from "@/lib/documentos/registros-rh-template";
import { statusRhInvalidos } from "@/lib/documentos/opcoes-registros-rh-servidor";
import { valoresHistoricoTemplate } from "@/lib/documentos/historico-template";
import { montarDadosAnuidadeContrato, VARIAVEIS_ANUIDADE_CONTRATO } from "@/lib/contratos/anuidade-contrato";
import { idiomaTemplateDocumento, moedaTemplateDocumento, fusoTemplateDocumento } from "@/lib/documentos/idioma-template";
import { formatarDataCivilAcademica } from "@/lib/internacionalizacao/data-civil-academica";
import { resumoCursosDocumento } from "@/lib/documentos/cursos-contratados";
import { valoresEtapaDocumento } from "@/lib/academico/organizacao";
import { anexarResumoModalidades } from "@/lib/contratos/resumo-modalidades";
import { nomeContratacaoModalidades } from "@/lib/matriculas/combos";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import {
  getLegacyDocumentTagKey,
  replaceDocumentTags,
} from "@/lib/documentos/tags-documentos";
import { montarDadosBolsaDocumento } from "@/lib/documentos/bolsa-documento";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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

function listarTagsNaoResolvidas(
  conteudo: string
) {
  const tags = Array.from(
    String(conteudo || "").matchAll(
      /{{\s*([^{}]+?)\s*}}/g
    )
  ).map((resultado) =>
    String(resultado[1] || "").trim()
  );

  return Array.from(
    new Set(tags)
  );
}

function calcularIdadeAluno(
  dataNascimento: Date | string | null | undefined,
  fuso?: string,
) {
  if (!dataNascimento) {
    return null;
  }

  const nascimento =
    new Date(dataNascimento);

  if (
    Number.isNaN(
      nascimento.getTime()
    )
  ) {
    return null;
  }

  const partesHoje = new Intl.DateTimeFormat("en-US", { timeZone: fuso, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const parte = (tipo: "year" | "month" | "day") => Number(partesHoje.find(p => p.type === tipo)?.value);
  const idadeNoAno = parte("year") - nascimento.getUTCFullYear();
  const mesNascimento = nascimento.getUTCMonth() + 1;
  const aniversarioAindaNaoOcorreu = parte("month") < mesNascimento ||
    (parte("month") === mesNascimento && parte("day") < nascimento.getUTCDate());
  const idade = idadeNoAno - Number(aniversarioAindaNaoOcorreu);

  return idade;
}

function gerarCodigoValidacaoDocumento(
  documentoId: number,
  criadoEm: Date
) {
  const ano =
    criadoEm.getFullYear();

  const mes = String(
    criadoEm.getMonth() + 1
  ).padStart(2, "0");

  const dia = String(
    criadoEm.getDate()
  ).padStart(2, "0");

  const hora = String(
    criadoEm.getHours()
  ).padStart(2, "0");

  const minuto = String(
    criadoEm.getMinutes()
  ).padStart(2, "0");

  return `PHANYX-${ano}${mes}${dia}-${documentoId}-${hora}${minuto}`;
}

function juntarPartes(partes: Array<string | null | undefined>, separador = " ") {
  return partes.filter((p) => p && String(p).trim()).join(separador);
}

function montarEndereco(dados?: any) {
  const ruaNumero = juntarPartes([dados?.endereco, dados?.numero], ", ");
  const cidadeEstado = juntarPartes([dados?.cidade, dados?.estado], " - ");

  return [
    ruaNumero,
    dados?.bairro,
    cidadeEstado,
    dados?.cep ? `CEP: ${dados.cep}` : "",
  ]
    .filter(Boolean)
    .join("\n") || "-";
}

function montarBlocoInstituicao(config?: any) {
  return [
    config?.nomeFantasia || "Instituição",
    config?.cnpj ? `CNPJ: ${config.cnpj}` : "",
    montarEndereco(config),
    config?.telefone ? `Telefone: ${config.telefone}` : "",
    config?.email ? `E-mail: ${config.email}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function montarBlocoPolo(polo?: any) {
  if (!polo) return "-";

  return [
    polo?.nome || "Polo",
    montarEndereco(polo),
    polo?.telefone ? `Telefone: ${polo.telefone}` : "",
    polo?.email ? `E-mail: ${polo.email}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function extrairTagsTemplate(
  conteudo?: string | null
) {
  const tags = Array.from(
    String(conteudo || "").matchAll(
      /{{\s*([^{}]+?)\s*}}/g
    )
  ).map((resultado) =>
    String(resultado[1] || "").trim()
  );

  return Array.from(new Set(tags));
}

function converterMoedaParaNumero(
  valor: unknown
) {
  if (
    typeof valor === "number"
  ) {
    return Number.isFinite(valor)
      ? valor
      : null;
  }

  const texto = String(
    valor ?? ""
  )
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/\s/g, "");

  if (!texto) {
    return null;
  }

  let normalizado = texto;

  if (
    normalizado.includes(".") &&
    normalizado.includes(",")
  ) {
    normalizado = normalizado
      .replace(/\./g, "")
      .replace(",", ".");
  } else if (
    normalizado.includes(",")
  ) {
    normalizado =
      normalizado.replace(",", ".");
  }

  const numero = Number(normalizado);

  return Number.isFinite(numero)
    ? numero
    : null;
}

const UNIDADES_EXTENSO = [
  "",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
];

const ESPECIAIS_EXTENSO = [
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];

const DEZENAS_EXTENSO = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];

const CENTENAS_EXTENSO = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

function numeroAte999PorExtenso(
  numero: number
): string {
  const valor =
    Math.trunc(numero);

  if (valor === 0) {
    return "";
  }

  if (valor === 100) {
    return "cem";
  }

  const centenas =
    Math.floor(valor / 100);

  const restoCentenas =
    valor % 100;

  const partes: string[] = [];

  if (centenas > 0) {
    partes.push(
      CENTENAS_EXTENSO[
      centenas
      ]
    );
  }

  if (restoCentenas > 0) {
    if (partes.length > 0) {
      partes.push("e");
    }

    if (
      restoCentenas >= 10 &&
      restoCentenas <= 19
    ) {
      partes.push(
        ESPECIAIS_EXTENSO[
        restoCentenas - 10
        ]
      );
    } else {
      const dezenas =
        Math.floor(
          restoCentenas / 10
        );

      const unidades =
        restoCentenas % 10;

      if (dezenas > 0) {
        partes.push(
          DEZENAS_EXTENSO[
          dezenas
          ]
        );
      }

      if (unidades > 0) {
        if (dezenas > 0) {
          partes.push("e");
        }

        partes.push(
          UNIDADES_EXTENSO[
          unidades
          ]
        );
      }
    }
  }

  return partes.join(" ");
}

function numeroInteiroPorExtenso(
  numero: number
): string {
  let restante =
    Math.max(
      0,
      Math.trunc(numero)
    );

  if (restante === 0) {
    return "zero";
  }

  const partes: string[] = [];

  const escalas = [
    {
      valor: 1_000_000_000,
      singular: "bilhão",
      plural: "bilhões",
    },
    {
      valor: 1_000_000,
      singular: "milhão",
      plural: "milhões",
    },
    {
      valor: 1_000,
      singular: "mil",
      plural: "mil",
    },
  ];

  for (
    const escala of escalas
  ) {
    const quantidade =
      Math.floor(
        restante /
        escala.valor
      );

    if (quantidade <= 0) {
      continue;
    }

    if (
      escala.valor === 1_000 &&
      quantidade === 1
    ) {
      partes.push("mil");
    } else {
      partes.push(
        `${numeroAte999PorExtenso(
          quantidade
        )} ${quantidade === 1
          ? escala.singular
          : escala.plural
        }`
      );
    }

    restante %=
      escala.valor;
  }

  if (restante > 0) {
    const usarConjuncao =
      partes.length > 0 &&
      restante < 100;

    if (usarConjuncao) {
      partes.push("e");
    }

    partes.push(
      numeroAte999PorExtenso(
        restante
      )
    );
  }

  return partes.join(" ");
}

function valorMonetarioPorExtenso(
  valor: number
) {
  const negativo =
    valor < 0;

  const absoluto =
    Math.abs(valor);

  let reais =
    Math.floor(absoluto);

  let centavos =
    Math.round(
      (absoluto - reais) *
      100
    );

  if (centavos === 100) {
    reais += 1;
    centavos = 0;
  }

  const partes: string[] = [];

  partes.push(
    `${reais === 1
      ? "um real"
      : `${numeroInteiroPorExtenso(
        reais
      )} reais`
    }`
  );

  if (centavos > 0) {
    partes.push(
      centavos === 1
        ? "um centavo"
        : `${numeroInteiroPorExtenso(
          centavos
        )} centavos`
    );
  }

  return `${negativo ? "menos " : ""}${partes.join(
    " e "
  )}`;
}

const TAGS_TRANCAMENTO_DOCUMENTO = new Set([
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
]);

function formatarDataTrancamentoDocumento(data: Date | string | null | undefined, locale: string) {
  const formatada = formatarDataCivilAcademica(data instanceof Date && Number.isFinite(data.getTime()) ? data.toISOString() : typeof data === "string" ? data : null, locale);
  return formatada === "—" ? "" : formatada;
}

function formatarDuracaoTrancamentoDocumento(
  trancamento: any,
  locale: string
) {
  if (!trancamento) {
    return "";
  }

  const unidade = String(
    trancamento.duracaoUnidade || ""
  );

  const quantidade = Number(
    trancamento.duracaoQuantidade || 0
  );

  const indefinido: Record<string, string> = {
    "pt-BR": "Prazo indeterminado",
    "pt-PT": "Prazo indeterminado",
    "en-US": "Indefinite period",
    "es-ES": "Plazo indeterminado",
    "fr-FR": "Dur\u00e9e ind\u00e9termin\u00e9e",
  };

  if (unidade === "INDETERMINADO") {
    return (
      indefinido[locale] ||
      indefinido["pt-BR"]
    );
  }

  const rotulos: Record<
    string,
    Record<string, [string, string]>
  > = {
    "pt-BR": {
      DIAS: ["dia", "dias"],
      MESES: ["m\u00eas", "meses"],
      SEMESTRES: ["semestre", "semestres"],
    },
    "pt-PT": {
      DIAS: ["dia", "dias"],
      MESES: ["m\u00eas", "meses"],
      SEMESTRES: ["semestre", "semestres"],
    },
    "en-US": {
      DIAS: ["day", "days"],
      MESES: ["month", "months"],
      SEMESTRES: ["semester", "semesters"],
    },
    "es-ES": {
      DIAS: ["d\u00eda", "d\u00edas"],
      MESES: ["mes", "meses"],
      SEMESTRES: ["semestre", "semestres"],
    },
    "fr-FR": {
      DIAS: ["jour", "jours"],
      MESES: ["mois", "mois"],
      SEMESTRES: ["semestre", "semestres"],
    },
  };

  const idioma =
    rotulos[locale] ||
    rotulos["pt-BR"];

  const nomes =
    idioma[unidade];

  if (!nomes || !quantidade) {
    return "";
  }

  const rotulo =
    quantidade === 1
      ? nomes[0]
      : nomes[1];

  return String(quantidade) + " " + rotulo;
}

const TAGS_HOLERITE_DOCUMENTO = new Set([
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
]);

export async function POST(req: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await req.json();

    const localeDocumento = idiomaTemplateDocumento(body?.locale);
    let moedaDocumento = "BRL";
    const formatarMoeda = (valor: number) => new Intl.NumberFormat(localeDocumento, {
      style: "currency", currency: moedaDocumento,
    }).format(Number(valor || 0));
    const formatarDataDocumento = (data?: Date | string | null) => formatarDataTrancamentoDocumento(data, localeDocumento);

    const templateId = Number(body?.templateId);
    const alunoId = body?.alunoId ? Number(body.alunoId) : null;
    let matriculaId = body?.matriculaId ? Number(body.matriculaId) : null;

    const trancamentoMatriculaId =
      body?.trancamentoMatriculaId
        ? Number(body.trancamentoMatriculaId)
        : null;

    const cancelamentoMatriculaId =
      body?.cancelamentoMatriculaId
        ? Number(body.cancelamentoMatriculaId)
        : null;

    const funcionarioId =
      body?.funcionarioId
        ? Number(body.funcionarioId)
        : null;

    const professorId =
      body?.professorId
        ? Number(body.professorId)
        : null;

    const ocorrenciaId =
      body?.ocorrenciaId
        ? Number(body.ocorrenciaId)
        : null;

    const feriasId = Number(body?.feriasId || 0);
    const exameId = Number(body?.exameId || 0);
    const rescisaoId =
      body?.rescisaoId
        ? Number(body.rescisaoId)
        : null;

    const holeriteId =
      body?.holeriteId
        ? Number(body.holeriteId)
        : null;

    const tituloPersonalizado = body?.titulo
      ? String(body.titulo).trim()
      : null;

    const dadosPreenchimentoRecebidos =
      body?.dadosPreenchimento &&
        typeof body.dadosPreenchimento ===
        "object" &&
        !Array.isArray(
          body.dadosPreenchimento
        )
        ? body.dadosPreenchimento
        : {};

    const formatoImpressaoSolicitado:
      | "A4_INTEIRA"
      | "DUAS_VIAS_A4"
      | null =
      body?.formatoImpressao ===
        "A4_INTEIRA" ||
      body?.formatoImpressao ===
        "DUAS_VIAS_A4"
        ? body.formatoImpressao
        : null;

    const valorEnviadoSeparadamente =
      converterMoedaParaNumero(
        body?.valor
      );

    const valorDosCampos =
      converterMoedaParaNumero(
        dadosPreenchimentoRecebidos
          ?.valorDocumento ??
        dadosPreenchimentoRecebidos
          ?.valorRecebido ??
        dadosPreenchimentoRecebidos
          ?.valor
      );

    const valorInformado =
      valorEnviadoSeparadamente ??
      valorDosCampos;

    if (
      valorInformado !== null &&
      (!Number.isFinite(valorInformado) ||
        valorInformado < 0)
    ) {
      return NextResponse.json(
        {
          error: "O valor informado é inválido.",
        },
        {
          status: 400,
        }
      );
    }

    if (!Number.isFinite(templateId) || templateId <= 0) {
      return NextResponse.json(
        { error: "Template inválido" },
        { status: 400 }
      );
    }

    const template = await prisma.documentoTemplate.findFirst({
      where: {
        id: templateId,
        instituicaoId: user.instituicaoId,
        ativo: true,
      },
    });

    if (!template) {
      return NextResponse.json(
        { error: "Template não encontrado" },
        { status: 404 }
      );
    }

    /*
     * Quando o chamador nao informa o formato,
     * usa a configuracao gravada no template.
     * O formato resolvido fica salvo no documento
     * para preservar historicamente a emissao.
     */
    const formatoImpressao =
      formatoImpressaoSolicitado ??
      (template.formatoImpressao ===
        "DUAS_VIAS_A4"
        ? "DUAS_VIAS_A4"
        : "A4_INTEIRA");

    const quantidadeVias =
      formatoImpressao ===
        "DUAS_VIAS_A4"
        ? 2
        : 1;
    const tagsDoTemplate =
      new Set(
        extrairTagsTemplate(
          template.conteudo
        )
      );

    const tagsCanonicas = new Set(Array.from(tagsDoTemplate, getLegacyDocumentTagKey));

    const usaTagsHolerite =
      Array.from(tagsDoTemplate).some(
        (tag) =>
          TAGS_HOLERITE_DOCUMENTO.has(getLegacyDocumentTagKey(tag))
      );

    const dadosPreenchimento:
      Record<string, string> = {};

    for (
      const [chave, valor]
      of Object.entries(
        dadosPreenchimentoRecebidos
      )
    ) {
      /*
       * Só aceita campos que realmente
       * existem como tags no template.
       */
      if (
        !tagsCanonicas.has(getLegacyDocumentTagKey(chave))
      ) {
        continue;
      }

      dadosPreenchimento[getLegacyDocumentTagKey(chave)] =
        String(valor ?? "")
          .trim()
          .slice(0, 20000);
    }

    const tipoTemplateNormalizado =
      String(
        template.tipo || ""
      )
        .normalize("NFD")
        .replace(
          /[\u0300-\u036f]/g,
          ""
        )
        .toLowerCase()
        .trim();

    const contextoTemplateNormalizado =
      String(
        template.contexto || ""
      )
        .normalize("NFD")
        .replace(
          /[\u0300-\u036f]/g,
          ""
        )
        .toLowerCase()
        .trim();

    const ehContratoAcademico =
      tipoTemplateNormalizado ===
      "contrato";

    const ehTrancamentoAcademico =
      tipoTemplateNormalizado ===
      "trancamento";

    const ehCancelamentoAcademico =
      tipoTemplateNormalizado ===
      "cancelamento_matricula";

    const usaTagsTrancamento =
      Array.from(tagsDoTemplate).some(
        (tag) =>
          TAGS_TRANCAMENTO_DOCUMENTO.has(
            getLegacyDocumentTagKey(tag)
          )
      );

    const exigeProcessoTrancamento =
      ehTrancamentoAcademico ||
      usaTagsTrancamento;

    const ehDocumentoFuncionario =
      contextoTemplateNormalizado ===
      "funcionario" ||
      contextoTemplateNormalizado ===
      "professor" ||
      contextoTemplateNormalizado ===
      "rh";

    if (
      usaTagsHolerite &&
      !ehDocumentoFuncionario
    ) {
      return NextResponse.json(
        {
          error:
            "Templates com tags de holerite precisam usar contexto de funcionário, professor ou RH.",
        },
        { status: 400 }
      );
    }

    if (
      usaTagsHolerite &&
      (
        !holeriteId ||
        !Number.isInteger(holeriteId) ||
        holeriteId <= 0
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Selecione a competência do holerite antes de gerar este documento.",
        },
        { status: 400 }
      );
    }

    if (
      ehContratoAcademico &&
      !matriculaId
    ) {
      return NextResponse.json(
        {
          error:
            "Selecione a matrícula correspondente antes de gerar o contrato acadêmico.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      ehDocumentoFuncionario &&
      !funcionarioId &&
      !professorId
    ) {
      return NextResponse.json(
        {
          error:
            "Selecione o funcionário ou professor para emitir este documento.",
        },
        {
          status: 400,
        }
      );
    }

    const config = await prisma.configuracaoInstituicao.findUnique({
      where: {
        instituicaoId: user.instituicaoId,
      },
    });

    const requisitosRh = requisitosRegistroRh(template.tipo, tagsCanonicas);
    const rhInternacional = paisRhInternacional(config?.paisCodigo, config?.moedaPadrao);
    const moedaRh = moedaRhConfirmada(body?.moedaRhConfirmada);
    const idsRh = { ferias: feriasId, rescisao: rescisaoId ?? 0, exame: exameId };
    const erroRh = (codigo: string, error: string, status = 400) => NextResponse.json({ codigo, error }, { status });
    if (requisitosRh.familias.length && !ehDocumentoFuncionario) {
      return erroRh("RH_CONTEXTO", "Use um modelo com contexto de funcionário, professor ou RH.");
    }
    if (requisitosRh.familias.some(f => !Number.isSafeInteger(idsRh[f]) || idsRh[f] <= 0)) {
      return erroRh("RH_SELECIONE_REGISTRO", "Selecione o registro correspondente de RH.");
    }
    if (rhInternacional && requisitosRh.monetario &&
      (usaTagsHolerite || requisitosRh.familias.filter(f => f !== "exame").length > 1)) {
      return erroRh("RH_MOEDAS_SEPARADAS", "Emita as verbas de férias, rescisão e holerite em modelos separados.");
    }
    if (rhInternacional && requisitosRh.camposLocais) {
      return erroRh("RH_MODELO_BRASILEIRO", "Este modelo contém verbas específicas do Brasil. Use um modelo apropriado para o país.");
    }
    if (rhInternacional && requisitosRh.monetario && !moedaRh) {
      return erroRh("RH_CONFIRME_MOEDA", "Informe a moeda em que os valores do registro selecionado foram cadastrados.");
    }

    let aluno = null as any;
    let matricula = null as any;
    let funcionario = null as any;
    let professor = null as any;
    let holeriteDocumento = null as any;
    let ferias = null as any;
    let exame = null as any;
    let rescisao = null as any;
    let ocorrencia = null as any;
    let trancamentoDocumento = null as any;
    let cancelamentoDocumento = null as any;
    let cursoNome = "Curso não informado";
    let disciplinasLista: string[] = [];
    let valorContrato =
      valorInformado ?? 0;

    if (
      ehDocumentoFuncionario
    ) {
      if (
        funcionarioId &&
        Number.isFinite(funcionarioId) &&
        funcionarioId > 0
      ) {
        funcionario =
          await prisma.funcionario.findFirst({
            where: {
              id: funcionarioId,
              instituicaoId:
                user.instituicaoId,
              ...(!requisitosRh.familias.includes("rescisao") ? { ativo: true } : {}),
            },

            include: {
              departamento: true,

              user: {
                select: {
                  email: true,
                },
              },
            },
          });

        if (!funcionario) {
          return NextResponse.json(
            {
              error:
                "Funcionário não encontrado nesta instituição.",
            },
            {
              status: 404,
            }
          );
        }
      } else if (
        professorId &&
        Number.isFinite(professorId) &&
        professorId > 0
      ) {
        professor =
          await prisma.professor.findFirst({
            where: {
              id: professorId,
              instituicaoId:
                user.instituicaoId,
            },

            include: {
              user: {
                select: {
                  email: true,
                },
              },

              funcionario: {
                include: {
                  departamento: true,

                  user: {
                    select: {
                      email: true,
                    },
                  },
                },
              },
            },
          });

        if (!professor) {
          return NextResponse.json(
            {
              error:
                "Professor não encontrado nesta instituição.",
            },
            {
              status: 404,
            }
          );
        }

        if (!professor.funcionario) {
          return NextResponse.json(
            {
              error:
                "Este professor ainda não possui vínculo com o RH. Vincule-o como funcionário antes de emitir documentos trabalhistas.",
            },
            {
              status: 400,
            }
          );
        }

        funcionario =
          professor.funcionario;
      }
    }

    if (
      usaTagsHolerite &&
      funcionario
    ) {
      holeriteDocumento =
        await prisma.holeriteRH.findFirst({
          where: {
            id: holeriteId as number,
            funcionarioId: funcionario.id,
            instituicaoId: user.instituicaoId,
            arquivado: false,
            cancelado: false,
          },
          include: {
            eventos: {
              orderBy: { id: "asc" },
            },
          },
        });

      if (
        !holeriteDocumento ||
        ["ARQUIVADO", "CANCELADO"].includes(
          String(
            holeriteDocumento?.status || ""
          ).toUpperCase()
        )
      ) {
        return NextResponse.json(
          {
            error:
              "O holerite selecionado não existe, está cancelado/arquivado ou não pertence ao funcionário escolhido.",
          },
          { status: 404 }
        );
      }
    }

    if (
      ehDocumentoFuncionario &&
      funcionario
    ) {
      const escopoRh = { funcionarioId: funcionario.id, instituicaoId: user.instituicaoId };
      if (requisitosRh.familias.includes("ferias")) {
        ferias = await prisma.feriasRH.findFirst({
          where: { ...escopoRh, id: feriasId, arquivada: false, cancelada: false, status: { notIn: statusRhInvalidos, mode: "insensitive" } },
        });
        if (!ferias) return erroRh("RH_REGISTRO_INVALIDO", "O período de férias selecionado não está disponível.", 404);
      }
      if (requisitosRh.familias.includes("exame")) {
        exame = await prisma.exameMedicoRH.findFirst({
          where: { ...escopoRh, id: exameId, arquivado: false, cancelado: false, OR: [{ resultado: null }, { resultado: { notIn: statusRhInvalidos, mode: "insensitive" } }] },
        });
        if (!exame || !exameCompativel(template.tipo, exame.tipo)) {
          return erroRh("RH_REGISTRO_INVALIDO", "O exame selecionado não está disponível ou não corresponde ao tipo de ASO.", 404);
        }
      }
      if (requisitosRh.familias.includes("rescisao")) {
        rescisao = await prisma.rescisaoRH.findFirst({
          where: { ...escopoRh, id: rescisaoId as number, arquivada: false, cancelada: false, status: { notIn: statusRhInvalidos, mode: "insensitive" } },
        });
        if (!rescisao) return erroRh("RH_REGISTRO_INVALIDO", "A rescisão selecionada não está disponível.", 404);
      }

      ocorrencia =
        ocorrenciaId
          ? await prisma.ocorrenciaRH.findFirst({
              where: {
                id: ocorrenciaId,
                funcionarioId:
                  funcionario.id,
                instituicaoId:
                  user.instituicaoId,
              },
            })
          : await prisma.ocorrenciaRH.findFirst({
              where: {
                funcionarioId:
                  funcionario.id,
                instituicaoId:
                  user.instituicaoId,
                tipo: {
                  in:
                    template.tipo ===
                    "ADVERTENCIA"
                      ? [
                          "ADVERTENCIA",
                        ]
                      : template.tipo ===
                          "SUSPENSAO"
                        ? [
                            "SUSPENSAO",
                          ]
                        : [
                            "ADVERTENCIA",
                            "SUSPENSAO",
                            "AFASTAMENTO_MEDICO",
                            "AFASTAMENTO_MATERNIDADE",
                            "AFASTAMENTO_PERICIA",
                            "RETORNO_TRABALHO",
                          ],
                },
              },
              orderBy: {
                criadoEm: "desc",
              },
            });
    }

    if (exigeProcessoTrancamento) {
      if (
        !trancamentoMatriculaId ||
        !Number.isInteger(trancamentoMatriculaId) ||
        trancamentoMatriculaId <= 0
      ) {
        return NextResponse.json(
          {
            codigo:
              "TRANCAMENTO_MATRICULA_OBRIGATORIO",
            error:
              "Informe o processo de trancamento correspondente antes de gerar este documento.",
          },
          { status: 400 }
        );
      }

      trancamentoDocumento =
        await prisma.trancamentoMatricula.findFirst({
          where: {
            id: trancamentoMatriculaId,
            instituicaoId: user.instituicaoId,
            status: "CONFIRMADO",
          },
        });

      if (!trancamentoDocumento) {
        return NextResponse.json(
          {
            codigo:
              "TRANCAMENTO_MATRICULA_NAO_CONFIRMADO",
            error:
              "O processo de trancamento n\u00e3o foi encontrado ou ainda n\u00e3o est\u00e1 confirmado.",
          },
          { status: 404 }
        );
      }

      if (
        matriculaId &&
        Number.isInteger(matriculaId) &&
        matriculaId !==
          trancamentoDocumento.matriculaId
      ) {
        return NextResponse.json(
          {
            codigo:
              "TRANCAMENTO_MATRICULA_DIVERGENTE",
            error:
              "A matr\u00edcula informada n\u00e3o corresponde ao processo de trancamento selecionado.",
          },
          { status: 409 }
        );
      }

      /*
       * A matricula vem do processo informado.
       * Nunca buscamos o ultimo trancamento.
       */
      matriculaId =
        trancamentoDocumento.matriculaId;
    }

    if (ehCancelamentoAcademico) {
      if (
        !cancelamentoMatriculaId ||
        !Number.isInteger(cancelamentoMatriculaId) ||
        cancelamentoMatriculaId <= 0
      ) {
        return NextResponse.json(
          {
            codigo: "CANCELAMENTO_MATRICULA_OBRIGATORIO",
            error: "Informe o processo de cancelamento correspondente.",
          },
          { status: 400 }
        );
      }

      cancelamentoDocumento =
        await prisma.cancelamentoMatricula.findFirst({
          where: {
            id: cancelamentoMatriculaId,
            instituicaoId: user.instituicaoId,
            status: {
              in: ["RASCUNHO", "FINALIZADO"],
            },
          },
        });

      if (!cancelamentoDocumento) {
        return NextResponse.json(
          {
            codigo: "CANCELAMENTO_MATRICULA_NAO_ENCONTRADO",
            error: "Processo de cancelamento não encontrado.",
          },
          { status: 404 }
        );
      }

      if (
        matriculaId &&
        Number.isInteger(matriculaId) &&
        matriculaId !== cancelamentoDocumento.matriculaId
      ) {
        return NextResponse.json(
          {
            codigo: "CANCELAMENTO_MATRICULA_DIVERGENTE",
            error: "A matrícula não corresponde ao processo selecionado.",
          },
          { status: 409 }
        );
      }

      matriculaId = cancelamentoDocumento.matriculaId;


    }

    if (matriculaId && Number.isFinite(matriculaId) && matriculaId > 0) {
      matricula = await prisma.matricula.findFirst({
        where: {
          id: matriculaId,
          instituicaoId: user.instituicaoId,
        },
        include: {
          turmaPrincipal: { select: { dataFim: true } },
          aluno: {
            include: {
              polo: true,

              user: {
                select: {
                  email: true,
                },
              },
            },
          },
          curso: true,
          itens: {
            include: {
              disciplina: true,
              turma: true,
            },
          },
          lancamentosFinanceiros: true,
        },
      });

      if (!matricula) {
        return NextResponse.json(
          { error: "Matrícula não encontrada" },
          { status: 404 }
        );
      }

      aluno = matricula.aluno;

      cursoNome =
        nomeContratacaoModalidades(matricula.contratacaoModalidades) || matricula.curso?.nome?.trim() || "Curso não informado";

      disciplinasLista = Array.from(
        new Set(
          matricula.itens
            .map((item) => item.disciplina?.nome?.trim())
            .filter(Boolean) as string[]
        )
      );

      if (valorInformado === null) {
        const moedaMatricula = moedaTemplateDocumento(matricula.moeda, config?.moedaPadrao);
        const usaValorCalculado = ["valorContrato", "valor", "valorRecebido", "valorDocumento", "valorPorExtenso"]
          .some((tag) => tagsCanonicas.has(tag));
        if (usaValorCalculado && matricula.lancamentosFinanceiros.some(
          (item: { moeda?: string | null }) => item.moeda && moedaTemplateDocumento(item.moeda) !== moedaMatricula
        )) {
          return NextResponse.json({ error: "A matrícula tem lançamentos em moedas diferentes. Informe o valor do documento na moeda da matrícula." }, { status: 400 });
        }
        valorContrato = matricula.lancamentosFinanceiros.reduce(
          (acc, item) => acc + Number(item.valorFinal ?? item.valorOriginal ?? 0),
          0
        );

        if (!valorContrato || valorContrato <= 0) {
          valorContrato = Number(matricula.valorMatricula || 0);
        }
      }

    } else if (alunoId && Number.isFinite(alunoId) && alunoId > 0) {
      aluno = await prisma.aluno.findFirst({
        where: {
          id: alunoId,
          instituicaoId: user.instituicaoId,
        },
        include: {
          polo: true,

          user: {
            select: {
              email: true,
            },
          },
        },
      });

      if (!aluno) {
        return NextResponse.json(
          { error: "Aluno não encontrado" },
          { status: 404 }
        );
      }
    }

    moedaDocumento = moedaTemplateDocumento(matricula?.moeda, ehDocumentoFuncionario ? (rhInternacional && requisitosRh.monetario ? moedaRh : "BRL") : config?.moedaPadrao);
    const fusoDocumento = fusoTemplateDocumento(config?.fusoHorario);
    if (
      valorInformado !== null
    ) {
      const valorFormatado =
        formatarMoeda(
          valorInformado
        );

      if (
        tagsCanonicas.has(
          "valorDocumento"
        )
      ) {
        dadosPreenchimento
          .valorDocumento =
          valorFormatado;
      }

      if (
        tagsCanonicas.has(
          "valorRecebido"
        )
      ) {
        dadosPreenchimento
          .valorRecebido =
          valorFormatado;
      }

      if (
        tagsCanonicas.has(
          "valor"
        )
      ) {
        dadosPreenchimento.valor =
          valorFormatado;
      }

      if (
        tagsCanonicas.has(
          "valorPorExtenso"
        ) && moedaDocumento === "BRL"
      ) {
        dadosPreenchimento
          .valorPorExtenso =
          valorMonetarioPorExtenso(valorInformado);
      }
    }

    if (
      dadosPreenchimento
        .dataPagamento
    ) {
      dadosPreenchimento
        .dataPagamento =
        formatarDataDocumento(dadosPreenchimento.dataPagamento) || dadosPreenchimento.dataPagamento;
    }

    if (tagsCanonicas.has("valorPorExtenso") && moedaDocumento !== "BRL" && !dadosPreenchimento.valorPorExtenso) {
      return NextResponse.json({ error: "Informe o valor por extenso na moeda do documento ou remova esse campo do modelo." }, { status: 400 });
    }

    if (cancelamentoDocumento) {
      const definirCancelamento =
        (tag: string, valor: string) => {
          if (tagsCanonicas.has(tag)) {
            dadosPreenchimento[tag] = valor;
          }
        };

      const moedaCancelamento =
        (valor: unknown) =>
          formatarMoeda(Number(valor || 0));

      const dataCancelamento = formatarDataDocumento;

      definirCancelamento("numeroProtocoloCancelamentoMatricula", String(cancelamentoDocumento.numeroProtocolo || ""));
      definirCancelamento("dataSolicitacaoCancelamentoMatricula", dataCancelamento(cancelamentoDocumento.dataSolicitacao));
      definirCancelamento("dataEfetivaCancelamentoMatricula", dataCancelamento(cancelamentoDocumento.dataEfetiva));
      definirCancelamento("motivoCancelamentoMatricula", String(cancelamentoDocumento.motivo || ""));
      definirCancelamento("responsavelCancelamentoMatricula", String(cancelamentoDocumento.finalizadoPorNomeSnapshot || cancelamentoDocumento.registradoPorNomeSnapshot || ""));
      definirCancelamento("regraContratualCancelamento", String(cancelamentoDocumento.regraContratual || ""));
      definirCancelamento("baseCalculoMultaCancelamento", moedaCancelamento(cancelamentoDocumento.baseCalculoMulta));
      definirCancelamento("percentualMultaCancelamento", `${Number(cancelamentoDocumento.percentualMulta || 0)}%`);
      definirCancelamento("valorParcelasVencidasCancelamento", moedaCancelamento(cancelamentoDocumento.valorParcelasVencidas));
      definirCancelamento("valorMultaCancelamento", moedaCancelamento(cancelamentoDocumento.valorMulta));
      definirCancelamento("valorJurosCancelamento", moedaCancelamento(cancelamentoDocumento.valorJuros));
      definirCancelamento("valorCreditoCancelamento", moedaCancelamento(cancelamentoDocumento.valorCredito));
      definirCancelamento("valorDevolucaoCancelamento", moedaCancelamento(cancelamentoDocumento.valorDevolucao));
      definirCancelamento("valorTotalCancelamento", moedaCancelamento(cancelamentoDocumento.valorTotal));
      definirCancelamento("situacaoFinanceiraCancelamento", String(cancelamentoDocumento.situacaoFinanceira || ""));
      definirCancelamento("observacoesCancelamentoMatricula", String(cancelamentoDocumento.observacoes || ""));
    }

    const pedeHistorico = tagsCanonicas.has("disciplinasPorSemestre") || tagsCanonicas.has("haTotalAprovada");
    if (pedeHistorico && !matricula) {
      return NextResponse.json({ error: "Selecione a matrícula para preencher as disciplinas e horas do histórico." }, { status: 400 });
    }
    const resultadosHistorico = pedeHistorico && tagsCanonicas.has("haTotalAprovada") && matricula
      ? await prisma.resultadoFinal.findMany({
          where: { instituicaoId: user.instituicaoId, alunoId: matricula.alunoId },
          select: { turmaId: true, disciplinaId: true, situacao: true },
        })
      : [];
    const dadosHistorico = pedeHistorico ? valoresHistoricoTemplate(matricula?.itens ?? [], resultadosHistorico, localeDocumento) : {};

    const usaAnuidade = VARIAVEIS_ANUIDADE_CONTRATO.some(tag => tagsCanonicas.has(tag));
    if (usaAnuidade && !matricula) {
      return NextResponse.json({ error: "Selecione a matrícula para preencher as condições da anuidade." }, { status: 400 });
    }
    const dadosAnuidade = usaAnuidade && matricula
      ? montarDadosAnuidadeContrato(template.conteudo, { ...matricula, moeda: moedaDocumento }, localeDocumento)
      : null;
    if (dadosAnuidade?.pendencia) {
      return NextResponse.json({ error: dadosAnuidade.pendencia }, { status: 400 });
    }

    const polo =
      aluno?.polo || null;

    const nomeUnidadeDocumento =
      polo?.nome?.trim() ||
      config?.nomeUnidadePrincipal?.trim() ||
      (config?.cidade?.trim()
        ? `SEDE - ${config.cidade.trim()}`
        : "SEDE");

    const dadosUnidadeDocumento =
      polo || config;

    const agora =
      new Date();

    const idadeAluno =
      calcularIdadeAluno(
        aluno?.dataNascimento, fusoDocumento
      );

    const alunoMenor =
      idadeAluno !== null &&
      idadeAluno < 18;

    const nomeTitularContrato =
      alunoMenor
        ? aluno?.nomeResponsavel || "-"
        : aluno?.nome || "-";

    const cpfTitularContrato =
      alunoMenor
        ? aluno?.cpfResponsavel || "-"
        : aluno?.cpf || "-";

    const emailTitularContrato =
      alunoMenor
        ? aluno?.emailResponsavel || "-"
        : aluno?.user?.email || "-";

    const telefoneTitularContrato =
      alunoMenor
        ? aluno?.telefoneResponsavel || "-"
        : aluno?.telefone || "-";

    const parentescoTitularContrato =
      alunoMenor
        ? aluno?.parentescoResponsavel ||
        "Responsável legal"
        : "O próprio aluno";

    const tipoTitularContrato =
      alunoMenor
        ? "Responsável legal"
        : "O próprio aluno";

    const nomeInstituicao =
      config?.nomeFantasia ||
      "Instituição";

    const nomeDiretor =
      config?.responsavelNome ||
      "-";

    const cargoDiretor =
      config?.responsavelCargo ||
      "Responsável legal";
    const marcadorLogoInstituicao =
      "__PHANYX_LOGO_INSTITUICAO__";

    const marcadorAssinaturaDiretor =
      "__PHANYX_ASSINATURA_DIRETOR__";

    const marcadorBlocoAssinaturaDiretor =
      "__PHANYX_BLOCO_ASSINATURA_DIRETOR__";

    const numeroMatriculaDocumento =
      matricula?.numeroMatricula ||
      aluno?.matricula ||
      "-";

    const documento =
      await prisma.$transaction(
        async (tx) => {
          const documentoInicial =
            await tx.documentoGerado.create({
              data: {
                titulo:
                  tituloPersonalizado
                    ? `${template.nome} — ${tituloPersonalizado}`
                    : template.nome,

                tipo:
                  template.tipo,

                contexto:
                  template.contexto,

                conteudo: "",

                status:
                  "GERADO",

                exigeAssinatura:
                  template.exigeAssinatura,

                instituicaoId:
                  user.instituicaoId,

                alunoId:
                  aluno?.id || null,

                matriculaId:
                  matricula?.id || null,

                trancamentoMatriculaId:
                  trancamentoDocumento
                    ?.id || null,

                cancelamentoMatriculaId:
                  cancelamentoDocumento
                    ?.id || null,

                templateId:
                  template.id,

                dadosPreenchimento: {
                  ...dadosPreenchimento,

                  __phanyxCamposVisuais:
                    Array.isArray(
                      template.camposVisuais
                    )
                      ? template.camposVisuais
                      : [],
                } as any,

                formatoImpressao,

                quantidadeVias,
              },
            });

          const codigoValidacao =
            gerarCodigoValidacaoDocumento(
              documentoInicial.id,
              documentoInicial.criadoEm
            );

          const urlAtual =
            new URL(req.url);

          const origem =
            `${urlAtual.protocol}//${urlAtual.host}`;

          const urlValidacao =
            `${origem}/validar-documento?codigo=${encodeURIComponent(
              codigoValidacao
            )}`;

          const numeroDocumento =
            `DOC-${agora.getFullYear()}-${String(
              documentoInicial.id
            ).padStart(6, "0")}`;

          const dadosBolsaDocumento =
            montarDadosBolsaDocumento(
              matricula ? { ...matricula, moeda: moedaDocumento } : null,
              localeDocumento
            );

          const valoresTemplate: Record<
            string,
            string
          > = {
            ...dadosPreenchimento,
            ...dadosBolsaDocumento,
            ...dadosHistorico,
            ...dadosAnuidade?.valores,
            logoInstituicao:
              marcadorLogoInstituicao,
            nomeInstituicao,

            cnpjInstituicao:
              config?.cnpj || "-",

            enderecoInstituicao:
              montarEndereco(config),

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

            blocoInstituicao:
              montarBlocoInstituicao(
                config
              ),

            nomeFuncionario:
              funcionario?.nome || "-",

            funcionarioNome:
              funcionario?.nome || "-",

            cpfFuncionario:
              funcionario?.cpf || "-",

            funcionarioCpf:
              funcionario?.cpf || "-",

            rgFuncionario:
              funcionario?.rg || "-",

            funcionarioRg:
              funcionario?.rg || "-",

            telefoneFuncionario:
              funcionario?.telefone || "-",

            emailFuncionario:
              funcionario?.user?.email ||
              professor?.user?.email ||
              "-",

            codigoFuncionario:
              funcionario?.codigoFuncionario ||
              "-",

            pisPasepFuncionario:
              funcionario?.pisPasep || "-",

            cargoFuncionario:
              funcionario?.cargo || "-",

            funcionarioCargo:
              funcionario?.cargo || "-",

            departamentoFuncionario:
              funcionario?.departamento?.nome ||
              funcionario?.setor ||
              "-",

            funcionarioDepartamento:
              funcionario?.departamento?.nome ||
              funcionario?.setor ||
              "-",

            dataAdmissaoFuncionario:
              funcionario?.dataAdmissao
                ? formatarDataDocumento(funcionario.dataAdmissao)
                : "-",

            funcionarioDataAdmissao:
              funcionario?.dataAdmissao
                ? formatarDataDocumento(funcionario.dataAdmissao)
                : "-",

            tipoContratoFuncionario:
              funcionario?.tipoContrato ||
              "-",

            cargaHorariaMensalFuncionario:
              funcionario?.cargaHorariaMensal !==
                null &&
                funcionario?.cargaHorariaMensal !==
                undefined
                ? `${funcionario.cargaHorariaMensal}h`
                : "-",

            salarioBaseFuncionario:
              funcionario?.salarioBase !==
                null &&
                funcionario?.salarioBase !==
                undefined
                ? formatarMoeda(
                  Number(
                    funcionario.salarioBase
                  )
                )
                : "-",

            funcionarioSalario:
              funcionario?.salarioBase !==
                null &&
                funcionario?.salarioBase !==
                undefined
                ? formatarMoeda(
                  Number(
                    funcionario.salarioBase
                  )
                )
                : "-",

            statusFuncionario:
              funcionario?.statusFuncionario ||
              "-",

            jornadaTrabalhoFuncionario:
              funcionario?.jornadaTrabalho ||
              "-",

            nomeProfessor:
              professor?.nome ||
              funcionario?.nome ||
              "-",

            competenciaMes:
              holeriteDocumento
                ? String(
                    holeriteDocumento.competenciaMes
                  ).padStart(2, "0")
                : "",

            competenciaAno:
              holeriteDocumento
                ? String(
                    holeriteDocumento.competenciaAno
                  )
                : "",

            competenciaHolerite:
              holeriteDocumento
                ? `${String(
                    holeriteDocumento.competenciaMes
                  ).padStart(2, "0")}/${holeriteDocumento.competenciaAno}`
                : "",

            eventosHolerite:
              Array.isArray(
                holeriteDocumento?.eventos
              ) &&
              holeriteDocumento.eventos.length > 0
                ? holeriteDocumento.eventos
                    .map((evento: any) => {
                      const partes = [
                        evento?.codigo || "",
                        evento?.descricao || "",
                        evento?.referencia || "",
                        evento?.tipo || "",
                        formatarMoeda(
                          Number(evento?.valor || 0)
                        ),
                      ].filter(Boolean);

                      return `- ${partes.join(" | ")}`;
                    })
                    .join("\n")
                : "-",

            totalVencimentos:
              holeriteDocumento
                ? formatarMoeda(
                    Number(
                      holeriteDocumento.totalVencimentos || 0
                    )
                  )
                : "",

            totalDescontos:
              holeriteDocumento
                ? formatarMoeda(
                    Number(
                      holeriteDocumento.totalDescontos || 0
                    )
                  )
                : "",

            valorLiquido:
              holeriteDocumento
                ? formatarMoeda(
                    Number(
                      holeriteDocumento.valorLiquido || 0
                    )
                  )
                : "",

            baseInss:
              holeriteDocumento
                ? formatarMoeda(
                    Number(holeriteDocumento.baseInss || 0)
                  )
                : "",

            baseFgts:
              holeriteDocumento
                ? formatarMoeda(
                    Number(holeriteDocumento.baseFgts || 0)
                  )
                : "",

            fgtsMes:
              holeriteDocumento
                ? formatarMoeda(
                    Number(holeriteDocumento.fgtsMes || 0)
                  )
                : "",

            baseIrrf:
              holeriteDocumento
                ? formatarMoeda(
                    Number(holeriteDocumento.baseIrrf || 0)
                  )
                : "",

            funcionarioDataDesligamento:
              formatarDataDocumento(
                rescisao?.dataDesligamento ||
                funcionario?.dataDesligamento
              ),

            dataDesligamentoFuncionario:
              formatarDataDocumento(
                funcionario?.dataDesligamento
              ),

            periodoAquisitivoInicio:
              formatarDataDocumento(
                ferias?.periodoAquisitivoInicio
              ),

            periodoAquisitivoFim:
              formatarDataDocumento(
                ferias?.periodoAquisitivoFim
              ),

            periodoGozoInicio:
              formatarDataDocumento(
                ferias?.dataInicio
              ),

            periodoGozoFim:
              formatarDataDocumento(
                ferias?.dataFim
              ),

            diasFerias:
              String(
                ferias?.dias || ""
              ),

            dataPagamentoFerias:
              formatarDataDocumento(
                ferias?.dataPagamento
              ),

            dataRetornoTrabalho:
              formatarDataDocumento(
                ferias?.dataRetorno
              ),

            valorFerias:
              ferias?.valorFerias == null ? "—" : formatarMoeda(ferias?.valorFerias),

            valorTercoConstitucional:
              ferias?.valorTercoConstitucional == null ? "—" : formatarMoeda(ferias?.valorTercoConstitucional),

            valorLiquidoFerias:
              ferias?.valorLiquidoFerias == null ? "—" : formatarMoeda(ferias?.valorLiquidoFerias),

            tipoAso:
              exame?.tipo || "",

            numeroAso:
              exame
                ? String(exame.id)
                : "",

            dataAso:
              formatarDataDocumento(
                exame?.dataExame
              ),

            medicoResponsavel:
              exame?.medico || "",

            crmMedico:
              exame?.crm || "",

            resultadoAso:
              exame?.resultado || "",

            observacoesAso:
              exame?.observacoes || "",

            motivoDemissao:
              rescisao?.motivo || "",

            tipoRescisao:
              rescisao?.tipo || "",

            dataAdmissao:
              formatarDataDocumento(
                rescisao?.dataAdmissaoBase ||
                funcionario?.dataAdmissao
              ),

            dataDemissao:
              formatarDataDocumento(
                rescisao?.dataDesligamento
              ),

            saldoSalario:
              rescisao?.saldoSalario == null ? "—" : formatarMoeda(rescisao?.saldoSalario),

            feriasVencidas:
              rescisao?.feriasVencidas == null ? "—" : formatarMoeda(rescisao?.feriasVencidas),

            feriasProporcionais:
              rescisao?.feriasProporcionais == null ? "—" : formatarMoeda(rescisao?.feriasProporcionais),

            decimoTerceiroProporcional:
              rescisao?.decimoTerceiroProporcional == null ? "—" : formatarMoeda(rescisao?.decimoTerceiroProporcional),

            avisoPrevio:
              rescisao?.avisoPrevio == null ? "—" : formatarMoeda(rescisao?.avisoPrevio),

            multaFgts:
              rescisao?.multaFgts == null ? "—" : formatarMoeda(rescisao?.multaFgts),

            descontoInss:
              rescisao?.descontoInss == null ? "—" : formatarMoeda(rescisao?.descontoInss),

            descontoIrrf:
              rescisao?.descontoIrrf == null ? "—" : formatarMoeda(rescisao?.descontoIrrf),

            outrosDescontos:
              rescisao?.outrosDescontos == null ? "—" : formatarMoeda(rescisao?.outrosDescontos),

            valorBrutoRescisao:
              rescisao?.valorBrutoRescisao == null ? "—" : formatarMoeda(rescisao?.valorBrutoRescisao),

            valorLiquidoRescisao:
              rescisao?.valorLiquidoRescisao == null ? "—" : formatarMoeda(rescisao?.valorLiquidoRescisao),

            valorRescisao:
              formatarMoeda(
                rescisao?.valorLiquidoRescisao ||
                rescisao?.valorRescisao
              ),

            motivoAdvertencia:
              ocorrencia?.tipo ===
              "ADVERTENCIA"
                ? ocorrencia?.motivo || ""
                : "",

            descricaoAdvertencia:
              ocorrencia?.tipo ===
              "ADVERTENCIA"
                ? ocorrencia?.descricao || ""
                : "",

            dataAdvertencia:
              ocorrencia?.tipo ===
              "ADVERTENCIA"
                ? formatarDataDocumento(
                    ocorrencia?.dataEvento
                  )
                : "",

            motivoSuspensao:
              ocorrencia?.tipo ===
              "SUSPENSAO"
                ? ocorrencia?.motivo || ""
                : "",

            descricaoSuspensao:
              ocorrencia?.tipo ===
              "SUSPENSAO"
                ? ocorrencia?.descricao || ""
                : "",

            dataInicioSuspensao:
              ocorrencia?.tipo ===
              "SUSPENSAO"
                ? formatarDataDocumento(
                    ocorrencia?.dataInicio
                  )
                : "",

            dataFimSuspensao:
              ocorrencia?.tipo ===
              "SUSPENSAO"
                ? formatarDataDocumento(
                    ocorrencia?.dataFim
                  )
                : "",

            diasSuspensao:
              ocorrencia?.tipo ===
              "SUSPENSAO"
                ? String(
                    ocorrencia?.dias || ""
                  )
                : "",

            tipoAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? ocorrencia?.tipo || ""
                : "",

            motivoAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? ocorrencia?.motivo || ""
                : "",

            cidAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? ocorrencia?.cid || ""
                : "",

            dataInicioAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? formatarDataDocumento(
                    ocorrencia?.dataInicio
                  )
                : "",

            dataFimAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? formatarDataDocumento(
                    ocorrencia?.dataFim
                  )
                : "",

            diasAfastamento:
              ocorrencia?.tipo?.includes(
                "AFASTAMENTO"
              ) ||
              ocorrencia?.tipo ===
                "RETORNO_TRABALHO"
                ? String(
                    ocorrencia?.dias || ""
                  )
                : "",

            dataPericia:
              formatarDataDocumento(
                ocorrencia?.dataPericia
              ),

            resultadoPericia:
              ocorrencia?.resultadoPericia ||
              "",

            blocoEmpregadorColaborador: `
<table style="width:100%; border-collapse:collapse; margin-top:8px; margin-bottom:8px; line-height:inherit; font-size:inherit;">
  <tr>
    <td style="width:50%; vertical-align:top; padding:6px 10px 6px 0;">
      <strong>EMPREGADOR</strong><br>
      <strong>Nome:</strong> ${nomeInstituicao}<br>
      <strong>CNPJ:</strong> ${config?.cnpj || ""}<br>
      <strong>Telefone:</strong> ${config?.telefone || ""}<br>
      <strong>E-mail:</strong> ${config?.email || ""}
    </td>

    <td style="width:50%; vertical-align:top; padding:6px 0 6px 10px;">
      <strong>COLABORADOR</strong><br>
      <strong>Nome:</strong> ${funcionario?.nome || ""}<br>
      <strong>CPF:</strong> ${funcionario?.cpf || ""}<br>
      <strong>Cargo:</strong> ${funcionario?.cargo || ""}<br>
      <strong>Departamento:</strong> ${
        funcionario?.departamento?.nome ||
        funcionario?.setor ||
        ""
      }
    </td>
  </tr>
</table>
`,

            blocoVerbasRescisorias: `
<div style="font-size:inherit; line-height:inherit;">
  <strong>VERBAS RESCISÓRIAS</strong><br>
  Saldo de salário: ${formatarMoeda(rescisao?.saldoSalario)}<br>
  Férias vencidas: ${formatarMoeda(rescisao?.feriasVencidas)}<br>
  Férias proporcionais: ${formatarMoeda(rescisao?.feriasProporcionais)}<br>
  Décimo terceiro proporcional: ${formatarMoeda(
    rescisao?.decimoTerceiroProporcional
  )}<br>
  Aviso prévio: ${formatarMoeda(rescisao?.avisoPrevio)}<br>
  Multa do FGTS: ${formatarMoeda(rescisao?.multaFgts)}
</div>
`,

            blocoValoresRescisao: `
<div style="font-size:inherit; line-height:inherit;">
  <strong>VALORES FINAIS</strong><br>
  Valor bruto da rescisão: ${formatarMoeda(rescisao?.valorBrutoRescisao)}<br>
  Desconto INSS: ${formatarMoeda(rescisao?.descontoInss)}<br>
  Desconto IRRF: ${formatarMoeda(rescisao?.descontoIrrf)}<br>
  Outros descontos: ${formatarMoeda(rescisao?.outrosDescontos)}<br>
  Valor líquido da rescisão: ${formatarMoeda(
    rescisao?.valorLiquidoRescisao ||
    rescisao?.valorRescisao
  )}
</div>
`,

            blocoAssinaturasRescisao: `
<table style="width:100%; border-collapse:collapse; margin-top:10px; page-break-inside:avoid; break-inside:avoid; font-size:inherit; line-height:1;">
  <tr>
    <td style="width:50%; text-align:center; vertical-align:top; padding-right:10px;">
      <div style="width:75%; margin:0 auto; line-height:0.8;">____________________________</div>
      <div style="margin-top:0; line-height:1;">${nomeInstituicao}</div>
      <div style="margin-top:0; line-height:1;">${config?.cnpj || ""}</div>
    </td>

    <td style="width:50%; text-align:center; vertical-align:top; padding-left:10px;">
      <div style="width:75%; margin:0 auto; line-height:0.8;">____________________________</div>
      <div style="margin-top:0; line-height:1;">${funcionario?.nome || ""}</div>
      <div style="margin-top:0; line-height:1;">${funcionario?.cpf || ""}</div>
    </td>
  </tr>
</table>
`,

            blocoRescisaoAssinaturaCompleto: `
<table
  style="
    width:100%;
    border-collapse:collapse;
    margin-top:12px;
    page-break-inside:avoid;
    break-inside:avoid;
    font-size:inherit;
    line-height:1.2;
  "
>
  <tr>
    <td style="width:50%; vertical-align:top; padding-right:24px;">
      <strong>EMPREGADOR</strong><br><br>

      <strong>Nome:</strong> ${nomeInstituicao}<br>
      <strong>CNPJ:</strong> ${config?.cnpj || ""}<br>
      <strong>Telefone:</strong> ${config?.telefone || ""}
    </td>

    <td style="width:50%; vertical-align:top; padding-left:24px;">
      <strong>COLABORADOR</strong><br><br>

      <strong>Nome:</strong> ${funcionario?.nome || ""}<br>
      <strong>CPF:</strong> ${funcionario?.cpf || ""}<br>
      <strong>Cargo:</strong> ${funcionario?.cargo || ""}
    </td>
  </tr>

  <tr>
    <td colspan="2" style="height:28px;"></td>
  </tr>

  <tr>
    <td
      style="
        width:50%;
        text-align:center;
        vertical-align:top;
        padding-right:24px;
      "
    >
      <div
        style="
          width:70%;
          margin:0 auto;
          line-height:0.8;
        "
      >
        ______________________________
      </div>

      <div style="margin-top:4px; line-height:1.2;">
        ${nomeInstituicao}
      </div>

      <div style="line-height:1.2;">
        ${config?.cnpj || ""}
      </div>
    </td>

    <td
      style="
        width:50%;
        text-align:center;
        vertical-align:top;
        padding-left:24px;
      "
    >
      <div
        style="
          width:70%;
          margin:0 auto;
          line-height:0.8;
        "
      >
        ______________________________
      </div>

      <div style="margin-top:4px; line-height:1.2;">
        ${funcionario?.nome || ""}
      </div>

      <div style="line-height:1.2;">
        ${funcionario?.cpf || ""}
      </div>
    </td>
  </tr>
</table>
`,

            blocoDadosFuncionarioRescisao: `
<table style="width:100%; border-collapse:collapse; margin-bottom:8px; font-size:10pt; line-height:1.2;">
  <tr>
    <td style="width:50%; vertical-align:top; padding-right:10px;">
      <strong>Funcionário:</strong> ${funcionario?.nome || ""}<br>
      <strong>CPF:</strong> ${funcionario?.cpf || ""}<br>
      <strong>Cargo:</strong> ${funcionario?.cargo || ""}
    </td>

    <td style="width:50%; vertical-align:top; padding-left:10px;">
      <strong>Departamento:</strong> ${
        funcionario?.departamento?.nome ||
        funcionario?.setor ||
        ""
      }<br>
      <strong>Data de admissão:</strong> ${formatarDataDocumento(
        rescisao?.dataAdmissaoBase ||
        funcionario?.dataAdmissao
      )}<br>
      <strong>Data de desligamento:</strong> ${formatarDataDocumento(
        rescisao?.dataDesligamento ||
        funcionario?.dataDesligamento
      )}<br>
      <strong>Tipo de rescisão:</strong> ${rescisao?.tipo || ""}
    </td>
  </tr>
</table>
`,

            nomePolo:
              nomeUnidadeDocumento,

            enderecoPolo:
              montarEndereco(
                dadosUnidadeDocumento
              ),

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

            blocoPolo: [
              nomeUnidadeDocumento,
              montarEndereco(
                dadosUnidadeDocumento
              ),
              dadosUnidadeDocumento?.telefone
                ? `Telefone: ${dadosUnidadeDocumento.telefone}`
                : "",
              dadosUnidadeDocumento?.email
                ? `E-mail: ${dadosUnidadeDocumento.email}`
                : "",
            ]
              .filter(Boolean)
              .join("\n"),

            responsavelLegal:
              nomeDiretor,

            nomeAluno:
              aluno?.nome || "-",

            dataNascimentoAluno: formatarDataDocumento(aluno?.dataNascimento) || dadosPreenchimento.dataNascimentoAluno || "-",
            nacionalidadeAluno: aluno?.nacionalidade || dadosPreenchimento.nacionalidadeAluno || "-",
            numeroDocumentoIdentidadeAluno: aluno?.numeroDocumento || aluno?.cpf || "-",
            tipoDocumentoIdentidadeAluno: aluno?.tipoDocumento || (aluno?.cpf ? "CPF" : "-"),

            cpfAluno:
              aluno?.cpf || "-",

            matriculaAluno:
              numeroMatriculaDocumento,

            numeroMatricula:
              numeroMatriculaDocumento,

            statusAluno:
              aluno?.statusAluno || "-",

            curso:
              cursoNome,

            statusMatricula:
              matricula?.status || "-",

            motivoTrancamento:
              trancamentoDocumento
                ?.motivo || "",

            dataTrancamento:
              formatarDataTrancamentoDocumento(
                trancamentoDocumento
                  ?.confirmadoEm,
                localeDocumento
              ),

            dataInicioTrancamento:
              formatarDataTrancamentoDocumento(
                trancamentoDocumento
                  ?.dataInicio,
                localeDocumento
              ),

            dataFimTrancamento:
              formatarDataTrancamentoDocumento(
                trancamentoDocumento
                  ?.dataRetornoPrevista,
                localeDocumento
              ),

            tempoTrancamento:
              formatarDuracaoTrancamentoDocumento(
                trancamentoDocumento,
                localeDocumento
              ),

            previsaoRetorno:
              formatarDataTrancamentoDocumento(
                trancamentoDocumento
                  ?.dataRetornoPrevista,
                localeDocumento
              ),

            responsavelTrancamento:
              trancamentoDocumento
                ?.confirmadoPorNomeSnapshot ||
              trancamentoDocumento
                ?.registradoPorNomeSnapshot ||
              "",

            cargoResponsavelTrancamento:
              trancamentoDocumento
                ?.confirmadoPorCargoSnapshot ||
              trancamentoDocumento
                ?.registradoPorCargoSnapshot ||
              "",

            observacoesTrancamento:
              trancamentoDocumento
                ?.observacoes || "",

            numeroProtocoloTrancamento:
              trancamentoDocumento
                ?.numeroProtocolo || "",

            situacaoAnteriorMatricula:
              trancamentoDocumento
                ?.statusAnterior || "",

            dataInicioAluno:
              matricula?.createdAt
                ? new Date(matricula.createdAt).toLocaleDateString(localeDocumento, { timeZone: fusoDocumento })
                : "-",

            dataMatricula:
              matricula?.createdAt
                ? new Date(matricula.createdAt).toLocaleDateString(localeDocumento, { timeZone: fusoDocumento })
                : "-",

            dataConclusao:
              (matricula as any)
                ?.dataConclusao
                ? new Date(
                  (matricula as any)
                    .dataConclusao
                ).toLocaleDateString(
                  "pt-BR"
                )
                : "-",

            dataConclusaoAluno:
              (matricula as any)
                ?.dataConclusao
                ? new Date(
                  (matricula as any)
                    .dataConclusao
                ).toLocaleDateString(
                  "pt-BR"
                )
                : "-",

            ...valoresEtapaDocumento(matricula, localeDocumento),
    semestreAtual:
              matricula?.semestre !==
                null &&
                matricula?.semestre !==
                undefined
                ? String(
                  matricula.semestre
                )
                : "-",

            cargaHorariaCurso:
              (matricula?.curso as any)
                ?.cargaHoraria
                ? `${(matricula?.curso as any).cargaHoraria}h`
                : "-",

            cargaHorariaMinimaCurso:
              (matricula?.curso as any)
                ?.cargaHorariaMinima
                ? `${(matricula?.curso as any).cargaHorariaMinima}h`
                : "-",

            cargaHorariaMaximaCurso:
              (matricula?.curso as any)
                ?.cargaHorariaMaxima
                ? `${(matricula?.curso as any).cargaHorariaMaxima}h`
                : "-",

            percentualConclusao:
              (matricula as any)
                ?.percentualConclusao !==
                null &&
                (matricula as any)
                  ?.percentualConclusao !==
                undefined
                ? `${(matricula as any).percentualConclusao}%`
                : "-",

            disciplinas:
              disciplinasLista.length > 0
                ? disciplinasLista
                  .map(
                    (disciplina) =>
                      `- ${disciplina}`
                  )
                  .join("\n")
                : "- Não informado",

            valorContrato:
              formatarMoeda(
                valorContrato
              ),

            valorMatricula:
              formatarMoeda(
                Number(
                  (matricula as any)
                    ?.valorMatricula ??
                  (matricula as any)
                    ?.curso
                    ?.valorMatricula ??
                  0
                )
              ),

            valor:
              dadosPreenchimento.valor ||
              formatarMoeda(
                valorContrato
              ),

            valorRecebido:
              dadosPreenchimento
                .valorRecebido ||
              formatarMoeda(
                valorContrato
              ),

            valorDocumento:
              dadosPreenchimento
                .valorDocumento ||
              formatarMoeda(
                valorContrato
              ),

            valorPorExtenso:
              dadosPreenchimento
                .valorPorExtenso ||
              valorMonetarioPorExtenso(valorContrato),

            nomeTitularContrato,

            cpfTitularContrato,

            emailTitularContrato,

            telefoneTitularContrato,

            parentescoTitularContrato,

            tipoTitularContrato,

            assinaturaDiretor:
              marcadorAssinaturaDiretor,

            blocoAssinaturaDiretor:
              marcadorBlocoAssinaturaDiretor,

            cidadeAssinatura:
              config?.cidadeAssinatura ||
              config?.cidade ||
              "-",

            dataAtual:
              agora.toLocaleDateString(localeDocumento, { timeZone: fusoDocumento }),

            referenciaFinanceira:
              "Pagamento institucional",

            dataEmissao:
              agora.toLocaleDateString(localeDocumento, { timeZone: fusoDocumento }),

            horaEmissao:
              agora.toLocaleTimeString(localeDocumento, { timeZone: fusoDocumento }),

            dataHoraEmissao:
              agora.toLocaleString(localeDocumento, { timeZone: fusoDocumento }),

            numeroDocumento,

            codigoValidacao,

            urlValidacao,

            tituloDocumento:
              tituloPersonalizado
                ? `${template.nome} — ${tituloPersonalizado}`
                : template.nome,
          };

          valoresTemplate.cursoNome =

            valoresTemplate.curso;


          valoresTemplate.disciplinasContratadas =

            valoresTemplate.disciplinas;

          const resumoCursos = resumoCursosDocumento(
            matricula?.contratacaoModalidades,
            matricula?.curso?.nome || cursoNome,
          );
          valoresTemplate.cursosContratados = resumoCursos.cursosContratados;
          valoresTemplate.disciplinasPorCurso = resumoCursos.disciplinasPorCurso;
          if (resumoCursos.temModalidades && resumoCursos.disciplinasContratadasCombo) {
            valoresTemplate.disciplinasContratadas = resumoCursos.disciplinasContratadasCombo;
          }

          const conteudoBase =
            substituirTemplate(
              template.conteudo,
              valoresTemplate
            );

          const conteudoFinal = template.tipo === "CONTRATO" ? await anexarResumoModalidades(conteudoBase, matricula?.contratacaoModalidades, localeDocumento) : conteudoBase;

          const tagsNaoResolvidas =
            listarTagsNaoResolvidas(
              conteudoFinal
            );

          if (
            tagsNaoResolvidas.length > 0
          ) {
            throw new Error(
              `Variáveis sem valor no template: ${tagsNaoResolvidas
                .map(
                  (tag) =>
                    `{{${tag}}}`
                )
                .join(", ")}`
            );
          }

          return tx.documentoGerado.update({
            where: {
              id: documentoInicial.id,
            },

            data: {
              conteudo:
                conteudoFinal,

              codigoValidacao,

              /*
               * Separa DADOS de LAYOUT.
               *
               * O snapshot completo permite que o PDF use sempre
               * o template visual atual sem perder os valores reais
               * que pertencem a esta emissão.
               */
              dadosPreenchimento: {
                ...dadosPreenchimento,

                __phanyxCamposVisuais:
                  Array.isArray(
                    template.camposVisuais
                  )
                    ? template.camposVisuais
                    : [],

                ...(requisitosRh.familias.length ? {
                  __phanyxRegistrosRh: Object.fromEntries(requisitosRh.familias.map(f => [f, idsRh[f]])),
                  ...(requisitosRh.monetario ? { __phanyxMoedaRh: moedaDocumento } : {}),
                } : {}),
                __phanyxIdiomaEmissao: localeDocumento,
                ...(fusoDocumento ? { __phanyxFusoEmissao: fusoDocumento } : {}),
                __phanyxValoresResolvidos:
                  valoresTemplate,
              } as any,
            },
          });
        }
      );

    return NextResponse.json({
      id: documento.id,
      titulo: documento.titulo,
      tipo: documento.tipo,
      contexto: documento.contexto,
      status: documento.status,
      exigeAssinatura: documento.exigeAssinatura,

      dadosPreenchimento:
        documento.dadosPreenchimento,

      formatoImpressao:
        documento.formatoImpressao,

      quantidadeVias:
        documento.quantidadeVias,

      trancamentoMatriculaId:
        documento.trancamentoMatriculaId,

      cancelamentoMatriculaId:
        documento.cancelamentoMatriculaId,

      aluno: aluno
        ? {
          id: aluno.id,
          nome: aluno.nome,
          matricula: aluno.matricula,
        }
        : null,
      matricula: matricula
        ? {
          id: matricula.id,
          status: matricula.status,
          semestre: matricula.semestre,
        }
        : null,
      conteudo: documento.conteudo,
    });
  } catch (error: any) {
    console.error(
      "Erro ao gerar documento:",
      error
    );

    const mensagem =
      String(
        error?.message || ""
      );

    if (
      mensagem.startsWith(
        "Variáveis sem valor no template:"
      )
    ) {
      return NextResponse.json(
        {
          error: mensagem,
        },
        {
          status: 400,
        }
      );
    }

    return NextResponse.json(
      {
        error:
          mensagem ||
          "Erro ao gerar documento",
      },
      {
        status: 500,
      }
    );
  }
}