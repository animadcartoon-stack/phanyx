// Um início/fim de oferta é dia do calendário, não um instante no fuso do navegador.
export function formatarDataCivilAcademica(
  valor: string | null | undefined,
  locale: string,
) {
  const dia = valor?.match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/)?.[1];
  if (!dia) return "—";
  const data = new Date(`${dia}T00:00:00.000Z`);
  if (!Number.isFinite(data.getTime()) || data.getUTCFullYear() < 1 ||
      data.toISOString().slice(0, 10) !== dia) return "—";
  return new Intl.DateTimeFormat(locale, { timeZone: "UTC" }).format(data);
}
