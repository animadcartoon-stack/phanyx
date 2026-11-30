// Mantem o HTML original de todas as secoes nao editadas.
export const MARCADOR_ANEXO = '<div data-phanyx-start-annex="true"></div>';
export type SecoesAnexos = { partes: string[]; separadores: string[]; compativel: boolean };
const vazios = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
export function separarSecoesAnexos(html: string): SecoesAnexos {
  const partes: string[] = [], separadores: string[] = [];
  // TipTap grava fragmentos HTML balanceados. Nao dividir comentarios,
  // atributos nem marcadores dentro de tabelas ou outros blocos.
  const tokens = /<!--[\s\S]*?-->|<\/?[a-z][\w:-]*(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
  const pilha: string[] = [];
  let inicio = 0, m: RegExpExecArray | null;
  while ((m = tokens.exec(html))) {
    const tag = m[0];
    if (tag.startsWith('<!--')) continue;
    const nome = /^<\/?([\w:-]+)/.exec(tag)?.[1]?.toLowerCase();
    if (!nome) continue;
    const marcador = nome === 'div' && /^<div\s+data-phanyx-start-annex\s*=\s*(?:"true"|'true')\s*>$/i.test(tag);
    if (marcador) {
      const fim = /^\s*<\/div\s*>/i.exec(html.slice(tokens.lastIndex));
      if (!fim || pilha.length) return { partes: [html], separadores: [], compativel: false };
      const final = tokens.lastIndex + fim[0].length;
      partes.push(html.slice(inicio,m.index));
      separadores.push(html.slice(m.index,final));
      inicio = final;
      tokens.lastIndex = final;
      continue;
    }
    if (tag.startsWith('</')) {
      if (pilha[pilha.length-1] !== nome) return { partes:[html], separadores:[], compativel:false };
      pilha.pop();
    } else if (!vazios.has(nome) && !/\/\s*>$/.test(tag)) pilha.push(nome);
  }
  if (pilha.length) return { partes:[html], separadores:[], compativel:false };
  partes.push(html.slice(inicio));
  return { partes, separadores, compativel:true };
}
export function reunirSecoesAnexos(s: SecoesAnexos): string {
  return s.partes.map((parte,i) => (i ? s.separadores[i-1] : '') + parte).join('');
}
export function editarSecaoAnexo(html: string, indice: number, conteudo: string): string {
  const s = separarSecoesAnexos(html);
  if (!s.compativel || !Number.isInteger(indice) || indice < 0 || indice >= s.partes.length) throw Error('Secao indisponivel');
  s.partes[indice] = conteudo;
  return reunirSecoesAnexos(s);
}
export function acrescentarSecaoAnexo(html: string, conteudo: string): string {
  const s = separarSecoesAnexos(html);
  if (!s.compativel) throw Error('Modelo legado nao separavel');
  s.separadores.push(MARCADOR_ANEXO);
  s.partes.push(conteudo);
  return reunirSecoesAnexos(s);
}


// O separador acompanha seu anexo; o documento principal nunca e movido.
export function moverSecaoAnexo(html: string, indice: number, destino: number): string {
  const s = separarSecoesAnexos(html);
  if (!s.compativel || !Number.isInteger(indice) || !Number.isInteger(destino) || indice < 1 || destino < 1 || indice >= s.partes.length || destino >= s.partes.length) throw Error('Anexo indisponivel');
  const [parte] = s.partes.splice(indice, 1);
  const [separador] = s.separadores.splice(indice - 1, 1);
  s.partes.splice(destino, 0, parte);
  s.separadores.splice(destino - 1, 0, separador);
  return reunirSecoesAnexos(s);
}
export function excluirSecaoAnexo(html: string, indice: number): string {
  const s = separarSecoesAnexos(html);
  if (!s.compativel || !Number.isInteger(indice) || indice < 1 || indice >= s.partes.length) throw Error('Anexo indisponivel');
  s.partes.splice(indice, 1);
  s.separadores.splice(indice - 1, 1);
  return reunirSecoesAnexos(s);
}
