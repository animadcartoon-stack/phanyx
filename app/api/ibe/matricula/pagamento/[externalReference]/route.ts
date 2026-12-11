import { moedaCheckoutIbeCompativel } from "@/lib/financeiro/moeda-checkout-ibe";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lerPrecoIntegralOnline } from "@/lib/matriculas/preco-integral-curso";
import { OFERTA_PROFETAS_MENORES as oferta, ofertaProfetasMenoresAberta } from "@/lib/ibe/profetas-menores-oferta";
import { ErroInscricaoProfetasMenores, reservarVagaProfetasMenores } from "@/lib/ibe/profetas-menores-inscricao";

import { origemHistoricaAutorizada, resolverCheckoutRecebimento } from "@/lib/financeiro/checkout-recebimento";
import { destinoPix, TIPO_PIX_INSTITUCIONAL } from "@/lib/financeiro/pix-checkout-institucional";
import { idRecebedorPixOpenFinance } from "@/lib/financeiro/pluggy-pix";
import { prepararPixOpenFinanceProfetasMenores } from "@/lib/ibe/profetas-menores-pix-open-finance";
import { consultarHashCarteiraProducao } from "@/lib/financeiro/carteira-asaas-producao";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const ASAAS_API_URL =
  process.env.ASAAS_ENV === "production"
    ? "https://api.asaas.com/v3"
    : "https://api-sandbox.asaas.com/v3";

const ASAAS_API_KEY = process.env.ASAAS_API_KEY;

type RouteContext = {
  params: {
    externalReference: string;
  };
};

type ModoPagamento =
  | "UNICO"
  | "DUAS_FORMAS";

type FormaPagamento =
  | "PIX"
  | "CREDIT_CARD"
  | "BOLETO"
  | "DEBIT_CARD";

type PartePagamento = {
  ordem: number;
  forma: FormaPagamento;
  valor: number;
};

type RecursoAsaas = {
  ordem: number;
  forma: FormaPagamento;
  valor: number;

  tipoIntegracao:
    | "CHECKOUT"
    | "COBRANCA";

  externalReference: string;
  urlPagamento: string;

  asaasCheckoutId: string | null;
  asaasPaymentId: string | null;
  billingTypeAsaas: string | null;

  expiraEm: Date | null;
};

const FORMAS_VALIDAS =
  new Set<FormaPagamento>([
    "PIX",
    "CREDIT_CARD",
    "BOLETO",
    "DEBIT_CARD",
  ]);

function obterExternalReference(
  params: RouteContext["params"]
) {
  return decodeURIComponent(
    String(
      params.externalReference || ""
    )
  ).trim();
}

function obterMensagemErroAsaas(
  resposta: any,
  mensagemPadrao: string
) {
  return (
    resposta?.errors?.[0]?.description ||
    resposta?.error ||
    mensagemPadrao
  );
}

function obterHeadersAsaas(token: string) {

  if (!token) {
    throw new Error(
      "ASAAS_API_KEY não configurada."
    );
  }

  return {
    accept: "application/json",
    "Content-Type": "application/json",
    access_token: token,
    "User-Agent": "PHANYX/1.0",
  };
}

function normalizarPartes(
  valor: unknown
): PartePagamento[] {
  if (!Array.isArray(valor)) {
    return [];
  }

  const partes: PartePagamento[] = [];

  for (const item of valor) {
    const ordem = Number(item?.ordem);

    const forma = String(
      item?.forma || ""
    )
      .trim()
      .toUpperCase() as FormaPagamento;

    const valorParte = Number(
      item?.valor
    );

    if (
      !Number.isInteger(ordem) ||
      ordem < 1 ||
      ordem > 2 ||
      !FORMAS_VALIDAS.has(forma) ||
      !Number.isFinite(valorParte)
    ) {
      continue;
    }

    partes.push({
      ordem,
      forma,
      valor: Number(
        valorParte.toFixed(2)
      ),
    });
  }

  return partes.sort(
    (a, b) => a.ordem - b.ordem
  );
}

function dataDaquiDias(
  quantidadeDias: number
) {
  const data = new Date();

  data.setDate(
    data.getDate() + quantidadeDias
  );

  return data;
}

