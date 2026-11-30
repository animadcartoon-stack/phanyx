import { formatarResumoPdf, QR_CONTRATO } from "@/lib/contratos/formatar-resumo-pdf";
import camposInterativos from "@/messages/document-interactive-fields.json";
import type { LocalePhanyx } from "@/i18n/config";
import type { PDFPage } from "pdf-lib";
import { posicionarAssinaturasAntesDoAnexo, type BlocoAssinaturasContrato } from "@/lib/documentos/campos-interativos";
import { NextResponse } from "next/server";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { getUserFromToken } from "@/lib/server-auth";
import { prisma } from "@/lib/prisma";
import crypto from "node:crypto";
import { renderizarHtmlTipTapNoPdf } from "@/lib/pdf/renderizarHtmlTipTap";
import { lerImagemPdfLimitada, prepararImagemPdf } from "@/lib/pdf/preparar-imagem-pdf";
import { ErroContratoMatricula, validarVariaveisContrato } from "@/lib/contratos/validacao-contrato";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function quebrarTextoEmLinhas(
  texto: string,
  maxWidth: number,
  font: any,
  fontSize: number
) {
  const paragrafos = String(texto || "").split("\n");
  const linhas: string[] = [];

  for (const paragrafo of paragrafos) {
    if (!paragrafo.trim()) {
      linhas.push("");
      continue;
    }

    const palavras = paragrafo.split(" ");
    let linhaAtual = "";

    for (const palavra of palavras) {
      const tentativa = linhaAtual ? `${linhaAtual} ${palavra}` : palavra;
      const largura = font.widthOfTextAtSize(tentativa, fontSize);

      if (largura <= maxWidth) {
        linhaAtual = tentativa;
      } else {
        if (linhaAtual) linhas.push(linhaAtual);
        linhaAtual = palavra;
      }
    }

    if (linhaAtual) linhas.push(linhaAtual);
  }

  return linhas;
}

function htmlParaTextoContrato(html: string) {
  return String(html || "")
    .replace(/\r\n/g, "\n")
    .replace(/<p[^>]*>\s*<\/p>/gi, "\n\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n\n")
    .replace(/<\/h1>/gi, "\n\n")
    .replace(/<\/h2>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n+$/g, "");
}

function substituirTagsFinaisContrato(
  conteudo: string,
  valores: Record<string, string>
) {
  let resultado =
    String(conteudo || "");

  for (
    const [chave, valor]
    of Object.entries(valores)
  ) {
    const padrao =
      new RegExp(
        `{{\\s*${chave}\\s*}}`,
        "g"
      );

    resultado =
      resultado.replace(
        padrao,
        () => String(valor ?? "")
      );
  }

  return resultado;
}

function normalizarEstilo(estilo?: string) {
  switch (estilo) {
    case "PHANYX_MODERNO":
    case "PHANYX_ACADEMICO":
    case "PHANYX_CLASSICO":
    case "PERSONALIZADO_CLASSICO":
    case "PERSONALIZADO_MODERNO":
    case "PERSONALIZADO_MARCA":
      return estilo;

    case "INSTITUCIONAL":
      return "PHANYX_MODERNO";
    case "MINIMALISTA":
      return "PHANYX_ACADEMICO";
    case "CLASSICO":
      return "PHANYX_CLASSICO";

    case "SEM_COR":
      return "PERSONALIZADO_CLASSICO";
    case "COLORIDO":
      return "PERSONALIZADO_MODERNO";
    case "MARCA_DAGUA":
      return "PERSONALIZADO_MARCA";

    default:
      return "PHANYX_MODERNO";
  }
}

