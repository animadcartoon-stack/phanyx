// Ajuste exclusivamente visual de quadros gerados pelo sistema, inclusive snapshots antigos.
const rotulos: Record<string, [string,string]> = {
  'pt-BR':['Início','Término'], 'pt-PT':['Início','Fim'], 'en-US':['Start','End'],
  'es-ES':['Inicio','Fin'], 'fr-FR':['Début','Fin'],
};
export function formatarResumoPdf(html:string, locale='pt-BR'):string {
  const [inicio,fim]=rotulos[locale] || rotulos['pt-BR'];
  const data=(iso:string)=>new Intl.DateTimeFormat(locale,{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
  return html.replace(/(<section\b[^>]*data-phanyx-modalidades=["']1["'][^>]*>)([\s\S]*?)(<\/section>)/gi,(original,abertura,corpo,fechamento)=>{
    const tabela=/<table\b[^>]*>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>\s*<\/table>/i.exec(corpo);
    if(!tabela)return original;
    const blocos:string[]=[];
    const linhas=[...tabela[1].matchAll(/<tr>([\s\S]*?)<\/tr>/gi)];
    if(!linhas.length)return original;
    for(const linha of linhas){
      const celulas=[...linha[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1]);
      if(celulas.length!==3)return original;
      const grupos=new Map<string,string[]>();
      for(const horario of celulas[2].split(/<br\s*\/?>/gi)){
        const m=/^(.*?)\s*\((\d{4}-\d{2}-\d{2})\s*–\s*(\d{4}-\d{2}-\d{2}|…)\)$/.exec(horario);
        const chave=m? inicio+': '+data(m[2])+(m[3]==='…'?'':' | '+fim+': '+data(m[3])):'';
        const lista=grupos.get(chave)||[];lista.push(m?m[1]:horario);grupos.set(chave,lista);
      }
      blocos.push('<p><strong>'+celulas[0]+'</strong> — '+celulas[1]+'</p>');
      for(const [periodo,horarios] of grupos){
        blocos.push('<p>'+horarios.join(' | ')+'</p>');
        if(periodo)blocos.push('<p>'+periodo+'</p>');
      }
    }
    return abertura+corpo.replace(tabela[0],()=>blocos.join(''))+fechamento;
  });
}
// QR de 64pt com legenda ao lado, acima do rodape institucional (44–46pt).
export const QR_CONTRATO={size:64,y:66,limite:140} as const;
