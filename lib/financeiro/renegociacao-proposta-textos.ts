type Textos={title:string;notice:string;reason:string;save:string;saving:string;saved:string;errors:Record<string,string>};
const textos:Record<string,Textos>={
  "pt-BR": {
    "title": "Registrar proposta",
    "notice": "Simulação e registro de proposta, sem efetivar o acordo. A entrada não é um recebimento. Nenhuma dívida será substituída ou cobrança emitida. Apenas débitos BRL elegíveis.",
    "reason": "Justificativa (mínimo de 10 caracteres)",
    "save": "Registrar proposta sem efetivar",
    "saving": "Registrando…",
    "saved": "Proposta registrada, sem efeito financeiro.",
    "errors": {
      "INVALID": "Revise as condições e a justificativa.",
      "STALE": "Os débitos mudaram. Consulte novamente.",
      "FORBIDDEN": "Acesso não autorizado.",
      "MIGRATION": "Registro indisponível até a instalação da estrutura.",
      "RETRY": "Conflito temporário. Consulte e tente novamente.",
      "ERROR": "Não foi possível registrar a proposta."
    }
  },
  "pt-PT": {
    "title": "Registar proposta",
    "notice": "Simulação e registo de proposta, sem efetivar o acordo. A entrada não é um recebimento. Nenhuma dívida será substituída nem será emitida cobrança. Apenas dívidas elegíveis em BRL.",
    "reason": "Justificação (mínimo de 10 caracteres)",
    "save": "Registar proposta sem efetivar",
    "saving": "A registar…",
    "saved": "Proposta registada, sem efeito financeiro.",
    "errors": {
      "INVALID": "Reveja as condições e a justificação.",
      "STALE": "As dívidas mudaram. Consulte novamente.",
      "FORBIDDEN": "Acesso não autorizado.",
      "MIGRATION": "Registo indisponível até à instalação da estrutura.",
      "RETRY": "Conflito temporário. Consulte e tente novamente.",
      "ERROR": "Não foi possível registar a proposta."
    }
  },
  "en-US": {
    "title": "Record proposal",
    "notice": "Simulation and proposal recording only. The agreement is not activated; the down payment is not a receipt. No debt is replaced or charge issued. Eligible BRL debts only.",
    "reason": "Reason (at least 10 characters)",
    "save": "Record proposal without activation",
    "saving": "Recording…",
    "saved": "Proposal recorded, with no financial effect.",
    "errors": {
      "INVALID": "Check the terms and reason.",
      "STALE": "The debts have changed. Refresh the consultation.",
      "FORBIDDEN": "Access denied.",
      "MIGRATION": "Recording is unavailable until the database structure is installed.",
      "RETRY": "Temporary conflict. Refresh and try again.",
      "ERROR": "Could not record the proposal."
    }
  },
  "es-ES": {
    "title": "Registrar propuesta",
    "notice": "Solo simulación y registro de propuesta, sin activar el acuerdo. El pago inicial no es un cobro recibido. No se sustituye ninguna deuda ni se emite ningún cobro. Solo deudas elegibles en BRL.",
    "reason": "Justificación (mínimo 10 caracteres)",
    "save": "Registrar propuesta sin activar",
    "saving": "Registrando…",
    "saved": "Propuesta registrada, sin efecto financiero.",
    "errors": {
      "INVALID": "Revise las condiciones y la justificación.",
      "STALE": "Las deudas han cambiado. Consulte de nuevo.",
      "FORBIDDEN": "Acceso no autorizado.",
      "MIGRATION": "Registro no disponible hasta instalar la estructura.",
      "RETRY": "Conflicto temporal. Consulte e inténtelo de nuevo.",
      "ERROR": "No se pudo registrar la propuesta."
    }
  },
  "fr-FR": {
    "title": "Enregistrer la proposition",
    "notice": "Simulation et enregistrement de la proposition uniquement, sans activation de l’accord. L’acompte n’est pas un encaissement. Aucune dette ne sera remplacée et aucun paiement demandé. Dettes éligibles en BRL uniquement.",
    "reason": "Justification (10 caractères minimum)",
    "save": "Enregistrer sans activer",
    "saving": "Enregistrement…",
    "saved": "Proposition enregistrée, sans effet financier.",
    "errors": {
      "INVALID": "Vérifiez les conditions et la justification.",
      "STALE": "Les dettes ont changé. Consultez à nouveau.",
      "FORBIDDEN": "Accès non autorisé.",
      "MIGRATION": "Enregistrement indisponible avant installation de la structure.",
      "RETRY": "Conflit temporaire. Consultez et réessayez.",
      "ERROR": "Impossible d’enregistrer la proposition."
    }
  }
};
export function textosProposta(locale:string){return textos[locale]||textos["pt-BR"]; }
