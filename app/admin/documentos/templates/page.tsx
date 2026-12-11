"use client";

import { abrirVisualizacaoNavegador } from "@/lib/documentos/abrir-visualizacao-navegador";
import { mensagemFontesSubstituidas, rotulosNavegador } from "@/lib/documentos/visualizacao-navegador";
import {
  getInternationalDocumentTag,
} from "@/lib/documentos/tags-documentos";

import { useEffect, useMemo, useRef, useState } from "react";
import withAuth from "@/lib/withAuth";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { useRascunhoTemplate } from "@/lib/editor/use-rascunho-template";
import { CONTEXTOS_BASE, contextosOutros, rotuloContextoExtra, normalizarNomeContexto, valorContextoPersonalizado, nomeContextoPersonalizado, textosContextoPersonalizado } from "@/lib/documentos/contextos-documento";
import PhanyxToast from "@/components/ui/PhanyxToast";
import PhanyxConfirmModal from "@/components/ui/PhanyxConfirmModal";
import EditorTemplatePHANYX from "@/components/documentos/EditorTemplatePHANYX";
import { separarSecoesAnexos } from "@/lib/documentos/secoes-anexos-editor";
import ConfiguradorLinhasDocente from "@/components/documentos-docentes/ConfiguradorLinhasDocente";
import HistoricoTemplateEditorPHANYX from "@/components/documentos/HistoricoTemplateEditorPHANYX";
import { validarCamposModelo } from "@/lib/documentos/campos-interativos";
import { useLocale, useTranslations } from "next-intl";

// Native dialog uses the browser top layer, above sticky editor and floating controls.
function ModalPreviaPdf({ titulo, fecharLabel, onFechar, compacto = false, children }: { titulo: string; fecharLabel: string; onFechar: () => void; compacto?: boolean; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <dialog ref={dialogRef} className="phanyx-pdf-dialog" data-compacto={compacto ? "true" : "false"} aria-labelledby="phanyx-pdf-modal-title" onCancel={e => { e.preventDefault(); onFechar(); }}>
      <div className="phanyx-pdf-modal-header">
        <h2 id="phanyx-pdf-modal-title" className="phanyx-pdf-modal-title">{titulo}</h2>
        <button type="button" className="phanyx-pdf-modal-close" aria-label={fecharLabel} title={fecharLabel} onClick={onFechar}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      {children}
    </dialog>, document.body
  );
}

type TipoDocumentoTemplate =
  | "CONTRATO"
  | "DECLARACAO"
  | "RECIBO"
  | "COMPROVANTE"
  | "TRANCAMENTO"
  | "CANCELAMENTO_MATRICULA"
  | "COMPARECIMENTO"
  | "HISTORICO"

  | "HOLERITE"

  | "DOCUMENTO_RH"
  | "CONTRATO_TRABALHO"
  | "CONTRATO_EXPERIENCIA"
  | "TERMO_LGPD_RH"
  | "TERMO_EQUIPAMENTOS"

  | "ADMISSAO"
  | "DEMISSAO"
  | "PEDIDO_DEMISSAO"
  | "AVISO_PREVIO"
  | "TRCT"

  | "FERIAS"
  | "AVISO_FERIAS"
  | "RECIBO_FERIAS"

  | "ADVERTENCIA"
  | "SUSPENSAO"

  | "AFASTAMENTO_MEDICO"
  | "AFASTAMENTO_MATERNIDADE"
  | "AFASTAMENTO_PERICIA"
  | "RETORNO_TRABALHO"

  | "ASO"
  | "ASO_ADMISSIONAL"
  | "ASO_PERIODICO"
  | "ASO_RETORNO"
  | "ASO_MUDANCA_FUNCAO"
  | "ASO_DEMISSIONAL"

  | "OUTRO";

type TemplateDocumento = {
  id: number;
  nome: string;
  descricao?: string | null;
  tipo: TipoDocumentoTemplate;
  contexto?: string | null;
  conteudo: string;
  ativo: boolean;
  exigeAssinatura: boolean;
  formatoImpressao?: "A4_INTEIRA" | "DUAS_VIAS_A4";
  camposVisuais?: CampoVisualContrato[] | null;
  criadoEm?: string;
  atualizadoEm?: string;
};

type CampoVisualContrato = {
  id: string;
  tipo: "ASSINATURA_DIRETOR";
  x: number;
  y: number;
  largura: number;
  altura: number;
  pagina: number;

  blocoOffsetX?: number;
  blocoOffsetY?: number;

  blocoPaginaX?: number;
  blocoPaginaY?: number;

  blocoPapelX?: number;
  blocoPapelY?: number;

  /*
   * Diferença vertical, em px CSS, entre a linha do diretor
   * e a última linha digitada imediatamente anterior ao bloco.
   *
   * Essa referência preserva no PDF final exatamente a relação
   * visual escolhida no editor, sem depender da altura dos dados.
   */
  blocoLinhaReferenciaDeltaY?: number;
};

type ConfiguracaoInstituicao = {
  certificadoAssinaturaUrl?:
  string | null;

  responsavelNome?:
  string | null;

  responsavelCargo?:
  string | null;

  nomeFantasia?:
  string | null;

  cnpj?:
  string | null;
};

const TIPOS_DOCUMENTO: TipoDocumentoTemplate[] = [
  "CONTRATO",
  "DECLARACAO",
  "RECIBO",
  "COMPROVANTE",
  "TRANCAMENTO",
  "CANCELAMENTO_MATRICULA",
  "COMPARECIMENTO",
  "HISTORICO",

  "DOCUMENTO_RH",
  "CONTRATO_TRABALHO",
  "CONTRATO_EXPERIENCIA",
  "TERMO_LGPD_RH",
  "TERMO_EQUIPAMENTOS",

  "ADMISSAO",
  "DEMISSAO",
  "PEDIDO_DEMISSAO",
  "AVISO_PREVIO",
  "TRCT",

  "FERIAS",
  "AVISO_FERIAS",
  "RECIBO_FERIAS",

  "ADVERTENCIA",
  "SUSPENSAO",

  "AFASTAMENTO_MEDICO",
  "AFASTAMENTO_MATERNIDADE",
  "AFASTAMENTO_PERICIA",
  "RETORNO_TRABALHO",

  "ASO",
  "ASO_ADMISSIONAL",
  "ASO_PERIODICO",
  "ASO_RETORNO",
  "ASO_MUDANCA_FUNCAO",
  "ASO_DEMISSIONAL",

  "OUTRO",
];

const CHAVES_TIPO_DOCUMENTO: Record<
  TipoDocumentoTemplate,
  string
> = {
  CONTRATO: "types.contract",
  DECLARACAO: "types.declaration",
  RECIBO: "types.receipt",
  COMPROVANTE: "types.proof",
  TRANCAMENTO: "types.withdrawal",
  CANCELAMENTO_MATRICULA: "types.enrollmentCancellation",
  COMPARECIMENTO: "types.attendance",
  HISTORICO: "types.transcript",
  HOLERITE: "types.payslip",
  DOCUMENTO_RH: "types.hrDocument",
  CONTRATO_TRABALHO: "types.employmentContract",
  CONTRATO_EXPERIENCIA: "types.probationContract",
  TERMO_LGPD_RH: "types.hrPrivacyTerm",
  TERMO_EQUIPAMENTOS: "types.equipmentTerm",
  ADMISSAO: "types.admission",
  DEMISSAO: "types.dismissal",
  PEDIDO_DEMISSAO: "types.resignation",
  AVISO_PREVIO: "types.notice",
  TRCT: "types.terminationTerm",
  FERIAS: "types.vacation",
  AVISO_FERIAS: "types.vacationNotice",
  RECIBO_FERIAS: "types.vacationReceipt",
  ADVERTENCIA: "types.warning",
  SUSPENSAO: "types.suspension",
  AFASTAMENTO_MEDICO: "types.medicalLeave",
  AFASTAMENTO_MATERNIDADE: "types.maternityLeave",
  AFASTAMENTO_PERICIA: "types.medicalAssessmentLeave",
  RETORNO_TRABALHO: "types.returnToWork",
  ASO: "types.occupationalHealthCertificate",
  ASO_ADMISSIONAL: "types.occupationalHealthAdmission",
  ASO_PERIODICO: "types.occupationalHealthPeriodic",
  ASO_RETORNO: "types.occupationalHealthReturn",
  ASO_MUDANCA_FUNCAO: "types.occupationalHealthRoleChange",
  ASO_DEMISSIONAL: "types.occupationalHealthDismissal",
  OUTRO: "types.other",
};

const CHAVES_MODELO_BASE_I18N: Partial<
  Record<
    TipoDocumentoTemplate,
    string
  >
> = {
  CONTRATO:
    "contract",

  DECLARACAO:
    "declaration",

  RECIBO:
    "receipt",

  COMPROVANTE:
    "proof",

  TRANCAMENTO:
    "withdrawal",

  CANCELAMENTO_MATRICULA:
    "enrollmentCancellation",

  COMPARECIMENTO:
    "attendance",

  HISTORICO:
    "history",

  OUTRO:
    "other",

  CONTRATO_TRABALHO:
    "employmentContract",

  CONTRATO_EXPERIENCIA:
    "probationContract",

  TERMO_LGPD_RH:
    "privacyTerm",

  TERMO_EQUIPAMENTOS:
    "equipmentTerm",

  DOCUMENTO_RH:
    "hrDocument",

  ADMISSAO:
    "admission",

  DEMISSAO:
    "dismissal",

  PEDIDO_DEMISSAO:
    "dismissal",

  AVISO_PREVIO:
    "notice",

  TRCT:
    "terminationTerm",

  HOLERITE:
    "payslip",

  FERIAS:
    "vacationNotice",

  AVISO_FERIAS:
    "vacationNotice",

  RECIBO_FERIAS:
    "vacationReceipt",

  ADVERTENCIA:
    "warning",

  SUSPENSAO:
    "suspension",

  ASO:
    "occupationalHealth",

  ASO_ADMISSIONAL:
    "occupationalHealth",

  ASO_PERIODICO:
    "occupationalHealth",

  ASO_RETORNO:
    "occupationalHealth",

  ASO_MUDANCA_FUNCAO:
    "occupationalHealth",

  ASO_DEMISSIONAL:
    "occupationalHealth",

  AFASTAMENTO_MEDICO:
    "leaveReturn",

  AFASTAMENTO_MATERNIDADE:
    "leaveReturn",

  AFASTAMENTO_PERICIA:
    "leaveReturn",

  RETORNO_TRABALHO:
    "leaveReturn",
};

const MODELO_INICIAL_CONTRATO = `CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS

A instituição {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, neste ato representada por {{responsavelLegal}}, celebra contrato com o(a) aluno(a) {{nomeAluno}}, CPF {{cpfAluno}}, matrícula {{matriculaAluno}}, para o curso {{curso}}.

Disciplinas contratadas:
{{disciplinas}}

Valor contratado:
{{valorContrato}}

E por estarem de pleno acordo, firmam o presente contrato.

{{cidadeAssinatura}}, {{dataAtual}}.`;

const MODELO_INICIAL_DECLARACAO = `DECLARAÇÃO

Declaramos, para os devidos fins, que o(a) aluno(a) {{nomeAluno}}, matrícula {{matriculaAluno}}, encontra-se vinculado(a) à instituição {{nomeInstituicao}} no curso {{curso}}.

Documento emitido em {{dataAtual}}.

{{cidadeAssinatura}}.`;

