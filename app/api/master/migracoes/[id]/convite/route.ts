import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { lerPropostaMigracao, hashConviteMigracao } from "@/lib/migracao/convite";
import { migracaoHabilitada } from "@/lib/migracao/asaas-automatico";

export const dynamic = "force-dynamic";

const responder = (dados: unknown, status = 200) =>
  NextResponse.json(dados, { status, headers: { "Cache-Control": "private, no-store" } });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const sessao = await getUserFromToken();
  if (!sessao || sessao.impersonacao) return responder({ error: "Acesso reservado ao Master." }, 401);

  const usuario = await prisma.user.findUnique({
    where: { id: sessao.id },
    select: { ativo: true, isMasterAdmin: true },
  });
  if (!usuario?.ativo || !usuario.isMasterAdmin) return responder({ error: "Acesso não permitido." }, 403);
  if (!migracaoHabilitada()) return responder({ error: "A adesão promocional ainda está desativada." }, 409);

  const proposta = lerPropostaMigracao(await req.json().catch(() => null));
  if (!proposta) return responder({ error: "Informe o plano, os itens elegíveis e as condições de polos contratadas." }, 400);

  const token = randomBytes(32).toString("hex");
  const expiraEm = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const resultado = await prisma.solicitacaoMigracaoPhanyx.updateMany({
    where: {
      id: params.id,
      status: "APROVADA",
      aprovadaEm: { not: null },
      aprovadaPorId: { not: null },
      comprovanteChave: { not: null },
      descontoPercentual: 70,
      quantidadeMensalidades: 12,
      conviteUsadoEm: null,
      adesaoInstituicaoId: null,
      assinaturaPhanyxId: null,
    },
    data: {
      conviteHash: hashConviteMigracao(token),
      conviteExpiraEm: expiraEm,
      itensElegiveis: proposta,
    },
  });
  if (resultado.count !== 1) return responder({ error: "A solicitação precisa estar aprovada e disponível para uma nova adesão." }, 409);

  // O fragmento mantém o token fora da URL enviada ao servidor e dos cabeçalhos de referência.
  return responder({ caminho: `/adesao?plano=${proposta.plano}#migracao=${token}`, expiraEm });
}
