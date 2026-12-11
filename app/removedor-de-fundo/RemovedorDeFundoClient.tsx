"use client";

import { useEffect, useRef, useState } from "react";
import * as bodySegmentation from "@tensorflow-models/body-segmentation";
import * as bodyPix from "@tensorflow-models/body-pix";
import "@tensorflow/tfjs";
import CropImageModal, { type CropAplicado } from "./components/CropImageModal";
import type { LocalePhanyx } from "@/i18n/config";
import { backgroundRemoverT } from "@/lib/background-remover-i18n";

const LIMITE_IMAGEM_BYTES = 10 * 1024 * 1024;

type DownloadTipo = "png" | "jpg" | "webp";
type ModoRemocao = "assinatura" | "objeto" | "pessoa";
type MotorPessoa = "mediapipe" | "bodypix";
type FerramentaPincel = "apagar" | "restaurar";
type TexturaPincel = "duro" | "medio" | "suave";

export default function RemovedorDeFundoClient({ locale = "pt-BR" }: { locale?: LocalePhanyx }) {
  const tr = (source: string, vars?: Record<string, string | number>) =>
    backgroundRemoverT(locale, source, vars);
  function mensagemFalhaApi(status: number, codigo: unknown, fallback: string) {
    if (status === 401 || codigo === "NAO_AUTENTICADO") {
      return tr("Entre na sua conta PHANYX para usar esta opção de IA.");
    }
    if (codigo === "SEM_CREDITOS") return tr("Você não possui créditos de IA suficientes.");
    return tr(fallback);
  }
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagemOriginalRef = useRef<HTMLImageElement | null>(null);
  const imagemResultadoRef = useRef<HTMLImageElement | null>(null);
  const editandoPincelRef = useRef(false);
  const arrastandoResultadoRef = useRef(false);
  const ultimoMouseResultadoRef = useRef({ x: 0, y: 0 });
  const arrastandoOriginalRef = useRef(false);
  const ultimoMouseOriginalRef = useRef({ x: 0, y: 0 });
  const ultimoPontoPincelRef = useRef<{ x: number; y: number } | null>(null);
  const historicoEdicaoRef = useRef<string[]>([]);
  const espacoPressionadoRef = useRef(false);
  const [espacoPressionado, setEspacoPressionado] = useState(false);
  const baseEdicaoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagemOriginalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const estadoEntradaRefinamentoRef = useRef<{
    imagemFinal: string;
    imagemOriginal: string | null;
    imagemBaseEdicao: string | null;
    baseCanvas: string | null;
    originalCanvas: string | null;
  } | null>(null);

  const [pixelsSelecionados, setPixelsSelecionados] = useState<Set<number> | null>(null);
  const pixelsSelecionadosRef = useRef<Set<number> | null>(null);
  const varinhaPressionadaRef = useRef(false);
  const varinhaArrastouRef = useRef(false);
  const modoVarinhaOperacaoRef = useRef<"substituir" | "adicionar" | "remover">("substituir");
  const inicioVarinhaRef = useRef<{ x: number; y: number } | null>(null);
  const ultimoPontoPincelSelecaoRef = useRef<{ x: number; y: number } | null>(null);
  const ultimoOverlayVarinhaRef = useRef(0);

  const [overlayVarinha, setOverlayVarinha] = useState<string | null>(null);

  const [maoAtiva, setMaoAtiva] = useState(false);

  const [pacoteCheckout, setPacoteCheckout] = useState<number | null>(null);

  const [menuIAAberto, setMenuIAAberto] = useState(false);

  const [tamanhoPincel, setTamanhoPincel] = useState(24);

  const canvasRemoverObjetoRef = useRef<HTMLCanvasElement | null>(null);
  const pintandoObjetoRef = useRef(false);

  const arrastandoImagemRef = useRef(false);

  const inicioArrastoRef = useRef({
  x: 0,
  y: 0,
});

  const panInicioRef = useRef({
  x: 0,
  y: 0,
});

  const toquePinchRef = useRef<{
  distancia: number;
  zoom: number;
} | null>(null);

  const toqueArrasteRef = useRef<{ x: number; y: number } | null>(null);

  const [imagemOriginal, setImagemOriginal] = useState<string | null>(null);
  const [imagemFinal, setImagemFinal] = useState<string | null>(null);
  const [temResultadoReal, setTemResultadoReal] = useState(false);
  const [imagemBaseEdicao, setImagemBaseEdicao] = useState<string | null>(null);

  const [modalCorteAberto, setModalCorteAberto] = useState(false);

  const [fundoPreview, setFundoPreview] = useState<
    "xadrez" | "verde" | "azul" | "preto" | "branco"
  >("verde");

  const [dimensoesImagem, setDimensoesImagem] = useState<{
    largura: number;
    altura: number;
  } | null>(null);

  const [sensibilidade, setSensibilidade] = useState(32);
  const [suavizacao, setSuavizacao] = useState(2);
  const [brilho, setBrilho] = useState(100);
  const [contraste, setContraste] = useState(130);
  const [saturacao, setSaturacao] = useState(100);
  const [opacidade, setOpacidade] = useState(100);
  const [zoomResultado, setZoomResultado] = useState(1);
  const [zoomOriginal, setZoomOriginal] = useState(1);
  const [panOriginal, setPanOriginal] = useState({ x: 0, y: 0 });

  const [comparadorAntesDepois, setComparadorAntesDepois] = useState(50);

  const [compradorCreditos, setCompradorCreditos] = useState({
  nome: "",
  email: "",
  whatsapp: "",
});

  const toqueOriginalRef = useRef<{
  x: number;
  y: number;
} | null>(null);

const pinchOriginalRef = useRef<{
  distancia: number;
  zoom: number;
} | null>(null);

  const [panResultado, setPanResultado] = useState({ x: 0, y: 0 });
  const [intensidadeTraco, setIntensidadeTraco] = useState(60);
  const [modo, setModo] = useState<ModoRemocao>("assinatura");
  const [motorPessoa, setMotorPessoa] = useState<MotorPessoa>("mediapipe");
  const [manterObjetoPrincipal, setManterObjetoPrincipal] = useState(false);
  const [removerBrancoInterno, setRemoverBrancoInterno] = useState(false);
  const [varinhaAtiva, setVarinhaAtiva] = useState(false);
  const [toleranciaVarinha, setToleranciaVarinha] = useState(35);
  const [creditosPublicosLiberados, setCreditosPublicosLiberados] = useState(false);

  const [coresAlvoManuais, setCoresAlvoManuais] = useState<
    { r: number; g: number; b: number }[]
  >([]);

  const [pontoVarinha, setPontoVarinha] = useState<{
  x: number;
  y: number;
} | null>(null);

  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const [popupProcessandoIA, setPopupProcessandoIA] = useState(false);
  const [progressoFakeIA, setProgressoFakeIA] = useState(0);
  const [mostrarAjuda, setMostrarAjuda] = useState(false);
  const [modalRefinamentoAberto, setModalRefinamentoAberto] = useState(false);
  const [modalRemoverObjetoAberto, setModalRemoverObjetoAberto] = useState(false);
  const [popupComprarCreditosAberto, setPopupComprarCreditosAberto] = useState(false);
  const [comprandoPacote, setComprandoPacote] = useState<number | null>(null);
  const [pincelAtivo, setPincelAtivo] = useState(false);
  const [ferramentaPincel, setFerramentaPincel] = useState<FerramentaPincel>("apagar");
  
  const [usarPressaoCaneta, setUsarPressaoCaneta] = useState(true);
  const [texturaPincel, setTexturaPincel] = useState<TexturaPincel>("medio");
  const [featherPincel, setFeatherPincel] = useState(0.45);

  const [intensidadeHalo, setIntensidadeHalo] = useState(88);
  const [larguraHalo, setLarguraHalo] = useState(5);

  const [historicoMascaras, setHistoricoMascaras] = useState<ImageData[]>([]);

  const [mostrarLupa, setMostrarLupa] = useState(false);

  const [posicaoCursor, setPosicaoCursor] = useState({
  x: 0,
  y: 0,
});

  const [posicaoImagemCursor, setPosicaoImagemCursor] = useState({
  x: 0,
  y: 0,
});

  function carregarImagem(file: File) {
    if (!file.type.startsWith("image/")) {
      setErro(tr("Envie apenas arquivos de imagem."));
      return;
    }

    if (file.size > LIMITE_IMAGEM_BYTES) {
      setErro(tr("A imagem deve ter até 10 MB."));
      return;
    }

    setErro("");
    setImagemFinal(null);
    setTemResultadoReal(false);
    setPincelAtivo(false);
    historicoEdicaoRef.current = [];
    baseEdicaoCanvasRef.current = null;
    imagemOriginalCanvasRef.current = null;
    setCoresAlvoManuais([]);
    setVarinhaAtiva(false);
    setZoomResultado(1);
    setPanResultado({ x: 0, y: 0 });
    setZoomOriginal(1);
    setPanOriginal({ x: 0, y: 0 });

    const reader = new FileReader();

reader.onload = () => {
  const dataUrl = String(reader.result || "");

  setImagemOriginal(dataUrl);

  const img = new Image();
  img.src = dataUrl;

  img.onload = () => {
    setDimensoesImagem({
      largura: img.width,
      altura: img.height,
    });
  };

  img.onerror = () => {
    setErro(tr("Não foi possível carregar essa imagem."));
  };
};

reader.onerror = () => {
  setErro(tr("Não foi possível ler essa imagem."));
};

reader.readAsDataURL(file);
  }

  function pixelIndex(x: number, y: number, width: number) {
    return y * width + x;
  }

  function dataIndex(x: number, y: number, width: number) {
    return (y * width + x) * 4;
  }

  function distanciaCor(
    r: number,
    g: number,
    b: number,
    baseR: number,
    baseG: number,
    baseB: number
  ) {
    return Math.sqrt(
      Math.pow(r - baseR, 2) +
        Math.pow(g - baseG, 2) +
        Math.pow(b - baseB, 2)
    );
  }

  function rgbParaHsl(r: number, g: number, b: number) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);

    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      if (max === g) h = (b - r) / d + 2;
      if (max === b) h = (r - g) / d + 4;

      h /= 6;
    }

    return {
      h: h * 360,
      s: s * 100,
      l: l * 100,
    };
  }

  function diferencaHue(a: number, b: number) {
    const diff = Math.abs(a - b);
    return Math.min(diff, 360 - diff);
  }

  function pareceCorDoFundo(
    r: number,
    g: number,
    b: number,
    baseR: number,
    baseG: number,
    baseB: number,
    sensibilidadeAtual: number
  ) {
    const distRgb = distanciaCor(r, g, b, baseR, baseG, baseB);

    const cor = rgbParaHsl(r, g, b);
    const base = rgbParaHsl(baseR, baseG, baseB);

    const diffHue = diferencaHue(cor.h, base.h);
    const diffSat = Math.abs(cor.s - base.s);
    const diffLum = Math.abs(cor.l - base.l);

    const toleranciaRgb = sensibilidadeAtual * 3.2;
    const toleranciaHue = Math.max(8, sensibilidadeAtual * 1.1);
    const toleranciaSat = Math.max(12, sensibilidadeAtual * 1.4);
    const toleranciaLum = Math.max(14, sensibilidadeAtual * 1.7);

    const parecidoPorRgb = distRgb <= toleranciaRgb;

    const parecidoPorCor =
      diffHue <= toleranciaHue &&
      diffSat <= toleranciaSat &&
      diffLum <= toleranciaLum;

    return parecidoPorRgb || parecidoPorCor;
  }

  function ajustarCanal(
    valor: number,
    brilhoAtual: number,
    contrasteAtual: number
  ) {
    let v = valor;

    v = v * (brilhoAtual / 100);

    const fator = contrasteAtual / 100;
    v = (v - 128) * fator + 128;

    return Math.max(0, Math.min(255, v));
  }

  function aplicarSaturacao(
    r: number,
    g: number,
    b: number,
    saturacaoAtual: number
  ) {
    const cinza = 0.299 * r + 0.587 * g + 0.114 * b;
    const fator = saturacaoAtual / 100;

    return {
      r: Math.max(0, Math.min(255, cinza + (r - cinza) * fator)),
      g: Math.max(0, Math.min(255, cinza + (g - cinza) * fator)),
      b: Math.max(0, Math.min(255, cinza + (b - cinza) * fator)),
    };
  }

  function encontrarObjetoPrincipal(
    alpha: Uint8Array,
    width: number,
    height: number
  ) {
    const visitado = new Uint8Array(width * height);
    let melhorComponente: number[] = [];

    const direcoes = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const inicio = pixelIndex(x, y, width);

        if (visitado[inicio] || alpha[inicio] === 0) continue;

        const fila: number[] = [inicio];
        const componente: number[] = [];
        visitado[inicio] = 1;

        while (fila.length) {
          const atual = fila.pop()!;
          componente.push(atual);

          const cx = atual % width;
          const cy = Math.floor(atual / width);

          for (const [dx, dy] of direcoes) {
            const nx = cx + dx;
            const ny = cy + dy;

            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

            const np = pixelIndex(nx, ny, width);

            if (!visitado[np] && alpha[np] > 0) {
              visitado[np] = 1;
              fila.push(np);
            }
          }
        }

        if (componente.length > melhorComponente.length) {
          melhorComponente = componente;
        }
      }
    }

    return new Set(melhorComponente);
  }

