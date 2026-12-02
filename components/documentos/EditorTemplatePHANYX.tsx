"use client";
import { ParagrafoTermoPHANYX, FerramentaParagrafoTermo } from "@/components/documentos/ParagrafoTermoPHANYX";
import ReguaTermoPHANYX, { estaArrastandoRegua } from "@/components/documentos/ReguaTermoPHANYX";
import { sanitizarConteudoTermo } from "@/lib/termos-matricula/conteudo";
import { ajusteTeclaParagrafo } from "@/lib/termos-matricula/teclado";

import { separarSecoesAnexos, editarSecaoAnexo, acrescentarSecaoAnexo, moverSecaoAnexo, excluirSecaoAnexo } from "@/lib/documentos/secoes-anexos-editor";
import { obterCorTextoSelecionado } from "@/lib/documentos/cor-selecao-editor";
import { limparFimModelo } from "@/lib/documentos/limpar-fim-modelo";
import { cssTitulosTemplate, FONTE_PADRAO_TEMPLATE, tamanhoTemplateEmPontos } from "@/lib/documentos/tipografia-template";

import {
  expandDocumentTagValues,
} from "@/lib/documentos/tags-documentos";

import {
  PreviewVariaveisPHANYX,
  type DadosPreviewVariaveisPHANYX,
} from "@/components/documentos/PreviewVariaveisPHANYX";

import {
  montarValoresPreviewDocumento,
} from "@/lib/documentos/variaveis-preview-documento";

/* PHANYX: força deploy da seleção persistente de linhas da tabela */

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  } from "react";
import {
  Extension,
  mergeAttributes,
  Node as TiptapNode,
  } from "@tiptap/core";
import { EditorContent,
  useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import { Table,
  createColGroup,
  TableRow,
  TableCell,
  TableHeader } from "@tiptap/extension-table";
import { createPortal } from "react-dom";
import AreaPapelZoomPHANYX from "./AreaPapelZoomPHANYX";
import { escalaDoPapel, retanguloDocumento } from "@/lib/documentos/zoom-editor";
import { adaptarColunasAoZoom } from "@/lib/documentos/redimensionamento-colunas-zoom";
import MenuFlutuanteEditorPHANYX from "./MenuFlutuanteEditorPHANYX";
import { atualizarPosicaoPainelTabela } from "@/lib/documentos/posicao-menu-editor";
import { AssinaturasContratoPHANYX, CampoEscolhaPHANYX, InicioAnexoPHANYX } from "@/components/documentos/CamposInterativosEditor";
import { CONFIG_ASSINATURAS_PADRAO, ATRIBUTO_ASSINATURAS_CONTRATO } from "@/lib/documentos/campos-interativos";
import { useTranslations, useLocale } from "next-intl";
import { ESTILOS_LISTA, estiloListaValido, nomeFonteValido, CSS_LISTAS_PHANYX, type EstiloLista } from "@/lib/documentos/estilos-listas-editor";
import {
  Plugin,
  PluginKey,
  NodeSelection,
  Selection,
} from "@tiptap/pm/state";

import {
  Decoration,
  DecorationSet,
} from "@tiptap/pm/view";

const EstilosListaPHANYX = Extension.create({
  name: "estilosListaPHANYX",
  addGlobalAttributes() {
    return ["bulletList", "orderedList"].map(node => ({
      types: [node],
      attributes: {
        phanyxListStyle: {
          default: null,
          parseHTML: (element: HTMLElement) => estiloListaValido(element.getAttribute("data-phanyx-list") || element.style.listStyleType, node === "bulletList" ? "bullet" : "ordered")?.valor ?? null,
          renderHTML: (attributes: Record<string, unknown>) => {
            const estilo = estiloListaValido(attributes.phanyxListStyle, node === "bulletList" ? "bullet" : "ordered");
            if (!estilo) return {};
            return { "data-phanyx-list": estilo.valor, style: `list-style-type: ${estilo.valor === "hierarchical" ? "decimal" : estilo.valor}` };
          },
        },
      },
    }));
  },
});

const ROTULOS_FERRAMENTAS = {
  "pt-BR": ["Copiar fonte", "Digite ou cole o nome da fonte", "Marcadores", "Numeração", "Remover lista", "Aumentar recuo", "Diminuir recuo", "Desfazer", "Refazer", "Copiar formatação", "Aplicar formatação", "Limpar formatação do texto", "Título principal do parágrafo", "Subtítulo do parágrafo", "Lista de marcadores e numeração"],
  "pt-PT": ["Copiar tipo de letra", "Escreva ou cole o tipo de letra", "Marcas", "Numeração", "Remover lista", "Aumentar avanço", "Diminuir avanço", "Anular", "Refazer", "Copiar formatação", "Aplicar formatação", "Limpar formatação do texto", "Título principal do parágrafo", "Subtítulo do parágrafo", "Lista de marcas e numeração"],
  "en-US": ["Copy font", "Type or paste font name", "Bullets", "Numbering", "Remove list", "Increase indent", "Decrease indent", "Undo", "Redo", "Copy formatting", "Apply formatting", "Clear text formatting", "Main paragraph heading", "Paragraph subheading", "Bullets and numbering"],
  "es-ES": ["Copiar fuente", "Escribe o pega la fuente", "Viñetas", "Numeración", "Quitar lista", "Aumentar sangría", "Reducir sangría", "Deshacer", "Rehacer", "Copiar formato", "Aplicar formato", "Borrar formato de texto", "Título principal del párrafo", "Subtítulo del párrafo", "Viñetas y numeración"],
  "fr-FR": ["Copier la police", "Saisir ou coller la police", "Puces", "Numérotation", "Supprimer la liste", "Augmenter le retrait", "Réduire le retrait", "Annuler", "Rétablir", "Copier la mise en forme", "Appliquer la mise en forme", "Effacer la mise en forme du texte", "Titre principal du paragraphe", "Sous-titre du paragraphe", "Puces et numérotation"],
} as const;

const FONTES_WINDOWS = [
  "Arial",
  "Arial Black",
  "Bahnschrift",
  "Calibri",
  "Cambria",
  "Candara",
  "Comic Sans MS",
  "Consolas",
  "Constantia",
  "Corbel",
  "Courier New",
  "Franklin Gothic Medium",
  "Gabriola",
  "Georgia",
  "Impact",
  "Lucida Console",
  "Lucida Sans Unicode",
  "Microsoft Sans Serif",
  "Palatino Linotype",
  "Segoe Print",
  "Segoe Script",
  "Segoe UI",
  "Tahoma",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
];

const TAMANHOS_FONTE = [
  "8",
  "9",
  "10",
  "11",
  "12",
  "14",
  "16",
  "18",
  "20",
  "22",
  "24",
  "28",
  "32",
  "36",
  "48",
  "72",
];

const ESPACAMENTOS_LINHA = [
  { label: "Linha 1.0", value: "1" },
  { label: "Linha 1.15", value: "1.15" },
  { label: "Linha 1.5", value: "1.5" },
  { label: "Linha 2.0", value: "2" },
  { label: "Linha 2.5", value: "2.5" },
  { label: "Linha 3.0", value: "3" },
];

const BackgroundColorPHANYX = Extension.create({
  name: "backgroundColorPHANYX",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle"],

        attributes: {
          backgroundColor: {
            default: null,

            parseHTML: (element) =>
              element.style.backgroundColor ||
              null,

            renderHTML: (attributes) => {
              if (!attributes.backgroundColor) {
                return {};
              }

              return {
                style:
                  `background-color: ${attributes.backgroundColor}`,
              };
            },
          },
        },
      },
    ];
  },
});


const atributosCelulaTabelaPHANYX = {
  backgroundColor: {
    default: "#ffffff",
    parseHTML: (element: HTMLElement) =>
      element.style.backgroundColor || "#ffffff",
    renderHTML: (attributes: Record<string, any>) => ({
      style: `background-color: ${attributes.backgroundColor || "#ffffff"}`,
    }),
  },

  borderColor: {
    default: "#94a3b8",
    parseHTML: (element: HTMLElement) =>
      element.style.borderColor || "#94a3b8",
    renderHTML: (attributes: Record<string, any>) => ({
      style: `border-color: ${attributes.borderColor || "#94a3b8"}`,
    }),
  },

  borderWidth: {
    default: "1px",
    parseHTML: (element: HTMLElement) =>
      element.style.borderWidth || "1px",
    renderHTML: (attributes: Record<string, any>) => ({
      style: `border-width: ${attributes.borderWidth || "1px"}`,
    }),
  },

  borderStyle: {
    default: "solid",
    parseHTML: (element: HTMLElement) =>
      element.style.borderStyle || "solid",
    renderHTML: (attributes: Record<string, any>) => ({
      style: `border-style: ${attributes.borderStyle || "solid"}`,
    }),
  },

  verticalAlign: {
    default: "top",
    parseHTML: (element: HTMLElement) =>
      element.style.verticalAlign || "top",
    renderHTML: (attributes: Record<string, any>) => ({
      style: `vertical-align: ${attributes.verticalAlign || "top"}`,
    }),
  },

  cellHeight: {
    default: null,
    parseHTML: (element: HTMLElement) =>
      element.style.height || null,
    renderHTML: (attributes: Record<string, any>) =>
      attributes.cellHeight
        ? { style: `height: ${attributes.cellHeight}` }
        : {},
  },
};

const TablePHANYX = Table.extend({
  renderHTML({ node, HTMLAttributes }) {
    // O DOM de edicao usa a geometria do TableView; exportar a mesma
    // geometria, sem width:100% e sem perder as colunas no modo livre.
    const { colgroup, tableWidth, tableMinWidth } = createColGroup(node, this.options.cellMinWidth);
    const table: import("@tiptap/pm/model").DOMOutputSpec = [
      "table",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        "data-phanyx-table-layout": "v2",
        style: tableWidth ? `width:${tableWidth}` : tableMinWidth ? `width:auto;min-width:${tableMinWidth}` : "width:auto",
      }),
      ...(colgroup ? [colgroup] : []),
      ["tbody", 0],
    ];
    return this.options.renderWrapper ? ["div", { class: "tableWrapper" }, table] : table;
  },
  addProseMirrorPlugins() {
    return (this.parent?.() || []).map(plugin => adaptarColunasAoZoom(plugin, this.options.cellMinWidth, this.options.handleWidth, this.options.lastColumnResizable));
  },
  addAttributes() {
    return {
      ...this.parent?.(),

      tableMode: {
        default: "flow",

        parseHTML: (
          element: HTMLElement
        ) =>
          element.getAttribute(
            "data-phanyx-table-mode"
          ) === "free"
            ? "free"
            : "flow",

        renderHTML: (
          attributes: Record<
            string,
            any
          >
        ) => {
          const livre =
            attributes.tableMode ===
            "free";

          const x =
            Math.max(
              0,
              Number(
                attributes.tableX
              ) || 0
            );

          const y =
            Math.max(
              0,
              Number(
                attributes.tableY
              ) || 0
            );

          return {
            "data-phanyx-table-mode":
              livre
                ? "free"
                : "flow",

            ...(livre
              ? {
                  style:
                    [
                      "position:absolute!important",
                      `left:${x}px!important`,
                      `top:${y}px!important`,
                      "margin:0!important",
                      "z-index:20",
                    ].join(";"),
                }
              : {}),
          };
        },
      },

      tableX: {
        default: 0,

        parseHTML: (
          element: HTMLElement
        ) => {
          const valor =
            Number(
              element.getAttribute(
                "data-phanyx-table-x"
              )
            );

          return Number.isFinite(
            valor
          )
            ? valor
            : 0;
        },

        renderHTML: (
          attributes: Record<
            string,
            any
          >
        ) => ({
          "data-phanyx-table-x":
            Number(
              attributes.tableX
            ) || 0,
        }),
      },

      tableY: {
        default: 0,

        parseHTML: (
          element: HTMLElement
        ) => {
          const valor =
            Number(
              element.getAttribute(
                "data-phanyx-table-y"
              )
            );

          return Number.isFinite(
            valor
          )
            ? valor
            : 0;
        },

        renderHTML: (
          attributes: Record<
            string,
            any
          >
        ) => ({
          "data-phanyx-table-y":
            Number(
              attributes.tableY
            ) || 0,
        }),
      },
    };
  },
}).configure({
  resizable: true,
  handleWidth: 6,
  cellMinWidth: 50,
  lastColumnResizable: true,
  HTMLAttributes: {
    class: "phanyx-doc-table",
    style:
      "border-collapse: collapse; table-layout: auto; margin: 2px 0 6px;",
  },
});


const TableRowPHANYX = TableRow.extend({
  addAttributes() {
    return {
      ...this.parent?.(),

      rowHeight: {
        default: null,

        parseHTML: (
          element: HTMLElement
        ) =>
          element.style.height ||
          null,

        renderHTML: (
          attributes: Record<
            string,
            any
          >
        ) =>
          attributes.rowHeight
            ? {
                style:
                  `height: ${attributes.rowHeight}`,
              }
            : {},
      },
    };
  },
}).configure({
  HTMLAttributes: {
    class:
      "phanyx-doc-table-row",
  },
});

function obterPosicaoLinhaAtualPHANYX(
  state: any
) {
  const { $from } =
    state.selection;

  for (
    let depth = $from.depth;
    depth > 0;
    depth -= 1
  ) {
    if (
      $from.node(depth)?.type
        ?.name === "tableRow"
    ) {
      return $from.before(
        depth
      );
    }
  }

  return null;
}


function obterPosicaoTabelaAtualPHANYX(
  state: any
) {
  const { $from } =
    state.selection;

  for (
    let depth = $from.depth;
    depth > 0;
    depth -= 1
  ) {
    if (
      $from.node(depth)?.type
        ?.name === "table"
    ) {
      return $from.before(
        depth
      );
    }
  }

  return null;
}

function obterPosicoesLinhasTabelaPorPosicaoPHANYX(
  state: any,
  tablePos: number | null,
  excetoCabecalho = false
) {
  if (
    tablePos === null
  ) {
    return [];
  }

  const tabela =
    state.doc.nodeAt(
      tablePos
    );

  if (
    !tabela ||
    tabela.type?.name !==
      "table"
  ) {
    return [];
  }

  const posicoes:
    number[] = [];

  tabela.forEach(
    (
      linha: any,
      offset: number
    ) => {
      const primeiraCelula =
        linha.firstChild;

      const ehCabecalho =
        primeiraCelula?.type
          ?.name ===
        "tableHeader";

      if (
        excetoCabecalho &&
        ehCabecalho
      ) {
        return;
      }

      posicoes.push(
        tablePos +
          1 +
          offset
      );
    }
  );

  return posicoes;
}

function obterPosicoesLinhasSelecionadasPHANYX(
  state: any
) {
  const posicoes =
    new Set<number>();

  const adicionarAncestral = (
    $pos: any
  ) => {
    for (
      let depth = $pos.depth;
      depth > 0;
      depth -= 1
    ) {
      if (
        $pos.node(depth)?.type
          ?.name === "tableRow"
      ) {
        posicoes.add(
          $pos.before(depth)
        );
        return;
      }
    }
  };

  adicionarAncestral(
    state.selection.$from
  );

  adicionarAncestral(
    state.selection.$to
  );

  state.doc.nodesBetween(
    state.selection.from,
    state.selection.to,
    (
      node: any,
      pos: number
    ) => {
      if (
        node.type?.name ===
        "tableRow"
      ) {
        posicoes.add(pos);
      }
    }
  );

  return Array.from(
    posicoes
  ).sort(
    (a, b) => a - b
  );
}

function obterPosicoesLinhasTabelaAtualPHANYX(
  state: any,
  excetoCabecalho = false
) {
  const { $from } =
    state.selection;

  for (
    let depth = $from.depth;
    depth > 0;
    depth -= 1
  ) {
    const node =
      $from.node(depth);

    if (
      node?.type?.name !==
      "table"
    ) {
      continue;
    }

    const posicaoTabela =
      $from.before(depth);

    const posicoes:
      number[] = [];

    node.forEach(
      (
        linha: any,
        offset: number
      ) => {
        const primeiraCelula =
          linha.firstChild;

        const ehCabecalho =
          primeiraCelula?.type
            ?.name ===
          "tableHeader";

        if (
          excetoCabecalho &&
          ehCabecalho
        ) {
          return;
        }

        posicoes.push(
          posicaoTabela +
            1 +
            offset
        );
      }
    );

    return posicoes;
  }

  return [];
}

function aplicarAlturaLinhasPHANYX(
  editor: any,
  posicoes: number[],
  altura: string | null
) {
  if (
    posicoes.length === 0
  ) {
    return false;
  }

  const {
    state,
    view,
  } = editor;

  let transaction =
    state.tr;

  let alterou = false;

  for (
    const posicao of
    Array.from(
      new Set(posicoes)
    )
  ) {
    const linha =
      state.doc.nodeAt(
        posicao
      );

    if (
      !linha ||
      linha.type?.name !==
        "tableRow"
    ) {
      continue;
    }

    transaction =
      transaction.setNodeMarkup(
        posicao,
        undefined,
        {
          ...linha.attrs,
          rowHeight:
            altura,
        }
      );

    /*
     * A altura também é persistida em cada
     * célula da linha. Alguns navegadores
     * respeitam a altura do <td>/<th> com
     * mais consistência do que a do <tr>.
     */
    linha.forEach(
      (
        celula: any,
        offset: number
      ) => {
        if (
          celula.type?.name !==
            "tableCell" &&
          celula.type?.name !==
            "tableHeader"
        ) {
          return;
        }

        const posicaoCelula =
          posicao +
          1 +
          offset;

        transaction =
          transaction.setNodeMarkup(
            posicaoCelula,
            undefined,
            {
              ...celula.attrs,
              cellHeight:
                altura,
            }
          );
      }
    );

    alterou = true;
  }

  if (alterou) {
    view.dispatch(
      transaction
    );
  }

  return alterou;
}

function obterPosicaoDocumentoDaTabelaPHANYX(
  view: any,
  tabela: HTMLTableElement
) {
  const posicaoDentro =
    view.posAtDOM(
      tabela,
      0
    );

  const posicaoSegura =
    Math.max(
      0,
      Math.min(
        posicaoDentro,
        view.state.doc
          .content.size
      )
    );

  const $pos =
    view.state.doc.resolve(
      posicaoSegura
    );

  for (
    let depth = $pos.depth;
    depth > 0;
    depth -= 1
  ) {
    if (
      $pos.node(depth)?.type
        ?.name === "table"
    ) {
      return $pos.before(
        depth
      );
    }
  }

  return null;
}

function aplicarDestaqueLinhasPersistentesPHANYX(
  view: any,
  posicoes: number[]
) {
  const reaplicar = () => {
    if (
      !view?.dom ||
      !view?.state
    ) {
      return;
    }

    view.dom
      .querySelectorAll(
        ".phanyx-row-selected"
      )
      .forEach(
        (elemento: Element) =>
          elemento.classList.remove(
            "phanyx-row-selected"
          )
      );

    if (
      posicoes.length === 0
    ) {
      return;
    }

    const selecionadas =
      new Set(
        posicoes
      );

    const tabelas =
      Array.from(
        view.dom.querySelectorAll(
          "table.phanyx-doc-table"
        )
      ) as HTMLTableElement[];

    for (
      const tabela of tabelas
    ) {
      const posicaoTabela =
        obterPosicaoDocumentoDaTabelaPHANYX(
          view,
          tabela
        );

      if (
        posicaoTabela === null
      ) {
        continue;
      }

      const posicoesDaTabela =
        obterPosicoesLinhasTabelaPorPosicaoPHANYX(
          view.state,
          posicaoTabela,
          false
        );

      const linhasDom =
        Array.from(
          tabela.rows
        );

      for (
        let indice = 0;
        indice <
        posicoesDaTabela.length;
        indice += 1
      ) {
        if (
          selecionadas.has(
            posicoesDaTabela[
              indice
            ]
          ) &&
          linhasDom[indice]
        ) {
          linhasDom[
            indice
          ].classList.add(
            "phanyx-row-selected"
          );
        }
      }
    }
  };

  /*
   * O TipTap pode reconstruir o <tr> depois de uma
   * transação e o componente pai também pode renderizar
   * novamente após onChange(). Reaplicamos o destaque
   * usando a posição real das linhas na tabela, e não
   * view.nodeDOM(posicao), em alguns ciclos curtos.
   */
  reaplicar();

  window.requestAnimationFrame(
    () => {
      reaplicar();

      window.setTimeout(
        reaplicar,
        0
      );

      window.setTimeout(
        reaplicar,
        60
      );

      window.setTimeout(
        reaplicar,
        160
      );
    }
  );
}

function obterLinhaNaBordaHorizontalPHANYX(
  view: any,
  event: MouseEvent
) {
  const target =
    event.target;

  if (
    !(target instanceof HTMLElement)
  ) {
    return null;
  }

  if (
    target.closest(
      ".column-resize-handle"
    )
  ) {
    return null;
  }

  const celula =
    target.closest(
      "td, th"
    ) as HTMLTableCellElement | null;

  if (
    !celula ||
    !view.dom.contains(
      celula
    )
  ) {
    return null;
  }

  const rect =
    celula.getBoundingClientRect();

  const pertoDaBordaInferior =
    Math.abs(
      event.clientY -
        rect.bottom
    ) <= Math.min(6, rect.height / 3);

  const limiteColuna = Math.min(9, rect.width / 3);
  const pertoDaBordaDireita = Math.abs(event.clientX - rect.right) <= limiteColuna;
  const pertoDaBordaEsquerda = Math.abs(event.clientX - rect.left) <= limiteColuna;

  if (
    !pertoDaBordaInferior ||
    pertoDaBordaDireita || pertoDaBordaEsquerda
  ) {
    return null;
  }

  return celula.closest(
    "tr"
  ) as HTMLTableRowElement | null;
}

