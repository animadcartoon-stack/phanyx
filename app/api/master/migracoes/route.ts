import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { migracaoHabilitada } from "@/lib/migracao/asaas-automatico";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const responder = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

async function obterMaster() {
  const sessao = await getUserFromToken();
  if (!sessao || sessao.impersonacao) return { erro: responder({ error: "Não autenticado como Master." }, 401), id: null };
  const usuario = await prisma.user.findUnique({
    where: { id: sessao.id },
    select: { id: true, ativo: true, isMasterAdmin: true },
  });
  if (!usuario?.ativo || !usuario.isMasterAdmin) {
    return { erro: responder({ error: "Sem permissão de Master." }, 403), id: null };
  }
  return { erro: null, id: usuario.id };
}

function validarCnpj(valor: unknown): string | null {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (!/^\d{14}$/.test(digitos) || /^(\d)\1{13}$/.test(digitos)) return null;
  const calcular = (parte: string, pesos: number[]) => {
    const soma = pesos.reduce((acc, peso, i) => acc + Number(parte[i]) * peso, 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  const primeiro = calcular(digitos.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const segundo = calcular(digitos.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return Number(digitos[12]) === primeiro && Number(digitos[13]) === segundo ? digitos : null;
}

const campo = (v: unknown, tamanho: number) => typeof v === "string" ? v.trim().slice(0, tamanho) : "";
const provaValida = (v: string) => !v || (v.length <= 500 && !v.includes("://") && !v.includes("..") && /^[\w./-]+$/.test(v));

export async function GET(req: Request) {
  try {
    const master = await obterMaster();
    if (master.erro) return master.erro;
    const status = new URL(req.url).searchParams.get("status")?.toUpperCase() || "";
    const permitidos = ["PENDENTE", "APROVADA", "REPROVADA", "ATIVA", "ENCERRADA", "CANCELADA"];
    if (status && !permitidos.includes(status)) return responder({ error: "Filtro inválido." }, 400);
    const registros = await prisma.solicitacaoMigracaoPhanyx.findMany({
      where: status ? { status } : {},
      select: {
        id: true, cnpj: true, nomeInstituicao: true, emailContato: true,
        sistemaAnterior: true, status: true, comprovanteChave: true,
        motivoDecisao: true, aprovadaEm: true, aprovadaPorId: true,
        descontoPercentual: true, quantidadeMensalidades: true,
        assinaturaPhanyxId: true, createdAt: true,
        adesaoInstituicaoId: true, conviteExpiraEm: true, conviteUsadoEm: true,
        ultimaSincronizacaoEm: true, ultimoErroSincronizacao: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return responder({ registros, automacaoHabilitada: migracaoHabilitada() });
  } catch (error) {
    console.error("Erro ao consultar solicitações de migração:", error instanceof Error ? error.name : "Falha desconhecida");
    return responder({ error: "Não foi possível consultar as solicitações." }, 500);
  }
}

// Cadastro interno pela equipe Master. O pedido público e o upload privado são etapas separadas.
export async function POST(req: Request) {
  try {
    const master = await obterMaster();
    if (master.erro) return master.erro;
    if (Number(req.headers.get("content-length") || 0) > 16000) return responder({ error: "Dados excedem o limite permitido." }, 413);
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return responder({ error: "JSON inválido." }, 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return responder({ error: "Dados inválidos." }, 400);
    const cnpj = validarCnpj(body.cnpj);
    const nomeInstituicao = campo(body.nomeInstituicao, 200);
    const emailContato = campo(body.emailContato, 200).toLowerCase();
    const sistemaAnterior = campo(body.sistemaAnterior, 160);
    const comprovanteChave = campo(body.comprovanteChave, 500);
    if (!cnpj || !nomeInstituicao || !sistemaAnterior || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailContato)) {
      return responder({ error: "Informe CNPJ válido, instituição, e-mail e sistema anterior." }, 400);
    }
    if (!provaValida(comprovanteChave)) return responder({ error: "Informe somente uma chave interna privada de comprovante, nunca URL pública." }, 400);
    const cadastro = await prisma.solicitacaoMigracaoPhanyx.create({
      data: {
        cnpj, nomeInstituicao, emailContato, sistemaAnterior,
        comprovanteChave: comprovanteChave || null,
        status: "PENDENTE", descontoPercentual: 70, quantidadeMensalidades: 12,
      },
      select: { id: true, status: true, createdAt: true },
    });
    return responder({ ok: true, cadastro }, 201);
  } catch (error) {
    const prismaCode = (error as { code?: string })?.code;
    if (prismaCode === "P2002") return responder({ error: "Já há uma solicitação vigente para este CNPJ." }, 409);
    console.error("Erro ao registrar solicitação de migração:", error instanceof Error ? error.name : "Falha desconhecida");
    return responder({ error: "Não foi possível cadastrar a solicitação." }, 500);
  }
}
