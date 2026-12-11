import { getLegacyDocumentTagKey } from "./tags-documentos";

export type FamiliaRegistroRh = "ferias" | "rescisao" | "exame";

const ferias = ["periodoAquisitivoInicio", "periodoAquisitivoFim", "periodoGozoInicio", "periodoGozoFim", "diasFerias", "dataPagamentoFerias", "dataRetornoTrabalho", "valorFerias", "valorTercoConstitucional", "valorLiquidoFerias"];
const rescisao = ["motivoDemissao", "tipoRescisao", "dataDemissao", "dataAvisoPrevio", "saldoSalario", "feriasVencidas", "feriasProporcionais", "decimoTerceiroProporcional", "avisoPrevio", "multaFgts", "valorBrutoRescisao", "descontoInss", "descontoIrrf", "outrosDescontos", "valorLiquidoRescisao", "valorRescisao", "blocoDadosFuncionarioRescisao", "blocoEmpregadorColaborador", "blocoVerbasRescisorias", "blocoValoresRescisao", "blocoAssinaturasRescisao", "blocoRescisaoAssinaturaCompleto"];
const exames = ["tipoAso", "numeroAso", "dataAso", "medicoResponsavel", "crmMedico", "resultadoAso", "observacoesAso"];

export const camposBrasileirosRh = new Set(["valorTercoConstitucional", "multaFgts", "descontoInss", "descontoIrrf", "decimoTerceiroProporcional", "blocoVerbasRescisorias", "blocoValoresRescisao", "blocoRescisaoAssinaturaCompleto"]);
const camposMonetariosRh = new Set(["valorFerias", "valorTercoConstitucional", "valorLiquidoFerias", "salarioBaseFuncionario", "funcionarioSalarioBase", "saldoSalario", "feriasVencidas", "feriasProporcionais", "decimoTerceiroProporcional", "avisoPrevio", "multaFgts", "valorBrutoRescisao", "descontoInss", "descontoIrrf", "outrosDescontos", "valorLiquidoRescisao", "valorRescisao", "blocoVerbasRescisorias", "blocoValoresRescisao", "blocoRescisaoAssinaturaCompleto"]);

export const tipoExamePorModelo: Readonly<Record<string, readonly string[]>> = {
  ASO_ADMISSIONAL: ["ADMISSIONAL", "ASO_ADMISSIONAL"],
  ASO_PERIODICO: ["PERIODICO", "ASO_PERIODICO"],
  ASO_RETORNO: ["RETORNO", "RETORNO_TRABALHO", "RETORNO_AO_TRABALHO", "ASO_RETORNO", "ASO_RETORNO_AO_TRABALHO"],
  ASO_MUDANCA_FUNCAO: ["MUDANCA_FUNCAO", "MUDANCA_DE_FUNCAO", "ASO_MUDANCA_FUNCAO", "ASO_MUDANCA_DE_FUNCAO"],
  ASO_DEMISSIONAL: ["DEMISSIONAL", "ASO_DEMISSIONAL"],
};

export function codigoRegistroRh(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_");
}
export function exameCompativel(tipoModelo: string, tipoExame: string) {
  const aceitos = tipoExamePorModelo[tipoModelo];
  return !aceitos || aceitos.includes(codigoRegistroRh(tipoExame));
}
export function requisitosRegistroRh(tipo: string, tags: Iterable<string>) {
  const chave = tipo.toUpperCase();
  const canonicas = new Set(Array.from(tags, getLegacyDocumentTagKey));
  const inclui = (keys: string[]) => keys.some(k => canonicas.has(k));
  const familias: FamiliaRegistroRh[] = [];
  if (["FERIAS", "AVISO_FERIAS", "RECIBO_FERIAS"].includes(chave) || inclui(ferias)) familias.push("ferias");
  if (["DEMISSAO", "PEDIDO_DEMISSAO", "AVISO_PREVIO", "TRCT"].includes(chave) || inclui(rescisao)) familias.push("rescisao");
  if (chave === "ASO" || Object.hasOwn(tipoExamePorModelo, chave) || inclui(exames)) familias.push("exame");
  // A moeda confirmada se refere somente às verbas destes registros, não à folha calculada.
  const monetario = familias.some(f => f !== "exame") && Array.from(canonicas).some(t => camposMonetariosRh.has(t));
  const camposLocais = familias.some(f => f !== "exame") && Array.from(canonicas).some(t => camposBrasileirosRh.has(t));
  return { familias, monetario, camposLocais };
}
export function paisRhInternacional(pais: unknown, moedaPadrao: unknown) {
  const codigo = typeof pais === "string" ? pais.trim().toUpperCase() : "";
  if (codigo) return codigo !== "BR";
  return typeof moedaPadrao === "string" && !!moedaPadrao.trim() && moedaPadrao.trim().toUpperCase() !== "BRL";
}
export function moedaRhConfirmada(valor: unknown) {
  const code = typeof valor === "string" ? valor.trim().toUpperCase() : "";
  return Intl.supportedValuesOf("currency").includes(code) ? code : null;
}
