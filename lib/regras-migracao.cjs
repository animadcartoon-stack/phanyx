'use strict';
/**
 * Motor PURO de regras da promoção de migração PHANYX.
 * Não chama o Asaas, não consulta o banco e não concede descontos sozinho.
 * Ciclos: primeiras 12 mensalidades com vencimento a partir do término do trial.
 * Use centavos inteiros para evitar erros de ponto flutuante em dinheiro.
 */
const PERCENTUAL = 70;
const CICLOS = 12;
function parseData(d) {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Data deve ser YYYY-MM-DD');
  const date=new Date(d+'T12:00:00.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==d) throw new Error('Data inválida');
  return date;
}
function addMonthsYYYYMMDD(firstDueDate, count) {
  const d=parseData(firstDueDate);
  if (!Number.isSafeInteger(count) || count<0) throw new Error('Índice mensal inválido');
  const year=d.getUTCFullYear(), month=d.getUTCMonth(), originalDay=d.getUTCDate();
  const monthStart=new Date(Date.UTC(year,month+count,1,12));
  const lastDay=new Date(Date.UTC(monthStart.getUTCFullYear(),monthStart.getUTCMonth()+1,0,12)).getUTCDate();
  monthStart.setUTCDate(Math.min(originalDay,lastDay));
  return monthStart.toISOString().slice(0,10);
}
function validarCents(valor) {
  if (!Number.isSafeInteger(valor) || valor<0) throw new Error('Valor inválido: informe centavos inteiros não negativos');
}
function totalPromocionalCentavos(valorIntegralCentavos, percentual=PERCENTUAL) {
  validarCents(valorIntegralCentavos);
  if (!Number.isInteger(percentual)||percentual<0||percentual>100) throw new Error('Percentual inválido');
  return Math.round(valorIntegralCentavos*(100-percentual)/100);
}
function calcularCiclo({valorIntegralCentavos,primeiraCobrancaEm,numeroCiclo,aprovada,percentual=PERCENTUAL}) {
  validarCents(valorIntegralCentavos);
  parseData(primeiraCobrancaEm);
  if(!Number.isInteger(numeroCiclo)||numeroCiclo<1) throw new Error('Ciclo deve ser inteiro >= 1');
  const promocional=aprovada===true && numeroCiclo<=CICLOS;
  return {
    numeroCiclo,
    vencimento: addMonthsYYYYMMDD(primeiraCobrancaEm,numeroCiclo-1),
    valorIntegralCentavos,
    descontoPercentual:promocional?percentual:0,
    valorCobrarCentavos:promocional?totalPromocionalCentavos(valorIntegralCentavos,percentual):valorIntegralCentavos,
    promocional,
  };
}
function calendario({valorIntegralCentavos,primeiraCobrancaEm,aprovada,percentual=PERCENTUAL},quantidade=CICLOS+1){
  if (!Number.isInteger(quantidade)||quantidade<1||quantidade>120) throw new Error('Quantidade inválida');
  return Array.from({length:quantidade},(_,i)=>calcularCiclo({valorIntegralCentavos,primeiraCobrancaEm,numeroCiclo:i+1,aprovada,percentual}));
}
module.exports={PERCENTUAL,CICLOS,parseData,addMonthsYYYYMMDD,totalPromocionalCentavos,calcularCiclo,calendario};
