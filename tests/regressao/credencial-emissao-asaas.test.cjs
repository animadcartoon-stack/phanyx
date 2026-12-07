const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync('lib/financeiro/credencial-emissao-asaas.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports);
const {identidadeAptaParaEmissao:i,baseOficialAsaas:b,exigirMesmaCredencial:c}=m.exports;
test('identidade registrada valida',()=>assert.equal(i('a'.repeat(64),new Date()),true));
test('identidade ausente ou invalidada bloqueia',()=>{assert.equal(i(null,new Date()),false);assert.equal(i('a'.repeat(64),null),false);assert.equal(i('a'.repeat(64),new Date('x')),false);});
test('data futura bloqueia',()=>assert.equal(i('a'.repeat(64),new Date(Date.now()+60000)),false));
test('host oficial e ambiente conhecidos',()=>assert.equal(b('PRODUCAO','https://api.asaas.com/v3/'),'https://api.asaas.com/v3'));
test('host arbitrario e ambiente desconhecido bloqueados',()=>{assert.throws(()=>b('PRODUCAO','https://example.org'));assert.throws(()=>b('OUTRO'));assert.throws(()=>b('PRODUCAO','https://api-sandbox.asaas.com/v3'));});
test('credencial efetiva deve coincidir com a local',()=>{assert.doesNotThrow(()=>c('a','a','base','base'));assert.throws(()=>c('a','b','base','base'));assert.throws(()=>c('a','a','base','outra'));assert.throws(()=>c('','','base','base'));});
