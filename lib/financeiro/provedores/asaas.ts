import "server-only";
import { baseOficialAsaas, exigirMesmaCredencial, identidadeAptaParaEmissao } from "../credencial-emissao-asaas";
import { configuracaoConsultaAsaas, consultarContaAsaas } from "../verificar-conexao-asaas";
import { identidadeCarteira } from "../identidade-conta-asaas";

import { limiteDescontoPontualidade } from "../desconto-pontualidade";

import {
  descriptografarCredencial,
} from "@/lib/crypto-credenciais";

import type {
  ConfiguracaoProvedorFinanceiro,
  CancelarBoletoFinanceiroInput,
  CriarBoletoFinanceiroInput,
  CriarBoletoFinanceiroResult,
  CriarClienteFinanceiroInput,
  CriarClienteFinanceiroResult,
  ProvedorFinanceiro,
} from "./types";

type CredenciaisAsaas = {
  apiKey: string;
  baseUrl?: string;
};

type AsaasCustomerResponse = {
  id: string;
  name?: string;
  email?: string;
};

type AsaasPaymentResponse = {
  id: string;
  customer?: string;
  billingType?: string;
  value?: number;
  clientPaymentDate?: string | null;
  paymentDate?: string | null;
  discount?: { type?: string; value?: number; dueDateLimitDays?: number } | null;
  status?: string;
  invoiceUrl?: string;
  bankSlipUrl?: string;
  externalReference?: string;
  deleted?: boolean;
  subscription?: string | null;
  installment?: string | null;
};

type AsaasIdentificationFieldResponse = {
  identificationField?: string;
  barCode?: string;
  nossoNumero?: string;
};

function somenteNumeros(
  valor: string | null | undefined
) {
  return String(valor || "")
    .replace(/\D/g, "");
}


/*
 * PHANYX_ASAAS_VENCIMENTO_NAO_RETROATIVO
 *
 * O Asaas não aceita boleto novo com data de vencimento
 * anterior à data atual. Quando a mensalidade já venceu,
 * preservamos o vencimento original no PHANYX e enviamos
 * ao Asaas a data de hoje como vencimento bancário.
 *
 * O Asaas opera no Brasil; usamos America/Sao_Paulo para
 * evitar mudança de data causada pelo fuso UTC da Vercel.
 */
function hojeAsaas() {
  const partes = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const mapa = Object.fromEntries(
    partes.map((parte) => [
      parte.type,
      parte.value,
    ])
  );

  return `${mapa.year}-${mapa.month}-${mapa.day}`;
}

function vencimentoPermitidoAsaas(
  vencimentoOriginal: string
) {
  const vencimento = String(
    vencimentoOriginal || ""
  ).trim();

  const hoje = hojeAsaas();

  if (
    /^\d{4}-\d{2}-\d{2}$/.test(vencimento) &&
    vencimento >= hoje
  ) {
    return vencimento;
  }

  return hoje;
}

function obterCredenciais(
  configuracao: ConfiguracaoProvedorFinanceiro
): CredenciaisAsaas {
  /*
   * PHANYX_LEGACY_IBE_ASAAS_ENV
   *
   * A IBE já possui integração Asaas de produção
   * baseada em variáveis de ambiente da Vercel.
   *
   * Para preservar compatibilidade com esse fluxo
   * legado sem compartilhar a credencial entre
   * outras instituições, somente a instituição
   * identificada por IBE_INSTITUICAO_ID pode usar
   * ASAAS_API_KEY como credencial do provedor.
   *
   * Demais instituições continuam usando apenas
   * suas próprias credenciais criptografadas em
   * ContaFinanceiraInstituicao.
   */
  const ibeInstituicaoId = Number(
    process.env.IBE_INSTITUICAO_ID || 0
  );

  const apiKeyLegadaIbe = String(
    process.env.ASAAS_API_KEY || ""
  ).trim();

  if (
    configuracao.origemCredencial === "HISTORICO" &&
    ibeInstituicaoId > 0 &&
    configuracao.instituicaoId ===
      ibeInstituicaoId &&
    apiKeyLegadaIbe
  ) {
    return {
      apiKey: apiKeyLegadaIbe,
    };
  }

  if (!configuracao.credenciaisCriptografadas) {
    throw new Error(
      "Credenciais do Asaas não configuradas."
    );
  }

  const descriptografada =
    descriptografarCredencial(
      configuracao.credenciaisCriptografadas
    ).trim();

  if (!descriptografada) {
    throw new Error(
      "Credenciais do Asaas vazias."
    );
  }

  /*
   * Aceitamos dois formatos:
   *
   * 1. objeto:
   *    { "apiKey": "$aact_..." }
   *
   * 2. token puro:
   *    $aact_...
   *
   * Isso facilita migração de configurações antigas,
   * sem expor a credencial para o navegador.
   */
  try {
    const objeto = JSON.parse(
      descriptografada
    );

    const apiKey = String(
      objeto?.apiKey ||
      objeto?.accessToken ||
      objeto?.token ||
      ""
    ).trim();

    const baseUrl = String(
      objeto?.baseUrl || ""
    ).trim();

    if (!apiKey) {
      throw new Error(
        "API key do Asaas ausente."
      );
    }

    return {
      apiKey,
      baseUrl:
        baseUrl || undefined,
    };
  } catch (error) {
    if (
      error instanceof SyntaxError
    ) {
      return {
        apiKey: descriptografada,
      };
    }

    throw error;
  }
}

