"use client";

import { useLocale, useTranslations } from "next-intl";
import { normalizarPrecoIntegralCurso, opcoesPrecoIntegralCurso, type PrecoIntegralCurso } from "@/lib/matriculas/preco-integral-curso";

export type PrecoIntegralFormulario = {
  valorIntegral: string;
  tipoDesconto: PrecoIntegralCurso["tipoDesconto"];
  desconto: string;
  quantidadeMensalidades: string;
  formaCobranca?: PrecoIntegralCurso["formaCobranca"];
};

export function precoIntegralParaFormulario(bruto: unknown): PrecoIntegralFormulario | null {
  const preco = normalizarPrecoIntegralCurso(bruto);
  return preco ? { ...preco, quantidadeMensalidades: String(preco.quantidadeMensalidades ?? "") } : null;
}

export default function CamposPrecoIntegralCurso({ preco, taxa, quantidadeParcelas, onChange }: {
  preco: PrecoIntegralFormulario | null;
  taxa: string;
  quantidadeParcelas: string;
  onChange: (preco: PrecoIntegralFormulario | null) => void;
}) {
  const t = useTranslations("CourseFullPrice");
  const locale = useLocale();
  const formatarMoeda = new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" });
  const moeda = (centavos: number) => formatarMoeda.format(centavos / 100);
  const formaCobranca = preco?.formaCobranca ?? (preco?.quantidadeMensalidades ? "AMBOS" : "UNICO");
  let opcoes: ReturnType<typeof opcoesPrecoIntegralCurso> = [];
  try {
    opcoes = opcoesPrecoIntegralCurso(preco, taxa);
  } catch {
    // Mantém os campos disponíveis para corrigir uma condição incompleta.
  }
  const cotacao = opcoes[0]?.precoIntegral;
  const parcelas = opcoes.find(opcao => opcao.plano.quantidadeParcelas > 1)?.cotacao.parcelasCentavos;
  const primeira = parcelas?.[0];
  const ultima = parcelas?.at(-1);
  const controle = "mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-300 p-4 dark:border-slate-700 md:col-span-2">
      <legend className="px-1 text-sm font-semibold">{t("title")}</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={preco !== null} onChange={e => onChange(e.target.checked
          ? { valorIntegral: "", tipoDesconto: "PERCENTUAL", desconto: "", formaCobranca: "UNICO", quantidadeMensalidades: "" }
          : null)} />
        {t("enable")}
      </label>
      {preco && <>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">{t("regularPrice")}
            <input className={controle} type="number" min="0.01" step="0.01" required value={preco.valorIntegral}
              onChange={e => onChange({ ...preco, valorIntegral: e.target.value })} />
          </label>
          <label className="text-sm">{t("chargeMode")}
            <select className={controle} value={formaCobranca} onChange={e => {
              const forma = e.target.value === "MENSAL" ? "MENSAL" : "UNICO";
              onChange({
                ...preco,
                formaCobranca: forma,
                quantidadeMensalidades: forma === "UNICO" ? "" : preco.quantidadeMensalidades ||
                  (Number(quantidadeParcelas) >= 2 && Number(quantidadeParcelas) <= 120 ? quantidadeParcelas : ""),
              });
            }}>
              {formaCobranca === "AMBOS" && <option value="AMBOS">{t("bothPaymentModes")}</option>}
              <option value="UNICO">{t("singlePayment")}</option>
              <option value="MENSAL">{t("monthlyPayments")}</option>
            </select>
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
          {formaCobranca !== "UNICO" && <label className="text-sm">{t("monthlyPaymentCount")}
            <input className={controle} type="number" min="2" max="120" step="1" required value={preco.quantidadeMensalidades}
              onChange={e => onChange({ ...preco, quantidadeMensalidades: e.target.value })} />
          </label>}
        </div>
        {cotacao ? <div aria-live="polite" className="space-y-1 rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
          {cotacao.descontoCentavos > 0 && <p>{t("discount")}: {moeda(cotacao.descontoCentavos)}</p>}
          <p><strong>{t(cotacao.descontoCentavos > 0 ? "promotionPrice" : "courseCharge")}: {moeda(cotacao.valorFinalCentavos)}</strong></p>
          {parcelas && primeira != null && ultima != null && <p>{primeira === ultima
            ? t("installmentsEqual", { count: parcelas.length, value: moeda(primeira) })
            : t("installmentsRange", { count: parcelas.length, min: moeda(primeira), max: moeda(ultima) })}</p>}
        </div> : preco.valorIntegral && <p className="text-sm text-red-700 dark:text-red-300" role="status">{t("invalid")}</p>}
      </>}
    </fieldset>
  );
}

export function ResumoPrecoIntegralCurso({ preco, taxa }: { preco: unknown; taxa: unknown }) {
  const t = useTranslations("CourseFullPrice");
  const locale = useLocale();
  const [opcao] = opcoesPrecoIntegralCurso(preco, taxa);
  if (!opcao) return null;
  const cotacao = opcao.precoIntegral;
  const formatarMoeda = new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" });
  const moeda = (centavos: number) => formatarMoeda.format(centavos / 100);
  return <p className="text-sm text-slate-700 dark:text-slate-200">
    {t("regularPrice")}: {moeda(cotacao.valorIntegralCentavos)}
    {cotacao.descontoCentavos > 0 && <>
      {" · "}{t("discount")}: {moeda(cotacao.descontoCentavos)}
      {" · "}<strong>{t("promotionPrice")}: {moeda(cotacao.valorFinalCentavos)}</strong>
    </>}
  </p>;
}
