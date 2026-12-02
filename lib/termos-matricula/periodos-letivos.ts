import type { Prisma } from '@prisma/client';

export type PeriodoTermo = { periodoLetivo: string; cursoId: number | null; poloId: number | null };
export type FiltroPeriodoTermo = { cursoIds: number[]; poloIds: number[]; periodoLetivo: string | null };

// Os cadastros acadêmicos usam ano (2027) ou ano/semestre (2027.1).
// Não transformar o identificador: ele precisa coincidir com o período da matrícula.
export function periodoAcademicoValido(valor: string | null): valor is string {
  return typeof valor === 'string' && /^\d{4}(?:[.\/-][12])?$/.test(valor);
}

export function listarPeriodosTermo(registros: readonly PeriodoTermo[], cursoIds: readonly number[], poloIds: readonly number[]): string[] {
  return [...new Set(registros.filter(r => periodoAcademicoValido(r.periodoLetivo)
    && (!cursoIds.length || r.cursoId === null || cursoIds.includes(r.cursoId))
    && (!poloIds.length || r.poloId === null || poloIds.includes(r.poloId)))
    .map(r => r.periodoLetivo))].sort((a,b) => b.localeCompare(a));
}

// Não depende de matrículas existentes. Inclui períodos futuros e históricos
// cadastrados na instituição, independentemente da janela de matrícula.
export async function carregarPeriodosTermo(db: Prisma.TransactionClient, instituicaoId: number): Promise<PeriodoTermo[]> {
  const [periodos, turmas] = await Promise.all([
    db.periodoMatricula.findMany({where:{instituicaoId}, select:{periodoLetivo:true,cursoId:true,
      turmasParticipantes:{where:{instituicaoId,turma:{instituicaoId}},select:{turma:{select:{cursoId:true,poloId:true}}}}}}),
    db.turma.findMany({where:{instituicaoId,periodoLetivo:{not:null}},select:{periodoLetivo:true,cursoId:true,poloId:true},distinct:['periodoLetivo','cursoId','poloId']})
  ]);
  const registros: PeriodoTermo[] = [];
  for (const t of turmas) if (periodoAcademicoValido(t.periodoLetivo)) registros.push({periodoLetivo:t.periodoLetivo,cursoId:t.cursoId,poloId:t.poloId});
  for (const p of periodos) {
    if (!periodoAcademicoValido(p.periodoLetivo)) continue;
    if (!p.turmasParticipantes.length) registros.push({periodoLetivo:p.periodoLetivo,cursoId:p.cursoId,poloId:null});
    else for (const {turma} of p.turmasParticipantes) registros.push({periodoLetivo:p.periodoLetivo,cursoId:p.cursoId??turma.cursoId,poloId:turma.poloId});
  }
  return [...new Map(registros.map(r=>[JSON.stringify([r.periodoLetivo,r.cursoId,r.poloId]),r])).values()];
}

export async function validarPeriodoTermo(db: Prisma.TransactionClient, instituicaoId: number, filtro: FiltroPeriodoTermo): Promise<boolean> {
  if (filtro.periodoLetivo === null) return true;
  if (!periodoAcademicoValido(filtro.periodoLetivo)) return false;
  return listarPeriodosTermo(await carregarPeriodosTermo(db,instituicaoId),filtro.cursoIds,filtro.poloIds).includes(filtro.periodoLetivo);
}

export function textosPeriodoTermo(locale:string){
  if(locale.startsWith('en')) return {all:'All academic periods (no filter)',empty:'No academic periods available for these filters.',invalid:'Previous period unavailable. Select an available period or all periods before saving or publishing.'};
  if(locale.startsWith('es')) return {all:'Todos los períodos lectivos (sin filtro)',empty:'No hay períodos lectivos disponibles para estos filtros.',invalid:'Período anterior no disponible. Seleccione un período disponible o todos antes de guardar o publicar.'};
  if(locale.startsWith('fr')) return {all:'Toutes les périodes scolaires (sans filtre)',empty:'Aucune période scolaire disponible pour ces filtres.',invalid:'Période précédente indisponible. Sélectionnez une période disponible ou toutes avant de sauvegarder ou publier.'};
  return {all:'Todos os períodos letivos (sem filtro)',empty:'Nenhum período letivo disponível para estes filtros.',invalid:'Período anterior indisponível. Selecione um período disponível ou todos antes de salvar ou publicar.'};
}
