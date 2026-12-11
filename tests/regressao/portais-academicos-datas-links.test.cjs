const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
function moduleOf(source) {
  const m={exports:{}};
  new Function("module","exports",ts.transpileModule(fs.readFileSync(source,"utf8"),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
  return m.exports;
}
test("atalhos históricos do aluno levam a telas reais e não leem notas simuladas do navegador",()=>{
  const dashboard=fs.readFileSync("app/aluno/dashboard/page.tsx","utf8");
  const notas=fs.readFileSync("app/aluno/notas/page.tsx","utf8");
  assert.match(dashboard,/redirect\("\/aluno\/disciplinas"\)/);
  assert.match(notas,/redirect\("\/aluno\/boletim"\)/);
  assert.doesNotMatch(dashboard,/fetch\("\/api\/matricula"/);
  assert.doesNotMatch(notas,/localStorage|alunoId\s*=\s*"1"/);
});
test("intervalo acadêmico mantém o mesmo dia e respeita os cinco idiomas",()=>{
  const {formatarDataCivilAcademica}=moduleOf("lib/internacionalizacao/data-civil-academica.ts");
  const old=process.env.TZ;
  try{
    for(const tz of ["America/Los_Angeles","America/Sao_Paulo","Europe/Lisbon","Asia/Tokyo"]){
      process.env.TZ=tz;
      for(const locale of ["pt-BR","pt-PT","en-US","es-ES","fr-FR"]){
        const civil="2027-01-15";
        const expected=new Intl.DateTimeFormat(locale,{timeZone:"UTC"}).format(new Date(civil));
        assert.equal(formatarDataCivilAcademica(civil,locale),expected,locale+" "+tz);
        assert.equal(formatarDataCivilAcademica(civil+"T00:00:00.000Z",locale),expected,locale+" "+tz);
      }
    }
    assert.equal(formatarDataCivilAcademica("2027-02-31","pt-BR"),"—");
    assert.equal(formatarDataCivilAcademica(null,"pt-BR"),"—");
  }finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}
  assert.match(fs.readFileSync("app/professor/turmas/page.tsx","utf8"),/formatarDataCivilAcademica\(turma\.dataInicio, locale\)/);
});
