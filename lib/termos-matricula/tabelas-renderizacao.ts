// Mesma geometria de tabela usada pelo TableView do editor PHANYX.
// A largura inline e o colgroup exportados pelo TipTap prevalecem.
export const CSS_TABELAS_TERMO = `
.phanyx-termo-conteudo{position:relative;display:flow-root;margin:0 -18mm;padding:0 18mm;}
.phanyx-termo-conteudo table{border-collapse:collapse;table-layout:auto;width:auto;margin:2px 0 6px;}
.phanyx-termo-conteudo :is(td,th){border:1px solid #94a3b8;padding:6px;min-width:50px;vertical-align:top;}
.phanyx-termo-conteudo td p,.phanyx-termo-conteudo th p{margin:0;min-height:1lh;white-space:pre-wrap;}
.phanyx-termo-conteudo table[data-phanyx-table-mode="free"]{transform:translateY(2px);margin:0 !important;}
`;

// Apenas coordenadas numericas da folha, nunca CSS fornecido pelo usuario.
// X e limitado pela folha A4; Y admite documentos extensos (ate ~89 folhas).
export function posicaoLivreTabelaTermo(x:string|null|undefined,y:string|null|undefined) {
  const numero=/^\d{1,6}(?:\.\d{1,3})?$/;
  if (!x || !y || !numero.test(x) || !numero.test(y)) return null;
  const px=Number(x),py=Number(y);
  return px<=794 && py<=100000 ? {x:px,y:py} : null;
}

// A tabela em posicao livre nao ocupa altura no fluxo normal. Reservar
// sua altura antes de apresentar as perguntas/assinatura abaixo do termo.
export function reservarAlturaTabelasLivres(doc:Document) {
  const conteudo=doc.querySelector<HTMLElement>('.phanyx-termo-conteudo');
  if (!conteudo) return;
  conteudo.style.minHeight='';
  const topo=conteudo.getBoundingClientRect().top;
  let altura=0;
  for (const tabela of conteudo.querySelectorAll<HTMLTableElement>('table[data-phanyx-table-mode="free"]')) {
    const posicao=posicaoLivreTabelaTermo(tabela.getAttribute('data-phanyx-table-x'),tabela.getAttribute('data-phanyx-table-y'));
    if (!posicao) continue;
    tabela.style.position='absolute';
    tabela.style.left=`${posicao.x}px`;
    tabela.style.top=`${posicao.y}px`;
    altura=Math.max(altura,tabela.getBoundingClientRect().bottom-topo+6);
  }
  altura=Math.max(altura,conteudo.getBoundingClientRect().height);
  conteudo.style.minHeight=`${Math.ceil(altura)}px`;
}
