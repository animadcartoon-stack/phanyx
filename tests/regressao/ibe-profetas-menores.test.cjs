const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');
const { runInNewContext } = require('node:vm');

function carregar(arquivo, dependencias = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(arquivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  runInNewContext(outputText, { exports, require: (nome) => dependencias[nome] ?? require(nome), process, console, URL, Date });
  return exports;
}

const planosPagamento = carregar('lib/matriculas/planos-pagamento.ts');
const precoIntegral = carregar('lib/matriculas/preco-integral-curso.ts', {
  './planos-pagamento': planosPagamento,
  './desconto-curso': carregar('lib/matriculas/desconto-curso.ts'),
});
const regras = () => carregar('lib/ibe/profetas-menores-oferta.ts', {
  '@/lib/matriculas/planos-pagamento': planosPagamento,
  '@/lib/matriculas/preco-integral-curso': precoIntegral,
});

test('a oferta preserva o preço padrão e expira à meia-noite de Brasília', () => {
  const { OFERTA_PROFETAS_MENORES, ofertaProfetasMenoresAberta } = regras();
  assert.equal(OFERTA_PROFETAS_MENORES.precoCentavos, 4990);
  assert.equal(OFERTA_PROFETAS_MENORES.precoRegularCentavos, 168000);
  assert.equal(OFERTA_PROFETAS_MENORES.modulos.length, 3);
  assert.equal(ofertaProfetasMenoresAberta(new Date('2026-12-14T02:59:59.999Z')), true);
  assert.equal(ofertaProfetasMenoresAberta(new Date('2026-12-14T03:00:00Z')), false);
});

test('a cobrança só libera a matrícula quando a sessão, a forma e os 4.990 centavos conferem', () => {
  const { classificarPagamentoProfetasMenores } = regras();
  const parte = { formaSolicitada: 'PIX', asaasCheckoutId: 'checkout-teste', externalReference: 'teste_P1' };
  const pagamento = { id: 'pay_teste', billingType: 'PIX', checkoutSession: 'checkout-teste', externalReference: 'teste_P1', value: 49.9, status: 'RECEIVED' };
  const classificar = (alteracoes) => classificarPagamentoProfetasMenores(parte, { ...pagamento, ...alteracoes });
  assert.equal(classificar({}), 'PAGO');
  assert.equal(classificar({ status: 'CONFIRMED' }), 'AGUARDANDO_COMPENSACAO');
  assert.equal(classificar({ status: 'PENDING' }), null);
  assert.equal(classificar({ status: 'RECEIVED_IN_CASH' }), null);
  assert.equal(classificar({ status: 'REFUNDED' }), 'ESTORNADO');
  assert.equal(classificar({ value: 49.89 }), null);
  assert.equal(classificar({ billingType: 'BOLETO' }), null);
  assert.equal(classificar({ checkoutSession: 'outro-checkout' }), null);
  assert.equal(classificar({ externalReference: 'outra-matricula' }), null);
});

test('o preço configurado no curso é usado sem reprecificar pagamentos anteriores', () => {
  const { cotarOfertaProfetasMenores, classificarPagamentoProfetasMenores } = regras();
  assert.equal(cotarOfertaProfetasMenores().totalCentavos, 4990);
  const novo = cotarOfertaProfetasMenores({
    valorMatricula: 0,
    precoIntegral: { valorIntegral: '1680', tipoDesconto: 'VALOR', desconto: '1580', quantidadeMensalidades: 10 },
  });
  assert.equal(novo.totalCentavos, 10000);
  const parte = { formaSolicitada: 'PIX', asaasCheckoutId: 'ck', externalReference: 'ref' };
  const pagamento = { id: 'pay', billingType: 'PIX', checkoutSession: 'ck', value: 49.9, status: 'RECEIVED' };
  assert.equal(classificarPagamentoProfetasMenores(parte, pagamento, 49.9), 'PAGO');
  assert.equal(classificarPagamentoProfetasMenores(parte, pagamento, 100), null);
  assert.equal(classificarPagamentoProfetasMenores(parte, { ...pagamento, value: 100 }, 100), 'PAGO');
});
