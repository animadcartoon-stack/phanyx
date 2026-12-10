const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const load=file=>import('../../lib/central-ajuda/'+file);
const id='guide-admin-configuracoes-contas-financeiras';
const locales=['pt-br','pt-pt','en','es','fr'];
test('contas financeiras mantém caminho e URL, com 30 passos nos cinco idiomas',async()=>{
 const {manualArticles}=await load('manual.mjs');const {pagePath,resolveHelpPage}=await load('routes.mjs');
 for(const l of locales){const a=manualArticles(l)[id];assert.equal(a.steps.length,30);assert(a.detail);assert.equal(a.nativePath,'/admin/configuracoes/contas-financeiras');assert(a.steps.every(s=>s.length>80));assert.equal(resolveHelpPage(pagePath(l,id)).page,id);}
 const a=manualArticles('pt-br')[id];
 for(const label of ['Nome da conta','Provedor','Tipo','Moeda','Ambiente','ID externo da conta','País da conta','Banco ou instituição financeira','IBAN','SWIFT/BIC','Número de roteamento local','Código do banco','Agência','Conta','Dígito','Nome do titular','Documento do titular','API Key / token','Token secreto do webhook','Integração ativa','Webhook ativo','Suporta boleto','Conta padrão para recebimentos','Conta ativa','ID da conta','Cadastrada em','Última atualização','Fuso horário','Verificar conexão','Endpoint do webhook','Histórico de recebimentos','Excluir'])assert(a.steps.join(' ').includes('**'+label+'**'),label);
 assert.doesNotMatch(a.steps[0],/Use a busca e os filtros/);
 assert.match(a.steps[3],/indisponíveis/);assert.match(a.steps[5],/atual usa BRL/);assert.match(a.steps[16],/vazio para manter/);assert.match(a.steps[19],/não cria o webhook/);assert.match(a.steps[24],/UTC/);assert.match(a.steps[24],/alterações técnicas/);assert.match(a.steps[27],/não é extrato bancário/);
});
test('24 figuras revisadas têm hash, campo vazio, recorte válido e legenda nos cinco idiomas',async()=>{
 const sharp=require('sharp');const {guideImages}=await load('guide-images.mjs');
 const shots=JSON.parse(fs.readFileSync('lib/central-ajuda/financial-accounts-screenshots.json','utf8'));
 const figs=Object.values(guideImages[id]);assert.equal(figs.length,24);assert.equal(shots.length,24);
 for(const f of figs){const s=shots.find(x=>x.file===f.file);assert(s?.reviewed&&f.reviewed&&f.procedure);assert.equal(s.sha256,f.sha256);const b=fs.readFileSync('public/ajuda-assets/'+f.file);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),f.sha256);const m=await sharp(b).metadata();assert.equal(m.width,f.width);assert.equal(m.height,f.height);assert(f.crop.width<=700);assert(f.step>=2&&f.step<=23);assert(f.highlights.every(h=>h.x>=0&&h.y>=0&&h.x+h.width<=f.width&&h.y+h.height<=f.height));for(const l of locales)assert(f.labels[l]?.length>20);assert.notEqual(s.source,'image(20261209-182427).webp','não publicar print da conta real');}
});
test('renderização mantém zoom e posiciona prints junto aos campos',async()=>{
 const {helpDocument}=await load('page.mjs');const guides=JSON.parse(fs.readFileSync('lib/central-ajuda/guides.json','utf8'));
 for(const l of locales){const html=helpDocument(l,id,guides[l]);assert(html.includes('financial-provider-pt-br.jpg'));assert(html.includes('financial-webhook-secret-pt-br.jpg'));assert(html.includes('data-highlights=')&&html.includes('data-focus='));assert(!html.includes('settings-financial-account-pt-br.jpg'));assert(html.indexOf('financial-api-key-pt-br.jpg')<html.indexOf('financial-webhook-secret-pt-br.jpg'));}
});
