"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

type Turma = { id: number; nome: string; codigo: string | null };
type Registro = {
  id: string;
  tipo: "PROVA" | "ATIVIDADE";
  aluno: string;
  titulo: string;
  nota: number | null;
  notaMaxima: number;
  liberada: boolean;
};

export default function AdminNotasPage() {
  const t = useTranslations("AdminGradeReview");
  const locale = useLocale();
  const numero = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }), [locale]);
  const [turmas, setTurmas] = useState<Turma[]>([]);
  const [turmaId, setTurmaId] = useState("");
  const [registros, setRegistros] = useState<Registro[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<"forbidden" | "error" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setCarregando(true);
    setErro(null);
    setRegistros([]);
    const url = turmaId ? "/api/nota?turmaId=" + encodeURIComponent(turmaId) : "/api/nota";
    async function carregar() {
      try {
        const res = await fetch(url, { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!res.ok) {
          setErro(res.status === 401 || res.status === 403 ? "forbidden" : "error");
          return;
        }
        const dados = await res.json();
        if (controller.signal.aborted) return;
        if (turmaId && Array.isArray(dados.registros)) setRegistros(dados.registros);
        else if (!turmaId && Array.isArray(dados.turmas)) setTurmas(dados.turmas);
        else setErro("error");
      } catch {
        if (!controller.signal.aborted) setErro("error");
      } finally {
        if (!controller.signal.aborted) setCarregando(false);
      }
    }
    void carregar();
    return () => controller.abort();
  }, [turmaId]);

  return (
    <section className="space-y-5 p-4 text-slate-950 dark:text-slate-100 sm:p-6">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{t("description")}</p>
      </header>
      <label className="block max-w-md text-sm font-semibold">
        {t("classLabel")}
        <select value={turmaId} onChange={(e) => setTurmaId(e.target.value)}
          className="mt-2 w-full rounded-xl border border-slate-400 bg-white p-3 text-slate-950 dark:border-slate-500 dark:bg-slate-900 dark:text-white">
          <option value="">{t("selectClass")}</option>
          {turmas.map((t) => <option value={t.id} key={t.id}>{t.nome}{t.codigo ? " · " + t.codigo : ""}</option>)}
        </select>
      </label>
      <div aria-busy={carregando}>
        {carregando && <p role="status">{t("loading")}</p>}
        {erro && <p role="alert">{t(erro)}</p>}
        {!carregando && !erro && turmaId && !registros.length && <p role="status">{t("empty")}</p>}
        {!carregando && !erro && registros.length > 0 && (
          <ul className="space-y-2">
            {registros.map((item) => (
              <li key={item.id} className="rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="font-bold">{item.aluno}</p>
                <p className="break-words">{t(item.tipo === "PROVA" ? "exam" : "activity")} · {item.titulo}</p>
                <p className="mt-1 text-sm">
                  {item.nota == null ? t("ungraded") : t("score", {
                    score: numero.format(item.nota), max: numero.format(item.notaMaxima),
                  })}
                  {" · "}{t(item.liberada ? "released" : "held")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
