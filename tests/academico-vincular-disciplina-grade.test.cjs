const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const Module = require("node:module");

class ErroIntegridadeAcademica extends Error {
  constructor(codigo) {
    super(codigo);
    this.codigo = codigo;
  }
}

const filename = require.resolve(
  "../lib/academico/vincular-disciplina-grade.ts"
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

const originalRequire = loaded.require.bind(loaded);

loaded.require = name => {
  if (name === "./integridade-ofertas") {
    return { ErroIntegridadeAcademica };
  }
  return originalRequire(name);
};

loaded._compile(compiled, filename);

const {
  vincularDisciplinaNaGrade
} = loaded.exports;

function fixture() {
  const curso = {
    id: 1,
    instituicaoId: 10,
    ativo: true,
    excluidoEm: null,
    organizacaoCurricular: "SEMESTRAL",
    quantidadeSemestres: 6,
    matriculaDiretaTurma: false,
    publicacaoRedeDestino: null
  };

  const disciplina = {
    id: 25,
    instituicaoId: 10,
    cursoId: 1,
    semestre: 4,
    ativo: true
  };

  const etapa = {
    id: 40,
    cursoId: 1,
    instituicaoId: 10,
    numero: 4,
    organizacaoCurricular: "SEMESTRAL"
  };

  const vinculos = [{
    instituicaoId: 10,
    cursoSemestreId: 10,
    disciplinaId: 11
  }];

  const buscar = row => async ({where}) =>
    Object.entries(where).every(
      ([key, value]) => row[key] === value
    ) ? row : null;

  const tx = {
    curso: { findFirst: buscar(curso) },
    disciplina: { findFirst: buscar(disciplina) },
    cursoSemestre: { findFirst: buscar(etapa) },
    cursoSemestreDisciplina: {
      createMany: async ({data, skipDuplicates}) => {
        assert.equal(skipDuplicates, true);

        let count = 0;

        for (const item of data) {
          if (!vinculos.some(v =>
            v.cursoSemestreId === item.cursoSemestreId &&
            v.disciplinaId === item.disciplinaId
          )) {
            vinculos.push(item);
            count++;
          }
        }

        return {count};
      }
    }
  };

  return {
    tx, curso, disciplina, etapa, vinculos
  };
}

const vincular = f =>
  vincularDisciplinaNaGrade(f.tx, 10, 25, 1, 4);

test("vincula disciplina ao quarto semestre", async () => {
  const f = fixture();

  assert.equal(await vincular(f), true);
  assert.deepEqual(f.vinculos[1], {
    instituicaoId: 10,
    cursoSemestreId: 40,
    disciplinaId: 25
  });
});

test("preserva vinculos anteriores", async () => {
  const f = fixture();
  const anterior = structuredClone(f.vinculos[0]);

  await vincular(f);

  assert.deepEqual(f.vinculos[0], anterior);
  assert.equal(f.vinculos.length, 2);
});

test("nao duplica vinculos existentes", async () => {
  const f = fixture();

  assert.equal(await vincular(f), true);
  assert.equal(await vincular(f), false);
  assert.equal(f.vinculos.length, 2);
});

test("rejeita curso de outra instituicao", async () => {
  const f = fixture();
  f.curso.instituicaoId = 20;

  await assert.rejects(
    vincular(f), {codigo: "CURSO_INVALIDO"}
  );

  assert.equal(f.vinculos.length, 1);
});

test("rejeita disciplina de outra instituicao", async () => {
  const f = fixture();
  f.disciplina.instituicaoId = 20;

  await assert.rejects(
    vincular(f), {codigo: "DISCIPLINAS_INVALIDAS"}
  );

  assert.equal(f.vinculos.length, 1);
});

test("rejeita disciplina de outro curso", async () => {
  const f = fixture();
  f.disciplina.cursoId = 2;

  await assert.rejects(
    vincular(f), {codigo: "DISCIPLINAS_INVALIDAS"}
  );
});

test("rejeita disciplina inativa", async () => {
  const f = fixture();
  f.disciplina.ativo = false;

  await assert.rejects(
    vincular(f), {codigo: "DISCIPLINAS_INVALIDAS"}
  );
});

test("rejeita curso recebido da rede", async () => {
  const f = fixture();
  f.curso.publicacaoRedeDestino = {id: 1};

  await assert.rejects(
    vincular(f), {codigo: "GRADE_INCOMPATIVEL"}
  );
});

test("rejeita curso avulso", async () => {
  const f = fixture();
  f.curso.matriculaDiretaTurma = true;

  await assert.rejects(
    vincular(f), {codigo: "GRADE_INCOMPATIVEL"}
  );
});

test("rejeita organizacao anual ou livre", async () => {
  for (const tipo of ["ANUAL", "LIVRE"]) {
    const f = fixture();
    f.curso.organizacaoCurricular = tipo;

    await assert.rejects(
      vincular(f), {codigo: "GRADE_INCOMPATIVEL"}
    );
  }
});

test("rejeita etapa inexistente", async () => {
  const f = fixture();
  f.etapa.numero = 5;

  await assert.rejects(
    vincular(f), {codigo: "ETAPA_INVALIDA"}
  );
});

test("rejeita etapa de outra instituicao", async () => {
  const f = fixture();
  f.etapa.instituicaoId = 20;

  await assert.rejects(
    vincular(f), {codigo: "ETAPA_INVALIDA"}
  );
});

test("rejeita semestre fora da duracao do curso", async () => {
  const f = fixture();
  f.curso.quantidadeSemestres = 3;

  await assert.rejects(
    vincular(f), {codigo: "GRADE_INCOMPATIVEL"}
  );
});

test("rejeita numeros invalidos de semestre", async () => {
  for (const numero of [0, -1, 1.5, null, NaN]) {
    const f = fixture();

    await assert.rejects(
      vincularDisciplinaNaGrade(
        f.tx, 10, 25, 1, numero
      ),
      {codigo: "ETAPA_INVALIDA"}
    );
  }
});

test("permite cursos com mais de seis semestres", async () => {
  const f = fixture();

  f.curso.quantidadeSemestres = 12;
  f.disciplina.semestre = 12;
  f.etapa.numero = 12;

  assert.equal(
    await vincularDisciplinaNaGrade(
      f.tx, 10, 25, 1, 12
    ),
    true
  );
});

test("internacionalizacao nos cinco idiomas", () => {
  for (const idioma of [
    "pt-BR", "pt-PT", "en-US", "es-ES", "fr-FR"
  ]) {
    const dados = require(
      "../messages/" + idioma + ".json"
    ).CurriculumLink;

    for (const chave of [
      "semester", "label", "description", "preservation"
    ]) {
      assert.ok(dados[chave]);
    }
  }
});
