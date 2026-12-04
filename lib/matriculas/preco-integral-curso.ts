import { percentualDescontoCurso } from "./desconto-curso";
import { cotarPlanoPagamento, dinheiroEmCentavos, dinheiroTexto, ErroPlanosPagamento, type PlanoPagamentoCurso } from "./planos-pagamento";

export type PrecoIntegralCurso = {
  valorIntegral: string;
  tipoDesconto: "PERCENTUAL" | "VALOR";
  desconto: string;
  quantidadeMensalidades: number | null;
  formaCobranca?: "UNICO" | "MENSAL";
};

export type CotacaoPrecoIntegral = {
  valorIntegralCentavos: number;
  tipoDesconto: PrecoIntegralCurso["tipoDesconto"];
  percentualDesconto: number | null;
  descontoCentavos: number;
  valorFinalCentavos: number;
  taxaSeparadaCentavos: number;
  totalCentavos: number;
};

export const PLANO_PRECO_INTEGRAL_AVISTA = "preco-integral:avista";
export const PLANO_PRECO_INTEGRAL_MENSAL = "preco-integral:mensal";

const registro = (valor: unknown) => valor && typeof valor === "object" && !Array.isArray(valor)
  ? valor as Record<string, unknown> : null;

function entradaMonetaria(valor: unknown, permiteZero = false) {
  return dinheiroEmCentavos(typeof valor === "string" ? valor.trim().replace(",", ".") : valor, permiteZero);
}

export function normalizarPrecoIntegralCurso(bruto: unknown): PrecoIntegralCurso | null {
  if (bruto == null) return null;
  const valor = registro(bruto);
  if (!valor || (valor.tipoDesconto !== "PERCENTUAL" && valor.tipoDesconto !== "VALOR")) {
    throw new ErroPlanosPagamento("Selecione um tipo de desconto válido para o valor integral.");
  }

  let desconto: string;
  try {
    desconto = valor.tipoDesconto === "PERCENTUAL"
      ? String(percentualDescontoCurso(valor.desconto) ?? 0)
      : dinheiroTexto(entradaMonetaria(valor.desconto === "" || valor.desconto == null ? 0 : valor.desconto, true));
  } catch {
    throw new ErroPlanosPagamento("Informe um desconto válido, com até duas casas decimais.");
  }

  const formaCobranca = valor.formaCobranca === "UNICO" || valor.formaCobranca === "MENSAL" ? valor.formaCobranca : undefined;
  if (valor.formaCobranca != null && formaCobranca === undefined) {
    throw new ErroPlanosPagamento("Selecione pagamento único ou mensalidades.");
  }

  const quantidadeBruta = formaCobranca === "UNICO" ? null : valor.quantidadeMensalidades;
  const quantidadeMensalidades = quantidadeBruta == null || quantidadeBruta === "" ? null : Number(quantidadeBruta);
  if (quantidadeMensalidades != null && (
    (typeof quantidadeBruta !== "string" && typeof quantidadeBruta !== "number") ||
    !/^\d+$/.test(String(quantidadeBruta).trim()) || quantidadeMensalidades < 2 || quantidadeMensalidades > 120
  )) throw new ErroPlanosPagamento("Informe entre 2 e 120 mensalidades ou deixe o campo vazio.");

  if (formaCobranca === "MENSAL" && quantidadeMensalidades == null) {
    throw new ErroPlanosPagamento("Informe a quantidade de mensalidades.");
  }

  const preco = {
    valorIntegral: dinheiroTexto(entradaMonetaria(valor.valorIntegral)),
    tipoDesconto: valor.tipoDesconto,
    desconto,
    quantidadeMensalidades,
    ...(formaCobranca && { formaCobranca }),
  } satisfies PrecoIntegralCurso;
  const cotacao = cotarPrecoIntegralCurso(preco);
  if (quantidadeMensalidades && quantidadeMensalidades > cotacao.valorFinalCentavos) {
    throw new ErroPlanosPagamento("O valor final precisa cobrir pelo menos um centavo por mensalidade.");
  }
  return preco;
}

export function cotarPrecoIntegralCurso(preco: PrecoIntegralCurso, taxa: unknown = 0): CotacaoPrecoIntegral {
  const valorIntegralCentavos = entradaMonetaria(preco.valorIntegral);
  const percentualDesconto = preco.tipoDesconto === "PERCENTUAL" ? Number(preco.desconto) : null;
  const descontoCentavos = percentualDesconto == null
    ? entradaMonetaria(preco.desconto, true)
    : Math.round(valorIntegralCentavos * Math.round(percentualDesconto * 100) / 10000);
  const valorFinalCentavos = valorIntegralCentavos - descontoCentavos;
  if (valorFinalCentavos <= 0) throw new ErroPlanosPagamento("O desconto deve deixar um valor final maior que zero.");
  const taxaSeparadaCentavos = entradaMonetaria(taxa == null || taxa === "" ? 0 : taxa, true);
  const totalCentavos = valorFinalCentavos + taxaSeparadaCentavos;
  if (totalCentavos > 9999999999) throw new ErroPlanosPagamento("O total com a taxa de matrícula supera o limite permitido.");
  return { valorIntegralCentavos, tipoDesconto: preco.tipoDesconto, percentualDesconto, descontoCentavos, valorFinalCentavos, taxaSeparadaCentavos, totalCentavos };
}

