import type { Prisma } from '@prisma/client';
import { preferenciaEfetiva, validarPreferencia } from './preferencia-multimoeda';
export class ErroMoedaContratacao extends Error {
  constructor(public readonly codigo: string, mensagem: string) { super(mensagem); }
}
export function moedaParaContratacaoConvencional(curso: unknown, polo: unknown, instituicao: unknown): string | null {
  const moeda = preferenciaEfetiva(curso, polo, instituicao);
  if (moeda !== null && moeda !== 'BRL') throw new ErroMoedaContratacao('MOEDA_NAO_HOMOLOGADA', `A moeda ${moeda} está configurada, mas ainda não está homologada para matrículas financeiras. Não houve contratação.`);
  return moeda;
}
// Executar dentro da transação de criação. Nunca recebe moeda do navegador.
export async function resolverMoedaMatriculaConvencional(db: Prisma.TransactionClient, instituicaoId: number, cursoId: number, poloId: number | null): Promise<string | null> {
  const curso = await db.curso.findFirst({where:{id:cursoId,instituicaoId},select:{moeda:true}});
  if (!curso) throw new ErroMoedaContratacao('CURSO_INVALIDO','Curso não encontrado na instituição.');
  const polo = poloId === null ? null : await db.polo.findFirst({where:{id:poloId,instituicaoId},select:{moedaPadrao:true}});
  if (poloId !== null && !polo) throw new ErroMoedaContratacao('POLO_INVALIDO','Polo não encontrado na instituição.');
  const config = await db.configuracaoInstituicao.findUnique({where:{instituicaoId},select:{moedaPadrao:true}});
  return moedaParaContratacaoConvencional(curso.moeda,polo?.moedaPadrao,config?.moedaPadrao);
}
export function validarPreferenciaOferta(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('DADOS_INVALIDOS');
  const b = body as Record<string,unknown>;
  if (Object.keys(b).length !== 3 || !Object.prototype.hasOwnProperty.call(b,'moeda') || (b.tipo !== 'polo' && b.tipo !== 'curso') || typeof b.id !== 'number' || !Number.isSafeInteger(b.id) || b.id <= 0) throw Error('DADOS_INVALIDOS');
  return {tipo:b.tipo,id:b.id,moeda:validarPreferencia(b.moeda)};
}
