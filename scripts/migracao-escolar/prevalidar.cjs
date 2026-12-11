#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const layouts = {
  unidades: ['id_origem','nome','pais','fuso'],
  alunos: ['id_origem','nome','email','nascimento','pais','tipo_documento','numero_documento'],
  responsaveis: ['id_origem','aluno_id','nome','email','parentesco'],
  cursos: ['id_origem','nome'],
  disciplinas: ['id_origem','curso_id','nome'],
  turmas: ['id_origem','curso_id','unidade_id','nome','inicio','fim'],
  matriculas: ['id_origem','aluno_id','turma_id','status'],
  notas: ['id_origem','matricula_id','disciplina_origem','valor','escala_maxima'],
  saldos_abertos: ['id_origem','matricula_id','moeda','valor_aberto','vencimento'],
};
const refs = {
  responsaveis: {aluno_id:'alunos'},
  disciplinas: {curso_id:'cursos'},
  turmas: {curso_id:'cursos',unidade_id:'unidades'},
  matriculas: {aluno_id:'alunos',turma_id:'turmas'},
  notas: {matricula_id:'matriculas',disciplina_origem:'disciplinas'},
  saldos_abertos: {matricula_id:'matriculas'},
};
const MOEDAS = new Set(Intl.supportedValuesOf('currency'));
const PAISES = new Intl.DisplayNames(['en'], {type:'region',fallback:'none'});
const MAX_BYTES = 16 * 1024 * 1024;
const MAX_LINHAS = 50000;
const MAX_ISSUES = 200;
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(v);
const paisOk = v => /^[A-Z]{2}$/.test(v) && Boolean(PAISES.of(v)) && !['ZZ','XA','XB','EU','UN','QO','EZ'].includes(v);
function dataOk(v) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith('0000')) return false;
  const d = new Date(v+'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().slice(0,10) === v;
}
function numero(v) {return /^\d+(?:[.,]\d{1,6})?$/.test(v) ? Number(v.replace(',','.')) : NaN;}
function casas(moeda) {
  return new Intl.NumberFormat('en',{style:'currency',currency:moeda}).resolvedOptions().maximumFractionDigits;
}
function menor(v, c) {
  if (!/^\d{1,16}(?:[.,]\d{1,3})?$/.test(v)) return null;
  const [a,b='']=v.replace(',','.').split('.');
  if (b.length>c) return null;
  return BigInt(a)*10n**BigInt(c)+BigInt(b.padEnd(c,'0')||'0');
}
function decimal(n,c) {
  const s=n.toString().padStart(c+1,'0');
  return c ? s.slice(0,-c)+'.'+s.slice(-c) : s;
}
function parseCSV(input, del) {
  const s=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  let linha=1, inicio=1, state=0, cell='', row=[], out=[];
  const col=()=>{row.push(cell.trim());cell='';state=0;if(row.length>80)throw {codigo:'COLUNAS_EM_EXCESSO',linha:inicio};};
  const fim=()=>{col();if(row.some(Boolean))out.push({linha:inicio,cells:row});row=[];if(out.length>MAX_LINHAS+1)throw {codigo:'LINHAS_EM_EXCESSO',linha:inicio};};
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(state===1){
      if(c==='"'){
        if(s[i+1]==='"'){cell+='"';i++;}else state=2;
      }else{cell+=c;if(c==='\n')linha++;}
    }else if(c===del)col();
    else if(c==='\n'){fim();linha++;inicio=linha;}
    else if(state===2){if(!/[ \t]/.test(c))throw {codigo:'TEXTO_APOS_ASPAS',linha};}
    else if(c==='"'){if(cell.length)throw {codigo:'ASPAS_INVALIDAS',linha};state=1;}
    else cell+=c;
  }
  if(state===1)throw {codigo:'ASPAS_NAO_FECHADAS',linha:inicio};
  if(row.length||cell||state===2)fim();
  return out;
}
function ler(dir, nome){
  const fp=path.join(dir,nome);
  const info=fs.lstatSync(fp);
  if(!info.isFile()||info.size>MAX_BYTES)throw {codigo:'ARQUIVO_INVALIDO_OU_GRANDE'};
  return new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(fp));
}
function validar(dir){
  const issues=[], counts={}, vistos={}, todos={}, total={};
  let numErros=0;
  const err=(arquivo,linha,codigo,campo)=>{
    numErros++;
    if(issues.length<MAX_ISSUES) issues.push({arquivo,linha,codigo,...(campo?{campo}:{})});
  };
  let manifesto;
  try{
    manifesto=JSON.parse(ler(dir,'manifesto.json'));
    if(!manifesto||typeof manifesto!=='object'||Array.isArray(manifesto)||
      typeof manifesto.sistema_origem!=='string'||!manifesto.sistema_origem.trim()||Array.from(manifesto.sistema_origem).length>100||
      typeof manifesto.instituicao_origem!=='string'||!manifesto.instituicao_origem.trim()||Array.from(manifesto.instituicao_origem).length>100||
      !dataOk(manifesto.data_corte)||!plain(manifesto.quantidades)||!plain(manifesto.saldos_por_moeda)){
      err('manifesto.json',null,'MANIFESTO_INVALIDO');manifesto=null;
    }
  }catch(e){err('manifesto.json',null,e?.code==='ENOENT'?'ARQUIVO_AUSENTE':e?.codigo??'MANIFESTO_INVALIDO');}
  for(const [tipo,campos] of Object.entries(layouts)){
    const file=tipo+'.csv';
    counts[tipo]=0;vistos[tipo]=new Set();todos[tipo]=[];
    let rows;
    try{
      const txt=ler(dir,file);
      const header=txt.replace(/^\uFEFF/,'').split(/\r?\n/).find(x=>x.trim())??'';
      rows=parseCSV(txt,header.includes(';')?';':',');
    }catch(e){err(file,e?.linha??null,e?.code==='ENOENT'?'ARQUIVO_AUSENTE':e?.codigo??'CSV_INVALIDO_OU_NAO_UTF8');continue;}
    const header=rows.shift();
    if(!header){err(file,1,'CABECALHO_AUSENTE');continue;}
    const cols=header.cells;
    if (cols.length!==campos.length || new Set(cols).size!==cols.length || !campos.every(c=>cols.includes(c))){
      err(file,header.linha,'CABECALHO_DIFERENTE_DO_MODELO');continue;
    }
    counts[tipo]=rows.length;
    for(const {linha,cells} of rows){
      if(cells.length!==cols.length){err(file,linha,'NUMERO_COLUNAS');continue;}
      const d=Object.fromEntries(cols.map((c,i)=>[c,cells[i]]));
      if(!d.id_origem || d.id_origem.length>160)err(file,linha,'ID_ORIGEM_INVALIDO','id_origem');
      else if(vistos[tipo].has(d.id_origem))err(file,linha,'ID_ORIGEM_DUPLICADO','id_origem');
      else vistos[tipo].add(d.id_origem);
      todos[tipo].push({linha,d});
    }
  }
  const indice = tipo => new Map(todos[tipo].map(({d})=>[d.id_origem,d]));
  const turmas=indice('turmas'), matriculas=indice('matriculas'), disciplinas=indice('disciplinas');
  for(const [tipo,rows] of Object.entries(todos)){
    const emails=new Set();
    const documentos=new Set();
    for(const {linha,d} of rows){
      const e=(codigo,campo)=>err(tipo+'.csv',linha,codigo,campo);
      if (Array.from(d.id_origem).length>100) e('IDENTIFICADOR_ORIGEM_LONGO','id_origem');
      for(const [k,t] of Object.entries(refs[tipo]??{})){
        if(!d[k]||!vistos[t].has(d[k]))e('REFERENCIA_NAO_ENCONTRADA',k);
      }
      if ('nome' in d && !d.nome) e('CAMPO_OBRIGATORIO','nome');
      if(d.email && !emailOk(d.email)) e('EMAIL_INVALIDO','email');
      if(tipo==='alunos'){
        if(!d.email)e('CAMPO_OBRIGATORIO','email');
        const email=d.email.toLowerCase();
        if(email){
          if(emails.has(email))e('EMAIL_ALUNO_DUPLICADO','email');
          emails.add(email);
        }
        if(!dataOk(d.nascimento)||(manifesto&&d.nascimento>manifesto.data_corte))e('NASCIMENTO_INVALIDO','nascimento');
        if(Boolean(d.tipo_documento)!==Boolean(d.numero_documento))e('DOCUMENTO_INCOMPLETO','numero_documento');
        if(d.tipo_documento&&d.numero_documento){
          const k=JSON.stringify([d.pais,d.tipo_documento.toUpperCase(),d.numero_documento.toUpperCase()]);
          if(documentos.has(k))e('DOCUMENTO_ALUNO_DUPLICADO','numero_documento');
          documentos.add(k);
        }
      }
      if('pais' in d && !paisOk(d.pais)) e('PAIS_INVALIDO','pais');
      if(tipo==='unidades'){
        try{if(!/^(UTC|[A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(d.fuso))throw Error();new Intl.DateTimeFormat('en',{timeZone:d.fuso});}
        catch{e('FUSO_INVALIDO','fuso');}
      }
      if(tipo==='responsaveis'&&!d.parentesco)e('CAMPO_OBRIGATORIO','parentesco');
      if(tipo==='turmas'){
        if(!dataOk(d.inicio))e('DATA_INVALIDA','inicio');
        if(!dataOk(d.fim)||d.fim<d.inicio)e('DATA_INVALIDA_OU_ANTERIOR','fim');
      }
      if(tipo==='matriculas'&&!d.status)e('CAMPO_OBRIGATORIO','status');
      if(tipo==='notas'){
        const v=numero(d.valor), max=numero(d.escala_maxima);
        const turma=turmas.get(matriculas.get(d.matricula_id)?.turma_id);
        const disciplina=disciplinas.get(d.disciplina_origem);
        if(turma&&disciplina&&turma.curso_id!==disciplina.curso_id)e('DISCIPLINA_DE_OUTRO_CURSO','disciplina_origem');
        if(!(max>0&&max<1e12))e('ESCALA_INVALIDA','escala_maxima');
        if(!Number.isFinite(v)||v>max)e('NOTA_FORA_DA_ESCALA','valor');
      }
      if(tipo==='saldos_abertos'){
        if(!dataOk(d.vencimento))e('VENCIMENTO_ORIGINAL_OBRIGATORIO_OU_INVALIDO','vencimento');
        if(!MOEDAS.has(d.moeda))e('MOEDA_INVALIDA','moeda');
        else{
          const v=menor(d.valor_aberto,casas(d.moeda));
          if(v===null||v<=0n)e('SALDO_INVALIDO','valor_aberto');
          else if (v>BigInt(Number.MAX_SAFE_INTEGER) ||
            Number(d.valor_aberto.replace(',','.')).toFixed(casas(d.moeda))!==decimal(v,casas(d.moeda))) e('SALDO_FORA_DA_PRECISAO_DO_DESTINO','valor_aberto');
          else total[d.moeda]=(total[d.moeda]??0n)+v;
        }
      }
    }
  }
  if(manifesto){
    for(const tipo of new Set([...Object.keys(layouts),...Object.keys(manifesto.quantidades)])){
      const esperado=Object.hasOwn(manifesto.quantidades,tipo)?manifesto.quantidades[tipo]:null;
      if(!Object.hasOwn(layouts,tipo)||!Number.isSafeInteger(esperado)||esperado<0||esperado!==counts[tipo])err('manifesto.json',null,'QUANTIDADE_DIVERGENTE',Object.hasOwn(layouts,tipo)?tipo:'quantidades');
    }
    for(const c of new Set([...Object.keys(total),...Object.keys(manifesto.saldos_por_moeda)])){
      if(!MOEDAS.has(c)){err('manifesto.json',null,'MOEDA_INVALIDA_NO_CONTROLE');continue;}
      const declarado=manifesto.saldos_por_moeda[c];
      const esperado=typeof declarado==='string'?menor(declarado,casas(c)):null;
      if(esperado===null||esperado!==(total[c]??0n))err('manifesto.json',null,'TOTAL_POR_MOEDA_DIVERGENTE',c);
    }
  }
  if(!counts.unidades||!counts.alunos)err('manifesto.json',null,'PACOTE_SEM_UNIDADE_OU_ALUNO');
  return {resultado:numErros?'REPROVADO':'PRONTO_PARA_REVISAO',gravouNoPhanyx:false,quantidades:counts,saldosPorMoeda:Object.fromEntries(Object.keys(total).sort().map(c=>[c,decimal(total[c],casas(c))])),totalOcorrencias:numErros,ocorrenciasOmitidas:numErros-issues.length,ocorrencias:issues};
}
function plain(x){return Boolean(x)&&typeof x==='object'&&!Array.isArray(x);}
const exemplo={
  unidades:['U01;Unidade Fictícia Lisboa;PT;Europe/Lisbon'],
  alunos:['A01;"Ana; Exemplo";ana@example.invalid;1999-08-21;PT;PASSAPORTE;P-FICTICIO-1','A02;Miguel Exemplo;miguel@example.invalid;2012-04-20;PT;;'],
  responsaveis:['R01;A02;Rita Exemplo;rita@example.invalid;Tutora'],
  cursos:['C01;Curso demonstrativo'],
  disciplinas:['DISC-01;C01;Fundamentos'],
  turmas:['T01;C01;U01;Turma demonstrativa;2026-09-01;2026-12-20'],
  matriculas:['M01;A01;T01;ATIVA','M02;A02;T01;ATIVA'],
  notas:['N01;M01;DISC-01;17,5;20'],
  saldos_abertos:['S01;M01;EUR;49,90;2026-11-30','S02;M02;EUR;0,10;2026-12-20'],
};
function gerar(dir){
  fs.mkdirSync(dir,{recursive:false});
  for(const [k,cols] of Object.entries(layouts))fs.writeFileSync(path.join(dir,k+'.csv'),'\uFEFF'+[cols.join(';'),...exemplo[k],''].join('\n'),{flag:'wx'});
  fs.writeFileSync(path.join(dir,'manifesto.json'),JSON.stringify({
    sistema_origem:'SISTEMA_FICTICIO',instituicao_origem:'ESCOLA_FICTICIA_LISBOA',data_corte:'2026-12-11',
    quantidades:Object.fromEntries(Object.entries(exemplo).map(([k,v])=>[k,v.length])),
    saldos_por_moeda:{EUR:'50.00'}
  },null,2)+'\n',{flag:'wx'});
}
function selfTest(){
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'phanyx-migracao-'));
  let n=0;
  const teste=(nome,cb)=>{cb();n++;console.log('OK '+nome);};
  try{
    function caso(assinatura){const d=path.join(tmp,'caso-'+n);gerar(d);return assinatura(d);}
    const tem=(r,c)=>assert.ok(r.ocorrencias.some(x=>x.codigo===c),c);
    const editar=(d,f,cb)=>{const p=path.join(d,f);fs.writeFileSync(p,cb(fs.readFileSync(p,'utf8')));};
    teste('pacote de exemplo com passaporte, nota 17,5/20 e total EUR 50,00',()=>caso(d=>{const r=validar(d);assert.equal(r.resultado,'PRONTO_PARA_REVISAO');assert.equal(r.saldosPorMoeda.EUR,'50.00');assert.equal(r.gravouNoPhanyx,false);assert.deepEqual(validar(d),r);}));
    teste('CSV lida com BOM, CRLF, campos citados e quebras internas',()=>assert.deepEqual(parseCSV('\uFEFFid;nome\r\n1;"Da ""Silva""\r\nPessoa";\r\n',';')[1].cells,['1','Da "Silva"\nPessoa','']));
    teste('recusa campos entre aspas mal fechados',()=>assert.throws(()=>parseCSV('a,b\n"a,b',','),e=>e.codigo==='ASPAS_NAO_FECHADAS'));
    teste('detecta ID e e-mail duplicados',()=>caso(d=>{editar(d,'alunos.csv',x=>x.replace('A02;Miguel Exemplo;miguel@','A01;Miguel Exemplo;ANA@'));const r=validar(d);tem(r,'ID_ORIGEM_DUPLICADO');tem(r,'EMAIL_ALUNO_DUPLICADO');assert.ok(!JSON.stringify(r).includes('@'));}));
    teste('detecta matrícula sem aluno correspondente',()=>caso(d=>{editar(d,'matriculas.csv',x=>x.replace('M02;A02','M02;ZZ0'));tem(validar(d),'REFERENCIA_NAO_ENCONTRADA');}));
    teste('detecta nota acima da escala local',()=>caso(d=>{editar(d,'notas.csv',x=>x.replace('17,5','21'));tem(validar(d),'NOTA_FORA_DA_ESCALA');}));
    teste('detecta nota ligada a disciplina de outro curso',()=>caso(d=>{editar(d,'cursos.csv',x=>x+'C02;Outro curso\n');editar(d,'disciplinas.csv',x=>x.replace(';C01;',';C02;'));tem(validar(d),'DISCIPLINA_DE_OUTRO_CURSO');}));
    teste('detecta retirada de linha por divergência de contagem',()=>caso(d=>{editar(d,'saldos_abertos.csv',x=>x.replace(/^S02.*\n/m,''));const r=validar(d);tem(r,'QUANTIDADE_DIVERGENTE');tem(r,'TOTAL_POR_MOEDA_DIVERGENTE');}));
    teste('não mistura USD com EUR e rejeita subdivisão de JPY',()=>caso(d=>{editar(d,'saldos_abertos.csv',x=>x.replace('S02;M02;EUR;0,10;2026-12-20','S02;M02;USD;10;2026-12-20'));editar(d,'manifesto.json',x=>x.replace('"50.00"','"49.90", "USD":"10.00"'));assert.deepEqual(validar(d).saldosPorMoeda,{EUR:'49.90',USD:'10.00'});assert.equal(menor('10.1',casas('JPY')),null);assert.equal(menor('1.125',casas('KWD')),1125n);}));
    teste('exige vencimento original válido e não troca datas vencidas',()=>caso(d=>{
      assert.equal(validar(d).resultado,'PRONTO_PARA_REVISAO');
      editar(d,'saldos_abertos.csv',x=>x.replace('2026-11-30','').replace('2026-12-20','2026-02-29'));
      const r=validar(d);tem(r,'VENCIMENTO_ORIGINAL_OBRIGATORIO_OU_INVALIDO');assert.equal(r.totalOcorrencias,2);
    }));
    teste('rejeita país ou fuso inválido',()=>caso(d=>{editar(d,'unidades.csv',x=>x.replace('PT;Europe/Lisbon','ZZ;America/Errado'));const r=validar(d);tem(r,'PAIS_INVALIDO');tem(r,'FUSO_INVALIDO');}));
    teste('detecta documento incompleto e arquivo ausente',()=>caso(d=>{editar(d,'alunos.csv',x=>x.replace('P-FICTICIO-1',''));fs.unlinkSync(path.join(d,'notas.csv'));const r=validar(d);tem(r,'DOCUMENTO_INCOMPLETO');tem(r,'ARQUIVO_AUSENTE');}));
    teste('aceita CSV com vírgulas, na ordem de colunas do cabeçalho',()=>caso(d=>{editar(d,'cursos.csv',()=> 'nome,id_origem\r\n"Curso, exemplo",C01\r\n');assert.equal(validar(d).resultado,'PRONTO_PARA_REVISAO');}));
    teste('gerador não sobrescreve pasta existente',()=>caso(d=>assert.throws(()=>gerar(d),e=>e.code==='EEXIST')));
    console.log(n+' testes passaram.');
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
function main(args){
  const [acao,pasta,saida,...sobra]=args;
  if(acao==='--self-test'&&!pasta){selfTest();return;}
  if(acao==='--exemplo'&&pasta&&!saida){gerar(path.resolve(pasta));console.log('Exemplo fictício criado. Nenhum acesso ao PHANYX.');return;}
  if(acao==='--validar'&&pasta&&(!saida||saida==='--json')&&!sobra.length){
    const r=validar(path.resolve(pasta));
    if(saida==='--json')console.log(JSON.stringify(r,null,2));
    else {
      console.log(r.resultado+' | '+r.totalOcorrencias+' ocorrência(s) | PHANYX não alterado');
      for(const [k,v] of Object.entries(r.quantidades))console.log(k+': '+v);
      for(const [c,v] of Object.entries(r.saldosPorMoeda))console.log(c+': '+v);
      for(const e of r.ocorrencias)console.log(e.arquivo+(e.linha?' linha '+e.linha:'')+': '+e.codigo+(e.campo?' ['+e.campo+']':''));
      if(r.ocorrenciasOmitidas)console.log('Ocorrências adicionais não listadas: '+r.ocorrenciasOmitidas);
    }
    if(r.totalOcorrencias)process.exitCode=2;
    return;
  }
  console.log('Uso (Node 20+):\n  node script.cjs --exemplo PASTA_NOVA\n  node script.cjs --validar PASTA_CSV [--json]\n  node script.cjs --self-test');
  if(acao&&acao!=='--help')process.exitCode=1;
}
try {main(process.argv.slice(2));}catch(e){console.error('Falha local: '+(e.code??'ERRO_INTERNO'));process.exitCode=1;}
