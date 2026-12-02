const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const e=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');const r=fs.readFileSync('components/documentos/ReguaTermoPHANYX.tsx','utf8');const p=fs.readFileSync('components/documentos/ParagrafoTermoPHANYX.tsx','utf8');
test('contraste ativo restrito ao modo termo inclusive barra flutuante',()=>{assert.ok(e.includes('modoTermo ? " phanyx-toolbar-termo" : ""'));assert.ok(e.includes('button[aria-pressed="true"]'));assert.ok(e.includes('color: #ffffff !important'));});
test('regua no papel apenas no modo termo e quatro marcadores integrados',()=>{assert.ok(e.includes('<ReguaTermoPHANYX editor={editor} />'));assert.ok(e.includes('modoTermo && <ReguaTermoPHANYX'));assert.equal((e.match(/<ReguaTermoPHANYX editor=\{editor\}/g)||[]).length,1);assert.ok(!r.includes('sticky top-0'));for(const k of ['primeiraLinha','recuoEsquerdo','recuoDireito'])assert.ok(r.includes(k));assert.ok(r.includes('role="slider"'));assert.ok(r.includes('setPointerCapture'));assert.ok(!r.includes('type="range"'));assert.ok(r.includes('aplicarAtributosParagrafo(editor'));});
test('painel e regua leem a selecao e compartilham comando de formatacao',()=>{assert.ok(p.includes("editor.on('selectionUpdate',sync)"));assert.ok(p.includes("editor.off('selectionUpdate',sync)"));assert.ok(p.includes('aplicarAtributosParagrafo(editor,attrs)'));assert.ok(r.includes('useParagrafoAtual(editor)'));});

test('preserva selecao durante recuo e ignora eco sanitizado do formulario',()=>{assert.ok(e.includes('selecaoOriginal.resolve(trRecuo.doc)'));assert.ok(e.includes('sanitizarConteudoTermo(ultimoHtmlEmitidoRef.current)'));assert.ok(p.includes('selecaoOriginal.resolve(tr.doc)'));});
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const {ajustarMarcador,posicoesRegua}=require('../../lib/termos-matricula/regua.ts');
const perto=(a,b)=>assert.ok(Math.abs(a-b)<0.002,`${a} != ${b}`);
test('marcadores movem primeira linha, demais linhas e paragrafo inteiro independentemente',()=>{
 let attrs=ajustarMarcador({},'primeiraLinha',1.25);perto(posicoesRegua(attrs).primeiraLinha,1.25);
 attrs={...attrs,...ajustarMarcador(attrs,'recuoEsquerdo',2)};perto(posicoesRegua(attrs).primeiraLinha,1.25);perto(posicoesRegua(attrs).recuoEsquerdo,2);
 attrs={...attrs,...ajustarMarcador(attrs,'paragrafo',3)};perto(posicoesRegua(attrs).primeiraLinha,2.25);perto(posicoesRegua(attrs).recuoEsquerdo,3);
 attrs={...attrs,...ajustarMarcador(attrs,'recuoDireito',15)};perto(posicoesRegua(attrs).recuoDireito,15);
});

test('arraste mantém referência original e adia paginação até soltar',()=>{
 assert.ok(r.includes('selecao:editor.state.selection.getBookmark()'));
 assert.ok(r.includes('a?.attrs||atributosParagrafoAtual(editor)'));
 assert.ok(r.includes('selecao.map(transaction.mapping)'));
 assert.ok(p.includes('tr.setNodeAttribute(pos,k,v)'));
 assert.ok(e.includes('trRecuo.setNodeAttribute('));
 assert.ok(e.includes('if (estaArrastandoRegua(editor)) return;'));
 assert.ok(e.includes('transaction.getMeta("phanyxReguaFinalizada")'));
});
