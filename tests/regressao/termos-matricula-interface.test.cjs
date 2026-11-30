const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const {textosTermos}=require('../../lib/termos-matricula/textos-admin.ts');
test('interface dos termos possui textos nos cinco idiomas',()=>{for(const l of ['pt-BR','pt-PT','en-US','es-ES','fr-FR']){const t=textosTermos(l);assert.equal(Object.keys(t).length,51);for(const [k,v] of Object.entries(t))if(k!=='types')assert.ok(typeof v==='string'&&v.trim());assert.equal(Object.keys(t.types).length,11);assert.ok(Object.values(t.types).every(Boolean));}});
test('interface usa APIs existentes, trava publicacao com edicao pendente e exibe falha',()=>{const p=fs.readFileSync('app/admin/configuracoes/matriculas/termos-autorizacoes/page.tsx','utf8');assert.match(p,/\/api\/admin\/termos-matricula/);assert.match(p,/ultima\.publicadoEm\|\|sujo/);assert.match(p,/role="alert"/);assert.doesNotMatch(p,/dangerouslySetInnerHTML|window\.confirm\(/);});
test('cadastro cria aplicabilidade no mesmo escopo transacional',()=>{const p=fs.readFileSync('app/api/admin/termos-matricula/route.ts','utf8');assert.match(p,/normalizarAplicabilidade\(body\.aplicabilidade\)/);assert.match(p,/tx\.curso\.count/);assert.match(p,/tx\.polo\.count/);assert.match(p,/\.\.\.aplicabilidade/);});
