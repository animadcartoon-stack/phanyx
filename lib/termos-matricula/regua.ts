import { medidaParagrafo, medidaPrimeiraLinha } from './paragrafos';
import { recuoEmCm } from './teclado';
export type MarcadorRegua = 'primeiraLinha'|'recuoEsquerdo'|'paragrafo'|'recuoDireito';
const limitar=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const texto=(n:number)=>String(Math.round(n*1000)/1000);
export function posicoesRegua(attrs:Record<string,unknown>,largura=17.4){
 const esquerda=limitar(recuoEmCm(attrs.recuoEsquerdo),0,5);
 const primeira=limitar(esquerda+recuoEmCm(attrs.primeiraLinha),0,largura);
 const direita=largura-limitar(recuoEmCm(attrs.recuoDireito),0,5);
 return {primeiraLinha:primeira,recuoEsquerdo:esquerda,paragrafo:esquerda,recuoDireito:direita};
}
export function ajustarMarcador(attrs:Record<string,unknown>,marcador:MarcadorRegua,posicao:number,largura=17.4):Record<string,string>{
 const p=posicoesRegua(attrs,largura);const e=p.recuoEsquerdo;const f=p.primeiraLinha;
 const recuo=(n:number)=>medidaParagrafo(texto(n),'cm')||'0pt';
 const primeira=(n:number)=>medidaPrimeiraLinha(texto(n))||'0pt';
 if(marcador==='primeiraLinha')return {primeiraLinha:primeira(limitar(posicao-e,-e,5))};
 if(marcador==='recuoDireito')return {recuoDireito:recuo(limitar(largura-posicao,0,5))};
 if(marcador==='recuoEsquerdo'){
  const novo=limitar(posicao,Math.max(0,f-5),5);
  return {recuoEsquerdo:recuo(novo),primeiraLinha:primeira(f-novo)};
 }
 const novo=limitar(posicao,Math.max(0,e-f),5);
 return {recuoEsquerdo:recuo(novo)};
}