async function obterOuCriarClienteAsaas({
  credencial,
  nome,
  email,
  whatsapp,
  cpf,
}: {
  credencial: { base: string; token: string };
  nome: string;
  email: string;
  whatsapp: string;
  cpf: string;
}) {
  const url = new URL(
    `${credencial.base}/customers`
  );

  url.searchParams.set(
    "cpfCnpj",
    cpf
  );

  url.searchParams.set(
    "limit",
    "1"
  );

  const consultaRes = await fetch(
    url.toString(),
    {
      method: "GET",
          redirect: "error",
      headers: obterHeadersAsaas(credencial.token),
      cache: "no-store",
    }
  );

  const consulta =
    await consultaRes
      .json()
      .catch(() => null);

  if (!consultaRes.ok) {
    throw new Error(
      obterMensagemErroAsaas(
        consulta,
        "Erro ao consultar cliente no Asaas."
      )
    );
  }

  const clienteExistente =
    Array.isArray(consulta?.data)
      ? consulta.data[0]
      : null;

  const dadosCliente = {
    name: nome,
    email,
    mobilePhone: whatsapp,
    cpfCnpj: cpf,

    externalReference:
      `IBE_CLIENTE_${cpf}`,

    /*
     * Evita que a criação da cobrança
     * envie e-mails automáticos inesperados.
     */
    notificationDisabled: true,
  };

  if (clienteExistente?.id) {
    const clienteId = String(
      clienteExistente.id
    );

    const atualizacaoRes =
      await fetch(
        `${credencial.base}/customers/${clienteId}`,
        {
          method: "PUT",
          redirect: "error",
          headers:
            obterHeadersAsaas(credencial.token),

          body: JSON.stringify(
            dadosCliente
          ),
        }
      );

    const atualizacao =
      await atualizacaoRes
        .json()
        .catch(() => null);

    if (!atualizacaoRes.ok) {
      throw new Error(
        obterMensagemErroAsaas(
          atualizacao,
          "Erro ao atualizar cliente no Asaas."
        )
      );
    }

    return clienteId;
  }

    const clienteRes = await fetch(
    `${credencial.base}/customers`,
    {
      method: "POST",
          redirect: "error",
      headers: obterHeadersAsaas(credencial.token),
      body: JSON.stringify(
        dadosCliente
      ),
    }
  );

  const cliente =
    await clienteRes
      .json()
      .catch(() => null);

  if (
    !clienteRes.ok ||
    !cliente?.id
  ) {
    throw new Error(
      obterMensagemErroAsaas(
        cliente,
        "Erro ao criar cliente no Asaas."
      )
    );
  }

  return String(cliente.id);
}

class CheckoutProfetasRecusado extends Error {}

