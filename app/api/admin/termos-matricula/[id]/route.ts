import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getUserFromToken } from '@/lib/server-auth';
import { normalizarNovoTermo } from '@/lib/termos-matricula/cadastro';
import { normalizarAplicabilidade } from '@/lib/termos-matricula/aplicabilidade';
import { validarPeriodoTermo } from '@/lib/termos-matricula/periodos-letivos';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
class ErroTermo extends Error { constructor(public codigo: string, public status: number) { super(codigo); } }
async function contexto(params: { id: string }) {
  const u = await getUserFromToken();
  if (!u) throw new ErroTermo('NAO_AUTENTICADO',401);
  if (!u.instituicaoId || u.impersonacao || !['ADMIN','SUPER_ADMIN'].includes(u.role)) throw new ErroTermo('SEM_PERMISSAO',403);
  if (!/^\d+$/.test(params.id)) throw new ErroTermo('ID_INVALIDO',400);
  const id = Number(params.id);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) throw new ErroTermo('ID_INVALIDO',400);
  return { id, instituicaoId: u.instituicaoId };
}
function erro(e: unknown) {
  if (e instanceof ErroTermo) return NextResponse.json({codigo:e.codigo},{status:e.status});
  if (e instanceof Prisma.PrismaClientKnownRequestError && ['P2034','P2002'].includes(e.code)) return NextResponse.json({codigo:'VERSAO_DESATUALIZADA'},{status:409});
  return NextResponse.json({codigo:'ERRO_TERMO'},{status:500});
}
export async function GET(_req: Request, {params}: {params:{id:string}}) {
  try {
    const where = await contexto(params);
    const termo = await prisma.termoMatricula.findFirst({where, include:{versoes:{orderBy:{numero:'desc'},include:{campos:{orderBy:{ordem:'asc'}},aplicabilidades:true}}}});
    if (!termo) throw new ErroTermo('TERMO_NAO_ENCONTRADO',404);
    return NextResponse.json({termo});
  } catch(e) { return erro(e); }
}
export async function PUT(req: Request, {params}: {params:{id:string}}) {
  try {
    const where = await contexto(params);
    const body = await req.json().catch(()=>null);
    if (!body || !['SALVAR','PUBLICAR','DESATIVAR'].includes(body.acao) || !Number.isSafeInteger(body.versaoId) || body.versaoId <= 0) throw new ErroTermo('ACAO_INVALIDA',400);
    let dados: ReturnType<typeof normalizarNovoTermo> | undefined;
    let aplic: ReturnType<typeof normalizarAplicabilidade> | undefined;
    if (body.acao === 'SALVAR') {
      try { dados = normalizarNovoTermo(body); aplic = normalizarAplicabilidade(body.aplicabilidade); } catch { throw new ErroTermo('TERMO_INVALIDO',400); }
    }
    const resultado = await prisma.$transaction(async tx => {
      // A trava por termo serializa edicoes, publicacoes e desativacoes.
      await tx.$queryRaw`SELECT "id" FROM "TermoMatricula" WHERE "id" = ${where.id} AND "instituicaoId" = ${where.instituicaoId} FOR UPDATE`;
      const termo = await tx.termoMatricula.findFirst({where,include:{versoes:{orderBy:{numero:'desc'},take:1,include:{campos:true,aplicabilidades:true}}}});
      if (!termo) throw new ErroTermo('TERMO_NAO_ENCONTRADO',404);
      const ultima = termo.versoes[0];
      if (!ultima || ultima.id !== body.versaoId) throw new ErroTermo('VERSAO_DESATUALIZADA',409);
      const instituicaoId = where.instituicaoId;
      if (body.acao === 'DESATIVAR') {
        await tx.termoMatricula.update({where:{id:termo.id},data:{ativo:false}});
        return {id:termo.id,versaoId:ultima.id,ativo:false};
      }
      if (body.acao === 'PUBLICAR') {
        if (ultima.publicadoEm) throw new ErroTermo('VERSAO_JA_PUBLICADA',409);
        if (ultima.aplicabilidades.length !== 1 || !ultima.campos.length || !ultima.conteudo.trim()) throw new ErroTermo('TERMO_INCOMPLETO',400);
        const a = ultima.aplicabilidades[0];
        let abrangencia: ReturnType<typeof normalizarAplicabilidade>;
        try {
          abrangencia = normalizarAplicabilidade({...a,cursoIds:a.cursoIds??[],poloIds:a.poloIds??[],vigenciaInicio:a.vigenciaInicio?.toISOString().slice(0,10),vigenciaFim:a.vigenciaFim?.toISOString().slice(0,10)});
        } catch { throw new ErroTermo('ABRANGENCIA_INVALIDA',400); }
        if (!await validarPeriodoTermo(tx,instituicaoId,abrangencia)) throw new ErroTermo('PERIODO_INVALIDO',400);
        if (ultima.campos.some(c=>['ANEXO','ASSINATURA'].includes(c.tipo))) throw new ErroTermo('CAMPO_AINDA_NAO_SUPORTADO',400);
        await tx.termoMatriculaVersao.update({where:{id:ultima.id},data:{publicadoEm:new Date()}});
        await tx.termoMatricula.update({where:{id:termo.id},data:{ativo:true}});
        return {id:termo.id,versaoId:ultima.id,ativo:true};
      }
      if (!dados || !aplic) throw new ErroTermo('TERMO_INVALIDO',400);
      const [cursos,polos] = await Promise.all([
        tx.curso.count({where:{instituicaoId,id:{in:aplic.cursoIds},ativo:true}}),
        tx.polo.count({where:{instituicaoId,id:{in:aplic.poloIds},ativo:true}})
      ]);
      if (cursos !== aplic.cursoIds.length || polos !== aplic.poloIds.length) throw new ErroTermo('ABRANGENCIA_INVALIDA',400);
      if (!await validarPeriodoTermo(tx,instituicaoId,aplic)) throw new ErroTermo('PERIODO_INVALIDO',400);
      // Cada salvamento cria uma versao, inclusive rascunhos: evita sobrescrita concorrente.
      const versao = await tx.termoMatriculaVersao.create({data:{instituicaoId,termoId:termo.id,numero:ultima.numero+1,conteudo:dados.conteudo}});
      await tx.termoMatriculaCampo.createMany({data:dados.campos.map((c,ordem)=>({instituicaoId,versaoId:versao.id,chave:c.chave,tipo:c.tipo,pergunta:c.pergunta,obrigatorio:c.obrigatorio,ordem,...(c.opcoes?{opcoes:c.opcoes}:{})}))});
      await tx.termoMatriculaAplicabilidade.create({data:{instituicaoId,versaoId:versao.id,...aplic}});
      // O nome do termo existente permanece fixo para preservar sua identidade historica.
      return {id:termo.id,versaoId:versao.id,ativo:termo.ativo};
    });
    return NextResponse.json(resultado);
  } catch(e) { return erro(e); }
}