function obterBaseUrl(configuracao: ConfiguracaoProvedorFinanceiro, credenciais: CredenciaisAsaas) {
  return baseOficialAsaas(configuracao.ambienteIntegracao, credenciais.baseUrl);
}

// Antes da emissao, validar a identidade com o mesmo segredo que o adaptador utilizara.
// Divergencias com configuracoes antigas exigem migracao explicita, nunca fallback silencioso.
export async function confirmarIdentidadeParaEmissaoAsaas(conta: ConfiguracaoProvedorFinanceiro & {
  identidadeCarteiraVerificada: string | null; conexaoVerificadaEm: Date | null; titularDocumento: string | null;
}) {
  if (!identidadeAptaParaEmissao(conta.identidadeCarteiraVerificada, conta.conexaoVerificadaEm) || !conta.credenciaisCriptografadas) throw new Error("CONTA_NAO_VERIFICADA");
  const segredo = descriptografarCredencial(conta.credenciaisCriptografadas);
  const local = configuracaoConsultaAsaas(conta.ambienteIntegracao, segredo);
  const efetiva = obterCredenciais({ ...conta, origemCredencial: "CONTA" });
  exigirMesmaCredencial(local.token, efetiva.apiKey, local.base, obterBaseUrl(conta, efetiva));
  let carteira: unknown;
  const resultado = await consultarContaAsaas(conta.ambienteIntegracao, segredo, conta.titularDocumento, fetch, id => { carteira = id; });
  const identidade = identidadeCarteira(conta.ambienteIntegracao, carteira, resultado.documento, resultado.situacao);
  if (!identidade || identidade !== conta.identidadeCarteiraVerificada) throw new Error("IDENTIDADE_FINANCEIRA_DIVERGENTE");
}

// Used only when continuing an unmarked historical reservation. Never change its receiving account implicitly.
export function confirmarCredencialHistoricaAsaas(conta: ConfiguracaoProvedorFinanceiro) {
  const local = obterCredenciais({ ...conta, origemCredencial: "CONTA" });
  const historica = obterCredenciais({ ...conta, origemCredencial: "HISTORICO" });
  exigirMesmaCredencial(local.apiKey, historica.apiKey, obterBaseUrl(conta, local), obterBaseUrl(conta, historica));
}

async function requisicaoAsaas<T>(
  configuracao: ConfiguracaoProvedorFinanceiro,
  path: string,
  init?: RequestInit
): Promise<T> {
  const credenciais =
    obterCredenciais(configuracao);

  const baseUrl =
    obterBaseUrl(
      configuracao,
      credenciais
    );

  const resposta = await fetch(
    `${baseUrl}${path}`,
    {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(15000),

      headers: {
        "Content-Type":
          "application/json",

        "User-Agent":
          "PHANYX",

        access_token:
          credenciais.apiKey,

        ...(init?.headers || {}),
      },

      redirect: "error",
      cache: "no-store",
    }
  );

  const dados =
    await resposta
      .json()
      .catch(() => null);

  if (!resposta.ok) {
    console.error(
      "Erro no provedor Asaas:",
      {
        path,
        status:
          resposta.status,

        /*
         * Não registrar API key.
         */
        resposta:
          dados,
      }
    );

    throw new Error(
      dados?.errors?.[0]?.description ||
      dados?.message ||
      `Erro HTTP ${resposta.status} no Asaas.`
    );
  }

  return dados as T;
}

async function consultarParaCancelamento(configuracao: ConfiguracaoProvedorFinanceiro, input: CancelarBoletoFinanceiroInput) {
      if (!input.cobrancaExternaId || !input.clienteExternoId || !input.referenciaExterna) {
        throw new Error("IDENTIDADE_COBRANCA_INCOMPLETA");
      }
      const path = `/payments/${encodeURIComponent(input.cobrancaExternaId)}`;
      const atual = await requisicaoAsaas<AsaasPaymentResponse>(configuracao, path, { method: "GET" });
      // Verificar a identidade ANTES de interpretar deleted ou solicitar a exclusão.
      if (atual?.id !== input.cobrancaExternaId || atual.customer !== input.clienteExternoId ||
          atual.externalReference !== input.referenciaExterna ||
          Math.round(Number(atual.value) * 100) !== Math.round(input.valorCobrado * 100)) {
        throw new Error("IDENTIDADE_COBRANCA_DIVERGENTE");
      }
      return atual;
}

