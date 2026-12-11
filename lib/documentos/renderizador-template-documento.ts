import { idiomaTemplateDocumento, textosTemplateDocumento } from "@/lib/documentos/idioma-template";
import { renderizarPreviaCamposDocumento } from "@/lib/documentos/campos-interativos";
import { CSS_LISTAS_PHANYX } from "@/lib/documentos/estilos-listas-editor";
import { normalizarModeloPapelTimbrado, visualPapelTimbrado } from "@/lib/documentos/modelos-papel-timbrado";
import { cssTitulosTemplate, FONTE_PADRAO_TEMPLATE } from "@/lib/documentos/tipografia-template";
export type FormatoImpressaoDocumento =
  | "A4_INTEIRA"
  | "DUAS_VIAS_A4";

export type CampoVisualDocumento = {
  id: string;
  tipo: "ASSINATURA_DIRETOR";
  x: number;
  y: number;
  largura: number;
  altura: number;
  pagina: number;

  blocoOffsetX?: number;
  blocoOffsetY?: number;

  /*
   * Posição absoluta do bloco dentro da folha
   * exibida no editor, em px CSS (96 dpi).
   */
  blocoPaginaX?: number;
  blocoPaginaY?: number;

  /*
   * Coordenada definitiva na área branca do editor.
   */
  blocoPapelX?: number;
  blocoPapelY?: number;
};

export type DadosInstituicaoDocumento = {
  nome: string;
  cnpj?: string | null;
  telefone?: string | null;
  email?: string | null;
  cidade?: string | null;
  estado?: string | null;

  responsavelNome?: string | null;
  responsavelCargo?: string | null;

  logoUrl?: string | null;
  logoDataUri?: string | null;

  assinaturaDiretorUrl?: string | null;

  papelTimbradoUrl?: string | null;
  usarPapelTimbrado?: boolean;
  estiloPapelTimbrado?: string | null;
};

export type DadosValidacaoDocumento = {
  codigo: string;
  emitidoEm: string;
  qrCodeDataUri?: string | null;
};

export type OpcoesRenderizacaoDocumento = {
  conteudo: string;
  locale?: string;
  rotulosCampos?: Parameters<typeof renderizarPreviaCamposDocumento>[1];

  formatoImpressao:
  FormatoImpressaoDocumento;

  instituicao:
  DadosInstituicaoDocumento;

  tituloDocumento?: string | null;

  validacao?:
  DadosValidacaoDocumento | null;

  modoPrevia?: boolean;

  mostrarValidacao?: boolean;

  /**
   * Quando true, o PDF final ancora o bloco completo de
   * assinatura à posição da tag {{blocoAssinaturaDiretor}}
   * no fluxo real do documento.
   *
   * Isso é importante porque valores reais podem ocupar mais
   * ou menos linhas do que os valores demonstrativos do editor.
   * O bloco acompanha o conteúdo sem reservar altura no fluxo.
   */
  ancorarBlocoAssinaturaAoFluxo?: boolean;

  /**
   * Quando true, o próprio conteúdo monta seu cabeçalho,
   * rodapé institucional e bloco de validação.
   *
   * O renderizador geral mantém somente uma paginação mínima
   * no rodapé do Chromium, sem reservar as faixas grandes do
   * layout padrão.
   */
  layoutConteudoIntegral?: boolean;

  camposVisuais?:
  CampoVisualDocumento[] | null;
};

export type ResultadoRenderizacaoDocumento = {
  html: string;

  headerTemplate: string;

  footerTemplate: string;

  pdfOptions: {
    format: "A4";
    printBackground: boolean;
    preferCSSPageSize: boolean;
    displayHeaderFooter: boolean;
    headerTemplate: string;
    footerTemplate: string;
    margin: {
      top: string;
      right: string;
      bottom: string;
      left: string;
    };
    scale: number;
  };

  possuiQuebrasDePagina: boolean;

  formatoImpressao:
  FormatoImpressaoDocumento;
};

export const ALTURA_A4_MM = 297;

export const LARGURA_A4_MM = 210;

export const ALTURA_CABECALHO_MM = 42;

export const ALTURA_RODAPE_MM = 28;

export const MARGEM_LATERAL_MM = 18;

const LARGURA_AREA_ASSINATURA_PX =
  480;

const ALTURA_AREA_ASSINATURA_PX =
  150;

const LARGURA_BLOCO_ASSINATURA_MM =
  78;

const ALTURA_BLOCO_ASSINATURA_MM =
  36;

function limitarNumero(
  valor: unknown,
  minimo: number,
  maximo: number,
  padrao: number
) {
  const numero =
    Number(valor);

  if (
    !Number.isFinite(numero)
  ) {
    return padrao;
  }

  return Math.min(
    Math.max(
      numero,
      minimo
    ),
    maximo
  );
}

function obterCampoVisualAssinatura(
  camposVisuais?:
    CampoVisualDocumento[] | null
) {
  if (
    !Array.isArray(camposVisuais)
  ) {
    return null;
  }

  const campo =
    [...camposVisuais]
      .reverse()
      .find(
        (item) =>
          item?.tipo ===
          "ASSINATURA_DIRETOR"
      );

  if (!campo) {
    return null;
  }

  /*
   * IMPORTANTE:
   *
   * O editor visual já salva x, y,
   * largura e altura na área real
   * de 480 x 150 px.
   *
   * O PDF não deve redimensionar,
   * limitar ou reposicionar esses
   * valores depois que foram salvos.
   */
  const x = Number(campo.x);
  const y = Number(campo.y);
  const largura =
    Number(campo.largura);
  const altura =
    Number(campo.altura);

  return {
    ...campo,

    x:
      Number.isFinite(x)
        ? Math.max(0, x)
        : 70,

    y:
      Number.isFinite(y)
        ? Math.max(0, y)
        : 18,

    largura:
      Number.isFinite(largura)
        ? Math.max(1, largura)
        : 180,

    altura:
      Number.isFinite(altura)
        ? Math.max(1, altura)
        : 55,
  };
}

function percentual(
  valor: number,
  total: number
) {
  return (
    valor /
    total *
    100
  );
}

function escaparHtml(
  valor: unknown
) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function resolverUrlDocumento(
  valor: unknown,
  origem: string
) {
  const url = String(
    valor ?? ""
  ).trim();

  if (!url) {
    return "";
  }

  try {
    return new URL(
      url,
      `${origem}/`
    ).toString();
  } catch {
    return "";
  }
}

export function sanitizarHtmlDocumento(
  valor: string
) {
  return String(valor || "")
    .replace(
      /<script[\s\S]*?>[\s\S]*?<\/script>/gi,
      ""
    )
    .replace(
      /<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi,
      ""
    )
    .replace(
      /<object[\s\S]*?>[\s\S]*?<\/object>/gi,
      ""
    )
    .replace(
      /<embed[\s\S]*?>/gi,
      ""
    )
    .replace(
      /\son[a-z]+\s*=\s*"[^"]*"/gi,
      ""
    )
    .replace(
      /\son[a-z]+\s*=\s*'[^']*'/gi,
      ""
    )
    .replace(
      /javascript:/gi,
      ""
    );
}

/*
 * Converte apenas sequências de 5 ou mais "_" que estejam em
 * conteúdo textual do HTML. Tags e atributos não são alterados.
 *
 * A largura é calculada pela mesma fórmula usada pelo editor:
 * quantidade de "_" x 0,56em.
 *
 * "em" depende do tamanho da fonte, não da largura do glifo "_".
 * Assim a linha tem a mesma medida no navegador e no Chromium
 * usado para gerar o PDF.
 */
function normalizarLinhasDigitadas(
  valor: string
) {
  return String(valor || "")
    .split(/(<[^>]+>)/g)
    .map((parte) => {
      if (
        parte.startsWith("<") &&
        parte.endsWith(">")
      ) {
        return parte;
      }

      return parte.replace(
        /_{5,}/g,
        (linha) => {
          const larguraEm =
            (
              linha.length *
              0.56
            ).toFixed(3);

          return (
            `<span ` +
            `data-phanyx-linha-digitada="true" ` +
            `style="` +
            `display:inline-block;` +
            `width:${larguraEm}em;` +
            `max-width:100%;` +
            `height:0.78em;` +
            `line-height:0;` +
            `vertical-align:-0.12em;` +
            `border-bottom:1px solid #111827;` +
            `color:transparent!important;` +
            `-webkit-text-fill-color:transparent!important;` +
            `text-decoration:none!important;` +
            `text-shadow:none!important;` +
            `overflow:hidden;` +
            `white-space:nowrap;` +
            `box-sizing:border-box;` +
            `">` +
            `&nbsp;` +
            `</span>`
          );
        }
      );
    })
    .join("");
}

