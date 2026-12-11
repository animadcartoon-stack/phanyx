const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const read = rel => fs.readFileSync(path.join(root, rel), "utf8");
const modules = new Map();
function load(rel) {
  if (modules.has(rel)) return modules.get(rel).exports;
  const m = { exports: {} };
  modules.set(rel, m);
  const js = ts.transpileModule(read(rel + ".ts"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("require", "module", "exports", js)(
    id => id.startsWith("@/") ? load(id.slice(2)) : id.startsWith(".") ? load(path.posix.normalize(path.posix.join(path.posix.dirname(rel), id))) : require(id),
    m, m.exports,
  );
  return m.exports;
}

test("todo o catálogo tem tag pública em inglês e mantém o mesmo valor em português", () => {
  const { getInternationalDocumentTagKey, getLegacyDocumentTagKey, replaceDocumentTags } = load("lib/documentos/tags-documentos");
  const catalogo = read("app/admin/documentos/templates/page.tsx").split("const todasAsTags = [")[1].split("];")[0];
  const tags = [...catalogo.matchAll(/"{{(\w+)}}"/g)].map(m => m[1]);
  const chaves = new Set();
  for (const entrada of tags) {
    const publica = getInternationalDocumentTagKey(entrada);
    assert.notEqual(publica, entrada);
    assert.equal(getLegacyDocumentTagKey(publica), entrada);
    assert.equal(chaves.has(publica), false, publica);
    chaves.add(publica);
    assert.equal(replaceDocumentTags(`{{${entrada}}}:{{ ${publica} }}`, { [entrada]: "LAB" }), "LAB:LAB");
  }
});

test("prévia e cláusulas de bolsa usam a moeda configurada, não presumem BRL", () => {
  const { montarValoresPreviewDocumento } = load("lib/documentos/variaveis-preview-documento");
  const { montarDadosBolsaDocumento } = load("lib/documentos/bolsa-documento");
  const br = montarValoresPreviewDocumento({ __documentLocale: "pt-BR" });
  assert.match(br.valorContrato, /R\$/);
  for (const locale of ["pt-BR","pt-PT","en-US","es-ES","fr-FR"]) {
    const preview = montarValoresPreviewDocumento({ __documentLocale: locale, moedaPadrao: "EUR" });
    assert.match(preview.valorContrato, /€/);
    assert.match(preview.valorMatricula, /€/);
    assert.ok(preview.dataNascimentoAluno.includes("2001"));
    const bolsa = montarDadosBolsaDocumento({ moeda:"EUR", valorMensalidade: 150, bolsaPercentual: 10 }, locale);
    assert.match(bolsa.valorMensalidadeComBolsa, /€/);
    assert.doesNotMatch(bolsa.valorMensalidadeComBolsa, /R\$/);
  }
});

test("histórico agrupa disciplinas e não usa nota de prova ou status informal para inventar aprovação", () => {
  const { valoresHistoricoTemplate } = load("lib/documentos/historico-template");
  const turma = 4;
  const itens = [
    { turmaId: turma, disciplinaId: 1, status: "EM_CURSO", disciplina: { nome: "Algebra", semestre: 2, cargaHoraria: 32 } },
    { turmaId: turma, disciplinaId: 2, status: "CONCLUIDO", disciplina: { nome: "Geography", semestre: 1, cargaHoraria: 60 } },
  ];
  const valores = valoresHistoricoTemplate(itens, [{ turmaId: turma, disciplinaId: 1, situacao: "APROVADO" }], "en-US");
  assert.equal(valores.disciplinasPorSemestre, "Semester 1\n- Geography\n\nSemester 2\n- Algebra");
  assert.equal(valores.haTotalAprovada, "32 h");
  assert.equal(valoresHistoricoTemplate(itens, [], "pt-PT").haTotalAprovada, "—");
});

test("PDF guarda padrão antigo e localiza validação, paginação e duas vias em novos documentos", () => {
  const { montarRenderizacaoDocumento } = load("lib/documentos/renderizador-template-documento");
  const base = { conteudo: "<p>LAB</p>", instituicao: { nome: "LAB" }, formatoImpressao: "A4_INTEIRA", mostrarValidacao: true, validacao: { codigo:"LAB", emitidoEm:"19/04/2001" } };
  assert.match(montarRenderizacaoDocumento(base).html, /VALIDAÇÃO DO DOCUMENTO/);
  const en = montarRenderizacaoDocumento({ ...base, locale:"en-US" });
  assert.match(en.html, /lang="en-US"/);
  assert.match(en.html, /DOCUMENT VALIDATION/);
  assert.match(en.footerTemplate, /Page.*of/);
  const fr = montarRenderizacaoDocumento({ ...base, locale:"fr-FR", formatoImpressao: "DUAS_VIAS_A4" });
  assert.match(fr.html, /LIGNE DE DÉCOUPE/);
  assert.match(fr.html, /EXEMPLAIRE DU DESTINATAIRE/);
});
