const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

function carregar(fetch = async () => { throw new Error("Acesso externo inesperado"); }, env = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync("lib/financeiro/pluggy-pix.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, {
    exports, require: (nome) => nome === "server-only" ? {} : require(nome),
    fetch, URL, Buffer, AbortSignal,
    process: { env },
  });
  return exports;
}

const id = "104a8882-6aad-4656-a63d-37b235542c12";
const pedidoId = "5dabac51-e039-4ad2-913b-be4834de27f0";
const clienteId = "INSCRICAO-TESTE_PIX1";
const recebedor = { id, type: "BANK_ACCOUNT", taxNumber: "00123456000114",
  paymentInstitution: { compe: "260" }, account: { branch: "0001", number: "987652", type: "CHECKING_ACCOUNT" } };
const conta = { bancoCodigo: "260", agencia: "1", conta: "98765", contaDigito: "2", titularDocumento: "00.123.456/0001-14" };
const pagamento = { id: pedidoId, isSandbox: false, amount: 49.9, clientPaymentId: clienteId,
  recipient: recebedor, status: "COMPLETED", paymentUrl: "https://pay.pluggy.ai/" + pedidoId };
const credenciais = { PLUGGY_CLIENT_ID: "cliente-ficticio", PLUGGY_CLIENT_SECRET: "segredo-ficticio", PLUGGY_PIX_WEBHOOK_SECRET: "x".repeat(32) };

test("vincula recebedor Pluggy somente à conta cadastrada com banco, agência, número e titular coincidentes", () => {
  const pix = carregar();
  assert.equal(pix.idRecebedorPixOpenFinance("pluggy:" + id), id);
  assert.equal(pix.idRecebedorPixOpenFinance("asaas:" + id), null);
  assert.throws(() => pix.idRecebedorPixOpenFinance("pluggy:incorreto"));
  const destino = pix.validarRecebedorPixOpenFinance(id, conta, recebedor);
  assert.match(destino, /^[0-9a-f]{64}$/);
  for (const divergencia of [{ bancoCodigo: "001" }, { agencia: "2" }, { conta: "98764" }, { contaDigito: "3" }, { titularDocumento: "00123456000214" }]) {
    assert.throws(() => pix.validarRecebedorPixOpenFinance(id, { ...conta, ...divergencia }, recebedor));
  }
});

test("a confirmação exige conta, produção, referência original, valor e id da solicitação", () => {
  const pix = carregar();
  const esperado = { solicitacaoId: pedidoId, destino: pix.validarRecebedorPixOpenFinance(id, conta, recebedor),
    recebedorId: id, referencia: clienteId, centavos: 4990 };
  assert.equal(pix.verificarSolicitacaoPixOpenFinance(pagamento, esperado), "COMPLETED");
  for (const divergencia of [{ isSandbox: true }, { amount: 49.91 }, { clientPaymentId: "pedido-alheio" }, { id },
    { recipient: { ...recebedor, account: { ...recebedor.account, number: "10000" } } }]) {
    assert.throws(() => pix.verificarSolicitacaoPixOpenFinance({ ...pagamento, ...divergencia }, esperado));
  }
  assert.equal(pix.verificarSolicitacaoPixOpenFinance({ ...pagamento, status: "IN_PROGRESS" }, esperado), "IN_PROGRESS");
});

test("só gera cobranças na API de produção e só aceita links oficiais", async () => {
  const calls = [];
  const pix = carregar(async (url, args) => {
    calls.push({ url, args });
    return { ok: true, json: async () => calls.length === 1 ? { apiKey: "key" } : pagamento };
  }, credenciais);
  const api = await pix.criarClientePixOpenFinance();
  await api.criarSolicitacao({ amount: 49.9, recipientId: id, clientPaymentId: clienteId, description: "Curso" });
  assert.equal(calls[0].url, "https://api.pluggy.ai/auth");
  assert.equal(calls[1].url, "https://api.pluggy.ai/payments/requests");
  assert.equal(calls[1].args.headers["X-API-KEY"], "key");
  assert.equal(JSON.parse(calls[1].args.body).isSandbox, false);
  assert.equal(pix.linkPixOpenFinance(pagamento.paymentUrl, pedidoId), pagamento.paymentUrl);
  assert.throws(() => pix.linkPixOpenFinance("https://outro.example.invalid/" + pedidoId, pedidoId));
  await assert.rejects(() => carregar(undefined, { ...credenciais, VERCEL_ENV: "preview" }).criarClientePixOpenFinance());
});

test("o webhook só aceita o segredo configurado e o formato documentado", () => {
  const pix = carregar(undefined, credenciais);
  assert.equal(pix.autenticarWebhookPixOpenFinance("segredo-errado"), false);
  assert.equal(pix.autenticarWebhookPixOpenFinance(credenciais.PLUGGY_PIX_WEBHOOK_SECRET), true);
  assert.equal(pix.solicitacaoEventoPixOpenFinance({ event: "payment_intent/completed", paymentRequestId: pedidoId }), pedidoId);
  assert.equal(pix.solicitacaoEventoPixOpenFinance({ event: "payment_request/updated", paymentRequestId: "inválido" }), null);
  assert.equal(pix.solicitacaoEventoPixOpenFinance({ event: "transactions/updated", paymentRequestId: pedidoId }), null);
});