function templateInicialPorTipo(tipo: TipoDocumentoTemplate) {
  switch (tipo) {
    case "CONTRATO":
      return `CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS

A instituição {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, neste ato representada por {{responsavelLegal}}, celebra o presente contrato com o(a) aluno(a) {{nomeAluno}}, CPF {{cpfAluno}}, matrícula {{matriculaAluno}}, regularmente matriculado(a) no curso {{curso}}.

DISCIPLINAS CONTRATADAS:
{{disciplinas}}

VALOR CONTRATADO:
{{valorContrato}}

O presente contrato regula a prestação dos serviços educacionais conforme as normas institucionais vigentes.

As partes declaram estar de pleno acordo com os termos estabelecidos.

{{cidadeAssinatura}}, {{dataAtual}}.



{{blocoAssinaturaDiretor}}
`;

    case "DECLARACAO":
      return `DECLARAÇÃO

Declaramos, para os devidos fins, que o(a) aluno(a) {{nomeAluno}}, inscrito(a) sob matrícula {{matriculaAluno}}, CPF {{cpfAluno}}, encontra-se regularmente vinculado(a) à instituição {{nomeInstituicao}}, no curso {{curso}}.

Esta declaração é emitida a pedido do(a) interessado(a) para os fins que se fizerem necessários.

Emitido em {{dataAtual}}.

{{cidadeAssinatura}}



{{blocoAssinaturaDiretor}}
`;

    case "RECIBO":
      return `RECIBO DE PAGAMENTO

Recebemos de {{nomeAluno}}, CPF {{cpfAluno}}, a quantia de {{valorContrato}}, referente a {{referenciaFinanceira}}.

Este recibo comprova a quitação do valor mencionado nesta data.

Emitido por {{nomeInstituicao}} em {{dataAtual}}.

{{cidadeAssinatura}}



{{blocoAssinaturaDiretor}}
`;

    case "COMPROVANTE":
      return `COMPROVANTE DE PAGAMENTO

Certificamos que foi identificado pagamento em nome de {{nomeAluno}}, matrícula {{matriculaAluno}}, no valor de {{valorContrato}}, referente a {{referenciaFinanceira}}.

Documento emitido para fins de comprovação financeira.

{{nomeInstituicao}}
{{dataAtual}}



{{blocoAssinaturaDiretor}}
`;

    case "TRANCAMENTO":
      return `DECLARAÇÃO DE TRANCAMENTO DE MATRÍCULA

Declaramos que a matrícula do(a) aluno(a) {{nomeAluno}}, matrícula {{matriculaAluno}}, CPF {{cpfAluno}}, vinculada ao curso {{curso}}, encontra-se oficialmente trancada conforme registro acadêmico institucional.

Este documento é emitido para fins comprobatórios.

Emitido em {{dataAtual}}.

{{cidadeAssinatura}}



{{blocoAssinaturaDiretor}}
`;



    case "CANCELAMENTO_MATRICULA":
      return `TERMO DE CANCELAMENTO DE MATRÍCULA

A instituição {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, neste ato representada por {{responsavelLegal}}, e o(a) contratante {{nomeTitularContrato}}, CPF {{cpfTitularContrato}}, referente à matrícula de {{nomeAluno}}, CPF {{cpfAluno}}, matrícula {{matriculaAluno}}, no curso {{curso}}, formalizam o presente cancelamento de matrícula.

PROTOCOLO: {{numeroProtocoloCancelamentoMatricula}}
DATA DA SOLICITAÇÃO: {{dataSolicitacaoCancelamentoMatricula}}
DATA EFETIVA DO CANCELAMENTO: {{dataEfetivaCancelamentoMatricula}}

MOTIVO DO CANCELAMENTO:
{{motivoCancelamentoMatricula}}

APURAÇÃO FINANCEIRA
- Parcelas/valores vencidos: {{valorParcelasVencidasCancelamento}}
- Multa contratual: {{valorMultaCancelamento}}
- Juros e encargos: {{valorJurosCancelamento}}
- Créditos/descontos: {{valorCreditoCancelamento}}
- Valor a devolver: {{valorDevolucaoCancelamento}}
- Total para encerramento: {{valorTotalCancelamento}}

REGRA CONTRATUAL APLICADA:
{{regraContratualCancelamento}}

Base de cálculo da multa: {{baseCalculoMultaCancelamento}}
Percentual da multa: {{percentualMultaCancelamento}}
Situação financeira: {{situacaoFinanceiraCancelamento}}

OBSERVAÇÕES:
{{observacoesCancelamentoMatricula}}

As partes declaram ciência das consequências acadêmicas e financeiras do cancelamento e dos valores apurados neste processo, sem prejuízo das demais condições previstas no contrato e na legislação aplicável.

Responsável pelo processo: {{responsavelCancelamentoMatricula}}

{{cidadeAssinatura}}, {{dataAtual}}.

CONTRATANTE / RESPONSÁVEL:
{{nomeTitularContrato}}
CPF: {{cpfTitularContrato}}

ALUNO(A):
{{nomeAluno}}
CPF: {{cpfAluno}}



{{blocoAssinaturaDiretor}}
`;

    case "COMPARECIMENTO":
      return `DECLARAÇÃO DE COMPARECIMENTO

Declaramos, para os devidos fins, que o(a) aluno(a) {{nomeAluno}}, matrícula {{matriculaAluno}}, compareceu à instituição {{nomeInstituicao}} na data de {{dataAtual}}.

Documento emitido para comprovação de comparecimento.

{{cidadeAssinatura}}



{{blocoAssinaturaDiretor}}
`;

    case "CONTRATO_TRABALHO":
      return `CONTRATO DE TRABALHO

Pelo presente instrumento, {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, neste ato representada por {{responsavelLegal}}, contrata o(a) colaborador(a) {{nomeFuncionario}}, CPF {{cpfFuncionario}}, RG {{rgFuncionario}}, PIS/PASEP {{pisPasepFuncionario}}, para exercer a função de {{cargoFuncionario}}, no departamento {{departamentoFuncionario}}.

Dados do contrato:
- Cargo: {{cargoFuncionario}}
- Departamento: {{departamentoFuncionario}}
- Data de admissão: {{dataAdmissaoFuncionario}}
- Tipo de contrato: {{tipoContratoFuncionario}}
- Carga horária mensal: {{cargaHorariaMensalFuncionario}}
- Salário base: {{salarioBaseFuncionario}}

O(a) colaborador(a) compromete-se a cumprir as normas internas da instituição, zelar pelo patrimônio, manter sigilo sobre informações institucionais e desempenhar suas atividades com responsabilidade, ética e pontualidade.

{{cidadeAssinatura}}, {{dataAtual}}.

EMPREGADOR:
{{nomeInstituicao}}
CNPJ: {{cnpjInstituicao}}

EMPREGADO(A):
{{nomeFuncionario}}
CPF: {{cpfFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "CONTRATO_EXPERIENCIA":
      return `CONTRATO DE EXPERIÊNCIA

A instituição {{nomeInstituicao}}, inscrita no CNPJ {{cnpjInstituicao}}, contrata o(a) colaborador(a) {{nomeFuncionario}}, CPF {{cpfFuncionario}}, RG {{rgFuncionario}}, PIS/PASEP {{pisPasepFuncionario}}, para exercer a função de {{cargoFuncionario}}, no departamento {{departamentoFuncionario}}.

Dados do contrato de experiência:
- Data de admissão: {{dataAdmissaoFuncionario}}
- Tipo de contrato: {{tipoContratoFuncionario}}
- Carga horária mensal: {{cargaHorariaMensalFuncionario}}
- Salário base: {{salarioBaseFuncionario}}

O presente contrato de experiência observará as normas internas da instituição e a legislação aplicável.

{{cidadeAssinatura}}, {{dataAtual}}.

EMPREGADOR:
{{nomeInstituicao}}
CNPJ: {{cnpjInstituicao}}

EMPREGADO(A):
{{nomeFuncionario}}
CPF: {{cpfFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "TERMO_LGPD_RH":
      return `TERMO DE CIÊNCIA E CONSENTIMENTO - LGPD

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

O colaborador declara ciência de que seus dados pessoais poderão ser tratados pela instituição {{nomeInstituicao}} para fins administrativos, trabalhistas, legais, contábeis, previdenciários, fiscais e operacionais, conforme legislação aplicável.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "TERMO_EQUIPAMENTOS":
      return `TERMO DE RESPONSABILIDADE PELO USO DE EQUIPAMENTOS

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

O colaborador declara receber equipamentos, materiais ou acessos institucionais necessários ao desempenho de suas atividades, comprometendo-se a utilizá-los com zelo, responsabilidade e exclusivamente para fins profissionais.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "DOCUMENTO_RH":
      return `DOCUMENTO RH

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Conteúdo do documento:
Digite aqui o conteúdo do documento RH personalizado.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "ADMISSAO":
      return `DOCUMENTO DE ADMISSÃO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
RG: {{rgFuncionario}}
PIS/PASEP: {{pisPasepFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}
Tipo de contrato: {{tipoContratoFuncionario}}
Data de admissão: {{dataAdmissaoFuncionario}}
Carga horária mensal: {{cargaHorariaMensalFuncionario}}
Salário base: {{salarioBaseFuncionario}}

O presente documento registra a admissão do colaborador na instituição.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "DEMISSAO":
    case "PEDIDO_DEMISSAO":
      return `DOCUMENTO DE DEMISSÃO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}
Data de admissão: {{dataAdmissaoFuncionario}}
Data de desligamento: {{dataDemissao}}
Motivo da demissão: {{motivoDemissao}}
Tipo de rescisão: {{tipoRescisao}}

O presente documento registra o desligamento do colaborador conforme as informações acima.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "AVISO_PREVIO":
      return `AVISO PRÉVIO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}
Data de admissão: {{dataAdmissaoFuncionario}}
Data de desligamento prevista: {{dataDemissao}}
Motivo: {{motivoDemissao}}
Aviso prévio: {{avisoPrevio}}

O colaborador declara ciência do aviso prévio conforme as informações acima.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "TRCT":
      return `TERMO DE RESCISÃO DE CONTRATO DE TRABALHO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}
Data de admissão: {{dataAdmissaoFuncionario}}
Data de desligamento: {{dataDemissao}}
Motivo da demissão: {{motivoDemissao}}
Tipo de rescisão: {{tipoRescisao}}

Verbas rescisórias:
- Saldo de salário: {{saldoSalario}}
- Férias vencidas: {{feriasVencidas}}
- Férias proporcionais: {{feriasProporcionais}}
- 13º proporcional: {{decimoTerceiroProporcional}}
- Aviso prévio: {{avisoPrevio}}
- Valor total da rescisão: {{valorRescisao}}

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "HOLERITE":
      return `HOLERITE

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}
Competência: {{competenciaHolerite}}
Salário base: {{salarioBaseFuncionario}}

Eventos:
{{eventosHolerite}}

Resumo:
- Total de vencimentos: {{totalVencimentos}}
- Total de descontos: {{totalDescontos}}
- Base INSS: {{baseInss}}
- Base FGTS: {{baseFgts}}
- FGTS do mês: {{fgtsMes}}
- Base IRRF: {{baseIrrf}}
- Valor líquido: {{valorLiquido}}

Declaro ter recebido a importância líquida discriminada neste holerite.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

{{nomeInstituicao}}
CNPJ: {{cnpjInstituicao}}
`;

    case "FERIAS":
    case "AVISO_FERIAS":
      return `AVISO DE FÉRIAS

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Período aquisitivo: {{periodoAquisitivoInicio}} a {{periodoAquisitivoFim}}
Período de gozo: {{periodoGozoInicio}} a {{periodoGozoFim}}
Quantidade de dias: {{diasFerias}}
Data prevista de pagamento: {{dataPagamentoFerias}}
Retorno ao trabalho: {{dataRetornoTrabalho}}

O(a) colaborador(a) deverá retornar às suas atividades na data informada acima.

{{cidadeAssinatura}}, {{dataAtual}}.

EMPREGADOR:
{{nomeInstituicao}}
CNPJ: {{cnpjInstituicao}}

COLABORADOR(A):
{{nomeFuncionario}}
CPF: {{cpfFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "RECIBO_FERIAS":
      return `RECIBO DE FÉRIAS

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}

Período aquisitivo: {{periodoAquisitivoInicio}} a {{periodoAquisitivoFim}}
Período de gozo: {{periodoGozoInicio}} a {{periodoGozoFim}}
Dias de férias: {{diasFerias}}

Valores:
- Valor das férias: {{valorFerias}}
- Terço constitucional: {{valorTercoConstitucional}}
- Valor líquido: {{valorLiquidoFerias}}

Data do pagamento: {{dataPagamentoFerias}}
Retorno ao trabalho: {{dataRetornoTrabalho}}

Declaro ter recebido os valores acima referentes ao período de férias informado.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "ADVERTENCIA":
      return `ADVERTÊNCIA DISCIPLINAR

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Motivo da advertência:
{{motivoAdvertencia}}

Descrição detalhada:
{{descricaoAdvertencia}}

Data da ocorrência: {{dataAdvertencia}}

Esta advertência tem caráter educativo e preventivo, visando orientar o colaborador quanto ao cumprimento das normas internas, procedimentos institucionais, ética profissional e responsabilidades inerentes à sua função.

O colaborador declara estar ciente do conteúdo desta advertência e das consequências previstas em caso de reincidência.

{{cidadeAssinatura}}, {{dataAtual}}.

CIENTE:
____________________________________
{{nomeFuncionario}}

EMPREGADOR:
____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "SUSPENSAO":
      return `SUSPENSÃO DISCIPLINAR

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Motivo da suspensão:
{{motivoSuspensao}}

Descrição detalhada:
{{descricaoSuspensao}}

Período de suspensão:
- Início: {{dataInicioSuspensao}}
- Fim: {{dataFimSuspensao}}
- Quantidade de dias: {{diasSuspensao}}

Durante o período acima informado, o colaborador ficará afastado de suas atividades laborais, sem prejuízo das demais obrigações previstas na legislação e nos regulamentos internos aplicáveis.

O colaborador declara estar ciente da presente suspensão disciplinar.

{{cidadeAssinatura}}, {{dataAtual}}.

CIENTE:
____________________________________
{{nomeFuncionario}}

EMPREGADOR:
____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "ASO":
    case "ASO_ADMISSIONAL":
    case "ASO_PERIODICO":
    case "ASO_RETORNO":
    case "ASO_MUDANCA_FUNCAO":
    case "ASO_DEMISSIONAL":
      return `ATESTADO DE SAÚDE OCUPACIONAL - ASO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Tipo de ASO: {{tipoAso}}
Número do ASO: {{numeroAso}}
Data do exame: {{dataAso}}
Resultado: {{resultadoAso}}

Médico responsável: {{medicoResponsavel}}
CRM: {{crmMedico}}

Observações:
{{observacoesAso}}

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{medicoResponsavel}}
CRM: {{crmMedico}}

____________________________________
{{nomeFuncionario}}



{{blocoAssinaturaDiretor}}
`;

    case "AFASTAMENTO_MEDICO":
    case "AFASTAMENTO_MATERNIDADE":
    case "AFASTAMENTO_PERICIA":
    case "RETORNO_TRABALHO":
      return `DOCUMENTO DE AFASTAMENTO / RETORNO AO TRABALHO

Funcionário: {{nomeFuncionario}}
CPF: {{cpfFuncionario}}
Cargo: {{cargoFuncionario}}
Departamento: {{departamentoFuncionario}}

Tipo de afastamento: {{tipoAfastamento}}
Motivo: {{motivoAfastamento}}
CID: {{cidAfastamento}}
Data de início: {{dataInicioAfastamento}}
Data final prevista: {{dataFimAfastamento}}
Quantidade de dias: {{diasAfastamento}}
Data da perícia: {{dataPericia}}
Resultado da perícia: {{resultadoPericia}}

O presente documento registra as informações relacionadas ao afastamento ou retorno ao trabalho do colaborador.

{{cidadeAssinatura}}, {{dataAtual}}.

____________________________________
{{nomeFuncionario}}

____________________________________
{{responsavelLegal}}



{{blocoAssinaturaDiretor}}
`;

    case "HISTORICO":
      return `[CABEÇALHO INSTITUCIONAL]

{{blocoInstituicao}}

[TÍTULO]

HISTÓRICO ACADÊMICO ESCOLAR

[DADOS DO ALUNO]

Aluno(a): {{nomeAluno}}
CPF: {{cpfAluno}}
Matrícula: {{matriculaAluno}}
Status do aluno: {{statusAluno}}

[DADOS DA MATRÍCULA]

Curso: {{curso}}
Status da matrícula: {{statusMatricula}}
Data da matrícula: {{dataMatricula}}
Data de conclusão: {{dataConclusao}}
Semestre atual: {{semestreAtual}}
Carga horária do curso: {{cargaHorariaCurso}}
Percentual de conclusão: {{percentualConclusao}}

[DADOS DO POLO]

{{blocoPolo}}

[COMPONENTES CURRICULARES]

{{disciplinas}}

[OBSERVAÇÕES]

Documento emitido em {{dataAtual}} por {{nomeInstituicao}}.

Este histórico acadêmico foi emitido eletronicamente pelo PHANYX com base nos registros acadêmicos da instituição.

[ASSINATURA INSTITUCIONAL]



{{blocoAssinaturaDiretor}}

[RODAPÉ]

{{nomeInstituicao}} - CNPJ {{cnpjInstituicao}}
`;

    case "OUTRO":
    default:
      return `DOCUMENTO INSTITUCIONAL

Título: {{tituloDocumento}}

Aluno(a): {{nomeAluno}}
CPF: {{cpfAluno}}
Matrícula: {{matriculaAluno}}

Conteúdo personalizado.

Emitido em {{dataAtual}} por {{nomeInstituicao}}.



{{blocoAssinaturaDiretor}}
`;
  }
}

function normalizarTextoBusca(texto: string) {
  return String(texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[{}]/g, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buscaInteligenteVariavel(variavel: any, busca: string) {
  const termo = normalizarTextoBusca(busca);

  if (!termo) return true;

  const textoVariavel = normalizarTextoBusca(
    [
      variavel.tag,
      variavel.titulo,
      variavel.descricao,
      variavel.ondeUsar,
      variavel.categoria,
      ...(variavel.palavras || []),
    ].join(" ")
  );

  const palavrasBusca = termo.split(" ").filter(Boolean);

  return palavrasBusca.every((palavra) => textoVariavel.includes(palavra));
}

function formatarData(
  data: string | undefined,
  locale: string
) {
  if (!data) return "-";

  const d = new Date(data);

  if (Number.isNaN(d.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      dateStyle: "short",
      timeStyle: "short",
    }
  ).format(d);
}

function normalizarCamposVisuaisAssinatura(
  campos?: CampoVisualContrato[] | null
) {
  const lista = Array.isArray(campos)
    ? campos
    : [];

  const outros = lista.filter(
    (campo) =>
      campo?.tipo !==
      "ASSINATURA_DIRETOR"
  );

  const assinaturas = lista.filter(
    (campo) =>
      campo?.tipo ===
      "ASSINATURA_DIRETOR"
  );

  const assinaturaMaisRecente =
    assinaturas.length > 0
      ? assinaturas[
      assinaturas.length - 1
      ]
      : null;

  return assinaturaMaisRecente
    ? [
      ...outros,
      assinaturaMaisRecente,
    ]
    : outros;
}

function AdminDocumentosTemplatesPage() {
  const t =
    useTranslations(
      "AdminDocumentsTemplates"
    );

  const tDoc =
    useTranslations(
      "AdminDocuments"
    );

  const tCampos = useTranslations("DocumentInteractiveFields");
  const tVisual =
    useTranslations(
      "AdminDocumentsTemplatesVisualFields"
    );

  const locale =
    useLocale();

  function labelTipo(
    tipoDocumento:
      TipoDocumentoTemplate
  ) {
    const chave =
      CHAVES_TIPO_DOCUMENTO[
        tipoDocumento
      ];

    return chave
      ? tDoc(chave)
      : tipoDocumento;
  }
  function modeloBaseLocalizado(
    tipoDocumento:
      TipoDocumentoTemplate
  ) {
    const chave =
      CHAVES_MODELO_BASE_I18N[
        tipoDocumento
      ];

    if (!chave) {
      return templateInicialPorTipo(
        tipoDocumento
      );
    }

    try {
      const traduzido =
        t.raw(
          `baseTemplates.${chave}`
        );

      if (
        typeof traduzido ===
          "string" &&
        traduzido.trim()
      ) {
        return traduzido;
      }
    } catch {
      // Mantem o modelo original como fallback.
    }

    return templateInicialPorTipo(
      tipoDocumento
    );
  }

  const [templates, setTemplates] = useState<TemplateDocumento[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [visualizandoPdf, setVisualizandoPdf] = useState(false);
  const botaoPdfOriginalRef = useRef<HTMLButtonElement>(null);
  const listaDocumentosRef = useRef<HTMLDivElement>(null);
  const [pdfFlutuante, setPdfFlutuante] = useState(false);
  useEffect(() => {
    let frame = 0;
    const atualizar = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const inicio = botaoPdfOriginalRef.current?.getBoundingClientRect();
        const fim = listaDocumentosRef.current?.getBoundingClientRect();
        // Only after the original button leaves the top of the viewport;
        // hide before the saved-document section enters the viewport.
        setPdfFlutuante(Boolean(inicio && fim && inicio.bottom <= 0 && fim.top >= window.innerHeight));
      });
    };
    window.addEventListener("scroll", atualizar, true);
    window.addEventListener("resize", atualizar);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(atualizar) : null;
    if (botaoPdfOriginalRef.current) observer?.observe(botaoPdfOriginalRef.current);
    if (listaDocumentosRef.current) observer?.observe(listaDocumentosRef.current);
    const raiz = botaoPdfOriginalRef.current?.closest(".phanyx-doc-templates-page");
    if (raiz) observer?.observe(raiz);
    atualizar();
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", atualizar, true);
      window.removeEventListener("resize", atualizar);
    };
  }, []);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState("");
  const [erroPreviaPdf, setErroPreviaPdf] = useState("");
  const [urlPreviaPdf, setUrlPreviaPdf] = useState("");
  const [avisoLogoPrevia, setAvisoLogoPrevia] = useState(false);
  const [fontesSubstituidas, setFontesSubstituidas] = useState("");
  const avisoLogoTexto = locale.startsWith("pt") ? "Pr\u00e9via parcial: n\u00e3o foi poss\u00edvel processar o logotipo. O original est\u00e1 preservado; esta pr\u00e9via n\u00e3o \u00e9 fiel para impress\u00e3o." : locale.startsWith("es") ? "Vista previa parcial: no se pudo procesar el logotipo. Se conserva el original." : locale.startsWith("fr") ? "Aper\u00e7u partiel : impossible de traiter le logo. L'original est conserv\u00e9." : "Partial preview: the logo could not be processed. The original is preserved.";
  const fecharPdfLabel = locale.startsWith("pt") ? "Fechar" : locale.startsWith("es") ? "Cerrar" : locale.startsWith("fr") ? "Fermer" : "Close";
  const [previaAutomatica, setPreviaAutomatica] = useState(false);
  const previaEmCurso = useRef(false);
  const ultimaPrevia = useRef("");
  const ultimaRequisicaoPrevia = useRef(0);
  const textosPrevia = ({
    pt: ["Prévia automática do PDF", "Ativar prévia automática", "Desativar prévia automática", "A prévia acompanha as alterações após uma pausa. O PDF anterior permanece visível durante a atualização.", "Abrir PDF", "Aguardando atualização", "Tentar novamente"],
    en: ["Automatic PDF preview", "Enable automatic preview", "Disable automatic preview", "The preview updates after a pause. The previous PDF stays visible while updating.", "Open PDF", "Waiting for update", "Retry"],
    es: ["Vista previa automática del PDF", "Activar vista previa automática", "Desactivar vista previa automática", "La vista previa se actualiza tras una pausa. El PDF anterior permanece visible durante la actualización.", "Abrir PDF", "Esperando actualización", "Reintentar"],
    fr: ["Aperçu PDF automatique", "Activer l’aperçu automatique", "Désactiver l’aperçu automatique", "L’aperçu se met à jour après une pause. Le PDF précédent reste visible pendant la mise à jour.", "Ouvrir le PDF", "En attente de mise à jour", "Réessayer"],
  } as Record<string, string[]>)[locale.split("-")[0]] || ["Automatic PDF preview", "Enable automatic preview", "Disable automatic preview", "Updates after a pause.", "Open PDF", "Waiting for update", "Retry"];

  useEffect(() => {
    return () => {
      if (urlPreviaPdf) {
        window.URL.revokeObjectURL(urlPreviaPdf);
      }
    };
  }, [urlPreviaPdf]);
  const [templateParaExcluir, setTemplateParaExcluir] = useState<number | null>(null);

  const [filtroBusca, setFiltroBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<string>("");

  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [tipo, setTipo] = useState<TipoDocumentoTemplate>("CONTRATO");
  const [contexto, setContexto] = useState("MATRICULA");
  const [contextosPersonalizados, setContextosPersonalizados] = useState<string[]>([]);
  const [criandoContexto, setCriandoContexto] = useState(false);
  const versaoCriacaoContexto = useRef(0);
  const [nomeNovoContexto, setNomeNovoContexto] = useState("");
  const [salvandoContexto, setSalvandoContexto] = useState(false);
  const [erroContexto, setErroContexto] = useState("");
  const [falhaListaContextos, setFalhaListaContextos] = useState(false);
  const textoContexto = textosContextoPersonalizado[locale as keyof typeof textosContextoPersonalizado] ?? textosContextoPersonalizado["pt-BR"];
  async function carregarContextosPersonalizados() {
    try {
      const res = await fetch("/api/admin/documentos/contextos", { credentials: "include", cache: "no-store" });
      if (!res.ok) throw new Error("load");
      const dados = await res.json();
      if (!Array.isArray(dados)) throw new Error("load");
      setContextosPersonalizados(anteriores => [...new Set([...anteriores, ...dados.filter((c: unknown): c is string => typeof c === "string")])]);
      setFalhaListaContextos(false);
    } catch { setFalhaListaContextos(true); }
  }
  useEffect(() => { void carregarContextosPersonalizados(); }, []);
  function fecharCriacaoContexto() {
    versaoCriacaoContexto.current++;
    setCriandoContexto(false); setNomeNovoContexto(""); setErroContexto("");
  }
  async function cadastrarContexto() {
    if (salvandoContexto) return;
    const nome = normalizarNomeContexto(nomeNovoContexto);
    if (!nome) { setErroContexto(textoContexto[6]); return; }
    const versao = versaoCriacaoContexto.current;
    setSalvandoContexto(true); setErroContexto("");
    try {
      const res = await fetch("/api/admin/documentos/contextos", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome }) });
      if (!res.ok) throw new Error("create");
      const dados = await res.json();
      if (typeof dados.nome !== "string") throw new Error("create");
      setContextosPersonalizados(anteriores => [...new Set([...anteriores, dados.nome as string])]);
      if (versao === versaoCriacaoContexto.current) {
        setContexto(valorContextoPersonalizado(dados.nome));
        fecharCriacaoContexto();
        setMensagem(textoContexto[4]);
      }
    } catch { if (versao === versaoCriacaoContexto.current) setErroContexto(textoContexto[7]); } finally { setSalvandoContexto(false); }
  }
  const [conteudo, setConteudo] = useState(() => modeloBaseLocalizado("CONTRATO"));
  const [ativo, setAtivo] = useState(true);
  const [exigeAssinatura, setExigeAssinatura] = useState(true);
  const [formatoImpressao, setFormatoImpressao] = useState<"A4_INTEIRA" | "DUAS_VIAS_A4">("A4_INTEIRA");
  const [camposVisuais, setCamposVisuais] = useState<CampoVisualContrato[]>([]);
  const [configInstituicao, setConfigInstituicao] =
    useState<ConfiguracaoInstituicao | null>(null);
  const [buscaVariavel, setBuscaVariavel] = useState("");
  const rascunho = useRascunhoTemplate({
    editingId, nome, descricao, tipo, contexto, conteudo, ativo,
    exigeAssinatura, formatoImpressao, camposVisuais,
  }, locale, saving);
  function recuperarRascunhoTemplate() {
    const d = rascunho.recuperar();
    if (!d) return;
    setNome(d.nome); setDescricao(d.descricao); setTipo(d.tipo);
    fecharCriacaoContexto(); setContexto(d.contexto); setConteudo(d.conteudo);
    setAtivo(d.ativo); setExigeAssinatura(d.exigeAssinatura);
    setFormatoImpressao(d.formatoImpressao); setCamposVisuais(d.camposVisuais);
  }
  const [mostrarTodasVariaveis, setMostrarTodasVariaveis] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const inserirTextoDocumentoRef = useRef<((texto: string) => boolean) | null>(null);

  const tiposEstruturados = [
    "HISTORICO",
    "CERTIFICADO",
    "DECLARACAO_MATRICULA",
    "DECLARACAO_CONCLUSAO",
    "ATA",
  ];

  const usaModoGuiado = tiposEstruturados.includes(tipo);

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

  function atualizarConteudoEditor() {
    if (!editorRef.current) return;
    setConteudo(editorRef.current.innerHTML);
  }

  function aplicarComandoEditor(comando: string, valor?: string) {
    editorRef.current?.focus();
    document.execCommand(comando, false, valor);
    atualizarConteudoEditor();
  }

  function aplicarFonteEditor(fonte: string) {
    editorRef.current?.focus();
    document.execCommand("fontName", false, fonte);
    atualizarConteudoEditor();
  }

  function aplicarTamanhoFonte(tamanho: string) {
    editorRef.current?.focus();

    document.execCommand("fontSize", false, "7");

    const editor = editorRef.current;
    if (!editor) return;

    editor.querySelectorAll('font[size="7"]').forEach((el) => {
      const span = document.createElement("span");
      span.style.fontSize = `${tamanho}pt`;
      span.innerHTML = el.innerHTML;
      el.replaceWith(span);
    });

    atualizarConteudoEditor();
  }

  function tagPublicaDocumento(
    valor: string
  ) {
    const texto =
      String(valor || "").trim();

    if (
      !/^\{\{\s*[^{}]+\s*\}\}$/.test(
        texto
      )
    ) {
      return texto;
    }

    return getInternationalDocumentTag(
      texto
    );
  }

  function inserirVariavelNoEditor(tag: string) {
    const tagPublica = tagPublicaDocumento(tag);
    inserirTextoDocumentoRef.current?.(tagPublica);
    void copiarVariavel(tagPublica);
  }

  async function copiarVariavel(texto: string) {
    const textoPublico =
      tagPublicaDocumento(
        texto
      );

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoPublico);
      } else {
        const area = document.createElement("textarea");
        area.value = textoPublico;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.focus();
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }

      setMensagem(t("messages.variableCopied", { variable: textoPublico }));
    } catch {
      setErro(t("messages.copyFailed", { variable: textoPublico }));
    }
  }

  async function carregarTemplates() {
    try {
      setLoading(true);
      setMensagem("");

      const res = await fetch("/api/admin/documentos/templates", {
        credentials: "include",
        cache: "no-store",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || t("messages.loadError"));
      }

      setTemplates(Array.isArray(data) ? data : []);
    } catch (error: any) {
      console.error(error);
      setTemplates([]);
      setMensagem(error?.message || t("messages.loadError"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarTemplates();
  }, []);

  useEffect(() => {
    async function carregarConfigInstituicao() {
      try {
        const res = await fetch("/api/admin/configuracoes/instituicao", {
          credentials: "include",
          cache: "no-store",
        });

        const data = await res.json();

        if (res.ok) {
          setConfigInstituicao(data);
        }
      } catch (error) {
        console.error("Erro ao carregar configuração da instituição:", error);
      }
    }

    carregarConfigInstituicao();
  }, []);

  function limparFormulario() {
    fecharCriacaoContexto();
    setEditingId(null);
    setNome("");
    setDescricao("");
    setTipo("CONTRATO");
    setContexto("MATRICULA");
    setConteudo(modeloBaseLocalizado("CONTRATO"));
    setAtivo(true);
    setExigeAssinatura(true);
    setFormatoImpressao("A4_INTEIRA");
    setCamposVisuais([]);
  }

  function preencherFormulario(template: TemplateDocumento) {
    fecharCriacaoContexto();
    setEditingId(template.id);
    setNome(template.nome || "");
    setDescricao(template.descricao || "");
    setTipo(template.tipo);
    setContexto(template.contexto || "");
    setConteudo(template.conteudo || "");
    setAtivo(Boolean(template.ativo));
    setExigeAssinatura(Boolean(template.exigeAssinatura));
    setFormatoImpressao(
      template.formatoImpressao === "DUAS_VIAS_A4"
        ? "DUAS_VIAS_A4"
        : "A4_INTEIRA"
    );
    setCamposVisuais(
      normalizarCamposVisuaisAssinatura(
        template.camposVisuais
      )
    );

    setTimeout(() => {
      const editor = document.getElementById("editor-template-phanyx");

      if (editor) {
        const topo = editor.getBoundingClientRect().top + window.scrollY - 140;
        window.scrollTo({ top: topo, behavior: "smooth" });
      }
    }, 400);
  }

  async function salvarTemplate() {
    const erroCampos = validarCamposModelo(conteudo);
    if (erroCampos) {
      setMensagem(tCampos(erroCampos));
      return;
    }

    try {
      setSaving(true);
      setMensagem("");

      if (!nome.trim()) {
        setErro(t("messages.nameRequired"));
        return;
      }

      if (!tipo) {
        setErro(t("messages.typeRequired"));
        return;
      }

      if (criandoContexto || salvandoContexto || !contexto.trim()) {
        setErro(labelsContexto[10]);
        return;
      }

      if (!conteudo.trim()) {
        setErro(t("messages.contentRequired"));
        return;
      }

      /*
       * Fonte de verdade do salvamento:
       * a geometria que está VISÍVEL no editor.
       *
       * A prévia já mede o bloco diretamente na folha branca.
       * O salvamento precisa usar exatamente a mesma medição,
       * senão o template persiste coordenadas antigas e o PDF
       * final fica diferente do que o usuário viu na edição.
       *
       * Esta regra é genérica para qualquer template editável.
       */
      const camposVisuaisAtuais =
        obterCamposVisuaisParaPreviewTempoReal();

      setCamposVisuais(
        camposVisuaisAtuais
      );

      const payload = {
        nome: nome.trim(),
        descricao: descricao.trim() || null,
        tipo,
        contexto: contexto.trim() || null,
        conteudo: conteudo.trim(),
        ativo,
        exigeAssinatura,
        formatoImpressao,
        camposVisuais:
          camposVisuaisAtuais,
      };

      const url = editingId
        ? `/api/admin/documentos/templates/${editingId}`
        : "/api/admin/documentos/templates";

      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || t("messages.saveError"));
      }

      /*
       * Salvar não deve expulsar o usuário da edição.
       *
       * Antes, o formulário era limpo e voltava ao modelo padrão,
       * obrigando o usuário a localizar o template novamente.
       * Agora permanecemos no mesmo documento, com o ID salvo e
       * a geometria retornada pela API.
       */
      await rascunho.finalizar(payload);

      const idSalvo =
        Number(
          data?.id ||
          editingId
        );

      if (
        Number.isInteger(idSalvo) &&
        idSalvo > 0
      ) {
        setEditingId(
          idSalvo
        );
      }

      setCamposVisuais(
        normalizarCamposVisuaisAssinatura(
          Array.isArray(
            data?.camposVisuais
          )
            ? data.camposVisuais
            : camposVisuaisAtuais
        )
      );

      await carregarTemplates();

      setMensagem(
        editingId
          ? t("messages.updated")
          : t("messages.created")
      );
    } catch (error: any) {
      console.error(error);
      setMensagem(error?.message || t("messages.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function excluirTemplate(id: number) {

    try {
      setDeletingId(id);
      setMensagem("");

      const res = await fetch(`/api/admin/documentos/templates/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || t("messages.deleteError"));
      }

      if (editingId === id) {
        limparFormulario();
      }

      await carregarTemplates();
      setMensagem(t("messages.deleted"));
    } catch (error: any) {
      console.error(error);
      setMensagem(
        error?.message ||
        t("messages.deleteError")
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function alternarAtivo(template: TemplateDocumento) {
    try {
      setMensagem("");

      const res = await fetch(`/api/admin/documentos/templates/${template.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          ativo: !template.ativo,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || t("messages.statusError"));
      }

      await carregarTemplates();
      setMensagem(t("messages.statusUpdated"));
    } catch (error: any) {
      console.error(error);
      setMensagem(error?.message || t("messages.statusError"));
    }
  }

  const templatesFiltrados = useMemo(() => {
    return templates.filter((t) => {
      const termo = filtroBusca.trim().toLowerCase();

      const bateBusca =
        !termo ||
        t.nome?.toLowerCase().includes(termo) ||
        t.descricao?.toLowerCase().includes(termo) ||
        t.contexto?.toLowerCase().includes(termo) ||
        t.tipo?.toLowerCase().includes(termo);

      const bateTipo = !filtroTipo || t.tipo === filtroTipo;

      return bateBusca && bateTipo;
    });
  }, [templates, filtroBusca, filtroTipo]);

  function obterCamposVisuaisParaPreviewTempoReal() {
    const normalizados =
      normalizarCamposVisuaisAssinatura(
        camposVisuais
      );

    /*
     * O Visualizar PDF é WYSIWYG e NÃO depende de salvar
     * o template.
     *
     * Antes de gerar o PDF, medimos diretamente a posição
     * que o usuário está vendo no editor e enviamos essa
     * geometria no próprio payload da prévia.
     */
    const bloco =
      document.querySelector<HTMLElement>(
        '#editor-template-phanyx [data-phanyx-assinatura-preview="BLOCO"]'
      );

    const papel =
      bloco?.closest(
        ".phanyx-document-paper"
      );

    const ancoraFluxo =
      document.querySelector<HTMLElement>(
        '#editor-template-phanyx [data-phanyx-assinatura-ancora-fluxo-editor="true"]'
      );

    if (
      !bloco ||
      !(papel instanceof HTMLElement)
    ) {
      return normalizados;
    }

    const blocoRect =
      bloco.getBoundingClientRect();

    const papelRect =
      papel.getBoundingClientRect();

    const ancoraRect =
      ancoraFluxo
        ?.getBoundingClientRect() ||
      null;

    const blocoPapelX =
      Math.round(
        blocoRect.left -
        papelRect.left
      );

    const blocoPapelY =
      Math.round(
        blocoRect.top -
        papelRect.top
      );

    const blocoOffsetX =
      ancoraRect
        ? Math.round(
            blocoRect.left -
            ancoraRect.left
          )
        : null;

    const blocoOffsetY =
      ancoraRect
        ? Math.round(
            blocoRect.top -
            ancoraRect.top
          )
        : null;

    /*
     * REFERÊNCIA VISUAL REAL:
     *
     * O usuário não alinha a assinatura com a tag invisível.
     * Ele alinha visualmente a linha do diretor com a linha do
     * contratante. Por isso guardamos exatamente essa diferença.
     *
     * A linha do diretor fica em y=92 dentro de um SVG cuja
     * viewBox tem altura 221.538462.
     */
    const linhasDigitadas =
      Array.from(
        document.querySelectorAll<HTMLElement>(
          '#editor-template-phanyx [data-phanyx-linha-digitada]'
        )
      );

    const linhasAntesDaAncora =
      ancoraFluxo
        ? linhasDigitadas.filter(
            (linha) =>
              Boolean(
                linha.compareDocumentPosition(
                  ancoraFluxo
                ) &
                Node.DOCUMENT_POSITION_FOLLOWING
              )
          )
        : linhasDigitadas;

    const linhaReferencia =
      linhasAntesDaAncora.length > 0
        ? linhasAntesDaAncora[
            linhasAntesDaAncora.length - 1
          ]
        : null;

    const linhaReferenciaRect =
      linhaReferencia
        ?.getBoundingClientRect() ||
      null;

    const linhaDiretorY =
      blocoRect.top +
      (
        blocoRect.height *
        92 /
        221.538462
      );

    const blocoLinhaReferenciaDeltaY =
      linhaReferenciaRect
        ? Math.round(
            linhaDiretorY -
            linhaReferenciaRect.bottom
          )
        : null;

    return normalizados.map(
      (campo) =>
        campo.tipo ===
        "ASSINATURA_DIRETOR"
          ? {
              ...campo,

              /*
               * Posição absoluta do bloco dentro da folha:
               * mantém a reabertura do editor exatamente igual.
               */
              blocoPapelX,
              blocoPapelY,

              /*
               * Relação do bloco com a posição natural da tag.
               */
              ...(blocoOffsetX !== null
                ? {
                    blocoOffsetX,
                  }
                : {}),

              ...(blocoOffsetY !== null
                ? {
                    blocoOffsetY,
                  }
                : {}),

              /*
               * Relação VISUAL entre as duas linhas que o usuário
               * enxerga e posiciona no editor.
               */
              ...(blocoLinhaReferenciaDeltaY !== null
                ? {
                    blocoLinhaReferenciaDeltaY,
                  }
                : {}),
            }
          : campo
    );
  }

  const [secaoEditada, setSecaoEditada] = useState(0);
  const [previaIndividual, setPreviaIndividual] = useState(false);
  const secoesPrevia = separarSecoesAnexos(conteudo);
  const podePreviaIndividual = secoesPrevia.compativel && secoesPrevia.partes.length > 1 && formatoImpressao !== "DUAS_VIAS_A4";
  const secaoPrevia = podePreviaIndividual && previaIndividual ? Math.min(secaoEditada, secoesPrevia.partes.length - 1) : null;
  const textosSecoesPrevia: Record<string, [string,string,string,string,string]> = {
    "pt-BR": ["Abrangência da prévia", "Documento completo", "Somente a seção selecionada", "Documento principal", "Anexo"],
    "pt-PT": ["Âmbito da pré-visualização", "Documento completo", "Apenas a secção selecionada", "Documento principal", "Anexo"],
    "en-US": ["Preview scope", "Complete document", "Selected section only", "Main document", "Annex"],
    "es-ES": ["Alcance de la vista previa", "Documento completo", "Solo la sección seleccionada", "Documento principal", "Anexo"],
    "fr-FR": ["Périmètre de l’aperçu", "Document complet", "Section sélectionnée uniquement", "Document principal", "Annexe"],
  };
  const rotulosSecaoPrevia = textosSecoesPrevia[locale] || textosSecoesPrevia["pt-BR"];
  useEffect(() => { setPreviaIndividual(false); setSecaoEditada(0); }, [editingId, tipo, formatoImpressao]);
  async function visualizarNoNavegador() {
    try {
      await abrirVisualizacaoNavegador("/api/admin/documentos/templates/preview-pdf-fiel", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({locale,tipo,conteudo,formatoImpressao,camposVisuais:secaoPrevia !== null && secaoPrevia > 0 ? [] : obterCamposVisuaisParaPreviewTempoReal(),secaoPrevia,visualizacao:"navegador"})});
    } catch {setErroPreviaPdf(t("messages.previewError"));}
  }

  async function visualizarPdfTemplate(automatica = false) {
    if (previaEmCurso.current) return;
    previaEmCurso.current = true;

    try {
      setVisualizandoPdf(true);
      setErro("");
      setErroPreviaPdf("");
      setMensagem(t("messages.generatingPreview"));

      const camposVisuaisPreview =
        obterCamposVisuaisParaPreviewTempoReal();

      if (!automatica && secaoPrevia === null) setCamposVisuais(camposVisuaisPreview);

      const res = await fetch(
        "/api/admin/documentos/templates/preview-pdf-fiel",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            locale,
            tipo,
            conteudo,
            formatoImpressao,
            camposVisuais: secaoPrevia !== null && secaoPrevia > 0 ? [] : camposVisuaisPreview,
            secaoPrevia,
          }),
        }
      );

      if (!res.ok) {
        throw new Error(
          `${t("messages.previewError")} (HTTP ${res.status})`
        );
      }

      const contentType =
        res.headers.get("content-type") || "";

      if (!contentType.includes("application/pdf")) {
        throw new Error(t("messages.previewError"));
      }

      const blob = await res.blob();

      if (!blob.size) {
        throw new Error(t("messages.previewError"));
      }

      const url = window.URL.createObjectURL(blob);
      setAvisoLogoPrevia(res.headers.get("X-PHANYX-PDF-Warning") === "LOGO_UNAVAILABLE");
      const fontes = res.headers.get("X-PHANYX-PDF-Substituted-Fonts") || "";
      setFontesSubstituidas(fontes.split(",").map(fonte => decodeURIComponent(fonte)).join(", "));
      setUrlPreviaPdf(url);

    } catch (error: any) {
      setErroPreviaPdf(
        error?.message || t("messages.viewPdfError")
      );
    } finally {
      previaEmCurso.current = false;
      setVisualizandoPdf(false);
      setMensagem("");
    }
  }
  const chavePreviaAutomatica = JSON.stringify([editingId, locale, tipo, conteudo, formatoImpressao, camposVisuais, secaoPrevia]);
  const gerarPreviaAtual = useRef(visualizarPdfTemplate);
  gerarPreviaAtual.current = visualizarPdfTemplate;
  useEffect(() => {
    if (!previaAutomatica || visualizandoPdf || erroPreviaPdf || saving || !conteudo.trim()) return;
    if (ultimaPrevia.current === chavePreviaAutomatica) return;
    let timer: number | undefined;
    const podeAtualizar = () => document.visibilityState === "visible" && navigator.onLine;
    const agendar = () => {
      window.clearTimeout(timer);
      if (!podeAtualizar() || ultimaPrevia.current === chavePreviaAutomatica) return;
      const espera = Math.max(2500, 12000 - (Date.now() - ultimaRequisicaoPrevia.current));
      timer = window.setTimeout(() => {
        if (previaEmCurso.current || !podeAtualizar()) return;
        ultimaPrevia.current = chavePreviaAutomatica;
        ultimaRequisicaoPrevia.current = Date.now();
        void gerarPreviaAtual.current(true);
      }, espera);
    };
    agendar();
    document.addEventListener("visibilitychange", agendar);
    window.addEventListener("online", agendar);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", agendar);
      window.removeEventListener("online", agendar);
    };
  }, [previaAutomatica, chavePreviaAutomatica, visualizandoPdf, erroPreviaPdf, saving, conteudo]);

  function aplicarModeloInicial() {
    setConteudo(modeloBaseLocalizado(tipo));
  }

  function ehTipoRh(tipoDocumento: TipoDocumentoTemplate) {
    return [
      "HOLERITE",
      "DOCUMENTO_RH",
      "CONTRATO_TRABALHO",
      "CONTRATO_EXPERIENCIA",
      "TERMO_LGPD_RH",
      "TERMO_EQUIPAMENTOS",
      "ADMISSAO",
      "DEMISSAO",
      "PEDIDO_DEMISSAO",
      "AVISO_PREVIO",
      "TRCT",
      "FERIAS",
      "AVISO_FERIAS",
      "RECIBO_FERIAS",
      "ADVERTENCIA",
      "SUSPENSAO",
      "AFASTAMENTO_MEDICO",
      "AFASTAMENTO_MATERNIDADE",
      "AFASTAMENTO_PERICIA",
      "RETORNO_TRABALHO",
      "ASO",
      "ASO_ADMISSIONAL",
      "ASO_PERIODICO",
      "ASO_RETORNO",
      "ASO_MUDANCA_FUNCAO",
      "ASO_DEMISSIONAL",
    ].includes(tipoDocumento);
  }

  const rotulosContextoDocumento = {
    "pt-BR": ["Selecione a finalidade", "Acadêmico / matrícula", "Funcionário", "Cancelamento de matrícula", "Plano de aula", "Relatório docente", "Outro documento docente", "Professor", "Recursos humanos", "Contexto existente", "Escolha a finalidade antes de salvar."],
    "pt-PT": ["Selecione a finalidade", "Académico / matrícula", "Funcionário", "Cancelamento de matrícula", "Plano de aula", "Relatório docente", "Outro documento docente", "Professor", "Recursos humanos", "Contexto existente", "Escolha a finalidade antes de guardar."],
    "en-US": ["Select a purpose", "Academic / enrollment", "Employee", "Enrollment cancellation", "Lesson plan", "Teacher report", "Other teacher document", "Teacher", "Human resources", "Existing context", "Choose a purpose before saving."],
    "es-ES": ["Seleccione la finalidad", "Académico / matrícula", "Empleado", "Cancelación de matrícula", "Plan de clase", "Informe docente", "Otro documento docente", "Profesor", "Recursos humanos", "Contexto existente", "Elija la finalidad antes de guardar."],
    "fr-FR": ["Choisissez la finalité", "Scolarité / inscription", "Employé", "Annulation d’inscription", "Plan de cours", "Rapport pédagogique", "Autre document enseignant", "Enseignant", "Ressources humaines", "Contexte existant", "Choisissez la finalité avant d’enregistrer."],
  };
  const labelsContexto = rotulosContextoDocumento[locale as keyof typeof rotulosContextoDocumento] ?? rotulosContextoDocumento["pt-BR"];
  const opcoesContextoDocumento: readonly string[] = CONTEXTOS_BASE;
  function rotuloContexto(c: string): string {
    const i = opcoesContextoDocumento.indexOf(c);
    return i >= 0 ? labelsContexto[i + 1] : rotuloContextoExtra(c, locale) ?? nomeContextoPersonalizado(c) ?? c;
  }
  const contextosDisponiveis = tipo === "OUTRO"
    ? contextosOutros(templates.filter(t => t.tipo === "OUTRO").map(t => t.contexto), contextosPersonalizados)
    : ehTipoRh(tipo) ? ["FUNCIONARIO", "PROFESSOR", "RH"]
    : tipo === "CANCELAMENTO_MATRICULA" ? ["CANCELAMENTO_MATRICULA"] : ["MATRICULA"];

  function trocarTipoDocumento(novoTipo: TipoDocumentoTemplate) {
    fecharCriacaoContexto();
    setTipo(novoTipo);
    setConteudo(modeloBaseLocalizado(novoTipo));

    const tiposDuasVias = [
      "DECLARACAO",
      "RECIBO",
      "COMPROVANTE",
      "TRANCAMENTO",
      "COMPARECIMENTO",
    ];

    setFormatoImpressao(
      tiposDuasVias.includes(novoTipo)
        ? "DUAS_VIAS_A4"
        : "A4_INTEIRA"
    );

    if (ehTipoRh(novoTipo)) {
      setContexto("FUNCIONARIO");
    } else if (novoTipo === "CANCELAMENTO_MATRICULA") {
      setContexto("CANCELAMENTO_MATRICULA");
    } else if (novoTipo === "OUTRO") {
      setContexto("");
    } else {
      setContexto("MATRICULA");
    }

    if (!nome.trim()) {
      setNome(t("defaults.standardName", { type: labelTipo(novoTipo) }));
    }
  }

  function adicionarAssinaturaDiretor() {
    if (tipo === "CONTRATO") {
      return;
    }

    setCamposVisuais((atuais) => {
      const normalizados =
        normalizarCamposVisuaisAssinatura(
          atuais
        );

      const jaExiste =
        normalizados.some(
          (campo) =>
            campo.tipo ===
            "ASSINATURA_DIRETOR"
        );

      if (jaExiste) {
        return normalizados;
      }

      return [
        ...normalizados,
        {
          id: crypto.randomUUID(),
          tipo:
            "ASSINATURA_DIRETOR",
          x: 70,
          y: 18,
          largura: 180,
          altura: 55,
          pagina: 1,
        },
      ];
    });
  }

  function moverCampoVisual(id: string, x: number, y: number) {
    setCamposVisuais((atuais) =>
      atuais.map((campo) =>
        campo.id === id
          ? {
            ...campo,

            /*
             * O editor e o PDF compartilham a mesma matriz lógica:
             * 480 x 150. Não permitimos que a caixa seja arrastada
             * para fora dessa matriz.
             */
            x: Math.min(
              Math.max(0, x),
              Math.max(
                0,
                480 - campo.largura
              )
            ),

            y: Math.min(
              Math.max(0, y),
              Math.max(
                0,
                150 - campo.altura
              )
            ),
          }
          : campo
      )
    );
  }

  function moverBlocoAssinatura(
    blocoPapelX: number,
    blocoPapelY: number,
    blocoOffsetX = 0,
    blocoOffsetY = 0
  ) {
    setCamposVisuais(
      (atuais) => {
        const normalizados =
          normalizarCamposVisuaisAssinatura(
            atuais
          );

        const existe =
          normalizados.some(
            (campo) =>
              campo.tipo ===
              "ASSINATURA_DIRETOR"
          );

        if (existe) {
          return normalizados.map(
            (campo) =>
              campo.tipo ===
              "ASSINATURA_DIRETOR"
                ? {
                    ...campo,

                    /*
                     * As duas geometrias são valores absolutos,
                     * não incrementos acumulados.
                     */
                    blocoPapelX,
                    blocoPapelY,
                    blocoOffsetX,
                    blocoOffsetY,
                  }
                : campo
          );
        }

        return [
          ...normalizados,
          {
            id:
              crypto.randomUUID(),

            tipo:
              "ASSINATURA_DIRETOR",

            x: 70,
            y: 18,
            largura: 180,
            altura: 55,
            pagina: 1,

            blocoPapelX,
            blocoPapelY,
            blocoOffsetX,
            blocoOffsetY,
          },
        ];
      }
    );
  }


  const todasAsTags = [
    "{{logoInstituicao}}",
    "{{nomeInstituicao}}",
    "{{cnpjInstituicao}}",
    "{{enderecoInstituicao}}",
    "{{telefoneInstituicao}}",
    "{{emailInstituicao}}",
    "{{cidadeInstituicao}}",
    "{{estadoInstituicao}}",
    "{{cepInstituicao}}",
    "{{blocoInstituicao}}",

    "{{dataInicioAluno}}",
    "{{dataConclusaoAluno}}",
    "{{cargaHorariaMinimaCurso}}",
    "{{cargaHorariaMaximaCurso}}",

    "{{dataEmissao}}",
    "{{horaEmissao}}",
    "{{dataHoraEmissao}}",
    "{{numeroDocumento}}",

    "{{nomePolo}}",
    "{{enderecoPolo}}",
    "{{telefonePolo}}",
    "{{emailPolo}}",
    "{{cidadePolo}}",
    "{{estadoPolo}}",
    "{{cepPolo}}",
    "{{blocoPolo}}",

    "{{responsavelLegal}}",
    "{{nomeAluno}}",
    "{{cpfAluno}}",
    "{{tipoDocumentoIdentidadeAluno}}",
    "{{numeroDocumentoIdentidadeAluno}}",
    "{{matriculaAluno}}",
    "{{statusAluno}}",
    "{{statusMatricula}}",

    // Processo de trancamento
    "{{motivoTrancamento}}",
    "{{dataTrancamento}}",
    "{{dataInicioTrancamento}}",
    "{{dataFimTrancamento}}",
    "{{tempoTrancamento}}",
    "{{previsaoRetorno}}",
    "{{responsavelTrancamento}}",
    "{{cargoResponsavelTrancamento}}",
    "{{observacoesTrancamento}}",
    "{{numeroProtocoloTrancamento}}",
    "{{situacaoAnteriorMatricula}}",


    // Processo de cancelamento de matrícula
    "{{motivoCancelamentoMatricula}}",
    "{{dataSolicitacaoCancelamentoMatricula}}",
    "{{dataEfetivaCancelamentoMatricula}}",
    "{{responsavelCancelamentoMatricula}}",
    "{{numeroProtocoloCancelamentoMatricula}}",
    "{{regraContratualCancelamento}}",
    "{{baseCalculoMultaCancelamento}}",
    "{{percentualMultaCancelamento}}",
    "{{valorParcelasVencidasCancelamento}}",
    "{{valorMultaCancelamento}}",
    "{{valorJurosCancelamento}}",
    "{{valorCreditoCancelamento}}",
    "{{valorDevolucaoCancelamento}}",
    "{{valorTotalCancelamento}}",
    "{{situacaoFinanceiraCancelamento}}",
    "{{observacoesCancelamentoMatricula}}",

    "{{dataMatricula}}",
    "{{dataConclusao}}",
    "{{semestreAtual}}",
    "{{cargaHorariaCurso}}",
    "{{percentualConclusao}}",
    "{{numeroMatricula}}",
    "{{nomeTitularContrato}}",
    "{{cpfTitularContrato}}",
    "{{emailTitularContrato}}",
    "{{telefoneTitularContrato}}",
    "{{parentescoTitularContrato}}",
    "{{tipoTitularContrato}}",
    "{{assinaturaDiretor}}",
    "{{blocoAssinaturaDiretor}}",
    "{{curso}}",
    "{{cursosContratados}}",
    "{{disciplinasPorCurso}}",
    "{{disciplinas}}",
    "{{disciplinasContratadas}}",
    "{{valorContrato}}",
    "{{valorMatricula}}",
    "{{percentualBolsa}}",
    "{{valorMensalidadeOriginal}}",
    "{{valorDescontoBolsa}}",
    "{{valorMensalidadeComBolsa}}",
    "{{quantidadeMensalidades}}",
    "{{valorTotalMensalidadesOriginal}}",
    "{{valorTotalBeneficioBolsa}}",
    "{{valorTotalMensalidadesComBolsa}}",
    "{{textoBolsaContrato}}",
    "{{textoDescontoPontualidadeContrato}}",
    "{{textoMatriculaAnuidade}}",
    "{{textoPontualidadeAnuidade}}",
    "{{percentualDescontoPontualidade}}",
    "{{diasAntecedenciaDescontoPontualidade}}",
    "{{valorMensalidadeComDescontoPontualidade}}",
    "{{percentualDescontoAntecipado}}",
    "{{diasAntecedenciaDescontoAntecipado}}",
    "{{valorMensalidadeComDescontoAntecipado}}",
    "{{percentualDescontoAteVencimento}}",
    "{{valorMensalidadeComDescontoAteVencimento}}",
    "{{cidadeAssinatura}}",
    "{{dataAtual}}",
    "{{referenciaFinanceira}}",
    "{{tituloDocumento}}",

    "{{codigoValidacao}}",
    "{{urlValidacao}}",

    "{{atoLegalCriacao}}",
    "{{numeroAutorizacaoCurso}}",
    "{{dataPublicacaoAutorizacao}}",
    "{{diarioOficialAutorizacao}}",

    "{{naturalidadeAluno}}",
    "{{nacionalidadeAluno}}",
    "{{sexoAluno}}",
    "{{rgAluno}}",
    "{{orgaoExpedidorAluno}}",
    "{{dataNascimentoAluno}}",
    "{{formaIngressoAluno}}",
    "{{curriculoAluno}}",
    "{{situacaoAcademicaAluno}}",

    "{{haMaximaCurso}}",
    "{{haTotalCursada}}",
    "{{haTotalAprovada}}",
    "{{indiceAproveitamentoSemestral}}",
    "{{indiceAproveitamentoAcumulado}}",
    "{{indiceAproveitamentoAprovadas}}",
    "{{prazoIntegralizacao}}",
    "{{semestresCursados}}",
    "{{semestresRevalidados}}",
    "{{provavelSemestreFormatura}}",

    "{{disciplinasPorSemestre}}",
    "{{disciplinasBaseNacionalComum}}",
    "{{disciplinasParteDiversificada}}",
    "{{totalAulasBaseNacionalComum}}",
    "{{totalAulasParteDiversificada}}",
    "{{totalCargaHorariaAnualAulas}}",
    "{{totalCargaHorariaAnualHoras}}",

    "{{observacoesHistorico}}",
    "{{legendaHistorico}}",
    "{{certificacaoDeclaracao}}",
    "{{escolaOrigem}}",

    // RH - Funcionário
    "{{nomeFuncionario}}",
    "{{cpfFuncionario}}",
    "{{rgFuncionario}}",
    "{{pisPasepFuncionario}}",
    "{{codigoFuncionario}}",
    "{{cargoFuncionario}}",
    "{{departamentoFuncionario}}",
    "{{salarioBaseFuncionario}}",
    "{{tipoContratoFuncionario}}",
    "{{cargaHorariaMensalFuncionario}}",
    "{{dataAdmissaoFuncionario}}",
    "{{dataDesligamentoFuncionario}}",
    "{{blocoDadosFuncionarioRescisao}}",

    // RH - Holerite
    "{{competenciaMes}}",
    "{{competenciaAno}}",
    "{{competenciaHolerite}}",
    "{{eventosHolerite}}",
    "{{totalVencimentos}}",
    "{{totalDescontos}}",
    "{{valorLiquido}}",
    "{{baseInss}}",
    "{{baseFgts}}",
    "{{fgtsMes}}",
    "{{baseIrrf}}",

    // RH - Férias
    "{{periodoAquisitivoInicio}}",
    "{{periodoAquisitivoFim}}",
    "{{periodoGozoInicio}}",
    "{{periodoGozoFim}}",
    "{{diasFerias}}",
    "{{dataPagamentoFerias}}",
    "{{dataRetornoTrabalho}}",
    "{{valorFerias}}",
    "{{valorTercoConstitucional}}",
    "{{valorLiquidoFerias}}",

    // RH - Rescisão / Demissão
    "{{motivoDemissao}}",
    "{{tipoRescisao}}",
    "{{dataDemissao}}",
    "{{saldoSalario}}",
    "{{feriasVencidas}}",
    "{{feriasProporcionais}}",
    "{{decimoTerceiroProporcional}}",
    "{{avisoPrevio}}",
    "{{valorRescisao}}",
    "{{blocoEmpregadorColaborador}}",
    "{{blocoVerbasRescisorias}}",
    "{{blocoValoresRescisao}}",
    "{{blocoAssinaturasRescisao}}",
    "{{blocoRescisaoAssinaturaCompleto}}",

    // RH - Advertência / Suspensão
    "{{motivoAdvertencia}}",
    "{{descricaoAdvertencia}}",
    "{{dataAdvertencia}}",
    "{{motivoSuspensao}}",
    "{{descricaoSuspensao}}",
    "{{dataInicioSuspensao}}",
    "{{dataFimSuspensao}}",
    "{{diasSuspensao}}",

    // RH - ASO / Medicina ocupacional
    "{{tipoAso}}",
    "{{numeroAso}}",
    "{{dataAso}}",
    "{{medicoResponsavel}}",
    "{{crmMedico}}",
    "{{resultadoAso}}",
    "{{observacoesAso}}",

    // RH - Afastamentos
    "{{tipoAfastamento}}",
    "{{motivoAfastamento}}",
    "{{cidAfastamento}}",
    "{{dataInicioAfastamento}}",
    "{{dataFimAfastamento}}",
    "{{diasAfastamento}}",
    "{{dataPericia}}",
    "{{resultadoPericia}}",
  ];

  const descricoesVariaveis: Record<
    string,
    {
      titulo: string;
      descricao: string;
      ondeUsar: string;
      palavras: string[];
      categoria?: string;
    }
  > = {
    "{{logoInstituicao}}": {
      titulo: "Logo da instituição",
      descricao: "Insere a logo cadastrada da instituição.",
      ondeUsar: "Cabeçalhos de históricos, certificados e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["logo", "marca", "brasão", "imagem da escola", "logo da escola", "logo da faculdade"],
    },
    "{{nomeInstituicao}}": {
      titulo: "Nome da instituição",
      descricao: "Mostra o nome fantasia da instituição cadastrada.",
      ondeUsar: "Cabeçalhos, rodapés, contratos, declarações e históricos.",
      categoria: "Documentos Gerais",
      palavras: ["nome da escola", "nome da faculdade", "instituição", "faculdade", "escola"],
    },
    "{{cnpjInstituicao}}": {
      titulo: "CNPJ da instituição",
      descricao: "Mostra o CNPJ cadastrado da instituição.",
      ondeUsar: "Contratos, recibos, históricos, certificados e rodapés.",
      categoria: "Documentos Gerais",
      palavras: ["cnpj", "cnpj da escola", "cnpj da faculdade", "documento da instituição"],
    },
    "{{enderecoInstituicao}}": {
      titulo: "Endereço da instituição",
      descricao: "Mostra o endereço completo cadastrado da instituição.",
      ondeUsar: "Cabeçalhos, contratos, declarações e rodapés.",
      categoria: "Documentos Gerais",
      palavras: ["endereço", "rua", "local da escola", "localização"],
    },
    "{{telefoneInstituicao}}": {
      titulo: "Telefone da instituição",
      descricao: "Mostra o telefone cadastrado da instituição.",
      ondeUsar: "Cabeçalhos, contratos e rodapés.",
      categoria: "Documentos Gerais",
      palavras: ["telefone", "contato", "whatsapp", "número da escola"],
    },
    "{{emailInstituicao}}": {
      titulo: "E-mail da instituição",
      descricao: "Mostra o e-mail institucional cadastrado.",
      ondeUsar: "Cabeçalhos, contratos e rodapés.",
      categoria: "Documentos Gerais",
      palavras: ["email", "e-mail", "contato", "email da escola"],
    },
    "{{cidadeInstituicao}}": {
      titulo: "Cidade da instituição",
      descricao: "Mostra a cidade cadastrada da instituição.",
      ondeUsar: "Cabeçalhos, declarações, contratos e assinaturas.",
      categoria: "Documentos Gerais",
      palavras: ["cidade", "município", "cidade da escola"],
    },
    "{{estadoInstituicao}}": {
      titulo: "Estado da instituição",
      descricao: "Mostra o estado/UF cadastrado da instituição.",
      ondeUsar: "Cabeçalhos, contratos e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["estado", "uf", "estado da escola"],
    },
    "{{cepInstituicao}}": {
      titulo: "CEP da instituição",
      descricao: "Mostra o CEP cadastrado da instituição.",
      ondeUsar: "Cabeçalhos, contratos e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["cep", "código postal"],
    },
    "{{blocoInstituicao}}": {
      titulo: "Bloco completo da instituição",
      descricao: "Insere nome, CNPJ, endereço, telefone e e-mail da instituição.",
      ondeUsar: "Cabeçalho de históricos, contratos, declarações e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["dados da escola", "dados da instituição", "cabeçalho", "bloco da escola"],
    },

    "{{nomeAluno}}": {
      titulo: "Nome do aluno",
      descricao: "Mostra o nome completo do aluno cadastrado.",
      ondeUsar: "Todos os documentos acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["aluno", "estudante", "nome do aluno", "nome estudante"],
    },
    "{{tipoDocumentoIdentidadeAluno}}": {
      titulo: "Tipo do documento de identidade do aluno",
      descricao: "Insere o tipo de identificação cadastrado, por exemplo, passaporte.",
      ondeUsar: "Contratos e declarações de alunos internacionais.",
      categoria: "Aluno",
      palavras: ["identidade", "passaporte", "documento"],
    },
    "{{numeroDocumentoIdentidadeAluno}}": {
      titulo: "Número do documento de identidade do aluno",
      descricao: "Insere o número de identificação cadastrado, sem mudar o campo CPF.",
      ondeUsar: "Contratos e declarações de alunos internacionais.",
      categoria: "Aluno",
      palavras: ["identidade", "passaporte", "documento"],
    },
    "{{cpfAluno}}": {
      titulo: "CPF do aluno",
      descricao: "Mostra o CPF cadastrado no perfil do aluno.",
      ondeUsar: "Contratos, históricos, certificados e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["cpf", "cpf estudante", "documento do aluno"],
    },
    "{{rgAluno}}": {
      titulo: "RG do aluno",
      descricao: "Mostra o RG cadastrado do aluno.",
      ondeUsar: "Históricos, declarações e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["rg", "identidade", "documento identidade"],
    },
    "{{orgaoExpedidorAluno}}": {
      titulo: "Órgão expedidor do aluno",
      descricao: "Mostra o órgão expedidor do RG do aluno.",
      ondeUsar: "Históricos e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["órgão expedidor", "orgao expedidor", "rg"],
    },
    "{{dataNascimentoAluno}}": {
      titulo: "Data de nascimento do aluno",
      descricao: "Mostra a data de nascimento cadastrada do aluno.",
      ondeUsar: "Históricos, declarações e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["nascimento", "data nascimento", "idade"],
    },
    "{{naturalidadeAluno}}": {
      titulo: "Naturalidade do aluno",
      descricao: "Mostra a cidade/estado de naturalidade do aluno.",
      ondeUsar: "Históricos acadêmicos e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["naturalidade", "cidade natal"],
    },
    "{{nacionalidadeAluno}}": {
      titulo: "Nacionalidade do aluno",
      descricao: "Mostra a nacionalidade cadastrada do aluno.",
      ondeUsar: "Históricos acadêmicos e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["nacionalidade", "país", "brasileiro"],
    },
    "{{sexoAluno}}": {
      titulo: "Sexo do aluno",
      descricao: "Mostra o sexo cadastrado do aluno.",
      ondeUsar: "Históricos e documentos oficiais quando necessário.",
      categoria: "Documentos Gerais",
      palavras: ["sexo", "gênero"],
    },

    "{{matriculaAluno}}": {
      titulo: "Matrícula do aluno",
      descricao: "Mostra o número de matrícula do aluno.",
      ondeUsar: "Históricos, contratos, certificados e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["matrícula", "numero da matrícula", "registro acadêmico"],
    },
    "{{numeroMatricula}}": {
      titulo: "Número da matrícula",
      descricao: "Mostra o número de matrícula do aluno.",
      ondeUsar: "Históricos e documentos acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["número matrícula", "matrícula", "registro"],
    },
    "{{nomeTitularContrato}}": {
      titulo: "Nome do titular do contrato",
      descricao: "Mostra o nome do aluno quando maior de idade ou o nome do responsável quando o aluno é menor de idade.",
      ondeUsar: "Contratos de matrícula e documentos que identificam o responsável pagante.",
      categoria: "Contrato",
      palavras: ["titular", "responsável pagante", "responsavel pagante", "contratante", "nome do titular", "responsável do contrato"],
    },
    "{{cpfTitularContrato}}": {
      titulo: "CPF do titular do contrato",
      descricao: "Mostra o CPF do aluno quando maior de idade ou o CPF do responsável quando o aluno é menor de idade.",
      ondeUsar: "Contratos de matrícula e documentos financeiros.",
      categoria: "Contrato",
      palavras: ["cpf titular", "cpf responsável", "cpf responsavel", "cpf contratante", "documento do titular"],
    },
    "{{emailTitularContrato}}": {
      titulo: "E-mail do titular do contrato",
      descricao: "Mostra o e-mail do aluno quando maior de idade ou o e-mail do responsável quando o aluno é menor de idade.",
      ondeUsar: "Contratos de matrícula e comunicações contratuais.",
      categoria: "Contrato",
      palavras: ["email titular", "e-mail titular", "email responsável", "email responsavel", "contato contratante"],
    },
    "{{telefoneTitularContrato}}": {
      titulo: "Telefone do titular do contrato",
      descricao: "Mostra o telefone do aluno quando maior de idade ou o telefone do responsável quando o aluno é menor de idade.",
      ondeUsar: "Contratos de matrícula e contatos financeiros.",
      categoria: "Contrato",
      palavras: ["telefone titular", "telefone responsável", "telefone responsavel", "contato do titular"],
    },
    "{{parentescoTitularContrato}}": {
      titulo: "Parentesco do titular",
      descricao: "Mostra o parentesco do responsável quando o aluno é menor de idade ou informa que o titular é o próprio aluno.",
      ondeUsar: "Contratos de matrícula com responsáveis legais.",
      categoria: "Contrato",
      palavras: ["parentesco", "grau de parentesco", "responsável legal", "responsavel legal"],
    },
    "{{tipoTitularContrato}}": {
      titulo: "Tipo do titular",
      descricao: "Informa se o titular do contrato é o próprio aluno ou o responsável.",
      ondeUsar: "Contratos e auditoria documental.",
      categoria: "Contrato",
      palavras: ["tipo titular", "aluno ou responsável", "aluno ou responsavel", "contratante"],
    },
    "{{statusAluno}}": {
      titulo: "Status do aluno",
      descricao: "Mostra a situação cadastral do aluno.",
      ondeUsar: "Históricos, declarações e relatórios acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["status", "situação do aluno", "ativo", "inativo", "concluído"],
    },
    "{{statusMatricula}}": {
      titulo: "Status da matrícula",
      descricao: "Mostra a situação da matrícula no curso.",
      ondeUsar: "Históricos, contratos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["status matrícula", "situação matrícula", "ativa", "desistência", "trancada"],
    },
    "{{motivoTrancamento}}": {
      titulo: "Motivo do trancamento",
      descricao: "Mostra o motivo registrado no processo espec\u00edfico de trancamento.",
      ondeUsar: "Declara\u00e7\u00f5es, termos e documentos de trancamento.",
      categoria: "Trancamento",
      palavras: ["trancamento", "motivo", "raz\u00e3o", "justificativa"],
    },

    "{{dataTrancamento}}": {
      titulo: "Data da confirma\u00e7\u00e3o do trancamento",
      descricao: "Mostra a data em que o processo foi confirmado.",
      ondeUsar: "Documentos formais de trancamento.",
      categoria: "Trancamento",
      palavras: ["trancamento", "data", "confirma\u00e7\u00e3o"],
    },

    "{{dataInicioTrancamento}}": {
      titulo: "In\u00edcio do trancamento",
      descricao: "Mostra a data inicial registrada no processo.",
      ondeUsar: "Documentos formais de trancamento.",
      categoria: "Trancamento",
      palavras: ["trancamento", "in\u00edcio", "data inicial"],
    },

    "{{dataFimTrancamento}}": {
      titulo: "Fim previsto do trancamento",
      descricao: "Mostra a data final prevista quando informada.",
      ondeUsar: "Documentos de trancamento com prazo definido.",
      categoria: "Trancamento",
      palavras: ["trancamento", "fim", "t\u00e9rmino"],
    },

    "{{tempoTrancamento}}": {
      titulo: "Tempo de trancamento",
      descricao: "Mostra a dura\u00e7\u00e3o registrada no processo.",
      ondeUsar: "Declara\u00e7\u00f5es e termos de trancamento.",
      categoria: "Trancamento",
      palavras: ["trancamento", "dura\u00e7\u00e3o", "tempo", "prazo"],
    },

    "{{previsaoRetorno}}": {
      titulo: "Previs\u00e3o de retorno",
      descricao: "Mostra a previs\u00e3o de retorno registrada no processo.",
      ondeUsar: "Declara\u00e7\u00f5es e termos de trancamento.",
      categoria: "Trancamento",
      palavras: ["retorno", "volta", "previs\u00e3o"],
    },

    "{{responsavelTrancamento}}": {
      titulo: "Respons\u00e1vel pelo trancamento",
      descricao: "Mostra o respons\u00e1vel que confirmou o processo.",
      ondeUsar: "Documentos formais e auditoria do trancamento.",
      categoria: "Trancamento",
      palavras: ["respons\u00e1vel", "secretaria", "diretor", "trancamento"],
    },

    "{{cargoResponsavelTrancamento}}": {
      titulo: "Cargo do respons\u00e1vel pelo trancamento",
      descricao: "Mostra o cargo ou fun\u00e7\u00e3o registrado no momento da confirma\u00e7\u00e3o.",
      ondeUsar: "Documentos formais de trancamento.",
      categoria: "Trancamento",
      palavras: ["cargo", "fun\u00e7\u00e3o", "respons\u00e1vel"],
    },

    "{{observacoesTrancamento}}": {
      titulo: "Observa\u00e7\u00f5es do trancamento",
      descricao: "Mostra as observa\u00e7\u00f5es registradas no processo espec\u00edfico.",
      ondeUsar: "Documentos de trancamento quando a institui\u00e7\u00e3o desejar exibi-las.",
      categoria: "Trancamento",
      palavras: ["observa\u00e7\u00f5es", "notas", "trancamento"],
    },

    "{{numeroProtocoloTrancamento}}": {
      titulo: "Protocolo do trancamento",
      descricao: "Mostra o n\u00famero \u00fanico do processo de trancamento.",
      ondeUsar: "Declara\u00e7\u00f5es, termos, comprovantes e auditoria.",
      categoria: "Trancamento",
      palavras: ["protocolo", "n\u00famero", "trancamento"],
    },

    "{{situacaoAnteriorMatricula}}": {
      titulo: "Situa\u00e7\u00e3o anterior da matr\u00edcula",
      descricao: "Mostra a situa\u00e7\u00e3o da matr\u00edcula reconhecida antes do trancamento.",
      ondeUsar: "Documentos e registros administrativos de trancamento.",
      categoria: "Trancamento",
      palavras: ["situa\u00e7\u00e3o anterior", "status anterior", "matr\u00edcula"],
    },

    "{{motivoCancelamentoMatricula}}": {
      titulo: "Motivo do cancelamento",
      descricao: "Mostra o motivo formal registrado para o cancelamento da matrícula.",
      ondeUsar: "Termos e documentos de cancelamento de matrícula.",
      categoria: "Cancelamento de matrícula",
      palavras: ["cancelamento", "motivo", "razão", "justificativa"],
    },
    "{{dataSolicitacaoCancelamentoMatricula}}": {
      titulo: "Data da solicitação do cancelamento",
      descricao: "Mostra a data em que o cancelamento foi solicitado.",
      ondeUsar: "Termos e protocolos de cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["cancelamento", "solicitação", "data do pedido"],
    },
    "{{dataEfetivaCancelamentoMatricula}}": {
      titulo: "Data efetiva do cancelamento",
      descricao: "Mostra a data a partir da qual o cancelamento produz efeitos acadêmicos.",
      ondeUsar: "Termos formais de cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["cancelamento", "data efetiva", "encerramento"],
    },
    "{{responsavelCancelamentoMatricula}}": {
      titulo: "Responsável pelo processo de cancelamento",
      descricao: "Mostra o responsável interno pelo processamento do cancelamento.",
      ondeUsar: "Termos, protocolos e auditoria.",
      categoria: "Cancelamento de matrícula",
      palavras: ["responsável", "secretaria", "cancelamento"],
    },
    "{{numeroProtocoloCancelamentoMatricula}}": {
      titulo: "Protocolo do cancelamento",
      descricao: "Mostra o número único do processo de cancelamento.",
      ondeUsar: "Termos, comprovantes e auditoria.",
      categoria: "Cancelamento de matrícula",
      palavras: ["protocolo", "número", "cancelamento"],
    },
    "{{regraContratualCancelamento}}": {
      titulo: "Regra contratual aplicada",
      descricao: "Mostra a regra ou cláusula contratual usada na apuração do cancelamento.",
      ondeUsar: "Termos de cancelamento com efeitos financeiros.",
      categoria: "Cancelamento de matrícula",
      palavras: ["contrato", "cláusula", "regra", "multa"],
    },
    "{{baseCalculoMultaCancelamento}}": {
      titulo: "Base de cálculo da multa",
      descricao: "Mostra o valor-base utilizado para calcular a multa contratual.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["multa", "base de cálculo", "financeiro"],
    },
    "{{percentualMultaCancelamento}}": {
      titulo: "Percentual da multa",
      descricao: "Mostra o percentual de multa aplicado conforme a regra contratual.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["multa", "percentual", "porcentagem"],
    },
    "{{valorParcelasVencidasCancelamento}}": {
      titulo: "Parcelas vencidas no cancelamento",
      descricao: "Mostra o total de parcelas ou valores vencidos apurados no processo.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["parcelas", "vencidas", "dívida", "financeiro"],
    },
    "{{valorMultaCancelamento}}": {
      titulo: "Multa contratual do cancelamento",
      descricao: "Mostra o valor da multa contratual apurada.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["multa", "valor", "cancelamento"],
    },
    "{{valorJurosCancelamento}}": {
      titulo: "Juros e encargos do cancelamento",
      descricao: "Mostra juros e encargos incluídos na apuração financeira.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["juros", "encargos", "financeiro"],
    },
    "{{valorCreditoCancelamento}}": {
      titulo: "Créditos do cancelamento",
      descricao: "Mostra créditos ou descontos considerados na apuração.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["crédito", "desconto", "financeiro"],
    },
    "{{valorDevolucaoCancelamento}}": {
      titulo: "Valor a devolver",
      descricao: "Mostra eventual valor a ser devolvido ao contratante.",
      ondeUsar: "Demonstrativo financeiro do cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["devolução", "reembolso", "crédito"],
    },
    "{{valorTotalCancelamento}}": {
      titulo: "Total para encerramento",
      descricao: "Mostra o saldo final apurado para concluir o cancelamento.",
      ondeUsar: "Termos e demonstrativos financeiros de cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["total", "encerramento", "saldo", "financeiro"],
    },
    "{{situacaoFinanceiraCancelamento}}": {
      titulo: "Situação financeira do cancelamento",
      descricao: "Mostra a situação financeira do processo, como pendente, quitado, isento ou com valor a devolver.",
      ondeUsar: "Termos e protocolos de cancelamento.",
      categoria: "Cancelamento de matrícula",
      palavras: ["situação financeira", "quitado", "pendente", "isento"],
    },
    "{{observacoesCancelamentoMatricula}}": {
      titulo: "Observações do cancelamento",
      descricao: "Mostra observações registradas no processo de cancelamento.",
      ondeUsar: "Termos de cancelamento quando a instituição desejar exibi-las.",
      categoria: "Cancelamento de matrícula",
      palavras: ["observações", "notas", "cancelamento"],
    },
    "{{dataMatricula}}": {
      titulo: "Data da matrícula",
      descricao: "Mostra a data em que a matrícula foi criada.",
      ondeUsar: "Contratos, históricos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["data matrícula", "ingresso", "entrada"],
    },
    "{{dataInicioAluno}}": {
      titulo: "Data de início do aluno",
      descricao: "Mostra a data de início/ingresso do aluno.",
      ondeUsar: "Históricos, contratos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["data início", "começou", "ingresso", "entrada"],
    },
    "{{dataConclusao}}": {
      titulo: "Data de conclusão",
      descricao: "Mostra a data de conclusão da matrícula quando houver.",
      ondeUsar: "Históricos, certificados e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["conclusão", "finalizou", "terminou"],
    },
    "{{dataConclusaoAluno}}": {
      titulo: "Data de conclusão do aluno",
      descricao: "Mostra a data de conclusão do aluno no curso.",
      ondeUsar: "Históricos, certificados e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["data conclusão", "conclusão do curso", "formatura"],
    },

    "{{curso}}": {
      titulo: "Nome do curso",
      descricao: "Mostra o curso vinculado ao aluno.",
      ondeUsar: "Históricos, certificados, contratos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["curso", "nome do curso", "bacharelado", "graduação", "teologia"],
    },
    "{{semestreAtual}}": {
      titulo: "Semestre atual",
      descricao: "Mostra o semestre atual do aluno no curso.",
      ondeUsar: "Históricos e relatórios acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["semestre", "período", "fase atual"],
    },
    "{{cargaHorariaCurso}}": {
      titulo: "Carga horária do curso",
      descricao: "Mostra a carga horária total cadastrada para o curso.",
      ondeUsar: "Históricos, certificados e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["carga horária", "horas do curso", "total de horas"],
    },
    "{{cargaHorariaMinimaCurso}}": {
      titulo: "Carga horária mínima do curso",
      descricao: "Mostra a carga horária mínima exigida do curso.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["carga mínima", "horas mínimas"],
    },
    "{{cargaHorariaMaximaCurso}}": {
      titulo: "Carga horária máxima do curso",
      descricao: "Mostra a carga horária máxima prevista do curso.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["carga máxima", "horas máximas"],
    },
    "{{percentualConclusao}}": {
      titulo: "Percentual de conclusão",
      descricao: "Mostra o percentual de conclusão do curso/matrícula.",
      ondeUsar: "Históricos e relatórios acadêmicos.",
      categoria: "Histórico",
      palavras: ["percentual", "progresso", "conclusão", "andamento"],
    },
    "{{curriculoAluno}}": {
      titulo: "Currículo do aluno",
      descricao: "Mostra o currículo ou grade curricular vinculada ao aluno.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["currículo", "grade", "matriz curricular"],
    },
    "{{formaIngressoAluno}}": {
      titulo: "Forma de ingresso",
      descricao: "Mostra como o aluno ingressou no curso.",
      ondeUsar: "Históricos e documentos acadêmicos.",
      categoria: "Histórico",
      palavras: ["forma ingresso", "entrada", "vestibular", "transferência"],
    },
    "{{situacaoAcademicaAluno}}": {
      titulo: "Situação acadêmica",
      descricao: "Mostra a situação acadêmica do aluno.",
      ondeUsar: "Históricos e declarações.",
      categoria: "Histórico",
      palavras: ["situação acadêmica", "status acadêmico", "ativo", "concluído"],
    },

    "{{disciplinas}}": {
      titulo: "Lista de disciplinas",
      descricao: "Lista as disciplinas vinculadas ao aluno ou matrícula.",
      ondeUsar: "Históricos, contratos e declarações acadêmicas.",
      categoria: "Histórico",
      palavras: ["disciplinas", "matérias", "componentes curriculares", "grade"],
    },
    "{{disciplinasPorSemestre}}": {
      titulo: "Disciplinas por semestre",
      descricao: "Lista as disciplinas organizadas por semestre/período.",
      ondeUsar: "Históricos acadêmicos de faculdade ou curso superior.",
      categoria: "Histórico",
      palavras: ["disciplinas semestre", "matérias por período", "grade por semestre"],
    },
    "{{disciplinasBaseNacionalComum}}": {
      titulo: "Disciplinas da Base Nacional Comum",
      descricao: "Lista disciplinas da Base Nacional Comum.",
      ondeUsar: "Históricos do ensino fundamental e médio.",
      categoria: "Histórico",
      palavras: ["base nacional", "bncc", "ensino médio", "ensino fundamental"],
    },
    "{{disciplinasParteDiversificada}}": {
      titulo: "Disciplinas da Parte Diversificada",
      descricao: "Lista disciplinas da parte diversificada do currículo.",
      ondeUsar: "Históricos do ensino fundamental e médio.",
      categoria: "Histórico",
      palavras: ["parte diversificada", "currículo", "ensino médio"],
    },

    "{{haMaximaCurso}}": {
      titulo: "H/A máxima do curso",
      descricao: "Mostra a carga horária/aulas máxima do curso.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["ha máxima", "hora aula máxima", "carga máxima"],
    },
    "{{haTotalCursada}}": {
      titulo: "H/A total cursada",
      descricao: "Mostra o total de horas/aula cursadas pelo aluno.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["horas cursadas", "ha cursada", "total cursado"],
    },
    "{{haTotalAprovada}}": {
      titulo: "H/A total aprovada",
      descricao: "Mostra o total de horas/aula aprovadas pelo aluno.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["horas aprovadas", "ha aprovada", "total aprovado"],
    },
    "{{indiceAproveitamentoSemestral}}": {
      titulo: "Índice de aproveitamento semestral",
      descricao: "Mostra o índice de aproveitamento do semestre.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["ia", "índice", "aproveitamento semestral"],
    },
    "{{indiceAproveitamentoAcumulado}}": {
      titulo: "Índice de aproveitamento acumulado",
      descricao: "Mostra o índice de aproveitamento acumulado do aluno.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["iaa", "aproveitamento acumulado"],
    },
    "{{indiceAproveitamentoAprovadas}}": {
      titulo: "Índice de aproveitamento das aprovadas",
      descricao: "Mostra o índice considerando disciplinas aprovadas.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["iap", "aprovadas", "índice aprovadas"],
    },
    "{{prazoIntegralizacao}}": {
      titulo: "Prazo de integralização",
      descricao: "Mostra o prazo previsto para integralização do curso.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["integralização", "prazo", "concluir curso"],
    },
    "{{semestresCursados}}": {
      titulo: "Semestres cursados",
      descricao: "Mostra a quantidade de semestres cursados pelo aluno.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Histórico",
      palavras: ["semestres cursados", "períodos cursados"],
    },
    "{{semestresRevalidados}}": {
      titulo: "Semestres revalidados",
      descricao: "Mostra semestres aproveitados ou revalidados.",
      ondeUsar: "Históricos acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["revalidados", "aproveitamento", "semestres aproveitados"],
    },
    "{{provavelSemestreFormatura}}": {
      titulo: "Provável semestre de formatura",
      descricao: "Mostra o semestre previsto para conclusão/formatura.",
      ondeUsar: "Históricos e relatórios acadêmicos.",
      categoria: "Documentos Gerais",
      palavras: ["formatura", "previsão conclusão", "provável formatura"],
    },

    "{{nomePolo}}": {
      titulo: "Nome do polo",
      descricao: "Mostra o nome do polo/unidade vinculada ao aluno.",
      ondeUsar: "Históricos, contratos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["polo", "unidade", "campus"],
    },
    "{{enderecoPolo}}": {
      titulo: "Endereço do polo",
      descricao: "Mostra o endereço cadastrado do polo.",
      ondeUsar: "Documentos por unidade, polo ou campus.",
      categoria: "Documentos Gerais",
      palavras: ["endereço polo", "unidade", "campus"],
    },
    "{{telefonePolo}}": {
      titulo: "Telefone do polo",
      descricao: "Mostra o telefone cadastrado do polo.",
      ondeUsar: "Cabeçalhos e documentos por polo.",
      categoria: "Documentos Gerais",
      palavras: ["telefone polo", "contato polo"],
    },
    "{{emailPolo}}": {
      titulo: "E-mail do polo",
      descricao: "Mostra o e-mail cadastrado do polo.",
      ondeUsar: "Cabeçalhos e documentos por polo.",
      categoria: "Documentos Gerais",
      palavras: ["email polo", "contato polo"],
    },
    "{{cidadePolo}}": {
      titulo: "Cidade do polo",
      descricao: "Mostra a cidade cadastrada do polo.",
      ondeUsar: "Documentos por polo/unidade.",
      categoria: "Documentos Gerais",
      palavras: ["cidade polo", "município polo"],
    },
    "{{estadoPolo}}": {
      titulo: "Estado do polo",
      descricao: "Mostra o estado/UF do polo.",
      ondeUsar: "Documentos por polo/unidade.",
      categoria: "Documentos Gerais",
      palavras: ["estado polo", "uf polo"],
    },
    "{{cepPolo}}": {
      titulo: "CEP do polo",
      descricao: "Mostra o CEP cadastrado do polo.",
      ondeUsar: "Documentos por polo/unidade.",
      categoria: "Documentos Gerais",
      palavras: ["cep polo", "código postal polo"],
    },
    "{{blocoPolo}}": {
      titulo: "Bloco completo do polo",
      descricao: "Insere nome, endereço, telefone e e-mail do polo.",
      ondeUsar: "Cabeçalhos e documentos por unidade.",
      categoria: "Documentos Gerais",
      palavras: ["dados do polo", "dados da unidade", "campus"],
    },

    "{{assinaturaDiretor}}": {
      titulo: "Imagem da assinatura do diretor",
      descricao: "Insere apenas a imagem da assinatura cadastrada.",
      ondeUsar: "Área visual de assinatura.",
      categoria: "Assinatura de diretor",
      palavras: ["assinatura", "imagem assinatura", "assinatura diretor"],
    },
    "{{blocoEmpregadorColaborador}}": {
      titulo: "Bloco empregador e colaborador",
      descricao: "Insere uma tabela pronta com dados da instituição e do funcionário.",
      ondeUsar: "Termos de rescisão, contratos de trabalho, recibos e documentos RH.",
      categoria: "RH - Blocos prontos",
      palavras: [
        "empregador",
        "colaborador",
        "funcionário",
        "funcionario",
        "empresa",
        "instituição",
        "dados do funcionário",
        "dados da empresa",
        "rescisão",
        "contrato"
      ],
    },

    "{{blocoVerbasRescisorias}}": {
      titulo: "Bloco de verbas rescisórias",
      descricao: "Insere saldo de salário, férias vencidas, férias proporcionais, 13º, aviso prévio e multa FGTS.",
      ondeUsar: "Termo de rescisão, TRCT e documentos de desligamento.",
      categoria: "RH - Rescisão",
      palavras: [
        "verbas",
        "rescisórias",
        "rescisorias",
        "rescisão",
        "valor de rescisão",
        "saldo salário",
        "férias",
        "décimo terceiro",
        "aviso prévio",
        "fgts"
      ],
    },

    "{{blocoValoresRescisao}}": {
      titulo: "Bloco de valores finais da rescisão",
      descricao: "Insere valor bruto, descontos de INSS, IRRF, outros descontos e valor líquido.",
      ondeUsar: "Termo de rescisão, TRCT e recibos de quitação.",
      categoria: "RH - Rescisão",
      palavras: [
        "valor",
        "valor da rescisão",
        "valor líquido",
        "valor bruto",
        "desconto",
        "inss",
        "irrf",
        "pagamento",
        "quitação",
        "rescisão"
      ],
    },

    "{{blocoAssinaturasRescisao}}": {
      titulo: "Bloco de assinaturas da rescisão",
      descricao: "Insere linhas de assinatura do colaborador e da instituição.",
      ondeUsar: "Termos de rescisão, TRCT, recibos e documentos de desligamento.",
      categoria: "RH - Blocos prontos",
      palavras: [
        "assinatura",
        "assinar",
        "colaborador",
        "empregador",
        "rescisão",
        "termo",
        "documento assinado"
      ],
    },
    "{{blocoRescisaoAssinaturaCompleto}}": {
      titulo: "Bloco completo de rescisão",
      descricao:
        "Insere empregador, colaborador e assinaturas em um único bloco profissional.",
      ondeUsar:
        "Termos de rescisão, TRCT e documentos de desligamento.",
      categoria: "RH - Rescisão",
      palavras: [
        "rescisao",
        "rescisão",
        "assinatura",
        "empregador",
        "colaborador",
        "demissao",
        "demissão",
        "desligamento",
        "trct",
        "rh",
        "empresa",
        "funcionario",
        "funcionário"
      ],
    },
    "{{blocoAssinaturaDiretor}}": {
      titulo: "Bloco de assinatura do diretor",
      descricao: "Insere assinatura, nome, cargo e instituição do responsável.",
      ondeUsar: "Final de históricos, certificados, contratos e declarações.",
      categoria: "Documentos Gerais",
      palavras: ["assinatura diretor", "assinatura reitor", "responsável", "coordenador"],
    },
    "{{responsavelLegal}}": {
      titulo: "Responsável legal",
      descricao: "Mostra o responsável legal cadastrado pela instituição.",
      ondeUsar: "Contratos, declarações e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["responsável", "diretor", "representante legal"],
    },

    "{{valorContrato}}": {
      titulo: "Valor do contrato",
      descricao: "Mostra o valor financeiro vinculado ao contrato ou matrícula.",
      ondeUsar: "Contratos, recibos e comprovantes.",
      categoria: "Contratos e Comprovantes",
      palavras: ["valor", "pagamento", "mensalidade", "preço"],
    },
    "{{valorMatricula}}": {
      titulo: "Taxa de matr?cula",
      descricao:
        "Mostra o valor da taxa de matr?cula vinculada ? matr?cula do aluno.",
      ondeUsar:
        "Contratos, recibos, comprovantes e documentos financeiros.",
      categoria:
        "Contratos e Comprovantes",
      palavras: [
        "taxa de matr?cula",
        "taxa matr?cula",
        "valor matr?cula",
        "matr?cula",
        "pagamento",
        "enrollment fee"
      ],
    },

    "{{percentualBolsa}}": {
      titulo: "Percentual da bolsa",
      descricao: "Mostra o percentual de bolsa de estudos registrado na matr\u00edcula.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "percentual", "desconto", "benef\u00edcio", "scholarship"],
    },

    "{{valorMensalidadeOriginal}}": {
      titulo: "Valor original da mensalidade",
      descricao: "Mostra o valor-base da mensalidade antes da aplica\u00e7\u00e3o da bolsa.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["mensalidade", "valor original", "valor base", "bolsa", "tuition"],
    },

    "{{valorDescontoBolsa}}": {
      titulo: "Valor do desconto da bolsa",
      descricao: "Mostra o valor mensal descontado pela bolsa de estudos.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "desconto", "benef\u00edcio", "mensalidade", "discount"],
    },

    "{{valorMensalidadeComBolsa}}": {
      titulo: "Valor da mensalidade ap\u00f3s a bolsa",
      descricao: "Mostra o valor mensal efetivamente devido depois da aplica\u00e7\u00e3o da bolsa.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["mensalidade", "bolsa", "valor final", "valor l\u00edquido", "tuition"],
    },

    "{{quantidadeMensalidades}}": {
      titulo: "Quantidade de mensalidades",
      descricao: "Mostra a quantidade de mensalidades registrada na matr\u00edcula.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["quantidade", "parcelas", "mensalidades", "installments"],
    },

    "{{valorTotalMensalidadesOriginal}}": {
      titulo: "Valor-base total das mensalidades",
      descricao: "Mostra o valor total das mensalidades antes da aplica\u00e7\u00e3o da bolsa.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "total", "mensalidades", "valor base"],
    },

    "{{valorTotalBeneficioBolsa}}": {
      titulo: "Benef\u00edcio total da bolsa",
      descricao: "Mostra o valor total estimado do benef\u00edcio concedido pela bolsa sobre as mensalidades.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "benef\u00edcio", "desconto", "total"],
    },

    "{{valorTotalMensalidadesComBolsa}}": {
      titulo: "Total das mensalidades ap\u00f3s a bolsa",
      descricao: "Mostra o valor total devido em mensalidades depois da aplica\u00e7\u00e3o da bolsa.",
      ondeUsar: "Contratos e documentos financeiros da matr\u00edcula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "total", "mensalidades", "valor final"],
    },

    "{{textoBolsaContrato}}": {
      titulo: "Texto autom\u00e1tico da bolsa",
      descricao: "Insere automaticamente a informa\u00e7\u00e3o da bolsa registrada na matr\u00edcula. Sem bolsa, n\u00e3o insere texto; com bolsa parcial ou integral, descreve o benef\u00edcio.",
      ondeUsar: "Cl\u00e1usulas de bolsas em contratos acad\u00eamicos.",
      categoria: "Contratos e Comprovantes",
      palavras: ["bolsa", "cl\u00e1usula", "contrato", "isen\u00e7\u00e3o", "benef\u00edcio", "scholarship"],
    },

    "{{textoDescontoPontualidadeContrato}}": {
      titulo: "Cláusula de desconto por pontualidade",
      descricao: "Insere o percentual e o prazo de pagamento integral conforme a matrícula.",
      ondeUsar: "Contratos de matrícula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["desconto", "pontualidade", "mensalidade", "vencimento"],
    },

    "{{textoMatriculaAnuidade}}": {
      titulo: "Cláusula de taxa ou antecipação da matrícula",
      descricao: "Descreve a taxa separada, a antecipação abatida ou a ausência de cobrança de matrícula.",
      ondeUsar: "Contratos de matrícula com anuidade.",
      categoria: "Contratos e Comprovantes",
      palavras: ["matrícula", "anuidade", "taxa", "antecipação"],
    },

    "{{textoPontualidadeAnuidade}}": {
      titulo: "Cláusula de pontualidade da anuidade",
      descricao: "Descreve as condições registradas e o valor total em cada faixa de pontualidade.",
      ondeUsar: "Contratos de matrícula com anuidade.",
      categoria: "Contratos e Comprovantes",
      palavras: ["desconto", "pontualidade", "anuidade", "vencimento"],
    },

    "{{percentualDescontoPontualidade}}": {
      titulo: "Percentual de desconto por pontualidade",
      descricao: "Mostra o percentual contratado, sem o sinal de porcentagem.",
      ondeUsar: "Contratos de matrícula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["desconto", "pontualidade", "mensalidade", "vencimento"],
    },

    "{{diasAntecedenciaDescontoPontualidade}}": {
      titulo: "Dias de antecedência para o desconto",
      descricao: "Mostra os dias de antecedência. Zero representa pagamento até o vencimento.",
      ondeUsar: "Contratos de matrícula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["desconto", "pontualidade", "mensalidade", "vencimento"],
    },

    "{{valorMensalidadeComDescontoPontualidade}}": {
      titulo: "Mensalidade com desconto por pontualidade",
      descricao: "Mostra o valor com o desconto após a aplicação da bolsa.",
      ondeUsar: "Contratos de matrícula.",
      categoria: "Contratos e Comprovantes",
      palavras: ["desconto", "pontualidade", "mensalidade", "vencimento"],
    },

    "{{percentualDescontoAntecipado}}": {
      titulo: "Percentual por pagamento antecipado",
      descricao: "Percentual da faixa de antecipação, sem o sinal de porcentagem.",
      ondeUsar: "Contratos de matrícula.", categoria: "Contratos e Comprovantes", palavras: ["antecipado", "pontualidade"],
    },
    "{{diasAntecedenciaDescontoAntecipado}}": {
      titulo: "Dias mínimos de antecedência", descricao: "Prazo mínimo para a faixa antecipada.",
      ondeUsar: "Contratos de matrícula.", categoria: "Contratos e Comprovantes", palavras: ["antecipado", "prazo"],
    },
    "{{valorMensalidadeComDescontoAntecipado}}": {
      titulo: "Mensalidade com desconto antecipado", descricao: "Mensalidade após bolsa e desconto antecipado.",
      ondeUsar: "Contratos de matrícula.", categoria: "Contratos e Comprovantes", palavras: ["antecipado", "mensalidade"],
    },
    "{{percentualDescontoAteVencimento}}": {
      titulo: "Percentual até o vencimento", descricao: "Percentual da faixa até o vencimento, sem %.",
      ondeUsar: "Contratos de matrícula.", categoria: "Contratos e Comprovantes", palavras: ["pontualidade", "vencimento"],
    },
    "{{valorMensalidadeComDescontoAteVencimento}}": {
      titulo: "Mensalidade com desconto até o vencimento", descricao: "Mensalidade após bolsa e desconto até o vencimento.",
      ondeUsar: "Contratos de matrícula.", categoria: "Contratos e Comprovantes", palavras: ["vencimento", "mensalidade"],
    },

    "{{referenciaFinanceira}}": {
      titulo: "Referência financeira",
      descricao: "Mostra a referência financeira do pagamento/documento.",
      ondeUsar: "Recibos e comprovantes.",
      categoria: "Comprovantes",
      palavras: ["referência", "pagamento", "financeiro"],
    },

    "{{dataAtual}}": {
      titulo: "Data atual",
      descricao: "Mostra a data do dia em que o documento foi gerado.",
      ondeUsar: "Todos os documentos.",
      categoria: "Documentos Gerais",
      palavras: ["data", "hoje", "emitido em"],
    },
    "{{dataEmissao}}": {
      titulo: "Data de emissão",
      descricao: "Mostra a data de emissão do documento.",
      ondeUsar: "Rodapés e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["emissão", "data emissão", "emitido"],
    },
    "{{horaEmissao}}": {
      titulo: "Hora de emissão",
      descricao: "Mostra a hora em que o documento foi emitido.",
      ondeUsar: "Rodapés e validação documental.",
      categoria: "Documentos Gerais",
      palavras: ["hora", "horário", "hora emissão"],
    },
    "{{dataHoraEmissao}}": {
      titulo: "Data e hora de emissão",
      descricao: "Mostra data e hora completas da emissão.",
      ondeUsar: "Documentos oficiais e validação.",
      categoria: "Documentos Gerais",
      palavras: ["data e hora", "emissão completa", "horário"],
    },
    "{{cidadeAssinatura}}": {
      titulo: "Cidade da assinatura",
      descricao: "Mostra a cidade usada no local de assinatura.",
      ondeUsar: "Final de contratos, declarações e recibos.",
      categoria: "Documentos Gerais",
      palavras: ["cidade assinatura", "local assinatura"],
    },

    "{{numeroDocumento}}": {
      titulo: "Número do documento",
      descricao: "Mostra o número identificador do documento gerado.",
      ondeUsar: "Rodapés, protocolos e validação.",
      categoria: "Documentos Gerais",
      palavras: ["número documento", "protocolo", "identificador"],
    },
    "{{codigoValidacao}}": {
      titulo: "Código de validação",
      descricao: "Mostra o código usado para validar a autenticidade do documento.",
      ondeUsar: "Rodapé de históricos, certificados e documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["validação", "autenticidade", "código validar", "validar documento"],
    },
    "{{urlValidacao}}": {
      titulo: "Link de validação",
      descricao: "Mostra o endereço onde o documento pode ser validado.",
      ondeUsar: "Rodapé de documentos oficiais.",
      categoria: "Documentos Gerais",
      palavras: ["link validação", "site validar", "url validar"],
    },
    "{{tituloDocumento}}": {
      titulo: "Título do documento",
      descricao: "Mostra o título personalizado informado para o documento.",
      ondeUsar: "Documentos personalizados.",
      categoria: "Documentos Gerais",
      palavras: ["título", "nome documento", "documento"],
    },

    "{{atoLegalCriacao}}": {
      titulo: "Ato legal de criação",
      descricao: "Mostra o ato legal de criação/autorização da instituição ou curso.",
      ondeUsar: "Históricos oficiais e documentos regulatórios.",
      categoria: "Histórico Aluno",
      palavras: ["ato legal", "autorização", "criação"],
    },
    "{{numeroAutorizacaoCurso}}": {
      titulo: "Número de autorização do curso",
      descricao: "Mostra o número de autorização do curso.",
      ondeUsar: "Históricos e documentos oficiais.",
      categoria: "Histórico Aluno",
      palavras: ["autorização curso", "número autorização"],
    },
    "{{dataPublicacaoAutorizacao}}": {
      titulo: "Data de publicação da autorização",
      descricao: "Mostra a data de publicação da autorização do curso.",
      ondeUsar: "Históricos e documentos oficiais.",
      categoria: "Histórico Aluno",
      palavras: ["data publicação", "autorização", "diário oficial"],
    },
    "{{diarioOficialAutorizacao}}": {
      titulo: "Diário oficial da autorização",
      descricao: "Mostra o diário oficial ou referência de publicação da autorização.",
      ondeUsar: "Históricos e documentos oficiais.",
      categoria: "Histórico Aluno",
      palavras: ["diário oficial", "publicação", "autorização"],
    },

    "{{totalAulasBaseNacionalComum}}": {
      titulo: "Total de aulas da Base Nacional Comum",
      descricao: "Mostra o total de aulas da Base Nacional Comum.",
      ondeUsar: "Históricos do ensino fundamental e médio.",
      categoria: "Histórico Aluno",
      palavras: ["total base nacional", "base comum", "ensino médio"],
    },
    "{{totalAulasParteDiversificada}}": {
      titulo: "Total de aulas da Parte Diversificada",
      descricao: "Mostra o total de aulas da parte diversificada.",
      ondeUsar: "Históricos do ensino fundamental e médio.",
      categoria: "Histórico Aluno",
      palavras: ["parte diversificada", "total aulas"],
    },
    "{{totalCargaHorariaAnualAulas}}": {
      titulo: "Total anual em aulas",
      descricao: "Mostra o total de carga horária anual em aulas.",
      ondeUsar: "Históricos escolares.",
      categoria: "Histórico Aluno",
      palavras: ["total anual aulas", "carga anual"],
    },
    "{{totalCargaHorariaAnualHoras}}": {
      titulo: "Total anual em horas",
      descricao: "Mostra o total de carga horária anual em horas.",
      ondeUsar: "Históricos escolares.",
      categoria: "Histórico Aluno",
      palavras: ["total anual horas", "carga horária anual"],
    },

    "{{observacoesHistorico}}": {
      titulo: "Observações do histórico",
      descricao: "Mostra observações acadêmicas do histórico.",
      ondeUsar: "Campo de observações do histórico acadêmico.",
      categoria: "Histórico Aluno",
      palavras: ["observações", "observação", "histórico observação"],
    },
    "{{legendaHistorico}}": {
      titulo: "Legenda do histórico",
      descricao: "Mostra legenda de notas, frequência, siglas e situação acadêmica.",
      ondeUsar: "Rodapé ou observações de históricos.",
      categoria: "Histórico Aluno",
      palavras: ["legenda", "siglas", "notas", "frequência"],
    },
    "{{certificacaoDeclaracao}}": {
      titulo: "Certificação ou declaração",
      descricao: "Texto de certificação/declaratória usado no histórico.",
      ondeUsar: "Históricos escolares e documentos oficiais.",
      categoria: "Histórico Aluno",
      palavras: ["certifico", "declaro", "certificação", "declaração"],
    },
    "{{escolaOrigem}}": {
      titulo: "Escola de origem",
      descricao: "Mostra a escola de origem do aluno quando cadastrada.",
      ondeUsar: "Históricos escolares e documentos de transferência.",
      categoria: "Histórico Aluno",
      palavras: ["escola origem", "transferência", "instituição anterior"],
    },
    "{{nomeFuncionario}}": {
      titulo: "Nome do funcionário",
      descricao: "Mostra o nome completo do funcionário.",
      ondeUsar: "Contratos de trabalho, holerites, férias, advertências e rescisões.",
      categoria: "Cadastro do Funcionário",
      palavras: ["funcionário", "colaborador", "nome funcionário"],
    },

    "{{cpfFuncionario}}": {
      titulo: "CPF do funcionário",
      descricao: "Mostra o CPF cadastrado do funcionário.",
      ondeUsar: "Documentos trabalhistas e contratuais.",
      categoria: "Cadastro do Funcionário",
      palavras: ["cpf", "documento", "cpf funcionário"],
    },

    "{{rgFuncionario}}": {
      titulo: "RG do funcionário",
      descricao: "Mostra o RG cadastrado do funcionário.",
      ondeUsar: "Contratos e documentos trabalhistas.",
      categoria: "Cadastro do Funcionário",
      palavras: ["rg", "identidade", "documento"],
    },

    "{{pisPasepFuncionario}}": {
      titulo: "PIS/PASEP",
      descricao: "Mostra o número do PIS/PASEP do funcionário.",
      ondeUsar: "Holerites, admissões e documentos trabalhistas.",
      categoria: "Cadastro do Funcionário",
      palavras: ["pis", "pasep", "número pis"],
    },

    "{{codigoFuncionario}}": {
      titulo: "Código do funcionário",
      descricao: "Mostra o código interno do colaborador.",
      ondeUsar: "Holerites e relatórios.",
      categoria: "Cadastro do Funcionário",
      palavras: ["código", "matrícula funcionário"],
    },

    "{{cargoFuncionario}}": {
      titulo: "Cargo do funcionário",
      descricao: "Mostra o cargo atual do colaborador.",
      ondeUsar: "Contratos, holerites e documentos RH.",
      categoria: "Cadastro do Funcionário",
      palavras: ["cargo", "função", "ocupação"],
    },

    "{{departamentoFuncionario}}": {
      titulo: "Departamento",
      descricao: "Mostra o departamento do funcionário.",
      ondeUsar: "Documentos RH e relatórios.",
      categoria: "Cadastro do Funcionário",
      palavras: ["departamento", "setor", "área"],
    },

    "{{salarioBaseFuncionario}}": {
      titulo: "Salário base",
      descricao: "Mostra o salário base cadastrado.",
      ondeUsar: "Contratos e holerites.",
      categoria: "Cadastro do Funcionário",
      palavras: ["salário", "salário base", "remuneração"],
    },

    "{{tipoContratoFuncionario}}": {
      titulo: "Tipo de contrato",
      descricao: "Mostra o tipo de contrato do colaborador.",
      ondeUsar: "Contratos e documentos RH.",
      categoria: "Admissão",
      palavras: ["contrato", "clt", "pj", "temporário"],
    },

    "{{cargaHorariaMensalFuncionario}}": {
      titulo: "Carga horária mensal",
      descricao: "Mostra a carga horária mensal cadastrada.",
      ondeUsar: "Contratos e documentos trabalhistas.",
      categoria: "Admissão",
      palavras: ["carga horária", "horas mensais"],
    },

    "{{dataAdmissaoFuncionario}}": {
      titulo: "Data de admissão",
      descricao: "Mostra a data de admissão do funcionário.",
      ondeUsar: "Contratos, férias e documentos RH.",
      categoria: "Admissão",
      palavras: ["admissão", "entrada", "início"],
    },

    "{{dataDesligamentoFuncionario}}": {
      titulo: "Data de desligamento",
      descricao: "Mostra a data de desligamento quando existir.",
      ondeUsar: "Rescisões e documentos de demissão.",
      categoria: "Cadastro do Funcionário",
      palavras: ["desligamento", "demissão", "saída"],
    },

    "{{competenciaMes}}": {
      titulo: "Competência mês",
      descricao: "Mostra o mês de referência do holerite.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["competência", "mês folha"],
    },

    "{{competenciaAno}}": {
      titulo: "Competência ano",
      descricao: "Mostra o ano de referência do holerite.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["competência", "ano folha"],
    },

    "{{competenciaHolerite}}": {
      titulo: "Competência completa",
      descricao: "Mostra mês e ano da folha.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["competência", "folha pagamento"],
    },

    "{{totalVencimentos}}": {
      titulo: "Total de vencimentos",
      descricao: "Mostra a soma de todos os proventos.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["vencimentos", "proventos", "ganhos"],
    },

    "{{totalDescontos}}": {
      titulo: "Total de descontos",
      descricao: "Mostra a soma dos descontos da folha.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["descontos", "abatimentos"],
    },

    "{{valorLiquido}}": {
      titulo: "Valor líquido",
      descricao: "Mostra o valor líquido do holerite.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["líquido", "valor final", "receber"],
    },

    "{{baseInss}}": {
      titulo: "Base INSS",
      descricao: "Mostra a base de cálculo do INSS.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["inss", "base inss"],
    },

    "{{baseFgts}}": {
      titulo: "Base FGTS",
      descricao: "Mostra a base de cálculo do FGTS.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["fgts", "base fgts"],
    },

    "{{fgtsMes}}": {
      titulo: "FGTS do mês",
      descricao: "Mostra o valor de FGTS do período.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["fgts", "fgts mês"],
    },

    "{{baseIrrf}}": {
      titulo: "Base IRRF",
      descricao: "Mostra a base de cálculo do IRRF.",
      ondeUsar: "Holerites.",
      categoria: "Holerite",
      palavras: ["irrf", "imposto renda"],
    },
    "{{periodoAquisitivoInicio}}": {
      titulo: "Início do período aquisitivo",
      descricao: "Mostra a data inicial do período aquisitivo das férias.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["férias", "período aquisitivo", "início férias"],
    },

    "{{periodoAquisitivoFim}}": {
      titulo: "Fim do período aquisitivo",
      descricao: "Mostra a data final do período aquisitivo das férias.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["férias", "período aquisitivo", "fim férias"],
    },

    "{{periodoGozoInicio}}": {
      titulo: "Início do gozo de férias",
      descricao: "Mostra a data de início das férias.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["gozo", "férias", "início férias"],
    },

    "{{periodoGozoFim}}": {
      titulo: "Fim do gozo de férias",
      descricao: "Mostra a data final das férias.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["gozo", "fim férias", "retorno"],
    },

    "{{diasFerias}}": {
      titulo: "Quantidade de dias de férias",
      descricao: "Mostra a quantidade de dias concedidos.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["dias férias", "30 dias", "período férias"],
    },

    "{{dataPagamentoFerias}}": {
      titulo: "Data de pagamento das férias",
      descricao: "Mostra a data do pagamento das férias.",
      ondeUsar: "Recibo de férias.",
      categoria: "Férias",
      palavras: ["pagamento férias", "recebimento férias"],
    },

    "{{dataRetornoTrabalho}}": {
      titulo: "Retorno ao trabalho",
      descricao: "Mostra a data prevista de retorno após as férias.",
      ondeUsar: "Aviso e recibo de férias.",
      categoria: "Férias",
      palavras: ["retorno", "volta trabalho"],
    },

    "{{valorFerias}}": {
      titulo: "Valor das férias",
      descricao: "Mostra o valor bruto das férias.",
      ondeUsar: "Recibo de férias.",
      categoria: "Férias",
      palavras: ["valor férias", "férias bruto"],
    },

    "{{valorTercoConstitucional}}": {
      titulo: "Terço constitucional",
      descricao: "Mostra o valor do adicional de 1/3 de férias.",
      ondeUsar: "Recibo de férias.",
      categoria: "Férias",
      palavras: ["1/3", "terço constitucional"],
    },

    "{{valorLiquidoFerias}}": {
      titulo: "Valor líquido das férias",
      descricao: "Mostra o valor líquido a receber.",
      ondeUsar: "Recibo de férias.",
      categoria: "Férias",
      palavras: ["líquido férias", "receber férias"],
    },

    "{{motivoDemissao}}": {
      titulo: "Motivo da demissão",
      descricao: "Mostra o motivo informado para desligamento.",
      ondeUsar: "Demissão, rescisão e TRCT.",
      categoria: "Rescisão",
      palavras: ["motivo demissão", "desligamento"],
    },

    "{{tipoRescisao}}": {
      titulo: "Tipo de rescisão",
      descricao: "Mostra o tipo de rescisão aplicada.",
      ondeUsar: "TRCT e documentos rescisórios.",
      categoria: "Rescisão",
      palavras: ["rescisão", "tipo rescisão"],
    },
    "{{blocoDadosFuncionarioRescisao}}": {
      titulo: "Bloco de dados do funcionário na rescisão",
      descricao: "Insere nome, CPF, cargo, departamento, data de admissão, data de desligamento e tipo de rescisão.",
      ondeUsar: "Termo de rescisão, TRCT, aviso prévio e documentos de desligamento.",
      categoria: "RH - Rescisão",
      palavras: [
        "dados funcionário",
        "dados funcionario",
        "rescisão",
        "demissão",
        "desligamento",
        "admissão",
        "cargo",
        "departamento",
        "cpf",
        "trct"
      ],
    },
    "{{dataDemissao}}": {
      titulo: "Data da demissão",
      descricao: "Mostra a data oficial de desligamento.",
      ondeUsar: "TRCT e documentos rescisórios.",
      categoria: "Rescisão",
      palavras: ["demissão", "desligamento", "saída"],
    },

    "{{saldoSalario}}": {
      titulo: "Saldo de salário",
      descricao: "Mostra o saldo de salário calculado na rescisão.",
      ondeUsar: "TRCT.",
      categoria: "Rescisão",
      palavras: ["saldo salário", "rescisão"],
    },

    "{{feriasVencidas}}": {
      titulo: "Férias vencidas",
      descricao: "Mostra o valor das férias vencidas.",
      ondeUsar: "TRCT.",
      categoria: "Rescisão",
      palavras: ["férias vencidas"],
    },

    "{{feriasProporcionais}}": {
      titulo: "Férias proporcionais",
      descricao: "Mostra o valor das férias proporcionais.",
      ondeUsar: "TRCT.",
      categoria: "Rescisão",
      palavras: ["férias proporcionais"],
    },

    "{{decimoTerceiroProporcional}}": {
      titulo: "13º proporcional",
      descricao: "Mostra o valor proporcional do décimo terceiro.",
      ondeUsar: "TRCT.",
      categoria: "Rescisão",
      palavras: ["13º", "décimo terceiro"],
    },

    "{{avisoPrevio}}": {
      titulo: "Aviso prévio",
      descricao: "Mostra o valor do aviso prévio.",
      ondeUsar: "TRCT e rescisões.",
      categoria: "Rescisão",
      palavras: ["aviso prévio"],
    },

    "{{valorRescisao}}": {
      titulo: "Valor total da rescisão",
      descricao: "Mostra o valor líquido final da rescisão.",
      ondeUsar: "TRCT.",
      categoria: "Rescisão",
      palavras: ["valor rescisão", "liquido rescisão"],
    },

    "{{motivoAdvertencia}}": {
      titulo: "Motivo da advertência",
      descricao: "Mostra o motivo da advertência disciplinar.",
      ondeUsar: "Advertências.",
      categoria: "Advertência",
      palavras: ["advertência", "motivo advertência"],
    },

    "{{descricaoAdvertencia}}": {
      titulo: "Descrição da advertência",
      descricao: "Mostra a descrição detalhada da advertência.",
      ondeUsar: "Advertências.",
      categoria: "Advertência",
      palavras: ["advertência", "ocorrência"],
    },

    "{{dataAdvertencia}}": {
      titulo: "Data da advertência",
      descricao: "Mostra a data da advertência.",
      ondeUsar: "Advertências.",
      categoria: "Advertência",
      palavras: ["data advertência"],
    },

    "{{motivoSuspensao}}": {
      titulo: "Motivo da suspensão",
      descricao: "Mostra o motivo da suspensão disciplinar.",
      ondeUsar: "Suspensões.",
      categoria: "Suspensão",
      palavras: ["suspensão", "motivo suspensão"],
    },

    "{{descricaoSuspensao}}": {
      titulo: "Descrição da suspensão",
      descricao: "Mostra a descrição da suspensão.",
      ondeUsar: "Suspensões.",
      categoria: "Suspensão",
      palavras: ["suspensão", "ocorrência"],
    },

    "{{dataInicioSuspensao}}": {
      titulo: "Início da suspensão",
      descricao: "Mostra a data inicial da suspensão.",
      ondeUsar: "Suspensões.",
      categoria: "Suspensão",
      palavras: ["início suspensão"],
    },

    "{{dataFimSuspensao}}": {
      titulo: "Fim da suspensão",
      descricao: "Mostra a data final da suspensão.",
      ondeUsar: "Suspensões.",
      categoria: "Suspensão",
      palavras: ["fim suspensão"],
    },

    "{{diasSuspensao}}": {
      titulo: "Dias de suspensão",
      descricao: "Mostra a quantidade de dias suspensos.",
      ondeUsar: "Suspensões.",
      categoria: "Suspensão",
      palavras: ["dias suspensão"],
    },
    "{{tipoAso}}": {
      titulo: "Tipo de ASO",
      descricao: "Mostra o tipo do atestado de saúde ocupacional.",
      ondeUsar: "ASO admissional, periódico, retorno, mudança de função e demissional.",
      categoria: "Medicina Ocupacional",
      palavras: ["aso", "exame ocupacional", "tipo do exame", "tipo do aso", "admissional", "demissional", "periódico", "retorno ao trabalho", "mudança de função"],
    },

    "{{numeroAso}}": {
      titulo: "Número do ASO",
      descricao: "Mostra o número ou identificador do ASO.",
      ondeUsar: "Documentos de medicina ocupacional.",
      categoria: "Medicina Ocupacional",
      palavras: ["número aso", "aso", "protocolo exame"],
    },

    "{{dataAso}}": {
      titulo: "Data do ASO",
      descricao: "Mostra a data do exame ocupacional.",
      ondeUsar: "ASO e exames médicos ocupacionais.",
      categoria: "Medicina Ocupacional",
      palavras: ["data aso", "data exame", "exame ocupacional", "data do exame ocupacional", "data do aso", "quando foi feito o exame", "exame admissional", "exame demissional"],
    },

    "{{medicoResponsavel}}": {
      titulo: "Médico responsável",
      descricao: "Mostra o nome do médico responsável pelo exame.",
      ondeUsar: "ASO e documentos de medicina ocupacional.",
      categoria: "Medicina Ocupacional",
      palavras: ["médico", "medico", "responsável aso", "médico do exame", "nome do médico", "quem assinou o exame ocupacional"],
    },

    "{{crmMedico}}": {
      titulo: "CRM do médico",
      descricao: "Mostra o CRM do médico responsável.",
      ondeUsar: "ASO e documentos de medicina ocupacional.",
      categoria: "Medicina Ocupacional",
      palavras: ["crm", "registro médico", "médico", "crm do médico", "número do crm", "registro do médico"],
    },

    "{{resultadoAso}}": {
      titulo: "Resultado do ASO",
      descricao: "Mostra o resultado, como apto ou inapto.",
      ondeUsar: "ASO admissional, periódico, retorno, mudança de função e demissional.",
      categoria: "Medicina Ocupacional",
      palavras: ["apto", "inapto", "resultado aso"],
    },

    "{{observacoesAso}}": {
      titulo: "Observações do ASO",
      descricao: "Mostra observações médicas ou ocupacionais do exame.",
      ondeUsar: "ASO e exames médicos ocupacionais.",
      categoria: "Medicina Ocupacional",
      palavras: ["observações aso", "restrições", "observação médica"],
    },

    "{{tipoAfastamento}}": {
      titulo: "Tipo de afastamento",
      descricao: "Mostra o tipo do afastamento do funcionário.",
      ondeUsar: "Afastamento médico, maternidade, perícia e retorno ao trabalho.",
      categoria: "Afastamento Funcionário",
      palavras: ["afastamento", "licença", "maternidade", "perícia"],
    },

    "{{motivoAfastamento}}": {
      titulo: "Motivo do afastamento",
      descricao: "Mostra o motivo informado para o afastamento.",
      ondeUsar: "Afastamentos e documentos médicos.",
      categoria: "Afastamento Funcionário",
      palavras: ["motivo afastamento", "licença", "atestado"],
    },

    "{{cidAfastamento}}": {
      titulo: "CID do afastamento",
      descricao: "Mostra o CID informado, quando houver autorização e registro.",
      ondeUsar: "Afastamentos médicos e perícias.",
      categoria: "Afastamento Funcionário",
      palavras: ["cid", "código doença", "afastamento médico"],
    },

    "{{dataInicioAfastamento}}": {
      titulo: "Início do afastamento",
      descricao: "Mostra a data inicial do afastamento.",
      ondeUsar: "Afastamentos médicos, maternidade e perícia.",
      categoria: "Afastamento Funcionário",
      palavras: ["início afastamento", "data afastamento"],
    },

    "{{dataFimAfastamento}}": {
      titulo: "Fim do afastamento",
      descricao: "Mostra a data final ou prevista do afastamento.",
      ondeUsar: "Afastamentos médicos, maternidade e perícia.",
      categoria: "Afastamento Funcionário",
      palavras: ["fim afastamento", "retorno afastamento"],
    },

    "{{diasAfastamento}}": {
      titulo: "Dias de afastamento",
      descricao: "Mostra a quantidade de dias afastados.",
      ondeUsar: "Afastamentos e relatórios de RH.",
      categoria: "Afastamento Funcionário",
      palavras: ["dias afastamento", "quantos dias", "licença"],
    },

    "{{dataPericia}}": {
      titulo: "Data da perícia",
      descricao: "Mostra a data agendada ou realizada da perícia médica.",
      ondeUsar: "Afastamento perícia.",
      categoria: "Afastamento Funcionário",
      palavras: ["perícia", "inss", "data perícia"],
    },

    "{{resultadoPericia}}": {
      titulo: "Resultado da perícia",
      descricao: "Mostra o resultado da perícia médica.",
      ondeUsar: "Afastamento perícia e retorno ao trabalho.",
      categoria: "Afastamento Funcionário",
      palavras: ["resultado perícia", "inss", "aprovado", "indeferido"],
    },
  };

  type CatalogoVariaveisTraduzido = {
    genericDescription: string;
    genericUseIn: string;

    categories:
      Record<string, string>;

    tokens:
      Record<string, string>;

    entitySuffixes:
      Record<string, string>;

    titleOverrides:
      Record<string, string>;

    special: {
      eventosHolerite: {
        title: string;
        description: string;
        useIn: string;
        category: string;
      };
    };
  };

  const catalogoVariaveisTraduzido =
    t.raw(
      "variableCatalog"
    ) as unknown as
      CatalogoVariaveisTraduzido;


  const compostosVariaveis = new Set([
    "carga_horaria",
    "data_hora_emissao",
    "data_hora",
    "decimo_terceiro",
    "pis_pasep",
    "aviso_previo",
    "terco_constitucional",
    "salario_base",
    "periodo_aquisitivo",
    "periodo_gozo",
    "ato_legal",
    "codigo_validacao",
    "url_validacao",
    "bloco_dados",
    "data_inicio",
    "data_fim",
    "data_conclusao",
    "data_emissao",
    "hora_emissao",
    "data_nascimento",
    "data_criacao",
    "data_pagamento",
    "data_admissao",
    "data_demissao",
    "data_desligamento",
    "data_retorno",
    "data_publicacao",
    "data_matricula",
    "valor_liquido",
    "valor_total",
    "total_vencimentos",
    "total_descontos",
    "status_matricula",
    "status_aluno",
    "numero_matricula",
  ]);


  function tokensTecnicosDaTag(
    tag: string
  ) {
    return tag
      .replace(/^\{\{/, "")
      .replace(/\}\}$/, "")
      .replace(
        /([a-z0-9])([A-Z])/g,
        "$1 $2"
      )
      .split(/\s+/)
      .filter(Boolean)
      .map(
        token =>
          token.toLowerCase()
      );
  }


  function agruparTokensVariavel(
    tokens: string[]
  ) {
    const resultado: string[] =
      [];

    let indice = 0;

    while (
      indice <
      tokens.length
    ) {
      const tres =
        tokens
          .slice(
            indice,
            indice + 3
          )
          .join("_");

      const dois =
        tokens
          .slice(
            indice,
            indice + 2
          )
          .join("_");

      if (
        tokens.length -
          indice >=
          3 &&
        compostosVariaveis.has(
          tres
        ) &&
        catalogoVariaveisTraduzido
          .tokens[tres]
      ) {
        resultado.push(
          tres
        );

        indice += 3;

        continue;
      }

      if (
        tokens.length -
          indice >=
          2 &&
        compostosVariaveis.has(
          dois
        ) &&
        catalogoVariaveisTraduzido
          .tokens[dois]
      ) {
        resultado.push(
          dois
        );

        indice += 2;

        continue;
      }

      resultado.push(
        tokens[indice]
      );

      indice++;
    }

    return resultado;
  }


  function traduzirTokenVariavel(
    token: string
  ) {
    return (
      catalogoVariaveisTraduzido
        .tokens[token] ||
      token
    );
  }


  function capitalizarTituloVariavel(
    texto: string
  ) {
    const limpo =
      String(
        texto || ""
      ).trim();

    if (!limpo) {
      return limpo;
    }

    return (
      limpo.charAt(0)
        .toLocaleUpperCase(
          locale
        ) +
      limpo.slice(1)
    );
  }


  function tituloVariavelLocalizado(
    tag: string,
    tituloOriginal: string
  ) {
    const override =
      catalogoVariaveisTraduzido
        .titleOverrides[tag];

    if (override) {
      return override;
    }

    if (
      locale === "pt-BR"
    ) {
      return tituloOriginal;
    }

    if (
      locale === "pt-PT"
    ) {
      return tituloOriginal
        .replace(
          /holerite/gi,
          "recibo de vencimento"
        );
    }

    const tokensOriginais =
      tokensTecnicosDaTag(
        tag
      );

    const ultimoToken =
      tokensOriginais[
        tokensOriginais.length -
          1
      ];

    const sufixoEntidade =
      catalogoVariaveisTraduzido
        .entitySuffixes[
          ultimoToken
        ];

    const tokensPrefixo =
      sufixoEntidade
        ? tokensOriginais.slice(
            0,
            -1
          )
        : tokensOriginais;

    const agrupados =
      agruparTokensVariavel(
        tokensPrefixo
      );

    let traduzidos =
      agrupados.map(
        traduzirTokenVariavel
      );

    if (
      locale === "en-US"
    ) {
      traduzidos =
        [...traduzidos]
          .reverse();

      const prefixo =
        traduzidos
          .join(" ")
          .trim();

      const titulo =
        sufixoEntidade
          ? [
              sufixoEntidade,
              prefixo,
            ]
              .filter(Boolean)
              .join(" ")
          : prefixo;

      return capitalizarTituloVariavel(
        titulo
      );
    }

    const prefixo =
      traduzidos
        .join(" ")
        .trim();

    const titulo =
      sufixoEntidade
        ? [
            prefixo,
            sufixoEntidade,
          ]
            .filter(Boolean)
            .join(" ")
        : prefixo;

    return capitalizarTituloVariavel(
      titulo
    );
  }


  function categoriaVariavelLocalizada(
    categoriaOriginal?: string
  ) {
    const original =
      categoriaOriginal ||
      "Geral";

    return (
      catalogoVariaveisTraduzido
        .categories[
          original
        ] ||
      catalogoVariaveisTraduzido
        .categories.Geral ||
      original
    );
  }


  const TAGS_OCULTAS_CATALOGO_DOCUMENTOS =
    new Set([
      /*
       * Mesmo n?mero de matr?cula.
       * Mantida somente por compatibilidade.
       */
      "{{matriculaAluno}}",

      /*
       * Informa??o coberta pelo parentesco do titular.
       * Mantida somente por compatibilidade.
       */
      "{{tipoTitularContrato}}",
    ]);

  const variaveisInteligentesBase =
    todasAsTags
      .filter(
        (tag) =>
          !TAGS_OCULTAS_CATALOGO_DOCUMENTOS.has(
            tag
          )
      )
      .map(
      (tag) => {
        const info =
          descricoesVariaveis[
            tag
          ];

        const tituloOriginal =
          info?.titulo ||
          tag
            .replaceAll(
              "{{",
              ""
            )
            .replaceAll(
              "}}",
              ""
            )
            .replace(
              /([A-Z])/g,
              " $1"
            )
            .trim();

        if (
          tag ===
          "{{eventosHolerite}}"
        ) {
          const especial =
            catalogoVariaveisTraduzido
              .special
              .eventosHolerite;

          return {
            tag,
            titulo:
              especial.title,
            descricao:
              especial.description,
            ondeUsar:
              especial.useIn,
            palavras: [
              tag,
              tag.toLowerCase(),
              especial.title,
              especial.description,
              especial.category,
              "eventosHolerite",
            ],
            categoria:
              especial.category,
          };
        }

        const titulo =
          tituloVariavelLocalizado(
            tag,
            tituloOriginal
          );

        const categoria =
          categoriaVariavelLocalizada(
            info?.categoria
          );

        const descricao =
          locale === "pt-BR"
            ? (
                info?.descricao ||
                t(
                  "variableCatalog.genericDescription",
                  {
                    title:
                      titulo,
                  }
                )
              )
            : t(
                "variableCatalog.genericDescription",
                {
                  title:
                    titulo,
                }
              );

        const ondeUsar =
          locale === "pt-BR"
            ? (
                info?.ondeUsar ||
                t(
                  "variableCatalog.genericUseIn",
                  {
                    category:
                      categoria,
                  }
                )
              )
            : t(
                "variableCatalog.genericUseIn",
                {
                  category:
                    categoria,
                }
              );

        const palavrasTecnicas =
          agruparTokensVariavel(
            tokensTecnicosDaTag(
              tag
            )
          ).map(
            traduzirTokenVariavel
          );

        return {
          tag,
          titulo,
          descricao,
          ondeUsar,

          palavras: [
            tag,
            tag.toLowerCase(),

            ...(
              info?.palavras ||
              []
            ),

            titulo,
            descricao,
            categoria,

            ...palavrasTecnicas,
          ],

          categoria,
        };
      }
    );

  const prioridadeTags: Record<string, number> = {
    "{{nomeAluno}}": 1000,
    "{{numeroMatricula}}": 990,
    "{{matriculaAluno}}": 980,
    "{{cpfAluno}}": 970,
    "{{curso}}": 960,
    "{{statusMatricula}}": 950,
    "{{dataMatricula}}": 940,
    "{{codigoValidacao}}": 930,
    "{{urlValidacao}}": 920,
  };

  const contextoGeral = tipo === "OUTRO" && !["MATRICULA", "ACADEMICO", "ALUNO", "RESPONSAVEIS"].includes(contexto);
  const prioridadeInstitucional: Record<string, number> = { "{{nomeInstituicao}}": 2000, "{{tituloDocumento}}": 1990, "{{dataEmissao}}": 1980, "{{destinatarioDocumento}}": 1970, "{{assuntoDocumento}}": 1960, "{{descricaoDocumento}}": 1950, "{{finalidadeDocumento}}": 1940, "{{observacoesDocumento}}": 1930 };
  const prioridadeContextual = (tag: string) => contextoGeral ? (prioridadeInstitucional[tag] || 0) : (prioridadeTags[tag] || 0);
  const variaveisInteligentes = [...variaveisInteligentesBase].sort((a, b) => prioridadeContextual(b.tag) - prioridadeContextual(a.tag));

  function limparHtmlParaPrevia(conteudo: string) {
    return String(conteudo || "")
      .replace(/\r\n/g, "\n")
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
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function gerarPreviaAmigavelTemplate(conteudo: string) {
    let texto = limparHtmlParaPrevia(conteudo);

    for (const variavel of variaveisInteligentes) {
      texto = texto.replaceAll(variavel.tag, `[${variavel.titulo}]`)
        .replaceAll(tagPublicaDocumento(variavel.tag), `[${variavel.titulo}]`);
    }

    return texto.slice(0, 1200);
  }


  const avisoFontesPrevia = fontesSubstituidas && (
    <div className="shrink-0 border border-amber-500 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">
      <p role="status">{mensagemFontesSubstituidas(locale, fontesSubstituidas)}</p>
      <button type="button" className="mt-2 min-h-8 font-semibold underline" onClick={() => void visualizarNoNavegador()}>
        {rotulosNavegador(locale)[0]}
      </button>
    </div>
  );

  return (
    <div className={`phanyx-doc-templates-page space-y-6 text-slate-900 dark:text-slate-100 ${previaAutomatica ? "xl:pr-[35vw]" : ""}`}>
      {previaAutomatica && (
        <aside className="pdoc-card flex min-w-0 flex-col gap-2 rounded-xl border p-3 xl:fixed xl:bottom-4 xl:right-3 xl:top-24 xl:z-40 xl:w-[33vw]" aria-label={textosPrevia[0]}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{textosPrevia[0]}</h2>
            <button type="button" className="rounded-lg border px-2 py-1 text-sm" disabled={visualizandoPdf} onClick={() => { setPreviaAutomatica(false); setUrlPreviaPdf(""); setErroPreviaPdf(""); }}>{textosPrevia[2]}</button>
          </div>
          <p className="pdoc-muted text-xs">{textosPrevia[3]}</p>
          <p role="status" className="text-xs">{visualizandoPdf ? t("messages.generatingPreview") : erroPreviaPdf || (ultimaPrevia.current !== chavePreviaAutomatica ? textosPrevia[5] : "")}</p>
          {erroPreviaPdf && <button type="button" className="rounded-lg border px-2 py-1 text-sm" onClick={() => { ultimaPrevia.current = ""; setErroPreviaPdf(""); }}>{textosPrevia[6]}</button>}
          {urlPreviaPdf && <>
            {avisoLogoPrevia && <p role="alert" className="rounded border border-amber-500 bg-amber-50 p-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{avisoLogoTexto}</p>}
            {avisoFontesPrevia}
            <a href={urlPreviaPdf} target="_blank" rel="noopener noreferrer" className="text-sm underline">{textosPrevia[4]}</a>
            <iframe src={urlPreviaPdf} title={textosPrevia[0]} className="h-[55vh] min-h-0 w-full rounded border bg-white xl:h-auto xl:flex-1" />
          </>}
        </aside>
      )}
      <style jsx global>{`
      /* The PDF dialog is portaled outside the editor; use explicit theme contrast. */
      .phanyx-pdf-dialog { position: fixed; inset: 0; margin: auto; width: calc(100vw - 16px); height: calc(100dvh - 16px); max-width: 72rem; max-height: calc(100dvh - 16px); padding: 0; overflow: hidden; border: 1px solid #cbd5e1; border-radius: 16px; background: #ffffff !important; color: #0f172a !important; box-shadow: 0 20px 65px #0005; }
      .phanyx-pdf-dialog:not([open]) { display: none !important; }
      .phanyx-pdf-dialog[open] { display: flex; flex-direction: column; }
      .phanyx-pdf-dialog[data-compacto="true"] { max-width: 28rem; height: auto; }
      .phanyx-pdf-dialog::backdrop { background: rgba(0,0,0,.60); }
      .phanyx-pdf-dialog .phanyx-pdf-modal-header { display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; gap: 12px; padding: 12px 16px; border-bottom: 1px solid #cbd5e1; background: #ffffff !important; color: #0f172a !important; }
      .phanyx-pdf-dialog .phanyx-pdf-modal-title { margin: 0; font-size: 1rem; font-weight: 700; color: #0f172a !important; -webkit-text-fill-color: #0f172a !important; opacity: 1 !important; }
      .phanyx-pdf-dialog .phanyx-pdf-modal-close { display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 44px; height: 44px; border: 1px solid #cbd5e1; border-radius: 10px; background: #f1f5f9 !important; color: #0f172a !important; -webkit-text-fill-color: #0f172a !important; cursor: pointer; opacity: 1 !important; }
      .phanyx-pdf-dialog .phanyx-pdf-modal-close svg { color: inherit !important; stroke: currentColor !important; }
      .phanyx-pdf-dialog .phanyx-pdf-modal-close:hover { background: #e2e8f0 !important; }
      .phanyx-pdf-dialog .phanyx-pdf-modal-close:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
      html.dark:not([data-theme="system"]) .phanyx-pdf-dialog, html[data-theme="system"] .phanyx-pdf-dialog { background: #0f172a !important; color: #f8fafc !important; border-color: #475569; }
      html.dark:not([data-theme="system"]) .phanyx-pdf-dialog .phanyx-pdf-modal-header, html[data-theme="system"] .phanyx-pdf-dialog .phanyx-pdf-modal-header { background: #0f172a !important; color: #f8fafc !important; border-color: #475569; }
      html.dark:not([data-theme="system"]) .phanyx-pdf-dialog .phanyx-pdf-modal-title, html[data-theme="system"] .phanyx-pdf-dialog .phanyx-pdf-modal-title { color: #f8fafc !important; -webkit-text-fill-color: #f8fafc !important; }
      html.dark:not([data-theme="system"]) .phanyx-pdf-dialog .phanyx-pdf-modal-close, html[data-theme="system"] .phanyx-pdf-dialog .phanyx-pdf-modal-close { background: #334155 !important; color: #f8fafc !important; -webkit-text-fill-color: #f8fafc !important; border-color: #64748b; }
      @media(min-width:640px) { .phanyx-pdf-dialog { width: calc(100vw - 48px); height: calc(100dvh - 48px); max-height: calc(100dvh - 48px); } }
      .phanyx-doc-templates-page .pdoc-card {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
        color: #0f172a !important;
      }

      .phanyx-doc-templates-page .pdoc-soft {
        background: #f8fafc !important;
        border-color: #cbd5e1 !important;
        color: #0f172a !important;
      }

      .phanyx-doc-templates-page .pdoc-label {
        color: #0f172a !important;
        opacity: 1 !important;
      }

      .phanyx-doc-templates-page .pdoc-muted {
        color: #475569 !important;
        opacity: 1 !important;
      }

      .phanyx-doc-templates-page .pdoc-input {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
        color: #0f172a !important;
        opacity: 1 !important;
      }

      .phanyx-doc-templates-page .pdoc-input::placeholder {
        color: #64748b !important;
        opacity: 1 !important;
      }

      .phanyx-doc-templates-page .pdoc-badge-green {
        background: #dcfce7 !important;
        color: #166534 !important;
      }

      .phanyx-doc-templates-page .pdoc-badge-red {
        background: #fee2e2 !important;
        color: #991b1b !important;
      }

      .phanyx-doc-templates-page .pdoc-badge-blue {
        background: #dbeafe !important;
        color: #1e40af !important;
      }

      .phanyx-doc-templates-page .pdoc-badge-slate {
        background: #e2e8f0 !important;
        color: #334155 !important;
      }


      /*
       * A folha A4 simula o documento impresso.
       * O texto da folha nunca deve herdar
       * as cores claras dos temas Escuro/Sistema.
       */
      #editor-template-phanyx .phanyx-document-paper,
      #editor-template-phanyx .phanyx-document-paper .ProseMirror {
        color: #0f172a !important;
        -webkit-text-fill-color: currentColor !important;
      }

      #editor-template-phanyx .phanyx-document-paper .ProseMirror * {
        -webkit-text-fill-color: currentColor !important;
      }

      #editor-template-phanyx .phanyx-a4-guia-cabecalho,
      #editor-template-phanyx .phanyx-a4-guia-cabecalho * {
        color: #334155 !important;
        -webkit-text-fill-color: #334155 !important;
      }

      #editor-template-phanyx .phanyx-a4-guia-rodape,
      #editor-template-phanyx .phanyx-a4-guia-rodape * {
        color: #475569 !important;
        -webkit-text-fill-color: #475569 !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-card {
        background: #0f172a !important;
        border-color: #2563eb !important;
        color: #f8fafc !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-soft {
        background: #172554 !important;
        border-color: #2563eb !important;
        color: #f8fafc !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-label {
        color: #f8fafc !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-muted {
        color: #cbd5e1 !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-input {
        background: #172554 !important;
        border-color: #2563eb !important;
        color: #f8fafc !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-input::placeholder {
        color: #bfdbfe !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-card {
        background: #262626 !important;
        border-color: #525252 !important;
        color: #f8fafc !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-soft {
        background: #303030 !important;
        border-color: #525252 !important;
        color: #f8fafc !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-label {
        color: #f8fafc !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-muted {
        color: #d4d4d4 !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-input {
        background: #303030 !important;
        border-color: #525252 !important;
        color: #f8fafc !important;
      }

      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-input::placeholder {
        color: #d4d4d4 !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-badge-green,
      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-badge-green {
        background: #064e3b !important;
        color: #bbf7d0 !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-badge-red,
      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-badge-red {
        background: #7f1d1d !important;
        color: #fecaca !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-badge-blue,
      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-badge-blue {
        background: #1e3a8a !important;
        color: #bfdbfe !important;
      }

      html.dark:not([data-theme="system"]) .phanyx-doc-templates-page .pdoc-badge-slate,
      html[data-theme="system"] .phanyx-doc-templates-page .pdoc-badge-slate {
        background: #334155 !important;
        color: #e2e8f0 !important;
      }
    `}</style>



      {pdfFlutuante && !erroPreviaPdf && (!urlPreviaPdf || previaAutomatica) && typeof document !== "undefined" && createPortal(
        <button
          type="button"
          onClick={() => void visualizarPdfTemplate()}
          disabled={visualizandoPdf}
          aria-busy={visualizandoPdf}
          className={`fixed bottom-[104px] right-4 z-[45] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-xl ring-2 ring-white/70 hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-80 sm:right-6 ${previaAutomatica ? "xl:right-[35vw]" : ""}`}
        >
          {visualizandoPdf ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>}
          {visualizandoPdf ? t("variables.generatingPdf") : t("variables.viewPdf")}
        </button>, document.body
      )}
      {pdfFlutuante && !erroPreviaPdf && (!urlPreviaPdf || previaAutomatica) && typeof document !== "undefined" && createPortal(
        <button type="button" onClick={() => void visualizarNoNavegador()} disabled={visualizandoPdf} className={`fixed bottom-[156px] right-4 z-[45] rounded-full bg-white border border-blue-700 px-4 py-3 text-sm font-semibold text-blue-800 shadow-xl sm:right-6 ${previaAutomatica ? "xl:right-[35vw]" : ""}`}>{rotulosNavegador(locale)[0]}</button>, document.body
      )}
      {erroPreviaPdf && !previaAutomatica && (
        <ModalPreviaPdf titulo={t("variables.viewPdf")} fecharLabel={fecharPdfLabel} onFechar={() => setErroPreviaPdf("")} compacto>
          <div className="p-5">
            <p className="text-sm text-red-600 dark:text-red-300" role="alert">{erroPreviaPdf}</p>
            <button type="button" onClick={() => setErroPreviaPdf("")} className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white">{t("errorModal.understood")}</button>
          </div>
        </ModalPreviaPdf>
      )}
      {urlPreviaPdf && !previaAutomatica && !erroPreviaPdf && (
        <ModalPreviaPdf titulo={t("variables.viewPdf")} fecharLabel={fecharPdfLabel} onFechar={() => setUrlPreviaPdf("")}>
          {avisoLogoPrevia && <p role="alert" className="shrink-0 border-b border-amber-500 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{avisoLogoTexto}</p>}
          {avisoFontesPrevia}
          <iframe src={urlPreviaPdf} title={t("variables.viewPdf")} className="min-h-0 w-full flex-1 border-0 bg-slate-100" />
        </ModalPreviaPdf>
      )}
      {erro && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-3xl border border-red-100 bg-white p-6 shadow-2xl dark:border-red-900 dark:bg-slate-900">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {t("errorModal.title")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {erro}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setErro("")}
                className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-600 hover:bg-slate-200"
              >
                ×
              </button>
            </div>

            <div className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">
              {t("errorModal.requiredHelp")}
            </div>

            <button
              type="button"
              onClick={() => setErro("")}
              className="mt-5 w-full rounded-2xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-700"
            >
              {t("errorModal.understood")}
            </button>
          </div>
        </div>
      )}
      <div>
        <h1 className="text-2xl font-bold">📄 {t("page.title")}</h1>
        <p className="pdoc-muted mt-1">
          {t("page.description")}
        </p>
      </div>

      {mensagem ? (
        <div className="pdoc-card rounded-2xl border p-4 text-sm shadow-sm">
          {mensagem}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6">
        <div>
          <div className="pdoc-card rounded-2xl border p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">
                  {editingId ? t("form.editTitle") : t("form.newTitle")}
                </h2>
                <p className="pdoc-muted mt-1 text-sm">
                  {t("form.description")}
                </p>
              </div>

              {editingId ? (
                <button
                  onClick={limparFormulario}
                  className="rounded-xl border px-3 py-2 text-sm hover:border-blue-400"
                >
                  {t("form.newAction")}
                </button>
              ) : null}
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="pdoc-label flex items-center gap-2 text-sm font-medium">
                  {t("form.fields.name.label")}
                  <span className="group relative inline-flex h-5 w-5 cursor-help items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                    a
                    <span className="pointer-events-none absolute left-6 top-0 z-50 hidden w-72 rounded-xl border bg-white p-3 text-xs font-normal leading-relaxed text-slate-700 shadow-lg group-hover:block">
                      {t("form.fields.name.help")}
                      <br />
                      <br />
                      {t("form.fields.name.examples")}
                    </span>
                  </span>
                </label>
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="pdoc-input mt-1 w-full rounded-xl border px-3 py-2"
                  placeholder={t("form.fields.name.placeholder")}
                />
              </div>

              <div>
                <label className="pdoc-label text-sm font-medium">
                  {t("form.fields.description.label")}
                </label>
                <input
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="pdoc-input mt-1 w-full rounded-xl border px-3 py-2"
                  placeholder={t("form.fields.description.placeholder")}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="pdoc-label text-sm font-medium">
                    {t("form.fields.type")}
                  </label>
                  <select
                    value={tipo}
                    onChange={(e) =>
                      trocarTipoDocumento(e.target.value as TipoDocumentoTemplate)
                    }
                    className="pdoc-input mt-1 w-full rounded-xl border px-3 py-2"
                  >
                    {TIPOS_DOCUMENTO.map((item) => (
                      <option key={item} value={item}>
                        {labelTipo(item)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="pdoc-label text-sm font-medium">
                    {t("form.fields.context.label")}
                  </label>
                  <select
                     value={criandoContexto ? "__CRIAR_CONTEXTO__" : contexto}
                     disabled={salvandoContexto}
                     onChange={(e) => {
                       if (e.target.value === "__CRIAR_CONTEXTO__") { setCriandoContexto(true); setErroContexto(""); }
                       else { fecharCriacaoContexto(); setContexto(e.target.value); }
                     }}
                     className="pdoc-input mt-1 w-full rounded-xl border px-3 py-2"
                   >
                     <option value="" disabled>{labelsContexto[0]}</option>
                     {contexto && !contextosDisponiveis.includes(contexto) && (
                       <option value={contexto}>{labelsContexto[9]}: {rotuloContexto(contexto)}</option>
                     )}
                     {contextosDisponiveis.map(c => (
                       <option key={c} value={c}>{rotuloContexto(c)}</option>
                     ))}
                     {tipo === "OUTRO" && <option value="__CRIAR_CONTEXTO__">{textoContexto[0]}</option>}
                   </select>
                   {tipo === "OUTRO" && falhaListaContextos && <div className="mt-2 text-xs" role="status">{textoContexto[5]} <button type="button" className="underline" onClick={() => void carregarContextosPersonalizados()}>{textoContexto[8]}</button></div>}
                   {tipo === "OUTRO" && criandoContexto && <div className="pdoc-soft mt-2 space-y-2 rounded-xl border p-3">
                     <label className="pdoc-label block text-sm" htmlFor="novo-contexto-documento">{textoContexto[1]}</label>
                     <input id="novo-contexto-documento" className="pdoc-input w-full rounded-xl border px-3 py-2" maxLength={100} value={nomeNovoContexto} disabled={salvandoContexto} onChange={e => { setNomeNovoContexto(e.target.value); setErroContexto(""); }} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); void cadastrarContexto(); } }} />
                     <div className="flex flex-wrap gap-2">
                       <button type="button" disabled={salvandoContexto || !normalizarNomeContexto(nomeNovoContexto)} onClick={() => void cadastrarContexto()} className="rounded-lg bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50">{textoContexto[2]}</button>
                       <button type="button" disabled={salvandoContexto} onClick={fecharCriacaoContexto} className="pdoc-input rounded-lg border px-3 py-2 text-sm">{textoContexto[3]}</button>
                     </div>
                     {erroContexto && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{erroContexto}</p>}
                   </div>}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <label className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={ativo}
                    onChange={(e) => setAtivo(e.target.checked)}
                  />
                  {t("form.fields.active")}
                </label>

                <label className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={exigeAssinatura}
                    onChange={(e) => setExigeAssinatura(e.target.checked)}
                  />
                  {t("form.fields.requiresSignature")}
                </label>
              </div>

              <div>
                <label className="pdoc-label text-sm font-bold">
                  {t("print.label")}
                </label>

                <select
                  value={formatoImpressao}
                  onChange={(e) =>
                    setFormatoImpressao(
                      e.target.value === "DUAS_VIAS_A4"
                        ? "DUAS_VIAS_A4"
                        : "A4_INTEIRA"
                    )
                  }
                  className="pdoc-input mt-1 w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none focus:border-blue-500"
                >
                  <option value="A4_INTEIRA">{t("print.a4")}</option>
                  <option value="DUAS_VIAS_A4">{t("print.twoCopies")}</option>
                </select>

                <p className="pdoc-muted mt-1 text-xs font-medium">
                  {t("print.help")}
                </p>
              </div>

              <div className="pdoc-card rounded-xl border p-3 text-sm" role="status" aria-live="polite">
                <p>{rascunho.mensagem}</p>
                {rascunho.status === "recover" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="rounded-lg bg-blue-600 px-3 py-2 text-white" onClick={recuperarRascunhoTemplate}>{rascunho.texto.recuperar}</button>
                    <button type="button" className="rounded-lg border px-3 py-2" onClick={() => void rascunho.descartar()}>{rascunho.texto.descartar}</button>
                  </div>
                )}
                {(rascunho.status === "error" || rascunho.status === "conflict" || rascunho.status === "session") && (
                  <button type="button" className="mt-2 rounded-lg border px-3 py-2" onClick={() => void rascunho.tentarNovamente()}>{rascunho.texto.tentar}</button>
                )}
              </div>
              <div className="pdoc-soft phanyx-doc-variables-panel rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="pdoc-label font-medium">
                      {t("variables.title")}
                    </h3>
                    <p className="pdoc-muted mt-1 text-xs">
                      {t("variables.description")}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={aplicarModeloInicial}
                    className="pdoc-card rounded-xl border px-3 py-2 text-sm hover:border-blue-400"
                  >
                    {t("variables.loadBase")}
                  </button>
                  <button type="button" aria-pressed={previaAutomatica} disabled={visualizandoPdf} className="pdoc-card rounded-xl border px-3 py-2 text-sm" onClick={() => {
                    ultimaPrevia.current = "";
                    setErroPreviaPdf("");
                    setUrlPreviaPdf("");
                    setPreviaAutomatica(v => !v);
                  }}>{previaAutomatica ? textosPrevia[2] : textosPrevia[1]}</button>
                  <button
                    type="button"
                    ref={botaoPdfOriginalRef}
                    onClick={() => void visualizarPdfTemplate()}
                    disabled={visualizandoPdf}
                    className="pdoc-card rounded-xl border px-3 py-2 text-sm hover:border-blue-400"
                  >
                    {visualizandoPdf
                      ? t("variables.generatingPdf")
                      : t("variables.viewPdf")}
                  </button>
                </div>

                {podePreviaIndividual && <label className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                  <span>{rotulosSecaoPrevia[0]}</span>
                  <select className="pdoc-input rounded-lg border px-2 py-2" value={previaIndividual ? "individual" : "completo"} disabled={visualizandoPdf} onChange={event => { setPreviaIndividual(event.target.value === "individual"); setUrlPreviaPdf(""); setErroPreviaPdf(""); ultimaPrevia.current = ""; }}>
                    <option value="completo">{rotulosSecaoPrevia[1]}</option>
                    <option value="individual">{rotulosSecaoPrevia[2]} — {secaoEditada === 0 ? rotulosSecaoPrevia[3] : rotulosSecaoPrevia[4] + " " + secaoEditada}</option>
                  </select>
                </label>}
                <button type="button" onClick={() => void visualizarNoNavegador()} disabled={visualizandoPdf} className="pdoc-card mt-3 rounded-xl border px-3 py-2 text-sm hover:border-blue-400">{rotulosNavegador(locale)[0]}</button>
                <button
                  type="button"
                  onClick={() => setMostrarTodasVariaveis((v) => !v)}
                  className="pdoc-card mt-3 rounded-xl border px-3 py-2 text-sm font-medium hover:border-blue-400"
                >
                  {mostrarTodasVariaveis
                    ? t("variables.hideAll")
                    : t("variables.showAll")}
                </button>

                <div className="mt-4">
                  <input
                    value={buscaVariavel}
                    onChange={(e) => setBuscaVariavel(e.target.value)}
                    className="pdoc-input w-full rounded-xl border px-3 py-2 text-sm outline-none focus:border-blue-500"
                    placeholder={t("variables.searchPlaceholder")}
                  />

                  <div className="phanyx-template-vars-grid mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {variaveisInteligentes
                      .map((v) => {
                        const termo = normalizarTextoBusca(buscaVariavel);

                        if (!mostrarTodasVariaveis && !termo) {
                          return { variavel: v, score: 0 };
                        }

                        if (mostrarTodasVariaveis && !termo) {
                          return { variavel: v, score: 1 };
                        }

                        const titulo = normalizarTextoBusca(v.titulo);
                        const tagLegada =
                          normalizarTextoBusca(
                            v.tag
                          );

                        const tagInternacional =
                          normalizarTextoBusca(
                            tagPublicaDocumento(
                              v.tag
                            )
                          );

                        const tag =
                          `${tagLegada} ${tagInternacional}`;
                        const descricao = normalizarTextoBusca(v.descricao);
                        const palavras = normalizarTextoBusca((v.palavras || []).join(" "));

                        let score = 0;

                        if (titulo === termo) score += 1000;
                        if (titulo.startsWith(termo)) score += 800;
                        if (tag.includes(termo.replaceAll(" ", ""))) score += 700;
                        if (titulo.includes(termo)) score += 600;
                        if (palavras.includes(termo)) score += 400;
                        if (descricao.includes(termo)) score += 100;

                        const partes = termo.split(" ").filter(Boolean);
                        const todasPartesBatendo = partes.every(
                          (p) =>
                            titulo.includes(p) ||
                            tag.includes(p) ||
                            palavras.includes(p)
                        );

                        if (todasPartesBatendo) score += 300;

                        return { variavel: v, score };
                      })
                      .filter((item) => item.score > 0)
                      .sort((a, b) => b.score - a.score)
                      .map(({ variavel }) => (

                        <div key={variavel.tag} className="pdoc-card phanyx-doc-variable-card relative min-w-0 rounded-2xl border text-xs transition">
                          <button
                            type="button"
                            onClick={() => tipo === "HISTORICO" ? copiarVariavel(variavel.tag) : inserirVariavelNoEditor(variavel.tag)}
                            className="block h-full w-full min-w-0 rounded-2xl p-3 text-left"
                          >
                            <span className="phanyx-doc-variable-category mb-2 mr-24 inline-block rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
                              {variavel.categoria}
                            </span>
                            <span className="block break-all font-mono font-bold text-blue-700 dark:text-blue-300">
                              {tagPublicaDocumento(variavel.tag)}
                            </span>
                            <span className="mt-1 block font-semibold text-slate-800 dark:text-slate-100">
                              {variavel.titulo}
                            </span>
                            <span className="mt-1 block text-slate-600 dark:text-slate-300">
                              {variavel.descricao}
                            </span>
                            <span className="mt-2 block text-[11px] text-slate-500 dark:text-slate-400">
                              {t("variables.useIn", { location: variavel.ondeUsar })}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => copiarVariavel(variavel.tag)}
                            className="absolute right-3 top-3 rounded-full bg-blue-700 px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-800"
                          >
                            {t("variables.copy")}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <ConfiguradorLinhasDocente
                tipo={tipo}
                contexto={contexto}
                conteudo={conteudo}
                aoInserir={inserirVariavelNoEditor}
                aoAlterar={setConteudo}
              />

              <div>
                <label className="pdoc-label mb-2 block text-sm font-bold">
                  {t("content.title")}
                </label>

                <div
                  id="editor-template-phanyx"
                  className="mt-4"
                >
                  {tipo === "HISTORICO" ? (
                    <HistoricoTemplateEditorPHANYX
                      value={conteudo}
                      onChange={setConteudo}
                      modeloBase={
                        modeloBaseLocalizado("HISTORICO")
                      }
                      onCopyTag={
                        copiarVariavel
                      }
                    />
                  ) : !usaModoGuiado ? (
                    <EditorTemplatePHANYX
                      aoSelecionarSecao={setSecaoEditada}
                      inserirTextoRef={inserirTextoDocumentoRef}
                      key={[
                        editingId ?? "novo",
                        formatoImpressao,
                      ].join("-")}
                      value={conteudo}
                      contratoAcademico={tipo === "CONTRATO"}
                      onChange={setConteudo}
                      formatoImpressao={
                        formatoImpressao
                      }
                      assinaturaDiretorUrl={
                        configInstituicao
                          ?.certificadoAssinaturaUrl
                      }
                      responsavelNome={
                        configInstituicao
                          ?.responsavelNome
                      }
                      responsavelCargo={
                        configInstituicao
                          ?.responsavelCargo
                      }
                      nomeInstituicao={
                        configInstituicao
                          ?.nomeFantasia
                      }
                      cnpjInstituicao={
                        configInstituicao
                          ?.cnpj
                      }
                      camposVisuais={
                        camposVisuais
                      }


                      onMoverBlocoAssinatura={
                        moverBlocoAssinatura
                      }

                      configPreview={
                        configInstituicao
                      }
                    />
                  ) : null}
                </div>
              </div>

              {tipo === "CONTRATO" ? (
                <div className="pdoc-soft rounded-2xl border p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-lg"
                          aria-hidden="true"
                        >
                          🔒
                        </span>

                        <h3 className="pdoc-label font-semibold">
                          {tVisual(
                            "academicContract.title"
                          )}
                        </h3>
                      </div>

                      <p className="pdoc-muted mt-2 max-w-4xl text-sm leading-relaxed">
                        {tVisual(
                          "academicContract.description"
                        )}
                      </p>
                    </div>

                    <span className="pdoc-badge-green inline-flex shrink-0 rounded-full px-3 py-1.5 text-xs font-bold">
                      {tVisual(
                        "academicContract.badge"
                      )}
                    </span>
                  </div>

                  <div className="pdoc-card mt-3 rounded-xl border p-3">
                    <p className="pdoc-muted text-xs leading-relaxed">
                      {tVisual(
                        "academicContract.help"
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="pdoc-soft rounded-2xl border p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="pdoc-label font-semibold">
                        {tVisual(
                          "visualFields.title"
                        )}
                      </h3>

                      <p className="pdoc-muted text-xs">
                        {tVisual(
                          "visualFields.description"
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={adicionarAssinaturaDiretor}
                      className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      {tVisual(
                        "visualFields.addDirectorSignature"
                      )}
                    </button>
                  </div>

                  <div className="pdoc-card rounded-2xl border p-5">
                    <div className="pdoc-soft mx-auto w-full max-w-[522px] rounded-2xl border p-5">
                      <div className="pdoc-label mb-3 text-sm font-semibold">
                        {tVisual(
                          "visualFields.signatureAreaTitle"
                        )}
                      </div>

                      <div className="relative h-[150px] rounded-xl bg-white ring-1 ring-inset ring-slate-300">
                        <div className="absolute left-10 right-10 top-[92px] border-t border-slate-700" />

                        <div className="absolute left-10 top-[100px] text-xs text-slate-600">
                          {tVisual(
                            "visualFields.directorNamePlaceholder"
                          )}
                        </div>

                        {camposVisuais.map((campo) => (
                          <div
                            key={campo.id}
                            onMouseDown={(e) => {
                              e.preventDefault();

                              const elemento = e.currentTarget;
                              const area = elemento.parentElement;
                              if (!area) return;

                              const areaRect = area.getBoundingClientRect();
                              const elementoRect = elemento.getBoundingClientRect();

                              const offsetX = e.clientX - elementoRect.left;
                              const offsetY = e.clientY - elementoRect.top;

                              function aoMover(ev: MouseEvent) {
                                const novoX =
                                  ev.clientX -
                                  areaRect.left -
                                  offsetX;

                                const novoY =
                                  ev.clientY -
                                  areaRect.top -
                                  offsetY;

                                moverCampoVisual(
                                  campo.id,
                                  novoX,
                                  novoY
                                );
                              }

                              function aoSoltar() {
                                window.removeEventListener(
                                  "mousemove",
                                  aoMover
                                );

                                window.removeEventListener(
                                  "mouseup",
                                  aoSoltar
                                );
                              }

                              window.addEventListener(
                                "mousemove",
                                aoMover
                              );

                              window.addEventListener(
                                "mouseup",
                                aoSoltar
                              );
                            }}
                            className="absolute cursor-move select-none rounded border-2 border-blue-500 bg-blue-50/20"
                            style={{
                              left: campo.x,
                              top: campo.y,
                              width: campo.largura,
                              height: campo.altura,
                            }}
                          >
                            {configInstituicao?.certificadoAssinaturaUrl ? (
                              <img
                                src={
                                  configInstituicao.certificadoAssinaturaUrl
                                }
                                alt={tVisual(
                                  "visualFields.directorSignatureAlt"
                                )}
                                className="pointer-events-none h-full w-full object-contain contrast-200 brightness-75 saturate-0"
                                draggable={false}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-blue-400 bg-blue-50 text-center text-[9px] font-semibold text-blue-700">
                                {tVisual(
                                  "visualFields.signaturePlaceholder"
                                )}
                              </div>
                            )}

                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();

                                const inicioX = e.clientX;
                                const inicioY = e.clientY;
                                const larguraInicial = campo.largura;
                                const alturaInicial = campo.altura;

                                function aoMover(ev: MouseEvent) {
                                  const novaLargura = Math.min(
                                    Math.max(
                                      60,
                                      larguraInicial +
                                        (ev.clientX - inicioX)
                                    ),
                                    Math.max(
                                      1,
                                      480 - campo.x
                                    )
                                  );

                                  const novaAltura = Math.min(
                                    Math.max(
                                      20,
                                      alturaInicial +
                                        (ev.clientY - inicioY)
                                    ),
                                    Math.max(
                                      1,
                                      150 - campo.y
                                    )
                                  );

                                  setCamposVisuais((atuais) =>
                                    atuais.map((item) =>
                                      item.id === campo.id
                                        ? {
                                            ...item,
                                            largura: novaLargura,
                                            altura: novaAltura,
                                          }
                                        : item
                                    )
                                  );
                                }

                                function aoSoltar() {
                                  window.removeEventListener(
                                    "mousemove",
                                    aoMover
                                  );

                                  window.removeEventListener(
                                    "mouseup",
                                    aoSoltar
                                  );
                                }

                                window.addEventListener(
                                  "mousemove",
                                  aoMover
                                );

                                window.addEventListener(
                                  "mouseup",
                                  aoSoltar
                                );
                              }}
                              className="absolute -bottom-2 -right-2 h-5 w-5 cursor-se-resize rounded-full border-2 border-blue-700 bg-white shadow"
                              title={tVisual(
                                "visualFields.resizeSignature"
                              )}
                            />
                          </div>
                        ))}
                      </div>

                      <p className="pdoc-muted mt-3 text-xs">
                        {tVisual(
                          "visualFields.positionHelp"
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={salvarTemplate}
                  disabled={saving}
                  className={[
                    "rounded-xl px-4 py-2 font-semibold text-white",
                    saving
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700",
                  ].join(" ")}
                >
                  {saving
                    ? t("actions.saving")
                    : editingId
                      ? t("actions.saveChanges")
                      : t("actions.create")}
                </button>

                <button
                  onClick={limparFormulario}
                  type="button"
                  className="rounded-xl border px-4 py-2 hover:border-blue-400"
                >
                  {t("actions.clear")}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div ref={listaDocumentosRef} className="pdoc-card phanyx-doc-template-list rounded-2xl border shadow-sm overflow-hidden">
            <div className="border-b px-5 py-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <h2 className="text-lg font-semibold">{t("list.title")}</h2>
                  <p className="pdoc-muted mt-1 text-sm">
                    {t("list.description")}
                  </p>
                </div>

                <div className="flex flex-col gap-3 md:flex-row">
                  <input
                    value={filtroBusca}
                    onChange={(e) => setFiltroBusca(e.target.value)}
                    className="pdoc-input rounded-xl border px-3 py-2"
                    placeholder={t("list.searchPlaceholder")}
                  />

                  <select
                    value={filtroTipo}
                    onChange={(e) => setFiltroTipo(e.target.value)}
                    className="pdoc-input rounded-xl border px-3 py-2"
                  >
                    <option value="">{t("list.allTypes")}</option>
                    {TIPOS_DOCUMENTO.map((item) => (
                      <option key={item} value={item}>
                        {labelTipo(item)}
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={carregarTemplates}
                    className="rounded-xl border px-3 py-2 hover:border-blue-400"
                  >
                    {t("actions.reload")}
                  </button>

                </div>
              </div>
            </div>

            {loading ? (
              <div className="pdoc-muted p-6">{t("list.loading")}</div>
            ) : templatesFiltrados.length === 0 ? (
              <div className="pdoc-muted p-6">
                {t("list.empty")}
              </div>
            ) : (
              <div className="divide-y">
                {templatesFiltrados.map((template) => (
                  <div key={template.id} className="p-5">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="min-w-0 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                            {template.nome}
                          </h3>

                          <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200">
                            {labelTipo(template.tipo)}
                          </span>

                          <span
                            className={[
                              "rounded-full px-3 py-1 text-xs",
                              template.ativo
                                ? "pdoc-badge-green"
                                : "pdoc-badge-red"
                            ].join(" ")}
                          >
                            {template.ativo ? t("list.active") : t("list.inactive")}
                          </span>

                          <span
                            className={[
                              "rounded-full px-3 py-1 text-xs",
                              template.exigeAssinatura
                                ? "pdoc-badge-blue"
                                : "pdoc-badge-slate"
                            ].join(" ")}
                          >
                            {template.exigeAssinatura
                              ? t("list.withSignature")
                              : t("list.withoutSignature")}
                          </span>
                        </div>

                        {template.descricao ? (
                          <p className="text-sm text-gray-600 dark:text-slate-300">
                            {template.descricao}
                          </p>
                        ) : null}

                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 text-sm">
                          <div>
                            <p className="text-gray-500 dark:text-slate-400">{t("list.context")}</p>
                            <p className="font-medium text-gray-800 dark:text-slate-200">
                              {template.contexto ? rotuloContexto(template.contexto) : "-"}
                            </p>
                          </div>

                          <div>
                            <p className="text-gray-500 dark:text-slate-400">{t("list.updatedAt")}</p>
                            <p className="font-medium text-gray-800 dark:text-slate-200">
                              {formatarData(template.atualizadoEm, locale)}
                            </p>
                          </div>
                        </div>

                        <div className="phanyx-doc-preview-card rounded-2xl p-4">
                          <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                            {t("list.preview")}
                          </p>
                          <div className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-xs leading-6 text-slate-700 dark:text-slate-300">
                            {gerarPreviaAmigavelTemplate(template.conteudo)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 xl:w-[260px] xl:justify-end">
                        <button
                          onClick={() => preencherFormulario(template)}
                          className="rounded-xl border px-3 py-2 text-sm hover:border-blue-400 hover:text-blue-700"
                        >
                          {t("actions.edit")}
                        </button>

                        <button
                          onClick={() => alternarAtivo(template)}
                          className="rounded-xl border px-3 py-2 text-sm hover:border-amber-400 hover:text-amber-700"
                        >
                          {template.ativo ? t("actions.deactivate") : t("actions.activate")}
                        </button>

                        <button
                          onClick={() => setTemplateParaExcluir(template.id)}
                          disabled={deletingId === template.id}
                          className={[
                            "rounded-xl border px-3 py-2 text-sm",
                            deletingId === template.id
                              ? "cursor-not-allowed bg-gray-100 text-gray-400"
                              : "hover:border-red-400 hover:text-red-700",
                          ].join(" ")}
                        >
                          {deletingId === template.id
                            ? t("actions.deleting")
                            : t("actions.delete")}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {templateParaExcluir && (
        <PhanyxConfirmModal
          aberto={true}
          titulo={t("deleteModal.title")}
          mensagem={t("deleteModal.message")}
          textoConfirmar={t("deleteModal.confirm")}
          textoCancelar={t("deleteModal.cancel")}
          onConfirmar={() => {
            excluirTemplate(templateParaExcluir);
            setTemplateParaExcluir(null);
          }}
          onCancelar={() => setTemplateParaExcluir(null)}
        />
      )}
    </div>
  );
}

export default withAuth(AdminDocumentosTemplatesPage, ["admin"]);
