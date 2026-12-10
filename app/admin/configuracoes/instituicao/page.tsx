"use client";

import Link from "next/link";
import PreferenciaMoedaInstitucional from "@/components/admin/PreferenciaMoedaInstitucional";
import { ErroPreparacaoLogo, prepararLogoParaUpload } from "@/lib/imagens/preparar-logo-upload";
import {
  getCountries,
  type CountryCode,
} from "libphonenumber-js";
import {
  useLocale,
  useTranslations,
} from "next-intl";
import BandeiraPais from "@/components/internacionalizacao/BandeiraPais";
import { backgroundRemoverPath } from "@/lib/background-remover-i18n";
import CampoTelefoneInternacional from "@/components/internacionalizacao/CampoTelefoneInternacional";
import {
  normalizarTelefoneE164,
  prepararTelefoneParaFormulario,
  telefoneValidoInternacional,
} from "@/lib/internacionalizacao/telefone";
import { useEffect, useMemo, useRef, useState } from "react";

type LayoutProfissional =
  | "PHANYX_MODERNO"
  | "PHANYX_ACADEMICO"
  | "PHANYX_CLASSICO"
  | "PERSONALIZADO_CLASSICO"
  | "PERSONALIZADO_MODERNO"
  | "PERSONALIZADO_MARCA";

type ConfigInstituicao = {
  nomeFantasia?: string;
  nomeUnidadePrincipal?: string;
  razaoSocial?: string;
  cnpj?: string;
  telefone?: string;
  paisTelefone?: CountryCode;
  email?: string;
  cep?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  paisCodigo?: string | null;
  fusoHorario?: string;
  responsavelNome?: string;
  responsavelCargo?: string;
  logoUrl?: string;
  cidadeAssinatura?: string;
  contratoTemplate?: string;
  observacoesContrato?: string;
  estiloDocumento?: string;
  numero?: string;
  usarPapelTimbrado?: boolean;
  papelTimbradoUrl?: string;
  estiloPapelTimbrado?: string;
  certificadoAssinaturaUrl?: string;
  corRelatorio?: string;
};

function gerarPreviewBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function normalizarLayoutProfissional(estilo?: string): LayoutProfissional {
  switch (estilo) {
    case "PHANYX_MODERNO":
    case "PHANYX_ACADEMICO":
    case "PHANYX_CLASSICO":
    case "PERSONALIZADO_CLASSICO":
    case "PERSONALIZADO_MODERNO":
    case "PERSONALIZADO_MARCA":
      return estilo;
    case "INSTITUCIONAL":
    case "CLASSICO":
      return "PHANYX_CLASSICO";
    case "MINIMALISTA":
      return "PHANYX_ACADEMICO";
    case "SEM_COR":
      return "PERSONALIZADO_CLASSICO";
    case "COLORIDO":
      return "PERSONALIZADO_MODERNO";
    case "MARCA_DAGUA":
      return "PERSONALIZADO_MARCA";
    default:
      return "PERSONALIZADO_MODERNO";
  }
}