async function criarRecursoAsaas({
  credencial,
  parte,
  matriculaExternalReference,
  quantidadePartes,
  clienteAsaasId,
  origin,
  pacoteProfetas,
}: {
  credencial: { base: string; token: string };
  parte: PartePagamento;
  matriculaExternalReference: string;
  quantidadePartes: number;
  clienteAsaasId: string | null;
  origin: string;
  pacoteProfetas: boolean;
}): Promise<RecursoAsaas> {
  const externalReference =
    `${matriculaExternalReference}_P${parte.ordem}`;

  const paginaRetorno =
    `${origin}/ibe/matricula/pagamento/` +
    `${encodeURIComponent(
      matriculaExternalReference
    )}`;

  const successUrl =
    `${paginaRetorno}` +
    `?retorno=sucesso` +
    `&parte=${parte.ordem}`;

  const cancelUrl =
    `${paginaRetorno}` +
    `?retorno=cancelado` +
    `&parte=${parte.ordem}`;

  const expiredUrl =
    `${paginaRetorno}` +
    `?retorno=expirado` +
    `&parte=${parte.ordem}`;

  /*
   * Pix e crédito usam o Checkout.
   * Apenas abrir o Checkout não confirma
   * nem recebe o pagamento.
   */
  if (
    parte.forma === "PIX" ||
    parte.forma === "CREDIT_CARD"
  ) {
    const payload: Record<
      string,
      unknown
    > = {
      billingTypes: [
        parte.forma,
      ],

      chargeTypes:
        parte.forma === "CREDIT_CARD" && !pacoteProfetas
          ? [
              "DETACHED",
              "INSTALLMENT",
            ]
          : ["DETACHED"],

      minutesToExpire: pacoteProfetas ? oferta.minutosCheckout : 60,

      externalReference,

      callback: {
        successUrl,
        cancelUrl,
        expiredUrl,
      },

      items: [
        {
          name:
            quantidadePartes === 2
              ? `Matrícula online IBE — parte ${parte.ordem}`
              : "Matrícula online IBE",

          description:
            pacoteProfetas ? oferta.curso : "Bacharel Livre em Teologia",

          quantity: 1,
          value: parte.valor,
        },
      ],
    };

    if (
      parte.forma === "CREDIT_CARD" && !pacoteProfetas
    ) {
      payload.installment = {
        maxInstallmentCount: 12,
      };
    }

    const checkoutRes =
      await fetch(
        `${credencial.base}/checkouts`,
        {
          method: "POST",
          redirect: "error",
          ...(pacoteProfetas && { signal: AbortSignal.timeout(12_000) }),
          headers:
            obterHeadersAsaas(credencial.token),

          body: JSON.stringify(
            payload
          ),
        }
      );

    const checkout =
      await checkoutRes
        .json()
        .catch(() => null);

    if (pacoteProfetas && [400, 401, 403, 404, 422, 429].includes(checkoutRes.status)) {
      throw new CheckoutProfetasRecusado("O Asaas recusou a criação do checkout.");
    }
    if (
      !checkoutRes.ok ||
      !checkout?.id
    ) {
      throw new Error(
        obterMensagemErroAsaas(
          checkout,
          `Erro ao criar a parte ${parte.ordem} no Checkout Asaas.`
        )
      );
    }

    const checkoutId = String(
      checkout.id
    );

    const urlPagamentoInformada =
      typeof checkout.link ===
        "string" &&
      checkout.link.trim()
        ? checkout.link.trim()
        : `https://asaas.com/checkoutSession/show?id=${encodeURIComponent(
            checkoutId
          )}`;

    const hostAsaas = credencial.base.includes("api-sandbox.") ? "sandbox.asaas.com" : "asaas.com";
    const urlProfetas = new URL(`https://${hostAsaas}/checkoutSession/show`);
    urlProfetas.searchParams.set("id", checkoutId);
    const linkAsaas = URL.canParse(urlPagamentoInformada) ? new URL(urlPagamentoInformada) : null;
    const urlPagamento = pacoteProfetas && (!linkAsaas || linkAsaas.protocol !== "https:" || ![hostAsaas, `www.${hostAsaas}`].includes(linkAsaas.hostname))
      ? urlProfetas.href
      : urlPagamentoInformada;

    return {
      ordem: parte.ordem,
      forma: parte.forma,
      valor: parte.valor,

      tipoIntegracao: "CHECKOUT",

      externalReference,
      urlPagamento,

      asaasCheckoutId:
        checkoutId,

      asaasPaymentId: null,
      billingTypeAsaas: null,

      expiraEm: new Date(
        Date.now() +
          (pacoteProfetas ? oferta.minutosCheckout : 60) * 60 * 1000
      ),
    };
  }

  if (!clienteAsaasId) {
    throw new Error(
      "Não foi possível identificar o cliente para gerar a cobrança."
    );
  }

  const vencimento =
    dataDaquiDias(3);

  const dueDate =
    vencimento
      .toISOString()
      .slice(0, 10);

  /*
   * O Asaas não permite criar uma cobrança
   * usando DEBIT_CARD como billingType.
   *
   * Uma fatura CREDIT_CARD pode apresentar
   * a opção de cartão de débito ao pagador.
   */
  const billingType =
    parte.forma === "BOLETO"
      ? "BOLETO"
      : "CREDIT_CARD";

  const pagamentoRes = await fetch(
    `${credencial.base}/payments`,
    {
      method: "POST",
          redirect: "error",
      headers: obterHeadersAsaas(credencial.token),

      body: JSON.stringify({
        customer: clienteAsaasId,
        billingType,

        value: parte.valor,
        dueDate,

        description:
          quantidadePartes === 2
            ? `Matrícula online IBE - parte ${parte.ordem}`
            : "Matrícula online IBE - Bacharel Livre em Teologia",

        externalReference,

        callback: {
          successUrl,
          autoRedirect: true,
        },
      }),
    }
  );

  const pagamento =
    await pagamentoRes
      .json()
      .catch(() => null);

  if (
    !pagamentoRes.ok ||
    !pagamento?.id
  ) {
    throw new Error(
      obterMensagemErroAsaas(
        pagamento,
        `Erro ao criar a cobrança da parte ${parte.ordem}.`
      )
    );
  }

  const urlPagamento = String(
    pagamento.invoiceUrl ||
      pagamento.bankSlipUrl ||
      ""
  ).trim();

  if (!urlPagamento) {
    throw new Error(
      `A parte ${parte.ordem} foi criada, mas o Asaas não retornou o link de pagamento.`
    );
  }

  return {
    ordem: parte.ordem,
    forma: parte.forma,
    valor: parte.valor,

    tipoIntegracao: "COBRANCA",

    externalReference,
    urlPagamento,

    asaasCheckoutId: null,

    asaasPaymentId: String(
      pagamento.id
    ),

    billingTypeAsaas:
      billingType,

    expiraEm: vencimento,
  };
}

