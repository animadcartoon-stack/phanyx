"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import withAuth from "@/components/auth/withAuth";
import Link from "next/link";
import ExtratoAsaasMaster from "@/components/master/ExtratoAsaasMaster";
import financeiroStyles from "./master-financeiro.module.css";

type DashboardMasterResponse = {
  geradoEm: string;
  filtros: {
    busca: string;
    status: string;
    plano: string;
  };
  resumo: {
    totalInstituicoes: number;
    totalAdesoes: number;
    totalPagas: number;
    totalPendentes: number;
    totalComInstituicaoCriada: number;
    faturamentoPago: number;
    faturamentoPrevisto: number;
    totalInstituicoesFiltradas: number;
    totalAdesoesFiltradas: number;
    totalInstituicoesAtivas: number;
    totalInstituicoesIsentas: number;
    porOrigem: { tipo: string; registros: number; pagos: number; valorMarcadoPago: number }[];
  };
  opcoes: {
    planos: string[];
    status: string[];
  };
  instituicoes: {
    id: number;
    nome: string;
    slug?: string | null;
    plano?: string | null;
    createdAt?: string;
    _count?: {
      alunos: number;
      professores: number;
    };
  }[];
  adesoes: {
    tipo: string;
    id: string;
    nomeResponsavel: string;
    nomeInstituicao: string;
    email: string;
    telefone?: string | null;
    plano: string;
    valor: number | string;
    status: string;
    createdAt?: string;
    instituicaoId?: number | null;
    asaasId?: string | null;
  }[];
};

type FeedbackPhanyx = {
  id: number;
  instituicaoId: number;
  usuarioId?: number | null;
  tipo: string;
  titulo?: string | null;
  mensagem: string;
  prioridade: string;
  status: string;
  criadoEm?: string;
  instituicao?: {
    id: number;
    nome: string;
    slug?: string | null;
  };
};

type FeedbackMasterResponse = {
  registros: FeedbackPhanyx[];
};

type UsuarioSuporte = {
  id: number;
  nome?: string | null;
  email: string;
  role: string;
  ativo: boolean;
  instituicaoId?: number | null;
  portal: "admin" | "professor" | "aluno";
  destino: string;
  instituicao?: {
    id: number;
    nome: string;
    slug?: string | null;
    ativo?: boolean;
  } | null;
};

function formatarData(data?: string) {
  if (!data) return "-";

  try {
    return new Date(data).toLocaleString("pt-BR");
  } catch {
    return data;
  }
}

