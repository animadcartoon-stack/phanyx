const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const load=file=>import(pathToFileURL(path.join(root,'lib/central-ajuda',file)).href);
const guides=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/guides.json'),'utf8'));
const terms='guide-admin-termos-autorizacoes';
const headings={
 'pt-br':'Para que serve', 'pt-pt':'Para que serve',
 en:'What it is for', es:'Para qué sirve', fr:'À quoi sert cette page',
};

test('cada guia mostra sua finalidade no idioma escolhido antes do caminho e das instruções',async()=>{
 const {parseArticles}=await load('render.mjs');
 const {helpDocument}=await load('page.mjs');
 for(const [locale,heading] of Object.entries(headings)){
  for(const article of Object.values(parseArticles(guides[locale],locale))){
   const html=helpDocument(locale,article.id,guides[locale]);
   const purpose=html.indexOf('id="purpose"');
   const menu=html.indexOf('<div class="path">');
   const steps=html.indexOf('id="instructions"');
   assert(purpose>0&&purpose<menu&&menu<steps,`${locale}: ${article.id}`);
   assert(html.slice(purpose,menu).includes(`>${heading}</h2>`),`${locale}: ${article.id}`);
   assert.match(html.slice(purpose,menu),/<p class="lead">\S/);
  }
 }
});

test('Termos mostra o exemplo A4 e a captura ampliável de assinatura de contrato nos cinco idiomas',async()=>{
 const {helpDocument}=await load('page.mjs');
 const {screenshot}=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/terms-example.json'),'utf8'));
 const sharp=require('sharp');
 const image=await sharp(path.join(root,'public/ajuda-assets',screenshot.file)).metadata();
 assert.equal(image.width,screenshot.width);
 assert.equal(image.height,screenshot.height);
 assert.equal(screenshot.highlights.length,3);
 for(const {x,y,width,height} of screenshot.highlights){
  assert(x>=0&&y>=0&&width>0&&height>0&&x+width<=image.width&&y+height<=image.height);
 }
 for(const locale of Object.keys(headings)){
  const html=helpDocument(locale,terms,guides[locale]);
  const example=html.indexOf('id="terms-example"');
  const steps=html.indexOf('id="instructions"');
  assert(example>0&&example<steps,locale);
  assert.match(html.slice(example,steps),/class="terms-example-paper"/);
  assert.match(html.slice(example,steps),/data-image="\/ajuda-assets\/terms-contract-signing-pt-br\.jpg"/);
 }
 const pt=helpDocument('pt-br',terms,guides['pt-br']);
 assert.match(pt,/Autorizo[\s\S]{0,120}Não autorizo/);
 assert.match(pt,/<a href="\/ajuda\/pt-br\/contratos">Contratos<\/a>/);
 assert.match(pt,/A prévia do termo simula a resposta e a assinatura/);
});

test('cada introdução revisada corresponde a um guia nos cinco idiomas',async()=>{
 const {parseArticles}=await load('render.mjs');
 const intros=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/guide-intros.json'),'utf8'));
 for(const locale of Object.keys(headings)){
  const articles=parseArticles(guides[locale],locale);
  for(const [id,text] of Object.entries(intros)){
   assert(text[locale]?.trim().length>45,`${locale}: ${id}`);
   assert.equal(articles[id]?.intro,text[locale],`${locale}: ${id}`);
  }
 }
});