async function gerarCodigoValidacaoUnico(
  instituicaoId: number,
  nomeInstituicao: string | undefined
) {
  const siglaInstituicao =
    String(nomeInstituicao || `INST${instituicaoId}`)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ]/g, "")
      .trim()
      .split(/\s+/)
      .map((parte) => parte.slice(0, 1).toUpperCase())
      .join("")
      .slice(0, 6) || `INST${instituicaoId}`;

  for (let tentativa = 0; tentativa < 10; tentativa++) {
    const sufixoSeguro = crypto.randomBytes(4).toString("hex").toUpperCase();
    const codigo = `PHANYX-${siglaInstituicao}-${instituicaoId}-${Date.now()}-${sufixoSeguro}`;

    const existente = await prisma.documentoGerado.findUnique({
      where: { codigoValidacao: codigo },
      select: { id: true },
    });

    if (!existente) {
      return codigo;
    }
  }

  throw new Error("Não foi possível gerar um código de validação único.");
}

export async function GET(req: Request) {
  const inicio = performance.now();
  try {
    const user = await getUserFromToken();

    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const matriculaId = Number(searchParams.get("matriculaId"));
    const alunoId = Number(searchParams.get("alunoId"));

    const localesDocumento =
      new Set([
        "pt-BR",
        "pt-PT",
        "en-US",
        "es-ES",
        "fr-FR",
      ]);

    const localeDocumento =
      localesDocumento.has(
        String(
          searchParams.get("locale") ||
          ""
        )
      )
        ? String(
            searchParams.get("locale")
          )
        : "pt-BR";

    const aluno =
      Number.isFinite(alunoId) && alunoId > 0
        ? await prisma.aluno.findFirst({
          where: {
            id: alunoId,
            instituicaoId: user.instituicaoId,
          },
          select: {
            id: true,
            nome: true,
          },
        })
        : null;

    if (
      (!Number.isFinite(matriculaId) || matriculaId <= 0) &&
      (!Number.isFinite(alunoId) || alunoId <= 0)
    ) {
      return NextResponse.json(
        { error: "Parâmetro inválido (matriculaId ou alunoId)" },
        { status: 400 }
      );
    }

    if (Number.isFinite(alunoId) && alunoId > 0 && !aluno) {
      return NextResponse.json(
        { error: "Aluno não encontrado" },
        { status: 404 }
      );
    }

    const urlBase = new URL(req.url);
    const origem = `${urlBase.protocol}//${urlBase.host}`;

    let url = "";
    if (Number.isFinite(matriculaId) && matriculaId > 0) {
      url = `${origem}/api/admin/contratos/gerar?matriculaId=${matriculaId}&locale=${encodeURIComponent(localeDocumento)}`;
    } else {
      url = `${origem}/api/admin/contratos/gerar?alunoId=${alunoId}&locale=${encodeURIComponent(localeDocumento)}`;
    }

    const inicioDados = performance.now();
    const contratoRes = await fetch(url, {
      headers: {
        cookie: req.headers.get("cookie") || "",
      },
    });

    const data = await contratoRes.json();
    const fimDados = performance.now();

    if (!contratoRes.ok) {
      return NextResponse.json(
        { error: data?.error || "Erro ao buscar dados do contrato" },
        { status: contratoRes.status },
      );
    }

    const siglaInstituicao = String(
      data?.instituicao?.nomeFantasia ||
      data?.instituicao?.nome ||
      `INST${user.instituicaoId}`
    )
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ]/g, "")
      .trim()
      .split(/\s+/)
      .map((parte) => parte.slice(0, 1).toUpperCase())
      .join("")
      .slice(0, 6) || `INST${user.instituicaoId}`;

    const sufixoSeguro = crypto.randomBytes(4).toString("hex").toUpperCase();

    const codigoValidacao = await gerarCodigoValidacaoUnico(
      user.instituicaoId,
      data?.instituicao?.nome
    );

    const linkValidacao = `${origem}/validar-documento?codigo=${encodeURIComponent(codigoValidacao)}`;
    const qrCodeDataUrl = await QRCode.toDataURL(linkValidacao);
    const estilo = normalizarEstilo(
      data?.instituicao?.estiloPapelTimbrado ||
      data?.instituicao?.estiloDocumento
    );

    const nomeInstituicao = data?.instituicao?.nomeFantasia || "Instituição";
    const cnpj = data?.instituicao?.cnpj || "-";
    const telefone = data?.instituicao?.telefone || "-";
    const email = data?.instituicao?.email || "-";
    const enderecoCompleto = data?.instituicao?.enderecoCompleto || "";
    const responsavelNome =
      data?.instituicao?.responsavelNome || "Responsável legal";
    const responsavelCargo =
      data?.instituicao?.responsavelCargo || "Representante legal";

    const pdfDoc = await PDFDocument.create();
    let assinaturaDiretorEmbed = null;
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const pageWidth = 595;
    const pageHeight = 842;
    const margemX = 50;
    const larguraTexto = 495;

    async function baixarImagem(urlImagem: string) {
      if (!urlImagem) return null;

      try {
        const resposta = await fetch(
          urlImagem.startsWith("http") ? urlImagem : `${origem}${urlImagem}`,
          { signal: AbortSignal.timeout(20000) }
        );

        if (!resposta.ok) return null;

        return await lerImagemPdfLimitada(resposta);
      } catch (error) {
        console.error("Não foi possível baixar imagem do contrato:", error instanceof Error ? error.message : "Erro de imagem");
        return null;
      }
    }

    async function incorporarImagem(original: Buffer | null) {
      if (!original) return null;

      try {
        const imagem = await prepararImagemPdf(original);
        return imagem.formato === "jpeg"
          ? await pdfDoc.embedJpg(imagem.bytes)
          : await pdfDoc.embedPng(imagem.bytes);
      } catch (error) {
        console.error("Não foi possível preparar imagem do contrato:", error instanceof Error ? error.message : "Erro de imagem");
        return null;
      }
    }

    const assinaturaDiretorUrl =
      data?.instituicao?.certificadoAssinaturaUrl ||
      data?.instituicao?.assinaturaDiretorUrl ||
      "";

    const inicioImagens = performance.now();
    const [logoOriginal, assinaturaOriginal] = await Promise.all([
      baixarImagem(data?.instituicao?.logoUrl || ""),
      baixarImagem(assinaturaDiretorUrl),
    ]);
    // Sobrepõe a rede e mantém o processamento das imagens grandes em sequência.
    const imagemLogo = await incorporarImagem(logoOriginal);
    const assinaturaDiretorDinamica = await incorporarImagem(assinaturaOriginal);
    const fimImagens = performance.now();

    if (assinaturaDiretorDinamica) {
      assinaturaDiretorEmbed = assinaturaDiretorDinamica;
    }

    const camposVisuaisContrato = Array.isArray(data?.camposVisuais)
      ? data.camposVisuais
      : Array.isArray(data?.template?.camposVisuais)
        ? data.template.camposVisuais
        : [];

    const camposAssinaturaDiretor = camposVisuaisContrato.filter(
      (campo: any) => campo?.tipo === "ASSINATURA_DIRETOR"
    );

    const temAssinaturaDiretorVisual = camposAssinaturaDiretor.length > 0;

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - 130;

    async function desenharLogo(
      pagina: any,
      x: number,
      yLogo: number,
      larguraMaxima: number,
      alturaMaxima: number
    ) {
      if (!imagemLogo) {
        return;
      }

      const larguraOriginal =
        Number(imagemLogo.width) || 1;

      const alturaOriginal =
        Number(imagemLogo.height) || 1;

      const escala = Math.min(
        larguraMaxima /
        larguraOriginal,

        alturaMaxima /
        alturaOriginal
      );

      const larguraFinal =
        larguraOriginal *
        escala;

      const alturaFinal =
        alturaOriginal *
        escala;

      /*
       * Centraliza a logo dentro da área
       * reservada do cabeçalho.
       */
      const xFinal =
        x +
        (
          larguraMaxima -
          larguraFinal
        ) /
        2;

      const yFinal =
        yLogo +
        (
          alturaMaxima -
          alturaFinal
        ) /
        2;

      pagina.drawImage(
        imagemLogo,
        {
          x: xFinal,
          y: yFinal,
          width:
            larguraFinal,
          height:
            alturaFinal,
        }
      );
    }

    async function desenharCabecalho(pagina: any) {
      if (estilo === "PHANYX_MODERNO") {
        pagina.drawRectangle({
          x: 0,
          y: pageHeight - 92,
          width: pageWidth,
          height: 92,
          color: rgb(0.14, 0.25, 0.45),
        });

        pagina.drawRectangle({
          x: 0,
          y: 0,
          width: 22,
          height: pageHeight,
          color: rgb(0.09, 0.16, 0.31),
        });

        await desenharLogo(
          pagina,
          40,
          pageHeight - 76,
          78,
          54
        );

        pagina.drawText(nomeInstituicao, {
          x: 132,
          y: pageHeight - 42,
          size: 16,
          font: bold,
          color: rgb(1, 1, 1),
        });

        pagina.drawText("Contrato educacional", {
          x: 132,
          y: pageHeight - 60,
          size: 9,
          font,
          color: rgb(0.9, 0.93, 0.97),
        });

        return;
      }

      if (estilo === "PHANYX_CLASSICO") {
        pagina.drawRectangle({
          x: 0,
          y: pageHeight - 84,
          width: pageWidth,
          height: 84,
          color: rgb(0.08, 0.08, 0.08),
        });

        await desenharLogo(
          pagina,
          36,
          pageHeight - 68,
          76,
          48
        );

        pagina.drawText(nomeInstituicao, {
          x: 128,
          y: pageHeight - 38,
          size: 16,
          font: bold,
          color: rgb(1, 1, 1),
        });

        pagina.drawText("Contrato educacional", {
          x: 128,
          y: pageHeight - 56,
          size: 9,
          font,
          color: rgb(0.92, 0.92, 0.92),
        });

        return;
      }

      if (estilo === "PHANYX_ACADEMICO") {
        await desenharLogo(pagina, margemX, pageHeight - 70, 40, 40);

        pagina.drawText(nomeInstituicao, {
          x: 102,
          y: pageHeight - 40,
          size: 16,
          font: bold,
          color: rgb(0.1, 0.1, 0.14),
        });

        pagina.drawText("Contrato educacional", {
          x: 102,
          y: pageHeight - 58,
          size: 9,
          font,
          color: rgb(0.4, 0.4, 0.45),
        });

        pagina.drawLine({
          start: { x: margemX, y: pageHeight - 88 },
          end: { x: pageWidth - margemX, y: pageHeight - 88 },
          thickness: 1,
          color: rgb(0.75, 0.75, 0.78),
        });

        return;
      }
    }

    function desenharRodapeInstitucional(
      pagina: any,
      numeroPagina: number,
      totalPaginas: number
    ) {
      if (estilo === "PHANYX_MODERNO") {
        pagina.drawRectangle({
          x: 0,
          y: 0,
          width: pageWidth,
          height: 46,
          color: rgb(0.14, 0.25, 0.45),
        });

        pagina.drawText(`${nomeInstituicao} • CNPJ: ${cnpj}`, {
          x: margemX,
          y: 26,
          size: 8,
          font,
          color: rgb(1, 1, 1),
        });

        pagina.drawText(`${telefone} • ${email}`, {
          x: margemX,
          y: 15,
          size: 8,
          font,
          color: rgb(0.93, 0.95, 0.98),
        });

        if (enderecoCompleto) {
          pagina.drawText(enderecoCompleto, {
            x: margemX,
            y: 4,
            size: 8,
            font,
            color: rgb(0.93, 0.95, 0.98),
          });
        }
      } else if (estilo === "PHANYX_CLASSICO") {
        pagina.drawRectangle({
          x: 0,
          y: 0,
          width: pageWidth,
          height: 44,
          color: rgb(0.08, 0.08, 0.08),
        });

        pagina.drawText(`${nomeInstituicao} • CNPJ: ${cnpj}`, {
          x: margemX,
          y: 25,
          size: 8,
          font,
          color: rgb(1, 1, 1),
        });

        pagina.drawText(`${telefone} • ${email}`, {
          x: margemX,
          y: 14,
          size: 8,
          font,
          color: rgb(0.92, 0.92, 0.92),
        });

        if (enderecoCompleto) {
          pagina.drawText(enderecoCompleto, {
            x: margemX,
            y: 3,
            size: 8,
            font,
            color: rgb(0.92, 0.92, 0.92),
          });
        }
      } else {
        pagina.drawLine({
          start: { x: margemX, y: 42 },
          end: { x: pageWidth - margemX, y: 42 },
          thickness: 0.8,
          color: rgb(0.82, 0.84, 0.88),
        });

        pagina.drawText(`${nomeInstituicao} • CNPJ: ${cnpj}`, {
          x: margemX,
          y: 24,
          size: 8,
          font,
          color: rgb(0.45, 0.45, 0.45),
        });

        pagina.drawText(`${telefone} • ${email}`, {
          x: margemX,
          y: 14,
          size: 8,
          font,
          color: rgb(0.45, 0.45, 0.45),
        });

        if (enderecoCompleto) {
          pagina.drawText(enderecoCompleto, {
            x: margemX,
            y: 4,
            size: 8,
            font,
            color: rgb(0.45, 0.45, 0.45),
          });
        }
      }

      pagina.drawText(`Página ${numeroPagina} de ${totalPaginas}`, {
        x: pageWidth - 110,
        y: 24,
        size: 8,
        font,
        color:
          estilo === "PHANYX_MODERNO" || estilo === "PHANYX_CLASSICO"
            ? rgb(1, 1, 1)
            : rgb(0.45, 0.45, 0.45),
      });
    }

    await desenharCabecalho(page);

    y =
      estilo === "PHANYX_MODERNO"
        ? pageHeight - 132
        : estilo === "PHANYX_CLASSICO"
          ? pageHeight - 126
          : pageHeight - 118;

    const contratoComValorCorrigido =
      String(data?.contratoFinal || "");
    const contratoFinalCorrigido =
      substituirTagsFinaisContrato(
        contratoComValorCorrigido,
        {
          codigoValidacao,

          urlValidacao:
            linkValidacao,

          assinaturaDiretor: "",

          blocoAssinaturaDiretor: "",

          logoInstituicao: "",
        }
      );

    validarVariaveisContrato(contratoFinalCorrigido);

    const rotulosCampos = camposInterativos[localeDocumento as LocalePhanyx];

    async function criarNovaPagina() {
      const pagina = pdfDoc.addPage([pageWidth, pageHeight]);
      await desenharCabecalho(pagina);
      return pagina;
    }

    let blocoPosicionado = false;
    async function desenharBlocoAssinaturas(page: PDFPage, y: number, config?: BlocoAssinaturasContrato) {
      const escalaLargura = (config?.largura ?? 100) / 100;
      const posicaoX = (x: number) => 50 + (x - 50) * escalaLargura;

      y -= 20;

      if (y < (config?.testemunhas ? 235 : 190)) {
        page = await criarNovaPagina();
        y = pageHeight - 170;
      }

      page.drawText(config ? rotulosCampos.signatures : "Assinaturas", {
        x: margemX,
        y,
        size: 12,
        font: bold,
        color: rgb(0.08, 0.08, 0.08),
      });

      y -= 34;
      const linhaY = y;

      const assinaturaAlunoBase64 = data?.contrato?.assinatura?.imagem;

      if (assinaturaAlunoBase64) {
        try {
          const base64Limpo = String(assinaturaAlunoBase64).includes(",")
            ? String(assinaturaAlunoBase64).split(",")[1]
            : String(assinaturaAlunoBase64);

          const assinaturaBytes = Buffer.from(base64Limpo, "base64");
          const assinaturaImagem = await pdfDoc.embedPng(assinaturaBytes);

          const assinaturaAlunoConfig = {
            x: posicaoX(65),
            y: linhaY + 1,
            width: 100 * escalaLargura,
            height: 30,
            opacity: 1,
          };

          page.drawImage(assinaturaImagem, assinaturaAlunoConfig);
          page.drawImage(assinaturaImagem, {
            ...assinaturaAlunoConfig,
            x: assinaturaAlunoConfig.x + 0.4,
          });
          page.drawImage(assinaturaImagem, {
            ...assinaturaAlunoConfig,
            y: assinaturaAlunoConfig.y + 0.4,
          });
        } catch (e) {
          console.error("Erro ao desenhar assinatura do aluno no PDF:", e);
        }
      }

      const assinaturaSecretariaBase64 =
        data?.contrato?.assinaturaSecretariaImagem;

      const assinaturaSecretariaNome =
        data?.contrato?.assinaturaSecretariaNome || null;

      const assinaturaSecretariaEm =
        data?.contrato?.assinaturaSecretariaEm || null;

      if (assinaturaSecretariaBase64) {
        try {
          const base64Completo = String(assinaturaSecretariaBase64);
          const base64Limpo = base64Completo.includes(",")
            ? base64Completo.split(",")[1]
            : base64Completo;

          const assinaturaBytes = Buffer.from(base64Limpo, "base64");

          let assinaturaImagem;

          if (base64Completo.includes("image/jpeg") || base64Completo.includes("image/jpg")) {
            assinaturaImagem = await pdfDoc.embedJpg(assinaturaBytes);
          } else {
            assinaturaImagem = await pdfDoc.embedPng(assinaturaBytes);
          }

          const assinaturaSecretariaConfig = {
            x: posicaoX(424),
            y: linhaY + 1,
            width: 105 * escalaLargura,
            height: 30,
            opacity: 1,
          };

          page.drawImage(assinaturaImagem, assinaturaSecretariaConfig);
          page.drawImage(assinaturaImagem, {
            ...assinaturaSecretariaConfig,
            x: assinaturaSecretariaConfig.x + 0.4,
          });
          page.drawImage(assinaturaImagem, {
            ...assinaturaSecretariaConfig,
            y: assinaturaSecretariaConfig.y + 0.4,
          });
          page.drawImage(assinaturaImagem, {
            ...assinaturaSecretariaConfig,
            x: assinaturaSecretariaConfig.x - 0.4,
          });
        } catch (e) {
          console.error("Erro ao desenhar assinatura da secretaria:", e);
        }
      }

      if (!assinaturaSecretariaBase64 && assinaturaSecretariaNome) {
        page.drawText("Assinado digitalmente por:", {
          x: posicaoX(428),
          y: linhaY + 19,
          size: 7,
          font,
          color: rgb(0, 0, 0),
        });

        page.drawText(String(assinaturaSecretariaNome).slice(0, 34), {
          x: posicaoX(428),
          y: linhaY + 10,
          size: 8,
          font: bold,
          color: rgb(0, 0, 0),
        });

        if (assinaturaSecretariaEm) {
          page.drawText(
            `Em ${new Date(assinaturaSecretariaEm).toLocaleDateString("pt-BR")}`,
            {
              x: posicaoX(428),
              y: linhaY + 1,
              size: 7,
              font,
              color: rgb(0, 0, 0),
            }
          );
        }
      }

      page.drawLine({
        start: { x: posicaoX(50), y: linhaY },
        end: { x: posicaoX(190), y: linhaY },
        thickness: 1,
        color: rgb(0, 0, 0),
      });

      page.drawLine({
        start: { x: posicaoX(228), y: linhaY },
        end: { x: posicaoX(368), y: linhaY },
        thickness: 1,
        color: rgb(0, 0, 0),
      });

      if (assinaturaDiretorEmbed && (config || !temAssinaturaDiretorVisual)) {
        const assinaturaDiretorConfig = {
          x: posicaoX(248),
          y: linhaY + 1,
          width: 125 * escalaLargura,
          height: 32,
          opacity: 1,
        };

        page.drawImage(assinaturaDiretorEmbed, assinaturaDiretorConfig);
        page.drawImage(assinaturaDiretorEmbed, { ...assinaturaDiretorConfig, x: assinaturaDiretorConfig.x + 0.5 });
        page.drawImage(assinaturaDiretorEmbed, { ...assinaturaDiretorConfig, y: assinaturaDiretorConfig.y + 0.5 });
        page.drawImage(assinaturaDiretorEmbed, { ...assinaturaDiretorConfig, x: assinaturaDiretorConfig.x - 0.5 });
        page.drawImage(assinaturaDiretorEmbed, { ...assinaturaDiretorConfig, y: assinaturaDiretorConfig.y - 0.5 });
      }

      page.drawLine({
        start: { x: posicaoX(406), y: linhaY },
        end: { x: posicaoX(545), y: linhaY },
        thickness: 1,
        color: rgb(0, 0, 0),
      });

      y -= 18;

      const nomeTitular = (data?.contrato?.assinatura?.nome || data?.titularContrato?.nome) || data?.aluno?.nome || "Aluno/Titular";
      page.drawText(nomeTitular, {
        x: posicaoX(50),
        y,
        ...(config ? { maxWidth: 140 * escalaLargura, lineHeight: 10 } : {}),
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });

      page.drawText(responsavelNome, {
        x: posicaoX(228),
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });

      page.drawText(config ? rotulosCampos.secretariat : "Atendente / Secretaria", {
        x: posicaoX(406),
        y,
        size: 10,
        font,
        color: rgb(0, 0, 0),
      });

      y -= 14;

      page.drawText(config ? rotulosCampos.holder : "Titular do contrato", {
        x: posicaoX(50),
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.35, 0.35),
      });

      page.drawText(`${responsavelCargo} • CNPJ: ${cnpj}`, {
        x: posicaoX(228),
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.35, 0.35),
      });

      page.drawText(config ? rotulosCampos.administrativeSignature : "Assinatura administrativa", {
        x: posicaoX(406),
        y,
        size: 9,
        font,
        color: rgb(0.35, 0.35, 0.35),
      });

      if (config?.testemunhas !== false) {
        y -= 42;

        if (!config && y < 120) {
          page = await criarNovaPagina();
          y = pageHeight - 170;
        }

        page.drawText(config ? rotulosCampos.witnesses : "Testemunhas", {
          x: margemX,
          y,
          size: 12,
          font: bold,
          color: rgb(0.08, 0.08, 0.08),
        });

        y -= 28;

        page.drawLine({
          start: { x: posicaoX(50), y },
          end: { x: posicaoX(240), y },
          thickness: 1,
          color: rgb(0, 0, 0),
        });

        page.drawLine({
          start: { x: posicaoX(305), y },
          end: { x: posicaoX(495), y },
          thickness: 1,
          color: rgb(0, 0, 0),
        });

        y -= 15;

        page.drawText(config ? rotulosCampos.name : "Nome:", {
          x: posicaoX(50),
          y,
          size: 9,
          font,
          color: rgb(0.35, 0.35, 0.35),
        });

        page.drawText(config ? rotulosCampos.name : "Nome:", {
          x: posicaoX(305),
          y,
          size: 9,
          font,
          color: rgb(0.35, 0.35, 0.35),
        });

        y -= 12;

        page.drawText("CPF:", {
          x: posicaoX(50),
          y,
          size: 9,
          font,
          color: rgb(0.35, 0.35, 0.35),
        });

        page.drawText("CPF:", {
          x: posicaoX(305),
          y,
          size: 9,
          font,
          color: rgb(0.35, 0.35, 0.35),
        });

      }

      if (!config && assinaturaDiretorEmbed && camposAssinaturaDiretor.length > 0) {
        const paginaDestino = pdfDoc.getPage(pdfDoc.getPageCount() - 1);
        const campo = camposAssinaturaDiretor[0];

        // Medidas do preview novo em app/admin/documentos/templates/page.tsx
        const previewLinhaX = 40;
        const previewLinhaY = 92;

        // Linha REAL do diretor no PDF
        const pdfLinhaX = 228;
        const pdfLinhaY = linhaY + 2;

        const escala = 0.34;

        const larguraCampo = Number(campo.largura || 180);
        const alturaCampo = Number(campo.altura || 55);

        const x =
          pdfLinhaX + (Number(campo.x || 0) - previewLinhaX) * escala;

        const y =
          pdfLinhaY +
          (previewLinhaY - (Number(campo.y || 0) + alturaCampo)) * escala;

        const largura = larguraCampo * escala;
        const altura = alturaCampo * escala;

        paginaDestino.drawImage(assinaturaDiretorEmbed, {
          x,
          y,
          width: largura,
          height: altura,
          opacity: 1,
        });
      }

      return { page, y: y - 8 };
    }

    let validacaoDesenhada = false;
    async function desenharValidacao(pagina: PDFPage, posicaoY: number) {
      // A validacao pertence ao conjunto, mas nao ocupa espaco no anexo.
      const paginaFinal = posicaoY < QR_CONTRATO.limite ? await criarNovaPagina() : pagina;
      const { width } = paginaFinal.getSize();

      const qrImageBytes = await fetch(qrCodeDataUrl).then((res) => res.arrayBuffer());
      const qrImage = await pdfDoc.embedPng(qrImageBytes);
      const qrSize = QR_CONTRATO.size;

      const qrX = width - qrSize - 40;
      const qrY = QR_CONTRATO.y;

      const textoValidacao = "Documento validável digitalmente";
      const tamanhoTextoValidacao = 9;
      const tamanhoCodigo = 7;

      const larguraTextoValidacao =
        helveticaFont.widthOfTextAtSize(textoValidacao, tamanhoTextoValidacao);

      const larguraCodigo =
        helveticaFont.widthOfTextAtSize(codigoValidacao, tamanhoCodigo);

      const centroQr = qrX - 12 - Math.max(larguraTextoValidacao, larguraCodigo) / 2;

      paginaFinal.drawImage(qrImage, {
        x: qrX,
        y: qrY,
        width: qrSize,
        height: qrSize,
      });

      paginaFinal.drawText(textoValidacao, {
        x: centroQr - larguraTextoValidacao / 2,
        y: qrY + 37,
        size: tamanhoTextoValidacao,
        font: helveticaFont,
      });

      paginaFinal.drawText(codigoValidacao, {
        x: centroQr - larguraCodigo / 2,
        y: qrY + 22,
        size: tamanhoCodigo,
        font: helveticaFont,
      });
      validacaoDesenhada = true;
      return { page: paginaFinal, y: 60 };
    }

    const resultado = await renderizarHtmlTipTapNoPdf({
      html: posicionarAssinaturasAntesDoAnexo(formatarResumoPdf(contratoFinalCorrigido, localeDocumento)),
      antesDosAnexos: desenharValidacao,
      page,
      font,
      bold,
      x: margemX,
      yInicial: y,
      maxWidth: larguraTexto,
      pageHeight,
      criarNovaPagina,
      desenharAssinaturas: async (pagina: PDFPage, posicaoY: number, config: BlocoAssinaturasContrato) => {
        if (blocoPosicionado) return { page: pagina, y: posicaoY };
        blocoPosicionado = true;
        return desenharBlocoAssinaturas(pagina, posicaoY, config);
      },
    });

    const final = blocoPosicionado ? resultado : await desenharBlocoAssinaturas(resultado.page, resultado.y);
    page = final.page;
    y = final.y;

    if (!validacaoDesenhada) await desenharValidacao(page, y);
    const totalPaginas = pdfDoc.getPageCount();

    for (let i = 0; i < totalPaginas; i++) {
      const pagina = pdfDoc.getPage(i);
      desenharRodapeInstitucional(pagina, i + 1, totalPaginas);
    }

    const pdfBytes = await pdfDoc.save();
    const pdfBuffer = Buffer.from(pdfBytes);
    const fim = performance.now();

    return new Response(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="contrato.pdf"',
        "Server-Timing": [
          `dados;dur=${(fimDados - inicioDados).toFixed(1)}`,
          `imagens;dur=${(fimImagens - inicioImagens).toFixed(1)}`,
          `renderizacao;dur=${(fim - fimImagens).toFixed(1)}`,
          `total;dur=${(fim - inicio).toFixed(1)}`,
        ].join(", "),
      },
    });
  } catch (error: any) {
    if (error instanceof ErroContratoMatricula) {
      return NextResponse.json({ codigo: error.codigo, error: error.message }, { status: error.status });
    }
    console.error("Erro ao gerar PDF do contrato:", error);
    return NextResponse.json(
      { error: error?.message || "Erro ao gerar PDF" },
      { status: 500 }
    );
  }
}