function formatarValor(valor: number | string) {
  const numero = Number(valor);
  if (Number.isNaN(numero)) return String(valor);

  return numero.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function classeStatus(status?: string) {
  const valor = String(status || "").toUpperCase();

  if (valor === "PAGO") {
    return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20";
  }

  if (valor === "PENDING") {
    return "bg-amber-500/15 text-amber-300 border border-amber-500/20";
  }

  if (valor === "CANCELADO") {
    return "bg-red-500/15 text-red-300 border border-red-500/20";
  }

  return "bg-slate-500/15 text-slate-300 border border-slate-500/20";
}

function CardResumo({
  titulo,
  valor,
  descricao,
}: {
  titulo: string;
  valor: string | number;
  descricao: string;
}) {

  return (
    <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
      <p className="text-sm uppercase tracking-[0.18em] text-slate-400">
        {titulo}
      </p>
      <p className="mt-3 text-4xl font-bold text-white">{valor}</p>
      <p className="mt-2 text-sm text-slate-500">{descricao}</p>
    </div>

  );
}

function MasterPage() {
  const requisicaoDashboard = useRef(0);
  const [erroFeedbacks, setErroFeedbacks] = useState("");
  const [data, setData] = useState<DashboardMasterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState("");
  const [feedbacksPhanyx, setFeedbacksPhanyx] = useState<FeedbackPhanyx[]>([]);

  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("TODOS");
  const [plano, setPlano] = useState("TODOS");

  const [emailSuporte, setEmailSuporte] =
  useState("");

const [motivoSuporte, setMotivoSuporte] =
  useState("");

const [usuarioSuporte, setUsuarioSuporte] =
  useState<UsuarioSuporte | null>(null);

const [buscandoUsuarioSuporte, setBuscandoUsuarioSuporte] =
  useState(false);

const [iniciandoSuporte, setIniciandoSuporte] =
  useState(false);

const [erroSuporte, setErroSuporte] =
  useState("");

  async function carregarDashboard() {
    const sequencia = ++requisicaoDashboard.current;
    try {
      setLoading(true);
      setErro("");

      const params = new URLSearchParams();

      if (busca.trim()) params.set("busca", busca.trim());
      if (status && status !== "TODOS") params.set("status", status);
      if (plano && plano !== "TODOS") params.set("plano", plano);

      const url = `/api/master/dashboard${params.toString() ? `?${params.toString()}` : ""}`;

      const res = await fetch(url, {
        credentials: "include",
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        throw new Error(json?.error || "Erro ao carregar painel master.");
      }

      if (sequencia === requisicaoDashboard.current) setData(json);
    } catch (e: any) {
      if (sequencia === requisicaoDashboard.current) setErro(e?.message || "Erro ao carregar painel master.");
    } finally {
      if (sequencia === requisicaoDashboard.current) setLoading(false);
    }
  }

  async function carregarFeedbacksPhanyx() {
  try {
    const res = await fetch("/api/master/ouvidoria", {
      credentials: "include",
      cache: "no-store",
    });

    const json: FeedbackMasterResponse = await res.json();

    if (!res.ok) throw new Error("Falha ao consultar feedbacks.");
    setErroFeedbacks("");
    if (res.ok) {
      setFeedbacksPhanyx(Array.isArray(json.registros) ? json.registros : []);
    }
  } catch {
    setErroFeedbacks("Não foi possível consultar os feedbacks. Os indicadores estão indisponíveis.");
    setFeedbacksPhanyx([]);
  }
}

  useEffect(() => {
  carregarFeedbacksPhanyx();
  return () => { requisicaoDashboard.current++; };
}, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      carregarDashboard();
    }, 350);

    return () => clearTimeout(timer);
  }, [busca, status, plano]);

  const resumoVisual = useMemo(() => {
    if (!data) return null;

    return [
      {
        titulo: "Instituições",
        valor: data.resumo.totalInstituicoes,
        descricao: "Cadastros existentes no banco, incluindo ambientes de teste.",
      },
      {
        titulo: "Adesões",
        valor: data.resumo.totalAdesoes,
        descricao: "Registros de adesão institucional, sem misturar matrículas de alunos.",
      },
      {
        titulo: "Pagas",
        valor: data.resumo.totalPagas,
        descricao: "Status interno da adesão. Consulte as movimentações financeiras no extrato Asaas acima.",
      },
      {
        titulo: "Pendentes",
        valor: data.resumo.totalPendentes,
        descricao: "Adesões com status pendente de pagamento no cadastro.",
      },
      {
        titulo: "Com instituição criada",
        valor: data.resumo.totalComInstituicaoCriada,
        descricao: "Adesões com vínculo válido a uma instituição cadastrada.",
      },
      {
        titulo: "Adesões: valor marcado pago",
        valor: formatarValor(data.resumo.faturamentoPago),
        descricao: "Somente adesões institucionais; exclui isentas e cobranças repetidas. Pode conter testes.",
      },
    ];
  }, [data]);

  const resumoIA = useMemo(() => {
  const total = feedbacksPhanyx.length;

  const abertos = feedbacksPhanyx.filter(
    (item) => item.status !== "RESOLVIDO" && item.status !== "IMPLEMENTADO"
  ).length;

  const sugestoes = feedbacksPhanyx.filter(
    (item) => item.tipo === "Sugestão"
  ).length;

  const reclamacoes = feedbacksPhanyx.filter(
    (item) => item.tipo === "Reclamação"
  ).length;

  const urgentes = feedbacksPhanyx.filter(
    (item) =>
      item.prioridade === "ALTA" || item.prioridade === "URGENTE"
  ).length;

  const instituicoes = new Set(
    feedbacksPhanyx.map((item) => item.instituicaoId)
  ).size;

  return [
    {
      titulo: "Feedbacks PHANYX",
      valor: total,
      descricao: "Manifestações enviadas pelos administradores das instituições.",
    },
    {
      titulo: "Pendentes de análise",
      valor: abertos,
      descricao: "Demandas que ainda precisam de resposta ou decisão.",
    },
    {
      titulo: "Sugestões de melhoria",
      valor: sugestoes,
      descricao: "Ideias reais enviadas por usuários da plataforma.",
    },
    {
      titulo: "Reclamações",
      valor: reclamacoes,
      descricao: "Pontos críticos que podem impactar experiência e retenção.",
    },
    {
      titulo: "Prioridade alta",
      valor: urgentes,
      descricao: "Demandas marcadas como alta ou urgente.",
    },
    {
      titulo: "Instituições engajadas",
      valor: instituicoes,
      descricao: "Instituições que já enviaram feedback ao PHANYX.",
    },
  ];
}, [feedbacksPhanyx]);

