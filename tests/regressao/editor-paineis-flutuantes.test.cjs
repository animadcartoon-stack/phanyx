const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const {posicionarMenuEditor} = require('../../lib/documentos/posicao-menu-editor.ts');
const editor = fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
const menu = fs.readFileSync('components/documentos/MenuFlutuanteEditorPHANYX.tsx','utf8');
test('menu cabe à direita e abaixo quando há espaço',()=>{
 assert.deepEqual(posicionarMenuEditor({left:1000,top:40,bottom:80},1200,800,300),{left:904,top:84,width:288,maxHeight:320});
});
test('menu abre acima quando falta espaço abaixo',()=>{
 assert.deepEqual(posicionarMenuEditor({left:20,top:700,bottom:740},1200,800,300),{left:20,top:396,width:288,maxHeight:320});
});
test('menu respeita viewport estreito e altura limitada',()=>{
 const p=posicionarMenuEditor({left:0,top:100,bottom:140},260,240,600);
 assert.ok(p.left>=8 && p.left+p.width<=252); assert.ok(p.top>=8 && p.top+p.maxHeight<=232);
});
test('painel de tabela tem uma única montagem fora das duas toolbars',()=>{
 const toolbar=editor.slice(editor.indexOf('function renderizarFerramentas()'),editor.indexOf('className="phanyx-editor-dock-layout"'));
 assert.ok(!toolbar.includes('phanyx-table-tools-panel'));
 assert.equal((editor.match(/mostrarPainelTabela && renderizarPainelTabela\(\)/g)||[]).length,1);
 assert.ok(editor.includes('memorizarContextoTabela();'));
 assert.ok(editor.includes('max-height: calc(100dvh - 16px)'));
});
test('lista tem um único portal e preserva ações e seleção',()=>{
 assert.equal((editor.match(/<MenuFlutuanteEditorPHANYX /g)||[]).length,1);
 assert.ok(menu.includes('document.body')); assert.ok(menu.includes('pointerdown')); assert.ok(menu.includes('Escape')); assert.ok(menu.includes('event.preventDefault()'));
 assert.ok(editor.includes('ESTILOS_LISTA.filter')); assert.ok(editor.includes('aplicarEstiloLista(estilo)'));
});
