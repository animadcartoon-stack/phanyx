type NotaParaIndicador = {
  nota: number | null;
  notaMaxima: number;
  notaLiberada: boolean;
};

export function percentualDaNota(nota: number | null, notaMaxima: number) {
  if (typeof nota !== "number" || !Number.isFinite(nota) ||
      !Number.isFinite(notaMaxima) || notaMaxima <= 0 || nota < 0 || nota > notaMaxima) return null;
  return (nota / notaMaxima) * 100;
}

// Indicador de leitura, não uma média oficial: cada avaliação liberada vale uma observação.
export function indicadorNotasLiberadas(notas: readonly NotaParaIndicador[]) {
  let somaPercentual = 0;
  let quantidadeLiberada = 0;
  for (const item of notas) {
    if (!item.notaLiberada) continue;
    const percentual = percentualDaNota(item.nota, item.notaMaxima);
    if (percentual === null) continue;
    somaPercentual += percentual;
    quantidadeLiberada++;
  }
  return {
    mediaPercentual: quantidadeLiberada ? somaPercentual / quantidadeLiberada : null,
    somaPercentual,
    quantidadeLiberada,
  };
}

export function notaDeProvaLiberada(item: {
  finalizada: boolean;
  notaFinal: number | null;
  mostrarNotaAoFinal?: boolean | null;
  notaDisponivelEm?: Date | string | null;
}, agora: Date) {
  return item.finalizada && typeof item.notaFinal === "number" && Number.isFinite(item.notaFinal) &&
    (item.mostrarNotaAoFinal === true ||
      (item.notaDisponivelEm != null &&
        new Date(item.notaDisponivelEm).getTime() <= agora.getTime()));
}
