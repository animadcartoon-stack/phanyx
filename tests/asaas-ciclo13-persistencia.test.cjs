"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "lib/migracao/asaas-automatico.ts"), "utf8");
const sql = fs.readFileSync(path.join(root, "prisma/migrations/20261203120000_solicitacao_migracao_phanyx/migration.sql"), "utf8");
const planner = require(path.join(root, "lib/migracao/planejar-cobrancas.cjs"));

test("Banco registra somente 1 a 12 como ciclo promocional", () => {
  assert.match(sql, /"numeroCiclo"\s*>=\s*1\s+AND\s+"numeroCiclo"\s*<=\s*12/);
});
test("Executor só insere ciclos de 1 a 12 na tabela promocional", () => {
  const ini = source.indexOf("for (const pagamento of pagamentosConfirmados)");
  const fim = source.indexOf("const ciclo13 = pagamentosConfirmados.find", ini);
  assert.ok(ini >= 0 && fim > ini, "Loop de conciliação precisa existir");
  const trecho = source.slice(ini, fim);
  assert.match(trecho, /if \(planejada\.ciclo >= 1 && planejada\.ciclo <= 12\)\s*\{\s*await prisma\.cicloPromocaoMigracaoPhanyx\.upsert\(/);
  assert.equal((trecho.match(/cicloPromocaoMigracaoPhanyx\.upsert\(/g)||[]).length, 1);
});
test("Motor mantém a 13ª mensalidade em valor integral", () => {
  assert.equal(planner.cobrar({base:100000,alunos:0,polos:0},{base:true,alunos:false,polos:false},12).pagar,30000);
  assert.equal(planner.cobrar({base:100000,alunos:0,polos:0},{base:true,alunos:false,polos:false},13).pagar,100000);
  assert.equal(planner.cobrar({base:100000,alunos:0,polos:0},{base:true,alunos:false,polos:false},14).pagar,100000);
});
