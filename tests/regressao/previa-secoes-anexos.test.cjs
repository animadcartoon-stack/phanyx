require("ts-node").register({transpileOnly:true,compilerOptions:{module:"CommonJS",moduleResolution:"Node"}});
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {selecionarConteudoPreviaSecao: selecionar}=require('../../lib/documentos/previa-secoes-anexos.ts');
const {MARCADOR_ANEXO:m}=require('../../lib/documentos/secoes-anexos-editor.ts');
const html='<p>Contrato</p>'+m+'<p>Anexo A</p>'+m+'<p>Anexo B</p>';
test('previa individual conserva HTML e nao injeta assinaturas no anexo',()=>{
 assert.deepEqual(selecionar(html,1,true,'A4_INTEIRA'),{html:'<p>Anexo A</p>',anexo:true});
 assert.deepEqual(selecionar(html,2,true,'A4_INTEIRA'),{html:'<p>Anexo B</p>',anexo:true});
 assert.match(selecionar(html,0,true,'A4_INTEIRA').html,/data-phanyx-contract-signatures/);
 assert.doesNotMatch(selecionar(html,0,true,'A4_INTEIRA').html,/Anexo A/);
 assert.equal(selecionar(html,null,false,'A4_INTEIRA').html,html);
 assert.match(selecionar(html,null,true,'A4_INTEIRA').html,/Anexo B/);
});
test('previa rejeita indices invalidos e modelos nao separaveis',()=>{
 for(const i of [-1,1.5,3,'1',{},true]) assert.equal(selecionar(html,i,true,'A4_INTEIRA'),null);
 assert.equal(selecionar(html,1,true,'DUAS_VIAS_A4'),null);
 assert.equal(selecionar('<div>'+html+'</div>',1,true,'A4_INTEIRA'),null);
});
test('ambas as previas enviam a secao e o servidor valida o recorte',()=>{
 const p=fs.readFileSync('app/admin/documentos/templates/page.tsx','utf8');
 const r=fs.readFileSync('app/api/admin/documentos/templates/preview-pdf-fiel/route.ts','utf8');
 assert.match(p,/secaoPrevia,visualizacao:"navegador"/);
 assert.match(p,/camposVisuais: secaoPrevia[^\n]+\n\s+secaoPrevia,/);
 assert.match(p,/aoSelecionarSecao=\{setSecaoEditada\}/);
 assert.match(r,/selecionarConteudoPreviaSecao\(String/);
 assert.match(r,/!ehHistorico && !previaAnexo/);
});