async function buscarUsuarioParaSuporte() {
  const emailNormalizado = emailSuporte
    .trim()
    .toLowerCase();

  if (!emailNormalizado) {
    setErroSuporte(
      "Informe o e-mail de login do usuário."
    );
    return;
  }

  try {
    setBuscandoUsuarioSuporte(true);
    setErroSuporte("");
    setUsuarioSuporte(null);
    setMotivoSuporte("");

    const res = await fetch(
      `/api/master/impersonacao/buscar?email=${encodeURIComponent(
        emailNormalizado
      )}`,
      {
        credentials: "include",
        cache: "no-store",
      }
    );

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(
        data?.error ||
          "Não foi possível localizar o usuário."
      );
    }

    setUsuarioSuporte(data.usuario);
  } catch (error: any) {
    setErroSuporte(
      error?.message ||
        "Não foi possível localizar o usuário."
    );
  } finally {
    setBuscandoUsuarioSuporte(false);
  }
}

async function iniciarAcessoDeSuporte() {
  if (!usuarioSuporte) {
    setErroSuporte(
      "Localize primeiro o usuário."
    );
    return;
  }

  if (motivoSuporte.trim().length < 5) {
    setErroSuporte(
      "Informe o motivo do atendimento com pelo menos 5 caracteres."
    );
    return;
  }

  try {
    setIniciandoSuporte(true);
    setErroSuporte("");

    const res = await fetch(
      "/api/master/impersonacao/iniciar",
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          usuarioAlvoId: usuarioSuporte.id,
          motivo: motivoSuporte.trim(),
        }),
      }
    );

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      throw new Error(
        data?.error ||
          "Não foi possível iniciar o atendimento."
      );
    }

    window.location.assign(
      data?.destino ||
        usuarioSuporte.destino ||
        "/admin"
    );
  } catch (error: any) {
    setErroSuporte(
      error?.message ||
        "Não foi possível iniciar o atendimento."
    );
  } finally {
    setIniciandoSuporte(false);
  }
}

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-white md:px-6 md:py-10">
      <div className="mx-auto max-w-7xl space-y-8">
        <section className="phanyx-master-hero overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-8 shadow-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-blue-300">
            Painel master PHANYX
          </p>
<Link
  href="/admin"
  className="phanyx-master-back inline-flex rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
>
  ← Voltar para Admin
</Link>
          <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <h1 className="text-4xl font-bold text-white md:text-5xl">
  Controle global da plataforma
