"use client";
import type { Editor } from '@tiptap/react';
import { useEffect, useRef, type PointerEvent, type KeyboardEvent } from "react";
import { useLocale } from 'next-intl';
import { aplicarAtributosParagrafo, atributosParagrafoAtual, useParagrafoAtual, type SelecaoParagrafo } from './ParagrafoTermoPHANYX';
import { ajustarMarcador, posicoesRegua, type MarcadorRegua } from '@/lib/termos-matricula/regua';
const textos={ 'pt-BR':['Régua horizontal (cm)','Primeira linha','Recuo esquerdo','Recuo direito'], 'pt-PT':['Régua horizontal (cm)','Primeira linha','Avanço esquerdo','Avanço direito'], 'en-US':['Horizontal ruler (cm)','First line','Left indent','Right indent'], 'es-ES':['Regla horizontal (cm)','Primera línea','Sangría izquierda','Sangría derecha'], 'fr-FR':['Règle horizontale (cm)','Première ligne','Retrait gauche','Retrait droit']} as const;
const largura=17.4;
const editoresEmArraste = new WeakSet<Editor>();
export const estaArrastandoRegua = (editor:Editor) => editoresEmArraste.has(editor);
const grupos:Record<string,string>={'pt-BR':'Parágrafo inteiro','pt-PT':'Parágrafo inteiro','en-US':'Whole paragraph','es-ES':'Párrafo completo','fr-FR':'Paragraphe entier'};
export default function ReguaTermoPHANYX({editor}:{editor:Editor}){
 const locale=useLocale();const t=textos[locale as keyof typeof textos]||textos['pt-BR'];
 const attrs=JSON.parse(useParagrafoAtual(editor)) as Record<string,unknown>;
 const posicoes=posicoesRegua(attrs,largura);
 const escala=useRef<HTMLDivElement>(null);
 const arrasto=useRef<{k:MarcadorRegua;inicio:number;posicao:number;attrs:Record<string,unknown>;selecao:SelecaoParagrafo;pointerId:number}|null>(null);
 // O parágrafo e os valores de referência são fixados no início do gesto.
 // Mapear a seleção caso uma transação externa altere o documento.
 useEffect(()=>{
  const mapear=({transaction}:{transaction:import('@tiptap/pm/state').Transaction})=>{
   if(arrasto.current)arrasto.current.selecao=arrasto.current.selecao.map(transaction.mapping);
  };
  editor.on('transaction',mapear);
  return ()=>{
   editor.off('transaction',mapear);
   if(arrasto.current&&!editor.isDestroyed){
    arrasto.current=null;
    editoresEmArraste.delete(editor);
    editor.view.dispatch(editor.state.tr.setMeta('phanyxReguaFinalizada',true));
   }
  };
 },[editor]);
 const controles:{k:MarcadorRegua;rotulo:string;top:number;forma:string}[]=[
  {k:'primeiraLinha',rotulo:t[1],top:14,forma:'polygon(0 0,100% 0,50% 100%)'},
  {k:'recuoEsquerdo',rotulo:t[2],top:32,forma:'polygon(50% 0,100% 100%,0 100%)'},
  {k:'paragrafo',rotulo:grupos[locale]||grupos['pt-BR'],top:48,forma:'none'},
  {k:'recuoDireito',rotulo:t[3],top:32,forma:'polygon(50% 0,100% 100%,0 100%)'},
 ];
 function aplicar(k:MarcadorRegua,posicao:number){
  if(editor.isDestroyed||!editor.isEditable)return;
  const a=arrasto.current;
  aplicarAtributosParagrafo(editor,ajustarMarcador(a?.attrs||atributosParagrafoAtual(editor),k,Math.round(posicao*20)/20,largura),a?.selecao);
 }
 function iniciar(e:PointerEvent<HTMLButtonElement>,k:MarcadorRegua){
  if(e.button!==0||!editor.isEditable||arrasto.current)return;
  e.preventDefault();
  const attrsAtuais=atributosParagrafoAtual(editor);
  if(!Object.keys(attrsAtuais).length)return;
  arrasto.current={k,inicio:e.clientX,posicao:posicoesRegua(attrsAtuais,largura)[k],attrs:attrsAtuais,selecao:editor.state.selection.getBookmark(),pointerId:e.pointerId};
  editoresEmArraste.add(editor);
  e.currentTarget.setPointerCapture(e.pointerId);
 }
 function mover(e:PointerEvent<HTMLButtonElement>){
  const a=arrasto.current;const rect=escala.current?.getBoundingClientRect();
  if(a&&a.pointerId===e.pointerId&&rect?.width)aplicar(a.k,a.posicao+(e.clientX-a.inicio)*largura/rect.width);
 }
 function terminar(e:PointerEvent<HTMLButtonElement>){
  if(arrasto.current?.pointerId!==e.pointerId)return;
  arrasto.current=null;
  if(editor.isDestroyed)return;
  editoresEmArraste.delete(editor);
  editor.view.dispatch(editor.state.tr.setMeta('phanyxReguaFinalizada',true));
  editor.commands.focus(undefined,{scrollIntoView:false});
 }
 function teclado(e:KeyboardEvent<HTMLButtonElement>,k:MarcadorRegua){
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  aplicar(k,e.key==='Home'?0:e.key==='End'?largura:posicoes[k]+(e.key==='ArrowLeft'?-0.05:0.05));
 }
 return <div className="phanyx-regua-termo relative z-10 border border-slate-300 bg-white py-2 text-slate-950 dark:border-slate-600 dark:bg-slate-900 dark:text-white" aria-label={t[0]}>
  <div className="px-3 text-xs font-semibold">{t[0]} · {t[1]} {posicoes.primeiraLinha.toFixed(2)} · {t[2]} {posicoes.recuoEsquerdo.toFixed(2)} · {t[3]} {(largura-posicoes.recuoDireito).toFixed(2)}</div>
  <div ref={escala} className="relative mt-2 h-[57px] select-none" style={{marginInline:'18mm'}}>
   <div className="absolute inset-x-0 top-0 h-8 border-b border-slate-400" aria-hidden="true">{Array.from({length:35},(_,i)=><span key={i} className="absolute bottom-0 border-l border-slate-400 text-[10px]" style={{left:(i*0.5/largura*100)+'%',height:i%2===0?22:8}}>{i%2===0?i/2:''}</span>)}</div>
   {controles.map(c=><button key={c.k} type="button" role="slider" aria-label={c.rotulo} aria-valuemin={0} aria-valuemax={largura} aria-valuenow={Number(posicoes[c.k].toFixed(2))} title={c.rotulo} disabled={!editor.isEditable} className="absolute z-10 flex items-center justify-center cursor-ew-resize touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{left:(posicoes[c.k]/largura*100)+'%',top:c.top,width:18,height:c.k==='paragrafo'?9:13,transform:'translateX(-50%)',padding:0,border:0,background:'transparent'}} onPointerDown={e=>iniciar(e,c.k)} onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar} onLostPointerCapture={terminar} onKeyDown={e=>teclado(e,c.k)}><span aria-hidden="true" style={{display:'block',width:16,height:'100%',background:c.k==='paragrafo'?'#64748b':c.k==='recuoEsquerdo'?'#0891b2':'#2563eb',clipPath:c.forma}}/></button>)}
  </div>
 </div>;
}
