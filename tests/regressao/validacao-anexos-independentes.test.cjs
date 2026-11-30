require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'Node'}});
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const {PDFDocument,StandardFonts}=require('pdf-lib');
const {renderizarHtmlTipTapNoPdf}=require('../../lib/pdf/renderizarHtmlTipTap.ts');
const marcador='<div data-phanyx-start-annex="true"></div>';
const {posicionarAssinaturasAntesDoAnexo,lerBlocoAssinaturas,codificarConfiguracaoDocumento}=require('../../lib/documentos/campos-interativos.ts');
const bloco='<div data-phanyx-contract-signatures="'+codificarConfiguracaoDocumento({largura:80,testemunhas:false})+'"></div>';
async function gerar(html, paginaExtra=false){
 const pdf=await PDFDocument.create(), font=await pdf.embedFont(StandardFonts.Helvetica), eventos=[];
 const criarNovaPagina=async()=>pdf.addPage([595,842]);
 const page=await criarNovaPagina();
 const resultado=await renderizarHtmlTipTapNoPdf({html,page,font,bold:font,x:50,yInicial:700,maxWidth:490,pageHeight:842,criarNovaPagina,
 antesDosAnexos:async(page,y)=>{if(paginaExtra)page=await criarNovaPagina();eventos.push(['qr',pdf.getPages().indexOf(page)]);return {page,y:60};},
 desenharAssinaturas:async(page,y)=>{eventos.push(['assinatura',pdf.getPages().indexOf(page),y]);return {page,y:y-40};}});
 return {eventos,paginas:pdf.getPageCount(),ultima:pdf.getPages().indexOf(resultado.page)};
}
test('validacao ocorre uma vez antes dos anexos e nao altera suas coordenadas',async()=>{
 const html=n=>'<p>Contrato</p>'.repeat(n)+marcador+'<p>Termo</p>'+bloco+marcador+'<p>Segundo termo</p>';
 const a=await gerar(html(1)), b=await gerar(html(150),true);
 for(const v of [a,b]){assert.equal(v.eventos.length,2);assert.equal(v.eventos[0][0],'qr');assert.equal(v.eventos[1][0],'assinatura');assert.equal(v.eventos[1][1],v.eventos[0][1]+1);assert.equal(v.ultima,v.eventos[1][1]+1);}
 assert.equal(a.eventos[1][2],b.eventos[1][2]);assert.ok(b.paginas>a.paginas);
});
test('documento sem anexo nao chama validacao intermediaria',async()=>{assert.deepEqual((await gerar('<p>Contrato</p>')).eventos,[]);});
test('assinatura automatica fica antes do anexo sem mover bloco explicitamente posicionado',()=>{
 const html='<p>Contrato</p>'+marcador+'<p>Termo</p>';
 assert.ok(posicionarAssinaturasAntesDoAnexo(html).indexOf('data-phanyx-contract-signatures')<posicionarAssinaturasAntesDoAnexo(html).indexOf(marcador));
 assert.equal(posicionarAssinaturasAntesDoAnexo(html+bloco),html+bloco);
 const r=fs.readFileSync('app/api/admin/contratos/pdf/route.ts','utf8');
 assert.ok(r.includes('antesDosAnexos: desenharValidacao'));
 assert.ok(r.includes('if (!validacaoDesenhada) await desenharValidacao(page, y)'));
 assert.ok(r.includes('posicaoY < QR_CONTRATO.limite ? await criarNovaPagina() : pagina'));
});