function normalizarParagrafosVazios(
  valor: string
) {
  return String(valor || "").replace(
    /<p([^>]*)>([\s\S]*?)<\/p>/gi,

    (
      paragrafoCompleto: string,
      atributos: string,
      conteudoInterno: string
    ) => {
      /*
       * Não considera vazios parágrafos
       * que contenham imagens ou outros
       * elementos visuais reais.
       */
      const possuiElementoVisual =
        /<(?:img|svg|video|audio|table|hr)\b/i.test(
          conteudoInterno
        );

      if (possuiElementoVisual) {
        return paragrafoCompleto;
      }

      /*
       * Remove apenas elementos que
       * representam uma linha vazia:
       * BR, espaços, NBSP e caracteres
       * invisíveis do editor.
       */
      const textoReal =
        String(conteudoInterno || "")
          .replace(
            /<br\b[^>]*\/?>/gi,
            ""
          )
          .replace(
            /<[^>]+>/g,
            ""
          )
          .replace(
            /&nbsp;|&#160;|&#x0*a0;|&#8203;|&#x200b;|&ZeroWidthSpace;/gi,
            ""
          )
          .replace(
            /[\s\u00a0\u200b\ufeff]/g,
            ""
          );

      if (textoReal.length > 0) {
        return paragrafoCompleto;
      }

      const atributosLimpos =
        String(atributos || "").replace(
          /\sdata-phanyx-linha-vazia\s*=\s*(?:"[^"]*"|'[^']*')/gi,
          ""
        );

      /*
       * Cada parágrafo vazio vira um
       * elemento próprio. Duas linhas
       * vazias geram dois elementos,
       * três linhas geram três, etc.
       */
      return (
        `<div${atributosLimpos}` +
        ` data-phanyx-linha-vazia="true">` +
        `&nbsp;` +
        `</div>`
      );
    }
  );
}

function criarImagemAssinatura({
  assinaturaUrl,
  modoPrevia,
  campoVisual,
  dentroDoBloco = false,
}: {
  assinaturaUrl: string;

  modoPrevia: boolean;

  campoVisual?:
  | CampoVisualDocumento
  | null;

  dentroDoBloco?: boolean;
}) {
  const campo = campoVisual
    ? obterCampoVisualAssinatura([
      campoVisual,
    ])
    : null;

  if (!assinaturaUrl) {
    if (!modoPrevia) {
      return "";
    }

    return `
      <span
        class="phanyx-assinatura-placeholder"
      >
        Assinatura do diretor
      </span>
    `;
  }

  /*
   * Assinatura inserida dentro do bloco
   * completo:
   *
   * respeita exatamente posição, largura
   * e altura salvas no editor visual.
   */
  if (
    dentroDoBloco &&
    campo
  ) {
    /*
     * PARIDADE REAL COM O EDITOR:
     * x/y/largura/altura são percentuais da mesma área 480 x 150.
     */
    const esquerdaPercentual =
      Math.max(0, campo.x) /
      LARGURA_AREA_ASSINATURA_PX *
      100;

    const topoPercentual =
      Math.max(0, campo.y) /
      ALTURA_AREA_ASSINATURA_PX *
      100;

    const larguraPercentual =
      Math.max(0.1, campo.largura) /
      LARGURA_AREA_ASSINATURA_PX *
      100;

    const alturaPercentual =
      Math.max(0.1, campo.altura) /
      ALTURA_AREA_ASSINATURA_PX *
      100;

    return `
      <span
        class="
          phanyx-assinatura-imagem
          phanyx-assinatura-imagem-posicionada
        "
        style="
          left: ${esquerdaPercentual}%;
          top: ${topoPercentual}%;
          width: ${larguraPercentual}%;
          height: ${alturaPercentual}%;
        "
      >
        <img
          src="${escaparHtml(
      assinaturaUrl
    )}"
          alt="Assinatura do diretor"
        />
      </span>
    `;
  }

  /*
   * Quando é usada somente a imagem da
   * assinatura, sem o bloco institucional.
   */
  if (campo) {
    const larguraMm =
      LARGURA_BLOCO_ASSINATURA_MM *
      campo.largura /
      LARGURA_AREA_ASSINATURA_PX;

    const alturaMm =
      ALTURA_BLOCO_ASSINATURA_MM *
      campo.altura /
      ALTURA_AREA_ASSINATURA_PX;

    return `
      <span
        class="
          phanyx-assinatura-imagem
          phanyx-assinatura-somente-configurada
        "
        style="
          width: ${larguraMm}mm;
          min-height: ${alturaMm}mm;
        "
      >
        <img
          src="${escaparHtml(
      assinaturaUrl
    )}"
          alt="Assinatura do diretor"
          style="
            width: ${larguraMm}mm;
            height: ${alturaMm}mm;
          "
        />
      </span>
    `;
  }

  return `
    <span
      class="phanyx-assinatura-imagem"
    >
      <img
        src="${escaparHtml(
    assinaturaUrl
  )}"
        alt="Assinatura do diretor"
      />
    </span>
  `;
}

function criarImagemAssinaturaBloco({
  assinaturaUrl,
  modoPrevia,
}: {
  assinaturaUrl: string;
  modoPrevia: boolean;
}) {
  if (!assinaturaUrl) {
    if (!modoPrevia) {
      return "";
    }

    return `
      <span class="phanyx-assinatura-imagem-bloco phanyx-assinatura-placeholder-bloco">
        Assinatura do diretor
      </span>
    `;
  }

  return `
    <span class="phanyx-assinatura-imagem-bloco">
      <img
        src="${escaparHtml(assinaturaUrl)}"
        alt="Assinatura do diretor"
      />
    </span>
  `;
}

