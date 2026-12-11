import nodemailer, { type SendMailOptions } from "nodemailer";
import {
  criarTransporterEmailInstituicao,
  montarRemetenteEmail,
} from "@/lib/email-instituicao/transporter";

async function enviarEmailInstitucionalComFallback(
  instituicaoId: number,
  opcoes: Omit<SendMailOptions, "from">
) {
  try {
    const {
      transporter,
      remetente,
    } = await criarTransporterEmailInstituicao(
      instituicaoId
    );

    return await transporter.sendMail({
      ...opcoes,
      from: montarRemetenteEmail({
        nome: remetente.nome,
        email: remetente.email,
      }),
    });
  } catch (erroInstitucional) {
    console.warn(
      "[EMAIL] SMTP institucional indisponivel. Usando SMTP padrao PHANYX.",
      {
        instituicaoId,
        motivo:
          erroInstitucional instanceof Error
            ? erroInstitucional.message
            : String(erroInstitucional),
      }
    );

    const transporter =
      criarTransporter();

    return await transporter.sendMail({
      ...opcoes,
      from: process.env.EMAIL_FROM,
    });
  }
}


type EnviarEmailAssinaturaContratoInstitucionalParams = {
  instituicaoId: number;
  email: string;
  nome: string;
  instituicao: string;
  titulo: string;
  linkAssinatura: string;
};

export async function enviarEmailAssinaturaContratoInstitucional({
  instituicaoId,
  email,
  nome,
  instituicao,
  titulo,
  linkAssinatura,
}: EnviarEmailAssinaturaContratoInstitucionalParams) {
  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();

  await enviarEmailInstitucionalComFallback(
    instituicaoId,
    {
      to: email,
    subject: `Documento para assinatura - ${instituicao}`,
    html: `
      <div style="margin:0;padding:0;background:#0b1120;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#0f172a;border:1px solid #1e293b;border-radius:24px;overflow:hidden;">

                <tr>
                  <td style="padding:20px 28px;background:#ffffff;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 32px 24px 32px;background:linear-gradient(135deg,#2563eb 0%,#0f172a 100%);text-align:center;">
                    <img
                      src="${imagemFormixUrl}"
                      alt="PHANYX"
                      style="height:130px;max-width:130px;display:block;margin:0 auto 16px auto;"
                    />

                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      Documento para assinatura
                    </div>

                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:30px;line-height:1.2;">
                      ${titulo}
                    </h1>

                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:16px;line-height:1.7;">
                      A instituição <strong>${instituicao}</strong> enviou um documento para sua assinatura.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#e2e8f0;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 24px 0;color:#cbd5e1;font-size:15px;line-height:1.7;">
                      Clique no botão abaixo para acessar o documento e realizar a assinatura.
                    </p>

                    <div style="margin:28px 0;">
                      <a
                        href="${linkAssinatura}"
                        style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:14px;font-size:15px;"
                      >
                        Abrir documento para assinatura
                      </a>
                    </div>

                    <p style="margin:28px 0 0 0;color:#94a3b8;font-size:13px;line-height:1.7;">
                      Se você não reconhece esta solicitação, entre em contato com a instituição.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#0b1220;border-top:1px solid #1e293b;">
                    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;">
                      PHANYX · Plataforma acadêmica SaaS
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
    }
  );
}

type EnviarEmailPrimeiroAcessoInstitucionalParams = {
  instituicaoId: number;
  email: string;
  nome: string;
  senha: string;
  instituicao: string;
  portal: PortalAcesso;
};

export async function enviarEmailPrimeiroAcessoInstitucional({
  instituicaoId,
  email,
  nome,
  senha,
  instituicao,
  portal,
}: EnviarEmailPrimeiroAcessoInstitucionalParams) {
  const loginUrl = getLoginUrlPorPortal(portal);
  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();
  const tituloPortal = getTituloPortal(portal);

  await enviarEmailInstitucionalComFallback(
    instituicaoId,
    {
      to: email,
    subject: "🚀 Seu acesso ao PHANYX foi liberado",
    html: `
      <div style="margin:0;padding:0;background:#0b1120;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#0f172a;border:1px solid #1e293b;border-radius:24px;overflow:hidden;">

                <tr>
                  <td style="padding:20px 28px;background:#ffffff;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 32px 24px 32px;background:linear-gradient(135deg,#2563eb 0%,#0f172a 100%);text-align:center;">
                    <img
                      src="${imagemFormixUrl}"
                      alt="PHANYX dando boas-vindas"
                      style="height:130px;max-width:130px;display:block;margin:0 auto 16px auto;"
                    />

                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      PHANYX
                    </div>

                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:32px;line-height:1.2;">
                      Bem-vindo ao PHANYX
                    </h1>

                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:16px;line-height:1.7;">
                      Seu acesso à instituição <strong>${instituicao}</strong> foi liberado com sucesso.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#e2e8f0;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 24px 0;color:#cbd5e1;font-size:15px;line-height:1.7;">
                      Abaixo estão os dados do seu primeiro acesso ao <strong>${tituloPortal}</strong>:
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 12px;">
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Login
                          </div>
                          <div style="font-size:16px;color:#ffffff;font-weight:bold;word-break:break-word;">
                            ${email}
                          </div>
                        </td>
                      </tr>

                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Senha temporária
                          </div>
                          <div style="font-size:18px;color:#ffffff;font-weight:bold;letter-spacing:1px;">
                            ${senha}
                          </div>
                        </td>
                      </tr>
                    </table>

                    <div style="margin:28px 0;">
                      <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:14px;font-size:15px;">
                        Acessar agora
                      </a>
                    </div>

                    <div style="background:#082f49;border:1px solid #0c4a6e;border-radius:16px;padding:18px 20px;margin-top:12px;">
                      <div style="color:#bae6fd;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
                        Importante
                      </div>

                      <p style="margin:0;color:#e0f2fe;font-size:14px;line-height:1.7;">
                        No primeiro acesso, você deverá trocar sua senha por segurança.
                      </p>
                    </div>

                    <p style="margin:28px 0 0 0;color:#94a3b8;font-size:13px;line-height:1.7;">
                      Este é um email automático de liberação de acesso.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#0b1220;border-top:1px solid #1e293b;">
                    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;">
                      PHANYX · Plataforma acadêmica SaaS
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
    }
  );
}

