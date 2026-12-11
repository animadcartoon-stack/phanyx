import { ErroMoedaContratacao, resolverMoedaMatriculaConvencional } from "@/lib/financeiro/moeda-contratacao";
import { dadosEdicaoMatricula, diferencasEdicao, registrarEdicaoMatricula } from "@/lib/matriculas/auditoria-edicao";
import { possuiOptativasContratadas, verificarVagasOptativasParaRetorno, vinculoOptativaOcupante } from "@/lib/matriculas/optativas-avulsas-servidor";
import { mensagensOptativas } from "@/lib/matriculas/optativas-avulsas";
import { condicoesPontualidadeMatricula } from "@/lib/financeiro/desconto-pontualidade-servidor";
import { chaveCotacaoPrecoIntegral } from "@/lib/matriculas/preco-integral-curso";
import { ErroPlanosPagamento } from "@/lib/matriculas/planos-pagamento";
import { selecionarPlanoContratado, validarValoresRecebidosDoPlano, congelarPlanoContratado } from "@/lib/matriculas/plano-contratado";
import { carregarRegrasSelecao, conferirSelecaoContratada, respostaErroSelecao } from "@/lib/matriculas/selecao-disciplinas-servidor";
import { ErroSelecaoDisciplinas, normalizarSelecaoDisciplinas, validarModoSelecao } from "@/lib/matriculas/selecao-disciplinas";
import { validarRequisitosCursos } from "@/lib/matriculas/requisitos-cursos";
import { normalizarRegrasDisciplinas, calcularPrecoDisciplinas, lerContratacaoDisciplinas, ErroPrecoDisciplinas, type ContratacaoDisciplinas } from "@/lib/matriculas/preco-disciplinas";
import { validarCursoAtivoParaMatricula, validarItensAnuaisDaMatricula, resolverEtapaDaMatricula, respostaErroAcademico } from "@/lib/academico/integridade-ofertas";
import { etapaDaOferta } from "@/lib/academico/organizacao";
import { validarAgendaMatricula } from "@/lib/matriculas/validar-agenda";
import { verificarVagasMatricula } from "@/lib/matriculas/verificar-vagas-matricula";
import { ErroModalidades } from "@/lib/matriculas/combos";
import { exigirCursoComGradeNaRotaLegada } from "@/lib/matriculas/bloquear-matricula-direta-na-rota-legada";
import { getTranslations } from "next-intl/server";
import { calcularIdade, verificarDadosResponsavel } from "@/lib/matriculas/confirmacao-menor";
import { processarCancelamentosBancarios } from "@/lib/financeiro/cancelar-cobranca";
import { prisma } from "@/lib/prisma";
import { validarDataInicioCurso } from "@/lib/matriculas/dataInicioCurso";
import { NextResponse } from "next/server";
import {
  getUserFromToken,
  temPermissao,
} from "@/lib/server-auth";

import {
  GatilhoComissaoRH,
  PapelParticipanteComercial,
  Prisma,
} from "@prisma/client";

import {
  processarComissaoAutomatica,
} from "@/lib/comercial/processar-comissao";
import { criarContratoPendenteMatricula } from "@/lib/contratos/contrato-matricula";
import { ErroContratoMatricula } from "@/lib/contratos/validacao-contrato";
import { montarEscopoContratado } from "@/lib/matriculas/escopo-contratado";
import { enviarContratoParaAssinatura } from "@/lib/contratos/enviar-contrato-assinatura";

import {
  EVENTOS_SAIDA_CAPTACAO,
  enfileirarEventoSaidaCaptacaoSeguro,
} from "@/lib/comercial/captacao/enfileirar-evento-saida";

function addMonths(date: Date, months: number) {
  const diaOriginal = date.getDate();

  const primeiroDiaDoMesDestino =
    new Date(
      date.getFullYear(),
      date.getMonth() + months,
      1,
      12,
      0,
      0,
      0
    );

  const ultimoDiaDoMesDestino =
    new Date(
      primeiroDiaDoMesDestino.getFullYear(),
      primeiroDiaDoMesDestino.getMonth() + 1,
      0
    ).getDate();

  primeiroDiaDoMesDestino.setDate(
    Math.min(
      diaOriginal,
      ultimoDiaDoMesDestino
    )
  );

  return primeiroDiaDoMesDestino;
}

function campoFoiInformado(
  objeto: Record<string, unknown>,
  campo: string
) {
  return Object.prototype.hasOwnProperty.call(
    objeto,
    campo
  );
}

async function sincronizarMensalidadesDaMatricula(params: {
  tx: Prisma.TransactionClient;
  instituicaoId: number;
  matriculaId: number;
  alunoId: number;
  cursoNome: string;
  valorMensalidade: number;
  bolsaPercentual: number;
  quantidadeMensalidades: number;
  primeiroVencimento: Date;
}) {
  const {
    tx,
    instituicaoId,
    matriculaId,
    alunoId,
    cursoNome,
    valorMensalidade,
    bolsaPercentual,
    quantidadeMensalidades,
    primeiroVencimento,
  } = params;

  await tx.$queryRaw`SELECT "id" FROM "Matricula"
    WHERE "id" = ${matriculaId} AND "instituicaoId" = ${instituicaoId} FOR UPDATE`;
  const atual = await tx.matricula.findFirst({
    where: { id: matriculaId, instituicaoId },
    select: { status: true, canceladaEm: true },
  });
  if (!atual || atual.status === "CANCELADA" || atual.canceladaEm) {
    throw new Error("MATRICULA_CANCELADA_NAO_GERA_MENSALIDADES");
  }

  const existentes =
    await tx.lancamentoFinanceiro.findMany({
      where: {
        instituicaoId,
        matriculaId,
        tipo: "MENSALIDADE",
        status: {
          not: "CANCELADO",
        },
      },

      select: {
        id: true,
        status: true,
        valorPago: true,
        descontoValor: true,
        jurosValor: true,
        multaValor: true,

        _count: {
          select: {
            pagamentos: true,
          },
        },
      },

      orderBy: [
        {
          vencimento: "asc",
        },
        {
          id: "asc",
        },
      ],
    });

  const bolsaPercentualSegura =
    Math.min(
      100,
      Math.max(
        0,
        Number(
          bolsaPercentual || 0
        )
      )
    );

  /*
   * Bolsa integral:
   * preserva mensalidades com pagamento,
   * mas cancela cobrancas ainda nao pagas.
   */
  if (
    bolsaPercentualSegura >= 100
  ) {
    for (
      const existente
      of existentes
    ) {
      const possuiPagamento =
        Number(
          existente.valorPago || 0
        ) > 0 ||
        existente._count
          .pagamentos > 0 ||
        existente.status ===
          "PAGO" ||
        existente.status ===
          "PARCIAL";

      if (possuiPagamento) {
        continue;
      }

      await tx
        .lancamentoFinanceiro
        .update({
          where: {
            id: existente.id,
          },

          data: {
            status:
              "CANCELADO",

            observacao:
              "Cancelado automaticamente por bolsa integral de 100%.",
          },
        });
    }

    return;
  }

  const valorMensalidadeComBolsa =
    calcularMensalidadeComBolsa(
      valorMensalidade,
      bolsaPercentualSegura
    );

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const totalPosicoes = Math.max(
    existentes.length,
    quantidadeMensalidades
  );

  for (
    let indice = 0;
    indice < totalPosicoes;
    indice += 1
  ) {
    const existente =
      existentes[indice];

    const dentroDaNovaQuantidade =
      indice < quantidadeMensalidades;

    const possuiPagamento =
      Boolean(existente) &&
      (
        Number(
          existente.valorPago || 0
        ) > 0 ||
        existente._count.pagamentos > 0 ||
        existente.status === "PAGO" ||
        existente.status === "PARCIAL"
      );

    if (!dentroDaNovaQuantidade) {
      if (
        existente &&
        !possuiPagamento
      ) {
        await tx.lancamentoFinanceiro.update({
          where: {
            id: existente.id,
          },

          data: {
            status: "CANCELADO",

            observacao:
              "Cancelado automaticamente após alteração da quantidade de mensalidades da matrícula.",
          },
        });
      }

      continue;
    }

    const vencimento = addMonths(
      primeiroVencimento,
      indice
    );

    const inicioVencimento =
      new Date(vencimento);

    inicioVencimento.setHours(
      0,
      0,
      0,
      0
    );

    const status =
      inicioVencimento < hoje
        ? "ATRASADO"
        : "PENDENTE";

    const descricao =
      `Mensalidade ${indice + 1}/${quantidadeMensalidades} - ${cursoNome}`;

    if (existente) {
      if (possuiPagamento) {
        continue;
      }

      const descontoValor = Number(
        existente.descontoValor || 0
      );

      const jurosValor = Number(
        existente.jurosValor || 0
      );

      const multaValor = Number(
        existente.multaValor || 0
      );

      const valorFinal = Math.max(
        0,
        Number(
          (
            valorMensalidadeComBolsa -
            descontoValor +
            jurosValor +
            multaValor
          ).toFixed(2)
        )
      );

      await tx.lancamentoFinanceiro.update({
        where: {
          id: existente.id,
        },

        data: {
          alunoId,
          descricao,
          valorOriginal:
            valorMensalidade,
          valorFinal,
          vencimento,
          status,

          observacao:
            "Sincronizado automaticamente após edição da matrícula.",
        },
      });

      continue;
    }

    await tx.lancamentoFinanceiro.create({
      data: {
        instituicaoId,
        alunoId,
        matriculaId,
        tipo: "MENSALIDADE",
        descricao,
        valorOriginal:
          valorMensalidade,
        valorFinal:
          valorMensalidadeComBolsa,
        valorPago: 0,
        vencimento,
        status,

        observacao:
          "Gerado automaticamente após edição da matrícula.",
      },
    });
  }
}

function toPositiveNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function calcularMensalidadeComBolsa(
  valorMensalidade: number,
  bolsaPercentual: number
) {
  const percentual =
    Math.min(
      100,
      Math.max(
        0,
        Number(
          bolsaPercentual || 0
        )
      )
    );

  return Number(
    (
      valorMensalidade *
      (
        1 -
        percentual / 100
      )
    ).toFixed(2)
  );
}

function toDateOrNull(value: unknown): Date | null {
  if (!value) return null;

  const texto =
    String(value).trim();

  const dataSomente =
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(
      texto
    );

  if (dataSomente) {
    const ano = Number(dataSomente[1]);
    const mes = Number(dataSomente[2]);
    const dia = Number(dataSomente[3]);

    const dataLocal = new Date(
      ano,
      mes - 1,
      dia,
      12,
      0,
      0,
      0
    );

    return Number.isNaN(
      dataLocal.getTime()
    )
      ? null
      : dataLocal;
  }

  const data = new Date(texto);

  return Number.isNaN(
    data.getTime()
  )
    ? null
    : data;
}

function uniqueNumbers(values: number[]) {
  return Array.from(new Set(values.filter((v) => Number.isFinite(v) && v > 0)));
}

type VendedorElegivel = {
  id: number;
  nome: string;
  cargo: string | null;
  departamento: {
    nome: string;
  } | null;
};

async function buscarVendedorElegivel(
  instituicaoId: number,
  funcionarioId: number
): Promise<VendedorElegivel | null> {
  /*
   * Cargo é a fonte oficial para determinar
   * quem pode ser vendedor responsável.
   *
   * Plano de comissão NÃO é requisito.
   */
  const cargosVendedor =
    await prisma.cargo.findMany({
      where: {
        instituicaoId,
        ativo: true,
        nomeNormalizado:
          "vendedor",
      },

      select: {
        id: true,
      },
    });

  const cargoIds =
    cargosVendedor.map(
      (cargo) => cargo.id
    );

  if (cargoIds.length === 0) {
    return null;
  }

  return prisma.funcionario.findFirst({
    where: {
      id: funcionarioId,
      instituicaoId,
      ativo: true,
      statusFuncionario:
        "ATIVO",

      cargoId: {
        in: cargoIds,
      },
    },

    select: {
      id: true,
      nome: true,
      cargo: true,

      departamento: {
        select: {
          nome: true,
        },
      },
    },
  });
}

type TipoItemMatricula =
  | "GRADE_PRINCIPAL"
  | "DEPENDENCIA"
  | "ADIANTAMENTO"
  | "EXTRA_MESMO_CURSO"
  | "EXTRA_OUTRO_CURSO";

type ItemMatriculaBody = {
  turmaId?: number | string;
  disciplinaId?: number | string;
  tipoItem?: TipoItemMatricula | string;
};

type ItemMatriculaNormalizado = {
  turmaId: number;
  disciplinaId: number;
  tipoItem: TipoItemMatricula;
};

type MatriculaBody = {
  id?: number | string;
  leadId?: number | string | null;
  alunoId?: number | string;
  cursoId?: number | string;
  vendedorResponsavelId?: number | string | null;
  etapaNumero?: number | string;
  cursoEtapaId?: number | string;
  cursoSemestreId?: number | string;
  periodoMatriculaId?: number | string;
  semestre?: number | string;
  periodoLetivo?: string;
  modalidade?: string;
  dataInicioCurso?: string | null;

  turmaPrincipalId?: number | string | null;

  turmaId?: number | string;
  turmaIds?: Array<number | string>;

  disciplinaIds?: Array<number | string>;
  itensMatricula?: ItemMatriculaBody[];
  valorMatricula?: number | string;
  valorPagoMatricula?: number | string;
  formaPagamentoMatricula?: string | null;
  valorMensalidade?: number | string | null;
  bolsaPercentual?: number | string | null;
  quantidadeParcelas?: number | string | null;
  quantidadeMensalidades?: number | string | null;
  planoPagamentoId?: string | null;
  precoIntegralCotacao?: string | null;
  tipoContratacao?: "CURSO_COMPLETO" | "PARCIAL";
  disciplinaIdsContratadas?: Array<number | string>;
  dataPrimeiroVencimento?: string | null;
  primeiroVencimento?: string | null;
  nomeSocial?: string;
  genero?: string;
  status?: string;
  acao?: string;
  motivoExclusao?: string | null;
  motivoCancelamento?: string | null;
  realizadaPeloAluno?: boolean;
  confirmacaoMenorAceita?: boolean;
};

type TurmaComDisciplina = {
  id: number;
  nome: string;
  semestre: string;
  disciplinaId: number;
  disciplina: {
    id: number;
    nome: string;
    cursoId: number | null;
    semestre: number | null;
  };
};

async function buscarDisciplinasAprovadasDoAluno(
  alunoId: number,
  instituicaoId: number
) {
  const resultados = await prisma.resultadoFinal.findMany({
    where: {
      alunoId,
      instituicaoId,
      situacao: "APROVADO",
    },
    select: {
      disciplinaId: true,
    },
  });

  return new Set(resultados.map((r) => r.disciplinaId));
}

async function validarPreRequisitos(
  alunoId: number,
  instituicaoId: number,
  disciplinaIdsSelecionadas: number[]
) {
  const disciplinaIdsUnicas = uniqueNumbers(disciplinaIdsSelecionadas);

  if (disciplinaIdsUnicas.length === 0) {
    return { ok: true as const };
  }

  const preRequisitos = await prisma.disciplinaPreRequisito.findMany({
    where: {
      instituicaoId,
      disciplinaId: { in: disciplinaIdsUnicas },
    },
    include: {
      disciplina: {
        select: { id: true, nome: true },
      },
      prerequisito: {
        select: { id: true, nome: true },
      },
    },
  });

  if (preRequisitos.length === 0) {
    return { ok: true as const };
  }

  const aprovadas = await buscarDisciplinasAprovadasDoAluno(
    alunoId,
    instituicaoId
  );

  const faltantes = preRequisitos.filter(
    (item) => !aprovadas.has(item.prerequisitoId)
  );

  if (faltantes.length === 0) {
    return { ok: true as const };
  }

  const mensagens = faltantes.map(
    (item) =>
      `"${item.disciplina.nome}" exige "${item.prerequisito.nome}" concluída/aprovada`
  );

  return {
    ok: false as const,
    error:
      "O aluno não pode se matricular em algumas disciplinas por falta de pré-requisito: " +
      mensagens.join("; "),
  };
}

