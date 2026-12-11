import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { listarRegistrosRhDocumento } from "@/lib/documentos/opcoes-registros-rh-servidor";
import { paisRhInternacional, requisitosRegistroRh } from "@/lib/documentos/registros-rh-template";

export async function GET(req: Request) {
  const user = await getUserFromToken();
  if (user?.role !== "ADMIN") return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const params = new URL(req.url).searchParams;
  const templateId = Number(params.get("templateId"));
  const funcionarioId = Number(params.get("funcionarioId"));
  if (!Number.isSafeInteger(templateId) || templateId <= 0 || !Number.isSafeInteger(funcionarioId) || funcionarioId <= 0) {
    return NextResponse.json({ error: "Seleção inválida" }, { status: 400 });
  }
  const instituicaoId = user.instituicaoId;
  const [template, funcionario, config] = await Promise.all([
    prisma.documentoTemplate.findFirst({ where: { id: templateId, instituicaoId, ativo: true }, select: { tipo: true, contexto: true, conteudo: true } }),
    prisma.funcionario.findFirst({ where: { id: funcionarioId, instituicaoId }, select: { id: true } }),
    prisma.configuracaoInstituicao.findUnique({ where: { instituicaoId }, select: { paisCodigo: true, moedaPadrao: true } }),
  ]);
  if (!template || !funcionario || !["funcionario", "professor", "rh"].includes(template.contexto?.trim().toLowerCase() ?? "")) {
    return NextResponse.json({ error: "Modelo ou funcionário não disponível" }, { status: 404 });
  }
  const tags = Array.from(template.conteudo.matchAll(/{{\s*([\w]+)\s*}}/g), m => m[1]);
  const requisitos = requisitosRegistroRh(template.tipo, tags);
  const opcoes = await listarRegistrosRhDocumento(instituicaoId, funcionarioId, template.tipo, requisitos.familias);
  return NextResponse.json({
    opcoes, requisitos, internacional: paisRhInternacional(config?.paisCodigo, config?.moedaPadrao),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
