const test = require("node:test");
const assert = require("node:assert/strict");

require("ts-node").register({
  transpileOnly: true,
  compilerOptions: { module: "CommonJS", moduleResolution: "node" }
});

const {
  validarCampoTermo
} = require("../../lib/termos-matricula/validacao.ts");

const {
  validarRespostaTermo
} = require("../../lib/termos-matricula/respostas.ts");

const campo = {
  chave: "direito_imagem",
  tipo: "AUTORIZACAO",
  pergunta: "Autoriza o uso de imagem?",
  obrigatorio: true
};

test("aceita uma autorizacao valida", () => {
  assert.doesNotThrow(() => validarCampoTermo(campo));
  assert.equal(validarRespostaTermo(campo, true), true);
});

test("recusar autorizacao nao impede matricula", () => {
  assert.equal(validarRespostaTermo(campo, false), true);
});

test("campo obrigatorio sem resposta e recusado", () => {
  assert.equal(validarRespostaTermo(campo, null), false);
  assert.equal(validarRespostaTermo(campo, undefined), false);
});

test("campo opcional pode ficar sem resposta", () => {
  assert.equal(
    validarRespostaTermo({ ...campo, obrigatorio: false }, null),
    true
  );
});

test("nao converte texto em consentimento", () => {
  assert.equal(validarRespostaTermo(campo, "true"), false);
  assert.equal(validarRespostaTermo(campo, "false"), false);
  assert.equal(validarRespostaTermo(campo, 1), false);
});

test("rejeita chave invalida", () => {
  assert.throws(() =>
    validarCampoTermo({ ...campo, chave: "<script>" })
  );
});

test("rejeita opcoes duplicadas", () => {
  assert.throws(() =>
    validarCampoTermo({
      ...campo,
      tipo: "ESCOLHA_UNICA",
      opcoes: ["A", "A"]
    })
  );
});

test("escolha unica aceita somente opcoes cadastradas", () => {
  const c = {
    ...campo,
    tipo: "ESCOLHA_UNICA",
    opcoes: ["A", "B"]
  };
  assert.equal(validarRespostaTermo(c, "A"), true);
  assert.equal(validarRespostaTermo(c, "C"), false);
});

test("escolha multipla rejeita duplicidade", () => {
  const c = {
    ...campo,
    tipo: "ESCOLHA_MULTIPLA",
    opcoes: ["A", "B"]
  };
  assert.equal(validarRespostaTermo(c, ["A", "B"]), true);
  assert.equal(validarRespostaTermo(c, ["A", "A"]), false);
});

test("rejeita datas inexistentes", () => {
  const c = { ...campo, tipo: "DATA" };
  assert.equal(validarRespostaTermo(c, "2027-02-28"), true);
  assert.equal(validarRespostaTermo(c, "2027-02-30"), false);
});

test("assinaturas e anexos exigem verificacao propria", () => {
  assert.equal(
    validarRespostaTermo({ ...campo, tipo: "ASSINATURA" }, true),
    false
  );
  assert.equal(
    validarRespostaTermo({ ...campo, tipo: "ANEXO" }, "arquivo.pdf"),
    false
  );
});

const {
  normalizarNovoTermo
} = require("../../lib/termos-matricula/cadastro.ts");

const novoTermo = {
  nome: "Autorizacao de imagem",
  conteudo: "Termo institucional de exemplo.",
  campos: [campo]
};

test("cadastro aceita termo personalizado", () => {
  const resultado = normalizarNovoTermo(novoTermo);
  assert.equal(resultado.campos.length, 1);
  assert.equal(resultado.nome, novoTermo.nome);
});

test("cadastro rejeita nome vazio", () => {
  assert.throws(() =>
    normalizarNovoTermo({ ...novoTermo, nome: "" })
  );
});

test("cadastro rejeita perguntas duplicadas", () => {
  assert.throws(() =>
    normalizarNovoTermo({
      ...novoTermo,
      campos: [campo, campo]
    })
  );
});

test("cadastro rejeita obrigatoriedade invalida", () => {
  assert.throws(() =>
    normalizarNovoTermo({
      ...novoTermo,
      campos: [{ ...campo, obrigatorio: "true" }]
    })
  );
});

test("cadastro ignora instituicao enviada pelo navegador", () => {
  const resultado = normalizarNovoTermo({
    ...novoTermo,
    instituicaoId: 999,
    ativo: true
  });

  assert.equal(resultado.instituicaoId, undefined);
  assert.equal(resultado.ativo, undefined);
});

test("cadastro rejeita campos nulos", () => {
  assert.throws(() =>
    normalizarNovoTermo({
      ...novoTermo,
      campos: [null]
    })
  );
});
