import { moedaTemplateDocumento } from "@/lib/documentos/idioma-template";
import {
  expandDocumentTagValues,
} from "@/lib/documentos/tags-documentos";
import { montarDadosBolsaDocumento } from "@/lib/documentos/bolsa-documento";

export type ConfigPreviewDocumento =
  | Record<string, unknown>
  | null
  | undefined;

function textoConfig(
  config: ConfigPreviewDocumento,
  chave: string,
  fallback = ""
) {
  const valor =
    config?.[chave];

  if (
    typeof valor === "string" &&
    valor.trim()
  ) {
    return valor;
  }

  return fallback;
}

export function montarValoresPreviewDocumento(
  config?: ConfigPreviewDocumento
): Record<string, string> {

  const localeDocumento =
    textoConfig(
      config,
      "__documentLocale",
      "pt-BR"
    );

  const moedaDocumento = moedaTemplateDocumento(
    config?.moedaPadrao,
    localeDocumento === "pt-BR" ? "BRL" : localeDocumento === "en-US" ? "USD" : "EUR"
  );

  const moedaPreview = (valor: number) =>
    new Intl.NumberFormat(
      localeDocumento,
      {
        style: "currency",
        currency: moedaDocumento,
      }
    ).format(valor);

  const dadosBolsaPreview =
    montarDadosBolsaDocumento(
      {
        moeda: moedaDocumento,
        valorMensalidade: 1000,
        bolsaPercentual: 20,
        descontoPontualidade: { antecipado: { percentual: 10, diasAntecedencia: 3 }, vencimento: { percentual: 5, diasAntecedencia: 0 } },
        quantidadeMensalidades: 12,
      },
      localeDocumento
    );

  const nomeInstituicao =
    textoConfig(
      config,
      "nomeFantasia",
      "Institui\u00e7\u00e3o Exemplo"
    );

  const cnpj =
    textoConfig(
      config,
      "cnpj",
      "00.000.000/0001-00"
    );

  const endereco =
    textoConfig(
      config,
      "endereco",
      ""
    );

  const telefone =
    textoConfig(
      config,
      "telefone",
      ""
    );

  const email =
    textoConfig(
      config,
      "email",
      ""
    );

  const cidade =
    textoConfig(
      config,
      "cidade",
      "Cidade"
    );

  const estado =
    textoConfig(
      config,
      "estado",
      "UF"
    );

  const cep =
    textoConfig(
      config,
      "cep",
      "00000-000"
    );

  const cidadeAssinatura =
    textoConfig(
      config,
      "cidadeAssinatura",
      cidade
    );

  const responsavelLegal =
    textoConfig(
      config,
      "responsavelNome",
      "Respons\u00e1vel legal"
    );

  const blocoInstituicao =
    [
      nomeInstituicao,

      cnpj
        ? `CNPJ: ${cnpj}`
        : "",

      endereco,

      [
        telefone,
        email,
      ]
        .filter(Boolean)
        .join(" \u2022 "),
    ]
      .filter(Boolean)
      .join("\n");

  const agora =
    new Date();

  return {
    blocoInstituicao,

    logoInstituicao:
      "__PHANYX_LOGO_INSTITUICAO__",

    nomeInstituicao,

    cnpjInstituicao:
      cnpj,

    enderecoInstituicao:
      endereco || "Endere\u00e7o institucional",

    telefoneInstituicao:
      telefone ||
      "(00) 00000-0000",

    emailInstituicao:
      email ||
      "contato@instituicao.com",

    cidadeInstituicao:
      cidade,

    estadoInstituicao:
      estado,

    cepInstituicao:
      cep,

    dataAtual:
      agora.toLocaleDateString(localeDocumento),

    cidadeAssinatura,

    responsavelLegal,

    motivoTrancamento:
      "Solicitação formal de trancamento da matrícula.",

    dataTrancamento:
      agora.toLocaleDateString(
        localeDocumento
      ),

    dataInicioTrancamento:
      "01/10/2026",

    dataFimTrancamento:
      "31/03/2027",

    tempoTrancamento:
      "1 semestre",

    previsaoRetorno:
      "01/04/2027",

    responsavelTrancamento:
      responsavelLegal,

    cargoResponsavelTrancamento:
      textoConfig(
        config,
        "responsavelCargo",
        "Responsável acadêmico"
      ),

    observacoesTrancamento:
      "Observações registradas no processo de trancamento.",

    numeroProtocoloTrancamento:
      "TRC-1-2026-00000001",

    situacaoAnteriorMatricula:
      "ATIVA",

    motivoCancelamentoMatricula:
      "Solicitação formal de cancelamento da matrícula.",

    dataSolicitacaoCancelamentoMatricula:
      agora.toLocaleDateString(localeDocumento),

    dataEfetivaCancelamentoMatricula:
      agora.toLocaleDateString(localeDocumento),

    responsavelCancelamentoMatricula:
      responsavelLegal,

    numeroProtocoloCancelamentoMatricula:
      "CAN-1-2026-00000001",

    regraContratualCancelamento:
      "Cláusula contratual de cancelamento conforme o contrato vigente.",

    baseCalculoMultaCancelamento:
      moedaPreview(3000),

    percentualMultaCancelamento:
      "10%",

    valorParcelasVencidasCancelamento:
      moedaPreview(450),

    valorMultaCancelamento:
      moedaPreview(300),

    valorJurosCancelamento:
      moedaPreview(27.5),

    valorCreditoCancelamento:
      moedaPreview(100),

    valorDevolucaoCancelamento:
      moedaPreview(0),

    valorTotalCancelamento:
      moedaPreview(677.5),

    situacaoFinanceiraCancelamento:
      "PENDENTE",

    observacoesCancelamentoMatricula:
      "Valores sujeitos à conferência e baixa financeira antes da finalização.",

    dataNascimentoAluno: new Intl.DateTimeFormat(localeDocumento, { timeZone: "UTC" }).format(new Date("2001-04-19T00:00:00Z")),
    numeroDocumentoIdentidadeAluno: "ABC123456",
    tipoDocumentoIdentidadeAluno: "PASS",
    nomeAluno:
      "Aluno Exemplo",

    cpfAluno:
      "000.000.000-00",

    rgAluno:
      "00.000.000-0",

    matriculaAluno:
      "2026-0001",

    numeroMatricula:
      "2026-0001",

    curso:
      "Bacharel Livre em Teologia",

    statusAluno:
      "ATIVO",

    statusMatricula:
      "ATIVA",

    dataMatricula:
      "03/06/2026",

    dataInicioAluno:
      "03/06/2026",

    dataConclusao:
      "-",

    dataConclusaoAluno:
      "-",

    etapaAtual: "Semestre 1",
    organizacaoCurricular: "Semestral",
    anoCurricular: "-",
    semestreAtual:
      "1\u00ba semestre",

    cargaHorariaCurso:
      "3.200h",

    cargaHorariaMinimaCurso:
      "20h",

    cargaHorariaMaximaCurso:
      "550h",

    percentualConclusao:
      "25%",

    nomePolo:
      "N\u00e3o informado",

    enderecoPolo:
      "N\u00e3o informado",

    telefonePolo:
      "N\u00e3o informado",

    emailPolo:
      "N\u00e3o informado",

    cidadePolo:
      "N\u00e3o informado",

    estadoPolo:
      "N\u00e3o informado",

    cepPolo:
      "N\u00e3o informado",

    nomeTitularContrato:
      "Nome do titular do contrato",

    cpfTitularContrato:
      "CPF do titular",

    emailTitularContrato:
      "E-mail do titular",

    telefoneTitularContrato:
      "Telefone do titular",

    parentescoTitularContrato:
      "V\u00ednculo ou parentesco",

    tipoTitularContrato:
      "Tipo de titular",

    disciplinas:
      "- Antigo Testamento A \u2014 96h<br>" +
      "- Novo Testamento A \u2014 96h<br>" +
      "- Teologia B\u00edblica \u2014 64h",
    cursoNome:
      "Bacharel Livre em Teologia",
    cursosContratados:
      "- Bacharel Livre em Teologia",
    disciplinasPorCurso:
      "Bacharel Livre em Teologia\n- Antigo Testamento A\n- Novo Testamento A",

    disciplinasContratadas:
      "- Antigo Testamento A \u2014 96h<br>" +
      "- Novo Testamento A \u2014 96h<br>" +
      "- Teologia B\u00edblica \u2014 64h",
    valorContrato:
      moedaPreview(2000),

    valorMatricula:
      moedaPreview(350),

    ...dadosBolsaPreview,

    codigoValidacao:
      "PHANYX-PREVIA-000001",

    urlValidacao:
      "https://www.phanyx.com.br/validar-documento",

    numeroDocumento:
      "CONTRATO-PREVIA-000001",

    dataEmissao:
      agora.toLocaleDateString(localeDocumento),

    horaEmissao:
      agora.toLocaleTimeString(localeDocumento),

    dataHoraEmissao:
      agora.toLocaleString(localeDocumento),

    nomeFuncionario:
      "Funcion\u00e1rio Exemplo",

    funcionarioNome:
      "Funcion\u00e1rio Exemplo",

    cpfFuncionario:
      "000.000.000-00",

    funcionarioCpf:
      "000.000.000-00",

    rgFuncionario:
      "00.000.000-0",

    funcionarioRg:
      "00.000.000-0",

    cargoFuncionario:
      "Auxiliar Administrativo",

    funcionarioCargo:
      "Auxiliar Administrativo",

    departamentoFuncionario:
      "Departamento Exemplo",

    funcionarioDepartamento:
      "Departamento Exemplo",

    dataAdmissaoFuncionario:
      "-",

    funcionarioDataAdmissao:
      "-",

    dataDesligamentoFuncionario:
      "-",

    funcionarioDataDesligamento:
      "-",

    motivoDemissao:
      "Motivo exemplo",

    tipoRescisao:
      "Sem justa causa",

    dataDemissao:
      "-",

    saldoSalario:
      "R$ 0,00",

    feriasVencidas:
      "R$ 0,00",

    feriasProporcionais:
      "R$ 0,00",

    decimoTerceiroProporcional:
      "R$ 0,00",

    avisoPrevio:
      "R$ 0,00",

    multaFgts:
      "-",

    valorBrutoRescisao:
      "-",

    descontoInss:
      "-",

    descontoIrrf:
      "-",

    outrosDescontos:
      "-",

    valorLiquidoRescisao:
      "R$ 0,00",

    valorRescisao:
      "R$ 0,00",
  };
}

export function substituirVariaveisPreviewDocumento(
  texto: string,
  config?: ConfigPreviewDocumento
) {
  const valores =
    expandDocumentTagValues(
      montarValoresPreviewDocumento(
        config
      )
    );

  let final =
    String(texto || "");

  for (
    const [chave, valor]
    of Object.entries(valores)
  ) {
    const chaveSegura =
      chave.replace(
        /[.*+?^\${}()|[\]\\]/g,
        "\\$&"
      );

    const padrao =
      new RegExp(
        `{{\\s*${chaveSegura}\\s*}}`,
        "g"
      );

    final =
      final.replace(
        padrao,
        () => valor || ""
      );
  }

  return final;
}
