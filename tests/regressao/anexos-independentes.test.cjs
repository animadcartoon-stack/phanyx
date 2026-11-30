require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'Node'}});
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {PDFDocument,StandardFonts}=require('pdf-lib');
const {renderizarHtmlTipTapNoPdf}=require('../../lib/pdf/renderizarHtmlTipTap.ts');
const {codificarConfiguracaoDocumento}=require('../../lib/documentos/campos-interativos.ts');
const anexo='<div data-phanyx-start-annex="true"></div>';
const assinatura='<div data-phanyx-contract-signatures="'+codificarConfiguracaoDocumento({largura:80,testemunhas:false})+'"></div>';
test('novo anexo sempre e acrescentado ao final, independente do cursor',()=>{
 const s=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');
 assert.match(s,/focus\("end"\)\.insertContent\(\[\s*\{ type: InicioAnexoPHANYX\.name \}/);
});
test('anexos usam fluxo independente do crescimento do contrato',async()=>{
 async function gerar(n){
  const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica);
  const pos=[]; const criarNovaPagina=async()=>pdf.addPage([595,842]);
  const page=await criarNovaPagina();
  await renderizarHtmlTipTapNoPdf({html:'<p>Contrato com variaveis</p>'.repeat(n)+anexo+'<p>Termo</p>'+assinatura+anexo+'<p>Segundo termo</p>'+assinatura,page,font,bold:font,x:50,yInicial:700,maxWidth:490,pageHeight:842,criarNovaPagina,desenharAssinaturas:async(page,y)=>{pos.push({pagina:pdf.getPages().indexOf(page),y});return {page,y:y-40};}});
  return {pos,paginas:pdf.getPageCount()};
 }
 const curto=await gerar(2), longo=await gerar(150);
 assert.equal(curto.pos.length,2);assert.equal(longo.pos.length,2);
 assert.ok(longo.paginas>curto.paginas);
 assert.deepEqual(longo.pos.map(p=>p.y),curto.pos.map(p=>p.y));
 assert.equal(curto.pos[1].pagina-curto.pos[0].pagina,1);
 assert.equal(longo.pos[1].pagina-longo.pos[0].pagina,1);
});
