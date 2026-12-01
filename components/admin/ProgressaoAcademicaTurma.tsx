"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import HorariosDisciplinaTurma from "@/components/admin/HorariosDisciplinaTurma";

type Professor = {
  id: number;
  nome: string;
};

type Disciplina = {
  id: number;
  nome: string;
};

type Horario = {
  diaSemana: string;
  horaInicio: string;
  horaFim: string;
};

type Props = {
  turmaNome: string;
  etapaAtual: number;
  disciplinas: Disciplina[];
  professoresDaDisciplina: (id: number) => Professor[];
};

const campo =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100";

export default function ProgressaoAcademicaTurma({
  turmaNome,
  etapaAtual,
  disciplinas,
  professoresDaDisciplina,
}: Props) {
  const t = useTranslations("AcademicProgression");

  const [aberto, setAberto] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");

  const [selecionadas, setSelecionadas] = useState<number[]>(
    disciplinas.map(d => d.id)
  );

  const [professores, setProfessores] =
    useState<Record<number, string>>({});

  const [horarios, setHorarios] =
    useState<Record<number, Horario[]>>({});

  const selecionadasValidas = disciplinas.filter(
    d => selecionadas.includes(d.id)
  );

  const datasValidas = Boolean(
    inicio && fim && inicio <= fim
  );

  const horariosValidos = selecionadasValidas.every(d =>
    (horarios[d.id] || []).every(h =>
      h.horaInicio &&
      h.horaFim &&
      h.horaInicio < h.horaFim
    )
  );

  const agenda = selecionadasValidas.flatMap(d =>
    (horarios[d.id] || []).map(h => ({
      ...h,
      disciplinaId: d.id,
    }))
  );

  const conflito = agenda.some((a, i) =>
    agenda.slice(i + 1).some(b =>
      Number(a.diaSemana) === Number(b.diaSemana) &&
      a.horaInicio < b.horaFim &&
      b.horaInicio < a.horaFim
    )
  );

  const podeRevisar =
    datasValidas &&
    horariosValidos &&
    !conflito &&
    selecionadasValidas.length > 0;

  function alternarDisciplina(id: number) {
    setRevisando(false);
    setSelecionadas(anteriores =>
      anteriores.includes(id)
        ? anteriores.filter(item => item !== id)
        : [...anteriores, id]
    );
  }

  return (
    <section className="mt-4 space-y-4 rounded-xl border border-slate-300 bg-slate-50 p-4 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="w-full rounded-lg bg-blue-700 px-4 py-3 text-left font-semibold text-white hover:bg-blue-800"
      >
        {aberto ? t("close") : t("open")}
      </button>

      {aberto && (
        <div className="space-y-4">
          <header>
            <h3 className="text-lg font-bold">
              {t("title")}
            </h3>
            <p className="mt-1 font-medium">
              {turmaNome}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t("current", { number: etapaAtual })}
            </p>
            <p className="font-semibold">
              {t("next", { number: etapaAtual + 1 })}
            </p>
          </header>

          <div
            role="status"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
          >
            {t("preview")}
          </div>

          {disciplinas.length === 0 ? (
            <p>{t("empty")}</p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  {t("start")}
                  <input
                    type="date"
                    value={inicio}
                    onChange={e => {
                      setInicio(e.target.value);
                      setRevisando(false);
                    }}
                    className={campo + " mt-1"}
                  />
                </label>

                <label className="text-sm font-medium">
                  {t("end")}
                  <input
                    type="date"
                    value={fim}
                    min={inicio || undefined}
                    onChange={e => {
                      setFim(e.target.value);
                      setRevisando(false);
                    }}
                    className={campo + " mt-1"}
                  />
                </label>
              </div>

              <h4 className="font-semibold">
                {t("subjects")}
              </h4>

              {disciplinas.map(d => {
                const marcada = selecionadas.includes(d.id);

                return (
                  <div
                    key={d.id}
                    className="space-y-3 rounded-xl border border-slate-300 bg-white p-3 dark:border-slate-700 dark:bg-slate-950"
                  >
                    <label className="flex cursor-pointer items-center gap-3 font-semibold">
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() => alternarDisciplina(d.id)}
                      />
                      {d.nome}
                    </label>

                    {marcada && (
                      <>
                        <label className="block text-sm">
                          {t("teacher")}
                          <select
                            value={professores[d.id] || ""}
                            onChange={e => {
                              const valor = e.target.value;
                              setProfessores(prev => ({
                                ...prev,
                                [d.id]: valor,
                              }));
                              setRevisando(false);
                            }}
                            className={campo + " mt-1"}
                          >
                            <option value="">
                              {t("noTeacher")}
                            </option>

                            {professoresDaDisciplina(d.id).map(p => (
                              <option key={p.id} value={p.id}>
                                {p.nome}
                              </option>
                            ))}
                          </select>
                        </label>

                        <HorariosDisciplinaTurma
                          nome={d.nome}
                          horarios={horarios[d.id] || []}
                          onChange={novos => {
                            setHorarios(prev => ({
                              ...prev,
                              [d.id]: novos,
                            }));
                            setRevisando(false);
                          }}
                        />
                      </>
                    )}
                  </div>
                );
              })}

              {!datasValidas && (
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  {t("invalidDates")}
                </p>
              )}

              {!horariosValidos && (
                <p className="text-sm text-red-700 dark:text-red-300">
                  {t("invalidTimes")}
                </p>
              )}

              {conflito && (
                <p role="alert" className="text-sm text-red-700 dark:text-red-300">
                  {t("overlap")}
                </p>
              )}

              <p className="rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-700">
                {t("preserve")}
              </p>

              <button
                type="button"
                disabled={!podeRevisar}
                onClick={() => setRevisando(true)}
                className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {t("review")}
              </button>

              {revisando && podeRevisar && (
                <div className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700">
                  <h4 className="font-bold">
                    {t("summary")}
                  </h4>

                  <p>{t("count", {
                    count: selecionadasValidas.length
                  })}</p>

                  <p>{inicio} / {fim}</p>

                  {selecionadasValidas.map(d => (
                    <div key={d.id} className="border-b pb-2">
                      <p className="font-semibold">{d.nome}</p>
                      <p className="text-sm">
                        {professoresDaDisciplina(d.id).find(
                          p => p.id === Number(professores[d.id])
                        )?.nome || t("noTeacher")}
                      </p>
                      {(horarios[d.id] || []).map((h, i) => (
                        <p key={i} className="text-sm">
                          {new Intl.DateTimeFormat(undefined, {
                            weekday: "long"
                          }).format(new Date(2027, 0, 3 + Number(h.diaSemana)))}:
                          {" "}{h.horaInicio} - {h.horaFim}
                        </p>
                      ))}
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled
                    className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white opacity-50"
                  >
                    {t("prepare")}
                  </button>

                  <p className="text-xs">
                    {t("preview")}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
