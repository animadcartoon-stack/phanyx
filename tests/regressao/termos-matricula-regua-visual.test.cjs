const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-core');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const { ajustarMarcador } = require('../../lib/termos-matricula/regua.ts');
const { estiloAtributoParagrafo, propriedadesParagrafo } = require('../../lib/termos-matricula/paragrafos.ts');
const root = path.resolve(__dirname, '../..');
const css = fs.readFileSync(path.join(root,'app/globals.css'),'utf8').replace(/^@import\s+["']tailwindcss["'];\s*/m,'');
const preflightPath = path.join(root,'node_modules/tailwindcss/preflight.css');
const preflight = fs.existsSync(preflightPath) ? fs.readFileSync(preflightPath,'utf8') : '*{box-sizing:border-box} p{margin:0}';
const texto = 'O presente termo estabelece as condições para autorização de uso de imagem e voz. '.repeat(7);
function estilos(attrs){return Object.keys(propriedadesParagrafo).map(k=>estiloAtributoParagrafo(k,attrs[k]).style).filter(Boolean).join('; ');}
const px = cm => cm * 96 / 2.54;
const perto = (valor, esperado) => assert.ok(Math.abs(valor-esperado)<1.5,`${valor} px != ${esperado} px`);
test('Chromium: posições efetivas das linhas acompanham os quatro marcadores',async t=>{
 const executavel=[process.env.CHROME_EXECUTABLE_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>p&&fs.existsSync(p));
 if(!executavel)return t.skip('Chrome não encontrado; configure CHROME_EXECUTABLE_PATH.');
 const browser=await puppeteer.launch({executablePath:executavel,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.setViewport({width:1200,height:900});
  await page.setContent(`<style>${preflight}\n${css}</style><div class="phanyx-termo-area-papel"><div class="phanyx-document-paper" style="width:210mm"><div class="editor-template-phanyx ProseMirror" style="font:11pt Arial;color:#0f172a"><p id="alvo">${texto}</p><p id="vizinho">Parágrafo que não deve mudar.</p></div></div></div>`);
  let attrs={};
  async function medir(){
   return page.evaluate(style=>{
    const p=document.getElementById('alvo');p.setAttribute('style',style);
    const vizinho=document.getElementById('vizinho');
    const area=p.parentElement;const base=area.getBoundingClientRect().left+parseFloat(getComputedStyle(area).paddingLeft);
    const limites=p.getBoundingClientRect();const no=p.firstChild;const r=document.createRange();const linhas=[];
    for(let i=0;i<no.length;i++){
     if(/\s/.test(no.textContent[i]))continue;
     r.setStart(no,i);r.setEnd(no,i+1);const ret=r.getBoundingClientRect();
     if(!linhas.some(l=>Math.abs(l.y-ret.y)<1))linhas.push({x:ret.x-base,y:ret.y});
    }
    return {primeira:linhas[0].x,segunda:linhas[1].x,esquerda:limites.left-base,direita:area.getBoundingClientRect().right-parseFloat(getComputedStyle(area).paddingRight)-limites.right,vizinho:vizinho.getBoundingClientRect().left-base};
   },estilos(attrs));
  }
  async function mover(k,pos){attrs={...attrs,...ajustarMarcador(attrs,k,pos)};return medir();}
  let m=await mover('primeiraLinha',1.25);perto(m.primeira,px(1.25));perto(m.segunda,0);
  m=await mover('recuoEsquerdo',2);perto(m.primeira,px(1.25));perto(m.segunda,px(2));
  m=await mover('paragrafo',3);perto(m.primeira,px(2.25));perto(m.segunda,px(3));
  m=await mover('recuoDireito',15);perto(m.direita,px(2.4));perto(m.vizinho,0);
 }finally{await browser.close();}
});
