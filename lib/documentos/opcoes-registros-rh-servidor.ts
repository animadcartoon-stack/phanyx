import { prisma } from "@/lib/prisma";
import { exameCompativel, type FamiliaRegistroRh } from "./registros-rh-template";

export const statusRhInvalidos = ["ARQUIVADO", "ARQUIVADA", "CANCELADO", "CANCELADA", "EXCLUIDO", "EXCLUIDA"];

export async function listarRegistrosRhDocumento(instituicaoId: number, funcionarioId: number, tipo: string, familias: FamiliaRegistroRh[]) {
  const escopo = { instituicaoId, funcionarioId };
  const ordem = { id: "desc" as const };
  const [ferias, rescisao, exames] = await Promise.all([
    familias.includes("ferias") ? prisma.feriasRH.findMany({
      where: { ...escopo, arquivada: false, cancelada: false, status: { notIn: statusRhInvalidos, mode: "insensitive" } },
      select: { id: true, dataInicio: true, dataFim: true }, orderBy: ordem,
    }) : [],
    familias.includes("rescisao") ? prisma.rescisaoRH.findMany({
      where: { ...escopo, arquivada: false, cancelada: false, status: { notIn: statusRhInvalidos, mode: "insensitive" } },
      select: { id: true, dataDesligamento: true }, orderBy: ordem,
    }) : [],
    familias.includes("exame") ? prisma.exameMedicoRH.findMany({
      where: { ...escopo, arquivado: false, cancelado: false, OR: [{ resultado: null }, { resultado: { notIn: statusRhInvalidos, mode: "insensitive" } }] },
      select: { id: true, dataExame: true, tipo: true }, orderBy: ordem,
    }) : [],
  ]);
  return {
    ferias: ferias.map(x => ({ id: x.id, data: x.dataInicio, fim: x.dataFim })),
    rescisao: rescisao.map(x => ({ id: x.id, data: x.dataDesligamento })),
    exame: exames.filter(x => exameCompativel(tipo, x.tipo)).map(x => ({ id: x.id, data: x.dataExame })),
  };
}
