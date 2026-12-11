import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

export const TIPO_PIX_OPEN_FINANCE = "PLUGGY_PIX";
const API_PLUGGY = "https://api.pluggy.ai";
const SITE_PAGAMENTO = "https://pay.pluggy.ai";

type RecebedorPluggy = {
  id?: string;
  type?: string;
  taxNumber?: string;
  paymentInstitution?: { compe?: string };
  account?: { branch?: string; number?: string };
};

type ContaRecebedora = {
  titularDocumento: string | null;
  bancoCodigo: string | null;
  agencia: string | null;
  conta: string | null;
  contaDigito: string | null;
};

type SolicitacaoPluggy = {
  id?: string;
  clientPaymentId?: string;
  isSandbox?: boolean;
  amount?: number;
  recipient?: RecebedorPluggy | null;
  status?: string;
  paymentUrl?: string;
};

type SolicitacaoEsperada = {
  solicitacaoId: string;
  recebedorId: string;
  destino: string;
  referencia: string;
  centavos: number;
};

export function idPluggy(valor: unknown): valor is string {
  return typeof valor === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(valor);
}

export function idRecebedorPixOpenFinance(valor?: string | null) {
  if (!valor?.startsWith("pluggy:")) return null;
  const id = valor.slice("pluggy:".length);
  if (!idPluggy(id)) throw new Error("RECEBEDOR_OPEN_FINANCE_INVALIDO");
  return id.toLowerCase();
}

function normalizarDestino(dados: {
  documento?: string | null;
  banco?: string | null;
  agencia?: string | null;
  conta?: string | null;
}) {
  const documento = dados.documento?.replace(/[^\d]/g, "");
  const banco = dados.banco?.trim().replace(/^0+(?=\d)/, "");
  const agencia = dados.agencia?.replace(/[ .-]/g, "").replace(/^0+(?=\d)/, "");
  const conta = dados.conta?.toUpperCase().replace(/[ .-]/g, "").replace(/^0+(?=\d)/, "");
  if (!documento || !/^(?:\d{11}|\d{14})$/.test(documento) || !banco || !/^\d{1,3}$/.test(banco) ||
      !agencia || !/^\d+$/.test(agencia) || !conta || !/^\d+X?$/.test(conta)) {
    throw new Error("DESTINO_OPEN_FINANCE_INCOMPLETO");
  }
  return [documento, banco, agencia, conta].join("|");
}

function dadosRecebedor(recebedor: RecebedorPluggy | null | undefined, esperado: string) {
  if (recebedor?.type !== "BANK_ACCOUNT" || recebedor.id !== esperado) {
    throw new Error("RECEBEDOR_OPEN_FINANCE_DIVERGENTE");
  }
  return normalizarDestino({
    documento: recebedor.taxNumber,
    banco: recebedor.paymentInstitution?.compe,
    agencia: recebedor.account?.branch,
    conta: recebedor.account?.number,
  });
}

function hashDestino(dados: string) {
  return createHash("sha256").update(dados).digest("hex");
}

export function validarRecebedorPixOpenFinance(id: string, conta: ContaRecebedora, recebedor: RecebedorPluggy) {
  const registrado = normalizarDestino({
    documento: conta.titularDocumento,
    banco: conta.bancoCodigo,
    agencia: conta.agencia,
    conta: conta.conta ? conta.conta + (conta.contaDigito ?? "") : null,
  });
  if (dadosRecebedor(recebedor, id) !== registrado) throw new Error("CONTA_OPEN_FINANCE_DIVERGENTE");
  return hashDestino(registrado);
}

export function verificarSolicitacaoPixOpenFinance(solicitacao: SolicitacaoPluggy, esperado: SolicitacaoEsperada) {
  if (solicitacao.id !== esperado.solicitacaoId || solicitacao.isSandbox !== false ||
      solicitacao.clientPaymentId !== esperado.referencia || solicitacao.amount !== esperado.centavos / 100 ||
      hashDestino(dadosRecebedor(solicitacao.recipient, esperado.recebedorId)) !== esperado.destino) {
    throw new Error("SOLICITACAO_OPEN_FINANCE_DIVERGENTE");
  }
  return solicitacao.status;
}

export function linkPixOpenFinance(valor: string | undefined, solicitacaoId: string) {
  if (!valor || !idPluggy(solicitacaoId)) throw new Error("LINK_OPEN_FINANCE_INVALIDO");
  const link = new URL(valor);
  if (link.origin !== SITE_PAGAMENTO || link.pathname !== `/${solicitacaoId}` || link.username || link.password) {
    throw new Error("LINK_OPEN_FINANCE_INVALIDO");
  }
  return link.href;
}

export function pixOpenFinanceHabilitado() {
  return process.env.VERCEL_ENV !== "preview" && Boolean(
    process.env.PLUGGY_CLIENT_ID && process.env.PLUGGY_CLIENT_SECRET &&
    (process.env.PLUGGY_PIX_WEBHOOK_SECRET?.length ?? 0) >= 32
  );
}

export function autenticarWebhookPixOpenFinance(informado: string | null) {
  if (!pixOpenFinanceHabilitado() || !informado) return false;
  const recebido = Buffer.from(informado);
  const esperado = Buffer.from(process.env.PLUGGY_PIX_WEBHOOK_SECRET!);
  return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
}

export function solicitacaoEventoPixOpenFinance(dados: { event?: unknown; paymentRequestId?: unknown } | null) {
  if (!dados || (dados.event !== "payment_request/updated" && dados.event !== "payment_intent/completed") ||
      !idPluggy(dados.paymentRequestId)) return null;
  return dados.paymentRequestId;
}

async function consultarPluggy<T>(caminho: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_PLUGGY + caminho, {
    ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error("API_OPEN_FINANCE_INDISPONIVEL");
  return res.json();
}

export async function criarClientePixOpenFinance() {
  if (!pixOpenFinanceHabilitado()) throw new Error("PIX_OPEN_FINANCE_NAO_CONFIGURADO");
  const auth = await consultarPluggy<{ apiKey?: string }>("/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId: process.env.PLUGGY_CLIENT_ID, clientSecret: process.env.PLUGGY_CLIENT_SECRET }),
  });
  if (!auth.apiKey) throw new Error("CREDENCIAL_OPEN_FINANCE_INVALIDA");
  const headers = { "X-API-KEY": auth.apiKey, "Content-Type": "application/json" };
  return {
    consultarRecebedor(id: string) {
      return consultarPluggy<RecebedorPluggy>(`/payments/recipients/${encodeURIComponent(id)}`, { headers });
    },
    criarSolicitacao(dados: {
      amount: number;
      recipientId: string;
      clientPaymentId: string;
      description: string;
    }) {
      return consultarPluggy<SolicitacaoPluggy>("/payments/requests", {
        method: "POST", headers, body: JSON.stringify({ ...dados, isSandbox: false }),
      });
    },
    consultarSolicitacao(id: string) {
      return consultarPluggy<SolicitacaoPluggy>(`/payments/requests/${encodeURIComponent(id)}`, { headers });
    },
  };
}
