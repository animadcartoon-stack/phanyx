const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const m={exports:{}};new Function('module','exports','require',ts.transpileModule(fs.readFileSync('lib/financeiro/identidade-conta-asaas.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports,require);
const {identidadeCarteira:f,podeVincularIdentidade:v,alteracaoInvalidaVerificacao:a}=m.exports;
test('identidade exige documento coincidente e cadastro aprovado',()=>{assert.equal(f('PRODUCAO','wallet','DIVERGENTE','APPROVED'),null);assert.equal(f('PRODUCAO','wallet','COINCIDE','PENDING'),null);});
test('identidade nao aceita carteira vazia',()=>assert.equal(f('PRODUCAO',' ','COINCIDE','APPROVED'),null));
test('identidade distingue producao e sandbox sem expor carteira',()=>{const p=f('PRODUCAO','wallet','COINCIDE','APPROVED'),s=f('SANDBOX','wallet','COINCIDE','APPROVED');assert.match(p,/^[a-f0-9]{64}$/);assert.notEqual(p,s);assert.equal(s,f('HOMOLOGACAO','wallet','COINCIDE','APPROVED'));});
test('identidade previamente vinculada nao pode ser trocada',()=>{assert.equal(v(null,'a'),true);assert.equal(v('a','a'),true);assert.equal(v('a','b'),false);assert.equal(v('a',null),false);});
test('edicao relevante invalida verificacao',()=>{assert.equal(a({titularDocumento:'novo'},{titularDocumento:'antigo'}),true);assert.equal(a({credenciaisCriptografadas:'novo'},{credenciaisCriptografadas:'antigo'}),true);assert.equal(a({nome:'novo'},{nome:'antigo'}),false);assert.equal(a({iban:'igual'},{iban:'igual'}),false);});
