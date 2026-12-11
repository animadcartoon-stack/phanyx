import { NextResponse } from "next/server";
import { enviarEmailRecuperacaoPixProfetasMenores } from "@/lib/email";
import { TIPO_PIX_INSTITUCIONAL } from "@/lib/financeiro/pix-checkout-institucional";
import { validarCpfProfetasMenores } from "@/lib/ibe/profetas-menores-inscricao";
import { OFERTA_PROFETAS_MENORES as oferta } from "@/lib/ibe/profetas-menores-oferta";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function respostaGenerica() {
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const dados = await req.json().catch(() => null);
  const email = typeof dados?.email === "string" ? dados.email.trim().toLowerCase() : "";
  const cpf = typeof dados?.cpf === "string" && dados.cpf.length <= 14 ? dados.cpf.replace(/\D/g, "") : "";
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 254 || !validarCpfProfetasMenores(cpf)) {
    return NextResponse.json({ error: "Informe o e-mail e o CPF da inscrição original." }, { status: 400 });
  }

  const instituicaoId = Number(process.env.IBE_INSTITUICAO_ID);
  if (!Number.isSafeInteger(instituicaoId) || instituicaoId <= 0 || process.env.VERCEL_ENV === "preview") {
    return respostaGenerica();
  }

  try {
    const agora = new Date();
    const pagamentos = await prisma.matriculaOnlineIbePagamento.findMany({
      where: {
        instituicaoRecebimentoId: instituicaoId,
        formaSolicitada: "PIX",
        status: "AGUARDANDO_PAGAMENTO",
        OR: [
          { tipoIntegracao: TIPO_PIX_INSTITUCIONAL, expiraEm: { gt: agora }, pixChaveSnapshot: { not: null } },
          { tipoIntegracao: "PLUGGY_PIX", checkoutUrl: { not: null } },
        ],
        pixEndToEndId: null,
        pagoEm: null,
        matriculaOnlineIbe: {
          instituicaoId,
          origem: oferta.origem,
          status: "AGUARDANDO_PAGAMENTO",
          matriculaGeradaId: null,
          externalReference: { startsWith: oferta.prefixoReferencia },
          email,
          cpf,
        },
      },
      select: { id: true, matriculaOnlineIbe: { select: { email: true, externalReference: true } } },
      take: 2,
    });
    if (pagamentos.length !== 1) return respostaGenerica();

    const { id, matriculaOnlineIbe } = pagamentos[0];
    const limiteReenvio = new Date(agora.getTime() - 5 * 60_000);
    const reservado = await prisma.$executeRaw`
      INSERT INTO "MatriculaOnlineIbePixReenvio" ("pagamentoId", "solicitadoEm")
      VALUES (${id}, ${agora})
      ON CONFLICT ("pagamentoId") DO UPDATE SET "solicitadoEm" = EXCLUDED."solicitadoEm"
      WHERE "MatriculaOnlineIbePixReenvio"."solicitadoEm" <= ${limiteReenvio}
    `;
    if (!reservado) return respostaGenerica();

    const linkPagamento = new URL(
      `/ibe/matricula/pagamento/${encodeURIComponent(matriculaOnlineIbe.externalReference)}`,
      "https://www.phanyx.com.br",
    );
    await enviarEmailRecuperacaoPixProfetasMenores({
      instituicaoId,
      email: matriculaOnlineIbe.email,
      linkPagamento: linkPagamento.href,
    });
  } catch (erro) {
    console.error("Falha na recuperação de Pix de Profetas Menores.", erro instanceof Error ? erro.name : "Erro");
  }

  return respostaGenerica();
}
