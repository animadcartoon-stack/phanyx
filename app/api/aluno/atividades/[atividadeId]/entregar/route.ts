import { filtrarVinculosAcademicosAluno } from "@/lib/academico/escopo-aluno";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuth, assertAluno } from "@/lib/auth/getAuth";
import { entregarAtividadeSchema } from "@/lib/validators/atividade";

export async function POST(
  req: NextRequest,
  ctx: { params: { atividadeId: string } }
) {
  try {
    const auth = getAuth(req);
    assertAluno(auth);

    const atividadeId = Number(ctx.params.atividadeId);

    if (!Number.isFinite(atividadeId) || atividadeId <= 0) {
      return NextResponse.json(
        { error: "Atividade inválida" },
        { status: 400 }
      );
    }

    const aluno = await prisma.aluno.findFirst({
      where: {
        userId: auth.userId,
        instituicaoId: auth.instituicaoId,
      },
      select: {
        id: true,
        instituicaoId: true,
        nome: true,
      },
    });

    if (!aluno) {
      return NextResponse.json(
        { error: "Perfil de aluno não encontrado" },
        { status: 404 }
      );
    }

    const atividade = await prisma.atividade.findFirst({
      where: {
        id: atividadeId,
        instituicaoId: auth.instituicaoId,
        status: "PUBLICADA",
      },
      select: {
        id: true,
        instituicaoId: true,
        titulo: true,
        prazo: true,
      turmaId: true,
        disciplinaId: true,
      },
    });

    if (!atividade) {
      return NextResponse.json(
        { error: "Atividade não encontrada ou indisponível" },
        { status: 404 }
      );
    }

    const vinculoOperacional =
      await prisma.itemMatricula.findFirst({
        where: {
          instituicaoId:
            auth.instituicaoId,

          turmaId:
            atividade.turmaId,

          ...(atividade.disciplinaId !== null
            ? {
                disciplinaId:
                  atividade.disciplinaId,
              }
            : {}),

          matricula: {
            alunoId:
              aluno.id,

            instituicaoId:
              auth.instituicaoId,

            status: {
              not:
                "CANCELADA",
            },

            excluidaEm:
              null,
          },
        },

        select: {
          id: true,
        },
      });

    if (vinculoOperacional && atividade.disciplinaId !== null) {
      const vinculosPermitidos =
        await filtrarVinculosAcademicosAluno(
          prisma,
          auth.instituicaoId,
          [{
            turmaId: atividade.turmaId,
            disciplinaId: atividade.disciplinaId,
          }]
        );

      if (vinculosPermitidos.length === 0) {
        return NextResponse.json(
          { error: "Oferta academica indisponivel" },
          { status: 403 }
        );
      }
    }

    if (!vinculoOperacional) {

      return NextResponse.json(
        {
          error:
            "Esta atividade n?o est? dispon?vel para esta matr?cula.",
        },
        {
          status: 403,
        }
      );
    }

    if (atividade.prazo && new Date() > new Date(atividade.prazo)) {
      return NextResponse.json(
        { error: "Prazo da atividade encerrado" },
        { status: 403 }
      );
    }

    const body = await req.json();

    const parsed = entregarAtividadeSchema.safeParse({
      texto: body?.texto ?? "",
      link: body?.link ?? "",
      arquivoUrl: body?.arquivoUrl ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const textoFinal = parsed.data.texto?.trim() || null;
    const linkFinal = parsed.data.link?.trim() || null;
    const arquivoUrl = parsed.data.arquivoUrl?.trim() || null;

    if (!textoFinal && !linkFinal && !arquivoUrl) {
      return NextResponse.json(
        { error: "Envie pelo menos texto, link ou arquivo" },
        { status: 400 }
      );
    }

    const entregaExistente = await prisma.entregaAtividade.findUnique({
  where: {
    atividadeId_alunoId: {
      atividadeId: atividade.id,
      alunoId: aluno.id,
    },
  },
});

if (entregaExistente) {
  const ultimaVersao =
    await prisma.entregaAtividadeHistorico.findFirst({
      where: {
        entregaId: entregaExistente.id,
      },
      orderBy: {
        versao: "desc",
      },
      select: {
        versao: true,
      },
    });

  await prisma.entregaAtividadeHistorico.create({
    data: {
      entregaId: entregaExistente.id,
      instituicaoId: entregaExistente.instituicaoId,
      atividadeId: entregaExistente.atividadeId,
      alunoId: entregaExistente.alunoId,

      texto: entregaExistente.texto,
      link: entregaExistente.link,
      arquivoUrl: entregaExistente.arquivoUrl,

      nota: entregaExistente.nota,
      feedback: entregaExistente.feedback,

      entregueEm: entregaExistente.entregueEm,
      corrigidaEm: entregaExistente.corrigidaEm,

      versao: (ultimaVersao?.versao || 0) + 1,
    },
  });
}

    const entrega = await prisma.entregaAtividade.upsert({
      where: {
        atividadeId_alunoId: {
          atividadeId: atividade.id,
          alunoId: aluno.id,
        },
      },
      update: {
        texto: textoFinal,
        link: linkFinal,
        arquivoUrl,
        entregueEm: new Date(),
      },
      create: {
        instituicaoId: aluno.instituicaoId,
        atividadeId: atividade.id,
        alunoId: aluno.id,
        texto: textoFinal,
        link: linkFinal,
        arquivoUrl,
      },
      include: {
        atividade: {
          select: {
            id: true,
            titulo: true,
            notaMaxima: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      message: "Atividade entregue com sucesso",
      entrega: {
        id: entrega.id,
        texto: entrega.texto,
        link: entrega.link,
        arquivoUrl: entrega.arquivoUrl,
        entregueEm: entrega.entregueEm,
        atividade: entrega.atividade,
      },
    });
  } catch (e: any) {
    console.error("ERRO AO ENTREGAR ATIVIDADE:", e);

    return NextResponse.json(
      { error: e.message || "Erro ao entregar atividade" },
      { status: 401 }
    );
  }
}
