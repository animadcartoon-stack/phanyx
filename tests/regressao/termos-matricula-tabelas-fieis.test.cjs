const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node',esModuleInterop:true}});
const {sanitizarConteudoTermo,codificarHtmlTermo,htmlParaExibirTermo,normalizarConteudoTermo}=require('../../lib/termos-matricula/conteudo.ts');
const {CSS_TABELAS_TERMO,posicaoLivreTabelaTermo,reservarAlturaTabelasLivres}=require('../../lib/termos-matricula/tabelas-renderizacao.ts');
const base='*{box-sizing:border-box}html,body{margin:0}body{font:11pt Arial,Helvetica,sans-serif;color:#0f172a}p{margin:0;min-height:1em}';
const prefixo='data-phanyx-table-mode="flow" data-phanyx-table-layout="v2"';
const celula=(txt,w='',extra='')=>`<td ${w?`colwidth="${w}"`:''} ${extra} style="padding:6px;min-width:50px;border-color:#94a3b8;border-width:1px;border-style:solid;vertical-align:top;background-color:#ffffff"><p>${txt}</p></td>`;
const cols=larguras=>`<colgroup>${larguras.map(w=>`<col style="${w?'width:'+w:'min-width:50'}px">`).join('')}</colgroup>`;
function tabela(larguras,modo='flow',x=0,y=0){
 const soma=larguras.reduce((a,b)=>a+(b||50),0);
 const largura=larguras.every(Boolean)?`width:${soma}px`:`width:auto;min-width:${soma}px`;
 const attrs=modo==='free'?`data-phanyx-table-mode="free" data-phanyx-table-x="${x}" data-phanyx-table-y="${y}" data-phanyx-table-layout="v2"`:prefixo;
 return `<table class="phanyx-doc-table" ${attrs} style="border-collapse:collapse;table-layout:auto;margin:2px 0 6px;${largura}">${cols(larguras)}<tbody><tr class="phanyx-doc-table-row" style="height:36px">${larguras.map(w=>celula('A',w)).join('')}</tr><tr>${larguras.map(w=>celula('B',w)).join('')}</tr></tbody></table>`;
}
function roundtrip(h){return htmlParaExibirTermo(normalizarConteudoTermo(codificarHtmlTermo(h)));}