function selecionarRegiaoConectada(
  imageData: ImageData,
  startX: number,
  startY: number,
  tolerancia: number
) {
  const { width, height, data } = imageData;

  if (
    startX < 0 ||
    startY < 0 ||
    startX >= width ||
    startY >= height
  ) {
    return new Set<number>();
  }

  const indiceInicial = (startY * width + startX) * 4;

  const rBase = data[indiceInicial];
  const gBase = data[indiceInicial + 1];
  const bBase = data[indiceInicial + 2];
  const aBase = data[indiceInicial + 3];

  // A varinha normal deve obedecer exatamente ao ponto clicado.
  // Não procuramos outra "semente" ao redor do clique.
  const alphaMinimoVisivel = 8;

  if (aBase <= alphaMinimoVisivel) {
    return new Set<number>();
  }

  const selecionados = new Set<number>();
  const visitados = new Uint8Array(width * height);

  // Fila com tamanho máximo de width*height.
  // Cada pixel é marcado ao entrar na fila, evitando duplicações.
  const fila = new Int32Array(width * height);
  let inicioFila = 0;
  let fimFila = 0;

  const pixelInicial = startY * width + startX;
  fila[fimFila++] = pixelInicial;
  visitados[pixelInicial] = 1;

  const limiteRgb = Math.max(18, tolerancia * 2.15);
  const limiteCanal = Math.max(14, tolerancia * 1.55);
  const limiteAlpha = Math.max(30, tolerancia * 2.0);

  function pixelCompativel(pixel: number) {
    const i = pixel * 4;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];

    if (a <= alphaMinimoVisivel) {
      return false;
    }

    const dr = r - rBase;
    const dg = g - gBase;
    const db = b - bBase;

    const distanciaRgb = Math.sqrt(
      dr * dr +
      dg * dg +
      db * db
    );

    const maiorDiferencaCanal = Math.max(
      Math.abs(dr),
      Math.abs(dg),
      Math.abs(db)
    );

    const diferencaAlpha = Math.abs(a - aBase);

    return (
      distanciaRgb <= limiteRgb &&
      maiorDiferencaCanal <= limiteCanal &&
      diferencaAlpha <= limiteAlpha
    );
  }

  while (inicioFila < fimFila) {
    const pixel = fila[inicioFila++];

    if (!pixelCompativel(pixel)) {
      continue;
    }

    selecionados.add(pixel);

    const x = pixel % width;
    const y = Math.floor(pixel / width);

    function adicionar(nx: number, ny: number) {
      if (
        nx < 0 ||
        ny < 0 ||
        nx >= width ||
        ny >= height
      ) {
        return;
      }

      const np = ny * width + nx;

      if (visitados[np]) {
        return;
      }

      visitados[np] = 1;
      fila[fimFila++] = np;
    }

    adicionar(x + 1, y);
    adicionar(x - 1, y);
    adicionar(x, y + 1);
    adicionar(x, y - 1);
  }

  return selecionados;
}
  
  function selecionarCorManual(e: React.MouseEvent<HTMLImageElement>) {
    if (!imagemOriginalRef.current) return;
      
    const img = imagemOriginalRef.current;
    const rect = img.getBoundingClientRect();

    const x = Math.floor(
      ((e.clientX - rect.left) / rect.width) * img.naturalWidth
    );
    const y = Math.floor(
      ((e.clientY - rect.top) / rect.height) * img.naturalHeight
    );

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = img.naturalWidth;
    tempCanvas.height = img.naturalHeight;

    const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
    if (!tempCtx) return;

    tempCtx.drawImage(img, 0, 0);

    const pixel = tempCtx.getImageData(x, y, 1, 1).data;

    if (varinhaAtiva) {
  setCoresAlvoManuais([
    {
      r: pixel[0],
      g: pixel[1],
      b: pixel[2],
    },
  ]);

  removerFundo();

  return;
}

    setCoresAlvoManuais((cores) => {
      const novaCor = {
        r: pixel[0],
        g: pixel[1],
        b: pixel[2],
      };

      setModo("objeto");
      setRemoverBrancoInterno(true);
      setPontoVarinha({ x, y });
      setVarinhaAtiva(false);
      setAviso(tr("Cor capturada. A varinha mágica vai remover tons parecidos com essa cor."));

      const jaExisteParecida = cores.some(
        (cor) =>
          distanciaCor(
            cor.r,
            cor.g,
            cor.b,
            novaCor.r,
            novaCor.g,
            novaCor.b
          ) < 12
      );

      if (jaExisteParecida) return cores;

      return [...cores, novaCor];
    });
  }

  function guardarBaseEdicao(canvas: HTMLCanvasElement) {
    const baseCanvas = document.createElement("canvas");
    baseCanvas.width = canvas.width;
    baseCanvas.height = canvas.height;

    const baseCtx = baseCanvas.getContext("2d");
    if (!baseCtx) return;

    baseCtx.drawImage(canvas, 0, 0);
    baseEdicaoCanvasRef.current = baseCanvas;
    const originalCanvas = document.createElement("canvas");
originalCanvas.width = canvas.width;
originalCanvas.height = canvas.height;

const originalCtx = originalCanvas.getContext("2d");
if (originalCtx) {
  originalCtx.drawImage(canvas, 0, 0);
  imagemOriginalCanvasRef.current = originalCanvas;
}
    setImagemBaseEdicao(baseCanvas.toDataURL("image/png"));
  }

  function salvarHistoricoEdicao() {
  if (!imagemFinal) return;

  historicoEdicaoRef.current = [
    ...historicoEdicaoRef.current.slice(-14),
    imagemFinal,
  ];
}

function carregarImagemDataUrl(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(tr("Não foi possível carregar a imagem.")));
    img.src = src;
  });
}

async function criarCanvasDeImagem(
  src: string,
  largura?: number,
  altura?: number
) {
  const img = await carregarImagemDataUrl(src);
  const canvas = document.createElement("canvas");
  canvas.width = largura ?? img.naturalWidth;
  canvas.height = altura ?? img.naturalHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(tr("Não foi possível preparar o canvas."));

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return canvas;
}

async function sincronizarCanvasPrincipal(src: string) {
  if (!canvasRef.current) return;

  const img = await carregarImagemDataUrl(src);
  const canvas = canvasRef.current;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
}

function abrirRefinamento() {
  if (!imagemFinal) return;

  estadoEntradaRefinamentoRef.current = {
    imagemFinal,
    imagemOriginal,
    imagemBaseEdicao,
    baseCanvas: baseEdicaoCanvasRef.current?.toDataURL("image/png") ?? null,
    originalCanvas: imagemOriginalCanvasRef.current?.toDataURL("image/png") ?? null,
  };

  setPixelsSelecionados(null);
  setOverlayVarinha(null);
  setModalRefinamentoAberto(true);
}

function salvarEdicaoRefinamento() {
  if (!canvasRef.current) return;

  const atual = canvasRef.current.toDataURL("image/png");
  setImagemFinal(atual);
  setTemResultadoReal(true);

  estadoEntradaRefinamentoRef.current = {
    imagemFinal: atual,
    imagemOriginal,
    imagemBaseEdicao,
    baseCanvas: baseEdicaoCanvasRef.current?.toDataURL("image/png") ?? null,
    originalCanvas: imagemOriginalCanvasRef.current?.toDataURL("image/png") ?? null,
  };

  setAviso(tr("Edição salva. Você pode continuar refinando ou concluir."));
}

function concluirRefinamento() {
  if (canvasRef.current) {
    setImagemFinal(canvasRef.current.toDataURL("image/png"));
    setTemResultadoReal(true);
  }

  setPixelsSelecionados(null);
  setOverlayVarinha(null);
  estadoEntradaRefinamentoRef.current = null;
  setModalRefinamentoAberto(false);
}

async function cancelarAlteracoesRefinamento() {
  const estado = estadoEntradaRefinamentoRef.current;

  if (estado) {
    setImagemFinal(estado.imagemFinal);
    setImagemOriginal(estado.imagemOriginal);
    setImagemBaseEdicao(estado.imagemBaseEdicao);
    setTemResultadoReal(true);

    await sincronizarCanvasPrincipal(estado.imagemFinal);

    baseEdicaoCanvasRef.current = estado.baseCanvas
      ? await criarCanvasDeImagem(estado.baseCanvas)
      : null;

    imagemOriginalCanvasRef.current = estado.originalCanvas
      ? await criarCanvasDeImagem(estado.originalCanvas)
      : null;
  }

  setPixelsSelecionados(null);
  setOverlayVarinha(null);
  setZoomResultado(1);
  setPanResultado({ x: 0, y: 0 });
  estadoEntradaRefinamentoRef.current = null;
  setModalRefinamentoAberto(false);
  setAviso(tr("Alterações não salvas do refinamento foram descartadas."));
}

async function cortarImagemPeloMesmoRecorte(
  src: string,
  recorte: CropAplicado
) {
  const img = await carregarImagemDataUrl(src);

  const escalaX = img.naturalWidth / recorte.naturalWidth;
  const escalaY = img.naturalHeight / recorte.naturalHeight;

  const sx = Math.max(0, recorte.x * escalaX);
  const sy = Math.max(0, recorte.y * escalaY);
  const sw = Math.min(img.naturalWidth - sx, recorte.largura * escalaX);
  const sh = Math.min(img.naturalHeight - sy, recorte.altura * escalaY);

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sw));
  canvas.height = Math.max(1, Math.round(sh));

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error(tr("Não foi possível aplicar o corte."));

  ctx.drawImage(
    img,
    sx,
    sy,
    sw,
    sh,
    0,
    0,
    canvas.width,
    canvas.height
  );

  return canvas.toDataURL("image/png");
}

async function aplicarCorteSemPerderEdicao(
  novaImagem: string,
  recorte: CropAplicado
) {
  try {
    if (!imagemFinal) {
      setImagemOriginal(novaImagem);
      setTemResultadoReal(false);
      setImagemBaseEdicao(null);
      baseEdicaoCanvasRef.current = null;
      imagemOriginalCanvasRef.current = null;
      historicoEdicaoRef.current = [];
      setPixelsSelecionados(null);
      setOverlayVarinha(null);
      setZoomResultado(1);
      setPanResultado({ x: 0, y: 0 });
      setModalCorteAberto(false);

      const img = await carregarImagemDataUrl(novaImagem);
      setDimensoesImagem({
        largura: img.naturalWidth,
        altura: img.naturalHeight,
      });

      setAviso(tr("Corte aplicado à imagem original."));
      return;
    }

    const originalCortada = imagemOriginal
      ? await cortarImagemPeloMesmoRecorte(imagemOriginal, recorte)
      : novaImagem;

    const imgFinalCortada = await carregarImagemDataUrl(novaImagem);

    setImagemOriginal(originalCortada);
    setImagemFinal(novaImagem);
    setImagemBaseEdicao(novaImagem);
    setTemResultadoReal(true);

    await sincronizarCanvasPrincipal(novaImagem);

    baseEdicaoCanvasRef.current = await criarCanvasDeImagem(
      novaImagem,
      imgFinalCortada.naturalWidth,
      imgFinalCortada.naturalHeight
    );

    imagemOriginalCanvasRef.current = await criarCanvasDeImagem(
      originalCortada,
      imgFinalCortada.naturalWidth,
      imgFinalCortada.naturalHeight
    );

    historicoEdicaoRef.current = [];
    setPixelsSelecionados(null);
    setOverlayVarinha(null);
    setZoomResultado(1);
    setPanResultado({ x: 0, y: 0 });
    setDimensoesImagem({
      largura: imgFinalCortada.naturalWidth,
      altura: imgFinalCortada.naturalHeight,
    });
    setModalCorteAberto(false);
    setAviso(tr("Corte aplicado sem perder o refinamento. Você pode continuar editando."));
  } catch (error) {
    console.error(error);
    setAviso(tr("Não foi possível aplicar o corte sem perder a edição."));
  }
}

  function iniciarPincelResultado(e: React.PointerEvent<HTMLImageElement>) {
    if (!pincelAtivo || !imagemFinal || espacoPressionadoRef.current) return;

    salvarHistoricoEdicao();

    editandoPincelRef.current = true;
    aplicarPincelResultado(e);
  }

  function desfazerUltimoPincel() {
    const anterior = historicoEdicaoRef.current.pop();

    if (!anterior) {
      setAviso(tr("Ainda não há edição manual para desfazer."));
      return;
    }

    setImagemFinal(anterior);
    setTemResultadoReal(true);

    const img = new Image();
    img.src = anterior;

    img.onload = () => {
      const canvasPrincipal = canvasRef.current;
      const ctxPrincipal = canvasPrincipal?.getContext("2d");

      if (canvasPrincipal && ctxPrincipal) {
        canvasPrincipal.width = img.naturalWidth;
        canvasPrincipal.height = img.naturalHeight;
        ctxPrincipal.clearRect(0, 0, canvasPrincipal.width, canvasPrincipal.height);
        ctxPrincipal.drawImage(img, 0, 0);
      }
    };
  }

  function aplicarPincelResultado(e: React.PointerEvent<HTMLImageElement>) {
  if (!pincelAtivo || !canvasRef.current || !baseEdicaoCanvasRef.current) return;
  if (espacoPressionadoRef.current) return;

  const imgResultado = e.currentTarget;
  const rect = imgResultado.getBoundingClientRect();

  const x = Math.floor(
    ((e.clientX - rect.left) / rect.width) * canvasRef.current.width
  );

  const y = Math.floor(
    ((e.clientY - rect.top) / rect.height) * canvasRef.current.height
  );

  const canvas = canvasRef.current;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  
  const canvasRestauracao =
  ferramentaPincel === "restaurar" && imagemOriginalCanvasRef.current
    ? imagemOriginalCanvasRef.current
    : baseEdicaoCanvasRef.current;

const baseCtx = canvasRestauracao.getContext("2d", {
  willReadFrequently: true,
});

  if (!ctx || !baseCtx) return;

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  const baseData = baseCtx.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  ).data;

  const pressao =
    usarPressaoCaneta && e.pointerType === "pen"
      ? Math.max(0.15, e.pressure || 0.5)
      : 1;

  const raio = Math.max(2, (tamanhoPincel * pressao) / 2);
  const raioQuadrado = raio * raio;

  const anterior = ultimoPontoPincelRef.current ?? { x, y };

  const distancia = Math.hypot(x - anterior.x, y - anterior.y);

  const passos = Math.max(
    1,
    Math.ceil(distancia / Math.max(1, raio / 6))
  );

  for (let passo = 0; passo <= passos; passo++) {
    const cx = anterior.x + ((x - anterior.x) * passo) / passos;
    const cy = anterior.y + ((y - anterior.y) * passo) / passos;

    const inicioX = Math.max(0, Math.floor(cx - raio));
    const fimX = Math.min(canvas.width - 1, Math.ceil(cx + raio));
    const inicioY = Math.max(0, Math.floor(cy - raio));
    const fimY = Math.min(canvas.height - 1, Math.ceil(cy + raio));

    for (let py = inicioY; py <= fimY; py++) {
      for (let px = inicioX; px <= fimX; px++) {
        const dx = px - cx;
        const dy = py - cy;

        if (dx * dx + dy * dy > raioQuadrado) continue;

        const di = dataIndex(px, py, canvas.width);

        const distanciaCentro = Math.sqrt(dx * dx + dy * dy);
        const forca = Math.max(0, 1 - distanciaCentro / raio);
        let curvaTextura = 1.8;

if (texturaPincel === "duro") {
  curvaTextura = 0.45;
}

if (texturaPincel === "medio") {
  curvaTextura = 1.8;
}

if (texturaPincel === "suave") {
  curvaTextura = 3.2;
}

const curvaFinal =
  curvaTextura + featherPincel * 4.5;

let suavidade = Math.pow(forca, curvaFinal);

if (texturaPincel === "duro" && featherPincel < 0.08) {
  suavidade = forca > 0.06 ? 1 : forca;
}

        if (ferramentaPincel === "apagar") {
          data[di + 3] = Math.round(data[di + 3] * (1 - suavidade));
        } else {
          data[di] = Math.round(data[di] + (baseData[di] - data[di]) * suavidade);
          data[di + 1] = Math.round(data[di + 1] + (baseData[di + 1] - data[di + 1]) * suavidade);
          data[di + 2] = Math.round(data[di + 2] + (baseData[di + 2] - data[di + 2]) * suavidade);
          data[di + 3] = Math.round(data[di + 3] + (baseData[di + 3] - data[di + 3]) * suavidade);
        }
      }
    }
  }

  ultimoPontoPincelRef.current = { x, y };

  ctx.putImageData(imageData, 0, 0);
  setImagemFinal(canvas.toDataURL("image/png"));
  setTemResultadoReal(true);
}


