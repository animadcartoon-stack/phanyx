"use client";

import { useLocale, useTranslations } from "next-intl";
import { normalizarPrecoIntegralCurso, opcoesPrecoIntegralCurso, type PrecoIntegralCurso } from "@/lib/matriculas/preco-integral-curso";

export type PrecoIntegralFormulario = {
  valorIntegral: string;
  tipoDesconto: PrecoIntegralCurso["tipoDesconto"];
  desconto: string;
  quantidadeMensalidades: string;
};

export function precoIntegralParaFormulario(bruto: unknown): PrecoIntegralFormulario | null {
  const preco = normalizarPrecoIntegralCurso(bruto);
  return preco ? { ...preco, quantidadeMensalidades: String(preco.quantidadeMensalidades ?? "") } : null;
}

export default function CamposPrecoIntegralCurso({ preco, taxa, onChange }: {
  preco: PrecoIntegralFormulario | null;
  taxa: string;
  onChange: (preco: PrecoIntegralFormulario | null) => void;
}) {
  const t = useTranslations("CourseFullPrice");
  const locale = useLocale();
  const moeda = (centavos: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(centavos / 100);
  let opcoes: ReturnType<typeof opcoesPrecoIntegralCurso> = [];
  try {
    opcoes = opcoesPrecoIntegralCurso(preco, taxa);
  } catch {
    // O valor digitado permanece disponível para correção.
  }
  const [avista, mensal] = opcoes;
  const controle = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700 md:col-span-2">
      <legend className="px-1 text-sm font-semibold">{t("title")}</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={preco !== null} onChange={e => onChange(e.target.checked
          ? { valorIntegral: "", tipoDesconto: "PERCENTUAL", desconto: "", quantidadeMensalidades: "" }
          : null)} />
        {t("enable")}
      </label>
      {preco && <>
        <p className="text-sm text-slate-600 dark:text-slate-300">{t("help")}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{t("gross")}
            <input className={controle} type="number" min="0.01" step="0.01" required value={preco.valorIntegral}
              onChange={e => onChange({ ...preco, valorIntegral: e.target.value })} />
          </label>
          <label className="text-sm">{t("discountType")}
            <select className={controle} value={preco.tipoDesconto}
              onChange={e => onChange({ ...preco, tipoDesconto: e.target.value === "VALOR" ? "VALOR" : "PERCENTUAL", desconto: "" })}>
              <option value="PERCENTUAL">{t("percentage")}</option>
              <option value="VALOR">{t("fixed")}</option>
            </select>
          </label>
          <label className="text-sm">{preco.tipoDesconto === "PERCENTUAL" ? t("percentage") : t("fixed")}
            <input className={controle} type="number" min="0" max={preco.tipoDesconto === "PERCENTUAL" ? "99.99" : undefined}
              step="0.01" value={preco.desconto} onChange={e => onChange({ ...preco, desconto: e.target.value })} />
          </label>
          <label className="text-sm">{t("installmentsOptional")}
            <input className={controle} type="number" min="2" max="120" step="1" value={preco.quantidadeMensalidades}
              onChange={e => onChange({ ...preco, quantidadeMensalidades: e.target.value })} />
          </label>
        </div>
        {avista ? <div aria-live="polite" className="space-y-1 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          <p>{t("discount")}: {moeda(avista.precoIntegral.descontoCentavos)}</p>
          <p><strong>{t("net")}: {moeda(avista.precoIntegral.valorFinalCentavos)}</strong></p>
          {mensal && <p>{mensal.cotacao.parcelasCentavos[0] === mensal.cotacao.parcelasCentavos.at(-1)
            ? t("installmentsEqual", { count: mensal.plano.quantidadeParcelas, value: moeda(mensal.cotacao.parcelasCentavos[0]) })
            : t("installmentsRange", { count: mensal.plano.quantidadeParcelas, min: moeda(mensal.cotacao.parcelasCentavos[0]), max: moeda(mensal.cotacao.parcelasCentavos.at(-1)!) })}</p>}
          <p>{t("fee")}: {moeda(avista.precoIntegral.taxaSeparadaCentavos)}</p>
          <p>{t("total")}: {moeda(avista.precoIntegral.totalCentavos)}</p>
        </div> : preco.valorIntegral && <p className="text-sm text-red-700 dark:text-red-300" role="status">{t("invalid")}</p>}
      </>}
    </fieldset>
  );
}

export function ResumoPrecoIntegralCurso({ preco, taxa }: { preco: unknown; taxa: unknown }) {
  const t = useTranslations("CourseFullPrice");
  const locale = useLocale();
  const [avista] = opcoesPrecoIntegralCurso(preco, taxa);
  if (!avista) return null;
  const moeda = (centavos: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(centavos / 100);
  return <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
    {t("gross")}: {moeda(avista.precoIntegral.valorIntegralCentavos)} · {t("discount")}: {moeda(avista.precoIntegral.descontoCentavos)} · {t("net")}: {moeda(avista.precoIntegral.valorFinalCentavos)}
  </p>;
}
