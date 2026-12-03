import "server-only";

import { createHash } from "node:crypto";

type Componentes = Record<"base" | "alunos" | "polos", number>;
type Elegibilidade = Record<keyof Componentes, boolean>;
const { cobrar } = require("./planejar-cobrancas.cjs") as {
  cobrar: (valores: Componentes, elegibilidade: Elegibilidade, ciclo: number) => { pagar: number };
};

const planos = ["ESSENCIAL", "PROFISSIONAL", "ENTERPRISE"] as const;
type Plano = typeof planos[number];
type Proposta = Elegibilidade & (
  | { plano: Exclude<Plano, "ENTERPRISE"> }
  | { plano: "ENTERPRISE"; unidadesIncluidas: number; unidadeExtraCentavos: number }
);

export function lerPropostaMigracao(dados: unknown): Proposta | null {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) return null;
  const p = dados as Record<string, unknown>;
  const plano = planos.find(item => item === p.plano);
  if (!plano || typeof p.base !== "boolean" || typeof p.alunos !== "boolean" || typeof p.polos !== "boolean") return null;
  if (!p.base && !p.alunos && !p.polos) return null;
  const elegibilidade = { base: p.base, alunos: p.alunos, polos: p.polos };

  if (plano !== "ENTERPRISE") return { ...elegibilidade, plano };
  const { unidadesIncluidas, unidadeExtraCentavos } = p;
  if (
    typeof unidadesIncluidas !== "number" || !Number.isSafeInteger(unidadesIncluidas) || unidadesIncluidas < 1 || unidadesIncluidas > 2147483647 ||
    typeof unidadeExtraCentavos !== "number" || !Number.isSafeInteger(unidadeExtraCentavos) ||
    unidadeExtraCentavos < 0 || unidadeExtraCentavos > 9999999999
  ) return null;
  return { ...elegibilidade, plano, unidadesIncluidas, unidadeExtraCentavos };
}

export function hashConviteMigracao(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

type DadosConvite = {
  status: string;
  aprovadaEm: Date | null;
  aprovadaPorId: number | null;
  comprovanteChave: string | null;
  conviteExpiraEm: Date | null;
  conviteUsadoEm?: Date | null;
  adesaoInstituicaoId?: string | null;
  assinaturaPhanyxId?: number | null;
  cnpj: string;
  emailContato: string;
  descontoPercentual: unknown;
  quantidadeMensalidades: number;
  itensElegiveis: unknown;
};

export function validarConviteMigracao(
  convite: DadosConvite,
  adesao: { cnpj: string; email: string; plano: string },
  agora: Date,
) {
  const proposta = lerPropostaMigracao(convite.itensElegiveis);
  if (
    !proposta || convite.status !== "APROVADA" || !convite.aprovadaEm ||
    !convite.aprovadaPorId || !convite.comprovanteChave || !convite.conviteExpiraEm ||
    convite.conviteExpiraEm <= agora || convite.conviteUsadoEm ||
    convite.adesaoInstituicaoId || convite.assinaturaPhanyxId ||
    convite.cnpj !== adesao.cnpj || convite.emailContato !== adesao.email ||
    proposta.plano !== adesao.plano || Number(convite.descontoPercentual) !== 70 ||
    convite.quantidadeMensalidades !== 12
  ) return null;
  return proposta;
}

export function valorPromocionalCentavos(valores: Componentes, elegibilidade: Elegibilidade) {
  return cobrar(valores, elegibilidade, 1).pagar;
}
