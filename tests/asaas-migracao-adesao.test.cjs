'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');

function carregarConvite() {
  const fonte = readFileSync('lib/migracao/convite.ts', 'utf8');
  const { outputText } = ts.transpileModule(fonte, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports, require: name => name === 'server-only' ? {} : require(name === './planejar-cobrancas.cjs' ? '../lib/migracao/planejar-cobrancas.cjs' : name),
  });
  return exports;
}

const valores = { base: 9900, alunos: 5000, polos: 7900 };
const dados = { plano: 'PROFISSIONAL', base: true, alunos: true, polos: true };
const agora = new Date('2026-12-03T14:00:00Z');

test('cota inicial e mensalidade 13 usam a mesma regra com alunos e polos', () => {
  const { valorPromocionalCentavos } = carregarConvite();
  const { cobrar } = require('../lib/migracao/planejar-cobrancas.cjs');
  assert.equal(valorPromocionalCentavos(valores, dados), 6840);
  assert.equal(cobrar(valores, dados, 12).pagar, 6840);
  assert.equal(cobrar(valores, dados, 13).pagar, 22800);
});

test('convite exige aprovação vigente do CNPJ, e-mail e plano contratados', () => {
  const { validarConviteMigracao } = carregarConvite();
  const proposta = {
    status: 'APROVADA', aprovadaPorId: 13, aprovadaEm: agora, comprovanteChave: 'ficticio',
    conviteExpiraEm: new Date('2026-12-08T14:00:00Z'),
    cnpj: '00000000000191', emailContato: 'contato@escola.example',
    descontoPercentual: 70, quantidadeMensalidades: 12,
    itensElegiveis: dados,
  };
  const adesao = { cnpj: proposta.cnpj, email: proposta.emailContato, plano: dados.plano };
  assert.ok(validarConviteMigracao(proposta, adesao, agora));
  assert.equal(validarConviteMigracao(proposta, { ...adesao, plano: 'ESSENCIAL' }, agora), null);
  assert.equal(validarConviteMigracao(proposta, { ...adesao, email: 'outro@example.org' }, agora), null);
  assert.equal(validarConviteMigracao({ ...proposta, conviteUsadoEm: agora }, adesao, agora), null);
  assert.equal(validarConviteMigracao({ ...proposta, conviteExpiraEm: agora }, adesao, agora), null);
});

test('oferta visível na home aponta para a seção comercial de Planos', () => {
  const home = readFileSync('app/page.tsx', 'utf8');
  const planos = readFileSync('app/planos/page.tsx', 'utf8');
  assert.match(home, /href="\/planos#programa-migracao-phanyx"/);
  assert.match(planos, /id="programa-migracao-phanyx"/);
  assert.match(planos, /if \(window\.location\.hash\) return;/);
});

