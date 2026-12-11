"use client";

import { useTranslations } from "next-intl";

export function ControleSomNotificacoes({
  somAtivo, somDisponivel, alternarSom,
}: { somAtivo: boolean; somDisponivel: boolean; alternarSom: () => void }) {
  const t = useTranslations("AdminNavigation");
  if (!somDisponivel) return null;

  return (
    <button
      type="button"
      onClick={alternarSom}
      aria-pressed={somAtivo}
      className={`mt-2 inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
        somAtivo ? "border-blue-400 bg-blue-950 text-blue-100" : "border-slate-600 text-slate-200 hover:bg-slate-800"
      }`}
    >
      <span aria-hidden="true">{somAtivo ? "🔊" : "🔇"}</span>
      {t("notificationSound")}
    </button>
  );
}
