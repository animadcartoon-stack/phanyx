import { idiomaTemplateDocumento } from "@/lib/documentos/idioma-template";

type ItemHistorico = {
  turmaId?: number | null;
  disciplinaId: number;
  status?: string | null;
  disciplina?: { nome?: string | null; semestre?: number | null; cargaHoraria?: number | null } | null;
  turma?: { semestre?: string | null } | null;
};
type Resultado = { turmaId: number; disciplinaId: number; situacao: string };

export function valoresHistoricoTemplate(itens: ItemHistorico[], resultados: Resultado[], locale: string) {
  const idioma = idiomaTemplateDocumento(locale);
  const rotulos = {
    "pt-BR": ["Semestre", "Sem período informado"],
    "pt-PT": ["Semestre", "Sem período indicado"],
    "en-US": ["Semester", "Period not specified"],
    "es-ES": ["Semestre", "Período sin especificar"],
    "fr-FR": ["Semestre", "Période non indiquée"],
  }[idioma];
  const porItem = new Map(resultados.map(r => [`${r.turmaId}:${r.disciplinaId}`, r.situacao]));
  const grupos = new Map<string, Set<string>>();
  const horasAprovadas = new Map<number, number>();
  for (const item of itens) {
    const nome = item.disciplina?.nome?.trim();
    if (nome) {
      const periodo = String(item.disciplina?.semestre ?? item.turma?.semestre ?? "").trim();
      if (!grupos.has(periodo)) grupos.set(periodo, new Set());
      grupos.get(periodo)?.add(nome);
    }
    const horas = Number(item.disciplina?.cargaHoraria);
    if (horas > 0 && Number.isFinite(horas) && porItem.get(`${item.turmaId}:${item.disciplinaId}`) === "APROVADO") {
      horasAprovadas.set(item.disciplinaId, horas);
    }
  }
  const horas = Array.from(horasAprovadas.values()).reduce((total, h) => total + h, 0);
  return {
    disciplinasPorSemestre: Array.from(grupos.entries())
      .sort(([a], [b]) => a.localeCompare(b, idioma, { numeric: true }))
      .map(([periodo, nomes]) => [periodo ? `${rotulos[0]} ${periodo}` : rotulos[1], ...Array.from(nomes).map(n => `- ${n}`)].join("\n"))
      .join("\n\n") || "—",
    haTotalAprovada: horas ? `${new Intl.NumberFormat(idioma).format(horas)} h` : "—",
  };
}
