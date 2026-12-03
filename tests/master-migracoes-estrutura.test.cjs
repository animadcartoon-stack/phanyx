const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const arquivo = p => fs.readFileSync(path.join(raiz,p),'utf8');
const lista = arquivo('app/api/master/migracoes/route.ts');
const decisao = arquivo('app/api/master/migracoes/[id]/route.ts');
const painel = arquivo('app/master/migracoes/page.tsx');
test('APIs usam sessão real e exigem isMasterAdmin', () => {
  for (const fonte of [lista,decisao]) {
    assert.match(fonte,/getUserFromToken/);
    assert.match(fonte,/isMasterAdmin/);
    assert.match(fonte,/usuario\??\.ativo/);
    assert.match(fonte,/sessao\.impersonacao/);
    assert.match(fonte,/private, no-store/);
  }
});
test('cadastro sempre começa pendente e não aceita percentual enviado pelo cliente',()=>{
  assert.match(lista,/status:\s*"PENDENTE"/);
  assert.match(lista,/descontoPercentual:\s*70/);
  assert.match(lista,/quantidadeMensalidades:\s*12/);
  assert.doesNotMatch(lista,/body\.descontoPercentual/);
});
test('a decisão exige evidência e evita concorrência na mesma solicitação',()=>{
  assert.match(decisao,/comprovanteChave/);
  assert.match(decisao,/where:\s*\{\s*id:\s*atual\.id,\s*status:\s*"PENDENTE"\s*\}/);
  assert.match(decisao,/resultado\.count\s*!==\s*1/);
  assert.match(decisao,/aprovadaPorId:\s*usuario\.id/);
});
test('nenhuma API de Master altera valores ou conversa com Asaas',()=>{
  for (const fonte of [lista,decisao]) {
    assert.doesNotMatch(fonte,/from ["']@\/lib\/asaas["']/);
    assert.doesNotMatch(fonte,/prisma\.assinaturaPhanyx\.update/);
    assert.doesNotMatch(fonte,/atualizarAssinaturaAsaas\(/);
  }
});
test('página usa formulário e confirmação própria sem confirm ou alert nativos',()=>{
  assert.match(painel,/Registrar pedido para análise/);
  assert.match(painel,/Confirmar decisão/);
  assert.doesNotMatch(painel,/window\.confirm|window\.alert/);
  assert.match(painel,/cobrancas|cobranças|Asaas/i);
});
