const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const read = (path) => fs.readFileSync(path,"utf8");
function helper(){
  const m={exports:{}};
  new Function("module","exports",ts.transpileModule(read("lib/academico/boletim-indicador.ts"),
    {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);
  return m.exports;
}
test("normaliza escalas, exclui notas retidas e distingue zero de ausência",()=>{
  const {percentualDaNota, indicadorNotasLiberadas}=helper();
  assert.equal(percentualDaNota(8,10),80);
  assert.equal(percentualDaNota(16,20),80);
  assert.equal(percentualDaNota(0,10),0);
  assert.equal(percentualDaNota(0,0),null);
  assert.equal(percentualDaNota(21,20),null);
  assert.equal(percentualDaNota(null,20),null);
  const r=(nota,notaMaxima,notaLiberada=true)=>({nota,notaMaxima,notaLiberada});
  assert.deepEqual(indicadorNotasLiberadas([r(8,10),r(16,20),r(1,10,false),r(null,10),r(4,0)]),{mediaPercentual:80,quantidadeLiberada:2,somaPercentual:160});
  assert.equal(indicadorNotasLiberadas([r(17,20,false)]).mediaPercentual,null);
  assert.equal(indicadorNotasLiberadas([r(0,10)]).mediaPercentual,0);
});
test("liberação de prova não cria zeros e respeita data agendada",()=>{
  const {notaDeProvaLiberada}=helper();
  const data="2027-01-01T12:00:00Z", dataFutura="2027-01-02T12:00:00Z", agora=new Date(data);
  const prova={finalizada:true,notaFinal:0,mostrarNotaAoFinal:false,notaDisponivelEm:data};
  assert.equal(notaDeProvaLiberada(prova,agora),true);
  assert.equal(notaDeProvaLiberada({...prova,notaDisponivelEm:dataFutura},agora),false);
  assert.equal(notaDeProvaLiberada({...prova,notaFinal:null},agora),false);
  assert.equal(notaDeProvaLiberada({...prova,finalizada:false,mostrarNotaAoFinal:true},agora),false);
});
test("Admin confere registros reais; a rota legada não tenta gravar ou fingir sucesso",()=>{
  const rota=read("app/api/nota/route.ts"), tela=read("app/admin/notas/page.tsx");
  assert.match(rota,/isAdminLike\(user\.role\)/);
  assert.match(rota,/prisma\.tentativaProva\.findMany/);
  assert.match(rota,/prisma\.entregaAtividade\.findMany/);
  assert.match(rota,/status: 405/);
  assert.doesNotMatch(rota,/prisma\.nota\.upsert/);
  assert.doesNotMatch(tela,/method:\s*"POST"/);
  assert.match(tela,/!res\.ok/);
});

test("os estados da consulta e a explicação do indicador existem nos cinco idiomas",()=>{
  const idiomas=["pt-BR","pt-PT","en-US","es-ES","fr-FR"];
  const mensagens=idiomas.map(i=>JSON.parse(read(`messages/${i}.json`).replace(/^\uFEFF/,"")));
  const base=mensagens[0];
  for(const m of mensagens){
    assert.deepEqual(Object.keys(m.AdminGradeReview).sort(),Object.keys(base.AdminGradeReview).sort());
    assert.deepEqual(Object.keys(m.StudentGradebook.indicator).sort(),Object.keys(base.StudentGradebook.indicator).sort());
  }
  const correcao=read("app/professor/entregas/[entregaId]/page.tsx");
  assert.match(correcao,/json\?\.id !== Number\(entregaId\) \|\| json\?\.nota !== notaNumerica \|\| !json\?\.corrigidaEm/);
  assert.doesNotMatch(read("app/aluno/boletim/page.tsx"),/nota\s*>=\s*[57]/);
});
