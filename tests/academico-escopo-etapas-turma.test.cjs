const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const Module = require("node:module");

const filename = require.resolve(
  "../lib/academico/escopo-etapas-turma.ts"
);

const compiled = ts.transpileModule(
  fs.readFileSync(filename, "utf8"),
  {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    }
  }
).outputText;

const loaded = new Module(filename, module);
loaded.filename = filename;
loaded._compile(compiled, filename);

const {
  situacaoEtapaOferta,
  ofertaDisponivelParaOperacao,
  ofertaDisponivelParaConsulta
} = loaded.exports;

test("classifica oferta de semestre anterior como historica", () => {
  assert.equal(situacaoEtapaOferta(3, 1), "HISTORICA");
});

test("classifica oferta do semestre atual como vigente", () => {
  assert.equal(situacaoEtapaOferta(3, 3), "VIGENTE");
});

test("classifica oferta de semestre posterior como futura", () => {
  assert.equal(situacaoEtapaOferta(3, 4), "FUTURA");
});

test("preserva compatibilidade com ofertas legadas", () => {
  assert.equal(situacaoEtapaOferta(null, null), "LEGADA");
  assert.equal(situacaoEtapaOferta(3, null), "LEGADA");
});

test("ofertas futuras nao ficam disponiveis para operacao", () => {
  assert.equal(ofertaDisponivelParaOperacao(3, 4), false);
});

test("ofertas futuras nao ficam disponiveis para consulta comum", () => {
  assert.equal(ofertaDisponivelParaConsulta(3, 4), false);
});

test("ofertas historicas permanecem disponiveis para consulta", () => {
  assert.equal(ofertaDisponivelParaConsulta(3, 1), true);
});

test("ofertas historicas nao permitem operacoes correntes", () => {
  assert.equal(ofertaDisponivelParaOperacao(3, 1), false);
});

test("ofertas vigentes permitem consulta e operacao", () => {
  assert.equal(ofertaDisponivelParaConsulta(3, 3), true);
  assert.equal(ofertaDisponivelParaOperacao(3, 3), true);
});

test("ofertas legadas preservam o comportamento anterior", () => {
  assert.equal(ofertaDisponivelParaConsulta(null, null), true);
  assert.equal(ofertaDisponivelParaOperacao(null, null), true);
});

test("classificacao funciona em cursos de longa duracao", () => {
  assert.equal(situacaoEtapaOferta(10, 9), "HISTORICA");
  assert.equal(situacaoEtapaOferta(10, 10), "VIGENTE");
  assert.equal(situacaoEtapaOferta(10, 11), "FUTURA");
});

