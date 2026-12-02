const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=process.env.PHANYX_HELP_TEST_ROOT||path.resolve(__dirname,'../..');
const guides=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/guides.json'),'utf8'));
const load=file=>import(pathToFileURL(path.join(root,'lib/central-ajuda',file)).href);
test('Nova prova orienta o professor e não copia o procedimento de publicação da secretaria',async()=>{
 const {manualArticles}=await load('manual.mjs');
 const article=manualArticles('pt-br')['guide-professor-provas-nova'];
 assert.doesNotMatch(article.steps.join(' '),/publicação acadêmica|instruções do professor/);
 assert.match(article.steps.join(' '),/Disciplina/);
 assert.match(article.steps.join(' '),/Máx\. tentativas/);
 assert.match(article.steps.join(' '),/rascunho/i);
});
test('o índice de certificados oferece capítulos navegáveis válidos nos cinco idiomas',async()=>{
 const {manualArticles}=await load('manual.mjs');
 const {pagePath,resolveHelpPage}=await load('routes.mjs');
 const {helpDocument}=await load('page.mjs');
 const guides=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/guides.json'),'utf8'));
 for(const locale of Object.keys(guides)){
  const articles=manualArticles(locale);
  const index=articles['guide-admin-configuracoes-certificado'];
  assert(index.chapters?.length>=10,`${locale}: capítulos ausentes`);
  const html=helpDocument(locale,index.id,guides[locale]);
  for(const id of index.chapters){
   assert(articles[id],`${locale}:${id}: capítulo ausente`);
   const url=pagePath(locale,id);
   assert.equal(resolveHelpPage(url)?.page,id);
   assert(html.includes(`href="${url}"`),`${locale}:${id}: ligação ausente`);
   assert(articles[id].steps.length>=5,`${locale}:${id}: procedimento incompleto`);
  }
 }
});
test('os novos procedimentos usam capturas revisadas, recortes legíveis e destaques no campo certo',async()=>{
 const crypto=require('node:crypto');
 const sharp=require('sharp');
 const shots=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/practical-screenshots.json'),'utf8'));
 const {guideImages}=await load('guide-images.mjs');
 const {manualArticles}=await load('manual.mjs');
 const {helpDocument}=await load('page.mjs');
 const figures=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/practical-figures.json'),'utf8'));
 const used=new Set();
 for(const [id,list]of Object.entries(figures))for(const f of Object.values(list)){
  const shot=shots.find(s=>s.file===f.file);assert(shot?.reviewed,`${id}: captura não revisada`);used.add(f.file);
  assert.equal(f.sha256,shot.sha256);
  assert.equal(guideImages[id][Object.keys(list).find(key=>list[key]===f)]?.file,f.file);
  assert(f.crop.width>0&&f.crop.height>0&&f.crop.width<=700,`${id}: recorte muito amplo`);
  assert(f.crop.x>=0&&f.crop.y>=0&&f.crop.x+f.crop.width<=shot.width&&f.crop.y+f.crop.height<=shot.height);
  assert(f.highlights.length);
  for(const b of f.highlights){assert(b.x>=f.crop.x&&b.y>=f.crop.y&&b.width>0&&b.height>0);assert(b.x+b.width<=f.crop.x+f.crop.width&&b.y+b.height<=f.crop.y+f.crop.height);}
  for(const locale of Object.keys(guides)){assert(f.labels[locale]?.length>12);assert(f.step<manualArticles(locale)[id].steps.length);}
 }
 assert.equal(used.size,shots.length,'uma captura ficou sem associação revisável');
 for(const shot of shots){
  const bytes=fs.readFileSync(path.join(root,'public/ajuda-assets',shot.file));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),shot.sha256);
  const metadata=await sharp(bytes).metadata();assert.equal(metadata.width,shot.width);assert.equal(metadata.height,shot.height);
 }
 assert.equal(guideImages['guide-teacher-create-lesson'][0].step,3);
 assert.equal(guideImages['guide-teacher-create-lesson'][0].file,'teacher-lesson-fields-pt-br.jpg');
 assert.equal(guideImages['guide-teacher-lesson-duration'][0].step,0);
 const lessonHtml=helpDocument('pt-br','guide-teacher-create-lesson',guides['pt-br']);
 assert(lessonHtml.includes('style="max-width:650px"'),'o campo não deve ficar preso à miniatura de menu');
 assert(lessonHtml.includes('data-focus=')&&lessonHtml.includes('data-highlights='));
 assert.equal(guideImages['guide-cert-preview'][1].file,'certificate-download-options-pt-br.jpg');
});
test('os capítulos mantêm cinco idiomas, rotas anteriores e as limitações verificadas do produto',async()=>{
 const draft=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/practical-tutorials.json'),'utf8'));
 const previous=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/manual.json'),'utf8'));
 const {manualArticles}=await load('manual.mjs');
 const {pagePath,helpSitemapPages}=await load('routes.mjs');
 const sitemap=new Set(helpSitemapPages().map(p=>p.url));
 for(const g of draft){
  assert.deepEqual(Object.keys(g.translations).sort(),Object.keys(guides).sort());
  for(const [locale,text]of Object.entries(g.translations)){
   assert.equal(text.steps.length,g.translations['pt-br'].steps.length);
   assert(text.steps.every(s=>s.length>40&&!/undefined|TODO|PENDENTE/.test(s)));
   assert.equal(manualArticles(locale)[g.id].steps.join('\n'),text.steps.join('\n'));
   assert(sitemap.has('https://www.phanyx.com.br'+pagePath(locale,g.id)));
   const old=previous.find(p=>p.id===g.id);if(old)assert.equal(text.title,old.translations[locale].title,'alterar título mudaria a URL existente');
  }
 }
 const articles=manualArticles('pt-br');
 assert.match(articles['guide-teacher-lesson-duration'].steps.join(' '),/não impede o navegador de abrir outra página/);
 assert.match(articles['guide-teacher-lesson-duration'].steps.join(' '),/YouTube/);
 assert.match(articles['guide-cert-preview'].steps.join(' '),/desenvolvimento/);
 assert.match(articles['guide-teacher-exam-essay'].steps.join(' '),/correção manual/);
 assert.match(articles['guide-cert-models'].steps.join(' '),/20 modelos ativos/);
 assert.match(articles['guide-certificate-publish'].steps.join(' '),/não serão modificados|não são modificados/i);
});
test('os 27 guias práticos exibem imagens do procedimento e os campos abertos têm caminhos explícitos',async()=>{
 const {helpDocument}=await load('page.mjs');
 const {manualArticles}=await load('manual.mjs');
 const {guideImages}=await load('guide-images.mjs');
 const practical=JSON.parse(fs.readFileSync(path.join(root,'lib/central-ajuda/practical-tutorials.json'),'utf8'));
 for(const guide of practical)for(const locale of Object.keys(guides)){
  const html=helpDocument(locale,guide.id,guides[locale]);
  const images=Object.values(guideImages[guide.id]??{});
  assert(images.length,`${guide.id}: sem figura de procedimento`);
  assert(images.some(f=>html.includes('/ajuda-assets/'+f.file)),`${guide.id}:${locale}: figura não renderizada`);
 }
 const articles=manualArticles('pt-br');
 assert.match(articles['guide-cert-variables'].steps[3],/Exibição do texto/);
 assert.match(articles['guide-cert-disciplines'].steps[1],/Configurar.*Quantidade de disciplinas.*Aplicar/);
 assert.match(articles['guide-cert-effects'].steps[5],/Opções do campo.*Sombra projetada/);
 assert.match(articles['guide-cert-effects'].steps[6],/Ferramentas da seleção.*Pontos → Array/);
 assert.match(articles['guide-cert-course'].steps[2],/menu lateral esquerdo.*Acadêmico.*Cursos.*Tipo \/ modalidade do curso/);
});
