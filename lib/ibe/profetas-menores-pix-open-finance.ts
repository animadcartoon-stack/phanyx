import "server-only";
import { randomUUID } from "node:crypto";
import type { ContaFinanceiraInstituicao, MatriculaOnlineIbe, Prisma } from "@prisma/client";
import {
  criarClientePixOpenFinance, idPluggy, linkPixOpenFinance, pixOpenFinanceHabilitado,
  TIPO_PIX_OPEN_FINANCE, validarRecebedorPixOpenFinance, verificarSolicitacaoPixOpenFinance,
} from "@/lib/financeiro/pluggy-pix";
import { prisma } from "@/lib/prisma";
import { confirmarPixOpenFinanceProfetasMenores } from "./profetas-menores-compensacao";
import { reservarVagaProfetasMenores } from "./profetas-menores-inscricao";
import { OFERTA_PROFETAS_MENORES as oferta } from "./profetas-menores-oferta";

export async function prepararPixOpenFinanceProfetasMenores(
  pedido: MatriculaOnlineIbe, conta: ContaFinanceiraInstituicao, recebedorId: string,
) {
  if (!conta.ativa || conta.instituicaoId !== pedido.instituicaoId || conta.moeda !== "BRL" ||
      conta.paisBanco !== "BR" || conta.ambienteIntegracao !== "PRODUCAO" || conta.provedor !== "MANUAL") {
    throw new Error("CONTA_OPEN_FINANCE_INCOMPATIVEL");
  }
  const api = await criarClientePixOpenFinance();
  const destino = validarRecebedorPixOpenFinance(recebedorId, conta, await api.consultarRecebedor(recebedorId));
  await reservarVagaProfetasMenores(pedido, undefined, conta);

  const referencia = `PHANYX_PIX_OF_${randomUUID()}`;
  const centavos = Math.round(Number(pedido.valorTotal) * 100);
  try {
    const solicitacao = await api.criarSolicitacao({
      amount: centavos / 100, description: oferta.curso, recipientId: recebedorId,
      clientPaymentId: referencia,
    });
    if (!idPluggy(solicitacao.id)) throw new Error("SOLICITACAO_OPEN_FINANCE_SEM_ID");
    verificarSolicitacaoPixOpenFinance(solicitacao, {
      solicitacaoId: solicitacao.id, recebedorId, destino, referencia, centavos,
    });
    const checkoutUrl = linkPixOpenFinance(solicitacao.paymentUrl, solicitacao.id);
    const { id: solicitacaoId } = solicitacao;
    await prisma.$transaction(async (db) => {
      const preparado = await db.matriculaOnlineIbe.updateMany({
        where: { id: pedido.id, status: "PREPARANDO_PAGAMENTO" },
        data: { status: "AGUARDANDO_PAGAMENTO", vencimentoEscolhido: null },
      });
      if (preparado.count !== 1) throw new Error("RESERVA_OPEN_FINANCE_INDISPONIVEL");
      await db.matriculaOnlineIbePagamento.create({ data: {
        matriculaOnlineIbeId: pedido.id, ordem: 1, tipoIntegracao: TIPO_PIX_OPEN_FINANCE, formaSolicitada: "PIX",
        valor: pedido.valorTotal, status: "AGUARDANDO_PAGAMENTO", externalReference: referencia, checkoutUrl,
        instituicaoRecebimentoId: conta.instituicaoId, contaRecebimentoId: conta.id, moedaRecebimento: "BRL",
        pixOpenFinance: { create: { solicitacaoId, recebedorId, destino } },
      } });
    });
  } catch (erro) {
    // O link só é apresentado depois de persistido; pedidos gravados permanecem recuperáveis.
    await prisma.matriculaOnlineIbe.updateMany({
      where: { id: pedido.id, status: "PREPARANDO_PAGAMENTO", pagamentos: { none: {} } },
      data: { status: "AGUARDANDO_ESCOLHA_PAGAMENTO", modoPagamento: "NAO_DEFINIDO", quantidadePartes: 0, vencimentoEscolhido: null },
    });
    throw erro;
  }
}

type Vinculo = Prisma.MatriculaOnlineIbePixOpenFinanceGetPayload<{
  include: { pagamento: true };
}>;

function filtroPagamentos(instituicaoId: number) {
  return {
    tipoIntegracao: TIPO_PIX_OPEN_FINANCE, instituicaoRecebimentoId: instituicaoId,
    formaSolicitada: "PIX", moedaRecebimento: "BRL",
    matriculaOnlineIbe: { instituicaoId, origem: oferta.origem },
  };
}

