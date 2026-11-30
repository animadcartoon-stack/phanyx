import { normalizarConteudoTermo } from "./conteudo";
import {
  validarCampoTermo,
  type CampoTermo
} from "./validacao";

export function normalizarNovoTermo(valor: unknown) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
    throw new Error("TERMO_INVALIDO");
  }

  const dados = valor as Record<string, unknown>;

  if (
    typeof dados.nome !== "string" ||
    !dados.nome.trim() ||
    dados.nome.trim().length > 200
  ) {
    throw new Error("NOME_INVALIDO");
  }

  if (
    typeof dados.conteudo !== "string" ||
    !dados.conteudo.trim() ||
    dados.conteudo.length > 200000
  ) {
    throw new Error("CONTEUDO_INVALIDO");
  }

  if (
    !Array.isArray(dados.campos) ||
    dados.campos.length > 100
  ) {
    throw new Error("CAMPOS_INVALIDOS");
  }

  const campos: CampoTermo[] = dados.campos.map(valor => {
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
      throw new Error("CAMPO_INVALIDO");
    }

    if (
      typeof valor.chave !== "string" ||
      typeof valor.tipo !== "string" ||
      typeof valor.pergunta !== "string" ||
      typeof valor.obrigatorio !== "boolean"
    ) {
      throw new Error("CAMPO_INVALIDO");
    }

    const campo: CampoTermo = {
      chave: valor.chave,
      tipo: valor.tipo,
      pergunta: valor.pergunta.trim(),
      obrigatorio: valor.obrigatorio
    };

    if (
      campo.tipo === "ESCOLHA_UNICA" ||
      campo.tipo === "ESCOLHA_MULTIPLA"
    ) {
      campo.opcoes = valor.opcoes;
    }

    validarCampoTermo(campo);

    if (campo.opcoes) {
      campo.opcoes = campo.opcoes.map(o => o.trim());
    }

    return campo;
  });

  if (
    new Set(campos.map(c => c.chave.toLowerCase())).size !==
    campos.length
  ) {
    throw new Error("CHAVES_DUPLICADAS");
  }

  return {
    nome: dados.nome.trim(),
    conteudo: normalizarConteudoTermo(dados.conteudo),
    campos
  };
}
