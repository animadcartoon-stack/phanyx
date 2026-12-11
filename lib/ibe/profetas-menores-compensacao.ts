import { moedaCheckoutIbeSnapshot } from "@/lib/financeiro/moeda-checkout-ibe";
import { createHmac } from "node:crypto";
import bcrypt from "bcryptjs";
import type { MatriculaOnlineIbePagamento, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolverConsultaRecebimentoOnline, tipoVinculoOnline } from "@/lib/financeiro/consulta-recebimento-online";
import { enviarEmailMatriculaProfetasMenores } from "@/lib/email";
import { congelarPlanoContratado } from "@/lib/matriculas/plano-contratado";
import { lerPrecoIntegralOnline, planoPrecoIntegralAVista } from "@/lib/matriculas/preco-integral-curso";
import { criarContratoPendenteMatricula } from "@/lib/contratos/contrato-matricula";
import { obterTurmaProfetasMenores, verificarCadastroProfetasMenores } from "./profetas-menores-inscricao";
import {
  OFERTA_PROFETAS_MENORES as oferta, classificarPagamentoProfetasMenores, cotarOfertaProfetasMenores, formatarPrecoProfetasMenores, type CobrancaProfetasMenores,
} from "./profetas-menores-oferta";

const EVENTOS_COMPENSACAO = new Set([
  "CHECKOUT_PAID", "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED", "PAYMENT_REFUNDED", "PAYMENT_PARTIALLY_REFUNDED",
  "PAYMENT_REFUND_IN_PROGRESS", "PAYMENT_REFUND_DENIED", "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
]);

export function eventoFinanceiroProfetasMenores(evento: string) {
  return EVENTOS_COMPENSACAO.has(evento);
}

function gerarSenhaTemporaria(referencia: string) {
  const segredo = process.env.ASAAS_WEBHOOK_TOKEN || process.env.PLUGGY_PIX_WEBHOOK_SECRET;
  if (!segredo) throw new Error("Segredo da matrícula online não configurado.");
  // Permite repetir o e-mail após falha do SMTP sem salvar a senha em texto puro.
  return `Pm!${createHmac("sha256", segredo).update(`profetas-menores:${referencia}`).digest("base64url").slice(0, 18)}`;
}

async function consultarCobranca(
  parte: MatriculaOnlineIbePagamento, asaasPaymentId = "",
) {
  if (!parte.asaasCheckoutId) throw new Error("Checkout Asaas indisponível.");
  const { base, token: apiKey } = await resolverConsultaRecebimentoOnline(parte);
  const url = new URL(`${base}/payments`);
  url.searchParams.set("checkoutSession", parte.asaasCheckoutId);
  url.searchParams.set("limit", "10");
  const resposta = await fetch(url, {
    headers: { accept: "application/json", access_token: apiKey, "User-Agent": "PHANYX/1.0" },
    method: "GET", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000),
  });
  if (!resposta.ok) throw new Error("Falha na consulta da cobrança no Asaas.");
  const resultado: { data?: CobrancaProfetasMenores[]; hasMore?: boolean } = await resposta.json();
  if (parte.asaasPaymentId && asaasPaymentId && parte.asaasPaymentId !== asaasPaymentId) throw new Error("PAGAMENTO_ONLINE_DIVERGENTE");
  const id = asaasPaymentId || parte.asaasPaymentId;
  const candidatas = Array.isArray(resultado.data) ? resultado.data : [];
  const cobranca = id
    ? candidatas.find((item) => item.id === id)
    : candidatas.length === 1 && !resultado.hasMore ? candidatas[0] : undefined;
  if (!cobranca?.id) return null;
  if (tipoVinculoOnline(parte) === "CONTA" && cobranca.checkoutSession !== parte.asaasCheckoutId && cobranca.externalReference !== parte.externalReference) throw new Error("SESSAO_ONLINE_NAO_COMPROVADA");
  return { ...cobranca, id: cobranca.id, checkoutSession: cobranca.checkoutSession ?? parte.asaasCheckoutId };
}

async function bloquearInscricao(db: Prisma.TransactionClient, id: string) {
  await db.$queryRaw`SELECT 1 FROM "MatriculaOnlineIbe" WHERE id = ${id} FOR UPDATE`;
}