async function cancelarRecursosAsaas(
  recursos: RecursoAsaas[], credencial: { base: string; token: string }
) {
  for (
    const recurso of [...recursos].reverse()
  ) {
    try {
      if (recurso.asaasCheckoutId) {
        await fetch(
          `${credencial.base}/checkouts/${recurso.asaasCheckoutId}/cancel`,
          {
            method: "POST",
          redirect: "error",
            headers:
              obterHeadersAsaas(credencial.token),
          }
        );

        continue;
      }

      if (recurso.asaasPaymentId) {
        await fetch(
          `${credencial.base}/payments/${recurso.asaasPaymentId}`,
          {
            method: "DELETE",
          redirect: "error",
            headers:
              obterHeadersAsaas(credencial.token),
          }
        );
      }
    } catch (error) {
      console.error(
        "Erro ao cancelar recurso Asaas:",
        error
      );
    }
  }
}

export async function GET(
  _req: Request,
  { params }: RouteContext
) {
  try {
    const externalReference =
      obterExternalReference(params);

    if (
      !externalReference ||
      !externalReference.startsWith(
        "IBE_MATRICULA_"
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Referência de matrícula inválida.",
        },
        { status: 400 }
      );
    }

    const preMatricula =
      await prisma.matriculaOnlineIbe.findUnique({
        where: {
          externalReference,
        },

        select: {
          externalReference: true,
          instituicaoId: true,
          origem: true,
          emailAcessoEnviadoEm: true,
          vencimentoEscolhido: true,
          nome: true,
          email: true,

          valorTotal: true,
          valorPago: true,

          status: true,
          modoPagamento: true,
          quantidadePartes: true,
          createdAt: true,

          pagamentos: {
            orderBy: {
              ordem: "asc",
            },

            select: {
              ordem: true,
              formaSolicitada: true,
              billingTypeAsaas: true,
              tipoIntegracao: true,

              valor: true,
              status: true,

              checkoutUrl: true,
              expiraEm: true,
              pagoEm: true,
              pixTipoSnapshot: true, pixChaveSnapshot: true, pixTitularSnapshot: true, pixBancoSnapshot: true,
            },
          },
        },
      });

    if (!preMatricula) {
      return NextResponse.json(
        {
          error:
            "Pré-matrícula não encontrada.",
        },
        { status: 404 }
      );
    }

    const padroes = preMatricula.origem === oferta.origem && preMatricula.instituicaoId && !preMatricula.pagamentos.length
      ? await prisma.contaFinanceiraInstituicao.findMany({where:{instituicaoId:preMatricula.instituicaoId,padraoRecebimentos:true},take:2}) : [];
    const contaManual = padroes.length === 1 && padroes[0].provedor === "MANUAL";
    const pixOpenFinance = contaManual && Boolean(padroes[0].contaExternaId?.startsWith("pluggy:"));
    const pixDireto = contaManual && !pixOpenFinance;
    const valorTotal = Number(
      preMatricula.valorTotal || 0
    );

    const valorPago = Number(
      preMatricula.valorPago || 0
    );

    const saldoRestante = Math.max(
      0,
      Number(
        (
          valorTotal -
          valorPago
        ).toFixed(2)
      )
    );

    return NextResponse.json({
      matricula: {
        externalReference:
          preMatricula.externalReference,

        nome: preMatricula.nome,
        ...(preMatricula.origem === oferta.origem ? {
          curso: oferta.curso,
          ofertaAberta: ofertaProfetasMenoresAberta(),
          acessoEnviado: Boolean(preMatricula.emailAcessoEnviadoEm),
          pixDireto,
          pixOpenFinance,
        } : { email: preMatricula.email }),

        valorTotal,
        valorPago,
        saldoRestante,

        status: preMatricula.origem === oferta.origem && preMatricula.status === "PREPARANDO_PAGAMENTO" &&
          preMatricula.vencimentoEscolhido && preMatricula.vencimentoEscolhido.getTime() <= Date.now()
          ? "EXPIRADO"
          : preMatricula.status,

        modoPagamento:
          preMatricula.modoPagamento,

        quantidadePartes:
          preMatricula.quantidadePartes,

        criadaEm:
          preMatricula.createdAt,
      },

      pagamentos:
        preMatricula.pagamentos.map(
          (pagamento) => ({
            ordem:
              pagamento.ordem,

            forma:
              pagamento.formaSolicitada,

            billingTypeAsaas:
              pagamento.billingTypeAsaas,

            tipoIntegracao:
              pagamento.tipoIntegracao,

            valor: Number(
              pagamento.valor || 0
            ),

            status:
              pagamento.status,

            urlPagamento:
              pagamento.checkoutUrl,

            expiraEm:
              pagamento.expiraEm,

            pagoEm:
              pagamento.pagoEm,
            ...(pagamento.tipoIntegracao===TIPO_PIX_INSTITUCIONAL && pagamento.status==="AGUARDANDO_PAGAMENTO" && pagamento.expiraEm && pagamento.expiraEm.getTime()>Date.now() ? {pixInstitucional:{tipo:pagamento.pixTipoSnapshot,chave:pagamento.pixChaveSnapshot,titular:pagamento.pixTitularSnapshot,banco:pagamento.pixBancoSnapshot}} : {}),
          })
        ),
    },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error: unknown) {
    console.error(
      "Erro ao consultar pagamentos da matrícula IBE:",
      error
    );

    const mensagem =
      error instanceof Error
        ? error.message
        : "Erro ao consultar os pagamentos.";

    return NextResponse.json(
      {
        error: mensagem,
      },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: RouteContext
) {
  const recursosCriados:
    RecursoAsaas[] = [];

  let preMatriculaId:
    string | null = null;
  let pacoteProfetas = false;
  let checkoutProfetasTentado = false;
  let recebimento: Awaited<ReturnType<typeof resolverCheckoutRecebimento>> | null = null;

  try {
    if (!ASAAS_API_KEY) {
      return NextResponse.json(
        {
          error:
            "ASAAS_API_KEY não configurada.",
        },
        { status: 500 }
      );
    }

    const externalReference =
      obterExternalReference(params);

    if (
      !externalReference ||
      !externalReference.startsWith(
        "IBE_MATRICULA_"
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Referência de matrícula inválida.",
        },
        { status: 400 }
      );
    }

    const body = await req.json();

    const modoPagamento:
      ModoPagamento =
      body?.modoPagamento ===
      "DUAS_FORMAS"
        ? "DUAS_FORMAS"
        : "UNICO";

    const partesInformadas =
      normalizarPartes(
        body?.partesPagamento ??
          body?.partes
      );

    const preMatricula =
      await prisma.matriculaOnlineIbe.findUnique({
        where: {
          externalReference,
        },

        include: {
          pagamentos: true,
        },
      });

    if (!preMatricula) {
      return NextResponse.json(
        {
          error:
            "Pré-matrícula não encontrada.",
        },
        { status: 404 }
      );
    }

    if (!moedaCheckoutIbeCompativel(preMatricula.moeda)) return NextResponse.json({ error: "Moeda não homologada para este checkout.", codigo: "MOEDA_CHECKOUT_NAO_HOMOLOGADA" }, { status: 409 });
    pacoteProfetas = preMatricula.origem === oferta.origem;
    if (!pacoteProfetas) preMatriculaId = preMatricula.id;

    if (
      preMatricula.status === "PAGO"
    ) {
      return NextResponse.json(
        {
          error:
            "Esta matrícula já está paga.",
        },
        { status: 409 }
      );
    }

    if (
      preMatricula.pagamentos.length >
        0 ||
      preMatricula.quantidadePartes > 0
    ) {
      return NextResponse.json(
        {
          error:
            "As formas de pagamento desta matrícula já foram preparadas.",

          jaPreparado: true,
        },
        { status: 409 }
      );
    }

    const total = Number(
      preMatricula.valorTotal || 0
    );

    if (
      !Number.isFinite(total) ||
      total <= 0
    ) {
      return NextResponse.json(
        {
          error:
            "O valor da matrícula é inválido.",
        },
        { status: 400 }
      );
    }

    const parte1 =
      partesInformadas.find(
        (parte) =>
          parte.ordem === 1
      );

    if (!parte1) {
      return NextResponse.json(
        {
          error:
            "Selecione a primeira forma de pagamento.",
        },
        { status: 400 }
      );
    }

    if (pacoteProfetas && (
      modoPagamento !== "UNICO" || partesInformadas.length !== 1 ||
      (parte1.forma !== "PIX" && parte1.forma !== "CREDIT_CARD") ||
      !(preMatricula.precoIntegralContratado
        ? lerPrecoIntegralOnline(preMatricula.precoIntegralContratado, total)
        : total === oferta.precoCentavos / 100)
    )) {
      throw new ErroInscricaoProfetasMenores("Selecione Pix ou cartão de crédito à vista para pagar o valor integral.", 400);
    }

    let partesSeguras:
      PartePagamento[];

    if (modoPagamento === "UNICO") {
      partesSeguras = [
        {
          ordem: 1,
          forma: parte1.forma,
          valor: Number(
            total.toFixed(2)
          ),
        },
      ];
    } else {
      const parte2 =
        partesInformadas.find(
          (parte) =>
            parte.ordem === 2
        );

      if (!parte2) {
        return NextResponse.json(
          {
            error:
              "Selecione a segunda forma de pagamento.",
          },
          { status: 400 }
        );
      }

      const valorPrimeiraParte =
        Number(
          parte1.valor.toFixed(2)
        );

      const valorSegundaParte =
        Number(
          (
            total -
            valorPrimeiraParte
          ).toFixed(2)
        );

      if (
        valorPrimeiraParte < 1 ||
        valorSegundaParte < 1
      ) {
        return NextResponse.json(
          {
            error:
              "Cada parte precisa ter pelo menos R$ 1,00.",
          },
          { status: 400 }
        );
      }

      partesSeguras = [
        {
          ordem: 1,
          forma: parte1.forma,
          valor:
            valorPrimeiraParte,
        },
        {
          ordem: 2,
          forma: parte2.forma,
          valor:
            valorSegundaParte,
        },
      ];
    }

    /*
     * Impede dois cliques simultâneos de
     * criarem pagamentos duplicados.
     */
    if (!preMatricula.instituicaoId) {
      return NextResponse.json({ codigo: "MATRICULA_SEM_INSTITUICAO", error: "Solicite um novo link de matrícula à instituição." }, { status: 409 });
    }
    try {
      let contaProfetasId: number | null = null;
      if(pacoteProfetas){
        if(process.env.VERCEL_ENV==="preview")return NextResponse.json({error:"Esta prévia não recebe pagamentos."},{status:403});
        const padroes=await prisma.contaFinanceiraInstituicao.findMany({where:{instituicaoId:preMatricula.instituicaoId,padraoRecebimentos:true},take:2});
        if(padroes.length!==1)return NextResponse.json({error:"A instituição precisa definir uma única conta padrão."},{status:409});
        const conta=padroes[0];
        contaProfetasId=conta.id;
        if(conta.provedor==="MANUAL"){
          if(parte1.forma!=="PIX")return NextResponse.json({error:"Esta instituição disponibiliza somente PIX direto no momento."},{status:400});
          const recebedorOpenFinance = idRecebedorPixOpenFinance(conta.contaExternaId);
          if (recebedorOpenFinance) {
            await prepararPixOpenFinanceProfetasMenores(preMatricula, conta, recebedorOpenFinance);
            return NextResponse.json({ ok: true, modoPagamento: "UNICO", quantidadePartes: 1 });
          }
          if(!destinoPix(conta,preMatricula.instituicaoId))return NextResponse.json({error:"A instituição ainda precisa configurar a chave PIX da conta padrão."},{status:409});
          await reservarVagaProfetasMenores(preMatricula,{id:conta.id,updatedAt:conta.updatedAt});
          return NextResponse.json({ok:true,modoPagamento:"UNICO",quantidadePartes:1});
        }
        // Novos pagamentos de Profetas Menores nunca podem usar a carteira comercial.
        // Sem identidade confirmada e carteira independente, bloqueia a emissão.
        if(conta.provedor!=="ASAAS" || !conta.identidadeCarteiraVerificada || !conta.conexaoVerificadaEm)throw Error("CONTA_INSTITUCIONAL_NAO_VERIFICADA");

      }
      const transicaoHistorica = !pacoteProfetas && origemHistoricaAutorizada(preMatricula.instituicaoId, preMatricula.origem, Number(process.env.IBE_INSTITUICAO_ID || 0));
      recebimento = await resolverCheckoutRecebimento(preMatricula.instituicaoId, ASAAS_API_KEY, ASAAS_API_URL, pacoteProfetas, transicaoHistorica);
      if(pacoteProfetas){
        if(recebimento.id==null || recebimento.id!==contaProfetasId || recebimento.instituicaoId!==preMatricula.instituicaoId)throw Error("ROTA_INSTITUCIONAL_OBRIGATORIA");
        const [carteiraComercial,carteiraEfetiva]=await Promise.all([consultarHashCarteiraProducao({base:ASAAS_API_URL,token:ASAAS_API_KEY}),consultarHashCarteiraProducao(recebimento)]);
        if(carteiraComercial===carteiraEfetiva)throw Error("CARTEIRA_COMERCIAL_NAO_PERMITIDA");
      }
    } catch (erroRecebimento) {
      if(erroRecebimento instanceof ErroInscricaoProfetasMenores)throw erroRecebimento;
      return NextResponse.json({ codigo: "CHECKOUT_REQUER_CONFIGURACAO", error: "A conta de recebimento da instituição precisa ser verificada ou migrada. Nenhuma cobrança foi criada." }, { status: 409 });
    }
    if (pacoteProfetas) {
      await reservarVagaProfetasMenores(preMatricula);
      preMatriculaId = preMatricula.id;
    } else {
      const bloqueio =
        await prisma.matriculaOnlineIbe.updateMany({
          where: {
            id: preMatricula.id,
            quantidadePartes: 0,

            status:
              "AGUARDANDO_ESCOLHA_PAGAMENTO",
          },

          data: {
            status:
              "PREPARANDO_PAGAMENTO",

            modoPagamento,

            quantidadePartes:
              partesSeguras.length,
          },
        });

      if (bloqueio.count !== 1) {
        return NextResponse.json(
          {
            error:
              "Os pagamentos desta matrícula já estão sendo preparados.",
          },
          { status: 409 }
        );
      }
    }

    const precisaCliente =
      partesSeguras.some(
        (parte) =>
          parte.forma === "BOLETO" ||
          parte.forma ===
            "DEBIT_CARD"
      );

    let clienteAsaasId:
      string | null = null;

    if (precisaCliente) {
      const cpf = String(
        preMatricula.cpf || ""
      ).replace(/\D/g, "");

      if (cpf.length !== 11) {
        throw new Error(
          "O CPF da pré-matrícula é inválido."
        );
      }

      clienteAsaasId =
        await obterOuCriarClienteAsaas({
          credencial: recebimento,
          nome:
            preMatricula.nome,

          email:
            preMatricula.email,

          whatsapp: String(
            preMatricula.whatsapp || ""
          ).replace(/\D/g, ""),

          cpf,
        });
    }

    const origin = pacoteProfetas && process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : pacoteProfetas && process.env.NEXT_PUBLIC_APP_URL
        ? new URL(process.env.NEXT_PUBLIC_APP_URL).origin
        : new URL(req.url).origin;

    for (const parte of partesSeguras) {
      checkoutProfetasTentado = pacoteProfetas;
      const recurso =
        await criarRecursoAsaas({
          credencial: recebimento,
          parte,

          matriculaExternalReference:
            externalReference,

          quantidadePartes:
            partesSeguras.length,

          clienteAsaasId,

          origin,
          pacoteProfetas,
        });

      recursosCriados.push(
        recurso
      );
    }

    const rotaRecebimento = recebimento;
    await prisma.$transaction([
      prisma
        .matriculaOnlineIbePagamento
        .createMany({
          data:
            recursosCriados.map(
              (recurso) => ({
                matriculaOnlineIbeId:
                  preMatricula.id,
                instituicaoRecebimentoId: rotaRecebimento.instituicaoId,
                contaRecebimentoId: rotaRecebimento.id,
                moedaRecebimento: rotaRecebimento.moeda,

                ordem:
                  recurso.ordem,

                tipoIntegracao:
                  recurso.tipoIntegracao,

                formaSolicitada:
                  recurso.forma,

                billingTypeAsaas:
                  recurso
                    .billingTypeAsaas,

                valor:
                  recurso.valor,

                status:
                  "AGUARDANDO_PAGAMENTO",

                externalReference:
                  recurso
                    .externalReference,

                asaasCheckoutId:
                  recurso
                    .asaasCheckoutId,

                asaasPaymentId:
                  recurso
                    .asaasPaymentId,

                checkoutUrl:
                  recurso.urlPagamento,

                expiraEm:
                  recurso.expiraEm,
              })
            ),
        }),

      prisma.matriculaOnlineIbe.update({
        where: {
          id: preMatricula.id,
        },

        data: {
          status:
            "AGUARDANDO_PAGAMENTO",

          modoPagamento,

          quantidadePartes:
            partesSeguras.length,

          asaasPaymentId:
            recursosCriados.find(
              (recurso) =>
                recurso.asaasPaymentId
            )?.asaasPaymentId ||
            null,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,

      modoPagamento,

      quantidadePartes:
        partesSeguras.length,

      pagamentos:
        recursosCriados.map(
          (recurso) => ({
            ordem:
              recurso.ordem,

            forma:
              recurso.forma,

            valor:
              recurso.valor,

            urlPagamento:
              recurso.urlPagamento,
          })
        ),
    });
  } catch (error: unknown) {
    if (error instanceof ErroInscricaoProfetasMenores) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (pacoteProfetas) {
      console.error("Falha ao preparar o Checkout Asaas de Profetas Menores.", error instanceof Error ? error.name : "Erro desconhecido");
    } else console.error(
      "Erro ao preparar pagamentos da matrícula IBE:",
      error
    );

    if (recebimento) await cancelarRecursosAsaas(recursosCriados, recebimento);

    // Quando o Asaas pode ter recebido a solicitação, a reserva só é liberada após o prazo.
    if (preMatriculaId && (!checkoutProfetasTentado || error instanceof CheckoutProfetasRecusado)) {
      try {
        await prisma.matriculaOnlineIbe.updateMany({
          where: {
            id: preMatriculaId,

            status:
              "PREPARANDO_PAGAMENTO",
          },

          data: {
            status:
              "AGUARDANDO_ESCOLHA_PAGAMENTO",

            modoPagamento:
              "NAO_DEFINIDO",

            quantidadePartes: 0,
          },
        });
      } catch (rollbackError) {
        console.error(
          "Erro ao desfazer preparação de pagamento:",
          rollbackError
        );
      }
    }

    const mensagem = pacoteProfetas
      ? "Não foi possível abrir o pagamento no Asaas. Se o erro persistir, procure a secretaria do IBE."
      : error instanceof Error ? error.message : "Erro ao preparar os pagamentos.";

    return NextResponse.json(
      {
        error: mensagem,
      },
      { status: 500 }
    );
  }
}