async function conciliar(vinculo: Vinculo, api: Awaited<ReturnType<typeof criarClientePixOpenFinance>>) {
  const parte = vinculo.pagamento;
  const status = verificarSolicitacaoPixOpenFinance(await api.consultarSolicitacao(vinculo.solicitacaoId), {
    solicitacaoId: vinculo.solicitacaoId, recebedorId: vinculo.recebedorId, destino: vinculo.destino,
    referencia: parte.externalReference, centavos: Math.round(Number(parte.valor) * 100),
  });
  if (status === "COMPLETED" && parte.instituicaoRecebimentoId && parte.contaRecebimentoId) {
    return confirmarPixOpenFinanceProfetasMenores(parte, {
      referencia: vinculo.solicitacaoId, instituicaoId: parte.instituicaoRecebimentoId,
      contaId: parte.contaRecebimentoId, valor: Number(parte.valor),
    });
  }

  if (parte.status !== "AGUARDANDO_PAGAMENTO" || (status !== "EXPIRED" && status !== "CANCELED")) return;
  const final = status === "EXPIRED" ? "EXPIRADO" : "CANCELADO";
  await prisma.$transaction(async (db) => {
    // Mesmo bloqueio usado para efetivar a matrícula, inclusive se o webhook e o cron concorrerem.
    await db.$queryRaw`SELECT 1 FROM "MatriculaOnlineIbe" WHERE id = ${parte.matriculaOnlineIbeId} FOR UPDATE`;
    const pedido = await db.matriculaOnlineIbe.updateMany({
      where: { id: parte.matriculaOnlineIbeId, status: "AGUARDANDO_PAGAMENTO", matriculaGeradaId: null },
      data: { status: final },
    });
    if (pedido.count === 1) {
      await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: { status: final } });
    }
  });
}

export async function processarPixOpenFinanceProfetasMenores(solicitacaoId: string) {
  const instituicaoId = Number(process.env.IBE_INSTITUICAO_ID);
  if (!pixOpenFinanceHabilitado() || !Number.isSafeInteger(instituicaoId) || instituicaoId <= 0) return;
  const vinculo = await prisma.matriculaOnlineIbePixOpenFinance.findFirst({
    where: { solicitacaoId, pagamento: filtroPagamentos(instituicaoId) }, include: { pagamento: true },
  });
  if (!vinculo) return;
  await conciliar(vinculo, await criarClientePixOpenFinance());
}

export async function reconciliarPixOpenFinanceProfetasMenores() {
  const resumo = { inspecionados: 0, regularizados: 0, falhas: 0 };
  const instituicaoId = Number(process.env.IBE_INSTITUICAO_ID);
  if (!pixOpenFinanceHabilitado() || !Number.isSafeInteger(instituicaoId) || instituicaoId <= 0) return resumo;
  const vinculos = await prisma.matriculaOnlineIbePixOpenFinance.findMany({
    where: { pagamento: {
      ...filtroPagamentos(instituicaoId),
      OR: [
        { status: { in: ["AGUARDANDO_PAGAMENTO", "EM_CONCILIACAO"] } },
        { status: "PAGO", matriculaOnlineIbe: { emailAcessoEnviadoEm: null } },
      ],
    } },
    include: { pagamento: true }, orderBy: [{ consultadoEm: "asc" }, { pagamentoId: "asc" }], take: 12,
  });
  if (!vinculos.length) return resumo;
  const api = await criarClientePixOpenFinance();
  for (let inicio = 0; inicio < vinculos.length; inicio += 4) {
    await Promise.all(vinculos.slice(inicio, inicio + 4).map(async (vinculo) => {
      try {
        const reservado = await prisma.matriculaOnlineIbePixOpenFinance.updateMany({
          where: { pagamentoId: vinculo.pagamentoId, consultadoEm: vinculo.consultadoEm },
          data: { consultadoEm: new Date() },
        });
        if (!reservado.count) return;
        resumo.inspecionados++;
        const resultado = await conciliar(vinculo, api);
        if (resultado?.matriculaCriada) resumo.regularizados++;
      } catch (erro) {
        resumo.falhas++;
        console.error("Falha de conciliação Pix Open Finance.", erro instanceof Error ? erro.name : "Erro");
      }
    }));
  }
  return resumo;
}
