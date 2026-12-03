import "server-only";

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getAsaasConfig } from "@/lib/asaas";
import { recalcularAssinaturaPhanyx } from "@/lib/recalcular-assinatura-phanyx";

// O plano de cálculo da Etapa 4 é CommonJS intencionalmente (testes node --test).
const { planejarCobrancas } = require("./planejar-cobrancas.cjs") as {
  planejarCobrancas: (entrada: Record<string, unknown>) => {
    seguro: boolean;
    problemas: string[];
    acoes: Array<{
      tipo: "ALTERAR_COBRANCA_PENDENTE" | "AJUSTAR_PROXIMAS_COBRANCAS_ASSINATURA";
      paymentId?: string;
      subscriptionId?: string;
      ciclo?: number;
      valorEsperadoCentavos: number;
      updatePendingPayments?: boolean;
      primeiroCicloNaoGerado?: number;
    }>;
    precos: Array<{ ciclo: number; vencimento: string; regular: number; pagar: number }>;
  };
};

export const MODO_SANDBOX = "sandbox";
export const MODO_PRODUCAO = "production";
const CONFIRMACAO_OPERACOES_REAIS = "CONFIRMO_OPERACOES_REAIS";
const API_ASAAS_PRODUCAO = "https://api.asaas.com/v3";
const API_ASAAS_SANDBOX = "https://api-sandbox.asaas.com/v3";
// A ausência de qualquer sinal de autorização mantém as cobranças desligadas.

const PAGINAS_MAXIMAS = 20;
const ID_USUARIO = /^\w[\w-]*$/;
const HEADER_SEM_CACHE = { "Cache-Control": "no-store" };

type Pagamento = {
  id: string;
  status: string;
  dueDate: string;
  value: number;
  subscription?: string | null;
};
type AssinaturaRemota = {
  id: string;
  customer: string;
  value: number;
  cycle: string;
  nextDueDate?: string;
  status?: string;
};

type Resultado = {
  id: string;
  ok: boolean;
  executado: boolean;
  observacao: string;
  alteracoes: number;
  problemas: string[];
};

export function sandboxHabilitado() {
  return (
    process.env.PHANYX_MIGRACAO_ASAAS_EXECUCAO === MODO_SANDBOX &&
    process.env.VERCEL_ENV !== "production" &&
    process.env.PHANYX_MIGRACAO_BANCO_HOMOLOGACAO === "confirmado" &&
    process.env.ASAAS_ENV === "sandbox" &&
    (!process.env.ASAAS_BASE_URL ||
      process.env.ASAAS_BASE_URL.replace(/\/+$/, "") === "https://api-sandbox.asaas.com/v3")
  );
}

export function producaoHabilitada() {
  return (
    process.env.PHANYX_MIGRACAO_ASAAS_EXECUCAO === MODO_PRODUCAO &&
    process.env.PHANYX_MIGRACAO_PRODUCAO_APROVADA === CONFIRMACAO_OPERACOES_REAIS &&
    process.env.VERCEL_ENV === "production" &&
    process.env.ASAAS_ENV === "production" &&
    (!process.env.ASAAS_BASE_URL || process.env.ASAAS_BASE_URL.replace(/\/+$/, "") === API_ASAAS_PRODUCAO)
  );
}

export function modoExecucaoMigracao(): "sandbox" | "production" | null {
  if (sandboxHabilitado()) return MODO_SANDBOX;
  if (producaoHabilitada()) return MODO_PRODUCAO;
  return null;
}
export function migracaoHabilitada() { return modoExecucaoMigracao() !== null; }

function configuracaoAsaasPromocao() {
  const modo = modoExecucaoMigracao();
  if (!modo) throw new Error("Automação de migração desabilitada por configuração.");
  const conf = getAsaasConfig(); // usa chave e configuração existentes na PHANYX
  const esperado = modo === MODO_PRODUCAO ? API_ASAAS_PRODUCAO : API_ASAAS_SANDBOX;
  if (conf.baseUrl.replace(/\/+$/, "") !== esperado) {
    throw new Error("Host Asaas incompatível com ambiente autorizado. Operação bloqueada.");
  }
  return conf;
}

