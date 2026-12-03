const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../lib/regras-migracao.cjs');
test('sem aprovação não aplica promoção, nem no primeiro ciclo',()=>{
  const x=r.calcularCiclo({valorIntegralCentavos:100000,primeiraCobrancaEm:'2027-03-01',numeroCiclo:1,aprovada:false});
  assert.equal(x.valorCobrarCentavos,100000);
});
test('aprovada aplica 70% de desconto por EXATOS 12 ciclos',()=>{
  const cs=r.calendario({valorIntegralCentavos:100000,primeiraCobrancaEm:'2027-03-01',aprovada:true});
  assert.equal(cs.length,13);
  assert.ok(cs.slice(0,12).every(c=>c.valorCobrarCentavos===30000&&c.promocional));
  assert.equal(cs[12].valorCobrarCentavos,100000);
  assert.equal(cs[12].promocional,false);
  assert.equal(cs[12].vencimento,'2028-03-01');
});
test('12 mensalidades começam APÓS trial: motor usa primeira data, não data de cadastro',()=>{
  const cs=r.calendario({valorIntegralCentavos:10999,primeiraCobrancaEm:'2027-02-28',aprovada:true});
  assert.equal(cs[0].vencimento,'2027-02-28');
  assert.equal(cs[11].vencimento,'2028-01-28');
  assert.equal(cs[12].vencimento,'2028-02-28');
});
test('corrige meses com dias inexistentes sem transbordar vencimento',()=>{
  assert.equal(r.addMonthsYYYYMMDD('2027-01-31',1),'2027-02-28');
  assert.equal(r.addMonthsYYYYMMDD('2027-01-31',2),'2027-03-31');
  assert.equal(r.addMonthsYYYYMMDD('2028-01-31',1),'2028-02-29');
});
test('desconto arredonda em centavos e mantém variáveis de preço',()=>{
  assert.equal(r.totalPromocionalCentavos(1001),300);
  assert.equal(r.totalPromocionalCentavos(1002),301);
  assert.equal(r.totalPromocionalCentavos(0),0);
});
test('não aceita valores monetários ou índices inválidos',()=>{
  assert.throws(()=>r.totalPromocionalCentavos(10.25));
  assert.throws(()=>r.totalPromocionalCentavos(-1));
  assert.throws(()=>r.calcularCiclo({valorIntegralCentavos:100,primeiraCobrancaEm:'2027-02-30',numeroCiclo:1,aprovada:true}));
  assert.throws(()=>r.calcularCiclo({valorIntegralCentavos:100,primeiraCobrancaEm:'2027-01-01',numeroCiclo:0,aprovada:true}));
});