export function criarProvedorAsaas(
  configuracao: ConfiguracaoProvedorFinanceiro
): ProvedorFinanceiro {
  return {
    nome: "ASAAS",

    async consultarBoletoParaCancelamento(input: CancelarBoletoFinanceiroInput) {
      const atual = await consultarParaCancelamento(configuracao, input);
      return { id: atual.id, status: String(atual.status || ""), cancelado: atual.deleted === true,
        cancelavel: !atual.subscription && !atual.installment && ["PENDING", "OVERDUE"].includes(String(atual.status)) };
    },

    async cancelarBoleto(input: CancelarBoletoFinanceiroInput) {
      const atual = await consultarParaCancelamento(configuracao, input);
      const path = `/payments/${encodeURIComponent(input.cobrancaExternaId)}`;
      if (atual.deleted === true) return { cancelado: true as const, id: atual.id };
      if (atual.subscription || atual.installment) throw new Error("ORIGEM_RECORRENTE_REQUER_CANCELAMENTO_PROPRIO");
      if (!["PENDING", "OVERDUE"].includes(String(atual.status))) {
        throw new Error("PAGAMENTO_NAO_CANCELAVEL");
      }
      const resposta = await requisicaoAsaas<{ id?: string; deleted?: boolean }>(configuracao, path, { method: "DELETE" });
      if (resposta?.deleted !== true || resposta.id !== atual.id) throw new Error("CANCELAMENTO_BANCARIO_NAO_CONFIRMADO");
      return { cancelado: true as const, id: atual.id };
    },

    async buscarClientePorReferencia(
      referenciaExterna: string
    ): Promise<CriarClienteFinanceiroResult | null> {
      const referencia = String(
        referenciaExterna || ""
      ).trim();

      if (!referencia) {
        throw new Error(
          "Referência externa do cliente não informada."
        );
      }

      const lista = await requisicaoAsaas<{
        data?: AsaasCustomerResponse[];
        hasMore?: boolean;
      }>(
        configuracao,
        `/customers?externalReference=${encodeURIComponent(
          referencia
        )}&limit=2`,
        {
          method: "GET",
        }
      );

      if (lista?.hasMore || (lista?.data?.length ?? 0) > 1) throw new Error("CLIENTE_EXTERNO_AMBIGUO");
      const cliente =
        lista?.data?.[0];

      if (!cliente?.id) {
        return null;
      }

      return {
        clienteExternoId:
          cliente.id,

        metadata: {
          recuperadoPorReferencia:
            true,

          name:
            cliente.name,

          email:
            cliente.email,
        },
      };
    },

    async criarCliente(
      input: CriarClienteFinanceiroInput
    ): Promise<CriarClienteFinanceiroResult> {
      const cpfCnpj =
        somenteNumeros(
          input.cpfCnpj
        );

      const telefone =
        somenteNumeros(
          input.telefone
        );

      const cliente =
        await requisicaoAsaas<AsaasCustomerResponse>(
          configuracao,
          "/customers",
          {
            method: "POST",

            body: JSON.stringify({
              name:
                input.nome,

              email:
                input.email,

              cpfCnpj:
                cpfCnpj ||
                undefined,

              mobilePhone:
                telefone ||
                undefined,

              externalReference:
                input.referenciaExterna,
            }),
          }
        );

      if (!cliente?.id) {
        throw new Error(
          "Asaas não retornou o ID do cliente."
        );
      }

      return {
        clienteExternoId:
          cliente.id,

        metadata: {
          name:
            cliente.name,
          email:
            cliente.email,
        },
      };
    },

    async buscarBoletoPorReferencia(
      referenciaExterna: string
    ): Promise<CriarBoletoFinanceiroResult | null> {
      const referencia = String(
        referenciaExterna || ""
      ).trim();

      if (!referencia) {
        throw new Error(
          "Referência externa da cobrança não informada."
        );
      }

      const lista = await requisicaoAsaas<{
        data?: AsaasPaymentResponse[];
        hasMore?: boolean;
      }>(
        configuracao,
        `/payments?externalReference=${encodeURIComponent(
          referencia
        )}&limit=2`,
        {
          method: "GET",
        }
      );

      if (lista?.hasMore || (lista?.data?.length ?? 0) > 1) throw new Error("COBRANCA_EXTERNA_AMBIGUA");
      const pagamento =
        lista?.data?.[0];
      if (pagamento && (pagamento.externalReference !== referencia || pagamento.billingType !== "BOLETO")) throw new Error("COBRANCA_EXTERNA_DIVERGENTE");

      if (!pagamento?.id) {
        return null;
      }

      let linhaDigitavel: string | null =
        null;

      let codigoBarras: string | null =
        null;

      try {
        const identificacao =
          await requisicaoAsaas<AsaasIdentificationFieldResponse>(
            configuracao,
            `/payments/${encodeURIComponent(
              pagamento.id
            )}/identificationField`,
            {
              method: "GET",
            }
          );

        linhaDigitavel =
          identificacao?.identificationField ||
          null;

        codigoBarras =
          identificacao?.barCode ||
          null;
      } catch (error) {
        console.error(
          "Cobrança recuperada, mas identificação do boleto não pôde ser consultada:",
          {
            paymentId: pagamento.id,
            error:
              error instanceof Error
                ? error.message
                : String(error),
          }
        );
      }

      return {
        cobrancaExternaId: pagamento.id,
        valorPago: pagamento.value,
        diaPagamento: pagamento.clientPaymentDate || pagamento.paymentDate || undefined,
        statusExterno: String(
          pagamento.status || "PENDING"
        ),
        invoiceUrl:
          pagamento.invoiceUrl || null,
        boletoUrl:
          pagamento.bankSlipUrl || null,
        linhaDigitavel,
        codigoBarras,
        metadata: {
          recuperadaPorReferencia: true,
          descontoAsaas: pagamento.discount ?? null,
          customer: pagamento.customer,
          externalReference:
            pagamento.externalReference,
        },
      };
    },

    async criarBoleto(
      input: CriarBoletoFinanceiroInput
    ): Promise<CriarBoletoFinanceiroResult> {
      const vencimento = vencimentoPermitidoAsaas(input.vencimento);
      const regra = input.descontoPontualidade;
      const discount = regra && vencimento === input.vencimento &&
        hojeAsaas() <= limiteDescontoPontualidade(new Date(vencimento), regra.diasAntecedencia) ? {
        type: regra.descontoFixo === undefined ? "PERCENTAGE" : "FIXED",
        value: regra.descontoFixo ?? regra.percentual,
        dueDateLimitDays: regra.diasAntecedencia,
      } : undefined;

      const pagamento =
        await requisicaoAsaas<AsaasPaymentResponse>(
          configuracao,
          "/payments",
          {
            method: "POST",

            body: JSON.stringify({
              customer:
                input.clienteExternoId,

              billingType:
                "BOLETO",

              value:
                input.valor,

              dueDate: vencimento,
              discount,

              description:
                input.descricao,

              externalReference:
                input.referenciaExterna,
            }),
          }
        );

      if (!pagamento?.id) {
        throw new Error(
          "Asaas não retornou o ID da cobrança."
        );
      }

      let linhaDigitavel:
        string | null = null;

      let codigoBarras:
        string | null = null;

      /*
       * A cobrança já existe neste ponto.
       *
       * Se a consulta da linha digitável falhar,
       * não devemos recriar o boleto e correr
       * risco de duplicidade.
       */
      try {
        const identificacao =
          await requisicaoAsaas<AsaasIdentificationFieldResponse>(
            configuracao,
            `/payments/${encodeURIComponent(
              pagamento.id
            )}/identificationField`,
            {
              method: "GET",
            }
          );

        linhaDigitavel =
          identificacao
            ?.identificationField ||
          null;

        codigoBarras =
          identificacao
            ?.barCode ||
          null;
      } catch (error) {
        console.error(
          "Cobrança Asaas criada, mas a linha digitável ainda não pôde ser consultada:",
          {
            paymentId:
              pagamento.id,

            error:
              error instanceof Error
                ? error.message
                : String(error),
          }
        );
      }

      return {
        cobrancaExternaId:
          pagamento.id,

        valorPago: pagamento.value,
        diaPagamento: pagamento.clientPaymentDate || pagamento.paymentDate || undefined,
        statusExterno:
          String(
            pagamento.status ||
              "PENDING"
          ),

        invoiceUrl:
          pagamento.invoiceUrl ||
          null,

        boletoUrl:
          pagamento.bankSlipUrl ||
          null,

        linhaDigitavel,
        codigoBarras,

        metadata: {
          billingType:
            pagamento.billingType,

          customer:
            pagamento.customer,

          externalReference:
            pagamento.externalReference,

          vencimentoOriginal:
            input.vencimento,

          vencimentoEnviado: vencimento,
          descontoAsaas: pagamento.discount ?? discount ?? null,
        },
      };
    },
  };
}
