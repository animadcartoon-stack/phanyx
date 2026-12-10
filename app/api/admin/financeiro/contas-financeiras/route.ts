import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getUserFromToken,
  temAlgumaPermissao,
} from "@/lib/server-auth";
import { planoTemRecurso } from "@/lib/plano-acesso";
import { criptografarCredencial } from "@/lib/crypto-credenciais";
import { normalizarPix } from "@/lib/financeiro/pix-institucional";

import { podeAlterarMoedaConta, moedaValidaConta } from "@/lib/financeiro/extrato-conta";
import { alteracaoInvalidaVerificacao } from "@/lib/financeiro/identidade-conta-asaas";
export const dynamic = "force-dynamic";

const ROLES_LEITURA = [
  "ADMIN",
  "GERENCIA",
  "SUPER_ADMIN",
  "FINANCEIRO",
];

const ROLES_EDICAO = [
  "ADMIN",
  "GERENCIA",
  "SUPER_ADMIN",
];

const AMBIENTES = [
  "PRODUCAO",
  "HOMOLOGACAO",
  "SANDBOX",
];

function textoOuNull(valor: unknown) {
  if (valor === undefined || valor === null) {
    return null;
  }

  const texto = String(valor).trim();

  return texto || null;
}

function normalizarMaiusculo(
  valor: unknown,
  fallback = ""
) {
  const texto = String(valor ?? fallback)
    .trim()
    .toUpperCase();

  return texto || fallback;
}

function podeVerFinanceiro(
  usuario: Awaited<ReturnType<typeof getUserFromToken>>
) {
  if (!usuario) return false;

  if (usuario.isMasterAdmin) return true;

  if (ROLES_LEITURA.includes(usuario.role)) {
    return true;
  }

  return temAlgumaPermissao(usuario, [
    "financeiro.ver",
    "financeiro.recebimentos",
    "caixa.ver",
  ]);
}

function podeEditarContas(
  usuario: Awaited<ReturnType<typeof getUserFromToken>>
) {
  if (!usuario) return false;

  if (usuario.isMasterAdmin) return true;

  return ROLES_EDICAO.includes(usuario.role);
}

function serializarConta(conta: any) {
  return {
    id: conta.id,
    nome: conta.nome,
    provedor: conta.provedor,
    tipo: conta.tipo,

    paisBanco: conta.paisBanco,
    nomeBanco: conta.nomeBanco,
    swiftBic: conta.swiftBic,
    iban: conta.iban,
    routingNumber: conta.routingNumber,
    bancoCodigo: conta.bancoCodigo,
    agencia: conta.agencia,
    conta: conta.conta,
    contaDigito: conta.contaDigito,
    titularNome: conta.titularNome,
    titularDocumento: conta.titularDocumento,
    pixTipo: conta.pixTipo,
    pixChave: conta.pixChave,

    moeda: conta.moeda,

    contaExternaId: conta.contaExternaId,
    integracaoAtiva: conta.integracaoAtiva,
    statusIntegracao: conta.statusIntegracao,
    ambienteIntegracao: conta.ambienteIntegracao,

    suportaBoleto: conta.suportaBoleto,
    padraoRecebimentos: conta.padraoRecebimentos,
    ativa: conta.ativa,

    webhookUrl: conta.webhookUrl,
    webhookAtivo: conta.webhookAtivo,

    ultimaSincronizacaoEm: conta.ultimaSincronizacaoEm,
    conexaoVerificadaEm: conta.conexaoVerificadaEm,
    identidadeFinanceiraVinculada: Boolean(conta.identidadeCarteiraVerificada),

    credenciaisConfiguradas:
      Boolean(conta.credenciaisCriptografadas),

    webhookSecretConfigurado:
      Boolean(conta.webhookSecretCriptografado),

    createdAt: conta.createdAt,
    updatedAt: conta.updatedAt,
  };
}

