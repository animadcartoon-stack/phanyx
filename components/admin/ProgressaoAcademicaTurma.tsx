"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import { ConfirmDialogProvider, useConfirmDialog } from "@/components/providers/ConfirmDialogProvider";
import { ToastProvider, useToast } from "@/components/providers/ToastProvider";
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
  turmaId: number;
  etapaPreparada: boolean;
  etapas: {
    id: number;
    numero: number;
    status: string;
  }[];
  aoAtualizar: () => Promise<void>;
  turmaNome: string;
  etapaAtual: number;
  disciplinas: Disciplina[];
  professoresDaDisciplina: (id: number) => Professor[];
};

const campo =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-950 dark:text-slate-100";

export default function ProgressaoAcademicaTurma(props: Props) {
  return (
    <ConfirmDialogProvider>
      <ToastProvider>
        <ProgressaoAcademicaTurmaConteudo {...props} />
      </ToastProvider>
    </ConfirmDialogProvider>
  );
}

function ProgressaoAcademicaTurmaConteudo({
  turmaId,
  etapaPreparada,
  etapas,
  aoAtualizar,
  turmaNome,
  etapaAtual,
  disciplinas,
  professoresDaDisciplina,
}: Props) {
  const t = useTranslations("AcademicProgression");
  const locale = useLocale();
  const { confirm } = useConfirmDialog();
  const { showToast } = useToast();

  const [processando, setProcessando] = useState(false);
  const trava = useRef(false);

  const [aberto, setAberto] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [encerrarOfertasAtuais, setEncerrarOfertasAtuais] = useState(false);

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
    selecionadasValidas.length > 0 &&
    selecionadasValidas.every(
      d => professoresDaDisciplina(d.id).some(
        p => p.id === Number(professores[d.id])
      )
    );

  async function executarProgressao(ativar: boolean) {
    if (trava.current) return;

    if (ativar && !etapaPreparada) return;
    if (!ativar && (!podeRevisar || etapaPreparada)) return;

    trava.current = true;
    setProcessando(true);

    try {
      const confirmacaoAtivacao = encerrarOfertasAtuais
        ? "confirmActivationClosing"
        : "confirmActivation";
      const autorizado = await confirm({
        title: t(ativar ? "activate" : "prepare"),
        message: t(
          ativar ? confirmacaoAtivacao : "confirmPreparation",
          { number: etapaAtual + 1 }
        ),
        confirmText: t("confirmAction"),
        cancelText: t("cancelAction"),
        confirmVariant: "primary"
      });

      if (!autorizado) return;

      const url = "/api/turma/" + turmaId +
        "/progressao" + (ativar ? "/ativar" : "");

      const payload = ativar
        ? {
            etapaNumero: etapaAtual + 1,
            confirmar: true,
            encerrarOfertasAtuais
          }
        : {
            disciplinaIds: selecionadasValidas.map(d => d.id),
            professoresPorDisciplina: Object.fromEntries(
              selecionadasValidas.map(d => [
                d.id,
                Number(professores[d.id])
              ])
            ),
            dataInicio: inicio,
            dataFim: fim,
            horariosPorDisciplina: Object.fromEntries(
              selecionadasValidas.map(d => [
                d.id,
                (horarios[d.id] || []).map(h => ({
                  ...h,
                  diaSemana: Number(h.diaSemana)
                }))
              ])
            )
          };

      const resposta = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const dados = await resposta.json().catch(() => ({}));

      if (!resposta.ok) {
        if (dados.codigo === "ETAPA_ANTERIOR_NAO_ENCERRADA") {
          showToast(t("currentSubjectsStillOpen"), "error");
          return;
        }
        const chave =
          resposta.status === 503
            ? "disabledFeature"
            : dados.codigo &&
              t.has("errors." + dados.codigo)
              ? "errors." + dados.codigo
              : "operationError";

        showToast(t(chave), "error");
        return;
      }

      setRevisando(false);

      showToast(
        t(ativar ? "activatedSuccess" : "preparedSuccess"),
        "success"
      );

      await aoAtualizar();

    } catch {
      showToast(t("operationError"), "error");
    } finally {
      trava.current = false;
      setProcessando(false);
    }
  }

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

          {etapas.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {etapas.map(etapa => (
                <div
                  key={etapa.id}
                  className={
                    "rounded-lg border p-3 " +
                    (etapa.numero === etapaAtual
                      ? "border-blue-400 bg-blue-50 dark:bg-blue-950/30"
                      : "border-slate-300 dark:border-slate-700")
                  }
                >
                  <p className="font-semibold">
                    {t("stageNumber", { number: etapa.numero })}
                  </p>
                  <p className="text-sm">
                    {t(
                      etapa.numero < etapaAtual
                        ? "historicalStage"
                        : etapa.numero === etapaAtual
                          ? "currentStage"
                          : "futureStage"
                    )}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div
            role="status"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100"
          >
            {t(etapaPreparada ? "preparedStage" : "instructions")}
          </div>

          {etapaPreparada ? (
            <div className="space-y-3 rounded-lg border border-blue-300 p-4 dark:border-blue-800">
              <p>{t("activationRequirements")}</p>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={encerrarOfertasAtuais}
                  disabled={processando}
                  onChange={event => setEncerrarOfertasAtuais(event.target.checked)}
                  className="mt-1"
                />
                {t("closeCurrentSubjects")}
              </label>
              <button
                type="button"
                disabled={processando}
                onClick={() => executarProgressao(true)}
                className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {t(processando ? "processing" : "activate")}
              </button>
            </div>
          ) : disciplinas.length === 0 ? (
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
                disabled={!podeRevisar || processando}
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
                          {new Intl.DateTimeFormat(locale, {
                            weekday: "long"
                          }).format(new Date(2027, 0, 3 + Number(h.diaSemana)))}:
                          {" "}{h.horaInicio} - {h.horaFim}
                        </p>
                      ))}
                    </div>
                  ))}

                  <button
                    type="button"
                    disabled={processando || !podeRevisar}
                    onClick={() => executarProgressao(false)}
                    className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                  >
                    {t(processando ? "processing" : "prepare")}
                  </button>

                  <p className="text-xs">
                    {t("instructions")}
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
