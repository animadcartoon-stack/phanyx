type RegistroRelatorio = {
  status: string;
  valorFinal?: number | null;
  valorOriginal?: number | null;
  renegociacaoVinculo?: { papel: string; acordo?: { estado: string } | null } | null;
};
// Excluir apenas origens efetivamente substituidas. Cancelamentos antigos conservam a regra legada.
export function origemSubstituida(r: RegistroRelatorio): boolean {
  return r.status === 'CANCELADO' && r.renegociacaoVinculo?.papel === 'ORIGEM' && r.renegociacaoVinculo?.acordo?.estado === 'EFETIVADO';
}
export function valorConsideradoRelatorio(r: RegistroRelatorio): number {
  return origemSubstituida(r) ? 0 : Number(r.valorFinal ?? r.valorOriginal ?? 0);
}
const textos = {
  'pt-BR': ['Origem renegociada — somente histórico', 'Valor histórico', 'Valor considerado'],
  'pt-PT': ['Origem renegociada — apenas histórico', 'Valor histórico', 'Valor considerado'],
  'en-US': ['Renegotiated source — history only', 'Historical amount', 'Included amount'],
  'es-ES': ['Deuda original renegociada — solo historial', 'Importe histórico', 'Importe incluido'],
  'fr-FR': ['Dette initiale renégociée — historique uniquement', 'Montant historique', 'Montant pris en compte'],
} as const;
export function textosRelatorioRenegociacao(locale: string) {
  const [origem, historico, considerado] = textos[locale as keyof typeof textos] ?? textos['pt-BR'];
  return { origem, historico, considerado };
}