function criarBlocoAssinatura({
  assinaturaUrl,
  instituicao,
  modoPrevia,
  campoVisual,
  formatoImpressao,
  ancorarAoFluxo = false,
}: {
  assinaturaUrl: string;
  instituicao: DadosInstituicaoDocumento;
  modoPrevia: boolean;
  campoVisual?: CampoVisualDocumento | null;
  formatoImpressao: FormatoImpressaoDocumento;
  ancorarAoFluxo?: boolean;
}) {
  const campoNormalizado = campoVisual
    ? obterCampoVisualAssinatura([campoVisual])
    : null;

  const campoDoBloco: CampoVisualDocumento =
    campoNormalizado || {
      id: "assinatura-diretor-padrao",
      tipo: "ASSINATURA_DIRETOR",
      x: 70,
      y: 18,
      largura: 180,
      altura: 55,
      pagina: 1,
    };

  const blocoOffsetXPx =
    Number(campoDoBloco.blocoOffsetX ?? 0);

  const blocoOffsetYPx =
    Number(campoDoBloco.blocoOffsetY ?? 0);

  const possuiOffsetAncorado =
    Boolean(
      ancorarAoFluxo &&
      campoDoBloco.blocoOffsetX != null &&
      campoDoBloco.blocoOffsetY != null &&
      Number.isFinite(
        Number(
          campoDoBloco.blocoOffsetX
        )
      ) &&
      Number.isFinite(
        Number(
          campoDoBloco.blocoOffsetY
        )
      )
    );

  const deslocamentoBlocoXMm =
    (Number.isFinite(blocoOffsetXPx) ? blocoOffsetXPx : 0) *
    25.4 /
    96;

  const deslocamentoBlocoYMm =
    (Number.isFinite(blocoOffsetYPx) ? blocoOffsetYPx : 0) *
    25.4 /
    96;

  const blocoPapelXPx =
    Number(
      campoDoBloco.blocoPapelX
    );

  const blocoPapelYPx =
    Number(
      campoDoBloco.blocoPapelY
    );

  const possuiCoordenadaPapel =
    Number.isFinite(
      blocoPapelXPx
    ) &&
    Number.isFinite(
      blocoPapelYPx
    );

  const blocoPapelXMm =
    blocoPapelXPx *
    25.4 /
    96;

  const blocoPapelYMm =
    blocoPapelYPx *
    25.4 /
    96;

  /*
   * Compatibilidade com a coordenada da versão anterior.
   */
  const blocoPaginaXPx =
    Number(
      campoDoBloco.blocoPaginaX
    );

  const blocoPaginaYPx =
    Number(
      campoDoBloco.blocoPaginaY
    );

  const possuiPosicaoPaginaAntiga =
    Number.isFinite(
      blocoPaginaXPx
    ) &&
    Number.isFinite(
      blocoPaginaYPx
    );

  const blocoPaginaXMm =
    blocoPaginaXPx *
    25.4 /
    96;

  const blocoPaginaYMm =
    blocoPaginaYPx *
    25.4 /
    96;

  const topoConteudoMm =
    formatoImpressao ===
      "DUAS_VIAS_A4"
      ? 17
      : ALTURA_CABECALHO_MM;

  /*
   * NOVA REGRA:
   *
   * blocoPapelY já é relativo ao topo da área branca de
   * conteúdo no editor. No PDF, .phanyx-conteudo nasce
   * exatamente no topo da área imprimível. Portanto Y é
   * aplicado DIRETAMENTE, sem subtrair 42 mm.
   *
   * No eixo X o editor mede a partir da borda esquerda da
   * folha, enquanto o PDF já começa depois da margem lateral
   * de 18 mm; por isso apenas X desconta a margem lateral.
   */
  const estiloPosicaoBloco =
    possuiOffsetAncorado
      ? [
        "position:absolute",
        "z-index:4",
        `left:${deslocamentoBlocoXMm}mm`,
        `top:${deslocamentoBlocoYMm}mm`,
        "margin:0",
      ].join(";")
      : possuiCoordenadaPapel
        ? [
          "position:absolute",
          "z-index:4",
          `left:${blocoPapelXMm - MARGEM_LATERAL_MM}mm`,
          `top:${blocoPapelYMm}mm`,
          "margin:0",
        ].join(";")
        : possuiPosicaoPaginaAntiga
          ? [
            "position:absolute",
            "z-index:4",
            `left:${blocoPaginaXMm - MARGEM_LATERAL_MM}mm`,
            `top:${blocoPaginaYMm - topoConteudoMm}mm`,
            "margin:0",
          ].join(";")
          : [
            "position:relative",
            `left:${deslocamentoBlocoXMm}mm`,
            `top:${deslocamentoBlocoYMm}mm`,
          ].join(";");

  const possuiPosicaoAbsoluta =
    !possuiOffsetAncorado &&
    (
      possuiCoordenadaPapel ||
      possuiPosicaoPaginaAntiga
    );

  const assinaturaSvg =
    assinaturaUrl
      ? `
        <image
          x="${Math.max(0, campoDoBloco.x)}"
          y="${Math.max(0, campoDoBloco.y)}"
          width="${Math.max(0.1, campoDoBloco.largura)}"
          height="${Math.max(0.1, campoDoBloco.altura)}"
          href="${escaparHtml(assinaturaUrl)}"
          preserveAspectRatio="xMidYMid meet"
        />
      `
      : (
        modoPrevia
          ? `
            <text
              x="240"
              y="60"
              text-anchor="middle"
              font-size="14"
              fill="#64748b"
            >Assinatura do diretor</text>
          `
          : ""
      );

  const nome =
    escaparHtml(
      instituicao.responsavelNome ||
      "Responsável legal"
    );

  const cargo =
    escaparHtml(
      instituicao.responsavelCargo ||
      "Representante legal"
    );

  const nomeInstituicao =
    escaparHtml(instituicao.nome);

  const cnpj = instituicao.cnpj
    ? escaparHtml(instituicao.cnpj)
    : "";

  return `
    <span
      class="phanyx-bloco-assinatura phanyx-bloco-assinatura-visual"
      data-phanyx-posicao-absoluta="${possuiPosicaoAbsoluta ? "true" : "false"}"
      style="
        ${estiloPosicaoBloco};
        display: inline-block;
        width: 78mm;
        height: 36mm;
        min-height: 36mm;
      "
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 480 221.538462"
        preserveAspectRatio="none"
        style="
          display:block;
          width:78mm;
          height:36mm;
          overflow:visible;
        "
      >
        ${assinaturaSvg}

        <line
          x1="40"
          y1="92"
          x2="440"
          y2="92"
          stroke="#111827"
          stroke-width="1"
          vector-effect="non-scaling-stroke"
        />

        <text
          x="240"
          y="98.461538"
          text-anchor="middle"
          dominant-baseline="hanging"
          font-family="Arial, Helvetica, sans-serif"
          font-size="19.102564"
          font-weight="700"
          fill="#111827"
        >${nome}</text>

        <text
          x="240"
          y="118.153846"
          text-anchor="middle"
          dominant-baseline="hanging"
          font-family="Arial, Helvetica, sans-serif"
          font-size="18.461538"
          font-weight="400"
          fill="#111827"
        >${cargo}</text>

        <text
          x="240"
          y="137.846154"
          text-anchor="middle"
          dominant-baseline="hanging"
          font-family="Arial, Helvetica, sans-serif"
          font-size="18.461538"
          font-weight="400"
          fill="#111827"
        >${nomeInstituicao}</text>

        ${cnpj
          ? `
            <text
              x="240"
              y="157.538462"
              text-anchor="middle"
              dominant-baseline="hanging"
              font-family="Arial, Helvetica, sans-serif"
              font-size="18.461538"
              font-weight="400"
              fill="#111827"
            >CNPJ: ${cnpj}</text>
          `
          : ""
        }
      </svg>
    </span>
  `;
}

function criarLogoInstituicaoDocumento({
  instituicao,
  modoPrevia,
}: {
  instituicao:
    DadosInstituicaoDocumento;

  modoPrevia: boolean;
}) {
  const logoUrl =
    String(
      instituicao.logoDataUri ||
      instituicao.logoUrl ||
      ""
    ).trim();

  if (!logoUrl) {
    if (!modoPrevia) {
      return "";
    }

    return `
      <span
        class="phanyx-logo-instituicao-placeholder"
      >
        Logo da instituição
      </span>
    `;
  }

  return `
    <span
      class="phanyx-logo-instituicao-inline"
    >
      <img
        src="${escaparHtml(
          logoUrl
        )}"
        alt="Logo da instituição"
      />
    </span>
  `;
}

export function aplicarLogoInstituicaoDocumento({
  conteudo,
  instituicao,
  modoPrevia = false,
}: {
  conteudo: string;

  instituicao:
    DadosInstituicaoDocumento;

  modoPrevia?: boolean;
}) {
  const logo =
    criarLogoInstituicaoDocumento({
      instituicao,
      modoPrevia,
    });

  return String(conteudo || "")
    .replaceAll(
      "__PHANYX_LOGO_INSTITUICAO__",
      logo
    )
    .replace(
      /{{\s*logoInstituicao\s*}}/gi,
      logo
    );
}

export function aplicarAssinaturasDocumento({
  conteudo,
  instituicao,
  modoPrevia = false,
  camposVisuais,
  formatoImpressao,
  ancorarBlocoAssinaturaAoFluxo = false,
}: {
  conteudo: string;

  instituicao:
  DadosInstituicaoDocumento;

  modoPrevia?: boolean;

  camposVisuais?:
  CampoVisualDocumento[] | null;

  formatoImpressao:
  FormatoImpressaoDocumento;

  ancorarBlocoAssinaturaAoFluxo?: boolean;
}) {
  const assinaturaUrl =
    String(
      instituicao
        .assinaturaDiretorUrl ||
      ""
    ).trim();

  const campoVisual =
    obterCampoVisualAssinatura(
      camposVisuais
    );

  const imagem =
    criarImagemAssinatura({
      assinaturaUrl,

      modoPrevia,

      campoVisual,
    });

  const bloco =
    criarBlocoAssinatura({
      assinaturaUrl,

      instituicao,

      modoPrevia,

      campoVisual,

      formatoImpressao,

      ancorarAoFluxo:
        ancorarBlocoAssinaturaAoFluxo,
    });

  const possuiCoordenadaPapel =
    campoVisual?.blocoPapelX != null &&
    campoVisual?.blocoPapelY != null &&
    Number.isFinite(
      Number(
        campoVisual.blocoPapelX
      )
    ) &&
    Number.isFinite(
      Number(
        campoVisual.blocoPapelY
      )
    );

  const possuiCoordenadaPaginaAntiga =
    campoVisual?.blocoPaginaX != null &&
    campoVisual?.blocoPaginaY != null &&
    Number.isFinite(
      Number(
        campoVisual.blocoPaginaX
      )
    ) &&
    Number.isFinite(
      Number(
        campoVisual.blocoPaginaY
      )
    );

  const possuiOffsetAncorado =
    Boolean(
      ancorarBlocoAssinaturaAoFluxo &&
      campoVisual?.blocoOffsetX != null &&
      campoVisual?.blocoOffsetY != null &&
      Number.isFinite(
        Number(
          campoVisual.blocoOffsetX
        )
      ) &&
      Number.isFinite(
        Number(
          campoVisual.blocoOffsetY
        )
      )
    );

  const blocoTemPosicaoAbsoluta =
    !possuiOffsetAncorado &&
    (
      possuiCoordenadaPapel ||
      possuiCoordenadaPaginaAntiga
    );

  let resultado =
    String(conteudo || "")
      .replaceAll(
        "__PHANYX_ASSINATURA_DIRETOR__",
        imagem
      )
      .replace(
        /{{\s*(?:assinaturaDiretor|directorSignature)\s*}}/gi,
        imagem
      );

  if (
    possuiOffsetAncorado
  ) {
    /*
     * Documento FINAL com dados reais:
     *
     * o bloco é absoluto em relação a uma âncora de altura zero,
     * posicionada exatamente onde está
     * {{blocoAssinaturaDiretor}}.
     *
     * Assim:
     * - campos vazios não deixam a assinatura presa mais abaixo;
     * - campos maiores empurram a assinatura junto com o conteúdo;
     * - o bloco não ocupa 36 mm no fluxo;
     * - a validação/QR não é empurrada para outra página.
     */
    const blocoAncorado =
      `<span class="phanyx-bloco-assinatura-ancora-fluxo">${bloco}</span>`;

    return resultado
      .replaceAll(
        "__PHANYX_BLOCO_ASSINATURA_DIRETOR__",
        blocoAncorado
      )
      .replace(
        /{{\s*(?:blocoAssinaturaDiretor|directorSignatureBlock)\s*}}/gi,
        blocoAncorado
      );
  }

  if (
    blocoTemPosicaoAbsoluta
  ) {
    /*
     * Quando o bloco possui coordenadas absolutas, ele NÃO pode
     * continuar ancorado dentro do <p> onde a tag estava.
     *
     * O Chromium pode fragmentar esse parágrafo durante a impressão
     * e deslocar o elemento absoluto para a posição do fluxo.
     *
     * Removemos a tag do fluxo e colocamos o bloco como filho direto
     * de .phanyx-conteudo. Assim left/top passam a usar somente a
     * origem da área imprimível, exatamente como no editor.
     */
    resultado =
      resultado
        .replaceAll(
          "__PHANYX_BLOCO_ASSINATURA_DIRETOR__",
          ""
        )
        .replace(
          /{{\s*(?:blocoAssinaturaDiretor|directorSignatureBlock)\s*}}/gi,
          ""
        );

    return `${bloco}${resultado}`;
  }

  /*
   * Templates antigos, que ainda usam apenas blocoOffsetX/Y,
   * continuam no comportamento legado relativo à posição da tag.
   */
  return resultado
    .replaceAll(
      "__PHANYX_BLOCO_ASSINATURA_DIRETOR__",
      bloco
    )
    .replace(
      /{{\s*(?:blocoAssinaturaDiretor|directorSignatureBlock)\s*}}/gi,
      bloco
    );
}

