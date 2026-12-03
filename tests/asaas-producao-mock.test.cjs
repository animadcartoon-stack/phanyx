'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const path = require('node:path');
const ts = require('typescript');
const { addMonthsYYYYMMDD } = require('../lib/regras-migracao.cjs');
const { planejarCobrancas } = require('../lib/migracao/planejar-cobrancas.cjs');

function ambiente({quantidade=0, pagamento13='PENDING'}={}) {
  const ids = Array.from({length:quantidade},(_,i)=>`pay_${i+1}`);
  const pagamentos=ids.map((id,i)=>({id,subscription:'sub_teste',dueDate:addMonthsYYYYMMDD('2027-02-01',i),status:i<12?'RECEIVED':pagamento13,value:300}));
  const ciclos=pagamentos.filter((p,i)=>i<12).map((p,i)=>({numeroCiclo:i+1,asaasPaymentId:p.id,valorPromocional:300}));
  const assinatura={id:4,instituicaoId:9,asaasSubscriptionId:'sub_teste',asaasCustomerId:'cus_999',asaasCycle:'MONTHLY',primeiraCobrancaEm:new Date('2027-02-01T12:00:00Z')};
  const s={id:'sol_teste',status:'ATIVA',aprovadaEm:new Date('2026-12-01T12:00:00Z'),aprovadaPorId:1,comprovanteChave:'comprovante',assinaturaPhanyxId:4,assinaturaPhanyx:assinatura,primeiraCobrancaEm:assinatura.primeiraCobrancaEm,descontoPercentual:70,quantidadeMensalidades:12,itensElegiveis:{base:true,alunos:false,polos:false},ciclos};
  const atual={...assinatura,valorBase:1000,valorPorAluno:0,valorPorPoloExtra:0,alunosAtivosReferencia:0,polosReferencia:1,polosInclusosContrato:1};
  const remoto={id:'sub_teste',customer:'cus_999',value:1000,cycle:'MONTHLY',nextDueDate:addMonthsYYYYMMDD('2027-02-01',quantidade),status:'ACTIVE'};
  const edits=[];
  const prisma={
    solicitacaoMigracaoPhanyx:{
      async updateMany(x) { if(x.data.sincronizacaoToken) { if(s.status!=='ATIVA')return {count:0};s.sincronizacaoToken=x.data.sincronizacaoToken;return {count:1}; } if(x.where?.sincronizacaoToken && x.where.sincronizacaoToken!==s.sincronizacaoToken)return {count:0};Object.assign(s,x.data);return {count:1}; },
      async findUnique() {return s;}
    },
    assinaturaPhanyx:{async findUniqueOrThrow(){return atual;}},
    cicloPromocaoMigracaoPhanyx:{async upsert(x){const item=s.ciclos.find(y=>y.numeroCiclo===x.where.solicitacaoId_numeroCiclo.numeroCiclo);if(item)Object.assign(item,x.update);else s.ciclos.push({...x.create});}}
  };
  const fetchFake=async(url,op={})=>{
    const pathname=new URL(url).pathname;
    const method=op.method||'GET';
    let result;
    if(pathname==='/v3/subscriptions/sub_teste/payments'&&method==='GET')result={data:pagamentos,hasMore:false};
    else if(pathname==='/v3/subscriptions/sub_teste'&&method==='GET')result=remoto;
    else if(pathname==='/v3/subscriptions/sub_teste'&&method==='PUT') {const b=JSON.parse(op.body); edits.push({tipo:'sub',...b});remoto.value=b.value;result=remoto;}
    else if(pathname.startsWith('/v3/payments/')&&method==='PUT'){const id=pathname.split('/').pop();const p=pagamentos.find(x=>x.id===id);if(!p)throw Error('Pagamento não encontrado');const b=JSON.parse(op.body);edits.push({tipo:'pay',id,...b});p.value=b.value;result=p;}
    else throw Error(`Operação não esperada ${method} ${pathname}`);
    return {ok:true,status:200,async json(){return structuredClone(result)}};
  };
  const source=readFileSync(path.join(__dirname,'../lib/migracao/asaas-automatico.ts'),'utf8');
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exp={};
  const fakeRequire = name => {
    if(name==='server-only')return {};
    if(name==='node:crypto')return require('node:crypto');
    if(name==='@/lib/prisma')return {prisma};
    if(name==='@/lib/asaas')return {getAsaasConfig:()=>({apiKey:'PRODUCTION_FAKE_TEST_KEY_NOT_REAL',baseUrl:'https://api.asaas.com/v3'})};
    if(name==='@/lib/recalcular-assinatura-phanyx')return {recalcularAssinaturaPhanyx:async()=>({})};
    if(name==='./planejar-cobrancas.cjs')return {planejarCobrancas};
    throw Error(`Importação inesperada ${name}`);
  };
  runInNewContext(js,{exports:exp,require:fakeRequire,process:{env:{PHANYX_MIGRACAO_ASAAS_EXECUCAO:'production',PHANYX_MIGRACAO_PRODUCAO_APROVADA:'CONFIRMO_OPERACOES_REAIS',ASAAS_ENV:'production',VERCEL_ENV:'production'}},fetch:fetchFake,Date,Buffer,URL,console,encodeURIComponent});
  return {executar:exp.executarPromocaoSandbox,pagamentos,remoto,edits};
}

test('PRODUCAO SIMULADA: sem cobranças geradas, configura a primeira mensalidade em 30% do valor', async()=>{
 const m=ambiente();const r=await m.executar('sol_teste');
 assert.equal(r.ok,true,JSON.stringify(r.problemas));assert.equal(m.remoto.value,300);
 assert.deepEqual(m.edits.map(x=>x.tipo),['sub']);
});
test('PRODUCAO SIMULADA: 13ª cobrança pendente é ajustada para 100% e a próxima assinatura também',async()=>{
 const m=ambiente({quantidade:13});m.remoto.value=300;
 const r=await m.executar('sol_teste');
 assert.equal(r.ok,true,JSON.stringify(r.problemas));assert.equal(m.pagamentos[12].value,1000);assert.equal(m.remoto.value,1000);
 assert.equal(m.edits.filter(x=>x.tipo==='pay').length,1);
 assert.equal(m.edits.filter(x=>x.tipo==='sub').length,1);
 assert.ok(m.edits.every(x=>x.updatePendingPayments!==true));
});
test('PRODUCAO SIMULADA: 13ª cobrança já paga a menor bloqueia qualquer alteração silenciosa',async()=>{
 const m=ambiente({quantidade:13,pagamento13:'RECEIVED'});m.remoto.value=300;
 const r=await m.executar('sol_teste');
 assert.equal(r.ok,false);assert.equal(m.edits.length,0);assert.equal(m.pagamentos[12].value,300);
});
