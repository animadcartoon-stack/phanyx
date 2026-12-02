export type SituacaoEtapaOferta =
  | "HISTORICA"
  | "VIGENTE"
  | "FUTURA"
  | "LEGADA";

export function situacaoEtapaOferta(
  etapaAtual: number | null | undefined,
  etapaDaDisciplina: number | null | undefined,
): SituacaoEtapaOferta {
  if (
    typeof etapaAtual !== "number" ||
    !Number.isInteger(etapaAtual) ||
    etapaAtual <= 0 ||
    typeof etapaDaDisciplina !== "number" ||
    !Number.isInteger(etapaDaDisciplina) ||
    etapaDaDisciplina <= 0
  ) {
    return "LEGADA";
  }

  if (etapaDaDisciplina < etapaAtual) {
    return "HISTORICA";
  }

  if (etapaDaDisciplina > etapaAtual) {
    return "FUTURA";
  }

  return "VIGENTE";
}

export function ofertaDisponivelParaOperacao(
  etapaAtual: number | null | undefined,
  etapaDaDisciplina: number | null | undefined,
): boolean {
  const situacao = situacaoEtapaOferta(
    etapaAtual,
    etapaDaDisciplina
  );

  return situacao === "VIGENTE" ||
    situacao === "LEGADA";
}

export function ofertaDisponivelParaConsulta(
  etapaAtual: number | null | undefined,
  etapaDaDisciplina: number | null | undefined,
): boolean {
  return situacaoEtapaOferta(
    etapaAtual,
    etapaDaDisciplina
  ) !== "FUTURA";
}