async function chamarAsaas<T>(path: string, metodo: "GET" | "PUT" = "GET", body?: object): Promise<T> {
  const { apiKey, baseUrl } = configuracaoAsaasPromocao();
  const resposta = await fetch(`${baseUrl}${path}`, {
    method: metodo,
    headers: {
      ...HEADER_SEM_CACHE,
      "User-Agent": "PHANYX-Migracao/1.0",
      "Content-Type": "application/json",
      access_token: apiKey,
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    // Não registrar chave de API nem corpo completo que possa conter dados financeiros.
    throw new Error(`Asaas retornou HTTP ${resposta.status} na operação ${metodo} ${path.split("?")[0]}.`);
  }
  return dados as T;
}

function dinheiroEmCentavos(v: unknown, campo: string) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 1000000000) throw new Error(`Valor inválido: ${campo}`);
  return Math.round((n + Number.EPSILON) * 100);
}
function reais(c: number) {
  if (!Number.isSafeInteger(c) || c < 0) throw new Error("Valor em centavos inválido.");
  return c / 100;
}
function dataISO(v: Date | string | null | undefined) {
  if (!v) throw new Error("Vencimento ausente.");
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) throw new Error("Vencimento inválido.");
  return d.toISOString().slice(0, 10);
}
function itensValidos(v: unknown): v is Record<"base" | "alunos" | "polos", boolean> {
  return v !== null && typeof v === "object" && !Array.isArray(v) &&
    ["base", "alunos", "polos"].every(k => typeof (v as Record<string, unknown>)[k] === "boolean") &&
    ["base", "alunos", "polos"].some(k => (v as Record<string, boolean>)[k]);
}

async function pagamentosDaAssinatura(assinaturaId: string): Promise<Pagamento[]> {
  if (!ID_USUARIO.test(assinaturaId)) throw new Error("Identificador da assinatura inválido.");
  const todos: Pagamento[] = [];
  for (let i = 0; i < PAGINAS_MAXIMAS; i++) {
    const dados = await chamarAsaas<{ data?: Pagamento[]; hasMore?: boolean }>(
      `/subscriptions/${encodeURIComponent(assinaturaId)}/payments?offset=${i * 100}&limit=100`
    );
    if (!Array.isArray(dados.data)) throw new Error("Asaas não retornou lista válida de cobranças.");
    todos.push(...dados.data);
    if (dados.hasMore !== true) return todos;
  }
  throw new Error("Histórico excede o limite de paginação; operação bloqueada.");
}

export async function verificarCobrancasJaPagas(asaasSubscriptionId: string) {
  const pagamentos = await pagamentosDaAssinatura(asaasSubscriptionId);
  return pagamentos.some(p => ["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"].includes(p.status));
}

