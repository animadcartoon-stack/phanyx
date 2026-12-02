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

async function consultarEscopoDocenteTeste(itens, filtro = false) {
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

  const parametros = {
    instituicaoId: 10,
    professorId: 41
  };

  return filtro
    ? docente.exports.montarFiltroEscopoDocenteProtegido(parametros)
    : docente.exports.obterParesTurmaDisciplinaProfessor(parametros);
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

test("filtro docente bloqueia consulta sem ofertas autorizadas", async () => {
  const filtro = await consultarEscopoDocenteTeste([], true);

  assert.deepEqual(filtro, {
    instituicaoId: 10,
    id: {in: []}
  });
});

test("filtro docente bloqueia professor com apenas ofertas futuras", async () => {
  const filtro = await consultarEscopoDocenteTeste([
    ofertaDocente(4, 14),
    ofertaDocente(5, 15)
  ], true);

  assert.deepEqual(filtro, {
    instituicaoId: 10,
    id: {in: []}
  });
});

test("filtro docente conserva apenas pares autorizados e nao futuros", async () => {
  const filtro = await consultarEscopoDocenteTeste([
    ofertaDocente(1, 11),
    ofertaDocente(3, 13),
    ofertaDocente(4, 14)
  ], true);

  assert.equal(filtro.instituicaoId, 10);
  assert.equal(filtro.turma.instituicaoId, 10);
  assert.equal(filtro.disciplina.instituicaoId, 10);

  assert.deepEqual(filtro.OR, [
    {turmaId: 31, disciplinaId: 11},
    {turmaId: 31, disciplinaId: 13}
  ]);
});

for (const arquivo of [
  "app/api/professor/turmas/route.ts",
  "lib/professor-chamada-encontro.ts",
  "lib/documentos-docentes/academico-servidor.ts"
]) {
  test("modulo docente utiliza filtro protegido: " + arquivo, () => {
    const src = fs.readFileSync(
      require("node:path").resolve(
        __dirname, "..", arquivo
      ),
      "utf8"
    );

    assert.match(
      src,
      /await\s+montarFiltroEscopoDocenteProtegido\s*\(/
    );

    assert.doesNotMatch(
      src,
      /montarFiltroTurmaDisciplinaProfessor\s*\(/
    );
  });
}

function carregarServicoAluno() {
  const path = require("node:path");

  const pasta = path.resolve(
    __dirname, "../lib/academico"
  );

  function carregar(nome) {
    const arquivo = path.join(pasta, nome + ".ts");
    const mod = new Module(arquivo, module);
    mod.filename = arquivo;

    mod.require = nomeImportado => {
      if (nomeImportado === "./organizacao") {
        return carregar("organizacao");
      }

      if (nomeImportado === "./escopo-etapas-turma") {
        return loaded.exports;
      }

      throw new Error("Import inesperado: " + nomeImportado);
    };

    mod._compile(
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

    return mod.exports;
  }

  return carregar("escopo-aluno");
}

async function filtrarAlunoTeste(vinculos, ofertas) {
  const servico = carregarServicoAluno();

  const banco = {
    turmaDisciplina: {
      findMany: async ({where}) => {
        assert.equal(where.instituicaoId, 10);

        return ofertas.filter(o =>
          where.OR.some(p =>
            p.turmaId === o.turmaId &&
            p.disciplinaId === o.disciplinaId
          )
        );
      }
    }
  };

  return servico.filtrarVinculosAcademicosAluno(
    banco, 10, vinculos
  );
}

function vinculoAluno(disciplinaId) {
  return {turmaId: 31, disciplinaId};
}

test("aluno conserva vinculos historicos e vigentes", async () => {
  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(11), vinculoAluno(13)],
    [ofertaDocente(1, 11), ofertaDocente(3, 13)]
  );

  assert.deepEqual(resultado, [
    vinculoAluno(11), vinculoAluno(13)
  ]);
});

test("aluno nao recebe oferta de etapa futura", async () => {
  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(13), vinculoAluno(14)],
    [ofertaDocente(3, 13), ofertaDocente(4, 14)]
  );

  assert.deepEqual(resultado, [vinculoAluno(13)]);
});