function montarValidacao({
  validacao,
  mostrarValidacao,
  compacta,
  rotulos,
}: {
  validacao?:
  DadosValidacaoDocumento | null;
  mostrarValidacao: boolean;
  compacta: boolean;
  rotulos: ReturnType<typeof textosTemplateDocumento>;
}) {
  if (
    !mostrarValidacao ||
    !validacao
  ) {
    return "";
  }

  return `
    <section
      class="phanyx-validacao ${compacta
      ? "phanyx-validacao-compacta"
      : ""
    }"
    >
      <div
        class="phanyx-validacao-texto"
      >
        <strong>
          ${rotulos.validacao}
        </strong>

        <span>
          ${rotulos.codigo}
          ${escaparHtml(
      validacao.codigo
    )}
        </span>

        <span>
          ${rotulos.emitido}
          ${escaparHtml(
      validacao.emitidoEm
    )}
        </span>

        <span>
          ${rotulos.gerado}
        </span>
      </div>

      ${validacao.qrCodeDataUri
      ? `
            <img
              class="phanyx-validacao-qr"
              src="${escaparHtml(
        validacao
          .qrCodeDataUri
      )}"
              alt="${rotulos.qr}"
            />
          `
      : ""
    }
    </section>
  `;
}

function montarCabecalhoInterno(
  instituicao:
    DadosInstituicaoDocumento,
  rotuloVia: string
) {
  const visual = visualPapelTimbrado(instituicao.estiloPapelTimbrado);
  return `
    <header
      class="phanyx-via-cabecalho"
      data-phanyx-letterhead="${visual.modelo}"
      style="background:${visual.fundo};color:${visual.cor};border-bottom:${visual.borda};${visual.detalhe}"
    >
      <div
        class="phanyx-via-identidade"
      >
        ${instituicao.logoUrl
      ? `
              <img
                class="phanyx-via-logo"
                src="${escaparHtml(
        instituicao.logoUrl
      )}"
                alt="Logo da instituição"
              />
            `
      : ""
    }

        <div
          class="phanyx-via-instituicao"
        >
          <strong>
            ${escaparHtml(
      instituicao.nome
    )}
          </strong>

          ${instituicao.cnpj
      ? `
                <span>
                  CNPJ:
                  ${escaparHtml(
        instituicao.cnpj
      )}
                </span>
              `
      : ""
    }
        </div>
      </div>

      <span
        class="phanyx-via-rotulo"
      >
        ${escaparHtml(rotuloVia)}
      </span>
    </header>
  `;
}

function montarPapelTimbrado(instituicao: DadosInstituicaoDocumento, classe: string) {
  const modelo = normalizarModeloPapelTimbrado(instituicao.estiloPapelTimbrado);
  const visual = visualPapelTimbrado(modelo);
  if (visual.academico && instituicao.logoDataUri) {
    return `<img class="${classe}" src="${escaparHtml(instituicao.logoDataUri)}" alt="" style="inset:0;margin:auto;width:95mm;height:95mm;object-fit:contain;opacity:0.05" />`;
  }
  if (!instituicao.usarPapelTimbrado || !instituicao.papelTimbradoUrl) return "";
  if (modelo !== "PAPEL_PROPRIO" && !visual.personalizadoClassico && !visual.personalizadoModerno && !visual.marca) return "";
  const estiloImagem = visual.personalizadoClassico ? "object-fit:contain;filter:grayscale(1);" : visual.personalizadoModerno || visual.marca ? "inset:0;margin:auto;width:75%;height:75%;object-fit:contain;opacity:0.15;" : "";
  return `<img class="${classe}" src="${escaparHtml(instituicao.papelTimbradoUrl)}" alt="" style="${estiloImagem}" />`;
}

function montarViaCompacta({
  conteudo,
  instituicao,
  validacao,
  mostrarValidacao,
  rotuloVia,
  rotulos,
}: {
  conteudo: string;
  instituicao:
  DadosInstituicaoDocumento;
  validacao?:
  DadosValidacaoDocumento | null;
  mostrarValidacao: boolean;
  rotuloVia: string;
  rotulos: ReturnType<typeof textosTemplateDocumento>;
}) {
  return `
    <section
      class="phanyx-via"
    >
      ${montarPapelTimbrado(
    instituicao,
    "phanyx-papel-via"
  )}

      ${montarCabecalhoInterno(
    instituicao,
    rotuloVia
  )}

      <div
        class="phanyx-via-conteudo-area"
      >
        <article
          class="phanyx-conteudo phanyx-conteudo-compacto"
        >
          ${conteudo}
        </article>
      </div>

      ${montarValidacao({
    validacao,
    mostrarValidacao,
    compacta: true,
    rotulos,
  })}
    </section>
  `;
}

function montarHeaderTemplate(instituicao: DadosInstituicaoDocumento) {
  const visual = visualPapelTimbrado(instituicao.estiloPapelTimbrado);
  if (instituicao.usarPapelTimbrado && visual.modelo === "PAPEL_PROPRIO") return "<div></div>";
  const logo = instituicao.logoDataUri ? `<img src="${escaparHtml(instituicao.logoDataUri)}" style="width:${visual.classico ? "26.8mm" : "22mm"};height:${visual.classico ? "17mm" : "22mm"};object-fit:contain;flex-shrink:0" />` : "";
  // Fixed content margins remain unchanged to preserve the editor's page layout.
  return `<style>#header{padding:0!important}</style>
    <div data-phanyx-letterhead="${visual.modelo}" style="width:100%;height:34mm;box-sizing:border-box;display:flex;align-items:center;${visual.academico ? "justify-content:center;text-align:center;flex-direction:column;gap:1mm;" : "gap:6mm;"}margin:0;padding:${visual.academico ? "2mm 18mm" : "4mm 12.7mm"};background:${visual.fundo};color:${visual.cor};border-bottom:${visual.borda};${visual.detalhe}font-family:Arial,Helvetica,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
      ${visual.academico ? logo.replace("width:22mm;height:22mm", "width:13mm;height:13mm") : logo}
      <div style="min-width:0;overflow-wrap:anywhere">
        <div style="font-size:15pt;font-weight:700;line-height:1.15">${escaparHtml(instituicao.nome)}</div>
        ${instituicao.cnpj ? `<div style="font-size:8pt;line-height:1.15;margin-top:1mm">CNPJ: ${escaparHtml(instituicao.cnpj)}</div>` : ""}
      </div>
    </div>`;
}

