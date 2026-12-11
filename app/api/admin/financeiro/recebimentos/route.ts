import { decimalBRL, encargoBRL, moedaBaixaManual, totaisBaixaBRL, ErroMoedaCronograma } from "@/lib/financeiro/moeda-encargos";
import { cotarDescontoPontualidade, diaFinanceiro, lerDescontoPontualidade } from "@/lib/financeiro/desconto-pontualidade";
import { calcularSaldoParcela, centavos } from "@/lib/financeiro/divergencias";
import { NextRequest, NextResponse } from "next/server";
import { conferirParcelaAcordo, papelFinanceiroAcordo } from "@/lib/financeiro/renegociacao-recebimentos";
import { matriculaCancelada } from "@/lib/financeiro/matricula-cancelada";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { podeUsarFinanceiroCompleto } from "@/lib/permissoesPlano";
import { GatilhoComissaoRH } from "@prisma/client";
import { processarComissaoAutomatica } from "@/lib/comercial/processar-comissao";

function calcularValorFinal(
  valorOriginal: number,
  descontoValor?: number | null,
  jurosValor?: number | null,
  multaValor?: number | null
) {
  return Number(
    (
      Number(valorOriginal || 0) -
      Number(descontoValor || 0) +
      Number(jurosValor || 0) +
      Number(multaValor || 0)
    ).toFixed(2)
  );
}