test("aluno nao recebe disciplinas sem vinculo de matricula", async () => {
  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(13)],
    [ofertaDocente(3, 13), ofertaDocente(3, 15)]
  );

  assert.deepEqual(resultado, [vinculoAluno(13)]);
});

test("aluno sem vinculos nao recebe ofertas", async () => {
  const resultado = await filtrarAlunoTeste(
    [],
    [ofertaDocente(3, 13)]
  );

  assert.deepEqual(resultado, []);
});

test("aluno preserva historico sem oferta correspondente", async () => {
  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(11)],
    []
  );

  assert.deepEqual(resultado, [vinculoAluno(11)]);
});

test("aluno nao recebe etapa de outra instituicao", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestre.instituicaoId = 20;

  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(13)],
    [oferta]
  );

  assert.deepEqual(resultado, []);
});

test("aluno nao recebe etapa vinculada a outra turma", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestre.turmaId = 99;

  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(13)],
    [oferta]
  );

  assert.deepEqual(resultado, []);
});

test("aluno preserva oferta legada sem etapa", async () => {
  const oferta = ofertaDocente(3, 13);
  oferta.turmaSemestreId = null;
  oferta.turmaSemestre = null;

  const resultado = await filtrarAlunoTeste(
    [vinculoAluno(13)],
    [oferta]
  );

  assert.deepEqual(resultado, [vinculoAluno(13)]);
});

const rotasAcademicasAlunoProtegidas = [
  "atividades/route.ts",
  "atividades/[atividadeId]/route.ts",
  "atividades/[atividadeId]/entregar/route.ts",
  "atividades/[atividadeId]/upload-url/route.ts",
  "aulas/route.ts",
  "disciplinas/route.ts",
  "disciplinas/[id]/route.ts",
  "materiais/route.ts",
  "provas/[provaId]/route.ts",
  "provas/[provaId]/iniciar/route.ts",
  "provas/disciplinas/[disciplinaId]/route.ts",
  "provas/disciplinas/[disciplinaId]/iniciar/route.ts",
  "provas/tentativas/[tentativaId]/responder/route.ts",
  "provas/tentativas/[tentativaId]/finalizar/route.ts",
  "progresso/video/iniciar/route.ts",
  "progresso/video/[sessaoId]/route.ts",
  "progresso/video/[sessaoId]/encerrar/route.ts"
];

for (const rota of rotasAcademicasAlunoProtegidas) {
  test("rota academica do aluno utiliza escopo protegido: " + rota, () => {
    const arquivo = require("node:path").resolve(
      __dirname,
      "../app/api/aluno",
      rota
    );

    const src = fs.readFileSync(arquivo, "utf8");

    assert.ok(
      src.includes("@/lib/academico/escopo-aluno"),
      "Servico de protecao nao importado"
    );

    assert.match(
      src,
      /await\s+filtrarVinculosAcademicosAluno\s*(?:<[\s\S]*?>)?\s*\(/,
      "Filtro academico nao utilizado"
    );
  });
}

function carregarValidadorOfertaPorEtapa() {
  const ts = require("typescript");
  const Module = require("node:module");
  const path = require("node:path");

  const arquivo = path.resolve(
    __dirname,
    "../lib/academico/oferta-por-etapa.ts"
  );

  const codigo = ts.transpileModule(
    fs.readFileSync(arquivo, "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020
      }
    }
  ).outputText;

  const modulo = new Module(arquivo, module);
  modulo.filename = arquivo;

  modulo.require = function(id) {
    if (id === "./organizacao") {
      return {
        etapaDaOferta: turma =>
          turma.etapaNumero ?? Number(turma.semestre)
      };
    }

    return require(id);
  };

  modulo._compile(codigo, arquivo);

  return modulo.exports.ofertaCorrespondeEtapa;
}

const validarOfertaEtapa = carregarValidadorOfertaPorEtapa();

function exemploOfertaEtapa(numero) {
  return {
    instituicaoId: 10,
    turmaId: 31,
    disciplinaId: 50,
    turmaSemestreId: 90,
    turma: {
      id: 31,
      instituicaoId: 10,
      organizacaoCurricular: "SEMESTRAL",
      etapaNumero: 3,
      semestre: "3"
    },
    turmaSemestre: {
      id: 90,
      instituicaoId: 10,
      turmaId: 31,
      numero,
      organizacaoCurricular: "SEMESTRAL"
    }
  };
}