function montarFooterTemplate(instituicao: DadosInstituicaoDocumento, rotulos: ReturnType<typeof textosTemplateDocumento>) {
  const visual = visualPapelTimbrado(instituicao.estiloPapelTimbrado);
  if (instituicao.usarPapelTimbrado && visual.modelo === "PAPEL_PROPRIO") return "<div></div>";
  const identidade = [instituicao.nome, instituicao.cnpj ? "CNPJ: " + instituicao.cnpj : ""].filter(Boolean).join(" \u2022 ");
  const contato = [instituicao.telefone, instituicao.email].filter(Boolean).join(" \u2022 ");
  const local = [instituicao.cidade, instituicao.estado].filter(Boolean).join(" - ");
  return `<style>#footer{padding:0!important}</style>
    <div data-phanyx-letterhead="${visual.modelo}" style="width:100%;height:17mm;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:4mm;padding:2mm 18mm;background:${visual.fundo};color:${visual.escuro ? "#ffffff" : "#475569"};border-top:${visual.borda};${visual.detalhe}font-family:Arial,Helvetica,sans-serif;font-size:7pt;line-height:1.2;-webkit-print-color-adjust:exact;print-color-adjust:exact;">
      <div style="min-width:0;overflow-wrap:anywhere;${visual.academico ? "text-align:center;flex:1;" : ""}">
        <div>${escaparHtml(identidade)}</div>${contato ? `<div>${escaparHtml(contato)}</div>` : ""}${local ? `<div>${escaparHtml(local)}</div>` : ""}
      </div>
      <span style="white-space:nowrap">${rotulos.pagina} <span class="pageNumber"></span> ${rotulos.de} <span class="totalPages"></span></span>
    </div>`;
}

function montarFooterPaginacaoSimples(rotulos: ReturnType<typeof textosTemplateDocumento>) {
  return `
    <div
      style="
        width: 100%;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 0 18mm 1.5mm;
        color: #64748b;
        font-family:
          Arial,
          Helvetica,
          sans-serif;
        font-size: 6.5pt;
        line-height: 1;
      "
    >
      <span>
        ${rotulos.pagina}
        <span class="pageNumber"></span>
        ${rotulos.de}
        <span class="totalPages"></span>
      </span>
    </div>
  `;
}