async function buscarDisciplinaIdsDaGradeDoSemestre(
  instituicaoId: number,
  cursoId: number | null,
  semestre: number | null,
  cursoSemestreId?: number | null
) {
  if (!cursoId) return new Set<number>();

  let cursoSemestre = null;

  if (cursoSemestreId) {
    cursoSemestre = await prisma.cursoSemestre.findFirst({
      where: {
        id: cursoSemestreId,
        cursoId,
        instituicaoId,
      },
      select: { id: true },
    });
  }

  if (!cursoSemestre && semestre !== null) {
    cursoSemestre = await prisma.cursoSemestre.findFirst({
      where: {
        cursoId,
        instituicaoId,
        numero: semestre,
      },
      select: { id: true },
    });
  }

  if (!cursoSemestre) return new Set<number>();

  const itens = await prisma.cursoSemestreDisciplina.findMany({
    where: {
      instituicaoId,
      cursoSemestreId: cursoSemestre.id,
    },
    select: {
      disciplinaId: true,
    },
  });

  return new Set(itens.map((item) => item.disciplinaId));
}

async function buscarDisciplinaIdsExtrasPermitidas(
  instituicaoId: number,
  cursoId: number | null
) {
  if (!cursoId) return new Set<number>();

  const itens = await prisma.cursoDisciplinaExtraPermitida.findMany({
    where: {
      instituicaoId,
      cursoId,
    },
    select: {
      disciplinaId: true,
    },
  });

  return new Set(itens.map((item) => item.disciplinaId));
}

function montarResumoContratacao(
  itens: Array<{
    turma: {
      nome: string;
    };
    disciplina: {
      nome: string;
    };
    tipoItem: TipoItemMatricula;
  }>
) {
  const linhas = itens.map((item) => {
    const rotuloTipo =
      item.tipoItem === "GRADE_PRINCIPAL"
        ? "Grade principal"
        : item.tipoItem === "DEPENDENCIA"
          ? "Dependência"
          : item.tipoItem === "ADIANTAMENTO"
            ? "Adiantamento"
            : item.tipoItem === "EXTRA_MESMO_CURSO"
              ? "Extra do mesmo curso"
              : "Extra de outro curso";

    return `- ${item.disciplina.nome} (Turma: ${item.turma.nome}) — ${rotuloTipo}`;
  });

  return linhas.join("\n");
}

async function classificarItensMatricula(params: {
  instituicaoId: number;
  cursoIdFinal: number | null;
  semestreFinal: number | null;
  cursoSemestreId?: number | null;
  turmas: TurmaComDisciplina[];
}) {
  const {
    instituicaoId,
    cursoIdFinal,
    semestreFinal,
    cursoSemestreId,
    turmas,
  } = params;

  const disciplinaIdsGrade = await buscarDisciplinaIdsDaGradeDoSemestre(
    instituicaoId,
    cursoIdFinal,
    semestreFinal,
    cursoSemestreId ?? null
  );

  const disciplinaIdsExtrasPermitidas = await buscarDisciplinaIdsExtrasPermitidas(
    instituicaoId,
    cursoIdFinal
  );

  const itens = turmas.map((turma) => {
    let tipoItem: TipoItemMatricula;

    if (disciplinaIdsGrade.has(turma.disciplinaId)) {
      tipoItem = "GRADE_PRINCIPAL";
    } else if (
      cursoIdFinal &&
      turma.disciplina.cursoId &&
      turma.disciplina.cursoId === cursoIdFinal
    ) {
      tipoItem = "EXTRA_MESMO_CURSO";
    } else if (disciplinaIdsExtrasPermitidas.has(turma.disciplinaId)) {
      tipoItem = "EXTRA_OUTRO_CURSO";
    } else {
      throw new Error(
        `A disciplina "${turma.disciplina.nome}" não pertence à grade principal nem às disciplinas extras permitidas para este curso.`
      );
    }

    return {
      turmaId: turma.id,
      disciplinaId: turma.disciplinaId,
      tipoItem,
    };
  });

  return itens;
}

function removerItensDuplicadosPorTurma(
  itens: Array<{
    turmaId: number;
    disciplinaId: number;
    tipoItem: TipoItemMatricula;
  }>
) {
  const vistos = new Set<string>();

  return itens.filter((item) => {
    const chave = `${item.turmaId}-${item.disciplinaId}`;

    if (vistos.has(chave)) return false;

    vistos.add(chave);
    return true;
  });
}

const TIPOS_ITEM_MATRICULA_PERMITIDOS =
  new Set<TipoItemMatricula>([
    "GRADE_PRINCIPAL",
    "DEPENDENCIA",
    "ADIANTAMENTO",
    "EXTRA_MESMO_CURSO",
    "EXTRA_OUTRO_CURSO",
  ]);

function normalizarTipoItemMatricula(
  valor: unknown
): TipoItemMatricula | null {
  const tipo = String(
    valor || ""
  )
    .trim()
    .toUpperCase() as TipoItemMatricula;

  return TIPOS_ITEM_MATRICULA_PERMITIDOS.has(
    tipo
  )
    ? tipo
    : null;
}

async function validarItensMatriculaExplicitos(
  params: {
    itens: ItemMatriculaBody[];
    instituicaoId: number;
    alunoId: number;
    matriculaIdIgnorada?: number | null;
  }
) {
  const {
    itens,
    instituicaoId,
    alunoId,
    matriculaIdIgnorada = null,
  } = params;

  if (
    !Array.isArray(itens) ||
    itens.length === 0
  ) {
    throw new Error(
      "Selecione pelo menos uma disciplina para a matrícula."
    );
  }

  const itensNormalizados: ItemMatriculaNormalizado[] =
    itens.map((item, index) => {
      const turmaId =
        toPositiveNumberOrNull(
          item.turmaId
        );

      const disciplinaId =
        toPositiveNumberOrNull(
          item.disciplinaId
        );

      const tipoItem =
        normalizarTipoItemMatricula(
          item.tipoItem
        );

      if (
        !turmaId ||
        !disciplinaId ||
        !tipoItem
      ) {
        throw new Error(
          `O item ${index + 1} da matrícula possui turma, disciplina ou tipo inválido.`
        );
      }

      return {
        turmaId,
        disciplinaId,
        tipoItem,
      };
    });

  const ofertasVistas =
    new Set<string>();

  const disciplinasVistas =
    new Set<number>();

  for (const item of itensNormalizados) {
    const chaveOferta =
      `${item.turmaId}-${item.disciplinaId}`;

    if (
      ofertasVistas.has(chaveOferta)
    ) {
      throw new Error(
        "A mesma oferta de disciplina foi selecionada mais de uma vez."
      );
    }

    if (
      disciplinasVistas.has(
        item.disciplinaId
      )
    ) {
      throw new Error(
        "A mesma disciplina não pode ser cursada simultaneamente em duas turmas."
      );
    }

    ofertasVistas.add(chaveOferta);

    disciplinasVistas.add(
      item.disciplinaId
    );
  }

  const ofertas =
    await prisma.turmaDisciplina.findMany({
      where: {
        instituicaoId,

        OR: itensNormalizados.map(
          (item) => ({
            turmaId:
              item.turmaId,

            disciplinaId:
              item.disciplinaId,
          })
        ),
      },

      include: {
        turma: {
          select: {
            id: true,
            nome: true,
            semestre: true,
            etapaNumero: true,
            organizacaoCurricular: true,
            cursoId: true,
          },
        },

        disciplina: {
          select: {
            id: true,
            nome: true,
            cursoId: true,
            semestre: true,
          },
        },
      },
    });

  const ofertasPorChave =
    new Map<
      string,
      (typeof ofertas)[number]
    >();

  for (const oferta of ofertas) {
    ofertasPorChave.set(
      `${oferta.turmaId}-${oferta.disciplinaId}`,
      oferta
    );
  }

  for (const item of itensNormalizados) {
    const chave =
      `${item.turmaId}-${item.disciplinaId}`;

    if (!ofertasPorChave.has(chave)) {
      throw new Error(
        `A disciplina ${item.disciplinaId} não está vinculada à turma ${item.turmaId}.`
      );
    }
  }

  const disciplinasAprovadas =
    await buscarDisciplinasAprovadasDoAluno(
      alunoId,
      instituicaoId
    );

  const itensConcluidos =
    await prisma.itemMatricula.findMany({
      where: {
        instituicaoId,

        disciplinaId: {
          in: Array.from(
            disciplinasVistas
          ),
        },

        status:
          "CONCLUIDO" as any,

        matricula: {
          is: {
            alunoId,
          },
        },

        matriculaId:
          matriculaIdIgnorada
            ? {
              not:
                matriculaIdIgnorada,
            }
            : undefined,
      },

      select: {
        disciplinaId: true,
      },
    });

  for (const item of itensConcluidos) {
    disciplinasAprovadas.add(
      item.disciplinaId
    );
  }

  const disciplinasJaConcluidas =
    itensNormalizados.filter(
      (item) =>
        disciplinasAprovadas.has(
          item.disciplinaId
        )
    );

  if (
    disciplinasJaConcluidas.length > 0
  ) {
    const nomes =
      disciplinasJaConcluidas.map(
        (item) => {
          const oferta =
            ofertasPorChave.get(
              `${item.turmaId}-${item.disciplinaId}`
            );

          return (
            oferta?.disciplina.nome ||
            `Disciplina ${item.disciplinaId}`
          );
        }
      );

    throw new Error(
      `O aluno já concluiu ou foi aprovado nas seguintes disciplinas: ${nomes.join(", ")}.`
    );
  }

  const validacaoPreRequisitos =
    await validarPreRequisitos(
      alunoId,
      instituicaoId,
      Array.from(
        disciplinasVistas
      )
    );

  if (!validacaoPreRequisitos.ok) {
    throw new Error(
      validacaoPreRequisitos.error
    );
  }

  const turmasComDisciplinas:
    TurmaComDisciplina[] =
    itensNormalizados.map((item) => {
      const oferta =
        ofertasPorChave.get(
          `${item.turmaId}-${item.disciplinaId}`
        )!;

      return {
        id:
          oferta.turma.id,

        nome:
          oferta.turma.nome,

        semestre:
          String(etapaDaOferta(oferta.turma) ?? ""),

        disciplinaId:
          oferta.disciplina.id,

        disciplina: {
          id:
            oferta.disciplina.id,

          nome:
            oferta.disciplina.nome,

          cursoId:
            oferta.disciplina.cursoId,

          semestre:
            oferta.disciplina.semestre,
        },
      };
    });

  return {
    itens:
      itensNormalizados,

    turmasComDisciplinas,
  };
}

async function sincronizarItensMatricula(params: {
  matriculaId: number;
  instituicaoId: number;
  itens: ItemMatriculaNormalizado[];
  statusNovos: "A_CURSAR" | "EM_CURSO";
  tx: Prisma.TransactionClient;
}) {
  const {
    matriculaId,
    instituicaoId,
    itens,
    statusNovos,
    tx,
  } = params;

  const existentes =
    await tx.itemMatricula.findMany({
      where: {
        matriculaId,
        instituicaoId,
      },

      select: {
        id: true,
        turmaId: true,
        disciplinaId: true,
        tipoItem: true,
        status: true,
      },
    });

  const existentesPorChave =
    new Map<
      string,
      (typeof existentes)[number]
    >();

  for (const itemExistente of existentes) {
    existentesPorChave.set(
      `${itemExistente.turmaId}-${itemExistente.disciplinaId}`,
      itemExistente
    );
  }

  const chavesSelecionadas =
    new Set(
      itens.map(
        (item) =>
          `${item.turmaId}-${item.disciplinaId}`
      )
    );

  const itensParaCriar:
    ItemMatriculaNormalizado[] = [];

  const itensParaAtualizar: Array<{
    id: number;
    tipoItem: TipoItemMatricula;
    restaurarStatus: boolean;
  }> = [];

  for (const item of itens) {
    const chave =
      `${item.turmaId}-${item.disciplinaId}`;

    const existente =
      existentesPorChave.get(chave);

    if (!existente) {
      itensParaCriar.push(item);
      continue;
    }

    const tipoFoiAlterado =
      existente.tipoItem !==
      item.tipoItem;

    const estavaCancelado =
      existente.status ===
      "CANCELADO";

    if (
      tipoFoiAlterado ||
      estavaCancelado
    ) {
      itensParaAtualizar.push({
        id: existente.id,
        tipoItem: item.tipoItem,
        restaurarStatus:
          estavaCancelado,
      });
    }
  }

  const itensParaCancelar =
    existentes
      .filter((item) => {
        const chave =
          `${item.turmaId}-${item.disciplinaId}`;

        const foiRemovido =
          !chavesSelecionadas.has(
            chave
          );

        const podeCancelar =
          item.status ===
          "A_CURSAR" ||
          item.status ===
          "EM_CURSO";

        return (
          foiRemovido &&
          podeCancelar
        );
      })
      .map((item) => item.id);

  for (
    const item of
    itensParaAtualizar
  ) {
    await tx.itemMatricula.update({
      where: {
        id: item.id,
      },

      data: {
        tipoItem:
          item.tipoItem as any,

        status:
          item.restaurarStatus
            ? (statusNovos as any)
            : undefined,
      },
    });
  }

  if (
    itensParaCriar.length > 0
  ) {
    await tx.itemMatricula.createMany({
      data:
        itensParaCriar.map(
          (item) => ({
            matriculaId,
            instituicaoId,
            turmaId:
              item.turmaId,
            disciplinaId:
              item.disciplinaId,
            tipoItem:
              item.tipoItem as any,
            status:
              statusNovos as any,
          })
        ),
    });
  }

  if (
    itensParaCancelar.length > 0
  ) {
    await tx.itemMatricula.updateMany({
      where: {
        id: {
          in:
            itensParaCancelar,
        },

        matriculaId,
        instituicaoId,
      },

      data: {
        status:
          "CANCELADO" as any,
      },
    });
  }

}

const includeMatricula = {
  aluno: true,
  curso: true,
  cursoSemestre: true,
  periodoMatricula: true,
  turmaPrincipal: true,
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
      turma: {
        include: {
          disciplinas: {
            include: {
              disciplina: true,
            },
          },
          professor: true,
          _count: { select: { aulas: true } },
        },
      },
    },
  },
} satisfies Prisma.MatriculaInclude;

const includeMatriculaAdmin = {
  ...includeMatricula,

  vendedorResponsavel: {
    select: {
      id: true,
      nome: true,
      cargo: true,

      departamento: {
        select: {
          id: true,
          nome: true,
        },
      },
    },
  },

  participantesComerciais: {
    where: {
      papel:
        PapelParticipanteComercial.RESPONSAVEL,
    },

    select: {
      id: true,
      funcionarioId: true,
      papel: true,
      percentualParticipacao: true,
      funcionarioNomeSnapshot: true,
      funcionarioCargoSnapshot: true,
      funcionarioDepartamentoSnapshot: true,
      criadoPorId: true,
      criadoEm: true,
    },
  },
} as const;

