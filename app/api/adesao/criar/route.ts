import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { migracaoHabilitada } from "@/lib/migracao/asaas-automatico";
import { hashConviteMigracao, validarConviteMigracao, valorPromocionalCentavos } from "@/lib/migracao/convite";
import bcrypt from "bcryptjs";
import { enviarEmailAcesso } from "@/lib/email";
import {
  criarClienteAsaas,
  criarCobrancaAsaas,
  obterQrCodePixAsaas,
  criarAssinaturaAsaas,
  criarAssinaturaCartaoAsaas,
} from "@/lib/asaas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function getValorPlano(plano: string) {
  const planoNormalizado = String(plano).trim().toUpperCase();

  if (planoNormalizado === "TESTE") return 5;
  if (planoNormalizado === "ESSENCIAL") return 49;
  if (planoNormalizado === "PROFISSIONAL") return 99;
  if (planoNormalizado === "ENTERPRISE") return 199;

  return 99;
}

function getPoliticaPlano(plano: string) {
  const planoNormalizado = String(plano).trim().toUpperCase();

  if (planoNormalizado === "ESSENCIAL") {
    return {
      valorBase: 49,
      valorPorAluno: 3,
      valorPorPoloExtra: 49,
      polosInclusos: 1,
    };
  }

  if (planoNormalizado === "ENTERPRISE") {
    return {
      valorBase: 199,
      valorPorAluno: 7,
      valorPorPoloExtra: 99,
      polosInclusos: 1,
    };
  }

  return {
    valorBase: 99,
    valorPorAluno: 5,
    valorPorPoloExtra: 79,
    polosInclusos: 3,
  };
}

function normalizarEmail(email: string) {
  return String(email || "").trim().toLowerCase();
}

function normalizarTelefone(telefone: string) {
  const digits = String(telefone || "").replace(/\D/g, "");
  return digits || null;
}

function normalizarCpfCnpj(valor: string) {
  return String(valor || "").replace(/\D/g, "");
}

function formatarDataISO(data?: string | null) {
  if (!data) return null;

  try {
    return new Date(data).toISOString().split("T")[0];
  } catch {
    return null;
  }
}

function gerarSlugInstituicao(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

function gerarSenhaTemporaria() {
  const sufixo = Math.floor(1000 + Math.random() * 9000);
  return `Phanyx@${sufixo}`;
}

function normalizarTrialDias() {
  // Regra comercial oficial PHANYX:
  // toda nova instituição tem 60 dias de uso gratuito.
  return 60;
}

function dataDaquiDias(dias: number) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  return data;
}

function dataParaISO(data: Date) {
  return data.toISOString().split("T")[0];
}

function normalizarFormaPagamento(
  valor: string
): "PIX" | "BOLETO" | "CREDIT_CARD" {
  const forma = String(valor || "CREDIT_CARD").trim().toUpperCase();

  if (forma === "BOLETO") return "BOLETO";
  if (forma === "PIX") return "PIX";

  // Compatibilidade com o fluxo antigo.
  if (forma === "RECORRENTE") return "CREDIT_CARD";

  return "CREDIT_CARD";
}

function getRemoteIp(req: Request) {
  const forwardedFor = req.headers.get("x-forwarded-for");

  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }

  const realIp = req.headers.get("x-real-ip");

  if (realIp) {
    return realIp.trim();
  }

  return "127.0.0.1";
}

function somenteDigitos(valor: any) {
  return String(valor || "").replace(/\D/g, "");
}

function normalizarMesCartao(valor: any) {
  const mes = somenteDigitos(valor).padStart(2, "0");
  return mes.length > 2 ? mes.slice(-2) : mes;
}

function normalizarAnoCartao(valor: any) {
  const ano = somenteDigitos(valor);

  if (ano.length === 2) {
    return `20${ano}`;
  }

  return ano;
}

type DadosCartaoAdesao = {
  numero: string;
  nomeTitular: string;
  mesExpiracao: string;
  anoExpiracao: string;
  cvv: string;
  cpfCnpjTitular: string;
  cepTitular: string;
  numeroEnderecoTitular: string;
};

