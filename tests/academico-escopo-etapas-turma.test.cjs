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

async function consultarEscopoDocenteTeste(itens) {
  const path = require("node:path");

  const banco = {
    substituicaoDocente: {
      findMany: async () => []
    },
    turmaDisciplina: {
      findMany: async () => itens
    }
  };

  const arquivo = path.resolve(
    __dirname,
    "../lib/professor-escopo-academico.ts"
  );

  const organizacaoArquivo = path.resolve(
    __dirname,
    "../lib/academico/organizacao.ts"
  );

  const organizacao = new Module(
    organizacaoArquivo,
    module
  );

  organizacao.filename = organizacaoArquivo;

  organizacao._compile(
    ts.transpileModule(
      fs.readFileSync(organizacaoArquivo, "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020
        }
      }
    ).outputText,
    organizacaoArquivo
  );

  const docente = new Module(arquivo, module);
  docente.filename = arquivo;

  docente.require = nome => {
    if (nome === "@/lib/prisma") {
      return {prisma: banco};
    }

    if (nome === "@/lib/academico/organizacao") {
      return organizacao.exports;
    }

    if (nome === "@/lib/academico/escopo-etapas-turma") {
      return loaded.exports;
    }

    throw new Error("Import inesperado: " + nome);
  };

  docente._compile(
    ts.transpileModule(
      fs.readFileSync(arquivo, "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020
        }
      }
    ).outputText,
    arquivo
  );

  return docente.exports.obterParesTurmaDisciplinaProfessor({
    instituicaoId: 10,
    professorId: 41
  });
}

function ofertaDocente(numero, disciplinaId) {
  return {
    turmaId: 31,
    disciplinaId,
    turmaSemestreId: 100 + numero,
    turma: {
      instituicaoId: 10,
      organizacaoCurricular: "SEMESTRAL",
      etapaNumero: 3,
      semestre: "3"
    },
    turmaSemestre: {
      instituicaoId: 10,
      turmaId: 31,
      numero,
      organizacaoCurricular: "SEMESTRAL"
    }
  };
}

test("escopo docente conserva ofertas historicas e vigentes", async () => {
  const resultado = await consultarEscopoDocenteTeste([
    ofertaDocente(1, 11),
    ofertaDocente(2, 12),
    ofertaDocente(3, 13)
  ]);

  assert.deepEqual(resultado.map(d => d.disciplinaId), [
    11, 12, 13
  ]);
});

test("escopo docente bloqueia ofertas futuras", async () => {
  const resultado = await consultarEscopoDocenteTeste([
    ofertaDocente(3, 13),
    ofertaDocente(4, 14),
    ofertaDocente(5, 15)
  ]);

  assert.deepEqual(resultado.map(d => d.disciplinaId), [13]);
});

test("escopo docente preserva oferta legada sem etapa vinculada", async () => {
  const oferta = ofertaDocente(3, 13);

  oferta.turmaSemestreId = null;
  oferta.turmaSemestre = null;

  const resultado = await consultarEscopoDocenteTeste([oferta]);

  assert.deepEqual(resultado, [{
    turmaId: 31,
    disciplinaId: 13
  }]);
});

test("escopo docente rejeita etapa de outra instituicao", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestre.instituicaoId = 20;

  assert.deepEqual(
    await consultarEscopoDocenteTeste([oferta]),
    []
  );
});

test("escopo docente rejeita etapa vinculada a outra turma", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestre.turmaId = 99;

  assert.deepEqual(
    await consultarEscopoDocenteTeste([oferta]),
    []
  );
});

test("escopo docente rejeita etapa vinculada sem dados validos", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestre = null;

  assert.deepEqual(
    await consultarEscopoDocenteTeste([oferta]),
    []
  );
});

test("escopo docente elimina pares duplicados", async () => {
  const oferta = ofertaDocente(3, 13);

  const resultado = await consultarEscopoDocenteTeste([
    oferta,
    oferta
  ]);

  assert.equal(resultado.length, 1);
});
