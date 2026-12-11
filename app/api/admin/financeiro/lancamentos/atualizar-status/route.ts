import { lerDescontoPontualidade } from "@/lib/financeiro/desconto-pontualidade";
import { NextResponse } from "next/server";
import { papelFinanceiroAcordo, statusParcelaAcordo } from "@/lib/financeiro/renegociacao-recebimentos";
import { matriculaCancelada, filtroMatriculaNaoCancelada } from "@/lib/financeiro/matricula-cancelada";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

function addDias(data: Date, dias: number) {
  const novaData = new Date(data);
  novaData.setDate(novaData.getDate() + dias);
  return novaData;
}

function diferencaEmDias(inicio: Date, fim: Date) {
  const msPorDia = 1000 * 60 * 60 * 24;
  const inicioZerado = new Date(inicio);
  const fimZerado = new Date(fim);

  inicioZerado.setHours(0, 0, 0, 0);
  fimZerado.setHours(0, 0, 0, 0);

  return Math.floor((fimZerado.getTime() - inicioZerado.getTime()) / msPorDia);
}

function arredondar2(valor: number) {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export async function POST() {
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

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    const config = await prisma.configuracaoFinanceiraInstituicao.upsert({
      where: {
        instituicaoId: user.instituicaoId,
      },
      update: {},
      create: {
        instituicaoId: user.instituicaoId,
        jurosPadrao: 0,
        multaPadrao: 0,
        descontoPadrao: 0,
        diasTolerancia: 0,
        bloquearAlunoInadimplente: false,
        quantidadeMensalidadesParaBloqueio: 3,
        permitirPagamentoParcial: true,
      },
    });

    const jurosPadrao = Number(config.jurosPadrao || 0);
    const multaPadrao = Number(config.multaPadrao || 0);
    const descontoPadrao = Number(config.descontoPadrao || 0);
    const diasTolerancia = Number(config.diasTolerancia || 0);
    const permitirPagamentoParcial = Boolean(config.permitirPagamentoParcial);
    const bloquearAlunoInadimplente = Boolean(config.bloquearAlunoInadimplente);
    const quantidadeMensalidadesParaBloqueio = Number(
      config.quantidadeMensalidadesParaBloqueio || 3
    );

    const lancamentos = await prisma.lancamentoFinanceiro.findMany({
      where: {
        instituicaoId: user.instituicaoId,
        status: { not: "CANCELADO" },
        ...filtroMatriculaNaoCancelada(),
      },
      include: {
        pagamentos: true,
        renegociacaoVinculo: { select: { papel: true, acordo: { select: { estado: true } } } },
        matricula: {
          select: { realizadaPeloAluno: true, status: true, canceladaEm: true, descontoPontualidade: true },
        },
      },
      orderBy: {
        vencimento: "asc",
      },
    });

    let totalAtualizados = 0;
    let totalPendentes = 0;
    let totalParciais = 0;
    let totalAtrasados = 0;
    let totalPagos = 0;
    let acordosParaConferencia = 0;

    const contadorMensalidadesAtrasadas: Record<number, number> = {};

    for (const lancamento of lancamentos) {
      if (lancamento.status === "CANCELADO" || matriculaCancelada(lancamento.matricula)) continue;
      // O Asaas confirma e quita a matrícula online no webhook. Ela não
      // possui Pagamento manual e não pode ser recalculada por esta rotina.
      if (
        lancamento.tipo === "MATRICULA" &&
        lancamento.matricula?.realizadaPeloAluno === true &&
        lancamento.descricao?.startsWith("Matrícula online IBE")
      ) {
        continue;
      }

      const papelAcordo = papelFinanceiroAcordo(lancamento.renegociacaoVinculo);
      if (papelAcordo !== 'NORMAL') {
        if (papelAcordo !== 'COBRANCA' || !lancamento.vencimento) { acordosParaConferencia++; continue; }
        let status: ReturnType<typeof statusParcelaAcordo>;
        try { status = statusParcelaAcordo(lancamento, hoje > addDias(lancamento.vencimento, diasTolerancia)); }
        catch { acordosParaConferencia++; continue; }
        const atualizado = await prisma.lancamentoFinanceiro.updateMany({
          where: { id: lancamento.id, instituicaoId: user.instituicaoId, updatedAt: lancamento.updatedAt, status: { not: 'CANCELADO' }, ...filtroMatriculaNaoCancelada() },
          data: { status },
        });
        if (atualizado.count !== 1) { acordosParaConferencia++; continue; }
        totalAtualizados++;
        if (status === 'PENDENTE') totalPendentes++;
        if (status === 'PARCIAL') totalParciais++;
        if (status === 'ATRASADO') totalAtrasados++;
        if (status === 'PAGO') totalPagos++;
        continue;
      }
      const valorOriginal = Number(lancamento.valorOriginal || 0);

      const totalPago = arredondar2(
        lancamento.pagamentos.reduce((acc, pag) => {
          return acc + Number(pag.valorPago || 0);
        }, 0)
      );

      const dataLimiteSemAtraso = addDias(lancamento.vencimento, diasTolerancia);
      const diasEmAtraso =
        hoje > dataLimiteSemAtraso
          ? diferencaEmDias(dataLimiteSemAtraso, hoje)
          : 0;

      // A quitação com pontualidade mantém o valor efetivamente recebido.
      if (lancamento.tipo === "MENSALIDADE" && lerDescontoPontualidade(lancamento.matricula?.descontoPontualidade)) {
        if (lancamento.status === "PAGO") continue;
        const status = diasEmAtraso > 0 ? "ATRASADO" : totalPago > 0 ? "PARCIAL" : "PENDENTE";
        const atualizacao = await prisma.lancamentoFinanceiro.updateMany({
          where: {
            id: lancamento.id, instituicaoId: user.instituicaoId, updatedAt: lancamento.updatedAt,
            ...filtroMatriculaNaoCancelada(),
          },
          data: { status },
        });
        if (atualizacao.count === 1) {
          totalAtualizados += 1;
          if (status === "PENDENTE") totalPendentes += 1;
          if (status === "PARCIAL") totalParciais += 1;
          if (status === "ATRASADO") {
            totalAtrasados += 1;
            contadorMensalidadesAtrasadas[lancamento.alunoId] =
              (contadorMensalidadesAtrasadas[lancamento.alunoId] || 0) + 1;
          }
        }
        continue;
      }

      let valorComDesconto = valorOriginal;

      if (descontoPadrao > 0) {
        valorComDesconto =
          valorComDesconto - (valorOriginal * descontoPadrao) / 100;
      }

      let valorFinalCalculado = valorComDesconto;

      if (diasEmAtraso > 0) {
        const valorMulta = (valorComDesconto * multaPadrao) / 100;
        const valorJuros =
          ((valorComDesconto * jurosPadrao) / 100) * diasEmAtraso;

        valorFinalCalculado = valorComDesconto + valorMulta + valorJuros;
      }

      valorFinalCalculado = arredondar2(valorFinalCalculado);

      let novoStatus: "PENDENTE" | "PARCIAL" | "ATRASADO" | "PAGO";

      let totalPagoAjustado = totalPago;

      if (totalPago > valorFinalCalculado) {
        totalPagoAjustado = valorFinalCalculado;
      }

      if (totalPagoAjustado >= valorFinalCalculado && valorFinalCalculado > 0) {
        novoStatus = "PAGO";
      } else if (totalPagoAjustado > 0) {
        if (!permitirPagamentoParcial) {
          novoStatus = diasEmAtraso > 0 ? "ATRASADO" : "PENDENTE";
        } else {
          novoStatus = diasEmAtraso > 0 ? "ATRASADO" : "PARCIAL";
        }
      } else {
        novoStatus = diasEmAtraso > 0 ? "ATRASADO" : "PENDENTE";
      }

      const atualizacao = await prisma.lancamentoFinanceiro.updateMany({
        where: {
          id: lancamento.id,
          instituicaoId: user.instituicaoId,
          status: { not: "CANCELADO" },
          ...filtroMatriculaNaoCancelada(),
        },
        data: {
          valorFinal: valorFinalCalculado,
          valorPago: totalPagoAjustado,
          status: novoStatus,
        },
      });

      if (atualizacao.count !== 1) continue;

      if (novoStatus === "ATRASADO" && lancamento.tipo === "MENSALIDADE") {
        if (!contadorMensalidadesAtrasadas[lancamento.alunoId]) {
          contadorMensalidadesAtrasadas[lancamento.alunoId] = 0;
        }

        contadorMensalidadesAtrasadas[lancamento.alunoId] += 1;
      }

      totalAtualizados += 1;

      if (novoStatus === "PENDENTE") totalPendentes += 1;
      if (novoStatus === "PARCIAL") totalParciais += 1;
      if (novoStatus === "ATRASADO") totalAtrasados += 1;
      if (novoStatus === "PAGO") totalPagos += 1;
    }

    const idsInadimplentes = Object.entries(contadorMensalidadesAtrasadas)
      .filter(
        ([_, quantidade]) =>
          quantidade >= quantidadeMensalidadesParaBloqueio
      )
      .map(([alunoId]) => Number(alunoId));

    if (idsInadimplentes.length > 0) {
      await prisma.aluno.updateMany({
        where: {
          instituicaoId: user.instituicaoId,
          id: {
            in: idsInadimplentes,
          },
        },
        data: {
          statusAluno: bloquearAlunoInadimplente ? "INADIMPLENTE" : "ATIVO",
        },
      });
    }

    await prisma.aluno.updateMany({
      where: {
        instituicaoId: user.instituicaoId,
        id: {
          notIn: idsInadimplentes.length > 0 ? idsInadimplentes : [-1],
        },
        statusAluno: "INADIMPLENTE",
      },
      data: {
        statusAluno: "ATIVO",
      },
    });

    return NextResponse.json({
      message: "Status financeiros atualizados com sucesso",
      configuracaoAplicada: {
        jurosPadrao,
        multaPadrao,
        descontoPadrao,
        diasTolerancia,
        permitirPagamentoParcial,
        bloquearAlunoInadimplente,
        quantidadeMensalidadesParaBloqueio,
      },
      resumo: {
        totalAtualizados,
        totalPendentes,
        totalParciais,
        totalAtrasados,
        totalPagos,
        totalAlunosInadimplentes: idsInadimplentes.length,
        acordosParaConferencia,
      },
    });
  } catch (e: any) {
    console.error("ERRO ATUALIZAR STATUS FINANCEIRO:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao atualizar status financeiro" },
      { status: 500 }
    );
  }
}
