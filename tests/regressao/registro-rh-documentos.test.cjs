const test = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const read = p => fs.readFileSync(path.join(root,p),"utf8");
function load(p, imports = {}) {
  const exports = {};
  const code = ts.transpileModule(read(p), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  new Function("exports","require",code)(exports,id => {
    assert.ok(id in imports, id);
    return imports[id];
  });
  return exports;
}
const tags = load("lib/documentos/tags-documentos.ts");
const rh = load("lib/documentos/registros-rh-template.ts", {"./tags-documentos":tags});

test("o ASO periódico não aceita demissional e reconhece registros reais com acentos", () => {
  assert.equal(rh.exameCompativel("ASO_PERIODICO","ASO Periódico"),true);
  assert.equal(rh.exameCompativel("ASO_PERIODICO","ASO Demissional"),false);
  assert.equal(rh.exameCompativel("ASO_RETORNO","ASO Retorno ao Trabalho"),true);
  assert.equal(rh.exameCompativel("ASO_MUDANCA_FUNCAO","ASO Mudança de Função"),true);
  assert.equal(rh.exameCompativel("ASO_ADMISSIONAL","Outro"),false);
});
test("o vínculo com o registro é obrigatório nos modelos próprios e pelas duas formas da variável", () => {
  assert.deepEqual(rh.requisitosRegistroRh("AVISO_FERIAS",[]).familias,["ferias"]);
  assert.deepEqual(rh.requisitosRegistroRh("TRCT",[]).familias,["rescisao"]);
  assert.deepEqual(rh.requisitosRegistroRh("ASO_PERIODICO",[]).familias,["exame"]);
  for(const key of ["dataAso","dataDemissao","dataRetornoTrabalho","multaFgts"]) {
    assert.deepEqual(rh.requisitosRegistroRh("DOCUMENTO_RH",[tags.getInternationalDocumentTagKey(key)]),rh.requisitosRegistroRh("DOCUMENTO_RH",[key]));
  }
});
test("não presume moeda estrangeira e identifica modelos brasileiros", () => {
  assert.equal(rh.paisRhInternacional("PT","BRL"),true);
  assert.equal(rh.paisRhInternacional("BR","EUR"),false);
  assert.equal(rh.moedaRhConfirmada(undefined),null);
  assert.equal(rh.moedaRhConfirmada("ZZZ"),null);
  assert.equal(rh.moedaRhConfirmada(" eur "),"EUR");
  assert.deepEqual(rh.requisitosRegistroRh("AVISO_FERIAS",["valorFerias"]),{familias:["ferias"],monetario:true,camposLocais:false});
  assert.deepEqual(rh.requisitosRegistroRh("TRCT",["monthlyFgts","descontoInss"]),{familias:["rescisao"],monetario:true,camposLocais:true});
});
