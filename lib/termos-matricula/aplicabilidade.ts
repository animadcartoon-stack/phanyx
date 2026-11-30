export function normalizarAplicabilidade(valor: unknown) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) throw new Error('APLICABILIDADE_INVALIDA');
  const v = valor as Record<string, unknown>;
  const publico = v.publico;
  if (publico !== 'TODOS' && publico !== 'MENORES' && publico !== 'MAIORES') throw new Error('PUBLICO_INVALIDO');
  if (typeof v.matricula !== 'boolean' || typeof v.rematricula !== 'boolean' || (!v.matricula && !v.rematricula)) throw new Error('FLUXO_INVALIDO');
  function ids(x: unknown): number[] {
    if (!Array.isArray(x) || x.length > 500 || x.some(i => typeof i !== 'number' || !Number.isSafeInteger(i) || i <= 0 || i > 2147483647) || new Set(x).size !== x.length) throw new Error('IDS_INVALIDOS');
    return x;
  }
  function data(x: unknown): Date | null {
    if (x === null || x === undefined || x === '') return null;
    if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(x)) throw new Error('DATA_INVALIDA');
    const d = new Date(x+'T00:00:00Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== x) throw new Error('DATA_INVALIDA');
    return d;
  }
  const vigenciaInicio = data(v.vigenciaInicio), vigenciaFim = data(v.vigenciaFim);
  if (vigenciaInicio && vigenciaFim && vigenciaInicio > vigenciaFim) throw new Error('VIGENCIA_INVALIDA');
  if (v.periodoLetivo != null && (typeof v.periodoLetivo !== 'string' || v.periodoLetivo.length > 100)) throw new Error('PERIODO_INVALIDO');
  return { publico, matricula: v.matricula, rematricula: v.rematricula, cursoIds: ids(v.cursoIds), poloIds: ids(v.poloIds), periodoLetivo: typeof v.periodoLetivo === 'string' ? v.periodoLetivo.trim() || null : null, vigenciaInicio, vigenciaFim };
}
