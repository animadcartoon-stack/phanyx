const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { runInNewContext } = require("node:vm");
const ts = require("typescript");

const ler = (arquivo) => readFileSync(resolve(__dirname, "../..", arquivo), "utf8");
const route = ler("app/api/professor/aulas/route.ts");
const routeMaterial = ler("app/api/professor/aulas/[aulaId]/materiais/route.ts");
const page = ler("app/professor/aulas/page.tsx");
const turma = ler("app/professor/turmas/[id]/aulas/page.tsx");
const material = ler("app/professor/aulas/[aulaId]/materiais/novo/page.tsx");
const aulas = [
  { id: 1, instituicaoId: 8, disciplinaId: 11, turmaId: 31, dataEncontro: null },
  { id: 2, instituicaoId: 8, disciplinaId: 12, turmaId: 31, dataEncontro: null },
  { id: 3, instituicaoId: 8, disciplinaId: 13, turmaId: 31, dataEncontro: null },
  { id: 4, instituicaoId: 8, disciplinaId: 11, turmaId: 32, dataEncontro: null },
  { id: 5, instituicaoId: 9, disciplinaId: 11, turmaId: 31, dataEncontro: null },
  { id: 6, instituicaoId: 8, disciplinaId: 11, turmaId: 31, dataEncontro: "2026-12-02" },
  { id: 7, instituicaoId: 8, disciplinaId: 11, turmaId: 33, dataEncontro: null },
];

function carregarRota(fonte, prisma, usuario) {
  const exports = {};
  const imports = {
    "next/server": { NextResponse: Response },
    "@/lib/prisma": { prisma },
    "@/lib/server-auth": { getUserFromToken: async () => usuario },
    "@/lib/professor-escopo-academico": { montarFiltroEscopoDocenteProtegido: async () => ({ instituicaoId: 8 }) },
  };
  runInNewContext(ts.transpileModule(fonte, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, require: (nome) => imports[nome], URL, console });
  return exports;
}

const usuario = { id: 24, role: "PROFESSOR", instituicaoId: 8 };

function simularApi() {
  const prisma = {
    professor: { findFirst: async () => ({ id: 54 }) },
    substituicaoDocente: { findMany: async () => [{ id: 90, turmaId: 32, disciplinaId: 11 }] },
    turmaDisciplina: {
      findMany: async ({ where, select }) => {
        assert.equal(where.instituicaoId, 8);
        return select.turma
          ? [{ turma: { id: 33, nome: "Turma sem aulas" }, disciplina: { id: 14, nome: "Disciplina nova" } }]
          : [{ turmaId: 31, disciplinaId: 11 }];
      },
    },
    aula: {
      findMany: async ({ where }) => aulas.filter((aula) =>
        aula.instituicaoId === where.instituicaoId &&
        aula.dataEncontro === where.dataEncontro &&
        (where.disciplinaId === undefined || aula.disciplinaId === where.disciplinaId) &&
        (where.turmaId === undefined || aula.turmaId === where.turmaId) &&
        where.OR.some((permissao) => permissao.disciplina
          ? [2, 3].includes(aula.id)
          : permissao.turmaId === aula.turmaId && permissao.disciplinaId === aula.disciplinaId)
      ),
    },
  };
  return carregarRota(route, prisma, usuario);
}

test("lista apenas a disciplina pedida, preservando a turma da substituição", async () => {
  const { GET } = simularApi();
  const resposta = await GET(new Request("http://localhost/api/professor/aulas?disciplinaId=11"));
  const dados = await resposta.json();
  assert.deepEqual(dados.aulas.map((aula) => aula.id), [1, 4]);
  assert.equal(dados.aulas[1].substituicaoAtiva.id, 90);
});

test("aplica turma e disciplina juntas e rejeita um filtro inválido", async () => {
  const { GET } = simularApi();
  const url = "http://localhost/api/professor/aulas?disciplinaId=11";
  const resposta = await GET(new Request(url + "&turmaId=31"));
  assert.deepEqual((await resposta.json()).aulas.map((aula) => aula.id), [1]);
  const invalida = await GET(new Request("http://localhost/api/professor/aulas?disciplinaId=abc"));
  assert.equal(invalida.status, 400);
});

test("oferece criação na disciplina e turma autorizadas mesmo antes da primeira aula", async () => {
  const { GET } = simularApi();
  const resposta = await GET(new Request("http://localhost/api/professor/aulas?opcoes=1"));
  const dados = await resposta.json();
  assert.deepEqual(dados.ofertas.map(({ disciplina }) => disciplina.id), [14]);
  assert.equal(dados.aulas, undefined);
});

test("o professor vinculado à turma acessa os materiais apenas da aula autorizada", async () => {
  const prisma = {
    professor: { findFirst: async () => ({ id: 54 }) },
    aula: { findFirst: async ({ where }) => aulas.find(({ id, instituicaoId }) => id === where.id && instituicaoId === where.instituicaoId) },
    substituicaoDocente: { findFirst: async () => null },
    turmaDisciplina: {
      findFirst: async ({ where }) => where.instituicaoId === 8 && where.turmaId === 31 &&
        where.disciplinaId === 11 && where.OR[0].professorId === 54 ? { id: 45 } : null,
    },
    materialAula: { findMany: async ({ where }) => where.aulaId === 1 && where.instituicaoId === 8 ? [{ id: 100 }] : [] },
  };
  const { GET } = carregarRota(routeMaterial, prisma, usuario);
  const requisicao = new Request("http://localhost/api/professor/aulas/1/materiais");
  const resposta = await GET(requisicao, { params: { aulaId: "1" } });
  assert.deepEqual(await resposta.json(), [{ id: 100 }]);
  for (const aulaId of ["2", "5", "7"]) {
    assert.equal((await GET(requisicao, { params: { aulaId } })).status, 404);
  }
});

test("a criação fica acima das aulas e a navegação pela turma preserva a disciplina", () => {
  const novaAula = page.indexOf('t("newLesson")');
  const cartoes = page.indexOf("aulasOrdenadas.map");
  assert.ok(novaAula >= 0 && novaAula < cartoes);
  assert.match(page, /#nova-aula/);
  assert.match(turma, /id="nova-aula"/);
  assert.match(turma, /\/professor\/aulas\?disciplinaId=\$\{disciplinaId\}&turmaId=\$\{turmaId\}/);
  assert.match(turma, /\/materiais\/novo#adicionar-material/);
  assert.match(material, /href="#adicionar-material"/);
  assert.match(material, /<form\s+id="adicionar-material"/);
  assert.doesNotMatch(page, /t\("addMaterial(?:AsSubstitute)?"\)/);
});
