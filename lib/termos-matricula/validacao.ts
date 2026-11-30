export const TIPOS_CAMPO = [
  "AUTORIZACAO",
  "SIM_NAO",
  "CIENCIA",
  "CONCORDANCIA",
  "ESCOLHA_UNICA",
  "ESCOLHA_MULTIPLA",
  "TEXTO_CURTO",
  "TEXTO_LONGO",
  "DATA",
  "ANEXO",
  "ASSINATURA",
] as const;

export type TipoCampo = typeof TIPOS_CAMPO[number];

export type CampoTermo = {
  chave: string;
  tipo: TipoCampo;
  pergunta: string;
  obrigatorio: boolean;
  opcoes?: string[];
};

export function validarCampoTermo(campo: CampoTermo) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(campo.chave)) {
    throw new Error("CHAVE_INVALIDA");
  }

  if (!TIPOS_CAMPO.includes(campo.tipo)) {
    throw new Error("TIPO_INVALIDO");
  }

  if (
    typeof campo.pergunta !== "string" ||
    !campo.pergunta.trim() ||
    campo.pergunta.length > 2000
  ) {
    throw new Error("PERGUNTA_INVALIDA");
  }

  if (typeof campo.obrigatorio !== "boolean") {
    throw new Error("OBRIGATORIEDADE_INVALIDA");
  }

  if (
    campo.tipo === "ESCOLHA_UNICA" ||
    campo.tipo === "ESCOLHA_MULTIPLA"
  ) {
    const opcoes = campo.opcoes;

    if (
      !Array.isArray(opcoes) ||
      opcoes.length < 2 ||
      opcoes.length > 50 ||
      opcoes.some(o =>
        typeof o !== "string" ||
        !o.trim() ||
        o.length > 300
      ) ||
      new Set(opcoes.map(o => o.trim())).size !== opcoes.length
    ) {
      throw new Error("OPCOES_INVALIDAS");
    }
  }
}