function serializarCredenciais(valor: unknown) {
  if (
    valor === undefined ||
    valor === null ||
    valor === ""
  ) {
    return null;
  }

  if (typeof valor === "string") {
    const texto = valor.trim();

    return texto || null;
  }

  return JSON.stringify(valor);
}

async function autenticar() {
  const usuario = await getUserFromToken();

  if (
    !usuario ||
    !usuario.instituicaoId ||
    !podeVerFinanceiro(usuario)
  ) {
    return {
      usuario: null,
      resposta: NextResponse.json(
        { error: "NAO_AUTORIZADO" },
        { status: 401 }
      ),
    };
  }

  if (
    !planoTemRecurso(
      usuario.plano || "ESSENCIAL",
      "FINANCEIRO"
    )
  ) {
    return {
      usuario: null,
      resposta: NextResponse.json(
        {
          error:
            "Seu plano não permite acessar o financeiro.",
        },
        { status: 403 }
      ),
    };
  }

  return {
    usuario,
    resposta: null,
  };
}

export async function GET() {
  try {
    const { usuario, resposta } =
      await autenticar();

    if (!usuario) {
      return resposta!;
    }

    const contas =
      await prisma.contaFinanceiraInstituicao.findMany({
        where: {
          instituicaoId: usuario.instituicaoId!,
        },
        orderBy: [
          {
            padraoRecebimentos: "desc",
          },
          {
            ativa: "desc",
          },
          {
            createdAt: "desc",
          },
        ],
      });

    const configuracao = await prisma.configuracaoInstituicao.findFirst({
      where: { instituicaoId: usuario.instituicaoId! },
      select: { fusoHorario: true },
    });

    return NextResponse.json({
      contas: contas.map(serializarConta),
      fusoHorario: configuracao?.fusoHorario || "UTC",
      podeEditar: podeEditarContas(usuario),
    });
  } catch (error) {
    console.error(
      "Erro ao listar contas financeiras:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Erro ao listar contas financeiras.",
      },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest
) {
  try {
    const { usuario, resposta } =
      await autenticar();

    if (!usuario) {
      return resposta!;
    }

    if (!podeEditarContas(usuario)) {
      return NextResponse.json(
        {
          error:
            "Sem permissão para configurar contas financeiras.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();

    const nome = String(
      body?.nome || ""
    ).trim();

    const provedor = normalizarMaiusculo(
      body?.provedor
    );

    const tipo = normalizarMaiusculo(
      body?.tipo,
      "BANCO"
    );

    const moeda = normalizarMaiusculo(
      body?.moeda,
      "BRL"
    );
    if (!moedaValidaConta(moeda)) return NextResponse.json({error:"Moeda inválida."},{status:400});

    const ambienteIntegracao =
      normalizarMaiusculo(
        body?.ambienteIntegracao,
        "PRODUCAO"
      );

    if (!nome) {
      return NextResponse.json(
        {
          error:
            "Informe o nome da conta financeira.",
        },
        { status: 400 }
      );
    }

    if (!provedor) {
      return NextResponse.json(
        {
          error:
            "Informe o provedor financeiro.",
        },
        { status: 400 }
      );
    }

    if (
      !AMBIENTES.includes(
        ambienteIntegracao
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Ambiente de integração inválido.",
        },
        { status: 400 }
      );
    }

    // Somente provedores homologados podem processar recebimentos automáticos.
    if (provedor !== "ASAAS" && (body?.integracaoAtiva || body?.webhookAtivo || body?.suportaBoleto)) {
      return NextResponse.json(
        { error: "Provedor ainda não homologado para integração automática.", codigo: "PROVEDOR_NAO_HOMOLOGADO" },
        { status: 400 }
      );
    }

    const credenciaisTexto =
      serializarCredenciais(
        body?.credenciais
      );

    const webhookSecret =
      textoOuNull(body?.webhookSecret);

    if (body?.integracaoAtiva && !credenciaisTexto) {
      return NextResponse.json({ error: "Configure as credenciais antes de ativar a integração." }, { status: 400 });
    }
    if (body?.webhookAtivo && !webhookSecret) {
      return NextResponse.json({ error: "Configure o token do webhook antes de ativá-lo." }, { status: 400 });
    }

    const credenciaisCriptografadas =
      credenciaisTexto
        ? criptografarCredencial(
            credenciaisTexto
          )
        : null;

    const webhookSecretCriptografado =
      webhookSecret
        ? criptografarCredencial(
            webhookSecret
          )
        : null;

    const pix = normalizarPix(body?.pixTipo, body?.pixChave, provedor, moeda);
    if (!pix) return NextResponse.json({error:"Chave PIX inválida. Use conta manual em BRL e informe tipo e chave válidos."},{status:400});

    const padraoRecebimentos =
      Boolean(body?.padraoRecebimentos);

    const conta =
      await prisma.$transaction(
        async (tx) => {
          if (padraoRecebimentos) {
            await tx.contaFinanceiraInstituicao.updateMany({
              where: {
                instituicaoId:
                  usuario.instituicaoId!,
                padraoRecebimentos: true,
              },
              data: {
                padraoRecebimentos: false,
              },
            });
          }

          return tx.contaFinanceiraInstituicao.create({
            data: {
              instituicaoId:
                usuario.instituicaoId!,

              nome,
              provedor,
              tipo,

              paisBanco: textoOuNull(body?.paisBanco),
              nomeBanco: textoOuNull(body?.nomeBanco),
              swiftBic: textoOuNull(body?.swiftBic),
              iban: textoOuNull(body?.iban),
              routingNumber: textoOuNull(body?.routingNumber),
              bancoCodigo:
                textoOuNull(
                  body?.bancoCodigo
                ),

              agencia:
                textoOuNull(
                  body?.agencia
                ),

              conta:
                textoOuNull(
                  body?.conta
                ),

              contaDigito:
                textoOuNull(
                  body?.contaDigito
                ),

              titularNome:
                textoOuNull(
                  body?.titularNome
                ),

              titularDocumento:
                textoOuNull(
                  body?.titularDocumento
                ),
              ...pix,

              moeda,

              contaExternaId:
                textoOuNull(
                  body?.contaExternaId
                ),

              ambienteIntegracao,

              credenciaisCriptografadas,
              webhookSecretCriptografado,

              webhookUrl:
                textoOuNull(
                  body?.webhookUrl
                ),

              webhookAtivo:
                Boolean(
                  body?.webhookAtivo
                ) &&
                Boolean(
                  webhookSecretCriptografado
                ),

              integracaoAtiva:
                Boolean(
                  body?.integracaoAtiva
                ) &&
                Boolean(
                  credenciaisCriptografadas
                ),

              statusIntegracao:
                credenciaisCriptografadas
                  ? "CONFIGURADA"
                  : "NAO_CONFIGURADA",

              suportaBoleto:
                Boolean(
                  body?.suportaBoleto
                ),

              padraoRecebimentos,

              ativa:
                body?.ativa === undefined
                  ? true
                  : Boolean(body.ativa),
            },
          });
        }
      );

    return NextResponse.json(
      {
        message:
          "Conta financeira cadastrada com sucesso.",
        conta: serializarConta(conta),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Erro ao cadastrar conta financeira:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Erro ao cadastrar conta financeira.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest
) {
  try {
    const { usuario, resposta } =
      await autenticar();

    if (!usuario) {
      return resposta!;
    }

    if (!podeEditarContas(usuario)) {
      return NextResponse.json(
        {
          error:
            "Sem permissão para alterar contas financeiras.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();

    const id = Number(body?.id);

    if (
      !Number.isInteger(id) ||
      id <= 0
    ) {
      return NextResponse.json(
        {
          error:
            "Conta financeira inválida.",
        },
        { status: 400 }
      );
    }

    const existente =
      await prisma.contaFinanceiraInstituicao.findFirst({
        where: {
          id,
          instituicaoId:
            usuario.instituicaoId!,
        },
      });

    if (!existente) {
      return NextResponse.json(
        {
          error:
            "Conta financeira não encontrada.",
        },
        { status: 404 }
      );
    }

    // Arquivar impede novas emissões sem invalidar credenciais ou webhooks históricos.
    if (body?.acao === "ARQUIVAR") {
      const resultado = await prisma.contaFinanceiraInstituicao.updateMany({
        where: { id, instituicaoId: usuario.instituicaoId!, ativa: true, padraoRecebimentos: false, updatedAt: existente.updatedAt },
        data: { ativa: false },
      });
      if (resultado.count !== 1) return NextResponse.json({ codigo: "CONTA_PADRAO_PROTEGIDA", error: "Defina outra conta padrão ou atualize a listagem." }, { status: 409 });
      return NextResponse.json({ codigo: "CONTA_ARQUIVADA" });
    }

    const dados: Record<
      string,
      unknown
    > = {};

    if (body?.nome !== undefined) {
      const nome = String(
        body.nome || ""
      ).trim();

      if (!nome) {
        return NextResponse.json(
          {
            error:
              "Informe o nome da conta financeira.",
          },
          { status: 400 }
        );
      }

      dados.nome = nome;
    }

    if (
      body?.provedor !== undefined
    ) {
      const provedor =
        normalizarMaiusculo(
          body.provedor
        );

      if (!provedor) {
        return NextResponse.json(
          {
            error:
              "Informe o provedor financeiro.",
          },
          { status: 400 }
        );
      }

      dados.provedor = provedor;
    }

    if (body?.tipo !== undefined) {
      dados.tipo =
        normalizarMaiusculo(
          body.tipo,
          "BANCO"
        );
    }

    if (body?.moeda !== undefined) {
      dados.moeda =
        normalizarMaiusculo(
          body.moeda,
          "BRL"
        );
    }

    if (
      body?.ambienteIntegracao !==
      undefined
    ) {
      const ambiente =
        normalizarMaiusculo(
          body.ambienteIntegracao
        );

      if (
        !AMBIENTES.includes(
          ambiente
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Ambiente de integração inválido.",
          },
          { status: 400 }
        );
      }

      dados.ambienteIntegracao =
        ambiente;
    }

    const pix = normalizarPix(body?.pixTipo !== undefined ? body.pixTipo : existente.pixTipo, body?.pixChave !== undefined ? body.pixChave : existente.pixChave, dados.provedor ?? existente.provedor, dados.moeda ?? existente.moeda);
    if (!pix) return NextResponse.json({error:"Chave PIX inválida. Use conta manual em BRL e informe tipo e chave válidos."},{status:400});
    if (body?.pixTipo !== undefined || body?.pixChave !== undefined) Object.assign(dados,pix);

    const camposTexto = [
      "paisBanco",
      "nomeBanco",
      "swiftBic",
      "iban",
      "routingNumber",
      "bancoCodigo",
      "agencia",
      "conta",
      "contaDigito",
      "titularNome",
      "titularDocumento",
      "contaExternaId",
      "webhookUrl",
    ];

    for (const campo of camposTexto) {
      if (body?.[campo] !== undefined) {
        dados[campo] =
          textoOuNull(
            body[campo]
          );
      }
    }

    if (
      body?.credenciais !== undefined
    ) {
      const credenciaisTexto =
        serializarCredenciais(
          body.credenciais
        );

      dados.credenciaisCriptografadas =
        credenciaisTexto
          ? criptografarCredencial(
              credenciaisTexto
            )
          : null;

      dados.statusIntegracao =
        credenciaisTexto
          ? "CONFIGURADA"
          : "NAO_CONFIGURADA";

      if (!credenciaisTexto) {
        dados.integracaoAtiva =
          false;
      }
    }

    if (
      body?.webhookSecret !==
      undefined
    ) {
      const webhookSecret =
        textoOuNull(
          body.webhookSecret
        );

      dados.webhookSecretCriptografado =
        webhookSecret
          ? criptografarCredencial(
              webhookSecret
            )
          : null;

      if (!webhookSecret) {
        dados.webhookAtivo =
          false;
      }
    }

    const camposBooleanos = [
      "webhookAtivo",
      "integracaoAtiva",
      "suportaBoleto",
      "ativa",
    ];

    for (
      const campo
      of camposBooleanos
    ) {
      if (body?.[campo] !== undefined) {
        dados[campo] =
          Boolean(body[campo]);
      }
    }

    /*
     * VALIDACAO_CREDENCIAL_EFETIVA
     *
     * A integracao nunca pode ser ativada
     * sem credencial configurada.
     * O webhook nunca pode ser ativado
     * sem seu token secreto.
     */
    const possuiCredencialFinal =
      dados.credenciaisCriptografadas !==
      undefined
        ? Boolean(
            dados.credenciaisCriptografadas
          )
        : Boolean(
            existente.credenciaisCriptografadas
          );

    const possuiWebhookSecretFinal =
      dados.webhookSecretCriptografado !==
      undefined
        ? Boolean(
            dados.webhookSecretCriptografado
          )
        : Boolean(
            existente.webhookSecretCriptografado
          );

    const integracaoAtivaFinal =
      dados.integracaoAtiva !== undefined
        ? Boolean(
            dados.integracaoAtiva
          )
        : existente.integracaoAtiva;

    const webhookAtivoFinal =
      dados.webhookAtivo !== undefined
        ? Boolean(
            dados.webhookAtivo
          )
        : existente.webhookAtivo;

    if (
      integracaoAtivaFinal &&
      !possuiCredencialFinal
    ) {
      return NextResponse.json(
        {
          error:
            "Configure as credenciais antes de ativar a integração.",
        },
        { status: 400 }
      );
    }

    if (
      webhookAtivoFinal &&
      !possuiWebhookSecretFinal
    ) {
      return NextResponse.json(
        {
          error:
            "Configure o token do webhook antes de ativá-lo.",
        },
        { status: 400 }
      );
    }

    const provedorFinal = String(dados.provedor ?? existente.provedor).trim().toUpperCase();
    const suportaBoletoFinal = Boolean(dados.suportaBoleto ?? existente.suportaBoleto);
    if (provedorFinal !== "ASAAS" && (integracaoAtivaFinal || webhookAtivoFinal || suportaBoletoFinal)) {
      return NextResponse.json(
        { error: "Provedor ainda não homologado para integração automática.", codigo: "PROVEDOR_NAO_HOMOLOGADO" },
        { status: 400 }
      );
    }
    // Não reutilizar credenciais antigas em outro provedor ou ambiente.
    if ((provedorFinal !== existente.provedor ||
         (dados.ambienteIntegracao !== undefined && dados.ambienteIntegracao !== existente.ambienteIntegracao)) &&
        (existente.credenciaisCriptografadas || existente.webhookSecretCriptografado || existente.integracaoAtiva)) {
      return NextResponse.json(
        { error: "Cadastre uma nova conta para mudar o provedor ou ambiente de uma integração existente.", codigo: "CONTA_INTEGRADA_PROTEGIDA" },
        { status: 409 }
      );
    }

    if (dados.moeda !== undefined && dados.moeda !== existente.moeda) {
      const historico = await prisma.contaFinanceiraInstituicao.findFirst({where:{id,instituicaoId:usuario.instituicaoId!},select:{_count:{select:{cobrancas:true,recebimentosOnline:true,clientesExternos:true,eventosWebhook:true}}}});
      const protegida = Boolean(existente.integracaoAtiva || existente.credenciaisCriptografadas || existente.identidadeCarteiraVerificada || !historico || Object.values(historico._count).some(n => typeof n !== "number" || n > 0));
      if (!podeAlterarMoedaConta(existente.moeda,String(dados.moeda),protegida)) return NextResponse.json({error:"Cadastre outra conta para alterar a moeda de uma conta com integração ou histórico.",codigo:"MOEDA_CONTA_PROTEGIDA"},{status:409});
    }

    // Nunca liberar a identidade previamente vinculada por uma simples edicao.
    if (alteracaoInvalidaVerificacao(dados, existente)) dados.conexaoVerificadaEm = null;

    const alterarPadrao =
      body?.padraoRecebimentos !==
      undefined;

    const novoPadrao =
      Boolean(
        body?.padraoRecebimentos
      );

    const atualizada =
      await prisma.$transaction(
        async (tx) => {
          if (
            alterarPadrao &&
            novoPadrao
          ) {
            await tx.contaFinanceiraInstituicao.updateMany({
              where: {
                instituicaoId:
                  usuario.instituicaoId!,
                padraoRecebimentos:
                  true,
                id: {
                  not: id,
                },
              },
              data: {
                padraoRecebimentos:
                  false,
              },
            });
          }

          if (alterarPadrao) {
            dados.padraoRecebimentos =
              novoPadrao;
          }

          return tx.contaFinanceiraInstituicao.update({
            where: { id, instituicaoId: usuario.instituicaoId!, updatedAt: existente.updatedAt },
            data: dados,
          });
        }
      );

    return NextResponse.json({
      message:
        "Conta financeira atualizada com sucesso.",
      conta:
        serializarConta(
          atualizada
        ),
    });
  } catch (error) {
    console.error(
      "Erro ao atualizar conta financeira:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Erro ao atualizar conta financeira.",
      },
      { status: 500 }
    );
  }
}

// Exclusão definitiva apenas de contas sem vínculos nem integração configurada.
export async function DELETE(req: NextRequest) {
  try {
    const { usuario, resposta } = await autenticar();
    if (!usuario) return resposta!;
    if (!podeEditarContas(usuario)) {
      return NextResponse.json({ codigo: "CONTA_SEM_PERMISSAO" }, { status: 403 });
    }
    const id = Number(req.nextUrl.searchParams.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json({ codigo: "CONTA_INVALIDA" }, { status: 400 });
    }
    const instituicaoId = usuario.instituicaoId!;
    const resultado = await prisma.$transaction(async (tx) => {
      // Bloqueia a linha durante a verificação de vínculos e a exclusão.
      await tx.$queryRaw`SELECT "id" FROM "ContaFinanceiraInstituicao" WHERE "id" = ${id} AND "instituicaoId" = ${instituicaoId} FOR UPDATE`;
      const conta = await tx.contaFinanceiraInstituicao.findFirst({
        where: { id, instituicaoId },
        include: { _count: { select: { cobrancas: true, clientesExternos: true, eventosWebhook: true, recebimentosOnline: true } } },
      });
      if (!conta) return "CONTA_NAO_ENCONTRADA";
      if (conta.padraoRecebimentos) return "CONTA_PADRAO_PROTEGIDA";
      if (conta.integracaoAtiva || conta.webhookAtivo || conta.credenciaisCriptografadas || conta.webhookSecretCriptografado || conta.contaExternaId) return "CONTA_INTEGRADA_PROTEGIDA";
      if (conta._count.cobrancas || conta._count.clientesExternos || conta._count.eventosWebhook || conta._count.recebimentosOnline) return "CONTA_COM_HISTORICO";
      await tx.contaFinanceiraInstituicao.delete({ where: { id_instituicaoId: { id, instituicaoId } } });
      return "CONTA_EXCLUIDA";
    });
    if (resultado === "CONTA_EXCLUIDA") return NextResponse.json({ codigo: resultado });
    return NextResponse.json({ codigo: resultado }, { status: resultado === "CONTA_NAO_ENCONTRADA" ? 404 : 409 });
  } catch (error) {
    console.error("Erro ao excluir conta financeira:", error);
    return NextResponse.json({ codigo: "CONTA_ERRO_EXCLUSAO" }, { status: 500 });
  }
}
