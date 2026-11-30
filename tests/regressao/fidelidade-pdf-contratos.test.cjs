const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'Node'}});
const {formatarResumoPdf,QR_CONTRATO}=require('../../lib/contratos/formatar-resumo-pdf.ts');
const {renderizarHtmlTipTapNoPdf}=require('../../lib/pdf/renderizarHtmlTipTap.ts');
const {PDFDocument,StandardFonts}=require('pdf-lib');
test('quadro antigo fica legivel, preserva valores e agrupa datas sem inventar termino',()=>{
 const x='<section data-phanyx-modalidades="1"><h2>Resumo</h2><table><thead><tr><th>Curso</th></tr></thead><tbody><tr><td>Curso A</td><td>Turma A</td><td>segunda 08:00–09:40 (2027-02-15 – …)<br>quarta 08:00–09:40 (2027-02-15 – …)</td></tr></tbody></table><p>Total: R$ 100,00</p></section>';
 const y=formatarResumoPdf(x);
 assert.ok(!y.includes('<table'));assert.ok(!y.includes('…'));assert.equal(y.split('15/02/2027').length,2);assert.ok(y.includes('Total: R$ 100,00'));assert.ok(y.includes('quarta 08:00–09:40'));
 assert.equal(formatarResumoPdf(y),y);assert.equal(formatarResumoPdf('<table><tr><td>Outro</td></tr></table>'),'<table><tr><td>Outro</td></tr></table>');
});
test('QR menor tem reserva acima do rodape e nao exige pagina com 160 pontos livres',()=>{assert.ok(QR_CONTRATO.limite<160);assert.ok(QR_CONTRATO.y>46);assert.ok(QR_CONTRATO.y+QR_CONTRATO.size<QR_CONTRATO.limite);});
test('anexo preserva linha e legenda final na mesma folha quando apenas espacos excedem a area',async()=>{
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const nova=()=>pdf.addPage([595,842]);
 await renderizarHtmlTipTapNoPdf({html:'<p>Principal</p><div data-phanyx-start-annex="true"></div>'+'<p>Texto de exemplo</p>'.repeat(44)+'<p></p>'.repeat(6)+'<hr><p>Assinatura do responsavel</p>',page:nova(),font,bold,x:50,yInicial:707,maxWidth:495,pageHeight:842,criarNovaPagina:async()=>nova()});
 assert.equal(pdf.getPageCount(),2);
});