function prepararCartaoAdesao(cartao: any):
  | { ok: true; dados: DadosCartaoAdesao }
  | { ok: false; error: string } {
  const numero = somenteDigitos(cartao?.numero);
  const nomeTitular = String(cartao?.nomeTitular || "").trim();
  const mesExpiracao = normalizarMesCartao(cartao?.mesExpiracao);
  const anoExpiracao = normalizarAnoCartao(cartao?.anoExpiracao);
  const cvv = somenteDigitos(cartao?.cvv);
  const cpfCnpjTitular = somenteDigitos(cartao?.cpfCnpjTitular);
  const cepTitular = somenteDigitos(cartao?.cepTitular);
  const numeroEnderecoTitular = String(
    cartao?.numeroEnderecoTitular || ""
  ).trim();

  if (numero.length < 13) {
    return { ok: false, error: "Número do cartão inválido." };
  }

  if (!nomeTitular) {
    return { ok: false, error: "Nome impresso no cartão é obrigatório." };
  }

  const mesNumero = Number(mesExpiracao);

  if (!mesExpiracao || mesNumero < 1 || mesNumero > 12) {
    return { ok: false, error: "Mês de validade do cartão inválido." };
  }

  if (anoExpiracao.length !== 4) {
    return { ok: false, error: "Ano de validade do cartão inválido." };
  }

  if (cvv.length < 3 || cvv.length > 4) {
    return { ok: false, error: "CVV do cartão inválido." };
  }

  if (cpfCnpjTitular.length !== 11 && cpfCnpjTitular.length !== 14) {
    return { ok: false, error: "CPF/CNPJ do titular do cartão inválido." };
  }

  if (cepTitular.length !== 8) {
    return { ok: false, error: "CEP do titular do cartão inválido." };
  }

  if (!numeroEnderecoTitular) {
    return {
      ok: false,
      error: "Número do endereço do titular do cartão é obrigatório.",
    };
  }

  return {
    ok: true,
    dados: {
      numero,
      nomeTitular,
      mesExpiracao,
      anoExpiracao,
      cvv,
      cpfCnpjTitular,
      cepTitular,
      numeroEnderecoTitular,
    },
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const nomeResponsavel = String(body?.nomeResponsavel || "").trim();
    const nomeInstituicao = String(body?.nomeInstituicao || "").trim();
    const email = normalizarEmail(body?.email || "");
    const telefone = normalizarTelefone(body?.telefone || "");
    const cpfCnpj = normalizarCpfCnpj(body?.cpfCnpj || "");
    const plano = String(body?.plano || "").trim().toUpperCase();
    const formaPagamento = normalizarFormaPagamento(
  body?.formaPagamento || "CREDIT_CARD"
);
const cartao = body?.cartao || null;
const trialDias = normalizarTrialDias();

    if (!nomeResponsavel) {
      return NextResponse.json(
        { error: "Nome do responsável é obrigatório." },
        { status: 400 }
      );
    }

    if (!nomeInstituicao) {
      return NextResponse.json(
        { error: "Nome da instituição é obrigatório." },
        { status: 400 }
      );
    }

    if (!email) {
      return NextResponse.json(
        { error: "Email é obrigatório." },
        { status: 400 }
      );
    }

    if (!cpfCnpj) {
      return NextResponse.json(
        { error: "CPF/CNPJ é obrigatório." },
        { status: 400 }
      );
    }

    if (!plano) {
  return NextResponse.json(
    { error: "Plano é obrigatório." },
    { status: 400 }
  );
}

let dadosCartao: DadosCartaoAdesao | null = null;

if (formaPagamento === "CREDIT_CARD") {
  const cartaoPreparado = prepararCartaoAdesao(cartao);

  if (cartaoPreparado.ok === false) {
  return NextResponse.json(
    { error: cartaoPreparado.error },
    { status: 400 }
  );
}

  dadosCartao = cartaoPreparado.dados;
}

    const token = body?.conviteMigracao;
    let migracao: {
      id: string;
      hash: string;
      proposta: NonNullable<ReturnType<typeof validarConviteMigracao>>;
    } | null = null;
    if (token !== undefined) {
      if (!migracaoHabilitada()) {
        return NextResponse.json({ error: "A adesão de migração está temporariamente indisponível." }, { status: 503 });
      }
      if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
        return NextResponse.json({ error: "Link de migração inválido." }, { status: 400 });
      }
      const hash = hashConviteMigracao(token);
      const convite = await prisma.solicitacaoMigracaoPhanyx.findUnique({ where: { conviteHash: hash } });
      const proposta = convite && validarConviteMigracao(convite, { cnpj: cpfCnpj, email, plano }, new Date());
      if (!convite || !proposta) {
        return NextResponse.json({ error: "O convite expirou, já foi usado ou os dados divergem da proposta aprovada." }, { status: 409 });
      }
      migracao = { id: convite.id, hash, proposta };
    }

    const politicaPlano = getPoliticaPlano(plano);
    if (migracao?.proposta.plano === "ENTERPRISE") {
      politicaPlano.polosInclusos = migracao.proposta.unidadesIncluidas;
      politicaPlano.valorPorPoloExtra = migracao.proposta.unidadeExtraCentavos / 100;
    }
    const valor = migracao
      ? valorPromocionalCentavos({ base: politicaPlano.valorBase * 100, alunos: 0, polos: 0 }, migracao.proposta) / 100
      : getValorPlano(plano);

    const emailExistente = await prisma.user.findUnique({
      where: { email },
    });

    if (emailExistente) {
      return NextResponse.json(
        {
          error:
            "Já existe um usuário com este email. Use outro email para criar a instituição.",
        },
        { status: 400 }
      );
    }

    const adesaoPendenteExistente = await prisma.adesaoInstituicao.findFirst({
      where: {
        email,
        nomeInstituicao,
        plano,
        status: {
          in: [
            "PENDING",
            "PENDENTE",
            "AGUARDANDO_PAGAMENTO",
            "PROCESSANDO",
            "PROCESSANDO_TESTE",
            "AGUARDANDO_CHECKOUT",
          ],
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (adesaoPendenteExistente) {
      await prisma.adesaoInstituicao.update({
        where: { id: adesaoPendenteExistente.id },
        data: { status: "CANCELADO" },
      });
    }

    const criarCliente = () => criarClienteAsaas({
      name: nomeResponsavel,
      email,
      cpfCnpj,
      phone: telefone || undefined,
      postalCode: "88701-000",
      address: "Rua Lauro Müller",
      addressNumber: "123",
      province: "Centro",
      city: "Tubarão",
      notificationDisabled: trialDias > 0,
    });

    let cliente = migracao ? null : await criarCliente();
    if (!migracao && !cliente?.id) throw new Error("Asaas não retornou o ID do cliente.");
    const dadosAdesao = {
      nomeResponsavel, nomeInstituicao, email, telefone, cpfCnpj, plano, valor,
      status: trialDias > 0 ? "PROCESSANDO_TESTE" : "PENDENTE",
      pixCode: "",
      asaasId: null,
    };
    const registrarAdesaoMigracao = async (proposta: NonNullable<typeof migracao>) =>
      prisma.$transaction(async (tx) => {
        const agora = new Date();
        const tomada = await tx.solicitacaoMigracaoPhanyx.updateMany({
          where: {
            id: proposta.id,
            status: "APROVADA",
            conviteHash: proposta.hash,
            conviteExpiraEm: { gt: agora },
            conviteUsadoEm: null,
            adesaoInstituicaoId: null,
            assinaturaPhanyxId: null,
          },
          data: { conviteUsadoEm: agora },
        });
        if (tomada.count !== 1) return null;
        const registro = await tx.adesaoInstituicao.create({ data: dadosAdesao });
        await tx.solicitacaoMigracaoPhanyx.update({
          where: { id: proposta.id },
          data: { adesaoInstituicaoId: registro.id },
        });
        return registro;
      });

    const adesao = migracao
      ? await registrarAdesaoMigracao(migracao)
      : await prisma.adesaoInstituicao.create({ data: dadosAdesao });
    if (!adesao) {
      return NextResponse.json({ error: "O convite de migração já foi processado ou substituído." }, { status: 409 });
    }

    if (migracao) {
      try {
        cliente = await criarCliente();
        if (!cliente?.id) throw new Error("Cliente não identificado no Asaas.");
      } catch {
        // Ainda não houve pedido de criação de assinatura. É possível repetir a adesão com o mesmo convite.
        await prisma.$transaction([
          prisma.adesaoInstituicao.update({ where: { id: adesao.id }, data: { status: "ERRO" } }),
          prisma.solicitacaoMigracaoPhanyx.update({
            where: { id: migracao.id, adesaoInstituicaoId: adesao.id },
            data: { adesaoInstituicaoId: null, conviteUsadoEm: null },
          }),
        ]);
        return NextResponse.json({ error: "Não foi possível cadastrar a instituição no Asaas. Tente novamente." }, { status: 503 });
      }
    }
    if (!cliente?.id) throw new Error("Asaas não retornou o ID do cliente.");

    if (trialDias > 0) {
      try {
        const testeGratisInicioEm = new Date();
        const testeGratisFimEm = dataDaquiDias(trialDias);
        const primeiraCobrancaEm = testeGratisFimEm;
        const primeiraCobrancaEmISO = dataParaISO(primeiraCobrancaEm);

       let assinatura: any;

if (formaPagamento === "CREDIT_CARD") {
  if (!dadosCartao) {
    throw new Error("Dados do cartão não foram informados.");
  }

  assinatura = await criarAssinaturaCartaoAsaas({
    customer: cliente.id,
    value: valor,
    nextDueDate: primeiraCobrancaEmISO,
    cycle: "MONTHLY",
    description: `Assinatura PHANYX - Plano ${plano} - ${trialDias} dias grátis`,
    externalReference: String(adesao.id),
    creditCard: {
      holderName: dadosCartao.nomeTitular,
      number: dadosCartao.numero,
      expiryMonth: dadosCartao.mesExpiracao,
      expiryYear: dadosCartao.anoExpiracao,
      ccv: dadosCartao.cvv,
    },
    creditCardHolderInfo: {
      name: dadosCartao.nomeTitular,
      email,
      cpfCnpj: dadosCartao.cpfCnpjTitular,
      postalCode: dadosCartao.cepTitular,
      addressNumber: dadosCartao.numeroEnderecoTitular,
      phone: telefone || "48999999999",
    },
    remoteIp: getRemoteIp(req),
  });
} else {
  assinatura = await criarAssinaturaAsaas({
    customer: cliente.id,
    billingType: formaPagamento,
    value: valor,
    nextDueDate: primeiraCobrancaEmISO,
    cycle: "MONTHLY",
    description: `Assinatura PHANYX - Plano ${plano} - ${trialDias} dias grátis`,
    externalReference: String(adesao.id),
  });
}

        const slugBase = gerarSlugInstituicao(nomeInstituicao);
        const slugFinal = `${slugBase}-${Date.now()}`;

        const senhaTemporaria = gerarSenhaTemporaria();
        const senhaHash = await bcrypt.hash(senhaTemporaria, 10);

        if (!assinatura?.id) throw new Error("Asaas não retornou a identificação da assinatura.");
        if (migracao) {
          await prisma.adesaoInstituicao.update({
            where: { id: adesao.id },
            data: { asaasId: assinatura.id },
          });
        }

        const clienteAsaasId = cliente.id;
        const provisionar = async (tx: Prisma.TransactionClient) => {
          const instituicao = await tx.instituicao.create({
            data: {
              nome: nomeInstituicao,
              slug: slugFinal,
              plano,
              statusAssinatura: "TESTE_GRATIS",
              isentaPagamento: false,
              updatedAt: new Date(),
            },
          });

          const admin = await tx.user.create({
            data: {
              nome: nomeResponsavel,
              email,
              senha: senhaHash,
              role: "ADMIN",
              precisaTrocarSenha: true,
              instituicao: {
                connect: { id: instituicao.id },
              },
            },
          });

          const adesaoAtualizada = await tx.adesaoInstituicao.update({
            where: { id: adesao.id },
            data: {
              status: "TESTE_GRATIS",
              asaasId: assinatura.id,
              instituicaoId: instituicao.id,
            },
          });

          const assinaturaPhanyx = await tx.assinaturaPhanyx.create({
            data: {
              instituicaoId: instituicao.id,
              adesaoInstituicaoId: adesao.id,

              plano,
              status: "TESTE_GRATIS",

              testeGratisInicioEm,
              testeGratisFimEm,
              primeiraCobrancaEm,
              proximaCobrancaEm: primeiraCobrancaEm,

              asaasCustomerId: clienteAsaasId,
              asaasSubscriptionId: assinatura.id,
              asaasBillingType: assinatura.billingType || formaPagamento,
              asaasCycle: assinatura.cycle || "MONTHLY",

              valorBase: politicaPlano.valorBase,
              valorPorAluno: politicaPlano.valorPorAluno,
              valorPorPoloExtra: politicaPlano.valorPorPoloExtra,
              valorMensalAtual: valor,

              alunosAtivosReferencia: 0,
              polosReferencia: 1,
              polosInclusosContrato: politicaPlano.polosInclusos,
            },
          });

          if (migracao) {
            await tx.solicitacaoMigracaoPhanyx.update({
              where: { id: migracao.id, adesaoInstituicaoId: adesao.id },
              data: {
                status: "ATIVA",
                assinaturaPhanyxId: assinaturaPhanyx.id,
                primeiraCobrancaEm,
              },
            });
          }

          return { instituicao, admin, adesaoAtualizada, assinaturaPhanyx };
        };
        const { instituicao, admin, adesaoAtualizada, assinaturaPhanyx } = await prisma.$transaction(provisionar);

        try {
          console.log("📧 ENVIANDO EMAIL DE ACESSO TRIAL:", {
            email: admin.email,
            nome: admin.nome,
            instituicao: instituicao.nome,
          });

          const resultadoEmail = await enviarEmailAcesso({
            email: admin.email,
            nome: admin.nome,
            senha: senhaTemporaria,
            instituicao: instituicao.nome,
          });

          console.log("✅ RESULTADO EMAIL ACESSO TRIAL:", resultadoEmail);
        } catch (emailError) {
          console.error("❌ ERRO AO ENVIAR EMAIL DE ACESSO TRIAL:", emailError);
        }

        return NextResponse.json({
          ok: true,
          trial: true,
          trialDias,
          primeiraCobrancaEm,
          adesao: {
            id: adesaoAtualizada.id,
            status: adesaoAtualizada.status,
            instituicaoId: instituicao.id,
          },
          assinatura: {
            id: assinatura.id,
            nextDueDate: assinatura.nextDueDate,
            cycle: assinatura.cycle,
            billingType: assinatura.billingType,
          },
          assinaturaPhanyx: {
            id: assinaturaPhanyx.id,
            status: assinaturaPhanyx.status,
            testeGratisInicioEm: assinaturaPhanyx.testeGratisInicioEm,
            testeGratisFimEm: assinaturaPhanyx.testeGratisFimEm,
            primeiraCobrancaEm: assinaturaPhanyx.primeiraCobrancaEm,
            asaasSubscriptionId: assinaturaPhanyx.asaasSubscriptionId,
          },
          instituicao: {
            id: instituicao.id,
            nome: instituicao.nome,
            plano: instituicao.plano,
            statusAssinatura: instituicao.statusAssinatura,
          },
          admin: {
            id: admin.id,
            nome: admin.nome,
            email: admin.email,
          },
          acesso: {
            login: admin.email,
            senhaTemporaria,
            portal: "/login?portal=admin",
          },
        });
      } catch (err: any) {
        if (migracao) {
          console.error("Erro ao criar adesão de migração", { adesaoId: adesao.id, tipo: err instanceof Error ? err.name : "Erro" });
        } else {
          console.error("🔥 ERRO AO CRIAR TESTE GRÁTIS PHANYX:", err);
        }

        await prisma.adesaoInstituicao.update({
          where: { id: adesao.id },
          data: {
            status: "ERRO",
          },
        });

        return NextResponse.json(
          {
            error: migracao
              ? "A adesão precisa de revisão da equipe PHANYX. Informe a referência " + adesao.id + " antes de tentar novamente."
              : err?.message || "Erro ao iniciar teste grátis e assinatura futura no Asaas.",
          },
          { status: 500 }
        );
      }
    }

    try {
      const dueDate = new Date().toISOString().split("T")[0];

      let asaasId: string | null = null;
      let pixCode = "";
      let linkCobranca: string | null = null;
      const vencimentoFormatado = formatarDataISO(dueDate);

      const cobranca = await criarCobrancaAsaas({
        customer: cliente.id,
        billingType: formaPagamento,
        value: valor,
        dueDate,
        description: `Adesão PHANYX - ${plano}`,
        externalReference: String(adesao.id),
      });

      if (!cobranca?.id) {
        throw new Error("Asaas não retornou o ID da cobrança.");
      }

      asaasId = String(cobranca.id);

      if (formaPagamento === "PIX") {
        const qr = await obterQrCodePixAsaas(asaasId);
        pixCode = qr?.payload || qr?.encodedImage || "";
      }

      if (formaPagamento === "BOLETO" || formaPagamento === "CREDIT_CARD") {
        linkCobranca = cobranca?.invoiceUrl || cobranca?.bankSlipUrl || null;
      }

      await prisma.adesaoInstituicao.update({
        where: { id: adesao.id },
        data: {
          asaasId,
          pixCode: pixCode || "",
          status: "PENDENTE",
        },
      });

      return NextResponse.json({
        ok: true,
        adesao: {
          id: adesao.id,
          status: "PENDENTE",
          pixCode: pixCode || "",
          asaasId,
          vencimento: vencimentoFormatado,
        },
        pixCode: pixCode || "",
        invoiceUrl: linkCobranca,
      });
    } catch (err: any) {
      console.error("🔥 ERRO REAL ASAAS:", err);

      await prisma.adesaoInstituicao.update({
        where: { id: adesao.id },
        data: {
          status: "ERRO",
        },
      });

      return NextResponse.json(
        {
          error: err?.message || "Erro ao gerar cobrança no Asaas",
        },
        { status: 500 }
      );
    }
  } catch (error: any) {
    console.error("ERRO CRIAR ADESAO:", error);

    return NextResponse.json(
      {
        error: "Erro ao criar adesão",
        detalhe: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}