type EnviarEmailAcessoParams = {
  email: string;
  nome: string;
  senha: string;
  instituicao: string;
};

type EnviarEmailAcessoExistenteParams = {
  email: string;
  nome: string;
  instituicao: string;
};

export async function enviarEmailAcessoExistente({
  email,
  nome,
  instituicao,
}: EnviarEmailAcessoExistenteParams) {
  const transporter = criarTransporter();

  const loginUrl = getLoginUrl();
  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Seu acesso ao PHANYX já está disponível",
    html: `
      <div style="margin:0;padding:0;background:#0b1120;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#0f172a;border:1px solid #1e293b;border-radius:24px;overflow:hidden;">
                
                <tr>
                  <td style="padding:20px 28px;background:#ffffff;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 32px 24px 32px;background:linear-gradient(135deg,#2563eb 0%,#0f172a 100%);text-align:center;">
                    <img
                      src="${imagemFormixUrl}"
                      alt="PHANYX"
                      style="height:120px;max-width:120px;display:block;margin:0 auto 16px auto;"
                    />

                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      PHANYX
                    </div>

                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:30px;line-height:1.2;">
                      Seu acesso já está disponível
                    </h1>

                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:16px;line-height:1.7;">
                      A instituição <strong>${instituicao}</strong> foi ativada e sua conta já existia no sistema.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#e2e8f0;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 24px 0;color:#cbd5e1;font-size:15px;line-height:1.7;">
                      Identificamos que seu usuário administrativo já existia no PHANYX. Por isso, não geramos uma nova senha temporária.
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 12px;">
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Login
                          </div>
                          <div style="font-size:16px;color:#ffffff;font-weight:bold;word-break:break-word;">
                            ${email}
                          </div>
                        </td>
                      </tr>
                    </table>

                    <div style="margin:28px 0;">
                      <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:14px;font-size:15px;">
                        Acessar painel administrativo
                      </a>
                    </div>

                    <div style="background:#082f49;border:1px solid #0c4a6e;border-radius:16px;padding:18px 20px;margin-top:12px;">
                      <div style="color:#bae6fd;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
                        Importante
                      </div>
                      <p style="margin:0;color:#e0f2fe;font-size:14px;line-height:1.7;">
                        Caso não lembre sua senha, use a opção de recuperação de acesso na tela de login ou entre em contato com o suporte.
                      </p>
                    </div>

                    <p style="margin:28px 0 0 0;color:#94a3b8;font-size:13px;line-height:1.7;">
                      Este é um email automático de confirmação de acesso já existente.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#0b1220;border-top:1px solid #1e293b;">
                    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;">
                      PHANYX · Plataforma acadêmica SaaS<br/>
                      Confirmação de acesso administrativo.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
  });
}

type EnviarEmailCobrancaParams = {
  email: string;
  nome: string;
  instituicao: string;
  valor: number | string;
  vencimento?: string | null;
  descricao?: string | null;
  linkCobranca?: string | null;
};

function getAppUrl() {
  return (
    process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    "http://localhost:3000"
  );
}

function getEmailAssetsUrl() {
  const url =
    process.env.NEXT_PUBLIC_EMAIL_ASSETS_URL?.trim() ||
    process.env.NEXT_PUBLIC_BASE_URL?.trim() ||
    "https://www.phanyx.com.br";

  return url.replace(/\/+$/, "");
}

function getLogoUrl() {
  return `${getEmailAssetsUrl()}/images/logo-formax.png`;
}

function getMascotePhanyxUrl() {
  return `${getEmailAssetsUrl()}/images/formix-bemvindo.png`;
}

function getImagemFormixUrl() {
  return getMascotePhanyxUrl();
}

function getBaseUrl() {
  return getAppUrl();
}

function getLoginUrl() {
  return `${getAppUrl()}/login?portal=admin`;
}

function formatarValorBRL(valor: number | string) {
  const numero = Number(valor);
  if (Number.isNaN(numero)) return String(valor);

  return numero.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatarDataBR(data?: string | null) {
  if (!data) return "-";

  try {
    return new Date(data).toLocaleDateString("pt-BR");
  } catch {
    return data;
  }
}

function validarConfigEmail() {
  const obrigatorias = [
    "EMAIL_HOST",
    "EMAIL_PORT",
    "EMAIL_USER",
    "EMAIL_PASS",
    "EMAIL_FROM",
  ];

  const faltando = obrigatorias.filter(
    (chave) => !process.env[chave] || !String(process.env[chave]).trim()
  );

  if (faltando.length > 0) {
    throw new Error(
      `Configuração de email incompleta. Variáveis ausentes: ${faltando.join(", ")}`
    );
  }
}

function criarTransporter() {
  validarConfigEmail();

  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: process.env.EMAIL_SECURE === "true",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

export async function enviarEmailCobranca({
  email,
  nome,
  instituicao,
  valor,
  vencimento,
  descricao,
  linkCobranca,
}: EnviarEmailCobrancaParams) {
  const transporter = criarTransporter();

  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Cobrança PHANYX gerada com sucesso",
    html: `
      <div style="margin:0;padding:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f7;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #dbe3ef;">
                
                <tr>
                  <td style="padding:20px 28px;background:#ffffff;border-bottom:1px solid #e5e7eb;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="background:#f59e0b;padding:14px 24px;text-align:center;">
                    <p style="margin:0;font-size:14px;color:#ffffff;font-weight:bold;">
                      Cobrança gerada com sucesso
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:28px;background:#1d4ed8;">
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="vertical-align:middle;">
                          <div style="color:#dbeafe;font-size:12px;text-transform:uppercase;letter-spacing:1.6px;font-weight:bold;">
                            Plataforma acadêmica SaaS
                          </div>
                          <h1 style="margin:8px 0 0 0;font-size:34px;line-height:1.2;color:#ffffff;">
                            Cobrança PHANYX
                          </h1>
                          <p style="margin:10px 0 0 0;color:#dbeafe;font-size:15px;line-height:1.6;">
                            Sua adesão para a instituição <strong>${instituicao}</strong> foi iniciada.
                          </p>
                        </td>
                        <td align="right" style="vertical-align:middle;">
                          <img
                            src="${imagemFormixUrl}"
                            alt="PHANYX"
                            style="height:110px;max-width:110px;display:block;"
                          />
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px 32px 18px 32px;">
                    <h2 style="margin:0 0 16px 0;font-size:18px;color:#111827;">
                      Olá, ${nome}
                    </h2>

                    <p style="margin:0 0 22px 0;font-size:15px;line-height:1.7;color:#374151;">
                      Sua cobrança da PHANYX foi gerada. Abaixo estão os dados principais para você concluir a contratação da plataforma.
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 12px;">
                      <tr>
                        <td style="background:#f8fafc;border:1px solid #dbe3ef;border-radius:14px;padding:16px 18px;">
                          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Instituição
                          </div>
                          <div style="font-size:16px;color:#111827;font-weight:bold;">
                            ${instituicao}
                          </div>
                        </td>
                      </tr>

                      <tr>
                        <td style="background:#f8fafc;border:1px solid #dbe3ef;border-radius:14px;padding:16px 18px;">
                          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Valor
                          </div>
                          <div style="font-size:18px;color:#111827;font-weight:bold;">
                            ${formatarValorBRL(valor)}
                          </div>
                        </td>
                      </tr>

                      <tr>
                        <td style="background:#f8fafc;border:1px solid #dbe3ef;border-radius:14px;padding:16px 18px;">
                          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Vencimento
                          </div>
                          <div style="font-size:16px;color:#111827;font-weight:bold;">
                            ${formatarDataBR(vencimento)}
                          </div>
                        </td>
                      </tr>

                      <tr>
                        <td style="background:#f8fafc;border:1px solid #dbe3ef;border-radius:14px;padding:16px 18px;">
                          <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Descrição
                          </div>
                          <div style="font-size:15px;color:#111827;font-weight:bold;">
                            ${descricao || "Adesão PHANYX"}
                          </div>
                        </td>
                      </tr>
                    </table>

                    ${linkCobranca
        ? `
                    <div style="text-align:center;margin:28px 0 10px 0;">
                      <a
                        href="${linkCobranca}"
                        style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 24px;border-radius:12px;font-size:15px;"
                      >
                        Visualizar cobrança
                      </a>
                    </div>

                    <p style="margin:12px 0 0 0;font-size:13px;color:#6b7280;line-height:1.7;text-align:center;">
                      Se o botão não abrir, copie e cole este link no navegador:<br />
                      <span style="color:#2563eb;word-break:break-all;">${linkCobranca}</span>
                    </p>
                    `
        : ""
      }

                    <div style="margin-top:28px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:14px;padding:16px 18px;">
                      <div style="font-size:12px;color:#1d4ed8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;font-weight:bold;">
                        Próximo passo
                      </div>
                      <p style="margin:0;font-size:14px;line-height:1.7;color:#1e3a8a;">
                        Após a confirmação do pagamento, sua instituição será ativada automaticamente e você receberá um novo email com login e senha de acesso.
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e5e7eb;">
                    <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.7;text-align:center;">
                      PHANYX • Plataforma acadêmica SaaS<br/>
                      Este é um email automático de cobrança.
                    </p>
                  </td>
                </tr>

              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
  });
}