function cssCompartilhado(
  formatoImpressao:
    FormatoImpressaoDocumento
) {
  const duasVias =
    formatoImpressao ===
    "DUAS_VIAS_A4";

  return `
    
    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: ${FONTE_PADRAO_TEMPLATE};
      font-size: 11pt;
      line-height: normal;
      -webkit-print-color-adjust:
        exact;
      print-color-adjust:
        exact;
    }

    body {
  width: ${duasVias
      ? "210mm"
      : "auto"
    };
}

    .phanyx-papel-a4 {
      position: fixed;
      inset: 0;
      z-index: 0;
      width: 210mm;
      height: 297mm;
      object-fit: cover;
      pointer-events: none;
    }

    .phanyx-conteudo {
      position: relative;
      z-index: 1;
      width: 100%;
      overflow-wrap: anywhere;
    }

    ${cssTitulosTemplate(".phanyx-conteudo")}

.phanyx-conteudo div,
.phanyx-conteudo p {
  margin-top: 0;
  margin-bottom: 0;
}

.phanyx-conteudo p {
  min-height: 1lh;

  /*
   * Preserva os espaços digitados no
   * início do parágrafo no editor.
   */
  white-space: pre-wrap;
}

.phanyx-conteudo
  [data-phanyx-linha-vazia="true"] {
  display: block;
  width: 100%;
  height: 1lh;
  min-height: 1lh;
  margin: 0;
  padding: 0;
  overflow: hidden;
  white-space: nowrap;
}

.phanyx-conteudo p:empty {
  min-height: 1.2em;
  line-height: 1.2em;
}

    .phanyx-conteudo img {
      max-width: 100%;
      height: auto;
    }

    .phanyx-conteudo table {
      width: 100%;
      border-collapse: collapse;
    }

    .phanyx-conteudo th,
    .phanyx-conteudo td {
      padding: 1.5mm;
      vertical-align: top;
    }

    /*
     * Tabelas manuais criadas pelo editor PHANYX
     * preservam a geometria salva no template.
     */
    .phanyx-conteudo
      table:has(> tbody > tr.phanyx-doc-table-row):not([data-phanyx-table-layout="v2"]) {
      width: min-content !important;
      max-width: 100% !important;
      table-layout: auto;
    }

    /* O HTML v2 ja contem as medidas efetivas exportadas do TableView.
       Nao comprimir uma coluna que foi explicitamente redimensionada. */
    .phanyx-conteudo table[data-phanyx-table-layout="v2"] {
      width: auto;
      table-layout: auto;
    }

    /*
     * Tabelas manuais em posicao livre usam
     * as coordenadas persistidas pelo editor.
     */
    .phanyx-conteudo {
      position: relative;
    }

    .phanyx-conteudo
      table[data-phanyx-table-mode="free"] {
      position: absolute !important;

      /*
       * O X salvo pelo editor e relativo a folha A4.
       * No PDF, .phanyx-conteudo ja comeca depois
       * da margem lateral de 18 mm.
       */
      /*
       * O editor posiciona o wrapper da tabela
       * na coordenada salva e mant?m 2 px de
       * padding superior antes do TABLE.
       *
       * No PDF n?o existe esse wrapper visual,
       * portanto reproduzimos os mesmos 2 px.
       */
      transform:
        translate(
          -18mm,
          2px
        ) !important;

      margin: 0 !important;
      table-layout: auto;
    }

    .phanyx-conteudo table[data-phanyx-table-mode="free"]:not([data-phanyx-table-layout="v2"]) {
      width: min-content !important;
      max-width: 100% !important;
    }

    .phanyx-conteudo ul,
    .phanyx-conteudo ol {
      margin-top: 0;
      margin-bottom: 0;
      padding-left: 1.5em;
    }

    /*
     * .phanyx-page-break é uma GUIA VISUAL criada automaticamente
     * pelo EditorTemplatePHANYX para representar a troca de folha.
     *
     * Ela nunca deve provocar uma segunda paginação no Chromium.
     *
     * Também neutralizamos aqui quebras antigas já persistidas em
     * templates/documentos, de modo que PDFs existentes sejam
     * corrigidos imediatamente sem precisar gerar outro documento.
     */
    .phanyx-conteudo
      .phanyx-page-break {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
      min-height: 0 !important;
      margin: 0 !important;
      padding: 0 !important;
      border: 0 !important;
      overflow: hidden !important;
      font-size: 0 !important;
      line-height: 0 !important;
      break-before: auto !important;
      break-after: auto !important;
      page-break-before: auto !important;
      page-break-after: auto !important;
    }

    .phanyx-conteudo
      .phanyx-page-break
      > * {
      display: none !important;
    }
    .phanyx-inicio-anexo {
      break-before: page;
      page-break-before: always;
    }
    .phanyx-conteudo-compacto .phanyx-inicio-anexo {
      break-before: auto;
      page-break-before: auto;
    }
    .phanyx-logo-instituicao-inline {
      display: inline-block;
      max-width: 36mm;
      max-height: 24mm;
      margin: 0;
      padding: 0;
      vertical-align: middle;
      line-height: 0;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .phanyx-logo-instituicao-inline img {
      display: block;
      width: auto;
      height: auto;
      max-width: 36mm;
      max-height: 24mm;
      object-fit: contain;
    }

    .phanyx-logo-instituicao-placeholder {
      display: inline-flex;
      width: 36mm;
      height: 20mm;
      align-items: center;
      justify-content: center;
      border: 0.3mm dashed #94a3b8;
      color: #64748b;
      font-size: 7.5pt;
      line-height: 1.2;
      text-align: center;
      vertical-align: middle;
    }

    .phanyx-assinatura-imagem {
  display: inline-block;
  width: 58mm;
  min-height: 16mm;
  margin: 3mm 0 0;
  vertical-align: top;
  break-inside: avoid;
  page-break-inside: avoid;
}

    .phanyx-assinatura-imagem img {
  display: block;
  width: 48mm;
  height: 16mm;
  object-fit: contain;
  object-position: left center;
  filter:
  grayscale(1)
  contrast(2)
  brightness(0.75)
  saturate(0);
}

    .phanyx-assinatura-placeholder {
      display: flex;
      width: 48mm;
      height: 16mm;
      margin: 3mm auto 0;
      align-items: center;
      justify-content: center;
      border: 0.3mm dashed #64748b;
      color: #64748b;
      font-size: 8pt;
      text-align: center;
    }

    .phanyx-bloco-assinatura {
      display: inline-flex;
      width: 78mm;
      min-height: 36mm;
      margin: 5mm 0 0;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      text-align: center;
      vertical-align: top;
      font-size: 9pt;
      line-height: 1.25;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .phanyx-assinatura-imagem-bloco {
      display: flex;
      width: 48mm;
      height: 16mm;
      min-height: 16mm;
      margin: 0;
      padding: 0;
      align-items: center;
      justify-content: flex-start;
      overflow: hidden;
      background: #ffffff;
      vertical-align: top;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .phanyx-assinatura-imagem-bloco img {
      display: block;
      width: 48mm;
      height: 16mm;
      max-width: none;
      object-fit: contain;
      object-position: left center;
      filter:
        grayscale(1)
        contrast(2)
        brightness(0.75)
        saturate(0);
    }

    .phanyx-assinatura-placeholder-bloco {
      border: 0.3mm dashed #64748b;
      color: #64748b;
      font-size: 8pt;
      line-height: 1.2;
      text-align: center;
      justify-content: center;
    }

    .phanyx-linha-assinatura {
      display: block;
      width: 72mm;
      margin-top: -1mm;
      margin-bottom: 1.5mm;
      border-top: 0.3mm solid #111827;
    }

    .phanyx-bloco-assinatura strong,
    .phanyx-bloco-assinatura span {
      display: block;
    }

    .phanyx-identificacao-assinatura {
      display: flex;
      flex-direction: column;
      align-items: center;
    }

    /*
     * WYSIWYG: em DUAS_VIAS_A4 o editor já representa uma via
     * real de 210 x 148,5mm. Portanto o bloco institucional NÃO
     * pode ser reduzido novamente no PDF.
     */
    .phanyx-conteudo-compacto
      .phanyx-bloco-assinatura {
      width: 78mm;
      min-height: 36mm;
      margin-top: 5mm;
      font-size: 9pt;
      line-height: 1.25;
    }

    .phanyx-conteudo-compacto
      .phanyx-assinatura-imagem-bloco {
      width: 48mm;
      height: 16mm;
      min-height: 16mm;
      margin: 0;
    }

    .phanyx-conteudo-compacto
      .phanyx-assinatura-imagem-bloco img {
      width: 48mm;
      height: 16mm;
    }

    .phanyx-conteudo-compacto
      .phanyx-linha-assinatura {
      width: 72mm;
      margin-top: -1mm;
      margin-bottom: 1.5mm;
    }

.phanyx-bloco-assinatura-ancora-fluxo {
  position: relative;
  display: inline-block;
  width: 0;
  height: 0;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: visible;
  vertical-align: top;
  font-size: 0;
  line-height: 0;
}

/* =========================================================
   BLOCO VISUAL DA ASSINATURA
   ========================================================= */

.phanyx-bloco-assinatura-visual {
  position: relative;
  display: inline-block;

  /*
   * O bloco completo continua com espaço
   * suficiente para assinatura +
   * identificação institucional.
   */
  width: 78mm;
  height: 36mm;
  min-height: 36mm;

  margin-top: 5mm;

  overflow: visible;
  text-align: center;
  vertical-align: top;
  font-size: 9pt;
  line-height: 1.25;
  break-inside: avoid;
  page-break-inside: avoid;
}


/*
 * Esta é a representação EXATA da área
 * 480px × 150px existente no editor.
 *
 * 78 / 3.2 = 24.375mm
 */
.phanyx-bloco-assinatura-visual
  .phanyx-area-assinatura-visual {
  position: absolute;

  top: 0;
  left: 0;

  width: 78mm;
  height: 24.375mm;
}


/*
 * A caixa da imagem recebe left/top/width/height
 * inline, calculados dos valores salvos
 * no editor.
 */
.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-imagem-posicionada {
  position: absolute;

  z-index: 2;

  display: block;

  min-height: 0;

  margin: 0;

  overflow: hidden;
}

.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-imagem-posicionada
  img {
  display: block;

  width: 100%;
  height: 100%;
  max-width: none;

  object-fit: contain;
  object-position: center;
}


/*
 * Linha do editor:
 *
 * 92px / 150px = 61.3333%
 *
 * Agora esse percentual é calculado
 * sobre a ÁREA VISUAL correta,
 * e não sobre o bloco inteiro.
 */
.phanyx-bloco-assinatura-visual
  .phanyx-linha-assinatura {
  position: absolute;

  top: 61.333333%;

  left: 8.333333%;
  right: auto;

  width: 83.333333%;

  margin: 0;

  border-top:
    0.3mm solid #111827;
}


/*
 * No editor a identificação começa
 * aproximadamente em 100px.
 *
 * 100 / 150 × 24.375mm = 16.25mm
 */
.phanyx-bloco-assinatura-visual
  .phanyx-identificacao-assinatura {
  position: absolute;
  z-index: 3;
  top: 0;
  left: 0;
  width: 78mm;
  height: 31mm;
  display: block !important;
  margin: 0;
  padding: 0;
  color: #111827;
  text-align: center;
  overflow: visible;
  pointer-events: none;
}

/*
 * As quatro linhas são posicionadas individualmente.
 * Assim o Chromium não pode transformar a identificação em
 * um flex alto que invade a área de validação.
 */
.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-texto {
  position: absolute;
  z-index: 3;
  left: 3mm;
  width: 72mm;
  height: 3.2mm;
  margin: 0 !important;
  padding: 0 !important;
  white-space: nowrap;
  overflow: visible;
  color: #111827;
  font-size: 8.5pt;
  font-weight: 400;
  line-height: 3.2mm;
  text-align: center;
}

.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-nome {
  top: 16.0mm;
  font-size: 8.8pt;
  font-weight: 700;
}

.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-cargo {
  top: 19.2mm;
}

.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-instituicao {
  top: 22.4mm;
}

.phanyx-bloco-assinatura-visual
  .phanyx-assinatura-cnpj {
  top: 25.6mm;
}

/*
 * Ajuste específico do bloco visual
 * para documentos com duas vias.
 */
.phanyx-conteudo-compacto
  .phanyx-bloco-assinatura-visual {
  /*
   * DUAS_VIAS_A4: a área de conteúdo termina antes da faixa de
   * validação. No Chromium, o fluxo do HTML chega ao bloco cerca de
   * 14 mm mais abaixo do que no editor TipTap. Como a validação é uma
   * linha fixa da grade, deslocamos o bloco visualmente para cima sem
   * alterar sua altura reservada no fluxo.
   *
   * Isso faz o bloco terminar completamente antes da validação e deixa
   * preview PDF e PDF final na mesma faixa vertical observada no editor.
   */
  width: 78mm;
  height: 36mm;
  min-height: 36mm;

  margin-top: 0;
  margin-bottom: 0;

  top: -14mm;

  font-size: 9pt;
  line-height: 1.25;
}

/*
 * A posição salva no editor é definitiva também em documentos
 * de duas vias. Nenhum deslocamento extra é aplicado à imagem.
 */
.phanyx-conteudo-compacto
  .phanyx-bloco-assinatura-visual
  .phanyx-assinatura-imagem-posicionada {
  transform: none;
}


/*
 * A área 480 × 150 do editor,
 * reduzida proporcionalmente
 * para o bloco compacto de 64mm.
 */
.phanyx-conteudo-compacto
  .phanyx-bloco-assinatura-visual
  .phanyx-area-assinatura-visual {
  width: 78mm;
  height: 24.375mm;
}


/*
 * Identificação abaixo da linha
 * no bloco compacto.
 */
.phanyx-conteudo-compacto
  .phanyx-bloco-assinatura-visual
  .phanyx-identificacao-assinatura {
  top: 0;
  left: 0;
  width: 78mm;
  height: 31mm;
  display: block !important;
}

/*
 * Identificação abaixo da mesma linha.
 */

    .phanyx-validacao {
      display: flex;
      width: 100%;
      margin-top: 7mm;
      padding: 3mm;
      align-items: center;
      justify-content:
        space-between;
      gap: 4mm;
      border:
        0.3mm solid #cbd5e1;
      border-radius: 2mm;
      background: #f8fafc;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .phanyx-validacao-ancora {
      display: block;
      width: 100%;
      height: 0;
      margin: 0;
      padding: 0;
      border: 0;
    }

    .phanyx-validacao-texto {
      display: flex;
      min-width: 0;
      flex-direction: column;
      gap: 1mm;
      color: #475569;
      font-size: 7pt;
    }

    .phanyx-validacao-texto
      strong {
      color: #1e3a5f;
      font-size: 7.5pt;
    }

    .phanyx-validacao-qr {
      width: 19mm;
      height: 19mm;
      flex-shrink: 0;
    }

    .phanyx-folha-duas {
      position: relative;
      width: 210mm;
      height: 297mm;
      overflow: hidden;
      background: #ffffff;
    }

    .phanyx-via {
  position: relative;
  display: grid;
  width: 210mm;
  height: 148.5mm;
  padding: 0;
  grid-template-rows:
    17mm
    111.5mm
    20mm;
  gap: 0;
  overflow: hidden;
  background: #ffffff;
}

    .phanyx-papel-via {
      position: absolute;
      inset: 0;
      z-index: 0;
      width: 210mm;
      height: 148.5mm;
      object-fit: cover;
      opacity: 1;
      pointer-events: none;
    }

    .phanyx-via-cabecalho,
    .phanyx-via-conteudo-area,
    .phanyx-via
      .phanyx-validacao {
      position: relative;
      z-index: 1;
    }

    .phanyx-via-cabecalho {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4mm;
  min-width: 0;
  height: 17mm;
  padding: 0 18mm;
  border-bottom: 0.3mm solid #cbd5e1;
}
    .phanyx-via-cabecalho[data-phanyx-letterhead="PHANYX_CLASSICO"] .phanyx-via-instituicao span,
    .phanyx-via-cabecalho[data-phanyx-letterhead="PHANYX_MODERNO"] .phanyx-via-instituicao span,
    .phanyx-via-cabecalho[data-phanyx-letterhead="PHANYX_CLASSICO"] .phanyx-via-rotulo,
    .phanyx-via-cabecalho[data-phanyx-letterhead="PHANYX_MODERNO"] .phanyx-via-rotulo { color: #ffffff; }
    .phanyx-via-identidade {
      display: flex;
      min-width: 0;
      align-items: center;
      gap: 3mm;
    }

    .phanyx-via-logo {
      width: 11mm;
      height: 11mm;
      flex-shrink: 0;
      object-fit: contain;
    }

    .phanyx-via-instituicao {
      display: flex;
      min-width: 0;
      flex-direction: column;
    }

    .phanyx-via-instituicao
      strong {
      font-size: 8.5pt;
      line-height: 1.1;
    }

    .phanyx-via-instituicao
      span {
      margin-top: 0.8mm;
      color: #475569;
      font-size: 6.5pt;
    }

    .phanyx-via-rotulo {
      flex-shrink: 0;
      color: #1e3a5f;
      font-size: 6.5pt;
      font-weight: 800;
      letter-spacing: 0.04em;
    }

    .phanyx-via-conteudo-area {
  box-sizing: border-box;
  width: 100%;
  height: 111.5mm;
  min-height: 0;
  padding: 0 18mm;
  overflow: hidden;
}

    .phanyx-conteudo-compacto {
  width: 100%;
  zoom: 1;
  transform: none;
}

    .phanyx-conteudo-compacto
      .phanyx-page-break {
      display: none !important;
      break-before: auto !important;
      page-break-before: auto !important;
    }

    .phanyx-validacao-compacta {
  box-sizing: border-box;
  width: calc(100% - 36mm);
  height: 18mm;
  margin: 1mm 18mm;
  padding: 2mm;
  align-self: center;
}

    .phanyx-validacao-compacta
      .phanyx-validacao-texto {
      gap: 0.5mm;
      font-size: 5.5pt;
    }

    .phanyx-validacao-compacta
      .phanyx-validacao-texto
      strong {
      font-size: 6pt;
    }

    .phanyx-validacao-compacta
      .phanyx-validacao-qr {
      width: 13mm;
      height: 13mm;
    }

    .phanyx-linha-corte {
      position: absolute;
      z-index: 20;
      top: 148.5mm;
      left: 5mm;
      right: 5mm;
      height: 0;
      border-top:
        0.3mm dashed #64748b;
      text-align: center;
    }

    .phanyx-linha-corte span {
      position: relative;
      top: -2.3mm;
      padding:
        0
        2mm;
      background: #ffffff;
      color: #64748b;
      font-size: 5.5pt;
      letter-spacing: 0.08em;
    }

    .phanyx-tesoura-corte {
      position: absolute;
      left: 0;
      top: -3.2mm;
      box-sizing: content-box;
      width: 5mm;
      height: 5mm;
      padding-right: 1mm;
      background: #ffffff;
      color: #64748b;
    }
  `;
}


