import { moedaCronograma, conferirMoedaCronograma, mensalidadeLiquidaCronograma, ErroMoedaCronograma } from "@/lib/financeiro/moeda-cronograma";
import { resolverMoedaMatriculaConvencional, ErroMoedaContratacao } from "@/lib/financeiro/moeda-contratacao";
import { mensalidadeComDesconto } from "@/lib/matriculas/desconto-curso";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

function isNumeroValido(valor: unknown) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0;
}

function montarVencimento(ano: number, mes: number, dia: number) {
  const ultimoDiaDoMes = new Date(ano, mes, 0).getDate();
  const diaAjustado = Math.min(Math.max(dia, 1), ultimoDiaDoMes);
  return new Date(ano, mes - 1, diaAjustado, 12, 0, 0, 0);
}

export async function POST(req: NextRequest) {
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

    const body = await req.json().catch(() => ({}));

    const hoje = new Date();
    const ano = Number(body?.ano) || hoje.getFullYear();
    const mes = Number(body?.mes) || hoje.getMonth() + 1;
    const diaVencimento = Number(body?.diaVencimento) || 10;

    if (!Number.isInteger(ano) || ano < 2000 || ano > 3000) {
      return NextResponse.json(
        { error: "ANO_INVALIDO" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(mes) || mes < 1 || mes > 12) {
      return NextResponse.json(
        { error: "MES_INVALIDO" },
        { status: 400 }
      );
    }

    if (!Number.isInteger(diaVencimento) || diaVencimento < 1 || diaVencimento > 31) {
      return NextResponse.json(
        { error: "DIA_VENCIMENTO_INVALIDO" },
        { status: 400 }
      );
    }

    const inicioMes = new Date(ano, mes - 1, 1, 0, 0, 0, 0);
    const fimMes = new Date(ano, mes, 0, 23, 59, 59, 999);
    const vencimento = montarVencimento(ano, mes, diaVencimento);

    const matriculas = await prisma.matricula.findMany({
  where: {
    instituicaoId: user.instituicaoId,
    status: "ATIVA",
    canceladaEm: null,
    excluidaEm: null,

    realizadaPeloAluno: false,
    organizacaoCurricular: { not: "LIVRE" },

    aluno: {
      ativo: true,
    },
  },
      include: {
        aluno: true,
        curso: true,
      },
      orderBy: {
        id: "asc",
      },
    });

    let totalMatriculasAnalisadas = 0;
    let totalSemCurso = 0;
    let totalSemValorMensalidade = 0;
    let totalJaExistente = 0;
    let totalCriado = 0;

    const pendenciasMonetarias: Array<{matriculaId: number; motivo: string}> = [];
    const criados: Array<{
      alunoId: number;
      alunoNome: string;
      matriculaId: number;
      cursoNome: string;
      valor: number;
      moeda: string | null;
      vencimento: string;
    }> = [];

    for (const matricula of matriculas) {
      if (matricula.organizacaoCurricular === "LIVRE") continue;
      totalMatriculasAnalisadas += 1;
      const resultado = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Matricula"
          WHERE "id" = ${matricula.id} AND "instituicaoId" = ${user.instituicaoId} FOR UPDATE`;
        const atual = await tx.matricula.findFirst({
          where: { id: matricula.id, instituicaoId: user.instituicaoId,
            status: "ATIVA", canceladaEm: null, excluidaEm: null, realizadaPeloAluno: false,
            organizacaoCurricular: { not: "LIVRE" }, aluno: { ativo: true } },
          include: { aluno: true, curso: true },
        });
        if (!atual || atual.planoPagamentoContratado) return "IGNORADA";
        if (!atual.curso) return "SEM_CURSO";
        if (atual.curso.regrasPrecoDisciplinas && atual.valorMensalidade == null) return "SEM_VALOR";
        const existente = await tx.lancamentoFinanceiro.findFirst({
          where: { instituicaoId: user.instituicaoId, tipo: "MENSALIDADE", alunoId: atual.alunoId,
            matriculaId: atual.id, vencimento: { gte: inicioMes, lte: fimMes } },
        });
        if (existente) return "EXISTENTE";
        let moeda: string | null;
        try {
          moeda = moedaCronograma(atual.moeda);
          // Se o valor não foi contratado, o preço atual só pode ser usado na mesma moeda.
          if (atual.valorMensalidade == null) {
            const oferta = await resolverMoedaMatriculaConvencional(tx, user.instituicaoId, atual.curso.id, atual.poloId);
            conferirMoedaCronograma(moeda, [oferta]);
          }
        } catch (e) {
          if (e instanceof ErroMoedaCronograma || e instanceof ErroMoedaContratacao || (e instanceof Error && e.message === 'MOEDA_INVALIDA')) return "MOEDA_INCOMPATIVEL";
          throw e;
        }
        const valorMensalidade = Number(atual.valorMensalidade ?? mensalidadeComDesconto(atual.curso.valorMensalidade, atual.curso.descontoMensalidadePercentual) ?? 0);
        if (!isNumeroValido(valorMensalidade)) return "SEM_VALOR";
        const bolsaPercentual = Math.min(100, Math.max(0, Number(atual.bolsaPercentual || 0)));
        if (bolsaPercentual >= 100) return "IGNORADA";
        let valorMensalidadeFinal: number;
        try { valorMensalidadeFinal = mensalidadeLiquidaCronograma(valorMensalidade, bolsaPercentual, moeda); }
        catch (e) {
          if (e instanceof Error && ['VALOR_MONETARIO_INVALIDO','PRECISAO_MONETARIA_INVALIDA','DESCONTO_INVALIDO'].includes(e.message)) return "PRECISAO_INCOMPATIVEL";
          throw e;
        }
        const descricao = `Mensalidade ${String(mes).padStart(2, "0")}/${ano} - ${atual.curso.nome}`;
        await tx.lancamentoFinanceiro.create({ data: {
          instituicaoId: user.instituicaoId, alunoId: atual.alunoId, matriculaId: atual.id,
          poloId: atual.poloId, moeda, tipo: "MENSALIDADE", descricao,
          valorOriginal: valorMensalidade, valorFinal: valorMensalidadeFinal, valorPago: 0,
          status: "PENDENTE", vencimento,
        } });
        return { alunoId: atual.alunoId, alunoNome: atual.aluno.nome, matriculaId: atual.id,
          cursoNome: atual.curso.nome, moeda, valor: valorMensalidadeFinal, vencimento: vencimento.toISOString() };
      }, { isolationLevel: "Serializable" });
      if (typeof resultado === "string") {
        if (resultado === "SEM_CURSO") totalSemCurso += 1;
        if (resultado === "SEM_VALOR") totalSemValorMensalidade += 1;
        if (resultado === "EXISTENTE") totalJaExistente += 1;
        if (resultado === "MOEDA_INCOMPATIVEL" || resultado === "PRECISAO_INCOMPATIVEL") {
          pendenciasMonetarias.push({ matriculaId: matricula.id, motivo: resultado });
        }
        continue;
      }
      totalCriado += 1;
      criados.push(resultado);
    }

    return NextResponse.json({
      message: pendenciasMonetarias.length ? "Mensalidades processadas com pendências monetárias. Confira os registros ignorados." : "Mensalidades geradas com sucesso",
      competencia: {
        mes,
        ano,
        diaVencimento,
      },
      resumo: {
        totalMatriculasAnalisadas,
        totalSemCurso,
        totalSemValorMensalidade,
        totalJaExistente,
        totalCriado,
        totalPendenciasMonetarias: pendenciasMonetarias.length,
      },
      pendenciasMonetarias,
      criados,
    });
  } catch (e: any) {
    console.error("ERRO GERAR MENSALIDADES:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao gerar mensalidades" },
      { status: 500 }
    );
  }
}