function obterPosicaoDocumentoDaLinhaPHANYX(
  view: any,
  linha: HTMLTableRowElement
) {
  const posicaoDentro =
    view.posAtDOM(
      linha,
      0
    );

  const posicaoSegura =
    Math.max(
      0,
      Math.min(
        posicaoDentro,
        view.state.doc
          .content.size
      )
    );

  const $pos =
    view.state.doc.resolve(
      posicaoSegura
    );

  for (
    let depth = $pos.depth;
    depth > 0;
    depth -= 1
  ) {
    if (
      $pos.node(depth)?.type
        ?.name === "tableRow"
    ) {
      return $pos.before(
        depth
      );
    }
  }

  return null;
}

function limparDestaqueRedimensionamentoLinhaPHANYX(
  view: any
) {
  view.dom
    .querySelectorAll(
      ".phanyx-row-resize-hover"
    )
    .forEach(
      (elemento: Element) =>
        elemento.classList.remove(
          "phanyx-row-resize-hover"
        )
    );

  view.dom.classList.remove(
    "phanyx-row-resize-cursor"
  );
}

const RowResizePHANYX =
  Extension.create({
    name: "rowResizePHANYX",

    addProseMirrorPlugins() {
      let arrastando = false;

      return [
        new Plugin({
          key:
            new PluginKey(
              "rowResizePHANYX"
            ),

          props: {
            handleDOMEvents: {
              mousemove: (
                view,
                rawEvent
              ) => {
                if (
                  arrastando
                ) {
                  return false;
                }

                const event =
                  rawEvent as MouseEvent;

                limparDestaqueRedimensionamentoLinhaPHANYX(
                  view
                );

                const linha =
                  obterLinhaNaBordaHorizontalPHANYX(
                    view,
                    event
                  );

                if (!linha) {
                  return false;
                }

                linha.classList.add(
                  "phanyx-row-resize-hover"
                );

                view.dom.classList.add(
                  "phanyx-row-resize-cursor"
                );

                return false;
              },

              mouseleave: (
                view
              ) => {
                if (
                  !arrastando
                ) {
                  limparDestaqueRedimensionamentoLinhaPHANYX(
                    view
                  );
                }

                return false;
              },

              mousedown: (
                view,
                rawEvent
              ) => {
                const event =
                  rawEvent as MouseEvent;

                const linha =
                  obterLinhaNaBordaHorizontalPHANYX(
                    view,
                    event
                  );

                if (!linha) {
                  return false;
                }

                const posicaoLinha =
                  obterPosicaoDocumentoDaLinhaPHANYX(
                    view,
                    linha
                  );

                if (
                  posicaoLinha ===
                  null
                ) {
                  return false;
                }

                event.preventDefault();

                arrastando =
                  true;

                const inicioY =
                  event.clientY;

                const alturaInicial =
                  retanguloDocumento(linha).height;

                let alturaAtual =
                  Math.round(
                    alturaInicial
                  );

                linha.classList.add(
                  "phanyx-row-resize-hover"
                );

                view.dom.classList.add(
                  "phanyx-row-resize-cursor"
                );

                const mover = (
                  moveEvent:
                    MouseEvent
                ) => {
                  const delta =
                    (moveEvent.clientY - inicioY) / escalaDoPapel(linha);

                  alturaAtual =
                    Math.max(
                      20,
                      Math.min(
                        500,
                        Math.round(
                          alturaInicial +
                            delta
                        )
                      )
                    );

                  linha.style.height =
                    `${alturaAtual}px`;
                };

                const finalizar =
                  () => {
                    window.removeEventListener(
                      "mousemove",
                      mover
                    );

                    window.removeEventListener(
                      "mouseup",
                      finalizar
                    );

                    arrastando =
                      false;

                    aplicarAlturaLinhasPHANYX(
                      {
                        state:
                          view.state,
                        view,
                      },
                      [posicaoLinha],
                      `${alturaAtual}px`
                    );

                    limparDestaqueRedimensionamentoLinhaPHANYX(
                      view
                    );

                    view.focus();
                  };

                window.addEventListener(
                  "mousemove",
                  mover
                );

                window.addEventListener(
                  "mouseup",
                  finalizar
                );

                return true;
              },
            },
          },
        }),
      ];
    },
  });

const TableCellPHANYX = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...atributosCelulaTabelaPHANYX,
    };
  },
}).configure({
  HTMLAttributes: {
    class: "phanyx-doc-table-cell",
    style: "padding: 6px; min-width: 50px;",
  },
});

const TableHeaderPHANYX = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      ...atributosCelulaTabelaPHANYX,

      backgroundColor: {
        ...atributosCelulaTabelaPHANYX.backgroundColor,
        default: "#e2e8f0",
      },
    };
  },
}).configure({
  HTMLAttributes: {
    class: "phanyx-doc-table-header",
    style:
      "padding: 6px; min-width: 50px; font-weight: 700;",
  },
});

function selecaoEstaDentroDeTabela(state: any) {
  const { $from } = state.selection;

  for (
    let depth = $from.depth;
    depth > 0;
    depth -= 1
  ) {
    const nome =
      $from.node(depth)?.type?.name;

    if (
      nome === "tableCell" ||
      nome === "tableHeader"
    ) {
      return true;
    }
  }

  return false;
}

const FontSize = Extension.create({
  name: "fontSize",

  addGlobalAttributes() {
    return [
      {
        types: ["textStyle", "paragraph", "heading"],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {};
              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        },
      },
    ];
  },
});

const LineHeight = Extension.create({
  name: "lineHeight",

  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => element.style.lineHeight || null,
            renderHTML: (attributes) => {
              if (!attributes.lineHeight) return {};
              return {
                style: `line-height: ${attributes.lineHeight}`,
              };
            },
          },
        },
      },
    ];
  },
});

/*
 * Linhas digitadas com sublinhados, por exemplo:
 * ___________________________
 *
 * Antes eram renderizadas como caracteres de fonte. O Chrome do
 * usuário e o Chromium do PDF podem usar métricas diferentes e,
 * por isso, a linha mudava de comprimento.
 *
 * Agora a quantidade de "_" define uma largura geométrica em "em".
 * O texto continua existindo e pode ser editado normalmente, mas
 * visualmente editor e PDF usam exatamente a mesma regra.
 */
const LinhaDigitadaPHANYX =
  Extension.create({
    name: "linhaDigitadaPHANYX",

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey(
            "linhaDigitadaPHANYX"
          ),

          props: {
            decorations(state) {
              const decoracoes:
                Decoration[] = [];

              state.doc.descendants(
                (node, posicao) => {
                  if (
                    !node.isText ||
                    !node.text
                  ) {
                    return;
                  }

                  const regex =
                    /_{5,}/g;

                  let resultado:
                    RegExpExecArray |
                    null = null;

                  while (
                    (
                      resultado =
                        regex.exec(
                          node.text
                        )
                    ) !== null
                  ) {
                    const quantidade =
                      resultado[0].length;

                    const larguraEm =
                      (
                        quantidade *
                        0.56
                      ).toFixed(3);

                    decoracoes.push(
                      Decoration.inline(
                        posicao +
                          resultado.index,

                        posicao +
                          resultado.index +
                          quantidade,

                        {
                          class:
                            "phanyx-linha-digitada",

                          style: [
                            "display:inline-block",
                            `width:${larguraEm}em`,
                            "max-width:100%",
                            "height:0.78em",
                            "line-height:0",
                            "vertical-align:-0.12em",
                            "border-bottom:1px solid #111827",
                            "color:transparent!important",
                            "-webkit-text-fill-color:transparent!important",
                            "text-decoration:none!important",
                            "text-shadow:none!important",
                            "caret-color:#111827",
                            "overflow:hidden",
                            "white-space:nowrap",
                            "box-sizing:border-box",
                          ].join(";"),
                        }
                      )
                    );
                  }
                }
              );

              return DecorationSet.create(
                state.doc,
                decoracoes
              );
            },
          },
        }),
      ];
    },
  });

type CampoVisualAssinaturaPreview = {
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
   * Posição absoluta final do bloco dentro
   * da folha A4 exibida pelo editor.
   *
   * Esses valores deixam de depender da
   * posição da tag no fluxo do texto.
   */
  blocoPaginaX?: number;
  blocoPaginaY?: number;

  /*
   * Coordenada definitiva do bloco dentro da
   * área branca de conteúdo da folha no editor.
   *
   * Diferente de blocoPaginaX/Y, esta coordenada
   * não inclui a faixa visual de cabeçalho.
   */
  blocoPapelX?: number;
  blocoPapelY?: number;
};

type DadosAssinaturaPreview = {
  assinaturaUrl?: string | null;
  responsavelNome?: string | null;
  responsavelCargo?: string | null;
  nomeInstituicao?: string | null;
  cnpjInstituicao?: string | null;
  campoVisual?: CampoVisualAssinaturaPreview | null;
  chaveVisual?: string;

  aoMoverBloco?: (
    x: number,
    y: number,
    deslocamentoX?: number,
    deslocamentoY?: number
  ) => void;
};

type TipoAssinaturaPreview =
  | "IMAGEM"
  | "BLOCO";

function aplicarEstilos(
  elemento: HTMLElement,
  estilos: Partial<CSSStyleDeclaration>
) {
  Object.assign(
    elemento.style,
    estilos
  );
}

function criarImagemAssinaturaPreview(
  assinaturaUrl?: string | null
) {
  const caixa =
    document.createElement("span");

  aplicarEstilos(caixa, {
    display: "flex",
    width: "48mm",
    height: "16mm",
    alignItems: "center",
    justifyContent: "flex-start",
    overflow: "hidden",
    backgroundColor: "#ffffff",
  });

  const placeholder =
    document.createElement("span");

  placeholder.textContent =
    "Imagem da assinatura do diretor";

  aplicarEstilos(placeholder, {
    display: assinaturaUrl
      ? "none"
      : "flex",
    width: "48mm",
    height: "16mm",
    alignItems: "center",
    justifyContent: "center",
    border: "1px dashed #64748b",
    color: "#475569",
    fontSize: "8pt",
    lineHeight: "1.2",
    textAlign: "center",
    backgroundColor: "#f8fafc",
  });

  caixa.appendChild(
    placeholder
  );

  if (assinaturaUrl) {
    const imagem =
      document.createElement("img");

    imagem.src =
      assinaturaUrl;

    imagem.alt =
      "Assinatura do diretor";

    aplicarEstilos(imagem, {
      display: "block",
      width: "48mm",
      height: "16mm",
      objectFit: "contain",
      objectPosition:
        "left center",
    });

    imagem.addEventListener(
      "error",
      () => {
        imagem.style.display =
          "none";

        placeholder.style.display =
          "flex";
      }
    );

    caixa.appendChild(
      imagem
    );
  }

  return caixa;
}

function criarBotaoRemoverAssinatura(
  tipo: TipoAssinaturaPreview,
  aoRemover: () => void
) {
  const botao =
    document.createElement(
      "button"
    );

  botao.type = "button";
  botao.textContent = "×";

  botao.title =
    tipo === "IMAGEM"
      ? "Remover assinatura digital"
      : "Remover bloco de assinatura";

  botao.setAttribute(
    "aria-label",
    botao.title
  );

  aplicarEstilos(botao, {
    position: "absolute",
    top: "-10px",
    right: "-10px",
    zIndex: "20",
    display: "flex",
    width: "24px",
    height: "24px",
    padding: "0",
    alignItems: "center",
    justifyContent: "center",
    border: "1px solid #fecaca",
    borderRadius: "9999px",
    backgroundColor: "#dc2626",
    color: "#ffffff",
    fontSize: "17px",
    fontWeight: "700",
    lineHeight: "1",
    cursor: "pointer",
    pointerEvents: "auto",
    boxShadow:
      "0 2px 8px rgba(15, 23, 42, 0.25)",
  });

  botao.addEventListener(
    "mousedown",
    (evento) => {
      evento.preventDefault();
      evento.stopPropagation();
    }
  );

  botao.addEventListener(
    "click",
    (evento) => {
      evento.preventDefault();
      evento.stopPropagation();

      aoRemover();
    }
  );

  return botao;

} function criarElementoAssinaturaPreview(
  tipo: TipoAssinaturaPreview,
  dados: DadosAssinaturaPreview,
  aoRemover: () => void
) {
  const container =
    document.createElement("span");

  container.contentEditable =
    "false";

  container.setAttribute(
    "data-phanyx-assinatura-preview",
    tipo
  );

  container.title =
    tipo === "IMAGEM"
      ? "{{assinaturaDiretor}} — assinatura digital"
      : "{{blocoAssinaturaDiretor}} — bloco completo";

  aplicarEstilos(container, {
    position: "relative",
    verticalAlign: "top",
    breakInside: "avoid",
    pageBreakInside: "avoid",
    pointerEvents: "auto",
    userSelect: "none",
    backgroundColor: "#ffffff",
    color: "#0f172a",
    outline:
      "1px dashed #94a3b8",
    outlineOffset: "2px",
    borderRadius: "4px",
  });

  if (tipo === "IMAGEM") {
    const imagem =
      criarImagemAssinaturaPreview(
        dados.assinaturaUrl
      );

    aplicarEstilos(container, {
      display: "inline-flex",
      width: "58mm",
      minHeight: "19mm",
      marginTop: "3mm",
      alignItems: "flex-start",
      justifyContent:
        "flex-start",
    });

    container.appendChild(imagem);
    container.appendChild(
      criarBotaoRemoverAssinatura(
        tipo,
        aoRemover
      )
    );

    return container;
  }

  /*
   * BLOCO COMPLETO — mesma geometria do PDF.
   *
   * A área de configuração possui 480 x 150 px.
   * A linha-guia dessa área começa em x=40 px, tem
   * 400 px e cruza y=92 px.
   *
   * No bloco impresso, a linha tem 72 mm e fica
   * centralizada dentro de 78 mm. Assim, x/y/largura/
   * altura configurados pelo usuário são projetados
   * sobre a MESMA linha que aparece no bloco final.
   */
  aplicarEstilos(container, {
    display: "inline-block",
    width: "78mm",
    height: "36mm",
    minHeight: "36mm",
    marginTop: "5mm",
    fontSize: "9pt",
    lineHeight: "1.25",
    textAlign: "center",
    overflow: "visible",
  });

  const areaVisual =
    document.createElement("span");

  aplicarEstilos(areaVisual, {
    position: "absolute",
    top: "0",
    left: "0",
    width: "78mm",
    height: "36mm",
  });

  const campo =
    dados.campoVisual || {
      id: "assinatura-diretor-padrao",
      tipo: "ASSINATURA_DIRETOR" as const,
      x: 70,
      y: 18,
      largura: 180,
      altura: 55,
      pagina: 1,
    };

  /*
   * BLOCO WYSIWYG ÚNICO.
   *
   * A assinatura, a linha e TODOS os textos institucionais vivem no
   * mesmo SVG. Assim o bloco inteiro mantém exatamente as mesmas
   * relações internas no editor e no PDF. blocoOffsetX/blocoOffsetY
   * continua movendo o conjunto inteiro.
   *
   * 78 mm de largura = 480 unidades.
   * 36 mm de altura   = 221.538462 unidades.
   * A área original da assinatura continua ocupando 0..150 unidades.
   */
  const svgNs =
    "http://www.w3.org/2000/svg";

  const svg =
    document.createElementNS(
      svgNs,
      "svg"
    );

  svg.setAttribute(
    "viewBox",
    "0 0 480 221.538462"
  );

  svg.setAttribute(
    "preserveAspectRatio",
    "none"
  );

  svg.style.display = "block";
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.style.overflow = "visible";

  if (dados.assinaturaUrl) {
    const imagem =
      document.createElementNS(
        svgNs,
        "image"
      );

    imagem.setAttribute(
      "x",
      String(Math.max(0, Number(campo.x)))
    );
    imagem.setAttribute(
      "y",
      String(Math.max(0, Number(campo.y)))
    );
    imagem.setAttribute(
      "width",
      String(Math.max(0.1, Number(campo.largura)))
    );
    imagem.setAttribute(
      "height",
      String(Math.max(0.1, Number(campo.altura)))
    );
    imagem.setAttribute(
      "preserveAspectRatio",
      "xMidYMid meet"
    );
    imagem.setAttribute(
      "href",
      dados.assinaturaUrl
    );

    svg.appendChild(imagem);
  } else {
    const placeholder =
      document.createElementNS(
        svgNs,
        "text"
      );

    placeholder.setAttribute("x", "240");
    placeholder.setAttribute("y", "60");
    placeholder.setAttribute("text-anchor", "middle");
    placeholder.setAttribute("font-size", "14");
    placeholder.setAttribute("fill", "#64748b");
    placeholder.textContent = "Assinatura do diretor";
    svg.appendChild(placeholder);
  }

  const linha =
    document.createElementNS(
      svgNs,
      "line"
    );

  linha.setAttribute("x1", "40");
  linha.setAttribute("y1", "92");
  linha.setAttribute("x2", "440");
  linha.setAttribute("y2", "92");
  linha.setAttribute("stroke", "#111827");
  linha.setAttribute("stroke-width", "1");
  linha.setAttribute("vector-effect", "non-scaling-stroke");
  svg.appendChild(linha);

  const adicionarTexto = (
    texto: string,
    y: number,
    tamanho: number,
    negrito = false
  ) => {
    const elemento =
      document.createElementNS(
        svgNs,
        "text"
      );

    elemento.setAttribute("x", "240");
    elemento.setAttribute("y", String(y));
    elemento.setAttribute("text-anchor", "middle");
    elemento.setAttribute("dominant-baseline", "hanging");
    elemento.setAttribute(
      "font-family",
      "Arial, Helvetica, sans-serif"
    );
    elemento.setAttribute("font-size", String(tamanho));
    elemento.setAttribute("font-weight", negrito ? "700" : "400");
    elemento.setAttribute("fill", "#111827");
    elemento.textContent = texto;
    svg.appendChild(elemento);
  };

  adicionarTexto(
    dados.responsavelNome || "Responsável legal",
    98.461538,
    19.102564,
    true
  );

  adicionarTexto(
    dados.responsavelCargo || "Representante legal",
    118.153846,
    18.461538
  );

  adicionarTexto(
    dados.nomeInstituicao || "Instituição",
    137.846154,
    18.461538
  );

  if (dados.cnpjInstituicao) {
    adicionarTexto(
      `CNPJ: ${dados.cnpjInstituicao}`,
      157.538462,
      18.461538
    );
  }

  areaVisual.appendChild(svg);
  container.appendChild(areaVisual);
  container.appendChild(
    criarBotaoRemoverAssinatura(
      tipo,
      aoRemover
    )
  );

  
  /*
   * BLOCO COMPLETO ARRAST?VEL.
   *
   * blocoOffsetX/blocoOffsetY n?o alteram
   * x/y da imagem interna da assinatura.
   */
  /*
   * POSIÇÃO FIEL DO BLOCO NA ÁREA BRANCA DA FOLHA.
   *
   * A correção anterior gravava a coordenada em relação ao
   * contêiner A4 completo e depois tentava compensar o cabeçalho
   * no PDF por uma constante de 42 mm.
   *
   * Agora a fonte de verdade é a própria .phanyx-document-paper:
   * blocoPapelX/blocoPapelY são medidos a partir do canto superior
   * esquerdo da área branca onde o conteúdo é editado.
   *
   * O PDF usa exatamente a mesma origem vertical da área de conteúdo,
   * eliminando qualquer compensação fixa de cabeçalho.
   */
  const papelXSalvo =
    Number(
      dados.campoVisual
        ?.blocoPapelX
    );

  const papelYSalvo =
    Number(
      dados.campoVisual
        ?.blocoPapelY
    );

  const possuiCoordenadaPapel =
    Number.isFinite(
      papelXSalvo
    ) &&
    Number.isFinite(
      papelYSalvo
    );

  /*
   * Campos da versão anterior mantidos apenas
   * para migração visual automática.
   */
  const paginaXSalva =
    Number(
      dados.campoVisual
        ?.blocoPaginaX
    );

  const paginaYSalva =
    Number(
      dados.campoVisual
        ?.blocoPaginaY
    );

  const possuiPosicaoPaginaAntiga =
    Number.isFinite(
      paginaXSalva
    ) &&
    Number.isFinite(
      paginaYSalva
    );

  const obterReferenciasPosicao =
    () => {
      const editorRaiz =
        container.closest(
          ".editor-template-phanyx"
        );

      const papel =
        container.closest(
          ".phanyx-document-paper"
        );

      const pagina =
        papel?.parentElement;

      if (
        !(
          editorRaiz instanceof
          HTMLElement
        ) ||
        !(
          papel instanceof
          HTMLElement
        ) ||
        !(
          pagina instanceof
          HTMLElement
        )
      ) {
        return null;
      }

      return {
        editorRaiz,
        papel,
        pagina,
      };
    };

  const aplicarPosicaoNoPapel =
    (
      papelX: number,
      papelY: number
    ) => {
      const referencias =
        obterReferenciasPosicao();

      if (!referencias) {
        return false;
      }

      const papelRect =
        retanguloDocumento(referencias.papel);

      const editorRect =
        retanguloDocumento(referencias.editorRaiz);

      /*
       * O elemento é absolute dentro do
       * .editor-template-phanyx. Convertemos a
       * coordenada da folha branca para o sistema
       * local do ProseMirror.
       */
      const xNoEditor =
        papelX -
        (
          editorRect.left -
          papelRect.left
        );

      const yNoEditor =
        papelY -
        (
          editorRect.top -
          papelRect.top
        );

      aplicarEstilos(
        container,
        {
          position:
            "absolute",

          left:
            `${xNoEditor}px`,

          top:
            `${yNoEditor}px`,

          marginTop:
            "0",

          cursor:
            "move",

          touchAction:
            "none",
        }
      );

      return true;
    };

  if (possuiCoordenadaPapel) {
    window.requestAnimationFrame(
      () => {
        aplicarPosicaoNoPapel(
          papelXSalvo,
          papelYSalvo
        );
      }
    );
  } else if (
    possuiPosicaoPaginaAntiga
  ) {
    /*
     * Migração visual sem salto:
     * converte a coordenada da versão anterior
     * para a nova origem da área branca.
     *
     * Ela só vira persistente quando o usuário
     * arrastar o bloco e salvar o template.
     */
    window.requestAnimationFrame(
      () => {
        const referencias =
          obterReferenciasPosicao();

        if (!referencias) {
          return;
        }

        const paginaRect =
          retanguloDocumento(referencias.pagina);

        const papelRect =
          retanguloDocumento(referencias.papel);

        aplicarPosicaoNoPapel(
          paginaXSalva -
          (
            papelRect.left -
            paginaRect.left
          ),

          paginaYSalva -
          (
            papelRect.top -
            paginaRect.top
          )
        );
      }
    );
  } else {
    /*
     * Compatibilidade com templates ainda mais antigos,
     * que guardavam somente blocoOffsetX/Y.
     */
    const offsetSalvoX =
      Number(
        dados.campoVisual
          ?.blocoOffsetX ??
        0
      );

    const offsetSalvoY =
      Number(
        dados.campoVisual
          ?.blocoOffsetY ??
        0
      );

    aplicarEstilos(
      container,
      {
        position:
          "relative",

        left:
          `${Number.isFinite(offsetSalvoX) ? offsetSalvoX : 0}px`,

        top:
          `${Number.isFinite(offsetSalvoY) ? offsetSalvoY : 0}px`,

        cursor:
          "move",

        touchAction:
          "none",
      }
    );
  }

  container.setAttribute(
    "data-phanyx-assinatura-arrastavel",
    "true"
  );

  container.addEventListener(
    "pointerdown",
    (
      evento
    ) => {
      const alvo =
        evento.target instanceof
        Element
          ? evento.target
          : null;

      if (
        alvo?.closest(
          "button"
        )
      ) {
        return;
      }

      const referencias =
        obterReferenciasPosicao();

      if (!referencias) {
        return;
      }

      evento.preventDefault();
      evento.stopPropagation();

      const papelRect =
        retanguloDocumento(referencias.papel);

      const blocoRect =
        retanguloDocumento(container);

      const inicioMouseX =
        evento.clientX;

      const inicioMouseY =
        evento.clientY;

      /*
       * Captura diretamente a posição visual do bloco
       * dentro da área branca do documento.
       */
      const inicioPapelX =
        blocoRect.left -
        papelRect.left;

      const inicioPapelY =
        blocoRect.top -
        papelRect.top;

      let papelXFinal =
        inicioPapelX;

      let papelYFinal =
        inicioPapelY;

      aplicarPosicaoNoPapel(
        papelXFinal,
        papelYFinal
      );

      const aoMover =
        (
          ev: PointerEvent
        ) => {
          papelXFinal =
            inicioPapelX +
            ((ev.clientX - inicioMouseX) / escalaDoPapel(container));

          papelYFinal =
            inicioPapelY +
            ((ev.clientY - inicioMouseY) / escalaDoPapel(container));

          aplicarPosicaoNoPapel(
            papelXFinal,
            papelYFinal
          );
        };

      const aoSoltar =
        () => {
          window.removeEventListener(
            "pointermove",
            aoMover
          );

          window.removeEventListener(
            "pointerup",
            aoSoltar
          );

          window.removeEventListener(
            "pointercancel",
            aoSoltar
          );

          /*
           * Além da posição absoluta na folha, persistimos a
           * relação EXATA entre o bloco e a âncora natural da tag.
           *
           * Essa medida é a que o PDF final usa quando os dados
           * reais ocupam altura diferente dos placeholders.
           */
          const ancoraFluxo =
            container.parentElement
              ?.querySelector<HTMLElement>(
                '[data-phanyx-assinatura-ancora-fluxo-editor="true"]'
              ) ||
            null;

          const blocoRectFinal =
            retanguloDocumento(container);

          const ancoraRectFinal =
            ancoraFluxo ? retanguloDocumento(ancoraFluxo) : undefined;

          const offsetXFinal =
            ancoraRectFinal
              ? Math.round(
                  blocoRectFinal.left -
                  ancoraRectFinal.left
                )
              : Number(
                  dados.campoVisual
                    ?.blocoOffsetX ??
                  0
                );

          const offsetYFinal =
            ancoraRectFinal
              ? Math.round(
                  blocoRectFinal.top -
                  ancoraRectFinal.top
                )
              : Number(
                  dados.campoVisual
                    ?.blocoOffsetY ??
                  0
                );

          dados.aoMoverBloco?.(
            Math.round(
              papelXFinal
            ),

            Math.round(
              papelYFinal
            ),

            Number.isFinite(
              offsetXFinal
            )
              ? offsetXFinal
              : 0,

            Number.isFinite(
              offsetYFinal
            )
              ? offsetYFinal
              : 0
          );
        };

      window.addEventListener(
        "pointermove",
        aoMover
      );

      window.addEventListener(
        "pointerup",
        aoSoltar,
        {
          once: true,
        }
      );

      window.addEventListener(
        "pointercancel",
        aoSoltar,
        {
          once: true,
        }
      );
    }
  );

  /*
   * Host sem caixa própria:
   * - a âncora permanece no fluxo exatamente onde a tag existe;
   * - o bloco visual continua absoluto no editor;
   * - a posição relativa entre ambos pode ser medida sem estimativa.
   */
  const host =
    document.createElement(
      "span"
    );

  host.contentEditable =
    "false";

  aplicarEstilos(
    host,
    {
      display: "contents",
    }
  );

  const ancoraFluxo =
    document.createElement(
      "span"
    );

  ancoraFluxo.contentEditable =
    "false";

  ancoraFluxo.setAttribute(
    "data-phanyx-assinatura-ancora-fluxo-editor",
    "true"
  );

  aplicarEstilos(
    ancoraFluxo,
    {
      position: "relative",
      display: "inline-block",
      width: "0",
      height: "0",
      minWidth: "0",
      minHeight: "0",
      margin: "0",
      padding: "0",
      border: "0",
      overflow: "visible",
      verticalAlign: "top",
      fontSize: "0",
      lineHeight: "0",
      pointerEvents: "none",
    }
  );

  host.appendChild(
    ancoraFluxo
  );

  host.appendChild(
    container
  );

  return host;
}

