import { montarProposta, validarPedidoProposta } from './renegociacao-proposta';
import { unidadesMinimas } from './nucleo-multimoeda';

type Registro = Parameters<typeof montarProposta>[2][number] & {
  pagoEm: Date | null; movimentosCaixa: {id:number}[]; renegociacaoVinculo: {id:number} | null;
};
type Decimal = {toFixed(casas:number):string};
type Proposta = {id:string; estado:string; moeda:string; instituicaoId:number; alunoId:number;
  total:Decimal; desconto:Decimal; entrada:Decimal; liquido:Decimal; restante:Decimal;
  origens:unknown; parcelas:unknown; justificativa:string; chave:string};
export class ErroEfetivacao extends Error { constructor(public codigo:string){super(codigo);} }
function falha(codigo:string):never { throw new ErroEfetivacao(codigo); }
function objeto(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return falha('SNAPSHOT_INVALIDO');return v as Record<string,unknown>;}
function numeroBRL(v:string){const n=Number(v);if(!Number.isFinite(n)||!Number.isSafeInteger(Math.round(n*100))||n.toFixed(2)!==v||n<=0)return falha('PRECISAO_INVALIDA');return n;}
export function pedidoDaProposta(a:Proposta){
  if(a.estado!=='PROPOSTA'||a.moeda!=='BRL'||!Array.isArray(a.origens)||!Array.isArray(a.parcelas)||!a.parcelas.length)return falha('PROPOSTA_INVALIDA');
  return validarPedidoProposta({alunoId:a.alunoId,origens:a.origens.map(o=>{const r=objeto(o);return{id:r.id,versao:r.versao,saldo:r.saldo};}),desconto:a.desconto.toFixed(2),entrada:a.entrada.toFixed(2),quantidade:a.parcelas.length,primeira:objeto(a.parcelas[0]).vencimento,justificativa:a.justificativa});
}
// Piloto restrito: uma matrícula ativa, uma moeda, um polo, sem recebimentos ou vínculos anteriores.
export function planejarEfetivacao(a:Proposta, registros:readonly Registro[], hoje:string){
  const pedido=pedidoDaProposta(a);
  const {p,origens,chave}=montarProposta(a.instituicaoId,pedido,registros,hoje);
  if(chave!==a.chave||p.total!==a.total.toFixed(2)||p.liquido!==a.liquido.toFixed(2)||p.restante!==a.restante.toFixed(2)||!Array.isArray(a.parcelas)||p.parcelas.length!==a.parcelas.length||p.parcelas.some((v,i)=>{const s=objeto((a.parcelas as unknown[])[i]);return v.numero!==s.numero||v.valor!==s.valor||v.vencimento!==s.vencimento;}))return falha('SNAPSHOT_DIVERGENTE');
  const matriculaId=origens[0]?.matriculaId,poloId=origens[0]?.poloId;
  if(matriculaId==null||origens.some(o=>o.matriculaId!==matriculaId||o.poloId!==poloId))return falha('VINCULOS_DIVERGENTES');
  if(registros.some(r=>r.matricula?.status!=='ATIVA'||r.pagamentos.length||r.movimentosCaixa.length||r.renegociacaoVinculo||r.pagoEm||Number(r.valorPago)!==0||r.status==='PARCIAL'))return falha('HISTORICO_REQUER_REVISAO');
  const parcelas=p.parcelas.map(v=>({papel:'PARCELA' as const,numero:v.numero,valor:numeroBRL(v.valor),vencimento:v.vencimento}));
  const entrada=unidadesMinimas(p.entrada,'BRL')>BigInt(0)?[{papel:'ENTRADA' as const,numero:0,valor:numeroBRL(p.entrada),vencimento:hoje}]:[];
  if(entrada.length && p.parcelas[0].vencimento<=hoje)return falha('VENCIMENTO_ENTRADA');
  return {matriculaId,poloId,origens,novos:[...entrada,...parcelas],liquido:p.liquido};
}
