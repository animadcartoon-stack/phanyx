"use client";
import { htmlParaExibirTermo } from '@/lib/termos-matricula/conteudo';
import { useLocale } from 'next-intl';
export function rotulosEditorTermo(locale:string){return locale.startsWith('en')?{content:'Term content',preview:'Formatted term',note:'Formatting, tables and text only. Interactive contract blocks and images are not available yet.'}:locale.startsWith('es')?{content:'Contenido del término',preview:'Término con formato',note:'Solo formato, tablas y texto. Los bloques interactivos e imágenes aún no están disponibles.'}:locale.startsWith('fr')?{content:'Contenu de la condition',preview:'Condition mise en forme',note:'Texte, mise en forme et tableaux uniquement. Les blocs interactifs et images ne sont pas encore disponibles.'}:{content:'Conteúdo do termo',preview:'Termo formatado',note:'Formatação, tabelas e texto. Blocos interativos de contratos e imagens ainda não estão disponíveis.'};}
export function ConteudoTermo({valor}:{valor:string}){
 const t=rotulosEditorTermo(useLocale());
 const html=htmlParaExibirTermo(valor);
 const doc='<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><style>body{font-family:Arial,sans-serif;font-size:12pt;line-height:1.4;color:#111;background:white;margin:24px;overflow-wrap:anywhere}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #94a3b8;padding:5px}p{min-height:1em}</style></head><body>'+html+'</body></html>';
 return <iframe title={t.preview} sandbox="" referrerPolicy="no-referrer" srcDoc={doc} className="h-[420px] w-full rounded border bg-white"/>;
}