function montarPlanoPrecoIntegral(precoIntegral: CotacaoPrecoIntegral, quantidadeParcelas: number) {
  const avista = quantidadeParcelas === 1;
  const centavosBase = Math.floor(precoIntegral.valorFinalCentavos / quantidadeParcelas);
  const excedente = precoIntegral.valorFinalCentavos % quantidadeParcelas;
  const plano: PlanoPagamentoCurso = {
    id: avista ? PLANO_PRECO_INTEGRAL_AVISTA : PLANO_PRECO_INTEGRAL_MENSAL,
    nome: avista ? "Curso completo à vista" : "Curso completo em mensalidades",
    quantidadeParcelas,
    valorParcela: dinheiroTexto(centavosBase),
    ajustes: Array.from({ length: excedente }, (_, indice) => ({
      numero: quantidadeParcelas - excedente + indice + 1,
      valor: dinheiroTexto(centavosBase + 1),
    })),
    valorAntecipacao: "0.00",
    precoIncluiPontualidade: true,
    ativo: true,
  };
  return { plano, cotacao: cotarPlanoPagamento(plano), precoIntegral };
}

export function planoPrecoIntegralAVista(cotacao: CotacaoPrecoIntegral) {
  return montarPlanoPrecoIntegral(cotacao, 1);
}

export function opcoesPrecoIntegralCurso(bruto: unknown, taxa: unknown) {
  const preco = normalizarPrecoIntegralCurso(bruto);
  if (!preco) return [];
  const cotacao = cotarPrecoIntegralCurso(preco, taxa);
  return [
    ...(preco.formaCobranca === "MENSAL" ? [] : [planoPrecoIntegralAVista(cotacao)]),
    ...(preco.quantidadeMensalidades ? [montarPlanoPrecoIntegral(cotacao, preco.quantidadeMensalidades)] : []),
  ];
}

export function chaveCotacaoPrecoIntegral(cotacao: CotacaoPrecoIntegral) {
  return [cotacao.valorIntegralCentavos, cotacao.tipoDesconto, cotacao.percentualDesconto,
    cotacao.descontoCentavos, cotacao.valorFinalCentavos, cotacao.taxaSeparadaCentavos].join(":");
}

export function lerCotacaoPrecoIntegral(bruto: unknown): CotacaoPrecoIntegral | null {
  const valor = registro(bruto);
  if (!valor) return null;
  const { valorIntegralCentavos, tipoDesconto, percentualDesconto, descontoCentavos, valorFinalCentavos, taxaSeparadaCentavos, totalCentavos } = valor as CotacaoPrecoIntegral;
  if (![valorIntegralCentavos, descontoCentavos, valorFinalCentavos, taxaSeparadaCentavos, totalCentavos].every(n => Number.isSafeInteger(n) && n >= 0) ||
      valorFinalCentavos <= 0 || valorIntegralCentavos - descontoCentavos !== valorFinalCentavos ||
      valorFinalCentavos + taxaSeparadaCentavos !== totalCentavos || totalCentavos > 9999999999 ||
      (tipoDesconto === "VALOR" ? percentualDesconto !== null :
        tipoDesconto !== "PERCENTUAL" || typeof percentualDesconto !== "number" ||
        percentualDesconto < 0 || percentualDesconto >= 100 ||
        Math.round(valorIntegralCentavos * Math.round(percentualDesconto * 100) / 10000) !== descontoCentavos)) return null;
  return { valorIntegralCentavos, tipoDesconto, percentualDesconto, descontoCentavos, valorFinalCentavos, taxaSeparadaCentavos, totalCentavos };
}

export function lerPrecoIntegralOnline(bruto: unknown, valorTotal: unknown) {
  const registroOnline = registro(bruto);
  const cotacao = lerCotacaoPrecoIntegral(registroOnline?.cotacao);
  const cursoId = registroOnline?.cursoId;
  if (registroOnline?.versao !== 1 || typeof cursoId !== "number" || !Number.isSafeInteger(cursoId) || cursoId < 1 ||
      !cotacao || Math.round(Number(valorTotal) * 100) !== cotacao.totalCentavos) return null;
  return { cursoId, cotacao };
}
