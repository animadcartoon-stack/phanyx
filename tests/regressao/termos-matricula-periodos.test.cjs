const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const {listarPeriodosTermo,carregarPeriodosTermo,validarPeriodoTermo,periodoAcademicoValido}=require('../../lib/termos-matricula/periodos-letivos.ts');
const r=(periodoLetivo,cursoId=null,poloId=null)=>({periodoLetivo,cursoId,poloId});
const registros=[r('2027.1',1,10),r('2027.1',1,10),r('2027.2',1,20),r('2027',2,10),r('2026.2'),r('INTEGRAL'),r('EAD_LIVRE'),r('1')];
test('periodos anuais e semestrais sem duplicados ou modalidades incorretas',()=>{
  assert.deepEqual(listarPeriodosTermo(registros,[],[]),['2027.2','2027.1','2027','2026.2']);
  for(const p of [null,'','1','INTEGRAL','EAD_LIVRE','2027.3','2027<script>'])assert.equal(periodoAcademicoValido(p),false);
  for(const p of ['2027','2027.1','2027.2','2027/1','2027-2'])assert.equal(periodoAcademicoValido(p),true);
});
test('curso e polo precisam coincidir na mesma oferta; periodos gerais continuam disponiveis',()=>{
  assert.deepEqual(listarPeriodosTermo(registros,[1],[10]),['2027.1','2026.2']);
  assert.deepEqual(listarPeriodosTermo(registros,[2],[20]),['2026.2']);
  assert.deepEqual(listarPeriodosTermo(registros,[2],[10]),['2027','2026.2']);
});
function banco(){const chamadas=[];return {chamadas,periodoMatricula:{findMany:async q=>{chamadas.push(q);return [{periodoLetivo:'2028.1',cursoId:1,turmasParticipantes:[]},{periodoLetivo:'2027.1',cursoId:1,turmasParticipantes:[{turma:{cursoId:1,poloId:10}}]},{periodoLetivo:'EAD_LIVRE',cursoId:1,turmasParticipantes:[]}]}},turma:{findMany:async q=>{chamadas.push(q);return [r('2027.1',1,10),r('2027',2,20),r('INTEGRAL',1,10),r(null,1,10)]}}};}
test('catalogo vem dos cadastros academicos e inclui futuro sem matriculas; consultas isoladas',async()=>{
 const db=banco();const itens=await carregarPeriodosTermo(db,7);
 assert.deepEqual(listarPeriodosTermo(itens,[],[]),['2028.1','2027.1','2027']);
 assert.equal(itens.length,3);
 assert.equal(db.chamadas.length,2);
 for(const q of db.chamadas)assert.equal(q.where.instituicaoId,7);
 assert.equal(db.chamadas[0].select.turmasParticipantes.where.turma.instituicaoId,7);
 assert.deepEqual(listarPeriodosTermo(itens,[1],[20]),['2028.1']);
});
test('todos os periodos usa null e nao consulta registros; especifico deve existir no escopo',async()=>{
 const db=banco();const filtro={cursoIds:[1],poloIds:[10],periodoLetivo:null};
 assert.equal(await validarPeriodoTermo(db,7,filtro),true);assert.equal(db.chamadas.length,0);
 assert.equal(await validarPeriodoTermo(db,7,{...filtro,periodoLetivo:'2028.1'}),true);
 assert.equal(await validarPeriodoTermo(db,7,{...filtro,periodoLetivo:'2029.1'}),false);
 assert.equal(await validarPeriodoTermo(db,7,{...filtro,periodoLetivo:'2027'}),false);
 assert.equal(await validarPeriodoTermo(db,7,{...filtro,periodoLetivo:'EAD_LIVRE'}),false);
});
test('interface usa select real, default null, aviso de legado e bloqueia salvar/publicar invalido',()=>{
 const p=fs.readFileSync('app/admin/configuracoes/matriculas/termos-autorizacoes/page.tsx','utf8');
 assert.doesNotMatch(p,/datalist id="periodos-termos"|input list="periodos-termos"/);
 assert.match(p,/periodoLetivo:null/);assert.match(p,/<option value="">\{tp.all\}<\/option>/);
 assert.match(p,/periodoIndisponivel&&<option disabled/);assert.match(p,/periodosDisponiveis.map/);
 assert.match(p,/travado\|\|!catalogo\|\|periodoIndisponivel\|\|!form.nome/);
 assert.match(p,/travado\|\|!catalogo\|\|periodoIndisponivel\|\|!ultima/);
});
test('API valida novos termos, novas versoes e publicacao no escopo autenticado',()=>{
 const a=fs.readFileSync('app/api/admin/termos-matricula/catalogos/route.ts','utf8');
 const b=fs.readFileSync('app/api/admin/termos-matricula/route.ts','utf8');
 const c=fs.readFileSync('app/api/admin/termos-matricula/[id]/route.ts','utf8');
 assert.doesNotMatch(a,/prisma\.matricula\.findMany/);assert.match(a,/carregarPeriodosTermo\(prisma,instituicaoId\)/);
 assert.match(b,/validarPeriodoTermo\(tx,instituicaoId,aplicabilidade\)/);
 assert.match(c,/validarPeriodoTermo\(tx,instituicaoId,aplic\)/);assert.match(c,/validarPeriodoTermo\(tx,instituicaoId,abrangencia\)/);
});
test('rotulos de todos os periodos, ausencia e selecao antiga nos cinco idiomas',()=>{
 const {textosPeriodoTermo}=require('../../lib/termos-matricula/periodos-letivos.ts');
 const idiomas=['pt-BR','pt-PT','en-US','es-ES','fr-FR'];
 for(const locale of idiomas)assert.ok(Object.values(textosPeriodoTermo(locale)).every(v=>typeof v==='string'&&v.trim()));
 assert.equal(textosPeriodoTermo('pt-BR').all,'Todos os períodos letivos (sem filtro)');
 assert.equal(new Set(idiomas.map(l=>textosPeriodoTermo(l).all)).size,4);
});
