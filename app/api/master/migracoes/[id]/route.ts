import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const responder = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const sessao = await getUserFromToken();
    if (!sessao || sessao.impersonacao) return responder({ error: "Não autenticado como Master." }, 401);
    const usuario = await prisma.user.findUnique({
      where: { id: sessao.id }, select: { id: true, ativo: true, isMasterAdmin: true },
    });
    if (!usuario?.ativo || !usuario.isMasterAdmin) return responder({ error: "Acesso não permitido." }, 403);
    if (Number(req.headers.get("content-length") || 0) > 16000) return responder({ error: "Dados excedem o limite permitido." }, 413);
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return responder({ error: "JSON inválido." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return responder({ error: "Dados inválidos." }, 400);
    const decisao = body.decisao === "APROVAR" ? "APROVADA" : body.decisao === "REPROVAR" ? "REPROVADA" : null;
    const motivoDecisao = typeof body.motivoDecisao === "string" ? body.motivoDecisao.trim().slice(0, 2000) : "";
    const chaveInformada = typeof body.comprovanteChave === "string" ? body.comprovanteChave.trim() : "";
    if (!decisao || motivoDecisao.length < 10) return responder({ error: "Informe a decisão e uma justificativa de pelo menos 10 caracteres." }, 400);
    if (chaveInformada && (chaveInformada.length > 500 || chaveInformada.includes("://") || chaveInformada.includes("..") || !/^[\w./-]+$/.test(chaveInformada))) {
      return responder({ error: "Referência de comprovante inválida. Não informe URLs públicas." }, 400);
    }
    const atual = await prisma.solicitacaoMigracaoPhanyx.findUnique({
      where: { id: params.id }, select: { id: true, status: true, comprovanteChave: true },
    });
    if (!atual) return responder({ error: "Solicitação não encontrada." }, 404);
    if (atual.status !== "PENDENTE") return responder({ error: "Solicitação já decidida. Não é possível decidir duas vezes." }, 409);
    const chave = chaveInformada || atual.comprovanteChave || "";
    if (decisao === "APROVADA" && !chave) return responder({ error: "Registre uma referência interna ao comprovante antes de aprovar." }, 400);
    const resultado = await prisma.solicitacaoMigracaoPhanyx.updateMany({
      where: { id: atual.id, status: "PENDENTE" },
      data: {
        status: decisao,
        motivoDecisao,
        comprovanteChave: chave || null,
        ...(decisao === "APROVADA" ? { aprovadaEm: new Date(), aprovadaPorId: usuario.id } : {}),
      },
    });
    if (resultado.count !== 1) return responder({ error: "Solicitação alterada simultaneamente; atualize a tela." }, 409);
    const registro = await prisma.solicitacaoMigracaoPhanyx.findUnique({
      where: { id: atual.id }, select: { id: true, status: true, aprovadaEm: true, aprovadaPorId: true },
    });
    // Não altera AssinaturaPhanyx, não chama Asaas, não ativa benefício automaticamente.
    return responder({ ok: true, registro, cobrancaAlterada: false });
  } catch (error) {
    console.error("Erro na análise comercial de migração:", error instanceof Error ? error.name : "Falha desconhecida");
    return responder({ error: "Falha ao registrar decisão comercial." }, 500);
  }
}
