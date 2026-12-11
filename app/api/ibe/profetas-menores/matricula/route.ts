import { MOEDA_CHECKOUT_IBE } from "@/lib/financeiro/moeda-checkout-ibe";
import { resolverMoedaMatriculaConvencional, ErroMoedaContratacao } from "@/lib/financeiro/moeda-contratacao";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { chaveCotacaoPrecoIntegral } from "@/lib/matriculas/preco-integral-curso";
import { OFERTA_PROFETAS_MENORES as oferta, cotarOfertaProfetasMenores } from "@/lib/ibe/profetas-menores-oferta";
import {
  ErroInscricaoProfetasMenores, obterTurmaProfetasMenores, validarCpfProfetasMenores,
  verificarCadastroProfetasMenores, verificarOfertaProfetasMenoresAberta,
} from "@/lib/ibe/profetas-menores-inscricao";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    verificarOfertaProfetasMenoresAberta();
    const dados = await req.json().catch(() => null);
    const nome = typeof dados?.nome === "string" ? dados.nome.trim().replace(/\s+/g, " ") : "";
    const email = typeof dados?.email === "string" ? dados.email.trim().toLowerCase() : "";
    const whatsapp = typeof dados?.whatsapp === "string" ? dados.whatsapp.replace(/\D/g, "") : "";
    const cpf = typeof dados?.cpf === "string" ? dados.cpf.replace(/\D/g, "") : "";
    if (nome.length < 3 || nome.length > 160 || /[<>\p{Cc}]/u.test(nome)) {
      throw new ErroInscricaoProfetasMenores("Informe seu nome completo.", 400);
    }
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) || email.length > 254) {
      throw new ErroInscricaoProfetasMenores("Informe um e-mail válido.", 400);
    }
    if (!/^(?:55)?\d{10,11}$/.test(whatsapp)) {
      throw new ErroInscricaoProfetasMenores("Informe seu WhatsApp com DDD.", 400);
    }
    if (!validarCpfProfetasMenores(cpf)) {
      throw new ErroInscricaoProfetasMenores("Informe um CPF válido.", 400);
    }
    if (dados?.ciente !== true) {
      throw new ErroInscricaoProfetasMenores("Leia a Política de Privacidade e confirme a ciência sobre o envio do contrato.", 400);
    }

    const turma = await obterTurmaProfetasMenores();
    if (!turma) {
      throw new ErroInscricaoProfetasMenores("As inscrições estão temporariamente indisponíveis.", 503);
    }
    await verificarCadastroProfetasMenores(prisma, { instituicaoId: turma.instituicaoId, turmaId: turma.id, email, cpf });
    verificarOfertaProfetasMenoresAberta();

    const cotacao = cotarOfertaProfetasMenores(turma.curso);
    if (dados.precoCotacao !== chaveCotacaoPrecoIntegral(cotacao)) {
      throw new ErroInscricaoProfetasMenores("O valor da inscrição mudou. Recarregue a página e confira o preço atualizado.");
    }

    // Antes de criar uma inscrição nova; não interfere em cobranças antigas.
    try { await resolverMoedaMatriculaConvencional(prisma, turma.instituicaoId, turma.cursoId, turma.poloId); }
    catch (erro) { if (erro instanceof ErroMoedaContratacao) return NextResponse.json({ error: erro.message, codigo: erro.codigo }, { status: 409 }); throw erro; }
    const externalReference = `${oferta.prefixoReferencia}${randomUUID()}`;
    await prisma.matriculaOnlineIbe.create({
      data: {
        moeda: MOEDA_CHECKOUT_IBE,
        nome, email, whatsapp, cpf, externalReference,
        instituicaoId: turma.instituicaoId, origem: oferta.origem, descricao: oferta.curso,
        valorTotal: cotacao.totalCentavos / 100,
        precoIntegralContratado: { versao: 1, cursoId: turma.cursoId, cotacao },
        disciplinasIds: JSON.stringify(turma.disciplinasIds),
        modoPagamento: "NAO_DEFINIDO", quantidadePartes: 0,
        status: "AGUARDANDO_ESCOLHA_PAGAMENTO",
      },
    });
    return NextResponse.json({ urlPagamento: `/ibe/matricula/pagamento/${externalReference}` }, { status: 201 });
  } catch (erro) {
    if (erro instanceof ErroInscricaoProfetasMenores) {
      return NextResponse.json({ error: erro.message }, { status: erro.status });
    }
    console.error("Não foi possível criar a inscrição de Profetas Menores.", erro instanceof Error ? erro.name : "Erro desconhecido");
    return NextResponse.json({ error: "Não foi possível iniciar a inscrição. Tente novamente em instantes." }, { status: 503 });
  }
}
