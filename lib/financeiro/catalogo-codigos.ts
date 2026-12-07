import type { InstituicaoCatalogo } from './catalogo-bancario';
// O campo codigo da sobreposicao representa somente o primeiro codigo.
// Identificadores secundarios permanecem intactos; nunca inferir um tipo de roteamento.
export function combinarCodigosCatalogo(originais: InstituicaoCatalogo['codigos'], codigo: string | null): InstituicaoCatalogo['codigos'] {
  if (!codigo) return originais.slice(1);
  if (originais[0]?.valor === codigo) return originais.map(c => ({...c}));
  return [{tipo:'CODIGO_LOCAL',valor:codigo}, ...originais.slice(1).filter(c => c.valor !== codigo)];
}