function removerHaloReconstruindoBorda() {
  const canvas = canvasRef.current;
  if (!canvas || !imagemFinal) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  salvarHistoricoEdicao();

  const width = canvas.width;
  const height = canvas.height;
  const total = width * height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const origem = new Uint8ClampedArray(imageData.data);
  const destino = imageData.data;

  const transparenciaLimite = 18;
  const largura = Math.max(1, Math.min(12, Math.round(larguraHalo)));

  let banda = new Uint8Array(total);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const di = p * 4;

      if (origem[di + 3] <= transparenciaLimite) continue;

      let encostaTransparencia = false;

      for (let oy = -1; oy <= 1 && !encostaTransparencia; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;

          const nx = x + ox;
          const ny = y + oy;

          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            encostaTransparencia = true;
            break;
          }

          const ndi = (ny * width + nx) * 4;

          if (origem[ndi + 3] <= transparenciaLimite) {
            encostaTransparencia = true;
            break;
          }
        }
      }

      if (encostaTransparencia) banda[p] = 1;
    }
  }

  for (let passo = 1; passo < largura; passo++) {
    const expandida = new Uint8Array(banda);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        const di = p * 4;

        if (origem[di + 3] <= transparenciaLimite || banda[p]) continue;

        let vizinhoDaBanda = false;

        for (let oy = -1; oy <= 1 && !vizinhoDaBanda; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;

            const nx = x + ox;
            const ny = y + oy;

            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

            if (banda[ny * width + nx]) {
              vizinhoDaBanda = true;
              break;
            }
          }
        }

        if (vizinhoDaBanda) expandida[p] = 1;
      }
    }

    banda = expandida;
  }

  const ehVerdeContaminado = (
    r: number,
    g: number,
    b: number
  ) => {
    const dominancia = g - Math.max(r, b);
    const excesso = g - (r + b) / 2;

    return g >= 42 && (dominancia >= 7 || excesso >= 12);
  };

  const raioBusca = Math.max(4, Math.min(20, largura * 3 + 2));
  const intensidadeBase = Math.max(
    0,
    Math.min(1, intensidadeHalo / 100)
  );

  let alterados = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      if (!banda[p]) continue;

      const di = p * 4;
      const r = origem[di];
      const g = origem[di + 1];
      const b = origem[di + 2];
      const a = origem[di + 3];

      if (
        a <= transparenciaLimite ||
        !ehVerdeContaminado(r, g, b)
      ) {
        continue;
      }

      let somaR = 0;
      let somaG = 0;
      let somaB = 0;
      let somaPeso = 0;
      let encontrados = 0;

      for (
        let raio = 1;
        raio <= raioBusca && encontrados < 18;
        raio++
      ) {
        const minX = Math.max(0, x - raio);
        const maxX = Math.min(width - 1, x + raio);
        const minY = Math.max(0, y - raio);
        const maxY = Math.min(height - 1, y + raio);

        for (
          let sy = minY;
          sy <= maxY && encontrados < 18;
          sy++
        ) {
          for (
            let sx = minX;
            sx <= maxX && encontrados < 18;
            sx++
          ) {
            if (
              sx !== minX &&
              sx !== maxX &&
              sy !== minY &&
              sy !== maxY
            ) {
              continue;
            }

            const sp = sy * width + sx;
            const sdi = sp * 4;
            const sa = origem[sdi + 3];

            if (sa < 96) continue;

            const sr = origem[sdi];
            const sg = origem[sdi + 1];
            const sb = origem[sdi + 2];

            if (ehVerdeContaminado(sr, sg, sb)) continue;

            const distancia = Math.hypot(sx - x, sy - y);
            const peso =
              (banda[sp] ? 0.55 : 1) /
              Math.max(1, distancia);

            somaR += sr * peso;
            somaG += sg * peso;
            somaB += sb * peso;
            somaPeso += peso;
            encontrados++;
          }
        }
      }

      if (somaPeso <= 0) continue;

      const alvoR = somaR / somaPeso;
      const alvoG = somaG / somaPeso;
      const alvoB = somaB / somaPeso;

      const dominancia = Math.max(
        0,
        g - Math.max(r, b),
        g - (r + b) / 2
      );

      const forcaContaminacao = Math.max(
        0.3,
        Math.min(1, dominancia / 48)
      );

      const forca = intensidadeBase * forcaContaminacao;

      destino[di] = Math.round(r + (alvoR - r) * forca);
      destino[di + 1] = Math.round(g + (alvoG - g) * forca);
      destino[di + 2] = Math.round(b + (alvoB - b) * forca);
      destino[di + 3] = a;

      alterados++;
    }
  }

  if (alterados === 0) {
    historicoEdicaoRef.current.pop();
    setAviso(
      tr("Não encontrei halo verde suficiente nessa borda. Tente aumentar a largura.")
    );
    return;
  }

  ctx.putImageData(imageData, 0, 0);

  const atualizada = canvas.toDataURL("image/png");
  setImagemFinal(atualizada);
  setTemResultadoReal(true);

  pixelsSelecionadosRef.current = null;
  setPixelsSelecionados(null);
  setOverlayVarinha(null);

  setAviso(tr("Halo reconstruído em {count} pixels, usando as cores do próprio desenho.", { count: alterados.toLocaleString(locale) }));
}

function atualizarOverlayVarinha(selecionados: Set<number> | null) {
  if (!canvasRef.current || !selecionados || selecionados.size === 0) {
    setOverlayVarinha(null);
    return;
  }

  const width = canvasRef.current.width;
  const height = canvasRef.current.height;
  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.width = width;
  overlayCanvas.height = height;

  const overlayCtx = overlayCanvas.getContext("2d");
  if (!overlayCtx) return;

  const overlayData = overlayCtx.createImageData(width, height);
  const direcoes = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  selecionados.forEach((pixel) => {
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    const ehBorda = direcoes.some(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;

      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return true;
      return !selecionados.has(ny * width + nx);
    });

    if (!ehBorda) return;

    const branco = Math.floor((x + y) / 6) % 2 === 0;

    for (let yy = -1; yy <= 1; yy++) {
      for (let xx = -1; xx <= 1; xx++) {
        const nx = x + xx;
        const ny = y + yy;

        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

        const i = (ny * width + nx) * 4;
        overlayData.data[i] = branco ? 255 : 0;
        overlayData.data[i + 1] = branco ? 255 : 0;
        overlayData.data[i + 2] = branco ? 255 : 0;
        overlayData.data[i + 3] = 255;
      }
    }
  });

  overlayCtx.putImageData(overlayData, 0, 0);
  setOverlayVarinha(overlayCanvas.toDataURL("image/png"));
}

function atualizarSelecaoVarinha(
  proximaSelecao: Set<number> | null,
  atualizarOverlay = true
) {
  pixelsSelecionadosRef.current = proximaSelecao;
  setPixelsSelecionados(proximaSelecao);

  if (atualizarOverlay) {
    atualizarOverlayVarinha(proximaSelecao);
  }
}

function coordenadasVarinha(
  clientX: number,
  clientY: number,
  img: HTMLImageElement
) {
  if (!canvasRef.current) return null;

  const rect = img.getBoundingClientRect();

  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  // Não converte pontos que já estejam fora da imagem.
  if (
    clientX < rect.left ||
    clientX > rect.right ||
    clientY < rect.top ||
    clientY > rect.bottom
  ) {
    return null;
  }

  const proporcaoX = (clientX - rect.left) / rect.width;
  const proporcaoY = (clientY - rect.top) / rect.height;

  const x = Math.floor(proporcaoX * canvasRef.current.width);
  const y = Math.floor(proporcaoY * canvasRef.current.height);

  if (
    x < 0 ||
    y < 0 ||
    x >= canvasRef.current.width ||
    y >= canvasRef.current.height
  ) {
    return null;
  }

  return { x, y };
}

function aplicarCliqueVarinha(
  e: React.PointerEvent<HTMLElement>,
  modo: "substituir" | "adicionar" | "remover"
) {
  if (!canvasRef.current || !imagemFinal) return;

  const imagem = imagemResultadoRef.current;
  if (!imagem) return;

  const ponto = coordenadasVarinha(
    e.clientX,
    e.clientY,
    imagem
  );
  if (!ponto) return;

  const ctx = canvasRef.current.getContext("2d", {
    willReadFrequently: true,
  });
  if (!ctx) return;

  const imageData = ctx.getImageData(
    0,
    0,
    canvasRef.current.width,
    canvasRef.current.height
  );

  const regiao = selecionarRegiaoConectada(
    imageData,
    ponto.x,
    ponto.y,
    toleranciaVarinha
  );

  const atual = pixelsSelecionadosRef.current;
  let selecionados: Set<number>;

  if (modo === "remover") {
    selecionados = new Set(atual ?? []);
    regiao.forEach((pixel) => selecionados.delete(pixel));
  } else if (modo === "adicionar") {
    selecionados = new Set(atual ?? []);
    regiao.forEach((pixel) => selecionados.add(pixel));
  } else {
    selecionados = new Set(regiao);
  }

  atualizarSelecaoVarinha(
    selecionados.size > 0 ? selecionados : null
  );

  setAviso(null);
}

function pintarDiscoSelecao(
  selecao: Set<number>,
  cx: number,
  cy: number,
  raio: number,
  remover: boolean
) {
  if (!canvasRef.current) return;

  const width = canvasRef.current.width;
  const height = canvasRef.current.height;
  const raio2 = raio * raio;

  const minX = Math.max(0, Math.floor(cx - raio));
  const maxX = Math.min(width - 1, Math.ceil(cx + raio));
  const minY = Math.max(0, Math.floor(cy - raio));
  const maxY = Math.min(height - 1, Math.ceil(cy + raio));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > raio2) continue;

      const pixel = y * width + x;
      if (remover) selecao.delete(pixel);
      else selecao.add(pixel);
    }
  }
}

function pintarTrechoSelecao(
  de: { x: number; y: number },
  ate: { x: number; y: number },
  modo: "adicionar" | "remover"
) {
  if (!canvasRef.current) return;

  const raio = Math.max(2, tamanhoPincel / 2);
  const distancia = Math.hypot(ate.x - de.x, ate.y - de.y);
  const passoMaximo = Math.max(1, Math.min(4, raio / 4));
  const passos = Math.max(1, Math.ceil(distancia / passoMaximo));

  // Durante o arrasto, trabalha no mesmo Set.
  // Assim não copiamos milhares de pixels a cada movimento do mouse.
  const selecao =
    pixelsSelecionadosRef.current ?? new Set<number>();

  pixelsSelecionadosRef.current = selecao;

  for (let passo = 0; passo <= passos; passo++) {
    const t = passo / passos;
    const x = de.x + (ate.x - de.x) * t;
    const y = de.y + (ate.y - de.y) * t;
    pintarDiscoSelecao(selecao, x, y, raio, modo === "remover");
  }

  const proxima = selecao.size > 0 ? selecao : null;
  pixelsSelecionadosRef.current = proxima;

  const agora = performance.now();
  if (agora - ultimoOverlayVarinhaRef.current >= 32) {
    setPixelsSelecionados(
      proxima ? new Set(proxima) : null
    );
    atualizarOverlayVarinha(proxima);
    ultimoOverlayVarinhaRef.current = agora;
  }
}

function iniciarArrastoVarinha(e: React.PointerEvent<HTMLImageElement>) {
  if (!canvasRef.current || !imagemFinal) return;

  e.preventDefault();
  e.currentTarget.setPointerCapture(e.pointerId);

  const ponto = coordenadasVarinha(
    e.clientX,
    e.clientY,
    e.currentTarget
  );
  if (!ponto) return;

  modoVarinhaOperacaoRef.current = e.ctrlKey
    ? "remover"
    : e.shiftKey || e.altKey
      ? "adicionar"
      : "substituir";

  varinhaPressionadaRef.current = true;
  varinhaArrastouRef.current = false;
  inicioVarinhaRef.current = ponto;
  ultimoPontoPincelSelecaoRef.current = ponto;
  ultimoOverlayVarinhaRef.current = performance.now();
}

function continuarArrastoVarinha(e: React.PointerEvent<HTMLElement>) {
  if (!varinhaPressionadaRef.current) return false;

  e.preventDefault();

  const imagem = imagemResultadoRef.current;
  if (!imagem) return true;

  const ponto = coordenadasVarinha(
    e.clientX,
    e.clientY,
    imagem
  );
  const inicio = inicioVarinhaRef.current;
  const anterior = ultimoPontoPincelSelecaoRef.current;
  if (!ponto || !inicio || !anterior) return true;

  if (!varinhaArrastouRef.current) {
    const distanciaInicio = Math.hypot(ponto.x - inicio.x, ponto.y - inicio.y);
    if (distanciaInicio < 3) return true;

    varinhaArrastouRef.current = true;

    // Arrasto normal começa uma seleção nova. Com Shift/Alt soma; Ctrl apaga.
    if (modoVarinhaOperacaoRef.current === "substituir") {
      pixelsSelecionadosRef.current = null;
      setPixelsSelecionados(null);
    }
  }

  const modoPincel =
    modoVarinhaOperacaoRef.current === "remover" ? "remover" : "adicionar";

  pintarTrechoSelecao(anterior, ponto, modoPincel);
  ultimoPontoPincelSelecaoRef.current = ponto;
  return true;
}

function finalizarArrastoVarinha(e?: React.PointerEvent<HTMLElement>) {
  if (!varinhaPressionadaRef.current) return;

  if (!varinhaArrastouRef.current && e) {
    // Sem arrasto: comportamento clássico da varinha por cor/região.
    aplicarCliqueVarinha(e, modoVarinhaOperacaoRef.current);
  } else {
    const final = pixelsSelecionadosRef.current;
    setPixelsSelecionados(final ? new Set(final) : null);
    atualizarOverlayVarinha(final);
  }

  varinhaPressionadaRef.current = false;
  varinhaArrastouRef.current = false;
  inicioVarinhaRef.current = null;
  ultimoPontoPincelSelecaoRef.current = null;
  ultimoOverlayVarinhaRef.current = 0;
}

function expandirSelecaoVarinha() {
  if (!canvasRef.current || !pixelsSelecionados || pixelsSelecionados.size === 0) {
    setAviso(tr("Faça uma seleção com a varinha primeiro."));
    return;
  }

  const width = canvasRef.current.width;
  const height = canvasRef.current.height;
  const expandida = new Set(pixelsSelecionados);

  pixelsSelecionados.forEach((pixel) => {
    const x = pixel % width;
    const y = Math.floor(pixel / width);

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;

        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        expandida.add(ny * width + nx);
      }
    }
  });

  atualizarSelecaoVarinha(expandida);
}

function contrairSelecaoVarinha() {
  if (!canvasRef.current || !pixelsSelecionados || pixelsSelecionados.size === 0) {
    setAviso(tr("Faça uma seleção com a varinha primeiro."));
    return;
  }

  const width = canvasRef.current.width;
  const height = canvasRef.current.height;
  const contraida = new Set<number>();

  pixelsSelecionados.forEach((pixel) => {
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    let manter = true;

    for (let dy = -1; dy <= 1 && manter; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;

        const nx = x + dx;
        const ny = y + dy;

        if (
          nx < 0 ||
          ny < 0 ||
          nx >= width ||
          ny >= height ||
          !pixelsSelecionados.has(ny * width + nx)
        ) {
          manter = false;
          break;
        }
      }
    }

    if (manter) contraida.add(pixel);
  });

  const proximaSelecao = contraida.size > 0 ? contraida : null;
  atualizarSelecaoVarinha(proximaSelecao);
}

function limparSelecaoVarinha() {
  atualizarSelecaoVarinha(null);
  setAviso(null);
}

function apagarSelecaoVarinha() {
  if (!canvasRef.current || !pixelsSelecionados || pixelsSelecionados.size === 0) {
    setAviso(tr("Nenhuma área selecionada pela varinha."));
    return;
  }

  salvarHistoricoEdicao();

  const ctx = canvasRef.current.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const imageData = ctx.getImageData(0, 0, canvasRef.current.width, canvasRef.current.height);
  const data = imageData.data;

  pixelsSelecionados.forEach((pixel) => {
    const i = pixel * 4;
    data[i + 3] = 0;
  });

  ctx.putImageData(imageData, 0, 0);

  setImagemFinal(canvasRef.current.toDataURL("image/png"));
  setTemResultadoReal(true);
  atualizarSelecaoVarinha(null);
  setAviso(tr("Área selecionada apagada."));
}