test("rematricula aceita oferta preparada para o proximo semestre", () => {
  assert.equal(validarOfertaEtapa(exemploOfertaEtapa(4), 10, 4), true);
});

test("rematricula rejeita oferta de semestre anterior", () => {
  assert.equal(validarOfertaEtapa(exemploOfertaEtapa(3), 10, 4), false);
});

test("rematricula rejeita oferta de semestre posterior ao destino", () => {
  assert.equal(validarOfertaEtapa(exemploOfertaEtapa(5), 10, 4), false);
});

test("rematricula rejeita oferta de outra instituicao", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.instituicaoId = 20;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita etapa de outra turma", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.turmaSemestre.turmaId = 99;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita etapa de outra instituicao", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.turmaSemestre.instituicaoId = 20;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita relacionamento inconsistente", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.turmaSemestre.id = 100;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula preserva oferta legada da etapa correta", () => {
  const oferta = exemploOfertaEtapa(3);
  oferta.turmaSemestreId = null;
  oferta.turmaSemestre = null;
  assert.equal(validarOfertaEtapa(oferta, 10, 3), true);
});

test("rematricula nao usa oferta legada para outra etapa", () => {
  const oferta = exemploOfertaEtapa(3);
  oferta.turmaSemestreId = null;
  oferta.turmaSemestre = null;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita etapa vinculada inexistente", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.turmaSemestre = null;
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita curso de organizacao livre", () => {
  const oferta = exemploOfertaEtapa(4);
  oferta.turma.organizacaoCurricular = "LIVRE";
  assert.equal(validarOfertaEtapa(oferta, 10, 4), false);
});

test("rematricula rejeita numero de etapa invalido", () => {
  assert.equal(validarOfertaEtapa(exemploOfertaEtapa(4), 10, 0), false);
});

const codigoRematriculaProgressao = fs.readFileSync(
  require("node:path").resolve(
    __dirname,
    "../app/api/aluno/rematricula/route.ts"
  ),
  "utf8"
);

test("integracao da rematricula utiliza validador curricular", () => {
  assert.ok(
    codigoRematriculaProgressao.includes(
      "@/lib/academico/oferta-por-etapa"
    )
  );
});

test("consulta de rematricula valida ofertas do proximo semestre", () => {
  assert.match(
    codigoRematriculaProgressao,
    /candidato\.tipo\s*!==\s*"PROXIMO_SEMESTRE"\s*\|\|\s*ofertaCorrespondeEtapa/
  );
});

test("solicitacao de rematricula valida oferta selecionada", () => {
  assert.match(
    codigoRematriculaProgressao,
    /!ofertaCorrespondeEtapa\s*\(\s*ofertaSelecionada/
  );
});

test("rematricula confere identificador da oferta e disciplina", () => {
  assert.match(
    codigoRematriculaProgressao,
    /oferta\.id\s*===\s*item\.turmaDisciplinaId\s*&&\s*oferta\.disciplinaId\s*===\s*item\.disciplinaId/
  );
});

test("rematricula conserva classificacao de pendencias anteriores", () => {
  assert.ok(
    codigoRematriculaProgressao.includes('"PENDENCIA_ANTERIOR"')
  );
});

test("rematricula conserva classificacao extracurricular", () => {
  assert.ok(
    codigoRematriculaProgressao.includes('"EXTRACURRICULAR"')
  );
});

function carregarOcupacaoAcademica() {
  const ts = require("typescript");
  const Module = require("node:module");
  const path = require("node:path");

  const arquivo = path.resolve(
    __dirname,
    "../lib/academico/ocupacao-por-etapa.ts"
  );

  const codigo = ts.transpileModule(
    fs.readFileSync(arquivo, "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020
      }
    }
  ).outputText;

  const modulo = new Module(arquivo, module);
  modulo.filename = arquivo;
  modulo._compile(codigo, arquivo);

  return modulo.exports;
}