test('largura legada de 100% nao estica uma tabela pequena do TipTap',()=>{
 const h='<p>Termo</p><table style="width:100%;min-width:150px">'+cols([0,0,0])+'<tbody><tr>'+celula('A').repeat(3)+'</tr></tbody></table>';
 const r=roundtrip(h);
 assert.doesNotMatch(r,/(?:^|[;\"])width:100%/);
 assert.match(r,/min-width:150px/);
 assert.equal(roundtrip(r),r);
 assert.match(sanitizarConteudoTermo('<table style="width:100%"><tr><td>A</td></tr></table>'),/width:100%/);
 assert.match(roundtrip(tabela([80,110,170])),/width:360px/);
});
test('posicao, medidas e estilos sobrevivem ao ciclo salvar/reabrir',()=>{
 const h=tabela([80,110,170],'free',190,225).replace('colwidth="80"','colwidth="80,110" colspan="2" rowspan="2"').replace('border-width:1px','border-width:2px').replace('background-color:#ffffff','background-color:#cceedd');
 const r=roundtrip(h);
 for(const s of ['data-phanyx-table-mode="free"','data-phanyx-table-x="190"','data-phanyx-table-y="225"','data-phanyx-table-layout="v2"','width:360px','width:80px','width:110px','height:36px','colwidth="80,110"','colspan="2"','rowspan="2"','padding:6px','border-width:2px','background-color:#cceedd','table-layout:auto'])assert.ok(r.includes(s),s);
 assert.equal(roundtrip(r),r);
});
test('posicao livre aceita apenas coordenadas validas e nao libera CSS ativo',()=>{
 assert.deepEqual(posicaoLivreTabelaTermo('0','0'),{x:0,y:0});
 for(const x of ['-1','Infinity','1e2','calc(1px)','795','0; color:red',''])assert.equal(posicaoLivreTabelaTermo(x,'1'),null);
 assert.equal(posicaoLivreTabelaTermo('1','100001'),null);
 const h='<table class="outro phanyx-doc-table" data-phanyx-table-mode="free" data-phanyx-table-x="-1" data-phanyx-table-y="20" onclick="alert(1)" style="position:fixed;left:0;top:0;background-image:url(https://example.com/x);width:150px"><tr><td>A</td></tr></table>';
 const r=sanitizarConteudoTermo(h);
 assert.doesNotMatch(r,/position:|left:|top:|onclick|url\(|alert|class="outro|data-phanyx-table-x|data-phanyx-table-y|mode="free"/);
 assert.match(r,/width:150px/);
 assert.doesNotMatch(sanitizarConteudoTermo('<table style="/**/position:absolute;left:10px;top:20px"><tr><td>OK</td></tr></table>'),/position:|left:|top:/);
});
test('editor e previas exportam geometria; templates v2 nao recebem o min-content legado',()=>{
 const e=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
 const p=fs.readFileSync('app/admin/configuracoes/matriculas/termos-autorizacoes/ConteudoTermo.tsx','utf8');
 const pdf=fs.readFileSync('lib/documentos/renderizador-template-documento.ts','utf8');
 assert.match(e,/createColGroup\(node, this.options.cellMinWidth\)/);
 assert.match(e,/"data-phanyx-table-layout": "v2"/);
 assert.match(p,/\+CSS_TABELAS_TERMO\+/);
 assert.match(p,/width:794,height:altura/);
 assert.match(p,/reservarAlturaTabelasLivres\(doc\)/);
 assert.doesNotMatch(p,/table\{[^}]*width:100%/);
 assert.match(pdf,/table:has\(> tbody > tr\.phanyx-doc-table-row\):not\(\[data-phanyx-table-layout="v2"\]\)/);
});

test('Chromium: largura, altura, colunas e posicao sao iguais nas previas do termo',async t=>{
 const puppeteer=require('puppeteer-core');
 const executavel=[process.env.CHROME_EXECUTABLE_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
 if(!executavel)return t.skip('Chrome local nao encontrado; configure CHROME_EXECUTABLE_PATH.');
 const browser=await puppeteer.launch({executablePath:executavel,headless:true,args:['--no-sandbox']});
 const perto=(a,b,rotulo)=>assert.ok(Math.abs(a-b)<=1.5,`${rotulo}: ${a} != ${b}`);
 try{
  const page=await browser.newPage();
  await page.setViewport({width:1280,height:1000});
  const editor=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
  const cssEditor=editor.match(/\.editor-template-phanyx table \{[^}]+\}/)[0]+'\n'+editor.match(/\.editor-template-phanyx \.tableWrapper \{[^}]+\}/)[0];
  const template=fs.readFileSync('lib/documentos/renderizador-template-documento.ts','utf8');
  const cssTemplate=template.slice(template.indexOf('    .phanyx-conteudo table {'),template.indexOf('    .phanyx-conteudo ul,',template.indexOf('    .phanyx-conteudo table {')));
  const medir=()=>page.evaluate(()=>{const table=document.querySelector('table'),p=document.querySelector('#referencia');const r=table.getBoundingClientRect(),o=p.getBoundingClientRect();return {x:r.x-o.x,y:r.y-o.y,w:r.width,h:r.height,cols:[...table.rows[0].cells].map(c=>c.getBoundingClientRect().width),fim:r.bottom,perguntas:document.querySelector('#perguntas')?.getBoundingClientRect().top};});
  const preparar=`${posicaoLivreTabelaTermo.toString()}\n${reservarAlturaTabelasLivres.toString()}\nreservarAlturaTabelasLivres(document);`;
  for(const caso of [{w:[0,0,0]},{w:[80,110,170]},{w:[75,0,140]},{w:[80,110,170],livre:true,x:280,y:120}]){
   const {w,livre,x=0,y=0}=caso;
   const html=tabela(w,livre?'free':'flow',x,y);
   const native=html.replace(/margin:2px 0 6px;/,'margin:0;');
   const wrapper=livre?`style="position:absolute;left:${x}px;top:${y}px;width:max-content"`:'';
   await page.setContent(`<style>${base}${cssEditor}.editor-template-phanyx{position:relative;padding:0 18mm;width:794px}.editor-template-phanyx td{border:1px solid #94a3b8}</style><div id="referencia" class="editor-template-phanyx"><p>Termo</p><div class="tableWrapper" ${wrapper}>${native}</div></div>`);
   const ed=await medir();
   const h=roundtrip(html);
   for(const documental of [false,true]){
    await page.setContent(`<style>${base}main{width:794px;padding:0 18mm 6mm}${CSS_TABELAS_TERMO}</style>${documental?'<header style="height:42mm"></header>':''}<main><div id="referencia" class="phanyx-termo-conteudo"><p>Termo</p>${h}</div><div id="perguntas">Perguntas</div></main>`);
    await page.addScriptTag({content:preparar});
    const pr=await medir();
    for(const k of ['x','y','w','h'])perto(ed[k],pr[k],`${JSON.stringify(caso)} ${documental?'A4':'formulario'} ${k}`);
    ed.cols.forEach((v,i)=>perto(v,pr.cols[i],`coluna ${i}`));
    if(livre)assert.ok(pr.perguntas>=pr.fim,'perguntas nao sobrepoem tabela livre');
   }
   if(!livre){
    await page.setContent(`<style>${base}${cssTemplate}#referencia{width:794px;padding:0 18mm}.phanyx-conteudo td{border:1px solid #94a3b8}</style><div id="referencia"><div class="phanyx-conteudo"><p>Termo</p>${html}</div></div>`);
    await page.emulateMediaType('print');
    const pr=await medir();perto(ed.w,pr.w,'largura no CSS de impressao de templates');
    ed.cols.forEach((v,i)=>perto(v,pr.cols[i],`coluna no template ${i}`));
    await page.emulateMediaType('screen');
   }
  }
 }finally{await browser.close();}
});
