'use client';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { simularRenegociacao } from '@/lib/financeiro/renegociacao-previa';
import { textosRenegociacao } from '@/lib/financeiro/renegociacao-textos';
import { textosProposta } from '@/lib/financeiro/renegociacao-proposta-textos';
import HistoricoRenegociacao from '@/components/admin/HistoricoRenegociacao';
type Debito = {id:number;versao:string;descricao:string|null;vencimento:string|null;moeda:string|null;saldo:string|null;motivo:string|null};
type Resultado = {aluno:{id:number;nome:string};debitos:Debito[]};
export default function RenegociacaoPage(){
  const locale=useLocale(); const t=textosRenegociacao(locale); const tp=textosProposta(locale);
  const [justificativa,setJustificativa]=useState(''); const [salvando,setSalvando]=useState(false);
  const [registro,setRegistro]=useState<{id:string;alunoId:number}|null>(null); const [erroRegistro,setErroRegistro]=useState('');
  const [id,setId]=useState(''); const [consulta,setConsulta]=useState(''); const [revisao,setRevisao]=useState(0);
  const [dados,setDados]=useState<Resultado|null>(null); const [erro,setErro]=useState(false); const [loading,setLoading]=useState(false);
  const [selecionados,setSelecionados]=useState<number[]>([]); const [desconto,setDesconto]=useState('0'); const [entrada,setEntrada]=useState('0'); const [n,setN]=useState('3'); const [data,setData]=useState('');
  useEffect(()=>{ const v=new URLSearchParams(window.location.search).get('alunoId')||''; setId(v); setConsulta(v); },[]);
  useEffect(()=>{ if(!consulta)return; const controller=new AbortController(); setLoading(true); setDados(null); setSelecionados([]); setErro(false);
    fetch('/api/admin/financeiro/renegociacao/previa?alunoId='+encodeURIComponent(consulta),{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{if(!controller.signal.aborted)setDados(d);}).catch(()=>{if(!controller.signal.aborted)setErro(true);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);}); return ()=>controller.abort();
  },[consulta,revisao]);
  const escolhidos=(dados?.debitos||[]).filter(d=>selecionados.includes(d.id)&&d.saldo!==null&&!d.motivo).map(d=>({id:d.id,moeda:d.moeda,saldo:d.saldo!}));
  let proposta:ReturnType<typeof simularRenegociacao>|null=null;
  try { proposta=simularRenegociacao(escolhidos,desconto.replace(',','.'),entrada.replace(',','.'),Number(n),data); } catch {}
  async function salvarProposta(){
    if(!dados || !proposta || salvando || justificativa.trim().length<10)return;
    const alunoId=dados.aluno.id; setSalvando(true);setRegistro(null);setErroRegistro('');
    try{
      const resp=await fetch('/api/admin/financeiro/renegociacao/propostas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({alunoId,origens:dados.debitos.filter(d=>escolhidos.some(e=>e.id===d.id)).map(d=>({id:d.id,versao:d.versao,saldo:d.saldo})),desconto:desconto.replace(',','.'),entrada:entrada.replace(',','.'),quantidade:Number(n),primeira:data,justificativa})});
      const result=await resp.json();
      if(!resp.ok||result.estado!=='PROPOSTA'||typeof result.id!=='string'){setErroRegistro(typeof result.error==='string'?result.error:'ERROR');return;}
      setRegistro({id:result.id,alunoId});
    }catch{setErroRegistro('ERROR');}finally{setSalvando(false);}
  }
  const fmt=(valor:string)=>new Intl.NumberFormat(locale,{style:'currency',currency:'BRL'}).format(Number(valor));
  const campo='w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';
  const painel='rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900';
  return <main className="space-y-4 max-w-5xl text-slate-900 dark:text-slate-100">
    <a className="underline text-blue-700 dark:text-blue-300" href="/admin/financeiro/inadimplentes">{t.back}</a>
    <h1 className="text-2xl font-bold">{t.title}</h1><p>{tp.notice}</p>
    <form className={painel+' flex flex-wrap gap-3 items-end'} onSubmit={e=>{e.preventDefault();setConsulta(id);setRevisao(v=>v+1);}}>
      <label className="flex-1 min-w-40">{t.student}<input type="number" min="1" step="1" required value={id} onChange={e=>setId(e.target.value)} className={campo}/></label>
      <button className="rounded-lg bg-blue-700 text-white px-4 py-2" type="submit">{t.search}</button>
    </form>
    {loading&&<p role="status">{t.loading}</p>}{erro&&<p role="alert">{t.error}</p>}
    {dados&&<section className={painel+' space-y-3'}><h2 className="font-semibold">{dados.aluno.nome} — #{dados.aluno.id}</h2>
      {!dados.debitos.length&&<p>{t.empty}</p>}
      {dados.debitos.map(d=><label key={d.id} className="flex flex-wrap items-start gap-3 border-b border-slate-200 dark:border-slate-700 py-2">
        <input type="checkbox" disabled={!!d.motivo||d.saldo===null} checked={selecionados.includes(d.id)} onChange={e=>setSelecionados(old=>e.target.checked?[...old,d.id]:old.filter(i=>i!==d.id))}/>
        <span className="flex-1">#{d.id} {d.descricao||''}<span className="block text-sm">{d.vencimento?.slice(0,10)||'—'} · {d.moeda||t.UNKNOWN} · {d.motivo?(t[d.motivo as keyof typeof t]||t.RESTRICTED):d.saldo!==null?fmt(d.saldo):'—'}</span></span>
      </label>)}
    </section>}
    {escolhidos.length>0&&<section className={painel+' space-y-3'}><h2 className="font-semibold">{t.conditions}</h2><div className="grid gap-3 sm:grid-cols-2">
      <label>{t.discount}<input className={campo} inputMode="decimal" value={desconto} onChange={e=>setDesconto(e.target.value)}/></label>
      <label>{t.deposit}<input className={campo} inputMode="decimal" value={entrada} onChange={e=>setEntrada(e.target.value)}/></label>
      <label>{t.count}<input className={campo} type="number" min="1" max="60" step="1" value={n} onChange={e=>setN(e.target.value)}/></label>
      <label>{t.first}<input className={campo} type="date" value={data} onChange={e=>setData(e.target.value)}/></label>
    </div>{!proposta?<p>{t.invalid}</p>:<div className="space-y-2"><p>{t.total}: <strong>{fmt(proposta.total)}</strong> · {t.net}: <strong>{fmt(proposta.liquido)}</strong> · {t.remaining}: <strong>{fmt(proposta.restante)}</strong></p><p>{t.deposit}: {fmt(proposta.entrada)}</p>{proposta.parcelas.map(p=><div className="flex justify-between border-t border-slate-200 dark:border-slate-700 py-1" key={p.numero}><span>#{p.numero} · {p.vencimento}</span><strong>{fmt(p.valor)}</strong></div>)}</div>}</section>}
    {proposta&&dados&&<section className={painel+' space-y-3'}>
      <h2 className="font-semibold">{tp.title}</h2><p>{tp.notice}</p>
      <label className="block">{tp.reason}<textarea className={campo} value={justificativa} onChange={e=>setJustificativa(e.target.value)} maxLength={2000} rows={3}/></label>
      <button type="button" className="rounded-lg bg-blue-700 text-white px-4 py-2 disabled:opacity-50" disabled={salvando||justificativa.trim().length<10} onClick={salvarProposta}>{salvando?tp.saving:tp.save}</button>
    </section>}
    {registro&&<p role="status" className={painel}>{tp.saved} #{registro.id} · {t.student}: {registro.alunoId}</p>}
    {erroRegistro&&<p role="alert" className={painel}>{tp.errors[erroRegistro]||tp.errors.ERROR}</p>}
    {dados&&<HistoricoRenegociacao key={dados.aluno.id} alunoId={dados.aluno.id} revisao={registro?.alunoId===dados.aluno.id?registro.id:''}/>}
  </main>;
}