const ocupacaoAcademicaTeste = carregarOcupacaoAcademica();

test("ocupacao separa semestres da mesma turma", () => {
  const mapa = ocupacaoAcademicaTeste.agruparOcupacaoAcademica([
    { turmaId: 31, etapaNumero: 3, alunoId: 1 },
    { turmaId: 31, etapaNumero: 3, alunoId: 2 },
    { turmaId: 31, etapaNumero: 4, alunoId: 1 }
  ]);

  assert.equal(mapa.get("31:3").size, 2);
  assert.equal(mapa.get("31:4").size, 1);
});

test("ocupacao nao duplica aluno com varias disciplinas", () => {
  const mapa = ocupacaoAcademicaTeste.agruparOcupacaoAcademica([
    { turmaId: 31, etapaNumero: 4, alunoId: 1 },
    { turmaId: 31, etapaNumero: 4, alunoId: 1 },
    { turmaId: 31, etapaNumero: 4, alunoId: 1 }
  ]);

  assert.equal(mapa.get("31:4").size, 1);
});

test("ocupacao separa turmas diferentes", () => {
  const mapa = ocupacaoAcademicaTeste.agruparOcupacaoAcademica([
    { turmaId: 31, etapaNumero: 4, alunoId: 1 },
    { turmaId: 32, etapaNumero: 4, alunoId: 1 }
  ]);

  assert.equal(mapa.size, 2);
});

test("ocupacao preserva grupo de ofertas legadas", () => {
  const mapa = ocupacaoAcademicaTeste.agruparOcupacaoAcademica([
    { turmaId: 31, etapaNumero: null, alunoId: 1 },
    { turmaId: 31, etapaNumero: null, alunoId: 2 }
  ]);

  assert.equal(mapa.get("31:LEGADA").size, 2);
});

test("vagas consideram somente alunos distintos", () => {
  const alunos = new Set([1, 2, 3]);

  assert.equal(
    ocupacaoAcademicaTeste.calcularVagasAcademicas(10, alunos),
    7
  );
});

test("aluno ja ocupante nao consome outra vaga", () => {
  const alunos = new Set([1, 2, 3]);

  assert.equal(
    ocupacaoAcademicaTeste.calcularVagasAcademicas(3, alunos, 1),
    1
  );
});

test("turma lotada bloqueia novo aluno", () => {
  assert.equal(
    ocupacaoAcademicaTeste.calcularVagasAcademicas(
      3, new Set([1, 2, 3]), 4
    ),
    0
  );
});

test("capacidade ilimitada permanece sem limite", () => {
  assert.equal(
    ocupacaoAcademicaTeste.calcularVagasAcademicas(
      null, new Set([1, 2, 3])
    ),
    null
  );
});

test("ocupacao excedente nao retorna vagas negativas", () => {
  assert.equal(
    ocupacaoAcademicaTeste.calcularVagasAcademicas(
      2, new Set([1, 2, 3])
    ),
    0
  );
});

function carregarConsultaOcupacao() {
  const ts = require("typescript");
  const Module = require("node:module");
  const path = require("node:path");

  const arquivo = path.resolve(
    __dirname,
    "../lib/academico/ocupacao-servidor.ts"
  );

  const codigo = ts.transpileModule(
    fs.readFileSync(arquivo, "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020
      }
    }
  ).outputText;

  const modulo = new Module(arquivo, module);
  modulo.filename = arquivo;

  modulo.require = function(id) {
    if (id === "./organizacao") {
      return {
        etapaDaOferta: turma =>
          turma.organizacaoCurricular === "LIVRE"
            ? null
            : turma.etapaNumero ?? Number(turma.semestre)
      };
    }

    if (id === "./oferta-por-etapa") {
      return {
        ofertaCorrespondeEtapa: validarOfertaEtapa
      };
    }

    if (id === "./ocupacao-por-etapa") {
      return ocupacaoAcademicaTeste;
    }

    return require(id);
  };

  modulo._compile(codigo, arquivo);

  return modulo.exports;
}

const moduloOcupacaoServidor = carregarConsultaOcupacao();

const consultarOcupacaoTeste =
  moduloOcupacaoServidor.consultarOcupacaoPorEtapa;