</h1>
              <p className="mt-4 text-lg leading-8 text-white">
                Acompanhe instituições, adesões, conversão comercial e a
                expansão operacional do PHANYX em um só painel.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 text-sm text-slate-200">
              <p className="font-semibold text-white">Visão executiva</p>
              <p className="mt-1 text-slate-300">
                Busca, filtros e monitoramento comercial/operacional.
              </p>
            </div>
          </div>
        </section>

        <ExtratoAsaasMaster />

        <section className="rounded-3xl border border-amber-400/30 bg-slate-900 p-6 shadow-xl">
  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.25em] text-amber-300">
        Suporte PHANYX
      </p>

      <h2 className="mt-2 text-2xl font-bold text-white">
        Entrar como usuário
      </h2>

      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
        Localize uma conta pelo e-mail e acesse temporariamente
        o ambiente do usuário para prestar suporte. Nenhuma senha
        será exibida ou alterada.
      </p>
    </div>

    <span className="inline-flex rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
      Acesso auditado
    </span>
  </div>

  <div className="mt-6 flex flex-col gap-3 md:flex-row">
    <input
      type="email"
      value={emailSuporte}
      onChange={(e) => {
        setEmailSuporte(e.target.value);
        setUsuarioSuporte(null);
        setErroSuporte("");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          void buscarUsuarioParaSuporte();
        }
      }}
      placeholder="E-mail de login do usuário"
      className="min-w-0 flex-1 rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-amber-400"
    />

    <button
      type="button"
      onClick={buscarUsuarioParaSuporte}
      disabled={buscandoUsuarioSuporte}
      className="rounded-2xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {buscandoUsuarioSuporte
        ? "Buscando..."
        : "Buscar usuário"}
    </button>
  </div>

  {erroSuporte && (
    <div className="mt-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm font-medium text-red-200">
      {erroSuporte}
    </div>
  )}

  {usuarioSuporte && (
    <div className="mt-6 rounded-3xl border border-slate-700 bg-slate-950 p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-lg font-bold text-white">
            {usuarioSuporte.nome ||
              usuarioSuporte.email}
          </p>

          <p className="mt-1 text-sm text-slate-400">
            {usuarioSuporte.email}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">
              Perfil: {usuarioSuporte.role}
            </span>

            <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-bold text-violet-300">
              Portal: {usuarioSuporte.portal}
            </span>

            <span
              className={[
                "rounded-full border px-3 py-1 text-xs font-bold",
                usuarioSuporte.ativo
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-300",
              ].join(" ")}
            >
              {usuarioSuporte.ativo
                ? "Conta ativa"
                : "Conta inativa"}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-sm">
          <p className="text-slate-500">
            Instituição
          </p>

          <p className="mt-1 font-bold text-white">
            {usuarioSuporte.instituicao?.nome ||
              "Não informada"}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <label className="mb-2 block text-sm font-bold text-slate-300">
          Motivo do atendimento
        </label>

        <textarea
          value={motivoSuporte}
          onChange={(e) =>
            setMotivoSuporte(e.target.value)
          }
          maxLength={1000}
          rows={3}
          placeholder="Ex.: Usuário relatou dificuldade para localizar uma matrícula e autorizou o suporte a verificar a conta."
          className="w-full resize-none rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-amber-400"
        />

        <p className="mt-1 text-right text-xs text-slate-500">
          {motivoSuporte.length}/1000
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-xs leading-5 text-slate-500">
          O acesso será temporário, identificado por uma faixa
          permanente e registrado no histórico de auditoria.
        </p>

        <button
          type="button"
          onClick={iniciarAcessoDeSuporte}
          disabled={
            iniciandoSuporte ||
            !usuarioSuporte.ativo ||
            motivoSuporte.trim().length < 5
          }
          className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
        >
          {iniciandoSuporte
            ? "Iniciando acesso..."
            : "Entrar como este usuário"}
        </button>
      </div>
    </div>
  )}
