import { cotarPrecoIntegralCurso, normalizarPrecoIntegralCurso, type PrecoIntegralCurso } from "@/lib/matriculas/preco-integral-curso";
import { dinheiroTexto } from "@/lib/matriculas/planos-pagamento";

export const OFERTA_PROFETAS_MENORES = {
  origem: "CHECKOUT_PROFETAS_MENORES",
  prefixoReferencia: "IBE_MATRICULA_PROFETAS_MENORES_",
  caminho: "/ibe/profetas-menores/matricula",
  curso: "Curso de Verão Online — Profetas Menores",
  codigoCurso: "CV-PM-2027",
  codigoTurma: "CV-PM-T01",
  codigoPolo: "SEDE",
  slugInstituicao: "ibe",
  precoCentavos: 4990,
  precoRegularCentavos: 168000,
  inscricoesAte: "13 de dezembro de 2026",
  terminaEm: "2026-12-14T03:00:00.000Z",
  inicioCurso: "2026-12-14",
  periodoAulas: "14 de dezembro de 2026 a 25 de janeiro de 2027",
  minutosCheckout: 60,
  modulos: [
    { codigo: "PMA", numero: 1, livros: "Oséias, Joel, Amós e Obadias", horario: "19h às 20h" },
    { codigo: "PMB", numero: 2, livros: "Jonas, Miquéias, Naum e Habacuque", horario: "20h às 21h" },
    { codigo: "PMC", numero: 3, livros: "Ageu, Sofonias, Zacarias e Malaquias", horario: "21h às 22h" },
  ],
} as const;

export function cotarOfertaProfetasMenores(curso?: { precoIntegral: unknown; valorMatricula: unknown } | null) {
  const preco = normalizarPrecoIntegralCurso(curso?.precoIntegral);
  if (preco) return cotarPrecoIntegralCurso(preco, curso?.valorMatricula);
  const precoPadrao: PrecoIntegralCurso = {
    valorIntegral: dinheiroTexto(OFERTA_PROFETAS_MENORES.precoRegularCentavos),
    tipoDesconto: "VALOR",
    desconto: dinheiroTexto(OFERTA_PROFETAS_MENORES.precoRegularCentavos - OFERTA_PROFETAS_MENORES.precoCentavos),
    quantidadeMensalidades: null,
  };
  return cotarPrecoIntegralCurso(precoPadrao);
}

export function ofertaProfetasMenoresAberta(agora = new Date()) {
  return agora.getTime() < Date.parse(OFERTA_PROFETAS_MENORES.terminaEm);
}

export function formatarPrecoProfetasMenores(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export type CobrancaProfetasMenores = {
  id?: string;
  status?: string;
  value?: number;
  billingType?: string;
  externalReference?: string;
  checkoutSession?: string;
};

export function classificarPagamentoProfetasMenores(
  parte: { formaSolicitada: string; asaasCheckoutId: string | null; externalReference: string },
  cobranca: CobrancaProfetasMenores,
  valorEsperado = OFERTA_PROFETAS_MENORES.precoCentavos / 100,
) {
  if (
    !cobranca.id ||
    !parte.asaasCheckoutId ||
    cobranca.checkoutSession !== parte.asaasCheckoutId ||
    (cobranca.externalReference && cobranca.externalReference !== parte.externalReference) ||
    cobranca.billingType !== parte.formaSolicitada ||
    cobranca.value !== valorEsperado
  ) return null;

  switch (cobranca.status) {
    case "RECEIVED": return "PAGO";
    case "CONFIRMED": return cobranca.billingType === "CREDIT_CARD" ? "PAGO" : "AGUARDANDO_COMPENSACAO";
    case "REFUNDED": return "ESTORNADO";
    case "PARTIALLY_REFUNDED": return "ESTORNADO_PARCIAL";
    case "REFUND_REQUESTED":
    case "REFUND_IN_PROGRESS":
    case "CHARGEBACK_REQUESTED":
    case "CHARGEBACK_DISPUTE":
    case "AWAITING_CHARGEBACK_REVERSAL": return "EM_CONCILIACAO";
    default: return null;
  }
}