const AssinaturaPreviewPHANYX =
  Extension.create<DadosAssinaturaPreview, DadosAssinaturaPreview>({
    name:
      "assinaturaPreviewPHANYX",

    addOptions() {
      return {
        assinaturaUrl: null,
        responsavelNome: null,
        responsavelCargo: null,
        nomeInstituicao: null,
        cnpjInstituicao: null,
        campoVisual: null,
      };
    },

    addStorage() {
      return { ...this.options };
    },

    addProseMirrorPlugins() {
      const dados = this.storage;

      return [
        new Plugin({
          key: new PluginKey(
            "assinaturaPreviewPHANYX"
          ),

          props: {
            decorations(state) {
              const decoracoes:
                Decoration[] = [];

              const padroes: Array<{
                regex: RegExp;
                tipo:
                TipoAssinaturaPreview;
              }> = [
                  {
                    regex:
                      /{{\s*(?:assinaturaDiretor|directorSignature)\s*}}/gi,

                    tipo:
                      "IMAGEM",
                  },

                  {
                    regex:
                      /{{\s*(?:blocoAssinaturaDiretor|directorSignatureBlock)\s*}}/gi,

                    tipo:
                      "BLOCO",
                  },
                ];

              state.doc.descendants(
                (
                  node,
                  posicao
                ) => {
                  if (
                    !node.isText ||
                    !node.text
                  ) {
                    return;
                  }

                  for (
                    const padrao
                    of padroes
                  ) {
                    padrao.regex.lastIndex =
                      0;

                    let resultado:
                      RegExpExecArray |
                      null = null;

                    while (
                      (
                        resultado =
                        padrao.regex.exec(
                          node.text
                        )
                      ) !== null
                    ) {
                      const textoTag =
                        resultado[0];

                      const inicio =
                        posicao +
                        resultado.index;

                      const fim =
                        inicio +
                        textoTag.length;

                      /*
                       * Esconde visualmente
                       * o texto da tag, mas
                       * mantém o texto real
                       * salvo pelo editor.
                       */
                      decoracoes.push(
                        Decoration.inline(
                          inicio,
                          fim,
                          {
                            style: [
                              "font-size:0!important",
                              "line-height:0!important",
                              "letter-spacing:0!important",
                              "color:transparent!important",
                            ].join(";"),
                          }
                        )
                      );

                      /*
                       * Coloca a representação
                       * visual com o tamanho
                       * real da assinatura.
                       */
                      decoracoes.push(
                        Decoration.widget(
                          inicio,

                          (view) =>
                            criarElementoAssinaturaPreview(
                              padrao.tipo,
                              dados,

                              () => {
                                const documentoAtual =
                                  view.state.doc;

                                const inicioSeguro =
                                  Math.min(
                                    inicio,
                                    documentoAtual
                                      .content.size
                                  );

                                const fimSeguro =
                                  Math.min(
                                    fim,
                                    documentoAtual
                                      .content.size
                                  );

                                const posicaoResolvida =
                                  documentoAtual.resolve(
                                    inicioSeguro
                                  );

                                const paragrafoPossuiSomenteTag =
                                  posicaoResolvida
                                    .parent.type.name ===
                                  "paragraph" &&
                                  posicaoResolvida
                                    .parent.textContent
                                    .trim() ===
                                  textoTag.trim();

                                let apagarDe =
                                  inicioSeguro;

                                let apagarAte =
                                  fimSeguro;

                                /*
                                 * Quando a tag está sozinha
                                 * em um parágrafo, remove
                                 * também o parágrafo para não
                                 * deixar uma linha vazia.
                                 */
                                if (
                                  paragrafoPossuiSomenteTag &&
                                  posicaoResolvida.depth ===
                                  1 &&
                                  documentoAtual.childCount >
                                  1
                                ) {
                                  apagarDe =
                                    posicaoResolvida.before(
                                      posicaoResolvida.depth
                                    );

                                  apagarAte =
                                    posicaoResolvida.after(
                                      posicaoResolvida.depth
                                    );
                                }

                                view.dispatch(
                                  view.state.tr
                                    .delete(
                                      apagarDe,
                                      apagarAte
                                    )
                                    .scrollIntoView()
                                );

                                view.focus();
                              }
                            ),

                          {
                            side: -1,

                            key:
                              `${padrao.tipo}-${inicio}-${dados.chaveVisual ?? ""}`,
                          }
                        )
                      );
                    }
                  }
                }
              );

              return DecorationSet.create(
                state.doc,
                decoracoes
              );
            },
          },
        }),
      ];
    },
  });

const ALTURA_A4_INTEIRA_MM = 297;
const ALTURA_DUAS_VIAS_MM = 148.5;

const ALTURA_CABECALHO_A4_MM = 42;
const ALTURA_RODAPE_A4_MM = 28;

const ALTURA_CABECALHO_DUAS_VIAS_MM = 17;
const ALTURA_RODAPE_DUAS_VIAS_MM = 20;

function mmParaPx(valor: number) {
  return (
    valor *
    (96 / 25.4)
  );
}

const PageBreakPHANYX =
  TiptapNode.create({
    name: "pageBreak",

    group: "block",

    atom: true,

    selectable: false,

    draggable: false,

    addOptions() {
      return {
        textoRodape:
          "\u00c1rea reservada para rodap\u00e9",

        textoCabecalhoLogo:
          "\u00c1rea reservada para cabe\u00e7alho e logo",

        textoPagina:
          "P\u00e1gina",
      };
    },

    addAttributes() {
      return {
        paginaAnterior: {
          default: 1,

          parseHTML: (element) =>
            Number(
              element.getAttribute(
                "data-pagina-anterior"
              ) || 1
            ),

          renderHTML: (attributes) => ({
            "data-pagina-anterior":
              attributes.paginaAnterior,
          }),
        },

        paginaSeguinte: {
          default: 2,

          parseHTML: (element) =>
            Number(
              element.getAttribute(
                "data-pagina-seguinte"
              ) || 2
            ),

          renderHTML: (attributes) => ({
            "data-pagina-seguinte":
              attributes.paginaSeguinte,
          }),
        },
      };
    },

    parseHTML() {
      return [
        {
          tag:
            'div[data-phanyx-page-break="true"]',
        },
      ];
    },

    renderHTML({
      HTMLAttributes,
    }) {
      const paginaAnterior =
        Number(
          HTMLAttributes[
          "data-pagina-anterior"
          ] || 1
        );

      const paginaSeguinte =
        Number(
          HTMLAttributes[
          "data-pagina-seguinte"
          ] || paginaAnterior + 1
        );

      const textoRodape =
        String(
          this.options.textoRodape ||
          "\u00c1rea reservada para rodap\u00e9"
        );

      const textoCabecalhoLogo =
        String(
          this.options.textoCabecalhoLogo ||
          "\u00c1rea reservada para cabe\u00e7alho e logo"
        );

      const textoPagina =
        String(
          this.options.textoPagina ||
          "P\u00e1gina"
        );

      return [
        "div",

        mergeAttributes(
          HTMLAttributes,
          {
            "data-phanyx-page-break":
              "true",

            contenteditable:
              "false",

            class:
              "phanyx-page-break",
          }
        ),

        [
          "div",
          {
            class:
              "phanyx-page-break__rodape",
          },

          [
            "span",
            {},
            textoRodape,
          ],

          [
            "span",
            {},
            `${textoPagina} ${paginaAnterior}`,
          ],
        ],

        [
          "div",
          {
            class:
              "phanyx-page-break__intervalo",
          },
        ],

        [
          "div",
          {
            class:
              "phanyx-page-break__cabecalho",
          },

          [
            "span",
            {},
            textoCabecalhoLogo,
          ],

          [
            "span",
            {},
            `${textoPagina} ${paginaSeguinte}`,
          ],
        ],
      ];
    },
  });



type FormatoImpressaoDocumento =
  | "A4_INTEIRA"
  | "DUAS_VIAS_A4";

type Props = {
  value: string;

  onChange: (
    html: string
  ) => void;

  contratoAcademico?: boolean;
  modoTermo?: boolean;

  inserirTextoRef?: { current: ((texto: string) => boolean) | null };

  formatoImpressao?:
  FormatoImpressaoDocumento;

  assinaturaDiretorUrl?:
  string | null;

  responsavelNome?:
  string | null;

  responsavelCargo?:
  string | null;

  nomeInstituicao?:
  string | null;

  cnpjInstituicao?:
  string | null;

  camposVisuais?:
  CampoVisualAssinaturaPreview[] | null;

  onMoverBlocoAssinatura?: (
    x: number,
    y: number,
    deslocamentoX?: number,
    deslocamentoY?: number
  ) => void;

  

  configPreview?:
    Record<string, unknown> | null;
};

function removerQuebrasAutomaticasPaginacaoHtml(
  valor: string
) {
  const html =
    String(valor || "");

  if (
    typeof document ===
    "undefined"
  ) {
    return html;
  }

  const template =
    document.createElement(
      "template"
    );

  template.innerHTML =
    html;

  template.content
    .querySelectorAll(
      '[data-phanyx-page-break="true"], .phanyx-page-break'
    )
    .forEach(
      (elemento) =>
        elemento.remove()
    );

  return template.innerHTML;
}

function conteudoParaHtmlSeguro(valor: string) {
  const texto = String(valor || "");

  const pareceHtml =
    texto.includes("<p") ||
    texto.includes("<div") ||
    texto.includes("<h1") ||
    texto.includes("<h2") ||
    texto.includes("<strong") ||
    texto.includes("<span") ||
    texto.includes("<br");

  if (pareceHtml) return texto;

  return texto
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((bloco) => bloco.trim())
    .filter(Boolean)
    .map((bloco) => {
      const linhas = bloco
        .split("\n")
        .map((linha) => linha.trim())
        .filter(Boolean);

      return `<p>${linhas.join("<br />")}</p>`;
    })
    .join("\n");
}

function blocoPossuiConteudoVisivel(
  node: any
) {
  const texto =
    String(
      node?.textContent || ""
    ).trim();

  if (texto) {
    return true;
  }

  return [
    "horizontalRule",
    "image",
    "table",
  ].includes(
    String(
      node?.type?.name || ""
    )
  );
}


const FreeTablePositionPHANYX =
  Extension.create({
    name:
      "freeTablePositionPHANYX",

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key:
            new PluginKey(
              "freeTablePositionPHANYX"
            ),

          props: {
            decorations(state) {
              const decoracoes:
                Decoration[] = [];

              state.doc.descendants(
                (
                  node,
                  posicao
                ) => {
                  if (
                    node.type.name !==
                      "table" ||
                    node.attrs
                      ?.tableMode !==
                      "free"
                  ) {
                    return;
                  }

                  const x =
                    Math.max(
                      0,
                      Number(
                        node.attrs
                          ?.tableX
                      ) || 0
                    );

                  const y =
                    Math.max(
                      0,
                      Number(
                        node.attrs
                          ?.tableY
                      ) || 0
                    );

                  decoracoes.push(
                    Decoration.node(
                      posicao,
                      posicao +
                        node.nodeSize,
                      {
                        class:
                          "phanyx-doc-table-free-wrapper",

                        style:
                          [
                            "position:absolute!important",
                            `left:${x}px!important`,
                            `top:${y}px!important`,
                            "margin:0!important",
                            "width:max-content!important",
                            "z-index:30",
                          ].join(";"),
                      }
                    )
                  );

                  decoracoes.push(
                    Decoration.widget(
                      posicao,

                      (
                        view
                      ) => {
                        const alca =
                          document.createElement(
                            "button"
                          );

                        alca.type =
                          "button";

                        alca.contentEditable =
                          "false";

                        alca.className =
                          "phanyx-table-move-handle";

                        alca.textContent =
                          "✥";

                        alca.setAttribute(
                          "data-phanyx-table-move-handle",
                          "true"
                        );

                        alca.style.left =
                          `${x}px`;

                        alca.style.top =
                          `${Math.max(
                            0,
                            y - 28
                          )}px`;

                        alca.addEventListener(
                          "pointerdown",

                          (
                            rawEvent
                          ) => {
                            const event =
                              rawEvent;

                            if (
                              !(
                                event instanceof
                                PointerEvent
                              )
                            ) {
                              return;
                            }

                            event.preventDefault();
                            event.stopPropagation();

                            view.dom.setAttribute(
                              "data-phanyx-selected-table-pos",
                              String(posicao)
                            );

                            view.dispatch(
                              view.state.tr
                                .setSelection(
                                  NodeSelection.create(
                                    view.state.doc,
                                    posicao
                                  )
                                )
                            );

                            view.focus();

                            const nodeAtual =
                              view.state.doc.nodeAt(
                                posicao
                              );

                            if (
                              !nodeAtual ||
                              nodeAtual
                                .type.name !==
                                "table"
                            ) {
                              return;
                            }

                            const inicioMouseX =
                              event.clientX;

                            const inicioMouseY =
                              event.clientY;

                            const inicioX =
                              Math.max(
                                0,
                                Number(
                                  nodeAtual
                                    .attrs
                                    ?.tableX
                                ) || 0
                              );

                            const inicioY =
                              Math.max(
                                0,
                                Number(
                                  nodeAtual
                                    .attrs
                                    ?.tableY
                                ) || 0
                              );

                            const domNo =
                              view.nodeDOM(
                                posicao
                              );

                            const wrapper =
                              domNo instanceof
                              HTMLElement
                                ? domNo
                                : null;

                            const tabela =
                              wrapper instanceof
                              HTMLTableElement
                                ? wrapper
                                : wrapper
                                  ?.querySelector(
                                    "table"
                                  ) || null;

                            const larguraTabela =
                              (tabela ? retanguloDocumento(tabela).width : 0) ||
                              (wrapper ? retanguloDocumento(wrapper).width : 0) ||
                              0;

                            const alturaTabela =
                              (tabela ? retanguloDocumento(tabela).height : 0) ||
                              (wrapper ? retanguloDocumento(wrapper).height : 0) ||
                              0;

                            let xFinal =
                              inicioX;

                            let yFinal =
                              inicioY;

                            const mover = (
                              moveEvent
                            ) => {
                              const editorDom =
                                view.dom;

                              const larguraEditor =
                                editorDom
                                  .clientWidth;

                              const alturaEditor =
                                Math.max(
                                  editorDom
                                    .scrollHeight,
                                  editorDom
                                    .clientHeight
                                );

                              const maxX =
                                Math.max(
                                  0,
                                  larguraEditor -
                                    larguraTabela
                                );

                              const maxY =
                                Math.max(
                                  0,
                                  alturaEditor -
                                    alturaTabela
                                );

                              xFinal =
                                Math.round(
                                  Math.max(
                                    0,
                                    Math.min(
                                      maxX,
                                      inicioX +
                                        ((moveEvent.clientX - inicioMouseX) / escalaDoPapel(view.dom))
                                    )
                                  )
                                );

                              yFinal =
                                Math.round(
                                  Math.max(
                                    0,
                                    Math.min(
                                      maxY,
                                      inicioY +
                                        ((moveEvent.clientY - inicioMouseY) / escalaDoPapel(view.dom))
                                    )
                                  )
                                );

                              if (
                                wrapper
                              ) {
                                wrapper.style
                                  .left =
                                  `${xFinal}px`;

                                wrapper.style
                                  .top =
                                  `${yFinal}px`;
                              }

                              alca.style.left =
                                `${xFinal}px`;

                              alca.style.top =
                                `${Math.max(
                                  0,
                                  yFinal - 28
                                )}px`;
                            };

                            const soltar =
                              () => {
                                window.removeEventListener(
                                  "pointermove",
                                  mover
                                );

                                window.removeEventListener(
                                  "pointerup",
                                  soltar
                                );

                                const tabelaAtual =
                                  view.state.doc.nodeAt(
                                    posicao
                                  );

                                if (
                                  !tabelaAtual ||
                                  tabelaAtual
                                    .type.name !==
                                    "table"
                                ) {
                                  return;
                                }

                                view.dispatch(
                                  view.state.tr
                                    .setNodeMarkup(
                                      posicao,
                                      undefined,
                                      {
                                        ...tabelaAtual
                                          .attrs,

                                        tableMode:
                                          "free",

                                        tableX:
                                          xFinal,

                                        tableY:
                                          yFinal,
                                      }
                                    )
                                );
                              };

                            window.addEventListener(
                              "pointermove",
                              mover
                            );

                            window.addEventListener(
                              "pointerup",
                              soltar,
                              {
                                once: true,
                              }
                            );
                          }
                        );

                        return alca;
                      },

                      {
                        side: -1,
                      }
                    )
                  );
                }
              );

              return DecorationSet.create(
                state.doc,
                decoracoes
              );
            },
          },
        }),
      ];
    },
  });