export default function ConfigInstituicaoPage() {
  const tGeo =
    useTranslations("InstitutionGeoSettings");

  const t =
    useTranslations(
      "AdminInstitutionSettings"
    );

  const locale = useLocale();

  const [montado, setMontado] =
    useState(false);

  const [form, setForm] = useState<ConfigInstituicao>({});
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [enviandoLogo, setEnviandoLogo] = useState(false);
  const [enviandoPapelTimbrado, setEnviandoPapelTimbrado] = useState(false);
  const [enviandoAssinatura, setEnviandoAssinatura] = useState(false);
  const [nomeArquivoAssinatura, setNomeArquivoAssinatura] = useState("");
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [nomeArquivoLogo, setNomeArquivoLogo] = useState("");
  const [ajudaLogoAberta, setAjudaLogoAberta] = useState(false);
  const [menuLogoAberto, setMenuLogoAberto] = useState(false);
  const [menuAssinaturaAberto, setMenuAssinaturaAberto] = useState(false);

  const [confirmacaoExclusao, setConfirmacaoExclusao] = useState<
    "logo" | "assinatura" | null
  >(null);

  const [excluindoImagem, setExcluindoImagem] = useState(false);
  const [nomeArquivoPapelTimbrado, setNomeArquivoPapelTimbrado] =
    useState("");
  const [mensagem, setMensagem] = useState("");
  const [previewPapelTimbrado, setPreviewPapelTimbrado] = useState("");
  const [modoLayout, setModoLayout] = useState<
    "PHANYX" | "PERSONALIZADO" | "SIMPLES"
  >("SIMPLES");
  const [previewAmpliada, setPreviewAmpliada] = useState(false);

  const inputFileLogoRef = useRef<HTMLInputElement | null>(null);
  const inputFilePapelRef = useRef<HTMLInputElement | null>(null);
  const inputFileAssinaturaRef = useRef<HTMLInputElement | null>(null);

  const layoutSelecionado = normalizarLayoutProfissional(
    form.estiloPapelTimbrado || form.estiloDocumento
  );

  const nomesPaises = useMemo(() => {
    try {
      return new Intl.DisplayNames(
        [locale],
        {
          type: "region",
        }
      );
    } catch {
      return new Intl.DisplayNames(
        ["pt-BR"],
        {
          type: "region",
        }
      );
    }
  }, [locale]);

  const paises = useMemo(() => {
    if (!montado) {
      return [];
    }

    return getCountries()
      .map((codigo) => ({
        codigo,
        nome:
          nomesPaises.of(codigo) ||
          codigo,
      }))
      .sort((a, b) =>
        a.nome.localeCompare(
          b.nome,
          locale
        )
      );
  }, [
    locale,
    montado,
    nomesPaises,
  ]);

  const fusosHorarios = useMemo(() => {
    if (!montado) {
      return [];
    }

    const intlComFusos =
      Intl as typeof Intl & {
        supportedValuesOf?: (
          chave: "timeZone"
        ) => string[];
      };

    const fallback = [
      "America/Sao_Paulo",
      "America/Manaus",
      "America/Rio_Branco",
      "America/New_York",
      "America/Chicago",
      "America/Denver",
      "America/Los_Angeles",
      "Europe/Lisbon",
      "Europe/London",
      "Europe/Madrid",
      "Europe/Paris",
      "Europe/Berlin",
      "Asia/Tokyo",
      "Asia/Shanghai",
      "Asia/Dubai",
      "Australia/Sydney",
      "Pacific/Auckland",
    ];

    const encontrados =
      intlComFusos.supportedValuesOf?.(
        "timeZone"
      ) || fallback;

    return Array.from(
      new Set([
        ...(form.fusoHorario
          ? [form.fusoHorario]
          : []),
        ...encontrados,
      ])
    );
  }, [
    montado,
    form.fusoHorario,
  ]);

  function usarFusoDoDispositivo() {
    const fuso =
      Intl.DateTimeFormat()
        .resolvedOptions()
        .timeZone;

    if (!fuso) {
      return;
    }

    setForm((prev) => ({
      ...prev,
      fusoHorario: fuso,
    }));
  }

  function montarPayloadConfiguracao(
    alteracoes: Partial<ConfigInstituicao> = {}
  ) {
    const dados = {
      ...form,
      ...alteracoes,
    };

    const layout = normalizarLayoutProfissional(
      dados.estiloPapelTimbrado || dados.estiloDocumento
    );

    const paisTelefone =
      (
        dados.paisTelefone ||
        dados.paisCodigo ||
        "BR"
      ) as CountryCode;

    const telefoneParaSalvar =
      dados.telefone
        ? normalizarTelefoneE164(
            dados.telefone,
            paisTelefone
          ) || dados.telefone
        : "";

    return {
      nomeFantasia: dados.nomeFantasia || "",
      nomeUnidadePrincipal: dados.nomeUnidadePrincipal || "",
      razaoSocial: dados.razaoSocial || "",
      cnpj: dados.cnpj || "",
      telefone: telefoneParaSalvar,
      email: dados.email || "",
      cep: dados.cep || "",
      endereco: dados.endereco || "",
      numero: dados.numero || "",
      cidade: dados.cidade || "",
      estado: dados.estado || "",
      paisCodigo:
        dados.paisCodigo || "",
      fusoHorario:
        dados.fusoHorario || "",

      responsavelNome: dados.responsavelNome || "",
      responsavelCargo: dados.responsavelCargo || "",
      cidadeAssinatura: dados.cidadeAssinatura || "",

      logoUrl: dados.logoUrl || "",
      certificadoAssinaturaUrl:
        dados.certificadoAssinaturaUrl || "",

      contratoTemplate: dados.contratoTemplate || "",
      observacoesContrato: dados.observacoesContrato || "",

      estiloDocumento: layout,
      estiloPapelTimbrado: layout,

      usarPapelTimbrado: Boolean(dados.usarPapelTimbrado),
      papelTimbradoUrl: dados.papelTimbradoUrl || "",

      corRelatorio: dados.corRelatorio || "AZUL",
    };
  }

  async function carregar() {
    try {
      setLoading(true);
      setMensagem("");

      const res = await fetch("/api/admin/configuracoes/instituicao", {
        cache: "no-store",
      });
      const json = await res.json();

      if (!res.ok) {
        throw new Error(
          json?.error ||
          json?.message ||
          t("messages.loadError")
        );
      }

      const layout = normalizarLayoutProfissional(
        json?.estiloPapelTimbrado || json?.estiloDocumento
      );

      const codigoPaisCarregado =
        String(
          json?.paisCodigo || ""
        )
          .trim()
          .toUpperCase();

      const paisPadraoTelefone =
        getCountries().includes(
          codigoPaisCarregado as CountryCode
        )
          ? (
              codigoPaisCarregado as CountryCode
            )
          : "BR";

      const telefonePreparado =
        prepararTelefoneParaFormulario(
          json?.telefone,
          paisPadraoTelefone
        );

      setForm({
        ...json,
        telefone:
          telefonePreparado.valor,
        paisTelefone:
          telefonePreparado.pais,
        estiloDocumento: layout,
        estiloPapelTimbrado: layout,
        usarPapelTimbrado: json?.usarPapelTimbrado ?? false,
        papelTimbradoUrl: json?.papelTimbradoUrl || "",
      });

      setPreviewPapelTimbrado(json?.papelTimbradoUrl || "");
    } catch (error: any) {
      console.error(
        "ERRO AO CARREGAR CONFIGURAÇÕES:",
        error
      );

      setMensagem(
        error?.message ||
        t("messages.loadError")
      );
    } finally {
      setLoading(false);
    }
  }

  async function salvar() {
    try {
      setSalvando(true);
      setMensagem("");

      const layout = normalizarLayoutProfissional(
        form.estiloPapelTimbrado || form.estiloDocumento
      );

      const paisTelefoneAtual =
        (
          form.paisTelefone ||
          form.paisCodigo ||
          "BR"
        ) as CountryCode;

      if (
        form.telefone &&
        !telefoneValidoInternacional(
          form.telefone,
          paisTelefoneAtual
        )
      ) {
        throw new Error(
          tGeo("phoneInvalid")
        );
      }

      const telefoneE164 =
        form.telefone
          ? normalizarTelefoneE164(
              form.telefone,
              paisTelefoneAtual
            )
          : "";

      const payload = {
        nomeFantasia: form.nomeFantasia || "",
        nomeUnidadePrincipal: form.nomeUnidadePrincipal || "",
        razaoSocial: form.razaoSocial || "",
        cnpj: form.cnpj || "",
        telefone: telefoneE164,
        email: form.email || "",
        cep: form.cep || "",
        endereco: form.endereco || "",
        numero: form.numero || "",
        cidade: form.cidade || "",
        estado: form.estado || "",
        paisCodigo:
          form.paisCodigo || "",
        fusoHorario:
          form.fusoHorario || "",

        responsavelNome: form.responsavelNome || "",
        responsavelCargo: form.responsavelCargo || "",
        cidadeAssinatura: form.cidadeAssinatura || "",

        logoUrl: form.logoUrl || "",
        certificadoAssinaturaUrl:
          form.certificadoAssinaturaUrl || "",

        contratoTemplate: form.contratoTemplate || "",
        observacoesContrato: form.observacoesContrato || "",

        estiloDocumento: layout,
        estiloPapelTimbrado: layout,

        usarPapelTimbrado: Boolean(form.usarPapelTimbrado),
        papelTimbradoUrl: form.papelTimbradoUrl || "",

        corRelatorio: form.corRelatorio || "AZUL",
      };

      const res = await fetch("/api/admin/configuracoes/instituicao", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const dataErro = await res.json().catch(() => null);

        throw new Error(
          dataErro?.error ||
          dataErro?.message ||
          t("messages.saveUnknownError")
        );
      }

      const data = await res.json();
      const configSalva = data?.config || data;

      setForm((prev) => ({
        ...prev,
        ...configSalva,
        certificadoAssinaturaUrl:
          configSalva?.certificadoAssinaturaUrl ||
          payload.certificadoAssinaturaUrl ||
          "",
        estiloDocumento: layout,
        estiloPapelTimbrado: layout,
      }));

      setMensagem(t("messages.saveSuccess"));
    } catch (error: any) {
      console.error("ERRO AO SALVAR CONFIGURAÇÕES:", error);

      setMensagem(
        error?.message || t("messages.saveError")
      );
    } finally {
      setSalvando(false);
    }
  }

  async function enviarLogo(file: File) {
    try {
      setEnviandoLogo(true);
      setMensagem("");
      setNomeArquivoLogo(file.name);

      const arquivoEnvio = await prepararLogoParaUpload(file);
      const formData = new FormData();
      formData.append("file", arquivoEnvio);

      const res = await fetch("/api/admin/upload/logo", {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (res.status === 413) {
        throw new ErroPreparacaoLogo("payloadTooLarge");
      }

      const textoResposta = await res.text();

      let data: any = {};

      try {
        data = textoResposta ? JSON.parse(textoResposta) : {};
      } catch {
        throw new Error(t("logo.messages.uploadStatusError", { status: res.status }));
      }

      if (!res.ok) {
        throw new Error(
          data?.error ||
          data?.message ||
          t("logo.messages.uploadStatusError", { status: res.status })
        );
      }

      const logoUrl =
        data?.url ||
        data?.logoUrl ||
        data?.arquivo?.url ||
        "";

      if (!logoUrl) {
        throw new Error(
          t("logo.messages.urlMissing")
        );
      }

      setForm((prev) => ({
        ...prev,
        logoUrl,
      }));

      setMensagem(t("logo.messages.success"));
      setMenuLogoAberto(false);
    } catch (error: any) {
      console.error("ERRO AO ENVIAR LOGO:", error);

      setMensagem(
        error instanceof ErroPreparacaoLogo
          ? t(`logo.messages.${error.codigo}`)
          : error?.message || t("logo.messages.error")
      );
    } finally {
      setEnviandoLogo(false);

      if (inputFileLogoRef.current) {
        inputFileLogoRef.current.value = "";
      }
    }
  }

  async function enviarPapelTimbrado(file: File) {
    try {
      setEnviandoPapelTimbrado(true);
      setMensagem("");
      setNomeArquivoPapelTimbrado(file.name);

      const previewBase64 = await gerarPreviewBase64(file);
      setPreviewPapelTimbrado(previewBase64);

      const resUploadUrl = await fetch("/api/admin/upload-url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nomeOriginal: file.name,
          mimeType: file.type,
          tamanho: file.size,
        }),
      });

      const jsonUploadUrl = await resUploadUrl.json();

      if (!resUploadUrl.ok) {
        throw new Error(jsonUploadUrl?.error || t("letterhead.messages.generateUploadError"));
      }

      const resUploadDireto = await fetch(jsonUploadUrl.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type,
        },
        body: file,
      });

      if (!resUploadDireto.ok) {
        throw new Error(t("letterhead.messages.storageError"));
      }

      setForm((prev) => ({
        ...prev,
        papelTimbradoUrl: jsonUploadUrl.arquivoUrl,
      }));

      setMensagem(t("letterhead.messages.success"));
    } catch {
      setMensagem(t("letterhead.messages.error"));
    } finally {
      setEnviandoPapelTimbrado(false);
    }
  }

  async function enviarAssinaturaDiretor(file: File) {
    try {
      setEnviandoAssinatura(true);
      setMensagem("");
      setNomeArquivoAssinatura(file.name);

      if (!["image/png", "image/jpeg", "image/jpg"].includes(file.type)) {
        setMensagem("Envie uma assinatura em PNG, JPG ou JPEG.");
        return;
      }

      const formData = new FormData();
      formData.append("file", file);

      const resUpload = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const dataUpload = await resUpload.json();

      if (!resUpload.ok) {
        throw new Error(dataUpload?.error || t("signature.messages.uploadError"));
      }

      const assinaturaUrl = dataUpload?.url || dataUpload?.arquivo?.url;

      if (!assinaturaUrl) {
        throw new Error(t("signature.messages.urlMissing"));
      }

      setForm((prev) => ({
        ...prev,
        certificadoAssinaturaUrl: assinaturaUrl,
      }));

      const resSalvar = await fetch("/api/admin/configuracoes/instituicao", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          certificadoAssinaturaUrl: assinaturaUrl,
        }),
      });

      if (!resSalvar.ok) {
        throw new Error(t("signature.messages.saveError"));
      }

      setMensagem(t("signature.messages.success"));
      setMenuAssinaturaAberto(false);
    } catch (error: any) {
      setMensagem(error?.message || t("signature.messages.error"));
    } finally {
      setEnviandoAssinatura(false);
    }
  }

  async function excluirImagemInstitucional(
    tipo: "logo" | "assinatura"
  ) {
    try {
      setExcluindoImagem(true);
      setMensagem("");

      const alteracoes: Partial<ConfigInstituicao> =
        tipo === "logo"
          ? { logoUrl: "" }
          : { certificadoAssinaturaUrl: "" };

      const payload = montarPayloadConfiguracao(alteracoes);

      const res = await fetch(
        "/api/admin/configuracoes/instituicao",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const textoResposta = await res.text();

      let data: any = {};

      try {
        data = textoResposta
          ? JSON.parse(textoResposta)
          : {};
      } catch {
        throw new Error(
          textoResposta ||
          `O servidor retornou uma resposta inválida (${res.status}).`
        );
      }

      if (!res.ok) {
        throw new Error(
          data?.error ||
          data?.message ||
          "Não foi possível excluir a imagem."
        );
      }

      const configSalva = data?.config || data;

      if (tipo === "logo") {
        setForm((prev) => ({
          ...prev,
          ...configSalva,
          logoUrl: "",
        }));

        setNomeArquivoLogo("");
        setMenuLogoAberto(false);
        setMensagem(t("logo.messages.deleteSuccess"));
      } else {
        setForm((prev) => ({
          ...prev,
          ...configSalva,
          certificadoAssinaturaUrl: "",
        }));

        setNomeArquivoAssinatura("");
        setMenuAssinaturaAberto(false);
        setMensagem(
          "Assinatura do diretor excluída com sucesso."
        );
      }

      setConfirmacaoExclusao(null);
    } catch (error: any) {
      console.error(
        "ERRO AO EXCLUIR IMAGEM INSTITUCIONAL:",
        error
      );

      setMensagem(
        error?.message ||
        "Não foi possível excluir a imagem."
      );
    } finally {
      setExcluindoImagem(false);
    }
  }

  async function buscarEnderecoPorCep(cepInformado: string) {
    const cepLimpo = cepInformado
      .replace(/\D/g, "")
      .slice(0, 8);

    const cepFormatado =
      cepLimpo.length === 8
        ? `${cepLimpo.slice(0, 5)}-${cepLimpo.slice(5)}`
        : cepLimpo;

    setForm((prev) => ({
      ...prev,
      cep: cepFormatado,
    }));

    if (cepLimpo.length !== 8) {
      setMensagem(t("messages.postalCodeInvalid"));
      return;
    }

    try {
      setBuscandoCep(true);
      setMensagem("");

      const res = await fetch(
        `https://viacep.com.br/ws/${cepLimpo}/json/`,
        {
          cache: "no-store",
        }
      );

      if (!res.ok) {
        throw new Error(
          `Não foi possível consultar o CEP (${res.status}).`
        );
      }

      const data = await res.json();

      if (data?.erro === true) {
        setMensagem(
          t("messages.postalCodeNotFound")
        );
        return;
      }

      setForm((prev) => ({
        ...prev,
        cep: cepFormatado,
        endereco:
          data?.logradouro ||
          prev.endereco ||
          "",
        cidade:
          data?.localidade ||
          prev.cidade ||
          "",
        estado:
          data?.uf ||
          prev.estado ||
          "",
        paisCodigo:
          prev.paisCodigo || "BR",
        cidadeAssinatura:
          prev.cidadeAssinatura ||
          data?.localidade ||
          "",
      }));
    } catch (error: any) {
      console.error("ERRO AO BUSCAR CEP:", error);

      setMensagem(
        error?.message ||
        t("messages.postalCodeLookupError")
      );
    } finally {
      setBuscandoCep(false);
    }
  }

  useEffect(() => {
    setMontado(true);
  }, []);

  useEffect(() => {
    carregar();
  }, []);

  const previewSrc =
    previewPapelTimbrado && previewPapelTimbrado.trim() !== ""
      ? previewPapelTimbrado
      : form.papelTimbradoUrl || "";

  const nomePreview = form.nomeFantasia || form.razaoSocial || "Instituição";
  const contatoPreview = [
    form.cnpj || "CNPJ não informado",
    form.telefone || "Telefone não informado",
    form.email || "E-mail não informado",
  ]
    .filter(Boolean)
    .join(" • ");

  const cidadeEstadoPreview = [form.cidade || "", form.estado || ""]
    .filter(Boolean)
    .join(" - ");

  function renderCabecalhoPreview(claro = false) {
    return (
      <div className="flex items-center gap-2">
        <div className="logo-preview-bg flex h-10 w-10 items-center justify-center overflow-hidden rounded-md">
          {form.logoUrl ? (
            <img
              src={form.logoUrl}
              alt="Logo da instituição"
              className="max-h-9 max-w-9 object-contain"
            />
          ) : (
            <span className="text-[8px] text-slate-400">LOGO</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-[10px] font-semibold ${claro ? "text-white" : "text-slate-800"
              }`}
          >
            {nomePreview}
          </div>
          <div
            className={`truncate text-[8px] ${claro ? "text-slate-200" : "text-slate-400"
              }`}
          >
            {cidadeEstadoPreview || t("preview.cityState")}
          </div>
        </div>
      </div>
    );
  }

  function renderLinhasTexto() {
    return (
      <div className="space-y-2">
        <div className="h-1.5 w-full rounded bg-slate-200" />
        <div className="h-1.5 w-full rounded bg-slate-200" />
        <div className="h-1.5 w-5/6 rounded bg-slate-200" />
        <div className="h-1.5 w-full rounded bg-slate-200" />
        <div className="h-1.5 w-2/3 rounded bg-slate-200" />
      </div>
    );
  }

  function renderPreviewPapelTimbrado() {
    if (modoLayout === "SIMPLES") {
      return (
        <div
          className="preview-papel phanyx-paper-surface relative h-full w-full p-6"
          style={{ backgroundColor: "#ffffff", color: "#020617" }}
        >
          <div className="mb-6 flex items-center gap-2">
            <div className="logo-preview-bg flex h-10 w-10 items-center justify-center overflow-hidden rounded-md border border-slate-200">
              {form.logoUrl ? (
                <img
                  src={form.logoUrl}
                  alt="Logo da instituição"
                  className="max-h-9 max-w-9 object-contain"
                />
              ) : (
                <span className="text-[8px] text-slate-400">LOGO</span>
              )}
            </div>

            <div>
              <div className="text-[10px] font-semibold text-slate-900">
                {nomePreview}
              </div>
              <div className="text-[8px] text-slate-500">
                {cidadeEstadoPreview || t("preview.cityState")}
              </div>
            </div>
          </div>

          <div className="mt-8">
            <div className="mb-4 text-[11px] font-semibold text-slate-900">
              {t("reports.institutionalDocument")}
            </div>
            {renderLinhasTexto()}
          </div>

          <div className="absolute bottom-5 left-6 right-6 border-t border-slate-200 pt-2 text-center text-[7px] text-slate-500">
            {contatoPreview}
          </div>
        </div>
      );
    }
    if (layoutSelecionado === "PHANYX_MODERNO") {
      return (
        <div className="preview-papel phanyx-paper-surface relative h-full w-full overflow-hidden bg-white">
          <div className="absolute left-0 top-0 h-full w-5 bg-slate-300" />
          <div className="absolute left-0 top-0 h-14 w-full bg-slate-100" />
          <div className="absolute bottom-0 right-0 h-5 w-[60%] bg-slate-200" />
          <div className="absolute bottom-0 right-[18%] h-3 w-[35%] bg-[#2b6cb0]" />
          <div className="absolute bottom-0 right-[8%] h-2 w-[22%] bg-[#63b3ed]" />

          <div className="relative z-10 flex h-full flex-col justify-between px-6 pb-5 pt-4">
            <div className="ml-4 mt-1">{renderCabecalhoPreview(false)}</div>

            <div className="ml-6 mr-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 text-[11px] font-semibold text-slate-800">
                {t("reports.institutionalDocument")}
              </div>
              {renderLinhasTexto()}
            </div>

            <div className="ml-6 text-[7px] text-slate-500">
              {contatoPreview}
            </div>
          </div>
        </div>
      );
    }

    if (layoutSelecionado === "PHANYX_ACADEMICO") {
      return (
        <div className="preview-papel phanyx-paper-surface relative flex h-full w-full flex-col justify-between overflow-hidden bg-white px-5 py-4">
          {form.logoUrl && (
            <img
              src={form.logoUrl}
              alt="Marca d'água"
              className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 object-contain opacity-5"
            />
          )}

          <div>
            <div className="border-b border-slate-300 pb-3 text-center">
              <div className="mx-auto mb-2 flex justify-center">
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border bg-white">
                  {form.logoUrl ? (
                    <img
                      src={form.logoUrl}
                      alt="Logo da instituição"
                      className="max-h-10 max-w-10 object-contain"
                    />
                  ) : (
                    <span className="text-[8px] text-slate-400">LOGO</span>
                  )}
                </div>
              </div>
              <div className="text-[11px] font-semibold text-slate-800">
                {nomePreview}
              </div>
              <div className="mt-1 text-[8px] text-slate-500">
                {cidadeEstadoPreview || t("preview.cityState")}
              </div>
            </div>

            <div className="mt-5">{renderLinhasTexto()}</div>
          </div>

          <div className="border-t border-slate-300 pt-3 text-center text-[7px] text-slate-500">
            {contatoPreview}
          </div>
        </div>
      );
    }

    if (layoutSelecionado === "PHANYX_CLASSICO") {
      return (
        <div className="preview-papel phanyx-paper-surface relative h-full w-full overflow-hidden bg-white">
          <div className="absolute left-0 top-0 h-4 w-full bg-[#1b1b1b]" />
          <div className="absolute right-0 top-0 h-4 w-24 bg-[#1693d1]" />
          <div className="absolute bottom-0 left-0 h-14 w-full bg-[#1b1b1b]" />
          <div className="absolute bottom-10 left-0 h-[1px] w-full bg-slate-300" />

          <div className="relative z-10 flex h-full flex-col justify-between px-5 py-5">
            <div>
              <div className="flex items-start justify-between">
                <div className="max-w-[60%]">{renderCabecalhoPreview()}</div>
                <div className="text-right text-[7px] text-slate-500">
                  <div>{form.email || "email@instituicao.com"}</div>
                  <div>{form.telefone || "(00) 00000-0000"}</div>
                </div>
              </div>

              <div className="mt-6 text-[11px] font-semibold text-slate-800">
                {t("reports.institutionalDocumentPremium")}
              </div>

              <div className="mt-4">{renderLinhasTexto()}</div>
            </div>

            <div className="text-center text-[7px] text-slate-500">
              {contatoPreview}
            </div>
          </div>
        </div>
      );
    }

    if (!previewSrc) {
      return (
        <div className="flex h-full w-full items-center justify-center px-4 text-center text-xs text-slate-400">
          {t("letterhead.previewEmpty")}
        </div>
      );
    }

    if (layoutSelecionado === "PERSONALIZADO_MARCA") {
      return (
        <div className="phanyx-paper-surface relative h-full w-full bg-white">
          <img
            src={previewSrc}
            alt={t("letterhead.previewAlt")}
            className="absolute inset-0 m-auto max-h-[75%] max-w-[75%] object-contain opacity-15"
          />

          <div className="relative z-10 flex h-full flex-col justify-between p-4">
            <div>{renderCabecalhoPreview()}</div>
            {renderLinhasTexto()}
            <div className="border-t border-slate-200 pt-2 text-center text-[7px] text-slate-500">
              {contatoPreview}
            </div>
          </div>
        </div>
      );
    }

    if (layoutSelecionado === "PERSONALIZADO_MODERNO") {
      return (
        <div className="phanyx-paper-surface relative h-full w-full bg-white">
          <div className="absolute left-0 top-0 h-full w-5 bg-slate-200" />
          <img
            src={previewSrc}
            alt={t("letterhead.previewAlt")}
            className="absolute inset-0 m-auto max-h-[75%] max-w-[75%] object-contain opacity-15"
          />
          <div className="absolute left-8 right-3 top-3 rounded-lg bg-white p-2">
            {renderCabecalhoPreview()}
          </div>
          <div className="absolute bottom-3 left-8 right-3 rounded-lg bg-white p-2 text-center text-[7px] text-slate-600">
            {contatoPreview}
          </div>
        </div>
      );
    }

    return (
      <div className="phanyx-paper-surface relative h-full w-full bg-white">
        <div className="absolute top-0 h-4 w-full bg-slate-300" />
        <img
          src={previewSrc}
          alt={t("letterhead.previewAlt")}
          className="absolute left-0 right-0 top-5 bottom-10 m-auto h-[calc(100%-52px)] w-full object-contain grayscale"
        />
        <div className="absolute left-4 right-4 top-6 rounded-lg bg-white/85 p-2">
          {renderCabecalhoPreview()}
        </div>
        <div className="absolute bottom-3 left-4 right-4 rounded-lg bg-white/85 p-2 text-center text-[7px] text-slate-600">
          {contatoPreview}
        </div>
      </div>
    );
  }

  function LayoutCard({
    value,
    titulo,
    subtitulo,
    bullets,
  }: {
    value: LayoutProfissional;
    titulo: string;
    subtitulo: string;
    bullets: string[];
  }) {
    const ativo = layoutSelecionado === value;

    return (
      <button
        type="button"
        onClick={() =>
          setForm((prev) => ({
            ...prev,
            estiloDocumento: value,
            estiloPapelTimbrado: value,
          }))
        }
        className={`cfg-layout-card ${ativo ? "ativo" : ""}`}
      >
        <div className="mb-2 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
          <div className="h-[96px] w-full">{renderMiniatura(value)}</div>
        </div>

        <div className="text-sm font-semibold text-slate-800">{titulo}</div>
        <div className="mt-1 text-[11px] text-slate-500">{subtitulo}</div>

        <div className="mt-2 space-y-0.5 text-[11px] text-slate-700">
          {bullets.map((item) => (
            <div key={item}>✓ {item}</div>
          ))}
        </div>
      </button>
    );
  }

  function renderMiniatura(layout: LayoutProfissional) {
    if (layout === "PHANYX_MODERNO") {
      return (
        <div className="preview-papel phanyx-paper-surface relative h-full w-full overflow-hidden bg-white">
          <div className="absolute left-0 top-0 h-full w-3 bg-slate-900" />
          <div className="absolute left-0 top-0 h-7 w-full bg-[#0e2f5a]" />
          <div className="absolute bottom-0 right-0 h-3 w-[55%] bg-[#0e2f5a]" />
          <div className="absolute bottom-0 right-[18%] h-1.5 w-[32%] bg-[#2b6cb0]" />
          <div className="absolute bottom-0 right-[8%] h-1 w-[20%] bg-[#63b3ed]" />
          <div className="absolute left-4 top-4 right-3 rounded-lg bg-white p-2 shadow-sm">
            <div className="mb-1.5 h-2 w-20 rounded bg-slate-300" />
            <div className="space-y-1">
              <div className="h-1 w-full rounded bg-slate-200" />
              <div className="h-1 w-5/6 rounded bg-slate-200" />
              <div className="h-1 w-full rounded bg-slate-200" />
            </div>
          </div>
        </div>
      );
    }

    if (layout === "PHANYX_ACADEMICO") {
      return (
        <div className="phanyx-paper-surface relative h-full w-full bg-white px-3 py-2">
          <div className="mx-auto mb-2 h-6 w-6 rounded-full border bg-white" />
          <div className="border-b border-slate-300 pb-2 text-center">
            <div className="mx-auto h-1.5 w-20 rounded bg-slate-300" />
            <div className="mx-auto mt-1.5 h-1 w-14 rounded bg-slate-200" />
          </div>
          <div className="mt-3 space-y-1">
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-4/5 rounded bg-slate-200" />
          </div>
        </div>
      );
    }

    if (layout === "PHANYX_CLASSICO") {
      return (
        <div className="preview-papel phanyx-paper-surface relative h-full w-full overflow-hidden bg-white">
          <div className="absolute left-0 top-0 h-2.5 w-full bg-[#1b1b1b]" />
          <div className="absolute right-0 top-0 h-2.5 w-12 bg-[#1693d1]" />
          <div className="absolute bottom-0 left-0 h-8 w-full bg-[#1b1b1b]" />
          <div className="absolute left-3 top-4 h-1.5 w-16 rounded bg-slate-300" />
          <div className="absolute right-3 top-4 h-6 w-14 rounded border border-slate-200" />
          <div className="absolute left-3 right-3 top-8 space-y-1">
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-5/6 rounded bg-slate-200" />
            <div className="h-1 w-full rounded bg-slate-200" />
          </div>
        </div>
      );
    }

    if (layout === "PERSONALIZADO_MARCA") {
      return (
        <div className="phanyx-paper-surface relative h-full w-full bg-white">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={t("preview.thumbnailAlt")}
              className="absolute inset-0 m-auto max-h-[70%] max-w-[70%] object-contain opacity-15"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-[10px] text-slate-400">
              {t("preview.noImage")}
            </div>
          )}
          <div className="absolute left-3 right-3 top-3 h-1.5 rounded bg-slate-300" />
          <div className="absolute left-3 right-3 bottom-3 h-1.5 rounded bg-slate-200" />
        </div>
      );
    }

    if (layout === "PERSONALIZADO_MODERNO") {
      return (
        <div className="phanyx-paper-surface relative h-full w-full bg-white">
          <div className="absolute left-0 top-0 h-full w-3 bg-slate-800" />
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={t("preview.thumbnailAlt")}
              className="absolute left-3 top-0 h-full w-[calc(100%-12px)] object-cover"
            />
          ) : (
            <div className="absolute left-3 right-0 top-0 bottom-0 flex items-center justify-center text-[10px] text-slate-400">
              {t("preview.noImage")}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="relative h-full w-full bg-white">
        <div className="absolute top-0 h-2.5 w-full bg-slate-300" />
        {previewSrc ? (
          <img
            src={previewSrc}
            alt={t("preview.thumbnailAlt")}
            className="absolute inset-0 m-auto h-[75%] w-[85%] object-contain grayscale"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] text-slate-400">
            {t("preview.noImage")}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-6 text-slate-700 dark:text-slate-200">
        {t("page.loading")}
      </div>
    );
  }

  return (
    <>
      {confirmacaoExclusao && (
        <div className="phanyx-modal-imagem-overlay fixed inset-0 z-[10000] flex items-center justify-center p-4">
          <div className="phanyx-modal-imagem-card w-full max-w-md rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="phanyx-modal-imagem-icone flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl">
                ⚠️
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="phanyx-modal-imagem-titulo text-lg font-bold">
                  {confirmacaoExclusao === "logo"
                    ? t(
                        "logo.deleteModal.title"
                      )
                    : t(
                        "signature.deleteModal.title"
                      )}
                </h2>

                <p className="phanyx-modal-imagem-texto mt-2 text-sm leading-6">
                  {confirmacaoExclusao === "logo"
                    ? t(
                        "logo.deleteModal.description"
                      )
                    : t(
                        "signature.deleteModal.description"
                      )}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirmacaoExclusao(null)}
                disabled={excluindoImagem}
                className="phanyx-modal-imagem-cancelar rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t(
                  "common.cancel"
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  excluirImagemInstitucional(confirmacaoExclusao)
                }
                disabled={excluindoImagem}
                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {excluindoImagem
                  ? t(
                      "common.deleting"
                    )
                  : t(
                      "common.delete"
                    )}
              </button>
            </div>
          </div>
        </div>
      )}
      {previewAmpliada && (
        <div className="fixed inset-0 z-[9999] bg-slate-950/70 p-4">
          <div className="mx-auto flex h-full max-w-5xl flex-col justify-center">
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewAmpliada(false)}
                className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-800"
              >
                Fechar visualização
              </button>
            </div>

            <div className="mx-auto flex max-h-[88vh] w-full items-center justify-center rounded-2xl bg-white p-4 shadow-2xl">
              <div className="h-[80vh] w-[56vh] max-w-full overflow-hidden rounded-lg border bg-white shadow-sm">
                {renderPreviewPapelTimbrado()}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="phanyx-config-instituicao max-w-7xl space-y-6 p-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white">
            {"\u{1F3E2}"}{" "}
            {t("page.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t(
              "page.description"
            )}
          </p>
        </div>

        {mensagem && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            {mensagem}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
              {t(
                "sections.institutionalData"
              )}
            </h2>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.tradeName.label")}
                </label>
                <input
                  value={form.nomeFantasia || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nomeFantasia: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.tradeName.placeholder")}
                />
              </div>

              <div className="md:col-span-2">
  <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
    {t("fields.mainUnitName.label")}
  </label>

  <input
    value={form.nomeUnidadePrincipal || ""}
    onChange={(e) =>
      setForm((prev) => ({
        ...prev,
        nomeUnidadePrincipal: e.target.value,
      }))
    }
    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
    placeholder={t("fields.mainUnitName.placeholder")}
  />

  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
    {t(
      "fields.mainUnitName.hint",
      {
        tag: "{{nomePolo}}",
      }
    )}
  </p>
</div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.legalName.label")}
                </label>
                <input
                  value={form.razaoSocial || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, razaoSocial: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.legalName.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.taxId.label")}
                </label>
                <input
                  value={form.cnpj || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, cnpj: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder="00.000.000/0000-00"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {tGeo("phone")}
                </label>

                <CampoTelefoneInternacional
                  id="telefone-instituicao"
                  value={
                    form.telefone || ""
                  }
                  pais={
                    (
                      form.paisTelefone ||
                      form.paisCodigo ||
                      "BR"
                    ) as CountryCode
                  }
                  onChange={(
                    valor,
                    pais
                  ) =>
                    setForm((prev) => ({
                      ...prev,
                      telefone: valor,
                      paisTelefone: pais,
                    }))
                  }
                />

                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {tGeo("phoneHint")}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.email.label")}
                </label>
                <input
                  value={form.email || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.email.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.postalCode.label")}
                </label>
                <input
                  value={form.cep || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, cep: e.target.value }))
                  }
                  onBlur={(e) => buscarEnderecoPorCep(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.postalCode.placeholder")}
                />
                {buscandoCep && (
                  <p className="mt-1 text-xs text-slate-500">
                    {t(
                      "fields.postalCode.searching"
                    )}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {tGeo("country")}
                </label>

                <div className="flex items-center gap-2">
                  <select
                    value={
                      form.paisCodigo || ""
                    }
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        paisCodigo:
                          e.target.value,
                      }))
                    }
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="">
                      {tGeo(
                        "selectCountry"
                      )}
                    </option>

                    {paises.map(
                      (pais) => (
                        <option
                          key={
                            pais.codigo
                          }
                          value={
                            pais.codigo
                          }
                        >
                          {pais.nome}
                        </option>
                      )
                    )}
                  </select>

                  {form.paisCodigo && (
                    <div className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
                      <BandeiraPais
                        codigo={
                          form.paisCodigo
                        }
                        nome={
                          nomesPaises.of(
                            form.paisCodigo as CountryCode
                          ) ||
                          form.paisCodigo
                        }
                        className="h-full w-full rounded-lg object-cover"
                      />
                    </div>
                  )}
                </div>

                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {tGeo(
                    "countryHint"
                  )}
                </p>
              </div>

              <PreferenciaMoedaInstitucional pais={form.paisCodigo} locale={locale} />

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {tGeo("timezone")}
                </label>

                <select
                  value={
                    form.fusoHorario || ""
                  }
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      fusoHorario:
                        e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="">
                    {tGeo(
                      "selectTimezone"
                    )}
                  </option>

                  {fusosHorarios.map(
                    (fuso) => (
                      <option
                        key={fuso}
                        value={fuso}
                      >
                        {fuso.replace(
                          /_/g,
                          " "
                        )}
                      </option>
                    )
                  )}
                </select>

                <button
                  type="button"
                  onClick={
                    usarFusoDoDispositivo
                  }
                  className="mt-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {tGeo(
                    "useDeviceTimezone"
                  )}
                </button>

                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {tGeo(
                    "timezoneHint"
                  )}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.state.label")}
                </label>
                <input
                  value={form.estado || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, estado: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.state.placeholder")}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.address.label")}
                </label>
                <input
                  value={form.endereco || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, endereco: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.address.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.number.label")}
                </label>
                <input
                  value={form.numero || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, numero: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.number.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.city.label")}
                </label>
                <input
                  value={form.cidade || ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, cidade: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.city.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.legalRepresentative.label")}
                </label>
                <input
                  value={form.responsavelNome || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      responsavelNome: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.legalRepresentative.placeholder")}
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.representativeRole.label")}
                </label>
                <input
                  value={form.responsavelCargo || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      responsavelCargo: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.representativeRole.placeholder")}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.signatureCity.label")}
                </label>
                <input
                  value={form.cidadeAssinatura || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      cidadeAssinatura: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.signatureCity.placeholder")}
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("fields.contractNotes.label")}
                </label>
                <textarea
                  value={form.observacoesContrato || ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      observacoesContrato: e.target.value,
                    }))
                  }
                  rows={3}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder={t("fields.contractNotes.placeholder")}
                />
              </div>

              <div className="md:col-span-2 rounded-2xl border border-blue-100 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
                <h3 className="text-sm font-bold text-blue-900">
                  {t(
                    "contractTemplates.title"
                  )}
                </h3>

                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {t(
                    "contractTemplates.description"
                  )}
                </p>

                <Link
                  href="/admin/documentos/templates"
                  className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {t(
                    "contractTemplates.action"
                  )}
                </Link>
              </div>
            </div>

            <div className="mt-6">
              <button
                onClick={salvar}
                disabled={salvando}
                className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {salvando
                  ? t("actions.saving")
                  : t(
                      "actions.save"
                    )}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="relative mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
                  {t("logo.title")}
                </h2>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAjudaLogoAberta((aberta) => !aberta)
                    }
                    aria-label={
                      ajudaLogoAberta
                        ? "Fechar orientações da logo"
                        : "Abrir orientações da logo"
                    }
                    aria-expanded={ajudaLogoAberta}
                    title="Configurações recomendadas para a logo"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-blue-300 bg-blue-50 text-xs font-bold text-blue-700 transition hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900"
                  >
                    i
                  </button>

                  {form.logoUrl && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuLogoAberto((aberto) => !aberto);
                          setMenuAssinaturaAberto(false);
                        }}
                        aria-label={t("logo.edit")}
                        title={t("logo.edit")}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-sm transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
                      >
                        ✏️
                      </button>

                      {menuLogoAberto && (
                        <div className="phanyx-menu-imagem absolute right-0 top-9 z-40 w-48 overflow-hidden rounded-xl p-1 shadow-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuLogoAberto(false);
                              inputFileLogoRef.current?.click();
                            }}
                            className="phanyx-menu-imagem-trocar flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition"
                          >
                            <span aria-hidden="true">🔄</span>
                            <span>{t("logo.change")}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMenuLogoAberto(false);
                              setConfirmacaoExclusao("logo");
                            }}
                            className="phanyx-menu-imagem-excluir flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition"
                          >
                            <span aria-hidden="true">🗑️</span>
                            <span>{t("logo.delete")}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {ajudaLogoAberta && (
                <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-slate-700 shadow-sm dark:border-blue-900 dark:bg-blue-950/40 dark:text-slate-200">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="font-bold text-blue-900 dark:text-blue-200">
                      Configurações recomendadas
                    </h3>

                    <button
                      type="button"
                      onClick={() => setAjudaLogoAberta(false)}
                      className="rounded-lg px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900"
                    >
                      Fechar
                    </button>
                  </div>

                  <div className="space-y-2 text-xs leading-5 sm:text-sm">
                    <p>
                      <strong>Formato preferencial:</strong> PNG com fundo transparente.
                    </p>

                    <p>
                      <strong>{t("logo.acceptedFormatsLabel")}</strong>{" "}{t("logo.acceptedFormats")}.
                    </p>

                    <p>
                      <strong>{t("logo.recommendedSizeLabel")}</strong>{" "}{t("logo.recommendedSize")}
                      no lado maior.
                    </p>

                    <p>
                      <strong>Peso máximo:</strong> 5 MB.
                    </p>

                    <p>
                      <strong>Proporção:</strong> mantenha a proporção original da marca,
                      sem esticar ou achatar.
                    </p>

                    <p>
                      <strong>Margens:</strong> evite espaços vazios excessivos ao redor
                      da logo.
                    </p>

                    <p>
                      Para logos horizontais, uma medida como
                      <strong> 1.200 × 600 px</strong> funciona bem. Para logos quadradas,
                      use aproximadamente <strong>800 × 800 px</strong>.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex h-28 w-full items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                {form.logoUrl ? (
                  <img
                    src={form.logoUrl}
                    alt="Logo da instituição"
                    className="max-h-20 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-sm text-slate-500">
                    {t("logo.empty")}
                  </span>
                )}
              </div>

              <input
                ref={inputFileLogoRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  await enviarLogo(file);
                }}
              />

              {!form.logoUrl && (
                <button
                  type="button"
                  onClick={() => inputFileLogoRef.current?.click()}
                  disabled={enviandoLogo}
                  className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {enviandoLogo ? t("logo.sending") : t("logo.select")}
                </button>
              )}

              <div className="mt-3 w-full rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-2 dark:bg-slate-800 dark:text-slate-300">
                <div>
                  {nomeArquivoLogo
                    ? t("common.selectedFile", { name: nomeArquivoLogo })
                    : t("logo.acceptedFormats")}
                </div>

                <p>{t("logo.uploadHelp")}</p>

                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-cyan-900 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-100">
                  {t("logo.backgroundRemoval.before")}
                  <a
                    href={backgroundRemoverPath(locale)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 font-bold underline"
                  >
                    {t("common.openBackgroundRemover")}
                  </a>
                  {" "}{t("logo.backgroundRemoval.after")}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="relative mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
                  {t("signature.title")}
                </h2>

                {form.certificadoAssinaturaUrl && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuAssinaturaAberto(
                          (aberto) => !aberto
                        );
                        setMenuLogoAberto(false);
                      }}
                      aria-label={t("signature.edit")}
                      title={t("signature.edit")}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-300 bg-white text-sm transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      ✏️
                    </button>

                    {menuAssinaturaAberto && (
                      <div className="phanyx-menu-imagem absolute right-0 top-9 z-40 w-56 overflow-hidden rounded-xl p-1 shadow-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuAssinaturaAberto(false);
                            inputFileAssinaturaRef.current?.click();
                          }}
                          className="phanyx-menu-imagem-trocar flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition"
                        >
                          <span aria-hidden="true">🔄</span>
                          <span>{t("signature.change")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMenuAssinaturaAberto(false);
                            setConfirmacaoExclusao("assinatura");
                          }}
                          className="phanyx-menu-imagem-excluir flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition"
                        >
                          <span aria-hidden="true">🗑️</span>
                          <span>{t("signature.delete")}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex h-28 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                {form.certificadoAssinaturaUrl ? (
                  <img
                    src={form.certificadoAssinaturaUrl}
                    alt={t("signature.alt")}
                    className="max-h-24 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-sm text-slate-500">
                    {t("signature.empty")}
                  </span>
                )}
              </div>

              <input
                ref={inputFileAssinaturaRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  await enviarAssinaturaDiretor(file);
                }}
              />

              {!form.certificadoAssinaturaUrl && (
                <button
                  type="button"
                  onClick={() =>
                    inputFileAssinaturaRef.current?.click()
                  }
                  disabled={enviandoAssinatura}
                  className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  {enviandoAssinatura
                    ? t("signature.sending")
                    : t("signature.select")}
                </button>
              )}

              <div className="mt-3 w-full rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-2 dark:bg-slate-800 dark:text-slate-300">
                <div>
                  {nomeArquivoAssinatura
                    ? t("common.selectedFile", { name: nomeArquivoAssinatura })
                    : t("signature.acceptedFormats")}
                </div>

                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3 text-cyan-900 dark:border-cyan-800 dark:bg-cyan-950/40 dark:text-cyan-100">
                  {t("signature.backgroundRemoval.before")}
                  <a
                    href={backgroundRemoverPath(locale)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-1 font-bold underline"
                  >
                    {t("common.openBackgroundRemover")}
                  </a>
                  {" "}{t("signature.backgroundRemoval.after")}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <h3 className="mb-3 text-lg font-semibold text-slate-800 dark:text-white">
                {t("letterhead.title")}
              </h3>

              <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">

                <button
                  type="button"
                  onClick={() => setModoLayout("SIMPLES")}
                  className={`cfg-layout-card ${modoLayout === "SIMPLES" ? "ativo" : ""}`}
                >
                  <div className="text-sm font-semibold">{t("letterhead.modes.simple.title")}</div>
                  <p className="mt-1 text-[11px]">{t("letterhead.modes.simple.subtitle")}</p>
                </button>

                <button
                  type="button"
                  onClick={() => setModoLayout("PHANYX")}
                  className={`cfg-layout-card ${modoLayout === "PHANYX" ? "ativo" : ""}`}
                >
                  <div className="text-sm font-semibold">{t("letterhead.modes.phanyx.title")}</div>
                  <p className="mt-1 text-[11px]">{t("letterhead.modes.phanyx.subtitle")}</p>
                </button>

                <button
                  type="button"
                  onClick={() => setModoLayout("PERSONALIZADO")}
                  className={`cfg-layout-card ${modoLayout === "PERSONALIZADO" ? "ativo" : ""}`}
                >
                  <div className="text-sm font-semibold">{t("letterhead.modes.custom.title")}</div>
                  <p className="mt-1 text-[11px]">{t("letterhead.modes.custom.subtitle")}</p>
                </button>

              </div>

              {modoLayout === "PHANYX" && (
                <div className="grid gap-3">
                  <LayoutCard
                    value="PHANYX_MODERNO"
                    titulo={t("letterhead.presets.phanyx.executive.title")}
                    subtitulo={t("letterhead.presets.phanyx.executive.subtitle")}
                    bullets={[t("letterhead.presets.phanyx.executive.bullets.first"), t("letterhead.presets.phanyx.executive.bullets.second"), t("letterhead.presets.phanyx.executive.bullets.third")]}
                  />

                  <LayoutCard
                    value="PHANYX_ACADEMICO"
                    titulo={t("letterhead.presets.phanyx.academic.title")}
                    subtitulo={t("letterhead.presets.phanyx.academic.subtitle")}
                    bullets={[t("letterhead.presets.phanyx.academic.bullets.first"), t("letterhead.presets.phanyx.academic.bullets.second"), t("letterhead.presets.phanyx.academic.bullets.third")]}
                  />

                  <LayoutCard
                    value="PHANYX_CLASSICO"
                    titulo={t("letterhead.presets.phanyx.classic.title")}
                    subtitulo={t("letterhead.presets.phanyx.classic.subtitle")}
                    bullets={[t("letterhead.presets.phanyx.classic.bullets.first"), t("letterhead.presets.phanyx.classic.bullets.second"), t("letterhead.presets.phanyx.classic.bullets.third")]}
                  />
                </div>
              )}

              {modoLayout === "PERSONALIZADO" && (
                <div className="space-y-4">
                  <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.usarPapelTimbrado || false}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          usarPapelTimbrado: e.target.checked,
                        }))
                      }
                    />
                    {t("letterhead.activateUploaded")}
                  </label>

                  <div className="grid gap-3">
                    <LayoutCard
                      value="PERSONALIZADO_CLASSICO"
                      titulo={t("letterhead.presets.custom.classic.title")}
                      subtitulo={t("letterhead.presets.custom.classic.subtitle")}
                      bullets={[t("letterhead.presets.custom.classic.bullets.first"), t("letterhead.presets.custom.classic.bullets.second")]}
                    />

                    <LayoutCard
                      value="PERSONALIZADO_MODERNO"
                      titulo={t("letterhead.presets.custom.modern.title")}
                      subtitulo={t("letterhead.presets.custom.modern.subtitle")}
                      bullets={[t("letterhead.presets.custom.modern.bullets.first"), t("letterhead.presets.custom.modern.bullets.second")]}
                    />

                    <LayoutCard
                      value="PERSONALIZADO_MARCA"
                      titulo={t("letterhead.presets.custom.watermark.title")}
                      subtitulo={t("letterhead.presets.custom.watermark.subtitle")}
                      bullets={[t("letterhead.presets.custom.watermark.bullets.first"), t("letterhead.presets.custom.watermark.bullets.second")]}
                    />
                  </div>

                  <input
                    ref={inputFilePapelRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      await enviarPapelTimbrado(file);
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => inputFilePapelRef.current?.click()}
                    disabled={enviandoPapelTimbrado}
                    className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {enviandoPapelTimbrado
                      ? t("letterhead.sending")
                      : t("letterhead.select")}
                  </button>

                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {nomeArquivoPapelTimbrado
                      ? t("common.selectedFile", { name: nomeArquivoPapelTimbrado })
                      : t("letterhead.noFile")}
                  </div>
                </div>
              )}

              {modoLayout === "SIMPLES" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {t("letterhead.simpleDescription")}
                </div>
              )}

              <div className="mt-5">
                <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t("reports.colorLabel")}
                </label>

                <select
                  value={form.corRelatorio || "AZUL"}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      corRelatorio: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="AZUL">{"\u{1F535}"} {t("reports.colors.blue")}</option>
                  <option value="VERDE">{"\u{1F7E2}"} {t("reports.colors.green")}</option>
                  <option value="PRETO">{"\u26AB"} {t("reports.colors.black")}</option>
                  <option value="CINZA">{"\u26AA"} {t("reports.colors.gray")}</option>
                  <option value="AMARELO">{"\u{1F7E1}"} {t("reports.colors.yellow")}</option>
                  <option value="ROXO">{"\u{1F7E3}"} {t("reports.colors.purple")}</option>
                  <option value="ROSA">{"\u{1F338}"} {t("reports.colors.pink")}</option>
                  <option value="VERMELHO">{"\u{1F534}"} {t("reports.colors.red")}</option>
                </select>

                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {t("reports.colorHelp")}
                </p>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    {t("reports.preview")}
                  </label>

                  <button
                    type="button"
                    onClick={() => setPreviewAmpliada(true)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {t("reports.enlarge")}
                  </button>
                </div>

                <div className="flex justify-center">
                  <div className="preview-papel phanyx-paper-surface h-[297px] w-[210px] overflow-hidden rounded-lg border border-slate-200 bg-white text-slate-900 shadow-sm">
                    {renderPreviewPapelTimbrado()}
                  </div>
                </div>

                <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t("reports.previewCaption")}
                </p>

              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-3xl">
              <h2 className="text-lg font-semibold text-slate-800 dark:text-white">
                {"\u{1F3E2}"}{" "}
                {t(
                  "poles.title"
                )}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {t(
                  "poles.description"
                )}
              </p>
            </div>

            <Link
              href="/admin/polos"
              className="phanyx-primary-action"
            >
              {t(
                "poles.action"
              )}
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