function corParecida(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
  tolerancia: number
) {
  return (
    Math.abs(r1 - r2) <= tolerancia &&
    Math.abs(g1 - g2) <= tolerancia &&
    Math.abs(b1 - b2) <= tolerancia
  );
}

  async function removerFundoPessoaMediaPipe() {
    if (!imagemOriginal || !canvasRef.current) return;

    setProcessando(true);
    setAviso(null);
    setErro("");

    try {
      const img = new Image();
      img.src = imagemOriginal;

      img.onload = async () => {
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        if (!ctx) {
          setErro(tr("Não foi possível processar a imagem."));
          setProcessando(false);
          return;
        }

        const maxWidth = 1800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;

        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        guardarBaseEdicao(canvas);

        const segmenter = await bodySegmentation.createSegmenter(
          bodySegmentation.SupportedModels.MediaPipeSelfieSegmentation,
          {
            runtime: "mediapipe",
            solutionPath:
              "https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation",
            modelType: "general",
          }
        );

        const pessoas = await segmenter.segmentPeople(canvas);

        if (!pessoas || pessoas.length === 0) {
          setErro(tr("Não consegui detectar uma pessoa principal nessa imagem."));
          setProcessando(false);
          return;
        }

        const foreground = await bodySegmentation.toBinaryMask(
          pessoas,
          { r: 255, g: 255, b: 255, a: 255 },
          { r: 0, g: 0, b: 0, a: 0 },
          true,
          0.55
        );

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const maskData = foreground.data;

        for (let i = 0; i < data.length; i += 4) {
          const alphaMascara = maskData[i + 3];

          if (alphaMascara === 0) {
            data[i + 3] = 0;
            continue;
          }

          let r = data[i];
          let g = data[i + 1];
          let b = data[i + 2];

          r = ajustarCanal(r, brilho, contraste);
          g = ajustarCanal(g, brilho, contraste);
          b = ajustarCanal(b, brilho, contraste);

          const sat = aplicarSaturacao(r, g, b, saturacao);

          data[i] = sat.r;
          data[i + 1] = sat.g;
          data[i + 2] = sat.b;
          data[i + 3] = Math.round(alphaMascara * (opacidade / 100));
        }

        ctx.putImageData(imageData, 0, 0);

        setImagemFinal(canvas.toDataURL("image/png"));
        setTemResultadoReal(true);
        setProcessando(false);
      };

      img.onerror = () => {
        setErro(tr("Erro ao carregar imagem."));
        setProcessando(false);
      };
    } catch (error) {
      console.error(error);
      setErro(tr("Não foi possível usar o modo Pessoa Rápido nessa imagem."));
      setProcessando(false);
    }
  }

  async function removerFundoPessoaBodyPix() {
    if (!imagemOriginal || !canvasRef.current) return;

    setProcessando(true);
    setErro("");

    try {
      const img = new Image();
      img.src = imagemOriginal;

      img.onload = async () => {
        const canvas = canvasRef.current!;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });

        if (!ctx) {
          setErro(tr("Não foi possível processar a imagem."));
          setProcessando(false);
          return;
        }

        const maxWidth = 1800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;

        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        guardarBaseEdicao(canvas);

        const net = await bodyPix.load({
          architecture: "MobileNetV1",
          outputStride: 16,
          multiplier: 0.75,
          quantBytes: 2,
        });

        const segmentation = await net.segmentMultiPerson(canvas, {
          internalResolution: "medium",
          segmentationThreshold: 0.7,
          maxDetections: 2,
          scoreThreshold: 0.2,
          nmsRadius: 20,
        });

        if (!segmentation || segmentation.length === 0) {
          setErro(tr("Não consegui detectar pessoas nessa imagem."));
          setProcessando(false);
          return;
        }

        const pessoasPrincipais = [...segmentation]
          .map((pessoa) => ({
            pessoa,
            area: pessoa.data.reduce(
              (total, pixel) => total + (pixel ? 1 : 0),
              0
            ),
          }))
          .sort((a, b) => b.area - a.area)
          .slice(0, 2)
          .map((item) => item.pessoa);

        const mask = bodyPix.toMask(
          pessoasPrincipais,
          { r: 255, g: 255, b: 255, a: 255 },
          { r: 0, g: 0, b: 0, a: 0 }
        );

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const maskData = mask.data;

        for (let i = 0; i < data.length; i += 4) {
          const alphaMascara = maskData[i + 3];

          if (alphaMascara === 0) {
            data[i + 3] = 0;
            continue;
          }

          let r = data[i];
          let g = data[i + 1];
          let b = data[i + 2];

          r = ajustarCanal(r, brilho, contraste);
          g = ajustarCanal(g, brilho, contraste);
          b = ajustarCanal(b, brilho, contraste);

          const sat = aplicarSaturacao(r, g, b, saturacao);

          data[i] = sat.r;
          data[i + 1] = sat.g;
          data[i + 2] = sat.b;
          data[i + 3] = Math.round(alphaMascara * (opacidade / 100));
        }

        ctx.putImageData(imageData, 0, 0);

        setImagemFinal(canvas.toDataURL("image/png"));
        setTemResultadoReal(true);
        setProcessando(false);
      };

      img.onerror = () => {
        setErro(tr("Erro ao carregar imagem."));
        setProcessando(false);
      };
    } catch (error) {
      console.error(error);
      setErro(tr("Não foi possível usar o modo Pessoa Alternativo nessa imagem."));
      setProcessando(false);
    }
  }

  function removerFundoPessoa() {
    if (motorPessoa === "mediapipe") {
      removerFundoPessoaMediaPipe();
      return;
    }

    removerFundoPessoaBodyPix();
  }

  function removerFundo() {
    if (modo === "pessoa") {
      removerFundoPessoa();
      return;
    }

    if (!imagemOriginal || !canvasRef.current) return;

    setProcessando(true);
    setErro("");

    if (imagemFinal) {
    salvarHistoricoEdicao();
}

    const img = new Image();
    img.src = imagemOriginal;

    img.onload = () => {
      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      if (!ctx) {
        setErro(tr("Não foi possível processar a imagem."));
        setProcessando(false);
        return;
      }

      const maxWidth = 1800;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;

      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      guardarBaseEdicao(canvas);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      const width = canvas.width;
      const height = canvas.height;
      const totalPixels = width * height;

      let pixelsTransparentes = 0;

      for (let i = 0; i < totalPixels; i++) {
        const alpha = data[i * 4 + 3];

        if (alpha < 250) {
          pixelsTransparentes++;
        }
      }

      const percentualTransparente = (pixelsTransparentes / totalPixels) * 100;

      if (percentualTransparente > 5) {
        setAviso(
          tr("Essa imagem já está sem fundo. Envie outra imagem com fundo para remover.")
        );
        setImagemFinal(null);
        setTemResultadoReal(false);
        setProcessando(false);
        return;
      }

      if (modo === "assinatura") {
        const cantos = [
          dataIndex(0, 0, width),
          dataIndex(width - 1, 0, width),
          dataIndex(0, height - 1, width),
          dataIndex(width - 1, height - 1, width),
        ];

        const fundoR = Math.round(
          cantos.reduce((s, i) => s + data[i], 0) / cantos.length
        );
        const fundoG = Math.round(
          cantos.reduce((s, i) => s + data[i + 1], 0) / cantos.length
        );
        const fundoB = Math.round(
          cantos.reduce((s, i) => s + data[i + 2], 0) / cantos.length
        );

        const toleranciaFundo = 45;

        for (let i = 0; i < totalPixels; i++) {
          const di = i * 4;

          const r = data[di];
          const g = data[di + 1];
          const b = data[di + 2];

          const distancia = Math.sqrt(
            Math.pow(r - fundoR, 2) +
              Math.pow(g - fundoG, 2) +
              Math.pow(b - fundoB, 2)
          );

          if (distancia <= toleranciaFundo) {
            data[di + 3] = 0;
          } else {
            data[di] = 0;
            data[di + 1] = 0;
            data[di + 2] = 0;
            data[di + 3] = 255;
          }
        }

        ctx.putImageData(imageData, 0, 0);

        setImagemFinal(canvas.toDataURL("image/png"));
        setTemResultadoReal(true);
        setProcessando(false);
        setAviso(null);
        return;
      }

      const remover = new Uint8Array(totalPixels);
      const visitado = new Uint8Array(totalPixels);

      const cantos = [
        dataIndex(0, 0, width),
        dataIndex(width - 1, 0, width),
        dataIndex(0, height - 1, width),
        dataIndex(width - 1, height - 1, width),
      ];

      const coresBase =
        coresAlvoManuais.length > 0
          ? coresAlvoManuais
          : [
              {
                r: Math.round(
                  cantos.reduce((s, i) => s + data[i], 0) / cantos.length
                ),
                g: Math.round(
                  cantos.reduce((s, i) => s + data[i + 1], 0) / cantos.length
                ),
                b: Math.round(
                  cantos.reduce((s, i) => s + data[i + 2], 0) / cantos.length
                ),
              },
            ];

      const fila: Array<[number, number]> = [];

      for (let x = 0; x < width; x++) {
        fila.push([x, 0], [x, height - 1]);
      }

      for (let y = 0; y < height; y++) {
        fila.push([0, y], [width - 1, y]);
      }

      while (fila.length) {
        const item = fila.pop();
        if (!item) continue;

        const [x, y] = item;

        if (x < 0 || y < 0 || x >= width || y >= height) continue;

        const p = pixelIndex(x, y, width);
        if (visitado[p]) continue;

        visitado[p] = 1;

        const di = dataIndex(x, y, width);
        const r = data[di];
        const g = data[di + 1];
        const b = data[di + 2];

        const parecidoComFundo = coresBase.some((corBase) =>
  pareceCorDoFundo(
    r,
    g,
    b,
    corBase.r,
    corBase.g,
    corBase.b,
    varinhaAtiva ? toleranciaVarinha : sensibilidade
  )
);

        if (parecidoComFundo) {
          remover[p] = 1;

          fila.push([x + 1, y]);
          fila.push([x - 1, y]);
          fila.push([x, y + 1]);
          fila.push([x, y - 1]);
        }
      }

      if (
  removerBrancoInterno &&
  modo === "objeto" &&
  pontoVarinha
) {
  const filaFlood: Array<[number, number]> = [
    [pontoVarinha.x, pontoVarinha.y],
  ];

  const visitadoFlood = new Uint8Array(totalPixels);

  while (filaFlood.length) {
    const item = filaFlood.pop();
    if (!item) continue;

    const [x, y] = item;

    if (x < 0 || y < 0 || x >= width || y >= height) continue;

    const p = pixelIndex(x, y, width);

    if (visitadoFlood[p]) continue;

    visitadoFlood[p] = 1;

    const di = dataIndex(x, y, width);

    const r = data[di];
    const g = data[di + 1];
    const b = data[di + 2];

    const parecido = coresBase.some((corBase) =>
  pareceCorDoFundo(
    r,
    g,
    b,
    corBase.r,
    corBase.g,
    corBase.b,
    varinhaAtiva ? toleranciaVarinha : sensibilidade
  )
);

    if (!parecido) continue;

    remover[p] = 1;

    filaFlood.push([x + 1, y]);
    filaFlood.push([x - 1, y]);
    filaFlood.push([x, y + 1]);
    filaFlood.push([x, y - 1]);
  }
}

      if (manterObjetoPrincipal && modo === "objeto") {
        const alphaTemp = new Uint8Array(totalPixels);

        for (let i = 0; i < totalPixels; i++) {
          alphaTemp[i] = remover[i] ? 0 : 255;
        }

        const principal = encontrarObjetoPrincipal(alphaTemp, width, height);

        for (let i = 0; i < totalPixels; i++) {
          if (!principal.has(i)) {
            remover[i] = 1;
          }
        }
      }

      for (let i = 0; i < totalPixels; i++) {
        const di = i * 4;

        if (remover[i]) {
          data[di + 3] = 0;
          continue;
        }

        let r = data[di];
        let g = data[di + 1];
        let b = data[di + 2];

        r = ajustarCanal(r, brilho, contraste);
        g = ajustarCanal(g, brilho, contraste);
        b = ajustarCanal(b, brilho, contraste);

        const sat = aplicarSaturacao(r, g, b, saturacao);

        data[di] = sat.r;
        data[di + 1] = sat.g;
        data[di + 2] = sat.b;
        data[di + 3] = Math.round(255 * (opacidade / 100));
      }

      if (suavizacao > 0) {
        const copia = new Uint8ClampedArray(data);

        for (let y = 1; y < height - 1; y++) {
          for (let x = 1; x < width - 1; x++) {
            const di = dataIndex(x, y, width);

            if (copia[di + 3] === 0) continue;

            let alphaTotal = 0;
            let count = 0;

            for (let yy = -suavizacao; yy <= suavizacao; yy++) {
              for (let xx = -suavizacao; xx <= suavizacao; xx++) {
                const nx = x + xx;
                const ny = y + yy;

                if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

                const ndi = dataIndex(nx, ny, width);
                alphaTotal += copia[ndi + 3];
                count++;
              }
            }

            if (count > 0) {
              data[di + 3] = alphaTotal / count;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);

setImagemBaseEdicao(imagemOriginal);
setImagemFinal(canvas.toDataURL("image/png"));
setTemResultadoReal(true);
setProcessando(false);
    };

    img.onerror = () => {
      setErro(tr("Erro ao carregar imagem."));
      setProcessando(false);
    };
  }

  useEffect(() => {
    function controlarZoomPeloTeclado(e: KeyboardEvent) {
      if (!imagemFinal) return;

      if (e.key === "+") {
  setZoomResultado((z) => Math.min(8, z + 0.1));
}

if (e.key === "-") {
  setZoomResultado((z) => Math.max(0.2, z - 0.1));
}

      if (e.code === "Space") {
  e.preventDefault();
  espacoPressionadoRef.current = true;
  setEspacoPressionado(true);
  return;
}

if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
  e.preventDefault();
  desfazerUltimoPincel();
  return;
}

if (e.key === "[") {
  e.preventDefault();
  setTamanhoPincel((v) => Math.max(4, v - 2));
  return;
}

if (e.key === "]") {
  e.preventDefault();
  setTamanhoPincel((v) => Math.min(120, v + 2));
  return;
}

if (e.key.toLowerCase() === "x") {
  e.preventDefault();
  setFerramentaPincel((atual) =>
    atual === "apagar" ? "restaurar" : "apagar"
  );
  setPincelAtivo(true);
  return;
}

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoomResultado((z) => Math.min(5, Number((z + 0.1).toFixed(2))));
      }

      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        setZoomResultado((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))));
      }

      if (e.key === "0") {
        e.preventDefault();
        setZoomResultado(1);
        setPanResultado({ x: 0, y: 0 });
      }
    }

    window.addEventListener("keydown", controlarZoomPeloTeclado);

    function soltarEspaco(e: KeyboardEvent) {
  if (e.code === "Space") {
    espacoPressionadoRef.current = false;
    setEspacoPressionado(false);
  }
}

window.addEventListener("keyup", soltarEspaco);


    return () => {
      window.removeEventListener("keydown", controlarZoomPeloTeclado);
      window.removeEventListener("keyup", soltarEspaco);
    };
    
  }, [imagemFinal]);

useEffect(() => {
  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      setOverlayVarinha(null);
      setVarinhaAtiva(false);
      return;
    }

    if (e.key === "Delete" || e.key === "Backspace") {
  if (!varinhaAtiva || !pixelsSelecionados) return;

  e.preventDefault();
  apagarSelecaoVarinha();
  return;
}
  }

  window.addEventListener("keydown", handleKeyDown);

  return () => {
    window.removeEventListener("keydown", handleKeyDown);
  };
}, [overlayVarinha]);

  useEffect(() => {
  if (!modalRemoverObjetoAberto || !imagemOriginal || !canvasRemoverObjetoRef.current) return;

  const img = new Image();
  img.src = imagemOriginal;

  img.onload = () => {
    const canvas = canvasRemoverObjetoRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  };
}, [modalRemoverObjetoAberto, imagemOriginal]);

  useEffect(() => {
    if (zoomResultado <= 1) {
      setPanResultado({ x: 0, y: 0 });
    }
  }, [zoomResultado]);

 function atualizarLupa(e: React.PointerEvent<HTMLImageElement>) {
  if (!canvasRef.current || !pincelAtivo) return;

  const rect = e.currentTarget.getBoundingClientRect();

  const xRelativo = e.clientX - rect.left;
  const yRelativo = e.clientY - rect.top;

  const xImagem = Math.floor(
    (xRelativo / rect.width) * canvasRef.current.width
  );

  const yImagem = Math.floor(
    (yRelativo / rect.height) * canvasRef.current.height
  );

  setPosicaoCursor({
    x: e.clientX,
    y: e.clientY,
  });

  setPosicaoImagemCursor({
    x: xImagem,
    y: yImagem,
  });

  setMostrarLupa(true);
}

