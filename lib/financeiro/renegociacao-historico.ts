import { conferirParcelaAcordo, statusParcelaAcordo } from './renegociacao-recebimentos';
import { decimalMonetario, unidadesMinimas } from './nucleo-multimoeda';
import { simularRenegociacao } from './renegociacao-previa';
type Registro = Parameters<typeof conferirParcelaAcordo>[0] & {id:number;vencimento:Date|null};
type Vinculo = {papel:string;numero:number;lancamento:Registro};
type Decimal = {toFixed(casas:number):string};
type Acordo = {id:string;instituicaoId:number;alunoId:number;estado:string;moeda:string;total:Decimal;desconto:Decimal;entrada:Decimal;liquido:Decimal;restante:Decimal;origens:unknown;parcelas:unknown;efetivadoEm:Date|null;vinculosEfetivacao:Vinculo[]};
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('SNAPSHOT');return v as Record<string,unknown>;}
const fmt=(n:bigint)=>decimalMonetario(n,'BRL');
export function acompanharAcordo(a:Acordo,hoje:string,tolerancia:number){
  // Propostas não são recebíveis. Valores inválidos nunca se tornam saldo zero.
  if(a.moeda!=='BRL'||!Array.isArray(a.origens)||!Array.isArray(a.parcelas)||!a.parcelas.length||!Number.isSafeInteger(tolerancia)||tolerancia<0||tolerancia>3650)throw Error('SNAPSHOT');
  const origens=a.origens.map(o=>{const r=obj(o);if(typeof r.id!=='number'||r.moeda!=='BRL'||typeof r.saldo!=='string')throw Error('SNAPSHOT');return{id:r.id,moeda:r.moeda,saldo:r.saldo};});
  const primeira=obj(a.parcelas[0]).vencimento;if(typeof primeira!=='string')throw Error('SNAPSHOT');
  const p=simularRenegociacao(origens,a.desconto.toFixed(2),a.entrada.toFixed(2),a.parcelas.length,primeira);
  for(const k of ['total','desconto','entrada','liquido','restante'] as const)if(p[k]!==a[k].toFixed(2))throw Error('SNAPSHOT');
  if(p.parcelas.some((v,i)=>{const s=obj((a.parcelas as unknown[])[i]);return s.numero!==v.numero||s.valor!==v.valor||s.vencimento!==v.vencimento;}))throw Error('SNAPSHOT');
  const previsto=p.parcelas.map(v=>({...v,papel:'PARCELA'}));
  if(a.estado==='PROPOSTA'&&!a.vinculosEfetivacao.length&&!a.efetivadoEm)return {total:p.total,desconto:p.desconto,entrada:p.entrada,liquido:p.liquido,pago:null,saldo:null,atrasadas:null,parcelas:previsto.map(v=>({...v,pago:null,saldo:null,status:'PROPOSTA'}))};
  if(a.estado!=='EFETIVADO'||!a.efetivadoEm)throw Error('ESTADO');
  const entrada=unidadesMinimas(p.entrada,'BRL');
  const partes=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(a.efetivadoEm);
  const diaEntrada=['year','month','day'].map(k=>partes.find(p=>p.type===k)?.value).join('-');
  const esperadas=entrada>BigInt(0)?[{numero:0,valor:p.entrada,vencimento:diaEntrada,papel:'ENTRADA'},...previsto]:previsto;
  const vinculos=a.vinculosEfetivacao;
  if(vinculos.length!==origens.length+esperadas.length||new Set(vinculos.map(v=>v.lancamento.id)).size!==vinculos.length||vinculos.some(v=>v.lancamento.instituicaoId!==a.instituicaoId||v.lancamento.alunoId!==a.alunoId))throw Error('VINCULO');
  if(origens.some((o,i)=>!vinculos.some(v=>v.papel==='ORIGEM'&&v.numero===i+1&&v.lancamento.id===o.id&&v.lancamento.status==='CANCELADO'&&v.lancamento.moeda==='BRL'&&v.lancamento.pagamentos.length===0&&Number(v.lancamento.valorPago??0)===0)))throw Error('VINCULO');
  let pago=BigInt(0),saldo=BigInt(0),atrasadas=0;
  const parcelas=esperadas.map(e=>{
    const v=vinculos.find(v=>v.papel===e.papel&&v.numero===e.numero);if(!v||!v.lancamento.vencimento||v.lancamento.vencimento.toISOString().slice(0,10)!==e.vencimento)throw Error('VINCULO');
    const r=v.lancamento;const n=conferirParcelaAcordo(r);if(fmt(n.total)!==e.valor)throw Error('VALOR');
    const limite=new Date(e.vencimento+'T00:00:00Z');limite.setUTCDate(limite.getUTCDate()+tolerancia);
    const status=statusParcelaAcordo(r,hoje>limite.toISOString().slice(0,10));
    if(status==='ATRASADO')atrasadas++;pago+=n.pago;saldo+=n.saldo;
    return {...e,pago:fmt(n.pago),saldo:fmt(n.saldo),status};
  });
  if(fmt(pago+saldo)!==p.liquido)throw Error('VALOR');
  return {total:p.total,desconto:p.desconto,entrada:p.entrada,liquido:p.liquido,pago:fmt(pago),saldo:fmt(saldo),atrasadas,parcelas};
}
