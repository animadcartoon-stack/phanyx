const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const { limitarZoom, zoomDeEncaixe, scrollCentralizado, retanguloDocumento } = require('../../lib/documentos/zoom-editor.ts');
const editor = fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
const area = fs.readFileSync('components/documentos/AreaPapelZoomPHANYX.tsx','utf8');
test('zoom respeita limites e encaixe preserva A4',()=>{
 assert.equal(limitarZoom(0),25);assert.equal(limitarZoom(300),200);
 assert.equal(zoomDeEncaixe(600,900,794,1123,false),71);
 assert.equal(zoomDeEncaixe(600,600,794,1123,true),50);
});
test('zoom mantém o ponto central da área de trabalho',()=>{
 assert.equal(scrollCentralizado(0,16,1200,.5,600),316);
 assert.equal(scrollCentralizado(316,-300,1600,.5,600),516);
});
test('medidas persistidas são independentes do zoom',()=>{
 for(const escala of [.25,.75,1,2]){
  const el={closest:()=>({getAttribute:()=>String(escala)}),getBoundingClientRect:()=>({left:100*escala,top:200*escala,width:794*escala,height:1123*escala})};
  assert.deepEqual(retanguloDocumento(el),{left:100,top:200,width:794,height:1123});
 }
});
test('editor usa uma única folha com zoom e régua, sem alterar o PDF',()=>{
 assert.equal((editor.match(/<AreaPapelZoomPHANYX /g)||[]).length,1);
 assert.ok(area.includes('width: "210mm", zoom: zoom / 100'));
 assert.ok(editor.includes('retanguloDocumento(elemento)'));
 assert.ok(area.includes('setPointerCapture'));
 assert.ok(editor.includes('phanyx-table-divider'));
});
test('Chromium: folha e painel ocupam colunas independentes em qualquer escala', async t=>{
 const puppeteer=require('puppeteer-core');
 const executavel=[process.env.CHROME_EXECUTABLE_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
 if(!executavel && process.platform!=='linux') return t.skip('Chrome local não encontrado');
 const chromium=executavel?null:(await import('@sparticuz/chromium')).default;
 const browser=await puppeteer.launch({executablePath:executavel||await chromium.executablePath(),args:executavel?['--no-sandbox']:chromium.args,headless:executavel?true:'shell'});
 try{
  const page=await browser.newPage();const css=editor.slice(editor.indexOf('        .phanyx-editor-dock-layout {'),editor.indexOf('        html[data-theme="system"].dark .phanyx-editor-table-dock'));
  for(const width of [1440,1024,390]){
   await page.setViewport({width,height:900});
   await page.setContent(`<style>*{box-sizing:border-box}body{margin:0}main{margin-left:280px;padding:24px}@media(max-width:700px){main{margin:0;padding:8px}}${css}</style><main><div class="phanyx-editor-dock-layout"><div class="phanyx-editor-dock-workspace" data-table-open="true"><div class="phanyx-editor-dock-paper"><div class="phanyx-zoom-viewport"><div class="phanyx-zoom-stage"><div class="phanyx-zoom-sheet" style="width:210mm;height:297mm;background:white"></div></div></div></div><div class="phanyx-editor-table-slot"><aside class="phanyx-editor-table-dock">Tabela</aside></div></div></div></main>`);
   for(const zoom of [.25,.75,1,2]){
    const r=await page.evaluate(z=>{const a=document.querySelector('.phanyx-zoom-viewport'),f=document.querySelector('.phanyx-zoom-sheet'),p=document.querySelector('aside');f.style.zoom=z;a.scrollLeft=(a.scrollWidth-a.clientWidth)/2;a.scrollTop=(a.scrollHeight-a.clientHeight)/2;const ar=a.getBoundingClientRect(),fr=f.getBoundingClientRect(),pr=p.getBoundingClientRect();return {a:ar.right,p:pr.left,stack:pr.bottom<=ar.top,center:Math.abs(fr.left+fr.width/2-ar.left-a.clientWidth/2),w:fr.width/z,overflow:document.documentElement.scrollWidth>innerWidth};},zoom);
    assert.ok(r.stack||r.a<=r.p,JSON.stringify(r));assert.ok(!r.overflow);assert.ok(r.center<2,JSON.stringify(r));assert.ok(Math.abs(r.w-210*96/25.4)<.2);
   }
  }
 }finally{await browser.close()}
});

test('largura da coluna usa pixels do documento em toda a faixa de zoom', () => {
 const { larguraColunaNoZoom } = require('../../lib/documentos/zoom-editor.ts');
 for (const escala of [.25,.5,.75,1,1.5,2]) {
  assert.equal(larguraColunaNoZoom(100,40*escala,escala,50),140);
  assert.equal(larguraColunaNoZoom(100,-80*escala,escala,50),50);
  assert.equal(larguraColunaNoZoom(100,-20*escala,escala,50),80);
 }
 assert.equal(larguraColunaNoZoom(100,10,0,50),110);
});

test('editor adapta somente o plugin de colunas e remove o bloqueio fora de 100%', () => {
 assert.match(editor,/adaptarColunasAoZoom\(plugin, this\.options\.cellMinWidth/);
 assert.ok(!editor.includes('escalaDoPapel(e.currentTarget) !== 1'));
 assert.ok(!area.includes('use 100% nesta etapa'));
});

// Carrega as dependências CommonJS instaladas, sem instalar um empacotador extra.
// O navegador executa o EditorView real, com o plugin oficial e o adaptador do PHANYX.
function bundleProseMirrorZoom() {
 const path = require('node:path');
 const { createRequire } = require('node:module');
 const ts = require('typescript');
 const ids = new Map(), modulos = [];
 function incluir(arquivo) {
  arquivo = fs.realpathSync(arquivo);
  if (ids.has(arquivo)) return ids.get(arquivo);
  const id = modulos.length;
  ids.set(arquivo,id); modulos.push('');
  const resolver = createRequire(arquivo);
  let codigo = fs.readFileSync(arquivo,'utf8');
  if (arquivo.endsWith('.ts')) codigo = ts.transpileModule(codigo,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  if (arquivo.endsWith('.json')) codigo = 'module.exports='+codigo;
  const deps = {};
  for (const m of codigo.matchAll(/\brequire\(\s*(['"])([^'"]+)\1\s*\)/g)) {
   if (!(m[2] in deps)) deps[m[2]] = incluir(resolver.resolve(m[2]));
  }
  modulos[id] = `[function(module,exports,require){\n${codigo}\n},${JSON.stringify(deps)}]`;
  return id;
 }
 const entradas = {
  model: incluir(require.resolve('@tiptap/pm/model')),
  state: incluir(require.resolve('@tiptap/pm/state')),
  view: incluir(require.resolve('@tiptap/pm/view')),
  tables: incluir(require.resolve('@tiptap/pm/tables')),
  zoom: incluir(path.resolve('lib/documentos/redimensionamento-colunas-zoom.ts')),
 };
 return `(()=>{const mods=[${modulos.join(',')}],cache={};function load(id){if(cache[id])return cache[id].exports;const m=cache[id]={exports:{}};const [factory,deps]=mods[id];factory(m,m.exports,s=>{if(!(s in deps))throw Error('Missing module '+s);return load(deps[s])});return m.exports;}window.pmZoom=Object.fromEntries(Object.entries(${JSON.stringify(entradas)}).map(([k,id])=>[k,load(id)]));})();`;
}

test('Chromium: arraste real do ProseMirror mantém larguras e células mescladas em seis escalas', async t => {
 const puppeteer = require('puppeteer-core');
 const executavel = [process.env.CHROME_EXECUTABLE_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
 if (!executavel && process.platform!=='linux') return t.skip('Chrome local não encontrado');
 const chromium = executavel?null:(await import('@sparticuz/chromium')).default;
 const browser = await puppeteer.launch({executablePath:executavel||await chromium.executablePath(),args:executavel?['--no-sandbox']:chromium.args,headless:executavel?true:'shell'});
 try {
  const page=await browser.newPage();
  await page.setViewport({width:1200,height:800});
  await page.setContent(`<style>body{margin:30px}table{border-collapse:collapse;table-layout:fixed}td,th{border:1px solid #999;padding:0;position:relative}.ProseMirror p{margin:0;min-height:32px}.column-resize-handle{position:absolute;right:-3px;top:0;bottom:0;width:6px;pointer-events:none}</style><div id="paper"><div id="editor"></div></div>`);
  await page.addScriptTag({content:bundleProseMirrorZoom()});
  async function montar(escala) {
   await page.evaluate(z=>{
    const {model,state,view,tables,zoom}=window.pmZoom;
    window.editorZoom?.destroy();
    const papel=document.getElementById('paper');papel.style.zoom=z;papel.dataset.phanyxPaperScale=z;
    const schema=new model.Schema({nodes:{doc:{content:'block+'},paragraph:{content:'text*',group:'block',toDOM:()=>['p',0]},text:{group:'inline'},...tables.tableNodes({tableGroup:'block',cellContent:'block+'})}});
    const p=texto=>schema.nodes.paragraph.create(null,schema.text(texto));
    const cel=(texto,colspan=1,rowspan=1,colwidth=Array(colspan).fill(100))=>schema.nodes.table_cell.create({colspan,rowspan,colwidth},p(texto));
    const linha=(...cells)=>schema.nodes.table_row.create(null,cells);
    const tabela=schema.nodes.table.create(null,[linha(cel('AB',2),cel('C')),linha(cel('D'),cel('BE',1,2),cel('F')),linha(cel('G'),cel('H'))]);
    const nativo=tables.columnResizing({handleWidth:6,cellMinWidth:50,defaultCellMinWidth:50,lastColumnResizable:true});
    const plugin=zoom.adaptarColunasAoZoom(nativo,50,6,true);
    window.editorZoom=new view.EditorView(document.getElementById('editor'),{state:state.EditorState.create({schema,doc:schema.nodes.doc.create(null,tabela),plugins:[plugin,tables.tableEditing()]})});
   },escala);
  }
  const valores=()=>page.evaluate(()=>{const tab=window.editorZoom.state.doc.firstChild;return [tab.child(0).child(0).attrs.colwidth,tab.child(0).child(1).attrs.colwidth,tab.child(1).child(0).attrs.colwidth,tab.child(1).child(1).attrs.colwidth,tab.child(2).child(1).attrs.colwidth];});
  async function iniciarArraste() {
   const ponto=await page.$eval('.ProseMirror tr:first-child td:first-child',el=>{const r=el.getBoundingClientRect();return {x:r.right-1,y:r.top+r.height/2};});
   await page.mouse.move(ponto.x,ponto.y);await page.mouse.down();
   return ponto;
  }
  for(const escala of [.25,.5,.75,1,1.5,2]) {
   await montar(escala);
   const ponto=await iniciarArraste();
   await page.mouse.move(ponto.x+40*escala,ponto.y,{steps:4});
   // Enquanto arrasta, a largura persistida deve continuar intacta.
   assert.deepEqual(await valores(),[[100,100],[100],[100],[100],[100]],`prévia em ${escala}`);
   await page.mouse.up();
   const v=await valores();
   assert.ok(Math.abs(v[0][1]-140)<=1,`zoom ${escala}: ${JSON.stringify(v)}`);
   assert.deepEqual(v,[[100,v[0][1]],[100],[100],[v[0][1]],[100]],`colspan/rowspan ${escala}`);
   await montar(escala);
   const inicio=await iniciarArraste();
   await page.mouse.move(inicio.x-80*escala,inicio.y,{steps:4});await page.mouse.up();
   assert.deepEqual(await valores(),[[100,50],[100],[100],[50],[100]],`limite mínimo ${escala}`);
  }
  await montar(.5);
  const ponto=await iniciarArraste();
  await page.mouse.move(ponto.x+30,ponto.y,{steps:3});
  await page.keyboard.press('Escape');await page.mouse.up();
  assert.deepEqual(await valores(),[[100,100],[100],[100],[100],[100]],'Escape não persiste o arraste');
  const larguraVisual=await page.$eval('.ProseMirror col:nth-child(2)',el=>el.style.width);
  assert.equal(larguraVisual,'100px','Escape restaura a prévia');
 } finally {await browser.close();}
});