// Uma instancia TipTap por secao selecionada; a persistencia continua sendo o HTML completo.
export default function EditorTemplatePHANYX(props: Props & { aoSelecionarSecao?: (indice: number) => void }) {
  const locale = useLocale();
  const tCampos = useTranslations("DocumentInteractiveFields");
  const [indice, setIndice] = useState(0);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);
  const [revisaoSecao, setRevisaoSecao] = useState(0);
  const revisaoRef = useRef(0);
  const secoes = useMemo(() => separarSecoesAnexos(props.value), [props.value]);
  const ativo = Math.min(indice, secoes.partes.length - 1);
  const atual = useRef({ html: props.value, recebido: props.value });
  if (atual.current.recebido !== props.value) atual.current = { html: props.value, recebido: props.value };
  const ativoRef = useRef(ativo);
  ativoRef.current = ativo;
  const publicar = (html: string) => {
    atual.current.html = html;
    props.onChange(html);
  };
  const rotulos: Record<string,string> = {
    "pt-BR": "Documento principal", "pt-PT": "Documento principal",
    "en-US": "Main document", "es-ES": "Documento principal", "fr-FR": "Document principal",
  };
  const principal = rotulos[locale] || rotulos["pt-BR"];
  const separavel = !props.modoTermo && secoes.compativel && props.formatoImpressao !== "DUAS_VIAS_A4";
  const textosGestao: Record<string, [string,string,string,string]> = {
    'pt-BR': ['Mover para antes','Mover para depois','Excluir este anexo? O conteúdo será removido do modelo.','Excluir anexo'],
    'pt-PT': ['Mover para antes','Mover para depois','Eliminar esta anexação? O conteúdo será removido do modelo.','Eliminar anexo'],
    'en-US': ['Move earlier','Move later','Remove this annex? Its content will be removed from the template.','Remove annex'],
    'es-ES': ['Mover antes','Mover después','¿Eliminar este anexo? Su contenido se eliminará de la plantilla.','Eliminar anexo'],
    'fr-FR': ['Déplacer avant','Déplacer après','Supprimer cette annexe ? Son contenu sera retiré du modèle.','Supprimer l’annexe'],
  };
  const [antes,depois,perguntaExcluir,excluir] = textosGestao[locale] || textosGestao['pt-BR'];
  const { aoSelecionarSecao } = props;
  useEffect(() => {
    aoSelecionarSecao?.(separavel ? ativo : 0);
  }, [ativo, separavel, aoSelecionarSecao]);
  if (!separavel) return <EditorSecaoPHANYX key="legado" {...props} />;
  function alterarEstrutura(html: string, destino: number) {
    revisaoRef.current += 1;
    ativoRef.current = destino;
    publicar(html);
    setIndice(destino);
    setRevisaoSecao(revisaoRef.current);
    setConfirmarExclusao(false);
  }
  function mover(destino: number) {
    alterarEstrutura(moverSecaoAnexo(atual.current.html, ativo, destino), destino);
  }
  function remover() {
    if (!confirmarExclusao || ativo === 0) return;
    alterarEstrutura(excluirSecaoAnexo(atual.current.html, ativo), 0);
  }
  function adicionar() {
    const titulo = tCampos("annexTitle").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const novo = acrescentarSecaoAnexo(atual.current.html, '<h2>' + titulo + '</h2><p></p>');
    const proximo = separarSecoesAnexos(novo).partes.length - 1;
    ativoRef.current = proximo;
    publicar(novo);
    setIndice(proximo);
  }
  return <div className="space-y-2">
    {secoes.partes.length > 1 && <div role="group" aria-label={principal + ' / ' + tCampos("annexTitle")} className="flex flex-wrap gap-2 rounded-xl border border-slate-300 p-2 dark:border-slate-700">
      {secoes.partes.map((_parte,i) => <button key={i} type="button" aria-pressed={ativo===i}
        className={"rounded-lg border px-3 py-2 text-sm font-semibold " + (ativo===i ? "border-blue-700 bg-blue-700 text-white" : "border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white")}
        onClick={() => { ativoRef.current=i; setIndice(i); setConfirmarExclusao(false); }}>
        {i===0 ? principal : tCampos("annexTitle") + ' ' + i}
      </button>)}
    </div>}
    {ativo > 0 && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-300 p-2 dark:border-slate-700">
      <button type="button" disabled={ativo <= 1 || confirmarExclusao} className="rounded border px-3 py-2 text-sm disabled:opacity-40" onClick={() => mover(ativo - 1)}>↑ {antes}</button>
      <button type="button" disabled={ativo >= secoes.partes.length - 1 || confirmarExclusao} className="rounded border px-3 py-2 text-sm disabled:opacity-40" onClick={() => mover(ativo + 1)}>↓ {depois}</button>
      {!confirmarExclusao && <button type="button" className="rounded border border-red-500 px-3 py-2 text-sm text-red-700 dark:text-red-300" onClick={() => setConfirmarExclusao(true)}>{excluir}</button>}
      {confirmarExclusao && <div role="group" aria-label={perguntaExcluir} className="w-full rounded border border-red-500 p-3">
        <p className="mb-2 text-sm">{perguntaExcluir}</p>
        <button type="button" className="mr-2 rounded bg-red-700 px-3 py-2 text-sm text-white" onClick={remover}>{excluir}</button>
        <button type="button" className="rounded border px-3 py-2 text-sm" onClick={() => setConfirmarExclusao(false)}>{tCampos("cancel")}</button>
      </div>}
    </div>}
    <EditorSecaoPHANYX key={ativo + ':' + revisaoSecao} {...props} value={secoes.partes[ativo]}
      documentoCompleto={props.value} aoAdicionarAnexo={adicionar}
      onChange={html => { if (ativoRef.current === ativo && revisaoRef.current === revisaoSecao) publicar(editarSecaoAnexo(atual.current.html,ativo,html)); }} />
  </div>;
}

