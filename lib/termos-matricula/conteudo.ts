import sanitizeHtml from 'sanitize-html';

// Marcador explicito: versoes antigas continuam sendo texto, nao HTML.
export const PREFIXO_HTML_TERMO = 'PHANYX_TERMO_HTML_V1\n';
const escapar = (s:string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const medida = /^(?:0|\d{1,4}(?:\.\d{1,3})?(?:px|pt|cm|em|rem|%))$/i;
const cor = /^(?:#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0(?:\.\d+)?|1))?\s*\)|black|white|red|blue|green|transparent)$/i;
export function sanitizarConteudoTermo(html:string):string {
  return sanitizeHtml(html,{
    allowedTags:['p','div','span','br','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','strike','del','sub','sup','ul','ol','li','blockquote','hr','table','thead','tbody','tfoot','tr','td','th','colgroup','col','code','pre'],
    allowedAttributes:{'*':['style'],ol:['start','data-phanyx-list'],ul:['data-phanyx-list'],td:['colspan','rowspan','colwidth'],th:['colspan','rowspan','colwidth'],col:['span']},
    allowedStyles:{'*':{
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
    }},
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
