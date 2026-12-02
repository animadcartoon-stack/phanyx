import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserFromToken } from "@/lib/server-auth";

function inicioDoDia(data: Date) {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function professorPodeAcessarTurmaDisciplina({
  instituicaoId,
  professorId,
  turmaId,
  disciplinaId,
}: {
  instituicaoId: number;
  professorId: number;
  turmaId: number;
  disciplinaId: number;
}) {
  const hoje = inicioDoDia(new Date());

  const vinculoTitularOuHabilitado = await prisma.turmaDisciplina.findFirst({
    where: {
      turmaId,
      disciplinaId,
      instituicaoId,
      OR: [
        { professorId },
        { professorId: null, turma: { professorId } },
        { disciplina: { professorId } },
        {
          disciplina: {
            professoresHabilitados: {
              some: { professorId },
            },
          },
        },
      ],
    },
    select: { id: true },
  });

  if (vinculoTitularOuHabilitado) return true;

  const substituicaoAtiva = await prisma.substituicaoDocente.findFirst({
    where: {
      instituicaoId,
      professorSubstitutoId: professorId,
      turmaId,
      disciplinaId,
      status: {
        notIn: ["CANCELADA", "ENCERRADA", "SUSPENSA"],
      },
      dataInicio: {
        lte: hoje,
      },
      OR: [{ dataFim: null }, { dataFim: { gte: hoje } }],
    },
    select: { id: true },
  });

  return Boolean(substituicaoAtiva);
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ turmaId: string }> }
) {
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "PROFESSOR") {
      return NextResponse.json({ error: "NAO_AUTORIZADO" }, { status: 401 });
    }

    const { turmaId: turmaIdParam } = await params;
    const turmaId = Number(turmaIdParam);

    const { searchParams } = new URL(_req.url);
    const disciplinaId = Number(searchParams.get("disciplinaId"));

    if (!Number.isFinite(turmaId) || turmaId <= 0) {
      return NextResponse.json({ error: "Turma inválida" }, { status: 400 });
    }

    const professor = await prisma.professor.findFirst({
      where: {
        userId: user.id,
        instituicaoId: user.instituicaoId,
      },
      select: { id: true },
    });

    if (!professor) {
      return NextResponse.json(
        { error: "Professor não encontrado" },
        { status: 404 }
      );
    }

  if (!Number.isFinite(disciplinaId) || disciplinaId <= 0) {
  return NextResponse.json(
    { error: "Disciplina não informada para listar aulas." },
    { status: 400 }
  );
}

const podeAcessar = await professorPodeAcessarTurmaDisciplina({
  instituicaoId: user.instituicaoId,
  professorId: professor.id,
  turmaId,
  disciplinaId,
});

if (!podeAcessar) {
  return NextResponse.json(
    { error: "Disciplina não encontrada nesta turma ou professor sem permissão" },
    { status: 403 }
  );
}

    const aulas = await prisma.aula.findMany({
      where: {
  dataEncontro: null,
  turmaId,
  instituicaoId: user.instituicaoId,
  ...(Number.isFinite(disciplinaId) && disciplinaId > 0
    ? { disciplinaId }
    : {}),
},
      orderBy: [{ ordem: "asc" }, { id: "asc" }],
    });

    return NextResponse.json(aulas);
  } catch (e: any) {
    console.error("ERRO GET AULAS DA TURMA:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao listar aulas" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ turmaId: string }> }
) {
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "PROFESSOR") {
      return NextResponse.json({ error: "NAO_AUTORIZADO" }, { status: 401 });
    }

    const { turmaId: turmaIdParam } = await params;
    const turmaId = Number(turmaIdParam);

    if (!Number.isFinite(turmaId) || turmaId <= 0) {
      return NextResponse.json({ error: "Turma inválida" }, { status: 400 });
    }

    const professor = await prisma.professor.findFirst({
      where: {
        userId: user.id,
        instituicaoId: user.instituicaoId,
      },
      select: { id: true },
    });

    if (!professor) {
      return NextResponse.json(
        { error: "Professor não encontrado" },
        { status: 404 }
      );
    }

  const turma = await prisma.turma.findFirst({
  where: {
    id: turmaId,
    instituicaoId: user.instituicaoId,
  },
  select: {
    id: true,
  },
});

    if (!turma) {
      return NextResponse.json(
        { error: "Turma não encontrada ou sem permissão" },
        { status: 404 }
      );
    }

    const body = await req.json();

    const titulo = String(body?.titulo || "").trim();
    const descricao = body?.descricao ? String(body.descricao).trim() : null;
    const duracaoMin =
      body?.duracaoMin !== undefined &&
      body?.duracaoMin !== null &&
      body?.duracaoMin !== ""
        ? Number(body.duracaoMin)
        : null;
    const videoUrl = body?.videoUrl ? String(body.videoUrl).trim() : null;
    const disciplinaId = Number(body?.disciplinaId);

if (!Number.isFinite(disciplinaId) || disciplinaId <= 0) {
  return NextResponse.json(
    { error: "Disciplina não informada para esta aula." },
    { status: 400 }
  );
}
  
    if (!titulo) {
      return NextResponse.json(
        { error: "Título é obrigatório" },
        { status: 400 }
      );
    }

    if (
      duracaoMin !== null &&
      (!Number.isFinite(duracaoMin) || duracaoMin <= 0)
    ) {
      return NextResponse.json({ error: "Duração inválida" }, { status: 400 });
    }

if (
  disciplinaId === null ||
  !Number.isFinite(disciplinaId) ||
  disciplinaId <= 0
) {
  return NextResponse.json(
    { error: "Disciplina inválida para criar a aula" },
    { status: 400 }
  );
}

const podeAcessar = await professorPodeAcessarTurmaDisciplina({
  instituicaoId: user.instituicaoId,
  professorId: professor.id,
  turmaId: turma.id,
  disciplinaId,
});

if (!podeAcessar) {
  return NextResponse.json(
    { error: "Disciplina não pertence a esta turma ou professor sem permissão" },
    { status: 403 }
  );
}

const substituicaoAtiva = await prisma.substituicaoDocente.findFirst({
  where: {
    instituicaoId: user.instituicaoId,
    professorSubstitutoId: professor.id,
    turmaId: turma.id,
    disciplinaId,
    status: "ATIVA",
  },
  select: {
    id: true,
  },
});

    const ultimaAula = await prisma.aula.findFirst({
  where: {
    dataEncontro: null,
    turmaId,
    disciplinaId,
    instituicaoId: user.instituicaoId,
  },
      orderBy: [{ ordem: "desc" }, { id: "desc" }],
    });

    const novaAula = await prisma.aula.create({
  data: {
    titulo,
    descricao,
    duracaoMin,
    videoUrl,
    instituicaoId: user.instituicaoId,
    turmaId: turma.id,
    disciplinaId,
    substituicaoDocenteId: substituicaoAtiva?.id ?? null,
    ordem: ultimaAula?.ordem ? Number(ultimaAula.ordem) + 1 : 1,
  },
});

    return NextResponse.json(novaAula, { status: 201 });
  } catch (e: any) {
    console.error("ERRO POST CRIAR AULA DA TURMA:", e);
    return NextResponse.json(
      { error: e?.message || "Erro ao criar aula" },
      { status: 500 }
    );
  }
}