export async function enviarEmailAcesso({
  email,
  nome,
  senha,
  instituicao,
}: EnviarEmailAcessoParams) {
  const transporter = criarTransporter();

  const loginUrl = getLoginUrl();
  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Seu acesso ao PHANYX foi liberado",
    html: `
      <div style="margin:0;padding:0;background:#0b1120;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#0f172a;border:1px solid #1e293b;border-radius:24px;overflow:hidden;">
                
                <tr>
                  <td style="padding:20px 28px;background:#ffffff;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 32px 24px 32px;background:linear-gradient(135deg,#2563eb 0%,#0f172a 100%);text-align:center;">
                    <img
                      src="${imagemFormixUrl}"
                      alt="PHANYX dando boas-vindas"
                      style="height:130px;max-width:130px;display:block;margin:0 auto 16px auto;"
                    />

                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      PHANYX
                    </div>

                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:32px;line-height:1.2;">
                      Bem-vindo ao PHANYX
                    </h1>

                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:16px;line-height:1.7;">
                      A instituição <strong>${instituicao}</strong> foi ativada com sucesso na plataforma.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#e2e8f0;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 24px 0;color:#cbd5e1;font-size:15px;line-height:1.7;">
                      Seu ambiente administrativo já está pronto. A instituição foi liberada para 60 dias de uso gratuito. Abaixo estão os dados de acesso inicial da sua conta:
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 12px;">
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Login
                          </div>
                          <div style="font-size:16px;color:#ffffff;font-weight:bold;word-break:break-word;">
                            ${email}
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Senha temporária
                          </div>
                          <div style="font-size:18px;color:#ffffff;font-weight:bold;letter-spacing:1px;">
                            ${senha}
                          </div>
                        </td>
                      </tr>
                    </table>

                    <div style="margin:28px 0;">
                      <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:14px;font-size:15px;">
                        Acessar painel administrativo
                      </a>
                    </div>

                    <div style="background:#082f49;border:1px solid #0c4a6e;border-radius:16px;padding:18px 20px;margin-top:12px;">
                      <div style="color:#bae6fd;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
                        Importante
                      </div>
                      <p style="margin:0;color:#e0f2fe;font-size:14px;line-height:1.7;">
                        Por segurança, recomendamos alterar sua senha no primeiro acesso e manter esses dados em local seguro.
                      </p>
                    </div>

                    <p style="margin:28px 0 0 0;color:#94a3b8;font-size:13px;line-height:1.7;">
                      Se você não solicitou este cadastro, responda este email para nosso suporte.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#0b1220;border-top:1px solid #1e293b;">
                    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;">
                      PHANYX · Plataforma acadêmica SaaS<br/>
                      Este é um email automático de liberação de acesso.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
  });

  console.log("✅ EMAIL DE ACESSO PHANYX ENVIADO:", {
    to: email,
    accepted: info.accepted,
    rejected: info.rejected,
    messageId: info.messageId,
    response: info.response,
  });

  return info;
}

type PortalAcesso = "admin" | "professor" | "aluno";

type EnviarEmailPrimeiroAcessoParams = {
  email: string;
  nome: string;
  senha: string;
  instituicao: string;
  portal: PortalAcesso;
};

function getLoginUrlPorPortal(portal: PortalAcesso) {
  return `${getBaseUrl()}/login?portal=${portal}`;
}

function getTituloPortal(portal: PortalAcesso) {
  if (portal === "professor") return "painel do professor";
  if (portal === "aluno") return "painel do aluno";
  return "painel administrativo";
}

export async function enviarEmailPrimeiroAcesso({
  email,
  nome,
  senha,
  instituicao,
  portal,
}: EnviarEmailPrimeiroAcessoParams) {
  const transporter = criarTransporter();

  const loginUrl = getLoginUrlPorPortal(portal);
  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();
  const tituloPortal = getTituloPortal(portal);

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "🚀 Seu acesso ao PHANYX foi liberado",
    html: `
      <div style="margin:0;padding:0;background:#0b1120;font-family:Arial,Helvetica,sans-serif;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b1120;padding:32px 16px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#0f172a;border:1px solid #1e293b;border-radius:24px;overflow:hidden;">
                
                <tr>
                  <td style="padding:20px 28px;background:#ffffff;">
                    <img
                      src="${logoUrl}"
                      alt="PHANYX"
                      style="height:34px;display:block;"
                    />
                  </td>
                </tr>

                <tr>
                  <td style="padding:34px 32px 24px 32px;background:linear-gradient(135deg,#2563eb 0%,#0f172a 100%);text-align:center;">
                    <img
                      src="${imagemFormixUrl}"
                      alt="PHANYX dando boas-vindas"
                      style="height:130px;max-width:130px;display:block;margin:0 auto 16px auto;"
                    />

                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      PHANYX
                    </div>

                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:32px;line-height:1.2;">
                      Bem-vindo ao PHANYX
                    </h1>

                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:16px;line-height:1.7;">
                      Seu acesso à instituição <strong>${instituicao}</strong> foi liberado com sucesso.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#e2e8f0;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 24px 0;color:#cbd5e1;font-size:15px;line-height:1.7;">
                      Abaixo estão os dados do seu primeiro acesso ao <strong>${tituloPortal}</strong>:
                    </p>

                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 12px;">
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Login
                          </div>
                          <div style="font-size:16px;color:#ffffff;font-weight:bold;word-break:break-word;">
                            ${email}
                          </div>
                        </td>
                      </tr>
                      <tr>
                        <td style="background:#111827;border:1px solid #334155;border-radius:16px;padding:18px 20px;">
                          <div style="font-size:12px;color:#94a3b8;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">
                            Senha temporária
                          </div>
                          <div style="font-size:18px;color:#ffffff;font-weight:bold;letter-spacing:1px;">
                            ${senha}
                          </div>
                        </td>
                      </tr>
                    </table>

                    <div style="margin:28px 0;">
                      <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:14px;font-size:15px;">
                        Acessar agora
                      </a>
                    </div>

                    <div style="background:#082f49;border:1px solid #0c4a6e;border-radius:16px;padding:18px 20px;margin-top:12px;">
                      <div style="color:#bae6fd;font-size:13px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:8px;">
                        Importante
                      </div>
                      <p style="margin:0;color:#e0f2fe;font-size:14px;line-height:1.7;">
                        No primeiro acesso, você deverá trocar sua senha por segurança.
                      </p>
                    </div>

                    <p style="margin:28px 0 0 0;color:#94a3b8;font-size:13px;line-height:1.7;">
                      Este é um email automático de liberação de acesso.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#0b1220;border-top:1px solid #1e293b;">
                    <p style="margin:0;color:#64748b;font-size:12px;line-height:1.7;">
                      PHANYX · Plataforma acadêmica SaaS
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
  });
}
export { criarTransporter };

