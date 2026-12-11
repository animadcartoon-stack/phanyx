"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatarDataCivilAcademica } from "@/lib/internacionalizacao/data-civil-academica";

type Nota = { id: number; valor: string; escalaMaxima: string; dataCorte: string; disciplina: string };
type Pagina = { notas: Nota[]; habilitado: boolean; proxima: number | null };

export default function HistoricoImportado() {
  const locale = useLocale();
  const t = useTranslations("StudentGradebook.importedHistory");
  const [pagina, setPagina] = useState<Pagina | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);

  const carregar = useCallback(async (antes?: number, signal?: AbortSignal) => {
    setCarregando(true);
    setErro(false);
    try {
      const r = await fetch("/api/aluno/boletim/historico-importado" + (antes ? "?antes=" + antes : ""), {
        credentials: "include", cache: "no-store", signal,
      });
      if (!r.ok) throw new Error("historico-importado");
      const p = await r.json() as Pagina;
      if (signal?.aborted) return;
      setPagina(anterior => antes && anterior ? { ...p, notas: [...anterior.notas, ...p.notas] } : p);
    } catch {
      if (!signal?.aborted) setErro(true);
    } finally {
      if (!signal?.aborted) setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const controle = new AbortController();
    void carregar(undefined, controle.signal);
    return () => controle.abort();
  }, [carregar]);

  if (!erro && !pagina?.notas.length) return null;
  const formato = new Intl.NumberFormat(locale, { maximumFractionDigits: 6 });
  const rotuloNota = (n: Nota) => t("score", {
    score: formato.format(Number(n.valor)), max: formato.format(Number(n.escalaMaxima)),
  });

  return (
    <section className="rounded-3xl border border-slate-300 bg-white p-5 text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100" aria-labelledby="historico-importado-titulo">
      <h2 id="historico-importado-titulo" className="text-xl font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{t("description")}</p>
      {erro && <p role="alert" className="mt-2 text-sm text-red-800 dark:text-red-300">{t("error")}</p>}
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {pagina?.notas.map(n => (
          <li key={n.id} className="break-words rounded-xl border border-slate-300 p-4 dark:border-slate-600">
            <p className="font-semibold">{n.disciplina}</p>
            <p className="mt-1 text-sm">{rotuloNota(n)}</p>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{t("cutoff", { date: formatarDataCivilAcademica(n.dataCorte, locale) })}</p>
          </li>
        ))}
      </ul>
      {(pagina?.proxima || (erro && !pagina)) && (
        <button type="button" onClick={() => void carregar(pagina?.proxima ?? undefined)} disabled={carregando}
          className="mt-4 rounded-xl border border-slate-400 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-slate-500 dark:text-white dark:hover:bg-slate-800">
          {carregando ? t("loading") : erro ? t("retry") : t("more")}
        </button>
      )}
    </section>
  );
}