function montarScriptValidacaoFinalPaginaPHANYX(
  alturaUtilPaginaMm: number
) {
  return `
    <script>
      (() => {
        const alturaPaginaPx =
          __ALTURA_UTIL_MM__ *
          (96 / 25.4);

        /*
         * Mant?m uma pequena margem t?cnica antes
         * do limite inferior da ?rea imprim?vel.
         *
         * Sem essa folga, o Chromium pode entender
         * que a valida??o ultrapassou a p?gina por
         * uma fra??o de pixel e empurr?-la inteira
         * para uma folha adicional.
         */
        const gapInferiorPx =
          6 *
          (96 / 25.4);

        const gapTabelaPx =
          2 *
          (96 / 25.4);

        function ajustarValidacaoPHANYX() {
          const conteudo =
            document.querySelector(
              "main.phanyx-conteudo"
            );

          if (!conteudo) {
            return;
          }

          const validacao =
            conteudo.querySelector(
              ":scope > .phanyx-validacao:not(.phanyx-validacao-compacta)"
            );

          const ancora =
            conteudo.querySelector(
              ":scope > .phanyx-validacao-ancora"
            );

          if (
            !validacao ||
            !ancora
          ) {
            return;
          }

          /*
           * Zera primeiro para que uma segunda
           * medi??o nunca acumule o ajuste anterior.
           */
          ancora.style.height =
            "0px";

          const conteudoRect =
            conteudo
              .getBoundingClientRect();

          const validacaoRect =
            validacao
              .getBoundingClientRect();

          const estiloValidacao =
            window.getComputedStyle(
              validacao
            );

          const margemSuperior =
            Number.parseFloat(
              estiloValidacao
                .marginTop
            ) || 0;

          const alturaValidacao =
            validacaoRect.height;

          /*
           * A fonte de verdade para o fim do conteúdo é a ÂNCORA,
           * e não o topo atual da validação.
           *
           * Quando o Chromium empurra a validação inteira para a
           * página seguinte por causa de break-inside: avoid,
           * validacaoRect.top já nasce na página 2. Usar esse valor
           * fazia o cálculo concluir incorretamente que o conteúdo
           * também terminava na página 2, mantendo uma folha quase
           * vazia.
           *
           * A âncora fica imediatamente após o conteúdo normal e
           * antes da validação, portanto representa o ponto real
           * onde o fluxo terminou.
           */
          const ancoraRect =
            ancora
              .getBoundingClientRect();

          const fimFluxoTela =
            Math.max(
              0,
              ancoraRect.top -
                conteudoRect.top
            );

          /*
           * Converte quebras manuais do editor
           * para o espa?o f?sico real das p?ginas.
           */
          let fimFluxoEfetivo =
            0;

          let inicioSegmentoTela =
            0;

          const quebras =
            Array.from(
              conteudo.querySelectorAll(
                ":scope > .phanyx-page-break"
              )
            );

          for (
            const quebra of quebras
          ) {
            const estiloQuebra =
              window.getComputedStyle(
                quebra
              );

            if (
              estiloQuebra.display ===
              "none"
            ) {
              continue;
            }

            const quebraRect =
              quebra
                .getBoundingClientRect();

            const yTela =
              Math.max(
                inicioSegmentoTela,
                quebraRect.top -
                  conteudoRect.top
              );

            const alturaSegmento =
              Math.max(
                0,
                yTela -
                  inicioSegmentoTela
              );

            fimFluxoEfetivo +=
              alturaSegmento;

            /*
             * A quebra for?a o conte?do seguinte
             * a come?ar na pr?xima p?gina f?sica.
             */
            fimFluxoEfetivo =
              Math.ceil(
                fimFluxoEfetivo /
                  alturaPaginaPx
              ) *
              alturaPaginaPx;

            inicioSegmentoTela =
              yTela;
          }

          fimFluxoEfetivo +=
            Math.max(
              0,
              fimFluxoTela -
                inicioSegmentoTela
            );

          /*
           * Uma tabela absoluta n?o ocupa espa?o
           * no fluxo. Mesmo assim ela deve ser
           * respeitada para a valida??o n?o ficar
           * sobreposta a ela.
           */
          let ocupadoAte =
            fimFluxoEfetivo;

          const tabelasLivres =
            conteudo.querySelectorAll(
              'table[data-phanyx-table-mode="free"]'
            );

          for (
            const tabela of tabelasLivres
          ) {
            const tabelaRect =
              tabela
                .getBoundingClientRect();

            const fundoTabela =
              tabelaRect.bottom -
              conteudoRect.top;

            ocupadoAte =
              Math.max(
                ocupadoAte,
                fundoTabela +
                  gapTabelaPx
              );
          }

          const minimoTopoValidacao =
            Math.max(
              fimFluxoEfetivo +
                margemSuperior,
              ocupadoAte
            );

          /*
           * Descobre em qual p?gina cabe:
           * conte?do + valida??o + pequena folga.
           */
          const alturaNecessaria =
            minimoTopoValidacao +
            alturaValidacao +
            gapInferiorPx;

          const paginaFinal =
            Math.max(
              1,
              Math.ceil(
                alturaNecessaria /
                  alturaPaginaPx
              )
            );

          /*
           * Topo ideal para fazer a borda inferior
           * da valida??o terminar no final da
           * ?rea ?til da ?ltima folha.
           */
          const topoFinal =
            paginaFinal *
              alturaPaginaPx -
            gapInferiorPx -
            alturaValidacao;

          const topoAtualSemAncora =
            fimFluxoEfetivo +
            margemSuperior;

          const espaco =
            Math.max(
              0,
              topoFinal -
                topoAtualSemAncora
            );

          ancora.style.height =
            Math.round(
              espaco
            ) + "px";
        }

        /*
         * Executa imediatamente e repete depois
         * que fontes/imagens terminarem de ajustar
         * as dimens?es do documento.
         */
        ajustarValidacaoPHANYX();

        requestAnimationFrame(
          () =>
            requestAnimationFrame(
              ajustarValidacaoPHANYX
            )
        );

        if (
          document.fonts &&
          document.fonts.ready
        ) {
          document.fonts.ready
            .then(
              () =>
                requestAnimationFrame(
                  ajustarValidacaoPHANYX
                )
            )
            .catch(
              () => null
            );
        }

        window.addEventListener(
          "load",
          () =>
            requestAnimationFrame(
              ajustarValidacaoPHANYX
            ),
          {
            once: true,
          }
        );
      })();
    </script>
  `.replace(
    "__ALTURA_UTIL_MM__",
    String(
      alturaUtilPaginaMm
    )
  );
}

