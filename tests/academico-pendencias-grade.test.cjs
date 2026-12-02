const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const Module = require("node:module");

const filename = require.resolve(
  "../lib/academico/pendencias-grade.ts"
);

const source = fs.readFileSync(filename, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020
  }
}).outputText;

const loaded = new Module(filename, module);
loaded.filename = filename;
loaded._compile(compiled, filename);

const {
  disciplinasPendentesDaEtapa,
  adicionarPendenciasGrade
} = loaded.exports;

const etapas = Array.from({length: 12}, (_, i) => ({
  id: i + 1,
  numero: i + 1,
  disciplinas: i === 0 ? [{disciplinaId: 101}] : []
}));

const disciplinas = [
  {id: 101, cursoId: 1, semestre: 1},
  {id: 102, cursoId: 1, semestre: 4},
  {id: 103, cursoId: 1, semestre: 5},
  {id: 104, cursoId: 1, semestre: 6},
  {id: 105, cursoId: 1, semestre: null},
  {id: 106, cursoId: 2, semestre: 6},
  {id: 107, cursoId: 1, semestre: 6, ativo: false},
  {id: 108, cursoId: 1, semestre: 8},
  {id: 109, cursoId: 1, semestre: 10},
  {id: 110, cursoId: 1, semestre: 12}
];

test("localiza pendencias em todas as etapas", () => {
  for (const [etapa, id] of [
    [4,102], [5,103], [6,104],
    [8,108], [10,109], [12,110]
  ]) {
    assert.deepEqual(
      disciplinasPendentesDaEtapa(
        disciplinas, etapas, 1, etapa
      ).map(d => d.id),
      [id]
    );
  }
});

test("nao sugere disciplina ja vinculada", () => {
  assert.deepEqual(
    disciplinasPendentesDaEtapa(
      disciplinas, etapas, 1, 1
    ),
    []
  );
});

test("nao sugere disciplina vinculada em outra etapa", () => {
  const grade = structuredClone(etapas);
  grade[0].disciplinas.push({disciplinaId: 104});

  assert.deepEqual(
    disciplinasPendentesDaEtapa(
      disciplinas, grade, 1, 6
    ),
    []
  );
});

test("ignora disciplinas sem etapa, inativas ou de outro curso", () => {
  const ids = etapas.flatMap(etapa =>
    disciplinasPendentesDaEtapa(
      disciplinas, etapas, 1, etapa.id
    ).map(d => d.id)
  );

  for (const id of [105, 106, 107]) {
    assert.equal(ids.includes(id), false);
  }
});

test("etapa inexistente retorna lista vazia", () => {
  assert.deepEqual(
    disciplinasPendentesDaEtapa(
      disciplinas, etapas, 1, 99
    ),
    []
  );
});

test("preserva selecoes existentes sem duplicar vinculos", () => {
  assert.deepEqual(
    adicionarPendenciasGrade(
      [101, 102], [102, 103, 104]
    ),
    [101, 102, 103, 104]
  );
});

test("selecao nao modifica os dados originais", () => {
  const atuais = [101, 102];
  const novas = [103, 104];

  adicionarPendenciasGrade(atuais, novas);

  assert.deepEqual(atuais, [101, 102]);
  assert.deepEqual(novas, [103, 104]);
});

test("traducoes completas nos cinco idiomas", () => {
  for (const idioma of [
    "pt-BR", "pt-PT", "en-US", "es-ES", "fr-FR"
  ]) {
    const mensagens = require(
      "../messages/" + idioma + ".json"
    ).CurriculumRepair;

    for (const chave of [
      "title", "description", "select", "review"
    ]) {
      assert.ok(mensagens[chave]);
    }
  }
});
