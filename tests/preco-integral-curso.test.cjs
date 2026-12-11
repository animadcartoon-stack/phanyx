const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const resolver = Module._resolveFilename;
Module._resolveFilename = function (id, parent, ...args) {
  return resolver.call(this, id.startsWith("@/") ? path.resolve(__dirname, "..", id.slice(2)) : id, parent, ...args);
};
Module._extensions[".ts"] = Module._extensions[".tsx"] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
}).outputText, file);

const p = require("../lib/matriculas/preco-integral-curso.ts");
const { selecionarPlanoContratado, congelarPlanoContratado, validarValoresRecebidosDoPlano } = require("../lib/matriculas/plano-contratado.ts");
const { montarDadosAnuidadeContrato } = require("../lib/contratos/anuidade-contrato.ts");
const normalizar = (input = {}) => p.normalizarPrecoIntegralCurso({
  valorIntegral: "3600.00", tipoDesconto: "PERCENTUAL", desconto: "10", quantidadeMensalidades: "12", ...input,
});
const data = new Date("2026-12-09T12:00:00Z");

test("percentual e valor fixo geram o mesmo total e mantêm a taxa separada", () => {
  assert.equal(p.cotarPrecoIntegralCurso(normalizar()).valorFinalCentavos, 324000);
  const oferta = normalizar({ valorIntegral: "1680", tipoDesconto: "VALOR", desconto: "1630,10" });
  const avista = p.cotarPrecoIntegralCurso(oferta, 12.50);
  assert.deepEqual(avista, { valorIntegralCentavos: 168000, tipoDesconto: "VALOR", percentualDesconto: null, descontoCentavos: 163010, valorFinalCentavos: 4990, taxaSeparadaCentavos: 1250, totalCentavos: 6240 });
});

test("centavos da divisão fecham no total e o plano antigo continua opcional", () => {
  const oferta = normalizar({ valorIntegral: "100", desconto: "0", quantidadeMensalidades: "3" });
  assert.equal(selecionarPlanoContratado(null, null, oferta, 20), null);
  const selecionado = selecionarPlanoContratado(null, p.PLANO_PRECO_INTEGRAL_MENSAL, oferta, 20);
  validarValoresRecebidosDoPlano(selecionado, { valorMatricula: 20, valorMensalidade: 33.33, quantidadeParcelas: 3 });
  assert.throws(() => validarValoresRecebidosDoPlano(selecionado, { valorMatricula: 0 }));
  const snapshot = congelarPlanoContratado(selecionado, 38, data);
  assert.deepEqual(snapshot.parcelasExigiveisCentavos, [3333, 3333, 3334]);
  assert.equal(snapshot.totalCentavos, 10000);
  assert.equal(snapshot.precoIntegral.totalCentavos, 12000);
});

test("cotação inválida ou de valor zero é rejeitada e mês vazio mantém apenas à vista", () => {
  for (const input of [{ desconto: "101" }, { tipoDesconto: "VALOR", desconto: "3600.01" }, { desconto: "100" }, { quantidadeMensalidades: "1.5" }, { quantidadeMensalidades: "121" }, { valorIntegral: "0.01", quantidadeMensalidades: "2" }]) {
    assert.throws(() => normalizar(input));
  }
  assert.equal(p.normalizarPrecoIntegralCurso(null), null);
  assert.deepEqual(p.opcoesPrecoIntegralCurso(normalizar({ quantidadeMensalidades: "" }), 0).map(p => p.plano.id), [p.PLANO_PRECO_INTEGRAL_AVISTA]);
});

test("contrato usa o preço congelado, o desconto comercial e a taxa separada", () => {
  const selecionado = selecionarPlanoContratado(null, p.PLANO_PRECO_INTEGRAL_MENSAL, normalizar(), 45);
  const snapshot = congelarPlanoContratado(selecionado, 38, data);
  const contrato = montarDadosAnuidadeContrato("{{baseAnuidade}} {{descontoComercialAnuidade}} {{totalAnuidadeContratual}} {{textoMatriculaAnuidade}}", {
    planoPagamentoContratado: snapshot, valorMatricula: 45,
  });
  assert.equal(contrato.pendencia, null);
  assert.match(contrato.valores.baseAnuidade, /3\.600,00/);
  assert.match(contrato.valores.descontoComercialAnuidade, /360,00/);
  assert.match(contrato.valores.totalAnuidadeContratual, /3\.285,00/);
  assert.match(contrato.valores.textoMatriculaAnuidade, /taxa de matrícula.*45,00/);
});

