const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const sql=fs.readFileSync('prisma/migrations/20261207213000_vinculo_recebimento_online/migration.sql','utf8');const schema=fs.readFileSync('prisma/schema.prisma','utf8');
test('vinculo opcional sem preenchimento automatico',()=>{assert.match(sql,/ADD COLUMN "contaRecebimentoId" INTEGER,/);assert.doesNotMatch(sql,/\bUPDATE\s+"MatriculaOnlineIbePagamento"/i);assert.match(schema,/contaRecebimentoId Int\?/);});
test('conta deve pertencer a instituicao do recebimento',()=>assert.match(sql,/FOREIGN KEY \("contaRecebimentoId", "instituicaoRecebimentoId"\) REFERENCES "ContaFinanceiraInstituicao"\("id", "instituicaoId"\) ON DELETE RESTRICT ON UPDATE RESTRICT/));
test('instituicao deve coincidir com a origem da matricula',()=>assert.match(sql,/FOREIGN KEY \("matriculaOnlineIbeId", "instituicaoRecebimentoId"\) REFERENCES "MatriculaOnlineIbe"\("id", "instituicaoId"\)/));
test('vinculo completo ou integralmente ausente',()=>{for(const campo of ['instituicaoRecebimentoId','contaRecebimentoId','moedaRecebimento']){assert.ok(sql.includes('"'+campo+'" IS NULL'));assert.ok(sql.includes('"'+campo+'" IS NOT NULL'));}});
test('receitas comerciais nao sao alteradas',()=>{assert.doesNotMatch(sql,/ALTER TABLE "(?:AssinaturaPhanyx|CheckoutPagamento|AsaasWebhookEvento)"/);});