type EnviarEmailAssinaturaContratoParams = {
  email: string;
  nome: string;
  instituicao: string;
  titulo?: string;
  linkAssinatura: string;
};

export async function enviarEmailAssinaturaContrato({
  email,
  nome,
  instituicao,
  titulo,
  linkAssinatura,
}: EnviarEmailAssinaturaContratoParams) {
  const transporter = criarTransporter();

  const logoUrl = getLogoUrl();
  const imagemFormixUrl = getImagemFormixUrl();

  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Assinatura de documento - PHANYX",
    html: `
      <div style="margin:0;padding:0;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;">
        <table width="100%" cellspacing="0" cellpadding="0" style="background:#eef2f7;padding:32px 16px;">
          <tr>
            <td align="center">
              <table width="100%" cellspacing="0" cellpadding="0" style="max-width:720px;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #dbe3ef;">
                <tr>
                  <td style="padding:20px 28px;background:#ffffff;border-bottom:1px solid #e5e7eb;">
                    <img src="${logoUrl}" alt="PHANYX" style="height:34px;display:block;" />
                  </td>
                </tr>

                <tr>
                  <td style="padding:30px;background:linear-gradient(135deg,#0f172a,#2563eb);text-align:center;">
                    <img src="${imagemFormixUrl}" alt="PHANYX" style="height:120px;max-width:120px;display:block;margin:0 auto 16px auto;" />
                    <div style="font-size:12px;letter-spacing:1.5px;color:#bfdbfe;font-weight:bold;text-transform:uppercase;">
                      Assinatura digital
                    </div>
                    <h1 style="margin:12px 0 0 0;color:#ffffff;font-size:30px;line-height:1.2;">
                      Documento aguardando sua assinatura
                    </h1>
                    <p style="margin:12px 0 0 0;color:#dbeafe;font-size:15px;line-height:1.7;">
                      A instituição <strong>${instituicao}</strong> enviou um documento para assinatura.
                    </p>
                  </td>
                </tr>

                <tr>
                  <td style="padding:32px;">
                    <p style="margin:0 0 16px 0;color:#111827;font-size:16px;line-height:1.7;">
                      Olá, <strong>${nome}</strong>.
                    </p>

                    <p style="margin:0 0 22px 0;color:#374151;font-size:15px;line-height:1.7;">
                      Você recebeu um documento ${titulo ? `<strong>${titulo}</strong>` : ""} para ler e assinar eletronicamente pela plataforma PHANYX.
                    </p>

                    <div style="text-align:center;margin:30px 0;">
                      <a href="${linkAssinatura}" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:bold;padding:15px 26px;border-radius:14px;font-size:15px;">
                        Abrir documento para assinatura
                      </a>
                    </div>

                    <p style="margin:18px 0 0 0;color:#64748b;font-size:13px;line-height:1.7;text-align:center;">
                      Se o botão não abrir, copie e cole este link no navegador:<br/>
                      <span style="color:#2563eb;word-break:break-all;">${linkAssinatura}</span>
                    </p>

                    <div style="margin-top:28px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:14px;padding:16px 18px;">
                      <p style="margin:0;color:#1e3a8a;font-size:14px;line-height:1.7;">
                        Ao assinar, o sistema registrará data, hora, IP e identificação do navegador para segurança e validação do documento.
                      </p>
                    </div>
                  </td>
                </tr>

                <tr>
                  <td style="padding:20px 32px;background:#f8fafc;border-top:1px solid #e5e7eb;">
                    <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.7;text-align:center;">
                      PHANYX • Plataforma acadêmica SaaS<br/>
                      Este é um email automático de assinatura de documento.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </div>
    `,
  });
}

