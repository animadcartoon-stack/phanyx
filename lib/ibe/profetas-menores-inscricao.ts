import { Prisma } from "@prisma/client";
import type { MatriculaOnlineIbe } from "@prisma/client";
import { lerPrecoIntegralOnline } from "@/lib/matriculas/preco-integral-curso";
import { prisma } from "@/lib/prisma";
import { pixOpenFinanceHabilitado } from "@/lib/financeiro/pluggy-pix";
import { destinoPix, TIPO_PIX_INSTITUCIONAL } from "@/lib/financeiro/pix-checkout-institucional";
import { OFERTA_PROFETAS_MENORES as oferta, ofertaProfetasMenoresAberta } from "./profetas-menores-oferta";

export class ErroInscricaoProfetasMenores extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}

export function verificarOfertaProfetasMenoresAberta(agora = new Date()) {
  if (!ofertaProfetasMenoresAberta(agora)) {
    throw new ErroInscricaoProfetasMenores("As inscrições da promoção especial de Natal foram encerradas.", 410);
  }
  if ((!process.env.ASAAS_API_KEY || !process.env.ASAAS_WEBHOOK_TOKEN) && !pixOpenFinanceHabilitado()) {
    throw new ErroInscricaoProfetasMenores("O pagamento está temporariamente indisponível.", 503);
  }
  if (process.env.VERCEL_ENV === "preview" && process.env.ASAAS_ENV === "production") {
    throw new ErroInscricaoProfetasMenores("Esta prévia não recebe matrículas.", 503);
  }
}

export function validarCpfProfetasMenores(cpf: string) {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  const digitos = Array.from(cpf, Number);
  return [9, 10].every((indice) => {
    const soma = digitos.slice(0, indice).reduce((total, digito, posicao) => total + digito * (indice + 1 - posicao), 0);
    return (soma * 10) % 11 % 10 === digitos[indice];
  });
}

export async function obterTurmaProfetasMenores(db: Prisma.TransactionClient = prisma, exigirAtiva = true) {
  const instituicaoId = Number(process.env.IBE_INSTITUICAO_ID);
  if (!Number.isSafeInteger(instituicaoId) || instituicaoId <= 0) return null;

  const turmas = await db.turma.findMany({
    where: {
      instituicaoId,
      instituicao: { slug: oferta.slugInstituicao },
      codigo: oferta.codigoTurma,
      ...(exigirAtiva && { ativa: true, statusTurma: { in: ["A_INICIAR", "ATIVA"] } }),
      polo: { instituicaoId, codigo: oferta.codigoPolo, ...(exigirAtiva && { ativo: true }) },
      curso: {
        instituicaoId,
        codigo: oferta.codigoCurso,
        ...(exigirAtiva && { ativo: true, excluidoEm: null }),
      },
    },
    select: {
      id: true, instituicaoId: true, cursoId: true, poloId: true,
      curso: { select: { precoIntegral: true, valorMatricula: true } },
      etapaNumero: true, modalidade: true, periodoLetivo: true,
      organizacaoCurricular: true, capacidadeMaxima: true, dataInicio: true,
      disciplinas: { select: { instituicaoId: true, disciplina: {
        select: { id: true, codigo: true, ativo: true, instituicaoId: true, cargaHoraria: true },
      } } },
    },
    take: 2,
  });

  const turma = turmas[0];
  if (turmas.length !== 1 || !turma.cursoId || !turma.poloId) return null;

  const disciplinasIds: number[] = [];
  for (const { codigo } of oferta.modulos) {
    const [vinculo, duplicado] = turma.disciplinas.filter(({ disciplina, instituicaoId: vinculoId }) => (
      vinculoId === instituicaoId && disciplina.instituicaoId === instituicaoId &&
      disciplina.codigo?.trim() === codigo && disciplina.cargaHoraria === 64 && (!exigirAtiva || disciplina.ativo)
    ));
    if (!vinculo || duplicado) return null;
    disciplinasIds.push(vinculo.disciplina.id);
  }

  return { ...turma, cursoId: turma.cursoId, poloId: turma.poloId, disciplinasIds };
}

