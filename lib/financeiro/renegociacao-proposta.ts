import { createHash } from 'node:crypto';
import { avaliarDebito, simularRenegociacao } from './renegociacao-previa';

type Registro = Parameters<typeof avaliarDebito>[0] & { id:number; updatedAt:Date; vencimento:Date|null; descricao:string|null; matriculaId:number|null; poloId:number|null };
export class ErroProposta extends Error { constructor(public codigo:string){super(codigo);} }
function recusar(codigo:string):never { throw new ErroProposta(codigo); }
function idValido(v:unknown): v is number { return typeof v==='number' && Number.isSafeInteger(v) && v>0 && v<=2147483647; }
export function validarPedidoProposta(v:unknown) {
  if (!v || typeof v!=='object' || Array.isArray(v)) return recusar('INVALID');
  const b=v as Record<string,unknown>;
  const {alunoId,origens,desconto,entrada,quantidade,primeira,justificativa}=b;
  if (Object.keys(b).some(k=>!['alunoId','origens','desconto','entrada','quantidade','primeira','justificativa'].includes(k)) || !idValido(alunoId) || !Array.isArray(origens) || !origens.length || origens.length>200 || typeof desconto!=='string' || typeof entrada!=='string' || typeof quantidade!=='number' || !Number.isSafeInteger(quantidade) || quantidade<1 || quantidade>60 || typeof primeira!=='string' || typeof justificativa!=='string' || justificativa.trim().length<10 || justificativa.trim().length>2000) return recusar('INVALID');
  const ids=new Set<number>();
  const lista=origens.map((o:unknown)=>{
    if (!o || typeof o!=='object' || Array.isArray(o)) return recusar('INVALID');
    const r=o as Record<string,unknown>;
    if (Object.keys(r).some(k=>!['id','versao','saldo'].includes(k)) || !idValido(r.id) || ids.has(r.id) || typeof r.versao!=='string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r.versao) || typeof r.saldo!=='string' || !/^\d+\.\d{2}$/.test(r.saldo)) return recusar('INVALID');
    ids.add(r.id);return {id:r.id,versao:r.versao,saldo:r.saldo};
  }).sort((a,b)=>a.id-b.id);
  return {alunoId,origens:lista,desconto,entrada,quantidade,primeira,justificativa:justificativa.trim()};
}
export function montarProposta(instituicaoId:number, pedido:ReturnType<typeof validarPedidoProposta>, registros:readonly Registro[], hoje:string) {
  if(registros.length!==pedido.origens.length) return recusar('STALE');
  if(pedido.primeira<hoje) return recusar('INVALID');
  const porId=new Map(registros.map(r=>[r.id,r]));
  const origens=pedido.origens.map(o=>{
    const r=porId.get(o.id);
    if(!r || r.instituicaoId!==instituicaoId || r.alunoId!==pedido.alunoId || r.updatedAt.toISOString()!==o.versao) return recusar('STALE');
    const a=avaliarDebito(r);
    if(a.motivo || a.saldo!==o.saldo) return recusar('STALE');
    return {id:r.id,versao:o.versao,moeda:'BRL',saldo:o.saldo,descricao:r.descricao,matriculaId:r.matriculaId,poloId:r.poloId,vencimento:r.vencimento?.toISOString()??null,status:r.status,valorOriginal:r.valorOriginal,valorFinal:r.valorFinal,valorPago:r.valorPago,descontoValor:r.descontoValor,jurosValor:r.jurosValor,multaValor:r.multaValor};
  });
  let p:ReturnType<typeof simularRenegociacao>;
  try { p=simularRenegociacao(origens,pedido.desconto,pedido.entrada,pedido.quantidade,pedido.primeira); } catch { return recusar('INVALID'); }
  const chave=createHash('sha256').update(JSON.stringify({instituicaoId,alunoId:pedido.alunoId,origens,p,justificativa:pedido.justificativa})).digest('hex');
  return {p,origens,chave};
}