const consultarReservasTeste =
  moduloOcupacaoServidor.consultarOcupacaoComReservas;

function ofertaOcupacaoTeste(etapa, disciplinaId) {
  return {
    ...exemploOfertaEtapa(etapa),
    disciplinaId
  };
}

function itemOcupacaoTeste(disciplinaId, alunoId) {
  return {
    turmaId: 31,
    disciplinaId,
    matricula: { alunoId }
  };
}

function bancoOcupacaoTeste(ofertas, itens, consultas = {}) {
  return {
    turmaDisciplina: {
      findMany: async args => {
        consultas.ofertas = args;
        return ofertas;
      }
    },
    itemMatricula: {
      findMany: async args => {
        consultas.itens = args;
        return itens;
      }
    }
  };
}

test("consulta de ocupacao separa etapas da mesma turma", async () => {
  const db = bancoOcupacaoTeste(
    [
      ofertaOcupacaoTeste(3, 50),
      ofertaOcupacaoTeste(4, 51)
    ],
    [
      itemOcupacaoTeste(50, 1),
      itemOcupacaoTeste(50, 2),
      itemOcupacaoTeste(51, 1)
    ]
  );

  const mapa = await consultarOcupacaoTeste(db, 10, [31]);

  assert.equal(mapa.get("31:3").size, 2);
  assert.equal(mapa.get("31:4").size, 1);
});

test("consulta de ocupacao elimina duplicidade de alunos", async () => {
  const db = bancoOcupacaoTeste(
    [
      ofertaOcupacaoTeste(4, 50),
      ofertaOcupacaoTeste(4, 51)
    ],
    [
      itemOcupacaoTeste(50, 1),
      itemOcupacaoTeste(51, 1)
    ]
  );

  const mapa = await consultarOcupacaoTeste(db, 10, [31]);

  assert.equal(mapa.get("31:4").size, 1);
});

test("consulta de ocupacao bloqueia oferta inconsistente", async () => {
  const oferta = ofertaOcupacaoTeste(4, 50);
  oferta.turmaSemestre.instituicaoId = 99;

  const db = bancoOcupacaoTeste(
    [oferta],
    [itemOcupacaoTeste(50, 1)]
  );

  await assert.rejects(
    consultarOcupacaoTeste(db, 10, [31]),
    /OCUPACAO_ACADEMICA_INCONSISTENTE/
  );
});

test("consulta de ocupacao bloqueia item sem oferta correspondente", async () => {
  const db = bancoOcupacaoTeste(
    [ofertaOcupacaoTeste(4, 50)],
    [itemOcupacaoTeste(99, 1)]
  );

  await assert.rejects(
    consultarOcupacaoTeste(db, 10, [31]),
    /OCUPACAO_ACADEMICA_INCONSISTENTE/
  );
});

test("consulta de ocupacao preserva etapa de oferta legada", async () => {
  const oferta = ofertaOcupacaoTeste(3, 50);
  oferta.turmaSemestreId = null;
  oferta.turmaSemestre = null;

  const db = bancoOcupacaoTeste(
    [oferta],
    [itemOcupacaoTeste(50, 1)]
  );

  const mapa = await consultarOcupacaoTeste(db, 10, [31]);

  assert.equal(mapa.get("31:3").size, 1);
});

test("consulta de ocupacao exige instituicao nos filtros", async () => {
  const consultas = {};
  const db = bancoOcupacaoTeste([], [], consultas);

  await consultarOcupacaoTeste(db, 10, [31]);

  assert.equal(consultas.ofertas.where.instituicaoId, 10);
  assert.equal(consultas.ofertas.where.turma.instituicaoId, 10);
  assert.equal(consultas.itens.where.instituicaoId, 10);
  assert.equal(consultas.itens.where.matricula.instituicaoId, 10);
});

test("consulta de ocupacao exclui matriculas indisponiveis", async () => {
  const consultas = {};
  const db = bancoOcupacaoTeste([], [], consultas);

  await consultarOcupacaoTeste(db, 10, [31]);

  const filtro = consultas.itens.where.matricula;

  assert.equal(filtro.excluidaEm, null);

  for (const status of [
    "CANCELADA",
    "TRANCADA",
    "CONCLUIDA",
    "SUSPENSA"
  ]) {
    assert.ok(filtro.status.notIn.includes(status));
  }
});