async function notificarAluno(id: string) {
  await prisma.$transaction(async (db) => {
    await bloquearInscricao(db, id);
    const inscricao = await db.matriculaOnlineIbe.findUniqueOrThrow({ where: { id } });
    if (inscricao.status !== "PAGO" || inscricao.emailAcessoEnviadoEm) return;
    if (!inscricao.instituicaoId || !inscricao.alunoGeradoId || !inscricao.matriculaGeradaId) {
      throw new Error("Matrícula paga sem vínculo acadêmico.");
    }
    const aluno = await db.aluno.findFirstOrThrow({
      where: { id: inscricao.alunoGeradoId, instituicaoId: inscricao.instituicaoId },
      include: { user: { select: { email: true, senha: true, precisaTrocarSenha: true } } },
    });
    const contrato = await db.contrato.findFirstOrThrow({
      where: { matriculaId: inscricao.matriculaGeradaId, instituicaoId: inscricao.instituicaoId, alunoId: aluno.id },
      select: { tokenAssinatura: true },
    });
    if (!contrato.tokenAssinatura || aluno.user.email !== inscricao.email) {
      throw new Error("Dados de envio do contrato incompatíveis com a inscrição.");
    }
    const senha = gerarSenhaTemporaria(inscricao.externalReference);
    const senhaTemporaria = aluno.user.precisaTrocarSenha && await bcrypt.compare(senha, aluno.user.senha) ? senha : undefined;
    const base = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.phanyx.com.br";
    await enviarEmailMatriculaProfetasMenores({
      instituicaoId: inscricao.instituicaoId, nome: aluno.nome, email: aluno.user.email, senhaTemporaria,
      valorPago: formatarPrecoProfetasMenores(Math.round(Number(inscricao.valorPago) * 100)),
      linkPortal: new URL("/login?portal=aluno", base).href,
      linkAssinatura: new URL(`/assinatura/${contrato.tokenAssinatura}`, base).href,
    });
    await db.matriculaOnlineIbe.update({ where: { id }, data: { emailAcessoEnviadoEm: new Date() } });
  }, { timeout: 30_000 });
}

export async function processarAsaasProfetasMenores(parte: MatriculaOnlineIbePagamento, evento: string, asaasPaymentId: string, contaWebhookId?: number) {
  if (parte.tipoIntegracao === "PIX_INSTITUCIONAL" || parte.tipoIntegracao === "PLUGGY_PIX") return { ignorado: true };
  const vinculo = tipoVinculoOnline(parte);
  if (contaWebhookId !== undefined && (vinculo !== "CONTA" || contaWebhookId !== parte.contaRecebimentoId)) throw new Error("WEBHOOK_CONTA_DIVERGENTE");
  const id = parte.matriculaOnlineIbeId;
  const encerrado = evento === "CHECKOUT_EXPIRED" || evento === "PAYMENT_OVERDUE" ? "EXPIRADO"
    : evento === "CHECKOUT_CANCELED" || evento === "PAYMENT_DELETED" ? "CANCELADO" : null;
  if (encerrado && vinculo === "CONTA") {
    const cobranca = await consultarCobranca(parte, asaasPaymentId);
    return cobranca ? aplicarCobrancaProfetasMenores(parte, cobranca) : { ignorado: true };
  }
  if (encerrado) {
    await prisma.$transaction(async (db) => {
      await bloquearInscricao(db, id);
      const dados = await db.matriculaOnlineIbe.updateMany({
        where: { id, status: "AGUARDANDO_PAGAMENTO" }, data: { status: encerrado },
      });
      if (dados.count) await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: { status: encerrado } });
    });
    return { status: encerrado };
  }
  if (!eventoFinanceiroProfetasMenores(evento)) return { ignorado: true };

  const cobranca = await consultarCobranca(parte, asaasPaymentId);
  if (!cobranca) throw new Error("Cobrança do checkout ainda não localizada no Asaas.");
  return aplicarCobrancaProfetasMenores(parte, cobranca, evento);
}