export function montarRenderizacaoDocumento(
  opcoes:
    OpcoesRenderizacaoDocumento
): ResultadoRenderizacaoDocumento {
  const locale = idiomaTemplateDocumento(opcoes.locale);
  const rotulos = textosTemplateDocumento(locale);
  const formatoImpressao =
    opcoes.formatoImpressao ===
      "DUAS_VIAS_A4"
      ? "DUAS_VIAS_A4"
      : "A4_INTEIRA";

  const modoPrevia =
    Boolean(opcoes.modoPrevia);

  const mostrarValidacao =
    opcoes.mostrarValidacao !==
    false;

  const layoutConteudoIntegral =
    Boolean(
      opcoes.layoutConteudoIntegral
    ) &&
    formatoImpressao ===
      "A4_INTEIRA";

  let conteudo =
    sanitizarHtmlDocumento(
      opcoes.conteudo
    );

  conteudo =
    normalizarParagrafosVazios(
      conteudo
    );

  conteudo =
    normalizarLinhasDigitadas(
      conteudo
    );

  /*
   * Resolve a logo inline com o mesmo mecanismo usado
   * pela assinatura. Antes desta correção o marcador
   * __PHANYX_LOGO_INSTITUICAO__ podia permanecer no HTML
   * da prévia/documento.
   */
  conteudo =
    aplicarLogoInstituicaoDocumento({
      conteudo,

      instituicao:
        opcoes.instituicao,

      modoPrevia,
    });

  conteudo =
    aplicarAssinaturasDocumento({
      conteudo,

      instituicao:
        opcoes.instituicao,

      modoPrevia,

      camposVisuais:
        opcoes.camposVisuais,

      formatoImpressao,

      ancorarBlocoAssinaturaAoFluxo:
        Boolean(
          opcoes
            .ancorarBlocoAssinaturaAoFluxo
        ),
    });

  conteudo = renderizarPreviaCamposDocumento(conteudo, opcoes.rotulosCampos ?? {
    assinaturas: "Assinaturas",
    titular: "Aluno ou titular",
    diretor: "Diretor",
    secretaria: "Secretaria",
    testemunhas: "Testemunhas",
  });

  const possuiQuebrasDePagina =
    /data-phanyx-page-break\s*=\s*["']true["']/i.test(
      conteudo
    ) ||
    /class\s*=\s*["'][^"']*phanyx-page-break/i.test(
      conteudo
    );

  const headerTemplate =
    layoutConteudoIntegral
      ? "<div></div>"
      : montarHeaderTemplate(
          opcoes.instituicao
        );

  const footerTemplate =
    layoutConteudoIntegral
      ? montarFooterPaginacaoSimples(rotulos)
      : montarFooterTemplate(
          opcoes.instituicao, rotulos
        );

  const papelA4 =
    montarPapelTimbrado(
      opcoes.instituicao,
      "phanyx-papel-a4"
    );

  const corpo =
    formatoImpressao ===
      "DUAS_VIAS_A4"
      ? `
        <main
          class="phanyx-folha-duas"
          data-phanyx-duas-vias="true"
        >
          ${montarViaCompacta({
        conteudo,
        instituicao:
          opcoes.instituicao,
        validacao:
          opcoes.validacao,
        mostrarValidacao,
        rotuloVia: rotulos.primeira,
        rotulos,
      })}

          ${montarViaCompacta({
        conteudo,
        instituicao:
          opcoes.instituicao,
        validacao:
          opcoes.validacao,
        mostrarValidacao,
        rotuloVia: rotulos.segunda,
        rotulos,
      })}

          <div
            class="phanyx-linha-corte"
          >
            <svg
              class="phanyx-tesoura-corte"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                cx="6"
                cy="7"
                r="3"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
              />
              <circle
                cx="6"
                cy="17"
                r="3"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
              />
              <path
                d="M8.5 8.5 20 3 M8.5 15.5 20 21 M9 9l4 3 M9 15l4-3"
                fill="none"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>

            <span>
              ${rotulos.corte}
            </span>
          </div>
        </main>
      `
      : `
        ${papelA4}

        <main
          class="phanyx-conteudo"
        >
          ${conteudo}

          <div
            class="phanyx-validacao-ancora"
            aria-hidden="true"
          ></div>

          ${montarValidacao({
        validacao:
          opcoes.validacao,
        mostrarValidacao,
        compacta: false,
        rotulos,
      })}
        </main>
      `;

  const alturaUtilPaginaMm =
    layoutConteudoIntegral
      ? (
        ALTURA_A4_MM -
        8 -
        10
      )
      : (
        ALTURA_A4_MM -
        ALTURA_CABECALHO_MM -
        ALTURA_RODAPE_MM
      );

  /*
   * A validação deve participar do fluxo normal do documento.
   *
   * O script antigo tentava empurrá-la artificialmente para o
   * rodapé da "última página". Em documentos que cabiam em uma
   * única folha, pequenas diferenças de medição do Chromium
   * podiam calcular páginaFinal = 2 e criar uma segunda folha
   * quase vazia apenas para o QR/validação.
   *
   * No fluxo normal o navegador faz o comportamento correto:
   * - se conteúdo + validação couberem, ficam na mesma página;
   * - se realmente não couberem, a validação passa inteira para
   *   a página seguinte por causa de break-inside: avoid.
   *
   * Regra genérica para qualquer documento PHANYX.
   */
  const scriptValidacaoFinalPagina =
    "";

  const html = `
    <!doctype html>

    <html lang="${locale}">
      <head>
        <meta charset="utf-8" />

        <meta
          name="viewport"
          content="width=device-width, initial-scale=1"
        />

        <style>
          ${CSS_LISTAS_PHANYX}
          ${cssCompartilhado(
    formatoImpressao
  )}
        </style>
      </head>

      <body>
        ${corpo}

        ${scriptValidacaoFinalPagina}
      </body>
    </html>
  `;

  const duasVias =
    formatoImpressao ===
    "DUAS_VIAS_A4";

  const papelProprio =
    Boolean(
      opcoes.instituicao
        .usarPapelTimbrado
    ) &&
    opcoes.instituicao
      .estiloPapelTimbrado ===
    "PAPEL_PROPRIO";

  return {
    html,

    headerTemplate,

    footerTemplate,

    possuiQuebrasDePagina,

    formatoImpressao,

    pdfOptions: {
      format: "A4",

      printBackground: true,

      preferCSSPageSize:
        duasVias,

      displayHeaderFooter:
        !duasVias &&
        (
          layoutConteudoIntegral ||
          !papelProprio
        ),

      headerTemplate:
        duasVias ||
          (
            papelProprio &&
            !layoutConteudoIntegral
          )
          ? "<div></div>"
          : headerTemplate,

      footerTemplate:
        duasVias ||
          (
            papelProprio &&
            !layoutConteudoIntegral
          )
          ? "<div></div>"
          : footerTemplate,

      margin:
        duasVias
          ? {
            top: "0",
            right: "0",
            bottom: "0",
            left: "0",
          }
          : layoutConteudoIntegral
            ? {
              top: "8mm",
              right: `${MARGEM_LATERAL_MM}mm`,
              bottom: "10mm",
              left: `${MARGEM_LATERAL_MM}mm`,
            }
            : {
              top: `${ALTURA_CABECALHO_MM}mm`,
              right: `${MARGEM_LATERAL_MM}mm`,
              bottom: `${ALTURA_RODAPE_MM}mm`,
              left: `${MARGEM_LATERAL_MM}mm`,
            },

      scale: 1,
    },
  };
}
