"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent } from "react";
import { useLocale } from "next-intl";
import { limitarZoom, zoomDeEncaixe, scrollCentralizado } from "@/lib/documentos/zoom-editor";

const rotulos: Record<string, string[]> = {
  "pt-BR": ["Mão", "Largura", "Página", "Centralizar", "Zoom do papel"],
  "pt-PT": ["Mão", "Largura", "Página", "Centrar", "Zoom do papel"],
  "en-US": ["Hand", "Width", "Page", "Center", "Paper zoom"],
  "es-ES": ["Mano", "Ancho", "Página", "Centrar", "Zoom del papel"],
  "fr-FR": ["Main", "Largeur", "Page", "Centrer", "Zoom du papier"],
};
const larguraA4 = 210 * 96 / 25.4;
const alturaA4 = 297 * 96 / 25.4;
const chave = "phanyx.editor.zoom.v1";
type Modo = "manual" | "width" | "page";

export default function AreaPapelZoomPHANYX({ children, modoTermo }: { children: ReactNode; modoTermo: boolean }) {
  const locale = useLocale();
  const t = rotulos[locale] || rotulos["en-US"];
  const area = useRef<HTMLDivElement>(null);
  const folha = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(100);
  const [modo, setModo] = useState<Modo>("width");
  const [mao, setMao] = useState(false);
  const [espaco, setEspaco] = useState(false);
  const [pronto, setPronto] = useState(false);
  const ancora = useRef<{ x: number; y: number } | null>(null);
  const gesto = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(chave) || "null");
      if (salvo && ["manual", "width", "page"].includes(salvo.modo) && Number.isFinite(salvo.zoom)) {
        setModo(salvo.modo); setZoom(limitarZoom(salvo.zoom));
      }
    } catch { /* Preferências indisponíveis não impedem edição. */ }
    setPronto(true);
  }, []);
  useEffect(() => {
    if (!pronto) return;
    try { localStorage.setItem(chave, JSON.stringify({ zoom, modo })); } catch { /* sem armazenamento */ }
  }, [zoom, modo, pronto]);
  function guardarCentro() {
    const a = area.current, f = folha.current;
    if (!a || !f) return;
    const ar = a.getBoundingClientRect(), fr = f.getBoundingClientRect();
    ancora.current = { x: (ar.left + a.clientWidth / 2 - fr.left) / fr.width, y: (ar.top + a.clientHeight / 2 - fr.top) / fr.height };
  }
  function mudarZoom(valor: number) {
    const novo = limitarZoom(valor);
    if (novo !== zoom) guardarCentro();
    setModo("manual"); setZoom(novo);
  }
  function centralizar() {
    const a = area.current;
    if (a) { a.scrollLeft = (a.scrollWidth - a.clientWidth) / 2; a.scrollTop = (a.scrollHeight - a.clientHeight) / 2; }
  }
  useLayoutEffect(() => {
    const a = area.current, f = folha.current, p = ancora.current;
    if (!a || !f || !p) return;
    const ar = a.getBoundingClientRect(), fr = f.getBoundingClientRect();
    a.scrollLeft = scrollCentralizado(a.scrollLeft, fr.left - ar.left, fr.width, p.x, a.clientWidth);
    a.scrollTop = scrollCentralizado(a.scrollTop, fr.top - ar.top, fr.height, p.y, a.clientHeight);
    ancora.current = null;
  }, [zoom]);
  useEffect(() => {
    const a = area.current;
    if (!a || !pronto) return;
    let larguraAnterior = a.clientWidth;
    let scrollAnterior = a.scrollLeft;
    const guardarScroll = () => { if (a.clientWidth === larguraAnterior) scrollAnterior = a.scrollLeft; };
    const atualizar = () => {
      if (modo !== "manual") {
        const novo = zoomDeEncaixe(a.clientWidth, a.clientHeight, larguraA4, alturaA4 + (modoTermo ? 100 : 0), modo === "page");
        if (novo !== zoomRef.current) { guardarCentro(); setZoom(novo); }
      } else if (larguraAnterior !== a.clientWidth) {
        const larguraFolha = folha.current?.getBoundingClientRect().width || larguraA4 * zoomRef.current / 100;
        const esquerdaAnterior = Math.max(16, (larguraAnterior - larguraFolha) / 2);
        const esquerdaNova = Math.max(16, (a.clientWidth - larguraFolha) / 2);
        a.scrollLeft = Math.max(0, scrollAnterior + (larguraAnterior - a.clientWidth) / 2 + esquerdaNova - esquerdaAnterior);
      }
      larguraAnterior = a.clientWidth;
      scrollAnterior = a.scrollLeft;
    };
    const obs = new ResizeObserver(atualizar); obs.observe(a); a.addEventListener("scroll", guardarScroll); atualizar();
    return () => { obs.disconnect(); a.removeEventListener("scroll", guardarScroll); };
  }, [modo, pronto, modoTermo]);
  useEffect(() => {
    const a = area.current;
    if (!a) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); const novo = limitarZoom(zoomRef.current - Math.sign(e.deltaY) * 5); if (novo !== zoomRef.current) guardarCentro(); setModo("manual"); setZoom(novo);
    };
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || !(e.target instanceof HTMLElement) || !a.contains(e.target) || e.target.closest("input,textarea,button,select,[contenteditable=true]")) return;
      e.preventDefault(); setEspaco(true);
    };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") setEspaco(false); };
    const blur = () => setEspaco(false);
    a.addEventListener("wheel", wheel, { passive: false }); a.addEventListener("keydown", down);
    window.addEventListener("keyup", up); window.addEventListener("blur", blur);
    return () => { a.removeEventListener("wheel", wheel); a.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", blur); };
  }, []);
  function iniciar(e: PointerEvent<HTMLDivElement>) {
    const a = area.current;
    if (!a || e.button !== 0 || (!mao && !espaco)) return;
    e.preventDefault(); e.stopPropagation();
    gesto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: a.scrollLeft, top: a.scrollTop };
    a.setPointerCapture(e.pointerId);
  }
  function mover(e: PointerEvent<HTMLDivElement>) {
    const a = area.current, g = gesto.current;
    if (!a || !g || g.id !== e.pointerId) return;
    a.scrollLeft = g.left - (e.clientX - g.x); a.scrollTop = g.top - (e.clientY - g.y);
  }
  function terminar(e: PointerEvent<HTMLDivElement>) { if (gesto.current?.id === e.pointerId) gesto.current = null; }
  const botao = "rounded-md border border-slate-300 px-2 py-1 dark:border-slate-600";
  return <div className="phanyx-zoom-workbench min-w-0">
    <div ref={area} tabIndex={0} aria-label={t[4]} className={"phanyx-zoom-viewport bg-slate-100 dark:bg-slate-950" + (modoTermo ? " phanyx-termo-area-papel" : "")} data-hand={mao || espaco}
      onPointerDownCapture={iniciar} onPointerMove={mover} onPointerUp={terminar} onPointerCancel={terminar} onLostPointerCapture={terminar}>
      <div className="phanyx-zoom-stage"><div ref={folha} className="phanyx-zoom-sheet w-[210mm] shadow-2xl" data-phanyx-paper-scale={zoom / 100} style={{ width: "210mm", zoom: zoom / 100 }}>{children}</div></div>
    </div>
    <div className="phanyx-zoom-controls flex flex-wrap items-center gap-2 border-t border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
      <span>A4 · 210 × 297 mm</span>
      <button type="button" className={botao} aria-pressed={mao} onClick={() => setMao(v => !v)}>✋ {t[0]}</button>
      <button type="button" className={botao} aria-label="−" onClick={() => mudarZoom(zoom - 5)}>−</button>
      <input aria-label={t[4]} type="range" min={25} max={200} step={1} value={zoom} onChange={e => mudarZoom(Number(e.target.value))} className="w-24" />
      <button type="button" className={botao} aria-label="+" onClick={() => mudarZoom(zoom + 5)}>+</button>
      <span>{zoom}%</span>
      <button type="button" className={botao} aria-pressed={modo === "width"} onClick={() => setModo("width")}>{t[1]}</button>
      <button type="button" className={botao} aria-pressed={modo === "page"} onClick={() => setModo("page")}>{t[2]}</button>
      <button type="button" className={botao} onClick={centralizar}>{t[3]}</button>
      <button type="button" className={botao} onClick={() => mudarZoom(100)}>100%</button>
    </div>
  </div>;
}
