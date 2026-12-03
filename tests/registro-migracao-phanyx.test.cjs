"use strict";
const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"),path=require("node:path");
// Fixture minima isolada: teste de transformacao de texto, NAO usa banco nem Asaas.
const schema=path.join(__dirname,"..","prisma","schema.prisma");
const migracao=path.join(__dirname,"..","prisma","migrations","20261203120000_solicitacao_migracao_phanyx","migration.sql");
test("modelos de solicitacao e ciclos foram adicionados",()=>{
 const s=fs.readFileSync(schema,"utf8");
 assert.match(s,/model SolicitacaoMigracaoPhanyx \{/);
 assert.match(s,/model CicloPromocaoMigracaoPhanyx \{/);
 assert.match(s,/solicitacaoMigracaoPhanyx\s+SolicitacaoMigracaoPhanyx\?/);
});
test("solicitacao exige aprovacao e nao deve ser ativada por padrao",()=>{
 const s=fs.readFileSync(schema,"utf8");
 const bloco=s.match(/model SolicitacaoMigracaoPhanyx \{[\s\S]*?^\}/m)?.[0];
 assert.ok(bloco);
 assert.match(bloco,/status\s+String\s+@default\("PENDENTE"\)/);
 assert.match(bloco,/aprovadaEm\s+DateTime\?/);
 assert.match(bloco,/descontoPercentual\s+Decimal\s+@default\(70\.00\)/);
 assert.match(bloco,/quantidadeMensalidades\s+Int\s+@default\(12\)/);
});
test("registro de ciclo e idempotente por solicitacao e numero",()=>{
 const s=fs.readFileSync(schema,"utf8");
 assert.match(s,/@@unique\(\[solicitacaoId, numeroCiclo\]\)/);
 assert.match(s,/asaasPaymentId\s+String\?\s+@unique/);
});
test("migracao cria apenas duas tabelas sem alterar tabelas antigas",()=>{
 const sql=fs.readFileSync(migracao,"utf8");
 assert.equal((sql.match(/CREATE TABLE /g)||[]).length,2);
 assert.doesNotMatch(sql,/\b(?:UPDATE|DELETE|DROP|TRUNCATE)\b\s+(?:TABLE|"AssinaturaPhanyx"|"Instituicao")/i);
 assert.match(sql,/CHECK \("numeroCiclo" >= 1 AND "numeroCiclo" <= 12\)/);
 assert.match(sql,/CREATE UNIQUE INDEX "SolicitacaoMigracaoPhanyx_cnpj_aberta_key"/);
});
