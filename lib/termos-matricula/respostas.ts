import type { CampoTermo } from "./validacao";

export function validarRespostaTermo(
  campo: CampoTermo,
  resposta: unknown
): boolean {
  const ausente =
    resposta === undefined ||
    resposta === null ||
    resposta === "" ||
    (Array.isArray(resposta) && resposta.length === 0);

  if (ausente) return !campo.obrigatorio;

  switch (campo.tipo) {
    case "AUTORIZACAO":
    case "SIM_NAO":
    case "CONCORDANCIA":
      return typeof resposta === "boolean";

    case "CIENCIA":
      return resposta === true;

    case "ESCOLHA_UNICA":
      return (
        typeof resposta === "string" &&
        (campo.opcoes ?? []).includes(resposta)
      );

    case "ESCOLHA_MULTIPLA":
      return (
        Array.isArray(resposta) &&
        resposta.every(
          item =>
            typeof item === "string" &&
            (campo.opcoes ?? []).includes(item)
        ) &&
        new Set(resposta).size === resposta.length
      );

    case "TEXTO_CURTO":
      return (
        typeof resposta === "string" &&
        resposta.trim().length > 0 &&
        resposta.length <= 500
      );

    case "TEXTO_LONGO":
      return (
        typeof resposta === "string" &&
        resposta.trim().length > 0 &&
        resposta.length <= 10000
      );

    case "DATA": {
      if (
        typeof resposta !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(resposta)
      ) return false;

      const data = new Date(resposta + "T00:00:00Z");

      return (
        Number.isFinite(data.getTime()) &&
        data.toISOString().slice(0, 10) === resposta
      );
    }

    case "ANEXO":
    case "ASSINATURA":
      return false;

    default:
      return false;
  }
}
