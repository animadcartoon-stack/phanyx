import { Plugin } from "@tiptap/pm/state";
import { cellAround, columnResizingPluginKey, TableMap, updateColumnsOnResize } from "@tiptap/pm/tables";
import type { EditorView } from "@tiptap/pm/view";
import { escalaDoPapel, larguraColunaNoZoom } from "./zoom-editor";

/** Mantém estado, node view e decorações do plugin oficial. Adapta só os gestos com zoom. */
export function adaptarColunasAoZoom(nativo: Plugin, minima: number, borda: number, ultimaColuna: boolean): Plugin {
  if (nativo.spec.key !== columnResizingPluginKey) return nativo;
  const eventos = nativo.spec.props?.handleDOMEvents;
  let cancelar: (() => void) | undefined;
  let desmontando = false;

  function atualizarAlca(view: EditorView, event: MouseEvent) {
    const estado = columnResizingPluginKey.getState(view.state);
    if (!view.editable || !estado || estado.dragging) return;
    let pos = -1;
    const alvo = event.target;
    const celula = alvo instanceof Element ? alvo.closest("td,th") : null;
    if (celula && view.dom.contains(celula)) {
      const r = celula.getBoundingClientRect();
      // Em zoom baixo, não deixar as duas regiões de arraste ocuparem toda a célula.
      const limite = Math.min(borda, r.width / 3);
      const esquerda = Math.abs(event.clientX - r.left) <= limite;
      const direita = Math.abs(event.clientX - r.right) <= limite;
      if (esquerda || direita) {
        const $celula = cellAround(view.state.doc.resolve(view.posAtDOM(celula, 0)));
        if ($celula?.nodeAfter) {
          const tabela = $celula.node(-1), mapa = TableMap.get(tabela), inicio = $celula.start(-1);
          const indice = mapa.map.indexOf($celula.pos - inicio);
          if (direita) pos = $celula.pos;
          else if (indice > 0 && indice % mapa.width !== 0) pos = inicio + mapa.map[indice - 1];
          if (pos !== -1 && !ultimaColuna) {
            const coluna = mapa.colCount(pos - inicio) + view.state.doc.nodeAt(pos)!.attrs.colspan - 1;
            if (coluna === mapa.width - 1) pos = -1;
          }
        }
      }
    }
    if (pos !== estado.activeHandle) view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: pos }));
  }

  function iniciar(view: EditorView, event: MouseEvent, escala: number): boolean {
    if (!view.editable || event.button !== 0 || event.defaultPrevented || cancelar) return false;
    atualizarAlca(view, event);
    const estado = columnResizingPluginKey.getState(view.state);
    if (!estado || estado.activeHandle < 0 || estado.dragging) return false;
    const pos = estado.activeHandle, $celula = view.state.doc.resolve(pos);
    const celula = $celula.nodeAfter;
    const dom = view.nodeDOM(pos);
    if (!celula || !(dom instanceof HTMLElement)) return false;
    const tabela = $celula.node(-1), inicio = $celula.start(-1), mapa = TableMap.get(tabela);
    const coluna = mapa.colCount(pos - inicio) + celula.attrs.colspan - 1;
    const tabelaDom = dom.closest("table");
    const colgroup = tabelaDom?.querySelector("colgroup");
    const janela = view.dom.ownerDocument.defaultView;
    if (!tabelaDom || !colgroup || !janela) return false;
    const larguras: number[] | null = celula.attrs.colwidth;
    let inicial = larguras?.[celula.attrs.colspan - 1] || 0;
    if (!inicial) {
      let restante = dom.offsetWidth, partes = Number(celula.attrs.colspan);
      for (const largura of larguras || []) if (largura > 0) { restante -= largura; partes--; }
      inicial = restante / Math.max(1, partes);
    }
    const documento = view.state.doc;
    const x = event.clientX;
    // A prévia é apenas DOM; o documento recebe uma única transação ao soltar.
    const estilos = [tabelaDom, ...Array.from(colgroup.children)].map(el => [el, el.getAttribute("style")] as const);
    const restaurar = () => { for (const [el, estilo] of estilos) { if (estilo === null) el.removeAttribute("style"); else el.setAttribute("style", estilo); } };
    const valido = () => !desmontando && !view.isDestroyed && view.editable && view.dom.contains(dom) && view.state.doc === documento && escalaDoPapel(view.dom) === escala;
    function limpar() {
      janela!.removeEventListener("mousemove", mover);
      janela!.removeEventListener("mouseup", finalizar);
      janela!.removeEventListener("blur", abortar);
      janela!.removeEventListener("keydown", teclado, true);
      cancelar = undefined;
    }
    function abortar() {
      limpar();
      // Uma transação em outro parágrafo pode reutilizar o mesmo node view da tabela.
      if (!desmontando && !view.isDestroyed && view.dom.contains(dom)) {
        const atual = cellAround(view.state.doc.resolve(view.posAtDOM(dom, 0)))?.node(-1);
        if (atual === tabela) restaurar();
      }
      if (!desmontando && !view.isDestroyed) view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setHandle: -1 }));
    }
    function teclado(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); abortar(); }
    }
    function mover(e: MouseEvent) {
      if (!valido()) { abortar(); return; }
      if (!(e.buttons & 1)) { finalizar(e); return; }
      updateColumnsOnResize(tabela, colgroup!, tabelaDom!, minima, coluna, larguraColunaNoZoom(inicial, e.clientX - x, escala, minima));
    }
    function finalizar(e: MouseEvent) {
      if (e.type === "mouseup" && e.button !== 0) return;
      if (!valido()) { abortar(); return; }
      limpar(); restaurar();
      const tr = view.state.tr;
      const largura = larguraColunaNoZoom(inicial, e.clientX - x, escala, minima);
      if (e.clientX !== x) {
        const visitadas = new Set<number>();
        for (let linha = 0; linha < mapa.height; linha++) {
          const relativa = mapa.map[linha * mapa.width + coluna];
          if (visitadas.has(relativa)) continue;
          visitadas.add(relativa);
          const item = tabela.nodeAt(relativa);
          if (!item) continue;
          const indice = coluna - mapa.colCount(relativa);
          const colwidth = item.attrs.colwidth?.slice() || Array(item.attrs.colspan).fill(0);
          if (colwidth[indice] === largura) continue;
          colwidth[indice] = largura;
          tr.setNodeMarkup(inicio + relativa, null, { ...item.attrs, colwidth });
        }
      }
      view.dispatch(tr.setMeta(columnResizingPluginKey, { setHandle: -1 }));
    }
    event.preventDefault();
    view.dispatch(view.state.tr.setMeta(columnResizingPluginKey, { setDragging: { startX: x, startWidth: inicial } }));
    cancelar = abortar;
    janela.addEventListener("mousemove", mover);
    janela.addEventListener("mouseup", finalizar);
    janela.addEventListener("blur", abortar);
    janela.addEventListener("keydown", teclado, true);
    return true;
  }

  return new Plugin({
    ...nativo.spec,
    props: {
      ...nativo.spec.props,
      handleDOMEvents: {
        ...eventos,
        mousemove(view, event) {
          if (escalaDoPapel(view.dom) === 1 && !cancelar) return eventos?.mousemove?.call(nativo, view, event);
          atualizarAlca(view, event);
          return false;
        },
        mousedown(view, event) {
          const escala = escalaDoPapel(view.dom);
          if (escala === 1 && !cancelar) return eventos?.mousedown?.call(nativo, view, event);
          return iniciar(view, event, escala);
        },
      },
    },
    view(view) {
      desmontando = false;
      const anterior = nativo.spec.view?.(view);
      return {
        update(atual, estadoAnterior) { anterior?.update?.(atual, estadoAnterior); },
        destroy() { desmontando = true; cancelar?.(); anterior?.destroy?.(); },
      };
    },
  });
}
