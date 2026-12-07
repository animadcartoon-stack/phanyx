import 'server-only';
import { prisma } from '@/lib/prisma';
import { catalogoBancario, type InstituicaoCatalogo } from './catalogo-bancario';
export async function listarCatalogoGlobal(incluirInativos = false) {
  const registros = await prisma.bancoCatalogoGlobal.findMany();
  const mapa = new Map<string, InstituicaoCatalogo & { ativa: boolean }>(catalogoBancario.map(b => [b.id, {...b, ativa: true}]));
  for (const b of registros) mapa.set(b.id, {id:b.id,pais:b.pais,nome:b.nome,aliases:b.aliases,ativa:b.ativa,codigos:b.codigo ? [{tipo:'CODIGO_LOCAL',valor:b.codigo}] : []});
  return [...mapa.values()].filter(b=>incluirInativos || b.ativa).sort((a,b)=>a.pais.localeCompare(b.pais)||a.nome.localeCompare(b.nome));
}
