const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');const m={exports:{}};new Function('module','exports',ts.transpileModule(fs.readFileSync('lib/financeiro/catalogo-importacao.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports);const {lerCsvBancos:f,verificarImportacao:v}=m.exports;
test('zeros e separador ponto e virgula',()=>assert.equal(f('pais;nome;codigo;aliases\nBR;Teste;001;T')[0].codigo,'001'));
test('aspas e virgula',()=>assert.equal(f('pais,nome,codigo,aliases\nUS,"Banco, SA",,')[0].nome,'Banco, SA'));
test('aspas incompletas',()=>assert.throws(()=>f('pais;nome;codigo;aliases\nBR;"Banco;001;')));
test('alias duplicado',()=>assert.equal(v(f('pais;nome;codigo;aliases\nBR;Teste;001;T'),[{pais:'BR',nome:'Outro',aliases:['T'],codigos:[]}])[0].erro,'NOME_DUPLICADO'));
test('duplicidade dentro do lote',()=>assert.equal(v(f('pais;nome;codigo;aliases\nBR;Teste;001;\nBR;Outro;001;'),[])[1].erro,'CODIGO_DUPLICADO'));