test("confere a cotação pública de forma exata e usa a taxa gravada ao congelar o pagamento", () => {
  const cotacao = p.cotarPrecoIntegralCurso(normalizar(), 30);
  assert.equal(p.chaveCotacaoPrecoIntegral(cotacao), p.chaveCotacaoPrecoIntegral({ ...cotacao }));
  assert.notEqual(p.chaveCotacaoPrecoIntegral(cotacao), p.chaveCotacaoPrecoIntegral(p.cotarPrecoIntegralCurso(normalizar(), 31)));
  const plano = p.planoPrecoIntegralAVista(cotacao);
  const snapshot = congelarPlanoContratado(plano, 38, data);
  assert.equal(snapshot.precoIntegral.taxaSeparadaCentavos, 3000);
  assert.deepEqual(snapshot.parcelasCentavos, [324000]);
});

test("os checkouts conferem a cotação no servidor e gravam somente o preço que o aluno aceitou", async () => {
  const carregar = Module._load;
  const configuracao = { valorIntegral: "1680", tipoDesconto: "VALOR", desconto: "1630.10", quantidadeMensalidades: null };
  const materia = { id: 741, nome: "Disciplina de teste", ativo: true, prerequisitosDaDisciplina: [] };
  const curso = {
    id: 38, instituicaoId: 1, valorMatricula: 0, precoIntegral: configuracao,
    semestres: [{ numero: 1, disciplinas: [{ disciplina: materia }] }],
  };
  const preMatriculas = [];
  const db = {
    curso: { findFirst: async ({ where }) => { assert.equal(where.instituicaoId, 1); return curso; } },
    polo: { findFirst: async ({ where }) => { assert.equal(where.instituicaoId, 1); assert.equal(where.id, 6); return { moedaPadrao: null }; } },
    configuracaoInstituicao: { findUnique: async ({ where }) => { assert.equal(where.instituicaoId, 1); return { moedaPadrao: null }; } },
    disciplina: { findMany: async () => [] },
    matriculaOnlineIbe: { create: async ({ data }) => { preMatriculas.push(data); } },
  };
  Module._load = function (id, parent, ...args) {
    if (id === "@/lib/prisma") return { prisma: db };
    if (id === "@/lib/ibe/profetas-menores-inscricao") return {
      ErroInscricaoProfetasMenores: class extends Error {
        constructor(msg, status = 409) { super(msg); this.status = status; }
      },
      obterTurmaProfetasMenores: async () => ({ curso, cursoId: 38, instituicaoId: 1, id: 51, poloId: 6, disciplinasIds: [741] }),
      verificarOfertaProfetasMenoresAberta: () => {},
      verificarCadastroProfetasMenores: async () => {},
      validarCpfProfetasMenores: () => true,
    };
    if (id === "next/server") return { NextResponse: Response };
    return carregar.call(this, id, parent, ...args);
  };
  try {
    const bacharel = require("../app/api/ibe/matricula/route.ts");
    const profetas = require("../app/api/ibe/profetas-menores/matricula/route.ts");
    const entrada = {
      nome: "Pessoa de Teste", email: "teste@example.com", whatsapp: "48900000000", cpf: "00000000000",
      ciente: true, disciplinas: [741], modulosCompletos: [1],
    };
    const req = (body) => new Request("https://example.com/api/matricula", { method: "POST", body: JSON.stringify(body) });
    const cotacao = p.cotarPrecoIntegralCurso(p.normalizarPrecoIntegralCurso(configuracao));
    const precoCotacao = p.chaveCotacaoPrecoIntegral(cotacao);
    assert.equal((await bacharel.POST(req(entrada))).status, 409);
    assert.equal((await profetas.POST(req({ ...entrada, precoCotacao: "desatualizado" }))).status, 409);
    assert.equal(preMatriculas.length, 0);
    assert.equal((await bacharel.POST(req({ ...entrada, precoCotacao }))).status, 200);
    assert.equal((await profetas.POST(req({ ...entrada, precoCotacao }))).status, 201);
    for (const inscricao of preMatriculas) {
      assert.equal(inscricao.moeda, "BRL");
      assert.equal(inscricao.valorTotal, 49.9);
      assert.equal(inscricao.precoIntegralContratado.cursoId, 38);
      assert.deepEqual(p.lerPrecoIntegralOnline(inscricao.precoIntegralContratado, inscricao.valorTotal)?.cotacao, cotacao);
    }
    assert.equal((await bacharel.POST(req({ ...entrada, modulosCompletos: [] }))).status, 200);
    assert.equal(preMatriculas.at(-1).valorTotal, 110);
    assert.equal(preMatriculas.at(-1).precoIntegralContratado, undefined);
    curso.moeda = "USD";
    const antes = preMatriculas.length;
    assert.equal((await bacharel.POST(req({ ...entrada, precoCotacao }))).status, 409);
    assert.equal((await profetas.POST(req({ ...entrada, precoCotacao }))).status, 409);
    assert.equal(preMatriculas.length, antes);
  } finally {
    Module._load = carregar;
  }
});

