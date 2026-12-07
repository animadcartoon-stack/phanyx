const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync('lib/financeiro/status-verificacao-conta.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const f=m.exports.estadoVerificacaoConta;const base={ativa:true,provedor:'ASAAS',integracaoAtiva:true,credenciaisConfiguradas:true,identidadeFinanceiraVinculada:true,conexaoVerificadaEm:'2026-01-01T00:00:00Z'};const agora=Date.parse('2026-02-01T00:00:00Z');const estado=x=>f({...base,...x},agora);
test('identidade e data confirmadas',()=>assert.equal(estado({}),'VERIFICADA'));
test('conta inativa tem prioridade',()=>assert.equal(estado({ativa:false}),'INATIVA'));
test('operacao manual e provedor sem suporte',()=>{assert.equal(estado({provedor:'MANUAL',integracaoAtiva:false}),'MANUAL');assert.equal(estado({provedor:'OUTRO'}),'NAO_SUPORTADA');assert.equal(estado({integracaoAtiva:false}),'MANUAL');});
test('conta nunca verificada',()=>assert.equal(estado({identidadeFinanceiraVinculada:false,conexaoVerificadaEm:null}),'NAO_VERIFICADA'));
test('vinculo sem data, credencial ou data valida',()=>{for(const x of [{conexaoVerificadaEm:null},{credenciaisConfiguradas:false},{conexaoVerificadaEm:'x'},{conexaoVerificadaEm:'2027-01-01'}])assert.equal(estado(x),'INVALIDADA');});
