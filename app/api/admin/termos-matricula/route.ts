import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";
import { normalizarNovoTermo } from "@/lib/termos-matricula/cadastro";
import { normalizarAplicabilidade } from "@/lib/termos-matricula/aplicabilidade";
import { validarPeriodoTermo } from "@/lib/termos-matricula/periodos-letivos";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function autorizar() {
  const usuario = await getUserFromToken();

  if (
    !usuario ||
    !usuario.instituicaoId ||
    usuario.impersonacao ||
    !["ADMIN", "SUPER_ADMIN"].includes(usuario.role)
  ) {
    return null;
  }

  return { instituicaoId: usuario.instituicaoId };
}

export async function GET() {
  try {
    const contexto = await autorizar();

    if (!contexto) {
      return NextResponse.json(
        { codigo: "SEM_PERMISSAO" },
        { status: 403 }
      );
    }

    const termos = await prisma.termoMatricula.findMany({
      where: {
        instituicaoId: contexto.instituicaoId
      },
      orderBy: [
        { nome: "asc" },
        { id: "asc" }
      ],
      take: 200,
      include: {
        versoes: {
          orderBy: { numero: "desc" },
          take: 1,
          include: {
            campos: {
              orderBy: { ordem: "asc" }
            },
            aplicabilidades: true
          }
        }
      }
    });

    return NextResponse.json({ termos });
  } catch {
    return NextResponse.json(
      { codigo: "ERRO_LISTAR_TERMOS" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const contexto = await autorizar();

    if (!contexto) {
      return NextResponse.json(
        { codigo: "SEM_PERMISSAO" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);

    let dados: ReturnType<typeof normalizarNovoTermo>;
    let aplicabilidade: ReturnType<typeof normalizarAplicabilidade>;

    try {
      dados = normalizarNovoTermo(body);
      aplicabilidade = normalizarAplicabilidade(body.aplicabilidade);
    } catch {
      return NextResponse.json(
        { codigo: "TERMO_INVALIDO" },
        { status: 400 }
      );
    }

    const instituicaoId = contexto.instituicaoId;

    const resultado = await prisma.$transaction(async tx => {
      const [cursos, polos] = await Promise.all([
        tx.curso.count({where:{instituicaoId,id:{in:aplicabilidade.cursoIds},ativo:true}}),
        tx.polo.count({where:{instituicaoId,id:{in:aplicabilidade.poloIds},ativo:true}})
      ]);
      if(cursos!==aplicabilidade.cursoIds.length || polos!==aplicabilidade.poloIds.length) return null;
      if (!await validarPeriodoTermo(tx,instituicaoId,aplicabilidade)) return null;
      const termo = await tx.termoMatricula.create({
        data: {
          instituicaoId,
          nome: dados.nome,
          ativo: false
        }
      });

      const versao = await tx.termoMatriculaVersao.create({
        data: {
          instituicaoId,
          termoId: termo.id,
          numero: 1,
          conteudo: dados.conteudo
        }
      });

      if (dados.campos.length > 0) {
        await tx.termoMatriculaCampo.createMany({
          data: dados.campos.map((campo, ordem) => ({
            instituicaoId,
            versaoId: versao.id,
            chave: campo.chave,
            tipo: campo.tipo,
            pergunta: campo.pergunta,
            obrigatorio: campo.obrigatorio,
            ordem,
            ...(campo.opcoes
              ? { opcoes: campo.opcoes }
              : {})
          }))
        });
      }

      await tx.termoMatriculaAplicabilidade.create({
        data: {
          instituicaoId,
          versaoId: versao.id,
          ...aplicabilidade
        }
      });

      return {
        id: termo.id,
        versaoId: versao.id,
        nome: termo.nome,
        ativo: termo.ativo
      };
    });

    if(!resultado) return NextResponse.json({codigo:"ABRANGENCIA_INVALIDA"},{status:400});
    return NextResponse.json(resultado, { status: 201 });
  } catch {
    return NextResponse.json(
      { codigo: "ERRO_CADASTRAR_TERMO" },
      { status: 500 }
    );
  }
}
