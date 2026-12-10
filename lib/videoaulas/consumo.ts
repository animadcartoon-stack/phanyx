// Núcleo de cálculo. Não emite cobrança nem consulta Cloudflare.
// Valor em centavos na moeda da fatura; custo conciliado atribuível exclusivamente às videoaulas.
export type ConsumoVideo = {instituicaoId:number;byteSegundos:bigint};
export function ratearCustoVideo(custoCentavos:bigint, consumos:readonly ConsumoVideo[]) {
  if(custoCentavos<0n)throw Error('Custo negativo');
  const pesos=new Map<number,bigint>();
  for(const c of consumos){if(!Number.isSafeInteger(c.instituicaoId)||c.instituicaoId<=0||c.byteSegundos<0n)throw Error('Consumo inválido');pesos.set(c.instituicaoId,(pesos.get(c.instituicaoId)||0n)+c.byteSegundos);}
  const total=[...pesos.values()].reduce((a,b)=>a+b,0n);
  if(total===0n){if(custoCentavos!==0n)throw Error('Custo sem consumo: requer conciliação');return [];}
  const parcelas=[...pesos].filter(([,p])=>p>0n).map(([instituicaoId,p])=>({instituicaoId,centavos:custoCentavos*p/total,resto:custoCentavos*p%total}));
  let saldo=custoCentavos-parcelas.reduce((a,p)=>a+p.centavos,0n);
  parcelas.sort((a,b)=>a.resto===b.resto?a.instituicaoId-b.instituicaoId:a.resto>b.resto?-1:1);
  for(const p of parcelas){if(saldo===0n)break;p.centavos++;saldo--;}
  return parcelas.sort((a,b)=>a.instituicaoId-b.instituicaoId).map(({instituicaoId,centavos})=>({instituicaoId,centavos}));
}
export const LIMITE_VIDEO_BYTES = 2n*1024n*1024n*1024n;
export function byteSegundosVideo(bytes:bigint, inicioMs:number, fimMs:number, periodoInicioMs:number, periodoFimMs:number):bigint {
  if(bytes<0n||![inicioMs,fimMs,periodoInicioMs,periodoFimMs].every(Number.isSafeInteger)||fimMs<inicioMs||periodoFimMs<=periodoInicioMs)throw Error('Intervalo inválido');
  const ms=Math.max(0,Math.min(fimMs,periodoFimMs)-Math.max(inicioMs,periodoInicioMs));
  return bytes*BigInt(Math.floor(ms/1000));
}
