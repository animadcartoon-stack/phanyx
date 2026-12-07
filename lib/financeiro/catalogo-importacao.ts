export type LinhaBanco = {pais:string;nome:string;codigo:string;aliases:string[]};
export function chaveBanco(pais:string,nome:string){return pais+'|'+nome.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');}
export function lerCsvBancos(csv:string):LinhaBanco[]{
 if(typeof csv!=='string'||csv.length>100000)throw Error('CSV_INVALIDO');
 csv=csv.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
 const sep=csv.split('\n')[0].includes(';')?';':',';
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 function cell(){row.push(field.trim());field='';closed=false;}
 function line(){cell();if(row.some(Boolean))rows.push(row);row=[];}
 for(let i=0;i<csv.length;i++){const c=csv[i];if(quoted){if(c==='"'){if(csv[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c===sep){cell();continue;}if(c==='\n'){line();continue;}if(closed){if(c===' '||c==='\t')continue;throw Error('CSV_ASPAS_INVALIDAS');}if(c==='"'){if(field.trim())throw Error('CSV_ASPAS_INVALIDAS');field='';quoted=true;}else field+=c;}
 if(quoted)throw Error('CSV_ASPAS_INVALIDAS');line();
 if(rows.shift()?.join('|').toLowerCase()!=='pais|nome|codigo|aliases'||!rows.length||rows.length>200)throw Error('CSV_CABECALHO_OU_LIMITE');
 return rows.map((r,i)=>{const [pais,nome,codigo,aliases]=r;if(r.length!==4||!(/^(?:[A-Z]{2}|MULTI)$/).test(pais)||!nome||nome.length>150||codigo.length>50||aliases.length>500||r.some(x=>/[\x00-\x1f]/.test(x)))throw Error('CSV_LINHA_INVALIDA_'+(i+2));return {pais,nome,codigo,aliases:aliases.split('|').map(x=>x.trim()).filter(Boolean)};});
}
export function verificarImportacao(linhas:LinhaBanco[], atuais:{pais:string;nome:string;aliases:string[];codigos:{valor:string}[]}[]){
 const nomes=new Set<string>(),codigos=new Set<string>();
 for(const a of atuais){for(const n of [a.nome,...a.aliases])if(n)nomes.add(chaveBanco(a.pais,n));for(const c of a.codigos)if(c.valor)codigos.add(a.pais+'|'+c.valor.toUpperCase());}
 return linhas.map((l,i)=>{const ks=[l.nome,...l.aliases].map(n=>chaveBanco(l.pais,n));const kc=l.pais+'|'+l.codigo.toUpperCase();const erro=ks.some(k=>nomes.has(k))?'NOME_DUPLICADO':l.codigo&&codigos.has(kc)?'CODIGO_DUPLICADO':null;for(const k of ks)nomes.add(k);if(l.codigo)codigos.add(kc);return {...l,linha:i+2,erro};});
}
