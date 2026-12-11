const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const os = require("node:os");
const root = path.resolve(__dirname, "../..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const kit = path.join(root, "scripts/migracao-escolar");

test("o kit exige o vencimento original, aceita vencidos e reconcilia saldos sem gravar", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"phanyx-vencimentos-teste-"));
  try {
    fs.cpSync(path.join(kit,"exemplo"),dir,{recursive:true});
    const validar = () => spawnSync(process.execPath,[path.join(kit,"prevalidar.cjs"),"--validar",dir,"--json"],{encoding:"utf8"});
    const ok = validar();
    assert.equal(ok.status,0);
    const data = JSON.parse(ok.stdout);
    assert.equal(data.gravouNoPhanyx,false);
    assert.deepEqual(data.saldosPorMoeda,{EUR:"50.00"});
    const saldos = path.join(dir,"saldos_abertos.csv");
    fs.writeFileSync(saldos,fs.readFileSync(saldos,"utf8").replace("2026-11-30","").replace("2026-12-20","2026-02-29"));
    const falha=validar();
    assert.equal(falha.status,2);
    assert.deepEqual(JSON.parse(falha.stdout).ocorrencias.map(x=>x.codigo),[
      "VENCIMENTO_ORIGINAL_OBRIGATORIO_OU_INVALIDO","VENCIMENTO_ORIGINAL_OBRIGATORIO_OU_INVALIDO",
    ]);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("o histórico importado é isolado do indicador e precisa de liberação explícita", () => {
  const rota = read("app/api/aluno/boletim/historico-importado/route.ts");
  assert.match(rota,/PHANYX_HISTORICO_IMPORTADO !== "true"/);
  assert.match(rota,/visivelAlunoEm: \{ lte: new Date\(\) \}/);
  assert.match(rota,/aluno: \{ instituicaoId, userId: user.id \}/);
  assert.doesNotMatch(read("app/api/aluno/boletim/route.ts"),/notaHistoricaImportada/);
  const sql=read("prisma/migrations/20261211152000_migracao_escolar_historico_e_saldos/migration.sql");
  assert.match(sql,/"vencimentoOriginal" DATE NOT NULL/);
  assert.match(sql,/"valor" <= "escalaMaxima"/);
  assert.match(sql,/FOREIGN KEY \("itemMatriculaId","instituicaoId"\)/);
  assert.match(sql,/FOREIGN KEY \("lancamentoId","instituicaoId"\)/);
});
