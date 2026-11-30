import { separarSecoesAnexos } from "./secoes-anexos-editor";
import { posicionarAssinaturasAntesDoAnexo } from "./campos-interativos";

// Preview only: never modifies the stored model or official issuance.
export function selecionarConteudoPreviaSecao(html: string, indice: unknown, contrato: boolean, formato: unknown): { html: string; anexo: boolean } | null {
  if (indice === null || indice === undefined) return { html: contrato ? posicionarAssinaturasAntesDoAnexo(html) : html, anexo: false };
  if (typeof indice !== "number" || !Number.isInteger(indice) || indice < 0 || formato === "DUAS_VIAS_A4") return null;
  const secoes = separarSecoesAnexos(html);
  if (!secoes.compativel || secoes.partes.length < 2 || indice >= secoes.partes.length) return null;
  if (indice === 0 && contrato) {
    const preparado = separarSecoesAnexos(posicionarAssinaturasAntesDoAnexo(html));
    if (!preparado.compativel) return null;
    return { html: preparado.partes[0], anexo: false };
  }
  return { html: secoes.partes[indice], anexo: indice > 0 };
}
