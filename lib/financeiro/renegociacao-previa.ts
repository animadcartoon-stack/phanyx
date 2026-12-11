import { decimalMonetario, dividirParcelas, unidadesMinimas } from './nucleo-multimoeda';

type Debito = { id: number; moeda: string | null; saldo: string };
type Registro = { moeda: string | null; tipo: string; status: string; valorOriginal: number; valorFinal: number | null; valorPago: number | null; descontoValor: number | null; jurosValor: number | null; multaValor: number | null; pagamentos: { moeda: string | null; valorPago: number; instituicaoId: number; alunoId: number }[]; instituicaoId: number; alunoId: number; matricula: {status: string; canceladaEm: Date | null; realizadaPeloAluno: boolean; moeda: string | null} | null; periodoCursoLivre: {id: string | number} | null; cobrancasFinanceiras: {id: number}[] };
function centavos(valor: number): bigint {
  if (!Number.isFinite(valor) || valor < 0 || !Number.isSafeInteger(Math.round(valor * 100)) || Number(valor.toFixed(2)) !== valor) throw Error('INVALID');
  return unidadesMinimas(valor.toFixed(2), 'BRL');
}
export function avaliarDebito(r: Registro): {motivo: string | null; saldo: string | null} {
  const bloquear = (motivo: string) => ({motivo, saldo: null});
  if (r.moeda !== 'BRL') return bloquear(r.moeda === null ? 'UNKNOWN' : 'FOREIGN');
  if (r.tipo !== 'MENSALIDADE' || !['PENDENTE','ATRASADO','PARCIAL'].includes(r.status) || r.periodoCursoLivre || r.matricula?.realizadaPeloAluno || r.matricula?.canceladaEm || r.matricula?.status === 'CANCELADA') return bloquear('RESTRICTED');
  if (r.matricula && r.matricula.moeda !== r.moeda) return bloquear('MISMATCH');
  // Conservador: qualquer vinculo bancario exige conferencia antes de um acordo real.
  if (r.cobrancasFinanceiras.length) return bloquear('BANK');
  try {
    const finalCalculado = centavos(r.valorOriginal) - centavos(r.descontoValor ?? 0) + centavos(r.jurosValor ?? 0) + centavos(r.multaValor ?? 0);
    if (finalCalculado <= BigInt(0) || r.valorFinal === null || centavos(r.valorFinal) !== finalCalculado) return bloquear('MISMATCH');
    let pago = BigInt(0);
    for (const p of r.pagamentos) {
      if (p.moeda !== 'BRL' || p.instituicaoId !== r.instituicaoId || p.alunoId !== r.alunoId) return bloquear('MISMATCH');
      pago += centavos(p.valorPago);
    }
    if (pago !== centavos(r.valorPago ?? 0) || pago >= finalCalculado) return bloquear('MISMATCH');
    return {motivo:null,saldo:decimalMonetario(finalCalculado-pago,'BRL')};
  } catch { return bloquear('MISMATCH'); }
}
function dataCivil(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('INVALID');
  const d = new Date(s+'T00:00:00Z');
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==s || d.getUTCFullYear()<2000 || d.getUTCFullYear()>2090) throw Error('INVALID');
  return d;
}
function vencimento(base: Date, offset: number) {
  const ano=base.getUTCFullYear(), mes=base.getUTCMonth()+offset;
  const dia=Math.min(base.getUTCDate(), new Date(Date.UTC(ano,mes+1,0)).getUTCDate());
  return new Date(Date.UTC(ano,mes,dia)).toISOString().slice(0,10);
}
export function simularRenegociacao(debitos: readonly Debito[], desconto: string, entrada: string, quantidade: number, primeira: string) {
  if (!debitos.length || debitos.length>200 || !Number.isSafeInteger(quantidade) || quantidade<1 || quantidade>60) throw Error('INVALID');
  const ids = new Set<number>(); let total=BigInt(0);
  for(const d of debitos) {
    if (d.moeda!=='BRL' || !Number.isSafeInteger(d.id) || d.id<=0 || ids.has(d.id)) throw Error('INVALID');
    ids.add(d.id); const n=unidadesMinimas(d.saldo,'BRL'); if(n<=BigInt(0)) throw Error('INVALID'); total+=n;
  }
  const abatimento=unidadesMinimas(desconto,'BRL'), sinal=unidadesMinimas(entrada,'BRL');
  const liquido=total-abatimento, restante=liquido-sinal;
  if (abatimento<BigInt(0) || sinal<BigInt(0) || restante<BigInt(quantidade)) throw Error('INVALID');
  const base=dataCivil(primeira);
  const fmt=(n:bigint)=>decimalMonetario(n,'BRL');
  return {moeda:'BRL',total:fmt(total),desconto:fmt(abatimento),entrada:fmt(sinal),liquido:fmt(liquido),restante:fmt(restante),parcelas:dividirParcelas(fmt(restante),'BRL',quantidade).map((valor,i)=>({numero:i+1,valor,vencimento:vencimento(base,i)}))};
}