function podeUsarIAAgora() {
  if (creditosPublicosLiberados) {
    return true;
  }

  setPopupComprarCreditosAberto(true);
  return false;
}

async function melhorarComIA() {
  if (!podeUsarIAAgora()) return;

  if (!imagemOriginal) {
    setAviso(tr("Envie uma imagem antes de usar a IA."));
    return;
  }

  setProcessando(true);
  setErro("");

  try {
    const resposta = await fetch("/api/ia/upscale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemOriginal }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      if (data.error === "SEM_CREDITOS" || data.erro === "SEM_CREDITOS") {
        removerFundo();
        setAviso(tr("Modo teste ativo — usando motor local PHANYX."));
        return;
      }

      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível melhorar a imagem com IA."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setAviso(tr("Imagem melhorada com IA. Saldo restante: {saldo}", { saldo: data.saldo }));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA."));
  } finally {
    setProcessando(false);
  }
}

async function prepararImagemMinimaParaIA(imageUrl: string) {
  return new Promise<string>((resolve, reject) => {
    const img = new Image();

    img.onload = () => {
      const min = 256;
      const escala = Math.max(min / img.naturalWidth, min / img.naturalHeight, 1);

      if (escala === 1) {
        resolve(imageUrl);
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(img.naturalWidth * escala);
      canvas.height = Math.ceil(img.naturalHeight * escala);

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Não foi possível preparar a imagem."));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.95));
    };

    img.onerror = () => reject(new Error(tr("Não foi possível carregar a imagem.")));
    img.src = imageUrl;
  });
}

async function corrigirIluminacaoComIA() {
  if (!podeUsarIAAgora()) return;

  if (!imagemOriginal) {
    setAviso(tr("Envie uma imagem antes de corrigir a iluminação."));
    return;
  }

  let imagemParaEnviar = imagemOriginal;

const img = new Image();
img.src = imagemOriginal;

await new Promise((resolve, reject) => {
  img.onload = resolve;
  img.onerror = reject;
});

if (img.width < 256 || img.height < 256) {
  setAviso(tr("📈 Ajustando tamanho da imagem para IA..."));

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(256, img.width * 2);
  canvas.height = Math.max(256, img.height * 2);

  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    imagemParaEnviar = canvas.toDataURL("image/png");
  }
}

  setProcessando(true);
  setErro("");
  setPopupProcessandoIA(true);
  setProgressoFakeIA(5);
  setAviso(tr("💡 Analisando luz e sombras..."));

  const etapas = [
    { texto: tr("🔎 Detectando áreas escuras e estouradas..."), progresso: 20 },
    { texto: tr("💡 Reequilibrando iluminação da foto..."), progresso: 45 },
    { texto: tr("🎨 Ajustando contraste e tons naturais..."), progresso: 70 },
    { texto: tr("✨ Finalizando correção de luz..."), progresso: 92 },
  ];

  let etapaAtual = 0;

  const intervalo = window.setInterval(() => {
    if (etapaAtual >= etapas.length) return;

    setAviso(etapas[etapaAtual].texto);
    setProgressoFakeIA(etapas[etapaAtual].progresso);
    etapaAtual++;
  }, 5000);

  try {
    const resposta = await fetch("/api/ia/corrigir-iluminacao", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemParaEnviar }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível corrigir a iluminação com IA."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setProgressoFakeIA(100);
    setAviso(tr("✅ Iluminação corrigida com sucesso!"));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de iluminação."));
  } finally {
    window.clearInterval(intervalo);
    setProcessando(false);
    setPopupProcessandoIA(false);
  }
}

async function restaurarFotoAntigaComIA() {
  if (!podeUsarIAAgora()) return;

  if (!imagemOriginal) {
    setAviso(tr("Envie uma imagem antes de restaurar foto antiga."));
    return;
  }

  if (processando) return;

  setProcessando(true);
  setErro("");
  setPopupProcessandoIA(true);
  setProgressoFakeIA(5);
  setAviso(tr("🧬 Analisando danos da foto antiga..."));

  const etapas = [
    {
      texto: tr("🔎 Detectando riscos, manchas e degradação..."),
      progresso: 20,
    },
    {
      texto: tr("🧠 Reconstruindo detalhes com IA..."),
      progresso: 45,
    },
    {
      texto: tr("🖼️ Restaurando nitidez e textura..."),
      progresso: 70,
    },
    {
      texto: tr("✨ Finalizando restauração..."),
      progresso: 92,
    },
  ];

  let etapaAtual = 0;

  const intervalo = window.setInterval(() => {
    if (etapaAtual >= etapas.length) return;

    setAviso(etapas[etapaAtual].texto);
    setProgressoFakeIA(etapas[etapaAtual].progresso);
    etapaAtual++;
  }, 5000);

  try {
    const resposta = await fetch("/api/ia/restaurar-antiga", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        imageUrl: imagemOriginal,
      }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível restaurar a foto antiga."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setProgressoFakeIA(100);
    setAviso(tr("✅ Foto antiga restaurada com sucesso!"));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de restauração."));
  } finally {
    window.clearInterval(intervalo);
    setProcessando(false);
    setPopupProcessandoIA(false);
  }
}

async function restaurarFotoComIA() {
  if (!podeUsarIAAgora()) return;

  if (!imagemOriginal) {
    setAviso(tr("Envie uma imagem antes de restaurar a foto."));
    return;
  }

  setProcessando(true);
  setErro("");

  try {
    const resposta = await fetch("/api/ia/restaurar-foto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemOriginal }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível restaurar a foto com IA."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setAviso(tr("Foto restaurada com IA. Saldo restante: {saldo}", { saldo: data.saldo }));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de restauração."));
  } finally {
    setProcessando(false);
  }
}

async function removerFundoComIA() {
  if (!podeUsarIAAgora()) return;

  if (!imagemOriginal) {
    setAviso(tr("Envie uma imagem antes de remover o fundo com IA."));
    return;
  }

  setProcessando(true);
  setErro("");

  try {
    const resposta = await fetch("/api/ia/remover-fundo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemOriginal, modo: "rapido" }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      if (data.error === "SEM_CREDITOS" || data.erro === "SEM_CREDITOS") {
  setAviso(tr("Você não possui créditos PHANYX. A IA FAL está ativa, mas o controle interno de créditos do PHANYX bloqueou o uso."));
  return;
}

      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível remover o fundo com IA."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setZoomResultado(1);
    setPanResultado({ x: 0, y: 0 });
    setAviso(tr("Fundo removido com IA. Saldo restante: {saldo}", { saldo: data.saldo }));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de remoção de fundo."));
  } finally {
    setProcessando(false);
  }
}

async function recorteAvancadoComIA() {
  if (!imagemOriginal) {
    if (!podeUsarIAAgora()) return;
    setAviso(tr("Envie uma imagem antes de usar o recorte avançado."));
    return;
  }

  setProcessando(true);
  setErro("");

  try {
    const resposta = await fetch("/api/ia/remover-fundo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemOriginal, modo: "avancado" }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      if (data.error === "SEM_CREDITOS" || data.erro === "SEM_CREDITOS") {
        removerFundo();
        setAviso(tr("Modo teste ativo — usando recorte local."));
        return;
      }

      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível fazer o recorte avançado."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setImagemBaseEdicao(data.imagemUrl);
    setZoomResultado(1);
    setPanResultado({ x: 0, y: 0 });
    setAviso(tr("Recorte avançado concluído. Saldo restante: {saldo}", { saldo: data.saldo }));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de recorte avançado."));
  } finally {
    setProcessando(false);
  }
}

async function recorteProfissionalComIA() {
  if (!imagemOriginal) {
    if (!podeUsarIAAgora()) return;
    setAviso(tr("Envie uma imagem antes de usar o recorte profissional."));
    return;
  }

  setProcessando(true);
  setErro("");

  try {
    const resposta = await fetch("/api/ia/recorte-profissional", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imagemOriginal }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
      if (data.error === "SEM_CREDITOS" || data.erro === "SEM_CREDITOS") {
        removerFundo();
        setAviso(tr("Modo teste ativo — usando recorte local."));
        return;
      }

      setAviso(mensagemFalhaApi(resposta.status, data.erro ?? data.error, "Não foi possível fazer o recorte profissional."));
      return;
    }

    setImagemFinal(data.imagemUrl);
    setTemResultadoReal(true);
    setImagemBaseEdicao(data.imagemUrl);
    setZoomResultado(1);
    setPanResultado({ x: 0, y: 0 });
    setAviso(tr("Recorte profissional concluído. Saldo restante: {saldo}", { saldo: data.saldo }));
  } catch (error) {
    console.error(error);
    setAviso(tr("Erro ao conectar com a IA de recorte profissional."));
  } finally {
    setProcessando(false);
  }
}
function salvarHistoricoMascara() {
  const canvas = canvasRemoverObjetoRef.current;
  if (!canvas) return;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);

  setHistoricoMascaras((prev) => [...prev.slice(-9), snapshot]);
}

function pintarMascaraObjeto(e: React.PointerEvent<HTMLCanvasElement>) {
  if (!pincelAtivo || !canvasRemoverObjetoRef.current) return;

  const canvas = canvasRemoverObjetoRef.current;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();

  const escalaX = canvas.width / rect.width;
  const escalaY = canvas.height / rect.height;
  const escalaMedia = (escalaX + escalaY) / 2;

  const x = (e.clientX - rect.left) * escalaX;
  const y = (e.clientY - rect.top) * escalaY;

  const raioTela = tamanhoPincel / 2;
  const raioCanvas = raioTela * escalaMedia;

  ctx.fillStyle = "rgba(255, 0, 120, 0.65)";
  ctx.beginPath();
  ctx.arc(x, y, raioCanvas, 0, Math.PI * 2);
  ctx.fill();
}

function iniciarAvisoProcessamentoIA() {
  const etapas = [
    {
      texto: tr("🔎 Analisando a área pintada..."),
      progresso: 15,
    },
    {
      texto: tr("🧠 Reconstruindo o fundo com IA..."),
      progresso: 35,
    },
    {
      texto: tr("🎨 Ajustando luz, sombras e detalhes..."),
      progresso: 55,
    },
    {
      texto: tr("✨ Refinando acabamento..."),
      progresso: 75,
    },
    {
      texto: tr("🌟 Últimos retoques..."),
      progresso: 92,
    },
  ];

  setPopupProcessandoIA(true);
  setAviso(tr("⏳ Preparando remoção..."));
  setProgressoFakeIA(5);

  let etapaAtual = 0;

  const intervalo = window.setInterval(() => {
    if (etapaAtual >= etapas.length) return;

    setAviso(etapas[etapaAtual].texto);
    setProgressoFakeIA(etapas[etapaAtual].progresso);

    etapaAtual++;
  }, 7000);

  return intervalo;
}

async function removerObjetoComIA() {
  if (!imagemOriginal || !canvasRemoverObjetoRef.current) {
  setAviso(tr("Envie uma imagem e pinte o objeto que deseja remover."));
  return;
}

if (!podeUsarIAAgora()) return;


  const canvasPintura = canvasRemoverObjetoRef.current;
  const ctxPintura = canvasPintura.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctxPintura) {
    setAviso(tr("Não foi possível ler a área pintada."));
    return;
  }

  const imageData = ctxPintura.getImageData(
    0,
    0,
    canvasPintura.width,
    canvasPintura.height
  );

  const data = imageData.data;

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = canvasPintura.width;
  maskCanvas.height = canvasPintura.height;

  const maskCtx = maskCanvas.getContext("2d");
  if (!maskCtx) return;

  const maskData = maskCtx.createImageData(maskCanvas.width, maskCanvas.height);

  let temPintura = false;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const ehRosa =
      r > 180 &&
      g < 90 &&
      b > 90;

    if (ehRosa) {
      temPintura = true;

      maskData.data[i] = 255;
      maskData.data[i + 1] = 255;
      maskData.data[i + 2] = 255;
      maskData.data[i + 3] = 255;
    } else {
      maskData.data[i] = 0;
      maskData.data[i + 1] = 0;
      maskData.data[i + 2] = 0;
      maskData.data[i + 3] = 255;
    }
  }

  if (!temPintura) {
    setAviso(tr("Pinte primeiro o objeto que deseja remover."));
    return;
  }

  maskCtx.putImageData(maskData, 0, 0);

  const dilatarCanvas = document.createElement("canvas");
dilatarCanvas.width = maskCanvas.width;
dilatarCanvas.height = maskCanvas.height;

const dilatarCtx = dilatarCanvas.getContext("2d");
if (dilatarCtx) {
  dilatarCtx.drawImage(maskCanvas, 0, 0);

  maskCtx.filter = "blur(8px)";
  maskCtx.drawImage(dilatarCanvas, 0, 0);
  maskCtx.filter = "none";

  const dilatada = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);

  for (let i = 0; i < dilatada.data.length; i += 4) {
    const valor = dilatada.data[i] > 8 ? 255 : 0;

    dilatada.data[i] = valor;
    dilatada.data[i + 1] = valor;
    dilatada.data[i + 2] = valor;
    dilatada.data[i + 3] = 255;
  }

  maskCtx.putImageData(dilatada, 0, 0);
}

  setProcessando(true);
setErro("");

const intervaloAviso = iniciarAvisoProcessamentoIA();
  try {

    const maskExpandida = document.createElement("canvas");
maskExpandida.width = maskCanvas.width;
maskExpandida.height = maskCanvas.height;

const expandCtx = maskExpandida.getContext("2d");

if (!expandCtx) {
  throw new Error(tr("Erro ao preparar máscara"));
}

expandCtx.filter = "blur(10px)";
expandCtx.drawImage(maskCanvas, 0, 0);

    const resposta = await fetch("/api/ia/remover-objeto", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
     
body: JSON.stringify({
  imageUrl: imagemOriginal,
  maskUrl: maskExpandida.toDataURL("image/png"),
}),
    });

    const dataResposta = await resposta.json();

    console.log("RESPOSTA IA:", dataResposta);

    if (!resposta.ok) {
      setPopupProcessandoIA(false);
      if (dataResposta.error === "SEM_CREDITOS" || dataResposta.erro === "SEM_CREDITOS") {
  setAviso(tr("Modo teste ativo — sem créditos PHANYX. Use o botão grande Remover fundo para testar o antes/depois sem gastar IA."));
  return;
}

      setAviso(mensagemFalhaApi(resposta.status, dataResposta.erro ?? dataResposta.error,
        "Não foi possível remover agora. Ajuste a área pintada ou tente pintar um pouco maior."
      ));
      return;
    }

    
    setPopupProcessandoIA(false);
    setProgressoFakeIA(100);
    setImagemFinal(dataResposta.imagemUrl);
    setTemResultadoReal(true);

const imgResultado = new Image();
imgResultado.crossOrigin = "anonymous";

imgResultado.onload = () => {
  const canvas = canvasRemoverObjetoRef.current;
  const ctx = canvas?.getContext("2d");

  if (!canvas || !ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imgResultado, 0, 0, canvas.width, canvas.height);
};

imgResultado.src = dataResposta.imagemUrl;

