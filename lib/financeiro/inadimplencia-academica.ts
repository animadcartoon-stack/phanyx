import type { Prisma } from '@prisma/client';

// Apuracao tradicional: apenas mensalidades, sem origens substituidas e sem checkout online.
export function filtroMensalidadesAtrasadas(instituicaoId: number): Prisma.LancamentoFinanceiroWhereInput {
  return { instituicaoId, tipo: 'MENSALIDADE', status: 'ATRASADO', renegociacaoVinculo: { is: null },
    OR: [{ matriculaId: null }, { matricula: { is: { realizadaPeloAluno: false, status: { not: 'CANCELADA' }, canceladaEm: null } } }] };
}
export function idsComMensalidadesAtrasadas(registros: readonly { alunoId: number }[], limite: number): number[] {
  if (!Number.isSafeInteger(limite) || limite < 1) throw Error('LIMITE_INADIMPLENCIA_INVALIDO');
  const contagem = new Map<number, number>();
  for (const r of registros) {
    if (!Number.isSafeInteger(r.alunoId) || r.alunoId <= 0) throw Error('ALUNO_INADIMPLENCIA_INVALIDO');
    contagem.set(r.alunoId, (contagem.get(r.alunoId) ?? 0) + 1);
  }
  return Array.from(contagem).filter(([, quantidade]) => quantidade >= limite).map(([id]) => id);
}
// Nao altera estados academicos especiais; acordos efetivados exigem conferencia humana.
export function filtroAlunoParaInadimplencia(instituicaoId: number, statusAluno: 'ATIVO' | 'INADIMPLENTE'): Prisma.AlunoWhereInput {
  return { instituicaoId, statusAluno, acordosRenegociacao: { none: { instituicaoId, estado: 'EFETIVADO' } } };
}
