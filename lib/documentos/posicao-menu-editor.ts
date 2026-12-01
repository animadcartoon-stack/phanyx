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
