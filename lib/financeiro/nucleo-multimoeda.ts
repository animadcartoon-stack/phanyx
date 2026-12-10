// Núcleo financeiro: valores exatos em unidades mínimas da moeda.
// Não presume BRL para registros históricos cuja moeda não foi verificada.
const intl = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
const codigos = new Set(intl.supportedValuesOf?.("currency") ?? []);
// Falha fechada em runtimes sem catálogo ISO; não aceita códigos arbitrários.
export function normalizarMoeda(valor: unknown): string {
  if (typeof valor !== "string") throw new Error("MOEDA_NAO_DEFINIDA");
  const moeda = valor.trim().toUpperCase();
  if (!codigos.has(moeda)) throw new Error("MOEDA_INVALIDA");
  return moeda;
}
export function casasMonetarias(moeda: string): number {
  return new Intl.NumberFormat("en", {style:"currency", currency:normalizarMoeda(moeda)}).resolvedOptions().maximumFractionDigits ?? 2;
}
export function moedaContratada(curso: unknown, polo: unknown, instituicao: unknown): string {
  for (const valor of [curso, polo, instituicao]) {
    if (valor !== null && valor !== undefined && valor !== "") return normalizarMoeda(valor);
  }
  throw new Error("MOEDA_NAO_DEFINIDA");
}
export function unidadesMinimas(valor: string, moeda: string): bigint {
  const casas = casasMonetarias(moeda);
  if (typeof valor !== "string" || !/^-?\d+(?:\.\d+)?$/.test(valor) || valor.length > 64) throw new Error("VALOR_MONETARIO_INVALIDO");
  const negativo=valor.startsWith("-");
  const [inteiro,decimal=""]=valor.replace(/^-/, "").split(".");
  if (decimal.length>casas) throw new Error("PRECISAO_MONETARIA_INVALIDA");
  const unidades=BigInt(inteiro+decimal.padEnd(casas,"0"));
  return negativo ? -unidades : unidades;
}
export function decimalMonetario(unidades: bigint, moeda: string): string {
  const casas=casasMonetarias(moeda), negativo=unidades<BigInt(0);
  const texto=(negativo ? -unidades : unidades).toString().padStart(casas+1,"0");
  return (negativo?"-":"")+(casas?texto.slice(0,-casas)+"."+texto.slice(-casas):texto);
}
export function conferirMoeda(a: unknown,b: unknown): string {
  const moeda=normalizarMoeda(a);
  if (moeda!==normalizarMoeda(b)) throw new Error("MOEDAS_DIVERGENTES");
  return moeda;
}
export function agruparValores(itens: readonly {moeda: string|null;valor: string}[]) {
  const totais=new Map<string,bigint>();let semMoeda=0;
  for (const item of itens) {
    if (item.moeda===null) {semMoeda++;continue;}
    const moeda=normalizarMoeda(item.moeda);
    totais.set(moeda,(totais.get(moeda)??BigInt(0))+unidadesMinimas(item.valor,moeda));
  }
  return {semMoeda,totais:Array.from(totais.entries()).sort(([a],[b])=>a.localeCompare(b)).map(([moeda,total])=>({moeda,total:decimalMonetario(total,moeda)}))};
}
export function dividirParcelas(valor: string, moeda: string, quantidade: number): string[] {
  if (!Number.isSafeInteger(quantidade)||quantidade<1||quantidade>600) throw new Error("QUANTIDADE_INVALIDA");
  const total=unidadesMinimas(valor,moeda);
  if(total<BigInt(0))throw new Error("VALOR_NEGATIVO");
  const n=BigInt(quantidade),base=total/n,resto=total%n;
  return Array.from({length:quantidade},(_,i)=>decimalMonetario(base+(BigInt(i)<resto?BigInt(1):BigInt(0)),moeda));
}
