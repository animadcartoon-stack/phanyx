require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'Node'}});
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {moverSecaoAnexo,excluirSecaoAnexo,separarSecoesAnexos}=require('../../lib/documentos/secoes-anexos-editor.ts');
const m='<div data-phanyx-start-annex="true"></div>', a='<p>Principal {{institutionName}}</p>', b='<h2>Anexo I</h2><p style="color:red">A</p>', c='<h2>Anexo II</h2><div data-phanyx-choice="%7B%7D"></div>', d='<h2>Anexo III</h2><table><tr><td>Dados</td></tr></table>', html=[a,b,c,d].join(m);
test('reordena anexos sem modificar o principal ou o HTML dos anexos',()=>{
 assert.deepEqual(separarSecoesAnexos(moverSecaoAnexo(html,1,3)).partes,[a,c,d,b]);
 assert.equal(moverSecaoAnexo(html,3,1),[a,d,b,c].join(m));
 assert.throws(()=>moverSecaoAnexo(html,0,1));assert.throws(()=>moverSecaoAnexo(html,1,0));
});
test('exclui apenas o anexo escolhido e protege o documento principal',()=>{
 assert.equal(excluirSecaoAnexo(html,2),[a,b,d].join(m));assert.equal(excluirSecaoAnexo(a+m+b,1),a);
 assert.throws(()=>excluirSecaoAnexo(html,0));assert.throws(()=>excluirSecaoAnexo(html,9));
 assert.throws(()=>excluirSecaoAnexo('<div>'+m+'</div>',1));
});
test('editor exige confirmacao e invalida callbacks da secao anterior',()=>{
 const s=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
 assert.match(s,/if \(!confirmarExclusao \|\| ativo === 0\) return/);
 assert.match(s,/revisaoRef\.current === revisaoSecao/);
 assert.match(s,/moverSecaoAnexo\(atual\.current\.html, ativo, destino\)/);
});
