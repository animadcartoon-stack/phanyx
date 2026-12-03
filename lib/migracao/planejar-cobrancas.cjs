'use strict';
/**
 * PHANYX — reconciliador de cobrança PROMOCIONAL (sem I/O).
 * Nenhum acesso ao banco, à rede ou ao Asaas. Entradas devem ser obtidas em
 * serviços autenticados e confiáveis; este módulo nunca concede aprovação.
 * Calcula propostas de ação; a execução transacional virá em outra etapa.
 */
const { addMonthsYYYYMMDD, parseData } = require('../regras-migracao.cjs');
const TOTAL_CICLOS = 12;
const PERCENTUAL = 70;
const PENDENTES_EDITAVEIS = new Set(['PENDING']);
const PAGOS = new Set(['CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH']);
const VALIDOS = new Set(['PENDING', 'OVERDUE', 'CONFIRMED', 'RECEIVED', 'RECEIVED_IN_CASH', 'REFUNDED', 'REFUND_REQUESTED', 'CHARGEBACK_REQUESTED', 'CHARGEBACK_DISPUTE', 'DELETED', 'CANCELLED', 'DUNNING_REQUESTED', 'DUNNING_RECEIVED']);
function inteiros(v,campo) { if (!Number.isSafeInteger(v) || v < 0) throw Error(`${campo}: valor deve ser inteiro em centavos não negativos`); return v; }
function dataCivil(data) { return parseData(data).toISOString().slice(0,10); }
function exigirTexto(v,campo) { if(typeof v!=='string'||!v.trim()) throw Error(`${campo}: obrigatório`);return v.trim(); }
function cobrar(comps, elegiveis, ciclo) {
  if (!comps || typeof comps!=='object') throw Error('Componentes obrigatórios');
  if (!elegiveis || typeof elegiveis!=='object' || !['base','alunos','polos'].every(k=>typeof elegiveis[k]==='boolean')) throw Error('Itens elegíveis não foram definidos em contrato');
  const campos=['base','alunos','polos'];
  const regular=campos.reduce((acc,k)=>acc+inteiros(comps[k],k),0);
  if(!Number.isSafeInteger(regular)) throw Error('Valor regular excessivo');
  const baseElegivel=campos.reduce((acc,k)=>acc+(elegiveis[k]?comps[k]:0),0);
  if(!Number.isSafeInteger(baseElegivel)) throw Error('Base elegível excessiva');
  const promocional=ciclo<=TOTAL_CICLOS;
  const abatimento=promocional?Math.round(baseElegivel*PERCENTUAL/100):0;
  return {regular,abatimento,pagar:regular-abatimento,percentual:promocional?PERCENTUAL:0};
}
function planejarCobrancas({ solicitacao, assinatura, pagamentos, componentesCentavos, itensElegiveis, historicoCiclos = [] }) {
  const problemas = [];
  const acoes = [];
  if (!solicitacao || !assinatura) return {seguro:false,problemas:['SOLICITACAO_OU_ASSINATURA_AUSENTE'],acoes:[]};
  const status=String(solicitacao.status||'');
  // APROVADA indica analise encerrada, mas nao libera debitos: exige vinculacao/ativacao confiavel.
  if (status!=='ATIVA') problemas.push('PROMOCAO_AINDA_NAO_ATIVADA');
  if (!solicitacao.aprovadaEm || !solicitacao.aprovadaPorId || !solicitacao.comprovanteChave) problemas.push('APROVACAO_SEM_EVIDENCIA');
  if (!solicitacao.assinaturaPhanyxId || solicitacao.assinaturaPhanyxId !== assinatura.id) problemas.push('VINCULO_ASSINATURA_INVALIDO');
  if (!assinatura.asaasSubscriptionId) problemas.push('ID_ASSINATURA_ASAAS_AUSENTE');
  if (solicitacao.descontoPercentual !== 70 || solicitacao.quantidadeMensalidades !== 12) problemas.push('POLITICA_NAO_SUPORTADA');
  if (assinatura.asaasCycle !== 'MONTHLY') problemas.push('ASSINATURA_NAO_MENSAL');
  let primeiro='';
  try { primeiro=dataCivil(solicitacao.primeiraCobrancaEm); }
  catch { problemas.push('PRIMEIRO_VENCIMENTO_INVALIDO'); }
  if (Array.isArray(pagamentos)===false) problemas.push('COBRANCAS_NAO_CARREGADAS');
  if (!itensElegiveis || typeof itensElegiveis!=='object' || !['base','alunos','polos'].every(k=>typeof itensElegiveis[k]==='boolean')) problemas.push('ITENS_ELEGIVEIS_INDEFINIDOS');
  if (!Array.isArray(historicoCiclos)) problemas.push('HISTORICO_INVALIDO');
  if (problemas.length) return {seguro:false,problemas,acoes};
  const historicoPorNumero = new Map();
  for(const h of historicoCiclos) {
    if(!h || !Number.isSafeInteger(h.numeroCiclo) || h.numeroCiclo<1 ||
      (h.asaasPaymentId !== null && h.asaasPaymentId !== undefined && typeof h.asaasPaymentId !== 'string') ||
      !Number.isSafeInteger(h.valorCobradoCentavos) || h.valorCobradoCentavos<0 ||
      historicoPorNumero.has(h.numeroCiclo)) problemas.push('HISTORICO_INVALIDO');
    else historicoPorNumero.set(h.numeroCiclo,h);
  }
  if(problemas.length) return {seguro:false,problemas,acoes};
  let precos=[];
  // O maior ciclo presente define qual sera a proxima cobranca nao gerada.
  // Nao se pode assumir que o proximo ciclo ausente e sempre o ciclo 1.
  const mapa=new Map();
  const subscriptionId=assinatura.asaasSubscriptionId;
  for (const payment of pagamentos) {
    if(!payment || typeof payment!=='object') {problemas.push('COBRANCA_INVALIDA'); continue;}
    const id=payment.id;
    let dueDate='';
    try{dueDate=dataCivil(payment.dueDate);} catch {problemas.push('VENCIMENTO_COBRANCA_INVALIDO');continue;}
    if(!id || typeof id!=='string') {problemas.push('COBRANCA_SEM_ID');continue;}
    if(payment.subscription!==subscriptionId) {problemas.push('COBRANCA_DE_OUTRA_ASSINATURA');continue;}
    const status=String(payment.status||'').toUpperCase();
    if(!VALIDOS.has(status)) {problemas.push('STATUS_ASAAS_DESCONHECIDO');continue;}
    if(mapa.has(dueDate)) {problemas.push('COBRANCAS_DUPLICADAS_NO_VENCIMENTO');continue;}
    const cents=Number.isSafeInteger(payment.valorCentavos)?payment.valorCentavos:NaN;
    if(!Number.isSafeInteger(cents)||cents<0) {problemas.push('VALOR_COBRANCA_INVALIDO');continue;}
    mapa.set(dueDate,{id,status,valorCentavos:cents,dueDate});
  }
  if(problemas.length) return {seguro:false,problemas,acoes:[],precos};
  let maxCicloGerado=0;
  try {
    for(const vencimento of mapa.keys()) {
      const inicial=parseData(primeiro), data=parseData(vencimento);
      const meses=(data.getUTCFullYear()-inicial.getUTCFullYear())*12+data.getUTCMonth()-inicial.getUTCMonth();
      if(meses<0 || meses>240 || addMonthsYYYYMMDD(primeiro,meses)!==vencimento) { problemas.push('VENCIMENTO_FORA_DA_RECURRENCIA'); continue; }
      maxCicloGerado=Math.max(maxCicloGerado,meses+1);
    }
    precos=Array.from({length:Math.max(TOTAL_CICLOS+1,maxCicloGerado+1)},(_,i)=>{
      const ciclo=i+1;
      return {ciclo,vencimento:addMonthsYYYYMMDD(primeiro,i),...cobrar(componentesCentavos,itensElegiveis,ciclo)};
    });
    // Um buraco na sequencia indica dados incompletos ou assinatura alterada.
    for(let i=0;i<maxCicloGerado;i++)if(!mapa.has(precos[i].vencimento))problemas.push('HISTORICO_DE_CICLOS_INCOMPLETO');
  }catch(e){problemas.push('CALENDARIO_INVALIDO:'+e.message);}
  if(problemas.length) return {seguro:false,problemas,acoes:[],precos};
  for(const ciclo of precos){
    const item=mapa.get(ciclo.vencimento);
    if(!item) continue;
    if(PAGOS.has(item.status)) {
      const h = historicoPorNumero.get(ciclo.ciclo);
      // Ciclos pagos são históricos imutáveis quando quantidade de alunos/polos muda.
      const esperado = h ? h.valorCobradoCentavos : ciclo.pagar;
      if(h && h.asaasPaymentId && h.asaasPaymentId !== item.id) problemas.push(`COBRANCA_PAGA_ID_INCONSISTENTE_CICLO_${ciclo.ciclo}`);
      if(item.valorCentavos !== esperado) problemas.push(`COBRANCA_PAGA_COM_DIVERGENCIA_CICLO_${ciclo.ciclo}`);
      continue;
    }
    if(item.valorCentavos===ciclo.pagar) continue;
    if(!PENDENTES_EDITAVEIS.has(item.status)) {problemas.push(`COBRANCA_NAO_EDITAVEL_CICLO_${ciclo.ciclo}`);continue;}
    acoes.push({tipo:'ALTERAR_COBRANCA_PENDENTE',paymentId:item.id,ciclo:ciclo.ciclo,valorEsperadoCentavos:ciclo.pagar,vencimento:ciclo.vencimento});
  }
  const proximo=precos[maxCicloGerado];
  if(proximo){
    // Assinaturas geram parcelas progressivamente. Não usamos updatePendingPayments
    // nesta proposta, pois isso poderia reprecificar ciclos de outra faixa.
    acoes.push({tipo:'AJUSTAR_PROXIMAS_COBRANCAS_ASSINATURA',subscriptionId,primeiroCicloNaoGerado:proximo.ciclo,valorEsperadoCentavos:proximo.pagar,updatePendingPayments:false});
  }
  return {seguro:problemas.length===0,problemas,acoes:problemas.length===0?acoes:[],precos};
}
module.exports={planejarCobrancas,cobrar};
