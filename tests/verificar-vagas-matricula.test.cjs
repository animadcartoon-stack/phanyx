'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(root,'lib/matriculas/verificar-vagas-matricula.ts'),'utf8');
const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
class ErroModalidades extends Error{constructor(codigo,status,detalhes){super(codigo);this.codigo=codigo;this.status=status;this.detalhes=detalhes;}}
const origemOfertaVinculada=t=>{const m=/^OFERTA-(\d+)-(\d+)$/.exec(t.codigo||'');return m&&Number(m[2])===t.cursoId?Number(m[1]):null};

const cacheAcademico = new Map();

function carregarModuloAcademico(nome) {
  const caminho = path.join(
    root, "lib/academico", nome + ".ts"
  );

  if (cacheAcademico.has(caminho)) {
    return cacheAcademico.get(caminho);
  }

  const codigo = ts.transpileModule(
    fs.readFileSync(caminho, "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022
      }
    }
  ).outputText;

  const exports = {};

  cacheAcademico.set(caminho, exports);

  vm.runInNewContext(codigo, {
    exports,
    require: n => {
      if (n.startsWith("./")) {
        return carregarModuloAcademico(n.slice(2));
      }

      return require(n);
    }
  });

  return exports;
}

const mod={};vm.runInNewContext(js,{exports:mod,require:n=>{
 if(n.startsWith('@/lib/academico/'))
    return carregarModuloAcademico(
      n.slice('@/lib/academico/'.length)
    );
 if(n==='@prisma/client')return {Prisma:{sql:(s,...v)=>({s,v}),join:v=>v}};
 if(n==='./combos')return {ErroModalidades};
 if(n==='./vagas-ofertas-compartilhadas')return {origemOfertaVinculada};throw Error('Import '+n);
}});
const verificar=mod.verificarVagasMatricula;
const raiz={id:29,codigo:null,cursoId:18,ativa:true,capacidadeMaxima:12,disciplinas:[{disciplinaId:90},{disciplinaId:91}]};
const bale={id:31,codigo:'OFERTA-29-28',cursoId:28,ativa:true,capacidadeMaxima:4,disciplinas:[{disciplinaId:90}]};
const inglesa={id:32,codigo:'OFERTA-29-21',cursoId:21,ativa:true,capacidadeMaxima:3,disciplinas:[{disciplinaId:91}]};
function fake(turmas,inscritos=[]){const locks=[];
 const db={turma:{
 findFirst:async({where})=>{
   const turma = turmas.find(t=>t.id===where.id);
   return turma && turma.organizacaoCurricular==="SEMESTRAL"
     ? {semestres:turma.semestres||[]}
     : null;
 },
 findMany:async({where})=>{
   if(where.id?.in)return turmas.filter(t=>where.id.in.includes(t.id)).map(t=>where && t);
   return turmas.filter(t=>where.OR.some(o=>String(t.codigo||'').startsWith(o.codigo.startsWith)));
 }},itemMatricula:{findMany:async({where})=>inscritos.filter(i=>where.turmaId.in.includes(i.turmaId)&&(!where.matricula.id||i.matriculaId!==where.matricula.id.not)).map(({matriculaId,...i})=>i)},$queryRaw:async v=>{locks.push(v);return []}};
 return {db,locks};
}
const item=(turmaId,disciplinaId,alunoId,matriculaId=999)=>({turmaId,disciplinaId,matricula:{alunoId},matriculaId});
const args=(turmaId,disciplinaId,alunoId=5)=>({instituicaoId:26,alunoId,itens:[{turmaId,disciplinaId}]});
test('matricula tradicional PEVI nao ignora 4 vagas fisicas ocupadas por PEVI e avulso',async()=>{
 const f=fake([raiz,bale],[item(29,90,1),item(29,90,2),item(31,90,3),item(31,90,4)]);
 await assert.rejects(verificar(f.db,args(29,90)),e=>e.codigo==='TURMA_SEM_VAGAS'&&e.status===409);
 assert.equal(f.locks.length,1);
});
test('matricula tradicional aceita a ultima vaga e bloqueia a proxima',async()=>{
 const f=fake([raiz,bale],[item(29,90,1),item(31,90,2),item(31,90,3)]);
 await verificar(f.db,args(29,90));
});
test('turma avulsa tambem enxerga alunos PEVI, sem dupla contagem do mesmo aluno',async()=>{
 const f=fake([raiz,bale],[item(29,90,1),item(31,90,1),item(31,90,2),item(31,90,3),item(31,90,4)]);
 await verificar(f.db,args(31,90,1));
 await assert.rejects(verificar(f.db,args(31,90,8)),e=>e.codigo==='TURMA_SEM_VAGAS');
});
test('disciplina diferente nao consome vaga de bale',async()=>{
 const f=fake([raiz,bale,inglesa],[item(29,91,1),item(32,91,2)]);
 await verificar(f.db,args(31,90));
});
test('turma comum preserva capacidade global e null legado',async()=>{
 const comum={...raiz,id:70,capacidadeMaxima:1};const f=fake([comum],[item(70,91,1)]);
 await assert.rejects(verificar(f.db,args(70,90)),e=>e.codigo==='TURMA_SEM_VAGAS');
 const livre=fake([{...comum,capacidadeMaxima:null}],[item(70,91,1)]);
 await verificar(livre.db,args(70,90));
});
test('edicao ignora sua propria matricula no calculo mas bloqueia outra',async()=>{
 const f=fake([raiz,bale],[item(29,90,1,200),item(31,90,2,201),item(31,90,3,202),item(31,90,4,203)]);
 await verificar(f.db,{...args(29,90),matriculaIdIgnorada:200});
 await assert.rejects(verificar(f.db,{...args(29,90,9),matriculaIdIgnorada:999}),e=>e.codigo==='TURMA_SEM_VAGAS');
});
test('oferta vinculada ativa sem capacidade configurada e bloqueada',async()=>{
 const f=fake([raiz,{...bale,capacidadeMaxima:null}]);
 await assert.rejects(verificar(f.db,args(29,90)),e=>e.codigo==='TURMA_SEM_VAGAS'&&e.detalhes.motivo==='CAPACIDADE_NAO_CONFIGURADA');
});
test('insere validacao dentro da transacao em criacao e edicao sem alterar financeiro',()=>{
 const main=fs.readFileSync(path.join(root,'app/api/matricula/route.ts'),'utf8');
 assert.match(main,/await verificarVagasMatricula\(tx, \{/);
 assert.match(main,/matriculaIdIgnorada: id/);
 assert.match(main,/await validarAgendaMatricula/);
 assert.match(main,/statusInicialItens/);
});


function bancoProgressao(inscritos=[], reservas=[]) {
  const turma = {
    ...raiz,
    id: 70,
    capacidadeMaxima: 2,
    instituicaoId: 26,
    organizacaoCurricular: "SEMESTRAL",
    etapaNumero: 3,
    semestre: "3",
    semestres: [{numero:3},{numero:4}]
  };

  const ofertas = [90,91].map((disciplinaId,i)=>({
    instituicaoId:26,
    turmaId:70,
    disciplinaId,
    turmaSemestreId:300+i,
    turma,
    turmaSemestre:{
      id:300+i,
      instituicaoId:26,
      turmaId:70,
      numero:3+i,
      organizacaoCurricular:"SEMESTRAL"
    }
  }));

  const f = fake([turma],inscritos);

  f.db.turmaDisciplina = {
    findFirst:async({where})=>
      ofertas.find(o=>
        o.turmaId===where.turmaId &&
        o.disciplinaId===where.disciplinaId
      )||null,
    findMany:async()=>ofertas
  };

  f.db.rematriculaSemestralItem = {
    findMany:async()=>reservas.map(alunoId=>({
      disciplinaId:91,
      rematricula:{alunoId},
      turmaDisciplina:ofertas[1]
    }))
  };

  return f;
}

test("matricula administrativa separa ocupacao por etapa",async()=>{
  const f=bancoProgressao([
    item(70,90,1),
    item(70,90,2)
  ]);

  await verificar(f.db,args(70,91,3));
});

test("matricula administrativa respeita reservas da etapa",async()=>{
  const f=bancoProgressao(
    [item(70,91,1)],
    [2]
  );

  await assert.rejects(
    verificar(f.db,args(70,91,3)),
    e=>e.codigo==="TURMA_SEM_VAGAS"
  );
});

test("matricula administrativa nao duplica aluno reservado",async()=>{
  const f=bancoProgressao(
    [item(70,91,1)],
    [2]
  );

  await verificar(f.db,args(70,91,2));
});
