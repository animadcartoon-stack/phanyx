const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const vm = require("node:vm");

const src = fs.readFileSync(
  "lib/academico/ativar-etapa-turma.ts",
  "utf8"
);

const js = ts.transpileModule(src, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;

const modulo = {};

vm.runInNewContext(js, {
  exports: modulo,
  require: nome => {
    if (nome === "./organizacao") {
      return {
        etapaDaOferta: turma => turma.etapaNumero
      };
    }

    if (nome === "./oferta-por-etapa") {
      return {
        ofertaCorrespondeEtapa: (o, instituicaoId, numero) =>
          o.instituicaoId === instituicaoId &&
          o.turmaSemestre?.instituicaoId === instituicaoId &&
          o.turmaSemestre?.turmaId === o.turmaId &&
          o.turmaSemestre?.id === o.turmaSemestreId &&
          o.turmaSemestre?.numero === numero
      };
    }

    if (nome === "./integridade-ofertas") {
      return {
        validarDisciplinasDaOferta: async db => {
          if (db.gradeInvalida) {
            throw new Error("GRADE_INCOMPATIVEL");
          }
        },
        validarResponsaveisDaOferta: async db => {
          if (db.professorInvalido) {
            throw new Error("PROFESSOR_INVALIDO");
          }
        }
      };
    }

    throw new Error("Importacao inesperada: " + nome);
  }
});

const ativar = modulo.ativarProximaEtapaTurma;

function cenario() {
  const gravacoes = [];
  const eventos = [];

  const etapas = [3, 4].map(numero => ({
    id: 100 + numero,
    turmaId: 31,
    instituicaoId: 10,
    organizacaoCurricular: "SEMESTRAL",
    numero,
    status: numero === 3 ? "EM_CURSO" : "A_INICIAR"
  }));

  const turma = {
    id: 31,
    instituicaoId: 10,
    etapaNumero: 3,
    semestre: "3",
    organizacaoCurricular: "SEMESTRAL",
    poloId: null,
    curso: {
      id: 8,
      instituicaoId: 10,
      ativo: true,
      organizacaoCurricular: "SEMESTRAL",
      quantidadeSemestres: 6
    },
    semestres: etapas,
    disciplinas: etapas.map((etapa, i) => ({
      id: 200 + i,
      turmaId: 31,
      instituicaoId: 10,
      disciplinaId: 50 + i,
      professorId: 20 + i,
      turmaSemestreId: etapa.id,
      turmaSemestre: etapa,
      status: i === 0 ? "CONCLUIDA" : "A_INICIAR"
    }))
  };

  function gravar(modelo) {
    return async args => {
      gravacoes.push({ modelo, ...args });
      return { count: 1 };
    };
  }

  const db = {
    $queryRaw: async () => {
      eventos.push("bloqueio");
      return [{ id: 31 }];
    },
    turma: {
      findFirst: async () => {
        eventos.push("consulta");
        return turma;
      },
      updateMany: gravar("turma")
    },
    turmaSemestre: {
      updateMany: gravar("etapa")
    },
    turmaDisciplina: {
      updateMany: gravar("oferta")
    },
    cursoSemestre: {
      findFirst: async () => ({ id: 80 })
    },
    disciplina: {
      count: async () => 1
    }
  };

  return { db, turma, gravacoes, eventos };
}

test("ativa proxima etapa mantendo identificador da turma", async () => {
  const f = cenario();
  const resultado = await ativar(f.db, 10, 31, 4);

  assert.equal(resultado.turmaId, 31);
  assert.equal(resultado.etapaAnterior, 3);
  assert.equal(resultado.etapaAtivada, 4);
  assert.equal(resultado.turmaSemestreId, 104);
  assert.equal(f.gravacoes.length, 4);

  const ultima = f.gravacoes.at(-1);

  assert.equal(ultima.modelo, "turma");
  assert.equal(ultima.data.etapaNumero, 4);
  assert.equal(ultima.data.semestre, "4");
});

test("adquire bloqueio antes de consultar turma", async () => {
  const f = cenario();

  await ativar(f.db, 10, 31, 4);

  assert.deepEqual(f.eventos, ["bloqueio", "consulta"]);
});

test("preserva ofertas das etapas anteriores", async () => {
  const f = cenario();

  await ativar(f.db, 10, 31, 4);

  const ofertas = f.gravacoes.filter(
    g => g.modelo === "oferta"
  );

  assert.equal(ofertas.length, 1);
  assert.equal(ofertas[0].where.turmaSemestreId, 104);
});

async function rejeitar(configurar, erro, etapa = 4) {
  const f = cenario();

  configurar(f);

  await assert.rejects(
    ativar(f.db, 10, 31, etapa),
    erro
  );

  assert.equal(f.gravacoes.length, 0);
}

test("rejeita salto de semestre", async () => {
  await rejeitar(
    () => {},
    /PROGRESSAO_FORA_DA_SEQUENCIA/,
    5
  );
});

test("rejeita ativacao repetida", async () => {
  await rejeitar(
    f => { f.turma.etapaNumero = 4; },
    /PROGRESSAO_FORA_DA_SEQUENCIA/
  );
});

test("rejeita etapa fora da duracao do curso", async () => {
  await rejeitar(
    f => { f.turma.curso.quantidadeSemestres = 3; },
    /ETAPA_FORA_DA_DURACAO/
  );
});

test("rejeita semestre anterior nao encerrado", async () => {
  await rejeitar(
    f => { f.turma.disciplinas[0].status = "EM_CURSO"; },
    /ETAPA_ANTERIOR_NAO_ENCERRADA/
  );
});

test("encerra somente as ofertas abertas da etapa atual quando o administrador confirma", async () => {
  const f = cenario();
  f.turma.disciplinas[0].status = "EM_CURSO";
  const ofertaConcluida = { ...f.turma.disciplinas[0], id: 202, status: "CONCLUIDA" };
  f.turma.disciplinas.push(ofertaConcluida);

  await ativar(f.db, 10, 31, 4, true);

  const ofertasAlteradas = f.gravacoes.filter(g => g.modelo === "oferta");
  assert.equal(ofertasAlteradas.length, 2);
  const encerramento = ofertasAlteradas[0];
  assert.equal(encerramento.where.instituicaoId, 10);
  assert.equal(encerramento.where.turmaId, 31);
  assert.equal(encerramento.where.turmaSemestreId, 103);
  assert.deepEqual(Array.from(encerramento.where.id.in), [200]);
  assert.equal(encerramento.data.status, "CONCLUIDA");
  assert.equal(ofertasAlteradas[1].where.turmaSemestreId, 104);
  assert.equal(ofertasAlteradas[1].data.status, "EM_CURSO");
});

test("valida a etapa de destino antes de encerrar as ofertas atuais", async () => {
  const f = cenario();
  f.turma.disciplinas[0].status = "EM_CURSO";
  f.turma.disciplinas[1].professorId = null;

  await assert.rejects(ativar(f.db, 10, 31, 4, true), /OFERTA_SEM_PROFESSOR/);
  assert.equal(f.gravacoes.length, 0);
});

test("a rota devolve conflito quando o bloqueio SQL detecta uma ativacao concorrente", async () => {
  const arquivo = "app/api/turma/[id]/progressao/ativar/route.ts";
  const codigo = ts.transpileModule(fs.readFileSync(arquivo, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText;
  const exports = {};
  const dependencias = {
    "next/server": { NextResponse: Response },
    "@/lib/prisma": { prisma: { $transaction: async () => {
      throw { code: "P2010", meta: { code: "40001" } };
    } } },
    "@/lib/academico/integridade-ofertas": { respostaErroAcademico: () => null },
    "@/lib/server-auth": { getUserFromToken: async () => ({ instituicaoId: 10 }), isAdminLike: () => true },
    "@/lib/academico/ativar-etapa-turma": { ativarProximaEtapaTurma: ativar }
  };
  vm.runInNewContext(codigo, {
    exports,
    process: { env: { PHANYX_PROGRESSAO_ACADEMICA: "true" } },
    console: { error: () => {} },
    require: nome => dependencias[nome]
  });

  const resposta = await exports.POST({ json: async () => ({ etapaNumero: 4, confirmar: true }) }, { params: { id: "31" } });
  assert.equal(resposta.status, 409);
  assert.deepEqual(await resposta.json(), { codigo: "PROGRESSAO_CONCORRENTE" });
});

test("rejeita oferta antiga sem etapa vinculada", async () => {
  await rejeitar(
    f => { f.turma.disciplinas[0].turmaSemestreId = null; },
    /OFERTAS_SEM_ETAPA_VALIDA/
  );
});

test("rejeita etapa preparada de outra instituicao", async () => {
  await rejeitar(
    f => { f.turma.semestres[1].instituicaoId = 99; },
    /ETAPAS_INCONSISTENTES/
  );
});

test("rejeita grade de destino inexistente", async () => {
  await rejeitar(
    f => { f.db.cursoSemestre.findFirst = async () => null; },
    /GRADE_DESTINO_INEXISTENTE/
  );
});

test("rejeita disciplina fora da matriz curricular", async () => {
  await rejeitar(
    f => { f.db.gradeInvalida = true; },
    /GRADE_INCOMPATIVEL/
  );
});

test("rejeita disciplina inativa", async () => {
  await rejeitar(
    f => { f.db.disciplina.count = async () => 0; },
    /DISCIPLINAS_INVALIDAS/
  );
});

test("rejeita oferta sem professor", async () => {
  await rejeitar(
    f => { f.turma.disciplinas[1].professorId = null; },
    /OFERTA_SEM_PROFESSOR/
  );
});

test("rejeita professor invalido", async () => {
  await rejeitar(
    f => { f.db.professorInvalido = true; },
    /PROFESSOR_INVALIDO/
  );
});

test("rejeita turma sem acesso institucional", async () => {
  await rejeitar(
    f => { f.db.$queryRaw = async () => []; },
    /TURMA_INVALIDA/
  );
});
