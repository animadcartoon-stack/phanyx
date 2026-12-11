import type { Prisma, Role } from "@prisma/client";

export const TIPO_AVISO_PIX_MATRICULA = "PIX_MATRICULA_CONFIRMADO";
const PAPEIS_FINANCEIROS: Role[] = ["ADMIN", "FINANCEIRO"];

export function filtroAvisoPixMatricula(usuarioId: number, instituicaoId?: number | null): Prisma.NotificacaoWhereInput {
  const outrosAvisos = { tipo: { not: TIPO_AVISO_PIX_MATRICULA } };
  if (instituicaoId == null) return outrosAvisos;

  return {
    OR: [
      outrosAvisos,
      {
        usuarioId,
        instituicaoId,
        usuario: { ativo: true, instituicaoId, role: { in: PAPEIS_FINANCEIROS } },
      },
    ],
  };
}

export async function registrarAvisoPixMatricula(
  db: Prisma.TransactionClient,
  { instituicaoId, nome, valorFormatado }: { instituicaoId: number; nome: string; valorFormatado: string },
) {
  const destinatarios = await db.user.findMany({
    where: { instituicaoId, ativo: true, role: { in: PAPEIS_FINANCEIROS } },
    select: { id: true },
  });
  if (!destinatarios.length) return;

  await db.notificacao.createMany({
    data: destinatarios.map(({ id }) => ({
      instituicaoId,
      usuarioId: id,
      tipo: TIPO_AVISO_PIX_MATRICULA,
      categoria: "FINANCEIRO",
      titulo: "Pix recebido e matrícula confirmada",
      descricao: `${nome} · Profetas Menores · ${valorFormatado}. Caixa online fechado.`,
      link: "/admin/financeiro/recebimentos",
    })),
  });
}
