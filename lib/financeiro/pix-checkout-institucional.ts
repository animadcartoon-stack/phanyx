import { normalizarPix } from "./pix-institucional";
export const TIPO_PIX_INSTITUCIONAL = "PIX_INSTITUCIONAL";
export type ContaPix = { id:number; instituicaoId:number; nome:string; provedor:string; moeda:string; ativa:boolean; padraoRecebimentos:boolean; ambienteIntegracao:string; pixTipo:string|null; pixChave:string|null; titularNome:string|null; nomeBanco:string|null; updatedAt:Date };
export function destinoPix(conta:ContaPix|undefined, instituicaoId:number) {
 if(!conta || conta.instituicaoId!==instituicaoId || !conta.ativa || !conta.padraoRecebimentos || conta.ambienteIntegracao!=="PRODUCAO" || !conta.titularNome?.trim()) return null;
 const pix=normalizarPix(conta.pixTipo,conta.pixChave,conta.provedor,conta.moeda);
 if(!pix?.pixTipo || !pix.pixChave) return null;
 return {pixTipoSnapshot:pix.pixTipo,pixChaveSnapshot:pix.pixChave,pixTitularSnapshot:conta.titularNome.trim(),pixBancoSnapshot:conta.nomeBanco?.trim()||conta.nome};
}
export function normalizarEndToEndPix(valor:unknown):string|null {
 if(typeof valor!=="string")return null;
 const ref=valor.trim().toUpperCase();
 return /^E[0-9]{16}[A-Z0-9]{15}$/.test(ref)?ref:null;
}
export function valorPixConfere(entrada:unknown, esperado:unknown) {
 if(typeof entrada!=="string" || !/^\d{1,8}\.\d{2}$/.test(entrada))return false;
 const valor=Number(entrada),total=Number(esperado);
 return Number.isFinite(total)&&total>0&&Math.round(valor*100)===Math.round(total*100);
}