type DadosCreditoPix = { referencia: string; instituicaoId: number; valor: number; contaId: number };
type CreditoPix = DadosCreditoPix & (
  { tipo: "DIRETO"; responsavelId: number } | { tipo: "OPEN_FINANCE" }
);

// Executado somente na liquidação efetiva, sob o bloqueio da inscrição.
async function registrarCaixaLiquidado(
  db: Prisma.TransactionClient,
  instituicaoId: number,
  alunoId: number,
  lancamentoId: number,
  referenciaInscricao: string,
  referenciaParte: string,
  cobranca: { id: string; billingType?: string } | null,
  valor: number,
  agora: Date,
  pix?: CreditoPix,
) {
  const origem = pix?.tipo === "OPEN_FINANCE" ? "ONLINE_PIX_OPEN_FINANCE"
    : pix ? "ONLINE_PIX_INSTITUCIONAL" : "ONLINE_ASAAS_IBE";
  const meio = pix?.tipo === "OPEN_FINANCE" ? "Pix via Open Finance"
    : pix ? "Pix institucional" : "online Asaas";
  const caixa = await db.caixa.create({ data: {
    instituicaoId, origem, identificadorOnline: `${origem}_${referenciaInscricao}`,
    fechamentoAutomatico: true, status: "ABERTO", saldoInicial: 0, saldoSistema: 0, dataAbertura: agora,
  } });
  await db.movimentoCaixa.create({ data: {
    tipo: "ENTRADA", descricao: `Recebimento ${meio} - ${oferta.curso}`, valor,
    formaPagamento: pix || cobranca?.billingType === "PIX" ? "PIX" : "CARTAO",
    origem, externalReference: referenciaParte, ...(cobranca ? { asaasPaymentId: cobranca.id } : {}),
    instituicaoId, caixaId: caixa.id, alunoId: alunoId, lancamentoId: lancamentoId,
  } });
  await db.caixa.update({ where: { id: caixa.id }, data: {
    status: "FECHADO", dataFechamento: agora, saldoSistema: valor, saldoInformado: valor,
    diferenca: 0,
    observacaoFechamento: pix?.tipo === "DIRETO" ? "Crédito PIX conferido pelo financeiro da instituição."
      : `Fechamento automático após confirmação de ${meio}.`,
    ...(pix?.tipo === "DIRETO" ? { fechadoPorId: pix.responsavelId } : {}),
  } });
}

