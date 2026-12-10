"use client";
import { useEffect, useMemo, useState } from "react";
import { moedasConfiguraveis, sugerirMoeda } from "@/lib/financeiro/preferencia-multimoeda";
const textos = {
  pt: ["Moeda financeira padrão", "Não definida", "Sugestão para o país", "Usar sugestão", "Salvar preferência", "Preferência salva.", "Não foi possível carregar ou salvar a moeda.", "Configuração preparatória. Não altera valores existentes nem habilita cobranças internacionais.", "Carregando…"],
  en: ["Default financial currency", "Not set", "Country suggestion", "Use suggestion", "Save preference", "Preference saved.", "Could not load or save currency.", "Preparatory setting. Does not change existing values or enable international payments.", "Loading…"],
  es: ["Moneda financiera predeterminada", "Sin definir", "Sugerencia para el país", "Usar sugerencia", "Guardar preferencia", "Preferencia guardada.", "No se pudo cargar o guardar la moneda.", "Configuración preparatoria. No cambia valores existentes ni habilita cobros internacionales.", "Cargando…"],
  fr: ["Devise financière par défaut", "Non définie", "Suggestion pour le pays", "Utiliser la suggestion", "Enregistrer la préférence", "Préférence enregistrée.", "Impossible de charger ou enregistrer la devise.", "Configuration préparatoire. Ne modifie pas les montants existants et n’active pas les paiements internationaux.", "Chargement…"],
  de: ["Standardwährung", "Nicht festgelegt", "Ländervorschlag", "Vorschlag verwenden", "Einstellung speichern", "Einstellung gespeichert.", "Währung konnte nicht geladen oder gespeichert werden.", "Vorbereitende Einstellung. Ändert keine bestehenden Beträge und aktiviert keine internationalen Zahlungen.", "Wird geladen…"],
};
const url = "/api/admin/configuracoes/moeda-institucional";
export default function PreferenciaMoedaInstitucional({pais,locale}:{pais?:string|null;locale:string}) {
  const t = textos[locale.split("-")[0] as keyof typeof textos] || textos.en;
  const [salva,setSalva] = useState<string|null>(null);
  const [escolha,setEscolha] = useState("");
  const [pronto,setPronto] = useState(false);
  const [ocupado,setOcupado] = useState(true);
  const [estado,setEstado] = useState<"erro"|"ok"|null>(null);
  const sugestao = sugerirMoeda(pais);
  const nomes = useMemo(()=>new Intl.DisplayNames([locale],{type:"currency"}),[locale]);
  useEffect(()=>{let vivo=true;fetch(url,{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(j=>{if(vivo){setSalva(j.moedaPadrao);setEscolha(j.moedaPadrao||"");setPronto(true);}}).catch(()=>{if(vivo)setEstado("erro");}).finally(()=>{if(vivo)setOcupado(false);});return()=>{vivo=false;};},[]);
  async function salvar() {
    setOcupado(true);setEstado(null);
    try {const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({moedaPadrao:escolha||null})});if(!r.ok)throw Error();const j=await r.json();setSalva(j.moedaPadrao);setEscolha(j.moedaPadrao||"");setEstado("ok");}
    catch {setEstado("erro");} finally {setOcupado(false);}
  }
  const cls="rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white";
  return <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
    <label htmlFor="moeda-financeira-padrao" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">{t[0]}</label>
    <select id="moeda-financeira-padrao" className={"w-full "+cls} value={escolha} disabled={!pronto||ocupado} onChange={e=>{setEscolha(e.target.value);setEstado(null);}}>
      <option value="">{ocupado&&!pronto?t[8]:t[1]}</option>
      {escolha&&!moedasConfiguraveis.includes(escolha)&&<option value={escolha}>{escolha}</option>}
      {moedasConfiguraveis.map(c=><option key={c} value={c}>{c} — {nomes.of(c)||c}</option>)}
    </select>
    {sugestao&&<div className="mt-2 flex flex-wrap items-center gap-2 text-xs"><span>{t[2]}: <strong>{sugestao} — {nomes.of(sugestao)}</strong></span><button type="button" className={cls} disabled={!pronto||ocupado||escolha===sugestao} onClick={()=>{setEscolha(sugestao);setEstado(null);}}>{t[3]}</button></div>}
    <p className="my-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{t[7]}</p>
    <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50" disabled={!pronto||ocupado||escolha===(salva||"")} onClick={salvar}>{t[4]}</button>
    {estado&&<p role="status" className={"mt-2 text-sm "+(estado==="erro"?"text-red-600 dark:text-red-400":"text-emerald-700 dark:text-emerald-400")}>{estado==="erro"?t[6]:t[5]}</p>}
  </div>;
}