setPincelAtivo(true);
setHistoricoMascaras([]);

    setAviso(
  tr("✅ Objeto removido com sucesso!\n\nVocê pode selecionar outro objeto e continuar editando.")
);
  } catch (error) {
    setPopupProcessandoIA(false);
    console.error(error);
    setAviso(tr("Não foi possível conectar com a IA agora. Tente novamente em alguns segundos."));
  } finally {
    window.clearInterval(intervaloAviso);
setProcessando(false);
  }
}

  function baixarImagem(tipo: DownloadTipo) {
  if (!imagemFinal) return;

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = imagemFinal;

  img.onload = () => {
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = img.naturalWidth;
    exportCanvas.height = img.naturalHeight;

    const ctx = exportCanvas.getContext("2d");
    if (!ctx) return;

    if (tipo === "jpg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    }

    ctx.drawImage(img, 0, 0);

    let url = "";

    if (tipo === "png") {
      url = exportCanvas.toDataURL("image/png");
    }

    if (tipo === "jpg") {
      url = exportCanvas.toDataURL("image/jpeg", 0.95);
    }

    if (tipo === "webp") {
      url = exportCanvas.toDataURL("image/webp", 0.95);
    }

    const link = document.createElement("a");
    link.href = url;
    link.download = `phanyx-editado.${tipo}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  img.onerror = () => {
    setAviso(tr("Não foi possível preparar a imagem para download."));
  };
}

  function desfazerMascara() {
  const canvas = canvasRemoverObjetoRef.current;
  if (!canvas || historicoMascaras.length === 0) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const ultimo = historicoMascaras[historicoMascaras.length - 1];

  ctx.putImageData(ultimo, 0, 0);

  setHistoricoMascaras((prev) => prev.slice(0, -1));
}

function resetarMascara() {
  const canvas = canvasRemoverObjetoRef.current;
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (imagemOriginal) {
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = imagemOriginal;
  }

  setHistoricoMascaras([]);
}

async function comprarPacoteCreditos(quantidade: number) {
  if (!compradorCreditos.nome.trim()) {
    setAviso(tr("Informe seu nome para comprar créditos IA."));
    return;
  }

  if (!compradorCreditos.email.trim()) {
    setAviso(tr("Informe seu e-mail para receber seus créditos IA."));
    return;
  }

  try {
    setComprandoPacote(quantidade);

    const resposta = await fetch("/api/ia/creditos/comprar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        pacoteId: String(quantidade),
        nome: compradorCreditos.nome,
        email: compradorCreditos.email,
        whatsapp: compradorCreditos.whatsapp,
      }),
    });

    const data = await resposta.json();

    if (!resposta.ok) {
  console.log("ERRO ASAAS:", data);

  setAviso(tr("Erro ao iniciar pagamento."));

  return;
}

    const urlPagamento =
      data.checkoutUrl ||
      data.invoiceUrl ||
      data.pagamento?.invoiceUrl ||
      data.pagamento?.bankSlipUrl;

    if (!urlPagamento) {
      setAviso(tr("Pagamento criado, mas o link do Asaas não foi encontrado."));
      return;
    }

    const novaAba = window.open("", "_blank");

if (novaAba) {
  novaAba.location.href = urlPagamento;
} else {
  setAviso(tr("Seu navegador bloqueou a nova aba de pagamento. Permita popups para continuar."));
}
setPopupComprarCreditosAberto(false);
  } catch {
    setAviso(tr("Erro ao iniciar pagamento."));
  } finally {
    setComprandoPacote(null);
  }
}

  return (
    <>

{popupComprarCreditosAberto && (
  <div className="fixed inset-0 z-[600] flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm">
    <div className="w-full max-w-3xl rounded-3xl border border-cyan-400/30 bg-slate-950 p-6 text-white shadow-2xl shadow-cyan-500/20">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-cyan-200">{tr("Comprar créditos IA PHANYX")}</h2>
          <p className="mt-2 text-sm text-slate-300">{tr("Escolha um pacote para continuar usando as ferramentas de IA.")}</p>
        </div>

        <button
          type="button"
          onClick={() => setPopupComprarCreditosAberto(false)}
          className="rounded-full bg-slate-800 px-3 py-1 font-black text-white hover:bg-slate-700"
        >
          ✕
        </button>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
  {
    quantidade: 5,
    preco: "R$ 19,90",
    destaque: tr("Para testar"),
    imagens: tr("Até 5 imagens"),
  },
  {
    quantidade: 15,
    preco: "R$ 49,90",
    destaque: tr("Mais escolhido"),
    imagens: tr("Até 15 imagens"),
  },
  {
    quantidade: 50,
    preco: "R$ 129,90",
    destaque: tr("Melhor custo"),
    imagens: tr("Até 50 imagens"),
  },
].map((pacote) => (
          <div
            key={pacote.quantidade}
            className="rounded-3xl border border-cyan-400/20 bg-slate-900 p-5 text-center"
          >
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
              {pacote.destaque}
            </p>

            <h3 className="mt-3 text-3xl font-black text-white">
              {pacote.quantidade}
            </h3>

            <p className="text-sm text-slate-300">{tr("créditos IA")}</p>

<div className="mt-3 space-y-1 text-xs text-slate-300">
  <p className="font-semibold text-cyan-300">
    {tr("Até {n} imagens com IA", { n: pacote.quantidade })}
  </p>
  <p>{tr("✨ Remover fundo com IA")}</p>
  <p>{tr("✨ Remover objetos com IA")}</p>
  <p>{tr("✨ Melhorar qualidade")}</p>
  <p>{tr("✨ Recorte profissional")}</p>
</div>


            <p className="mt-4 text-2xl font-black text-cyan-200">
              {pacote.preco}
            </p>

            <button
              type="button"
              disabled={comprandoPacote === pacote.quantidade}
              onClick={() => setPacoteCheckout(pacote.quantidade)}
              className="mt-5 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-black text-slate-950 shadow-lg shadow-cyan-400/20 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {comprandoPacote === pacote.quantidade
                ? tr("Abrindo pagamento...")
                : tr("Comprar agora")}
            </button>

          </div>
        ))}

      </div>

{pacoteCheckout && (
  <div className="mt-6 rounded-3xl border border-cyan-400/20 bg-slate-900 p-5">
    <h3 className="text-lg font-black text-cyan-200">
      {tr("Finalizar compra — {n} créditos IA", { n: pacoteCheckout })}
    </h3>

    <div className="mt-4 grid gap-3 md:grid-cols-3">
      <input
        type="text"
        value={compradorCreditos.nome}
        onChange={(e) =>
          setCompradorCreditos((atual) => ({
            ...atual,
            nome: e.target.value,
          }))
        }
        placeholder={tr("Seu nome")}
        className="rounded-2xl border border-cyan-400/20 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
      />

      <input
        type="email"
        value={compradorCreditos.email}
        onChange={(e) =>
          setCompradorCreditos((atual) => ({
            ...atual,
            email: e.target.value,
          }))
        }
        placeholder={tr("Seu e-mail")}
        className="rounded-2xl border border-cyan-400/20 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
      />

      <input
        type="text"
        value={compradorCreditos.whatsapp}
        onChange={(e) =>
          setCompradorCreditos((atual) => ({
            ...atual,
            whatsapp: e.target.value,
          }))
        }
        placeholder="WhatsApp"
        className="rounded-2xl border border-cyan-400/20 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500"
      />
    </div>

    <button
      type="button"
      disabled={comprandoPacote === pacoteCheckout}
      onClick={() => comprarPacoteCreditos(pacoteCheckout)}
      className="mt-4 w-full rounded-2xl bg-cyan-400 px-4 py-3 font-black text-slate-950 hover:bg-cyan-300 disabled:opacity-60"
    >
      {comprandoPacote === pacoteCheckout
        ? tr("Abrindo pagamento...")
        : tr("Ir para pagamento Asaas")}
    </button>
  </div>
)}

    </div>
  </div>
)}



      {aviso && (
  <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm">
    <div className="w-full max-w-md rounded-3xl border border-cyan-400/30 bg-slate-950 p-6 text-center shadow-2xl shadow-cyan-500/20">
      <h2 className="text-2xl font-black text-cyan-200">{tr("Aviso PHANYX")}</h2>

      {popupProcessandoIA && (
        <div className="mx-auto mt-5 h-12 w-12 animate-spin rounded-full border-4 border-cyan-400/20 border-t-cyan-300" />
      )}

      <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-200">
        {aviso}
      </p>

      {popupProcessandoIA && (
        <div className="mt-5">
          <div className="h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-400 transition-all duration-700"
              style={{ width: `${progressoFakeIA}%` }}
            />
          </div>

          <p className="mt-2 text-xs font-bold text-cyan-200">
            {progressoFakeIA}%
          </p>
        </div>
      )}

      {!popupProcessandoIA && (
        <button
          type="button"
          onClick={() => setAviso(null)}
          className="mt-6 rounded-2xl bg-cyan-400 px-6 py-3 font-black text-slate-950 shadow-lg shadow-cyan-400/30 hover:bg-cyan-300"
        >{tr("Entendi")}</button>
      )}
    </div>
  </div>
)}

      {mostrarAjuda && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="max-w-lg rounded-3xl border border-cyan-400/30 bg-slate-950 p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-black text-cyan-200">{tr("Como remover fundos coloridos")}</h2>

              <button
                type="button"
                onClick={() => setMostrarAjuda(false)}
                className="rounded-full bg-slate-800 px-3 py-1 font-bold text-white hover:bg-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-200">
              <div>
                <strong className="text-cyan-300">{tr("Fundos simples:")}</strong>
                <br />{tr("Clique em qualquer área do fundo que deseja remover.")}</div>

              <div>
                <strong className="text-cyan-300">{tr("Fundos com vários tons:")}</strong>
                <br />{tr("Clique em uma área média da cor dominante (nem muito clara nem muito escura).")}</div>

              <div>
                <strong className="text-cyan-300">{tr("Se sobrar halo:")}</strong>
                <br />{tr("Aumente a sensibilidade entre 50 e 80.")}</div>

              <div>
                <strong className="text-cyan-300">{tr("Se apagar partes do objeto:")}</strong>
                <br />{tr("Reduza a sensibilidade.")}</div>

              <div>
                <strong className="text-cyan-300">{tr("Objetos complexos:")}</strong>
                <br />{tr('Ative "Manter apenas objeto principal".')}</div>
            </div>
          </div>
        </div>
      )}

      {modalRefinamentoAberto && imagemFinal && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-950/95 p-2 text-white sm:p-4">
          <div className="mx-auto flex min-h-full max-w-7xl flex-col gap-2">
            {mostrarLupa && canvasRef.current && (
  <div
    className="pointer-events-none fixed z-[120] overflow-hidden rounded-full border-4 border-cyan-400 shadow-2xl bg-slate-950"
    style={{
      width: 180,
      height: 180,
      left: posicaoCursor.x + 26,
      top: posicaoCursor.y - 90,
    }}
  >
    <img
      
      src={imagemFinal}
      alt={tr("Lupa")}
      draggable={false}
      className="absolute inset-0 max-w-none"
      style={{
        width: canvasRef.current.width * 4,
        height: canvasRef.current.height * 4,
        transform: `translate(-${posicaoImagemCursor.x * 4 - 90}px, -${
          posicaoImagemCursor.y * 4 - 90
        }px)`,
      }}
    />

    <div
      className="absolute left-1/2 top-1/2 border border-cyan-200/70"
      style={{
        width: tamanhoPincel * 4,
        height: tamanhoPincel * 4,
        borderRadius: "9999px",
        transform: "translate(-50%, -50%)",
      }}
    />

    <div
      className="absolute left-1/2 top-1/2 h-4 w-px bg-cyan-200"
      style={{ transform: "translateX(-50%)" }}
    />

    <div
      className="absolute left-1/2 top-1/2 w-4 h-px bg-cyan-200"
      style={{ transform: "translateY(-50%)" }}
    />
  </div>
)}
            <div className="sticky top-0 z-40 mb-1 rounded-xl border border-cyan-400/20 bg-slate-900/95 px-2 py-1 backdrop-blur">
              <div>
                <h2 className="text-sm sm:text-base font-black text-cyan-200">{tr("Refinamento manual em tela grande")}</h2>
                <p className="text-[10px] sm:text-xs text-slate-300">{tr("Varinha: clique seleciona por cor. Arraste pinta a seleção seguindo o mouse; Shift ou Alt somam e Ctrl apaga da seleção. Ajuste o tamanho abaixo para mais precisão.")}</p>
              </div>

              <div className="flex w-full gap-1 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">

       <button
  type="button"
    onClick={() => {
  setVarinhaAtiva((v) => !v);
  setMaoAtiva(false);
  setPincelAtivo(false);
}}
  className={`rounded-lg px-2 py-1 text-[10px] whitespace-nowrap font-black ${
    varinhaAtiva
      ? "bg-yellow-500 text-black"
      : "bg-slate-800 text-white"
  }`}
>{tr("🪄 Varinha")}</button>

<button
  type="button"
  disabled={!pixelsSelecionados}
  onClick={expandirSelecaoVarinha}
  className="rounded-lg border border-yellow-400/40 px-2 py-1 text-[10px] whitespace-nowrap font-black text-yellow-100 disabled:opacity-40"
>{tr("+ Expandir")}</button>

<button
  type="button"
  disabled={!pixelsSelecionados}
  onClick={contrairSelecaoVarinha}
  className="rounded-lg border border-yellow-400/40 px-2 py-1 text-[10px] whitespace-nowrap font-black text-yellow-100 disabled:opacity-40"
>{tr("− Contrair")}</button>

<button
  type="button"
  onClick={() => setPincelAtivo((ativo) => !ativo)}
  className={`rounded-lg px-2 py-1 text-[10px] whitespace-nowrap font-black ${
    pincelAtivo
      ? "bg-cyan-400 text-slate-950"
      : "bg-slate-800 text-white"
  }`}
>
  {pincelAtivo ? tr("🖌️ Pincel ligado") : tr("🖌️ Ligar pincel")}
</button>

                <button
                  type="button"
                  onClick={() => {
  if (varinhaAtiva && pixelsSelecionados) {
    apagarSelecaoVarinha();
    return;
  }

  setPincelAtivo(true);
  setFerramentaPincel("apagar");
}}
                  className={`rounded-lg px-2 py-1 text-[10px] whitespace-nowrap font-black ${
                    ferramentaPincel === "apagar"
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-slate-800 text-white"
                  }`}
                >
                  {varinhaAtiva && pixelsSelecionados ? tr("Apagar seleção") : tr("Apagar sobra")}
                </button>
<button
  type="button"
  disabled={!pixelsSelecionados}
  onClick={limparSelecaoVarinha}
  className="rounded-lg border border-white/20 px-2 py-1 text-[10px] whitespace-nowrap font-black text-white disabled:opacity-40"
>{tr("Limpar seleção")}</button>
                <button
                  type="button"
                  onClick={() => {
  setPincelAtivo(true);
  setFerramentaPincel("restaurar");
}}
                  className={`rounded-lg px-2 py-1 text-[10px] whitespace-nowrap font-black ${
                    ferramentaPincel === "restaurar"
                      ? "bg-cyan-400 text-slate-950"
                      : "bg-slate-800 text-white"
                  }`}
                >{tr("Restaurar parte")}</button>

                                <button
                  type="button"
                  onClick={removerHaloReconstruindoBorda}
                  className="shrink-0 rounded-lg bg-lime-400 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-lime-300"
                  title={tr("Reconstrói o contorno contaminado pelo verde usando as cores vizinhas do próprio desenho")}
                >{tr("✨ Remover halo")}</button>

<button
                  type="button"
                  onClick={() => setModalCorteAberto(true)}
                  className="shrink-0 rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-amber-300"
                >{tr("✂️ Cortar")}</button>

                <button
                  type="button"
                  onClick={desfazerUltimoPincel}
                  className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-black text-white hover:bg-white/10"
                >{tr("Desfazer")}</button>

                <button
                  type="button"
                  onClick={() => {
                    setZoomResultado(1);
                    setPanResultado({ x: 0, y: 0 });
                  }}
                  className="rounded-xl border border-white/20 px-3 py-2 text-xs font-black text-white hover:bg-white/10"
                >{tr("Reset zoom")}</button>

                <button
  type="button"
  onClick={salvarEdicaoRefinamento}
  className="shrink-0 rounded-lg bg-emerald-400 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-emerald-300"
>{tr("Salvar edição")}</button>

<div className="flex items-center gap-1">
  <button
    type="button"
    onClick={() => baixarImagem("png")}
    className="shrink-0 rounded-lg bg-cyan-500 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-cyan-400"
  >
    PNG
  </button>

  <button
    type="button"
    onClick={() => baixarImagem("jpg")}
    className="rounded-xl bg-slate-700 px-3 py-2 text-[11px] font-black text-white hover:bg-slate-600"
  >
    JPG
  </button>

  <button
    type="button"
    onClick={() => baixarImagem("webp")}
    className="rounded-xl bg-purple-500 px-3 py-2 text-[11px] font-black text-white hover:bg-purple-400"
  >
    WEBP
  </button>
</div>

<button
  type="button"
  onClick={() => {
    if (canvasRef.current) {
      setImagemFinal(canvasRef.current.toDataURL("image/png"));
      setTemResultadoReal(true);
    }

    setModalRefinamentoAberto(false);
    setMenuIAAberto(true);
    setAviso(tr("Escolha uma opção de IA PHANYX para continuar editando."));
  }}
  className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-black text-white hover:bg-purple-400"
>{tr("Editar com IA")}</button>

<button
  type="button"
  onClick={concluirRefinamento}
  className="shrink-0 rounded-lg bg-cyan-400 px-2 py-1 text-[10px] font-black text-slate-950 hover:bg-cyan-300"
>{tr("Concluir")}</button>

<button
  type="button"
  onClick={cancelarAlteracoesRefinamento}
  className="shrink-0 rounded-lg border border-red-400/50 px-2 py-1 text-[10px] font-black text-red-100 hover:bg-red-500/20"
>{tr("Cancelar alterações")}</button>
              </div>
            </div>

            <div className="order-3 mt-1 max-h-[90px] overflow-y-auto rounded-lg border border-cyan-400/20 bg-slate-900 px-2 py-1 sm:order-2 sm:max-h-none">
              <Controle
  label={tr(varinhaAtiva ? "Tamanho da seleção" : "Tamanho do pincel")}
  valor={tamanhoPincel}
  min={4}
  max={120}
  compacto
  onChange={setTamanhoPincel}
/>

<div className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2">
  <label className="rounded-lg border border-lime-400/20 bg-slate-950/60 px-2 py-1">
    <span className="flex items-center justify-between text-[10px] font-black text-lime-100">
      <span>{tr("Intensidade halo")}</span>
      <span>{intensidadeHalo}%</span>
    </span>
    <input
      type="range"
      min={20}
      max={100}
      step={1}
      value={intensidadeHalo}
      onChange={(e) => setIntensidadeHalo(Number(e.target.value))}
      className="w-full accent-lime-400"
    />
  </label>

  <label className="rounded-lg border border-lime-400/20 bg-slate-950/60 px-2 py-1">
    <span className="flex items-center justify-between text-[10px] font-black text-lime-100">
      <span>{tr("Largura halo")}</span>
      <span>{larguraHalo}px</span>
    </span>
    <input
      type="range"
      min={1}
      max={12}
      step={1}
      value={larguraHalo}
      onChange={(e) => setLarguraHalo(Number(e.target.value))}
      className="w-full accent-lime-400"
    />
  </label>
</div>

<div className="mt-1 space-y-1">
  <div className="flex items-center justify-between">
    <p className="text-[11px] font-black text-cyan-100">{tr("Textura do pincel")}</p>

    <span className="text-[10px] text-white">
      {Math.round(featherPincel * 100)}%
    </span>
  </div>

  <input
    type="range"
    min={0}
    max={1}
    step={0.01}
    value={featherPincel}
    onChange={(e) =>
      setFeatherPincel(Number(e.target.value))
    }
    className="w-full accent-cyan-400"
  />

  <div className="grid grid-cols-3 gap-1">
    {(["duro", "medio", "suave"] as TexturaPincel[]).map((tipo) => (
      <button
        key={tipo}
        type="button"
        onClick={() => setTexturaPincel(tipo)}
        className={`rounded-lg px-2 py-1 text-[11px] font-black ${
          texturaPincel === tipo
            ? "bg-cyan-400 text-slate-950"
            : "bg-slate-800 text-white"
        }`}
      >
        {tipo === "duro"
          ? tr("Duro")
          : tipo === "medio"
            ? tr("Médio")
            : tr("Suave")}
      </button>
    ))}
  </div>
</div>

            </div>

            <div
  className="order-2 relative flex min-h-[58vh] flex-1 touch-none select-none items-center justify-center overflow-hidden rounded-2xl border border-cyan-400/20 sm:order-3 sm:min-h-0 sm:rounded-3xl sm:order-3 sm:min-h-0 sm:rounded-3xl bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[length:28px_28px] bg-[position:0_0,0_14px,14px_-14px,-14px_0]"
  onWheel={(e) => {
    e.preventDefault();

    const direcao = e.deltaY > 0 ? -0.08 : 0.08;

    setZoomResultado((zoom) =>
      Math.min(8, Math.max(0.2, zoom + direcao))
    );
  }}
  onTouchStart={(e) => {
  if (pincelAtivo) return;

  if (e.touches.length === 2) {
    const [a, b] = Array.from(e.touches);
    toquePinchRef.current = {
      distancia: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      zoom: zoomResultado,
    };
    return;
  }

  if (e.touches.length === 1) {
    const t = e.touches[0];
    toqueArrasteRef.current = { x: t.clientX, y: t.clientY };
  }
}}

onTouchMove={(e) => {
  if (pincelAtivo) return;

  if (e.touches.length === 2 && toquePinchRef.current) {
    e.preventDefault();
    const [a, b] = Array.from(e.touches);
    const distancia = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const fator = distancia / toquePinchRef.current.distancia;

    setZoomResultado(
      Math.min(8, Math.max(0.3, toquePinchRef.current.zoom * fator))
    );
    return;
  }

  if (e.touches.length === 1 && toqueArrasteRef.current) {
    e.preventDefault();
    const t = e.touches[0];
    const dx = t.clientX - toqueArrasteRef.current.x;
    const dy = t.clientY - toqueArrasteRef.current.y;

    setPanResultado((atual) => ({
      x: atual.x + dx,
      y: atual.y + dy,
    }));

    toqueArrasteRef.current = { x: t.clientX, y: t.clientY };
  }
}}
onTouchEnd={() => {
  toquePinchRef.current = null;
  toqueArrasteRef.current = null;
}}

  onPointerMove={(e) => {

    if (varinhaAtiva && continuarArrastoVarinha(e)) {
      return;
    }

    if (
  !pincelAtivo &&
(e.shiftKey || maoAtiva || e.pointerType === "mouse") &&
arrastandoImagemRef.current
) {
      setPanResultado({
        x: panInicioRef.current.x + (e.clientX - inicioArrastoRef.current.x),
        y: panInicioRef.current.y + (e.clientY - inicioArrastoRef.current.y),
      });
    }

    if (!pincelAtivo || !editandoPincelRef.current) return;

    if (imagemResultadoRef.current) {
  aplicarPincelResultado({
    ...e,
    currentTarget: imagemResultadoRef.current,
  } as React.PointerEvent<HTMLImageElement>);
}
  }}
  onPointerUp={(e) => {
    finalizarArrastoVarinha(e);
    arrastandoImagemRef.current = false;
    editandoPincelRef.current = false;
    ultimoPontoPincelRef.current = null;
  }}
  onPointerCancel={() => {
    finalizarArrastoVarinha();
    arrastandoImagemRef.current = false;
    editandoPincelRef.current = false;
    ultimoPontoPincelRef.current = null;
  }}
>
  <button
  type="button"
  title={tr("Mover imagem. Atalho no PC: Shift + botão esquerdo do mouse")}
  onClick={() => {
    setMaoAtiva((v) => !v);
    setPincelAtivo(false);
  }}
  className={`absolute right-3 top-3 z-30 rounded-full px-3 py-2 text-lg shadow-xl border ${
    maoAtiva
      ? "bg-cyan-400 text-slate-950 border-cyan-200"
      : "bg-slate-900/90 text-white border-cyan-400/30"
  }`}
>
  ✋
</button>

  <img
    ref={imagemResultadoRef}
    src={imagemFinal}
    alt={tr("Resultado refinado")}
    draggable={false}
    onPointerDown={(e) => {

      if (varinhaAtiva) {
        iniciarArrastoVarinha(e);
        return;
      }

      if (pincelAtivo) {
        e.currentTarget.setPointerCapture(e.pointerId);
        iniciarPincelResultado(e);
        return;
      }

      if (e.shiftKey || maoAtiva || e.pointerType === "mouse") {
        arrastandoImagemRef.current = true;

        inicioArrastoRef.current = {
          x: e.clientX,
          y: e.clientY,
        };

        panInicioRef.current = {
          ...panResultado,
        };
      }
    }}
    className="max-h-none max-w-none object-contain"
    style={{
      opacity: opacidade / 100,
      transform: `translate(${panResultado.x}px, ${panResultado.y}px) scale(${zoomResultado})`,
      transformOrigin: "center center",
      width: "auto",
      height: "auto",
      maxHeight: "none",
      touchAction: pincelAtivo || varinhaAtiva ? "none" : "pan-x pan-y pinch-zoom",
      userSelect: "none",
      cursor: varinhaAtiva
  ? "url('/wand-cursor-32.png') 23 6, crosshair"
  : maoAtiva
    ? "grab"
    : pincelAtivo
      ? "crosshair"
      : "default",
    }}
    />

{overlayVarinha && (
  <img
    src={overlayVarinha}
    alt={tr("Seleção da varinha")}
    draggable={false}
    className="pointer-events-none absolute left-1/2 top-1/2 z-20 max-h-none max-w-none object-contain"
    style={{
      transform: `translate(-50%, -50%) translate(${panResultado.x}px, ${panResultado.y}px) scale(${zoomResultado})`,
      transformOrigin: "center center",
      width: "auto",
      height: "auto",
      maxHeight: "none",
    }}
  />
)}
</div>
          </div>
        </div>
      )}

{modalRemoverObjetoAberto && (
  <div className="fixed inset-0 z-[300] overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
    <div className="mx-auto flex min-h-[calc(100vh-32px)] max-w-7xl flex-col rounded-3xl border border-cyan-500/30 bg-slate-950 shadow-2xl">

      <div className="flex items-center justify-between border-b border-cyan-500/20 p-6">
        <div>
          <h2 className="text-3xl font-black text-cyan-200">{tr("🧽 Remover objeto com IA")}</h2>
          <p className="mt-2 text-slate-300">{tr("Pinte exatamente o objeto que deseja apagar. A IA reconstruirá o fundo automaticamente.")}</p>
        </div>

        <button
          onClick={() => setModalRemoverObjetoAberto(false)}
          className="rounded-2xl bg-red-500 px-5 py-3 font-black text-white"
        >{tr("Fechar")}</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          <div className="rounded-3xl border border-slate-700 bg-slate-900 p-4">
            <h3 className="mb-4 text-xl font-black text-white">{tr("Imagem original")}</h3>

            <div className="flex max-h-[70vh] min-h-[360px] items-start justify-center overflow-auto rounded-2xl bg-slate-950 p-4">
              {imagemOriginal && (
                <img
                  src={imagemOriginal}
                  alt={tr("Imagem original")}
                  className="h-auto max-w-full rounded-2xl object-contain"
                />
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-700 bg-slate-900 p-4">
            <h3 className="mb-4 text-xl font-black text-white">{tr("Área de pintura")}</h3>

            <div className="flex h-full items-center justify-center rounded-2xl bg-slate-950">
              <canvas
  ref={canvasRemoverObjetoRef}
  onPointerDown={(e) => {
    if (!pincelAtivo) return;
    salvarHistoricoMascara();
    pintandoObjetoRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pintarMascaraObjeto(e);
  }}
  onPointerMove={(e) => {
    if (!pintandoObjetoRef.current) return;
    pintarMascaraObjeto(e);
  }}
  onPointerUp={() => {
    pintandoObjetoRef.current = false;
  }}
  onPointerLeave={() => {
    pintandoObjetoRef.current = false;
  }}
  className="h-auto max-w-full rounded-2xl border border-cyan-500"
  style={{
    cursor: pincelAtivo ? "crosshair" : "default",
  }}
/>
            </div>
          </div>

        </div>
      </div>

<div className="mb-4 rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-4">
  <div className="mb-2 flex items-center justify-between">
    <span className="text-sm font-black text-cyan-100">{tr("Tamanho do pincel")}</span>
    <span className="rounded-xl bg-slate-800 px-3 py-1 text-xs font-black text-cyan-200">
      {tamanhoPincel}px
    </span>
  </div>

  <input
    type="range"
    min={18}
    max={180}
    value={tamanhoPincel}
    onChange={(e) => setTamanhoPincel(Number(e.target.value))}
    className="w-full accent-cyan-400"
  />
</div>

      <div className="border-t border-cyan-500/20 p-6">
        <div className="flex flex-wrap gap-4 justify-center mt-6">
  <button
    onClick={() => setPincelAtivo(!pincelAtivo)}
    className="rounded-2xl bg-cyan-500 px-6 py-3 font-black text-black"
  >
    {pincelAtivo ? tr("Desligar pincel") : tr("Ligar pincel")}
  </button>

  <button
    onClick={desfazerMascara}
    className="rounded-2xl bg-slate-700 px-6 py-3 font-black text-white"
  >{tr("Desfazer")}</button>

  <button
    onClick={resetarMascara}
    className="rounded-2xl bg-orange-500 px-6 py-3 font-black text-black"
  >{tr("Resetar")}</button>

  <button
    onClick={removerObjetoComIA}
    disabled={processando}
    className="rounded-2xl bg-pink-500 px-6 py-3 font-black text-white disabled:opacity-50"
  >
    {processando ? tr("Removendo...") : tr("✨ Remover objeto com IA")}
  </button>
</div>
      </div>
    </div>
  </div>
)}

<CropImageModal
  locale={locale}
  imagem={imagemFinal || imagemOriginal || ""}
  aberto={modalCorteAberto}
  onClose={() => setModalCorteAberto(false)}
  onAplicar={aplicarCorteSemPerderEdicao}
/>

      <section className="min-h-screen bg-[#020b2d] px-3 py-8 text-white sm:px-6 sm:py-16">
        <div
        className="mx-auto max-w-7xl">
          <div className="mb-10">
            <h1 className="text-3xl font-black leading-tight sm:text-5xl">{tr("Removedor de Fundo PHANYX")}</h1>
            <p className="mt-4 max-w-3xl text-lg text-cyan-100">{tr("Ferramenta profissional PHANYX para remover fundo de assinaturas, logos, fotos e imagens com exportação transparente.")}</p>
          </div>
</div>
          {erro && (
            <div role="alert" className="mb-6 rounded-xl border border-red-500 bg-red-950 p-4 text-red-200">
              {erro}
            </div>
          )}

          <div className="grid items-start gap-4 lg:grid-cols-[240px_1fr]">
            <aside className="space-y-5">
              <label className="block cursor-pointer rounded-2xl border border-cyan-500/40 bg-slate-900 p-4 text-center focus-within:ring-2 focus-within:ring-cyan-300">
                <div className="text-base font-bold text-cyan-300">{tr("Clique para enviar sua imagem")}</div>
                <div className="mt-3 text-sm text-slate-300">{tr("PNG, JPG, JPEG ou WebP até 10MB")}</div>

                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
  const file = e.currentTarget.files?.[0];

  if (file) {
    carregarImagem(file);
  }

  e.currentTarget.value = "";
}}
                />
              </label>

<button
  type="button"
  disabled={!imagemOriginal}
  onClick={() => setModalCorteAberto(true)}
  className="w-full rounded-2xl bg-slate-800 px-4 py-3 text-sm font-black text-white disabled:opacity-40"
>{tr("Cortar imagem")}</button>

<div className="rounded-2xl border border-cyan-400/20 bg-slate-900/80 p-3">
  <button
    type="button"
    onClick={() => setMenuIAAberto((aberto) => !aberto)}
    className="w-full rounded-xl bg-cyan-400 px-3 py-3 text-sm font-black text-slate-950 hover:bg-cyan-300"
  >{tr("✨ Usar IA PHANYX")}</button>

  {menuIAAberto && (
    <div className="mt-3 space-y-2">
      
      <button
  type="button"
  disabled={!imagemOriginal || processando}
  onClick={melhorarComIA}
  className="w-full rounded-xl bg-slate-800 px-3 py-3 text-xs font-black text-white disabled:opacity-40"
>{tr("🩹 Restaurar foto")}</button>

<button
  type="button"
  disabled={!imagemOriginal || processando}
  onClick={restaurarFotoAntigaComIA}
  className="w-full rounded-xl bg-amber-500 px-3 py-3 text-xs font-black text-white disabled:opacity-40"
>{tr("🧬 Restaurar foto antiga/danificada")}</button>

      <button
        type="button"
        disabled={!imagemOriginal || processando}
        onClick={removerFundoComIA}
        className="w-full rounded-xl bg-cyan-400 px-3 py-3 text-xs font-black text-slate-950 disabled:opacity-40"
      >{tr("🧠 Remover fundo com IA")}</button>

      <button
  type="button"
  disabled={!imagemOriginal || processando}
    onClick={corrigirIluminacaoComIA}  className="w-full rounded-xl bg-yellow-400 px-3 py-3 text-xs font-black text-slate-950 disabled:opacity-40"
>{tr("💡 Corrigir iluminação")}</button>

      <button
        type="button"
        disabled={!imagemOriginal || processando}
        onClick={() => {
          if (!podeUsarIAAgora()) return;
          setModalRemoverObjetoAberto(true);
        }}
        className="w-full rounded-xl bg-rose-400 px-3 py-3 text-xs font-black text-slate-950 disabled:opacity-40"
      >{tr("🧽 Remover objeto")}</button>

      <p className="text-center text-[10px] leading-relaxed text-slate-400">{tr("Usa créditos IA. Ideal para remover objetos, textos e pessoas ao fundo. Evite pintar olhos, boca, nariz ou rosto inteiro.")}</p>
    </div>
  )}
</div>

<button
  type="button"
  disabled={!imagemOriginal}
  onClick={() => {
    setModo("objeto");
    setRemoverBrancoInterno(true);
    setVarinhaAtiva(true);
    setAviso(tr("Varinha mágica ativada. Agora clique na cor do fundo da imagem original."));
  }}
  className={`w-full rounded-2xl px-4 py-3 text-sm font-black disabled:opacity-40 ${
    varinhaAtiva
      ? "bg-cyan-400 text-slate-950"
      : "bg-slate-800 text-white"
  }`}
>{tr("🪄 Varinha mágica")}</button>

<button
  type="button"
  disabled={!pixelsSelecionados}
  onClick={apagarSelecaoVarinha}
  className="rounded-lg bg-red-500 px-2 py-1 text-[10px] font-black text-white disabled:opacity-40"
>{tr("🗑️ Apagar seleção")}</button>

{varinhaAtiva && (
  <div className="rounded-2xl bg-slate-900 p-3">
    <p className="mb-2 text-xs font-black text-cyan-100">{tr("Sensibilidade da varinha")}</p>

    <input
      type="range"
      min={5}
      max={100}
      value={toleranciaVarinha}
      onChange={(e) =>
        setToleranciaVarinha(Number(e.target.value))
      }
      className="w-full accent-cyan-400"
    />

    <p className="mt-2 text-[10px] text-slate-300">
      {tr("Valor atual:")} {toleranciaVarinha}
    </p>
  </div>
)}

              <div className="rounded-2xl bg-slate-900 p-3">
                <h3 className="mb-2 text-sm font-bold">{tr("Modo")}</h3>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setModo("assinatura")}
                    className={`rounded-xl px-1 py-3 text-[9px] font-black leading-tight tracking-tight transition ${
                      modo === "assinatura"
                        ? "bg-cyan-500 text-black"
                        : "bg-slate-800 text-white"
                    }`}
                  >{tr("Assinatura")}</button>

                  <button
                    onClick={() => setModo("objeto")}
                    className={`rounded-xl px-1 py-3 text-[9px] font-black leading-tight tracking-tight transition ${
                      modo === "objeto"
                        ? "bg-cyan-500 text-black"
                        : "bg-slate-800 text-white"
                    }`}
                  >{tr("Objeto")}</button>

                  <button
                    onClick={() => setModo("pessoa")}
                    className={`rounded-xl px-1 py-3 text-[9px] font-black leading-tight tracking-tight transition ${
                      modo === "pessoa"
                        ? "bg-cyan-500 text-black"
                        : "bg-slate-800 text-white"
                    }`}
                  >{tr("Pessoa")}<br />{tr("Foto")}</button>
                </div>
              </div>

              {modo === "pessoa" && (
                <div className="rounded-2xl bg-slate-900 p-3">
                  <p className="mb-2 text-xs font-bold text-white">{tr("Motor de recorte")}</p>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setMotorPessoa("mediapipe")}
                      className={`rounded-lg px-2 py-2 text-[10px] font-black ${
                        motorPessoa === "mediapipe"
                          ? "bg-cyan-400 text-slate-950"
                          : "bg-slate-800 text-white"
                      }`}
                    >{tr("Rápido")}</button>

                    <button
                      type="button"
                      onClick={() => setMotorPessoa("bodypix")}
                      className={`rounded-lg px-2 py-2 text-[10px] font-black ${
                        motorPessoa === "bodypix"
                          ? "bg-cyan-400 text-slate-950"
                          : "bg-slate-800 text-white"
                      }`}
                    >{tr("Alternativo")}</button>
                  </div>

                  <p className="mt-2 text-[10px] leading-tight text-cyan-100/80">{tr("Se o recorte não ficar bom em um modo, teste o outro. Cada foto pode responder melhor a um motor diferente.")}</p>
                </div>
              )}

              {modo === "assinatura" && (
                <div className="rounded-xl bg-slate-900 p-3">
                  <p className="mb-2 text-xs font-bold text-white">{tr("Fundo de visualização")}</p>

                  <div className="grid grid-cols-2 gap-2">
                    {(["verde", "azul", "preto", "branco", "xadrez"] as const).map(
                      (cor) => (
                        <button
                          key={cor}
                          type="button"
                          onClick={() => setFundoPreview(cor)}
                          className={`rounded-lg px-2 py-1.5 text-[11px] font-bold ${
                            fundoPreview === cor
                              ? "bg-cyan-400 text-slate-950"
                              : "bg-slate-800 text-white"
                          }`}
                        >
                          {tr(cor)}</button>
                      )
                    )}
                  </div>

                  <p className="mt-2 text-[10px] leading-tight text-cyan-100/80">{tr("Esse fundo aparece somente na visualização. A imagem será salva com fundo transparente.")}</p>
                </div>
              )}

              {modo === "objeto" && (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-900 p-4 text-sm">
                  <input
                    type="checkbox"
                    checked={manterObjetoPrincipal}
                    onChange={(e) =>
                      setManterObjetoPrincipal(e.target.checked)
                    }
                  />{tr("Manter apenas objeto principal")}</label>
              )}

              {modo !== "pessoa" && (
                <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-slate-900 p-4 text-sm">
                  <input
                    type="checkbox"
                    checked={removerBrancoInterno}
                    onChange={(e) => setRemoverBrancoInterno(e.target.checked)}
                  />{tr("Remover branco interno")}</label>
              )}

              {modo === "objeto" && removerBrancoInterno && (
                <div className="rounded-xl bg-slate-900 p-3 text-xs text-cyan-100">
                  <div className="flex items-start justify-between gap-2">
                    <div>{tr("Clique na imagem original sobre a cor do fundo que você quer remover. Pode ser branco, verde, azul, bege ou qualquer cor.")}</div>

                    <button
                      type="button"
                      onClick={() => setMostrarAjuda(true)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400 font-black text-slate-950 hover:bg-cyan-300"
                    >
                      ?
                    </button>
                  </div>

                  {coresAlvoManuais.length > 0 && (
                    <div className="mt-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span>{tr("Cores escolhidas:")}</span>

                        <button
                          type="button"
                          onClick={() => setCoresAlvoManuais([])}
                          className="rounded-md border border-white/20 px-2 py-1 text-[10px] font-bold text-white hover:bg-white/10"
                        >{tr("Limpar")}</button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {coresAlvoManuais.map((cor, index) => (
                          <span
                            key={`${cor.r}-${cor.g}-${cor.b}-${index}`}
                            className="h-5 w-5 rounded border border-white/30"
                            title={tr("Cor {n}", { n: index + 1 })}
                            style={{
                              backgroundColor: `rgb(${cor.r}, ${cor.g}, ${cor.b})`,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </aside>

            <section className="rounded-3xl border border-cyan-400/20 bg-slate-900/80 p-4">
  <h2 className="mb-4 text-center text-2xl font-black text-cyan-200">{tr("Antes e depois")}</h2>

  <div
    className={`relative flex w-full select-none items-center justify-center overflow-hidden rounded-2xl p-2 sm:p-4 ${
      modo === "assinatura" && fundoPreview === "verde"
        ? "bg-emerald-500"
        : modo === "assinatura" && fundoPreview === "azul"
          ? "bg-blue-500"
          : modo === "assinatura" && fundoPreview === "preto"
            ? "bg-black"
            : modo === "assinatura" && fundoPreview === "branco"
              ? "bg-white"
              : "bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0]"
    }`}
    style={{ minHeight: "auto" }}
  >
    {!imagemOriginal ? (
      <p className="text-cyan-100">{tr("Envie uma imagem para começar.")}</p>
    ) : (
<div className={`relative h-[220px] w-full max-w-4xl overflow-hidden rounded-2xl sm:h-[560px] ${modo === "assinatura" ? "bg-transparent" : "bg-black"}`}>  <img
    src={imagemFinal || imagemOriginal}
    alt={tr("Depois")}
    draggable={false}
    className="absolute inset-0 h-full w-full select-none object-contain"
  />

  <div
    className="absolute inset-0 overflow-hidden"
    style={{
      clipPath: `inset(0 ${100 - comparadorAntesDepois}% 0 0)`,
    }}
  >
    <img
      src={imagemOriginal}
      alt={tr("Antes")}
      draggable={false}
      className="absolute inset-0 h-full w-full select-none object-contain sm:object-contain"
    />
  </div>

  <div
    className="absolute bottom-0 top-0 w-1 bg-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.95)]"
    style={{ left: `${comparadorAntesDepois}%` }}
  >
    <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-cyan-200 bg-slate-950 text-lg font-black text-cyan-200 shadow-2xl">
      ↔
    </div>
  </div>

  <input
    type="range"
    min={0}
    max={100}
    value={comparadorAntesDepois}
    onChange={(e) => setComparadorAntesDepois(Number(e.target.value))}
    className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
    aria-label={tr("Comparar antes e depois")}
  />

  <div className="pointer-events-none absolute left-4 top-4 rounded-full bg-black/70 px-4 py-2 text-xs font-black text-white">{tr("Antes")}</div>

  <div className="pointer-events-none absolute right-4 top-4 rounded-full bg-black/70 px-4 py-2 text-xs font-black text-white">{tr("Depois")}</div>
</div>
    )}
  </div>

  {imagemOriginal && (
    <div className="mt-3 rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-black text-cyan-200">{tr("Refinamento manual")}</p>
          <p className="text-[10px] text-slate-300">{tr("Use depois do recorte para apagar ou restaurar detalhes.")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!imagemFinal}
            onClick={abrirRefinamento}
            className="rounded-lg bg-cyan-400 px-3 py-2 text-[10px] font-black text-slate-950 disabled:opacity-40"
          >{tr("Abrir grande")}</button>

          <button
            type="button"
            disabled={!imagemFinal}
            onClick={desfazerUltimoPincel}
            className="rounded-lg border border-white/20 px-3 py-2 text-[10px] font-black text-white disabled:opacity-40"
          >{tr("Desfazer")}</button>

          <button
            type="button"
            disabled={!imagemFinal}
            onClick={() => setPincelAtivo((ativo) => !ativo)}
            className="rounded-lg bg-slate-800 px-3 py-2 text-[10px] font-black text-white disabled:opacity-40"
          >
            {pincelAtivo ? tr("Desligar pincel") : tr("Ligar pincel")}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl bg-slate-950 p-2">
        <span className="text-xs font-bold text-slate-300">{tr("Baixar:")}</span>

        <button
          type="button"
          disabled={!imagemFinal}
          onClick={() => baixarImagem("png")}
          className="rounded-lg bg-cyan-400 px-3 py-1 text-xs font-black text-slate-950 disabled:opacity-40"
        >
          PNG
        </button>

        <button
          type="button"
          disabled={!imagemFinal}
          onClick={() => baixarImagem("jpg")}
          className="rounded-lg border border-white/20 px-3 py-1 text-xs font-black text-white disabled:opacity-40"
        >
          JPG
        </button>

        <button
          type="button"
          disabled={!imagemFinal}
          onClick={() => baixarImagem("webp")}
          className="rounded-lg border border-white/20 px-3 py-1 text-xs font-black text-white disabled:opacity-40"
        >
          WebP
        </button>
      </div>
    </div>
  )}
</section>

            <div className="rounded-2xl border border-white/10 bg-slate-900 p-3 lg:col-span-3">
              <h3 className="mb-2 text-base font-black text-white">{tr("Ajustes da imagem")}</h3>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <Controle
                  label={tr("Sensibilidade")}
                  valor={sensibilidade}
                  min={5}
                  max={80}
                  onChange={setSensibilidade}
                />

                <Controle
                  label={tr("Suavizar borda")}
                  valor={suavizacao}
                  min={0}
                  max={6}
                  onChange={setSuavizacao}
                />

                <Controle
                  label={tr("Brilho")}
                  valor={brilho}
                  min={40}
                  max={180}
                  onChange={setBrilho}
                />

                <Controle
                  label={tr("Contraste")}
                  valor={contraste}
                  min={40}
                  max={220}
                  onChange={setContraste}
                />

                <Controle
                  label={tr("Saturação")}
                  valor={saturacao}
                  min={0}
                  max={220}
                  onChange={setSaturacao}
                />

                <Controle
                  label={tr("Opacidade")}
                  valor={opacidade}
                  min={0}
                  max={100}
                  onChange={setOpacidade}
                />

                {modo === "assinatura" && (
                  <Controle
                    label={tr("Intensidade do traço")}
                    valor={intensidadeTraco}
                    min={0}
                    max={100}
                    onChange={setIntensidadeTraco}
                  />
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={removerFundo}
            disabled={!imagemOriginal || processando}
            className="sticky bottom-3 z-30 mt-6 w-full rounded-2xl bg-cyan-400 px-6 py-4 text-base font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50 sm:text-lg"
          >
            {processando ? tr("Processando...") : tr("Remover fundo")}
          </button>

          <canvas ref={canvasRef} className="hidden" />
        
      </section>
    </>
  );
}

function Controle({
  label,
  valor,
  min,
  max,
  onChange,
  compacto = false,
}: {
  label: string;
  valor: number;
  min: number;
  max: number;
  onChange: (valor: number) => void;
  compacto?: boolean;
}) {
  return (
    <div className={compacto ? "rounded-lg bg-slate-950/60 px-2 py-1" : "rounded-lg bg-slate-950/60 p-2"}>
      <div className={compacto ? "mb-1 flex items-center justify-between gap-2" : "mb-2 flex items-center justify-between gap-3"}>
        <label className={compacto ? "text-[11px] font-bold text-white" : "text-xs font-bold text-white"}>
          {label}
        </label>

        <span className={compacto ? "rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-cyan-200" : "rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-cyan-200"}>
          {valor}
        </span>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        value={valor}
        onChange={(e) => onChange(Number(e.target.value))}
        className={compacto ? "h-2 w-full" : "w-full"}
      />
    </div>
  );
}