function carregarCheckout({ api, prisma, confirmar, reservar = async () => {} }) {
  const exports = {};
  const pluggy = carregar(undefined, credenciais);
  const dependencias = {
    "server-only": {},
    "@/lib/financeiro/pluggy-pix": { ...pluggy, criarClientePixOpenFinance: async () => api },
    "@/lib/prisma": { prisma },
    "./profetas-menores-compensacao": { confirmarPixOpenFinanceProfetasMenores: confirmar },
    "./profetas-menores-inscricao": { reservarVagaProfetasMenores: reservar },
    "./profetas-menores-oferta": { OFERTA_PROFETAS_MENORES: { curso: "Curso fictício", origem: "ORIGEM_FICTICIA" } },
  };
  const { outputText } = ts.transpileModule(fs.readFileSync("lib/ibe/profetas-menores-pix-open-finance.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, {
    exports, require: (nome) => dependencias[nome] ?? require(nome), process: { env: { IBE_INSTITUICAO_ID: "1" } },
    console, Math, Date,
  });
  return exports;
}

test("checkout guarda a conta e o pedido externo antes de liberar o link e preserva a referência privada", async () => {
  const eventos = [];
  const pedido = { id: "id-local", instituicaoId: 1, valorTotal: 49.90, externalReference: "referencia-privada-do-aluno" };
  const contaAtual = { ...conta, id: 22, ativa: true, instituicaoId: 1, moeda: "BRL",
    paisBanco: "BR", ambienteIntegracao: "PRODUCAO", provedor: "MANUAL" };
  let enviado;
  let salvo;
  const api = {
    consultarRecebedor: async () => recebedor,
    criarSolicitacao: async (dados) => {
      eventos.push("criar");
      enviado = dados;
      return { ...pagamento, clientPaymentId: dados.clientPaymentId, status: "CREATED" };
    },
  };
  const prisma = {
    $transaction: async (fn) => fn({
      matriculaOnlineIbe: { updateMany: async () => ({ count: 1 }) },
      matriculaOnlineIbePagamento: { create: async ({ data }) => { salvo = data; } },
    }),
  };
  const fluxo = carregarCheckout({ api, prisma, reservar: async () => { eventos.push("reservar"); } });
  await fluxo.prepararPixOpenFinanceProfetasMenores(pedido, contaAtual, id);
  assert.deepEqual(eventos, ["reservar", "criar"]);
  assert.equal(enviado.amount, 49.9);
  assert.equal(enviado.recipientId, id);
  assert.equal(JSON.stringify(enviado).includes(pedido.externalReference), false);
  assert.equal(salvo.checkoutUrl, pagamento.paymentUrl);
  assert.equal(salvo.contaRecebimentoId, 22);
  assert.equal(salvo.instituicaoRecebimentoId, 1);
  assert.equal(salvo.pixOpenFinance.create.solicitacaoId, pagamento.id);
  assert.equal(salvo.externalReference, enviado.clientPaymentId);
  assert.equal(salvo.status, "AGUARDANDO_PAGAMENTO");
});

test("evento só efetiva após consulta oficial e conserva o escopo institucional do pedido", async () => {
  let estado = "IN_PROGRESS";
  let valor = 49.9;
  const baixas = [];
  const destino = carregar().validarRecebedorPixOpenFinance(id, conta, recebedor);
  const fluxo = carregarCheckout({
    api: { consultarSolicitacao: async () => ({ ...pagamento, amount: valor, status: estado }) },
    prisma: { matriculaOnlineIbePixOpenFinance: { findFirst: async ({ where }) => {
      assert.equal(where.solicitacaoId, pedidoId);
      assert.equal(where.pagamento.instituicaoRecebimentoId, 1);
      assert.equal(where.pagamento.matriculaOnlineIbe.instituicaoId, 1);
      assert.equal(where.pagamento.matriculaOnlineIbe.origem, "ORIGEM_FICTICIA");
      return { solicitacaoId: pedidoId, recebedorId: id, destino, pagamento: {
        id: "pago", contaRecebimentoId: 22, instituicaoRecebimentoId: 1, externalReference: clienteId, valor: 49.9,
      } };
    } } },
    confirmar: async (parte, dados) => baixas.push({ parte, dados }),
  });
  await fluxo.processarPixOpenFinanceProfetasMenores(pedidoId);
  assert.equal(baixas.length, 0);
  estado = "COMPLETED";
  valor = 79.9;
  await assert.rejects(() => fluxo.processarPixOpenFinanceProfetasMenores(pedidoId));
  assert.equal(baixas.length, 0);
  valor = 49.9;
  await fluxo.processarPixOpenFinanceProfetasMenores(pedidoId);
  assert.equal(baixas.length, 1);
  assert.equal(baixas[0].dados.contaId, 22);
  assert.equal(baixas[0].dados.referencia, pedidoId);
});
