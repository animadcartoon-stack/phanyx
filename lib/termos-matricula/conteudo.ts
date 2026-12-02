import sanitizeHtml from 'sanitize-html';
import { posicaoLivreTabelaTermo } from './tabelas-renderizacao';

// Marcador explicito: versoes antigas continuam sendo texto, nao HTML.
export const PREFIXO_HTML_TERMO = 'PHANYX_TERMO_HTML_V1\n';
const escapar = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const medida = /^(?:0|\d{1,4}(?:\.\d{1,3})?(?:px|pt|cm|em|rem|%))$/i;
const cor = /^(?:#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0(?:\.\d+)?|1))?\s*\)|black|white|red|blue|green|transparent)$/i;
// A origem do X/Y e a borda esquerda/superior da area de escrita, em px
// do documento (nunca px do zoom). Nao aceitar CSS de posicionamento livre.
const medidaCaixa = /^(?:0|auto|\d{1,4}(?:\.\d{1,3})?(?:px|pt|cm|em|rem|%))(?:\s+(?:0|auto|\d{1,4}(?:\.\d{1,3})?(?:px|pt|cm|em|rem|%))){0,3}$/i;
function atributosTabelaTermo(tagName:string, originais:Record<string,string>) {
  const attribs = {...originais};
  const x = attribs['data-phanyx-table-x'] || '';
  const y = attribs['data-phanyx-table-y'] || '';
  const modo = attribs['data-phanyx-table-mode'];
  const posicao = modo === 'free' ? posicaoLivreTabelaTermo(x,y) : null;
  const livre = posicao !== null;
  const geometriaV2 = attribs['data-phanyx-table-layout'] === 'v2';
  const estilo = attribs.style || '';
  // HTML antigo do TipTap somava a largura minima das colunas em px,
  // mas a configuracao do editor tambem exportava width:100%.
  const legado = !geometriaV2 && (
    /(?:^|;)\s*min-width\s*:\s*\d+(?:\.\d+)?px\s*(?:;|$)/i.test(estilo) ||
    /(?:^|\s)phanyx-doc-table(?:\s|$)/.test(attribs.class || '') || modo === 'flow' || modo === 'free'
  );
  const partes = estilo.split(';').filter(parte => {
    if (/^\s*(position|left|top|right|bottom|z-index|transform)\s*:/i.test(parte)) return false;
    if (legado && /^\s*width\s*:\s*100%\s*(?:!important)?\s*$/i.test(parte)) return false;
    if (livre && /^\s*margin(?:-left|-right|-top|-bottom)?\s*:/i.test(parte)) return false;
    return Boolean(parte.trim());
  });
  if (posicao) {
    // Guardar somente dados; o renderizador aplica a posicao em DOM isolado.
    attribs['data-phanyx-table-x'] = String(posicao.x);
    attribs['data-phanyx-table-y'] = String(posicao.y);
  } else {
    delete attribs['data-phanyx-table-x'];
    delete attribs['data-phanyx-table-y'];
    if (modo === 'flow' || modo === 'free') attribs['data-phanyx-table-mode'] = 'flow';
    else delete attribs['data-phanyx-table-mode'];
  }
  if (!geometriaV2) delete attribs['data-phanyx-table-layout'];
  if (partes.length) attribs.style = partes.join(';');
  else delete attribs.style;
  return {tagName, attribs};
}
const estilosComuns = {
      'color':[cor],'background-color':[cor],
      'font-family':[/^[\p{L}\p{N} ,"'_-]{1,120}$/u],
      'font-size':[medida],'font-weight':[/^(?:normal|bold|[1-9]00)$/],
      'font-style':[/^(?:normal|italic|oblique)$/],
      'text-decoration':[/^(?:none|underline|line-through)$/],
      'text-align':[/^(?:left|right|center|justify|start|end)$/],
      'vertical-align':[/^(?:top|middle|bottom|baseline)$/],
      'line-height':[/^\d(?:\.\d{1,3})?$/,medida],
      'margin-left':[medida],'margin-right':[medida],'margin-top':[medida],'margin-bottom':[medida],
      'padding-left':[medida],'padding-right':[medida],'padding-top':[medida],'padding-bottom':[medida],
      'text-indent':[/^-\d{1,4}(?:\.\d{1,3})?(?:px|pt|cm|em|rem|%)$/i,medida],'width':[medida],'height':[medida],'min-width':[medida],'max-width':[medida],
      'border-color':[cor],'border-width':[medida],'border-style':[/^(?:none|solid|dashed|dotted|double)$/],
      'list-style-type':[/^(?:disc|circle|square|decimal|decimal-leading-zero|lower-alpha|upper-alpha|lower-roman|upper-roman|none)$/],
};
export function sanitizarConteudoTermo(html:string):string {
  return sanitizeHtml(html,{
    allowedTags:['p','div','span','br','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','strike','del','sub','sup','ul','ol','li','blockquote','hr','table','thead','tbody','tfoot','tr','td','th','colgroup','col','code','pre'],
    allowedAttributes:{'*':['style'],ol:['start','data-phanyx-list'],ul:['data-phanyx-list'],table:['class','data-phanyx-table-mode','data-phanyx-table-x','data-phanyx-table-y','data-phanyx-table-layout'],tr:['class'],td:['class','colspan','rowspan','colwidth'],th:['class','colspan','rowspan','colwidth'],col:['span']},
    allowedClasses:{table:['phanyx-doc-table'],tr:['phanyx-doc-table-row'],td:['phanyx-doc-table-cell'],th:['phanyx-doc-table-header']},
    transformTags:{table:atributosTabelaTermo},
    allowedStyles:{'*':estilosComuns,table:{
      ...estilosComuns,
      'width':[medida,/^auto$/i],
      'table-layout':[/^(?:auto|fixed)$/],
      'border-collapse':[/^collapse$/],
      'margin':[medidaCaixa],
      'margin-left':[medida,/^auto$/], 'margin-right':[medida,/^auto$/],
    },td:{...estilosComuns,'padding':[medidaCaixa]},th:{...estilosComuns,'padding':[medidaCaixa]}},
    allowedSchemes:[],allowProtocolRelative:false,
    nonTextTags:['script','style','textarea','option','noscript','iframe','object','svg','math','template'],
    disallowedTagsMode:'discard',
  });
}
export function htmlParaExibirTermo(valor:string):string {
  if(valor.startsWith(PREFIXO_HTML_TERMO))return sanitizarConteudoTermo(valor.slice(PREFIXO_HTML_TERMO.length));
  return valor.replace(/\r\n?/g,'\n').split('\n').map(l=>'<p>'+escapar(l)+'</p>').join('') || '<p></p>';
}
export function codificarHtmlTermo(html:string):string {return PREFIXO_HTML_TERMO+sanitizarConteudoTermo(html);}
export function normalizarConteudoTermo(valor:string):string {
  if(!valor.startsWith(PREFIXO_HTML_TERMO))return valor.trim();
  const html=htmlParaExibirTermo(valor);
  const texto=sanitizeHtml(html,{allowedTags:[],allowedAttributes:{}}).replace(/&nbsp;|&#160;|&#xA0;|\u00a0/gi,' ').trim();
  if(!texto)throw new Error('CONTEUDO_INVALIDO');
  const normalizado=PREFIXO_HTML_TERMO+html;
  if(normalizado.length>200000)throw new Error('CONTEUDO_INVALIDO');
  return normalizado;
}
