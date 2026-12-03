"use strict";
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const src=fs.readFileSync(path.join(process.cwd(),'lib/migracao/asaas-automatico.ts'),'utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
function carregar(env){
 let chamadas=0;
 const exp={};
 const fake=(id)=>{
  if(id==='server-only')return {};
  if(id==='node:crypto')return require('node:crypto');
  if(id==='@/lib/prisma')return {prisma:{}};
  if(id==='@/lib/asaas')return {getAsaasConfig:()=>{chamadas++;return {apiKey:'NAO_REAL',baseUrl:env.ASAAS_BASE_URL||'https://api.asaas.com/v3'};}};
  if(id==='@/lib/recalcular-assinatura-phanyx')return {recalcularAssinaturaPhanyx:()=>{throw Error('nao chamar')}};
  if(id==='./planejar-cobrancas.cjs')return {planejarCobrancas:()=>{throw Error('nao chamar')}};
  throw Error('Importacao inesperada '+id);
 };
 vm.runInNewContext(js,{exports:exp,require:fake,process:{env},URL,Date,Buffer,console});
 return {exp,chamadas:()=>chamadas};
}
const e={PHANYX_MIGRACAO_ASAAS_EXECUCAO:'production',PHANYX_MIGRACAO_PRODUCAO_APROVADA:'CONFIRMO_OPERACOES_REAIS',VERCEL_ENV:'production',ASAAS_ENV:'production'};
test('produção desabilitada por padrão e sem autorização explícita',()=>{
 for(const missing of Object.keys(e)) {
  const env={...e};delete env[missing];
  const x=carregar(env);
  assert.equal(x.exp.producaoHabilitada(),false,missing);
  assert.equal(x.exp.migracaoHabilitada(),false,missing);
  assert.equal(x.chamadas(),0);
 }
});
test('configuração completa permite modo produção sem conectar ao Asaas',()=>{
 const x=carregar(e);
 assert.equal(x.exp.producaoHabilitada(),true);
 assert.equal(x.exp.modoExecucaoMigracao(),'production');
 assert.equal(x.chamadas(),0);
});
test('não permite produção com host sandbox, host externo ou URL malformada',()=>{
 for(const url of ['https://api-sandbox.asaas.com/v3','https://exemplo.com/v3','https://api.asaas.com/v4','http://api.asaas.com/v3']){
  assert.equal(carregar({...e,ASAAS_BASE_URL:url}).exp.producaoHabilitada(),false,url);
 }
});
test('não permite sandbox em deploy de produção mesmo com flags sandbox',()=>{
 const x=carregar({PHANYX_MIGRACAO_ASAAS_EXECUCAO:'sandbox',PHANYX_MIGRACAO_BANCO_HOMOLOGACAO:'confirmado',VERCEL_ENV:'production',ASAAS_ENV:'sandbox'});
 assert.equal(x.exp.migracaoHabilitada(),false);
});
test('cron e Master não atualizam cobrança sem controle de ambiente',()=>{
 const cron=fs.readFileSync('app/api/internal/financeiro/migracao-asaas/processar/route.ts','utf8');
 const master=fs.readFileSync('app/api/master/migracoes/[id]/ativar/route.ts','utf8');
 assert.match(cron,/migracaoHabilitada/);
 assert.match(cron,/CRON_SECRET/);
 assert.match(master,/migracaoHabilitada/);
 assert.match(master,/isMasterAdmin/);
});
test('permanecem atualizações individuais e não em massa',()=>{
 assert.match(src,/\/payments\/\$\{encodeURIComponent\(acao.paymentId\)\}/);
 assert.match(src,/updatePendingPayments:\s*false/);
 assert.doesNotMatch(src,/updatePendingPayments:\s*true/);
});