function EditorSecaoPHANYX({
  value,
  onChange,
  inserirTextoRef,
  contratoAcademico = false,
  modoTermo = false,
  documentoCompleto,
  aoAdicionarAnexo,

  formatoImpressao =
  "A4_INTEIRA",

  assinaturaDiretorUrl =
  null,

  responsavelNome =
  null,

  responsavelCargo =
  null,

  nomeInstituicao =
  null,

  cnpjInstituicao =
  null,

  camposVisuais =
  [],

  onMoverBlocoAssinatura =
  undefined,

  

  configPreview =
  null,
}: Props & { documentoCompleto?: string; aoAdicionarAnexo?: () => void }) {
  const tCampos = useTranslations("DocumentInteractiveFields");
  const tToolbar =
    useTranslations(
      "AdminDocumentsEditorToolbar"
    );

  const previewCabecalhoLogo =
    tToolbar(
      "preview.reservedHeaderLogo"
    );

  const previewModeloUmaVia =
    tToolbar(
      "preview.singleCopyModel"
    );

  const previewPagina =
    tToolbar(
      "preview.pageLabel"
    );

  const previewAreaBloqueada =
    tToolbar(
      "preview.blockedValidationArea"
    );

  const previewRodape =
    tToolbar(
      "preview.reservedFooter"
    );

  const previewValidacaoTitulo =
    tToolbar(
      "preview.validationTitle"
    );

  const previewValidacaoAjuda =
    tToolbar(
      "preview.validationHelp"
    );

  const previewDuplicadaPdf =
    tToolbar(
      "preview.duplicatedInPdf"
    );


  const valoresPreviewVariaveis = useMemo(() =>
    expandDocumentTagValues(montarValoresPreviewDocumento({
      ...configPreview,
      nomeFantasia: nomeInstituicao || configPreview?.nomeFantasia,
      cnpj: cnpjInstituicao || configPreview?.cnpj,
      responsavelNome: responsavelNome || configPreview?.responsavelNome,
    })), [configPreview, nomeInstituicao, cnpjInstituicao, responsavelNome]);

  const duasVias =
    formatoImpressao ===
    "DUAS_VIAS_A4";

  const alturaPaginaMm =
    duasVias
      ? ALTURA_DUAS_VIAS_MM
      : ALTURA_A4_INTEIRA_MM;

  const alturaCabecalhoMm =
    duasVias
      ? ALTURA_CABECALHO_DUAS_VIAS_MM
      : ALTURA_CABECALHO_A4_MM;

  const alturaRodapeMm =
    duasVias
      ? ALTURA_RODAPE_DUAS_VIAS_MM
      : ALTURA_RODAPE_A4_MM;

  const alturaUtilPaginaMm =
    alturaPaginaMm -
    alturaCabecalhoMm -
    alturaRodapeMm;

  const campoVisualAssinatura =
    Array.isArray(camposVisuais)
      ? [...camposVisuais]
        .reverse()
        .find(
          (campo) =>
            campo?.tipo ===
            "ASSINATURA_DIRETOR"
        ) || null
      : null;

  const chaveCampoVisualAssinatura =
    campoVisualAssinatura
      ? [
        campoVisualAssinatura.x,
        campoVisualAssinatura.y,
        campoVisualAssinatura.largura,
        campoVisualAssinatura.altura,
        campoVisualAssinatura.blocoOffsetX ??
          0,
        campoVisualAssinatura.blocoOffsetY ??
          0,
        campoVisualAssinatura.blocoPaginaX ??
          "sem-x-absoluto",
        campoVisualAssinatura.blocoPaginaY ??
          "sem-y-absoluto",
        campoVisualAssinatura.blocoPapelX ??
          "sem-x-papel",
        campoVisualAssinatura.blocoPapelY ??
          "sem-y-papel",
      ].join("|")
      : "sem-campo-visual";

  const chaveAssinaturaPreview = JSON.stringify([
    assinaturaDiretorUrl,
    responsavelNome,
    responsavelCargo,
    nomeInstituicao,
    cnpjInstituicao,
    chaveCampoVisualAssinatura,
  ]);

  const localeFerramentas = useLocale();
  const fecharPainelTabela = ({"pt-BR":"Fechar painel de tabela","pt-PT":"Fechar painel de tabela","en-US":"Close table panel","es-ES":"Cerrar panel de tabla","fr-FR":"Fermer le panneau de tableau"} as Record<string,string>)[localeFerramentas] || "Close table panel";
  const ferramentas = ROTULOS_FERRAMENTAS[localeFerramentas as keyof typeof ROTULOS_FERRAMENTAS] ?? ROTULOS_FERRAMENTAS["en-US"];
  const [fonteAtual, setFonteAtual] = useState("");
  const [fonteDigitada, setFonteDigitada] = useState<string | null>(null);
  const campoFonteRef = useRef<HTMLInputElement | null>(null);
  const [menuListas, setMenuListas] = useState(false);
  const ancoraMenuListasRef = useRef<HTMLButtonElement | null>(null);
  const focoMenuListasRef = useRef(false);
  const [resultadoLimpeza, setResultadoLimpeza] = useState<"endCleaned" | "endAlreadyClean" | null>(null);
  const [pincel, setPincel] = useState<{ attrs: Record<string, any>; bold: boolean; italic: boolean; underline: boolean; strike: boolean } | null>(null);
  const [listaFontesAberta, setListaFontesAberta] = useState(false);
  const [tamanhoAtual, setTamanhoAtual] = useState("");
  const [ultimaCorTexto, setUltimaCorTexto] = useState("#000000");
  const [corTextoSelecionado, setCorTextoSelecionado] = useState<string | null>("#000000");
  const [hexCorEmEdicao, setHexCorEmEdicao] = useState<string | null>(null);
  const campoHexCorRef = useRef<HTMLInputElement | null>(null);

  const [
    mostrarPainelTabela,
    setMostrarPainelTabela,
  ] = useState(false);

  const [
    linhasNovaTabela,
    setLinhasNovaTabela,
  ] = useState(3);

  const [
    colunasNovaTabela,
    setColunasNovaTabela,
  ] = useState(3);

  const [
    novaTabelaComCabecalho,
    setNovaTabelaComCabecalho,
  ] = useState(true);

  const [
    alturaCelulaTabela,
    setAlturaCelulaTabela,
  ] = useState(32);

  const ultimaPosicaoLinhaTabelaRef =
    useRef<number | null>(
      null
    );

  const ultimaPosicaoTabelaRef =
    useRef<number | null>(
      null
    );

  const ultimasPosicoesLinhasSelecionadasRef =
    useRef<number[]>([]);

  const [
    linhaTabelaSelecionada,
    setLinhaTabelaSelecionada,
  ] = useState<{
    indice: number;
    total: number;
    quantidade: number;
  } | null>(null);


  const [
    formatacaoAtiva,
    setFormatacaoAtiva,
  ] = useState({
    negrito: false,
    italico: false,
    sublinhado: false,
    esquerda: true,
    centro: false,
    direita: false,
    justificar: false,
    titulo: false,
    subtitulo: false,
    lista: false,
  });

  const [
    totalPaginas,
    setTotalPaginas,
  ] = useState(1);

  const [
    espacoFinalPx,
    setEspacoFinalPx,
  ] = useState(
    mmParaPx(
      alturaUtilPaginaMm
    )
  );

  const barraOriginalRef =
    useRef<HTMLDivElement | null>(null);

  const barraContainerRef =
    useRef<HTMLDivElement | null>(null);

  const [portalPronto, setPortalPronto] =
    useState(false);

  const [barraFlutuante, setBarraFlutuante] =
    useState(false);

  const barraFlutuanteRef =
    useRef(false);

  const [barraMedidas, setBarraMedidas] =
    useState({
      left: 8,
      width: 640,
    });

  const [larguraPainel, setLarguraPainel] = useState(300);
  useEffect(() => {
    try { const valor = Number(localStorage.getItem("phanyx.editor.tableWidth.v1")); if (valor >= 250 && valor <= 480) setLarguraPainel(valor); } catch { /* sem armazenamento */ }
  }, []);
  function mudarLarguraPainel(valor: number) {
    const largura = Math.max(250, Math.min(480, Math.round(valor)));
    setLarguraPainel(largura);
    try { localStorage.setItem("phanyx.editor.tableWidth.v1", String(largura)); } catch { /* sem armazenamento */ }
  }
  const barraPortalRef = useRef<HTMLDivElement | null>(null);
  const painelTabelaSlotRef = useRef<HTMLDivElement | null>(null);
  const ultimoHtmlEmitidoRef = useRef<string | null>(null);

  useEffect(() => { setMenuListas(false); }, [barraFlutuante]);

  useEffect(() => {
    const slot = painelTabelaSlotRef.current;
    if (!mostrarPainelTabela || !slot) return;
    const barra = barraFlutuante ? barraPortalRef.current : null;
    let frame: number | null = null;
    const atualizar = () => {
      frame = null;
      atualizarPosicaoPainelTabela(slot, barra);
    };
    const agendar = () => {
      if (frame === null) frame = window.requestAnimationFrame(atualizar);
    };
    const observer = new ResizeObserver(agendar);
    observer.observe(slot);
    if (barra) observer.observe(barra);
    if (barraContainerRef.current) observer.observe(barraContainerRef.current);
    document.addEventListener("scroll", agendar, true);
    window.addEventListener("resize", agendar);
    atualizar();
    return () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("scroll", agendar, true);
      window.removeEventListener("resize", agendar);
      slot.style.removeProperty("--phanyx-table-dock-offset");
      slot.style.removeProperty("--phanyx-table-dock-height");
    };
  }, [barraFlutuante, mostrarPainelTabela, portalPronto]);

  const editor = useEditor({

    extensions: [
      // A área de escrita e a seta para baixo criam o parágrafo quando ele for usado.
      StarterKit.configure({ trailingNode: false }),
      EstilosListaPHANYX,
      CampoEscolhaPHANYX,
      AssinaturasContratoPHANYX,
      InicioAnexoPHANYX,

      PageBreakPHANYX.configure({
        textoRodape:
          previewRodape,

        textoCabecalhoLogo:
          previewCabecalhoLogo,

        textoPagina:
          previewPagina,
      }),


      PreviewVariaveisPHANYX.configure({
        valores: valoresPreviewVariaveis,
      }),

      LinhaDigitadaPHANYX,

      AssinaturaPreviewPHANYX.configure({
        assinaturaUrl:
          assinaturaDiretorUrl,

        responsavelNome,

        responsavelCargo,

        nomeInstituicao,

        cnpjInstituicao,

        campoVisual:
          campoVisualAssinatura,

        chaveVisual: chaveAssinaturaPreview,

        aoMoverBloco:
          onMoverBlocoAssinatura,
      }),

      Underline,
      TextStyle,
      FontFamily,
      FontSize,
      LineHeight,
      ...(modoTermo ? [ParagrafoTermoPHANYX] : []),
      Color,
      BackgroundColorPHANYX,

      TablePHANYX,
      TableRowPHANYX,
      RowResizePHANYX,
      FreeTablePositionPHANYX,
      TableHeaderPHANYX,
      TableCellPHANYX,

      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    content: conteudoParaHtmlSeguro(value) || "<p></p>",
    parseOptions: {
      preserveWhitespace: "full",
    },
    editorProps: {
      attributes: {
        class:
          "editor-template-phanyx relative text-[11pt] leading-[normal] outline-none",
      },
      handleKeyDown(view, event) {
        const selecao =
          view.state.selection;

        const { doc, schema, tr } = view.state;
        if (
          event.key === "ArrowDown" && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey &&
          selecao.empty && doc.lastChild?.type !== schema.nodes.paragraph &&
          selecao.eq(Selection.atEnd(doc)) && view.endOfTextblock("down")
        ) {
          tr.insert(doc.content.size, schema.nodes.paragraph.create({ textAlign: "left" }));
          tr.setSelection(Selection.atEnd(tr.doc));
          view.dispatch(tr.scrollIntoView());
          return true;
        }

        const tabelaSelecionadaComoObjeto =
          selecao instanceof
            NodeSelection &&
          selecao.node.type.name ===
            "table";

        if (
          tabelaSelecionadaComoObjeto &&
          (
            event.ctrlKey ||
            event.metaKey
          ) &&
          event.key
            .toLowerCase() ===
            "x"
        ) {
          event.preventDefault();
          event.stopPropagation();

          const domNo =
            view.nodeDOM(
              selecao.from
            );

          const elemento =
            domNo instanceof
              HTMLElement
              ? domNo
              : null;

          const tabelaDom =
            elemento instanceof
              HTMLTableElement
              ? elemento
              : elemento
                ?.querySelector(
                  "table"
                ) || null;

          if (
            tabelaDom &&
            navigator.clipboard
          ) {
            const html =
              tabelaDom.outerHTML;

            const texto =
              tabelaDom.innerText;

            if (
              typeof ClipboardItem !==
                "undefined" &&
              navigator.clipboard.write
            ) {
              void navigator.clipboard
                .write([
                  new ClipboardItem({
                    "text/html":
                      new Blob(
                        [html],
                        {
                          type:
                            "text/html",
                        }
                      ),

                    "text/plain":
                      new Blob(
                        [texto],
                        {
                          type:
                            "text/plain",
                        }
                      ),
                  }),
                ])
                .catch(() =>
                  navigator.clipboard
                    .writeText(
                      texto
                    )
                    .catch(
                      () => undefined
                    )
                );
            }
            else {
              void navigator.clipboard
                .writeText(
                  texto
                )
                .catch(
                  () => undefined
                );
            }
          }

          view.dispatch(
            view.state.tr
              .delete(
                selecao.from,
                selecao.to
              )
              .scrollIntoView()
          );

          ultimaPosicaoLinhaTabelaRef.current =
            null;

          ultimaPosicaoTabelaRef.current =
            null;

          ultimasPosicoesLinhasSelecionadasRef.current =
            [];

          setLinhaTabelaSelecionada(
            null
          );

          return true;
        }

        if (
          tabelaSelecionadaComoObjeto &&
          (
            event.key ===
              "Delete" ||
            event.key ===
              "Backspace"
          )
        ) {
          event.preventDefault();

          view.dispatch(
            view.state.tr
              .delete(
                selecao.from,
                selecao.to
              )
              .scrollIntoView()
          );

          ultimaPosicaoLinhaTabelaRef.current =
            null;

          ultimaPosicaoTabelaRef.current =
            null;

          ultimasPosicoesLinhasSelecionadasRef.current =
            [];

          setLinhaTabelaSelecionada(
            null
          );

          return true;
        }

        if (modoTermo && !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && (event.key === "Tab" || event.key === "Backspace")) {
          const {$from, empty} = view.state.selection;
          const emTabela = selecaoEstaDentroDeTabela(view.state);
          let emLista = false;
          for (let d=1; d<=$from.depth; d++) if (["listItem","taskItem","bulletList","orderedList","taskList"].includes($from.node(d).type.name)) emLista=true;
          // Preserve navegacao de tabela e atalhos nativos de lista.
          if (emTabela || emLista) return false;
          if (empty && $from.parentOffset===0 && ["paragraph","heading"].includes($from.parent.type.name)) {
            const ajuste = ajusteTeclaParagrafo(event.key,event.shiftKey,$from.parent.attrs);
            if (ajuste) {
              event.preventDefault();
              const selecaoOriginal = view.state.selection.getBookmark();
              const trRecuo = view.state.tr;
              for (const [chave, valor] of Object.entries(ajuste)) {
                if ($from.parent.attrs[chave] !== valor) trRecuo.setNodeAttribute($from.before(), chave, valor);
              }
              trRecuo.setSelection(selecaoOriginal.resolve(trRecuo.doc));
              view.dispatch(trRecuo.scrollIntoView());
              return true;
            }
          }
          // Fora do inicio, Backspace segue o ProseMirror; Shift+Tab nao insere espacos.
          if (event.key === "Tab" && event.shiftKey) return false;
        }
        if (event.key === "Tab") {
          if (
            selecaoEstaDentroDeTabela(
              view.state
            )
          ) {
            return false;
          }

          event.preventDefault();
          view.dispatch(
            view.state.tr.insertText(
              "    "
            )
          );
          return true;
        }

        return false;
      },

      handleDOMEvents: {
        mousedown(view, event) {
          const alvo =
            event.target instanceof
              HTMLElement
              ? event.target
              : null;

          /*
           * A alça mantém a tabela marcada como
           * objeto. Clique normal dentro do editor
           * devolve Ctrl+X ao texto/célula.
           */
          if (
            alvo?.closest(
              '[data-phanyx-table-move-handle="true"]'
            )
          ) {
            return false;
          }

          view.dom.removeAttribute(
            "data-phanyx-selected-table-pos"
          );

          return false;
        },

        cut(view, event) {
          const valorPosicao =
            view.dom.getAttribute(
              "data-phanyx-selected-table-pos"
            );

          if (
            valorPosicao ===
            null
          ) {
            return false;
          }

          const posicao =
            Number(
              valorPosicao
            );

          if (
            !Number.isInteger(
              posicao
            ) ||
            posicao < 0
          ) {
            view.dom.removeAttribute(
              "data-phanyx-selected-table-pos"
            );

            return false;
          }

          const tabela =
            view.state.doc.nodeAt(
              posicao
            );

          if (
            !tabela ||
            tabela.type.name !==
              "table"
          ) {
            view.dom.removeAttribute(
              "data-phanyx-selected-table-pos"
            );

            return false;
          }

          const domNo =
            view.nodeDOM(
              posicao
            );

          const elemento =
            domNo instanceof
              HTMLElement
              ? domNo
              : null;

          const tabelaDom =
            elemento instanceof
              HTMLTableElement
              ? elemento
              : elemento
                ?.querySelector(
                  "table"
                ) || null;

          if (
            event.clipboardData &&
            tabelaDom
          ) {
            event.clipboardData
              .setData(
                "text/html",
                tabelaDom.outerHTML
              );

            event.clipboardData
              .setData(
                "text/plain",
                tabelaDom.innerText
              );
          }

          event.preventDefault();

          view.dispatch(
            view.state.tr
              .delete(
                posicao,
                posicao +
                  tabela.nodeSize
              )
              .scrollIntoView()
          );

          view.dom.removeAttribute(
            "data-phanyx-selected-table-pos"
          );

          ultimaPosicaoLinhaTabelaRef.current =
            null;

          ultimaPosicaoTabelaRef.current =
            null;

          ultimasPosicoesLinhasSelecionadasRef.current =
            [];

          setLinhaTabelaSelecionada(
            null
          );

          return true;
        },
      },
    },
    onUpdate({
      editor,
      transaction,
    }) {
      /*
       * As quebras de página inseridas por paginarConteudo()
       * existem somente para desenhar as folhas A4 dentro do editor.
       *
       * Elas NÃO fazem parte do documento.
       *
       * Antes, editor.getHTML() persistia essas quebras automáticas
       * no template. Depois o PDF interpretava .phanyx-page-break
       * como "page-break-before: always", criando uma folha extra
       * mesmo quando todo o documento cabia em uma página.
       */
      if (
        transaction.getMeta(
          "phanyxPagination"
        )
      ) {
        return;
      }

      const html = removerQuebrasAutomaticasPaginacaoHtml(editor.getHTML());
      ultimoHtmlEmitidoRef.current = html;
      setResultadoLimpeza(null);
      onChange(html);
    },
  });

  /*
   * Atualiza os textos visuais dos PageBreaks quando o locale muda
   * sem recriar a instancia principal do TipTap.
   */
  useEffect(() => {
    if (
      !editor ||
      editor.isDestroyed
    ) {
      return;
    }

    const extensaoPageBreak =
      editor.extensionManager
        .extensions
        .find(
          (item) =>
            item.name ===
            "pageBreak"
        );

    if (extensaoPageBreak) {
      const opcoes =
        extensaoPageBreak.options as {
          textoRodape?: string;
          textoCabecalhoLogo?: string;
          textoPagina?: string;
        };

      opcoes.textoRodape =
        previewRodape;

      opcoes.textoCabecalhoLogo =
        previewCabecalhoLogo;

      opcoes.textoPagina =
        previewPagina;
    }

    const raiz =
      editor.view.dom;

    const pageBreaks =
      raiz.querySelectorAll<HTMLElement>(
        '[data-phanyx-page-break="true"]'
      );

    pageBreaks.forEach(
      (pageBreak) => {
        const paginaAnterior =
          Number(
            pageBreak.getAttribute(
              "data-pagina-anterior"
            ) || "1"
          );

        const paginaSeguinte =
          Number(
            pageBreak.getAttribute(
              "data-pagina-seguinte"
            ) ||
              String(
                paginaAnterior + 1
              )
          );

        const rodape =
          pageBreak.querySelector(
            ".phanyx-page-break__rodape"
          );

        const cabecalho =
          pageBreak.querySelector(
            ".phanyx-page-break__cabecalho"
          );

        const spansRodape =
          rodape?.querySelectorAll(
            "span"
          );

        if (
          spansRodape &&
          spansRodape.length >= 2
        ) {
          spansRodape[0].textContent =
            previewRodape;

          spansRodape[1].textContent =
            `${previewPagina} ${paginaAnterior}`;
        }

        const spansCabecalho =
          cabecalho?.querySelectorAll(
            "span"
          );

        if (
          spansCabecalho &&
          spansCabecalho.length >= 2
        ) {
          spansCabecalho[0].textContent =
            previewCabecalhoLogo;

          spansCabecalho[1].textContent =
            `${previewPagina} ${paginaSeguinte}`;
        }
      }
    );
  }, [
    editor,
    previewCabecalhoLogo,
    previewPagina,
    previewRodape,
  ]);


  /*
   * Atualiza somente a decoração visual da assinatura quando o
   * usuário arrasta/redimensiona o campo, sem recriar o TipTap a
   * cada mousemove.
   */
  /*
   * Atualiza somente as Decorations.
   * As tags {{...}} permanecem intactas
   * no HTML salvo pelo TipTap.
   */
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const dados = editor.storage[PreviewVariaveisPHANYX.name] as DadosPreviewVariaveisPHANYX;
    dados.valores = valoresPreviewVariaveis;

    editor.view.dispatch(editor.state.tr
      .setMeta("phanyxAtualizarPreviewVariaveis", true)
      .setMeta("addToHistory", false));
  }, [editor, valoresPreviewVariaveis]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;

    const dados = editor.storage[AssinaturaPreviewPHANYX.name] as DadosAssinaturaPreview;

    // A configuração da instituição pode chegar depois que o usuário começou a editar.
    Object.assign(dados, {
      assinaturaUrl: assinaturaDiretorUrl,
      responsavelNome,
      responsavelCargo,
      nomeInstituicao,
      cnpjInstituicao,
      campoVisual: campoVisualAssinatura,
      chaveVisual: chaveAssinaturaPreview,
      aoMoverBloco: onMoverBlocoAssinatura,
    } satisfies DadosAssinaturaPreview);

    const tr =
      editor.state.tr
        .setMeta("phanyxAtualizarAssinaturaPreview", true)
        .setMeta("addToHistory", false);

    editor.view.dispatch(tr);
  }, [
    editor,
    assinaturaDiretorUrl,
    responsavelNome,
    responsavelCargo,
    nomeInstituicao,
    cnpjInstituicao,
    campoVisualAssinatura,
    chaveAssinaturaPreview,
    onMoverBlocoAssinatura,
  ]);

  useEffect(() => {
    if (!editor) return;

    const novoConteudo = removerQuebrasAutomaticasPaginacaoHtml(conteudoParaHtmlSeguro(value));
    const atual = removerQuebrasAutomaticasPaginacaoHtml(editor.getHTML());

    // O retorno do onChange nao substitui o documento vivo nem sua selecao.
    // As quebras automaticas existem apenas na visualizacao das folhas.
    if (atual === novoConteudo || ultimoHtmlEmitidoRef.current === novoConteudo) return;
    // O formulario do termo sanitiza o HTML emitido antes de devolve-lo.
    // Comparar a mesma representacao evita substituir o documento vivo por seu eco.
    if (modoTermo && ultimoHtmlEmitidoRef.current !== null &&
        sanitizarConteudoTermo(ultimoHtmlEmitidoRef.current) === sanitizarConteudoTermo(novoConteudo) &&
        sanitizarConteudoTermo(atual) === sanitizarConteudoTermo(novoConteudo)) return;

    editor.commands.setContent(novoConteudo || "<p></p>", {
      emitUpdate: false,
      parseOptions: { preserveWhitespace: "full" },
    });
    setResultadoLimpeza(null);
    ultimoHtmlEmitidoRef.current = novoConteudo;
  }, [value, editor, modoTermo]);

  useEffect(() => {
    if (!editor || !inserirTextoRef) return;
    const inserir = (texto: string) => {
      if (editor.isDestroyed || !texto) return false;
      return editor.chain().focus(undefined, { scrollIntoView: false })
        .insertContent({ type: "text", text: texto }).run();
    };
    inserirTextoRef.current = inserir;
    return () => {
      if (inserirTextoRef.current === inserir) inserirTextoRef.current = null;
    };
  }, [editor, inserirTextoRef]);

  useEffect(() => {
    if (!editor) return;

    function limparFonte(valor: any) {
      return String(valor || "")
        .replaceAll('"', "")
        .replaceAll("'", "")
        .split(",")[0]
        .trim();
    }

    function atualizarSelecao() {
      setCorTextoSelecionado(obterCorTextoSelecionado(editor));
      const attrs = editor.getAttributes("textStyle");

      let fonte = limparFonte(attrs.fontFamily);
      let tamanho = tamanhoTemplateEmPontos(attrs.fontSize);

      const selection = window.getSelection();
      const ancora = selection?.anchorNode;
      const node = ancora && editor.view.dom.contains(ancora)
        ? ancora
        : editor.view.domAtPos(editor.state.selection.from).node;

      const elemento =
        node?.nodeType === Node.TEXT_NODE
          ? node.parentElement
          : (node as HTMLElement | null);

      const computed =
        elemento
          ? window.getComputedStyle(
            elemento
          )
          : null;

      if (computed) {
        if (!fonte) {
          fonte =
            limparFonte(
              computed.fontFamily
            );
        }

        if (!tamanho) {
          tamanho = tamanhoTemplateEmPontos(computed.fontSize);
        }
      }

      setFonteAtual(fonte || "");
      setTamanhoAtual(tamanho || "");

      const pesoFonte =
        String(
          computed?.fontWeight || ""
        ).toLowerCase();

      const pesoFonteNumerico =
        Number.parseInt(
          pesoFonte,
          10
        );

      const negritoVisual =
        pesoFonte === "bold" ||
        pesoFonte === "bolder" ||
        (
          Number.isFinite(
            pesoFonteNumerico
          ) &&
          pesoFonteNumerico >= 600
        );

      const italicoVisual =
        String(
          computed?.fontStyle || ""
        ).toLowerCase() === "italic";

      const sublinhadoVisual =
        String(
          computed?.textDecorationLine ||
          computed?.textDecoration ||
          ""
        )
          .toLowerCase()
          .includes("underline");
      const alinhamentoAtivo = (
        valor: string
      ) =>
        editor.isActive(
          "paragraph",
          {
            textAlign: valor,
          }
        ) ||
        editor.isActive(
          "heading",
          {
            textAlign: valor,
          }
        );

      const centro =
        alinhamentoAtivo("center");

      const direita =
        alinhamentoAtivo("right");

      const justificar =
        alinhamentoAtivo("justify");

      const esquerda =
        alinhamentoAtivo("left") ||
        (
          !centro &&
          !direita &&
          !justificar
        );

      setFormatacaoAtiva({
        negrito:
          editor.isActive("bold") ||
          negritoVisual,

        italico:
          editor.isActive("italic") ||
          italicoVisual,

        sublinhado:
          editor.isActive("underline") ||
          sublinhadoVisual,

        esquerda,

        centro,

        direita,

        justificar,

        titulo:
          editor.isActive(
            "heading",
            {
              level: 1,
            }
          ),

        subtitulo:
          editor.isActive(
            "heading",
            {
              level: 2,
            }
          ),

        lista:
          editor.isActive(
            "bulletList"
          ),
      });
    }

    editor.on("selectionUpdate", atualizarSelecao);
    editor.on("transaction", atualizarSelecao);
    const atualizarSelecaoDoDocumento = () => {
      const selecao = window.getSelection();
      if (selecao?.anchorNode && editor.view.dom.contains(selecao.anchorNode)) atualizarSelecao();
    };
    document.addEventListener("selectionchange", atualizarSelecaoDoDocumento);

    atualizarSelecao();

    return () => {
      editor.off("selectionUpdate", atualizarSelecao);
      editor.off("transaction", atualizarSelecao);
      document.removeEventListener("selectionchange", atualizarSelecaoDoDocumento);
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    let frame:
      number | null = null;

    const alturaUtilPx =
      mmParaPx(
        alturaUtilPaginaMm
      );

    function paginarConteudo() {
      frame = null;
      if (estaArrastandoRegua(editor)) return;

      const elementos =
        Array.from(
          editor.view.dom.children
        ) as HTMLElement[];

      const blocosDocumento: Array<{
        node: any;
        offset: number;
        index: number;
      }> = [];

      editor.state.doc.forEach(
        (
          node,
          offset,
          index
        ) => {
          blocosDocumento.push({
            node,
            offset,
            index,
          });
        }
      );

      /*
       * Todos os blocos visuais contam para a
       * pagina??o, inclusive par?grafos vazios.
       *
       * Isso ? necess?rio para que, ao pressionar
       * Enter durante a edi??o, o editor crie a
       * pr?xima folha assim que a ?rea ?til A4
       * for ultrapassada.
       */
      const quebrasAtuais:
        Array<{
          posicaoReal: number;
          posicaoLimpa: number;
          tamanho: number;
        }> = [];

      const quebrasDesejadas:
        Array<{
          posicao: number;
          paginaAnterior: number;
          paginaSeguinte: number;
        }> = [];

      let alturaPaginaAtual = 0;
      let posicaoSemQuebras = 0;
      let paginaAtual = 1;

      blocosDocumento.forEach(
        (
          {
            node,
            offset,
            index,
          },
          indiceBloco
        ) => {
          if (
            node.type.name ===
            "pageBreak"
          ) {
            quebrasAtuais.push({
              posicaoReal:
                offset,

              posicaoLimpa:
                posicaoSemQuebras,

              tamanho:
                node.nodeSize,
            });

            return;
          }

          const elemento =
            elementos[index];

          let alturaElemento = 0;

          if (elemento) {
            const retangulo =
              retanguloDocumento(elemento);

            const estilos =
              window.getComputedStyle(
                elemento
              );

            const margemSuperior =
              Number.parseFloat(
                estilos.marginTop || "0"
              ) || 0;

            const margemInferior =
              Number.parseFloat(
                estilos.marginBottom || "0"
              ) || 0;

            alturaElemento =
              retangulo.height +
              margemSuperior +
              margemInferior;
          }

          if (
            alturaPaginaAtual > 0 &&
            (node.type.name === InicioAnexoPHANYX.name ||
              alturaPaginaAtual + alturaElemento > alturaUtilPx)
          ) {
            quebrasDesejadas.push({
              posicao:
                posicaoSemQuebras,

              paginaAnterior:
                paginaAtual,

              paginaSeguinte:
                paginaAtual + 1,
            });

            paginaAtual += 1;
            alturaPaginaAtual = 0;
          }

          alturaPaginaAtual +=
            alturaElemento;

          posicaoSemQuebras +=
            node.nodeSize;
        }
      );

      setTotalPaginas(
        Math.max(
          paginaAtual,
          1
        )
      );

      setEspacoFinalPx(
        Math.max(
          0,
          alturaUtilPx -
          alturaPaginaAtual
        )
      );

      const posicoesAtuais =
        quebrasAtuais.map(
          (quebra) =>
            quebra.posicaoLimpa
        );

      const posicoesDesejadas =
        quebrasDesejadas.map(
          (quebra) =>
            quebra.posicao
        );

      const paginaçãoJaCorreta =
        posicoesAtuais.length ===
        posicoesDesejadas.length &&
        posicoesAtuais.every(
          (posicao, index) =>
            posicao ===
            posicoesDesejadas[
            index
            ]
        );

      if (paginaçãoJaCorreta) {
        return;
      }

      const tipoQuebra =
        editor.schema.nodes
          .pageBreak;

      if (!tipoQuebra) {
        return;
      }

      let transaction =
        editor.state.tr;

      for (
        let index =
          quebrasAtuais.length - 1;
        index >= 0;
        index -= 1
      ) {
        const quebra =
          quebrasAtuais[index];

        transaction =
          transaction.delete(
            quebra.posicaoReal,
            quebra.posicaoReal +
            quebra.tamanho
          );
      }

      for (
        let index =
          quebrasDesejadas.length -
          1;
        index >= 0;
        index -= 1
      ) {
        const quebra =
          quebrasDesejadas[index];

        transaction =
          transaction.insert(
            quebra.posicao,

            tipoQuebra.create({
              paginaAnterior:
                quebra.paginaAnterior,

              paginaSeguinte:
                quebra.paginaSeguinte,
            })
          );
      }

      transaction.setMeta(
        "addToHistory",
        false
      );

      transaction.setMeta(
        "phanyxPagination",
        true
      );

      editor.view.dispatch(
        transaction
      );
    }

    function agendarPaginacao() {
      if (frame !== null) {
        window.cancelAnimationFrame(
          frame
        );
      }

      frame =
        window.requestAnimationFrame(
          () => {
            frame =
              window.requestAnimationFrame(
                paginarConteudo
              );
          }
        );
    }

    function aoAlterarEditor({
      transaction,
    }: {
      transaction: any;
    }) {
      if (transaction.getMeta("phanyxPagination")) return;
      if (transaction.docChanged || transaction.getMeta("phanyxReguaFinalizada") || transaction.getMeta("phanyxAtualizarAssinaturaPreview") ||
          transaction.getMeta("phanyxAtualizarPreviewVariaveis")) {
        agendarPaginacao();
      }
    }

    editor.on(
      "transaction",
      aoAlterarEditor
    );

    window.addEventListener(
      "resize",
      agendarPaginacao
    );

    agendarPaginacao();

    return () => {
      editor.off(
        "transaction",
        aoAlterarEditor
      );

      window.removeEventListener(
        "resize",
        agendarPaginacao
      );

      if (frame !== null) {
        window.cancelAnimationFrame(
          frame
        );
      }
    };
  }, [
    editor,
    alturaUtilPaginaMm,
  ]);

  useEffect(() => {
    setPortalPronto(true);

    return () => {
      setPortalPronto(false);
    };
  }, []);

  useEffect(() => {
    if (!editor) {
      return;
    }

    const container =
      barraContainerRef.current;

    if (!container) {
      return;
    }

    let frame:
      number | null = null;

    /*
     * Dois limites diferentes impedem
     * a barra de ficar ligando e
     * desligando no mesmo ponto.
     */
    const LIMITE_PARA_MOSTRAR = 180;
    const LIMITE_PARA_ESCONDER = 60;

    function atualizarBarra() {
      frame = null;

      const retangulo =
        container.getBoundingClientRect();

      const estavaFlutuando =
        barraFlutuanteRef.current;

      let deveFlutuar =
        estavaFlutuando;

      /*
       * A barra começa a flutuar somente
       * depois que o começo do editor
       * saiu da tela e ainda existe uma
       * boa área do editor abaixo.
       */
      if (!estavaFlutuando) {
        deveFlutuar =
          retangulo.top <= -8 &&
          retangulo.bottom >
          LIMITE_PARA_MOSTRAR;
      }

      /*
       * Depois de aberta, ela só fecha
       * quando o editor realmente acabou
       * ou quando voltamos ao topo.
       */
      if (
        estavaFlutuando &&
        (
          retangulo.top > -8 ||
          retangulo.bottom <=
          LIMITE_PARA_ESCONDER
        )
      ) {
        deveFlutuar = false;
      }

      if (
        deveFlutuar !==
        estavaFlutuando
      ) {
        barraFlutuanteRef.current =
          deveFlutuar;

        setBarraFlutuante(
          deveFlutuar
        );
      }

      if (!deveFlutuar) {
        return;
      }

      const esquerda =
        Math.max(
          Math.round(
            retangulo.left
          ),
          8
        );

      const larguraDisponivel =
        Math.max(
          320,
          window.innerWidth -
          esquerda -
          8
        );

      const largura =
        Math.max(
          320,
          Math.floor(
            Math.min(
              retangulo.width,
              larguraDisponivel
            )
          )
        );

      setBarraMedidas(
        (medidasAtuais) => {
          const mesmaEsquerda =
            Math.abs(
              medidasAtuais.left -
              esquerda
            ) < 2;

          const mesmaLargura =
            Math.abs(
              medidasAtuais.width -
              largura
            ) < 2;

          if (
            mesmaEsquerda &&
            mesmaLargura
          ) {
            return medidasAtuais;
          }

          return {
            left: esquerda,
            width: largura,
          };
        }
      );
    }

    function agendarAtualizacao() {
      if (frame !== null) {
        window.cancelAnimationFrame(
          frame
        );
      }

      frame =
        window.requestAnimationFrame(
          atualizarBarra
        );
    }

    /*
     * O true captura também a rolagem
     * interna do painel administrativo.
     */
    document.addEventListener(
      "scroll",
      agendarAtualizacao,
      true
    );

    window.addEventListener(
      "resize",
      agendarAtualizacao
    );

    const observadorTamanho =
      new ResizeObserver(
        agendarAtualizacao
      );

    observadorTamanho.observe(
      container
    );

    agendarAtualizacao();

    return () => {
      document.removeEventListener(
        "scroll",
        agendarAtualizacao,
        true
      );

      window.removeEventListener(
        "resize",
        agendarAtualizacao
      );

      observadorTamanho.disconnect();

      if (frame !== null) {
        window.cancelAnimationFrame(
          frame
        );
      }
    };
  }, [editor]);


  useEffect(() => {
    if (!editor) {
      return;
    }

    const reaplicarDestaque =
      () => {
        const posicoes =
          ultimasPosicoesLinhasSelecionadasRef.current;

        if (
          posicoes.length ===
          0
        ) {
          return;
        }

        window.requestAnimationFrame(
          () =>
            aplicarDestaqueLinhasPersistentesPHANYX(
              editor.view,
              posicoes
            )
        );
      };

    editor.on(
      "transaction",
      reaplicarDestaque
    );

    return () => {
      editor.off(
        "transaction",
        reaplicarDestaque
      );
    };
  }, [editor]);

  if (!editor) return null;

  function classeBotaoFormatacao(
    ativo: boolean
  ) {
    return [
      "rounded-xl",
      "border",
      "px-3",
      "py-2",
      "text-sm",
      "transition",

      ativo
        ? "phanyx-toolbar-ativo font-bold"
        : "border-slate-300 bg-white text-slate-900 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-800",
    ].join(" ");
  }

  function publicarConteudoEditor() {
    const html = removerQuebrasAutomaticasPaginacaoHtml(editor.getHTML());
    ultimoHtmlEmitidoRef.current = html;
    onChange(html);
  }

  function sincronizarTabela() {
    publicarConteudoEditor();
  }

  function limparLinhasVaziasDoFim() {
    if (!editor.isEditable) return;
    const transacao = limparFimModelo(editor.state);
    if (transacao) editor.view.dispatch(transacao);
    setResultadoLimpeza(transacao ? "endCleaned" : "endAlreadyClean");
  }

  function selecionarLinhaTabelaPersistente(
    event: any
  ) {
    const target =
      event.target;

    if (
      !(target instanceof HTMLElement)
    ) {
      return;
    }

    const celula =
      target.closest(
        "td, th"
      ) as HTMLTableCellElement | null;

    if (
      !celula ||
      !editor.view.dom.contains(
        celula
      )
    ) {
      return;
    }

    const tabela =
      celula.closest(
        "table"
      ) as HTMLTableElement | null;

    if (!tabela) {
      return;
    }

    const shiftPressionado =
      Boolean(
        event.shiftKey
      );

    /*
     * O clique normal do TipTap precisa terminar primeiro.
     * Só depois lemos editor.state.selection, que então
     * já aponta para a célula realmente clicada.
     */
    window.requestAnimationFrame(
      () => {
        const posicaoLinha =
          obterPosicaoLinhaAtualPHANYX(
            editor.state
          );

        const posicaoTabela =
          obterPosicaoTabelaAtualPHANYX(
            editor.state
          );

        if (
          posicaoLinha === null ||
          posicaoTabela === null
        ) {
          return;
        }

        const posicoesDaTabela =
          obterPosicoesLinhasTabelaPorPosicaoPHANYX(
            editor.state,
            posicaoTabela,
            false
          );

        const indiceLinha =
          posicoesDaTabela.indexOf(
            posicaoLinha
          );

        if (
          indiceLinha < 0
        ) {
          return;
        }

        const mesmaTabela =
          ultimaPosicaoTabelaRef.current ===
          posicaoTabela;

        const anteriores =
          mesmaTabela
            ? ultimasPosicoesLinhasSelecionadasRef.current
            : [];

        let selecionadas =
          [posicaoLinha];

        if (
          shiftPressionado &&
          mesmaTabela
        ) {
          selecionadas =
            Array.from(
              new Set([
                ...anteriores,
                posicaoLinha,
              ])
            );
        }

        ultimaPosicaoLinhaTabelaRef.current =
          posicaoLinha;

        ultimaPosicaoTabelaRef.current =
          posicaoTabela;

        ultimasPosicoesLinhasSelecionadasRef.current =
          selecionadas;

        /*
         * Remove qualquer marca anterior e aplica a nova
         * seleção visual somente nas linhas desta tabela.
         */
        editor.view.dom
          .querySelectorAll(
            ".phanyx-row-selected"
          )
          .forEach(
            (
              elemento: Element
            ) => {
              elemento.classList.remove(
                "phanyx-row-selected"
              );
            }
          );

        const linhasDom =
          Array.from(
            tabela.rows
          );

        for (
          const posicaoSelecionada
          of selecionadas
        ) {
          const indice =
            posicoesDaTabela.indexOf(
              posicaoSelecionada
            );

          if (
            indice >= 0 &&
            linhasDom[indice]
          ) {
            linhasDom[
              indice
            ].classList.add(
              "phanyx-row-selected"
            );
          }
        }

        setLinhaTabelaSelecionada({
          indice:
            indiceLinha + 1,

          total:
            posicoesDaTabela.length,

          quantidade:
            selecionadas.length,
        });
      }
    );
  }

  function memorizarContextoTabela() {
    const posicaoLinha =
      obterPosicaoLinhaAtualPHANYX(
        editor.state
      );

    const posicaoTabela =
      obterPosicaoTabelaAtualPHANYX(
        editor.state
      );

    if (
      posicaoLinha !== null
    ) {
      ultimaPosicaoLinhaTabelaRef.current =
        posicaoLinha;
    }

    if (
      posicaoTabela !== null
    ) {
      ultimaPosicaoTabelaRef.current =
        posicaoTabela;
    }

    const selecionadas =
      obterPosicoesLinhasSelecionadasPHANYX(
        editor.state
      );

    if (
      selecionadas.length >
      0
    ) {
      ultimasPosicoesLinhasSelecionadasRef.current =
        selecionadas;
    }
  }

  function inserirNovaTabela() {
    const rows =
      Math.min(
        30,
        Math.max(
          1,
          Number(linhasNovaTabela) || 1
        )
      );

    const cols =
      Math.min(
        12,
        Math.max(
          1,
          Number(colunasNovaTabela) || 1
        )
      );

    editor
      .chain()
      .focus()
      .insertTable({
        rows,
        cols,
        withHeaderRow:
          novaTabelaComCabecalho,
      })
      .run();

    sincronizarTabela();
  }

  function executarComandoTabela(
    executar: () => boolean
  ) {
    executar();
    sincronizarTabela();
  }

  function aplicarAtributoCelulaTabela(
    atributo: string,
    valor: string | null
  ) {
    editor
      .chain()
      .focus()
      .setCellAttribute(
        atributo,
        valor
      )
      .run();

    sincronizarTabela();
  }





  function selecionarTabelaComoObjetoPHANYX() {
    const posicao =
      ultimaPosicaoTabelaRef.current ??
      obterPosicaoTabelaAtualPHANYX(
        editor.state
      );

    if (
      posicao === null
    ) {
      return;
    }

    const tabela =
      editor.state.doc.nodeAt(
        posicao
      );

    if (
      !tabela ||
      tabela.type.name !==
        "table"
    ) {
      return;
    }

    editor.view.dom.setAttribute(
      "data-phanyx-selected-table-pos",
      String(posicao)
    );

    editor.view.dispatch(
      editor.state.tr
        .setSelection(
          NodeSelection.create(
            editor.state.doc,
            posicao
          )
        )
        .scrollIntoView()
    );

    editor.view.focus();
  }

  function excluirTabelaAtualPHANYX() {
    const selecao =
      editor.state.selection;

    if (
      selecao instanceof
        NodeSelection &&
      selecao.node.type.name ===
        "table"
    ) {
      editor.view.dispatch(
        editor.state.tr
          .delete(
            selecao.from,
            selecao.to
          )
          .scrollIntoView()
      );
    }
    else {
      const posicao =
        ultimaPosicaoTabelaRef.current ??
        obterPosicaoTabelaAtualPHANYX(
          editor.state
        );

      if (
        posicao === null
      ) {
        return;
      }

      const tabela =
        editor.state.doc.nodeAt(
          posicao
        );

      if (
        !tabela ||
        tabela.type.name !==
          "table"
      ) {
        return;
      }

      editor.view.dispatch(
        editor.state.tr
          .delete(
            posicao,
            posicao +
              tabela.nodeSize
          )
          .scrollIntoView()
      );
    }

    editor.view.dom.removeAttribute(
      "data-phanyx-selected-table-pos"
    );

    ultimaPosicaoLinhaTabelaRef.current =
      null;

    ultimaPosicaoTabelaRef.current =
      null;

    ultimasPosicoesLinhasSelecionadasRef.current =
      [];

    setLinhaTabelaSelecionada(
      null
    );

    editor.view.focus();
  }

  function obterEstadoPosicaoLivreTabela() {
    const posicao =
      ultimaPosicaoTabelaRef.current ??
      obterPosicaoTabelaAtualPHANYX(
        editor.state
      );

    if (
      posicao === null
    ) {
      return {
        modo: "flow" as
          | "flow"
          | "free",
        x: 0,
        y: 0,
      };
    }

    const tabela =
      editor.state.doc.nodeAt(
        posicao
      );

    if (
      !tabela ||
      tabela.type?.name !==
        "table"
    ) {
      return {
        modo: "flow" as
          | "flow"
          | "free",
        x: 0,
        y: 0,
      };
    }

    return {
      modo:
        tabela.attrs
          ?.tableMode ===
        "free"
          ? "free" as const
          : "flow" as const,

      x:
        Math.max(
          0,
          Number(
            tabela.attrs
              ?.tableX
          ) || 0
        ),

      y:
        Math.max(
          0,
          Number(
            tabela.attrs
              ?.tableY
          ) || 0
        ),
    };
  }

  function atualizarPosicaoLivreTabela(
    parcial: {
      tableMode?:
        | "flow"
        | "free";
      tableX?: number;
      tableY?: number;
    }
  ) {
    const posicao =
      ultimaPosicaoTabelaRef.current ??
      obterPosicaoTabelaAtualPHANYX(
        editor.state
      );

    if (
      posicao === null
    ) {
      return;
    }

    const tabela =
      editor.state.doc.nodeAt(
        posicao
      );

    if (
      !tabela ||
      tabela.type?.name !==
        "table"
    ) {
      return;
    }

    const proximos = {
      ...tabela.attrs,
      ...parcial,
    };

    if (
      parcial.tableMode ===
        "free" &&
      tabela.attrs
        ?.tableMode !==
        "free"
    ) {
      const domNo =
        editor.view.nodeDOM(
          posicao
        );

      const wrapper =
        domNo instanceof
        HTMLElement
          ? domNo
          : null;

      const tabelaDom =
        wrapper instanceof
        HTMLTableElement
          ? wrapper
          : wrapper
            ?.querySelector(
              "table"
            ) || null;

      if (
        tabelaDom
      ) {
        const editorRect =
          retanguloDocumento(editor.view.dom);

        const tabelaRect =
          retanguloDocumento(tabelaDom);

        proximos.tableX =
          Math.max(
            0,
            Math.round(
              tabelaRect.left -
                editorRect.left
            )
          );

        proximos.tableY =
          Math.max(
            0,
            Math.round(
              tabelaRect.top -
                editorRect.top
            )
          );
      }
    }

    editor.view.dispatch(
      editor.state.tr
        .setNodeMarkup(
          posicao,
          undefined,
          proximos
        )
    );
  }

  function alterarAlturaLinhasTabela(
    modo:
      | "atual"
      | "selecionadas"
      | "todas"
      | "semCabecalho",
    automatico = false
  ) {
    const posicaoLinhaAtual =
      obterPosicaoLinhaAtualPHANYX(
        editor.state
      );

    const posicaoTabelaAtual =
      obterPosicaoTabelaAtualPHANYX(
        editor.state
      );

    let posicoes:
      number[] = [];

    if (
      modo === "atual"
    ) {
      const posicao =
        ultimaPosicaoLinhaTabelaRef.current ??
        posicaoLinhaAtual;

      posicoes =
        posicao === null
          ? []
          : [posicao];
    }
    else if (
      modo ===
      "selecionadas"
    ) {
      const persistentes =
        ultimasPosicoesLinhasSelecionadasRef.current;

      const selecionadasAtuais =
        obterPosicoesLinhasSelecionadasPHANYX(
          editor.state
        );

      posicoes =
        persistentes.length >
        1
          ? persistentes
          : selecionadasAtuais.length >
            0
            ? selecionadasAtuais
            : persistentes;
    }
    else {
      const posicaoTabela =
        ultimaPosicaoTabelaRef.current ??
        posicaoTabelaAtual;

      posicoes =
        obterPosicoesLinhasTabelaPorPosicaoPHANYX(
          editor.state,
          posicaoTabela,
          modo ===
            "semCabecalho"
        );
    }

    const alturaNumero =
      Math.max(
        20,
        Math.min(
          500,
          Number(
            alturaCelulaTabela
          ) || 32
        )
      );

    const valor =
      automatico
        ? null
        : String(
            alturaNumero
          ) + "px";

    const alterou =
      aplicarAlturaLinhasPHANYX(
        editor,
        posicoes,
        valor
      );

    if (alterou) {
      sincronizarTabela();
    }

    window.requestAnimationFrame(
      () =>
        aplicarDestaqueLinhasPersistentesPHANYX(
          editor.view,
          ultimasPosicoesLinhasSelecionadasRef.current
        )
    );
  }


  function aplicarFonteDigitada(valor: string) {
    if (!editor) return false;
    const nome = nomeFonteValido(valor);
    if (!nome) return false;
    const fonte = FONTES_WINDOWS.find(f => f.toLowerCase() === nome.toLowerCase()) || nome;
    if (!editor.chain().focus(undefined, { scrollIntoView: false }).setFontFamily(fonte).run()) return false;
    setFonteAtual(fonte); setFonteDigitada(null); setListaFontesAberta(false);
    publicarConteudoEditor();
    return true;
  }

  function aplicarEstiloLista(estilo: EstiloLista) {
    if (!editor) return;
    const node = estilo.tipo === "bullet" ? "bulletList" : "orderedList";
    const chain = editor.chain().focus(undefined, { scrollIntoView: false });
    if (!editor.isActive(node)) {
      if (estilo.tipo === "bullet") chain.toggleBulletList();
      else chain.toggleOrderedList();
    }
    if (chain.updateAttributes(node, { phanyxListStyle: estilo.valor }).run()) publicarConteudoEditor();
    setMenuListas(false);
  }

  function copiarFormatacao() {
    if (!editor) return;
    const attrs = editor.getAttributes("textStyle");
    setPincel({ attrs: { fontFamily: attrs.fontFamily || fonteAtual || null, fontSize: attrs.fontSize || (tamanhoAtual ? `${tamanhoAtual}pt` : null), color: corTextoSelecionado || attrs.color || null, backgroundColor: attrs.backgroundColor || null }, bold: formatacaoAtiva.negrito, italic: formatacaoAtiva.italico, underline: formatacaoAtiva.sublinhado, strike: editor.isActive("strike") });
  }

  function aplicarFormatacaoCopiada() {
    if (!editor || !pincel || editor.state.selection.empty) return;
    const chain = editor.chain().focus(undefined, { scrollIntoView: false }).unsetMark("textStyle").setMark("textStyle", pincel.attrs);
    if (pincel.bold) chain.setBold(); else chain.unsetBold();
    if (pincel.italic) chain.setItalic(); else chain.unsetItalic();
    if (pincel.underline) chain.setUnderline(); else chain.unsetUnderline();
    if (pincel.strike) chain.setStrike(); else chain.unsetStrike();
    if (chain.run()) publicarConteudoEditor();
  }

  function renderizarPainelTabela() {
    const estadoPosicaoLivreTabela = obterEstadoPosicaoLivreTabela();
    return (
      <aside className="phanyx-table-tools-panel phanyx-editor-table-dock rounded-2xl border border-slate-300 bg-white p-3 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white" aria-label={tToolbar("table.button")}
        onMouseDownCapture={event => {
          memorizarContextoTabela();
          // Preserve a seleção de células sem bloquear campos de entrada.
          if ((event.target as Element).closest("button")) event.preventDefault();
        }}
        onKeyDown={event => { if (event.key === "Escape") setMostrarPainelTabela(false); }}>
        <div className="phanyx-editor-table-dock-header mb-3 flex items-center justify-between gap-2 border-b border-slate-300 pb-2 dark:border-slate-700">
          <strong className="text-sm">{tToolbar("table.button")}</strong>
          <button type="button" className={classeBotaoFormatacao(false)} aria-label={fecharPainelTabela} title={fecharPainelTabela} onClick={() => setMostrarPainelTabela(false)}>×</button>
        </div>
                  {!editor.isActive("table") ? (
                    <div className="space-y-3">
                      <div className="text-sm font-black">
                        {tToolbar(
                          "table.insertTitle"
                        )}
                      </div>

                      <div className="flex flex-wrap items-end gap-3">
                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.rows"
                            )}
                          </span>

                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={
                              linhasNovaTabela
                            }
                            onChange={(event) =>
                              setLinhasNovaTabela(
                                Number(
                                  event.target
                                    .value
                                )
                              )
                            }
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </label>

                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.columns"
                            )}
                          </span>

                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={
                              colunasNovaTabela
                            }
                            onChange={(event) =>
                              setColunasNovaTabela(
                                Number(
                                  event.target
                                    .value
                                )
                              )
                            }
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </label>

                        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700">
                          <input
                            type="checkbox"
                            checked={
                              novaTabelaComCabecalho
                            }
                            onChange={(event) =>
                              setNovaTabelaComCabecalho(
                                event.target
                                  .checked
                              )
                            }
                          />

                          {tToolbar(
                            "table.headerRow"
                          )}
                        </label>

                        <button
                          type="button"
                          onClick={
                            inserirNovaTabela
                          }
                          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                        >
                          {tToolbar(
                            "table.insert"
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-black">
                            {tToolbar(
                              "table.editTitle"
                            )}
                          </div>

                          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {tToolbar(
                              "table.resizeHelp"
                            )}
                          </div>
                        </div>

                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .addColumnBefore()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.addColumnBefore"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .addColumnAfter()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.addColumnAfter"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .deleteColumn()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.deleteColumn"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .addRowBefore()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.addRowBefore"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .addRowAfter()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.addRowAfter"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .deleteRow()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.deleteRow"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .mergeCells()
                            )
                          }
                          disabled={
                            !editor.can()
                              .mergeCells()
                          }
                          className={[
                            classeBotaoFormatacao(false),
                            !editor.can()
                              .mergeCells()
                              ? "cursor-not-allowed opacity-50"
                              : "",
                          ].join(" ")}
                        >
                          {tToolbar(
                            "table.mergeCells"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .splitCell()
                            )
                          }
                          disabled={
                            !editor.can()
                              .splitCell()
                          }
                          className={[
                            classeBotaoFormatacao(false),
                            !editor.can()
                              .splitCell()
                              ? "cursor-not-allowed opacity-50"
                              : "",
                          ].join(" ")}
                        >
                          {tToolbar(
                            "table.splitCell"
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            executarComandoTabela(
                              () =>
                                editor.commands
                                  .toggleHeaderRow()
                            )
                          }
                          className={classeBotaoFormatacao(false)}
                        >
                          {tToolbar(
                            "table.toggleHeaderRow"
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 md:grid-cols-2 xl:grid-cols-4 dark:border-slate-800">
                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.cellBackground"
                            )}
                          </span>

                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              defaultValue="#ffffff"
                              onChange={(event) =>
                                aplicarAtributoCelulaTabela(
                                  "backgroundColor",
                                  event.target.value
                                )
                              }
                              className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white dark:border-slate-700"
                            />

                            <button
                              type="button"
                              onClick={() =>
                                aplicarAtributoCelulaTabela(
                                  "backgroundColor",
                                  "#ffffff"
                                )
                              }
                              className="rounded-lg border border-slate-300 px-2 py-2 text-[11px] font-bold dark:border-slate-700"
                            >
                              {tToolbar(
                                "table.clearBackground"
                              )}
                            </button>
                          </div>
                        </label>

                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.borderStyle"
                            )}
                          </span>

                          <select
                            defaultValue="solid"
                            onChange={(event) =>
                              aplicarAtributoCelulaTabela(
                                "borderStyle",
                                event.target.value
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <option value="solid">
                              {tToolbar(
                                "table.borderSolid"
                              )}
                            </option>
                            <option value="dashed">
                              {tToolbar(
                                "table.borderDashed"
                              )}
                            </option>
                            <option value="dotted">
                              {tToolbar(
                                "table.borderDotted"
                              )}
                            </option>
                            <option value="double">
                              {tToolbar(
                                "table.borderDouble"
                              )}
                            </option>
                            <option value="none">
                              {tToolbar(
                                "table.borderNone"
                              )}
                            </option>
                          </select>
                        </label>

                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.borderWidth"
                            )}
                          </span>

                          <select
                            defaultValue="1px"
                            onChange={(event) =>
                              aplicarAtributoCelulaTabela(
                                "borderWidth",
                                event.target.value
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <option value="0px">0</option>
                            <option value="1px">1 px</option>
                            <option value="2px">2 px</option>
                            <option value="3px">3 px</option>
                            <option value="4px">4 px</option>
                          </select>
                        </label>

                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.borderColor"
                            )}
                          </span>

                          <input
                            type="color"
                            defaultValue="#94a3b8"
                            onChange={(event) =>
                              aplicarAtributoCelulaTabela(
                                "borderColor",
                                event.target.value
                              )
                            }
                            className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white dark:border-slate-700"
                          />
                        </label>

                        <label className="text-xs font-semibold">
                          <span className="mb-1 block">
                            {tToolbar(
                              "table.verticalAlign"
                            )}
                          </span>

                          <select
                            defaultValue="top"
                            onChange={(event) =>
                              aplicarAtributoCelulaTabela(
                                "verticalAlign",
                                event.target.value
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <option value="top">
                              {tToolbar(
                                "table.alignTop"
                              )}
                            </option>
                            <option value="middle">
                              {tToolbar(
                                "table.alignMiddle"
                              )}
                            </option>
                            <option value="bottom">
                              {tToolbar(
                                "table.alignBottom"
                              )}
                            </option>
                          </select>
                        </label>

                        <div className="rounded-xl border border-slate-200 p-3 md:col-span-2 xl:col-span-4 dark:border-slate-800">
                          <div className="mb-2">
                            {linhaTabelaSelecionada ? (
                              <div className="inline-flex rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-black text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200">
                                {linhaTabelaSelecionada.quantidade > 1
                                  ? tToolbar(
                                      "table.selectedRows",
                                      {
                                        count:
                                          linhaTabelaSelecionada.quantidade,
                                      }
                                    )
                                  : tToolbar(
                                      "table.selectedRow",
                                      {
                                        row:
                                          linhaTabelaSelecionada.indice,
                                        total:
                                          linhaTabelaSelecionada.total,
                                      }
                                    )}
                              </div>
                            ) : (
                              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {tToolbar(
                                  "table.selectRowHelp"
                                )}
                              </div>
                            )}
                          </div>


                          <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                            <div className="mb-2 text-xs font-black text-slate-800 dark:text-slate-100">
                              {tToolbar(
                                "table.positionMode"
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onMouseDown={
                                  memorizarContextoTabela
                                }
                                onClick={() =>
                                  atualizarPosicaoLivreTabela(
                                    {
                                      tableMode:
                                        "flow",
                                    }
                                  )
                                }
                                className={classeBotaoFormatacao(
                                  estadoPosicaoLivreTabela.modo ===
                                    "flow"
                                )}
                              >
                                {tToolbar(
                                  "table.flowMode"
                                )}
                              </button>

                              <button
                                type="button"
                                onMouseDown={
                                  memorizarContextoTabela
                                }
                                onClick={() =>
                                  atualizarPosicaoLivreTabela(
                                    {
                                      tableMode:
                                        "free",
                                    }
                                  )
                                }
                                className={classeBotaoFormatacao(
                                  estadoPosicaoLivreTabela.modo ===
                                    "free"
                                )}
                              >
                                {tToolbar(
                                  "table.freeMode"
                                )}
                              </button>

                              {estadoPosicaoLivreTabela.modo ===
                                "free" && (
                                <>
                                  <label className="flex items-center gap-1 text-[11px] font-bold">
                                    <span>
                                      {tToolbar(
                                        "table.positionX"
                                      )}
                                    </span>

                                    <input
                                      type="number"
                                      min={0}
                                      value={
                                        estadoPosicaoLivreTabela.x
                                      }
                                      onMouseDown={
                                        memorizarContextoTabela
                                      }
                                      onChange={(event) =>
                                        atualizarPosicaoLivreTabela(
                                          {
                                            tableX:
                                              Math.max(
                                                0,
                                                Number(
                                                  event
                                                    .target
                                                    .value
                                                ) || 0
                                              ),
                                          }
                                        )
                                      }
                                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    />
                                  </label>

                                  <label className="flex items-center gap-1 text-[11px] font-bold">
                                    <span>
                                      {tToolbar(
                                        "table.positionY"
                                      )}
                                    </span>

                                    <input
                                      type="number"
                                      min={0}
                                      value={
                                        estadoPosicaoLivreTabela.y
                                      }
                                      onMouseDown={
                                        memorizarContextoTabela
                                      }
                                      onChange={(event) =>
                                        atualizarPosicaoLivreTabela(
                                          {
                                            tableY:
                                              Math.max(
                                                0,
                                                Number(
                                                  event
                                                    .target
                                                    .value
                                                ) || 0
                                              ),
                                          }
                                        )
                                      }
                                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    />
                                  </label>

                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                    ✥{" "}
                                    {tToolbar(
                                      "table.moveTableHelp"
                                    )}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>


                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onMouseDown={
                                memorizarContextoTabela
                              }
                              onClick={
                                selecionarTabelaComoObjetoPHANYX
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.selectTableObject"
                              )}
                            </button>

                            <button
                              type="button"
                              onMouseDown={
                                memorizarContextoTabela
                              }
                              onClick={
                                excluirTabelaAtualPHANYX
                              }
                              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-black text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                            >
                              {tToolbar(
                                "table.deleteTable"
                              )}
                            </button>

                            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              {tToolbar(
                                "table.deleteTableShortcutHelp"
                              )}
                            </span>
                          </div>

<div className="flex flex-wrap items-end gap-3">
                            <label className="text-xs font-semibold">
                              <span className="mb-1 block">
                                {tToolbar(
                                  "table.rowHeight"
                                )}
                              </span>

                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={20}
                                  max={500}
                                  value={
                                    alturaCelulaTabela
                                  }
                                  onMouseDown={memorizarContextoTabela}
                                  onChange={(event) =>
                                    setAlturaCelulaTabela(
                                      Number(
                                        event.target
                                          .value
                                      )
                                    )
                                  }
                                  className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                                />

                                <span className="text-[11px] font-bold">
                                  px
                                </span>
                              </div>
                            </label>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "atual"
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.applyCurrentRow"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "selecionadas"
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.applySelectedRows"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "todas"
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.applyAllRows"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "semCabecalho"
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.applyAllExceptHeader"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "atual",
                                  true
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.autoCurrentRow"
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                alterarAlturaLinhasTabela(
                                  "todas",
                                  true
                                )
                              }
                              className={classeBotaoFormatacao(false)}
                            >
                              {tToolbar(
                                "table.autoAllRows"
                              )}
                            </button>
                          </div>

                          <p className="phanyx-table-help-strong mt-2 text-[11px] font-semibold leading-relaxed">
                            {tToolbar(
                              "table.rowResizeHelp"
                            )}
                          </p>
                        </div>
                      </div>

                      <p className="phanyx-table-help-strong text-[11px] font-semibold leading-relaxed">
                        {tToolbar(
                          "table.alignmentHelp"
                        )}
                      </p>
                    </div>
                  )}
      </aside>
    );
  }

  function renderizarFerramentas() {

    return (
      <div
        className={"phanyx-editor-toolbar border-b border-slate-700 bg-slate-800 p-3" + (modoTermo ? " phanyx-toolbar-termo" : "")}
        onMouseDownCapture={(event) => {
          // Botoes preservam a selecao; selects e cores mantem a interacao nativa.
          if ((event.target as Element).closest("button")) event.preventDefault();
        }}
      >
        <div className="flex flex-wrap gap-2">
          <div
            className="relative z-40 w-full border-b border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="mb-2 text-xs font-black uppercase tracking-[0.18em] text-slate-950 dark:text-white">
              {tToolbar("main.title")}
            </div>
            <div className="flex flex-wrap gap-2">
              {modoTermo && <FerramentaParagrafoTermo editor={editor} />}
              {!modoTermo && <div className="flex flex-wrap items-center gap-2">
                  <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-600"
                    onClick={() => editor.chain().focus().insertContent({
                      type: CampoEscolhaPHANYX.name,
                      attrs: { config: {
                        id: crypto.randomUUID(),
                        pergunta: tCampos("question"),
                        opcoes: [tCampos("allow"), tCampos("decline")],
                        obrigatoria: true,
                        estilo: "parenteses",
                      } },
                    }).run()}>
                    {tCampos("addChoice")}
                  </button>
                  <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-600"
                    disabled={duasVias}
                    onClick={() => aoAdicionarAnexo ? aoAdicionarAnexo() : editor.chain().focus("end").insertContent([
                      { type: InicioAnexoPHANYX.name },
                      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: tCampos("annexTitle") }] },
                      { type: "paragraph" },
                    ]).run()}>
                    {tCampos("addAnnex")}
                  </button>
                  {contratoAcademico && <button type="button" className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-50 dark:border-slate-600"
                    disabled={(documentoCompleto ?? value).includes(ATRIBUTO_ASSINATURAS_CONTRATO)}
                    onClick={() => editor.chain().focus().insertContent({
                      type: AssinaturasContratoPHANYX.name,
                      attrs: { config: CONFIG_ASSINATURAS_PADRAO },
                    }).run()}>
                    {tCampos("signatureBlock")}
                  </button>}
              </div>}

              <div className="relative min-w-[180px]">
                <div className="flex max-w-full items-center rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950">
                  <input ref={campoFonteRef} type="text" value={fonteDigitada ?? fonteAtual} placeholder={tToolbar("main.font")}
                    title={ferramentas[1]} aria-label={ferramentas[1]} maxLength={100} spellCheck={false} autoComplete="off"
                    style={{ fontFamily: fonteAtual || "inherit" }}
                    className="h-10 w-36 min-w-0 rounded-l-xl bg-transparent px-2 text-sm text-slate-950 dark:text-white"
                    onFocus={e => { setFonteDigitada(fonteAtual); e.currentTarget.select(); }}
                    onChange={e => setFonteDigitada(e.currentTarget.value)}
                    onBlur={() => setFonteDigitada(null)}
                    onPaste={e => { e.preventDefault(); e.stopPropagation(); const valor = e.clipboardData.getData("text"); if (!aplicarFonteDigitada(valor)) setFonteDigitada(valor.slice(0, 100)); }}
                    onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); aplicarFonteDigitada(e.currentTarget.value); } else if (e.key === "Escape") { setFonteDigitada(null); setListaFontesAberta(false); editor.commands.focus(); } }}
                    aria-invalid={fonteDigitada !== null && !!fonteDigitada && !nomeFonteValido(fonteDigitada)} />
                  <button type="button" className="h-10 px-2" aria-expanded={listaFontesAberta} aria-label={tToolbar("main.font")} title={tToolbar("main.font")} onClick={() => { setListaFontesAberta(v => !v); setMenuListas(false); }}>▾</button>
                  <button type="button" disabled={!fonteAtual} className="h-10 border-l border-slate-300 px-2 disabled:opacity-40" title={ferramentas[0]} aria-label={ferramentas[0]}
                    onClick={async () => { try { await navigator.clipboard.writeText(fonteAtual); } catch { campoFonteRef.current?.focus(); campoFonteRef.current?.select(); } }}>
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
                  </button>
                </div>
                {listaFontesAberta && (
                  <div
                    role="group"
                    aria-label={tToolbar("main.font")}
                    onBlur={(event) => { if (!event.currentTarget.parentElement?.contains(event.relatedTarget as Node | null)) setListaFontesAberta(false); }}
                    onKeyDown={(event) => { if (event.key === "Escape") setListaFontesAberta(false); }}
                    className="absolute left-0 top-full z-[100] mt-1 max-h-72 w-64 max-w-[80vw] overflow-y-auto rounded-xl border border-slate-300 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-950"
                  >
                    {FONTES_WINDOWS.map((fonte) => (
                      <button key={fonte} type="button"
                        aria-pressed={fonteAtual === fonte}
                        onClick={() => {
                          aplicarFonteDigitada(fonte);
                        }}
                        style={{ fontFamily: fonte, fontWeight: 400 }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-base text-slate-950 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800 aria-pressed:bg-blue-100 dark:aria-pressed:bg-blue-900"
                      >{fonte}</button>
                    ))}
                  </div>
                )}
              </div>

              <select
                value={tamanhoAtual}
                aria-label={tToolbar("main.fontSize")}
                onChange={(e) => {
                  const tamanho = e.target.value;
                  if (!tamanho) return;

                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .setMark("textStyle", {
                      fontSize: `${tamanho}pt`,
                    })
                    .run();

                  setTamanhoAtual(tamanho);
                  publicarConteudoEditor();
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-950 outline-none hover:bg-slate-100 focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-800 [&>option]:bg-white [&>option]:text-slate-950 dark:[&>option]:bg-slate-950 dark:[&>option]:text-white"
              >
                <option value="">
                  {tToolbar("main.fontSize")}
                </option>
                {tamanhoAtual && !TAMANHOS_FONTE.includes(tamanhoAtual) && (
                  <option value={tamanhoAtual}>{Number(tamanhoAtual).toLocaleString(localeFerramentas)} pt</option>
                )}
                {TAMANHOS_FONTE.map((tamanho) => (
                  <option key={tamanho} value={tamanho}>
                    {tamanho} pt
                  </option>
                ))}
              </select>

              <select
                defaultValue=""
                onChange={(e) => {
                  const lineHeight = e.target.value;
                  if (!lineHeight) return;

                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .updateAttributes("paragraph", { lineHeight })
                    .updateAttributes("heading", { lineHeight })
                    .run();

                  publicarConteudoEditor();
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-950 outline-none hover:bg-slate-100 focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-800 [&>option]:bg-white [&>option]:text-slate-950 dark:[&>option]:bg-slate-950 dark:[&>option]:text-white"
              >
                <option value="">
                  {tToolbar("main.lineSpacing")}
                </option>
                {ESPACAMENTOS_LINHA.map((item) => (
                  <option key={item.value} value={item.value}>
                    {tToolbar("main.line", { value: item.value })}
                  </option>
                ))}
              </select>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.negrito
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .toggleBold()
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.negrito
                )}
              >
                🅱️ {tToolbar("main.bold")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.italico
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .toggleItalic()
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.italico
                )}
              >
                𝑰 {tToolbar("main.italic")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.sublinhado
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .toggleUnderline()
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.sublinhado
                )}
              >
                U̲ {tToolbar("main.underline")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.esquerda
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .setTextAlign("left")
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.esquerda
                )}
              >
                ← {tToolbar("main.left")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.centro
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .setTextAlign("center")
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.centro
                )}
              >
                ↔ {tToolbar("main.center")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.direita
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .setTextAlign("right")
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.direita
                )}
              >
                → {tToolbar("main.right")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.justificar
                }
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .setTextAlign("justify")
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.justificar
                )}
              >
                ☰ {tToolbar("main.justify")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.titulo
                }
                title={ferramentas[12]}
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .toggleHeading({
                      level: 1,
                    })
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.titulo
                )}
              >
                {tToolbar("main.heading")}
              </button>

              <button
                type="button"
                aria-pressed={
                  formatacaoAtiva.subtitulo
                }
                title={ferramentas[13]}
                onClick={() =>
                  editor
                    .chain()
                    .focus(undefined, { scrollIntoView: false })
                    .toggleHeading({
                      level: 2,
                    })
                    .run()
                }
                className={classeBotaoFormatacao(
                  formatacaoAtiva.subtitulo
                )}
              >
                {tToolbar("main.subheading")}
              </button>

              <div className="relative flex items-center gap-1" onKeyDown={e => { if (e.key === "Escape") setMenuListas(false); }}>
                <button type="button" title={ferramentas[14]} aria-label={ferramentas[14]} aria-expanded={menuListas} className={classeBotaoFormatacao(formatacaoAtiva.lista || editor.isActive("orderedList"))} onClick={event => { ancoraMenuListasRef.current = event.currentTarget; focoMenuListasRef.current = event.detail === 0; setMenuListas(v => !v); setListaFontesAberta(false); }}>• {tToolbar("main.list")} ▾</button>

              </div>
              {[
                { label: ferramentas[5], symbol: "⇥", disabled: !editor.can().sinkListItem("listItem"), action: () => editor.chain().focus(undefined, { scrollIntoView: false }).sinkListItem("listItem").run() },
                { label: ferramentas[6], symbol: "⇤", disabled: !editor.can().liftListItem("listItem"), action: () => editor.chain().focus(undefined, { scrollIntoView: false }).liftListItem("listItem").run() },
                { label: ferramentas[7], symbol: "↶", disabled: !editor.can().undo(), action: () => editor.chain().focus(undefined, { scrollIntoView: false }).undo().run() },
                { label: ferramentas[8], symbol: "↷", disabled: !editor.can().redo(), action: () => editor.chain().focus(undefined, { scrollIntoView: false }).redo().run() },
                { label: ferramentas[9], symbol: "▣", disabled: editor.state.selection.empty, action: () => { copiarFormatacao(); return false; } },
                { label: ferramentas[10], symbol: "▧", disabled: !pincel || editor.state.selection.empty, action: () => { aplicarFormatacaoCopiada(); return false; } },
                { label: ferramentas[11], symbol: "Tx", disabled: editor.state.selection.empty, action: () => editor.chain().focus(undefined, { scrollIntoView: false }).unsetAllMarks().run() },
              ].map(item => <button key={item.label} type="button" disabled={item.disabled} title={item.label} aria-label={item.label} className={`${classeBotaoFormatacao(false)} disabled:opacity-40`} onClick={() => { if (item.action()) publicarConteudoEditor(); }}>{item.symbol}</button>)}
              <button type="button" onClick={limparLinhasVaziasDoFim} className={classeBotaoFormatacao(false)}>
                {tToolbar("main.cleanEnd")}
              </button>
              <style>{CSS_LISTAS_PHANYX}</style>

              <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950">
                <button
                  type="button"
                  onClick={() =>
                    editor.chain().focus(undefined, { scrollIntoView: false }).setColor(corTextoSelecionado || ultimaCorTexto).run()
                  }
                  className="flex h-10 items-center gap-2 px-3 text-sm font-semibold text-slate-900 hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
                  title={corTextoSelecionado ? `${tToolbar("main.textColor")}: ${corTextoSelecionado.toUpperCase()}` : tToolbar("main.mixedTextColors")}
                >
                  <span
                    aria-hidden="true"
                    className="border-b-4 px-1 font-black"
                    style={{ borderBottomColor: corTextoSelecionado || "transparent", ...(corTextoSelecionado ? {} : { borderImage: "linear-gradient(90deg, #2563eb, #ef4444) 1" }) }}
                  >
                    A
                  </span>
                  {tToolbar("main.textColor")}
                </button>
                <div
                  className="relative h-10 w-9 border-l border-slate-300"
                  style={corTextoSelecionado ? undefined : { background: "repeating-linear-gradient(135deg, #cbd5e1 0 5px, #ffffff 5px 10px)" }}
                >
                <input
                  type="color"
                  value={corTextoSelecionado || ultimaCorTexto}
                  onChange={(e) => {
                    const cor = e.target.value;
                    setUltimaCorTexto(cor);
                    // A selecao do Tiptap permanece ativa enquanto o seletor tem foco.
                    editor.chain().setColor(cor).run();
                  }}
                  className="h-10 w-9 cursor-pointer bg-transparent p-1"
                  style={{ opacity: corTextoSelecionado ? 1 : 0 }}
                  aria-label={tToolbar("main.textColor")}
                  title={corTextoSelecionado ? corTextoSelecionado.toUpperCase() : tToolbar("main.mixedTextColors")}
                />
                </div>
                <input
                  ref={campoHexCorRef}
                  type="text"
                  value={hexCorEmEdicao ?? (corTextoSelecionado ? corTextoSelecionado.toUpperCase() : "")}
                  placeholder={corTextoSelecionado ? "#000000" : tToolbar("main.mixedTextColors")}
                  onFocus={(event) => {
                    setHexCorEmEdicao(corTextoSelecionado?.toUpperCase() ?? "");
                    event.currentTarget.select();
                  }}
                  onChange={(event) => setHexCorEmEdicao(event.currentTarget.value)}
                  onBlur={() => setHexCorEmEdicao(null)}
                  onPaste={(event) => {
                    event.stopPropagation();
                    const texto = event.clipboardData.getData("text").trim();
                    if (!/^#?[0-9a-f]{6}$/i.test(texto)) return;
                    event.preventDefault();
                    const cor = "#" + texto.replace(/^#/, "").toUpperCase();
                    if (editor.chain().focus(undefined, { scrollIntoView: false }).setColor(cor).run()) {
                      setUltimaCorTexto(cor);
                      setCorTextoSelecionado(cor);
                      publicarConteudoEditor();
                    }
                    setHexCorEmEdicao(null);
                  }}
                  onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setHexCorEmEdicao(null);
                      editor.commands.focus();
                    }
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    const texto = event.currentTarget.value.trim();
                    if (!/^#?[0-9a-f]{6}$/i.test(texto)) return;
                    const cor = "#" + texto.replace(/^#/, "").toUpperCase();
                    if (editor.chain().focus(undefined, { scrollIntoView: false }).setColor(cor).run()) {
                      setUltimaCorTexto(cor);
                      setCorTextoSelecionado(cor);
                      publicarConteudoEditor();
                    }
                    setHexCorEmEdicao(null);
                  }}
                  aria-invalid={hexCorEmEdicao !== null && hexCorEmEdicao !== "" && !/^#?[0-9a-f]{6}$/i.test(hexCorEmEdicao.trim())}
                  aria-label={tToolbar("main.textColorHex")}
                  title={tToolbar("main.textColorHex")}
                  spellCheck={false}
                  autoComplete="off"
                  className="h-10 w-28 border-l border-slate-300 bg-transparent px-2 font-mono text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={!corTextoSelecionado}
                  title={tToolbar("main.textColorHex") + " (Ctrl+C)"}
                  aria-label={tToolbar("main.textColorHex") + " (Ctrl+C)"}
                  className="h-10 border-l border-slate-300 px-2 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
                  onClick={async () => {
                    if (!corTextoSelecionado) return;
                    try {
                      await navigator.clipboard.writeText(corTextoSelecionado.toUpperCase());
                    } catch {
                      campoHexCorRef.current?.focus();
                      campoHexCorRef.current?.select();
                    }
                  }}
                >
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white">
                <span className="!text-slate-900 !opacity-100 dark:!text-white">
                  {tToolbar("highlight")}
                </span>

                <input
                  type="color"
                  defaultValue="#fff59d"
                  onChange={(e) =>
                    editor
                      .chain()
                      .focus(undefined, { scrollIntoView: false })
                      .setMark("textStyle", {
                        backgroundColor:
                          e.target.value,
                      })
                      .run()
                  }
                  className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  title={tToolbar(
                    "highlight"
                  )}
                />

                <button
                  type="button"
                  onClick={() =>
                    editor
                      .chain()
                      .focus(undefined, { scrollIntoView: false })
                      .setMark("textStyle", {
                        backgroundColor:
                          null,
                      })
                      .run()
                  }
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300 bg-white text-sm font-black text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                  title={tToolbar(
                    "clearHighlight"
                  )}
                  aria-label={tToolbar(
                    "clearHighlight"
                  )}
                >
                  ×
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  memorizarContextoTabela();
                  setMenuListas(false);
                  setMostrarPainelTabela(atual => !atual);
                }}
                className={classeBotaoFormatacao(
                  editor.isActive("table")
                )}
                aria-expanded={
                  mostrarPainelTabela
                }
              >
                ▦ {tToolbar("table.button")}
              </button>


            </div>
            <p role="status" className={resultadoLimpeza ? "mt-2 text-xs text-slate-800 dark:text-slate-100" : "sr-only"}>
              {resultadoLimpeza ? tToolbar(`main.${resultadoLimpeza}`) : ""}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="phanyx-editor-dock-layout">
    <div
      ref={barraContainerRef}
      className="phanyx-editor-dock-document relative min-w-0 rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
    >
      <div
        ref={barraOriginalRef}
        className={
          barraFlutuante
            ? "invisible"
            : ""
        }
        aria-hidden={
          barraFlutuante
        }
      >
        {renderizarFerramentas()}
      </div>

      {portalPronto &&
        barraFlutuante &&
        createPortal(
          <div
            ref={barraPortalRef}
            className="phanyx-editor-toolbar-portal overflow-hidden rounded-2xl shadow-2xl"
            style={{
              position: "fixed",
              top: "8px",
              left: `${barraMedidas.left}px`,
              width: `${barraMedidas.width}px`,
              maxHeight: mostrarPainelTabela ? "max(64px, min(60dvh, calc(100dvh - 144px)))" : "calc(100vh - 16px)",
              overflowY: "auto",
              zIndex: 2147483000,
              overflowX: "hidden",
            }}
          >
            {renderizarFerramentas()}

          </div>,
          document.body
        )}

      {portalPronto && menuListas && ancoraMenuListasRef.current && (
        <MenuFlutuanteEditorPHANYX ancora={ancoraMenuListasRef.current} focarAoAbrir={focoMenuListasRef.current} rotulo={ferramentas[14]} aoFechar={() => setMenuListas(false)}>
                  {(["bullet", "ordered"] as const).map(tipo => <div key={tipo} className="mb-2">
                    <p className="mb-1 text-xs font-semibold">{tipo === "bullet" ? ferramentas[2] : ferramentas[3]}</p>
                    <div className="grid grid-cols-3 gap-1">{ESTILOS_LISTA.filter(e => e.tipo === tipo).map(estilo => <button type="button" key={estilo.valor} title={estilo.amostra} aria-label={`${tipo === "bullet" ? ferramentas[2] : ferramentas[3]} ${estilo.amostra}`} className="min-h-10 rounded-lg border border-slate-300 px-1 py-2 text-xs hover:bg-blue-100 dark:border-slate-700 dark:hover:bg-blue-900" onClick={() => aplicarEstiloLista(estilo)}>{estilo.amostra}</button>)}</div>
                  </div>)}
                  <button type="button" className={classeBotaoFormatacao(false)} onClick={() => { const chain = editor.chain().focus(undefined, { scrollIntoView: false }); if (editor.isActive("bulletList")) chain.toggleBulletList(); else if (editor.isActive("orderedList")) chain.toggleOrderedList(); if (chain.run()) publicarConteudoEditor(); setMenuListas(false); }}>{ferramentas[4]}</button>
        </MenuFlutuanteEditorPHANYX>
      )}

      <style jsx global>{`
        ${cssTitulosTemplate(".editor-template-phanyx")}
        .phanyx-editor-toolbar.phanyx-toolbar-termo button.phanyx-toolbar-ativo,
        .phanyx-editor-toolbar.phanyx-toolbar-termo button[aria-pressed="true"] {
          background: #1d4ed8 !important; color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important; border-color: #1d4ed8 !important;
        }
        .phanyx-editor-toolbar.phanyx-toolbar-termo button[aria-pressed="true"] :where(span,svg) {
          color: #ffffff !important; -webkit-text-fill-color: #ffffff !important;
        }

        .phanyx-editor-dock-layout { width: 100%; max-width: 100%; min-width: 0; container-type: inline-size; }
        .phanyx-editor-dock-document { width: 100%; max-width: 100%; min-width: 0; }
        .phanyx-editor-dock-workspace { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; min-width: 0; width: 100%; }
        .phanyx-editor-dock-workspace[data-table-open="true"] { grid-template-columns: minmax(0, 1fr) minmax(0, min(var(--phanyx-table-width, 300px), 45%)); gap: 12px; }
        .phanyx-editor-dock-paper { min-width: 0; max-width: 100%; overflow-x: auto; }
        .phanyx-editor-table-slot { min-width: 0; position: relative; z-index: 1; }
        .phanyx-zoom-viewport { height: clamp(280px, 62dvh, 760px); overflow: auto; overscroll-behavior: contain; overflow-anchor: none; }
        .phanyx-zoom-stage { display: flex; flex-direction: column; min-width: max-content; min-height: 100%; padding: 16px; box-sizing: border-box; }
        .phanyx-zoom-sheet { flex: none; align-self: center; margin-block: auto; }
        .phanyx-zoom-viewport[data-hand="true"] { cursor: grab; touch-action: none; }
        .phanyx-zoom-viewport[data-hand="true"] .phanyx-zoom-sheet { pointer-events: none; user-select: none; }
        .phanyx-table-divider { position: absolute; left: -12px; width: 12px; height: 100%; top: 0; cursor: col-resize; touch-action: none; }
        .phanyx-table-divider:after { content: ""; position: absolute; left: 5px; top: 16px; width: 3px; height: 48px; border-radius: 3px; background: #64748b; }
        @container (max-width: 720px) { .phanyx-table-divider { display: none; } }
        .phanyx-editor-table-dock {
          box-sizing: border-box; width: 100%; min-width: 0; max-width: 100%;
          position: relative; top: var(--phanyx-table-dock-offset, 0px); max-height: var(--phanyx-table-dock-height, calc(100dvh - 16px));
          overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable;
        }
        .phanyx-editor-table-dock-header { position: sticky; top: 0; z-index: 2; background: inherit; }
        .phanyx-editor-table-dock :where(button, input, select) { max-width: 100%; min-width: 0; }
        .phanyx-editor-table-dock :where(button, label, p) { overflow-wrap: anywhere; }
        @container (max-width: 720px) {
          .phanyx-editor-dock-workspace[data-table-open="true"] { grid-template-columns: minmax(0, 1fr); }
          .phanyx-editor-table-slot { grid-row: 1; }
          .phanyx-editor-table-dock { max-height: min(var(--phanyx-table-dock-height, 40dvh), 360px); }
        }
        html[data-theme="system"].dark .phanyx-editor-table-dock { background-color: #222222 !important; }

        /* Contraste do painel da ferramenta Tabela */
        .phanyx-table-tools-panel {
          color: #0f172a !important;
          background-color: #ffffff !important;
          opacity: 1 !important;
        }

        .phanyx-table-tools-panel :where(div, span, label):not(button *) {
          color: #0f172a !important;
          opacity: 1 !important;
        }

        
        .phanyx-table-tools-panel p.phanyx-table-help-strong {
          color: #334155 !important;
          opacity: 1 !important;
          -webkit-text-fill-color: #334155 !important;
        }

        .dark
          .phanyx-table-tools-panel
          p.phanyx-table-help-strong {
          color: #cbd5e1 !important;
          opacity: 1 !important;
          -webkit-text-fill-color: #cbd5e1 !important;
        }

        .phanyx-table-tools-panel p {
          color: #475569 !important;
          opacity: 1 !important;
        }

        .phanyx-table-tools-panel input[type="number"],
        .phanyx-table-tools-panel select {
          color: #0f172a !important;
          background-color: #ffffff !important;
          opacity: 1 !important;
          -webkit-text-fill-color: #0f172a !important;
        }

        .dark .phanyx-table-tools-panel {
          color: #ffffff !important;
          background-color: #020617 !important;
        }

        .dark .phanyx-table-tools-panel :where(div, span, label):not(button *) {
          color: #ffffff !important;
        }

        .dark .phanyx-table-tools-panel p {
          color: #cbd5e1 !important;
        }

        .dark .phanyx-table-tools-panel input[type="number"],
        .dark .phanyx-table-tools-panel select {
          color: #ffffff !important;
          background-color: #0f172a !important;
          -webkit-text-fill-color: #ffffff !important;
        }

        /*
         * O papel representa o documento impresso.
         * Ele permanece claro independentemente do
         * tema do painel PHANYX.
         */
        /*
         * A folha representa o documento impresso.
         * Seu fundo e seu texto nao acompanham o
         * tema visual do painel administrativo.
         */
        /*
         * A folha representa o documento impresso.
         * Seu fundo e seu texto nao acompanham o
         * tema visual do painel administrativo.
         */
        .phanyx-document-paper,
        .phanyx-document-paper .editor-template-phanyx {
          background-color: #ffffff !important;
          color: #0f172a !important;
          -webkit-text-fill-color: currentColor !important;
          caret-color: #0f172a;
          color-scheme: light;
        }

        /* A tinta acompanha a cor escolhida em cada trecho do documento. */
        .phanyx-document-paper .editor-template-phanyx,
        .phanyx-document-paper .editor-template-phanyx * {
          -webkit-text-fill-color: currentColor !important;
        }

        .phanyx-document-paper .editor-template-phanyx {
          font-family: ${FONTE_PADRAO_TEMPLATE};
        }

        .phanyx-a4-guia-cabecalho,
        .phanyx-a4-guia-cabecalho * {
          color: #334155 !important;
          -webkit-text-fill-color: #334155 !important;
        }

        .phanyx-a4-guia-rodape,
        .phanyx-a4-guia-rodape * {
          color: #475569 !important;
          -webkit-text-fill-color: #475569 !important;
        }

        .editor-template-phanyx table {
          border-collapse: collapse;
          table-layout: auto;
          width: auto;
          margin: 0;
        }

        .editor-template-phanyx .tableWrapper {
          overflow-x: auto;
          padding: 2px 0 6px;
        }

        .editor-template-phanyx td,
        .editor-template-phanyx th {
          position: relative;
          box-sizing: border-box;
          color: #0f172a;
        }

        .editor-template-phanyx .selectedCell::after {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          content: "";
          background: rgba(59, 130, 246, 0.16);
        }

        .editor-template-phanyx .column-resize-handle {
          position: absolute;
          top: 0;
          right: -3px;
          bottom: 0;
          width: 6px;
          z-index: 20;
          background: #3b82f6;
          pointer-events: none;
        }


        .phanyx-doc-table-row.phanyx-row-selected
          > td,
        .phanyx-doc-table-row.phanyx-row-selected
          > th {
          box-shadow:
            inset 0 2px 0 #2563eb,
            inset 0 -2px 0 #2563eb;
        }

        .phanyx-doc-table-row.phanyx-row-selected
          > td:first-child,
        .phanyx-doc-table-row.phanyx-row-selected
          > th:first-child {
          border-left-color: #2563eb !important;
        }

        .phanyx-doc-table-row.phanyx-row-selected
          > td:last-child,
        .phanyx-doc-table-row.phanyx-row-selected
          > th:last-child {
          border-right-color: #2563eb !important;
        }

        .phanyx-doc-table-row.phanyx-row-resize-hover
          > td,
        .phanyx-doc-table-row.phanyx-row-resize-hover
          > th {
          box-shadow:
            inset 0 -3px 0 #3b82f6;
        }

        .ProseMirror.phanyx-row-resize-cursor,
        .ProseMirror.phanyx-row-resize-cursor * {
          cursor: row-resize !important;
        }

        table.phanyx-doc-table.ProseMirror-selectednode,
        .ProseMirror-selectednode:has(> table.phanyx-doc-table),
        .ProseMirror-selectednode:has(table.phanyx-doc-table) {
          outline: 2px solid #2563eb !important;
          outline-offset: 3px;
        }

        /*
         * Marcador de versão para evitar
         * reaplicação acidental deste bloco.
         */
        .phanyx-table-object-selected {
          display: contents;
        }

        .phanyx-table-move-handle {
          position: absolute;
          z-index: 60;
          display: inline-flex;
          width: 24px;
          height: 24px;
          align-items: center;
          justify-content: center;
          border: 1px solid #2563eb;
          border-radius: 7px;
          background: #2563eb;
          color: #ffffff;
          font-size: 15px;
          font-weight: 900;
          line-height: 1;
          cursor: grab;
          user-select: none;
          touch-action: none;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.24);
        }

        .phanyx-table-move-handle:active {
          cursor: grabbing;
        }

        .phanyx-doc-table-free-wrapper {
          max-width: 100%;
        }

        .resize-cursor {
          cursor: col-resize;
        }
      `}</style>

      <div className="phanyx-editor-dock-workspace" data-table-open={mostrarPainelTabela} style={{ "--phanyx-table-width": `${larguraPainel}px` } as import("react").CSSProperties}>
      <div className="phanyx-editor-dock-paper overflow-x-auto">
        <AreaPapelZoomPHANYX modoTermo={modoTermo}>
          {modoTermo && <ReguaTermoPHANYX editor={editor} />}
          <div
            className="phanyx-a4-guia-cabecalho"
            style={{
              height:
                `${alturaCabecalhoMm}mm`,
            }}
          >
            <span>
              {previewCabecalhoLogo}
            </span>

            <span>
              {duasVias
                ? previewModeloUmaVia
                : `${previewPagina} 1`}
            </span>
          </div>

          <div
            className="phanyx-document-paper"
            onClickCapture={selecionarLinhaTabelaPersistente}
            style={{
              colorScheme: "light",
              color: "#0f172a",
              backgroundColor:
                "#ffffff",

              minHeight:
                `${alturaUtilPaginaMm}mm`,

              ...(duasVias
                ? {
                  height:
                    `${alturaUtilPaginaMm}mm`,
                  overflow: "hidden",
                }
                : {}),
            }}
          >
            <EditorContent editor={editor} />

            <div
              aria-hidden="true"
              data-phanyx-editor-area-escrita="true"
              onMouseDown={(event) => {
                if (event.button !== 0 || editor.isDestroyed || !editor.isEditable) return;
                event.preventDefault();
                const { doc } = editor.state;
                const ultimo = doc.lastChild;
                if (ultimo?.type.name === "paragraph" && ultimo.content.size === 0) {
                  editor.chain().focus("end", { scrollIntoView: false }).run();
                  return;
                }
                // A area branca pertence a folha, mas nao e parte do documento.
                // Ao clicar nela, criar um paragrafo independente em vez de
                // manter o cursor no titulo ou em outro bloco anterior.
                editor.chain().insertContentAt(doc.content.size, {
                  type: "paragraph", attrs: { textAlign: "left" },
                }, { updateSelection: true }).focus("end", { scrollIntoView: false }).run();
              }}
              style={{
                height: `${espacoFinalPx}px`,
                cursor: "text",
              }}
            />
          </div>

          <div
            className={[
              "phanyx-a4-guia-rodape",
              duasVias
                ? "pointer-events-none select-none"
                : "",
            ].join(" ")}
            style={{
              height:
                `${alturaRodapeMm}mm`,

              ...(duasVias
                ? {
                  background: "#fff7ed",
                  color: "#9a3412",
                  borderTop:
                    "2px solid #f97316",
                }
                : {}),
            }}
            contentEditable={false}
            aria-label={
              duasVias
                ? previewAreaBloqueada
                : previewRodape
            }
          >
            {duasVias ? (
              <>
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="text-lg"
                    aria-hidden="true"
                  >
                    🔒
                  </span>

                  <div className="min-w-0">
                    <strong className="block text-[11px] font-black uppercase tracking-[0.08em]">
                      {previewValidacaoTitulo}
                    </strong>

                    <span className="mt-1 block text-[9px] font-semibold normal-case tracking-normal">
                      {previewValidacaoAjuda}
                    </span>
                  </div>
                </div>

                <span className="shrink-0 text-[9px] font-black uppercase tracking-[0.08em]">
                  {previewDuplicadaPdf}
                </span>
              </>
            ) : (
              <>
                <span>
                  {previewRodape}
                </span>

                <span>
                  {previewPagina} {totalPaginas}
                </span>
              </>
            )}
          </div>
        </AreaPapelZoomPHANYX>
      </div>
    {mostrarPainelTabela && (
      <div ref={painelTabelaSlotRef} className="phanyx-editor-table-slot">
        <div className="phanyx-table-divider" role="separator" aria-orientation="vertical" tabIndex={0} aria-valuemin={250} aria-valuemax={480} aria-valuenow={larguraPainel}
          onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={e => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const slot = painelTabelaSlotRef.current; if (slot) mudarLarguraPainel(slot.getBoundingClientRect().right - e.clientX); }}
          onKeyDown={e => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); mudarLarguraPainel(larguraPainel + (e.key === "ArrowLeft" ? 10 : -10)); } }} />
        {renderizarPainelTabela()}
      </div>
    )}
    </div>
    </div>
    </div>
  );
}
