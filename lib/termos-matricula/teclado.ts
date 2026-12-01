import { medidaParagrafo, medidaPrimeiraLinha } from './paragrafos';
export function recuoEmCm(valor:unknown):number {
 if(typeof valor!=='string')return 0;
 const m=valor.match(/^(-?\d+(?:\.\d+)?)(pt|px|cm)$/);if(!m)return 0;
 const n=Number(m[1]);return m[2]==='cm'?n:n*(m[2]==='px'?0.75:1)*2.54/72;
}
export function ajusteTeclaParagrafo(tecla:string,shift:boolean,attrs:Record<string,unknown>):Record<string,string>|null {
 const primeira=recuoEmCm(attrs.primeiraLinha), esquerda=recuoEmCm(attrs.recuoEsquerdo);
 if(tecla==='Backspace'&&!shift){if(primeira>0.001)return {primeiraLinha:medidaPrimeiraLinha(String(Math.round(Math.max(0,primeira-1.25)*1000)/1000))||'0pt'};if(esquerda>0.001){const novo=Math.max(0,esquerda-1.25);return {recuoEsquerdo:medidaParagrafo(String(Math.round(novo*1000)/1000),'cm')||'0pt',...(primeira< -novo?{primeiraLinha:medidaPrimeiraLinha(String(Math.round(-novo*1000)/1000))||'0pt'}:{})};}return null;}
 if(tecla!=='Tab')return null;
 if(shift&&primeira===0&&esquerda>0)return {recuoEsquerdo:medidaParagrafo(String(Math.round(Math.max(0,esquerda-1.25)*1000)/1000),'cm')||'0pt'};
 const n=Math.round(Math.max(shift?Math.min(0,primeira):-Math.min(5,esquerda),Math.min(5,primeira+(shift?-1.25:1.25)))*1000)/1000;
 return {primeiraLinha:medidaPrimeiraLinha(String(n))||'0pt'};
}
