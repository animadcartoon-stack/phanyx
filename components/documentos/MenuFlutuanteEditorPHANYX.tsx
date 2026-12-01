"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { posicionarMenuEditor } from "@/lib/documentos/posicao-menu-editor";

export default function MenuFlutuanteEditorPHANYX({ ancora, focarAoAbrir, rotulo, aoFechar, children }: {
  ancora: HTMLButtonElement;
  focarAoAbrir: boolean;
  rotulo: string;
  aoFechar: () => void;
  children: ReactNode;
}) {
  const painel = useRef<HTMLDivElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  const [posicao, setPosicao] = useState<ReturnType<typeof posicionarMenuEditor> | null>(null);

  useLayoutEffect(() => {
    function atualizar() {
      if (!ancora.isConnected || getComputedStyle(ancora).visibility === "hidden") {
        fechar.current();
        return;
      }
      const rect = ancora.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) { fechar.current(); return; }
      setPosicao(posicionarMenuEditor(rect, window.innerWidth, window.innerHeight, painel.current ? painel.current.scrollHeight + 2 : 320));
    }
    atualizar();
    window.addEventListener("resize", atualizar);
    document.addEventListener("scroll", atualizar, true);
    return () => {
      window.removeEventListener("resize", atualizar);
      document.removeEventListener("scroll", atualizar, true);
    };
  }, [ancora]);

  const focou = useRef(false);
  useEffect(() => {
    if (posicao && focarAoAbrir && !focou.current) {
      focou.current = true;
      painel.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    }
  }, [posicao, focarAoAbrir]);

  useEffect(() => {
    function fora(event: globalThis.PointerEvent) {
      const alvo = event.target as Node | null;
      if (!ancora.contains(alvo) && !painel.current?.contains(alvo)) fechar.current();
    }
    function teclado(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault(); fechar.current();
        if (ancora.isConnected) ancora.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", fora, true);
    document.addEventListener("keydown", teclado);
    return () => {
      document.removeEventListener("pointerdown", fora, true);
      document.removeEventListener("keydown", teclado);
    };
  }, [ancora]);

  return createPortal(
    <div ref={painel} role="group" aria-label={rotulo}
      className="phanyx-editor-list-popover fixed overflow-auto rounded-xl border border-slate-300 bg-white p-2 text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-950 dark:text-white"
      style={{ width: "min(288px, calc(100vw - 16px))", maxHeight: 320, ...posicao, visibility: posicao ? "visible" : "hidden", zIndex: 2147483002, overscrollBehavior: "contain" }}
      onMouseDownCapture={event => { if ((event.target as Element).closest("button")) event.preventDefault(); }}>
      {children}
    </div>, document.body);
}
