type Vinculo = { papel: string; acordo?: { estado: string } | null };
type Registro = { tipo: string; moeda?: string | null; status: string; valorOriginal: number; valorFinal?: number | null; valorPago?: number | null; descontoValor?: number | null; jurosValor?: number | null; multaValor?: number | null; instituicaoId: number; alunoId: number; pagamentos: readonly { moeda?: string | null; valorPago: number; instituicaoId: number; alunoId: number }[]; renegociacaoVinculo?: Vinculo | null };
export function papelFinanceiroAcordo(v?: Vinculo | null): 'NORMAL' | 'ORIGEM' | 'COBRANCA' | 'INVALIDO' {
  if (!v) return 'NORMAL';
  if (v.acordo?.estado !== 'EFETIVADO') return 'INVALIDO';
  if (v.papel === 'ORIGEM') return 'ORIGEM';
  if (v.papel === 'ENTRADA' || v.papel === 'PARCELA') return 'COBRANCA';
  return 'INVALIDO';
}
function centavosExatos(n: number): bigint {
  if (!Number.isFinite(n) || n < 0 || Number(n.toFixed(2)) !== n || !Number.isSafeInteger(Math.round(n * 100))) throw Error('VALOR_ACORDO_INVALIDO');
  return BigInt(n.toFixed(2).replace('.', ''));
}
// Acordo vigente: nao aplica novamente descontos, juros ou multa do contrato antigo.
export function conferirParcelaAcordo(r: Registro) {
  if (papelFinanceiroAcordo(r.renegociacaoVinculo) !== 'COBRANCA' || r.tipo !== 'OUTRO' || r.moeda !== 'BRL' || !['PENDENTE','PARCIAL','ATRASADO','PAGO'].includes(r.status)) throw Error('PARCELA_ACORDO_INVALIDA');
  const nominal = centavosExatos(r.valorOriginal);
  if (nominal <= BigInt(0) || r.valorFinal == null || centavosExatos(r.valorFinal) !== nominal || [r.descontoValor,r.jurosValor,r.multaValor].some(x => x != null && x !== 0)) throw Error('VALOR_ACORDO_INVALIDO');
  let pago = BigInt(0);
  for (const p of r.pagamentos) {
    if (p.moeda !== 'BRL' || p.instituicaoId !== r.instituicaoId || p.alunoId !== r.alunoId) throw Error('PAGAMENTO_ACORDO_INVALIDO');
    pago += centavosExatos(p.valorPago);
  }
  if (pago > nominal || centavosExatos(r.valorPago ?? 0) !== pago || (r.status === 'PAGO' && pago !== nominal)) throw Error('PAGAMENTO_ACORDO_INVALIDO');
  return { total: nominal, pago, saldo: nominal - pago };
}
// Mesma data civil usada pelo historico e pelo processamento de atrasos, sem hora local do servidor.
export function atrasoCivilAcordo(vencimento: string, hoje: string, tolerancia: number): boolean {
  const civil = (s: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('DATA_ACORDO_INVALIDA');
    const d = new Date(s + 'T00:00:00Z');
    if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== s) throw Error('DATA_ACORDO_INVALIDA');
    return d;
  };
  if (!Number.isSafeInteger(tolerancia) || tolerancia < 0 || tolerancia > 3650) throw Error('TOLERANCIA_ACORDO_INVALIDA');
  const limite = civil(vencimento);
  limite.setUTCDate(limite.getUTCDate() + tolerancia);
  return civil(hoje).getTime() > limite.getTime();
}
export function statusParcelaAcordo(r: Registro, atrasada: boolean): 'PAGO' | 'ATRASADO' | 'PARCIAL' | 'PENDENTE' {
  const v = conferirParcelaAcordo(r);
  return v.saldo === BigInt(0) ? 'PAGO' : atrasada ? 'ATRASADO' : v.pago > BigInt(0) ? 'PARCIAL' : 'PENDENTE';
}
