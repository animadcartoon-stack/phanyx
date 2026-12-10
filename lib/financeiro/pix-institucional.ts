export const TIPOS_PIX = ['CPF','CNPJ','EMAIL','TELEFONE','ALEATORIA'] as const;
export type TipoPix = typeof TIPOS_PIX[number];
export function normalizarPix(tipo: unknown, chave: unknown, provedor: unknown, moeda: unknown): {pixTipo: TipoPix|null;pixChave:string|null} | null {
  if ((tipo == null || tipo === '') && (chave == null || chave === '')) return {pixTipo:null,pixChave:null};
  if (provedor !== 'MANUAL' || moeda !== 'BRL' || typeof tipo !== 'string' || typeof chave !== 'string' || chave.length > 254) return null;
  if (!(TIPOS_PIX as readonly string[]).includes(tipo)) return null;
  let k=chave.trim();
  if (tipo==='CPF' || tipo==='CNPJ') {
    if (!/^[0-9.\/-]+$/.test(k)) return null;
    k=k.replace(/\D/g,'');
    if (k.length !== (tipo==='CPF'?11:14) || /^(\d)\1+$/.test(k)) return null;
    if (tipo==='CPF') {for(const n of [9,10]) {let soma=0;for(let i=0;i<n;i++) soma+=Number(k[i])*(n+1-i);const d=(soma*10)%11;if((d===10?0:d)!==Number(k[n]))return null;}}
    else {for(const pesos of [[5,4,3,2,9,8,7,6,5,4,3,2],[6,5,4,3,2,9,8,7,6,5,4,3,2]]){const resto=pesos.reduce((a,p,i)=>a+p*Number(k[i]),0)%11;if((resto<2?0:11-resto)!==Number(k[pesos.length]))return null;}}
  } else if (tipo==='EMAIL') {k=k.toLowerCase();if(k.length>77||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k))return null;}
  else if(tipo==='TELEFONE'){if(!/^\+[0-9 ()-]+$/.test(k))return null;k='+'+k.slice(1).replace(/\D/g,'');if(!/^\+[1-9]\d{7,14}$/.test(k))return null;}
  else {k=k.toLowerCase();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k))return null;}
  return {pixTipo:tipo as TipoPix,pixChave:k};
}
// Não confirma existência, titularidade ou liquidação no banco. Não deve liberar matrícula.
