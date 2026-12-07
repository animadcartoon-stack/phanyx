import 'server-only';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { combinarCodigosCatalogo } from './catalogo-codigos';
import { catalogoBancario, type InstituicaoCatalogo } from './catalogo-bancario';
export async function listarCatalogoGlobal(incluirInativos = false, db: Pick<Prisma.TransactionClient, 'bancoCatalogoGlobal'> = prisma) {
  const registros = await db.bancoCatalogoGlobal.findMany();
  const mapa = new Map<string, InstituicaoCatalogo & { ativa: boolean }>(catalogoBancario.map(b => [b.id, {...b, ativa: true}]));
  for (const b of registros) mapa.set(b.id, {id:b.id,pais:b.pais,nome:b.nome,aliases:b.aliases,ativa:b.ativa,codigos:combinarCodigosCatalogo(mapa.get(b.id)?.pais === b.pais ? mapa.get(b.id)?.codigos ?? [] : [], b.codigo)});
  return [...mapa.values()].filter(b=>incluirInativos || b.ativa).sort((a,b)=>a.pais.localeCompare(b.pais)||a.nome.localeCompare(b.nome));
}
