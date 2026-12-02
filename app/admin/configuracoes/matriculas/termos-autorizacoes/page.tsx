"use client";
import EditorTemplatePHANYX from "@/components/documentos/EditorTemplatePHANYX";
import { htmlParaExibirTermo, codificarHtmlTermo } from "@/lib/termos-matricula/conteudo";
import { ConteudoTermo, rotulosEditorTermo, JanelaPreviaTermo, PreviaDocumentalTermo, rotulosPreviaTermo } from "./ConteudoTermo";
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { TIPOS_CAMPO, type CampoTermo, type TipoCampo } from '@/lib/termos-matricula/validacao';
import { CatalogosTermos, SelecaoTermos, PreviaTermos, textosMelhorias, type Catalogo } from './MelhoriasTermos';
import { textosTermos } from '@/lib/termos-matricula/textos-admin';
import { listarPeriodosTermo, textosPeriodoTermo } from '@/lib/termos-matricula/periodos-letivos';

const base = '/api/admin/termos-matricula';
type Aplic = { publico:string; matricula:boolean; rematricula:boolean; cursoIds:number[]; poloIds:number[]; periodoLetivo:string|null; vigenciaInicio:string|null; vigenciaFim:string|null };
type Versao = {id:number; numero:number; conteudo:string; publicadoEm:string|null; campos:CampoTermo[]; aplicabilidades:Aplic[]};
type Termo = {id:number; nome:string; ativo:boolean; versoes:Versao[]};
type Formulario = {nome:string; conteudo:string; campos:CampoTermo[]; aplicabilidade:Aplic};
const geral = ():Aplic=>({publico:'TODOS',matricula:true,rematricula:true,cursoIds:[],poloIds:[],periodoLetivo:null,vigenciaInicio:null,vigenciaFim:null});
const vazio = ():Formulario=>({nome:'',conteudo:'',campos:[],aplicabilidade:geral()});
const campoNovo = ():CampoTermo=>({chave:globalThis.crypto.randomUUID(),tipo:'AUTORIZACAO',pergunta:'',obrigatorio:true});
const painel='rounded-2xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-6';
const input='w-full rounded-lg border border-slate-400 bg-transparent px-3 py-2 text-inherit dark:border-slate-600';
const btn='rounded-lg border border-slate-400 px-4 py-2 font-semibold disabled:opacity-50 dark:border-slate-600';
const azul='rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50';
async function api(url:string, method='GET', body?:unknown) {
  const r=await fetch(url,{method,cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
  const d=await r.json().catch(()=>null);
  if(!r.ok || !d) throw new Error(typeof d?.codigo==='string'?d.codigo:'ERRO_TERMO');
  return d;
}
function ids(s:string){if(!s.trim())return [];return s.split(',').map(x=>{const v=x.trim();if(!/^\d+$/.test(v))throw new Error('IDS_INVALIDOS');const n=Number(v);if(!Number.isSafeInteger(n)||n<=0||n>2147483647)throw new Error('IDS_INVALIDOS');return n;});}
export default function TermosAutorizacoesPage(){
  const locale=useLocale(); const t=textosTermos(locale); const m=textosMelhorias(locale);
  const [catalogo,setCatalogo]=useState<Catalogo|null>(null);
  const [erroCatalogo,setErroCatalogo]=useState(false);
  const [previa,setPrevia]=useState(false);
  const [previaDoc,setPreviaDoc]=useState(false);
  function carregarCatalogo(){setErroCatalogo(false);api(base+'/catalogos').then(setCatalogo).catch(()=>setErroCatalogo(true));}
  useEffect(()=>{let ativo=true;api(base+'/catalogos').then(c=>{if(ativo)setCatalogo(c);}).catch(()=>{if(ativo)setErroCatalogo(true);});return()=>{ativo=false;};},[]);
  const [termos,setTermos]=useState<Termo[]>([]);
  const [selecionado,setSelecionado]=useState<Termo|null>(null);
  const [form,setForm]=useState<Formulario>(vazio);
  const [habilitado,setHabilitado]=useState(false);
  const [config,setConfig]=useState(false);
  const [pronto,setPronto]=useState(false);
  const [editando,setEditando]=useState(false);
  const [ocupado,setOcupado]=useState(false);
  const [sujo,setSujo]=useState(false);
  const [erro,setErro]=useState('');
  const [ok,setOk]=useState(false);
  const [confirmacao,setConfirmacao]=useState<'PUBLICAR'|'DESATIVAR'|'DESCARTAR'|null>(null);
  const [cursos,setCursos]=useState(''); const [polos,setPolos]=useState('');
  const [historico,setHistorico]=useState<number|null>(null);
  const ultima=selecionado?.versoes[0];
  const mostrarErro=(e:unknown)=>setErro(e instanceof Error?e.message:'ERRO_TERMO');
  async function carregar(){const [c,l]=await Promise.all([api(base+'/configuracao'),api(base)]);setConfig(c.habilitado===true);setHabilitado(c.habilitado===true);setTermos(l.termos);setPronto(true);}
  useEffect(()=>{let ativo=true;Promise.all([api(base+'/configuracao'),api(base)]).then(([c,l])=>{if(ativo){setConfig(c.habilitado===true);setHabilitado(c.habilitado===true);setTermos(l.termos);setPronto(true);}}).catch(e=>{if(ativo)mostrarErro(e);});return()=>{ativo=false;};},[]);
  function carregarForm(termo:Termo){setPrevia(false);setPreviaDoc(false);const v=termo.versoes[0];if(!v)throw new Error('TERMO_INCOMPLETO');const a=v.aplicabilidades[0]||geral();setSelecionado(termo);setForm({nome:termo.nome,conteudo:v.conteudo,campos:v.campos.map(c=>({chave:c.chave,tipo:c.tipo,pergunta:c.pergunta,obrigatorio:c.obrigatorio,...(Array.isArray(c.opcoes)?{opcoes:c.opcoes}:{})})),aplicabilidade:{...a,vigenciaInicio:a.vigenciaInicio?.slice(0,10)||null,vigenciaFim:a.vigenciaFim?.slice(0,10)||null}});setCursos((a.cursoIds||[]).join(', '));setPolos((a.poloIds||[]).join(', '));setHistorico(null);setEditando(true);setSujo(false);}
  async function executar(fn:()=>Promise<void>){setOcupado(true);setErro('');setOk(false);try{await fn();setOk(true);}catch(e){mostrarErro(e);}finally{setOcupado(false);setConfirmacao(null);}}
  function novo(){setPrevia(false);setPreviaDoc(false);setSelecionado(null);setForm(vazio());setCursos('');setPolos('');setHistorico(null);setEditando(true);setSujo(false);}
  function mudar(p:Partial<Formulario>){setForm(f=>({...f,...p}));setSujo(true);}
  function aplic(p:Partial<Aplic>){setForm(f=>({...f,aplicabilidade:{...f.aplicabilidade,...p}}));setSujo(true);}
  function mudarCampo(i:number,p:Partial<CampoTermo>){setForm(f=>({...f,campos:f.campos.map((c,j)=>j===i?{...c,...p}:c)}));setSujo(true);}
  async function abrir(id:number){await executar(async()=>carregarForm((await api(base+'/'+id)).termo));}
  async function salvar(){await executar(async()=>{const a={...form.aplicabilidade,cursoIds:ids(cursos),poloIds:ids(polos)};const payload={...form,aplicabilidade:a};if(!selecionado){const d=await api(base,'POST',payload);carregarForm((await api(base+'/'+d.id)).termo);
    }else{await api(base+'/'+selecionado.id,'PUT',{...payload,acao:'SALVAR',versaoId:ultima?.id});carregarForm((await api(base+'/'+selecionado.id)).termo);}await carregar();});}
  async function acao(a:'PUBLICAR'|'DESATIVAR'){if(!selecionado||!ultima)return;await executar(async()=>{await api(base+'/'+selecionado.id,'PUT',{acao:a,versaoId:ultima.id});carregarForm((await api(base+'/'+selecionado.id)).termo);await carregar();});}
  const tp=textosPeriodoTermo(locale);
  const periodosDisponiveis=listarPeriodosTermo(catalogo?.periodos??[],ids(cursos),ids(polos));
  const periodoIndisponivel=!!form.aplicabilidade.periodoLetivo&&!periodosDisponiveis.includes(form.aplicabilidade.periodoLetivo);
  const travado=ocupado||!pronto;
  const versaoHistorica=selecionado?.versoes.find(v=>v.id===historico);
  return <div className="space-y-5 text-slate-950 dark:text-slate-100"><header><p className="text-sm text-blue-700 dark:text-blue-300">PHANYX · {t.config}</p><h1 className="text-2xl font-bold">{t.title}</h1><p>{t.intro}</p></header>
    {erro&&<div role="alert" className="rounded-lg border border-red-500 p-3">{t.error} ({erro})</div>}{ok&&<div role="status" className="rounded-lg border border-green-600 p-3">{t.success}</div>}
    {!pronto?<section className={painel}><p>{erro?t.unavailable:t.loading}</p><button className={btn} disabled={ocupado} onClick={()=>executar(carregar)}>{t.retry}</button></section>:<>
    <section className={painel}><h2 className="text-lg font-semibold">{t.config}</h2><label className="my-3 flex items-center gap-2"><input type="checkbox" checked={habilitado} disabled={travado} onChange={e=>setHabilitado(e.target.checked)}/>{t.enabled}</label><p className="mb-3 text-sm">{t.note}</p><button className={azul} disabled={travado||config===habilitado} onClick={()=>executar(async()=>{const d=await api(base+'/configuracao','PUT',{habilitado});setConfig(d.habilitado);})}>{t.saveConfig}</button></section>
    <section className={painel}><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{t.list}</h2><button className={azul} disabled={travado||editando} onClick={novo}>{t.new}</button></div>{!termos.length&&<p className="mt-3">{t.empty}</p>}{termos.map(termo=><div key={termo.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 pt-3 dark:border-slate-700"><div><strong>{termo.nome}</strong><p className="text-sm">{termo.ativo?t.active:t.inactive} · {t.version} {termo.versoes[0]?.numero} · {termo.versoes[0]?.publicadoEm?t.published:t.draft}</p></div><button className={btn} disabled={travado||editando} onClick={()=>abrir(termo.id)}>{t.edit}</button></div>)}</section>
    {editando&&<section className={painel+' space-y-4'}><h2 className="text-lg font-semibold">{selecionado?t.edit:t.new}</h2><fieldset disabled={travado} className="space-y-4"><label className="block">{t.name}<input className={input} maxLength={200} value={form.nome} readOnly={!!selecionado} onChange={e=>mudar({nome:e.target.value})}/></label><div className="space-y-2">
      <h3 className="font-semibold">{rotulosEditorTermo(locale).content}</h3>
      <p className="text-sm">{rotulosEditorTermo(locale).note}</p>
      <EditorTemplatePHANYX
        key={ultima?.id ?? "novo"}
        value={htmlParaExibirTermo(form.conteudo)}
        onChange={conteudo=>{const novo=codificarHtmlTermo(conteudo);if(htmlParaExibirTermo(novo)!==htmlParaExibirTermo(form.conteudo))mudar({conteudo:novo});}}
        modoTermo
        contratoAcademico={false}
        formatoImpressao="A4_INTEIRA"
      />
    </div>
    <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{t.questions}</h3><button type="button" className={btn} disabled={form.campos.length>=100} onClick={()=>mudar({campos:[...form.campos,campoNovo()]})}>{t.add}</button></div>
    {form.campos.map((c,i)=><div key={c.chave} className="space-y-3 rounded-xl border border-slate-300 p-3 dark:border-slate-700"><label className="block">{t.question} {i+1}<textarea rows={3} className={input} value={c.pergunta} maxLength={2000} onChange={e=>mudarCampo(i,{pergunta:e.target.value})}/></label><label className="block">{t.type}<select className={input} value={c.tipo} onChange={e=>mudarCampo(i,{tipo:e.target.value as TipoCampo,opcoes:undefined})}>{TIPOS_CAMPO.filter(x=>!['ANEXO','ASSINATURA'].includes(x)).map(x=><option key={x} value={x}>{t.types[x]}</option>)}</select></label>{['ESCOLHA_UNICA','ESCOLHA_MULTIPLA'].includes(c.tipo)&&<label className="block">{t.options}<textarea className={input} rows={3} value={(c.opcoes||[]).join('\n')} onChange={e=>mudarCampo(i,{opcoes:e.target.value.split('\n')})}/></label>}<label className="flex items-center gap-2"><input type="checkbox" checked={c.obrigatorio} onChange={e=>mudarCampo(i,{obrigatorio:e.target.checked})}/>{t.required}</label><div className="flex flex-wrap gap-2">{[-1,1].map(d=><button type="button" key={d} className={btn} disabled={i+d<0||i+d>=form.campos.length} onClick={()=>{const campos=[...form.campos];[campos[i],campos[i+d]]=[campos[i+d],campos[i]];mudar({campos});}}>{d<0?m.up:m.down}</button>)}<button type="button" className={btn} onClick={()=>mudar({campos:form.campos.filter((_,j)=>i!==j)})}>{t.remove}</button></div></div>)}
    <h3 className="font-semibold">{t.scope}</h3><label className="block">{t.audience}<select className={input} value={form.aplicabilidade.publico} onChange={e=>aplic({publico:e.target.value})}><option value="TODOS">{t.all}</option><option value="MENORES">{t.minors}</option><option value="MAIORES">{t.adults}</option></select></label><div className="flex flex-wrap gap-4"><label><input type="checkbox" checked={form.aplicabilidade.matricula} onChange={e=>aplic({matricula:e.target.checked})}/> {t.enroll}</label><label><input type="checkbox" checked={form.aplicabilidade.rematricula} onChange={e=>aplic({rematricula:e.target.checked})}/> {t.reenroll}</label></div>
    <CatalogosTermos catalogo={catalogo} erro={erroCatalogo} retry={carregarCatalogo} locale={locale}/>{catalogo&&<><SelecaoTermos titulo={m.courses} itens={catalogo.cursos} selecionados={ids(cursos)} locale={locale} onChange={v=>{setCursos(v.join(', '));setSujo(true);}}/><SelecaoTermos titulo={m.campuses} itens={catalogo.polos} selecionados={ids(polos)} locale={locale} onChange={v=>{setPolos(v.join(', '));setSujo(true);}}/><label className="block">{t.period}<select className={input.replace('bg-transparent','bg-white dark:bg-slate-900')} value={form.aplicabilidade.periodoLetivo||''} onChange={e=>aplic({periodoLetivo:e.target.value||null})} aria-invalid={periodoIndisponivel} aria-describedby="periodo-termo-ajuda"><option value="">{tp.all}</option>{periodoIndisponivel&&<option disabled value={form.aplicabilidade.periodoLetivo||''}>{form.aplicabilidade.periodoLetivo} — {m.missing}</option>}{periodosDisponiveis.map(p=><option key={p} value={p}>{p}</option>)}</select><span id="periodo-termo-ajuda" className="block text-sm">{periodoIndisponivel?tp.invalid:!periodosDisponiveis.length?tp.empty:''}</span></label></>}<div className="grid gap-3 sm:grid-cols-2">{(['vigenciaInicio','vigenciaFim'] as const).map((k,i)=><label key={k}>{i?t.end:t.start}<input type="date" className={input} value={(form.aplicabilidade[k]||'').slice(0,10)} onChange={e=>aplic({[k]:e.target.value||null})}/></label>)}</div></fieldset>
    <div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={()=>setPrevia(v=>!v)}>{m.preview}</button><button type="button" className={btn} onClick={()=>setPreviaDoc(true)}>{rotulosPreviaTermo(locale)[0]}</button><button className={azul} disabled={travado||!catalogo||periodoIndisponivel||!form.nome.trim()||!form.conteudo.trim()} onClick={salvar}>{t.save}</button><button className={btn} disabled={travado||!catalogo||periodoIndisponivel||!ultima||!!ultima.publicadoEm||sujo} onClick={()=>setConfirmacao('PUBLICAR')}>{t.publish}</button><button className={btn} disabled={travado||!selecionado?.ativo||sujo} onClick={()=>setConfirmacao('DESATIVAR')}>{t.deactivate}</button><button className={btn} disabled={travado} onClick={()=>{if(sujo)setConfirmacao('DESCARTAR');else setEditando(false);}}>{t.close}</button></div>
    {previa&&<JanelaPreviaTermo titulo={m.preview} fechar={()=>setPrevia(false)}><PreviaTermos locale={locale} conteudo={form.conteudo} campos={form.campos}/></JanelaPreviaTermo>}
    {previaDoc&&<PreviaDocumentalTermo valor={form.conteudo} campos={form.campos} fechar={()=>setPreviaDoc(false)}/>}
    {confirmacao&&<div role="alertdialog" aria-label={t.confirm} className="rounded-xl border border-amber-500 p-3"><p>{t.confirm} {confirmacao==='PUBLICAR'?t.publish:confirmacao==='DESATIVAR'?t.deactivate:t.discard}</p><div className="mt-2 flex gap-2"><button className={azul} disabled={travado} onClick={()=>{if(confirmacao==='DESCARTAR'){setEditando(false);setConfirmacao(null);}else acao(confirmacao);}}>{t.yes}</button><button className={btn} disabled={travado} onClick={()=>setConfirmacao(null)}>{t.cancel}</button></div></div>}
    {!!selecionado&&<div className="space-y-2"><h3 className="font-semibold">{t.history}</h3>{selecionado.versoes.map(v=><button key={v.id} className={btn+' mr-2'} onClick={()=>setHistorico(v.id)}>{t.version} {v.numero} · {v.publicadoEm?t.published:t.draft}</button>)}{versaoHistorica&&<div className="rounded-lg border p-3"><ConteudoTermo valor={versaoHistorica.conteudo}/>{versaoHistorica.campos.map(c=><p key={c.chave}>{c.pergunta} — {t.types[c.tipo]}</p>)}</div>}</div>}
    </section>}</>}
  </div>;
}
