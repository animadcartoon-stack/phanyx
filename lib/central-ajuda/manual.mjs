import manual from './manual.json' with { type: 'json' };
import copy from './manual-ui.json' with { type: 'json' };
import institution from './institution-walkthrough.json' with {type:'json'};
import practical from './practical-tutorials.json' with {type:'json'};
import terms from './terms-tutorials.json' with {type:'json'};
import financial from './financial-accounts-tutorial.json' with {type:'json'};

const existingGuides = manual.map(guide=>guide.id==='guide-admin-configuracoes-instituicao'?{
  ...guide,translations:Object.fromEntries(Object.entries(guide.translations).map(([locale,text])=>[locale,{...text,steps:institution.steps[locale]}]))
}:guide);
const practicalUpdates = [...practical, financial];
const practicalById = new Map(practicalUpdates.map(guide=>[guide.id,guide]));
export const manualGuides = [
  ...existingGuides.map(guide=>{
    const update=practicalById.get(guide.id);
    if(!update)return guide;
    return {...guide,...update,translations:Object.fromEntries(Object.entries(guide.translations).map(([locale,text])=>[
      locale,{...text,...update.translations[locale]}
    ]))};
  }),
  ...practical.filter(guide=>!existingGuides.some(existing=>existing.id===guide.id)),
  ...terms
];
export const moduleIds = [
  'setup', 'academic', 'teaching', 'external', 'documents', 'communication',
  'finance', 'hr', 'library', 'mobility', 'commercial', 'integrations', 'account',
  'teacher-work', 'student-work'
];

export const manualLabels = locale => Object.fromEntries(
  Object.entries(copy).map(([key, values]) => [key, values[locale]])
);

export function guideSlug(title) {
  return title.normalize('NFD').replace(/\p{Diacritic}/gu, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function manualArticles(locale) {
  return Object.fromEntries(manualGuides.map(guide => {
    const text = guide.translations[locale];
    return [guide.id, {
      ...text,
      id: guide.id,
      role: guide.role,
      group: guide.group,
      nativePath: guide.route,
      path: text.title,
      note: text.check,
      manual: true,
      detail: guide.detail
    }];
  }));
}
