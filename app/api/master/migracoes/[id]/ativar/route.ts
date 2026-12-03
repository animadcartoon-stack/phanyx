import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { executarPromocaoMigracao, migracaoHabilitada, modoExecucaoMigracao } from "@/lib/migracao/asaas-automatico";

export const dynamic = "force-dynamic";
const responder = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  if (!migracaoHabilitada()) return responder({ error: "Automação desativada. Requer autorização explícita do ambiente financeiro." }, 403);
  const sessao = await getUserFromToken();
  if (!sessao || sessao.impersonacao) return responder({ error: "Master não autenticado." }, 401);
  const master = await prisma.user.findUnique({ where: { id: sessao.id }, select: { ativo: true, isMasterAdmin: true } });
  if (!master?.ativo || !master.isMasterAdmin) return responder({ error: "Sem permissão." }, 403);
  if (!/^[a-z0-9]{12,40}$/i.test(params.id)) return responder({ error: "ID inválido." }, 400);
  let corpo: Record<string, unknown>;
  try { corpo = (await req.json()) as Record<string, unknown>; } catch { return responder({ error: "JSON inválido." }, 400); }
  const itens = corpo?.itensElegiveis;
  const elegiveis = itens && typeof itens === "object" && !Array.isArray(itens) ? itens as Record<string, unknown> : null;
  if (!elegiveis || !["base", "alunos", "polos"].every(k => typeof elegiveis[k] === "boolean") || !["base", "alunos", "polos"].some(k => elegiveis[k] === true)) {
    return responder({ error: "Informe exatamente os componentes elegíveis aprovados no contrato." }, 400);
  }
  try {
    const s = await prisma.solicitacaoMigracaoPhanyx.findUnique({ where: { id: params.id } });
    if (!s || s.status !== "APROVADA" || !s.aprovadaEm || !s.aprovadaPorId || !s.comprovanteChave) {
      return responder({ error: "Solicitação não aprovada ou sem evidência." }, 409);
    }
    const adesao = await prisma.adesaoInstituicao.findFirst({
      where: { cpfCnpj: s.cnpj, email: s.emailContato, instituicaoId: { not: null } },
      orderBy: { createdAt: "desc" }, select: { id: true, instituicaoId: true },
    });
    if (!adesao?.instituicaoId) return responder({ error: "Adesão correspondente ao CNPJ e e-mail não encontrada." }, 409);
    const assinatura = await prisma.assinaturaPhanyx.findUnique({ where: { instituicaoId: adesao.instituicaoId } });
    if (!assinatura || assinatura.adesaoInstituicaoId !== adesao.id || !assinatura.asaasSubscriptionId || !assinatura.asaasCustomerId || assinatura.asaasCycle !== "MONTHLY" || !assinatura.primeiraCobrancaEm) {
      return responder({ error: "Assinatura mensal e adesão não conferem." }, 409);
    }
    const primeiro = assinatura.primeiraCobrancaEm;
    if (primeiro.getTime() <= Date.now() + 7 * 24 * 3600 * 1000) {
      return responder({ error: "Ativação muito próxima do primeiro vencimento. Exige revisão do financeiro." }, 409);
    }
    const concorrente = await prisma.solicitacaoMigracaoPhanyx.findFirst({
      where: { assinaturaPhanyxId: assinatura.id, status: { in: ["ATIVA", "APROVADA"] }, id: { not: s.id } }, select: { id: true },
    });
    if (concorrente) return responder({ error: "Assinatura já vinculada a outra promoção." }, 409);
    const alteracao = await prisma.solicitacaoMigracaoPhanyx.updateMany({
      where: { id: s.id, status: "APROVADA", assinaturaPhanyxId: null, adesaoInstituicaoId: null, conviteUsadoEm: null },
      data: {
        status: "ATIVA", assinaturaPhanyxId: assinatura.id, conviteHash: null, conviteExpiraEm: null,
        adesaoInstituicaoId: adesao.id, primeiraCobrancaEm: primeiro,
        itensElegiveis: { base: elegiveis.base as boolean, alunos: elegiveis.alunos as boolean, polos: elegiveis.polos as boolean },
      },
    });
    if (alteracao.count !== 1) return responder({ error: "Promoção alterada simultaneamente." }, 409);
    // Primeira conciliação antes de responder: evita deixar a assinatura no valor integral sem aviso.
    const result = await executarPromocaoMigracao(s.id);
    if (!result.ok) return responder({ ok: false, status: "ATIVA_COM_PENDENCIA", error: "Não foi possível conciliar a cobrança promocional no Asaas; revise antes de prosseguir.", codigo: result.observacao }, 409);
    return responder({ ok: true, status: "ATIVA", modo: modoExecucaoMigracao(), alteracoesAsaas: result.alteracoes });
  } catch (e) {
    console.error("Ativação promocional falhou", e instanceof Error ? e.name : "erro");
    return responder({ error: "Ativação não concluída. Revise a assinatura." }, 503);
  }
}
