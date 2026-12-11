const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const ts = require('typescript');
const { runInNewContext } = require('node:vm');

function carregar(arquivo, dependencias = {}, ambiente = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(readFileSync(arquivo, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  runInNewContext(outputText, { exports, require: (nome) => dependencias[nome] ?? require(nome), process, console, URL, Date, Buffer, AbortSignal, ...ambiente });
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

function prepararTurmaProfetasMenores(disciplinas) {
  const prisma = {
    turma: {
      findMany: async () => [{ id: 7, instituicaoId: 1, cursoId: 8, poloId: 6, disciplinas }],
    },
  };
  const { obterTurmaProfetasMenores } = carregar('lib/ibe/profetas-menores-inscricao.ts', {
    '@/lib/matriculas/preco-integral-curso': precoIntegral,
    '@/lib/prisma': { prisma },
    '@/lib/financeiro/pix-checkout-institucional': carregar('lib/financeiro/pix-checkout-institucional.ts',{'./pix-institucional':carregar('lib/financeiro/pix-institucional.ts')}),
    './profetas-menores-oferta': regras(),
  }, { process: { env: { IBE_INSTITUICAO_ID: '1' } } });
  return (exigirAtiva) => obterTurmaProfetasMenores(prisma, exigirAtiva);
}

function vinculoDeDisciplina(codigo, id, dados = {}) {
  return { instituicaoId: 1, disciplina: { codigo, id, instituicaoId: 1, cargaHoraria: 64, ativo: true, ...dados } };
}

test('disciplinas adicionais da turma não fecham o checkout nem entram no pacote de verão', async () => {
  const obterTurma = prepararTurmaProfetasMenores([
    vinculoDeDisciplina('PMC', 103),
    vinculoDeDisciplina('OPTATIVA-A', 201),
    vinculoDeDisciplina(' PMB', 102),
    vinculoDeDisciplina('OPTATIVA-B', 202),
    vinculoDeDisciplina('PMA', 101),
    vinculoDeDisciplina('OPTATIVA-C', 203),
  ]);

  const turma = await obterTurma();
  assert.ok(turma, 'A turma contém os três módulos válidos da oferta.');
  assert.deepEqual(Array.from(turma.disciplinasIds), [101, 102, 103]);
});

test('a oferta exige um vínculo válido por módulo e permite consultar um módulo inativo na conciliação', async () => {
  const base = [vinculoDeDisciplina('PMA', 101), vinculoDeDisciplina('PMB', 102)];
  const casosInvalidos = [
    [],
    [vinculoDeDisciplina('PMC', 103, { cargaHoraria: 32 })],
    [vinculoDeDisciplina('PMC', 103, { instituicaoId: 2 })],
    [vinculoDeDisciplina('PMC', 103, { ativo: false })],
    [vinculoDeDisciplina('PMC', 103), vinculoDeDisciplina(' PMC', 104)],
  ];
  for (const vinculos of casosInvalidos) {
    assert.equal(await prepararTurmaProfetasMenores([...base, ...vinculos])(), null);
  }

  const obterTurma = prepararTurmaProfetasMenores([...base, vinculoDeDisciplina('PMC', 103, { ativo: false })]);
  const turma = await obterTurma(false);
  assert.deepEqual(Array.from(turma.disciplinasIds), [101, 102, 103]);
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
  const cartao = { ...parte, formaSolicitada: 'CREDIT_CARD' };
  const confirmado = { ...pagamento, billingType: 'CREDIT_CARD', status: 'CONFIRMED' };
  assert.equal(classificarPagamentoProfetasMenores(cartao, confirmado), 'PAGO');
  assert.equal(classificarPagamentoProfetasMenores(cartao, { ...confirmado, value: 49.89 }), null);
  assert.equal(classificarPagamentoProfetasMenores(cartao, { ...confirmado, status: 'PENDING' }), null);
  assert.equal(classificarPagamentoProfetasMenores(cartao, { ...confirmado, status: 'CHARGEBACK_REQUESTED' }), 'EM_CONCILIACAO');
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

function prepararConciliacao({ pagamentos, formaSolicitada = 'PIX', modo = 'production', ambienteVercel = 'production' }) {
  const parte = {
    id: 'parte-teste', matriculaOnlineIbeId: 'inscricao-teste', status: 'AGUARDANDO_PAGAMENTO',
    formaSolicitada, asaasCheckoutId: 'chk-teste', asaasPaymentId: null,
    externalReference: 'referencia-teste_P1', valor: 49.9, updatedAt: new Date('2026-12-05T13:00:00Z'),
  };
  const inscricao = {
    id: parte.matriculaOnlineIbeId, origem: regras().OFERTA_PROFETAS_MENORES.origem, instituicaoId: 1, moeda: null,
    status: 'AGUARDANDO_PAGAMENTO', externalReference: 'referencia-teste', valorTotal: 49.9, quantidadePartes: 1,
    email: 'exemplo@example.invalid', cpf: '00000000000', disciplinasIds: '[101,102,103]',
  };
  const alu = { id: 15, nome: 'Pessoa fictícia', user: { email: inscricao.email, precisaTrocarSenha: false } };
  const turma = { id: 7, cursoId: 8, instituicaoId: 1, poloId: 6, capacidadeMaxima: 50, disciplinasIds: [101, 102, 103] };
  const valores = { consultas: [], entradas: [], caixa: [], lancamentos: [], matriculas: [], contratos: [], itens: [], emails: [], avisos: [] };
  const db = {
    $queryRaw: async () => [],
    $transaction: async (fn) => fn(db),
    matriculaOnlineIbePagamento: {
      findMany: async ({ where, orderBy }) => {
        assert.equal(where.matriculaOnlineIbe.instituicaoId, 1);
        assert.equal(where.matriculaOnlineIbe.origem, inscricao.origem);
        assert.equal(orderBy[0].updatedAt, 'asc');
        return parte.status === 'PAGO' && inscricao.emailAcessoEnviadoEm ? [] : [{ ...parte }];
      },
      updateMany: async ({ where, data }) => {
        if (where.updatedAt.getTime() !== parte.updatedAt.getTime() || where.status !== parte.status) return { count: 0 };
        Object.assign(parte, data);
        return { count: 1 };
      },
      findUniqueOrThrow: async () => ({ ...parte }),
      update: async ({ data }) => Object.assign(parte, data),
    },
    matriculaOnlineIbe: {
      findUniqueOrThrow: async () => ({ ...inscricao }),
      update: async ({ data }) => Object.assign(inscricao, data),
    },
    matricula: {
      count: async () => 0,
      create: async ({ data }) => { valores.matriculas.push(data); return { id: 22 }; },
    },
    aluno: { findFirstOrThrow: async () => alu },
    contrato: { findFirstOrThrow: async () => ({ tokenAssinatura: 'token-ficticio' }) },
    itemMatricula: { createMany: async ({ data }) => valores.itens.push(...data) },
    lancamentoFinanceiro: {
      create: async ({ data }) => { valores.lancamentos.push(data); return { id: 33 }; },
      findFirstOrThrow: async () => ({ id: 33, ...valores.lancamentos[0] }),
      update: async ({ data }) => Object.assign(valores.lancamentos[0], data),
    },
    caixa: {
      create: async ({ data }) => { valores.caixa.push(data); return { id: 44 }; },
      update: async ({ data }) => { valores.caixa.push(data); },
    },
    movimentoCaixa: { create: async ({ data }) => valores.entradas.push(data) },
    pagamento: { create: async () => {} },
    historicoCobranca: { create: async () => {} },
    user: {
      findMany: async ({ where }) => {
        assert.equal(where.instituicaoId, inscricao.instituicaoId);
        assert.equal(where.ativo, true);
        assert.deepEqual(Array.from(where.role.in), ['ADMIN', 'FINANCEIRO']);
        return [{ id: 51 }, { id: 52 }];
      },
    },
    notificacao: {
      createMany: async ({ data }) => {
        assert.equal(valores.caixa.at(-1).status, 'FECHADO');
        assert.equal(valores.matriculas.length, 1);
        valores.avisos.push(...data);
      },
    },
  };
  const modulo = carregar('lib/ibe/profetas-menores-compensacao.ts', {
    '@/lib/financeiro/moeda-checkout-ibe': carregar('lib/financeiro/moeda-checkout-ibe.ts'),
    '@/lib/prisma': { prisma: db },
    '@/lib/financeiro/consulta-recebimento-online': carregar('lib/financeiro/consulta-recebimento-online.ts', {
      'server-only': {}, '@/lib/prisma': { prisma: db },
      '@/lib/crypto-credenciais': { descriptografarCredencial: (valor) => valor },
      './verificar-conexao-asaas': { configuracaoConsultaAsaas: (ambiente, token) => ({ base: 'https://api.asaas.com/v3', token }) },
      './carteira-asaas-producao': { consultarHashCarteiraProducao: async () => { throw new Error('O pagamento histórico não deve consultar carteira nova.'); } },
    }, { process: { env: { ASAAS_ENV: modo, VERCEL_ENV: ambienteVercel, ASAAS_API_KEY: 'chave-de-teste' } } }),
    '@/lib/email': { enviarEmailMatriculaProfetasMenores: async (dados) => valores.emails.push(dados) },
    '@/lib/matriculas/plano-contratado': { congelarPlanoContratado: () => ({}) },
    '@/lib/matriculas/preco-integral-curso': precoIntegral,
    '@/lib/contratos/contrato-matricula': { criarContratoPendenteMatricula: async (dados) => valores.contratos.push(dados.matriculaId) },
    '@/lib/notificacoes/aviso-pix-matricula': carregar('lib/notificacoes/aviso-pix-matricula.ts'),
    './profetas-menores-oferta': regras(),
    './profetas-menores-inscricao': {
      obterTurmaProfetasMenores: async () => turma,
      verificarCadastroProfetasMenores: async () => ({ id: 19, aluno: { ...alu, cpf: inscricao.cpf } }),
    },
  }, {
    process: { env: { ASAAS_ENV: modo, VERCEL_ENV: ambienteVercel, ASAAS_API_KEY: 'chave-de-teste', ASAAS_WEBHOOK_TOKEN: 'token-de-teste', IBE_INSTITUICAO_ID: '1' } },
    fetch: async (url) => {
      valores.consultas.push(url);
      return { ok: true, json: async () => ({ data: pagamentos }) };
    },
    console: { error() {} },
  });
  return { modulo, inscricao, parte, valores };
}

const pixRecebido = { id: 'pay_ficticio', status: 'RECEIVED', billingType: 'PIX', value: 49.9, checkoutSession: 'chk-teste', externalReference: 'referencia-teste_P1' };

test('Pix recebido sem webhook efetiva matrícula, caixa, contrato e e-mail uma vez', async () => {
  const { modulo, inscricao, parte, valores } = prepararConciliacao({ pagamentos: [pixRecebido] });
  const primeira = await modulo.reconciliarPagamentosProfetasMenores();
  assert.equal(primeira.regularizados, 1);
  assert.equal(primeira.falhas, 0);
  assert.equal(valores.consultas[0].href, 'https://api.asaas.com/v3/payments?checkoutSession=chk-teste&limit=10');
  assert.equal(inscricao.status, 'PAGO');
  assert.equal(parte.asaasPaymentId, pixRecebido.id);
  assert.equal(valores.caixa[0].status, 'ABERTO');
  assert.equal(valores.caixa[1].status, 'FECHADO');
  assert.equal(valores.entradas[0].valor, 49.9);
  assert.equal(valores.entradas[0].formaPagamento, 'PIX');
  assert.equal(valores.lancamentos[0].status, 'PAGO');
  assert.equal(valores.lancamentos[0].moeda, null);
  assert.equal(valores.matriculas[0].moeda, null);
  assert.equal(valores.itens.length, 3);
  const seguinte = await modulo.reconciliarPagamentosProfetasMenores();
  assert.equal(seguinte.regularizados, 0);
  await modulo.processarAsaasProfetasMenores(parte, 'PAYMENT_RECEIVED', pixRecebido.id);
  for (const chave of ['entradas', 'lancamentos', 'matriculas', 'contratos', 'emails']) assert.equal(valores[chave].length, 1);
  assert.deepEqual(valores.avisos.map((aviso) => aviso.usuarioId), [51, 52]);
  assert.ok(valores.avisos.every((aviso) => aviso.instituicaoId === 1 && aviso.tipo === 'PIX_MATRICULA_CONFIRMADO'));
});

test('Pix direto conferido gera o aviso só uma vez e somente após fechar o caixa', async () => {
  const { modulo, inscricao, parte, valores } = prepararConciliacao({ pagamentos: [] });
  Object.assign(parte, {
    tipoIntegracao: 'PIX_INSTITUCIONAL', asaasCheckoutId: null, contaRecebimentoId: 17,
    instituicaoRecebimentoId: 1, moedaRecebimento: 'BRL', pixChaveSnapshot: 'chave-de-teste',
  });
  const credito = {
    valor: 49.90, contaId: 17, instituicaoId: 1, responsavelId: 51,
    referencia: 'E1234567812345678TESTE1234567890',
  };
  await assert.rejects(() => modulo.confirmarPixInstitucionalProfetasMenores(parte, { ...credito, valor: 1 }));
  assert.equal(valores.avisos.length, 0);
  assert.equal((await modulo.confirmarPixInstitucionalProfetasMenores(parte, credito)).status, 'PAGO');
  await modulo.confirmarPixInstitucionalProfetasMenores(parte, credito);
  assert.equal(inscricao.matriculaGeradaId, 22);
  assert.equal(valores.entradas.length, 1);
  assert.deepEqual(valores.avisos.map((aviso) => aviso.usuarioId), [51, 52]);
});

test('cartão confirmado libera acesso antes do caixa e liquidação posterior não duplica matrícula, contrato, e-mail ou recebimento', async () => {
  const confirmado = { ...pixRecebido, billingType: 'CREDIT_CARD', status: 'CONFIRMED' };
  const pagamentos = [confirmado];
  const { modulo, inscricao, parte, valores } = prepararConciliacao({ pagamentos, formaSolicitada: 'CREDIT_CARD' });
  assert.equal((await modulo.reconciliarPagamentosProfetasMenores()).regularizados, 1);
  assert.equal(inscricao.status, 'PAGO');
  assert.equal(parte.status, 'AGUARDANDO_COMPENSACAO');
  assert.equal(valores.matriculas.length, 1);
  assert.equal(valores.contratos.length, 1);
  assert.equal(valores.emails.length, 1);
  assert.equal(valores.lancamentos[0].status, 'PAGO');
  assert.equal(valores.caixa.length, 0);
  assert.equal(valores.entradas.length, 0);
  await modulo.processarAsaasProfetasMenores(parte, 'PAYMENT_CONFIRMED', confirmado.id);
  assert.equal(valores.entradas.length, 0);
  pagamentos[0] = { ...confirmado, status: 'RECEIVED' };
  await modulo.reconciliarPagamentosProfetasMenores();
  assert.equal(parte.status, 'PAGO');
  assert.equal(valores.entradas[0].formaPagamento, 'CARTAO');
  assert.equal(valores.caixa[1].status, 'FECHADO');
  await modulo.processarAsaasProfetasMenores(parte, 'PAYMENT_RECEIVED', confirmado.id);
  for (const chave of ['entradas', 'lancamentos', 'matriculas', 'contratos', 'emails']) assert.equal(valores[chave].length, 1);
  assert.equal(valores.avisos.length, 0);
});

test('conciliação só registra recebimentos identificados e no valor contratado', async () => {
  const casos = [
    { pagamentos: [] },
    { pagamentos: [{ ...pixRecebido, status: 'PENDING' }] },
    { pagamentos: [{ ...pixRecebido, status: 'CONFIRMED' }] },
    { pagamentos: [{ ...pixRecebido, value: 50.9 }] },
    { pagamentos: [{ ...pixRecebido, externalReference: 'de-outra-oferta' }] },
    { pagamentos: [pixRecebido, { ...pixRecebido, id: 'pay_ambigua' }] },
  ];
  for (const caso of casos) {
    const { modulo, valores } = prepararConciliacao(caso);
    const resultado = await modulo.reconciliarPagamentosProfetasMenores();
    assert.equal(resultado.regularizados, 0);
    assert.equal(valores.entradas.length, 0);
    assert.equal(valores.matriculas.length, 0);
    assert.equal(valores.emails.length, 0);
    assert.equal(valores.avisos.length, 0);
  }
});

test('a conciliação desta oferta só é executada com Asaas de produção fora do Preview', async () => {
  for (const bloqueio of [{ modo: 'sandbox' }, { ambienteVercel: 'preview' }]) {
    const { modulo, valores } = prepararConciliacao({ ...bloqueio, pagamentos: [pixRecebido] });
    assert.equal((await modulo.reconciliarPagamentosProfetasMenores()).inspecionados, 0);
    assert.equal(valores.consultas.length, 0);
  }
});

test('a tarefa agendada exige autenticação antes de executar conciliação', async () => {
  const path = 'app/api/internal/financeiro/profetas-menores/reconciliar/route.ts';
  let executadas = 0;
  const { GET } = carregar(path, {
    'next/server': { NextResponse: { json: (content, options) => ({ content, ...options }) } },
    '@/lib/ibe/profetas-menores-compensacao': { reconciliarPagamentosProfetasMenores: async () => { executadas++; return { falhas: 0 }; } },
  }, { process: { env: { CRON_SECRET: 'segredo-de-teste' } } });
  assert.equal((await GET(new Request('https://example.invalid', { headers: {} }))).status, 401);
  assert.equal(executadas, 0);
  const req = new Request('https://example.invalid', { headers: { authorization: 'Bearer segredo-de-teste' } });
  assert.equal((await GET(req)).status, 200);
  assert.equal(executadas, 1);
  assert.ok(JSON.parse(readFileSync('vercel.json')).crons.some((job) => job.path === '/api/internal/financeiro/profetas-menores/reconciliar'));
});

function prepararRecuperacaoPix({ candidatos = 1, preview = false, falharEnvio = false } = {}) {
  const envios = [];
  const consultas = [];
  let reservado = false;
  const referencia = 'IBE_MATRICULA_PROFETAS_MENORES_00000000-0000-4000-8000-000000000001';
  const pagamento = { id: 'pix-teste', matriculaOnlineIbe: { email: 'aluno@example.invalid', externalReference: referencia } };
  const { POST } = carregar('app/api/ibe/profetas-menores/recuperar-pix/route.ts', {
    'next/server': { NextResponse: Response },
    '@/lib/prisma': { prisma: {
      matriculaOnlineIbePagamento: {
        findMany: async (consulta) => {
          consultas.push(consulta);
          return Array.from({ length: candidatos }, () => pagamento);
        },
      },
      $executeRaw: async () => {
        if (reservado) return 0;
        reservado = true;
        return 1;
      },
    } },
    '@/lib/email': { enviarEmailRecuperacaoPixProfetasMenores: async (dados) => {
      envios.push(dados);
      if (falharEnvio) throw new Error('Falha simulada');
    } },
    '@/lib/financeiro/pix-checkout-institucional': { TIPO_PIX_INSTITUCIONAL: 'PIX_INSTITUCIONAL' },
    '@/lib/ibe/profetas-menores-oferta': regras(),
    '@/lib/ibe/profetas-menores-inscricao': { validarCpfProfetasMenores: (cpf) => cpf === '12345678909' },
  }, { process: { env: { IBE_INSTITUICAO_ID: '1', VERCEL_ENV: preview ? 'preview' : 'production' } }, console: { error() {} } });
  const chamada = (dados = { email: ' Aluno@Example.Invalid ', cpf: '123.456.789-09' }) => POST(new Request(
    'https://example.invalid/api/ibe/profetas-menores/recuperar-pix',
    { method: 'POST', body: JSON.stringify(dados) },
  ));
  return { chamada, envios, consultas, referencia };
}

test('Pix perdido recupera o pedido vigente por e-mail com CPF e e-mail da mesma inscrição', async () => {
  const { chamada, envios, consultas, referencia } = prepararRecuperacaoPix();
  const resposta = await chamada();
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { ok: true });
  const filtro = consultas[0].where;
  assert.equal(filtro.matriculaOnlineIbe.cpf, '12345678909');
  assert.equal(filtro.matriculaOnlineIbe.email, 'aluno@example.invalid');
  assert.equal(filtro.matriculaOnlineIbe.instituicaoId, 1);
  assert.equal(filtro.instituicaoRecebimentoId, 1);
  assert.equal(filtro.tipoIntegracao, 'PIX_INSTITUCIONAL');
  assert.equal(filtro.status, 'AGUARDANDO_PAGAMENTO');
  assert.equal(filtro.matriculaOnlineIbe.status, 'AGUARDANDO_PAGAMENTO');
  assert.ok(filtro.expiraEm.gt instanceof Date);
  assert.equal(filtro.pixEndToEndId, null);
  assert.equal(envios.length, 1);
  assert.equal(envios[0].email, 'aluno@example.invalid');
  assert.equal(envios[0].linkPagamento, 'https://www.phanyx.com.br/ibe/matricula/pagamento/' + referencia);
});

test('Pix sem pedido elegível ou com pedidos ambíguos tem a mesma resposta pública', async () => {
  for (const candidatos of [0, 2]) {
    const { chamada, envios } = prepararRecuperacaoPix({ candidatos });
    const resposta = await chamada();
    assert.equal(resposta.status, 200);
    assert.deepEqual(await resposta.json(), { ok: true });
    assert.equal(envios.length, 0);
  }
});

test('Pix limita envios simultâneos do mesmo pedido e preserva a trava em falhas de SMTP', async () => {
  const { chamada, envios } = prepararRecuperacaoPix({ falharEnvio: true });
  const respostas = await Promise.all([chamada(), chamada(), chamada()]);
  assert.ok(respostas.every((r) => r.status === 200));
  assert.equal(envios.length, 1);
});

test('Pix recusa dados inválidos e não dispara e-mail no Preview', async () => {
  const preview = prepararRecuperacaoPix({ preview: true });
  assert.deepEqual(await (await preview.chamada()).json(), { ok: true });
  assert.equal(preview.envios.length, 0);
  assert.equal(preview.consultas.length, 0);
  const producao = prepararRecuperacaoPix();
  assert.equal((await producao.chamada({ email: 'aluno@example.invalid', cpf: '000.000.000-00' })).status, 400);
  assert.equal(producao.consultas.length, 0);
});