</section>

        <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="xl:col-span-2">
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Buscar por instituição, responsável, email, plano ou status
              </label>
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Digite para buscar..."
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Filtrar por status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-blue-500"
              >
                <option value="TODOS">Todos</option>
                {data?.opcoes?.status?.map((item) => (
                  <option key={item} value={item.toUpperCase()}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Filtrar por plano
              </label>
              <select
                value={plano}
                onChange={(e) => setPlano(e.target.value)}
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-blue-500"
              >
                <option value="TODOS">Todos</option>
                {data?.opcoes?.planos?.map((item) => (
                  <option key={item} value={item.toUpperCase()}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setBusca("");
                setStatus("TODOS");
                setPlano("TODOS");
              }}
              className="rounded-2xl border border-slate-700 bg-slate-950 px-4 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-500"
            >
              Limpar filtros
            </button>

            <button
              type="button"
              onClick={carregarDashboard}
              className="rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Atualizar painel
            </button>

            <Link
              href="/master/migracoes"
              className="rounded-2xl border border-cyan-600 bg-slate-950 px-4 py-2 text-sm font-semibold text-cyan-200 transition hover:bg-slate-800"
            >
              Solicitações de migração
            </Link>
          </div>
        </section>

        {loading && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-xl">
            Carregando painel master...
          </div>
        )}

        {!loading && erro && (
          <div className="rounded-3xl border border-red-500/30 bg-red-500/10 p-6 text-red-200 shadow-xl">
            {erro}
          </div>
        )}

        {!loading && !erro && data && (
          <>
            <div role="note" className={financeiroStyles.cadastroNote}>
              Cadastros PHANYX consultados em {formatarData(data.geradoEm)}. Os cartões e listas abaixo representam registros da plataforma, incluindo testes. Confira o saldo e as movimentações financeiras no bloco Asaas acima.
            </div>
            <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {resumoVisual?.map((card) => (
                <CardResumo
                  key={card.titulo}
                  titulo={card.titulo}
                  valor={card.valor}
                  descricao={card.descricao}
                />
              ))}
            </section>

<section className="rounded-3xl border border-cyan-500/20 bg-slate-900 p-6 shadow-xl">
  <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
    <div>
      <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-300">
        Inteligência PHANYX
      </p>
      <h2 className="mt-2 text-2xl font-bold text-white">
        Feedbacks recebidos pela plataforma
      </h2>
      <p className="mt-2 text-sm text-slate-400">
        Dados reais enviados pelos administradores das instituições para orientar melhorias do PHANYX.
      </p>
    </div>

    <a
      href="/master/ouvidoria"
      className="rounded-2xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-400"
    >
      Abrir central de feedbacks
    </a>
  </div>

  {erroFeedbacks && <p role="alert" className="mt-4 text-amber-300">{erroFeedbacks}</p>}
  <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    {!erroFeedbacks && resumoIA.map((card) => (
      <CardResumo
        key={card.titulo}
        titulo={card.titulo}
        valor={card.valor}
        descricao={card.descricao}
      />
    ))}
  </div>

  <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950 p-5">
    <h3 className="text-lg font-bold text-white">
      Últimos feedbacks recebidos
    </h3>

    <div className="mt-4 space-y-3">
      {feedbacksPhanyx.slice(0, 4).map((item) => (
        <div
          key={item.id}
          className="rounded-2xl border border-slate-800 bg-slate-900 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-white">
              {item.tipo} • {item.instituicao?.nome || `Instituição #${item.instituicaoId}`}
            </p>

            <span className="rounded-full bg-blue-500/15 px-3 py-1 text-xs font-bold text-blue-300">
              {item.status}
            </span>
          </div>

          <p className="mt-2 text-sm text-slate-300">
            {item.titulo || item.mensagem}
          </p>
        </div>
      ))}

      {!erroFeedbacks && feedbacksPhanyx.length === 0 && (
        <p className="text-sm text-slate-500">
          Nenhum feedback PHANYX recebido ainda.
        </p>
      )}
    </div>
  </div>
</section>

            <section className="grid gap-4 md:grid-cols-3" aria-label="Pagamentos por origem">
              {data.resumo.porOrigem.map(origem => <CardResumo key={origem.tipo}
                titulo={origem.tipo === "ADESAO_INSTITUICAO" ? "Adesões PHANYX" : origem.tipo === "MATRICULA_IBE" ? "Matrículas online IBE" : "Checkout PHANYX"}
                valor={formatarValor(origem.valorMarcadoPago)}
                descricao={`${origem.pagos} registros com status pago entre ${origem.registros} registros desta origem. Valores não somados entre origens.`} />)}
            </section>
            <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
                <h2 className="text-2xl font-bold">Visão comercial</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Acompanhamento rápido da conversão e do volume financeiro.
                </p>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">Operações filtradas</p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {data.resumo.totalAdesoesFiltradas}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Instituições filtradas
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {data.resumo.totalInstituicoesFiltradas}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Adesões pendentes: valor cadastrado
                    </p>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {formatarValor(data.resumo.faturamentoPrevisto)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Adesões: valor marcado pago
                    </p>
                    <p className="mt-2 text-2xl font-bold text-emerald-400">
                      {formatarValor(data.resumo.faturamentoPago)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
                <h2 className="text-2xl font-bold">Leitura operacional</h2>
                <p className="mt-2 text-sm text-slate-400">
                  Contagens dos registros cadastrados; os totais gerais não mudam com os filtros das listas.
                </p>

                <div className="mt-6 space-y-4">
                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Adesões com instituição criada
                    </p>
                    <p className="mt-2 text-3xl font-bold text-white">
                      {data.resumo.totalComInstituicaoCriada}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Adesões pendentes de confirmação
                    </p>
                    <p className="mt-2 text-3xl font-bold text-amber-400">
                      {data.resumo.totalPendentes}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5">
                    <p className="text-sm text-slate-400">
                      Conversão paga / total
                    </p>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {data.resumo.totalAdesoes > 0
                        ? `${Math.round(
                            (data.resumo.totalPagas / data.resumo.totalAdesoes) *
                              100
                          )}%`
                        : "0%"}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
              <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Adesões</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Adesões institucionais, matrículas online do IBE e checkouts, identificados pela origem.
                  </p>
                </div>
                <p className="text-sm text-slate-500">
                  Exibindo até 50 registros filtrados.
                </p>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-left text-slate-400">
                      <th className="px-4 py-3">Instituição</th>
                      <th className="px-4 py-3">Responsável</th>
                      <th className="px-4 py-3">Contato</th>
                      <th className="px-4 py-3">Plano</th>
                      <th className="px-4 py-3">Valor</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Operação</th>
                      <th className="px-4 py-3">Criada em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.adesoes.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          Nenhuma operação encontrada com os filtros atuais.
                        </td>
                      </tr>
                    ) : (
                      data.adesoes.map((adesao) => (
                        <tr
                          key={adesao.id}
                          className="border-b border-slate-900/80 align-top"
                        >
                          <td className="px-4 py-4">
                            <p className="font-semibold text-white">
                              {adesao.nomeInstituicao}<span className="block text-xs text-slate-400">{adesao.tipo === "ADESAO_INSTITUICAO" ? "Adesão PHANYX" : adesao.tipo === "MATRICULA_IBE" ? "Matrícula IBE" : "Checkout PHANYX"}</span>
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              ID: {adesao.id}
                            </p>
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {adesao.nomeResponsavel}
                          </td>

                          <td className="px-4 py-4">
                            <p className="text-slate-300">{adesao.email}</p>
                            <p className="mt-1 text-xs text-slate-500">
                              {adesao.telefone || "-"}
                            </p>
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {adesao.plano}
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {formatarValor(adesao.valor)}
                          </td>

                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${classeStatus(
                                adesao.status
                              )}`}
                            >
                              {adesao.status}
                            </span>
                          </td>

                          <td className="px-4 py-4">
                            <p className="text-slate-300">
                              {adesao.instituicaoId
                                ? `Instituição #${adesao.instituicaoId}`
                                : "Aguardando criação"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Asaas: {adesao.asaasId || "-"}
                            </p>
                          </td>

                          <td className="px-4 py-4 text-slate-400">
                            {formatarData(adesao.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
              <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Instituições</h2>
                  <p className="mt-1 text-sm text-slate-400">
                    Ambientes institucionais já criados dentro da plataforma.
                  </p>
                </div>
                <p className="text-sm text-slate-500">
                  Exibindo até 50 registros filtrados.
                </p>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-left text-slate-400">
                      <th className="px-4 py-3">Instituição</th>
                      <th className="px-4 py-3">Slug</th>
                      <th className="px-4 py-3">Plano</th>
                      <th className="px-4 py-3">Alunos</th>
                      <th className="px-4 py-3">Professores</th>
                      <th className="px-4 py-3">Criada em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.instituicoes.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          Nenhuma instituição encontrada com os filtros atuais.
                        </td>
                      </tr>
                    ) : (
                      data.instituicoes.map((instituicao) => (
                        <tr
                          key={instituicao.id}
                          className="border-b border-slate-900/80"
                        >
                          <td className="px-4 py-4">
                            <p className="font-semibold text-white">
                              {instituicao.nome}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              ID: {instituicao.id}
                            </p>
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {instituicao.slug || "-"}
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {instituicao.plano || "-"}
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {instituicao._count?.alunos ?? 0}
                          </td>

                          <td className="px-4 py-4 text-slate-300">
                            {instituicao._count?.professores ?? 0}
                          </td>

                          <td className="px-4 py-4 text-slate-400">
                            {formatarData(instituicao.createdAt)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default withAuth(MasterPage, ["admin"]);
