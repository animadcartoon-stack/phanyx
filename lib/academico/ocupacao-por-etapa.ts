export type VinculoOcupacaoAcademica = {
  turmaId: number;
  etapaNumero: number | null;
  alunoId: number;
};

export function chaveOcupacaoAcademica(
  turmaId: number,
  etapaNumero: number | null
): string {
  return `${turmaId}:${etapaNumero ?? "LEGADA"}`;
}

export function agruparOcupacaoAcademica(
  vinculos: VinculoOcupacaoAcademica[]
): Map<string, Set<number>> {
  const ocupacoes = new Map<string, Set<number>>();

  for (const vinculo of vinculos) {
    const chave = chaveOcupacaoAcademica(
      vinculo.turmaId,
      vinculo.etapaNumero
    );

    const alunos = ocupacoes.get(chave) ?? new Set<number>();

    alunos.add(vinculo.alunoId);

    ocupacoes.set(chave, alunos);
  }

  return ocupacoes;
}

export function calcularVagasAcademicas(
  capacidade: number | null,
  alunos: ReadonlySet<number>,
  alunoId?: number
): number | null {
  if (capacidade === null) return null;

  const ocupacao = alunos.size -
    (alunoId !== undefined && alunos.has(alunoId) ? 1 : 0);

  return Math.max(0, capacidade - ocupacao);
}
