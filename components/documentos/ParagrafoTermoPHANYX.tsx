"use client";
import { Extension } from '@tiptap/core';
import type { Editor } from '@tiptap/react';
import { useState } from 'react';
import { useLocale } from 'next-intl';
import { propriedadesParagrafo, medidaParagrafo, type PropriedadeParagrafo } from '@/lib/termos-matricula/paragrafos';
const chaves=Object.keys(propriedadesParagrafo) as PropriedadeParagrafo[];
export const ParagrafoTermoPHANYX = Extension.create({
  name:'paragrafoTermoPHANYX',
  addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:Object.fromEntries(chaves.map(chave=>[chave,{
    default:null, keepOnSplit:true,
    parseHTML:(el:HTMLElement)=>el.style.getPropertyValue(propriedadesParagrafo[chave])||null,
    renderHTML:(attrs:Record<string,unknown>)=>typeof attrs[chave]==='string'&&/^\d+(?:\.\d+)?(?:pt|px|em|rem|%)$/.test(attrs[chave])?{style:propriedadesParagrafo[chave]+': '+attrs[chave]}:{},
  }]))}];}
});
const textos={
 'pt-BR':['Parágrafo','Recuo esquerdo (cm)','Recuo direito (cm)','Primeira linha (cm)','Antes (pt)','Depois (pt)','Entre linhas','Aplicar','Deixe vazio para manter a formatação atual.','Valor inválido: recuo de 0 a 5 cm; espaçamento de 0 a 72 pt.','Sem alteração'],
 'pt-PT':['Parágrafo','Avanço esquerdo (cm)','Avanço direito (cm)','Primeira linha (cm)','Antes (pt)','Depois (pt)','Entre linhas','Aplicar','Deixe vazio para manter a formatação atual.','Valor inválido: avanço de 0 a 5 cm; espaçamento de 0 a 72 pt.','Sem alteração'],
 'en-US':['Paragraph','Left indent (cm)','Right indent (cm)','First line (cm)','Before (pt)','After (pt)','Line spacing','Apply','Leave blank to keep the current formatting.','Invalid value: indent 0–5 cm; spacing 0–72 pt.','Unchanged'],
 'es-ES':['Párrafo','Sangría izquierda (cm)','Sangría derecha (cm)','Primera línea (cm)','Antes (pt)','Después (pt)','Interlineado','Aplicar','Deje vacío para conservar el formato actual.','Valor no válido: sangría 0–5 cm; espaciado 0–72 pt.','Sin cambios'],
 'fr-FR':['Paragraphe','Retrait gauche (cm)','Retrait droit (cm)','Première ligne (cm)','Avant (pt)','Après (pt)','Interligne','Appliquer','Laissez vide pour conserver la mise en forme.','Valeur invalide : retrait 0–5 cm ; espacement 0–72 pt.','Sans changement']
} as const;
export function FerramentaParagrafoTermo({editor}:{editor:Editor}){
 const locale=useLocale();const t=textos[locale as keyof typeof textos]||textos['pt-BR'];
 const [valores,setValores]=useState<Partial<Record<PropriedadeParagrafo,string>>>({});
 const [linha,setLinha]=useState('');const [erro,setErro]=useState(false);
 function aplicar(){
  const attrs:Record<string,string>={};
  for(const k of chaves){const v=valores[k]?.trim();if(!v)continue;const medida=medidaParagrafo(v,k==='antes'||k==='depois'?'pt':'cm');if(medida===null){setErro(true);return;}attrs[k]=medida;}
  if(linha)attrs.lineHeight=linha;
  setErro(false);if(!Object.keys(attrs).length)return;
  editor.chain().focus(undefined,{scrollIntoView:false}).command(({tr,dispatch})=>{
    const {from,to,$from}=tr.selection;const posicoes=new Set<number>();
    if(from===to){for(let d=$from.depth;d>0;d--){if(['paragraph','heading'].includes($from.node(d).type.name)){posicoes.add($from.before(d));break;}}}
    else tr.doc.nodesBetween(from,to,(node,pos)=>{if(['paragraph','heading'].includes(node.type.name)){posicoes.add(pos);return false;}return true;});
    if(!posicoes.size)return false;
    if(dispatch)for(const pos of posicoes){const node=tr.doc.nodeAt(pos);if(node)tr.setNodeMarkup(pos,undefined,{...node.attrs,...attrs});}
    return true;
  }).run();
 }
 const cls='w-full rounded border border-slate-300 bg-white p-1 text-slate-950 dark:border-slate-600 dark:bg-slate-950 dark:text-white';
 return <details className="w-full rounded-lg border border-slate-300 p-2 text-slate-950 dark:border-slate-600 dark:text-white"><summary className="cursor-pointer text-sm font-semibold">{t[0]}</summary><p className="my-2 text-xs">{t[8]}</p><div className="grid grid-cols-2 gap-2 md:grid-cols-3">{chaves.map((k,i)=><label key={k} className="text-xs">{t[i+1]}<input className={cls} inputMode="decimal" value={valores[k]||''} onChange={e=>setValores(v=>({...v,[k]:e.target.value}))}/></label>)}<label className="text-xs">{t[6]}<select className={cls} value={linha} onChange={e=>setLinha(e.target.value)}><option value="">{t[10]}</option>{['1','1.15','1.5','2','2.5','3'].map(v=><option key={v} value={v}>{v}</option>)}</select></label></div>{erro&&<p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{t[9]}</p>}<button type="button" className="mt-2 rounded bg-blue-700 px-3 py-2 text-xs font-semibold text-white" onClick={aplicar}>{t[7]}</button></details>;
}
