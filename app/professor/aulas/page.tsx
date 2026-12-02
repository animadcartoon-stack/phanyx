"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

type Opcao = { id: number; nome: string };
type OpcaoTurmaDisciplina = { turma: Opcao; disciplina: Opcao | null };
type OpcoesAulas = {
  comAulas: OpcaoTurmaDisciplina[];
  ofertas: OpcaoTurmaDisciplina[];
};

type AulaProfessor = {
  id: number;
  titulo?: string;

  ordem?: number | null;


  createdAt?: string | null;
  nome?: string;
  disciplina?: {
    nome?: string;
  };
  turma?: {
    nome?: string;
  };
  substituicaoAtiva?: {
    id: number;
    professorTitular?: {
      id: number;
      nome: string;
    } | null;
    dataInicio?: string | null;
    dataFim?: string | null;
  } | null;
};

function formatarData(
  data: string | null | undefined,
  locale: string,
  semPrevisao: string
) {
  if (!data) return semPrevisao;

  return new Date(data).toLocaleDateString(locale, {
    timeZone: "UTC",
  });
}

type OrdenacaoAulas =
  | "ordemAsc"
  | "ordemDesc"
  | "alfabeticaAsc"
  | "alfabeticaDesc"
  | "postagemRecente"
  | "postagemAntiga";

type VisualizacaoAulas = "cards" | "lista";

export default function ProfessorAulasPage() {
  const t = useTranslations("ProfessorLessons");

  return (
    <Suspense fallback={<p role="status" className="p-5">{t("loading")}</p>}>
      <ListaAulasProfessor />
    </Suspense>
  );
}

