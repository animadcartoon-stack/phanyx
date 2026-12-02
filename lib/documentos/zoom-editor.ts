export function limitarZoom(valor: number) { return Math.max(25, Math.min(200, Math.round(valor))); }
export function zoomDeEncaixe(w: number, h: number, papelW: number, papelH: number, pagina: boolean) {
  return limitarZoom(Math.floor(Math.min((w - 32) / papelW, pagina ? (h - 32) / papelH : 2) * 100));
}
export function scrollCentralizado(scroll: number, inicio: number, tamanho: number, ancora: number, viewport: number) {
  return Math.max(0, scroll + inicio + tamanho * ancora - viewport / 2);
}
export function escalaDoPapel(elemento: Element) {
  return Number(elemento.closest('[data-phanyx-paper-scale]')?.getAttribute('data-phanyx-paper-scale')) || 1;
}
/** Medidas do documento em pixels reais, não pixels de tela. */
export function retanguloDocumento(elemento: Element) {
  const r = elemento.getBoundingClientRect(), z = escalaDoPapel(elemento);
  return { left: r.left / z, top: r.top / z, width: r.width / z, height: r.height / z };
}

/** Converte a diferença de coordenadas da tela em largura real do documento. */
export function larguraColunaNoZoom(inicial: number, deltaTela: number, escala: number, minima: number) {
  const fator = Number.isFinite(escala) && escala > 0 ? escala : 1;
  return Math.max(minima, Math.round(inicial + deltaTela / fator));
}