export async function executarPromocaoSandbox(id: string): Promise<Resultado> {
  if (!migracaoHabilitada()) {
    return { id, ok: false, executado: false, observacao: "AUTOMACAO_DESABILITADA", alteracoes: 0, problemas: ["MODO_DESABILITADO"] };
  }
  const token = randomUUID();
  const agora = new Date();
  const bloqueadaAte = new Date(agora.getTime() + 5 * 60_000);
  // Lease por solicitação evita que cron e acionamento manual executem simultaneamente.
  const tomada = await prisma.solicitacaoMigracaoPhanyx.updateMany({
    where: { id, status: "ATIVA", OR: [ { sincronizacaoBloqueadaAte: null }, { sincronizacaoBloqueadaAte: { lt: agora } } ] },
    data: { sincronizacaoToken: token, sincronizacaoBloqueadaAte: bloqueadaAte },
  });
  if (tomada.count !== 1) {
    return { id, ok: false, executado: false, observacao: "OCUPADA_OU_INATIVA", alteracoes: 0, problemas: [] };
  }
  let alteracoes = 0;
  try {
    const s = await prisma.solicitacaoMigracaoPhanyx.findUnique({
      where: { id },
      include: {
        assinaturaPhanyx: {
          include: { instituicao: { select: { isentaPagamento: true, ativo: true } } },
        },
        ciclos: { select: { numeroCiclo: true, asaasPaymentId: true, valorPromocional: true } },
      },
    });
    if (!s || !s.assinaturaPhanyx) throw new Error("Vínculo com assinatura ausente.");
    const a = s.assinaturaPhanyx;
    if (a.canceladaEm || a.status === "CANCELADA" || a.status === "CANCELADO") {
      await prisma.solicitacaoMigracaoPhanyx.updateMany({
        where: { id, sincronizacaoToken: token },
        data: { status: "CANCELADA", ultimaSincronizacaoEm: new Date(), ultimoErroSincronizacao: null },
      });
      return { id, ok: true, executado: false, observacao: "ASSINATURA_CANCELADA", alteracoes: 0, problemas: [] };
    }
    if (a.instituicao?.isentaPagamento || a.instituicao?.ativo === false) {
      throw new Error("Cobrança pausada para instituição isenta ou inativa.");
    }
    if (s.assinaturaPhanyxId !== a.id || !s.aprovadaEm || !s.aprovadaPorId || !s.comprovanteChave) throw new Error("Promoção sem aprovação comprovada.");
    if (!a.asaasSubscriptionId || !a.asaasCustomerId || a.asaasCycle !== "MONTHLY") throw new Error("Assinatura Asaas inválida.");
    if (!itensValidos(s.itensElegiveis)) throw new Error("Itens elegíveis não definidos.");
    if (!s.primeiraCobrancaEm || dataISO(s.primeiraCobrancaEm) !== dataISO(a.primeiraCobrancaEm)) throw new Error("Primeira cobrança divergente.");
    if (Number(s.descontoPercentual) !== 70 || s.quantidadeMensalidades !== 12) throw new Error("Política promocional inválida.");

    // Reaproveita o cálculo da rede, mas o patch da Etapa 5 impede que o
    // recálculo normal envie valores integrais durante a promoção.
    await recalcularAssinaturaPhanyx(a.instituicaoId, { sincronizarAsaas: false, motivo: "Migracao promocional" });
    const atual = await prisma.assinaturaPhanyx.findUniqueOrThrow({ where: { id: a.id } });
    const idRemoto = a.asaasSubscriptionId;
    const remoto = await chamarAsaas<AssinaturaRemota>(`/subscriptions/${encodeURIComponent(idRemoto)}`);
    if (remoto.id !== idRemoto || remoto.customer !== a.asaasCustomerId || remoto.cycle !== "MONTHLY" || remoto.status !== "ACTIVE") {
      throw new Error("Dados da assinatura do Asaas não correspondem à PHANYX.");
    }
    const pagamentos = await pagamentosDaAssinatura(idRemoto);
    const unidadesExtras = Math.max(0, atual.polosReferencia - atual.polosInclusosContrato);
    const comps = {
      base: dinheiroEmCentavos(atual.valorBase, "base"),
      alunos: dinheiroEmCentavos(Number(atual.valorPorAluno) * atual.alunosAtivosReferencia, "alunos"),
      polos: dinheiroEmCentavos(Number(atual.valorPorPoloExtra) * unidadesExtras, "polos"),
    };
    const entrada = {
      solicitacao: {
        status: s.status,
        aprovadaEm: s.aprovadaEm,
        aprovadaPorId: s.aprovadaPorId,
        comprovanteChave: s.comprovanteChave,
        assinaturaPhanyxId: s.assinaturaPhanyxId,
        primeiraCobrancaEm: dataISO(s.primeiraCobrancaEm),
        descontoPercentual: Number(s.descontoPercentual),
        quantidadeMensalidades: s.quantidadeMensalidades,
      },
      assinatura: { id: a.id, asaasSubscriptionId: idRemoto, asaasCycle: a.asaasCycle },
      pagamentos: pagamentos.map(p => ({
        id: p.id, subscription: p.subscription, dueDate: p.dueDate,
        status: p.status, valorCentavos: dinheiroEmCentavos(p.value, `cobranca:${p.id}`),
      })),
      componentesCentavos: comps,
      itensElegiveis: s.itensElegiveis,
      historicoCiclos: s.ciclos.map(c => ({
        numeroCiclo: c.numeroCiclo, asaasPaymentId: c.asaasPaymentId,
        valorCobradoCentavos: dinheiroEmCentavos(c.valorPromocional, "historico"),
      })),
    };
    const plano = planejarCobrancas(entrada);
    if (!plano.seguro) {
      await prisma.solicitacaoMigracaoPhanyx.updateMany({
        where: { id, sincronizacaoToken: token },
        data: { ultimaSincronizacaoEm: new Date(), ultimoErroSincronizacao: plano.problemas.join(", ").slice(0, 450) },
      });
      return { id, ok: false, executado: false, observacao: "CONCILIACAO_BLOQUEADA", alteracoes: 0, problemas: plano.problemas };
    }
    const proxima = plano.acoes.find(x => x.tipo === "AJUSTAR_PROXIMAS_COBRANCAS_ASSINATURA");
    if (!proxima) throw new Error("Próximo ciclo não identificado.");
    // Nunca deslocar nextDueDate: verificar que o calendário Asaas está alinhado.
    const proximoCiclo = plano.precos.find(x => x.ciclo === proxima.primeiroCicloNaoGerado);
    if (!proximoCiclo || !remoto.nextDueDate || remoto.nextDueDate !== proximoCiclo.vencimento) {
      throw new Error("Próximo vencimento da assinatura diverge do calendário contratado.");
    }
    // Ajustes por cobrança individual. NUNCA atualizar cobranças pendentes em massa.
    for (const acao of plano.acoes.filter(x => x.tipo === "ALTERAR_COBRANCA_PENDENTE")) {
      if (!acao.paymentId || !ID_USUARIO.test(acao.paymentId)) throw new Error("ID de cobrança inválido.");
      await chamarAsaas(`/payments/${encodeURIComponent(acao.paymentId)}`, "PUT", { value: reais(acao.valorEsperadoCentavos) });
      alteracoes++;
    }
    if (dinheiroEmCentavos(remoto.value, "assinaturaRemota") !== proxima.valorEsperadoCentavos) {
      await chamarAsaas(`/subscriptions/${encodeURIComponent(idRemoto)}`, "PUT", {
        value: reais(proxima.valorEsperadoCentavos), updatePendingPayments: false,
      });
      alteracoes++;
    }
    // Reconsulta a assinatura e TODAS as cobranças para confirmar resultado real.
    const [assinaturaConfirmada, pagamentosConfirmados] = await Promise.all([
      chamarAsaas<AssinaturaRemota>(`/subscriptions/${encodeURIComponent(idRemoto)}`),
      pagamentosDaAssinatura(idRemoto),
    ]);
    if (dinheiroEmCentavos(assinaturaConfirmada.value, "verificacao") !== proxima.valorEsperadoCentavos) {
      throw new Error("Asaas não confirmou valor das próximas cobranças.");
    }
    for (const pagamento of pagamentosConfirmados) {
      const planejada = plano.precos.find(x => x.vencimento === pagamento.dueDate);
      if (!planejada) throw new Error("Cobrança com vencimento fora da recorrência.");
      const existente = s.ciclos.find(x => x.numeroCiclo === planejada.ciclo);
      const centavos = dinheiroEmCentavos(pagamento.value, "pagamentoConfirmado");
      const statusPago = ["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"].includes(pagamento.status);
      const precoHistorico = existente && statusPago ? dinheiroEmCentavos(existente.valorPromocional, "cicloPago") : planejada.pagar;
      if (centavos !== precoHistorico) throw new Error(`Pagamento do ciclo ${planejada.ciclo} continua divergente.`);
      // Apenas os ciclos 1 a 12 pertencem ao histórico promocional; 13+ é preço regular.
      if (planejada.ciclo >= 1 && planejada.ciclo <= 12) {
        await prisma.cicloPromocaoMigracaoPhanyx.upsert({
          where: { solicitacaoId_numeroCiclo: { solicitacaoId: id, numeroCiclo: planejada.ciclo } },
          create: {
            solicitacaoId: id, numeroCiclo: planejada.ciclo,
            dataVencimento: new Date(`${planejada.vencimento}T12:00:00Z`),
            asaasPaymentId: pagamento.id,
            valorRegular: reais(planejada.regular), valorPromocional: reais(centavos),
            status: statusPago ? "PAGO" : "GERADO",
          },
          update: {
            asaasPaymentId: pagamento.id,
            status: statusPago ? "PAGO" : "GERADO",
            // Ciclos pagos preservam os valores originalmente registrados.
            ...(statusPago ? {} : { valorRegular: reais(planejada.regular), valorPromocional: reais(centavos) }),
          },
        });
      }
    }
    const ciclo13 = pagamentosConfirmados.find(p => p.dueDate === plano.precos[12]?.vencimento);
    const ciclo13Pago = ciclo13 && ["CONFIRMED", "RECEIVED", "RECEIVED_IN_CASH"].includes(ciclo13.status);
    const encerrada = Boolean(ciclo13Pago);
    await prisma.solicitacaoMigracaoPhanyx.updateMany({
      where: { id, sincronizacaoToken: token },
      data: { status: encerrada ? "ENCERRADA" : "ATIVA", ultimaSincronizacaoEm: new Date(), ultimoErroSincronizacao: null },
    });
    return { id, ok: true, executado: true, observacao: encerrada ? "ENCERRADA_APOS_CICLO_13" : "SINCRONIZADA", alteracoes, problemas: [] };
  } catch (erro) {
    const descricao = erro instanceof Error ? erro.message.slice(0, 450) : "Falha desconhecida";
    await prisma.solicitacaoMigracaoPhanyx.updateMany({
      where: { id, sincronizacaoToken: token },
      data: { ultimoErroSincronizacao: descricao, ultimaSincronizacaoEm: new Date() },
    }).catch(() => undefined);
    return { id, ok: false, executado: alteracoes > 0, observacao: "FALHA_CONCILIACAO", alteracoes, problemas: [descricao] };
  } finally {
    await prisma.solicitacaoMigracaoPhanyx.updateMany({
      where: { id, sincronizacaoToken: token },
      data: { sincronizacaoToken: null, sincronizacaoBloqueadaAte: null },
    }).catch(() => undefined);
  }
}

// Nome genérico para novas rotas; alias antigo preservado nos testes existentes.
export const executarPromocaoMigracao = executarPromocaoSandbox;