test("a cláusula financeira aparece no contrato e usa parcelas do registro aceito", async () => {
  const carregar = Module._load;
  const mensagens = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../messages/pt-BR.json"), "utf8")).CourseFullPrice;
  Module._load = function (id, parent, ...args) {
    if (id === "next-intl/server") return {
      getTranslations: async () => (key, values = {}) => mensagens[key].replace(/\{(\w+)\}/g, (_, nome) => values[nome]),
    };
    return carregar.call(this, id, parent, ...args);
  };
  try {
    const { anexarResumoPrecoIntegral } = require("../lib/contratos/resumo-preco-integral.ts");
    const oferta = normalizar({ valorIntegral: "100", tipoDesconto: "VALOR", desconto: "0.50", quantidadeMensalidades: "3" });
    const snapshot = congelarPlanoContratado(selecionarPlanoContratado(null, p.PLANO_PRECO_INTEGRAL_MENSAL, oferta, 20), 38, data);
    const html = await anexarResumoPrecoIntegral("<body><p>Contrato</p></body>", snapshot);
    assert.match(html, /Valor integral do curso.*100,00/);
    assert.match(html, /Desconto comercial.*0,50/);
    assert.match(html, /Valor final do curso.*99,50/);
    assert.match(html, /1 × R\$\s*33,16 \+ 2 × R\$\s*33,17/);
    assert.match(html, /Total a pagar.*119,50/);
    assert.match(html, /<\/section><\/body>/);
    assert.equal(await anexarResumoPrecoIntegral("<p>Contrato legado</p>", null), "<p>Contrato legado</p>");
    await assert.rejects(anexarResumoPrecoIntegral("", { ...snapshot, parcelasExigiveisCentavos: [1] }), /diverge/);
  } finally {
    Module._load = carregar;
  }
});

test("a forma escolhida no cadastro limita o plano nas novas matrículas administrativas", () => {
  const ids = (oferta) => p.opcoesPrecoIntegralCurso(oferta, 0).map(opcao => opcao.plano.id);
  const unica = normalizar({ formaCobranca: "UNICO" });
  const mensal = normalizar({ formaCobranca: "MENSAL" });
  assert.equal(unica.quantidadeMensalidades, null);
  assert.deepEqual(ids(unica), [p.PLANO_PRECO_INTEGRAL_AVISTA]);
  assert.deepEqual(ids(mensal), [p.PLANO_PRECO_INTEGRAL_MENSAL]);
  assert.deepEqual(ids(normalizar()), [p.PLANO_PRECO_INTEGRAL_AVISTA, p.PLANO_PRECO_INTEGRAL_MENSAL]);
  assert.throws(() => selecionarPlanoContratado(null, p.PLANO_PRECO_INTEGRAL_AVISTA, mensal, 0));
  assert.equal(selecionarPlanoContratado(null, p.PLANO_PRECO_INTEGRAL_MENSAL, mensal, 0).plano.valorParcela, "270.00");
  assert.throws(() => normalizar({ formaCobranca: "MENSAL", quantidadeMensalidades: "" }));
  assert.throws(() => normalizar({ formaCobranca: "OUTRA" }));
  assert.deepEqual(p.cotarPrecoIntegralCurso(unica), p.cotarPrecoIntegralCurso(mensal));
});

test("o cadastro mostra preço normal e preço promocional sem somar a taxa de matrícula", () => {
  const carregar = Module._load;
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const mensagens = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../messages/pt-BR.json"), "utf8")).CourseFullPrice;
  Module._load = function (id, parent, ...args) {
    if (id === "next-intl") return {
      useLocale: () => "pt-BR",
      useTranslations: () => (key, values = {}) => mensagens[key].replace(/\{(\w+)\}/g, (_, nome) => values[nome]),
    };
    return carregar.call(this, id, parent, ...args);
  };
  try {
    const Campos = require("../components/admin/CamposPrecoIntegralCurso.tsx").default;
    const mostrar = (formaCobranca) => renderToStaticMarkup(React.createElement(Campos, {
      preco: { valorIntegral: "3600", tipoDesconto: "PERCENTUAL", desconto: "10", quantidadeMensalidades: "12", formaCobranca },
      taxa: "35", quantidadeParcelas: "12", onChange() {},
    }));
    const unica = mostrar("UNICO");
    assert.match(unica, /Preço normal do curso/);
    assert.match(unica, /Preço promocional a cobrar: R\$\s*3\.240,00/);
    assert.doesNotMatch(unica, /Quantidade de mensalidades|R\$\s*3\.275,00/);
    const mensal = mostrar("MENSAL");
    assert.match(mensal, /Quantidade de mensalidades/);
    assert.match(mensal, /12 × R\$\s*270,00/);
  } finally {
    Module._load = carregar;
  }
});
