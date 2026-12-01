"use client";
import { Extension } from '@tiptap/core';
import type { Editor } from '@tiptap/react';
import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import { propriedadesParagrafo, medidaParagrafo, medidaPrimeiraLinha, estiloAtributoParagrafo, type PropriedadeParagrafo } from '@/lib/termos-matricula/paragrafos';
const chaves=Object.keys(propriedadesParagrafo) as PropriedadeParagrafo[];
export function atributosParagrafoAtual(editor:Editor):Record<string,unknown>{
 const {$from}=editor.state.selection;
 for(let d=$from.depth;d>0;d--){const n=$from.node(d);if(['paragraph','heading'].includes(n.type.name))return n.attrs;}
 return {};
}
export function valorParagrafoAtual(valor:unknown,unidade:'cm'|'pt'):string{
 if(typeof valor!=='string')return '';
 const m=valor.match(/^(-?\d+(?:\.\d+)?)(pt|px|cm)$/);if(!m)return '';
 const pt=Number(m[1])*(m[2]==='px'?0.75:m[2]==='cm'?72/2.54:1);
 return String(Math.round(pt*(unidade==='cm'?2.54/72:1)*1000)/1000);
}
export type SelecaoParagrafo = ReturnType<Editor['state']['selection']['getBookmark']>;
export function aplicarAtributosParagrafo(editor:Editor,attrs:Record<string,string>,selecao?:SelecaoParagrafo){
 return editor.chain().command(({tr,dispatch})=>{
    if(selecao)tr.setSelection(selecao.resolve(tr.doc));
    const {from,to,$from}=tr.selection;const posicoes=new Set<number>();
    if(from===to){for(let d=$from.depth;d>0;d--){if(['paragraph','heading'].includes($from.node(d).type.name)){posicoes.add($from.before(d));break;}}}
    else tr.doc.nodesBetween(from,to,(node,pos)=>{if(['paragraph','heading'].includes(node.type.name)){posicoes.add(pos);return false;}return true;});
    if(!posicoes.size)return false;
    if(dispatch){
      const selecaoOriginal=tr.selection.getBookmark();
      // Alterar atributos sem substituir a estrutura do parágrafo evita remapear o cursor.
      for(const pos of posicoes){
        const node=tr.doc.nodeAt(pos);
        if(node)for(const [k,v] of Object.entries(attrs))if(node.attrs[k]!==v)tr.setNodeAttribute(pos,k,v);
      }
      tr.setSelection(selecaoOriginal.resolve(tr.doc));
    }
    return true;
 }).run();
}
export function useParagrafoAtual(editor:Editor){
 const [snapshot,setSnapshot]=useState(()=>JSON.stringify(atributosParagrafoAtual(editor)));
 useEffect(()=>{const sync=()=>setSnapshot(JSON.stringify(atributosParagrafoAtual(editor)));sync();editor.on('transaction',sync);editor.on('selectionUpdate',sync);return()=>{editor.off('transaction',sync);editor.off('selectionUpdate',sync);};},[editor]);
 return snapshot;
}
export const ParagrafoTermoPHANYX = Extension.create({
  name:'paragrafoTermoPHANYX',
  addGlobalAttributes(){return [{types:['paragraph','heading'],attributes:Object.fromEntries(chaves.map(chave=>[chave,{
    default:null, keepOnSplit:true,
    parseHTML:(el:HTMLElement)=>el.style.getPropertyValue(propriedadesParagrafo[chave])||null,
    renderHTML:(attrs:Record<string,unknown>)=>estiloAtributoParagrafo(chave,attrs[chave]),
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
 const snapshot=useParagrafoAtual(editor);
 useEffect(()=>{const attrs=JSON.parse(snapshot) as Record<string,unknown>;setValores({});setLinha('');setErro(false);},[snapshot]);
 const atuais=JSON.parse(snapshot) as Record<string,unknown>;
 function aplicar(){
  const attrs:Record<string,string>={};
  for(const k of chaves){const v=valores[k]?.trim();if(!v)continue;const medida=k==='primeiraLinha'?medidaPrimeiraLinha(v):medidaParagrafo(v,k==='antes'||k==='depois'?'pt':'cm');if(medida===null){setErro(true);return;}attrs[k]=medida;}
  if(linha)attrs.lineHeight=linha;
  setErro(false);if(!Object.keys(attrs).length)return;
  aplicarAtributosParagrafo(editor,attrs);

 }
 const cls='w-full rounded border border-slate-300 bg-white p-1 text-slate-950 dark:border-slate-600 dark:bg-slate-950 dark:text-white';
 return <details className="w-full rounded-lg border border-slate-300 p-2 text-slate-950 dark:border-slate-600 dark:text-white"><summary className="cursor-pointer text-sm font-semibold">{t[0]}</summary><p className="my-2 text-xs">{t[8]}</p><div className="grid grid-cols-2 gap-2 md:grid-cols-3">{chaves.map((k,i)=><label key={k} className="text-xs">{t[i+1]}<input className={cls} inputMode="decimal" placeholder={valorParagrafoAtual(atuais[k],k==='antes'||k==='depois'?'pt':'cm')||'—'} value={valores[k]||''} onChange={e=>setValores(v=>({...v,[k]:e.target.value}))}/></label>)}<label className="text-xs">{t[6]}<select className={cls} value={linha} onChange={e=>setLinha(e.target.value)}><option value="">{t[10]}{typeof atuais.lineHeight==='string'?' ('+atuais.lineHeight+')':''}</option>{['1','1.15','1.5','2','2.5','3'].map(v=><option key={v} value={v}>{v}</option>)}</select></label></div>{erro&&<p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{t[9]}</p>}<button type="button" className="mt-2 rounded bg-blue-700 px-3 py-2 text-xs font-semibold text-white" onClick={aplicar}>{t[7]}</button></details>;
}
