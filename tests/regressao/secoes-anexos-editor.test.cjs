require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'Node'}});
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const marker='<div data-phanyx-start-annex="true"></div>';
test('editor usa secoes independentes e preserva o documento completo',()=>{
 const s=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
 assert.match(s,/value=\{secoes\.partes\[ativo\]\}/);
 assert.match(s,/editarSecaoAnexo\(atual\.current\.html,ativo,html\)/);
 assert.match(s,/documentoCompleto \?\? value/);
});
test('separacao e reuniao sem perda; altera somente secao ativa',()=>{
 const {separarSecoesAnexos,reunirSecoesAnexos,editarSecaoAnexo,acrescentarSecaoAnexo}=require('../../lib/documentos/secoes-anexos-editor.ts');
 const a='<p style="color:red">{{institutionName}}</p>', b='<h2>Anexo IV</h2><div data-phanyx-choice="%7B%7D"></div>', c='<table><tbody><tr><td><p>Texto</p></td></tr></tbody></table>';
 const html=a+marker+b+marker+c;
 assert.deepEqual(separarSecoesAnexos(html).partes,[a,b,c]);
 assert.equal(reunirSecoesAnexos(separarSecoesAnexos(html)),html);
 assert.equal(editarSecaoAnexo(html,1,'<p>Novo</p>'),a+marker+'<p>Novo</p>'+marker+c);
 assert.equal(acrescentarSecaoAnexo(html,'<p>Outro</p>'),html+marker+'<p>Outro</p>');
 assert.equal(editarSecaoAnexo(html,0,'<p>Maior contrato</p>'.repeat(100)), '<p>Maior contrato</p>'.repeat(100)+marker+b+marker+c);
 assert.equal(separarSecoesAnexos('<p title="'+marker.replaceAll('"','&quot;')+'">x</p><!--'+marker+'-->').partes.length,1);
 assert.equal(separarSecoesAnexos('<div>'+marker+'</div>').compativel,false);
 assert.throws(()=>editarSecaoAnexo(html,9,'x'));
});
