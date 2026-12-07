"use client";
import {useEffect,useState} from 'react';
import ImportarCatalogo from './ImportarCatalogo';
import RevisaoCatalogo from './RevisaoCatalogo';
import type {InstituicaoCatalogo} from '@/lib/financeiro/catalogo-bancario';
type Banco=InstituicaoCatalogo & {ativa:boolean};
const vazio={id:'',nome:'',pais:'',codigo:'',aliases:'',ativa:true};
export default function CatalogoBancarioMaster(){
 const [bancos,setBancos]=useState<Banco[]>([]),[form,setForm]=useState(vazio),[busca,setBusca]=useState(''),[erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false);
 async function carregar(){const r=await fetch('/api/master/catalogo-bancario',{cache:'no-store',credentials:'include'}); if(!r.ok) throw Error('Não foi possível carregar o catálogo.');setBancos((await r.json()).bancos);}
 useEffect(()=>{carregar().catch(e=>setErro(e.message));},[]);
 const campo='w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700';
 return <main className="mx-auto max-w-5xl space-y-4 p-6"><h1 className="text-2xl font-bold">Catálogo mundial de bancos</h1><p>Identificadores são sugestões. Confirme os dados com a instituição financeira.</p>{erro&&<p role="alert" className="text-red-600">{erro}</p>}
 <form className="grid gap-3 rounded-xl border p-4 md:grid-cols-2" onSubmit={async e=>{e.preventDefault();setOcupado(true);setErro('');try{const r=await fetch('/api/master/catalogo-bancario',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});if(!r.ok)throw Error((await r.json()).error||'Erro ao salvar');await carregar();setForm(vazio);}catch(e){setErro(e instanceof Error?e.message:'Erro ao salvar');}finally{setOcupado(false);}}}>
 <h2 className="font-bold md:col-span-2">{form.id?'Editar banco':'Novo banco'}</h2>
 {(['nome','pais','codigo','aliases'] as const).map(k=><label key={k}>{({nome:'Nome',pais:'País (ISO de 2 letras ou MULTI)',codigo:'Código local',aliases:'Siglas e nomes alternativos (vírgula)'})[k]}<input className={campo} required={k==='nome'||k==='pais'} value={form[k]} onChange={e=>setForm(a=>({...a,[k]:k==='pais'?e.target.value.toUpperCase():e.target.value}))}/></label>)}
 <label><input type="checkbox" checked={form.ativa} onChange={e=>setForm(a=>({...a,ativa:e.target.checked}))}/> Ativo no catálogo</label><div className="flex gap-2"><button disabled={ocupado} className="rounded-lg bg-blue-600 px-4 py-2 text-white">Salvar</button><button type="button" onClick={()=>setForm(vazio)}>Cancelar</button></div></form>
 <ImportarCatalogo aoImportar={carregar}/>
 <RevisaoCatalogo aoAlterar={carregar}/>
 <input className={campo} placeholder="Pesquisar banco, país ou código" value={busca} onChange={e=>setBusca(e.target.value)}/><div className="divide-y rounded-xl border">{bancos.filter(b=>[b.nome,b.pais,...b.aliases,...b.codigos.map(c=>c.valor)].join(' ').toLowerCase().includes(busca.toLowerCase())).map(b=><div key={b.id} className="flex items-center justify-between gap-3 p-3"><span>{b.pais} · {b.nome} · {b.codigos.map(c=>c.valor).join(', ')} {!b.ativa&&'(Inativo)'}</span><button className="text-blue-600" onClick={()=>setForm({id:b.id,nome:b.nome,pais:b.pais,codigo:b.codigos[0]?.valor||'',aliases:b.aliases.join(', '),ativa:b.ativa})}>Editar</button></div>)}</div></main>;
}
