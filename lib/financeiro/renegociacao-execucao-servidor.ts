import { Prisma, type PrismaClient } from '@prisma/client';
import { diaFinanceiro } from './desconto-pontualidade';
import { ErroEfetivacao, pedidoDaProposta, planejarEfetivacao } from './renegociacao-efetivacao';
// NUCLEO INTERNO, SEM ROTA PUBLICA. Nao chamar antes da homologacao dos consumidores.
export async function efetivarAcordoInterno(db:PrismaClient,instituicaoId:number,acordoId:string,operadorId:number){
  if(!Number.isSafeInteger(instituicaoId)||instituicaoId<=0||!Number.isSafeInteger(operadorId)||operadorId<=0||typeof acordoId!=='string'||!acordoId||acordoId.length>128)throw new ErroEfetivacao('INVALIDO');
  return db.$transaction(async tx=>{
    const operador=await tx.user.findFirst({where:{id:operadorId,instituicaoId,role:{in:['ADMIN','FINANCEIRO']}},select:{id:true,nome:true}});
    if(!operador)throw new ErroEfetivacao('SEM_PERMISSAO');
    await tx.$queryRaw`SELECT "id" FROM "AcordoRenegociacao" WHERE "id"=${acordoId} AND "instituicaoId"=${instituicaoId} FOR UPDATE`;
    const acordo=await tx.acordoRenegociacao.findFirst({where:{id:acordoId,instituicaoId},include:{vinculosEfetivacao:true}});
    if(!acordo)throw new ErroEfetivacao('NAO_ENCONTRADO');
    if(acordo.estado==='EFETIVADO')return {id:acordo.id,estado:acordo.estado,idempotente:true};
    if(acordo.vinculosEfetivacao.length)throw new ErroEfetivacao('VINCULOS_EXISTENTES');
    const pedido=pedidoDaProposta(acordo);
    const ids=pedido.origens.map(o=>o.id);
    // Trava a matricula antes dos lancamentos, na mesma ordem da geracao mensal.
    const referencias=await tx.lancamentoFinanceiro.findMany({where:{id:{in:ids},instituicaoId,alunoId:acordo.alunoId},select:{matriculaId:true}});
    const matriculaId=referencias[0]?.matriculaId;
    if(referencias.length!==ids.length||matriculaId==null||referencias.some(r=>r.matriculaId!==matriculaId))throw new ErroEfetivacao('VINCULOS_DIVERGENTES');
    await tx.$queryRaw`SELECT "id" FROM "Matricula" WHERE "id"=${matriculaId} AND "instituicaoId"=${instituicaoId} FOR UPDATE`;
    const matricula=await tx.matricula.findFirst({where:{id:matriculaId,instituicaoId,alunoId:acordo.alunoId,status:'ATIVA',canceladaEm:null,excluidaEm:null,realizadaPeloAluno:false,moeda:'BRL',organizacaoCurricular:{not:'LIVRE'}},select:{id:true,poloId:true}});
    if(!matricula)throw new ErroEfetivacao('MATRICULA_INCOMPATIVEL');
    for(const id of ids)await tx.$queryRaw`SELECT "id" FROM "LancamentoFinanceiro" WHERE "id"=${id} AND "instituicaoId"=${instituicaoId} FOR UPDATE`;
    const registros=await tx.lancamentoFinanceiro.findMany({where:{id:{in:ids},instituicaoId,alunoId:acordo.alunoId},include:{matricula:{select:{status:true,canceladaEm:true,realizadaPeloAluno:true,moeda:true}},periodoCursoLivre:{select:{id:true}},pagamentos:{select:{moeda:true,valorPago:true,instituicaoId:true,alunoId:true}},cobrancasFinanceiras:{select:{id:true},take:1},movimentosCaixa:{select:{id:true},take:1},renegociacaoVinculo:{select:{id:true}}}});
    const agora=new Date(), plano=planejarEfetivacao(acordo,registros,diaFinanceiro(agora));
    if(plano.matriculaId!==matricula.id||plano.poloId!==matricula.poloId)throw new ErroEfetivacao('VINCULOS_DIVERGENTES');
    for(const [i,o] of plano.origens.entries()){
      const atualizado=await tx.lancamentoFinanceiro.updateMany({where:{id:o.id,instituicaoId,alunoId:acordo.alunoId,matriculaId,moeda:'BRL',status:o.status as 'PENDENTE'|'ATRASADO',updatedAt:new Date(o.versao)},data:{status:'CANCELADO'}});
      if(atualizado.count!==1)throw new ErroEfetivacao('ORIGEM_ALTERADA');
      await tx.vinculoRenegociacao.create({data:{acordoId,instituicaoId,lancamentoId:o.id,papel:'ORIGEM',numero:i+1}});
    }
    for(const p of plano.novos){
      const lanc=await tx.lancamentoFinanceiro.create({data:{instituicaoId,alunoId:acordo.alunoId,matriculaId,poloId:plano.poloId,moeda:'BRL',tipo:'OUTRO',descricao:`Renegociação ${acordoId} — ${p.papel==='ENTRADA'?'Entrada':`Parcela ${p.numero}`}`,valorOriginal:p.valor,valorFinal:p.valor,valorPago:0,descontoValor:0,jurosValor:0,multaValor:0,status:'PENDENTE',vencimento:new Date(p.vencimento+'T12:00:00.000Z')}});
      await tx.vinculoRenegociacao.create({data:{acordoId,instituicaoId,lancamentoId:lanc.id,papel:p.papel,numero:p.numero}});
    }
    const fim=await tx.acordoRenegociacao.updateMany({where:{id:acordoId,instituicaoId,estado:'PROPOSTA'},data:{estado:'EFETIVADO',efetivadoEm:agora,efetivadoPorId:operador.id,efetivadoPorNome:operador.nome}});
    if(fim.count!==1)throw new ErroEfetivacao('ACORDO_ALTERADO');
    await tx.historicoCobranca.create({data:{instituicaoId,alunoId:acordo.alunoId,responsavelId:operador.id,responsavelNome:operador.nome,canal:'SISTEMA',acao:'EFETIVAR_RENEGOCIACAO',observacao:acordo.justificativa,metadata:{acordoId,moeda:'BRL',liquido:plano.liquido}}});
    return {id:acordoId,estado:'EFETIVADO',idempotente:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,maxWait:10000,timeout:30000});
}