type EnviarEmailBoletoInstitucionalParams = {
  instituicaoId: number;
  email: string;
  nome: string;
  descricao: string;
  valor: number;
  moeda: string;
  vencimento: Date;
  boletoUrl?: string | null;
  linhaDigitavel?: string | null;
  locale?: string | null;
};

function escaparHtmlBoleto(valor: unknown) {
  return String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function textosEmailBoleto(locale?: string | null) {
  const chave = String(locale || "pt-BR");

  const textos: Record<string, {
    subject: string;
    title: string;
    hello: string;
    intro: string;
    value: string;
    due: string;
    open: string;
    line: string;
    footer: string;
  }> = {
    "pt-BR": {
      subject: "Boleto",
      title: "Boleto para pagamento",
      hello: "Olá",
      intro: "Seguem os dados do boleto referente a",
      value: "Valor",
      due: "Vencimento",
      open: "Abrir boleto",
      line: "Linha digitável",
      footer: "Esta mensagem foi enviada pela instituição através do PHANYX.",
    },
    "pt-PT": {
      subject: "Boleto",
      title: "Boleto para pagamento",
      hello: "Olá",
      intro: "Seguem os dados do boleto referente a",
      value: "Valor",
      due: "Vencimento",
      open: "Abrir boleto",
      line: "Linha de pagamento",
      footer: "Esta mensagem foi enviada pela instituição através do PHANYX.",
    },
    "en-US": {
      subject: "Bank slip",
      title: "Bank slip for payment",
      hello: "Hello",
      intro: "Here are the bank-slip details for",
      value: "Amount",
      due: "Due date",
      open: "Open bank slip",
      line: "Payment line",
      footer: "This message was sent by the institution through PHANYX.",
    },
    "es-ES": {
      subject: "Boleto",
      title: "Boleto para pago",
      hello: "Hola",
      intro: "Estos son los datos del boleto correspondiente a",
      value: "Importe",
      due: "Vencimiento",
      open: "Abrir boleto",
      line: "Línea de pago",
      footer: "Este mensaje fue enviado por la institución a través de PHANYX.",
    },
    "fr-FR": {
      subject: "Bordereau bancaire",
      title: "Bordereau pour paiement",
      hello: "Bonjour",
      intro: "Voici les informations du bordereau concernant",
      value: "Montant",
      due: "Échéance",
      open: "Ouvrir le bordereau",
      line: "Ligne de paiement",
      footer: "Ce message a été envoyé par l'établissement via PHANYX.",
    },
  };

  return textos[chave] || textos["pt-BR"];
}

export async function enviarEmailBoletoInstitucional({
  instituicaoId,
  email,
  nome,
  descricao,
  valor,
  moeda,
  vencimento,
  boletoUrl,
  linhaDigitavel,
  locale,
}: EnviarEmailBoletoInstitucionalParams) {
  const textos = textosEmailBoleto(locale);

  const localeSeguro =
    ["pt-BR", "pt-PT", "en-US", "es-ES", "fr-FR"].includes(
      String(locale || "")
    )
      ? String(locale)
      : "pt-BR";

  const moedaSegura =
    String(moeda || "BRL").trim().toUpperCase() || "BRL";

  let valorFormatado: string;

  try {
    valorFormatado =
      new Intl.NumberFormat(localeSeguro, {
        style: "currency",
        currency: moedaSegura,
      }).format(Number(valor || 0));
  } catch {
    valorFormatado =
      new Intl.NumberFormat(localeSeguro, {
        style: "currency",
        currency: "BRL",
      }).format(Number(valor || 0));
  }

  const vencimentoFormatado =
    new Intl.DateTimeFormat(localeSeguro).format(vencimento);

  const linkHtml = boletoUrl
    ? `
      <div style="margin:26px 0;">
        <a href="${escaparHtmlBoleto(boletoUrl)}"
          style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:12px;">
          ${escaparHtmlBoleto(textos.open)}
        </a>
      </div>
    `
    : "";

  const linhaHtml = linhaDigitavel
    ? `
      <div style="margin-top:22px;padding:16px;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;">
        <div style="font-size:12px;color:#64748b;margin-bottom:6px;">
          ${escaparHtmlBoleto(textos.line)}
        </div>
        <div style="font-family:monospace;font-size:14px;color:#0f172a;word-break:break-all;">
          ${escaparHtmlBoleto(linhaDigitavel)}
        </div>
      </div>
    `
    : "";

  await enviarEmailInstitucionalComFallback(
    instituicaoId,
    {
      to: email,
      subject: `${textos.subject} - ${descricao}`,
      html: `
        <div style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
          <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:18px;padding:28px;">
            <h1 style="margin:0;color:#0f172a;font-size:24px;">
              ${escaparHtmlBoleto(textos.title)}
            </h1>

            <p style="margin:18px 0 0;color:#334155;line-height:1.7;">
              ${escaparHtmlBoleto(textos.hello)},
              <strong>${escaparHtmlBoleto(nome)}</strong>.
            </p>

            <p style="margin:10px 0 0;color:#475569;line-height:1.7;">
              ${escaparHtmlBoleto(textos.intro)}
              <strong>${escaparHtmlBoleto(descricao)}</strong>.
            </p>

            <div style="margin-top:22px;padding:18px;background:#f8fafc;border-radius:14px;">
              <div style="margin-bottom:8px;color:#475569;">
                <strong>${escaparHtmlBoleto(textos.value)}:</strong>
                ${escaparHtmlBoleto(valorFormatado)}
              </div>
              <div style="color:#475569;">
                <strong>${escaparHtmlBoleto(textos.due)}:</strong>
                ${escaparHtmlBoleto(vencimentoFormatado)}
              </div>
            </div>

            ${linkHtml}
            ${linhaHtml}

            <p style="margin:24px 0 0;color:#64748b;font-size:12px;line-height:1.6;">
              ${escaparHtmlBoleto(textos.footer)}
            </p>
          </div>
        </div>
      `,
    }
  );
}

export async function prepararEmailDocumentoDocente(instituicaoId: number) {
  const institucional = await criarTransporterEmailInstituicao(instituicaoId).catch(() => null);
  const transporter = institucional?.transporter ?? criarTransporter();
  const from = institucional ? montarRemetenteEmail(institucional.remetente) : process.env.EMAIL_FROM;
  return (opcoes: Omit<SendMailOptions, "from">) => transporter.sendMail({ ...opcoes, from });
}

export async function enviarEmailMatriculaProfetasMenores(dados: {
  instituicaoId: number;
  nome: string;
  email: string;
  senhaTemporaria?: string;
  linkPortal: string;
  linkAssinatura: string;
  valorPago: string;
}) {
  await enviarEmailInstitucionalComFallback(dados.instituicaoId, {
    to: dados.email,
    subject: "IBE | Matrícula confirmada em Profetas Menores",
    text: [
      `Olá, ${dados.nome}!`,
      `Seu pagamento de ${dados.valorPago} foi compensado. Sua matrícula no Curso de Verão Online — Profetas Menores está ativa, com os três módulos incluídos.`,
      `Acesse o Portal do Aluno: ${dados.linkPortal}`,
      `Seu login é o e-mail ${dados.email}.`,
      dados.senhaTemporaria
        ? `Senha temporária: ${dados.senhaTemporaria}\nTroque a senha no primeiro acesso e complete seu cadastro no portal.`
        : "Use a senha do seu cadastro. Se precisar redefini-la, use a opção Esqueci minha senha na página de login.",
      `Assine digitalmente o contrato de matrícula para acessar as aulas: ${dados.linkAssinatura}`,
      "Instituto Batista de Educação",
    ].join("\n\n"),
  });
}

export async function enviarEmailRecuperacaoPixProfetasMenores(dados: {
  instituicaoId: number;
  email: string;
  linkPagamento: string;
}) {
  await enviarEmailInstitucionalComFallback(dados.instituicaoId, {
    to: dados.email,
    subject: "IBE | Retome o Pix de Profetas Menores",
    text: [
      "Você solicitou o link do Pix já preparado para sua inscrição no Curso de Verão Online — Profetas Menores.",
      `Abra a página do pedido para consultar a validade e os dados do Pix: ${dados.linkPagamento}`,
      "Se você já pagou, aguarde a conferência do IBE. Se o prazo terminou, consulte a secretaria antes de pagar.",
      "Instituto Batista de Educação",
    ].join("\n\n"),
  });
}