export async function verificarCadastroProfetasMenores(
  db: Prisma.TransactionClient,
  dados: { instituicaoId: number; email: string; cpf: string; turmaId: number },
) {
  const user = await db.user.findUnique({ where: { email: dados.email }, include: { aluno: true } });
  const aluno = user?.aluno;
  if (user && (user.instituicaoId !== dados.instituicaoId || user.role !== "ALUNO" || !user.ativo)) {
    throw new ErroInscricaoProfetasMenores("Não foi possível usar este cadastro. Procure a secretaria do IBE.");
  }
  if (aluno && (!aluno.ativo || aluno.instituicaoId !== dados.instituicaoId || (aluno.cpf && aluno.cpf.replace(/\D/g, "") !== dados.cpf))) {
    throw new ErroInscricaoProfetasMenores("Não foi possível usar este cadastro. Procure a secretaria do IBE.");
  }
  const cpfFormatado = dados.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  const outroAluno = await db.aluno.findFirst({
    where: {
      instituicaoId: dados.instituicaoId,
      cpf: { in: [dados.cpf, cpfFormatado] },
      ...(aluno && { id: { not: aluno.id } }),
    },
    select: { id: true },
  });
  if (outroAluno) {
    throw new ErroInscricaoProfetasMenores("Use os dados do cadastro existente ou procure a secretaria do IBE.");
  }
  if (aluno && await db.matricula.count({
    where: { instituicaoId: dados.instituicaoId, alunoId: aluno.id, turmaPrincipalId: dados.turmaId, excluidaEm: null, canceladaEm: null, status: { not: "CANCELADA" } },
  })) {
    throw new ErroInscricaoProfetasMenores("Já existe uma matrícula nesta turma para o cadastro informado.");
  }
  return user;
}

