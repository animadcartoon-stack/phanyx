const textos = {
  "pt-BR": {
    "title": "Meus acordos financeiros",
    "notice": "Consulte seus acordos efetivados. Esta consulta não altera valores, pagamentos nem acesso acadêmico.",
    "empty": "Nenhum acordo efetivado.",
    "review": "Procure o financeiro da instituição para conferir este acordo.",
    "open": "Consultar acordos",
    "close": "Fechar consulta"
  },
  "pt-PT": {
    "title": "Os meus acordos financeiros",
    "notice": "Consulte os seus acordos efetivados. Esta consulta não altera valores, pagamentos nem acesso académico.",
    "empty": "Nenhum acordo efetivado.",
    "review": "Contacte os serviços financeiros da instituição para verificar este acordo.",
    "open": "Consultar acordos",
    "close": "Fechar consulta"
  },
  "en-US": {
    "title": "My financial agreements",
    "notice": "View your activated agreements. This view does not change amounts, payments or academic access.",
    "empty": "No activated agreements.",
    "review": "Contact your institution’s finance office to review this agreement.",
    "open": "View agreements",
    "close": "Close view"
  },
  "es-ES": {
    "title": "Mis acuerdos financieros",
    "notice": "Consulte sus acuerdos activados. Esta consulta no cambia importes, pagos ni acceso académico.",
    "empty": "No hay acuerdos activados.",
    "review": "Contacte con el área financiera de su institución para revisar este acuerdo.",
    "open": "Consultar acuerdos",
    "close": "Cerrar consulta"
  },
  "fr-FR": {
    "title": "Mes accords financiers",
    "notice": "Consultez vos accords activés. Cette consultation ne modifie ni les montants, ni les paiements, ni l’accès académique.",
    "empty": "Aucun accord activé.",
    "review": "Contactez le service financier de votre établissement pour vérifier cet accord.",
    "open": "Consulter les accords",
    "close": "Fermer la consultation"
  }
};
export function textosAcordosAluno(locale:string){return textos[locale as keyof typeof textos]||textos['pt-BR'];}
