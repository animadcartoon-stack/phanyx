import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function podeAdministrar(role: string) {
  return ["ADMIN", "SUPER_ADMIN"].includes(role);
}

export async function GET() {
  try {
    const usuario = await getUserFromToken();

    if (!usuario) {
      return NextResponse.json(
        { codigo: "NAO_AUTENTICADO" },
        { status: 401 }
      );
    }

    if (
      !podeAdministrar(usuario.role) ||
      !usuario.instituicaoId ||
      usuario.impersonacao
    ) {
      return NextResponse.json(
        { codigo: "SEM_PERMISSAO" },
        { status: 403 }
      );
    }

    const configuracao =
      await prisma.termoMatriculaConfiguracao.findUnique({
        where: {
          instituicaoId: usuario.instituicaoId
        },
        select: {
          habilitado: true
        }
      });

    return NextResponse.json({
      habilitado: configuracao?.habilitado ?? false
    });
  } catch {
    return NextResponse.json(
      { codigo: "ERRO_CONFIGURACAO_TERMOS" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const usuario = await getUserFromToken();

    if (!usuario) {
      return NextResponse.json(
        { codigo: "NAO_AUTENTICADO" },
        { status: 401 }
      );
    }

    if (
      !podeAdministrar(usuario.role) ||
      !usuario.instituicaoId ||
      usuario.impersonacao
    ) {
      return NextResponse.json(
        { codigo: "SEM_PERMISSAO" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);

    if (
      !body ||
      typeof body.habilitado !== "boolean"
    ) {
      return NextResponse.json(
        { codigo: "CONFIGURACAO_INVALIDA" },
        { status: 400 }
      );
    }

    const configuracao =
      await prisma.termoMatriculaConfiguracao.upsert({
        where: {
          instituicaoId: usuario.instituicaoId
        },
        create: {
          instituicaoId: usuario.instituicaoId,
          habilitado: body.habilitado
        },
        update: {
          habilitado: body.habilitado
        },
        select: {
          habilitado: true
        }
      });

    return NextResponse.json(configuracao);
  } catch {
    return NextResponse.json(
      { codigo: "ERRO_CONFIGURACAO_TERMOS" },
      { status: 500 }
    );
  }
}
