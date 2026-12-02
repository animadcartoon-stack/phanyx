import { etapaDaOferta } from "./organizacao";

type ContextoTurma = {
  id: number;
  instituicaoId: number;
  organizacaoCurricular: string;
  etapaNumero?: number | null;
  semestre?: string | number | null;
};

type ContextoOferta = {
  instituicaoId: number;
  turmaId: number;
  disciplinaId: number;
  turmaSemestreId?: number | null;
  turma: ContextoTurma;
  turmaSemestre?: {
    id: number;
    instituicaoId: number;
    turmaId: number;
    numero: number;
    organizacaoCurricular: string;
  } | null;
};

export function ofertaCorrespondeEtapa(
  oferta: ContextoOferta,
  instituicaoId: number,
  etapaDestino: number
): boolean {
  if (
    !Number.isSafeInteger(etapaDestino) ||
    etapaDestino <= 0 ||
    oferta.instituicaoId !== instituicaoId ||
    oferta.turma.instituicaoId !== instituicaoId ||
    oferta.turma.id !== oferta.turmaId
  ) {
    return false;
  }

  if (oferta.turma.organizacaoCurricular === "LIVRE") {
    return false;
  }

  const etapa = oferta.turmaSemestre;

  if (oferta.turmaSemestreId != null) {
    return Boolean(
      etapa &&
      etapa.id === oferta.turmaSemestreId &&
      etapa.instituicaoId === instituicaoId &&
      etapa.turmaId === oferta.turmaId &&
      etapa.organizacaoCurricular ===
        oferta.turma.organizacaoCurricular &&
      etapa.numero === etapaDestino
    );
  }

  if (etapa) return false;

  return etapaDaOferta(oferta.turma) === etapaDestino;
}