function normalizarNumero(valor: unknown) {
  if (valor === "" || valor === null || valor === undefined) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

async function buscarConfiguracaoFinanceira(instituicaoId: number) {
  const config = await prisma.configuracaoFinanceiraInstituicao.findUnique({
    where: {
      instituicaoId,
    },
  });

  return {
    jurosPadrao: Number(config?.jurosPadrao || 0),
    multaPadrao: Number(config?.multaPadrao || 0),
    descontoPadrao: Number(config?.descontoPadrao || 0),
    diasTolerancia: Number(config?.diasTolerancia || 0),
    bloquearAlunoInadimplente: Boolean(config?.bloquearAlunoInadimplente),
    permitirPagamentoParcial:
      config?.permitirPagamentoParcial !== undefined
        ? Boolean(config.permitirPagamentoParcial)
        : true,
  };
}

async function atualizarAtrasosEInadimplencia(instituicaoId: number) {
  const config = await buscarConfiguracaoFinanceira(instituicaoId);

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const dataLimite = new Date(hoje);
  dataLimite.setDate(dataLimite.getDate() - config.diasTolerancia);

  await prisma.lancamentoFinanceiro.updateMany({
  where: {
    instituicaoId,
    renegociacaoVinculo: { is: null },

    status: {
      in: ["PENDENTE", "PARCIAL"] as any,
    },

    vencimento: {
      lt: dataLimite,
    },

    /*
     * A cobrança de uma matrícula feita online é controlada
     * pelo Asaas e pelos webhooks, não pela rotina manual.
     */
    OR: [
      {
        matriculaId: null,
      },
      {
        matricula: {
          is: {
            realizadaPeloAluno: false,
            status: { not: "CANCELADA" },
            canceladaEm: null,
          },
        },
      },
    ],
  },

  data: {
    status: "ATRASADO",
  },
});

  if (config.bloquearAlunoInadimplente) {
    const lancamentosAtrasados = await prisma.lancamentoFinanceiro.findMany({
  where: {
    instituicaoId,
    status: "ATRASADO",
    renegociacaoVinculo: { is: null },

    /*
     * Não bloquear o aluno por um lançamento online que
     * deve ser controlado e atualizado pelo Asaas.
     */
    OR: [
      {
        matriculaId: null,
      },
      {
        matricula: {
          is: {
            realizadaPeloAluno: false,
            status: { not: "CANCELADA" },
            canceladaEm: null,
          },
        },
      },
    ],
  },
      select: {
        alunoId: true,
      },
      distinct: ["alunoId"],
    });

    const alunoIds = lancamentosAtrasados
      .map((item) => item.alunoId)
      .filter((id) => Number.isFinite(id));

    if (alunoIds.length > 0) {
      await prisma.aluno.updateMany({
        where: {
          instituicaoId,
          id: {
            in: alunoIds,
          },
        },
        data: {
          statusAluno: "INADIMPLENTE" as any,
        },
      });
    }
  }

  return config;
}


export async function GET(req: NextRequest) {
  try {
    const user = await getUserFromToken();

    if (
      !user ||
      (user.role !== "ADMIN" &&
        user.role !== "FINANCEIRO" &&
        user.role !== "SECRETARIA")
    ) {
      return NextResponse.json({ error: "NAO_AUTORIZADO" }, { status: 401 });
    }

if (!podeUsarFinanceiroCompleto(user.plano || "ESSENCIAL")) {
  return NextResponse.json(
    { error: "Seu plano não permite acessar o financeiro completo." },
    { status: 403 }
  );
}

    await atualizarAtrasosEInadimplencia(user.instituicaoId);

    const { searchParams } = new URL(req.url);
    const busca = String(searchParams.get("busca") || "").trim().toLowerCase();
    const status = String(searchParams.get("status") || "").trim();
    const tipo = String(searchParams.get("tipo") || "").trim();
    const poloId = String(searchParams.get("poloId") || "").trim();

    const lancamentoIdTexto =
      String(
        searchParams.get("lancamentoId") || "",
      ).trim();

    const lancamentoId =
      lancamentoIdTexto
        ? Number(lancamentoIdTexto)
        : null;

    if (
      lancamentoIdTexto &&
      (
        typeof lancamentoId !== "number" ||
        !Number.isInteger(lancamentoId) ||
        lancamentoId <= 0
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Lan?amento inv?lido",
        },
        {
          status: 400,
        },
      );
    }
    

    const lancamentos = await prisma.lancamentoFinanceiro.findMany({
      where: {
  instituicaoId: user.instituicaoId,
  ...(lancamentoId ? { id: lancamentoId } : {}),
  ...(status ? { status: status as any } : {}),
  ...(tipo ? { tipo: tipo as any } : {}),
  ...(poloId ? { poloId: Number(poloId) } : {}),
},
      include: {
  polo: true,
  renegociacaoVinculo: { select: { papel: true, acordo: { select: { estado: true } } } },
  matricula: { select: { descontoPontualidade: true } },
  aluno: {
          include: {
            user: true,
          },
        },
        pagamentos: {
          orderBy: {
            pagoEm: "desc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const diaPagamento = diaFinanceiro(new Date());
    const normalizados = lancamentos.map((item) => {
      const { matricula, ...dados } = item;
      const temPontualidade = item.tipo === "MENSALIDADE" && lerDescontoPontualidade(matricula?.descontoPontualidade);
      const valorFinal = item.renegociacaoVinculo ? item.valorFinal ?? item.valorOriginal : temPontualidade ? calcularSaldoParcela(item).valorFinal : calcularValorFinal(
        Number(item.valorOriginal || 0),
        item.descontoValor,
        item.jurosValor,
        item.multaValor
      );

      const pontualidadeDisponivel = temPontualidade
        ? cotarDescontoPontualidade(item, valorFinal, diaPagamento)
        : null;
      return { ...dados, valorFinal, ...(pontualidadeDisponivel ? { pontualidadeDisponivel } : {}) };
    });

    const filtrados = !busca
      ? normalizados
      : normalizados.filter((item) => {
          const texto = [
            item.aluno?.nome,
            item.aluno?.user?.email,
            item.aluno?.matricula,
            item.descricao,
            item.tipo,
            item.status,
          ]
            .map((v) => String(v || "").toLowerCase())
            .join(" ");

          return texto.includes(busca);
        });

    return NextResponse.json(filtrados);
  } catch (e: any) {
    console.error("ERRO GET RECEBIMENTOS:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao listar recebimentos" },
      { status: 500 }
    );
  }
}

async function gerarDocumentosFinanceiros({
  tx,
  instituicaoId,
  aluno,
  matriculaId,
  valor,
  referencia,
}: any) {
  const config = await tx.configuracaoInstituicao.findUnique({
    where: { instituicaoId },
  });

  const valorFormatado = Number(valor).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const data = new Date().toLocaleDateString("pt-BR");

  const texto = `
INSTITUIÇÃO: ${config?.nomeFantasia || "-"}
CNPJ: ${config?.cnpj || "-"}

ALUNO: ${aluno?.nome || "-"}
CPF: ${aluno?.cpf || "-"}

MATRÍCULA: ${aluno?.matricula || "-"}

VALOR: ${valorFormatado}
DATA: ${data}

`;

  await tx.documentoGerado.create({
    data: {
      titulo: `Recibo - ${aluno?.nome}`,
      tipo: "RECIBO",
      contexto: "FINANCEIRO",
      conteudo: texto + "\nRecibo de pagamento.",
      status: "GERADO",
      exigeAssinatura: false,
      instituicaoId,
      alunoId: aluno?.id,
      matriculaId,
    },
  });

  await tx.documentoGerado.create({
    data: {
      titulo: `Comprovante - ${aluno?.nome}`,
      tipo: "COMPROVANTE",
      contexto: "FINANCEIRO",
      conteudo: texto + "\nComprovante de pagamento.",
      status: "GERADO",
      exigeAssinatura: false,
      instituicaoId,
      alunoId: aluno?.id,
      matriculaId,
    },
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getUserFromToken();

    if (
      !user ||
      (user.role !== "ADMIN" &&
        user.role !== "FINANCEIRO" &&
        user.role !== "SECRETARIA")
    ) {
      return NextResponse.json({ error: "NAO_AUTORIZADO" }, { status: 401 });
    }

if (!podeUsarFinanceiroCompleto(user.plano || "ESSENCIAL")) {
  return NextResponse.json(
    { error: "Seu plano não permite acessar o financeiro completo." },
    { status: 403 }
  );
}

    const body = await req.json();

    const lancamentoId = Number(body?.lancamentoId);
    const valorPago = Number(body?.valorPago);
    const formaPagamento = String(body?.formaPagamento || "").trim();
    const observacao =
      body?.observacao !== undefined && body?.observacao !== null
        ? String(body.observacao).trim() || null
        : null;

    const descontoInformado = normalizarNumero(body?.descontoValor);
    const jurosInformado = normalizarNumero(body?.jurosValor);
    const multaInformada = normalizarNumero(body?.multaValor);

    if (!Number.isFinite(lancamentoId) || lancamentoId <= 0) {
      return NextResponse.json(
        { error: "Lançamento inválido" },
        { status: 400 }
      );
    }

    if (!Number.isFinite(valorPago) || valorPago <= 0) {
      return NextResponse.json(
        { error: "Valor pago inválido" },
        { status: 400 }
      );
    }

    const formasPermitidas = [
      "DINHEIRO",
      "PIX",
      "CARTAO",
      "BOLETO",
      "TRANSFERENCIA",
      "OUTRO",
    ];

    if (!formasPermitidas.includes(formaPagamento)) {
      return NextResponse.json(
        { error: "Forma de pagamento inválida" },
        { status: 400 }
      );
    }

    const config = await buscarConfiguracaoFinanceira(user.instituicaoId);

    const lancamento = await prisma.lancamentoFinanceiro.findFirst({
      where: {
        id: lancamentoId,
        instituicaoId: user.instituicaoId,
      },
      include: {
  pagamentos: true,
  renegociacaoVinculo: { select: { papel: true, acordo: { select: { estado: true } } } },

  aluno: true,

  matricula: {
    select: {
      id: true,
      status: true,
      canceladaEm: true,
      realizadaPeloAluno: true,
      descontoPontualidade: true,
    },
  },
},
    });

    if (!lancamento) {
      return NextResponse.json(
        { error: "Lançamento não encontrado" },
        { status: 404 }
      );
    }

    if (
  lancamento.tipo === "MATRICULA" &&
  lancamento.matricula?.realizadaPeloAluno === true
) {
  return NextResponse.json(
    {
      error:
        "Esta cobrança pertence a uma matrícula realizada online. O recebimento deve ser confirmado automaticamente pelo Asaas.",
      codigo: "BAIXA_MANUAL_NAO_PERMITIDA_COBRANCA_ONLINE",
    },
    { status: 409 }
  );
}

    if (matriculaCancelada(lancamento.matricula) &&
        ["MATRICULA", "MENSALIDADE"].includes(lancamento.tipo)) {
      return NextResponse.json(
        { error: "Matrícula cancelada não pode receber cobranças de matrícula ou mensalidade.", codigo: "MATRICULA_CANCELADA" },
        { status: 409 }
      );
    }

    if (lancamento.status === "CANCELADO") {
      return NextResponse.json(
        { error: "Lançamento cancelado não pode receber baixa" },
        { status: 400 }
      );
    }

    const papelAcordo = papelFinanceiroAcordo(lancamento.renegociacaoVinculo);
    const parcelaAcordo = papelAcordo === 'COBRANCA';
    if (papelAcordo === 'ORIGEM' || papelAcordo === 'INVALIDO') {
      return NextResponse.json({ error: "Lançamento vinculado a renegociação exige conferência.", codigo: "RENEGOCIACAO_VINCULO" }, { status: 409 });
    }
    if (parcelaAcordo) {
      try {
        conferirParcelaAcordo(lancamento);
        if (!lancamento.matriculaId || !lancamento.matricula || matriculaCancelada(lancamento.matricula) || lancamento.matricula.status !== 'ATIVA' || lancamento.matricula.realizadaPeloAluno || [descontoInformado, jurosInformado, multaInformada].some(v => v !== null && v !== 0) || body.aplicarPontualidade === true) throw Error('RENEGOCIACAO_AJUSTE');
      } catch {
        return NextResponse.json({ error: "Confira o acordo: valores negociados não admitem novos ajustes automáticos ou manuais.", codigo: "RENEGOCIACAO_AJUSTE" }, { status: 409 });
      }
    }
    const moedaOperacao = moedaBaixaManual(lancamento.moeda, lancamento.pagamentos);
    if (moedaOperacao === "BRL") {
      decimalBRL(valorPago);
      for (const ajuste of [descontoInformado, jurosInformado, multaInformada]) {
        if (ajuste !== null) decimalBRL(ajuste);
      }
    }
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const vencimento = lancamento.vencimento ? new Date(lancamento.vencimento) : null;
    if (vencimento) vencimento.setHours(0, 0, 0, 0);

    const dataLimite = vencimento ? new Date(vencimento) : null;
    if (dataLimite) {
      dataLimite.setDate(dataLimite.getDate() + config.diasTolerancia);
    }

    const estaAtrasadoParaCalculo =
      !!dataLimite && hoje.getTime() > dataLimite.getTime();

    const temPontualidade = lancamento.tipo === "MENSALIDADE" &&
      lerDescontoPontualidade(lancamento.matricula?.descontoPontualidade);
    const valorBase = calcularSaldoParcela(lancamento).valorFinal;
    const ajustesManuais = [descontoInformado, jurosInformado, multaInformada].some(valor => valor !== null && valor !== 0);
    const cotacao = ajustesManuais ? null : cotarDescontoPontualidade(lancamento, valorBase, diaFinanceiro(new Date()));
    const pontualidade = cotacao && centavos(valorPago) === centavos(cotacao.valorComDesconto) ? cotacao : null;
    if (body.aplicarPontualidade === true && !pontualidade) {
      return NextResponse.json({ error: "O desconto por pontualidade mudou. Atualize os recebimentos antes de registrar a baixa." }, { status: 409 });
    }

    const descontoValor = parcelaAcordo ? 0 : temPontualidade
      ? (centavos(lancamento.valorOriginal) + centavos(lancamento.jurosValor ?? 0) +
        centavos(lancamento.multaValor ?? 0) - centavos(valorBase)) / 100 +
        (descontoInformado ?? 0) + (pontualidade?.desconto ?? 0)
      : lancamento.valorAntecipacaoAbatida > 0
        ? Math.max(lancamento.valorAntecipacaoAbatida, descontoInformado ?? Number(lancamento.descontoValor || 0))
        : descontoInformado ?? Number(lancamento.descontoValor || 0);

    const jurosValor = parcelaAcordo ? 0 :
      jurosInformado !== null
        ? jurosInformado + (temPontualidade ? Number(lancamento.jurosValor || 0) : 0)
        : estaAtrasadoParaCalculo
        ? (moedaOperacao === "BRL" ? encargoBRL(Number(lancamento.valorOriginal || 0), config.jurosPadrao) : Number(
            (
              (Number(lancamento.valorOriginal || 0) * config.jurosPadrao) /
              100
            ).toFixed(2)
          ))
        : Number(lancamento.jurosValor || 0);

    const multaValor = parcelaAcordo ? 0 :
      multaInformada !== null
        ? multaInformada + (temPontualidade ? Number(lancamento.multaValor || 0) : 0)
        : estaAtrasadoParaCalculo
        ? (moedaOperacao === "BRL" ? encargoBRL(Number(lancamento.valorOriginal || 0), config.multaPadrao) : Number(
            (
              (Number(lancamento.valorOriginal || 0) * config.multaPadrao) /
              100
            ).toFixed(2)
          ))
        : Number(lancamento.multaValor || 0);

    // Os ajustes derivados de somas de centavos podem ter residuos binarios.
    const exato = moedaOperacao === "BRL" ? totaisBaixaBRL(
      Number(lancamento.valorOriginal || 0), Number(descontoValor.toFixed(2)),
      Number(jurosValor.toFixed(2)), Number(multaValor.toFixed(2)),
      lancamento.pagamentos.map(p => Number(p.valorPago || 0)), valorPago,
    ) : null;
    const valorFinal = exato?.valorFinal ?? calcularValorFinal(
      Number(lancamento.valorOriginal || 0),
      descontoValor,
      jurosValor,
      multaValor
    );

    const totalJaPago = exato?.totalJaPago ?? Number(
  lancamento.pagamentos
    .reduce((acc, pag) => acc + Number(pag.valorPago || 0), 0)
    .toFixed(2)
);

if (lancamento.status === "PAGO" || totalJaPago >= valorFinal) {
  return NextResponse.json(
    { error: "Este lançamento já está totalmente pago." },
    { status: 400 }
  );
}

const saldoAntesDoPagamento = exato?.saldoAntes ?? Number((valorFinal - totalJaPago).toFixed(2));

if (saldoAntesDoPagamento <= 0) {
  return NextResponse.json(
    { error: "Este lançamento não possui saldo pendente." },
    { status: 400 }
  );
}

if (valorPago > saldoAntesDoPagamento) {
  return NextResponse.json(
    {
      error: `O valor informado excede o saldo pendente deste lançamento. Saldo atual: R$ ${saldoAntesDoPagamento.toFixed(
        2
      )}`,
    },
    { status: 400 }
  );
}

const novoTotalPago = exato?.novoTotalPago ?? Number((totalJaPago + valorPago).toFixed(2));
const saldoRestante = exato?.saldoRestante ?? Number((valorFinal - novoTotalPago).toFixed(2));

if (!config.permitirPagamentoParcial && valorPago < saldoAntesDoPagamento) {
  return NextResponse.json(
    {
      error:
        "Esta instituição não permite pagamento parcial. Informe o valor total em aberto.",
    },
    { status: 400 }
  );
}

let novoStatus: "PENDENTE" | "PARCIAL" | "PAGO" = "PENDENTE";

if (novoTotalPago >= valorFinal) {
  novoStatus = "PAGO";
} else if (novoTotalPago > 0) {
  novoStatus = "PARCIAL";
}

    const caixaAberto = await prisma.caixa.findFirst({
  where: {
    instituicaoId: user.instituicaoId,
    status: "ABERTO",
    abertoPorId: user.id,
    origem: "MANUAL",
  },
  select: {
    id: true,
    moeda: true,
  },
});

if (!caixaAberto) {
  return NextResponse.json(
    {
      error:
        "Abra seu caixa em Financeiro → Caixa antes de registrar uma baixa manual.",
      codigo: "CAIXA_MANUAL_NAO_ABERTO",
    },
    { status: 409 }
  );
}

    if (parcelaAcordo && caixaAberto.moeda !== 'BRL') {
      return NextResponse.json({ error: "Recebimento de acordo exige caixa em BRL identificado.", codigo: "RENEGOCIACAO_CAIXA_MOEDA" }, { status: 409 });
    }
    await prisma.$transaction(async (tx) => {
      if (parcelaAcordo) {
        await tx.$queryRaw`SELECT "id" FROM "Caixa" WHERE "id"=${caixaAberto.id} AND "instituicaoId"=${user.instituicaoId} FOR UPDATE`;
        const caixaConfirmado = await tx.caixa.findFirst({where:{id:caixaAberto.id,instituicaoId:user.instituicaoId,status:'ABERTO',abertoPorId:user.id,origem:'MANUAL',moeda:'BRL'},select:{id:true}});
        if (!caixaConfirmado) throw new Error('RENEGOCIACAO_CAIXA_MOEDA');
      }
      const pagamentoCriado = await tx.pagamento.create({
  data: {
    valorPago,
    ...(parcelaAcordo ? { moeda: "BRL" } : {}),
    formaPagamento: formaPagamento as any,
    observacao,
    instituicaoId: user.instituicaoId,
    alunoId: lancamento.alunoId,
    lancamentoId: lancamento.id,
  },
});

      const dadosBaixa = {
        descontoValor: exato ? Number(descontoValor.toFixed(2)) : descontoValor,
        jurosValor: exato ? Number(jurosValor.toFixed(2)) : jurosValor,
        multaValor: exato ? Number(multaValor.toFixed(2)) : multaValor,
        valorFinal,
        valorPago: novoTotalPago,
        pagoEm: novoStatus === "PAGO" ? new Date() : lancamento.pagoEm,
        status: novoStatus,
        observacao: lancamento.observacao,
      };
      const atualizado = await tx.lancamentoFinanceiro.updateMany({
        where: { id: lancamento.id, instituicaoId: user.instituicaoId, updatedAt: lancamento.updatedAt },
        data: dadosBaixa,
      });
      if (atualizado.count !== 1) throw new Error("LANCAMENTO_ALTERADO");

      if (
  novoStatus === "PAGO" &&
  lancamento.matriculaId
) {
  const dadosComissao = {
    tx,
    instituicaoId: user.instituicaoId,
    matriculaId: lancamento.matriculaId,
    pagamentoId: pagamentoCriado.id,

    /*
     * Usa o total efetivamente recebido nessa cobrança,
     * inclusive quando houve pagamentos parciais anteriores.
     */
    valorRecebido: novoTotalPago,

    eventoEm: pagamentoCriado.pagoEm,
    criadoPorId: Number(user.id) || null,
  };

  if (lancamento.tipo === "MATRICULA") {
    await processarComissaoAutomatica({
      ...dadosComissao,
      gatilho:
        GatilhoComissaoRH
          .PAGAMENTO_MATRICULA_CONFIRMADO,
    });
  }

  if (lancamento.tipo === "MENSALIDADE") {
    /*
     * A chave única garante que o gatilho da primeira
     * mensalidade gere comissão somente uma vez por
     * matrícula, mesmo que outras mensalidades sejam pagas.
     */
    await processarComissaoAutomatica({
      ...dadosComissao,
      gatilho:
        GatilhoComissaoRH
          .PRIMEIRA_MENSALIDADE_PAGA,
    });

    await processarComissaoAutomatica({
      ...dadosComissao,
      gatilho:
        GatilhoComissaoRH.MENSALIDADE_PAGA,
    });
  }
}

      await tx.movimentoCaixa.create({
  data: {
    instituicaoId: user.instituicaoId,
    caixaId: caixaAberto.id,
    tipo: "ENTRADA",
    descricao:
      `Recebimento ${lancamento.tipo} — ` +
      `${lancamento.aluno?.nome || "Aluno não identificado"}`,
    valor: valorPago,
    ...(parcelaAcordo ? { moeda: "BRL" } : {}),
    formaPagamento: formaPagamento as any,
    alunoId: lancamento.alunoId,
    lancamentoId: lancamento.id,
  },
});

await tx.caixa.update({
  where: {
    id: caixaAberto.id,
  },
  data: {
    saldoSistema: {
      increment: valorPago,
    },
  },
});

            await tx.historicoCobranca.create({
        data: {
          instituicaoId: user.instituicaoId,
          alunoId: lancamento.alunoId,
          alunoNome: lancamento.aluno?.nome || null,
          lancamentoFinanceiroId: lancamento.id,
          responsavelId: Number(user.id) || null,
          responsavelNome: (user as any)?.nome || user.email || "Usuário",
          canal: "SISTEMA",
          acao:
            novoStatus === "PAGO"
              ? "PAGAMENTO_REGISTRADO"
              : "PAGAMENTO_PARCIAL",
          observacao:
            observacao ||
            `Pagamento registrado via ${formaPagamento}. Saldo restante: R$ ${Math.max(
              0,
              saldoRestante
            ).toFixed(2)}`,
          metadata: {
            formaPagamento,
            valorPago,
            descontoValor,
            jurosValor,
            multaValor,
            valorFinal,
            novoTotalPago,
            saldoRestante,
            statusFinal: novoStatus,
            ...(pontualidade ? { pontualidade } : {}),
          },
        },
      });

      await gerarDocumentosFinanceiros({
        tx,
        instituicaoId: user.instituicaoId,
        aluno: lancamento.aluno,
        matriculaId: lancamento.matriculaId,
        valor: valorPago,
        referencia: lancamento.descricao || lancamento.tipo,
      });
    }, {
  maxWait: 10_000,
  timeout: 30_000,
});
    const atualizado = await prisma.lancamentoFinanceiro.findUnique({
      where: {
        id: lancamento.id,
      },
      include: {
  polo: true,
  aluno: {
          include: {
            user: true,
          },
        },
        pagamentos: {
          orderBy: {
            pagoEm: "desc",
          },
        },
      },
    });

    return NextResponse.json(atualizado);
  } catch (e: any) {
    if (e instanceof ErroMoedaCronograma) return NextResponse.json({ error: e.message, codigo: e.codigo }, { status: 409 });
    if (e?.message === "RENEGOCIACAO_CAIXA_MOEDA") return NextResponse.json({ error: "Caixa do acordo mudou. Confira a moeda e o estado do caixa.", codigo: "RENEGOCIACAO_CAIXA_MOEDA" }, { status: 409 });
    if (e?.message === "LANCAMENTO_ALTERADO") {
      return NextResponse.json({ error: "Este lançamento mudou. Atualize os recebimentos antes de registrar a baixa." }, { status: 409 });
    }
    console.error("ERRO PATCH RECEBIMENTOS:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao dar baixa no recebimento" },
      { status: 500 }
    );
  }
}