export async function reservarVagaProfetasMenores(
  preMatricula: MatriculaOnlineIbe,
  contaPix?: { id: number; updatedAt: Date },
  contaOpenFinance?: { id: number; updatedAt: Date; contaExternaId: string | null },
) {
  await prisma.$transaction(async (db) => {
    const turma = await obterTurmaProfetasMenores(db);
    const precoRegistrado = lerPrecoIntegralOnline(preMatricula.precoIntegralContratado, preMatricula.valorTotal);
    if (!turma || turma.instituicaoId !== preMatricula.instituicaoId || JSON.stringify(turma.disciplinasIds) !== preMatricula.disciplinasIds ||
        (preMatricula.precoIntegralContratado && precoRegistrado?.cursoId !== turma.cursoId)) {
      throw new ErroInscricaoProfetasMenores("A turma está temporariamente indisponível.", 503);
    }
    await db.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(${turma.instituicaoId}::int, ${turma.id}::int)`;
    const agora = new Date();
    verificarOfertaProfetasMenoresAberta(agora);
    await verificarCadastroProfetasMenores(db, { instituicaoId: turma.instituicaoId, turmaId: turma.id, email: preMatricula.email, cpf: preMatricula.cpf ?? "" });

    const reservas: Prisma.MatriculaOnlineIbeWhereInput = {
      instituicaoId: turma.instituicaoId,
      origem: oferta.origem,
      id: { not: preMatricula.id },
      OR: [
        { status: { in: ["AGUARDANDO_COMPENSACAO", "EM_CONCILIACAO"] }, matriculaGeradaId: null },
        { status: { in: ["PREPARANDO_PAGAMENTO", "AGUARDANDO_PAGAMENTO"] }, vencimentoEscolhido: { gt: agora } },
        { status: "AGUARDANDO_PAGAMENTO", pagamentos: { some: { tipoIntegracao: "PLUGGY_PIX", status: "AGUARDANDO_PAGAMENTO" } } },
      ],
    };
    const reservaExistente = await db.matriculaOnlineIbe.count({
      where: { ...reservas, AND: [{ OR: [{ cpf: preMatricula.cpf }, { email: preMatricula.email }] }] },
    });
    if (reservaExistente) {
      throw new ErroInscricaoProfetasMenores(contaPix || contaOpenFinance
        ? "Já existe um pagamento em andamento para este cadastro. Se você perdeu o link do Pix, escolha Recuperar link do Pix."
        : "Já existe um pagamento em andamento para este cadastro. Retome pela página de pagamento que você abriu.");
    }

    const ocupadas = await db.matricula.count({ where: {
      instituicaoId: turma.instituicaoId, turmaPrincipalId: turma.id, excluidaEm: null, canceladaEm: null, status: { not: "CANCELADA" },
    } });
    const reservadas = await db.matriculaOnlineIbe.count({ where: reservas });
    if (!turma.capacidadeMaxima || ocupadas + reservadas >= turma.capacidadeMaxima) {
      throw new ErroInscricaoProfetasMenores("As vagas disponíveis estão preenchidas ou reservadas. Tente novamente mais tarde.");
    }

    // O destino é revalidado sob bloqueio e congelado no pedido; não é aceito do navegador.
    let dadosPix: ReturnType<typeof destinoPix> = null;
    if (contaPix) {
      await db.$queryRaw`SELECT 1 FROM "ContaFinanceiraInstituicao" WHERE id = ${contaPix.id} AND "instituicaoId" = ${turma.instituicaoId} FOR UPDATE`;
      const conta = await db.contaFinanceiraInstituicao.findFirst({where:{id:contaPix.id,instituicaoId:turma.instituicaoId,updatedAt:contaPix.updatedAt}});
      dadosPix=destinoPix(conta ?? undefined,turma.instituicaoId);
      if(!dadosPix)throw new ErroInscricaoProfetasMenores("A configuração PIX da instituição mudou ou está incompleta. Atualize a página.");
    }
    if (contaOpenFinance) {
      await db.$queryRaw`SELECT 1 FROM "ContaFinanceiraInstituicao" WHERE id = ${contaOpenFinance.id} AND "instituicaoId" = ${turma.instituicaoId} FOR UPDATE`;
      const conta = await db.contaFinanceiraInstituicao.findFirst({ where: {
        id: contaOpenFinance.id, instituicaoId: turma.instituicaoId, updatedAt: contaOpenFinance.updatedAt,
        ativa: true, padraoRecebimentos: true, provedor: "MANUAL", ambienteIntegracao: "PRODUCAO",
        contaExternaId: contaOpenFinance.contaExternaId,
      } });
      if (!conta) throw new ErroInscricaoProfetasMenores("A conta de recebimento mudou. Atualize a página.");
    }
    const vencimento = new Date(contaPix ? Math.min(agora.getTime()+24*60*60_000,Date.parse(oferta.terminaEm)) : agora.getTime()+(oferta.minutosCheckout+10)*60_000);
    const reserva = await db.matriculaOnlineIbe.updateMany({
      where: { id: preMatricula.id, status: "AGUARDANDO_ESCOLHA_PAGAMENTO", quantidadePartes: 0 },
      data: {
        status: contaPix ? "AGUARDANDO_PAGAMENTO" : "PREPARANDO_PAGAMENTO", modoPagamento: "UNICO", quantidadePartes: 1,
        vencimentoEscolhido: vencimento,
      },
    });
    if (reserva.count !== 1) {
      throw new ErroInscricaoProfetasMenores("O pagamento desta matrícula já está sendo preparado.");
    }
    if(contaPix && dadosPix) await db.matriculaOnlineIbePagamento.create({data:{matriculaOnlineIbeId:preMatricula.id,ordem:1,tipoIntegracao:TIPO_PIX_INSTITUCIONAL,formaSolicitada:"PIX",valor:preMatricula.valorTotal,status:"AGUARDANDO_PAGAMENTO",externalReference:preMatricula.externalReference+"_PIX1",expiraEm:vencimento,instituicaoRecebimentoId:turma.instituicaoId,contaRecebimentoId:contaPix.id,moedaRecebimento:"BRL",...dadosPix}});
  });
}
