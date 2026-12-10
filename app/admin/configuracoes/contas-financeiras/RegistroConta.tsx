import { useLocale } from "next-intl";

const textos: Record<string, string[]> = {
  pt: ["ID da conta", "Cadastrada em", "Última atualização", "Fuso horário", "Não informado"],
  en: ["Account ID", "Created at", "Last updated", "Time zone", "Not provided"],
  es: ["ID de la cuenta", "Registrada el", "Última actualización", "Zona horaria", "No informado"],
  fr: ["ID du compte", "Créé le", "Dernière mise à jour", "Fuseau horaire", "Non renseigné"],
  it: ["ID conto", "Creato il", "Ultimo aggiornamento", "Fuso orario", "Non disponibile"],
  de: ["Konto-ID", "Erstellt am", "Zuletzt aktualisiert", "Zeitzone", "Nicht angegeben"],
};

export default function RegistroConta({ id, createdAt, updatedAt, fusoHorario }: {
  id: number; createdAt?: string | null; updatedAt?: string | null; fusoHorario: string;
}) {
  const locale = useLocale();
  const t = textos[locale.split("-")[0]] || textos.en;
  let fuso = fusoHorario;
  try { new Intl.DateTimeFormat(locale, { timeZone: fuso }).format(); } catch { fuso = "UTC"; }
  function data(iso?: string | null) {
    if (!iso || !Number.isFinite(Date.parse(iso))) return <span>{t[4]}</span>;
    return <time dateTime={iso}>{new Intl.DateTimeFormat(locale, {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).format(new Date(iso))}</time>;
  }
  return <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-2 xl:grid-cols-4">
    <div><dt className="font-semibold">{t[0]}</dt><dd className="mt-1 break-all">{id}</dd></div>
    <div><dt className="font-semibold">{t[1]}</dt><dd className="mt-1">{data(createdAt)}</dd></div>
    <div><dt className="font-semibold">{t[2]}</dt><dd className="mt-1">{data(updatedAt)}</dd></div>
    <div><dt className="font-semibold">{t[3]}</dt><dd className="mt-1 break-all">{fuso}</dd></div>
  </dl>;
}