test("consulta de ocupacao sem turmas nao acessa o banco", async () => {
  const db = {
    turmaDisciplina: {
      findMany: async () => {
        throw new Error("Consulta indevida");
      }
    },
    itemMatricula: {
      findMany: async () => {
        throw new Error("Consulta indevida");
      }
    }
  };

  const mapa = await consultarOcupacaoTeste(db, 10, []);

  assert.equal(mapa.size, 0);
});

function bancoReservasTeste(
  ofertas,
  itens,
  reservas,
  consultas = {}
) {
  return {
    ...bancoOcupacaoTeste(ofertas, itens, consultas),
    rematriculaSemestralItem: {
      findMany: async args => {
        consultas.reservas = args;
        return reservas;
      }
    }
  };
}

function reservaAcademicaTeste(etapa, disciplinaId, alunoId) {
  return {
    disciplinaId,
    rematricula: { alunoId },
    turmaDisciplina: ofertaOcupacaoTeste(etapa, disciplinaId)
  };
}

test("reservas ocupam vagas da etapa de destino", async () => {
  const db = bancoReservasTeste(
    [],
    [],
    [reservaAcademicaTeste(4, 50, 1)]
  );

  const mapa = await consultarReservasTeste(db, 10, [31]);

  assert.equal(mapa.get("31:4").size, 1);
});

test("reserva nao duplica aluno matriculado", async () => {
  const db = bancoReservasTeste(
    [ofertaOcupacaoTeste(4, 50)],
    [itemOcupacaoTeste(50, 1)],
    [reservaAcademicaTeste(4, 50, 1)]
  );

  const mapa = await consultarReservasTeste(db, 10, [31]);

  assert.equal(mapa.get("31:4").size, 1);
});

test("reservas de varias disciplinas contam uma vaga", async () => {
  const db = bancoReservasTeste(
    [],
    [],
    [
      reservaAcademicaTeste(4, 50, 1),
      reservaAcademicaTeste(4, 51, 1)
    ]
  );

  const mapa = await consultarReservasTeste(db, 10, [31]);

  assert.equal(mapa.get("31:4").size, 1);
});

test("reservas preservam separacao entre etapas", async () => {
  const db = bancoReservasTeste(
    [ofertaOcupacaoTeste(3, 50)],
    [itemOcupacaoTeste(50, 1)],
    [reservaAcademicaTeste(4, 51, 2)]
  );

  const mapa = await consultarReservasTeste(db, 10, [31]);

  assert.equal(mapa.get("31:3").size, 1);
  assert.equal(mapa.get("31:4").size, 1);
});

test("reservas exigem estados autorizados e instituicao", async () => {
  const consultas = {};

  const db = bancoReservasTeste([], [], [], consultas);

  await consultarReservasTeste(db, 10, [31]);

  const filtro = consultas.reservas.where;

  assert.equal(filtro.instituicaoId, 10);
  assert.equal(filtro.rematricula.instituicaoId, 10);
  assert.equal(filtro.rematricula.matriculaGeradaId, null);

  assert.deepEqual(
    filtro.rematricula.status.in,
    ["ENVIADA", "EM_ANALISE", "APROVADA"]
  );
});

test("reservas rejeitam etapa de outra instituicao", async () => {
  const reserva = reservaAcademicaTeste(4, 50, 1);
  reserva.turmaDisciplina.turmaSemestre.instituicaoId = 99;

  const db = bancoReservasTeste([], [], [reserva]);

  await assert.rejects(
    consultarReservasTeste(db, 10, [31]),
    /ETAPA_DA_RESERVA_INCONSISTENTE/
  );
});

test("reservas rejeitam disciplina divergente", async () => {
  const reserva = reservaAcademicaTeste(4, 50, 1);
  reserva.disciplinaId = 99;

  const db = bancoReservasTeste([], [], [reserva]);

  await assert.rejects(
    consultarReservasTeste(db, 10, [31]),
    /RESERVA_ACADEMICA_INCONSISTENTE/
  );
});
