const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'../..');
const load=file=>import(pathToFileURL(path.join(root,'lib/central-ajuda',file)).href);
const id='guide-admin-termos-autorizacoes';
const locales=['pt-br','pt-pt','en','es','fr'];
test('Termos e autorizações tem guia próprio, caminho do menu e rotas públicas nos cinco idiomas',async()=>{
 const {manualArticles}=await load('manual.mjs');
 const {navigationFor}=await load('navigation.mjs');
 const {pagePath,resolveHelpPage,helpSitemapPages}=await load('routes.mjs');
 const urls=new Set(helpSitemapPages().map(p=>p.url));
 for(const locale of locales){
  const article=manualArticles(locale)[id];
  assert(article,`${locale}: a página de termos não está no manual`);
  assert.equal(article.nativePath,'/admin/configuracoes/matriculas/termos-autorizacoes');
  assert.equal(article.role,'admin');
  assert(article.steps.length>=25);
  const nav=navigationFor(article,locale);
  assert.equal(nav.kind,'menu');assert.equal(nav.entry.group,'configuracoes');
  assert.equal(resolveHelpPage(pagePath(locale,id))?.page,id);
  assert(urls.has('https://www.phanyx.com.br'+pagePath(locale,id)));
 }
});
test('o guia distingue rascunho, publicação, configuração e prévias sem prometer consentimento coletado',async()=>{
 const {manualArticles}=await load('manual.mjs');
 const article=manualArticles('pt-br')[id];
 const text=article.steps.join(' ');
 for(const pattern of [/não altera o fluxo de matrícula/,/nome.*fica fixo/,/Cada salvamento.*nova versão/,/pelo menos uma pergunta/i,/não é o PDF final/,/respostas não são gravadas/,/Todos \(sem filtro\).*limpa/,/VERSAO_DESATUALIZADA/,/não apaga.*histórico/])assert.match(text,pattern);
 assert.equal(article.reference.length,9);
 const source=fs.readFileSync(path.join(root,'app/admin/configuracoes/matriculas/termos-autorizacoes/page.tsx'),'utf8');
 assert(source.includes("!['ANEXO','ASSINATURA'].includes(x)"));
 const api=fs.readFileSync(path.join(root,'app/api/admin/termos-matricula/[id]/route.ts'),'utf8');
 assert(api.includes('numero:ultima.numero+1'));
 assert(api.includes('!ultima.campos.length'));
 for(const locale of locales){const a=manualArticles(locale)[id];assert.equal(a.steps.length,33);assert.equal(a.reference.length,9);assert(a.steps.every(s=>s.length>40));}
});
test('o passo sobre período letivo orienta a escolha no seletor nos cinco idiomas', async () => {
 const {manualArticles}=await load('manual.mjs');
 const allPeriods={
  'pt-br':'Todos os períodos letivos (sem filtro)',
  'pt-pt':'Todos os períodos letivos (sem filtro)',
  en:'All academic periods (no filter)',
  es:'Todos los períodos lectivos (sin filtro)',
  fr:'Toutes les périodes scolaires (sans filtre)',
 };
 for(const locale of locales){
  const step=manualArticles(locale)[id].steps[23];
  assert(step.includes(`**${allPeriods[locale]}**`),`${locale}: falta a opção sem filtro no passo 24`);
  assert.doesNotMatch(step,/escolha uma sugestão|choose a suggestion|elige una sugerencia|choisissez une suggestion/i);
 }
});
test('prints de termos são revisados, recortados e anotados no passo correto, com zoom e versões localizadas',async()=>{
 const sharp=require('sharp');const crypto=require('node:crypto');
 const {guideImages}=await load('guide-images.mjs');const {helpDocument}=await load('page.mjs');
 const shots=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/terms-screenshots.json'),'utf8'));
 const figures=guideImages[id];assert(figures&&Object.keys(figures).length>=10);
 const used=new Set();
 for(const f of Object.values(figures)){
  const shot=shots.find(s=>s.file===f.file);assert(shot?.reviewed);assert.equal(f.sha256,shot.sha256);used.add(f.file);
  assert(f.step>=0&&f.step<33);assert(f.procedure&&f.demo);assert(f.crop.width<=700);
  assert(f.crop.x>=0&&f.crop.y>=0&&f.crop.x+f.crop.width<=shot.width&&f.crop.y+f.crop.height<=shot.height);
  assert(f.highlights.length);
  for(const b of f.highlights){assert(b.x>=f.crop.x&&b.y>=f.crop.y&&b.width>0&&b.height>0);assert(b.x+b.width<=f.crop.x+f.crop.width&&b.y+b.height<=f.crop.y+f.crop.height);}
  for(const locale of locales)assert(f.labels[locale]?.length>15);
 }
 assert.equal(used.size,shots.length);
 for(const shot of shots){const bytes=fs.readFileSync(path.join(root,'public/ajuda-assets',shot.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),shot.sha256);const m=await sharp(bytes).metadata();assert.equal(m.width,shot.width);assert.equal(m.height,shot.height);}
 const guides=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/guides.json'),'utf8'));
 for(const locale of locales){const html=helpDocument(locale,id,guides[locale]);assert(html.includes('terms-menu-pt-br.jpg'));assert(html.includes('terms-courses-pt-br.jpg'));assert(html.includes('data-focus=')&&html.includes('data-highlights='));assert(html.includes('target="_blank" rel="noopener noreferrer"'));}
});