async function aplicarCobrancaProfetasMenores(
  parte: MatriculaOnlineIbePagamento,
  cobranca: NonNullable<Awaited<ReturnType<typeof consultarCobranca>>> | null,
  evento?: string,
  pix?: CreditoPix,
) {
  const tipoPix = pix?.tipo === "OPEN_FINANCE" ? "PLUGGY_PIX" : "PIX_INSTITUCIONAL";
  if (pix ? (cobranca !== null || parte.tipoIntegracao !== tipoPix)
    : (!cobranca || parte.tipoIntegracao === "PIX_INSTITUCIONAL" || parte.tipoIntegracao === "PLUGGY_PIX")) {
    throw new Error("TIPO_PAGAMENTO_DIVERGENTE");
  }
  const estado = pix ? "PAGO" : classificarPagamentoProfetasMenores(parte, cobranca!, Number(parte.valor));
  const liquidado = Boolean(pix) || cobranca?.status === "RECEIVED";
  const dadosAsaas = cobranca ? { asaasPaymentId: cobranca.id, billingTypeAsaas: cobranca.billingType } : {};
  const dadosAsaasInscricao = cobranca ? { asaasPaymentId: cobranca.id } : {};
  const detalhePix = pix && (pix.tipo === "DIRETO"
    ? `PIX institucional conferido no extrato. Conta ${pix.contaId}`
    : `Pix via Open Finance. Solicitação ${pix.referencia}. Conta ${pix.contaId}`);
  if (!estado) {
    if (evento === "PAYMENT_RECEIVED" || evento === "PAYMENT_CONFIRMED" || cobranca?.status === "RECEIVED" || cobranca?.status === "CONFIRMED") {
      throw new Error("Cobrança compensada incompatível com a oferta de Profetas Menores.");
    }
    return { ignorado: true };
  }

  const id = parte.matriculaOnlineIbeId;
  const resultado = await prisma.$transaction(async (db) => {
    await bloquearInscricao(db, id);
    const inscricao = await db.matriculaOnlineIbe.findUniqueOrThrow({ where: { id } });
    if (tipoVinculoOnline(parte) === "CONTA" && inscricao.instituicaoId !== parte.instituicaoRecebimentoId) throw new Error("ORIGEM_FINANCEIRA_ONLINE_DIVERGENTE");
    let dadosPix: { pixEndToEndId?: string; pixConfirmadoPorId?: number; pixConfirmadoEm?: Date } = {};
    if (pix) {
      const atual = await db.matriculaOnlineIbePagamento.findUniqueOrThrow({ where: { id: parte.id } });
      if (atual.matriculaOnlineIbeId !== id || atual.tipoIntegracao !== tipoPix || atual.formaSolicitada !== "PIX" ||
          atual.asaasPaymentId || atual.asaasCheckoutId || inscricao.asaasPaymentId ||
          inscricao.instituicaoId !== pix.instituicaoId || atual.instituicaoRecebimentoId !== pix.instituicaoId ||
          atual.contaRecebimentoId !== pix.contaId || atual.moedaRecebimento !== "BRL" ||
          Math.round(Number(atual.valor) * 100) !== Math.round(pix.valor * 100)) {
        throw new Error("CREDITO_PIX_DIVERGENTE");
      }
      if (pix.tipo === "DIRETO") {
        if (!atual.pixChaveSnapshot || !/^E[0-9]{16}[A-Z0-9]{15}$/.test(pix.referencia) ||
            (atual.pixEndToEndId && atual.pixEndToEndId !== pix.referencia)) throw new Error("PIX_INSTITUCIONAL_DIVERGENTE");
        if (!atual.pixEndToEndId) dadosPix = {
          pixEndToEndId: pix.referencia, pixConfirmadoPorId: pix.responsavelId, pixConfirmadoEm: new Date(),
        };
      } else {
        const vinculo = await db.matriculaOnlineIbePixOpenFinance.findUnique({ where: { pagamentoId: atual.id } });
        if (vinculo?.solicitacaoId !== pix.referencia) throw new Error("PIX_OPEN_FINANCE_DIVERGENTE");
        if (!atual.pixConfirmadoEm) dadosPix.pixConfirmadoEm = new Date();
      }
      if (atual.status === "PAGO" && inscricao.status === "PAGO" && inscricao.matriculaGeradaId &&
          (pix.tipo === "OPEN_FINANCE" || atual.pixEndToEndId === pix.referencia)) return { status: "PAGO" };
      if (!["AGUARDANDO_PAGAMENTO", "EM_CONCILIACAO"].includes(atual.status) ||
          !["AGUARDANDO_PAGAMENTO", "EM_CONCILIACAO"].includes(inscricao.status) || inscricao.matriculaGeradaId) {
        throw new Error("PIX_NAO_PODE_SER_CONFIRMADO");
      }
    }
    const precoRegistrado = lerPrecoIntegralOnline(inscricao.precoIntegralContratado, inscricao.valorTotal);
    const cotacao = precoRegistrado?.cotacao ?? cotarOfertaProfetasMenores();
    if (
      (inscricao.precoIntegralContratado && !precoRegistrado) ||
      inscricao.origem !== oferta.origem || !inscricao.instituicaoId ||
      Number(inscricao.valorTotal) !== cotacao.totalCentavos / 100 ||
      inscricao.quantidadePartes !== 1 || Number(parte.valor) !== cotacao.totalCentavos / 100 ||
      (inscricao.asaasPaymentId && inscricao.asaasPaymentId !== cobranca?.id)
    ) throw new Error("Inscrição incompatível com a cobrança de Profetas Menores.");

    if (inscricao.status === "ESTORNADO" || (estado === "AGUARDANDO_COMPENSACAO" && inscricao.matriculaGeradaId)) {
      return { status: inscricao.status };
    }
    if (estado !== "PAGO") {
      if (!cobranca) throw new Error("COBRANCA_NAO_LOCALIZADA");
      await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: {
        status: estado, asaasPaymentId: cobranca.id, billingTypeAsaas: cobranca.billingType,
      } });
      await db.matriculaOnlineIbe.update({ where: { id }, data: { status: estado, asaasPaymentId: cobranca.id } });
      return { status: estado };
    }
    if (inscricao.matriculaGeradaId) {
      // Releitura sob FOR UPDATE: eventos simultâneos não podem repetir a entrada.
      const atual = await db.matriculaOnlineIbePagamento.findUniqueOrThrow({ where: { id: parte.id } });
      if (!pix && cobranca && liquidado && atual.status === "AGUARDANDO_COMPENSACAO" && inscricao.status === "PAGO") {
        if (!inscricao.alunoGeradoId || atual.asaasPaymentId !== cobranca.id) throw new Error("Vínculo de liquidação divergente.");
        const lancamento = await db.lancamentoFinanceiro.findFirstOrThrow({ where: {
          instituicaoId: inscricao.instituicaoId, alunoId: inscricao.alunoGeradoId,
          matriculaId: inscricao.matriculaGeradaId, tipo: "MATRICULA", status: "PAGO",
          observacao: { contains: inscricao.externalReference },
        } });
        const valor = Number(parte.valor);
        if (Number(lancamento.valorPago) !== valor) throw new Error("Valor de liquidação divergente.");
        const agora = new Date();
        await registrarCaixaLiquidado(db, inscricao.instituicaoId, inscricao.alunoGeradoId, lancamento.id,
          inscricao.externalReference, parte.externalReference, cobranca, valor, agora);
        await db.lancamentoFinanceiro.update({ where: { id: lancamento.id }, data: {
          observacao: `Pagamento compensado pelo Asaas. Referência: ${inscricao.externalReference}`,
        } });
        await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: { status: "PAGO" } });
      }
      return { status: inscricao.status };
    }

    const turma = await obterTurmaProfetasMenores(db, false);
    if (!turma || turma.instituicaoId !== inscricao.instituicaoId || JSON.stringify(turma.disciplinasIds) !== inscricao.disciplinasIds) {
      throw new Error("A oferta acadêmica mudou após a inscrição.");
    }
    const { instituicaoId, poloId } = turma;
    await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${instituicaoId}::int, ${turma.id}::int)`;
    const ocupadas = await db.matricula.count({ where: {
      instituicaoId, turmaPrincipalId: turma.id, excluidaEm: null, canceladaEm: null, status: { not: "CANCELADA" },
    } });
    const agora = new Date();
    if (!turma.capacidadeMaxima || ocupadas >= turma.capacidadeMaxima) {
      await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: {
        status: "EM_CONCILIACAO", ...dadosAsaas, ...dadosPix, pagoEm: agora,
      } });
      await db.matriculaOnlineIbe.update({ where: { id }, data: {
        status: "EM_CONCILIACAO", ...dadosAsaasInscricao, valorPago: inscricao.valorTotal,
      } });
      if (pix?.tipo === "DIRETO" && dadosPix.pixEndToEndId) await db.historicoCobranca.create({data:{instituicaoId, responsavelId:pix.responsavelId,canal:"SISTEMA",acao:"PIX_INSTITUCIONAL_EM_CONCILIACAO",observacao:"Crédito confirmado; aguarda resolução acadêmica.",metadata:{contaId:pix.contaId,endToEndId:pix.referencia,externalReference:inscricao.externalReference}}});
      return { status: "EM_CONCILIACAO" };
    }

    const cpf = inscricao.cpf ?? "";
    const userExistente = await verificarCadastroProfetasMenores(db, {
      instituicaoId, email: inscricao.email, cpf, turmaId: turma.id,
    });
    const user = userExistente || await db.user.create({ data: {
      nome: inscricao.nome, email: inscricao.email, instituicaoId, role: "ALUNO",
      senha: await bcrypt.hash(gerarSenhaTemporaria(inscricao.externalReference), 10), precisaTrocarSenha: true,
    } });
    const aluno = userExistente?.aluno || await db.aluno.create({ data: {
      nome: inscricao.nome, cpf, telefone: inscricao.whatsapp, instituicaoId, userId: user.id, poloId,
      statusAluno: "ATIVO", matricula: `IBE-PM-${user.id}`,
    } });
    if (userExistente?.aluno && !aluno.cpf) {
      await db.aluno.update({ where: { id: aluno.id }, data: { cpf } });
    }
    if (precoRegistrado && precoRegistrado.cursoId !== turma.cursoId) {
      throw new Error("Curso da matrícula diverge do preço registrado na inscrição.");
    }
    const plano = congelarPlanoContratado(planoPrecoIntegralAVista(cotacao), turma.cursoId, agora);
    const moedaContratada = moedaCheckoutIbeSnapshot(inscricao.moeda);
    const matricula = await db.matricula.create({ data: {
      moeda: moedaContratada,
      alunoId: aluno.id, instituicaoId, poloId, cursoId: turma.cursoId, turmaPrincipalId: turma.id,
      modalidade: turma.modalidade, periodoLetivo: turma.periodoLetivo, organizacaoCurricular: turma.organizacaoCurricular,
      etapaNumero: turma.etapaNumero ?? 1, semestre: turma.etapaNumero ?? 1,
      status: "ATIVA", realizadaPeloAluno: true, confirmadaEm: agora,
      dataInicioCurso: turma.dataInicio ?? new Date(`${oferta.inicioCurso}T00:00:00Z`),
      valorMatricula: cotacao.taxaSeparadaCentavos / 100,
      valorMensalidade: cotacao.valorFinalCentavos / 100,
      quantidadeParcelas: 1, quantidadeMensalidades: 1, primeiroVencimento: agora,
      planoPagamentoContratado: plano,
    } });
    await db.itemMatricula.createMany({ data: turma.disciplinasIds.map((disciplinaId) => ({
      matriculaId: matricula.id, instituicaoId, turmaId: turma.id, disciplinaId,
      tipoItem: "GRADE_PRINCIPAL", status: "EM_CURSO",
    })) });

    const valor = cotacao.totalCentavos / 100;
    const lancamento = await db.lancamentoFinanceiro.create({ data: {
      moeda: moedaContratada,
      tipo: "MATRICULA", descricao: `Matrícula online IBE - ${oferta.curso}`,
      valorOriginal: (cotacao.valorIntegralCentavos + cotacao.taxaSeparadaCentavos) / 100, descontoValor: cotacao.descontoCentavos / 100,
      valorFinal: valor, valorPago: valor, vencimento: agora, pagoEm: agora, status: "PAGO",
      observacao: detalhePix ? `${detalhePix}. Referência: ${inscricao.externalReference}` : `Pagamento ${liquidado ? "compensado" : "confirmado, aguardando liquidação financeira"} pelo Asaas. Referência: ${inscricao.externalReference}`,
      instituicaoId, poloId, alunoId: aluno.id, matriculaId: matricula.id,
    } });
    if (liquidado) await registrarCaixaLiquidado(db, instituicaoId, aluno.id, lancamento.id,
      inscricao.externalReference, parte.externalReference, cobranca, valor, agora, pix);
    if (pix) {
      await db.pagamento.create({ data: {
        instituicaoId, alunoId: aluno.id, lancamentoId: lancamento.id, valorPago: valor,
        formaPagamento: "PIX", pagoEm: agora, observacao: detalhePix || null,
      } });
      await db.historicoCobranca.create({ data: {
        instituicaoId, alunoId: aluno.id, lancamentoFinanceiroId: lancamento.id, canal: "SISTEMA",
        ...(pix.tipo === "DIRETO" ? { responsavelId: pix.responsavelId } : {}),
        acao: pix.tipo === "DIRETO" ? "PIX_INSTITUCIONAL_CONFIRMADO" : "PIX_OPEN_FINANCE_CONFIRMADO",
        observacao: detalhePix || null,
        metadata: { contaId: pix.contaId, externalReference: inscricao.externalReference,
          ...(pix.tipo === "DIRETO" ? { endToEndId: pix.referencia } : { solicitacaoId: pix.referencia }),
        },
      } });
    }
    await criarContratoPendenteMatricula({ db, instituicaoId, matriculaId: matricula.id });
    await db.matriculaOnlineIbePagamento.update({ where: { id: parte.id }, data: {
      status: liquidado ? "PAGO" : "AGUARDANDO_COMPENSACAO", ...dadosAsaas, ...dadosPix, pagoEm: agora,
    } });
    await db.matriculaOnlineIbe.update({ where: { id }, data: {
      status: "PAGO", valorPago: valor, ...dadosAsaasInscricao, alunoGeradoId: aluno.id,
      matriculaGeradaId: matricula.id, acessoLiberadoEm: agora,
    } });
    return { status: "PAGO", matriculaCriada: true };
  }, { timeout: 20_000 });

  if (resultado.status === "PAGO") {
    if (pix?.tipo === "DIRETO") { try { await notificarAluno(id); } catch { return { ...resultado, emailPendente: true }; } }
    else await notificarAluno(id);
  }
  return resultado;
}

// Chamado exclusivamente pela API administrativa autenticada após confirmação do crédito bancário.
export async function confirmarPixInstitucionalProfetasMenores(parte:MatriculaOnlineIbePagamento, dados:{referencia:string;responsavelId:number;instituicaoId:number;valor:number;contaId:number}) {
  return aplicarCobrancaProfetasMenores(parte, null, undefined, { ...dados, tipo: "DIRETO" });
}

// A consulta autenticada ao provedor já conferiu valor, destino e referência do pedido.
export async function confirmarPixOpenFinanceProfetasMenores(parte: MatriculaOnlineIbePagamento, dados: DadosCreditoPix) {
  return aplicarCobrancaProfetasMenores(parte, null, undefined, { ...dados, tipo: "OPEN_FINANCE" });
}

export async function reconciliarPagamentosProfetasMenores() {
  const resumo = { inspecionados: 0, regularizados: 0, falhas: 0 };
  const instituicaoId = Number(process.env.IBE_INSTITUICAO_ID || 0);
  if (process.env.ASAAS_ENV !== "production" || process.env.VERCEL_ENV === "preview" ||
      !Number.isSafeInteger(instituicaoId) || instituicaoId <= 0) return resumo;

  const lote = 12;
  const cobrancas = await prisma.matriculaOnlineIbePagamento.findMany({
    where: {
      asaasCheckoutId: { not: null },
      tipoIntegracao: "CHECKOUT",
      matriculaOnlineIbe: { instituicaoId, origem: oferta.origem },
      OR: [
        { status: "AGUARDANDO_COMPENSACAO" },
        { status: "PAGO", matriculaOnlineIbe: { status: "PAGO", emailAcessoEnviadoEm: null } },
        {
          status: { in: ["AGUARDANDO_PAGAMENTO", "EXPIRADO", "CANCELADO"] },
          // As sessões são verificadas por tempo suficiente para a liquidação do cartão.
          createdAt: { gte: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000) },
        },
      ],
    },
    orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
    take: lote,
  });

  // A rotação evita que sessões abandonadas ocupem sempre o mesmo lote.
  for (let inicio = 0; inicio < cobrancas.length; inicio += 4) {
    await Promise.all(cobrancas.slice(inicio, inicio + 4).map(async (parte) => {
      try {
        const reserva = await prisma.matriculaOnlineIbePagamento.updateMany({
          where: { id: parte.id, updatedAt: parte.updatedAt, status: parte.status },
          data: { updatedAt: new Date(Math.max(Date.now(), parte.updatedAt.getTime() + 1)) },
        });
        if (reserva.count !== 1) return;

        resumo.inspecionados++;
        if (parte.status === "PAGO") {
          await notificarAluno(parte.matriculaOnlineIbeId);
          return;
        }
        const cobranca = await consultarCobranca(parte);
        if (!cobranca) return;
        const resultado = await aplicarCobrancaProfetasMenores(parte, cobranca);
        if (resultado.matriculaCriada) resumo.regularizados++;
      } catch (error) {
        resumo.falhas++;
        console.error("Falha ao conciliar checkout de Profetas Menores", error instanceof Error ? error.name : "Erro");
      }
    }));
  }
  return resumo;
}