function simularAdesao(formaPagamento) {
  const convite = carregarConvite();
  const token = 'a'.repeat(64);
  const inicio = new Date('2026-12-03T14:00:00Z');
  const proposta = {
    id: 'solicitacao_ficticia', status: 'APROVADA', aprovadaEm: inicio, aprovadaPorId: 1,
    comprovanteChave: 'interno/ficticio', conviteHash: convite.hashConviteMigracao(token),
    conviteExpiraEm: new Date('2026-12-17T14:00:00Z'),
    descontoPercentual: 70, quantidadeMensalidades: 12, itensElegiveis: dados,
    cnpj: '00000000000191', emailContato: 'contato@escola.example',
  };
  const eventos = [];
  const prisma = {
    solicitacaoMigracaoPhanyx: {
      findUnique: async ({ where }) => where.conviteHash === proposta.conviteHash ? proposta : null,
      updateMany: async ({ where, data }) => {
        if (proposta.conviteHash !== where.conviteHash || proposta.conviteUsadoEm) return { count: 0 };
        Object.assign(proposta, data);
        eventos.push('convite-reservado');
        return { count: 1 };
      },
      update: async ({ data }) => Object.assign(proposta, data),
    },
    user: {
      findUnique: async () => null,
      create: async ({ data }) => ({ id: 7, ...data }),
    },
    adesaoInstituicao: {
      findFirst: async () => null,
      create: async ({ data }) => ({ id: 'adesao_ficticia', ...data }),
      update: async ({ where, data }) => ({ id: where.id, ...data }),
    },
    instituicao: { create: async ({ data }) => ({ id: 2, ...data }) },
    assinaturaPhanyx: { create: async ({ data }) => ({ id: 5, ...data }) },
    $transaction: async fn => typeof fn === 'function' ? fn(prisma) : Promise.all(fn),
  };
  const criarAssinatura = async payload => {
    eventos.push({ valor: payload.value, primeiraCobranca: payload.nextDueDate, formaPagamento });
    return { id: 'sub_ficticia', nextDueDate: payload.nextDueDate, cycle: 'MONTHLY', billingType: formaPagamento };
  };
  const dependencias = {
    'next/server': { NextResponse: { json: (data, opcoes) => ({ ...data, statusHttp: opcoes?.status ?? 200 }) } },
    '@/lib/prisma': { prisma },
    '@/lib/email': { enviarEmailAcesso: async () => ({ ok: true }) },
    '@/lib/migracao/convite': convite,
    '@/lib/migracao/asaas-automatico': { migracaoHabilitada: () => true },
    bcryptjs: { default: { hash: async () => 'ficticio' } },
    '@/lib/asaas': {
      criarClienteAsaas: async () => ({ id: 'cus_ficticio' }),
      criarAssinaturaAsaas: criarAssinatura,
      criarAssinaturaCartaoAsaas: criarAssinatura,
    },
  };
  class DataFixa extends Date {
    constructor(...args) { super(...(args.length ? args : [inicio])); }
    static now() { return inicio.getTime(); }
  }
  const fonte = readFileSync('app/api/adesao/criar/route.ts', 'utf8');
  const { outputText } = ts.transpileModule(fonte, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports, Date: DataFixa,
    console: { log() {}, error() {} },
    require: nome => {
      assert.ok(dependencias[nome], nome);
      return dependencias[nome];
    },
  });
  const body = {
    nomeResponsavel: 'Responsável Fictício', nomeInstituicao: 'Escola Exemplo',
    email: proposta.emailContato, cpfCnpj: proposta.cnpj, plano: dados.plano,
    formaPagamento, conviteMigracao: token,
    cartao: {
      numero: '4111111111111111', nomeTitular: 'TESTE FICTICIO', mesExpiracao: '11',
      anoExpiracao: '2030', cvv: '123', cpfCnpjTitular: '00000000000',
      cepTitular: '00000000', numeroEnderecoTitular: '10',
    },
  };
  return {
    eventos, proposta,
    enviar: (alteracoes = {}) => exports.POST(new Request('https://escola.example/api/adesao/criar', {
      method: 'POST', body: JSON.stringify({ ...body, ...alteracoes }),
    })),
  };
}

for (const forma of ['PIX', 'BOLETO', 'CREDIT_CARD']) {
  test(`adesão por ${forma} reserva o convite e inicia a assinatura futura no valor promocional`, async () => {
    const { enviar, eventos, proposta } = simularAdesao(forma);
    const resultado = await enviar();
    assert.equal(resultado.statusHttp, 200, resultado.error);
    assert.equal(resultado.trialDias, 60);
    assert.equal(eventos[0], 'convite-reservado');
    assert.deepEqual(eventos[1], { valor: 29.7, primeiraCobranca: '2027-02-01', formaPagamento: forma });
    assert.equal(proposta.status, 'ATIVA');
    assert.equal(proposta.assinaturaPhanyxId, 5);
    assert.equal((await enviar()).statusHttp, 409);
    assert.equal(eventos.length, 2);
  });
}

test('dados divergentes não criam assinatura e adesão comum conserva o valor regular', async () => {
  const { enviar, eventos, proposta } = simularAdesao('PIX');
  assert.equal((await enviar({ plano: 'ENTERPRISE' })).statusHttp, 409);
  assert.equal(eventos.length, 0);
  const comum = await enviar({ conviteMigracao: undefined });
  assert.equal(comum.statusHttp, 200, comum.error);
  assert.equal(eventos[0].valor, 99);
  assert.equal(proposta.status, 'APROVADA');
});