function ListaAulasProfessor() {
  const t = useTranslations("ProfessorLessons");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [opcoes, setOpcoes] = useState<OpcoesAulas | null>(null);
  const [erroOpcoes, setErroOpcoes] = useState("");
  const [resultado, setResultado] = useState<{
    filtro: string;
    aulas: AulaProfessor[];
    erro?: string;
  }>();

  const [ordenacao, setOrdenacao] =

    useState<OrdenacaoAulas>("ordemAsc");
  const [visualizacao, setVisualizacao] =
    useState<VisualizacaoAulas>("cards");

  useEffect(() => {
    const controller = new AbortController();

    async function carregarOpcoes() {
      try {
        const res = await fetch("/api/professor/aulas?opcoes=1", {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const dados: OpcoesAulas = await res.json();
        if (!controller.signal.aborted) {
          setOpcoes(dados);
          setErroOpcoes("");
        }
      } catch {
        if (!controller.signal.aborted) setErroOpcoes(t("errorLoad"));
      }
    }

    void carregarOpcoes();
    return () => controller.abort();
  }, [t]);

  const ordenarOpcoes = (itens: Opcao[]) =>
    Array.from(new Map(itens.map((item) => [item.id, item])).values())
      .sort((a, b) => a.nome.localeCompare(b.nome, locale, { numeric: true }));

  const pares = opcoes ? [...opcoes.ofertas, ...opcoes.comAulas] : [];
  const disciplinas = ordenarOpcoes(pares.flatMap(({ disciplina }) => disciplina ? [disciplina] : []));
  const disciplinaParam = searchParams.get("disciplinaId");
  const disciplinaId = disciplinas.find(({ id }) => String(id) === disciplinaParam)?.id;
  const turmas = ordenarOpcoes(pares.filter(({ disciplina }) => disciplina?.id === disciplinaId)
    .map(({ turma }) => turma));
  const turmaParam = searchParams.get("turmaId");
  const turmaId = turmas.find(({ id }) => String(id) === turmaParam)?.id;
  const turmasParaCriar = ordenarOpcoes((opcoes?.ofertas ?? [])
    .filter(({ disciplina }) => disciplina?.id === disciplinaId)
    .map(({ turma }) => turma));
  const turmaParaCriar = turmaId
    ? turmasParaCriar.find(({ id }) => id === turmaId)
    : turmasParaCriar.length === 1 ? turmasParaCriar[0] : undefined;
  const filtro = disciplinaId
    ? `disciplinaId=${disciplinaId}${turmaId ? `&turmaId=${turmaId}` : ""}`
    : "";
  const contextoInvalido = Boolean(opcoes && (
    (disciplinaParam !== null && !disciplinaId) ||
    (turmaParam !== null && !turmaId)
  ));

  useEffect(() => {
    if (!filtro || contextoInvalido) return;

    const controller = new AbortController();

    async function carregarAulas() {
      try {
        const res = await fetch(`/api/professor/aulas?${filtro}`, {
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const dados: { aulas: AulaProfessor[] } = await res.json();
        if (!controller.signal.aborted) setResultado({ filtro, aulas: dados.aulas });
      } catch {
        if (!controller.signal.aborted) setResultado({ filtro, aulas: [], erro: t("errorLoad") });
      }
    }

    void carregarAulas();
    return () => controller.abort();
  }, [contextoInvalido, filtro, t]);

  const resultadoAtual = !contextoInvalido && resultado?.filtro === filtro ? resultado : undefined;
  const aulas = resultadoAtual?.aulas ?? [];
  const loading = (!opcoes && !erroOpcoes) || Boolean(filtro && !contextoInvalido && !resultadoAtual);
  const erro = erroOpcoes || resultadoAtual?.erro;
  const rotuloNovaAula = t("newLesson");
  const classeAcaoNovaAula =
    "inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold";
  const classeFiltro =
    "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-white";

  function selecionar(disciplina: string, turma = "") {
    const params = new URLSearchParams();
    if (disciplina) params.set("disciplinaId", disciplina);
    if (turma) params.set("turmaId", turma);
    router.replace(params.size ? `/professor/aulas?${params}` : "/professor/aulas", { scroll: false });
  }

  const aulasOrdenadas = [...aulas].sort((a, b) => {
    const tituloA = (a.titulo || a.nome || "").trim();
    const tituloB = (b.titulo || b.nome || "").trim();

    const disciplinaA = (a.disciplina?.nome || "").trim();
    const disciplinaB = (b.disciplina?.nome || "").trim();

    const turmaA = (a.turma?.nome || "").trim();
    const turmaB = (b.turma?.nome || "").trim();

    const ordemAValida = typeof a.ordem === "number";
    const ordemBValida = typeof b.ordem === "number";

    const ordemA = ordemAValida ? a.ordem! : 0;
    const ordemB = ordemBValida ? b.ordem! : 0;

    const dataA = a.createdAt
      ? new Date(a.createdAt).getTime()
      : 0;

    const dataB = b.createdAt
      ? new Date(b.createdAt).getTime()
      : 0;

    const compararTexto = (x: string, y: string) =>
      x.localeCompare(y, locale, {
        sensitivity: "base",
        numeric: true,
      });

    switch (ordenacao) {
      case "ordemAsc": {
        const porDisciplina = compararTexto(
          disciplinaA,
          disciplinaB
        );

        if (porDisciplina !== 0) {
          return porDisciplina;
        }

        const porTurma = compararTexto(
          turmaA,
          turmaB
        );

        if (porTurma !== 0) {
          return porTurma;
        }

        if (ordemAValida !== ordemBValida) {
          return ordemAValida ? -1 : 1;
        }

        if (ordemA !== ordemB) {
          return ordemA - ordemB;
        }

        return compararTexto(tituloA, tituloB);
      }

      case "ordemDesc": {
        const porDisciplina = compararTexto(
          disciplinaA,
          disciplinaB
        );

        if (porDisciplina !== 0) {
          return porDisciplina;
        }

        const porTurma = compararTexto(
          turmaA,
          turmaB
        );

        if (porTurma !== 0) {
          return porTurma;
        }

        if (ordemAValida !== ordemBValida) {
          return ordemAValida ? -1 : 1;
        }

        if (ordemA !== ordemB) {
          return ordemB - ordemA;
        }

        return compararTexto(tituloA, tituloB);
      }

      case "alfabeticaAsc":
        return compararTexto(tituloA, tituloB);

      case "alfabeticaDesc":
        return compararTexto(tituloB, tituloA);

      case "postagemAntiga": {
        if (dataA !== dataB) {
          return dataA - dataB;
        }

        return a.id - b.id;
      }

      case "postagemRecente":
      default: {
        if (dataA !== dataB) {
          return dataB - dataA;
        }

        return b.id - a.id;
      }
    }
  });

  return (
    <main className="space-y-5 px-1 py-2 text-slate-900 sm:px-0">
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700 dark:text-blue-400">
          {t("eyebrow")}
        </p>

        <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
          {t("title")}
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {t("description")}
        </p>

        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-end">
          <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold dark:text-slate-200">
            <span>{t("subject")}</span>
            <select
              value={disciplinaId ?? ""}
              onChange={(event) => selecionar(event.target.value)}
              disabled={disciplinas.length === 0}
              className={classeFiltro}
            >
              <option value="">{t("selectSubject")}</option>
              {disciplinas.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </label>

          <label className="min-w-0 flex-1 space-y-1 text-sm font-semibold dark:text-slate-200">
            <span>{t("class")}</span>
            <select
              value={turmaId ?? ""}
              onChange={(event) => selecionar(String(disciplinaId), event.target.value)}
              disabled={!disciplinaId}
              className={classeFiltro}
            >
              <option value="">{t("allClasses")}</option>
              {turmas.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </label>

          {disciplinaId && turmaParaCriar && !contextoInvalido ? (
            <Link
              href={`/professor/turmas/${turmaParaCriar.id}/aulas?disciplinaId=${disciplinaId}&origem=materiais#nova-aula`}
              className={`${classeAcaoNovaAula} bg-blue-600 text-white hover:bg-blue-700`}
            >
              {rotuloNovaAula}
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className={`${classeAcaoNovaAula} bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400`}
            >
              {rotuloNovaAula}
            </button>
          )}
        </div>
        {contextoInvalido && (
          <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {t("contextUnavailable")}
          </p>
        )}
        {disciplinaId && !turmaParaCriar && !contextoInvalido && (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {t(!turmaId && turmasParaCriar.length > 1 ? "selectClassToCreate" : "classUnavailableToCreate")}
          </p>
        )}
      </section>

      {loading && (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {t("loading")}
        </div>
      )}

      {!loading && erro && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 shadow-sm dark:border-red-800 dark:bg-red-950/30 dark:text-red-300">
          {erro}
        </div>
      )}

      {!loading && !erro && !contextoInvalido && aulas.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
          {t(disciplinaId ? "emptySubject" : disciplinas.length ? "chooseSubject" : "empty")}
        </div>
      )}

      {!loading && !erro && aulas.length > 0 && (
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <label
            htmlFor="ordenacao-aulas"
            className="text-sm font-bold text-slate-700 dark:text-slate-200"
          >
            {t("sort.label")}
          </label>

          <select
            id="ordenacao-aulas"
            value={ordenacao}
            onChange={(event) =>
              setOrdenacao(
                event.target.value as OrdenacaoAulas
              )
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:w-auto"
          >
            <option value="ordemAsc">
              {t("sort.lessonAsc")}
            </option>

            <option value="ordemDesc">
              {t("sort.lessonDesc")}
            </option>

            <option value="alfabeticaAsc">
              {t("sort.alphabeticalAsc")}
            </option>

            <option value="alfabeticaDesc">
              {t("sort.alphabeticalDesc")}
            </option>

            <option value="postagemRecente">
              {t("sort.newest")}
            </option>

            <option value="postagemAntiga">
              {t("sort.oldest")}
            </option>
          </select>

            <div className="flex items-center gap-2 sm:ml-3">
              <span className="hidden text-sm font-bold text-slate-700 dark:text-slate-200 lg:inline">
                {t("view.label")}
              </span>

              <div
                className="inline-flex rounded-xl border border-slate-300 bg-white p-1 shadow-sm dark:border-slate-600 dark:bg-slate-900"
                aria-label={t("view.label")}
              >
                <button
                  type="button"
                  onClick={() => setVisualizacao("cards")}
                  aria-pressed={visualizacao === "cards"}
                  title={t("view.cards")}
                  className={
                    visualizacao === "cards"
                      ? "inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-bold text-white shadow-sm"
                      : "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="7" height="7" rx="1" />
                    <rect x="14" y="3" width="7" height="7" rx="1" />
                    <rect x="3" y="14" width="7" height="7" rx="1" />
                    <rect x="14" y="14" width="7" height="7" rx="1" />
                  </svg>

                  <span className="hidden sm:inline">
                    {t("view.cards")}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setVisualizacao("lista")}
                  aria-pressed={visualizacao === "lista"}
                  title={t("view.list")}
                  className={
                    visualizacao === "lista"
                      ? "inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-bold text-white shadow-sm"
                      : "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M8 6h13" />
                    <path d="M8 12h13" />
                    <path d="M8 18h13" />
                    <path d="M3 6h.01" />
                    <path d="M3 12h.01" />
                    <path d="M3 18h.01" />
                  </svg>

                  <span className="hidden sm:inline">
                    {t("view.list")}
                  </span>
                </button>
              </div>
            </div>

        </div>
      )}

      {!loading && !erro && aulas.length > 0 && (
        <div
          className={
            visualizacao === "cards"
              ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3"
              : "grid grid-cols-1 gap-2"
          }
        >
          {aulasOrdenadas.map((aula) =>
            visualizacao === "lista" ? (
              <article
                key={aula.id}
                data-view="compact-list"
                className="flex min-h-[52px] w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm transition hover:border-blue-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-700"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-black text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {typeof aula.ordem === "number"
                    ? aula.ordem
                    : "—"}
                </div>

                <div className="min-w-0 flex-[2]">
                  <div className="flex min-w-0 items-center gap-2">
                    <h2
                      className="truncate text-sm font-black text-slate-900 dark:text-white"
                      title={
                        aula.titulo ||
                        aula.nome ||
                        t("untitled")
                      }
                    >
                      {aula.titulo ||
                        aula.nome ||
                        t("untitled")}
                    </h2>

                    {aula.substituicaoAtiva && (
                      <span className="hidden shrink-0 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 xl:inline">
                        {t("substitution.title")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="hidden min-w-0 flex-1 md:block">
                  <p
                    className="truncate text-xs text-slate-600 dark:text-slate-300"
                    title={aula.disciplina?.nome || "-"}
                  >
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">
                      {t("subject")}:
                    </strong>{" "}
                    {aula.disciplina?.nome || "-"}
                  </p>
                </div>

                <div className="hidden min-w-0 flex-1 lg:block">
                  <p
                    className="truncate text-xs text-slate-600 dark:text-slate-300"
                    title={aula.turma?.nome || "-"}
                  >
                    <strong className="font-semibold text-slate-800 dark:text-slate-200">
                      {t("class")}:
                    </strong>{" "}
                    {aula.turma?.nome || "-"}
                  </p>
                </div>

                <Link
                  href={`/professor/aulas/${aula.id}/materiais/novo`}
                  prefetch={false}
                  aria-label={t("manageLessonMaterials", { title: aula.titulo || aula.nome || t("untitled") })}
                  className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg px-2 py-2 text-xs font-bold text-blue-700 hover:underline focus:ring-2 focus:ring-blue-500/50 dark:text-blue-300"
                >
                  {t("materials")}
                </Link>
              </article>
            ) : (
            <article
              key={aula.id}
              className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                {t("lesson")}
              </p>

              <h2 className="mt-2 text-lg font-black text-slate-900 dark:text-white">
                {aula.titulo || aula.nome || t("untitled")}
              </h2>

              {aula.substituicaoAtiva && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-black">
                    🔁 {t("substitution.title")}
                  </p>

                  <p className="mt-1">
                    {t("substitution.holder")}:{" "}
                    <strong>
                      {aula.substituicaoAtiva.professorTitular?.nome || "-"}
                    </strong>
                  </p>

                  <p>
                    {t("substitution.period")}:{" "}
                    {formatarData(
                      aula.substituicaoAtiva.dataInicio,
                      locale,
                      t("substitution.noForecast")
                    )}{" "}
                    {t("substitution.until")}{" "}
                    {formatarData(
                      aula.substituicaoAtiva.dataFim,
                      locale,
                      t("substitution.noForecast")
                    )}
                  </p>
                </div>
              )}

              <div className="mt-4 space-y-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                <p>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {t("subject")}:
                  </strong>{" "}
                  {aula.disciplina?.nome || "-"}
                </p>

                <p>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {t("class")}:
                  </strong>{" "}
                  {aula.turma?.nome || "-"}
                </p>
              </div>

              <Link
                href={`/professor/aulas/${aula.id}/materiais/novo`}
                prefetch={false}
                aria-label={t("manageLessonMaterials", { title: aula.titulo || aula.nome || t("untitled") })}
                className="mt-3 inline-flex min-h-11 items-center rounded-lg py-2 text-sm font-bold text-blue-700 hover:underline focus:ring-2 focus:ring-blue-500/50 dark:text-blue-300"
              >
                {t("materials")}
              </Link>
            </article>
            )
          )}
        </div>
      )}
    </main>
  );
}
