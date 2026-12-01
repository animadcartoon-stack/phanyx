/** Posiciona o menu no viewport, fora do recorte da barra de ferramentas. */
export function posicionarMenuEditor(
  ancora: Pick<DOMRect, "left" | "top" | "bottom">,
  larguraViewport: number,
  alturaViewport: number,
  alturaConteudo: number,
) {
  const margem = 8, intervalo = 4;
  const width = Math.max(0, Math.min(288, larguraViewport - 2 * margem));
  const left = Math.max(margem, Math.min(ancora.left, larguraViewport - width - margem));
  const abaixo = Math.max(0, alturaViewport - ancora.bottom - intervalo - margem);
  const acima = Math.max(0, ancora.top - intervalo - margem);
  const abrirAcima = abaixo < Math.min(320, alturaConteudo) && acima > abaixo;
  const maxHeight = Math.min(320, abrirAcima ? acima : abaixo);
  const altura = Math.min(alturaConteudo, maxHeight);
  const top = abrirAcima ? ancora.top - intervalo - altura : ancora.bottom + intervalo;
  return { left, top: Math.max(margem, top), width, maxHeight };
}

/** Usa a geometria real do portal; não depende do ancestral sticky/overflow. */
export function atualizarPosicaoPainelTabela(slot: HTMLElement, barra: HTMLElement | null) {
  if (!barra) {
    slot.style.removeProperty("--phanyx-table-dock-offset");
    slot.style.removeProperty("--phanyx-table-dock-height");
    return;
  }
  const margem = 8;
  const topoSlot = slot.getBoundingClientRect().top;
  let topoVisivel = margem;
  let fundoVisivel = window.innerHeight - margem;
  // O painel permanece na coluna e respeita também o scrollport administrativo.
  for (let ancestral = slot.parentElement; ancestral; ancestral = ancestral.parentElement) {
    if (ancestral === document.body || ancestral === document.documentElement) continue;
    const overflow = window.getComputedStyle(ancestral).overflowY;
    if (!/^(auto|scroll|hidden|clip|overlay)$/.test(overflow)) continue;
    const rect = ancestral.getBoundingClientRect();
    const topo = rect.top + ancestral.clientTop;
    topoVisivel = Math.max(topoVisivel, topo);
    fundoVisivel = Math.min(fundoVisivel, topo + ancestral.clientHeight);
  }
  const topoPainel = Math.max(topoSlot, topoVisivel, barra.getBoundingClientRect().bottom + margem);
  const offset = Math.max(0, Math.ceil(topoPainel - topoSlot));
  const altura = Math.max(0, Math.floor(fundoVisivel - topoSlot - offset));
  slot.style.setProperty("--phanyx-table-dock-offset", `${offset}px`);
  slot.style.setProperty("--phanyx-table-dock-height", `${altura}px`);
}
