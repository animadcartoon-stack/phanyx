'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const ler=p=>fs.readFileSync(path.join(root,p),'utf8');
const {planejarCobrancas}=require('../lib/migracao/planejar-cobrancas.cjs');
const entrada=(historico=[])=>({
  solicitacao:{status:'ATIVA',aprovadaEm:'2026-12-01',aprovadaPorId:1,comprovanteChave:'prova',assinaturaPhanyxId:4,primeiraCobrancaEm:'2027-02-01',descontoPercentual:70,quantidadeMensalidades:12},
  assinatura:{id:4,asaasSubscriptionId:'sub_sandbox',asaasCycle:'MONTHLY'},
  pagamentos:[{id:'pay_A',subscription:'sub_sandbox',dueDate:'2027-02-01',status:'RECEIVED',valorCentavos:3000}],
  componentesCentavos:{base:10000,alunos:0,polos:0},
  itensElegiveis:{base:true,alunos:true,polos:true},historicoCiclos:historico,
});
test('pagamento já recebido preserva histórico mesmo se a base vigente mudar',()=>{
  const v=entrada([{numeroCiclo:1,asaasPaymentId:'pay_A',valorCobradoCentavos:3000}]);
  v.componentesCentavos.base=20000;
  const out=planejarCobrancas(v);
  assert.equal(out.seguro,true,JSON.stringify(out.problemas));
  assert.ok(!out.acoes.some(a=>a.paymentId==='pay_A'));
});
test('pagamento recebido não pode trocar de ID histórico',()=>{
  const out=planejarCobrancas(entrada([{numeroCiclo:1,asaasPaymentId:'pay_ERRADO',valorCobradoCentavos:3000}]));
  assert.equal(out.seguro,false);
});
test('historico incorreto de valor pago bloqueia tudo',()=>{
  const out=planejarCobrancas(entrada([{numeroCiclo:1,asaasPaymentId:'pay_A',valorCobradoCentavos:9999}]));
  assert.equal(out.seguro,false);
});
test('cron exige CRON_SECRET e modo sandbox; nenhuma API pública sem autenticação',()=>{
  const c=ler('app/api/internal/financeiro/migracao-asaas/processar/route.ts');
  const b=ler('lib/migracao/asaas-automatico.ts');
  assert.match(c,/CRON_SECRET/);assert.match(c,/authorization/);
  assert.match(b,/PHANYX_MIGRACAO_BANCO_HOMOLOGACAO/);
  assert.match(b,/api-sandbox\.asaas\.com/);
  assert.doesNotMatch(b,/updatePendingPayments:\s*true/);
});
test('recalculo normal não altera assinatura promocional ativa',()=>{
 const c=ler('lib/recalcular-assinatura-phanyx.ts');
 assert.match(c,/status: "ATIVA"/); assert.match(c,/!migracaoAtiva/);
});
test('ativacao exige Master, assinatura vinculada, ambiente autorizado e match por CNPJ/email',()=>{
 const c=ler('app/api/master/migracoes/[id]/ativar/route.ts');
 for(const s of ['migracaoHabilitada','isMasterAdmin','cpfCnpj: s.cnpj','email: s.emailContato','itensElegiveis','executarPromocaoMigracao'])assert.ok(c.includes(s),s);
});
test('cron está protegido e registrado em Vercel para execução programada',()=>{
 const cfg=JSON.parse(ler('vercel.json'));
 assert.ok(cfg.crons.some(c=>c.path==='/api/internal/financeiro/migracao-asaas/processar'));
});
