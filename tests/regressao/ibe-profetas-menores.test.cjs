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

const regras = () => carregar('lib/ibe/profetas-menores-oferta.ts');

test('a oferta tem preço fixo e expira à meia-noite de Brasília', () => {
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
