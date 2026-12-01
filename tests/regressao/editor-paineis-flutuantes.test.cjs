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
 assert.ok(editor.includes('max-height: calc(100dvh - var(--phanyx-table-dock-top, 8px) - 8px)'));
});
test('lista tem um único portal e preserva ações e seleção',()=>{
 assert.equal((editor.match(/<MenuFlutuanteEditorPHANYX /g)||[]).length,1);
 assert.ok(menu.includes('document.body')); assert.ok(menu.includes('pointerdown')); assert.ok(menu.includes('Escape')); assert.ok(menu.includes('event.preventDefault()'));
 assert.ok(editor.includes('ESTILOS_LISTA.filter')); assert.ok(editor.includes('aplicarEstiloLista(estilo)'));
});

test('barra fica fora da grade de tabela e folha',()=>{
 const inicio=editor.indexOf('className="phanyx-editor-dock-layout"');
 const grade=editor.indexOf('className="phanyx-editor-dock-workspace"',inicio);
 assert.ok(inicio>=0 && grade>inicio);
 assert.ok(editor.indexOf('ref={barraOriginalRef}',inicio)<grade);
 assert.ok(editor.indexOf('phanyx-editor-dock-paper overflow-x-auto',grade)>grade);
 assert.ok(editor.indexOf('mostrarPainelTabela && renderizarPainelTabela()',grade)>grade);
});


test('Chromium: painel cabe na área administrativa e mantém a largura da barra e do A4', async t => {
 const puppeteer=require('puppeteer-core');
 const executavel=[process.env.CHROME_EXECUTABLE_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
 if(!executavel && process.platform!=='linux') return t.skip('Chrome local não encontrado; configure CHROME_EXECUTABLE_PATH');
 const chromium=executavel?null:(await import('@sparticuz/chromium')).default;
 const browser=await puppeteer.launch({executablePath:executavel||await chromium.executablePath(),args:executavel?['--no-sandbox']:chromium.args,headless:executavel?true:'shell'});
 try {
  const page=await browser.newPage();
  const inicio=editor.indexOf('        .phanyx-editor-dock-layout {');
  const fim=editor.indexOf('        html[data-theme="system"].dark .phanyx-editor-table-dock',inicio);
  assert.ok(inicio>=0&&fim>inicio);
  const css=editor.slice(inicio,fim);
  const html=`<style>*{box-sizing:border-box}body{margin:0}main{margin-left:300px;padding:24px;min-width:0}.toolbar{height:180px}.sheet{width:210mm;height:1100px;margin:auto;background:white}.phanyx-editor-dock-paper{padding:24px;background:#eee}.phanyx-editor-table-dock{padding:12px;border:1px solid #999;background:white}.phanyx-editor-table-dock-header{height:32px}.tools{height:1400px}@media(max-width:700px){main{margin-left:0;padding:12px}}${css}</style><main><div class="phanyx-editor-dock-layout"><div class="phanyx-editor-dock-document"><div class="toolbar">Toolbar</div><div class="phanyx-editor-dock-workspace" data-table-open="true"><div class="phanyx-editor-dock-paper"><div class="sheet"></div></div><aside class="phanyx-editor-table-dock"><div class="phanyx-editor-table-dock-header">Tabela <button>×</button></div><div class="tools"></div></aside></div></div></div></main>`;
  for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1024,768],[390,844]]) {
   await page.setViewport({width,height});await page.setContent(html);
   const r=await page.evaluate(()=>{
    const q=s=>document.querySelector(s),rect=s=>q(s).getBoundingClientRect();
    const panel=rect('aside'),toolbar=rect('.toolbar'),paper=rect('.phanyx-editor-dock-paper'),sheet=rect('.sheet'),layout=rect('.phanyx-editor-dock-layout');
    return {panelRight:panel.right,toolbarWidth:toolbar.width,layoutWidth:layout.width,panelTop:panel.top,toolbarBottom:toolbar.bottom,paperRight:paper.right,panelLeft:panel.left,sheetWidth:sheet.width,overflow:document.documentElement.scrollWidth>innerWidth,stacked:panel.bottom<=paper.top,scroll:q('aside').scrollHeight>q('aside').clientHeight};
   });
   assert.ok(r.panelRight<=width&&!r.overflow,JSON.stringify(r));
   assert.equal(r.toolbarWidth,r.layoutWidth);
   assert.ok(r.panelTop>=r.toolbarBottom);
   assert.ok(r.stacked||r.paperRight<=r.panelLeft);
   assert.ok(Math.abs(r.sheetWidth-210*96/25.4)<0.1);
   assert.ok(r.scroll);
  }
 } finally {await browser.close();}
});
