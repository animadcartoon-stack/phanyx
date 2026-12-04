import { getTranslations } from "next-intl/server";
import { inserirAntesDoAnexo } from "@/lib/documentos/campos-interativos";
import { lerCotacaoPrecoIntegral } from "@/lib/matriculas/preco-integral-curso";
import { ErroContratoMatricula } from "./validacao-contrato";

export async function anexarResumoPrecoIntegral(conteudo: string, snapshot: unknown, locale = "pt-BR", textoSimples = false) {
  const plano = snapshot as {
    precoIntegral?: unknown;
    parcelasExigiveisCentavos?: number[];
  } | null;
  if (!plano?.precoIntegral) return conteudo;
  const preco = lerCotacaoPrecoIntegral(plano.precoIntegral);
  const parcelas = plano.parcelasExigiveisCentavos;
  if (!preco || !Array.isArray(parcelas) || !parcelas.length ||
      !parcelas.every(centavos => Number.isSafeInteger(centavos) && centavos > 0) ||
      parcelas.reduce((total, centavos) => total + centavos, 0) !== preco.valorFinalCentavos) {
    throw new ErroContratoMatricula("O preço integral contratado diverge do cronograma registrado na matrícula.");
  }
  const t = await getTranslations({ locale, namespace: "CourseFullPrice" });
  const moeda = (centavos: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(centavos / 100);
  const desconto = preco.percentualDesconto == null ? moeda(preco.descontoCentavos) : t("percentAndValue", {
    percent: new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(preco.percentualDesconto / 100),
    value: moeda(preco.descontoCentavos),
  });
  const quantidades = new Map<number, number>();
  for (const valor of parcelas) quantidades.set(valor, (quantidades.get(valor) ?? 0) + 1);
  const formaPagamento = parcelas.length === 1 ? t("cash") : Array.from(quantidades, ([centavos, count]) =>
    t("installmentsEqual", { count, value: moeda(centavos) })).join(" + ");
  const linhas = [
    [t("gross"), moeda(preco.valorIntegralCentavos)],
    [t("discount"), desconto],
    [t("net"), moeda(preco.valorFinalCentavos)],
    [t("payment"), formaPagamento],
    [t("fee"), moeda(preco.taxaSeparadaCentavos)],
    [t("total"), moeda(preco.totalCentavos)],
  ];
  if (textoSimples) return conteudo + "\n" + linhas.map(([rotulo, valor]) => `${rotulo}: ${valor}`).join("\n");
  const quadro = `<section data-phanyx-preco-integral="1"><h2>${t("contractTitle")}</h2><dl>${linhas.map(([rotulo, valor]) => `<dt><strong>${rotulo}</strong></dt><dd>${valor}</dd>`).join("")}</dl></section>`;
  return inserirAntesDoAnexo(conteudo, quadro);
}
