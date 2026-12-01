"use client";
import type { Editor } from '@tiptap/react';
import { useLocale } from 'next-intl';
import { aplicarAtributosParagrafo, useParagrafoAtual, valorParagrafoAtual } from './ParagrafoTermoPHANYX';
import { medidaParagrafo } from '@/lib/termos-matricula/paragrafos';
const textos={ 'pt-BR':['Régua horizontal (cm)','Primeira linha','Recuo esquerdo','Recuo direito'], 'pt-PT':['Régua horizontal (cm)','Primeira linha','Avanço esquerdo','Avanço direito'], 'en-US':['Horizontal ruler (cm)','First line','Left indent','Right indent'], 'es-ES':['Regla horizontal (cm)','Primera línea','Sangría izquierda','Sangría derecha'], 'fr-FR':['Règle horizontale (cm)','Première ligne','Retrait gauche','Retrait droit']} as const;
const largura=17.4;
export default function ReguaTermoPHANYX({editor}:{editor:Editor}){
 const locale=useLocale();const t=textos[locale as keyof typeof textos]||textos['pt-BR'];
 const attrs=JSON.parse(useParagrafoAtual(editor)) as Record<string,unknown>;
 const ler=(k:string)=>Math.min(5,Math.max(0,Number(valorParagrafoAtual(attrs[k],'cm'))||0));
 const esquerda=ler('recuoEsquerdo');
 const controles=[{k:'primeiraLinha',v:ler('primeiraLinha'),inicio:esquerda,dir:false},{k:'recuoEsquerdo',v:esquerda,inicio:0,dir:false},{k:'recuoDireito',v:ler('recuoDireito'),inicio:largura-5,dir:true}];
 return <div className="phanyx-regua-termo sticky top-0 z-10 border border-slate-300 bg-white px-0 py-2 text-slate-950 dark:border-slate-600 dark:bg-slate-900 dark:text-white" aria-label={t[0]}>
 <div className="px-3 text-xs font-semibold">{t[0]} · {t[1]} {controles[0].v.toFixed(2)} · {t[2]} {esquerda.toFixed(2)} · {t[3]} {controles[2].v.toFixed(2)}</div>
 <div style={{marginInline:'18mm'}}>
 <div className="relative mt-2 h-7 border-b border-slate-400" aria-hidden="true">{Array.from({length:175},(_,i)=>i).filter(i=>i%5===0).map(i=><span key={i} className="absolute bottom-0 border-l border-slate-400 text-[10px]" style={{left:(i/174*100)+'%',height:i%10===0?22:8}}>{i%10===0?i/10:''}</span>)}</div>
 {controles.map((c,i)=><div key={c.k} className="relative h-5"><input type="range" min={0} max={5} step={0.05} value={c.v} title={t[i+1]} aria-label={t[i+1]} dir={c.dir?'rtl':'ltr'} className="absolute top-0 h-5 cursor-ew-resize accent-blue-600" style={{left:(c.inicio/largura*100)+'%',width:(5/largura*100)+'%',margin:0}} onChange={e=>{const v=medidaParagrafo(e.target.value,'cm');if(v!==null)aplicarAtributosParagrafo(editor,{[c.k]:v});}}/></div>)}
 </div></div>;
}
