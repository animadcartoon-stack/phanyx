type DisciplinaGrade = {
  id: number;
  cursoId?: number | null;
  semestre?: number | null;
  ativo?: boolean;
};

type EtapaGrade = {
  id: number;
  numero: number;
  disciplinas: { disciplinaId: number }[];
};

export function disciplinasPendentesDaEtapa<T extends DisciplinaGrade>(
  disciplinas: T[],
  etapas: EtapaGrade[],
  cursoId: number,
  etapaId: number,
): T[] {
  const etapa = etapas.find(e => e.id === etapaId);
  if (!etapa) return [];

  const vinculadas = new Set(
    etapas.flatMap(e => e.disciplinas.map(d => d.disciplinaId))
  );

  return disciplinas.filter(d =>
    d.ativo !== false &&
    d.cursoId === cursoId &&
    d.semestre === etapa.numero &&
    !vinculadas.has(d.id)
  );
}

export function adicionarPendenciasGrade(
  selecionadas: number[],
  pendentes: number[],
): number[] {
  return [...new Set([...selecionadas, ...pendentes])];
}