export async function GET(request: Request) {
  try {
    const user = await getUserFromToken();

    if (!user) {
      return NextResponse.json(
        { error: "Não autenticado" },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const solicitarQuarentena =
      url.searchParams.get("quarentena") === "1";

    if (user.role === "ALUNO") {
      const aluno = await prisma.aluno.findFirst({
        where: {
          userId: user.id,
          instituicaoId: user.instituicaoId,
        },
        select: { id: true },
      });

      if (!aluno) {
        return NextResponse.json(
          { error: "Aluno não encontrado" },
          { status: 404 }
        );
      }

      const matriculas = await prisma.matricula.findMany({
        where: {
          alunoId: aluno.id,
          instituicaoId: user.instituicaoId,
          excluidaEm: null,
        },
        include: includeMatricula,
        orderBy: { id: "desc" },
      });

      return NextResponse.json(matriculas);
    }

    if (
      user.role === "ADMIN" ||
      user.role === "SUPER_ADMIN"
    ) {
      const matriculas = await prisma.matricula.findMany({
        where: solicitarQuarentena
          ? {
              instituicaoId: user.instituicaoId,
              excluidaEm: {
                not: null,
              },
            }
          : {
              instituicaoId: user.instituicaoId,
              excluidaEm: null,
            },
        include: includeMatriculaAdmin,
        orderBy: { id: "desc" },
      });

      return NextResponse.json(matriculas);
    }

    if (user.role === "PROFESSOR") {
      const professor = await prisma.professor.findFirst({
        where: {
          userId: user.id,
          instituicaoId: user.instituicaoId,
        },
        select: { id: true },
      });

      if (!professor) {
        return NextResponse.json(
          { error: "Professor não encontrado" },
          { status: 404 }
        );
      }

      const matriculas = await prisma.matricula.findMany({
        where: {
          instituicaoId: user.instituicaoId,
          excluidaEm: null,
  itens: {
            some: {
              turma: {
                professorId: professor.id,
              },
            },
          },
        },
        include: includeMatricula,
        orderBy: { id: "desc" },
      });

      return NextResponse.json(matriculas.map(({ contratacaoDisciplinas, ...matricula }) => matricula));
    }

    return NextResponse.json(
      { error: "Sem permissão" },
      { status: 403 }
    );
  } catch (error: any) {
    const erroSelecao = await respostaErroSelecao(error);
    if (erroSelecao) return erroSelecao;
    if (error instanceof ErroPrecoDisciplinas) return NextResponse.json({ codigo: error.codigo, error: error.codigo }, { status: error.status });
    if (error instanceof ErroPlanosPagamento) return NextResponse.json({ codigo: "PLANO_PAGAMENTO_INVALIDO", error: error.message }, { status: 409 });
    const erroAcademico = respostaErroAcademico(error);
    if (erroAcademico) return erroAcademico;
    console.error("ERRO AO BUSCAR MATR?CULAS:", error);

    return NextResponse.json(
      {
        error:
          error?.message ||
          "Erro ao buscar matrículas",
      },
      { status: 500 }
    );
  }
}

async function buscarTurmasComDisciplinas(params: {
  turmaIds: number[];
  instituicaoId: number;
  disciplinaIdsBody?: number[];
}) {
  const { turmaIds, instituicaoId, disciplinaIdsBody = [] } = params;

  const turmas = await prisma.turma.findMany({
    where: {
      id: { in: turmaIds },
      instituicaoId,
    },
    include: {
      disciplinas: {
        include: {
          disciplina: {
            include: {
              curso: true,
            },
          },
        },
      },
      professor: true,
    },
  });

  const turmasComDisciplinas = turmas.flatMap((turma) => {
    let disciplinasParaUsar = turma.disciplinas;

    if (disciplinaIdsBody.length > 0) {
      const filtradas = turma.disciplinas.filter((td) =>
        disciplinaIdsBody.includes(td.disciplinaId)
      );

      if (filtradas.length > 0) {
        disciplinasParaUsar = filtradas;
      }
    }

    return disciplinasParaUsar.map((td) => ({
      id: turma.id,
      nome: turma.nome,
      semestre: String(etapaDaOferta(turma) ?? ""),
      disciplinaId: td.disciplinaId,
      disciplina: td.disciplina,
    }));
  });

  return { turmas, turmasComDisciplinas };
}

export async function POST(request: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = (await request.json()) as MatriculaBody;
    const inicioCurso = validarDataInicioCurso(body.dataInicioCurso);
    if (!inicioCurso.valida) {
      return NextResponse.json({ error: "DATA_INICIO_CURSO_INVALIDA" }, { status: 400 });
    }


    const leadIdValor =
      body.leadId;

    const leadId =
      toPositiveNumberOrNull(
        leadIdValor
      );

    if (
      leadIdValor !== undefined &&
      leadIdValor !== null &&
      leadIdValor !== "" &&
      !leadId
    ) {
      return NextResponse.json(
        {
          error:
            "O lead informado para a conversão é inválido.",
        },
        {
          status: 400,
        }
      );
    }

    const leadParaConversao =
      leadId
        ? await prisma.lead.findFirst({
          where: {
            id: leadId,

            instituicaoGestoraId:
              user.instituicaoId,
          },

          select: {
            id: true,
            nome: true,
            tipo: true,
            status: true,

            responsavelFuncionarioId:
              true,

            matriculaConvertida: {
              select: {
                id: true,
                alunoId: true,
              },
            },
          },
        })
        : null;

    if (
      leadId &&
      !leadParaConversao
    ) {
      return NextResponse.json(
        {
          error:
            "Lead não encontrado nesta instituição.",
        },
        {
          status: 404,
        }
      );
    }

    if (
      leadParaConversao &&
      leadParaConversao.tipo !==
      "INSTITUICAO"
    ) {
      return NextResponse.json(
        {
          error:
            "Somente leads institucionais podem ser convertidos em matrícula por esta rotina.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      leadParaConversao
        ?.matriculaConvertida
    ) {
      return NextResponse.json(
        {
          codigo:
            "LEAD_JA_CONVERTIDO",

          error:
            "Este lead já foi convertido em matrícula.",

          matriculaId:
            leadParaConversao
              .matriculaConvertida.id,

          alunoId:
            leadParaConversao
              .matriculaConvertida.alunoId,
        },
        {
          status: 409,
        }
      );
    }

    if (
      leadParaConversao?.status ===
      "FECHADO"
    ) {
      return NextResponse.json(
        {
          codigo: "LEAD_FECHADO",

          error:
            "Este lead já está fechado e não pode iniciar uma nova conversão.",
        },
        {
          status: 409,
        }
      );
    }

    const vendedorResponsavelValor =
      body.vendedorResponsavelId;

    const vendedorResponsavelId =
      toPositiveNumberOrNull(
        vendedorResponsavelValor
      );

    if (
      leadParaConversao
        ?.responsavelFuncionarioId &&
      vendedorResponsavelId !==
      leadParaConversao
        .responsavelFuncionarioId
    ) {
      return NextResponse.json(
        {
          error:
            "O vendedor responsável da matrícula deve ser o mesmo responsável comercial vinculado ao lead.",
        },
        {
          status: 409,
        }
      );
    }

    if (
      vendedorResponsavelValor !== undefined &&
      vendedorResponsavelValor !== null &&
      vendedorResponsavelValor !== "" &&
      !vendedorResponsavelId
    ) {
      return NextResponse.json(
        {
          error:
            "O vendedor responsável informado é inválido.",
        },
        { status: 400 }
      );
    }

    let vendedorResponsavel:
      | VendedorElegivel
      | null = null;

    if (vendedorResponsavelId) {
      if (
        !temPermissao(
          user,
          "comercial.matriculas.vincular_vendedor"
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Você não possui permissão para vincular um vendedor à matrícula.",
          },
          { status: 403 }
        );
      }

      vendedorResponsavel =
        await buscarVendedorElegivel(
          user.instituicaoId,
          vendedorResponsavelId
        );

      if (!vendedorResponsavel) {
        return NextResponse.json(
          {
            error:
              "O vendedor não está ativo, não pertence à instituição ou não possui o cargo ativo de Vendedor.",
          },
          { status: 400 }
        );
      }
    }

    const alunoId = Number(body.alunoId);
    const cursoIdBody = body.cursoId ? Number(body.cursoId) : null;
    let cursoSemestreId = toPositiveNumberOrNull(body.cursoEtapaId ?? body.cursoSemestreId);
    const periodoMatriculaId = toPositiveNumberOrNull(body.periodoMatriculaId);
    const semestreBody =
      (body.etapaNumero ?? body.semestre) !== undefined &&
        (body.etapaNumero ?? body.semestre) !== null &&
        (body.etapaNumero ?? body.semestre) !== ""
        ? Number(body.etapaNumero ?? body.semestre)
        : null;

    const tipoContratacao =
      body.tipoContratacao === "CURSO_COMPLETO" ||
      body.tipoContratacao === "PARCIAL"
        ? body.tipoContratacao
        : null;

    const disciplinaIdsContratadas =
      Array.isArray(
        body.disciplinaIdsContratadas
      )
        ? Array.from(
            new Set(
              body.disciplinaIdsContratadas
                .map((id) => Number(id))
                .filter(
                  (id) =>
                    Number.isInteger(id) &&
                    id > 0
                )
            )
          )
        : [];

    if (!tipoContratacao) {
      return NextResponse.json(
        {
          error:
            "Informe se a contratação é do curso completo ou parcial.",
        },
        { status: 400 }
      );
    }
    const valorPagoMatricula =
      Number(
        body.valorPagoMatricula || 0
      );

    const formaPagamentoMatricula =
      String(
        body.formaPagamentoMatricula ||
        ""
      )
        .trim()
        .toUpperCase();

    const formasPagamentoPermitidas =
      new Set([
        "DINHEIRO",
        "PIX",
        "CARTAO",
        "BOLETO",
        "TRANSFERENCIA",
        "OUTRO",
      ]);

    if (
      !Number.isFinite(
        valorPagoMatricula
      ) ||
      valorPagoMatricula < 0
    ) {
      return NextResponse.json(
        {
          error:
            "O valor pago no ato da matrícula é inválido.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      valorPagoMatricula > 0 &&
      !formasPagamentoPermitidas.has(
        formaPagamentoMatricula
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Selecione uma forma de pagamento válida para o valor recebido no ato da matrícula.",
        },
        {
          status: 400,
        }
      );
    }

    const turmaIdsRaw =
      Array.isArray(body.turmaIds)
        ? body.turmaIds
        : body.turmaId
          ? [body.turmaId]
          : [];

    const turmaIds = uniqueNumbers(
      turmaIdsRaw
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0)
    );
    const turmaPrincipalIdRecebido =
      toPositiveNumberOrNull(
        body.turmaPrincipalId ??
        body.turmaId
      );

    const disciplinaIdsBody = uniqueNumbers(
      Array.isArray(body.disciplinaIds)
        ? body.disciplinaIds.map((id) => Number(id))
        : []
    );

    const itensMatriculaBody =
      Array.isArray(
        body.itensMatricula
      )
        ? body.itensMatricula
        : null;

    const usaItensExplicitos =
      itensMatriculaBody !== null;

    if (
      !alunoId ||
      (!usaItensExplicitos &&
        turmaIds.length === 0)
    ) {
      return NextResponse.json(
        {
          error:
            "Aluno e disciplinas/turmas são obrigatórios.",
        },
        { status: 400 }
      );
    }

    const aluno = await prisma.aluno.findFirst({
      where: {
        id: alunoId,
        instituicaoId: user.instituicaoId,
      },
      include: {
        user: true,
      },
    });

    if (!aluno) {
      return NextResponse.json(
        { error: "Aluno não encontrado" },
        { status: 404 }
      );
    }

    if (!aluno.dataNascimento) {
      return NextResponse.json(
        {
          error:
            "Informe a data de nascimento do aluno antes de realizar a matrícula.",
        },
        {
          status: 400,
        }
      );
    }

    const idadeNoMomentoMatricula =
      calcularIdade(
        aluno.dataNascimento
      );

    if (
      idadeNoMomentoMatricula < 0 ||
      idadeNoMomentoMatricula > 120
    ) {
      return NextResponse.json(
        {
          error:
            "A data de nascimento do aluno é inválida.",
        },
        {
          status: 400,
        }
      );
    }

    const alunoMenorNoMomentoMatricula =
      idadeNoMomentoMatricula < 18;

    const camposResponsavelPendentes =
      alunoMenorNoMomentoMatricula
        ? verificarDadosResponsavel(
          aluno
        )
        : [];

    const responsavelIncompletoNoMomentoMatricula =
      alunoMenorNoMomentoMatricula &&
      camposResponsavelPendentes.length > 0;

    if (
      responsavelIncompletoNoMomentoMatricula &&
      body.confirmacaoMenorAceita !== true
    ) {
      const mensagem = `Os dados do titular do contrato estão incompletos. Campos pendentes: ${camposResponsavelPendentes.join(", ")}.`;

      return NextResponse.json(
        {
          codigo:
            "CONFIRMACAO_MENOR_NECESSARIA",

          error: mensagem,

          idade:
            idadeNoMomentoMatricula,

          responsavelIncompleto:
            responsavelIncompletoNoMomentoMatricula,

          camposResponsavelPendentes,
        },
        {
          status: 409,
        }
      );
    }

    const usuarioConfirmador =
      responsavelIncompletoNoMomentoMatricula
        ? await prisma.user.findFirst({
          where: {
            id: user.id,
            instituicaoId:
              user.instituicaoId,
          },

          select: {
            id: true,
            nome: true,

            funcionario: {
              select: {
                id: true,
                nome: true,
              },
            },
          },
        })
        : null;

    if (
      responsavelIncompletoNoMomentoMatricula &&
      !usuarioConfirmador
    ) {
      return NextResponse.json(
        {
          error:
            "Não foi possível identificar o usuário responsável pela confirmação.",
        },
        {
          status: 401,
        }
      );
    }

    const nomeConfirmador =
      usuarioConfirmador?.funcionario
        ?.nome ||
      usuarioConfirmador?.nome ||
      null;

    const textoConfirmacaoMenor =
      responsavelIncompletoNoMomentoMatricula
        ? `O usuário ${nomeConfirmador || "não identificado"} confirmou a matrícula do aluno menor de idade, com ${idadeNoMomentoMatricula} ano(s), mesmo com dados incompletos do responsável. Campos pendentes: ${camposResponsavelPendentes.join(", ")}.`
        : null;

    let turmasComDisciplinas:
      TurmaComDisciplina[] = [];

    let itensExplicitos:
      ItemMatriculaNormalizado[] |
      null = null;

    if (
      usaItensExplicitos &&
      itensMatriculaBody
    ) {
      const resultado =
        await validarItensMatriculaExplicitos({
          itens:
            itensMatriculaBody,

          instituicaoId:
            user.instituicaoId,

          alunoId,
        });

      itensExplicitos =
        resultado.itens;

      turmasComDisciplinas =
        resultado.turmasComDisciplinas;
    } else {
      const resultado =
        await buscarTurmasComDisciplinas({
          turmaIds,

          instituicaoId:
            user.instituicaoId,

          disciplinaIdsBody,
        });

      if (
        resultado.turmas.length !==
        turmaIds.length
      ) {
        return NextResponse.json(
          {
            error:
              "Uma ou mais turmas são inválidas para esta instituição.",
          },
          { status: 400 }
        );
      }

      turmasComDisciplinas =
        resultado.turmasComDisciplinas;

      if (
        turmasComDisciplinas.length ===
        0
      ) {
        return NextResponse.json(
          {
            error:
              "Nenhuma disciplina válida foi encontrada para a turma selecionada.",
          },
          { status: 400 }
        );
      }

      const disciplinaIdsSelecionadas =
        uniqueNumbers(
          turmasComDisciplinas.map(
            (turma) =>
              turma.disciplinaId
          )
        );

      const validacaoPreReq =
        await validarPreRequisitos(
          alunoId,
          user.instituicaoId,
          disciplinaIdsSelecionadas
        );

      if (!validacaoPreReq.ok) {
        return NextResponse.json(
          {
            error:
              validacaoPreReq.error,
          },
          { status: 400 }
        );
      }
    }

    const cursoIdsEncontrados: number[] = [];
    for (const turma of turmasComDisciplinas) {
      const cursoId = turma.disciplina?.cursoId;
      if (
        typeof cursoId === "number" &&
        Number.isFinite(cursoId) &&
        !cursoIdsEncontrados.includes(cursoId)
      ) {
        cursoIdsEncontrados.push(cursoId);
      }
    }

    const semestresEncontrados: number[] = [];
    for (const turma of turmasComDisciplinas) {
      const semestre = turma.disciplina?.semestre;
      if (
        typeof semestre === "number" &&
        Number.isFinite(semestre) &&
        !semestresEncontrados.includes(semestre)
      ) {
        semestresEncontrados.push(semestre);
      }
    }

    let cursoIdFinal = cursoIdBody;
    let semestreFinal = semestreBody;

    if (!cursoIdFinal) {
      if (cursoIdsEncontrados.length === 1) {
        cursoIdFinal = cursoIdsEncontrados[0];
      } else if (cursoIdsEncontrados.length > 1) {
        return NextResponse.json(
          {
            error:
              "As turmas selecionadas pertencem a cursos diferentes. Informe o curso corretamente.",
          },
          { status: 400 }
        );
      }
    }

    const curso =
      cursoIdFinal !== null
        ? await prisma.curso.findFirst({
          where: {
            id: cursoIdFinal,
            instituicaoId: user.instituicaoId,
            ativo: true, excluidoEm: null,
          },
        })
        : null;

    if (curso?.organizacaoCurricular === "LIVRE") return NextResponse.json({ codigo: "CURSO_LIVRE_FLUXO_PROPRIO", error: "Use a matrícula por período para cursos livres." }, { status: 400 });
    if (cursoIdFinal && !curso) {
      return NextResponse.json(
        { error: "Curso inválido para esta instituição" },
        { status: 400 }
      );
    }

    if (!cursoIdFinal) {
      return NextResponse.json(
        {
          error:
            "Informe o curso para definir o escopo da contratação.",
        },
        { status: 400 }
      );
    }

    const planoEscolhido = selecionarPlanoContratado(curso?.planosPagamento, body.planoPagamentoId, curso?.precoIntegral, curso?.valorMatricula);
    if (planoEscolhido?.precoIntegral && body.precoIntegralCotacao !== chaveCotacaoPrecoIntegral(planoEscolhido.precoIntegral)) {
      return NextResponse.json({ error: "O preço do curso mudou. Atualize a página e confira os novos valores." }, { status: 409 });
    }
    if (planoEscolhido && (curso?.organizacaoCurricular === "LIVRE" || curso?.matriculaDiretaTurma ||
        Boolean(curso?.regrasPrecoDisciplinas) || Boolean(curso?.regrasSelecaoDisciplinas)))
      throw new ErroPlanosPagamento("Este tipo de curso requer integracao financeira especifica antes de oferecer planos personalizados.");
    if (planoEscolhido && (tipoContratacao !== "CURSO_COMPLETO" ||
        body.itensMatricula?.some(item => item.tipoItem && item.tipoItem !== "GRADE_PRINCIPAL")))
      throw new ErroPlanosPagamento("Planos personalizados com disciplinas extras, dependencia ou contratacao parcial exigem homologacao especifica. Use o fluxo tradicional.");

    if (curso?.organizacaoCurricular !== "ANUAL" && semestreFinal === null) {
      if (semestresEncontrados.length === 1) {
        semestreFinal = semestresEncontrados[0];
      } else if (semestresEncontrados.length > 1) {
        return NextResponse.json(
          {
            error:
              "As turmas selecionadas pertencem a semestres diferentes. Informe o semestre corretamente.",
          },
          { status: 400 }
        );
      }
    }

    const etapaMatricula = await resolverEtapaDaMatricula(prisma, user.instituicaoId, cursoIdFinal,
      cursoSemestreId, body.etapaNumero ?? (curso?.organizacaoCurricular === "ANUAL" ? null : semestreFinal));
    cursoSemestreId = etapaMatricula.cursoSemestreId ?? cursoSemestreId;
    semestreFinal = etapaMatricula.etapaNumero;

    const regrasSelecao = normalizarSelecaoDisciplinas(curso?.regrasSelecaoDisciplinas);
    if (regrasSelecao && curso) validarModoSelecao(curso);
    let disciplinasContratadasSnapshot;

    try {
      disciplinasContratadasSnapshot =
        await montarEscopoContratado({
          instituicaoId:
            user.instituicaoId,
          cursoId:
            cursoIdFinal,
          tipoContratacao,
          regrasSelecaoDisciplinas: regrasSelecao,
          disciplinaIdsContratadas,
        });
    } catch (error) {
      if (error instanceof ErroSelecaoDisciplinas) throw error;
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Não foi possível definir as disciplinas contratadas.",
        },
        { status: 400 }
      );
    }

    if (
      disciplinasContratadasSnapshot.length ===
      0
    ) {
      return NextResponse.json(
        {
          error:
            "A grade do curso não possui disciplinas disponíveis para contratação.",
        },
        { status: 400 }
      );
    }
    const regrasPrecoDisciplinas = normalizarRegrasDisciplinas(curso?.regrasPrecoDisciplinas);
    if (regrasPrecoDisciplinas && tipoContratacao !== "PARCIAL") throw new ErroPrecoDisciplinas("SELECIONE_DISCIPLINAS");
    const precoDisciplinas = regrasPrecoDisciplinas ? calcularPrecoDisciplinas(curso?.valorMensalidade, regrasPrecoDisciplinas, disciplinasContratadasSnapshot.map(d => d.disciplinaId)) : null;
    const contratacaoDisciplinas: ContratacaoDisciplinas | null = precoDisciplinas && regrasPrecoDisciplinas ? { versao: 1, cursoId: cursoIdFinal,
      regras: regrasPrecoDisciplinas, ...precoDisciplinas, criadaEm: new Date().toISOString(), criadaPorId: user.id, auditoria: { ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0,100) ?? null, userAgent: request.headers.get("user-agent")?.slice(0,1000) ?? null, impersonacaoId: (user as { impersonacaoId?: number }).impersonacaoId ?? null } } : null;

    const periodoMatricula =
      periodoMatriculaId !== null
        ? await prisma.periodoMatricula.findFirst({
          where: {
            id: periodoMatriculaId,
            instituicaoId: user.instituicaoId,
          },
        })
        : null;

    if (periodoMatriculaId && !periodoMatricula) {
      return NextResponse.json(
        { error: "Período de matrícula inválido para esta instituição" },
        { status: 400 }
      );
    }

    const existe = await prisma.matricula.findFirst({
      where: {
        alunoId,
        cursoId: cursoIdFinal,
        semestre: etapaMatricula.semestre,
        ...(etapaMatricula.organizacaoCurricular === "ANUAL" ? { etapaNumero: etapaMatricula.etapaNumero } : {}),
        instituicaoId: user.instituicaoId,
      },
    });

    if (existe) {
      return NextResponse.json(
        {
          error: "Já existe uma matrícula para este aluno nesse curso/semestre",
        },
        { status: 400 }
      );
    }

    const itensClassificados =
      itensExplicitos
        ? removerItensDuplicadosPorTurma(
          itensExplicitos
        )
        : removerItensDuplicadosPorTurma(
          await classificarItensMatricula({
            instituicaoId:
              user.instituicaoId,

            cursoIdFinal,

            semestreFinal,

            cursoSemestreId,

            turmas:
              turmasComDisciplinas,
          })
        );

    if (precoDisciplinas) {
      const ids = [...new Set(itensClassificados.map(i => i.disciplinaId))].sort((a,b) => a-b);
      if (JSON.stringify(ids) !== JSON.stringify(precoDisciplinas.disciplinaIds)) throw new ErroPrecoDisciplinas("DISCIPLINAS_CONTRATADAS_DIVERGENTES");
    }

    const turmaPrincipalIdFinal =
      turmaPrincipalIdRecebido ??
      itensClassificados[0]?.turmaId ??
      null;

    if (!turmaPrincipalIdFinal) {
      return NextResponse.json(
        {
          error:
            "Selecione a turma principal do aluno.",
        },
        {
          status: 400,
        }
      );
    }

    const turmaPrincipal =
      await prisma.turma.findFirst({
        where: {
          id:
            turmaPrincipalIdFinal,

          instituicaoId:
            user.instituicaoId,

          ativa: true,
          ...(etapaMatricula.organizacaoCurricular === "ANUAL" ? { organizacaoCurricular: "ANUAL" as const, etapaNumero: etapaMatricula.etapaNumero } : {}),

          ...(cursoIdFinal
            ? {
              cursoId:
                cursoIdFinal,
            }
            : {}),
        },

        select: {
          id: true,
          nome: true,
          cursoId: true,
          poloId: true,
        },
      });

    if (!turmaPrincipal) {
      return NextResponse.json(
        {
          error:
            "A turma principal selecionada é inválida, está inativa ou não pertence ao curso.",
        },
        {
          status: 400,
        }
      );
    }

    const turmaIdsDaMatricula =
      uniqueNumbers(
        itensClassificados.map(
          (item) =>
            Number(item.turmaId)
        )
      );

    const turmaIdsParaValidarPolo =
      uniqueNumbers([
        ...turmaIdsDaMatricula,
        turmaPrincipalIdFinal,
      ]);

    const turmasParaDefinirPolo =
      await prisma.turma.findMany({
        where: {
          instituicaoId:
            user.instituicaoId,

          id: {
            in: turmaIdsParaValidarPolo,
          },
        },

        select: {
          id: true,
          poloId: true,
        },
      });

    if (
      turmasParaDefinirPolo.length !==
      turmaIdsParaValidarPolo.length
    ) {
      return NextResponse.json(
        {
          error:
            "Uma ou mais turmas da matrícula não foram encontradas nesta instituição.",
        },
        {
          status: 400,
        }
      );
    }

    const poloIdsDasTurmas =
      uniqueNumbers(
        turmasParaDefinirPolo.map(
          (turma) =>
            turma.poloId
              ? Number(turma.poloId)
              : 0
        )
      );

    if (
      poloIdsDasTurmas.length > 1
    ) {
      return NextResponse.json(
        {
          error:
            "As disciplinas selecionadas pertencem a turmas de polos diferentes. A matrícula deve pertencer a um único polo.",
        },
        {
          status: 400,
        }
      );
    }

    let poloIdFinal: number | null =
      poloIdsDasTurmas[0] ??
      (
        aluno.poloId
          ? Number(aluno.poloId)
          : null
      );

    if (!poloIdFinal) {
      const polosAtivos =
        await prisma.polo.findMany({
          where: {
            instituicaoId:
              user.instituicaoId,

            ativo: true,
          },

          select: {
            id: true,
          },

          take: 2,
        });

      if (
        polosAtivos.length === 1
      ) {
        poloIdFinal =
          polosAtivos[0].id;
      }
    }

    if (!poloIdFinal) {
      const quantidadePolosAtivos = await prisma.polo.count({
        where: { instituicaoId: user.instituicaoId, ativo: true },
      });
      if (quantidadePolosAtivos > 0) {
        return NextResponse.json(
          {
            error:
              "Não foi possível determinar o polo desta matrícula. Vincule o aluno ou a turma a um polo antes de concluir a matrícula.",
          },
          { status: 400 }
        );
      }
    }

    const valorMatricula = planoEscolhido ? (planoEscolhido.precoIntegral?.taxaSeparadaCentavos ?? planoEscolhido.cotacao.antecipacaoCentavos) / 100 : Number(
      body.valorMatricula ??
      body.valorPagoMatricula ??
      curso?.valorMatricula ??
      0
    );

    if (!Number.isFinite(valorMatricula) || valorMatricula < 0) return NextResponse.json({ error: "Valor de matrícula inválido." }, { status: 400 });

    const valorMensalidadeFoiInformado =
      body.valorMensalidade !==
        undefined &&
      body.valorMensalidade !==
        null &&
      String(
        body.valorMensalidade
      ).trim() !== "";

    const quantidadeMensalidadesBruta =
      body.quantidadeMensalidades ??
      body.quantidadeParcelas ?? (precoDisciplinas ? curso?.quantidadeParcelas : undefined);

    const quantidadeMensalidadesFoiInformada =
      quantidadeMensalidadesBruta !==
        undefined &&
      quantidadeMensalidadesBruta !==
        null &&
      String(
        quantidadeMensalidadesBruta
      ).trim() !== "";

    const primeiroVencimentoBruto =
      body.dataPrimeiroVencimento ??
      body.primeiroVencimento;

    const primeiroVencimentoFoiInformado =
      primeiroVencimentoBruto !==
        undefined &&
      primeiroVencimentoBruto !==
        null &&
      String(
        primeiroVencimentoBruto
      ).trim() !== "";

    const valorMensalidade = planoEscolhido ? Number(planoEscolhido.plano.valorParcela) : precoDisciplinas ? precoDisciplinas.total :
      valorMensalidadeFoiInformado
        ? Number(
            body.valorMensalidade
          )
        : null;

    const quantidadeParcelas =
      planoEscolhido ? planoEscolhido.plano.quantidadeParcelas :
      quantidadeMensalidadesFoiInformada
        ? Number(
            quantidadeMensalidadesBruta
          )
        : null;

    const dataPrimeiroVencimento =
      primeiroVencimentoFoiInformado
        ? toDateOrNull(
            primeiroVencimentoBruto
          )
        : null;

    if (precoDisciplinas && valorMensalidadeFoiInformado && Number(body.valorMensalidade) !== precoDisciplinas.total) throw new ErroPrecoDisciplinas("PRECO_DISCIPLINAS_ALTERADO", 409);
    if (precoDisciplinas && precoDisciplinas.total > 0 && (quantidadeParcelas == null || !Number.isInteger(quantidadeParcelas) || quantidadeParcelas < 1 || quantidadeParcelas > 120)) throw new ErroPrecoDisciplinas("QUANTIDADE_MENSALIDADES_NECESSARIA");
    if (precoDisciplinas && precoDisciplinas.total > 0 && !dataPrimeiroVencimento) throw new ErroPrecoDisciplinas("PRIMEIRO_VENCIMENTO_NECESSARIO");

    const bolsaPercentualBruta =
      body.bolsaPercentual;

    const bolsaPercentual =
      bolsaPercentualBruta ===
        undefined ||
      bolsaPercentualBruta ===
        null ||
      String(
        bolsaPercentualBruta
      ).trim() === ""
        ? 0
        : Number(
            bolsaPercentualBruta
          );

    if (
      !Number.isFinite(
        bolsaPercentual
      ) ||
      bolsaPercentual < 0 ||
      bolsaPercentual > 100
    ) {
      return NextResponse.json(
        {
          error:
            "O percentual da bolsa deve estar entre 0 e 100.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      valorMensalidadeFoiInformado &&
      (
        valorMensalidade === null ||
        !Number.isFinite(
          valorMensalidade
        ) ||
        (valorMensalidade < 0 || (valorMensalidade === 0 && !precoDisciplinas && Number(curso?.descontoMensalidadePercentual) !== 100 && bolsaPercentual < 100))
      )
    ) {
      return NextResponse.json(
        {
          error:
            "O valor da mensalidade deve ser maior que zero.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      quantidadeMensalidadesFoiInformada &&
      (
        quantidadeParcelas === null ||
        !Number.isInteger(
          quantidadeParcelas
        ) ||
        quantidadeParcelas <= 0
      )
    ) {
      return NextResponse.json(
        {
          error:
            "A quantidade de mensalidades deve ser um numero inteiro maior que zero.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      primeiroVencimentoFoiInformado &&
      !dataPrimeiroVencimento
    ) {
      return NextResponse.json(
        {
          error:
            "O primeiro vencimento informado e invalido.",
        },
        {
          status: 400,
        }
      );
    }

    if (planoEscolhido) {
      if (!dataPrimeiroVencimento) throw new ErroPlanosPagamento("Informe o primeiro vencimento do plano personalizado.");
      validarValoresRecebidosDoPlano(planoEscolhido, {
        valorMatricula: body.valorMatricula,
        valorMensalidade: body.valorMensalidade,
        quantidadeParcelas: body.quantidadeMensalidades ?? body.quantidadeParcelas,
        bolsaPercentual,
        valorInformadoNoAto: body.valorPagoMatricula,
      });
    }
    const snapshotPlano = planoEscolhido
      ? congelarPlanoContratado(planoEscolhido, cursoIdFinal!, dataPrimeiroVencimento!) : null;

    const valorMensalidadeComBolsa =
      valorMensalidade !== null
        ? calcularMensalidadeComBolsa(
            valorMensalidade,
            bolsaPercentual
          )
        : null;

    const statusRecebido = String(body.status || "ATIVA").trim().toUpperCase();

    const statusInicialMatricula =
      statusRecebido === "A_INICIAR" ? "A_INICIAR" : "ATIVA";

    const statusInicialItens =
      statusInicialMatricula === "A_INICIAR" ? "A_CURSAR" : "EM_CURSO";

    const periodoLetivoFinal =
      String(body.periodoLetivo || "").trim() ||
      periodoMatricula?.periodoLetivo ||
      (semestreFinal !== null ? `${semestreFinal}` : null);

    const modalidadeFinal =
      String(
        body.modalidade || ""
      ).trim() || null;

    const matricula =
      await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "Curso" WHERE "id"=${cursoIdFinal} AND "instituicaoId"=${user.instituicaoId} FOR SHARE`;
          // Uma turma sem grade nunca pode ser criada como ItemMatricula da rota antiga.
          // A verificacao usa a versao bloqueada do curso dentro da transacao.
          const cursoRotaLegada = await tx.curso.findFirst({
            where: { id: cursoIdFinal!, instituicaoId: user.instituicaoId },
            select: { matriculaDiretaTurma: true, planosPagamento: true, precoIntegral: true, valorMatricula: true, regrasPrecoDisciplinas: true },
          });
          if (planoEscolhido) {
            const atual = selecionarPlanoContratado(cursoRotaLegada?.planosPagamento, body.planoPagamentoId, cursoRotaLegada?.precoIntegral, cursoRotaLegada?.valorMatricula);
            if (JSON.stringify(atual?.plano) !== JSON.stringify(planoEscolhido.plano) ||
                JSON.stringify(atual?.precoIntegral) !== JSON.stringify(planoEscolhido.precoIntegral) ||
                (atual?.precoIntegral && cursoRotaLegada?.regrasPrecoDisciplinas))
              throw new ErroPlanosPagamento("Plano alterado durante a matricula. Atualize a pagina e escolha novamente.");
          }
          exigirCursoComGradeNaRotaLegada(cursoRotaLegada);
          await validarCursoAtivoParaMatricula(tx, user.instituicaoId, cursoIdFinal!);
          const regrasAtuais = await carregarRegrasSelecao(tx, user.instituicaoId, cursoIdFinal!);
          if (JSON.stringify(regrasAtuais) !== JSON.stringify(regrasSelecao)) throw new ErroSelecaoDisciplinas("SELECAO_ALTERADA", undefined, 409);
          await conferirSelecaoContratada(tx, { instituicaoId: user.instituicaoId, cursoId: cursoIdFinal!, regras: regrasSelecao, disciplinaIds: disciplinasContratadasSnapshot.map(d => d.disciplinaId), itens: itensClassificados });
          await validarRequisitosCursos(tx, user.instituicaoId, { alunoId,
            cursoIds: cursoIdFinal ? [cursoIdFinal] : [], periodoLetivo: periodoLetivoFinal,
            inicio: inicioCurso.data,
          });
          if (precoDisciplinas) {
            const atual = await tx.curso.findFirst({ where: { id: cursoIdFinal!, instituicaoId: user.instituicaoId }, select: { valorMensalidade: true, regrasPrecoDisciplinas: true } });
            if (!atual || atual.valorMensalidade !== curso?.valorMensalidade || JSON.stringify(normalizarRegrasDisciplinas(atual.regrasPrecoDisciplinas)) !== JSON.stringify(regrasPrecoDisciplinas)) throw new ErroPrecoDisciplinas("PRECO_DISCIPLINAS_ALTERADO", 409);
          }
          if (etapaMatricula.organizacaoCurricular === "ANUAL")
            await validarItensAnuaisDaMatricula(tx, user.instituicaoId, cursoIdFinal!, cursoSemestreId, itensClassificados);
          await validarAgendaMatricula(tx, { instituicaoId: user.instituicaoId, alunoId, itens: itensClassificados, inicio: inicioCurso.data, regrasSelecaoDisciplinas: regrasSelecao, exigirHorarios: regrasSelecao ? !regrasSelecao.horariosPendentesPermitidos : Boolean(precoDisciplinas) });

          // Verifica vagas da turma e de ofertas avulsas que compartilham
          // a mesma atividade PEVI. Bloqueio e contagem no mesmo commit.
          await verificarVagasMatricula(tx, {
            instituicaoId: user.instituicaoId,
            alunoId,
            itens: itensClassificados,
          });

          const agoraConversao =
            new Date();

          if (!aluno.poloId) {
            await tx.aluno.updateMany({
              where: {
                id: alunoId,
                instituicaoId:
                  user.instituicaoId,
                poloId: null,
              },

              data: {
                poloId:
                  poloIdFinal,
              },
            });
          }

          const moedaContratada = await resolverMoedaMatriculaConvencional(tx, user.instituicaoId, cursoIdFinal!, poloIdFinal);
          const matriculaCriada =
            await tx.matricula.create({
              data: {
                moeda: moedaContratada,
                ...(!body.realizadaPeloAluno ? await condicoesPontualidadeMatricula(tx, user.instituicaoId) : {}),
                ...(snapshotPlano ? { planoPagamentoContratado: snapshotPlano as unknown as Prisma.InputJsonValue } : {}),
                ...(snapshotPlano?.precoIncluiPontualidade ? { descontoPontualidade: Prisma.DbNull } : {}),
                dataInicioCurso: inicioCurso.data,
                ...(contratacaoDisciplinas ? { contratacaoDisciplinas: contratacaoDisciplinas as unknown as Prisma.InputJsonValue } : {}),
                alunoId,

                turmaPrincipalId:
                  turmaPrincipalIdFinal,

                leadOrigemId:
                  leadId ?? null,

                cursoId:
                  cursoIdFinal,

                cursoSemestreId,
                organizacaoCurricular: etapaMatricula.organizacaoCurricular,
                etapaNumero: etapaMatricula.etapaNumero,
                periodoMatriculaId,

                periodoLetivo:
                  periodoLetivoFinal ||
                  null,

                modalidade:
                  modalidadeFinal,

                realizadaPeloAluno:
                  Boolean(
                    body.realizadaPeloAluno
                  ),

                confirmadaEm:
                  agoraConversao,

                alunoMenorNoMomentoMatricula:
                  alunoMenorNoMomentoMatricula,

                idadeNoMomentoMatricula:
                  idadeNoMomentoMatricula,

                responsavelIncompletoNoMomentoMatricula:
                  responsavelIncompletoNoMomentoMatricula,

                confirmacaoMenorEm:
                  responsavelIncompletoNoMomentoMatricula
                    ? agoraConversao
                    : null,

                confirmacaoMenorPorUserId:
                  responsavelIncompletoNoMomentoMatricula
                    ? usuarioConfirmador?.id ??
                    user.id
                    : null,

                confirmacaoMenorPorFuncionarioId:
                  responsavelIncompletoNoMomentoMatricula
                    ? usuarioConfirmador
                      ?.funcionario
                      ?.id ?? null
                    : null,

                confirmacaoMenorPorNomeSnapshot:
                  responsavelIncompletoNoMomentoMatricula
                    ? nomeConfirmador
                    : null,

                textoConfirmacaoMenor:
                  textoConfirmacaoMenor,

                semestre: etapaMatricula.semestre,

                instituicaoId:
                  user.instituicaoId,

                poloId:
                  poloIdFinal,

                status:
                  statusInicialMatricula as any,

                valorMatricula:
                  Number.isFinite(
                    valorMatricula
                  )
                    ? valorMatricula
                    : null,

                regrasSelecaoDisciplinas: regrasSelecao ? regrasSelecao as unknown as Prisma.InputJsonValue : Prisma.DbNull,
                valorMensalidade:
                  valorMensalidade,

                bolsaPercentual,

                quantidadeMensalidades:
                  quantidadeParcelas,

                primeiroVencimento:
                  dataPrimeiroVencimento,


                tipoContratacao:
                  tipoContratacao,

                vendedorResponsavelId:
                  vendedorResponsavel?.id ??
                  null,

                vendedorResponsavelNomeSnapshot:
                  vendedorResponsavel?.nome ??
                  null,

                origemComercial:
                  leadId
                    ? "CRM_LEADS"
                    : null,

                atendidoComercialEm:
                  leadId
                    ? agoraConversao
                    : null,

                observacaoComercial:
                  leadId
                    ? `Matrícula originada da conversão do lead #${leadId}.`
                    : null,

                participantesComerciais:
                  vendedorResponsavel
                    ? {
                      create: {
                        instituicaoId:
                          user.instituicaoId,

                        funcionarioId:
                          vendedorResponsavel.id,

                        criadoPorId:
                          user.id,

                        papel:
                          PapelParticipanteComercial.RESPONSAVEL,

                        percentualParticipacao:
                          100,

                        funcionarioNomeSnapshot:
                          vendedorResponsavel.nome,

                        funcionarioCargoSnapshot:
                          vendedorResponsavel.cargo,

                        funcionarioDepartamentoSnapshot:
                          vendedorResponsavel
                            .departamento?.nome ??
                          null,
                      },
                    }
                    : undefined,
                disciplinasContratadas: {
                  create:
                    disciplinasContratadasSnapshot.map(
                      (item) => ({
                        instituicaoId:
                          user.instituicaoId,
                        disciplinaId:
                          item.disciplinaId,
                        cursoSemestreIdSnapshot:
                          item.cursoSemestreIdSnapshot,
                        semestreNumeroSnapshot:
                          item.semestreNumeroSnapshot,
                        semestreTituloSnapshot:
                          item.semestreTituloSnapshot,
                        disciplinaNomeSnapshot:
                          item.disciplinaNomeSnapshot,
                        cargaHorariaSnapshot:
                          item.cargaHorariaSnapshot,
                        ordemSnapshot:
                          item.ordemSnapshot,
                      })
                    ),
                },

  itens: {
                  create:
                    itensClassificados.map(
                      (item) => ({
                        turmaId:
                          item.turmaId,

                        disciplinaId:
                          item.disciplinaId,

                        tipoItem:
                          item.tipoItem as any,

                        instituicaoId:
                          user.instituicaoId,

                        status:
                          statusInicialItens as any,
                      })
                    ),
                },
              },

              include:
                includeMatriculaAdmin,
            });

          /*
           * Lançamento da taxa de matrícula.
           *
           * Importante:
           * o valor informado no ato NÃO é baixado
           * automaticamente. O recebimento somente
           * ocorrerá pelo Caixa.
           */
          if (valorMatricula > 0) {
            await tx.lancamentoFinanceiro.create({
              data: {
                moeda: moedaContratada,
                tipo: "MATRICULA",

                descricao:
                  snapshotPlano && !snapshotPlano.precoIntegral ? `Antecipação do plano (abatida da primeira parcela) - ${curso?.nome || "Curso"}` :
                  `Taxa de matrícula - ${curso?.nome || "Curso"
                  }`,

                valorOriginal:
                  valorMatricula,

                valorFinal:
                  valorMatricula,

                valorPago: 0,

                pagoEm: null,

                status: "PENDENTE",

                observacao:
                  formaPagamentoMatricula
                    ? `Forma de pagamento informada na matrícula: ${formaPagamentoMatricula}. Não representa pagamento realizado. A baixa ocorrerá somente após recebimento no Caixa.`
                    : "Gerado no ato da matrícula. A baixa ocorrerá somente após recebimento no Caixa.",

                alunoId,

                matriculaId:
                  matriculaCriada.id,

                instituicaoId:
                  user.instituicaoId,

                poloId:
                  poloIdFinal,
              },
            });
          }

          /*
           * Geração das mensalidades.
           */
          if (
            bolsaPercentual < 100 &&
            valorMensalidade !== null &&
            valorMensalidade > 0 &&
            quantidadeParcelas !== null &&
            quantidadeParcelas > 0 &&
            dataPrimeiroVencimento
          ) {
            for (
              let indice = 0;
              indice < quantidadeParcelas;
              indice += 1
            ) {
              const vencimento =
                addMonths(
                  dataPrimeiroVencimento,
                  indice
                );

              await tx.lancamentoFinanceiro.create({
                data: {
                  moeda: moedaContratada,
                  tipo:
                    "MENSALIDADE",

                  descricao:
                    `Mensalidade ${indice + 1
                    }/${quantidadeParcelas} - ${curso?.nome ?? "Curso"
                    }`,

                  valorOriginal:
                    snapshotPlano ? snapshotPlano.parcelasCentavos[indice] / 100 : valorMensalidade,

                  valorFinal:
                    snapshotPlano ? snapshotPlano.parcelasExigiveisCentavos[indice] / 100 :
                    (valorMensalidadeComBolsa ?? valorMensalidade),

                  valorPago: 0,

                  vencimento,

                  status:
                    "PENDENTE",

                  observacao:
                    snapshotPlano?.precoIntegral ? "Valor da parcela definido na contratação do curso completo." :
                    snapshotPlano ? `Plano personalizado ${snapshotPlano.nome}. Parcela conforme cronograma contratado; antecipação lançada à parte e abatida somente da primeira parcela. Sem baixa automática.` : "Gerado automaticamente na matrícula",

                  alunoId,

                  matriculaId:
                    matriculaCriada.id,

                  instituicaoId:
                    user.instituicaoId,

                  poloId:
                    poloIdFinal,
                },
              });
            }
          }

          const contratoAutomatico =
            await criarContratoPendenteMatricula({
              db: tx,
              matriculaId:
                matriculaCriada.id,
              instituicaoId:
                user.instituicaoId,
            });

          /*
           * Mantemos o DocumentoAluno por compatibilidade
           * com as telas/documentos existentes.
           * O conteudo e o mesmo snapshot do Contrato.
           */
          await tx.documentoAluno.create({
            data: {
              titulo:
                `Contrato de matr?cula - ${aluno.nome ?? "Aluno"}`,
              tipo:
                "CONTRATO" as any,
              conteudo:
                contratoAutomatico.conteudo,
              alunoId,
              instituicaoId:
                user.instituicaoId,
              matriculaId:
                matriculaCriada.id,
            },
          });

          /*
           * Conversão do lead em matrícula.
           */
          if (
            leadId &&
            leadParaConversao
          ) {
            const usuarioAuditoria =
              await tx.user.findFirst({
                where: {
                  id: user.id,

                  instituicaoId:
                    user.instituicaoId,
                },

                select: {
                  nome: true,
                },
              });

            const leadAtualizado =
              await tx.lead.updateMany({
                where: {
                  id: leadId,

                  instituicaoGestoraId:
                    user.instituicaoId,
                },

                data: {
                  status:
                    "FECHADO",

                  proximoContatoEm:
                    null,

                  ultimoContatoEm:
                    agoraConversao,

                  atualizadoPorId:
                    user.id,
                },
              });

            if (
              leadAtualizado.count !==
              1
            ) {
              throw new Error(
                "Não foi possível fechar o lead da conversão."
              );
            }

            await tx.leadInteracao.create({
              data: {
                leadId,

                instituicaoGestoraId:
                  user.instituicaoId,

                criadoPorId:
                  user.id,

                tipo:
                  "CONVERSAO",

                descricao:
                  `Lead convertido em aluno e matrícula com sucesso. Aluno: ${aluno.nome ?? "Aluno"
                  }. Matrícula ID: ${matriculaCriada.id
                  }. Curso: ${curso?.nome ?? "não informado"
                  }.`,

                usuarioNomeSnapshot:
                  usuarioAuditoria?.nome ??
                  "Usuário autenticado",
              },
            });
          }

          return matriculaCriada;
        },
        {
          maxWait: 5000,
          timeout: 20000,
        }
            );

    /*
     * O contrato ja foi persistido dentro da transacao.
     * O envio de e-mail ocorre somente depois do commit.
     * Falha de SMTP nao desfaz matricula, financeiro ou contrato.
     */
    try {
      const contratoParaEnvio =
        await prisma.contrato.findFirst({
          where: {
            matriculaId:
              matricula.id,
            instituicaoId:
              user.instituicaoId,
            status:
              "PENDENTE",
          },
          select: {
            id: true,
          },
          orderBy: {
            id:
              "desc",
          },
        });

      if (contratoParaEnvio) {
        await enviarContratoParaAssinatura({
          contratoId:
            contratoParaEnvio.id,
          instituicaoId:
            user.instituicaoId,
        });
      }
    } catch (erroEnvioContrato) {
      console.error(
        "Matr?cula criada, mas n?o foi poss?vel enviar o contrato para assinatura:",
        erroEnvioContrato
      );
    }


/*
 * Se esta matrícula nasceu da
 * conversão de um lead comercial,
 * emitimos o evento somente depois
 * que toda a transação foi concluída.
 *
 * Neste ponto já estão persistidos:
 * - a matrícula;
 * - o vínculo leadOrigemId;
 * - o fechamento do lead;
 * - a interação de CONVERSAO.
 *
 * Uma falha externa nunca poderá
 * desfazer a matrícula.
 */
if (
  leadId &&
  leadParaConversao
) {
  await enfileirarEventoSaidaCaptacaoSeguro({
    instituicaoId:
      user.instituicaoId,

    tipoEvento:
      EVENTOS_SAIDA_CAPTACAO.LEAD_CONVERTIDO,

    chaveEvento:
      `matricula:${matricula.id}:lead:${leadId}`,

    payload: {
      lead: {
        id:
          leadParaConversao.id,

        nome:
          leadParaConversao.nome,

        statusAnterior:
          leadParaConversao.status,

        statusNovo:
          "FECHADO",

        responsavelFuncionarioId:
          leadParaConversao.responsavelFuncionarioId,
      },

      matricula: {
        id:
          matricula.id,

        alunoId:
          matricula.alunoId,

        cursoId:
          matricula.cursoId,

        poloId:
          matricula.poloId,

        status:
          matricula.status,

        confirmadaEm:
          matricula.confirmadaEm,

        leadOrigemId:
          matricula.leadOrigemId,
      },

      conversao: {
        origem:
          "CRM_LEADS",

        usuarioId:
          user.id,
      },
    },
  });
}

return NextResponse.json({
      message: "Matrícula criada com sucesso",
      matricula,
      financeiro: {
        valorMatricula,
        valorPagoMatricula,
        valorMensalidade,
        quantidadeParcelas,
      },
    });
  } catch (error: any) {
    if (error instanceof ErroMoedaContratacao) return NextResponse.json({codigo:error.codigo,error:error.message},{status:409});
    if (error instanceof ErroContratoMatricula) {
      return NextResponse.json({ codigo: error.codigo, error: error.message }, { status: error.status });
    }
    const erroSelecao = await respostaErroSelecao(error);
    if (erroSelecao) return erroSelecao;
    if (error instanceof ErroPrecoDisciplinas) return NextResponse.json({ codigo: error.codigo, error: error.codigo }, { status: error.status });
    if (error instanceof ErroPlanosPagamento) return NextResponse.json({ codigo: "PLANO_PAGAMENTO_INVALIDO", error: error.message }, { status: 409 });
    const erroAcademico = respostaErroAcademico(error);
    if (erroAcademico) return erroAcademico;
    if (
      error instanceof
      Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const alvo =
        Array.isArray(
          error.meta?.target
        )
          ? error.meta.target.join(
            ","
          )
          : String(
            error.meta?.target ||
            ""
          );

      if (
        alvo.includes(
          "leadOrigemId"
        )
      ) {
        return NextResponse.json(
          {
            codigo:
              "LEAD_JA_CONVERTIDO",

            error:
              "Este lead já foi convertido em outra matrícula.",
          },
          {
            status: 409,
          }
        );
      }
    }

    if (error instanceof ErroModalidades) {
      const t = await getTranslations("EnrollmentCombos");
      return NextResponse.json({ error: t(`errors.${error.codigo}`), codigo: error.codigo, detalhes: error.detalhes }, { status: error.status });
    }
    console.error("ERRO COMPLETO AO CRIAR MATRÍCULA:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao criar matrícula" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = (await request.json()) as MatriculaBody;

    const acao = String(
      body.acao || ""
    )
      .trim()
      .toUpperCase();

    if (acao === "RESTAURAR_QUARENTENA") {
      const idRestaurar = Number(body.id);

      if (!idRestaurar) {
        return NextResponse.json(
          { error: "ID inválido" },
          { status: 400 }
        );
      }

      const matriculaQuarentena =
        await prisma.matricula.findFirst({
          where: {
            id: idRestaurar,
            instituicaoId:
              user.instituicaoId,
            excluidaEm: {
              not: null,
            },
          },
          select: {
            id: true,
            status: true,
            canceladaEm: true,
            contratacaoModalidades: true,
          },
        });

      if (!matriculaQuarentena) {
        return NextResponse.json(
          {
            error:
              "Matrícula não encontrada na quarentena",
          },
          { status: 404 }
        );
      }

      const restaurar = (db: Prisma.TransactionClient) => db.matricula.update({
        where: { id: idRestaurar },
        data: { excluidaEm: null, excluidaPorId: null, motivoExclusao: null },
        include: includeMatriculaAdmin,
      });
      const ocupaOptativas = !matriculaQuarentena.canceladaEm &&
        vinculoOptativaOcupante.matricula.status.in.some(status => status === matriculaQuarentena.status) &&
        possuiOptativasContratadas(matriculaQuarentena.contratacaoModalidades);
      const restaurada = ocupaOptativas ? await prisma.$transaction(async tx => {
        await verificarVagasOptativasParaRetorno(tx, user.instituicaoId, idRestaurar);
        return restaurar(tx);
      }, { isolationLevel: "Serializable" }) : await restaurar(prisma);

      return NextResponse.json(restaurada);
    }


    if (
      body.acao ===
      "CANCELAR_MATRICULA"
    ) {
      const id = Number(body.id);
      return NextResponse.json(
        {
          error: "CANCELAMENTO_REQUER_PROCESSO",
          codigo: "CANCELAMENTO_REQUER_PROCESSO",
          rota:
            Number.isInteger(id) && id > 0
              ? `/admin/matriculas/${id}/cancelamento`
              : "/admin/matriculas",
        },
        { status: 409 }
      );
    }

    const id = Number(body.id);
    const status = String(body.status || "").trim();
    /*
     * TRANCADA nao e mais uma simples
     * troca de status.
     *
     * O trancamento deve passar pelo
     * processo estruturado para preservar
     * historico academico, protocolo,
     * responsaveis, datas e auditoria.
     */
    if (id > 0 && status === "TRANCADA") {
      return NextResponse.json(
        {
          error: "TRANCAMENTO_REQUER_PROCESSO",
          codigo: "TRANCAMENTO_REQUER_PROCESSO",
          rota:
            `/api/admin/matriculas/${id}/trancamento`,
        },
        {
          status: 409,
        }
      );
    }


    const statusPermitidos = [
      "A_INICIAR",
      "ATIVA",
      "SUSPENSA",
      "CONCLUIDA",
      "AGUARDANDO",
      "TRANSFERIDA",
      "INTERCAMBIO",
    ];

    if (!id || !statusPermitidos.includes(status)) {
      return NextResponse.json(
        { error: "ID ou status inválido" },
        { status: 400 }
      );
    }

    const matricula = await prisma.matricula.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
        excluidaEm: null,
      },
    });

    if (!matricula) {
      return NextResponse.json(
        { error: "Matrícula não encontrada" },
        { status: 404 }
      );
    }


    if (
      matricula.status === "CANCELADA"
    ) {
      return NextResponse.json(
        {
          error:
            "MATRICULA_CANCELADA_REQUER_REATIVACAO",
        },
        { status: 409 }
      );
    }

    let statusItens: string | null = null;

    if (status === "A_INICIAR") statusItens = "A_CURSAR";
    if (status === "AGUARDANDO") statusItens = "A_CURSAR";
    if (status === "ATIVA") statusItens = "EM_CURSO";
    /*
     * CANCELADA encerra a matricula sem apagar
     * o estado academico dos ItemMatricula.
     *
     * CONCLUIDO permanece CONCLUIDO.
     * EM_CURSO permanece EM_CURSO.
     * A_CURSAR permanece A_CURSAR.
     */
    if (status === "CONCLUIDA") statusItens = "CONCLUIDO";

    const atualizarStatus = async (db: Prisma.TransactionClient) => {
      if (statusItens) {
        await db.itemMatricula.updateMany({
          where: { matriculaId: id, instituicaoId: user.instituicaoId },
          data: { status: statusItens as any },
        });
      }
      return db.matricula.update({
        where: { id },
        data: { status: status as any },
        include: includeMatricula,
      });
    };
    const voltaAOcupar = !matricula.canceladaEm &&
      vinculoOptativaOcupante.matricula.status.in.some(s => s === status) &&
      possuiOptativasContratadas(matricula.contratacaoModalidades);
    const atualizada = voltaAOcupar ? await prisma.$transaction(async tx => {
      await verificarVagasOptativasParaRetorno(tx, user.instituicaoId, id);
      return atualizarStatus(tx);
    }, { isolationLevel: "Serializable" }) : await atualizarStatus(prisma);

    return NextResponse.json(atualizada);
  } catch (error) {
    if (error instanceof ErroModalidades && mensagensOptativas[error.codigo])
      return NextResponse.json({ error: mensagensOptativas[error.codigo], codigo: error.codigo }, { status: error.status });
    if ((error as { code?: string })?.code === "P2034")
      return NextResponse.json({ error: "As vagas mudaram durante a atualização. Tente novamente." }, { status: 409 });
    console.error(error);
    return NextResponse.json(
      { error: "Erro ao atualizar status da matrícula" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getUserFromToken();

    if (
      !user ||
      (
        user.role !== "ADMIN" &&
        user.role !== "SUPER_ADMIN"
      )
    ) {
      return NextResponse.json(
        { error: "Sem permissão" },
        { status: 403 }
      );
    }

    const body =
      (await request.json()) as MatriculaBody;

    const id = Number(body.id);

    const motivoExclusao = String(
      body.motivoExclusao || ""
    ).trim();

    if (!id) {
      return NextResponse.json(
        { error: "ID inválido" },
        { status: 400 }
      );
    }

    if (motivoExclusao.length < 3) {
      return NextResponse.json(
        {
          error:
            "Informe o motivo para enviar a matrícula à quarentena.",
        },
        { status: 400 }
      );
    }

    const agora =
      new Date();

    /*
     * Operacao atomica:
     * matricula CANCELADA representa historico
     * academico legitimo e nao pode ser enviada
     * para quarentena.
     */
    const resultado =
      await prisma.matricula.updateMany({
        where: {
          id,
          instituicaoId:
            user.instituicaoId,
          excluidaEm:
            null,
          status: {
            not:
              "CANCELADA",
          },
        },
        data: {
          excluidaEm:
            agora,
          excluidaPorId:
            user.id,
          motivoExclusao,
        },
      });

    if (
      resultado.count === 0
    ) {
      const existente =
        await prisma.matricula.findFirst({
          where: {
            id,
            instituicaoId:
              user.instituicaoId,
          },
          select: {
            id: true,
            status: true,
            excluidaEm: true,
          },
        });

      if (
        !existente ||
        existente.excluidaEm
      ) {
        return NextResponse.json(
          {
            error:
              "Matr?cula n?o encontrada ou j? est? na quarentena.",
          },
          {
            status: 404,
          }
        );
      }

      if (
        existente.status ===
        "CANCELADA"
      ) {
        return NextResponse.json(
          {
            error:
              "MATRICULA_CANCELADA_NAO_PODE_IR_QUARENTENA",
          },
          {
            status: 409,
          }
        );
      }

      return NextResponse.json(
        {
          error:
            "MATRICULA_NAO_PODE_IR_QUARENTENA",
        },
        {
          status: 409,
        }
      );
    }

    const atualizada =
      await prisma.matricula.findFirst({
        where: {
          id,
          instituicaoId:
            user.instituicaoId,
          excluidaEm: {
            not: null,
          },
        },
        select: {
          id: true,
          status: true,
          excluidaEm: true,
          excluidaPorId: true,
          motivoExclusao: true,
        },
      });

    if (!atualizada) {
      return NextResponse.json(
        {
          error:
            "MATRICULA_NAO_ENCONTRADA_APOS_QUARENTENA",
        },
        {
          status: 500,
        }
      );
    }

    return NextResponse.json({
      ok: true,
      quarentena: true,
      matricula: atualizada,
    });

  } catch (error) {
    console.error(
      "Erro ao enviar matrícula para quarentena:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Erro ao enviar matrícula para quarentena",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getUserFromToken();

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = (await request.json()) as MatriculaBody;
    const livreExistente = await prisma.matricula.findFirst({ where: { id: Number(body.id), instituicaoId: user.instituicaoId, organizacaoCurricular: "LIVRE" }, select: { id: true } });
    const livreDestino = body.cursoId ? await prisma.curso.findFirst({ where: { id: Number(body.cursoId), instituicaoId: user.instituicaoId, organizacaoCurricular: "LIVRE" }, select: { id: true } }) : null;
    if (livreExistente || livreDestino) return NextResponse.json({ codigo: "CURSO_LIVRE_FLUXO_PROPRIO", error: "Use a matrícula por período para cursos livres." }, { status: 400 });

    const inicioCurso = validarDataInicioCurso(body.dataInicioCurso);
    if (!inicioCurso.valida) {
      return NextResponse.json({ error: "DATA_INICIO_CURSO_INVALIDA" }, { status: 400 });
    }


    const vendedorFoiInformado =
      Object.prototype.hasOwnProperty.call(
        body,
        "vendedorResponsavelId"
      );

    const vendedorResponsavelValor =
      body.vendedorResponsavelId;

    const vendedorResponsavelId =
      vendedorFoiInformado
        ? toPositiveNumberOrNull(
          vendedorResponsavelValor
        )
        : null;

    if (
      vendedorFoiInformado &&
      vendedorResponsavelValor !== null &&
      vendedorResponsavelValor !== undefined &&
      vendedorResponsavelValor !== "" &&
      !vendedorResponsavelId
    ) {
      return NextResponse.json(
        {
          error:
            "O vendedor responsável informado é inválido.",
        },
        { status: 400 }
      );
    }

    let vendedorResponsavel:
      | VendedorElegivel
      | null = null;

    if (vendedorFoiInformado) {
      if (
        !temPermissao(
          user,
          "comercial.matriculas.vincular_vendedor"
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Você não possui permissão para vincular um vendedor à matrícula.",
          },
          { status: 403 }
        );
      }

      if (vendedorResponsavelId) {
        vendedorResponsavel =
          await buscarVendedorElegivel(
            user.instituicaoId,
            vendedorResponsavelId
          );

        if (!vendedorResponsavel) {
          return NextResponse.json(
            {
              error:
                "O vendedor não está ativo, não pertence à instituição ou não possui o cargo ativo de Vendedor.",
            },
            { status: 400 }
          );
        }
      }
    }

    const id = Number(body.id);
    const alunoId = toPositiveNumberOrNull(body.alunoId);
    const cursoId = toPositiveNumberOrNull(body.cursoId);
    let cursoSemestreId = toPositiveNumberOrNull(body.cursoEtapaId ?? body.cursoSemestreId);
    const periodoMatriculaId = toPositiveNumberOrNull(body.periodoMatriculaId);
    const semestre = toPositiveNumberOrNull(body.etapaNumero ?? body.semestre);

    const tipoContratacaoFoiInformado =
      campoFoiInformado(
        body as Record<string, unknown>,
        "tipoContratacao"
      ) ||
      campoFoiInformado(
        body as Record<string, unknown>,
        "disciplinaIdsContratadas"
      );

    const tipoContratacaoEdicao =
      body.tipoContratacao ===
        "CURSO_COMPLETO" ||
      body.tipoContratacao ===
        "PARCIAL"
        ? body.tipoContratacao
        : null;

    const disciplinaIdsContratadasEdicao =
      Array.isArray(
        body.disciplinaIdsContratadas
      )
        ? Array.from(
            new Set(
              body.disciplinaIdsContratadas
                .map((id) => Number(id))
                .filter(
                  (id) =>
                    Number.isInteger(id) &&
                    id > 0
                )
            )
          )
        : [];

    if (
      tipoContratacaoFoiInformado &&
      !tipoContratacaoEdicao
    ) {
      return NextResponse.json(
        {
          error:
            "Informe se a contratação é do curso completo ou parcial.",
        },
        { status: 400 }
      );
    }

    const turmaPrincipalFoiInformada =
      campoFoiInformado(
        body as Record<
          string,
          unknown
        >,
        "turmaPrincipalId"
      );

    const turmaPrincipalIdRecebido =
      turmaPrincipalFoiInformada
        ? toPositiveNumberOrNull(
          body.turmaPrincipalId
        )
        : null;

    if (
      turmaPrincipalFoiInformada &&
      !turmaPrincipalIdRecebido
    ) {
      return NextResponse.json(
        {
          error:
            "Selecione uma turma principal válida para o aluno.",
        },
        {
          status: 400,
        }
      );
    }

    const turmaIdsRaw = Array.isArray(body.turmaIds)
      ? body.turmaIds
      : body.turmaId
        ? [body.turmaId]
        : [];

    const turmaIds = uniqueNumbers(
      turmaIdsRaw
        .map((turmaId) => Number(turmaId))
        .filter((turmaId) => Number.isFinite(turmaId) && turmaId > 0)
    );

    const disciplinaIdsBody = uniqueNumbers(
      Array.isArray(body.disciplinaIds)
        ? body.disciplinaIds.map((disciplinaId) => Number(disciplinaId))
        : []
    );

    const itensMatriculaBody =
      Array.isArray(
        body.itensMatricula
      )
        ? body.itensMatricula
        : null;

    const usaItensExplicitos =
      itensMatriculaBody !== null;

    const deveSincronizarItens =
      usaItensExplicitos ||
      Array.isArray(body.turmaIds) ||
      body.turmaId !== undefined;

    const valorPagoMatriculaFoiInformado =
      campoFoiInformado(
        body as Record<string, unknown>,
        "valorPagoMatricula"
      );

    const valorMensalidadeCampoFoiInformado =
      campoFoiInformado(
        body as Record<string, unknown>,
        "valorMensalidade"
      );

    const quantidadeMensalidadesCampoFoiInformada =
      campoFoiInformado(
        body as Record<string, unknown>,
        "quantidadeMensalidades"
      ) ||
      campoFoiInformado(
        body as Record<string, unknown>,
        "quantidadeParcelas"
      );

    const primeiroVencimentoCampoFoiInformado =
      campoFoiInformado(
        body as Record<string, unknown>,
        "primeiroVencimento"
      ) ||
      campoFoiInformado(
        body as Record<string, unknown>,
        "dataPrimeiroVencimento"
      );

    const bolsaPercentualCampoFoiInformado =
      campoFoiInformado(
        body as Record<string, unknown>,
        "bolsaPercentual"
      );

    const valorMensalidadeFoiInformadoNaEdicao =
      valorMensalidadeCampoFoiInformado &&
      body.valorMensalidade !== null &&
      body.valorMensalidade !== undefined &&
      String(
        body.valorMensalidade
      ).trim() !== "";

    const quantidadeMensalidadesBrutaEdicao =
      body.quantidadeMensalidades ??
      body.quantidadeParcelas;

    const quantidadeMensalidadesFoiInformadaNaEdicao =
      quantidadeMensalidadesCampoFoiInformada &&
      quantidadeMensalidadesBrutaEdicao !==
        null &&
      quantidadeMensalidadesBrutaEdicao !==
        undefined &&
      String(
        quantidadeMensalidadesBrutaEdicao
      ).trim() !== "";

    const primeiroVencimentoBrutoEdicao =
      body.primeiroVencimento ??
      body.dataPrimeiroVencimento;

    const primeiroVencimentoFoiInformadoNaEdicao =
      primeiroVencimentoCampoFoiInformado &&
      primeiroVencimentoBrutoEdicao !==
        null &&
      primeiroVencimentoBrutoEdicao !==
        undefined &&
      String(
        primeiroVencimentoBrutoEdicao
      ).trim() !== "";

    const dadosMensalidadeForamInformados =
      valorMensalidadeCampoFoiInformado ||
      quantidadeMensalidadesCampoFoiInformada ||
      primeiroVencimentoCampoFoiInformado ||
      bolsaPercentualCampoFoiInformado;

    const valorPagoMatriculaRecebido =
      toPositiveNumberOrNull(
        body.valorPagoMatricula
      );

    const valorMensalidadeRecebido = body.valorMensalidade == null || String(body.valorMensalidade).trim() === "" ? null : Number(body.valorMensalidade);

    const quantidadeMensalidadesRecebida =
      toPositiveNumberOrNull(
        body.quantidadeMensalidades ??
        body.quantidadeParcelas
      );

    const primeiroVencimentoRecebido =
      toDateOrNull(
        body.primeiroVencimento
      ) ??
      toDateOrNull(
        body.dataPrimeiroVencimento
      );

    const bolsaPercentualBrutaEdicao =
      body.bolsaPercentual;

    const bolsaPercentualRecebida =
      bolsaPercentualBrutaEdicao ===
        undefined ||
      bolsaPercentualBrutaEdicao ===
        null ||
      String(
        bolsaPercentualBrutaEdicao
      ).trim() === ""
        ? 0
        : Number(
            bolsaPercentualBrutaEdicao
          );

    if (
      bolsaPercentualCampoFoiInformado &&
      (
        !Number.isFinite(
          bolsaPercentualRecebida
        ) ||
        bolsaPercentualRecebida < 0 ||
        bolsaPercentualRecebida > 100
      )
    ) {
      return NextResponse.json(
        {
          error:
            "O percentual da bolsa deve estar entre 0 e 100.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      valorMensalidadeFoiInformadoNaEdicao &&
      (valorMensalidadeRecebido == null || !Number.isFinite(valorMensalidadeRecebido) || valorMensalidadeRecebido < 0)
    ) {
      return NextResponse.json(
        {
          error:
            "O valor da mensalidade deve ser maior que zero.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      quantidadeMensalidadesFoiInformadaNaEdicao &&
      (
        !quantidadeMensalidadesRecebida ||
        !Number.isInteger(
          quantidadeMensalidadesRecebida
        )
      )
    ) {
      return NextResponse.json(
        {
          error:
            "A quantidade de mensalidades deve ser um numero inteiro maior que zero.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      primeiroVencimentoFoiInformadoNaEdicao &&
      !primeiroVencimentoRecebido
    ) {
      return NextResponse.json(
        {
          error:
            "O primeiro vencimento informado e invalido.",
        },
        {
          status: 400,
        }
      );
    }

    const nomeSocial =
      body.nomeSocial !== undefined ? String(body.nomeSocial || "") : undefined;
    const genero =
      body.genero !== undefined ? String(body.genero || "") : undefined;

    if (!id) {
      return NextResponse.json(
        { error: "ID da matrícula é obrigatório" },
        { status: 400 }
      );
    }

    const matriculaExistente = await prisma.matricula.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
      },
      include: {
        aluno: true,
      },
    });

    if (!matriculaExistente) {
      return NextResponse.json(
        { error: "Matrícula não encontrada" },
        { status: 404 }
      );
    }

    if (matriculaExistente.planoPagamentoContratado) {
      // Nao reconstruir cronograma historico com os campos financeiros legados.
      const atualNumero = (campo: string, existente: unknown) => {
        const recebido = (body as unknown as Record<string, unknown>)[campo];
        return recebido === undefined || recebido === null || recebido === "" ||
          (Number.isFinite(Number(recebido)) && Math.round(Number(recebido) * 100) === Math.round(Number(existente ?? 0) * 100));
      };
      const primeiroRecebido = body.primeiroVencimento ?? body.dataPrimeiroVencimento;
      const primeiroAtual = matriculaExistente.primeiroVencimento?.toISOString().slice(0, 10) ?? null;
      const dataIgual = primeiroRecebido === undefined || primeiroRecebido === null || primeiroRecebido === "" ||
        (typeof primeiroRecebido === "string" && /^\d{4}-\d{2}-\d{2}$/.test(primeiroRecebido) && primeiroRecebido === primeiroAtual);
      const atualParcelas = body.quantidadeMensalidades ?? body.quantidadeParcelas;
      const parcelasIguais = atualParcelas === undefined || atualParcelas === null || atualParcelas === "" ||
        Number(atualParcelas) === matriculaExistente.quantidadeMensalidades;
      const cursoIgual = body.cursoId === undefined || body.cursoId === null ||
        Number(body.cursoId) === matriculaExistente.cursoId;
      if (!atualNumero("valorPagoMatricula", matriculaExistente.valorMatricula) ||
          !atualNumero("valorMatricula", matriculaExistente.valorMatricula) ||
          !atualNumero("valorMensalidade", matriculaExistente.valorMensalidade) ||
          !atualNumero("bolsaPercentual", matriculaExistente.bolsaPercentual) ||
          !parcelasIguais || !dataIgual || !cursoIgual || body.planoPagamentoId !== undefined)
        return NextResponse.json({ codigo: "PLANO_COM_HISTORICO", error: "Este plano possui cronograma contratado. Alterações financeiras exigem uma revisão auditada específica; valores e parcelas não foram alterados." }, { status: 409 });
    }

    if (matriculaExistente.contratacaoModalidades) {
      const t = await getTranslations("EnrollmentCombos");
      return NextResponse.json({ error: t("comboEditHelp"), codigo: "CONTRATACAO_MODALIDADES" }, { status: 409 });
    }

    const valorPagoMatriculaFinal =
      valorPagoMatriculaFoiInformado
        ? valorPagoMatriculaRecebido
        : Number(
            matriculaExistente
              .valorMatricula ||
            0
          ) || null;

    let valorMensalidadeFinal =
      valorMensalidadeCampoFoiInformado
        ? valorMensalidadeRecebido
        : matriculaExistente.valorMensalidade == null ? null : Number(matriculaExistente.valorMensalidade);

    const quantidadeMensalidadesFinal =
      quantidadeMensalidadesCampoFoiInformada
        ? quantidadeMensalidadesRecebida
        : Number(
            matriculaExistente
              .quantidadeMensalidades ||
            0
          ) || null;

    const primeiroVencimentoFinal =
      primeiroVencimentoCampoFoiInformado
        ? primeiroVencimentoRecebido
        : matriculaExistente
            .primeiroVencimento;

    const bolsaPercentualFinal =
      bolsaPercentualCampoFoiInformado
        ? bolsaPercentualRecebida
        : Number(
            matriculaExistente
              .bolsaPercentual ||
            0
          );

    const normalizarDataFinanceira = (
      valor:
        | Date
        | string
        | null
        | undefined
    ) => {
      if (!valor) {
        return null;
      }

      const data =
        valor instanceof Date
          ? valor
          : new Date(valor);

      if (
        Number.isNaN(
          data.getTime()
        )
      ) {
        return null;
      }

      return data
        .toISOString()
        .slice(0, 10);
    };

    let dadosMensalidadeMudaram =
      dadosMensalidadeForamInformados &&
      (
        Number(
          matriculaExistente
            .valorMensalidade || 0
        ) !==
          Number(
            valorMensalidadeFinal || 0
          ) ||

        Number(
          matriculaExistente
            .quantidadeMensalidades || 0
        ) !==
          Number(
            quantidadeMensalidadesFinal || 0
          ) ||

        Number(
          matriculaExistente
            .bolsaPercentual || 0
        ) !==
          Number(
            bolsaPercentualFinal || 0
          ) ||

        normalizarDataFinanceira(
          matriculaExistente
            .primeiroVencimento
        ) !==
          normalizarDataFinanceira(
            primeiroVencimentoFinal
          )
      );

    if (vendedorFoiInformado) {
      const vendedorAtualId =
        matriculaExistente.vendedorResponsavelId ??
        null;

      const novoVendedorId =
        vendedorResponsavel?.id ?? null;

      const tentandoAlterarOuRemover =
        vendedorAtualId !== null &&
        novoVendedorId !== vendedorAtualId;

      if (tentandoAlterarOuRemover) {
        return NextResponse.json(
          {
            error:
              "Esta matrícula já possui um vendedor responsável. A alteração ou remoção deverá ser feita pela rotina auditada, com motivo obrigatório.",
          },
          { status: 409 }
        );
      }
    }

    const regrasSelecaoAnterior = normalizarSelecaoDisciplinas(matriculaExistente.regrasSelecaoDisciplinas);
    const precoDisciplinasAnterior = lerContratacaoDisciplinas(matriculaExistente.contratacaoDisciplinas);
    let contratacaoDisciplinasEditada: ContratacaoDisciplinas | null = null;
    const alunoIdFinal = alunoId ?? matriculaExistente.alunoId;
    const cursoIdFinal = cursoId ?? matriculaExistente.cursoId ?? null;
    const semestreFinal = semestre ?? etapaDaOferta(matriculaExistente);

    const etapaMatricula = cursoIdFinal ? await resolverEtapaDaMatricula(prisma, user.instituicaoId, cursoIdFinal,
      cursoSemestreId ?? matriculaExistente.cursoSemestreId, semestreFinal) : null;
    if ((matriculaExistente.organizacaoCurricular === "ANUAL" || etapaMatricula?.organizacaoCurricular === "ANUAL") &&
      (cursoIdFinal !== matriculaExistente.cursoId ||
      (etapaDaOferta(matriculaExistente) != null && etapaMatricula?.etapaNumero !== etapaDaOferta(matriculaExistente)))) {
      return NextResponse.json({ codigo: "ETAPA_COM_HISTORICO", error: "Use a transferência ou rematrícula para mudar o curso ou a etapa." }, { status: 409 });
    }
    cursoSemestreId = etapaMatricula?.cursoSemestreId ?? cursoSemestreId;

    if (!regrasSelecaoAnterior && cursoIdFinal && cursoIdFinal !== matriculaExistente.cursoId && (await prisma.curso.findFirst({ where: { id: cursoIdFinal, instituicaoId: user.instituicaoId }, select: { regrasSelecaoDisciplinas: true } }))?.regrasSelecaoDisciplinas) throw new ErroSelecaoDisciplinas("SELECAO_CURSO_HISTORICO", undefined, 409);
    if (regrasSelecaoAnterior && cursoIdFinal !== matriculaExistente.cursoId) throw new ErroSelecaoDisciplinas("SELECAO_CURSO_HISTORICO", undefined, 409);
    if (precoDisciplinasAnterior && cursoIdFinal !== precoDisciplinasAnterior.cursoId) throw new ErroPrecoDisciplinas("CURSO_DISCIPLINAS_COM_HISTORICO", 409);
    const turmaPrincipalIdFinal =
      turmaPrincipalFoiInformada
        ? turmaPrincipalIdRecebido
        : matriculaExistente
          .turmaPrincipalId ??
        null;

    if (alunoId) {
      const alunoExiste = await prisma.aluno.findFirst({
        where: {
          id: alunoId,
          instituicaoId: user.instituicaoId,
        },
        select: { id: true },
      });

      if (!alunoExiste) {
        return NextResponse.json(
          { error: "Aluno inválido para esta instituição" },
          { status: 400 }
        );
      }
    }

    let cursoNomeFinal =
      "Curso não informado";

    if (cursoIdFinal) {
      const cursoExiste =
        await prisma.curso.findFirst({
          where: {
            id: cursoIdFinal,
            instituicaoId:
              user.instituicaoId,
          },

          select: {
            id: true,
            nome: true,
          },
        });

      if (!cursoExiste) {
        return NextResponse.json(
          {
            error:
              "Curso inválido para esta instituição",
          },
          {
            status: 400,
          }
        );
      }

      if (turmaPrincipalIdFinal) {
        const turmaPrincipal =
          await prisma.turma.findFirst({
            where: {
              id:
                turmaPrincipalIdFinal,

              instituicaoId:
                user.instituicaoId,

              ativa: true,

              ...(cursoIdFinal
                ? {
                  cursoId:
                    cursoIdFinal,
                }
                : {}),
            },

            select: {
              id: true,
            },
          });

        if (!turmaPrincipal) {
          return NextResponse.json(
            {
              error:
                "A turma principal selecionada é inválida, está inativa ou não pertence ao curso.",
            },
            {
              status: 400,
            }
          );
        }
      }

      cursoNomeFinal =
        cursoExiste.nome;
    }

    let disciplinasContratadasSnapshotEdicao:
      | Awaited<
          ReturnType<
            typeof montarEscopoContratado
          >
        >
      | null = null;

    if (tipoContratacaoFoiInformado) {
      if (!cursoIdFinal) {
        return NextResponse.json(
          {
            error:
              "Informe o curso para definir o escopo da contratação.",
          },
          { status: 400 }
        );
      }

      try {
        disciplinasContratadasSnapshotEdicao =
          await montarEscopoContratado({
            instituicaoId:
              user.instituicaoId,

            cursoId:
              cursoIdFinal,

            regrasSelecaoDisciplinas: regrasSelecaoAnterior,
            tipoContratacao:
              tipoContratacaoEdicao!,

            disciplinaIdsContratadas:
              disciplinaIdsContratadasEdicao,
          });
      } catch (error) {
        if (error instanceof ErroSelecaoDisciplinas) throw error;
        return NextResponse.json(
          {
            error:
              error instanceof Error
                ? error.message
                : "Não foi possível definir as disciplinas contratadas.",
          },
          { status: 400 }
        );
      }

      if (
        disciplinasContratadasSnapshotEdicao
          .length === 0
      ) {
        return NextResponse.json(
          {
            error:
              "A contratação precisa possuir ao menos uma disciplina.",
          },
          { status: 400 }
        );
      }
    }

    let itensClassificados:
      ItemMatriculaNormalizado[] = [];

    if (
      usaItensExplicitos &&
      itensMatriculaBody
    ) {
      const resultado =
        await validarItensMatriculaExplicitos({
          itens:
            itensMatriculaBody,

          instituicaoId:
            user.instituicaoId,

          alunoId:
            alunoIdFinal,

          matriculaIdIgnorada:
            id,
        });

      itensClassificados =
        resultado.itens;
    } else if (
      Array.isArray(body.turmaIds) ||
      body.turmaId !== undefined
    ) {
      const {
        turmas,
        turmasComDisciplinas,
      } =
        await buscarTurmasComDisciplinas({
          turmaIds,

          instituicaoId:
            user.instituicaoId,

          disciplinaIdsBody,
        });

      if (
        turmas.length !==
        turmaIds.length
      ) {
        return NextResponse.json(
          {
            error:
              "Uma ou mais turmas são inválidas para esta instituição.",
          },
          { status: 400 }
        );
      }

      if (
        turmasComDisciplinas.length ===
        0
      ) {
        return NextResponse.json(
          {
            error:
              "Nenhuma disciplina válida foi encontrada para as turmas selecionadas.",
          },
          { status: 400 }
        );
      }

      const disciplinaIdsSelecionadas =
        uniqueNumbers(
          turmasComDisciplinas.map(
            (turma) =>
              turma.disciplinaId
          )
        );

      const validacaoPreReq =
        await validarPreRequisitos(
          alunoIdFinal,
          user.instituicaoId,
          disciplinaIdsSelecionadas
        );

      if (!validacaoPreReq.ok) {
        return NextResponse.json(
          {
            error:
              validacaoPreReq.error,
          },
          { status: 400 }
        );
      }

      itensClassificados =
        removerItensDuplicadosPorTurma(
          await classificarItensMatricula({
            instituicaoId:
              user.instituicaoId,

            cursoIdFinal,

            semestreFinal,

            cursoSemestreId:
              cursoSemestreId ??
              matriculaExistente
                .cursoSemestreId ??
              null,

            turmas:
              turmasComDisciplinas as TurmaComDisciplina[],
          })
        );
    }

    if (precoDisciplinasAnterior) {
      const ids = disciplinasContratadasSnapshotEdicao?.map(d => d.disciplinaId) ?? precoDisciplinasAnterior.disciplinaIds;
      const preco = calcularPrecoDisciplinas(precoDisciplinasAnterior.valorUnitario, precoDisciplinasAnterior.regras, ids);
      if (deveSincronizarItens && JSON.stringify([...new Set(itensClassificados.map(i => i.disciplinaId))].sort((a,b) => a-b)) !== JSON.stringify(preco.disciplinaIds)) throw new ErroPrecoDisciplinas("DISCIPLINAS_CONTRATADAS_DIVERGENTES");
      if (valorMensalidadeFoiInformadoNaEdicao && valorMensalidadeRecebido !== preco.total) throw new ErroPrecoDisciplinas("PRECO_DISCIPLINAS_ALTERADO", 409);
      dadosMensalidadeMudaram ||= valorMensalidadeFinal !== preco.total;
      valorMensalidadeFinal = preco.total;
      contratacaoDisciplinasEditada = { ...precoDisciplinasAnterior, ...preco,
        revisoes: JSON.stringify(preco.disciplinaIds) === JSON.stringify(precoDisciplinasAnterior.disciplinaIds) ? precoDisciplinasAnterior.revisoes ?? [] : [...(precoDisciplinasAnterior.revisoes ?? []), { antes: { disciplinaIds: precoDisciplinasAnterior.disciplinaIds, total: precoDisciplinasAnterior.total }, depois: { disciplinaIds: preco.disciplinaIds, total: preco.total }, usuarioId: user.id, em: new Date().toISOString(), ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0,100) ?? null, userAgent: request.headers.get("user-agent")?.slice(0,1000) ?? null, impersonacaoId: (user as { impersonacaoId?: number }).impersonacaoId ?? null }] };
    }

    await prisma.$transaction(
      async (tx) => {
        if (cursoIdFinal) {
          // Protecao de curso destino em edicoes legadas. A trava FOR SHARE
          // impede alterar o modo do curso entre verificacao e gravacao.
          await tx.$queryRaw`SELECT "id" FROM "Curso" WHERE "id"=${cursoIdFinal} AND "instituicaoId"=${user.instituicaoId} FOR SHARE`;
          const cursoRotaLegada = await tx.curso.findFirst({
            where: { id: cursoIdFinal, instituicaoId: user.instituicaoId },
            select: { matriculaDiretaTurma: true },
          });
          exigirCursoComGradeNaRotaLegada(cursoRotaLegada);
        }
        if (regrasSelecaoAnterior) {
          await tx.$queryRaw`SELECT "id" FROM "Matricula" WHERE "id"=${id} AND "instituicaoId"=${user.instituicaoId} FOR UPDATE`;
          const atualSelecao = await tx.matricula.findFirst({ where: { id, instituicaoId: user.instituicaoId }, select: { regrasSelecaoDisciplinas: true } });
          if (JSON.stringify(atualSelecao?.regrasSelecaoDisciplinas) !== JSON.stringify(matriculaExistente.regrasSelecaoDisciplinas)) throw new ErroSelecaoDisciplinas("SELECAO_ALTERADA", undefined, 409);
          const itensSelecao = deveSincronizarItens ? itensClassificados : await tx.itemMatricula.findMany({ where: { instituicaoId: user.instituicaoId, matriculaId: id, status: { in: ["A_CURSAR", "EM_CURSO"] } }, select: { disciplinaId: true } });
          const disciplinasSelecao = disciplinasContratadasSnapshotEdicao || await tx.matriculaDisciplinaContratada.findMany({ where: { instituicaoId: user.instituicaoId, matriculaId: id }, select: { disciplinaId: true } });
          await conferirSelecaoContratada(tx, { instituicaoId: user.instituicaoId, cursoId: cursoIdFinal!, regras: regrasSelecaoAnterior, disciplinaIds: disciplinasSelecao.map(d => d.disciplinaId), itens: itensSelecao });
        }
        if (cursoIdFinal !== matriculaExistente.cursoId || alunoIdFinal !== matriculaExistente.alunoId) {
          await tx.$queryRaw`SELECT "id" FROM "Curso" WHERE "id"=${cursoIdFinal} AND "instituicaoId"=${user.instituicaoId} FOR SHARE`;
          await validarCursoAtivoParaMatricula(tx, user.instituicaoId, cursoIdFinal!);
          await validarRequisitosCursos(tx, user.instituicaoId, { alunoId: alunoIdFinal,
            cursoIds: cursoIdFinal ? [cursoIdFinal] : [], matriculaId: id,
            periodoLetivo: String(body.periodoLetivo || "").trim() || matriculaExistente.periodoLetivo,
            inicio: inicioCurso.data ?? matriculaExistente.dataInicioCurso,
          });
        }
        if (precoDisciplinasAnterior) {
          await tx.$queryRaw`SELECT "id" FROM "Matricula" WHERE "id" = ${id} AND "instituicaoId" = ${user.instituicaoId} FOR UPDATE`;
          const atual = await tx.matricula.findFirst({ where: { id, instituicaoId: user.instituicaoId }, select: { contratacaoDisciplinas: true } });
          if (JSON.stringify(atual?.contratacaoDisciplinas) !== JSON.stringify(matriculaExistente.contratacaoDisciplinas)) throw new ErroPrecoDisciplinas("PRECO_DISCIPLINAS_ALTERADO", 409);
        }

        if (etapaMatricula?.organizacaoCurricular === "ANUAL" && itensClassificados)
          await validarItensAnuaisDaMatricula(tx, user.instituicaoId, cursoIdFinal!, cursoSemestreId, itensClassificados, id);

        if (deveSincronizarItens || alunoIdFinal !== matriculaExistente.alunoId || body.dataInicioCurso !== undefined) {
          const agendaItens = deveSincronizarItens ? itensClassificados : await tx.itemMatricula.findMany({
            where: { matriculaId: id, instituicaoId: user.instituicaoId, status: { in: ["A_CURSAR", "EM_CURSO"] } },
            select: { turmaId: true, disciplinaId: true },
          });
          await validarAgendaMatricula(tx, { instituicaoId: user.instituicaoId, alunoId: alunoIdFinal,
            itens: agendaItens, matriculaId: id, inicio: inicioCurso.data === undefined ? matriculaExistente.dataInicioCurso : inicioCurso.data, regrasSelecaoDisciplinas: regrasSelecaoAnterior, exigirHorarios: regrasSelecaoAnterior ? !regrasSelecaoAnterior.horariosPendentesPermitidos : Boolean(precoDisciplinasAnterior) });
        }
        // Ao alterar turma/disciplinas/aluno, revalidar a capacidade
        // compartilhada. A propria matricula em edicao nao ocupa duas vezes.
        if (deveSincronizarItens || alunoIdFinal !== matriculaExistente.alunoId) {
          const itensParaVagas = deveSincronizarItens ? itensClassificados :
            await tx.itemMatricula.findMany({
              where: { matriculaId: id, instituicaoId: user.instituicaoId,
                status: { in: ["A_CURSAR", "EM_CURSO"] } },
              select: { turmaId: true, disciplinaId: true },
            });
          await verificarVagasMatricula(tx, {
            instituicaoId: user.instituicaoId,
            alunoId: alunoIdFinal,
            itens: itensParaVagas,
            matriculaIdIgnorada: id,
          });
        }
        const escopoAuditoria = { id, instituicaoId: user.instituicaoId };
        await tx.$queryRaw`SELECT "id" FROM "Matricula" WHERE "id" = ${id} AND "instituicaoId" = ${user.instituicaoId} FOR UPDATE`;
        const { updatedAt, ...dadosAnteriores } = await tx.matricula.findUniqueOrThrow({
          where: escopoAuditoria,
          select: { ...dadosEdicaoMatricula, updatedAt: true },
        });
        if (updatedAt.getTime() !== matriculaExistente.updatedAt.getTime()) {
          throw new Error("MATRICULA_ALTERADA_DURANTE_EDICAO");
        }
        await tx.matricula.update({
          where: {
            id,
          },

          data: {
            alunoId: alunoIdFinal,
            cursoId: cursoIdFinal,
            dataInicioCurso: inicioCurso.data,

            tipoContratacao:
              tipoContratacaoFoiInformado &&
              tipoContratacaoEdicao
                ? tipoContratacaoEdicao
                : undefined,

            turmaPrincipalId:
              turmaPrincipalFoiInformada
                ? turmaPrincipalIdFinal
                : undefined,

            cursoSemestreId:
              cursoSemestreId ??
              matriculaExistente
                .cursoSemestreId ??
              null,

            periodoMatriculaId:
              periodoMatriculaId ??
              matriculaExistente
                .periodoMatriculaId ??
              null,

            periodoLetivo:
              String(
                body.periodoLetivo || ""
              ).trim() ||
              matriculaExistente.periodoLetivo ||
              null,

            modalidade:
              String(
                body.modalidade || ""
              ).trim() ||
              matriculaExistente.modalidade ||
              null,

            ...(contratacaoDisciplinasEditada ? { contratacaoDisciplinas: contratacaoDisciplinasEditada as unknown as Prisma.InputJsonValue } : {}),
            semestre: etapaMatricula ? etapaMatricula.semestre : matriculaExistente.semestre,
            etapaNumero: etapaMatricula?.etapaNumero,
            organizacaoCurricular: etapaMatricula?.organizacaoCurricular,
            valorMatricula:
              valorPagoMatriculaFinal,

            valorMensalidade:
              valorMensalidadeFinal,

            bolsaPercentual:
              valorMensalidadeFinal === 0 ? 100 : bolsaPercentualFinal,

            quantidadeMensalidades:
              quantidadeMensalidadesFinal,

            primeiroVencimento:
              primeiroVencimentoFinal,

            vendedorResponsavelId:
              vendedorFoiInformado
                ? vendedorResponsavel?.id ??
                null
                : undefined,

            vendedorResponsavelNomeSnapshot:
              vendedorFoiInformado
                ? vendedorResponsavel?.nome ??
                null
                : undefined,
          },
        });

        if (
          tipoContratacaoFoiInformado &&
          disciplinasContratadasSnapshotEdicao
        ) {
          await tx
            .matriculaDisciplinaContratada
            .deleteMany({
              where: {
                matriculaId: id,
                instituicaoId:
                  user.instituicaoId,
              },
            });

          await tx
            .matriculaDisciplinaContratada
            .createMany({
              data:
                disciplinasContratadasSnapshotEdicao.map(
                  (item) => ({
                    instituicaoId:
                      user.instituicaoId,

                    matriculaId:
                      id,

                    disciplinaId:
                      item.disciplinaId,

                    cursoSemestreIdSnapshot:
                      item.cursoSemestreIdSnapshot,

                    semestreNumeroSnapshot:
                      item.semestreNumeroSnapshot,

                    semestreTituloSnapshot:
                      item.semestreTituloSnapshot,

                    disciplinaNomeSnapshot:
                      item.disciplinaNomeSnapshot,

                    cargaHorariaSnapshot:
                      item.cargaHorariaSnapshot,

                    ordemSnapshot:
                      item.ordemSnapshot,
                  })
                ),
            });
        }

        if (
          vendedorFoiInformado &&
          vendedorResponsavel
        ) {
          await tx
            .matriculaParticipanteComercial
            .upsert({
              where: {
                matriculaId_funcionarioId: {
                  matriculaId: id,
                  funcionarioId:
                    vendedorResponsavel.id,
                },
              },

              update: {
                papel:
                  PapelParticipanteComercial.RESPONSAVEL,

                percentualParticipacao: 100,

                funcionarioNomeSnapshot:
                  vendedorResponsavel.nome,

                funcionarioCargoSnapshot:
                  vendedorResponsavel.cargo,

                funcionarioDepartamentoSnapshot:
                  vendedorResponsavel
                    .departamento?.nome ?? null,
              },

              create: {
                instituicaoId:
                  user.instituicaoId,

                matriculaId: id,

                funcionarioId:
                  vendedorResponsavel.id,

                criadoPorId:
                  user.id,

                papel:
                  PapelParticipanteComercial.RESPONSAVEL,

                percentualParticipacao: 100,

                funcionarioNomeSnapshot:
                  vendedorResponsavel.nome,

                funcionarioCargoSnapshot:
                  vendedorResponsavel.cargo,

                funcionarioDepartamentoSnapshot:
                  vendedorResponsavel
                    .departamento?.nome ?? null,
              },
            });
        }

        if (
          dadosMensalidadeMudaram &&
          valorMensalidadeFinal !== null &&
          quantidadeMensalidadesFinal &&
          primeiroVencimentoFinal
        ) {
          await sincronizarMensalidadesDaMatricula({
            tx,

            instituicaoId:
              user.instituicaoId,

            matriculaId: id,
            alunoId: alunoIdFinal,
            cursoNome:
              cursoNomeFinal,

            valorMensalidade:
              valorMensalidadeFinal,

            bolsaPercentual:
              bolsaPercentualFinal,

            quantidadeMensalidades:
              quantidadeMensalidadesFinal,

            primeiroVencimento:
              primeiroVencimentoFinal,
          });
        }
        if (deveSincronizarItens) {
          const statusNovos:
            "A_CURSAR" | "EM_CURSO" =
            matriculaExistente.status ===
              "A_INICIAR"
              ? "A_CURSAR"
              : "EM_CURSO";

          await sincronizarItensMatricula({
            tx,
            matriculaId: id,

            instituicaoId:
              user.instituicaoId,

            itens:
              itensClassificados,

            statusNovos,
          });
        }

        const dadosAtualizados = await tx.matricula.findUniqueOrThrow({
          where: escopoAuditoria, select: dadosEdicaoMatricula,
        });
        await registrarEdicaoMatricula(tx, { matriculaId: id, instituicaoId: user.instituicaoId },
          user, "EDICAO", diferencasEdicao(dadosAnteriores, dadosAtualizados));
      },
      {
        maxWait: 5000,
        timeout: 60000,
      }
    );

    await prisma.$transaction(
      async (txContrato) => {
        await txContrato.contrato.updateMany({
          where: {
            matriculaId: id,
            instituicaoId:
              user.instituicaoId,
            status:
              "PENDENTE" as any,
          },
          data: {
            status:
              "CANCELADO",
          },
        });

        await criarContratoPendenteMatricula({
          db:
            txContrato,
          matriculaId:
            id,
          instituicaoId:
            user.instituicaoId,
        });
      }
    );

    if (nomeSocial !== undefined || genero !== undefined) {
      await prisma.aluno.updateMany({
        where: {
          id: alunoIdFinal,
          instituicaoId: user.instituicaoId,
        },
        data: {
          nomeSocial:
            nomeSocial !== undefined ? nomeSocial || null : undefined,
          genero: genero !== undefined ? genero || null : undefined,
        },
      });
    }

    const retorno = await prisma.matricula.findFirst({
      where: {
        id,
        instituicaoId: user.instituicaoId,
      },
      include: includeMatriculaAdmin,
    });

    let cancelamentosBancarios: { confirmados: number; pendentes: number } | null = null;
    if (dadosMensalidadeMudaram) {
      try { cancelamentosBancarios = await processarCancelamentosBancarios(user.instituicaoId, id); }
      catch { cancelamentosBancarios = { confirmados: 0, pendentes: 1 }; }
    }
    return NextResponse.json({ ...retorno, cancelamentosBancarios });
  } catch (error: any) {
    const erroSelecao = await respostaErroSelecao(error);
    if (erroSelecao) return erroSelecao;
    if (error instanceof ErroPrecoDisciplinas) return NextResponse.json({ codigo: error.codigo, error: error.codigo }, { status: error.status });
    if (error instanceof ErroPlanosPagamento) return NextResponse.json({ codigo: "PLANO_PAGAMENTO_INVALIDO", error: error.message }, { status: 409 });
    const erroAcademico = respostaErroAcademico(error);
    if (erroAcademico) return erroAcademico;
    if (error instanceof ErroModalidades) {
      const t = await getTranslations("EnrollmentCombos");
      return NextResponse.json({ error: t(`errors.${error.codigo}`), codigo: error.codigo, detalhes: error.detalhes }, { status: error.status });
    }
    if (error?.message === "MATRICULA_ALTERADA_DURANTE_EDICAO") {
      return NextResponse.json({ error: "A matrícula mudou durante a edição. Recarregue os dados antes de salvar." }, { status: 409 });
    }
    console.error("ERRO AO ATUALIZAR MATRÍCULA:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao atualizar matrícula" },
      { status: 500 }
    );
  }
}
