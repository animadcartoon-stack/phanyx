'use client';
import {useEffect,useState} from 'react';
import {useLocale} from 'next-intl';
import {textosHistorico} from '@/lib/financeiro/renegociacao-historico-textos';
import {textosAcordosAluno} from '@/lib/financeiro/renegociacao-aluno-textos';
type Parcela={numero:number;papel:string;valor:string;vencimento:string;pago:string|null;saldo:string|null;status:string};
type Acordo={id:string;estado:string;moeda:string;efetivadoEm:string|null;conferencia:boolean;financeiro:{total:string;desconto:string;entrada:string;liquido:string;pago:string|null;saldo:string|null;atrasadas:number|null;parcelas:Parcela[]}|null};
type Resultado={pagina:number;mais:boolean;acordos:Acordo[]};
function ConsultaAcordos(){
  const locale=useLocale(),t={...textosHistorico(locale),...textosAcordosAluno(locale)};
  const [pagina,setPagina]=useState(1),[dados,setDados]=useState<Resultado|null>(null),[erro,setErro]=useState(false),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0);
  useEffect(()=>{const c=new AbortController();setDados(null);setErro(false);setLoading(true);
    fetch(`/api/aluno/renegociacao?pagina=${pagina}`,{cache:'no-store',signal:c.signal}).then(async r=>{if(!r.ok)throw Error();const d=await r.json() as Resultado;if(d.pagina!==pagina||!Array.isArray(d.acordos))throw Error();return d;}).then(d=>{if(!c.signal.aborted)setDados(d);}).catch(()=>{if(!c.signal.aborted)setErro(true);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return()=>c.abort();
  },[pagina,refresh]);
  const fmt=(v:string|null)=>v===null?'—':new Intl.NumberFormat(locale,{style:'currency',currency:'BRL'}).format(Number(v));
  const botao='rounded-lg border border-slate-400 dark:border-slate-500 px-3 py-2 disabled:opacity-50';
  return <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900 text-slate-900 dark:text-slate-100 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{t.title}</h2><button type="button" className={botao} onClick={()=>setRefresh(x=>x+1)} disabled={loading}>{t.refresh}</button></div>
    <p className="text-sm">{t.notice}</p>
    {loading&&<p role="status">{t.loading}</p>}{erro&&<p role="alert">{t.error}</p>}
    {dados&&dados.acordos.length===0&&<p>{t.empty}</p>}
    {dados?.acordos.map(a=><details key={a.id} className="rounded-lg border border-slate-300 dark:border-slate-600 p-3"><summary className="cursor-pointer break-words font-medium">{t.states[a.estado as keyof typeof t.states]||t.review} · {a.efetivadoEm?new Date(a.efetivadoEm).toLocaleDateString(locale):'—'}</summary><div className="space-y-2 pt-3">
      {a.conferencia||!a.financeiro?<p role="status" className="font-medium text-amber-800 dark:text-amber-300">{t.review}</p>:<><p>{t.total}: {fmt(a.financeiro.total)} · {t.discount}: {fmt(a.financeiro.desconto)} · {t.deposit}: {fmt(a.financeiro.entrada)} · {t.net}: {fmt(a.financeiro.liquido)}</p>
      {a.estado==='EFETIVADO'&&<p>{t.paid}: {fmt(a.financeiro.pago)} · {t.balance}: {fmt(a.financeiro.saldo)} · {t.overdue}: {a.financeiro.atrasadas}</p>}
      <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{[t.installment,t.due,t.amount,t.paid,t.balance,t.status].map((h,i)=><th className="p-2" key={i}>{h}</th>)}</tr></thead><tbody>{a.financeiro.parcelas.map(p=><tr key={`${p.papel}-${p.numero}`} className="border-t border-slate-200 dark:border-slate-700"><td className="p-2">{p.papel==='ENTRADA'?t.deposit:p.numero}</td><td className="p-2">{p.vencimento}</td><td className="p-2">{fmt(p.valor)}</td><td className="p-2">{fmt(p.pago)}</td><td className="p-2">{fmt(p.saldo)}</td><td className="p-2">{t.states[p.status as keyof typeof t.states]||t.review}</td></tr>)}</tbody></table></div></>}
    </div></details>)}
    <div className="flex gap-2"><button type="button" className={botao} disabled={loading||pagina<=1} onClick={()=>setPagina(x=>x-1)}>{t.previous}</button><span className="self-center">{pagina}</span><button type="button" className={botao} disabled={loading||!dados?.mais} onClick={()=>setPagina(x=>x+1)}>{t.next}</button></div>
  </section>;
}

export default function AcordosFinanceirosAluno(){
  const t=textosAcordosAluno(useLocale());
  const [aberto,setAberto]=useState(false);
  return <section className="my-4 space-y-3 text-slate-900 dark:text-slate-100">
    <button type="button" aria-expanded={aberto} onClick={()=>setAberto(v=>!v)} className="rounded-xl border border-blue-700 bg-white px-4 py-2 font-semibold text-blue-800 dark:border-blue-300 dark:bg-slate-900 dark:text-blue-200">{aberto?t.close:t.open}</button>
    {aberto&&<ConsultaAcordos/>}
  </section>;
}
