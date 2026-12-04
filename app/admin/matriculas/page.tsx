"use client";
import { ResumoDescontoPontualidade } from "@/components/admin/ResumoDescontoPontualidade";
import SeletorPlanoPagamentoMatricula from "@/components/admin/SeletorPlanoPagamentoMatricula";
import { normalizarPlanosPagamento } from "@/lib/matriculas/planos-pagamento";
import { selecionarPlanoContratado } from "@/lib/matriculas/plano-contratado";
import { chaveCotacaoPrecoIntegral, opcoesPrecoIntegralCurso } from "@/lib/matriculas/preco-integral-curso";
import AvisoConflitoHorarioMatricula, { useAvisoConflitoHorario } from "@/components/admin/AvisoConflitoHorarioMatricula";
import SelecaoDisciplinasIncluidas from "@/components/admin/SelecaoDisciplinasIncluidas";
import { normalizarSelecaoDisciplinas, validarSelecaoDisciplinas, type RegrasSelecaoDisciplinas } from "@/lib/matriculas/selecao-disciplinas";
import { copySelecao } from "@/lib/matriculas/selecao-disciplinas-copy";
import { mensagemRequisitoCurso } from "@/lib/matriculas/requisitos-cursos-interface";
import contraste from "@/components/admin/ContrasteAcademico.module.css";

import ResumoPrecoDisciplinas from "@/components/admin/ResumoPrecoDisciplinas";
import { calcularPrecoDisciplinas, lerContratacaoDisciplinas, type ContratacaoDisciplinas } from "@/lib/matriculas/preco-disciplinas";
import { mensagemAntecipacaoComboInvalida, nomeContratacaoModalidades } from "@/lib/matriculas/combos";
import { mensagensOptativas } from "@/lib/matriculas/optativas-avulsas";
import SeletorAdicionaisMatricula, { type PreviaComboMatricula } from "@/components/admin/SeletorAdicionaisMatricula";

import Link from "next/link";
import { ResumoDescontoMensalidade } from "@/components/admin/CamposDescontoMensalidade";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { financeiroPadraoCurso } from "@/lib/matriculas/configuracao-curso";
import { useRouter, useSearchParams } from "next/navigation";
import withAuth from "@/lib/withAuth";
import MultiSelectDisciplinas from "@/components/MultiSelectDisciplinas";
import PhanyxToast from "@/components/ui/PhanyxToast";
import AlterarModalidadesMatriculaModal from "@/components/admin/AlterarModalidadesMatriculaModal";
import HistoricoEdicoesMatriculaModal from "@/components/admin/HistoricoEdicoesMatriculaModal";
import RevisaoValoresMatriculaModal from "@/components/admin/RevisaoValoresMatriculaModal";
import PhanyxConfirmModal from "@/components/ui/PhanyxConfirmModal";
import { useLocale, useTranslations } from "next-intl";
import { traduzirInterfaceMatriculas, formatarSemestreMatriculas } from "@/lib/matriculas/traducao-interface-matriculas";


type CursoOption = {
  id: number;
  nome: string;
  cargaHorariaMaximaSemestre?: number | null;
  organizacaoCurricular?: string;
  quantidadeEtapas?: number | null;
  valorMatricula?: number | string | null;
  valorMensalidade?: number | string | null;
  descontoMensalidadePercentual?: number | string | null;
  permiteCursosAdicionais?: boolean;
  disponivelComoAdicional?: boolean;
  matriculaDiretaTurma?: boolean;
  regrasPrecoDisciplinas?: unknown;
  regrasSelecaoDisciplinas?: unknown;
  quantidadeParcelas?: number | null;
  planosPagamento?: unknown;
  precoIntegral?: unknown;
};

type AlunoOption = {
  id: number;
  nome: string;
};

type VendedorOption = {
  id: number;
  nome: string;
  cargo?: string | null;
  departamento?: {
    id: number;
    nome: string;
  } | null;
  planoComissao?: {
    vinculoId: number;
    planoId: number;
    planoNome: string;
    inicioVigencia: string;
    fimVigencia?: string | null;
  } | null;
};

type TipoItemMatricula =
  | "GRADE_PRINCIPAL"
  | "DEPENDENCIA"
  | "ADIANTAMENTO"
  | "EXTRA_MESMO_CURSO"
  | "EXTRA_OUTRO_CURSO";

type OfertaDisciplina = {
  turmaId: number;
  turmaNome: string;
  turmaSemestre?: string | null;
  professorNome?: string | null;
  disciplinaId: number;
  disciplinaNome: string;
  disciplinaSemestre?: number | null;
  cursoId?: number | null;
};

type TurmaOption = {
  ativa?: boolean;
  turno?: string | null;
  etapaNumero?: number | null;
  organizacaoCurricular?: string;
  id: number;
  nome: string;
  semestre?: string | null;
  disciplinaId?: number | null;
  disciplinaNome?: string | null;
  professorNome?: string | null;
  cursoId?: number | null;
  cursoNome?: string | null;
  disciplinas?: {
    id: number;
    nome: string;
    codigo?: string | null;
    cargaHoraria?: number | null;
    cursoId?: number | null;
    semestre?: number | null;
    professorNome?: string | null;
  }[];
};

type CursoSemestreDisciplina = {
  id: number;
  disciplinaId: number;
  disciplina?: {
    id: number;
    nome: string;
    codigo?: string | null;
    cargaHoraria?: number | null;
  } | null;
};

type CursoSemestreOption = {
  virtual?: boolean;
  id: number;
  numero: number;
  titulo?: string | null;
  descricao?: string | null;
  cargaMinima?: number | null;
  cargaMaxima?: number | null;
  disciplinas: CursoSemestreDisciplina[];
};

type MatriculaApi = {
  organizacaoCurricular?: string;
  etapaNumero?: number | null;
  cursoSemestreId?: number | null;
  contratacaoModalidades?: unknown;
  contratacaoDisciplinas?: unknown;
  regrasSelecaoDisciplinas?: unknown;
  id: number;
  status?: string;
  excluidaEm?: string | null;
  excluidaPorId?: number | null;
  motivoExclusao?: string | null;
  periodoLetivo?: string | null;
  modalidade?: string | null;
  dataInicioCurso?: string | null;
  semestre?: number | null;
  valorMatricula?: number | null;
  valorMensalidade?: number | null;
  bolsaPercentual?: number | null;
  quantidadeMensalidades?: number | null;
  primeiroVencimento?: string | null;
  vendedorResponsavelId?: number | null;
  vendedorResponsavelNomeSnapshot?: string | null;

  tipoContratacao?:
    | "CURSO_COMPLETO"
    | "PARCIAL"
    | null;

  disciplinasContratadas?: Array<{
    disciplinaId: number;
  }>;

  vendedorResponsavel?: {
    id: number;
    nome: string;
    cargo?: string | null;
    departamento?: {
      id: number;
      nome: string;
    } | null;
  } | null;
  aluno?: { id: number; nome: string; nomeSocial?: string | null; genero?: string | null } | null;
  curso?: { id: number; nome: string } | null;
  turmaPrincipal?: {
    id: number;
    nome: string;
    cursoId?: number | null;
    semestre?: string | null;
    professor?: {
      id: number;
      nome: string;
    } | null;
  } | null;
  itens?: Array<{
    id: number;
    status?: string;
    tipoItem?: TipoItemMatricula;

    disciplina?: {
      id: number;
      nome: string;
      cursoId?: number | null;
      semestre?: number | null;
    } | null;

    turma?: {
      id: number;
      nome: string;
      professor?: {
        id: number;
        nome: string;
      } | null;
      disciplina?: {
        id: number;
        nome: string;
      } | null;
      _count?: {
        aulas: number;
      } | null;
    } | null;
  }>;
  createdAt?: string;
};

type TipoContratacaoMatricula =
  | "CURSO_COMPLETO"
  | "PARCIAL";

type MatriculaEdicao = {
  cursoNome: string;
  regrasSelecaoDisciplinas: RegrasSelecaoDisciplinas | null;
  precoDisciplinas: ContratacaoDisciplinas | null;
  id: number;
  alunoId: string;
  periodoLetivo: string;
  modalidade: string;
  dataInicioCurso: string;
  cursoId: string;
  cursoSemestreId: string;
  semestre: number | "";
  turmaPrincipalId: string;
  valorPagoMatricula: string;
  valorMensalidade: string;
  bolsaPercentual: string;
  quantidadeMensalidades: string;
  primeiroVencimento: string;
  nomeSocial: string;
  genero: string;
  vendedorResponsavelId: string;
  vendedorResponsavelNome: string;
};

function calcularValorAposBolsa(
  valor: string | number | null | undefined,
  bolsa: string | number | null | undefined
) {
  const valorBase =
    Number(valor || 0);

  const percentual =
    Math.min(
      100,
      Math.max(
        0,
        Number(bolsa || 0)
      )
    );

  if (
    !Number.isFinite(valorBase) ||
    valorBase < 0
  ) {
    return 0;
  }

  return Number(
    (
      valorBase *
      (
        1 -
        percentual / 100
      )
    ).toFixed(2)
  );
}

function formatarValorFinanceiro(
  valor: number,
  locale: string
) {
  return new Intl.NumberFormat(
    locale,
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  ).format(valor);
}

function lerIdPositivoDaUrl(
  valor: string | null
) {
  const id = Number(valor);

  return Number.isInteger(id) &&
    id > 0
    ? id
    : null;
}

function AdminMatriculasPage() {
  const searchParams = useSearchParams();
  const t = useTranslations("AdminMatriculasQuarentena");
  const locale = useLocale();
  const uiMatriculas = (texto: string) => traduzirInterfaceMatriculas(locale, texto);
  const tc = useTranslations("EnrollmentCombos");
  const tl = useTranslations("CoursePeriods");
  const ts = useTranslations("EnrollmentCourseSync");
  const tp = useTranslations("SubjectPricing");
  const tr = useTranslations("CourseRequirements");
  const ta = useTranslations("AdditionalCourses");
  const router = useRouter();
  const { aviso, avisarSeConflito, fechar, prepararSomConflito } = useAvisoConflitoHorario();
  const estruturaRequestRef = useRef(0);
  const estruturaEdicaoRequestRef = useRef(0);
  const [busca, setBusca] = useState("");

  const [filtroPeriodoMatricula, setFiltroPeriodoMatricula] = useState<
    "HOJE" | "ONTEM" | "7_DIAS" | "MES" | "TODAS"
  >("TODAS");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const [modoQuarentena, setModoQuarentena] =
    useState(false);

  const [filtroStatusMatricula, setFiltroStatusMatricula] =
    useState("TODOS");

  const [modalQuarentenaAberto, setModalQuarentenaAberto] =
    useState(false);

  const [matriculaQuarentenaAlvo, setMatriculaQuarentenaAlvo] =
    useState<MatriculaApi | null>(null);

  const [motivoExclusao, setMotivoExclusao] =
    useState("");

  const [modalCancelamentoAberto, setModalCancelamentoAberto] =
    useState(false);

  const [matriculaCancelamentoAlvo, setMatriculaCancelamentoAlvo] =
    useState<MatriculaApi | null>(null);

  const [motivoCancelamento, setMotivoCancelamento] =
    useState("");

  const [cancelandoMatriculaId, setCancelandoMatriculaId] =
    useState<number | null>(null);
  const [matriculaEditando, setMatriculaEditando] = useState<MatriculaEdicao | null>(null);
  const [disciplinasSelecionadas, setDisciplinasSelecionadas] = useState<number[]>([]);
  const [disciplinasExtrasSelecionadas, setDisciplinasExtrasSelecionadas] = useState<number[]>([]);
  const [disciplinasEdicaoSelecionadas, setDisciplinasEdicaoSelecionadas] = useState<number[]>([]);
  const [disciplinasExtrasEdicaoSelecionadas, setDisciplinasExtrasEdicaoSelecionadas] = useState<number[]>([]);

  const [
    tipoContratacaoEdicao,
    setTipoContratacaoEdicao,
  ] = useState<TipoContratacaoMatricula>(
    "CURSO_COMPLETO"
  );

  const [
    disciplinasContratadasEdicaoSelecionadas,
    setDisciplinasContratadasEdicaoSelecionadas,
  ] = useState<number[]>([]);
  const [turmaPorDisciplina, setTurmaPorDisciplina] = useState<Record<number, number>>({});
  const [
    turmaPorDisciplinaEdicao,
    setTurmaPorDisciplinaEdicao,
  ] = useState<Record<number, number>>({});
  const [matriculas, setMatriculas] = useState<MatriculaApi[]>([]);

  // PERFORMANCE PHANYX - MATRICULAS FASE 2A
  const [paginaMatriculas, setPaginaMatriculas] = useState(1);

  const [metaMatriculas, setMetaMatriculas] = useState({
    total: 0,
    page: 1,
    limit: 25,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [dadosFormularioCarregando, setDadosFormularioCarregando] = useState(true);
  const primeiraAtualizacaoListaRef = useRef(true);
  const [statusAtualizando, setStatusAtualizando] = useState<{
    matriculaId: number;
    status: string;
  } | null>(null);
  const statusAtualizandoRef = useRef(false);
  const [alunos, setAlunos] = useState<AlunoOption[]>([]);
  const [cursos, setCursos] = useState<CursoOption[]>([]);
  const [turmas, setTurmas] = useState<TurmaOption[]>([]);
  const [semestresCurso, setSemestresCurso] = useState<CursoSemestreOption[]>([]);
  const [semestresCursoEdicao, setSemestresCursoEdicao] = useState<CursoSemestreOption[]>([]);

  const [vendedores, setVendedores] =
    useState<VendedorOption[]>([]);

  const [vendedorResponsavelId, setVendedorResponsavelId] =
    useState("");

  const [podeSelecionarVendedor, setPodeSelecionarVendedor] =
    useState(false);

  const [matriculaExpandidaId, setMatriculaExpandidaId] = useState<number | null>(null);
  const [alunoId, setAlunoId] = useState<string>("");
  const [cursoId, setCursoId] = useState<string>("");
  const [cursoSemestreId, setCursoSemestreId] = useState<string>("");
  const [cursoSemestreIds, setCursoSemestreIds] = useState<number[]>([]);

  const [
    tipoContratacao,
    setTipoContratacao,
  ] = useState<TipoContratacaoMatricula>(
    "CURSO_COMPLETO"
  );

  const [
    disciplinasContratadasSelecionadas,
    setDisciplinasContratadasSelecionadas,
  ] = useState<number[]>([]);
  const [semestresAberto, setSemestresAberto] = useState(false);

  const semestresDropdownRef =
    useRef<HTMLDivElement | null>(null);

  const [turmasSelecionadas, setTurmasSelecionadas] = useState<number[]>([]);
  const [cursosAdicionaisEscolhidos, setCursosAdicionaisEscolhidos] = useState<number[]>([]);
  const [previaCombo, setPreviaCombo] = useState<PreviaComboMatricula | null>(null);
  const [motivoAjusteCombo, setMotivoAjusteCombo] = useState("");
  const chaveConfirmacaoCombo = useRef("");
  const haviaCursosAdicionais = useRef(false);
  const [valorTaxaMatricula, setValorTaxaMatricula] = useState("");
  const [valorPagoMatricula, setValorPagoMatricula] =
    useState<string>("");

  const [
    formaPagamentoMatricula,
    setFormaPagamentoMatricula,
  ] = useState<string>("");

  const [valorMensalidade, setValorMensalidade] =
    useState<string>("");

  const [bolsaPercentual, setBolsaPercentual] =
    useState<string>("0");
  const [quantidadeParcelas, setQuantidadeParcelas] = useState<string>("");
  const [planoPagamentoId, setPlanoPagamentoId] = useState("");
  const [dataPrimeiroVencimento, setDataPrimeiroVencimento] = useState<string>("");
  const [periodoLetivo, setPeriodoLetivo] = useState<string>("");
  const [modalidade, setModalidade] = useState<string>("");
  const [dataInicioCurso, setDataInicioCurso] = useState("");

  const [statusInicialMatricula, setStatusInicialMatricula] =
    useState<string>("ATIVA");
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const [toast, setToast] = useState<{
    tipo: "sucesso" | "erro";
    mensagem: string;
  } | null>(null);

  const [confirmModalAberto, setConfirmModalAberto] = useState(false);
  const [confirmTitulo, setConfirmTitulo] = useState("");
  const [confirmMensagem, setConfirmMensagem] = useState("");
  const [confirmAcao, setConfirmAcao] = useState<(() => void) | null>(null);
  const [alterarModalidadesId, setAlterarModalidadesId] = useState<number | null>(null);
  const [historicoEdicoesId, setHistoricoEdicoesId] = useState<number | null>(null);
  const [revisaoValores, setRevisaoValores] = useState<MatriculaApi | null>(null);
  const [inicioContratacao, setInicioContratacao] = useState<{ id: number; data: string; anterior: string | null } | null>(null);
  const [salvandoInicioContratacao, setSalvandoInicioContratacao] = useState(false);
  const [erroInicioContratacao, setErroInicioContratacao] = useState("");
  const canvasSecretariaRef = useRef<HTMLCanvasElement | null>(null);
  const [modalSecretariaAberto, setModalSecretariaAberto] = useState(false);
  const [contratoSecretariaId, setContratoSecretariaId] = useState<number | null>(null);
  const [desenhandoSecretaria, setDesenhandoSecretaria] = useState(false);
  const [salvandoSecretaria, setSalvandoSecretaria] = useState(false);

  const parametrosConversao = useMemo(
    () => ({
      leadId: lerIdPositivoDaUrl(
        searchParams.get("leadId")
      ),

      alunoId: lerIdPositivoDaUrl(
        searchParams.get("alunoId")
      ),

      vendedorResponsavelId:
        lerIdPositivoDaUrl(
          searchParams.get(
            "vendedorResponsavelId"
          )
        ),
    }),
    [searchParams]
  );

  const conversaoDeLeadAtiva =
    parametrosConversao.leadId !== null;

  const alunoDaConversao = useMemo(
    () =>
      alunos.find(
        (aluno) =>
          aluno.id ===
          parametrosConversao.alunoId
      ) || null,
    [
      alunos,
      parametrosConversao.alunoId,
    ]
  );

  const vendedorDaConversao = useMemo(
    () =>
      vendedores.find(
        (vendedor) =>
          vendedor.id ===
          parametrosConversao
            .vendedorResponsavelId
      ) || null,
    [
      vendedores,
      parametrosConversao
        .vendedorResponsavelId,
    ]
  );

  function limitesPeriodoMatricula(
    periodo: "HOJE" | "ONTEM" | "7_DIAS" | "MES" | "TODAS"
  ) {
    if (periodo === "TODAS") {
      return { inicio: null as string | null, fim: null as string | null };
    }

    const agora = new Date();
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    const inicioAmanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);

    if (periodo === "HOJE") {
      return { inicio: inicioHoje.toISOString(), fim: inicioAmanha.toISOString() };
    }

    if (periodo === "ONTEM") {
      const inicioOntem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
      return { inicio: inicioOntem.toISOString(), fim: inicioHoje.toISOString() };
    }

    if (periodo === "7_DIAS") {
      const inicio7Dias = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 6);
      return { inicio: inicio7Dias.toISOString(), fim: inicioAmanha.toISOString() };
    }

    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);
    return { inicio: inicioMes.toISOString(), fim: inicioAmanha.toISOString() };
  }

  async function carregarListaMatriculas(
    opcoes: {
      quarentena?: boolean;
      pagina?: number;
      busca?: string;
      periodo?: "HOJE" | "ONTEM" | "7_DIAS" | "MES" | "TODAS";
      status?: string;
      mostrarLoading?: boolean;
    } = {}
  ) {
    const quarentena = opcoes.quarentena ?? modoQuarentena;
    const pagina = opcoes.pagina ?? paginaMatriculas;
    const buscaAtual = opcoes.busca ?? busca;
    const periodoAtual = opcoes.periodo ?? filtroPeriodoMatricula;
    const statusAtual = opcoes.status ?? filtroStatusMatricula;
    const mostrarLoading = opcoes.mostrarLoading ?? true;

    if (mostrarLoading) setLoading(true);

    try {
      const params = new URLSearchParams();
      params.set("page", String(pagina));
      params.set("limit", "25");
      if (quarentena) params.set("quarentena", "1");
      if (buscaAtual.trim()) params.set("busca", buscaAtual.trim());
      if (statusAtual !== "TODOS") params.set("status", statusAtual);

      const intervalo = limitesPeriodoMatricula(periodoAtual);
      if (intervalo.inicio) params.set("inicio", intervalo.inicio);
      if (intervalo.fim) params.set("fim", intervalo.fim);

      const res = await fetch(
        `/api/admin/matriculas/lista?${params.toString()}`,
        { credentials: "include", cache: "no-store" },
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || t("messages.loadError"));
      }

      setMatriculas(Array.isArray(data?.data) ? data.data : []);

      const meta = data?.meta && typeof data.meta === "object" ? data.meta : {};
      const paginaRecebida = Number(meta.page || pagina);

      setMetaMatriculas({
        total: Number(meta.total || 0),
        page: paginaRecebida,
        limit: Number(meta.limit || 25),
        totalPages: Math.max(1, Number(meta.totalPages || 1)),
        hasNextPage: Boolean(meta.hasNextPage),
        hasPreviousPage: Boolean(meta.hasPreviousPage),
      });

      if (paginaRecebida !== paginaMatriculas) {
        setPaginaMatriculas(paginaRecebida);
      }
    } catch (error) {
      console.error("Erro ao carregar matrículas:", error);
      setMatriculas([]);
      setMetaMatriculas({
        total: 0,
        page: 1,
        limit: 25,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
      setToast({ tipo: "erro", mensagem: t("messages.loadError") });
    } finally {
      if (mostrarLoading) setLoading(false);
    }
  }

  function carregarModoMatriculas(quarentena: boolean) {
    setModoQuarentena(quarentena);
    setFiltroPeriodoMatricula("TODAS");
    setFiltroStatusMatricula("TODOS");
    setPaginaMatriculas(1);
    setMatriculaExpandidaId(null);
  }

  async function carregarTudo() {
    setLoading(true);
    setDadosFormularioCarregando(true);

    try {
      await carregarListaMatriculas({
        quarentena: modoQuarentena,
        pagina: paginaMatriculas,
        busca,
        periodo: filtroPeriodoMatricula,
        status: filtroStatusMatricula,
        mostrarLoading: true,
      });

      try {
        const resAlunos = await fetch("/api/admin/alunos/busca-simples", {
          credentials: "include",
          cache: "no-store",
        });

        const dataAlunos = await resAlunos.json();

        const listaAlunos: AlunoOption[] = (Array.isArray(dataAlunos) ? dataAlunos : [])
          .map((a: any) => ({
            id: Number(a?.id),
            nome: String(a?.nome ?? "Aluno"),
          }))
          .filter((a) => Number.isFinite(a.id) && a.id > 0);

        setAlunos(listaAlunos);


        console.log("📚 Lista de alunos pronta para o select:", listaAlunos);

        setAlunos(listaAlunos);
      } catch (error) {
        console.error("Erro ao carregar alunos:", error);
        setAlunos([]);
      }

      try {
        const resCursos = await fetch(
          "/api/curso?somenteAtivos=1",
          {
            credentials: "include",
            cache: "no-store",
          }
        );

        const dataCursos =
          await resCursos
            .json()
            .catch(() => null);

        if (!resCursos.ok) {
          console.error(
            "Erro ao carregar cursos:",
            dataCursos?.error ||
            resCursos.statusText
          );

          setCursos([]);
        } else {
          const cursosRecebidos =
            Array.isArray(dataCursos)
              ? dataCursos
              : Array.isArray(
                dataCursos?.cursos
              )
                ? dataCursos.cursos
                : Array.isArray(
                  dataCursos?.data
                )
                  ? dataCursos.data
                  : [];

          const listaCursos: CursoOption[] =
            cursosRecebidos
              .map((curso: any) => ({
                id: Number(curso?.id),
                organizacaoCurricular: curso?.organizacaoCurricular ?? "SEMESTRAL",
                quantidadeEtapas: curso?.quantidadeEtapas ?? null,
                valorMatricula: curso?.valorMatricula ?? null,
                valorMensalidade: curso?.valorMensalidade ?? null,
                descontoMensalidadePercentual: curso?.descontoMensalidadePercentual ?? null,
                permiteCursosAdicionais: Boolean(curso?.permiteCursosAdicionais),
                disponivelComoAdicional: Boolean(curso?.disponivelComoAdicional),
                matriculaDiretaTurma: curso?.matriculaDiretaTurma === true,
                regrasPrecoDisciplinas: curso?.regrasPrecoDisciplinas ?? null,
                regrasSelecaoDisciplinas: curso?.regrasSelecaoDisciplinas ?? null,
                quantidadeParcelas: curso?.quantidadeParcelas ?? null,
                planosPagamento: curso?.planosPagamento ?? null,
                precoIntegral: curso?.precoIntegral ?? null,

                nome: String(
                  curso?.nome ??
                  "Curso"
                ),

                cargaHorariaMaximaSemestre:
                  curso?.cargaHorariaMaximaSemestre !==
                    undefined &&
                    curso?.cargaHorariaMaximaSemestre !==
                    null
                    ? Number(
                      curso
                        .cargaHorariaMaximaSemestre
                    )
                    : null,
              }))
              .filter(
                (curso) =>
                  Number.isFinite(
                    curso.id
                  ) &&
                  curso.id > 0
              );

          console.log(
            "📚 Cursos disponíveis para matrícula:",
            listaCursos
          );

          setCursos(listaCursos);
        }
      } catch (error) {
        console.error(
          "Erro ao carregar cursos:",
          error
        );

        setCursos([]);
      }

      try {
        const resVendedores = await fetch(
          "/api/admin/comercial/vendedores",
          {
            credentials: "include",
            cache: "no-store",
          }
        );

        const dataVendedores = await resVendedores
          .json()
          .catch(() => null);

        if (resVendedores.status === 403) {
          setVendedores([]);
          setPodeSelecionarVendedor(false);
        } else if (!resVendedores.ok) {
          throw new Error(
            dataVendedores?.error ||
            "Não foi possível carregar os vendedores."
          );
        } else {
          const listaVendedores: VendedorOption[] = (
            Array.isArray(dataVendedores)
              ? dataVendedores
              : []
          )
            .map((vendedor: any) => ({
              id: Number(vendedor?.id),
              nome: String(
                vendedor?.nome ?? "Vendedor"
              ),
              cargo: vendedor?.cargo ?? null,
              departamento:
                vendedor?.departamento ?? null,
              planoComissao:
                vendedor?.planoComissao ?? null,
            }))
            .filter(
              (vendedor) =>
                Number.isFinite(vendedor.id) &&
                vendedor.id > 0
            );

          setVendedores(listaVendedores);
          setPodeSelecionarVendedor(true);
        }
      } catch (error) {
        console.error(
          "Erro ao carregar vendedores:",
          error
        );

        setVendedores([]);
        setPodeSelecionarVendedor(false);
      }

      try {
        const resTurmas = await fetch("/api/admin/turmas", {
          credentials: "include",
          cache: "no-store",
        });

        const dataTurmas = await resTurmas.json();

        const listaTurmas: TurmaOption[] = (
          Array.isArray(dataTurmas) ? dataTurmas : []
        ).map((t: any) => {
          const primeiraDisciplina =
            Array.isArray(t.disciplinas) && t.disciplinas.length > 0
              ? t.disciplinas[0]?.disciplina ?? t.disciplinas[0]
              : t.disciplina;
          return {
            id: Number(t.id),
            nome: String(t.nome ?? "Turma"),
            ativa: t.ativa === true,
            turno: t.turno ?? null,
            semestre: t?.semestre ?? null,
            etapaNumero: t?.etapaNumero ?? null,
            organizacaoCurricular: t?.organizacaoCurricular ?? "SEMESTRAL",
            disciplinaId: primeiraDisciplina?.id ?? null,
            disciplinaNome: primeiraDisciplina?.nome ?? null,
            professorNome: t?.professor?.nome ?? null,
            cursoId:
              t?.cursoId ??
              t?.curso?.id ??
              primeiraDisciplina?.cursoId ??
              primeiraDisciplina?.curso?.id ??
              null,
            cursoNome:
              t?.curso?.nome ??
              primeiraDisciplina?.curso?.nome ??
              null,
            disciplinas: Array.isArray(t.disciplinas)
              ? t.disciplinas.map((d: any) => ({
                id: Number(d?.disciplina?.id ?? d?.id),

                nome: String(
                  d?.disciplina?.nome ??
                  d?.nome ??
                  "Disciplina"
                ),

                codigo:
                  d?.disciplina?.codigo ??
                  d?.codigo ??
                  null,

                cargaHoraria:
                  d?.disciplina?.cargaHoraria ??
                  d?.cargaHoraria ??
                  0,

                cursoId:
                  d?.disciplina?.cursoId ??
                  d?.cursoId ??
                  null,

                semestre:
                  d?.disciplina?.semestre ??
                  d?.semestre ??
                  null,

                professorNome:
                  d?.professor?.nome ??
                  t?.professor?.nome ??
                  null,
              }))
              : [],
          };
        });

        setTurmas(listaTurmas.filter((t) => Number.isFinite(t.id) && t.id > 0));
      } catch (error) {
        console.error("Erro ao carregar turmas:", error);
        setTurmas([]);
      }
    } finally {
      setDadosFormularioCarregando(false);
    }
  }

  const cursoSelecionadoObj = cursos.find(c => c.id === Number(cursoId)) ?? null;
  const opcoesPrecoIntegral = opcoesPrecoIntegralCurso(cursoSelecionadoObj?.precoIntegral, cursoSelecionadoObj?.valorMatricula);
  const precoIntegralSelecionado = opcoesPrecoIntegral.find(opcao => opcao.plano.id === planoPagamentoId)?.precoIntegral;
  const escolherPlanoPagamento = (novoId: string) => {
    setPlanoPagamentoId(novoId);
    const escolhido = selecionarPlanoContratado(cursoSelecionadoObj?.planosPagamento, novoId, cursoSelecionadoObj?.precoIntegral, cursoSelecionadoObj?.valorMatricula);
    if (!escolhido) {
      const padrao = financeiroPadraoCurso(cursoSelecionadoObj);
      setValorTaxaMatricula(padrao.valorMatricula);
      setValorMensalidade(padrao.valorMensalidade);
      setQuantidadeParcelas(padrao.quantidadeMensalidades);
      return;
    }
    const { plano, cotacao, precoIntegral } = escolhido;
    setValorTaxaMatricula(String((precoIntegral?.taxaSeparadaCentavos ?? cotacao.antecipacaoCentavos) / 100));
    setValorMensalidade(plano.valorParcela);
    setQuantidadeParcelas(String(plano.quantidadeParcelas));
    setBolsaPercentual("0");
    setValorPagoMatricula("");
    setFormaPagamentoMatricula("");
  };
  // Somente opt-in explicito permite matricula por turma sem grade.
  const cursoSemGrade = cursoSelecionadoObj?.matriculaDiretaTurma === true;
  const regrasIncluidas = useMemo(() => normalizarSelecaoDisciplinas(cursoSelecionadoObj?.regrasSelecaoDisciplinas), [cursoSelecionadoObj?.regrasSelecaoDisciplinas]);
  const regrasIncluidasEdicao = matriculaEditando?.regrasSelecaoDisciplinas ?? null;
  const precoPorDisciplinas = Boolean(cursoSelecionadoObj?.regrasPrecoDisciplinas);
  const precoPorDisciplinasEdicao = matriculaEditando?.precoDisciplinas ?? null;
  const cursoAnualSelecionado = cursoSelecionadoObj?.organizacaoCurricular === "ANUAL";
  const cursoEditandoAnual = cursos.find(c => c.id === Number(matriculaEditando?.cursoId))?.organizacaoCurricular === "ANUAL";
  async function carregarSemestresDoCurso(cursoIdValue: string, edicao = false) {
    const ref = edicao ? estruturaEdicaoRequestRef : estruturaRequestRef;
    const definirEtapas = edicao ? setSemestresCursoEdicao : setSemestresCurso;
    const pedido = ++ref.current;
    definirEtapas([]);
    if (!cursoIdValue) {
      definirEtapas([]);
      return [];
    }

    try {
      const res = await fetch(
        `/api/admin/matriculas/configuracao-curso?cursoId=${Number(cursoIdValue)}`,
        {
          cache: "no-store",
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(ts("loadError"));
      const lista = Array.isArray(data) ? data : [];
      if (pedido !== ref.current) return [];
      definirEtapas(lista);
      return lista;
    } catch (err) {
      console.error("Erro ao carregar estrutura do curso:", err);
      if (pedido === ref.current) { definirEtapas([]); setErro(ts("loadError")); }
      return [];
    }
  }

  useEffect(() => {
    carregarTudo();
  }, []);

  useEffect(() => {
    if (primeiraAtualizacaoListaRef.current) {
      primeiraAtualizacaoListaRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      carregarListaMatriculas({
        quarentena: modoQuarentena,
        pagina: paginaMatriculas,
        busca,
        periodo: filtroPeriodoMatricula,
        status: filtroStatusMatricula,
        mostrarLoading: true,
      });
    }, busca.trim() ? 250 : 0);

    return () => window.clearTimeout(timer);
  }, [
    busca,
    filtroPeriodoMatricula,
    filtroStatusMatricula,
    paginaMatriculas,
    modoQuarentena,
  ]);

  useEffect(() => {
    if (
      loading ||
      dadosFormularioCarregando ||
      !conversaoDeLeadAtiva
    ) {
      return;
    }

    if (!parametrosConversao.alunoId) {
      setErro(
        uiMatriculas("A conversão não informou um aluno válido.")
      );

      return;
    }

    const alunoExiste =
      alunos.some(
        (aluno) =>
          aluno.id ===
          parametrosConversao.alunoId
      );

    if (!alunoExiste) {
      setErro(
        uiMatriculas("O aluno criado durante a conversão não foi encontrado nesta instituição.")
      );

      return;
    }

    setAlunoId(
      String(
        parametrosConversao.alunoId
      )
    );

    const vendedorId =
      parametrosConversao
        .vendedorResponsavelId;

    if (!vendedorId) {
      return;
    }

    if (!podeSelecionarVendedor) {
      setErro(
        uiMatriculas("Você não possui permissão para vincular o responsável comercial à matrícula.")
      );

      return;
    }

    const vendedorExiste =
      vendedores.some(
        (vendedor) =>
          vendedor.id === vendedorId
      );

    if (!vendedorExiste) {
      setErro(
        uiMatriculas("O responsável comercial do lead não está disponível como vendedor elegível. Verifique se ele está ativo e possui o cargo de Vendedor.")
      );

      return;
    }

    setVendedorResponsavelId(
      String(vendedorId)
    );
  }, [
    loading,
    conversaoDeLeadAtiva,
    parametrosConversao.alunoId,
    parametrosConversao
      .vendedorResponsavelId,
    alunos,
    vendedores,
    podeSelecionarVendedor,
  ]);

  useEffect(() => {
    if (!semestresAberto) return;

    function fecharAoClicarFora(evento: PointerEvent) {
      const alvo = evento.target;

      if (!(alvo instanceof Node)) return;

      if (
        semestresDropdownRef.current &&
        !semestresDropdownRef.current.contains(alvo)
      ) {
        setSemestresAberto(false);
      }
    }

    function fecharComEscape(evento: KeyboardEvent) {
      if (evento.key === "Escape") {
        setSemestresAberto(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      fecharAoClicarFora
    );

    document.addEventListener(
      "keydown",
      fecharComEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        fecharAoClicarFora
      );

      document.removeEventListener(
        "keydown",
        fecharComEscape
      );
    };
  }, [semestresAberto]);

  useEffect(() => {
    console.log("📚 Alunos carregados para matrícula:", alunos);
  }, [alunos]);

  useEffect(() => { setCursosAdicionaisEscolhidos([]); setPreviaCombo(null); setMotivoAjusteCombo(""); setPlanoPagamentoId(""); chaveConfirmacaoCombo.current = ""; }, [cursoId]);
  useEffect(() => { if (cursosAdicionaisEscolhidos.length > 0) setPlanoPagamentoId(""); }, [cursosAdicionaisEscolhidos.length]);
  useEffect(() => { chaveConfirmacaoCombo.current = ""; }, [previaCombo?.versao, dataPrimeiroVencimento, valorTaxaMatricula, valorMensalidade, quantidadeParcelas, bolsaPercentual, motivoAjusteCombo]);
  useEffect(() => {
    const temAdicionais = cursosAdicionaisEscolhidos.length > 0;
    if (haviaCursosAdicionais.current && !temAdicionais) {
      const padrao = financeiroPadraoCurso(cursoSelecionadoObj);
      setValorTaxaMatricula(padrao.valorMatricula);
      setValorMensalidade(padrao.valorMensalidade);
      setQuantidadeParcelas(padrao.quantidadeMensalidades);
      setMotivoAjusteCombo("");
    }
    haviaCursosAdicionais.current = temAdicionais;
  }, [cursosAdicionaisEscolhidos.length, cursoId]);
  useEffect(() => {
    if (!previaCombo || (cursosAdicionaisEscolhidos.length === 0 && !cursoSemGrade)) return;
    setValorTaxaMatricula(String(previaCombo.calculo.matriculaCentavos / 100));
    setValorMensalidade(String(previaCombo.calculo.mensalidadeCentavos / 100));
    setQuantidadeParcelas(String(previaCombo.calculo.quantidadeParcelas));
  }, [previaCombo?.versao, cursosAdicionaisEscolhidos.length, cursoSemGrade]);

  useEffect(() => {
    setCursoSemestreId("");
    setCursoSemestreIds([]);
    setTipoContratacao("CURSO_COMPLETO");
    setDisciplinasContratadasSelecionadas([]);
    setTurmasSelecionadas([]);
    setDisciplinasSelecionadas([]);
    setDisciplinasExtrasSelecionadas([]);

    void carregarSemestresDoCurso(cursoId);
  }, [cursoId]);


  useEffect(() => {
    const buscaUrl = searchParams.get("busca");
    if (buscaUrl) {
      setBusca(buscaUrl);
    }
  }, [searchParams]);

  const semestresSelecionados = useMemo(() => {
    if (cursoAnualSelecionado && semestresCurso.length === 1) return semestresCurso;
    return semestresCurso.filter((s) => cursoSemestreIds.includes(s.id));
  }, [semestresCurso, cursoSemestreIds, cursoAnualSelecionado]);

  const semestreSelecionado = semestresSelecionados[0] ?? null;

  const modulosContrataveis = useMemo(() => {
    return semestresCurso.map((semestre) => ({
      id: semestre.id,
      numero: semestre.numero,
      titulo: semestre.titulo,
      disciplinas: (semestre.disciplinas || [])
        .map((vinculo) => ({
          id: Number(
            vinculo.disciplinaId ??
            vinculo.disciplina?.id
          ),
          nome:
            vinculo.disciplina?.nome ||
            `Disciplina ${vinculo.disciplinaId}`,
          cargaHoraria:
            Number(
              vinculo.disciplina?.cargaHoraria ??
              0
            ),
        }))
        .filter(
          (disciplina) =>
            Number.isInteger(disciplina.id) &&
            disciplina.id > 0
        ),
    }));
  }, [semestresCurso]);
  const modulosContrataveisEdicao = useMemo(() => {
    return semestresCursoEdicao.map((semestre) => ({
      id: semestre.id,
      numero: semestre.numero,
      titulo: semestre.titulo,
      disciplinas: (semestre.disciplinas || [])
        .map((vinculo) => ({
          id: Number(
            vinculo.disciplinaId ??
            vinculo.disciplina?.id
          ),
          nome:
            vinculo.disciplina?.nome ||
            `Disciplina ${vinculo.disciplinaId}`,
          cargaHoraria:
            Number(
              vinculo.disciplina?.cargaHoraria ??
              0
            ),
        }))
        .filter(
          (disciplina) =>
            Number.isInteger(disciplina.id) &&
            disciplina.id > 0
        ),
    }));
  }, [semestresCursoEdicao]);

  const todasDisciplinasContrataveisIds =
    useMemo(() => {
      return Array.from(
        new Set(
          modulosContrataveis.flatMap(
            (modulo) =>
              modulo.disciplinas.map(
                (disciplina) =>
                  disciplina.id
              )
          )
        )
      );
    }, [modulosContrataveis]);
  function alternarDisciplinaContratada(
    disciplinaId: number
  ) {
    setDisciplinasContratadasSelecionadas(
      (anteriores) =>
        anteriores.includes(disciplinaId)
          ? anteriores.filter(
              (id) => id !== disciplinaId
            )
          : [
              ...anteriores,
              disciplinaId,
            ]
    );
  }

  function alternarModuloContratado(
    moduloId: number
  ) {
    const modulo =
      modulosContrataveis.find(
        (item) => item.id === moduloId
      );

    if (!modulo) {
      return;
    }

    const idsModulo =
      modulo.disciplinas.map(
        (disciplina) =>
          disciplina.id
      );

    const moduloCompleto =
      idsModulo.length > 0 &&
      idsModulo.every((id) =>
        disciplinasContratadasSelecionadas.includes(
          id
        )
      );

    setDisciplinasContratadasSelecionadas(
      (anteriores) => {
        if (moduloCompleto) {
          return anteriores.filter(
            (id) =>
              !idsModulo.includes(id)
          );
        }

        return Array.from(
          new Set([
            ...anteriores,
            ...idsModulo,
          ])
        );
      }
    );
  }
  function alternarDisciplinaContratadaEdicao(
    disciplinaId: number
  ) {
    setDisciplinasContratadasEdicaoSelecionadas(
      (anteriores) =>
        anteriores.includes(disciplinaId)
          ? anteriores.filter(
              (id) => id !== disciplinaId
            )
          : [
              ...anteriores,
              disciplinaId,
            ]
    );
  }

  function alternarModuloContratadoEdicao(
    moduloId: number
  ) {
    const modulo =
      modulosContrataveisEdicao.find(
        (item) =>
          item.id === moduloId
      );

    if (!modulo) {
      return;
    }

    const idsModulo =
      modulo.disciplinas.map(
        (disciplina) =>
          disciplina.id
      );

    setDisciplinasContratadasEdicaoSelecionadas(
      (anteriores) => {
        const completo =
          idsModulo.length > 0 &&
          idsModulo.every((id) =>
            anteriores.includes(id)
          );

        if (completo) {
          return anteriores.filter(
            (id) =>
              !idsModulo.includes(id)
          );
        }

        return Array.from(
          new Set([
            ...anteriores,
            ...idsModulo,
          ])
        );
      }
    );
  }

  const disciplinasDoSemestreIds = useMemo(() => {
    return Array.from(
      new Set(
        semestresSelecionados.flatMap((s) =>
          s.disciplinas.map((d) => d.disciplinaId)
        )
      )
    );
  }, [semestresSelecionados]);

  useEffect(() => {
    setTurmasSelecionadas([]);

    // Não marcamos automaticamente todas
    // as disciplinas do semestre.
    // Assim disciplinas com pré-requisito
    // não entram silenciosamente na matrícula.
    setDisciplinasSelecionadas([]);

    setDisciplinasExtrasSelecionadas([]);
    setTurmaPorDisciplina({});
  }, [disciplinasDoSemestreIds]);

  const disciplinasDoSemestre = useMemo(() => {
    const mapa = new Map<
      number,
      {
        id: number;
        nome: string;
        cargaHoraria: number;
      }
    >();

    for (const semestreItem of semestresSelecionados) {
      for (const vinculo of semestreItem.disciplinas || []) {
        const disciplinaId = Number(
          vinculo.disciplinaId ?? vinculo.disciplina?.id
        );

        if (!Number.isFinite(disciplinaId) || disciplinaId <= 0) {
          continue;
        }

        const disciplinaEncontradaNaTurma = turmas
          .flatMap((turma) => turma.disciplinas || [])
          .find((disciplina) => Number(disciplina.id) === disciplinaId);

        mapa.set(disciplinaId, {
          id: disciplinaId,
          nome:
            vinculo.disciplina?.nome ||
            disciplinaEncontradaNaTurma?.nome ||
            `Disciplina ${disciplinaId}`,
          cargaHoraria: Number(
            vinculo.disciplina?.cargaHoraria ??
            disciplinaEncontradaNaTurma?.cargaHoraria ??
            0
          ),
        });
      }
    }

    return Array.from(mapa.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );
  }, [semestresSelecionados, turmas]);

  const turmasBaseDoSemestre = useMemo(() => {
    if (!cursoId) return [];
    if (cursoSemGrade) {
      // Avulso direto: selecionar a turma nao depende de disciplina/etapa.
      // Somente turmas ativas entram na lista, a API revalida horario/vagas.
      return turmas.filter(t => Number(t.cursoId) === Number(cursoId) && t.ativa === true);
    }
    if (!semestreSelecionado) return [];

    return turmas.filter((turma) => {
      const bateCurso = Number(turma.cursoId) === Number(cursoId);

      const idsDisciplinasDaTurma = Array.from(
        new Set([
          ...(turma.disciplinas || []).map((disciplina) =>
            Number(disciplina.id)
          ),
          ...(turma.disciplinaId
            ? [Number(turma.disciplinaId)]
            : []),
        ])
      );

      const bateDisciplina = idsDisciplinasDaTurma.some((disciplinaId) =>
        disciplinasDoSemestreIds.includes(disciplinaId)
      );

      return bateCurso && bateDisciplina && (!cursoAnualSelecionado || turma.etapaNumero === semestreSelecionado.numero);
    });
  }, [
    turmas,
    cursoId,
    semestreSelecionado,
    cursoAnualSelecionado,
    disciplinasDoSemestreIds,
    cursoSemGrade,
  ]);

  const turmasExtrasMesmoCurso = useMemo(() => {
    if (!cursoId || !semestreSelecionado) return [];

    return turmas.filter((t) => {
      const bateCurso = Number(t.cursoId) === Number(cursoId);
      const naoEstaNaBase =
        t.disciplinaId == null ||
        !disciplinasDoSemestreIds.includes(Number(t.disciplinaId));

      return bateCurso && naoEstaNaBase;
    });
  }, [turmas, cursoId, semestreSelecionado, disciplinasDoSemestreIds]);

  const disciplinasExtras = useMemo(() => {
    if (!cursoId || semestresSelecionados.length === 0) {
      return [];
    }

    const idsDaGrade = new Set(
      disciplinasDoSemestreIds.map((id) => Number(id))
    );

    const mapa = new Map<
      number,
      {
        id: number;
        nome: string;
        cargaHoraria: number;
      }
    >();

    turmas
      .filter((turma) => Number(turma.cursoId) === Number(cursoId))
      .forEach((turma) => {
        const disciplinasDaTurma =
          turma.disciplinas && turma.disciplinas.length > 0
            ? turma.disciplinas
            : turma.disciplinaId
              ? [
                {
                  id: Number(turma.disciplinaId),
                  nome:
                    turma.disciplinaNome ||
                    "Disciplina extra",
                  cargaHoraria: 0,
                },
              ]
              : [];

        disciplinasDaTurma.forEach((disciplina) => {
          const disciplinaId = Number(disciplina.id);

          if (
            !Number.isFinite(disciplinaId) ||
            disciplinaId <= 0 ||
            idsDaGrade.has(disciplinaId)
          ) {
            return;
          }

          mapa.set(disciplinaId, {
            id: disciplinaId,
            nome: disciplina.nome,
            cargaHoraria: Number(disciplina.cargaHoraria || 0),
          });
        });
      });

    return Array.from(mapa.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );
  }, [
    turmas,
    cursoId,
    semestresSelecionados,
    disciplinasDoSemestreIds,
  ]);

  const ofertasPorDisciplina = useMemo(() => {
    const mapa =
      new Map<number, OfertaDisciplina[]>();

    for (const turma of turmas) {
      for (const disciplina of turma.disciplinas || []) {
        const disciplinaId =
          Number(disciplina.id);

        if (
          !Number.isFinite(disciplinaId) ||
          disciplinaId <= 0
        ) {
          continue;
        }

        const oferta: OfertaDisciplina = {
          turmaId: turma.id,
          turmaNome: turma.nome,
          turmaSemestre:
            turma.organizacaoCurricular === "ANUAL" ? null : turma.semestre ?? null,

          professorNome:
            disciplina.professorNome ??
            turma.professorNome ??
            null,

          disciplinaId,

          disciplinaNome:
            disciplina.nome,

          disciplinaSemestre:
            disciplina.semestre ?? null,

          cursoId:
            disciplina.cursoId ??
            turma.cursoId ??
            null,
        };

        const listaAtual =
          mapa.get(disciplinaId) || [];

        listaAtual.push(oferta);

        mapa.set(
          disciplinaId,
          listaAtual
        );
      }
    }

    return mapa;
  }, [turmas]);

  const disciplinasIdsSelecionadasParaEnvio =
    useMemo(() => {
      return Array.from(
        new Set([
          ...(regrasIncluidas?.disciplinaIdsObrigatorias || []),
          ...disciplinasSelecionadas,
          ...disciplinasExtrasSelecionadas,
        ])
      );
    }, [
      disciplinasSelecionadas,
      disciplinasExtrasSelecionadas,
      regrasIncluidas,
    ]);

  useEffect(() => {
    if (!regrasIncluidas) return;
    setTipoContratacao("PARCIAL");
    setDisciplinasContratadasSelecionadas(disciplinasIdsSelecionadasParaEnvio);
  }, [regrasIncluidas, disciplinasIdsSelecionadasParaEnvio]);

  const cotacaoDisciplinas = useMemo(() => {
    if (!precoPorDisciplinas) return null;
    try { return calcularPrecoDisciplinas(cursoSelecionadoObj?.valorMensalidade, cursoSelecionadoObj?.regrasPrecoDisciplinas, disciplinasIdsSelecionadasParaEnvio); } catch { return null; }
  }, [precoPorDisciplinas, cursoSelecionadoObj, disciplinasIdsSelecionadasParaEnvio]);
  useEffect(() => {
    if (!precoPorDisciplinas) return;
    setTipoContratacao("PARCIAL");
    setDisciplinasContratadasSelecionadas(disciplinasIdsSelecionadasParaEnvio);
    setValorMensalidade(cotacaoDisciplinas ? String(cotacaoDisciplinas.total) : "");
  }, [precoPorDisciplinas, disciplinasIdsSelecionadasParaEnvio, cotacaoDisciplinas]);

  const todasDisciplinasDoSemestreMarcadas =
    disciplinasDoSemestreIds.length > 0 &&
    disciplinasDoSemestreIds.every((id) =>
      disciplinasSelecionadas.includes(id)
    );

  function alternarTodasDisciplinasDoSemestre() {
    setDisciplinasSelecionadas(
      todasDisciplinasDoSemestreMarcadas
        ? []
        : disciplinasDoSemestreIds
    );
  }

  function obterNomeDisciplina(
    disciplinaId: number
  ) {
    const disciplinaBase =
      disciplinasDoSemestre.find(
        (disciplina) =>
          disciplina.id === disciplinaId
      );

    if (disciplinaBase) {
      return disciplinaBase.nome;
    }

    const disciplinaExtra =
      disciplinasExtras.find(
        (disciplina) =>
          disciplina.id === disciplinaId
      );

    if (disciplinaExtra) {
      return disciplinaExtra.nome;
    }

    const oferta =
      ofertasPorDisciplina.get(
        disciplinaId
      )?.[0];

    return (
      oferta?.disciplinaNome ||
      `Disciplina ${disciplinaId}`
    );
  }

  function classificarTipoItem(
    disciplinaId: number
  ): TipoItemMatricula {
    if (
      disciplinasDoSemestreIds.includes(
        disciplinaId
      )
    ) {
      return "GRADE_PRINCIPAL";
    }

    const oferta =
      ofertasPorDisciplina.get(
        disciplinaId
      )?.[0];

    const mesmoCurso =
      Number(oferta?.cursoId) ===
      Number(cursoId);

    const semestreDisciplina =
      Number(
        oferta?.disciplinaSemestre || 0
      );

    const semestrePrincipal =
      Number(
        semestreSelecionado?.numero || 0
      );

    if (
      mesmoCurso &&
      semestreDisciplina > 0 &&
      semestrePrincipal > 0
    ) {
      if (
        semestreDisciplina <
        semestrePrincipal
      ) {
        return "DEPENDENCIA";
      }

      if (
        semestreDisciplina >
        semestrePrincipal
      ) {
        return "ADIANTAMENTO";
      }
    }

    return mesmoCurso
      ? "EXTRA_MESMO_CURSO"
      : "EXTRA_OUTRO_CURSO";
  }

  function labelTipoItem(
    tipo: TipoItemMatricula
  ) {
    switch (tipo) {
      case "GRADE_PRINCIPAL":
        return ts(cursoAnualSelecionado ? "yearCurriculum" : "semesterCurriculum");

      case "DEPENDENCIA":
        return "Dependência";

      case "ADIANTAMENTO":
        return "Adiantamento";

      case "EXTRA_MESMO_CURSO":
        return "Extra do mesmo curso";

      case "EXTRA_OUTRO_CURSO":
        return "Extra de outro curso";
    }
  }

  useEffect(() => {
    setTurmaPorDisciplina(
      (anterior) => {
        const novo:
          Record<number, number> = {};

        for (
          const disciplinaId of
          disciplinasIdsSelecionadasParaEnvio
        ) {
          const ofertas =
            ofertasPorDisciplina.get(
              disciplinaId
            ) || [];

          const turmaAtual =
            anterior[disciplinaId];

          const turmaAtualContinuaValida =
            ofertas.some(
              (oferta) =>
                oferta.turmaId ===
                turmaAtual
            );

          if (
            turmaAtualContinuaValida
          ) {
            novo[disciplinaId] =
              turmaAtual;

            continue;
          }

          const turmaPrincipalId =
            turmasSelecionadas[0];

          const ofertaPreferencial =
            ofertas.find(
              (oferta) =>
                oferta.turmaId ===
                turmaPrincipalId
            ) || ofertas[0];

          if (ofertaPreferencial) {
            novo[disciplinaId] =
              ofertaPreferencial.turmaId;
          }
        }

        return novo;
      }
    );
  }, [
    disciplinasIdsSelecionadasParaEnvio,
    ofertasPorDisciplina,
    turmasSelecionadas,
  ]);

  const todasDisciplinasPossuemOferta =
    disciplinasIdsSelecionadasParaEnvio.length >
    0 &&
    disciplinasIdsSelecionadasParaEnvio.every(
      (disciplinaId) =>
        Number(
          turmaPorDisciplina[
          disciplinaId
          ]
        ) > 0
    );

  const semestreEditandoSelecionado = useMemo(() => {
    if (!matriculaEditando) return null;

    return (
      semestresCursoEdicao.find(
        (s) => s.id === Number(matriculaEditando.cursoSemestreId)
      ) ?? null
    );
  }, [semestresCursoEdicao, matriculaEditando]);

  const disciplinasEditandoIds = useMemo(() => {
    return semestreEditandoSelecionado
      ? semestreEditandoSelecionado.disciplinas.map((d) => d.disciplinaId)
      : [];
  }, [semestreEditandoSelecionado]);

  const turmasBaseEdicao = useMemo(() => {
    if (!matriculaEditando?.cursoId || !semestreEditandoSelecionado) return [];

    return turmas.filter((t) => {
      const bateCurso = Number(t.cursoId) === Number(matriculaEditando.cursoId);
      const bateDisciplina =
        t.disciplinaId != null &&
        disciplinasEditandoIds.includes(Number(t.disciplinaId));

      return bateCurso && bateDisciplina;
    });
  }, [turmas, matriculaEditando, semestreEditandoSelecionado, disciplinasEditandoIds]);

  const turmasExtrasEdicao = useMemo(() => {
    if (!matriculaEditando?.cursoId || !semestreEditandoSelecionado) return [];

    return turmas.filter((t) => {
      const bateCurso = Number(t.cursoId) === Number(matriculaEditando.cursoId);
      const naoEstaNaBase =
        t.disciplinaId == null ||
        !disciplinasEditandoIds.includes(Number(t.disciplinaId));

      return bateCurso && naoEstaNaBase;
    });
  }, [turmas, matriculaEditando, semestreEditandoSelecionado, disciplinasEditandoIds]);

  function dataNoPeriodo(dataIso?: string, periodo?: "HOJE" | "ONTEM" | "7_DIAS" | "MES" | "TODAS") {
    if (!dataIso) return periodo === "TODAS";

    const data = new Date(dataIso);
    if (Number.isNaN(data.getTime())) return false;

    const agora = new Date();

    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    const inicioAmanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
    const inicioOntem = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 1);
    const inicio7Dias = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 6);
    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1);

    switch (periodo) {
      case "HOJE":
        return data >= inicioHoje && data < inicioAmanha;
      case "ONTEM":
        return data >= inicioOntem && data < inicioHoje;
      case "7_DIAS":
        return data >= inicio7Dias && data < inicioAmanha;
      case "MES":
        return data >= inicioMes && data < inicioAmanha;
      case "TODAS":
      default:
        return true;
    }
  }

  const matriculasFiltradas = matriculas;


  const cargaMinimaSemestre = Number(semestreSelecionado?.cargaMinima || 0);
  const limiteCargaHoraria = Number(semestreSelecionado?.cargaMaxima || 0);
  const cargaHorariaTotalSelecionada = useMemo(() => {
    const ids = [...disciplinasSelecionadas, ...disciplinasExtrasSelecionadas];

    return ids.reduce((total, disciplinaId) => {
      const disciplinaBase = disciplinasDoSemestre.find(
        (d) => d.id === disciplinaId
      );

      const disciplinaExtra = disciplinasExtras.find(
        (d) => d.id === disciplinaId
      );

      return (
        total +
        Number(
          disciplinaBase?.cargaHoraria ??
          disciplinaExtra?.cargaHoraria ??
          0
        )
      );
    }, 0);
  }, [
    disciplinasSelecionadas,
    disciplinasExtrasSelecionadas,
    disciplinasDoSemestre,
    disciplinasExtras,
  ]);

  const cargaHorariaAbaixoMinimo =
    cargaHorariaTotalSelecionada < cargaMinimaSemestre;

  const cargaHorariaExcedida =
    limiteCargaHoraria > 0 &&
    cargaHorariaTotalSelecionada > limiteCargaHoraria;
  const podeCriar = useMemo(() => {
    const a = Number(alunoId);
    const c = Number(cursoId);

    return (
      Number.isFinite(a) &&
      a > 0 &&
      Number.isFinite(c) &&
      c > 0 &&
      (cursoSemGrade || semestresSelecionados.length > 0) &&
      (!precoPorDisciplinas || (Boolean(cotacaoDisciplinas) && (cotacaoDisciplinas?.total === 0 || (Boolean(dataPrimeiroVencimento) && Number.isInteger(Number(quantidadeParcelas)) && Number(quantidadeParcelas) >= 1 && Number(quantidadeParcelas) <= 120)))) &&
      (cursoSemGrade || disciplinasIdsSelecionadasParaEnvio.length > 0) &&
      turmasSelecionadas.length > 0 &&
      (cursoSemGrade || todasDisciplinasPossuemOferta) &&
      (cursoSemGrade || !cargaHorariaExcedida) &&
      (cursoSemGrade || !cargaHorariaAbaixoMinimo)
    );
  }, [
    alunoId,
    cursoId,
    semestresSelecionados,
    precoPorDisciplinas,
    cotacaoDisciplinas,
    dataPrimeiroVencimento,
    quantidadeParcelas,
    disciplinasIdsSelecionadasParaEnvio,
    turmasSelecionadas,
    todasDisciplinasPossuemOferta,
    cargaHorariaExcedida,
    cargaHorariaAbaixoMinimo,
    cursoSemGrade,
  ]);

  function toggleTurma(turmaId: number) {
    setTurmasSelecionadas((prev) =>
      prev.includes(turmaId)
        ? prev.filter((id) => id !== turmaId)
        : [...prev, turmaId]
    );
  }

  async function criarMatriculaComAdicionais(confirmacaoMenorAceita = false) {
    if (planoPagamentoId) { setErro("Planos personalizados para combos exigem homologacao especifica. Desmarque o plano."); return; }
    if (!previaCombo || !podeCriar || previaCombo.turmaIds.length !== cursosAdicionaisEscolhidos.length + 1 ||
        previaCombo.turmaIds[0] !== turmasSelecionadas[0] ||
        [...previaCombo.cursosEscolhidos].sort((a,b)=>a-b).join(",") !== [...cursosAdicionaisEscolhidos].sort((a,b)=>a-b).join(",")) {
      setErro(uiMatriculas("Selecione uma turma válida para cada curso e confira todos os campos da matrícula.")); return;
    }
    // A API de modalidades matricula as disciplinas da turma selecionada.
    // Não podemos mostrar uma lista e gravar outra silenciosamente.
    const marcadas = [...disciplinasIdsSelecionadasParaEnvio].sort((a,b) => a-b);
    const daTurma = [...previaCombo.disciplinasPrincipais].sort((a,b) => a-b);
    if (marcadas.length !== daTurma.length || marcadas.some((id,i) => id !== daTurma[i])) {
      setErro(uiMatriculas("Para contratar vários cursos, as disciplinas marcadas no curso principal devem corresponder às disciplinas da turma principal. Revise a seleção antes de continuar.")); return;
    }
    if (parametrosConversao.leadId || vendedorResponsavelId) {
      setErro(uiMatriculas("A contratação conjunta vinculada a lead ou vendedor comercial ainda não está disponível neste fluxo. Nenhuma matrícula foi gravada.")); return;
    }
    if (!["ATIVA", "A_INICIAR"].includes(statusInicialMatricula)) {
      setErro(uiMatriculas("Para esta contratação conjunta, selecione status Ativa ou A iniciar.")); return;
    }
    if (!dataPrimeiroVencimento) { setErro("Informe o primeiro vencimento."); return; }
    const valorTaxa = Number(valorTaxaMatricula), mensalidade = Number(valorMensalidade), parcelas = Number(quantidadeParcelas);
    const bolsa = Number(bolsaPercentual || 0);
    if (![valorTaxa, mensalidade, parcelas, bolsa].every(Number.isFinite) || valorTaxa < 0 || mensalidade < 0 || !Number.isInteger(parcelas) || parcelas < 1 || parcelas > 120 || bolsa < 0 || bolsa > 100) {
      setErro(uiMatriculas("Confira taxa, mensalidade, parcelas e bolsa antes de confirmar.")); return;
    }
    const valorPago = Number(valorPagoMatricula || 0);
    if (!Number.isFinite(valorPago) || valorPago < 0 || (valorPago > 0 && !formaPagamentoMatricula)) {
      setErro(uiMatriculas("Confira o valor recebido no ato e a forma de pagamento informada.")); return;
    }
    const diferente = Math.round(valorTaxa * 100) !== previaCombo.calculo.matriculaCentavos ||
      Math.round(mensalidade * 100) !== previaCombo.calculo.mensalidadeCentavos ||
      parcelas !== previaCombo.calculo.quantidadeParcelas;
    if (diferente && motivoAjusteCombo.trim().length < 3) {
      setErro("Informe o motivo do ajuste manual para preservar a auditoria dos valores."); return;
    }
    setCreating(true);
    if (!chaveConfirmacaoCombo.current) chaveConfirmacaoCombo.current = crypto.randomUUID();
    try {
      const res = await fetch("/api/admin/matriculas/modalidades", {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: "CONFIRMAR", cursoPrincipalId: Number(cursoId), alunoId: Number(alunoId),
          turmaIds: previaCombo.turmaIds,
          ...(previaCombo.optativaSessaoIds?.length ? { optativaSessaoIds: previaCombo.optativaSessaoIds } : {}),
          dataInicioCurso: dataInicioCurso || null,
          primeiroVencimento: dataPrimeiroVencimento, status: statusInicialMatricula,
          versao: previaCombo.versao, chave: chaveConfirmacaoCombo.current,
          bolsaPercentual: bolsa, valorPagoMatricula: valorPago,
          formaPagamentoMatricula: valorPago > 0 ? formaPagamentoMatricula : null,
          confirmacaoMenorAceita,
          ajuste: diferente ? { valorMatricula: valorTaxa, valorMensalidade: mensalidade,
            quantidadeParcelas: parcelas, motivo: motivoAjusteCombo.trim() } : null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.codigo === "CONFIRMACAO_MENOR_NECESSARIA") {
          const pendencias = data.detalhes?.pendencias ?? [];
          setConfirmTitulo("Dados do titular do contrato incompletos");
          setConfirmMensagem(`Confira os campos pendentes: ${pendencias.join(", ")}. Deseja continuar?`);
          setConfirmAcao(() => () => { void criarMatriculaComAdicionais(true); });
          setConfirmModalAberto(true);
          return;
        }
        if (avisarSeConflito(data)) { setPreviaCombo(null); return; }
        const codigo = String(data?.codigo || "");
        if (codigo === "CONTRATO_PENDENTE") throw new Error(data.error);
        if (codigo === "ANTECIPACAO_COMBO_INVALIDA") throw new Error(mensagemAntecipacaoComboInvalida);
        throw new Error(mensagensOptativas[codigo] || (codigo && tc.has("errors." + codigo) ? tc("errors." + codigo) : codigo || data?.error || "Não foi possível confirmar a contratação conjunta."));
      }
      setSucesso(previaCombo.optativaSessaoIds?.length
        ? uiMatriculas("Matrícula criada com sucesso. As atividades optativas foram registradas.")
        : uiMatriculas("Matrícula conjunta criada com sucesso. Cursos e disciplinas foram registrados no contrato."));
      setAlunoId(""); setCursoId(""); setCursoSemestreIds([]);
      setTurmasSelecionadas([]); setDisciplinasSelecionadas([]); setDisciplinasExtrasSelecionadas([]);
      setTurmaPorDisciplina({}); setCursosAdicionaisEscolhidos([]); setPreviaCombo(null);
      setValorTaxaMatricula(""); setValorPagoMatricula(""); setFormaPagamentoMatricula("");
      setValorMensalidade(""); setBolsaPercentual("0"); setQuantidadeParcelas("");
      setDataPrimeiroVencimento(""); setDataInicioCurso(""); setPeriodoLetivo("");
      setStatusInicialMatricula("ATIVA"); setMotivoAjusteCombo("");
      await carregarTudo();
    } catch (error) {
      setErro(error instanceof Error ? error.message : uiMatriculas("Falha ao confirmar matrícula conjunta."));
    } finally { setCreating(false); }
  }

  async function criarMatricula(confirmacaoMenorAceita = false) {
    if (cursoSemGrade || cursosAdicionaisEscolhidos.length > 0) {
      // Um avulso sozinho usa a mesma confirmacao transacional de modalidades.
      // O servidor ainda bloqueia a escrita sem grade ate a liberacao segura.
      await criarMatriculaComAdicionais();
      return;
    }
    if (regrasIncluidas) {
      try { validarSelecaoDisciplinas(regrasIncluidas, disciplinasIdsSelecionadasParaEnvio); } catch { setErro(copySelecao(locale).invalid); return; }
    }
    if (!semestreSelecionado) {
      setErro(ts(cursoAnualSelecionado ? "selectYear" : "selectSemester"));
      return;
    }

    if (cargaHorariaAbaixoMinimo) {
      setErro(uiMatriculas("A carga horária selecionada está abaixo do mínimo permitido para este semestre."));
      return;
    }

    if (cargaHorariaExcedida) {
      setErro(uiMatriculas("A carga horária selecionada ultrapassa o limite permitido para este semestre."));
      return;
    }

    if (!podeCriar) {
      setErro(
        ts("completeSelection")
      );
      return;
    }

    const valorPagoNoAto =
      Number(valorPagoMatricula || 0);

    if (
      valorPagoNoAto > 0 &&
      !formaPagamentoMatricula
    ) {
      setErro(
        uiMatriculas("Selecione a forma de pagamento do valor recebido no ato da matrícula.")
      );
      return;
    }
    if (
      tipoContratacao === "PARCIAL" &&
      disciplinasContratadasSelecionadas.length === 0
    ) {
      setErro(
        uiMatriculas("Selecione ao menos uma disciplina para a contratação parcial.")
      );
      return;
    }

    setCreating(true);

    const itensMatricula =
      disciplinasIdsSelecionadasParaEnvio.map(
        (disciplinaId) => ({
          turmaId:
            turmaPorDisciplina[
            disciplinaId
            ],

          disciplinaId,

          tipoItem:
            classificarTipoItem(
              disciplinaId
            ),
        })
      );

    const possuiDisciplinaSemOferta =
      itensMatricula.some(
        (item) =>
          !Number.isFinite(
            Number(item.turmaId)
          ) ||
          Number(item.turmaId) <= 0
      );

    if (possuiDisciplinaSemOferta) {
      setErro(
        uiMatriculas("Selecione a turma/oferta de todas as disciplinas.")
      );

      setCreating(false);
      return;
    }
    try {
      const res = await fetch("/api/matricula", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          leadId: parametrosConversao.leadId,
          confirmacaoMenorAceita,

          alunoId: Number(alunoId),
          cursoId: Number(cursoId),

          tipoContratacao: precoPorDisciplinas || regrasIncluidas ? "PARCIAL" : tipoContratacao,

          disciplinaIdsContratadas:
            precoPorDisciplinas || regrasIncluidas ? disciplinasIdsSelecionadasParaEnvio : tipoContratacao === "CURSO_COMPLETO"
              ? todasDisciplinasContrataveisIds
              : disciplinasContratadasSelecionadas,
          vendedorResponsavelId:
            vendedorResponsavelId === ""
              ? null
              : Number(vendedorResponsavelId),
          cursoSemestreId: semestresSelecionados.find(s => s.id > 0)?.id ?? null,
          cursoSemestreIds: semestresSelecionados.filter(s => s.id > 0).map(s => s.id),
          etapaNumero: semestresSelecionados[0]?.numero ?? null,
          semestre: cursoAnualSelecionado ? null : semestresSelecionados[0]?.numero ?? null,
          semestres: cursoAnualSelecionado ? [] : semestresSelecionados.map((s) => s.numero),
          turmaPrincipalId:
            turmasSelecionadas[0] ?? null,

          itensMatricula,
          periodoLetivo,
          modalidade,
          dataInicioCurso: dataInicioCurso || null,
          status: statusInicialMatricula,

          planoPagamentoId: planoPagamentoId || null,
          ...(precoIntegralSelecionado && { precoIntegralCotacao: chaveCotacaoPrecoIntegral(precoIntegralSelecionado) }),
          valorMatricula: valorTaxaMatricula === "" ? null : Number(valorTaxaMatricula),
          valorPagoMatricula:
            Number(valorPagoMatricula || 0),

          formaPagamentoMatricula:
            Number(valorPagoMatricula || 0) > 0
              ? formaPagamentoMatricula
              : null,

          valorMensalidade:
            valorMensalidade.trim() === ""
              ? null
              : Number(valorMensalidade),


          bolsaPercentual:
            Number(
              bolsaPercentual || 0
            ),

          quantidadeMensalidades:
            quantidadeParcelas.trim() === ""
              ? null
              : Number(quantidadeParcelas),

          dataPrimeiroVencimento:
            dataPrimeiroVencimento || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data?.codigo === "CONFIRMACAO_MENOR_NECESSARIA") {
          setConfirmTitulo("Dados do titular do contrato incompletos");
          setConfirmMensagem(`${data.error} Deseja continuar?`);
          setConfirmAcao(() => () => { void criarMatricula(true); });
          setConfirmModalAberto(true);
          return;
        }
        if (avisarSeConflito(data)) return;
        throw new Error(mensagemRequisitoCurso(tr, data) || (data?.codigo && tp.has(`errors.${data.codigo}`) ? tp(`errors.${data.codigo}`) : data?.error === "DATA_INICIO_CURSO_INVALIDA" ? t("courseStart.invalid") : data?.error || "Erro ao criar matrícula."));
      }

      setSucesso(uiMatriculas("Matrícula criada com sucesso."));

      setAlunoId("");
      setCursoId("");
      setPlanoPagamentoId("");
      setVendedorResponsavelId("");
      setCursoSemestreId("");
      setCursoSemestreIds([]);
      setTipoContratacao("CURSO_COMPLETO");
      setDisciplinasContratadasSelecionadas([]);
      setTurmasSelecionadas([]);
      setValorTaxaMatricula("");
      setValorPagoMatricula("");
      setFormaPagamentoMatricula("");
      setValorMensalidade("");
      setBolsaPercentual("0");
      setQuantidadeParcelas("");
      setDataPrimeiroVencimento("");
      setDataInicioCurso("");
      setSemestresCurso([]);
      setStatusInicialMatricula("ATIVA");
      setPeriodoLetivo("");
      await carregarTudo();
      setDisciplinasSelecionadas([]);
      setDisciplinasExtrasSelecionadas([]);
      setTurmaPorDisciplina({});
    } catch (e: any) {
      setErro(e.message || uiMatriculas("Erro ao criar matrícula."));
    } finally {
      setCreating(false);
    }
  }

  async function gerarContratoDaMatricula(matriculaId: number) {
    try {
      const res = await fetch("/api/admin/contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ matriculaId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErro(data?.error || uiMatriculas("Erro ao gerar contrato."));
        return null;
      }

      return data;
    } catch (error) {
      console.error("Erro ao gerar contrato:", error);
      setErro(uiMatriculas("Erro ao gerar contrato."));
      return null;
    }
  }

  async function abrirPdfContratoDaMatricula(matriculaId: number) {
    window.open(`/api/admin/contratos/pdf?matriculaId=${matriculaId}`, "_blank");
  }

  function gerarDocumentoPhanyxDaMatricula(
    matriculaId: number
  ) {
    window.location.href =
      `/admin/documentos/gerar?matriculaId=${matriculaId}`;
  }

  async function abrirAssinaturaSecretaria(matriculaId: number) {
    try {
      let res = await fetch(`/api/admin/contratos?matriculaId=${matriculaId}`, {
        credentials: "include",
        cache: "no-store",
      });

      let data = await res.json();

      if (!res.ok || !data?.id) {
        const criado = await gerarContratoDaMatricula(matriculaId);

        if (!criado?.id) {
          setErro(uiMatriculas("Não foi possível localizar ou criar o contrato."));
          return;
        }

        data = criado;
      }

      setContratoSecretariaId(Number(data.id));
      setModalSecretariaAberto(true);

      setTimeout(() => {
        const canvas = canvasSecretariaRef.current;
        const ctx = canvas?.getContext("2d");

        if (canvas && ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }, 100);
    } catch (error) {
      console.error("Erro ao abrir assinatura da secretaria:", error);
      setErro(uiMatriculas("Erro ao abrir assinatura da secretaria."));
    }
  }

  function iniciarDesenhoSecretaria(e: React.MouseEvent<HTMLCanvasElement>) {
    setDesenhandoSecretaria(true);
    desenharSecretaria(e);
  }

  function pararDesenhoSecretaria() {
    setDesenhandoSecretaria(false);
    const ctx = canvasSecretariaRef.current?.getContext("2d");
    ctx?.beginPath();
  }

  function desenharSecretaria(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!desenhandoSecretaria) return;

    const canvas = canvasSecretariaRef.current;
    const ctx = canvas?.getContext("2d");

    if (!ctx || !canvas) return;

    const rect = canvas.getBoundingClientRect();

    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#000";

    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  }

  function limparAssinaturaSecretaria() {
    const canvas = canvasSecretariaRef.current;
    const ctx = canvas?.getContext("2d");

    if (!ctx || !canvas) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  async function salvarAssinaturaSecretaria() {
    try {
      if (!contratoSecretariaId) {
        setErro(uiMatriculas("Contrato não localizado."));
        return;
      }

      const canvas = canvasSecretariaRef.current;

      if (!canvas) {
        setErro(uiMatriculas("Campo de assinatura não encontrado."));
        return;
      }

      const assinaturaBase64 = canvas.toDataURL("image/png");

      setSalvandoSecretaria(true);

      const res = await fetch("/api/admin/contratos/assinar-secretaria", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          contratoId: contratoSecretariaId,
          assinaturaBase64,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Erro ao salvar assinatura da secretaria.");
      }

      setSucesso(uiMatriculas("Assinatura da secretaria salva com sucesso."));
      setModalSecretariaAberto(false);
      setContratoSecretariaId(null);
    } catch (error: any) {
      setErro(error?.message || uiMatriculas("Erro ao salvar assinatura da secretaria."));
    } finally {
      setSalvandoSecretaria(false);
    }
  }

  async function assinarDigitalmenteSecretaria() {
    try {
      if (!contratoSecretariaId) {
        setErro(uiMatriculas("Contrato não localizado."));
        return;
      }

      setSalvandoSecretaria(true);

      const res = await fetch("/api/admin/contratos/assinar-secretaria", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          contratoId: contratoSecretariaId,
          tipoAssinatura: "DIGITAL",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "Erro ao assinar digitalmente.");
      }

      setSucesso("Contrato assinado digitalmente pela secretaria.");
      setModalSecretariaAberto(false);
      setContratoSecretariaId(null);
    } catch (error: any) {
      setErro(error?.message || uiMatriculas("Erro ao assinar digitalmente."));
    } finally {
      setSalvandoSecretaria(false);
    }
  }

  async function salvarInicioContratacao() {
    if (!inicioContratacao || salvandoInicioContratacao) return;
    setErroInicioContratacao("");
    if (!inicioContratacao.data) {
      setErroInicioContratacao("Informe a data de início do curso.");
      return;
    }
    setSalvandoInicioContratacao(true);
    try {
      const resposta = await fetch(`/api/admin/matriculas/${inicioContratacao.id}/inicio-contratacao`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataInicioCurso: inicioContratacao.data, dataInicioAnterior: inicioContratacao.anterior }),
      });
      const dados = await resposta.json().catch(() => null);
      if (!resposta.ok) throw new Error(dados?.error || "Não foi possível salvar a data. Atualize a lista e tente novamente.");
      setInicioContratacao(null);
      setSucesso(uiMatriculas("Data de início registrada e contrato pendente atualizado."));
      await carregarTudo();
    } catch (error) {
      setErroInicioContratacao(error instanceof Error ? error.message : "Não foi possível salvar a data.");
    } finally {
      setSalvandoInicioContratacao(false);
    }
  }

  async function abrirEdicao(
    matricula: MatriculaApi
  ) {
    if (matricula.contratacaoModalidades) {
      if (["ATIVA", "A_INICIAR", "AGUARDANDO"].includes(matricula.status || "")) {
        setErroInicioContratacao("");
        const anterior = matricula.dataInicioCurso?.slice(0, 10) || null;
        setInicioContratacao({ id: matricula.id, data: anterior || "", anterior });
      } else {
        setErro(tc("comboEditHelp"));
      }
      return;
    }
    const cursoIdAtual =
      matricula.curso?.id
        ? String(
          matricula.curso.id
        )
        : "";

    const semestreAtual =
      matricula.etapaNumero ?? matricula.semestre ?? "";

    const itensAtivos =
      Array.isArray(
        matricula.itens
      )
        ? matricula.itens.filter(
          (item) =>
            item.status !==
            "CANCELADO"
        )
        : [];

    const turmaPrincipalIdAtual =
      matricula.turmaPrincipal
        ?.id ??
      itensAtivos
        .map(
          (item) =>
            item.turma?.id
        )
        .find(
          (id) =>
            Number.isFinite(id)
        ) ??
      null;

    const disciplinaIdsAtuais =
      Array.from(
        new Set(
          itensAtivos
            .map(
              (item) =>
                Number(
                  item.disciplina?.id
                )
            )
            .filter(
              (id) =>
                Number.isFinite(
                  id
                ) &&
                id > 0
            )
        )
      );

    const mapaTurmaPorDisciplina:
      Record<number, number> =
      {};

    for (
      const item of itensAtivos
    ) {
      const disciplinaId =
        Number(
          item.disciplina?.id
        );

      const turmaId =
        Number(
          item.turma?.id
        );

      if (
        Number.isFinite(
          disciplinaId
        ) &&
        disciplinaId > 0 &&
        Number.isFinite(
          turmaId
        ) &&
        turmaId > 0
      ) {
        mapaTurmaPorDisciplina[
          disciplinaId
        ] = turmaId;
      }
    }

    setTurmaPorDisciplinaEdicao(
      mapaTurmaPorDisciplina
    );

    let semestreEncontrado: any = null;

    if (cursoIdAtual) {
      const semestres = await carregarSemestresDoCurso(cursoIdAtual, true);

      semestreEncontrado =
        semestres?.find((s: any) => Number(s.numero) === Number(semestreAtual)) ??
        null;
    }

    setTipoContratacaoEdicao(
      matricula.tipoContratacao ===
        "PARCIAL"
        ? "PARCIAL"
        : "CURSO_COMPLETO"
    );

    setDisciplinasContratadasEdicaoSelecionadas(
      Array.from(
        new Set(
          (
            matricula.disciplinasContratadas ??
            []
          )
            .map((item) =>
              Number(item.disciplinaId)
            )
            .filter(
              (id) =>
                Number.isInteger(id) &&
                id > 0
            )
        )
      )
    );

    const idsGradeDoSemestre = new Set(
      Array.isArray(semestreEncontrado?.disciplinas)
        ? semestreEncontrado.disciplinas.map((d: any) => Number(d.disciplinaId))
        : []
    );

    setDisciplinasEdicaoSelecionadas(
      disciplinaIdsAtuais.filter((id) => idsGradeDoSemestre.has(id))
    );

    setDisciplinasExtrasEdicaoSelecionadas(
      disciplinaIdsAtuais.filter((id) => !idsGradeDoSemestre.has(id))
    );

    setMatriculaEditando({
      cursoNome: matricula.curso?.nome || "",
      id: matricula.id,
      precoDisciplinas: lerContratacaoDisciplinas(matricula.contratacaoDisciplinas),
      regrasSelecaoDisciplinas: normalizarSelecaoDisciplinas(matricula.regrasSelecaoDisciplinas),
      vendedorResponsavelId:
        matricula.vendedorResponsavel?.id
          ? String(matricula.vendedorResponsavel.id)
          : matricula.vendedorResponsavelId
            ? String(matricula.vendedorResponsavelId)
            : "",

      vendedorResponsavelNome:
        matricula.vendedorResponsavel?.nome ||
        matricula.vendedorResponsavelNomeSnapshot ||
        "",
      alunoId: matricula.aluno?.id ? String(matricula.aluno.id) : "",
      periodoLetivo: String(matricula.periodoLetivo ?? ""),
      modalidade: String(matricula.modalidade ?? ""),
      dataInicioCurso: String(matricula.dataInicioCurso ?? "").slice(0, 10),
      cursoId: cursoIdAtual,
      cursoSemestreId: semestreEncontrado ? String(semestreEncontrado.id) : "",
      semestre: semestreAtual,
      turmaPrincipalId:
        turmaPrincipalIdAtual
          ? String(
            turmaPrincipalIdAtual
          )
          : "",
      valorPagoMatricula: String(matricula.valorMatricula ?? ""),
      valorMensalidade: String(matricula.valorMensalidade ?? ""),
      bolsaPercentual: String(
        matricula.bolsaPercentual ?? 0
      ),
      quantidadeMensalidades: String(matricula.quantidadeMensalidades ?? ""),
      primeiroVencimento: matricula.primeiroVencimento
        ? String(matricula.primeiroVencimento).slice(0, 10)
        : "",
      nomeSocial: String(matricula.aluno?.nomeSocial ?? ""),
      genero: String(matricula.aluno?.genero ?? ""),
    });
  }

  async function salvarEdicao() {
    if (regrasIncluidasEdicao) {
      try { validarSelecaoDisciplinas(regrasIncluidasEdicao, disciplinasIdsSelecionadasEdicao); } catch { setErro(copySelecao(locale).invalid); return; }
    }
    if (precoPorDisciplinasEdicao && !cotacaoDisciplinasEdicao) { setErro(tp("errors.QUANTIDADE_DISCIPLINAS_NAO_CONFIGURADA")); return; }
    if (!matriculaEditando) {
      return;
    }

    if (
      tipoContratacaoEdicao ===
        "PARCIAL" &&
      disciplinasContratadasEdicaoSelecionadas
        .length === 0
    ) {
      setConfirmTitulo(
        "Defina o escopo da contratação"
      );

      setConfirmMensagem(
        "Selecione ao menos uma disciplina para a contratação parcial."
      );

      setConfirmAcao(null);
      setConfirmModalAberto(true);
      return;
    }

    const disciplinasIdsEdicaoParaEnviar =
      Array.from(
        new Set([
          ...disciplinasEdicaoSelecionadas,
          ...disciplinasExtrasEdicaoSelecionadas,
        ])
      );

    const turmaPrincipalId =
      Number(
        matriculaEditando
          .turmaPrincipalId
      );

    if (
      disciplinasIdsEdicaoParaEnviar
        .length === 0
    ) {
      setConfirmTitulo(
        "Selecione as disciplinas"
      );

      setConfirmMensagem(
        "Selecione pelo menos uma disciplina antes de salvar."
      );

      setConfirmAcao(null);
      setConfirmModalAberto(true);

      return;
    }

    if (
      !Number.isFinite(
        turmaPrincipalId
      ) ||
      turmaPrincipalId <= 0
    ) {
      setConfirmTitulo(
        "Selecione a turma"
      );

      setConfirmMensagem(
        "Selecione a turma principal do aluno antes de salvar."
      );

      setConfirmAcao(null);
      setConfirmModalAberto(true);

      return;
    }

    const itensMatricula =
      disciplinasIdsEdicaoParaEnviar.map(
        (disciplinaId) => ({
          disciplinaId,

          turmaId:
            turmaPorDisciplinaEdicao[
            disciplinaId
            ],

          tipoItem:
            classificarTipoItemEdicao(
              disciplinaId
            ),
        })
      );

    const possuiDisciplinaSemOferta =
      itensMatricula.some(
        (item) =>
          !Number.isFinite(
            Number(
              item.turmaId
            )
          ) ||
          Number(
            item.turmaId
          ) <= 0
      );

    if (
      possuiDisciplinaSemOferta
    ) {
      setConfirmTitulo(
        "Selecione as ofertas"
      );

      setConfirmMensagem(
        "Selecione a turma/oferta de todas as disciplinas que o aluno cursará neste período antes de salvar."
      );

      setConfirmAcao(null);
      setConfirmModalAberto(true);

      return;
    }

    try {
      setErro("");
      setSucesso("");

      const res = await fetch(
        "/api/matricula",
        {
          method: "PUT",

          headers: {
            "Content-Type":
              "application/json",
          },

          credentials:
            "include",

          body: JSON.stringify({
            id:
              matriculaEditando.id,

            vendedorResponsavelId:
              matriculaEditando
                .vendedorResponsavelId ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .vendedorResponsavelId
                ),

            alunoId:
              matriculaEditando.alunoId ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .alunoId
                ),

            cursoId:
              matriculaEditando.cursoId ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .cursoId
                ),

            tipoContratacao:
              tipoContratacaoEdicao,

            disciplinaIdsContratadas:
              tipoContratacaoEdicao ===
                "PARCIAL"
                ? disciplinasContratadasEdicaoSelecionadas
                : todasDisciplinasContrataveisIds,

            cursoSemestreId:
              !matriculaEditando.cursoSemestreId || Number(matriculaEditando.cursoSemestreId) <= 0
                ? null
                : Number(
                  matriculaEditando
                    .cursoSemestreId
                ),

            etapaNumero: cursoEditandoAnual ? Number(matriculaEditando.semestre) || 1 : undefined,
            semestre:
              cursoEditandoAnual ? null : matriculaEditando.semestre ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .semestre
                ),

            turmaPrincipalId,

            itensMatricula,

            valorPagoMatricula:
              matriculaEditando
                .valorPagoMatricula ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .valorPagoMatricula
                ),

            valorMensalidade:
              matriculaEditando
                .valorMensalidade ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .valorMensalidade
                ),


            bolsaPercentual:
              Number(
                matriculaEditando
                  .bolsaPercentual ||
                0
              ),

            quantidadeMensalidades:
              matriculaEditando
                .quantidadeMensalidades ===
                ""
                ? null
                : Number(
                  matriculaEditando
                    .quantidadeMensalidades
                ),

            primeiroVencimento:
              matriculaEditando
                .primeiroVencimento ||
              null,

            nomeSocial:
              matriculaEditando
                .nomeSocial,

            genero:
              matriculaEditando
                .genero,

            periodoLetivo:
              matriculaEditando
                .periodoLetivo,

            modalidade:
              matriculaEditando
                .modalidade,
            dataInicioCurso: matriculaEditando.dataInicioCurso || null,
          }),
        }
      );

      const data =
        await res.json();

      if (!res.ok) {
        if (avisarSeConflito(data)) return;
        throw new Error(
          mensagemRequisitoCurso(tr, data) || (data?.codigo && tp.has(`errors.${data.codigo}`) ? tp(`errors.${data.codigo}`) : data?.error === "DATA_INICIO_CURSO_INVALIDA" ? t("courseStart.invalid") : data?.error) ||
          "Erro ao atualizar matrícula"
        );
      }

      setSucesso(
        uiMatriculas("Matrícula atualizada com sucesso.")
      );

      setMatriculaEditando(
        null
      );

      setTurmaPorDisciplinaEdicao(
        {}
      );

      await carregarTudo();
    } catch (err: any) {
      setConfirmTitulo(
        "Matrícula bloqueada"
      );

      setConfirmMensagem(
        err?.message ||
        "Não foi possível atualizar a matrícula."
      );

      setConfirmAcao(null);
      setConfirmModalAberto(true);
    }
  }

  function abrirModalQuarentena(
    matricula: MatriculaApi
  ) {
    setMatriculaQuarentenaAlvo(matricula);
    setMotivoExclusao("");
    setModalQuarentenaAberto(true);
  }

  function fecharModalQuarentena() {
    if (
      matriculaQuarentenaAlvo &&
      removingId ===
        matriculaQuarentenaAlvo.id
    ) {
      return;
    }

    setModalQuarentenaAberto(false);
    setMatriculaQuarentenaAlvo(null);
    setMotivoExclusao("");
  }

  async function confirmarEnvioQuarentena() {
    const matricula =
      matriculaQuarentenaAlvo;

    if (!matricula) {
      return;
    }

    const motivo = motivoExclusao.trim();

    if (motivo.length < 3) {
      setToast({
        tipo: "erro",
        mensagem:
          t("messages.reasonRequired"),
      });

      return;
    }

    setRemovingId(matricula.id);

    try {
      const res = await fetch(
        "/api/matricula",
        {
          method: "DELETE",
          headers: {
            "Content-Type":
              "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            id: matricula.id,
            motivoExclusao: motivo,
          }),
        }
      );

      const data = await res
        .json()
        .catch(() => null);

      if (!res.ok) {
        setToast({
          tipo: "erro",
          mensagem:
            data?.error ??
            t("messages.moveError"),
        });

        return;
      }

      setMatriculas((prev) =>
        prev.filter(
          (item) =>
            item.id !== matricula.id
        )
      );

      setModalQuarentenaAberto(false);
      setMatriculaQuarentenaAlvo(null);
      setMotivoExclusao("");
      setMatriculaExpandidaId(null);

      setToast({
        tipo: "sucesso",
        mensagem: t(
          "messages.moveSuccess",
          {
            id: matricula.id,
          }
        ),
      });
    } catch (error) {
      console.error(
        "Erro ao mover matricula para quarentena:",
        error
      );

      setToast({
        tipo: "erro",
        mensagem:
          t("messages.moveError"),
      });
    } finally {
      setRemovingId(null);
    }
  }

  async function restaurarMatricula(
    id: number
  ) {
    setConfirmTitulo(
      t("messages.restoreConfirmTitle")
    );

    setConfirmMensagem(
      t("messages.restoreConfirmMessage")
    );

    setConfirmAcao(
      () => async () => {
        setRemovingId(id);

        try {
          const res = await fetch(
            "/api/matricula",
            {
              method: "PATCH",
              headers: {
                "Content-Type":
                  "application/json",
              },
              credentials: "include",
              body: JSON.stringify({
                id,
                acao:
                  "RESTAURAR_QUARENTENA",
              }),
            }
          );

          const data = await res
            .json()
            .catch(() => null);

          if (!res.ok) {
            setToast({
              tipo: "erro",
              mensagem:
                data?.error ??
                t(
                  "messages.restoreError"
                ),
            });

            return;
          }

          setMatriculas((prev) =>
            prev.filter(
              (item) =>
                item.id !== id
            )
          );

          setMatriculaExpandidaId(
            (atual) =>
              atual === id
                ? null
                : atual
          );

          setToast({
            tipo: "sucesso",
            mensagem: t(
              "messages.restoreSuccess",
              { id }
            ),
          });
        } catch (error) {
          console.error(
            "Erro ao restaurar matricula:",
            error
          );

          setToast({
            tipo: "erro",
            mensagem:
              t(
                "messages.restoreError"
              ),
          });
        } finally {
          setRemovingId(null);
        }
      }
    );

    setConfirmModalAberto(true);
  }

  function abrirModalCancelamento(
    matricula: MatriculaApi
  ) {
    setMatriculaCancelamentoAlvo(matricula);
    setMotivoCancelamento("");
    setModalCancelamentoAberto(true);
  }

  function fecharModalCancelamento() {
    if (cancelandoMatriculaId !== null) {
      return;
    }

    setModalCancelamentoAberto(false);
    setMatriculaCancelamentoAlvo(null);
    setMotivoCancelamento("");
  }

  async function confirmarCancelamentoMatricula() {
    const matricula = matriculaCancelamentoAlvo;

    if (!matricula) {
      return;
    }

    const motivo = motivoCancelamento.trim();

    if (motivo.length < 3) {
      setToast({
        tipo: "erro",
        mensagem: t("cancelModal.reasonRequired"),
      });

      return;
    }

    try {
      setCancelandoMatriculaId(matricula.id);

      const res = await fetch("/api/matricula", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: matricula.id,
          acao: "CANCELAR_MATRICULA",
          motivoCancelamento: motivo,
        }),
      });

      const data = await res
        .json()
        .catch(() => ({}));

      if (!res.ok) {
        setToast({
          tipo: "erro",
          mensagem:
            data?.error ===
            "MOTIVO_CANCELAMENTO_OBRIGATORIO"
              ? t("cancelModal.reasonRequired")
              : t("cancelModal.error"),
        });

        return;
      }

      setToast({
        tipo: "sucesso",
        mensagem: t("cancelModal.success"),
      });

      setModalCancelamentoAberto(false);
      setMatriculaCancelamentoAlvo(null);
      setMotivoCancelamento("");
      setMatriculaExpandidaId(null);

      await carregarTudo();
    } catch (error) {
      console.error(
        "Erro ao cancelar matricula:",
        error
      );

      setToast({
        tipo: "erro",
        mensagem: t("cancelModal.error"),
      });
    } finally {
      setCancelandoMatriculaId(null);
    }
  }

  async function alterarStatusMatricula(id: number, status: string) {
    if (statusAtualizandoRef.current) {
      return;
    }

    const statusAnterior =
      matriculas.find((matricula) => matricula.id === id)?.status;

    if (statusAnterior === status) {
      return;
    }

    statusAtualizandoRef.current = true;

    setStatusAtualizando({
      matriculaId: id,
      status,
    });

    setErro("");
    setSucesso("");

    setMatriculas((atuais) =>
      atuais.map((matricula) =>
        matricula.id === id
          ? { ...matricula, status }
          : matricula
      )
    );

    const restaurarStatusAnterior = () => {
      setMatriculas((atuais) =>
        atuais.map((matricula) =>
          matricula.id === id
            ? { ...matricula, status: statusAnterior }
            : matricula
        )
      );
    };

    try {
      const res = await fetch("/api/matricula", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id, status }),
      });

      const data = await res.json();

      if (!res.ok) {
        restaurarStatusAnterior();
        setErro(data?.error ?? t("messages.statusUpdateError"));
        return;
      }

      await carregarTudo();
      setSucesso(t("messages.statusUpdateSuccess"));
    } catch (error) {
      restaurarStatusAnterior();
      console.error("Erro ao atualizar status:", error);
      setErro(t("messages.statusUpdateError"));
    } finally {
      statusAtualizandoRef.current = false;
      setStatusAtualizando(null);
    }
  }

  function statusAcaoSelecionada(
    matriculaId: number,
    statusAlvo: string,
    statusAtual?: string
  ) {
    return (
      statusAtual === statusAlvo ||
      (statusAtualizando?.matriculaId === matriculaId &&
        statusAtualizando.status === statusAlvo)
    );
  }

  function statusAcaoCarregando(
    matriculaId: number,
    statusAlvo: string
  ) {
    return (
      statusAtualizando?.matriculaId === matriculaId &&
      statusAtualizando.status === statusAlvo
    );
  }

  function classeBotaoAcaoStatus(
    matriculaId: number,
    statusAlvo: string,
    statusAtual: string | undefined,
    classePadrao: string
  ) {
    if (
      statusAcaoSelecionada(
        matriculaId,
        statusAlvo,
        statusAtual
      )
    ) {
      return (
        "rounded-xl border border-blue-600 bg-blue-600 px-3 py-2 " +
        "text-sm font-semibold text-white shadow-sm transition " +
        "disabled:cursor-wait disabled:opacity-100 " +
        "dark:border-blue-400 dark:bg-blue-500 dark:text-white"
      );
    }

    return (
      classePadrao +
      " disabled:cursor-not-allowed disabled:opacity-60"
    );
  }
  function classeStatusMatricula(
    status?: string
  ) {
    switch (status) {
      case "ATIVA":
        return "bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-300";

      case "A_INICIAR":
        return "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300";

      case "AGUARDANDO":
        return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";

      case "TRANCADA":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-300";

      case "SUSPENSA":
        return "bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300";

      case "TRANSFERIDA":
        return "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/50 dark:text-cyan-300";

      case "INTERCAMBIO":
        return "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300";

      case "CONCLUIDA":
        return "bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300";

      case "CANCELADA":
      default:
        return "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300";
    }
  }

  function labelStatusMatricula(
    status?: string
  ) {
    switch (status) {
      case "AGUARDANDO":
        return t("status.AGUARDANDO");
      case "A_INICIAR":
        return t("status.A_INICIAR");
      case "ATIVA":
        return t("status.ATIVA");
      case "TRANCADA":
        return t("status.TRANCADA");
      case "SUSPENSA":
        return t("status.SUSPENSA");
      case "TRANSFERIDA":
        return t("status.TRANSFERIDA");
      case "INTERCAMBIO":
        return t("status.INTERCAMBIO");
      case "CANCELADA":
        return t("status.CANCELADA");
      case "CONCLUIDA":
        return t("status.CONCLUIDA");
      default:
        return status || t("status.ATIVA");
    }
  }

  function labelStatusItem(status?: string) {
    switch (status) {
      case "A_CURSAR":
        return uiMatriculas("A cursar");
      case "EM_CURSO":
        return uiMatriculas("Em curso");
      case "CONCLUIDO":
        return uiMatriculas("Concluído");
      case "TRANCADO":
        return uiMatriculas("Trancado");
      case "REPROVADO":
        return uiMatriculas("Reprovado");
      case "CANCELADO":
        return uiMatriculas("Cancelado");
      default:
        return "-";
    }
  }

  function agruparTurmasPorDisciplina(lista: TurmaOption[]) {
    const mapa = new Map<
      string,
      {
        disciplinaId: number | null;
        disciplinaNome: string;
        turmas: TurmaOption[];
      }
    >();

    for (const turma of lista) {
      const chave = String(
        turma.disciplinaId ?? `sem-disciplina-${turma.id}`
      );

      if (!mapa.has(chave)) {
        mapa.set(chave, {
          disciplinaId: turma.disciplinaId ?? null,
          disciplinaNome: turma.disciplinaNome ?? turma.nome,
          turmas: [],
        });
      }

      mapa.get(chave)!.turmas.push(turma);
    }

    return Array.from(mapa.values()).sort((a, b) =>
      a.disciplinaNome.localeCompare(b.disciplinaNome, "pt-BR")
    );
  }

  const disciplinasBaseAgrupadas = useMemo(() => {
    return agruparTurmasPorDisciplina(turmasBaseDoSemestre);
  }, [turmasBaseDoSemestre]);

  const disciplinasExtrasAgrupadas = useMemo(() => {
    return agruparTurmasPorDisciplina(turmasExtrasMesmoCurso);
  }, [turmasExtrasMesmoCurso]);

  const disciplinasBaseEdicaoAgrupadas = useMemo(() => {
    return agruparTurmasPorDisciplina(turmasBaseEdicao);
  }, [turmasBaseEdicao]);

  const disciplinasExtrasEdicaoAgrupadas = useMemo(() => {
    return agruparTurmasPorDisciplina(turmasExtrasEdicao);
  }, [turmasExtrasEdicao]);

  const disciplinasDoSemestreEdicao = useMemo(() => {
    if (!matriculaEditando?.cursoId || !semestreEditandoSelecionado) return [];

    const idsPermitidos = new Set(
      semestreEditandoSelecionado.disciplinas.map((d) => Number(d.disciplinaId))
    );

    const mapa = new Map<number, { id: number; nome: string; cargaHoraria?: number | null }>();

    turmas
      .filter((t) => Number(t.cursoId) === Number(matriculaEditando.cursoId))
      .forEach((t) => {
        (t.disciplinas || []).forEach((d) => {
          if (idsPermitidos.has(Number(d.id))) {
            mapa.set(Number(d.id), {
              id: Number(d.id),
              nome: d.nome,
              cargaHoraria: d.cargaHoraria ?? 0,
            });
          }
        });
      });

    return Array.from(mapa.values()).sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR")
    );
  }, [matriculaEditando, semestreEditandoSelecionado, turmas]);

  const disciplinasExtrasEdicaoDisponiveis = useMemo(() => {
  if (
    !matriculaEditando?.cursoId ||
    !semestreEditandoSelecionado
  ) {
    return [];
  }

  const idsGrade = new Set(
    semestreEditandoSelecionado.disciplinas.map(
      (d) => Number(d.disciplinaId)
    )
  );

  const mapa = new Map<
    number,
    {
      id: number;
      nome: string;
      cargaHoraria?: number | null;
    }
  >();

  turmas
    .filter(
      (t) =>
        Number(t.cursoId) ===
        Number(matriculaEditando.cursoId)
    )
    .forEach((t) => {
      (t.disciplinas || []).forEach((d) => {
        if (!idsGrade.has(Number(d.id))) {
          mapa.set(Number(d.id), {
            id: Number(d.id),
            nome: d.nome,
            cargaHoraria:
              d.cargaHoraria ?? 0,
          });
        }
      });
    });

  return Array.from(
    mapa.values()
  ).sort((a, b) =>
    a.nome.localeCompare(
      b.nome,
      "pt-BR"
    )
  );
}, [
  matriculaEditando,
  semestreEditandoSelecionado,
  turmas,
]);

  const disciplinasIdsSelecionadasEdicao =
    useMemo(() => {
      return Array.from(
        new Set([
          ...disciplinasEdicaoSelecionadas,
          ...disciplinasExtrasEdicaoSelecionadas,
        ])
      );
    }, [
      disciplinasEdicaoSelecionadas,
      disciplinasExtrasEdicaoSelecionadas,
    ]);

  useEffect(() => {
    if (!regrasIncluidasEdicao) return;
    setTipoContratacaoEdicao("PARCIAL");
    setDisciplinasContratadasEdicaoSelecionadas(disciplinasIdsSelecionadasEdicao);
  }, [regrasIncluidasEdicao, disciplinasIdsSelecionadasEdicao]);

  const cotacaoDisciplinasEdicao = useMemo(() => {
    if (!precoPorDisciplinasEdicao) return null;
    try { return calcularPrecoDisciplinas(precoPorDisciplinasEdicao.valorUnitario, precoPorDisciplinasEdicao.regras, disciplinasIdsSelecionadasEdicao); } catch { return null; }
  }, [precoPorDisciplinasEdicao, disciplinasIdsSelecionadasEdicao]);
  useEffect(() => {
    if (!precoPorDisciplinasEdicao) return;
    setTipoContratacaoEdicao("PARCIAL");
    setDisciplinasContratadasEdicaoSelecionadas(disciplinasIdsSelecionadasEdicao);
    const valor = cotacaoDisciplinasEdicao ? String(cotacaoDisciplinasEdicao.total) : "";
    setMatriculaEditando(prev => prev && prev.valorMensalidade !== valor ? { ...prev, valorMensalidade: valor } : prev);
  }, [precoPorDisciplinasEdicao, disciplinasIdsSelecionadasEdicao, cotacaoDisciplinasEdicao]);

  useEffect(() => {
    if (!matriculaEditando) {
      setTurmaPorDisciplinaEdicao({});
      return;
    }

    setTurmaPorDisciplinaEdicao(
      (anterior) => {
        const novo: Record<
          number,
          number
        > = {};

        const turmaPrincipalId =
          Number(
            matriculaEditando
              .turmaPrincipalId
          );

        for (
          const disciplinaId of
          disciplinasIdsSelecionadasEdicao
        ) {
          const ofertas =
            ofertasPorDisciplina.get(
              disciplinaId
            ) || [];

          const turmaAtual =
            anterior[disciplinaId];

          const pertenceGradePrincipal =
            disciplinasEdicaoSelecionadas.includes(
              disciplinaId
            );

          const ofertaDaTurmaPrincipal =
            ofertas.find(
              (oferta) =>
                oferta.turmaId ===
                turmaPrincipalId
            );

          /*
           * Na edi??o da matr?cula, quando a turma
           * principal muda, as disciplinas da grade
           * principal devem acompanhar a nova turma
           * sempre que ela oferecer a disciplina.
           *
           * Depend?ncias, adiantamentos e extras
           * continuam podendo usar outra oferta.
           */
          if (
            pertenceGradePrincipal &&
            ofertaDaTurmaPrincipal
          ) {
            novo[disciplinaId] =
              ofertaDaTurmaPrincipal.turmaId;

            continue;
          }

          const turmaAtualValida =
            ofertas.some(
              (oferta) =>
                oferta.turmaId ===
                turmaAtual
            );

          if (turmaAtualValida) {
            novo[disciplinaId] =
              turmaAtual;

            continue;
          }

          const ofertaPreferencial =
            ofertaDaTurmaPrincipal ||
            ofertas[0];

          if (ofertaPreferencial) {
            novo[disciplinaId] =
              ofertaPreferencial.turmaId;
          }
        }

        return novo;
      }
    );
  }, [
    disciplinasIdsSelecionadasEdicao,
    disciplinasEdicaoSelecionadas,
    ofertasPorDisciplina,
    matriculaEditando?.id,
    matriculaEditando
      ?.turmaPrincipalId,
  ]);

  function classificarTipoItemEdicao(
    disciplinaId: number
  ): TipoItemMatricula {
    if (
      disciplinasEditandoIds.includes(
        disciplinaId
      )
    ) {
      return "GRADE_PRINCIPAL";
    }

    const oferta =
      ofertasPorDisciplina.get(
        disciplinaId
      )?.[0];

    const mesmoCurso =
      Number(oferta?.cursoId) ===
      Number(
        matriculaEditando
          ?.cursoId
      );

    const semestreDisciplina =
      Number(
        oferta?.disciplinaSemestre ||
        0
      );

    const semestrePrincipal =
      Number(
        semestreEditandoSelecionado
          ?.numero ||
        0
      );

    if (
      mesmoCurso &&
      semestreDisciplina > 0 &&
      semestrePrincipal > 0
    ) {
      if (
        semestreDisciplina <
        semestrePrincipal
      ) {
        return "DEPENDENCIA";
      }

      if (
        semestreDisciplina >
        semestrePrincipal
      ) {
        return "ADIANTAMENTO";
      }
    }

    return mesmoCurso
      ? "EXTRA_MESMO_CURSO"
      : "EXTRA_OUTRO_CURSO";
  }

  function renderGrupoDisciplina(
    grupo: {
      disciplinaId: number | null;
      disciplinaNome: string;
      turmas: TurmaOption[];
    },
    turmaIdsSelecionadas: number[],
    onToggle: (turmaId: number) => void
  ) {
    return (
      <div
        key={`${grupo.disciplinaId ?? grupo.disciplinaNome}`}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
      >
        <div>
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {grupo.disciplinaNome}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {uiMatriculas("Selecione a turma desta disciplina contratada.")}
          </p>
        </div>

        <div className="space-y-2">
          {grupo.turmas.map((t) => (
            <label
              key={t.id}
              className="flex items-start gap-3 border rounded-xl p-3 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <input
                type="checkbox"
                checked={turmaIdsSelecionadas.includes(t.id)}
                onChange={() => onToggle(t.id)}
                className="mt-1"
              />

              <div>
                <p className="font-medium">
                  {uiMatriculas("Turma:")} {t.nome}
                </p>

                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t.professorNome
                    ? `Prof. ${t.professorNome}`
                    : uiMatriculas("Professor não informado")}
                  {t.semestre ? ` • ${uiMatriculas("Semestre")} ${t.semestre}` : ""}
                </p>
              </div>
            </label>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-matriculas-page space-y-6" onPointerDownCapture={prepararSomConflito} onKeyDownCapture={prepararSomConflito}>
      <AvisoConflitoHorarioMatricula aviso={aviso} onFechar={fechar} />

      {toast && (
        <PhanyxToast
          tipo={toast.tipo}
          mensagem={toast.mensagem}
          onClose={() => setToast(null)}
        />
      )}

      <div>
        <h1 className="text-2xl font-bold">{uiMatriculas("📌 Matrículas")}</h1>
        <p className="text-slate-600 dark:text-slate-300 mt-1">
          {ts("description")}
        </p>
      </div>
      {erro && (
        <PhanyxConfirmModal
          aberto={Boolean(erro)}
          titulo={uiMatriculas("Não foi possível concluir")}
          mensagem={erro}
          textoConfirmar={uiMatriculas("Entendi")}
          textoCancelar=""
          onConfirmar={() => setErro("")}
          onCancelar={() => setErro("")}
        />
      )}

      {sucesso && (
        <PhanyxConfirmModal
          aberto={true}
          titulo={uiMatriculas("Tudo certo")}
          mensagem={sucesso}
          textoConfirmar="OK"
          onConfirmar={() => setSucesso("")}
          onCancelar={() => setSucesso("")}
        />
      )}
      {alterarModalidadesId !== null && (
        <AlterarModalidadesMatriculaModal
          matriculaId={alterarModalidadesId}
          onCancelar={() => setAlterarModalidadesId(null)}
          onSalvar={() => {
            setAlterarModalidadesId(null);
            setSucesso(uiMatriculas("Modalidades atualizadas e novo contrato pronto para assinatura."));
            void carregarTudo();
          }}
        />
      )}
      {historicoEdicoesId !== null && (
        <HistoricoEdicoesMatriculaModal
          matriculaId={historicoEdicoesId}
          onFechar={() => setHistoricoEdicoesId(null)}
        />
      )}
      {revisaoValores && (
        <RevisaoValoresMatriculaModal
          matricula={revisaoValores}
          onCancelar={() => setRevisaoValores(null)}
          onSalvar={() => {
            setRevisaoValores(null);
            setSucesso(uiMatriculas("Valores revisados e novo contrato pronto para assinatura."));
            void carregarTudo();
          }}
        />
      )}
      {inicioContratacao && (
        <PhanyxConfirmModal
          aberto
          titulo={uiMatriculas("Editar matrícula do combo")}
          mensagem={uiMatriculas("Você pode preencher a data de início em branco ou corrigir uma data antes do início do atendimento, enquanto o contrato estiver sem assinatura. Cursos, turmas e cobranças fazem parte da contratação.")}
          textoConfirmar={uiMatriculas("Salvar data")}
          carregando={salvandoInicioContratacao}
          onConfirmar={() => void salvarInicioContratacao()}
          onCancelar={() => setInicioContratacao(null)}
        >
          <label htmlFor="inicio-contratacao-modalidades" className="block text-sm font-medium">
            {uiMatriculas("Data de início do curso")}
          </label>
          <input
            id="inicio-contratacao-modalidades"
            type="date"
            required
            value={inicioContratacao.data}
            disabled={salvandoInicioContratacao}
            onChange={e => setInicioContratacao({ ...inicioContratacao, data: e.target.value })}
            className={`w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${contraste.dataCalendario}`}
          />
          {erroInicioContratacao && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{erroInicioContratacao}</p>}
        </PhanyxConfirmModal>
      )}
      <div className="matriculas-form-light-fix bg-white border rounded-2xl p-5 shadow-sm">
        <h2 className="text-lg font-semibold">{uiMatriculas("Nova matrícula")}</h2>
        <Link href="/admin/matriculas/cursos-livres" className="mr-3 mt-3 inline-block rounded-lg bg-emerald-700 px-4 py-2 font-semibold !text-white">{tl("title")}</Link>
        <Link href="/admin/matriculas/modalidades" className="mt-3 inline-block rounded-lg bg-blue-700 px-4 py-2 font-semibold !text-white">{tc("enroll")}</Link>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          {ts("formHelp")}
        </p>

        {conversaoDeLeadAtiva && (
          <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100">
            <strong className="block text-base">
              {uiMatriculas("Matrícula iniciada pelo CRM")}
            </strong>

            <p className="mt-1 leading-6">
              {uiMatriculas("Esta matrícula está sendo criada a partir do lead")}{" "}
              <strong>
                #{parametrosConversao.leadId}
              </strong>
              .
            </p>

            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs">
              <span>
                {uiMatriculas("Aluno:")}{" "}
                <strong>
                  {alunoDaConversao?.nome ||
                    uiMatriculas("Carregando aluno...")}
                </strong>
              </span>

              {parametrosConversao
                .vendedorResponsavelId ? (
                <span>
                  {uiMatriculas("Responsável comercial:")}{" "}
                  <strong>
                    {vendedorDaConversao?.nome ||
                      uiMatriculas("Validando responsável...")}
                  </strong>
                </span>
              ) : (
                <span>
                  {uiMatriculas("Sem responsável comercial informado no lead.")}
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-5">
              {ts("conversionHelp")}
            </p>
          </div>
        )}

        <div>
          <label className="text-sm font-medium text-gray-700">
            {uiMatriculas("Status inicial da matrícula")}
          </label>
          <select
            value={statusInicialMatricula}
            onChange={(e) => setStatusInicialMatricula(e.target.value)}
            className="mt-1 w-full border rounded-xl px-3 py-2 bg-white"
          >
            <option value="ATIVA">{uiMatriculas("Ativa")}</option>
            <option value="A_INICIAR">{uiMatriculas("A iniciar")}</option>
          </select>
        </div>

        {podeSelecionarVendedor && (
          <div className="matriculas-vendedor-card mt-4 rounded-2xl border p-4">
            <label className="matriculas-vendedor-titulo block text-sm font-bold">
              {uiMatriculas("Vendedor responsável")}

              <span className="matriculas-vendedor-opcional ml-2 font-normal">
                {uiMatriculas("Opcional")}
              </span>
            </label>

            <select
              value={vendedorResponsavelId}
              onChange={(evento) =>
                setVendedorResponsavelId(
                  evento.target.value
                )
              }
              disabled={
                conversaoDeLeadAtiva &&
                parametrosConversao.vendedorResponsavelId !== null
              }
              className="matriculas-vendedor-select mt-2 w-full rounded-xl border px-3 py-2 outline-none transition focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <option value="">
                {uiMatriculas("Nenhum vendedor selecionado")}
              </option>

              {vendedores.map((vendedor) => (
                <option
                  key={vendedor.id}
                  value={String(vendedor.id)}
                >
                  {vendedor.nome}
                  {vendedor.cargo
                    ? ` — ${vendedor.cargo}`
                    : ""}
                  {vendedor.departamento?.nome
                    ? ` — ${vendedor.departamento.nome}`
                    : ""}
                  {vendedor.planoComissao?.planoNome
                    ? ` — ${uiMatriculas("Plano:")} ${vendedor.planoComissao.planoNome}`
                    : ""}
                </option>
              ))}
            </select>

            {conversaoDeLeadAtiva &&
              parametrosConversao.vendedorResponsavelId ? (
              <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {uiMatriculas("Responsável comercial preservado automaticamente a partir do lead.")}
              </p>
            ) : null}

            {vendedores.length === 0 ? (
              <p className="matriculas-vendedor-alerta mt-2 text-xs">
                {uiMatriculas("Nenhum vendedor possui plano de comissão ativo e configurado.")}
              </p>
            ) : (
              <p className="matriculas-vendedor-ajuda mt-2 text-xs">
                {uiMatriculas("Quando selecionado, esta matrícula será atribuída ao vendedor e poderá participar do cálculo de comissão conforme o plano vigente.")}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
              {uiMatriculas("Aluno")}
            </label>

            <select
              value={alunoId}
              onChange={(e) =>
                setAlunoId(e.target.value)
              }
              disabled={
                conversaoDeLeadAtiva &&
                parametrosConversao.alunoId !== null
              }
              className="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-slate-900 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-400"
            >
              <option value="">
                {uiMatriculas("Selecione...")}
              </option>

              {alunos.map((aluno) => (
                <option
                  key={aluno.id}
                  value={String(aluno.id)}
                >
                  {aluno.nome}
                </option>
              ))}
            </select>

            {conversaoDeLeadAtiva &&
              parametrosConversao.alunoId ? (
              <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {uiMatriculas("Aluno definido automaticamente pela conversão do lead.")}
              </p>
            ) : null}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">{uiMatriculas("Curso")}</label>
            <select
              value={cursoId}
              onChange={(e) => {
                const id = e.target.value;
                const curso = cursos.find(c => c.id === Number(id));
                if (curso?.organizacaoCurricular === "LIVRE") {
                  const query = new URLSearchParams({ cursoId: id });
                  if (alunoId) query.set("alunoId", alunoId);
                  router.push(`/admin/matriculas/cursos-livres?${query}`);
                  return;
                }
                const padrao = financeiroPadraoCurso(curso);
                setPlanoPagamentoId("");
                setValorTaxaMatricula(padrao.valorMatricula);
                setValorMensalidade(padrao.valorMensalidade);
                setQuantidadeParcelas(padrao.quantidadeMensalidades);
                setValorPagoMatricula(""); setFormaPagamentoMatricula("");
                setCursoId(id);
              }}
              className="mt-1 w-full border rounded-xl px-3 py-2 bg-white"
            >
              <option value="">{uiMatriculas("Selecione...")}</option>
              {cursos.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
        <SeletorPlanoPagamentoMatricula
          configuracao={cursoSelecionadoObj?.planosPagamento}
          opcoesPrecoIntegral={opcoesPrecoIntegral}
          aceitaPrecoIntegral={tipoContratacao === "CURSO_COMPLETO"}
          selecionadoId={planoPagamentoId}
          onChange={escolherPlanoPagamento}
          indisponivel={Boolean(cursoSemGrade || precoPorDisciplinas || regrasIncluidas || cursosAdicionaisEscolhidos.length > 0)}
        />
        <div className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          {!cursoSemGrade && <div>
            <label className="text-sm font-medium text-gray-700">
              {ts(cursoAnualSelecionado ? "yearLabel" : "semesterLabel")}
            </label>
            {cursoAnualSelecionado && semestresCurso.length <= 1 ? <p className="mt-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">{ts("annualNoSemester")}</p> : <div
              ref={semestresDropdownRef}
              className="relative mt-1"
            >
              <button
                type="button"
                onClick={() => setSemestresAberto((prev) => !prev)}
                disabled={!cursoId}
                className="w-full border rounded-xl px-3 py-2 bg-white text-left flex items-center justify-between"
              >
                <span className="truncate">
                  {cursoSemestreIds.length === 0
                    ? ts(cursoAnualSelecionado ? "chooseYears" : "chooseSemesters")
                    : ts(cursoAnualSelecionado ? "yearsSelected" : "semestersSelected", { count: cursoSemestreIds.length })}
                </span>

                <span>{semestresAberto ? "▴" : "▾"}</span>
              </button>

              {semestresAberto && (
                <div className="absolute z-20 mt-1 w-full border rounded-xl bg-white p-3 shadow-lg">
                  {semestresCurso.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {ts(cursoId ? "noStructure" : "chooseCourse")}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {semestresCurso.map((s) => (
                        <label key={s.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={cursoSemestreIds.includes(s.id)}
                            onChange={() => {
                              setCursoSemestreIds((prev) =>
                                cursoAnualSelecionado ? [s.id] : prev.includes(s.id)
                                  ? prev.filter((id) => id !== s.id)
                                  : [...prev, s.id]
                              );
                            }}
                          />
                          <span>
                            {ts(cursoAnualSelecionado ? "yearNumber" : "semesterNumber", { number: s.numero })}{s.titulo ? ` — ${s.titulo}` : ""}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>}
          </div>}

          <div>
            <label className="text-sm font-medium text-gray-700">
              {uiMatriculas("Turma do aluno")}
            </label>

              <div>
                <label htmlFor="inicio-curso-novo" className="text-sm font-medium text-gray-700 dark:text-slate-200">{t("courseStart.label")}</label>
                <input id="inicio-curso-novo" type="date" value={dataInicioCurso}
                  onChange={(e) => setDataInicioCurso(e.target.value)}
                  aria-describedby="inicio-curso-novo-ajuda" className={`mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${contraste.dataCalendario}`} />
                <p id="inicio-curso-novo-ajuda" className="mt-1 text-xs text-slate-600 dark:text-slate-300">{t("courseStart.help")}</p>
              </div>

            <div>
              <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                Modalidade
              </label>

              <select
                value={modalidade}
                onChange={(e) => setModalidade(e.target.value)}
                className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">{uiMatriculas("Selecione a modalidade")}</option>
                <option value="PRESENCIAL">{uiMatriculas("Presencial")}</option>
                <option value="EAD">{uiMatriculas("EAD")}</option>
                <option value="HIBRIDO">{uiMatriculas("Híbrido")}</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-gray-700">
                {uiMatriculas("Período / horário letivo")}
              </label>

              <select
                value={periodoLetivo}
                onChange={(e) => setPeriodoLetivo(e.target.value)}
                className="mt-1 w-full border rounded-xl px-3 py-2 bg-white"
              >
                <option value="">{uiMatriculas("Selecione o período")}</option>
                <option value="MATUTINO">{uiMatriculas("Matutino")}</option>
                <option value="VESPERTINO">{uiMatriculas("Vespertino")}</option>
                <option value="NOTURNO">{uiMatriculas("Noturno")}</option>
                <option value="INTEGRAL">{uiMatriculas("Integral")}</option>
                <option value="MATUTINO_VESPERTINO">{uiMatriculas("Matutino/Vespertino")}</option>
                <option value="MATUTINO_NOTURNO">{uiMatriculas("Matutino/Noturno")}</option>
                <option value="VESPERTINO_NOTURNO">{uiMatriculas("Vespertino/Noturno")}</option>
                <option value="EAD_LIVRE">{uiMatriculas("EAD Livre")}</option>
                <option value="EAD_MATUTINO">{uiMatriculas("EAD Matutino")}</option>
                <option value="EAD_VESPERTINO">{uiMatriculas("EAD Vespertino")}</option>
                <option value="EAD_NOTURNO">{uiMatriculas("EAD Noturno")}</option>
                <option value="EAD_INTEGRAL">{uiMatriculas("EAD Integral")}</option>
              </select>
            </div>

            <select
              value={turmasSelecionadas[0] ? String(turmasSelecionadas[0]) : ""}
              onChange={(e) => {
                const turmaId =
                  Number(e.target.value);

                const turmaValida =
                  Number.isFinite(turmaId) &&
                  turmaId > 0;

                setTurmasSelecionadas(
                  turmaValida ? [turmaId] : []
                );

                if (!turmaValida) return;

                setTurmaPorDisciplina(
                  (anterior) => {
                    const novo = {
                      ...anterior,
                    };

                    for (
                      const disciplinaId of
                      disciplinasSelecionadas
                    ) {
                      const turmaPossuiDisciplina =
                        ofertasPorDisciplina
                          .get(disciplinaId)
                          ?.some(
                            (oferta) =>
                              oferta.turmaId ===
                              turmaId
                          );

                      if (
                        turmaPossuiDisciplina
                      ) {
                        novo[disciplinaId] =
                          turmaId;
                      }
                    }

                    return novo;
                  }
                );
              }}
              className="mt-1 w-full border rounded-xl px-3 py-2 bg-white"
              disabled={!cursoId}
            >
              <option value="">{uiMatriculas("Selecione a turma...")}</option>

              {turmasBaseDoSemestre.map((t) => (
                <option key={t.id} value={String(t.id)}>
                  {t.nome}
                  {!cursoSemGrade && t.semestre ? ` — ${t.semestre}` : ""}
                  {cursoSemGrade && t.turno ? ` — ${t.turno}` : ""}
                  {t.professorNome ? ` — Prof. ${t.professorNome}` : ""}
                </option>
              ))}

            </select>
          </div>

          {(cursoSelecionadoObj?.permiteCursosAdicionais || cursoSemGrade) && <div className="md:col-span-4">
            <SeletorAdicionaisMatricula
              cursoPrincipalId={Number(cursoId)}
              principalSemGrade={cursoSemGrade}
              permiteAdicionais={Boolean(cursoSelecionadoObj?.permiteCursosAdicionais)}
              alunoId={alunoId}
              turmaPrincipalId={turmasSelecionadas[0] ?? null}
              dataInicioCurso={dataInicioCurso}
              escolhidos={cursosAdicionaisEscolhidos}
              onChange={setCursosAdicionaisEscolhidos}
              onPreviaChange={setPreviaCombo}
            />
            {cursosAdicionaisEscolhidos.length > 0 && <label className="mt-3 block text-sm font-medium text-slate-800 dark:text-slate-200">
              {uiMatriculas("Motivo de ajuste manual (preencha somente se alterar taxa, mensalidade ou número de parcelas calculados)")}
              <input value={motivoAjusteCombo} onChange={e => setMotivoAjusteCombo(e.target.value)}
                maxLength={1000} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-slate-900 dark:bg-slate-950 dark:text-white"
                placeholder={uiMatriculas("Ex.: promoção institucional autorizada")} />
            </label>}
          </div>}
          <div>
            <label htmlFor="taxa-matricula-nova" className="text-sm font-medium text-gray-700 dark:text-slate-200">{ts("feeLabel")}</label>
            <input id="taxa-matricula-nova" type="number" min="0" step="0.01" readOnly={Boolean(planoPagamentoId)} value={valorTaxaMatricula} onChange={e => setValorTaxaMatricula(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2 bg-white text-slate-900 dark:bg-slate-900 dark:text-white" />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{ts("financialDefaultsHelp")}</p>
          </div>
          <div>
            <label htmlFor="mensalidade-nova" className="text-sm font-medium text-gray-700">
              {uiMatriculas("Valor da mensalidade")}
            </label>
            <input
              type="number"
              id="mensalidade-nova" min="0" step="0.01" readOnly={precoPorDisciplinas || Boolean(planoPagamentoId)}
              value={valorMensalidade}
              onChange={(e) => setValorMensalidade(e.target.value)}
              className="mt-1 w-full border rounded-xl px-3 py-2"
              placeholder={precoPorDisciplinas ? ta("chooseSubjects") : "0,00"}
              aria-describedby={precoPorDisciplinas ? "ajuda-preco-disciplinas" : undefined}
            />
            {precoPorDisciplinas && <p id="ajuda-preco-disciplinas" className="mt-2 text-sm text-slate-700 dark:text-slate-200">{ta("subjectHelp", { value: new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(Number(cursoSelecionadoObj?.valorMensalidade || 0)) })}</p>}
            {!planoPagamentoId && <ResumoDescontoMensalidade valorMensalidade={cursoSelecionadoObj?.valorMensalidade} percentual={cursoSelecionadoObj?.descontoMensalidadePercentual} />}
            {!precoIntegralSelecionado && !(planoPagamentoId && (normalizarPlanosPagamento(cursoSelecionadoObj?.planosPagamento)?.planos.find(p => p.id === planoPagamentoId)?.precoIncluiPontualidade)) && <ResumoDescontoPontualidade mensalidade={Number(valorMensalidade || 0)} bolsa={Number(bolsaPercentual || 0)} />}
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
              {t("bolsaEstudos")}
            </label>

            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={bolsaPercentual}
              disabled={Boolean(planoPagamentoId)}
              onChange={(e) =>
                setBolsaPercentual(
                  e.target.value
                )
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              placeholder="0"
            />

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t("bolsaAjuda")}
            </p>
          </div>

          {valorMensalidade.trim() !== "" && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
              <p className="text-xs font-medium">
                {Number(
                  bolsaPercentual || 0
                ) >= 100
                  ? t("bolsaIntegral")
                  : t("valorAposBolsa")}
              </p>

              <p className="mt-1 text-lg font-semibold">
                {formatarValorFinanceiro(
                  calcularValorAposBolsa(
                    valorMensalidade,
                    bolsaPercentual
                  ),
                  locale
                )}
              </p>
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 md:col-span-2">
            {t("financeiroOpcionalAjuda")}
          </p>

          <div>
            <label className="text-sm font-medium text-gray-700">
              {uiMatriculas("Quantidade de mensalidades")}
            </label>
            <input
              type="number"
              id="quantidade-mensalidades-nova" min="1" step="1" readOnly={Boolean(planoPagamentoId)}
              value={quantidadeParcelas}
              onChange={(e) => setQuantidadeParcelas(e.target.value)}
              className="mt-1 w-full border rounded-xl px-3 py-2"
              placeholder="Ex: 12"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">
              Primeiro vencimento
            </label>
            <input
              type="date"
              id="primeiro-vencimento-novo" value={dataPrimeiroVencimento}
              onChange={(e) => setDataPrimeiroVencimento(e.target.value)}
              className={`mt-1 w-full border rounded-xl px-3 py-2 ${contraste.dataCalendario}`}
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">
              {uiMatriculas("Valor pago no ato da matrícula")}
            </label>

            <input
              type="number"
              step="0.01"
              min="0"
              id="recebido-matricula-nova"
              value={valorPagoMatricula}
              onChange={(e) => {
                const valor =
                  e.target.value;

                setValorPagoMatricula(
                  valor
                );

                if (
                  !valor ||
                  Number(valor) <= 0
                ) {
                  setFormaPagamentoMatricula(
                    ""
                  );
                }
              }}
              className="mt-1 w-full border rounded-xl px-3 py-2 bg-white"
              placeholder="0,00"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700">
              {uiMatriculas("Forma de pagamento no ato")}
            </label>

            <select
              value={formaPagamentoMatricula}
              onChange={(e) =>
                setFormaPagamentoMatricula(
                  e.target.value
                )
              }
              disabled={
                Number(
                  valorPagoMatricula || 0
                ) <= 0
              }
              className="mt-1 w-full border rounded-xl px-3 py-2 bg-white disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {Number(
                  valorPagoMatricula || 0
                ) > 0
                  ? uiMatriculas("Selecione...")
                  : uiMatriculas("Informe um valor primeiro")}
              </option>

              <option value="DINHEIRO">
                {uiMatriculas("Dinheiro")}
              </option>

              <option value="PIX">
                {uiMatriculas("PIX")}
              </option>

              <option value="CARTAO">
                {uiMatriculas("Cartão")}
              </option>

              <option value="BOLETO">
                {uiMatriculas("Boleto")}
              </option>

              <option value="TRANSFERENCIA">
                {uiMatriculas("Transferência")}
              </option>

              <option value="OUTRO">
                {uiMatriculas("Outro")}
              </option>
            </select>

            {Number(
              valorPagoMatricula || 0
            ) > 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  {ts("financialDefaultsHelp")}
                </p>
              )}
          </div>
        </div>



        <div hidden={precoPorDisciplinas || Boolean(regrasIncluidas)} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100">
              {uiMatriculas("Escopo da contratação")}
            </h3>

            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {uiMatriculas("Defina o que fará parte do contrato. Isso é independente das disciplinas que o aluno cursará neste período.")}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
              <input
                type="radio"
                name="tipoContratacao"
                checked={
                  tipoContratacao ===
                  "CURSO_COMPLETO"
                }
                onChange={() =>
                  setTipoContratacao(
                    "CURSO_COMPLETO"
                  )
                }
                className="mt-1"
              />

              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {uiMatriculas("Curso completo")}
                </p>

                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {uiMatriculas("Todos os módulos e disciplinas da grade farão parte do contrato.")}
                </p>

                <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {modulosContrataveis.length} {uiMatriculas("módulos •")}{" "}
                  {todasDisciplinasContrataveisIds.length} {uiMatriculas("disciplinas")}
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
              <input
                type="radio"
                name="tipoContratacao"
                checked={
                  tipoContratacao ===
                  "PARCIAL"
                }
                onChange={() => {
                  if (precoIntegralSelecionado) escolherPlanoPagamento("");
                  setTipoContratacao("PARCIAL");
                }}
                className="mt-1"
              />

              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  {uiMatriculas("Contratação parcial")}
                </p>

                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {uiMatriculas("Selecione módulos completos ou disciplinas específicas que farão parte do contrato.")}
                </p>
              </div>
            </label>
          </div>
        </div>
        {!precoPorDisciplinas && !regrasIncluidas && tipoContratacao === "PARCIAL" && (
          <div className="mt-4 space-y-3">
            {modulosContrataveis.map((modulo) => {
              const idsModulo =
                modulo.disciplinas.map(
                  (disciplina) =>
                    disciplina.id
                );

              const quantidadeSelecionada =
                idsModulo.filter((id) =>
                  disciplinasContratadasSelecionadas.includes(
                    id
                  )
                ).length;

              const moduloCompleto =
                idsModulo.length > 0 &&
                quantidadeSelecionada ===
                  idsModulo.length;

              return (
                <div
                  key={modulo.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950"
                >
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={moduloCompleto}
                      onChange={() =>
                        alternarModuloContratado(
                          modulo.id
                        )
                      }
                      className="mt-1"
                    />

                    <div className="flex-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {modulo.numero}{uiMatriculas("º módulo")}
                        {modulo.titulo
                          ? ` — ${modulo.titulo}`
                          : ""}
                      </p>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {quantidadeSelecionada} de{" "}
                        {idsModulo.length} {uiMatriculas("disciplinas selecionadas")}
                      </p>
                    </div>
                  </label>

                  <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {modulo.disciplinas.map(
                      (disciplina) => (
                        <label
                          key={disciplina.id}
                          className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <input
                            type="checkbox"
                            checked={disciplinasContratadasSelecionadas.includes(
                              disciplina.id
                            )}
                            onChange={() =>
                              alternarDisciplinaContratada(
                                disciplina.id
                              )
                            }
                            className="mt-1"
                          />

                          <span className="text-sm text-slate-700 dark:text-slate-200">
                            {disciplina.nome}
                            {disciplina.cargaHoraria >
                            0
                              ? ` — ${disciplina.cargaHoraria}h`
                              : ""}
                          </span>
                        </label>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {!cursoSemGrade && semestreSelecionado ? (
          <div className={`${contraste.resumoEtapa} mt-5 rounded-2xl border p-4`}>
            <p className={`${contraste.etapaTitulo} font-semibold`}>
              {ts(cursoAnualSelecionado ? "selectedYear" : "selectedSemester", { number: semestreSelecionado.numero })}
              {semestreSelecionado.titulo
                ? ` — ${semestreSelecionado.titulo}`
                : ""}
            </p>
            {semestreSelecionado.descricao ? (
              <p className={`${contraste.etapaDescricao} text-sm mt-1`}>
                {semestreSelecionado.descricao}
              </p>
            ) : null}
          </div>
        ) : null}

        {!cursoSemGrade && semestreSelecionado && !precoPorDisciplinas && !regrasIncluidas && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <input
              type="checkbox"
              checked={
                todasDisciplinasDoSemestreMarcadas
              }
              onChange={
                alternarTodasDisciplinasDoSemestre
              }
              className="mt-1"
            />

            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {ts(cursoAnualSelecionado ? "allYearSubjects" : "allSemesterSubjects")}
              </p>

              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {uiMatriculas("Marca automaticamente as disciplinas da grade. Você pode desmarcar disciplinas específicas para este aluno.")}
              </p>
            </div>
          </label>
        )}

        <div hidden={Boolean(regrasIncluidas) || cursoSemGrade} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="matriculas-multiselect-neutro">
            <MultiSelectDisciplinas
              titulo={uiMatriculas("Disciplinas a cursar neste período")}
              disciplinas={disciplinasDoSemestre}
              selecionadas={disciplinasSelecionadas}
              setSelecionadas={setDisciplinasSelecionadas}
            />
          </div>

          <div hidden={precoPorDisciplinas} className="matriculas-multiselect-neutro">
            <MultiSelectDisciplinas
              titulo={uiMatriculas("Dependências, adiantamentos e outras disciplinas")}
              disciplinas={disciplinasExtras}
              selecionadas={disciplinasExtrasSelecionadas}
              setSelecionadas={setDisciplinasExtrasSelecionadas}
            />
          </div>
        </div>

        {regrasIncluidas && <SelecaoDisciplinasIncluidas regras={regrasIncluidas} disciplinas={modulosContrataveis.flatMap(m => m.disciplinas)} selecionadas={disciplinasIdsSelecionadasParaEnvio} onChange={ids => { setDisciplinasSelecionadas(ids); setDisciplinasExtrasSelecionadas([]); }} />}
        {precoPorDisciplinas && <ResumoPrecoDisciplinas valorUnitario={cursoSelecionadoObj?.valorMensalidade} regras={cursoSelecionadoObj?.regrasPrecoDisciplinas} ids={disciplinasIdsSelecionadasParaEnvio} />}
        {disciplinasIdsSelecionadasParaEnvio.length >
          0 && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  {uiMatriculas("Oferta de cada disciplina")}
                </h3>

                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {uiMatriculas("Escolha a turma em que o aluno cursará cada disciplina. Uma disciplina pode ser feita em uma turma diferente da turma principal.")}
                </p>
              </div>

              <div className="mt-4 space-y-3">
                {disciplinasIdsSelecionadasParaEnvio.map(
                  (disciplinaId) => {
                    const ofertas =
                      ofertasPorDisciplina.get(
                        disciplinaId
                      ) || [];

                    const tipoItem =
                      classificarTipoItem(
                        disciplinaId
                      );

                    return (
                      <div
                        key={disciplinaId}
                        className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 md:grid-cols-[1fr_280px] dark:border-slate-700"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {obterNomeDisciplina(
                              disciplinaId
                            )}
                          </p>

                          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                            {labelTipoItem(
                              tipoItem
                            )}
                          </p>
                        </div>

                        <select
                          value={
                            turmaPorDisciplina[
                            disciplinaId
                            ] || ""
                          }
                          onChange={(e) =>
                            setTurmaPorDisciplina(
                              (anterior) => ({
                                ...anterior,

                                [disciplinaId]:
                                  Number(
                                    e.target.value
                                  ),
                              })
                            )
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        >
                          <option value="">
                            {uiMatriculas("Selecione a turma da disciplina")}
                          </option>

                          {ofertas.map(
                            (oferta) => (
                              <option
                                key={`${disciplinaId}-${oferta.turmaId}`}
                                value={
                                  oferta.turmaId
                                }
                              >
                                {oferta.turmaNome}
                                {oferta.turmaSemestre
                                  ? ` — ${formatarSemestreMatriculas(locale, oferta.turmaSemestre)}`
                                  : ""}
                                {oferta.professorNome
                                  ? ` — ${uiMatriculas("Prof")} ${oferta.professorNome}`
                                  : ""}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          )}

        {limiteCargaHoraria > 0 && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
            <div className="font-semibold">
              {uiMatriculas("Carga horária selecionada:")} {cargaHorariaTotalSelecionada}h / {limiteCargaHoraria}h
            </div>

            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-blue-100">
              <div
                className={`h-full rounded-full ${cargaHorariaExcedida ? "bg-red-500" : "bg-blue-600"
                  }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((cargaHorariaTotalSelecionada / limiteCargaHoraria) * 100)
                  )}%`,
                }}
              />
            </div>

            {!cargaHorariaExcedida && (
              <p className="mt-2 text-blue-700">
                {uiMatriculas("Ainda disponível:")} {limiteCargaHoraria - cargaHorariaTotalSelecionada}h
              </p>
            )}
          </div>
        )}

        <div className="mt-4">
          {cargaHorariaAbaixoMinimo && (
            <div className="mb-4 rounded-xl bg-yellow-100 border border-yellow-300 p-4 text-yellow-700 font-medium">
              {uiMatriculas("⚠️ A carga horária está abaixo do mínimo exigido.")}
            </div>
          )}

          {cargaHorariaExcedida && (
            <div className="mb-4 rounded-xl bg-red-100 border border-red-300 p-4 text-red-700 font-medium">
              {uiMatriculas("⚠️ Carga horária excedida para este semestre.")}
              <br />
              {uiMatriculas("Limite:")} {limiteCargaHoraria}h | {uiMatriculas("Selecionado:")} {cargaHorariaTotalSelecionada}h
            </div>
          )}
          <button
            onClick={() => { void criarMatricula(); }}
            disabled={!podeCriar || creating || ((cursosAdicionaisEscolhidos.length > 0 || cursoSemGrade) && !previaCombo)}
            className={[
              "px-4 py-2 rounded-xl font-semibold transition",
              !podeCriar || creating || ((cursosAdicionaisEscolhidos.length > 0 || cursoSemGrade) && !previaCombo)
                ? "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400 cursor-not-allowed"
                : "bg-blue-600 text-white hover:bg-blue-700"
            ].join(" ")}
          >
            {creating ? uiMatriculas("Criando...") : uiMatriculas("Matricular aluno")}
          </button>
        </div>
      </div>

      <div className="matriculas-light-fix bg-white border rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b flex flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-center">

            {/* ESQUERDA */}
            <h2 className="text-lg font-semibold">{uiMatriculas("Matrículas cadastradas")}</h2>

            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() =>
                  carregarModoMatriculas(false)
                }
                className={[
                  "rounded-lg px-3 py-2 text-sm font-semibold transition",
                  !modoQuarentena
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800",
                ].join(" ")}
              >
                {t("tabs.matriculas")}
              </button>

              <button
                type="button"
                onClick={() =>
                  carregarModoMatriculas(true)
                }
                className={[
                  "rounded-lg px-3 py-2 text-sm font-semibold transition",
                  modoQuarentena
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-800",
                ].join(" ")}
              >
                {t("tabs.quarentena")}
              </button>
            </div>

            {/* MEIO (busca + filtro) */}
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              <input
                type="text"
                placeholder={uiMatriculas("Buscar por aluno, vendedor, curso, turma, disciplina, professor, status ou ID")}
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setPaginaMatriculas(1);
                }}
                className="min-w-[240px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
              />

              <select
                value={filtroPeriodoMatricula}
                onChange={(e) =>
                  {
                    setFiltroPeriodoMatricula(
                      e.target.value as "HOJE" | "ONTEM" | "7_DIAS" | "MES" | "TODAS"
                    );
                    setPaginaMatriculas(1);
                  }
                }
                className="w-[145px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="HOJE">{uiMatriculas("Hoje")}</option>
                <option value="ONTEM">{uiMatriculas("Ontem")}</option>
                <option value="7_DIAS">{uiMatriculas("7 dias")}</option>
                <option value="MES">{uiMatriculas("Mês")}</option>
                <option value="TODAS">{uiMatriculas("Todas")}</option>
              </select>

              <select
                value={filtroStatusMatricula}
                onChange={(e) =>
                  {
                    setFiltroStatusMatricula(e.target.value);
                    setPaginaMatriculas(1);
                  }
                }
                aria-label={t("filterStatus")}
                className="w-[175px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="TODOS">
                  {t("status.TODOS")}
                </option>
                <option value="AGUARDANDO">
                  {t("status.AGUARDANDO")}
                </option>
                <option value="A_INICIAR">
                  {t("status.A_INICIAR")}
                </option>
                <option value="ATIVA">
                  {t("status.ATIVA")}
                </option>
                <option value="TRANCADA">
                  {t("status.TRANCADA")}
                </option>
                <option value="SUSPENSA">
                  {t("status.SUSPENSA")}
                </option>
                <option value="TRANSFERIDA">
                  {t("status.TRANSFERIDA")}
                </option>
                <option value="INTERCAMBIO">
                  {t("status.INTERCAMBIO")}
                </option>
                <option value="CANCELADA">
                  {t("status.CANCELADA")}
                </option>
                <option value="CONCLUIDA">
                  {t("status.CONCLUIDA")}
                </option>
              </select>
            </div>

            {/* DIREITA */}
            <button
              onClick={carregarTudo}
              className="px-3 py-2 rounded-xl text-sm border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              {uiMatriculas("Recarregar")}
            </button>

          </div>

          <button
            onClick={carregarTudo}
            className="px-3 py-2 rounded-xl text-sm border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {uiMatriculas("Recarregar")}
          </button>
        </div>

        {loading ? (
          <div className="p-6 text-slate-600 dark:text-slate-300">{uiMatriculas("Carregando...")}</div>
        ) : matriculasFiltradas.length === 0 ? (
          <div className="p-6 text-slate-600 dark:text-slate-300">{uiMatriculas("Nenhuma matrícula encontrada.")}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr className="text-left">
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Aluno")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Curso")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Semestre")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Status")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Vendedor")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Disciplinas")}</th>
                  <th className="px-4 py-3 font-semibold text-gray-700">{uiMatriculas("Ações")}</th>
                </tr>
              </thead>

              <tbody>
                {matriculasFiltradas.map((m) => {
                  const alunoNome = m.aluno?.nome ?? "Aluno";
                  const cursoNome = nomeContratacaoModalidades(m.contratacaoModalidades) || m.curso?.nome || "Curso";
                  const snapshotOptativas = m.contratacaoModalidades as { optativas?: { id: number; nome: string; horaInicio: string; horaFim: string }[] } | null;
                  const optativas = Array.isArray(snapshotOptativas?.optativas) ? snapshotOptativas.optativas : [];
                  const itens = Array.isArray(m.itens) ? m.itens : [];
                  const expandida = matriculaExpandidaId === m.id;

                  return (
                    <React.Fragment key={m.id}>
                      <tr
                        key={`linha-${m.id}`}
                        className="border-b align-top bg-white text-slate-900 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      >
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {alunoNome}
                          </div>

                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            ID #{m.id}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {cursoNome}
                          {optativas.length > 0 && <ul className="mt-1 text-xs text-slate-600 dark:text-slate-300" aria-label={uiMatriculas("Optativas incluídas")}>
                            {optativas.map(o => <li key={o.id}>{o.nome} · {o.horaInicio}–{o.horaFim}</li>)}
                          </ul>}
                        </td>

                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {m.organizacaoCurricular === "ANUAL" ? ts("yearNumber", { number: m.etapaNumero || 1 }) : m.semestre ? ts("semesterNumber", { number: m.semestre }) : "-"}
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`inline-block text-xs px-3 py-1 rounded-full ${classeStatusMatricula(m.status)}`}
                          >
                            {labelStatusMatricula(m.status)}
                          </span>

                          {modoQuarentena && (
                            <div className="mt-2 max-w-[320px] space-y-1 text-xs text-slate-600 dark:text-slate-300">
                              <p>
                                <span className="font-semibold">
                                  {t("quarantine.excludedAt")}:
                                </span>{" "}
                                {m.excluidaEm
                                  ? new Date(
                                      m.excluidaEm
                                    ).toLocaleString()
                                  : "—"}
                              </p>

                              <p>
                                <span className="font-semibold">
                                  {t("quarantine.reason")}:
                                </span>{" "}
                                {m.motivoExclusao ||
                                  "—"}
                              </p>

                              <p>
                                <span className="font-semibold">
                                  {t("quarantine.excludedBy")}:
                                </span>{" "}
                                {m.excluidaPorId
                                  ? "#" +
                                    m.excluidaPorId
                                  : "—"}
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          {m.vendedorResponsavel?.nome ||
                            m.vendedorResponsavelNomeSnapshot ? (
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {m.vendedorResponsavel?.nome ||
                                  m.vendedorResponsavelNomeSnapshot}
                              </p>

                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {m.vendedorResponsavel?.cargo ||
                                  uiMatriculas("Vendedor responsável")}

                                {m.vendedorResponsavel?.departamento?.nome
                                  ? ` • ${m.vendedorResponsavel.departamento.nome}`
                                  : ""}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {uiMatriculas("Não informado")}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-slate-700 dark:text-slate-200">
                          {itens.length} {uiMatriculas("disciplina(s)")}
                        </td>

                        <td className="px-4 py-3">
                          {modoQuarentena ? (
                            <button
                              type="button"
                              onClick={() =>
                                restaurarMatricula(m.id)
                              }
                              disabled={
                                removingId === m.id
                              }
                              className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70"
                            >
                              {removingId === m.id
                                ? t("actions.restaurando")
                                : t("actions.restaurar")}
                            </button>
                          ) : (
                          <div className="flex flex-wrap gap-2">

                            {m.status === "CANCELADA" ? (
                              <Link
                                href={`/admin/matriculas/${m.id}/cancelamento`}
                                onClick={(event) => event.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70"
                              >
                                {t("actions.verCancelamento")}
                              </Link>
                            ) : (
                              <Link
                                href={`/admin/matriculas/${m.id}/cancelamento`}
                                onClick={(event) => event.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                              >
                                {t("actions.cancelarMatricula")}
                              </Link>
                            )}

                            <button
                              type="button"
                              data-quarentena-linha="true"
                              onClick={() => abrirModalQuarentena(m)}
                              disabled={
                                m.status === "CANCELADA" ||
                                removingId === m.id
                              }
                              className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/70"
                            >
                              {t("actions.moverQuarentena")}
                            </button>


                            <button

                              onClick={() =>

                                setMatriculaExpandidaId(expandida ? null : m.id)

                              }

                              className="px-3 py-2 rounded-xl text-sm border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 hover:border-blue-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"

                            >

                              {expandida ? uiMatriculas("Ocultar detalhes") : uiMatriculas("Ver detalhes")}

                            </button>



                            {m.organizacaoCurricular === "LIVRE" ? <Link href={`/admin/matriculas/cursos-livres?matriculaId=${m.id}`} className="rounded-xl bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">{tl("history")}</Link> : (
                            <button

                              onClick={() => abrirEdicao(m)}

                              className="px-3 py-2 rounded-xl text-sm font-semibold transition border bg-yellow-500 text-white hover:bg-yellow-600"

                            >

                              {uiMatriculas("✏️ Editar")}

                            </button>
                            )}
                            {Boolean(m.contratacaoModalidades) && ["ATIVA", "A_INICIAR", "AGUARDANDO"].includes(m.status || "") && (
                              <button
                                type="button"
                                onClick={() => setAlterarModalidadesId(m.id)}
                                className="rounded-xl border border-cyan-300 bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-900 hover:bg-cyan-100 dark:border-cyan-800 dark:bg-cyan-950 dark:text-cyan-100"
                              >
                                {uiMatriculas("Alterar modalidades")}
                              </button>
                            )}
                            {m.organizacaoCurricular !== "LIVRE" && ["ATIVA", "A_INICIAR", "AGUARDANDO"].includes(m.status || "") && (
                              <button
                                type="button"
                                onClick={() => setRevisaoValores(m)}
                                className="rounded-xl border border-blue-300 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100"
                              >
                                {uiMatriculas("Revisar valores")}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setHistoricoEdicoesId(m.id)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                            >
                              {uiMatriculas("Histórico de edições")}
                            </button>



                            <button

                              onClick={() => abrirPdfContratoDaMatricula(m.id)}

                              className="px-3 py-2 rounded-xl text-sm border bg-white hover:border-green-400 hover:text-green-700"

                            >

                              {uiMatriculas("📄 Contrato")}

                            </button>



                            <button

                              onClick={() => gerarDocumentoPhanyxDaMatricula(m.id)}

                              className="px-3 py-2 rounded-xl text-sm border bg-white hover:border-indigo-400 hover:text-indigo-700"

                            >

                              {uiMatriculas("📄 Emitir outro documento")}

                            </button>







                            <button

                              onClick={() => abrirAssinaturaSecretaria(m.id)}

                              className="px-3 py-2 rounded-xl text-sm border bg-white hover:border-purple-400 hover:text-purple-700"

                            >

                              {uiMatriculas("🖊️ Assinar Secretaria")}

                            </button>



                          </div>
                          )}
                        </td>
                      </tr>

                      {expandida && (
                        <tr
                          key={`detalhes-${m.id}`}
                          className="phanyx-matricula-detalhes-row border-b"
                        >
                          <td
                            colSpan={7}
                            className="phanyx-matricula-detalhes-cell px-4 py-4"
                          >
                            <div className="space-y-4">

                              <div className="phanyx-matricula-responsavel-card rounded-2xl border p-4">
                                <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                  {uiMatriculas("Responsável comercial")}
                                </p>

                                <p className="mt-2 font-semibold text-slate-900 dark:text-slate-100">
                                  {m.vendedorResponsavel?.nome ||
                                    m.vendedorResponsavelNomeSnapshot ||
                                    uiMatriculas("Nenhum vendedor informado")}
                                </p>

                                {(m.vendedorResponsavel?.cargo ||
                                  m.vendedorResponsavel?.departamento?.nome) && (
                                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                                      {m.vendedorResponsavel?.cargo || uiMatriculas("Vendedor")}

                                      {m.vendedorResponsavel?.departamento?.nome
                                        ? ` • ${m.vendedorResponsavel.departamento.nome}`
                                        : ""}
                                    </p>
                                  )}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={statusAtualizando !== null}
                                  aria-busy={statusAcaoCarregando(
                                    m.id,
                                    "AGUARDANDO"
                                  )}
                                  onClick={() =>
                                    alterarStatusMatricula(
                                      m.id,
                                      "AGUARDANDO"
                                    )
                                  }
                                  className={classeBotaoAcaoStatus(
                                    m.id,
                                    "AGUARDANDO",
                                    m.status,
                                    "rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 hover:border-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                  )}
                                >
                                  {statusAcaoCarregando(m.id, "AGUARDANDO")
                                    ? t("actions.atualizando")
                                    : t("actions.aguardando")}
                                </button>

                                <button
                                  type="button"
                                  disabled={statusAtualizando !== null}
                                  aria-busy={statusAcaoCarregando(
                                    m.id,
                                    "A_INICIAR"
                                  )}
                                  onClick={() =>
                                    alterarStatusMatricula(m.id, "A_INICIAR")
                                  }
                                  className={classeBotaoAcaoStatus(
                                    m.id,
                                    "A_INICIAR",
                                    m.status,
                                    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-blue-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
                                  )}
                                >
                                  {statusAcaoCarregando(m.id, "A_INICIAR")
                                    ? t("actions.atualizando")
                                    : t("actions.aIniciar")}
                                </button>

                                <button
                                  type="button"
                                  disabled={statusAtualizando !== null}
                                  aria-busy={statusAcaoCarregando(
                                    m.id,
                                    "ATIVA"
                                  )}
                                  onClick={() =>
                                    alterarStatusMatricula(m.id, "ATIVA")
                                  }
                                  className={classeBotaoAcaoStatus(
                                    m.id,
                                    "ATIVA",
                                    m.status,
                                    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-green-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                  )}
                                >
                                  {statusAcaoCarregando(m.id, "ATIVA")
                                    ? t("actions.atualizando")
                                    : t("actions.ativar")}
                                </button>

                                <a
                                  href={`/admin/matriculas/${m.id}/trancar`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                  }}
                                  className="rounded-xl border border-yellow-300 bg-white px-3 py-2 text-sm text-yellow-800 hover:bg-yellow-50 dark:border-yellow-800 dark:bg-slate-950 dark:text-yellow-300 dark:hover:bg-yellow-950/30"
                                >
                                  {t("actions.trancar")}
                                </a>

                                <button
                                  type="button"
                                  disabled={statusAtualizando !== null}
                                  aria-busy={statusAcaoCarregando(
                                    m.id,
                                    "SUSPENSA"
                                  )}
                                  onClick={() =>
                                    alterarStatusMatricula(m.id, "SUSPENSA")
                                  }
                                  className={classeBotaoAcaoStatus(
                                    m.id,
                                    "SUSPENSA",
                                    m.status,
                                    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-orange-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                  )}
                                >
                                  {statusAcaoCarregando(m.id, "SUSPENSA")
                                    ? t("actions.atualizando")
                                    : t("actions.suspender")}
                                </button>

                                <a
                                  href={`/admin/matriculas/${m.id}/transferir`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                  }}
                                  className="rounded-xl border border-cyan-300 bg-white px-3 py-2 text-sm text-cyan-800 hover:bg-cyan-50 dark:border-cyan-800 dark:bg-slate-950 dark:text-cyan-300 dark:hover:bg-cyan-950/30"
                                >
                                  {t("actions.transferir")}
                                </a>

                                {m.aluno?.id &&
                                  [
                                    "ATIVA",
                                    "A_INICIAR",
                                    "AGUARDANDO",
                                    "INTERCAMBIO",
                                  ].includes(
                                    String(
                                      m.status ??
                                      ""
                                    )
                                  ) && (
                                  <Link
                                    href={`/admin/mobilidade/candidaturas?nova=1&alunoId=${m.aluno.id}&matriculaId=${m.id}`}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                    }}
                                    className="inline-flex items-center rounded-xl border border-indigo-300 bg-white px-3 py-2 text-sm font-semibold text-indigo-800 transition hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-950 dark:text-indigo-300 dark:hover:bg-indigo-950/30"
                                  >
                                    🌍 {t("actions.cadastrarIntercambio")}
                                  </Link>
                                )}

                                <button
                                  type="button"
                                  disabled={statusAtualizando !== null}
                                  aria-busy={statusAcaoCarregando(
                                    m.id,
                                    "CONCLUIDA"
                                  )}
                                  onClick={() =>
                                    alterarStatusMatricula(m.id, "CONCLUIDA")
                                  }
                                  className={classeBotaoAcaoStatus(
                                    m.id,
                                    "CONCLUIDA",
                                    m.status,
                                    "rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:border-purple-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                                  )}
                                >
                                  {statusAcaoCarregando(m.id, "CONCLUIDA")
                                    ? t("actions.atualizando")
                                    : t("actions.concluir")}
                                </button>

                              </div>
                              <div>
                                {itens.length === 0 ? (
                                  <p className="text-sm text-slate-500 dark:text-slate-400">
                                    {uiMatriculas("Nenhuma disciplina vinculada.")}
                                  </p>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {itens.map((item) => {
                                      const turma = item.turma;
                                      const disciplinaNome =
                                        (item as any)?.disciplina?.nome ?? "Disciplina";
                                      const turmaNome = turma?.nome ?? "Turma";
                                      const profNome = turma?.professor?.nome ?? "—";
                                      const qtdAulas = turma?._count?.aulas ?? 0;

                                      return (
                                        <div
                                          key={item.id}
                                          className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                                        >
                                          <p className="font-medium text-slate-900 dark:text-slate-100">
                                            {disciplinaNome}
                                          </p>
                                          <p>
                                            {uiMatriculas("Turma:")} {turmaNome} • {uiMatriculas("Prof:")} {profNome} • {uiMatriculas("Aulas:")} {qtdAulas}
                                          </p>
                                          <p className="mt-1">
                                            {uiMatriculas("Status da disciplina:")}{" "}
                                            <span className="font-medium text-slate-900 dark:text-slate-100">
                                              {labelStatusItem(item.status)}
                                            </span>
                                          </p>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && metaMatriculas.total > 0 && (
          <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {uiMatriculas("Mostrando")} <span className="font-semibold">{((metaMatriculas.page - 1) * metaMatriculas.limit) + 1}</span>{" "}
              {locale.startsWith("en") ? "to" : locale.startsWith("fr") ? "à" : "a"} <span className="font-semibold">{Math.min(metaMatriculas.page * metaMatriculas.limit, metaMatriculas.total)}</span>{" "}
              {locale.startsWith("en") ? "of" : locale.startsWith("fr") ? "sur" : "de"} <span className="font-semibold">{metaMatriculas.total}</span> {uiMatriculas("matrícula(s)")}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!metaMatriculas.hasPreviousPage || loading}
                onClick={() => setPaginaMatriculas((paginaAtual) => Math.max(1, paginaAtual - 1))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {uiMatriculas("Anterior")}
              </button>

              <span className="px-2 text-sm text-slate-600 dark:text-slate-300">
                {uiMatriculas("Página")} <strong>{metaMatriculas.page}</strong>{" "}{locale.startsWith("en") ? "of" : locale.startsWith("fr") ? "sur" : "de"} <strong>{metaMatriculas.totalPages}</strong>
              </span>

              <button
                type="button"
                disabled={!metaMatriculas.hasNextPage || loading}
                onClick={() => setPaginaMatriculas((paginaAtual) => Math.min(metaMatriculas.totalPages, paginaAtual + 1))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {uiMatriculas("Próxima")}
              </button>
            </div>
          </div>
        )}
      </div>

      {matriculaEditando && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-2xl w-full max-w-5xl shadow-xl max-h-[90vh] overflow-auto relative">
            <button
              onClick={() => setMatriculaEditando(null)}
              className="absolute top-4 right-4 text-slate-500 dark:text-slate-400 hover:text-red-600 text-2xl font-bold"
            >
              ×
            </button>
            <h2 className="text-lg font-bold mb-4">{uiMatriculas("Editar matrícula")}</h2>

            {matriculaEditando.vendedorResponsavelNome ? (
              <div className="matriculas-vendedor-card mb-5 rounded-2xl border p-4">
                <p className="matriculas-vendedor-titulo text-sm font-bold">
                  {uiMatriculas("Vendedor responsável")}
                </p>

                <p className="mt-2 font-semibold text-slate-900 dark:text-slate-100">
                  {matriculaEditando.vendedorResponsavelNome}
                </p>

                <p className="matriculas-vendedor-ajuda mt-2 text-xs">
                  {uiMatriculas("O vendedor já está registrado nesta matrícula. Para evitar manipulação de comissão, a troca ou remoção deverá ser feita pela rotina auditada, com motivo obrigatório.")}
                </p>
              </div>
            ) : podeSelecionarVendedor ? (
              <div className="matriculas-vendedor-card mb-5 rounded-2xl border p-4">
                <label className="matriculas-vendedor-titulo block text-sm font-bold">
                  {uiMatriculas("Vendedor responsável")}

                  <span className="matriculas-vendedor-opcional ml-2 font-normal">
                    {uiMatriculas("Opcional")}
                  </span>
                </label>

                <select
                  value={
                    matriculaEditando.vendedorResponsavelId
                  }
                  onChange={(evento) =>
                    setMatriculaEditando((anterior) =>
                      anterior
                        ? {
                          ...anterior,
                          vendedorResponsavelId:
                            evento.target.value,
                        }
                        : anterior
                    )
                  }
                  className="matriculas-vendedor-select mt-2 w-full rounded-xl border px-3 py-2 outline-none"
                >
                  <option value="">
                    {uiMatriculas("Nenhum vendedor selecionado")}
                  </option>

                  {vendedores.map((vendedor) => (
                    <option
                      key={vendedor.id}
                      value={String(vendedor.id)}
                    >
                      {vendedor.nome}
                      {vendedor.cargo
                        ? ` — ${vendedor.cargo}`
                        : ""}
                      {vendedor.departamento?.nome
                        ? ` — ${vendedor.departamento.nome}`
                        : ""}
                      {vendedor.planoComissao?.planoNome
                        ? ` — ${uiMatriculas("Plano:")} ${vendedor.planoComissao.planoNome}`
                        : ""}
                    </option>
                  ))}
                </select>

                <p className="matriculas-vendedor-ajuda mt-2 text-xs">
                  {uiMatriculas("Após salvar, o vendedor ficará registrado e não poderá ser trocado silenciosamente.")}
                </p>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Aluno")}
                </label>
                <select
                  value={matriculaEditando.alunoId}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, alunoId: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione...")}</option>
                  {alunos.map((a) => (
                    <option key={a.id} value={String(a.id)}>
                      {a.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Curso")}
                </label>
                <select
                  disabled={Boolean(precoPorDisciplinasEdicao)}
                  value={matriculaEditando.cursoId}
                  onChange={async (e) => {
                    const novoCursoId = e.target.value;
                    const etapas = await carregarSemestresDoCurso(novoCursoId, true);
                    if (!etapas.length && novoCursoId) return;
                    const curso = cursos.find(c => c.id === Number(novoCursoId));
                    const padrao = financeiroPadraoCurso(curso);
                    const unica = curso?.organizacaoCurricular === "ANUAL" && etapas.length === 1 ? etapas[0] : null;

                    setMatriculaEditando((prev) =>
                      prev
                        ? {
                          ...prev,
                          cursoId: novoCursoId,
                          cursoSemestreId: unica ? String(unica.id) : "",
                          semestre: unica?.numero ?? "",
                          turmaPrincipalId: "",
                          valorPagoMatricula: padrao.valorMatricula,
                          valorMensalidade: padrao.valorMensalidade,
                          quantidadeMensalidades: padrao.quantidadeMensalidades,
                        }
                        : prev
                    );
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione...")}</option>
                  {matriculaEditando.cursoId && !cursos.some(c => c.id === Number(matriculaEditando.cursoId)) && <option value={matriculaEditando.cursoId} disabled>{matriculaEditando.cursoNome || `${uiMatriculas("Curso")} #${matriculaEditando.cursoId}`}</option>}
                  {cursos.filter(c => c.organizacaoCurricular !== "LIVRE").map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {ts(cursoEditandoAnual ? "yearLabel" : "semesterLabel")}
                </label>
                <select
                  value={matriculaEditando.cursoSemestreId}
                  onChange={(e) => {
                    const semestreId = e.target.value;
                    const semestreObj = semestresCursoEdicao.find(
                      (s) => s.id === Number(semestreId)
                    );

                    setMatriculaEditando((prev) =>
                      prev
                        ? {
                          ...prev,
                          cursoSemestreId: semestreId,
                          semestre: semestreObj ? Number(semestreObj.numero) : "",
                          turmaPrincipalId: "",
                        }
                        : prev
                    );
                    setDisciplinasEdicaoSelecionadas(
                      []
                    );

                    setDisciplinasExtrasEdicaoSelecionadas(
                      []
                    );

                    setTurmaPorDisciplinaEdicao(
                      {}
                    );
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  disabled={!matriculaEditando.cursoId || (cursoEditandoAnual && semestresCursoEdicao.length === 1)}
                >
                  <option value="">{uiMatriculas("Selecione...")}</option>
                  {semestresCursoEdicao.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {ts(cursoEditandoAnual ? "yearNumber" : "semesterNumber", { number: s.numero })}{s.titulo ? ` — ${s.titulo}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  Nome social
                </label>
                <input
                  type="text"
                  value={matriculaEditando.nomeSocial}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, nomeSocial: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Gênero")}
                </label>
                <select
                  value={matriculaEditando.genero}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, genero: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione...")}</option>
                  <option value="FEMININO">{uiMatriculas("Feminino")}</option>
                  <option value="MASCULINO">{uiMatriculas("Masculino")}</option>
                  <option value="NAO_BINARIO">{uiMatriculas("Não binário")}</option>
                  <option value="OUTRO">{uiMatriculas("Outro")}</option>
                  <option value="PREFIRO_NAO_INFORMAR">{uiMatriculas("Prefiro não informar")}</option>
                </select>
              </div>

              <div>
                <label htmlFor="inicio-curso-edicao" className="text-sm font-medium text-gray-700 dark:text-slate-200">{t("courseStart.label")}</label>
                <input id="inicio-curso-edicao" type="date" value={matriculaEditando.dataInicioCurso}
                  onChange={(e) => setMatriculaEditando((prev) => prev ? { ...prev, dataInicioCurso: e.target.value } : prev)}
                  aria-describedby="inicio-curso-edicao-ajuda" className={`mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${contraste.dataCalendario}`} />
                <p id="inicio-curso-edicao-ajuda" className="mt-1 text-xs text-slate-600 dark:text-slate-300">{t("courseStart.help")}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  Modalidade
                </label>
                <select
                  value={matriculaEditando.modalidade}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, modalidade: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione a modalidade")}</option>
                  <option value="PRESENCIAL">{uiMatriculas("Presencial")}</option>
                  <option value="EAD">{uiMatriculas("EAD")}</option>
                  <option value="HIBRIDO">{uiMatriculas("Híbrido")}</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Turma do aluno")}
                </label>
                <select
                  value={
                    matriculaEditando
                      .turmaPrincipalId
                  }
                  onChange={(e) => {
                    setMatriculaEditando(
                      (prev) =>
                        prev
                          ? {
                            ...prev,

                            turmaPrincipalId:
                              e.target.value,
                          }
                          : prev
                    );
                  }}
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione a turma...")}</option>
                  {turmas
                    .filter((t) => Number(t.cursoId) === Number(matriculaEditando.cursoId))
                    .map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.nome}
                        {t.professorNome ? ` • ${uiMatriculas("Prof")} ${t.professorNome}` : ""}
                        {t.semestre ? ` • ${formatarSemestreMatriculas(locale, t.semestre)}` : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Período / horário letivo")}
                </label>
                <select
                  value={matriculaEditando.periodoLetivo}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, periodoLetivo: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">{uiMatriculas("Selecione o período")}</option>
                  <option value="MATUTINO">{uiMatriculas("Matutino")}</option>
                  <option value="VESPERTINO">{uiMatriculas("Vespertino")}</option>
                  <option value="NOTURNO">{uiMatriculas("Noturno")}</option>
                  <option value="INTEGRAL">{uiMatriculas("Integral")}</option>
                  <option value="MATUTINO_VESPERTINO">{uiMatriculas("Matutino/Vespertino")}</option>
                  <option value="MATUTINO_NOTURNO">{uiMatriculas("Matutino/Noturno")}</option>
                  <option value="VESPERTINO_NOTURNO">{uiMatriculas("Vespertino/Noturno")}</option>
                  <option value="EAD_LIVRE">{uiMatriculas("EAD Livre")}</option>
                  <option value="EAD_MATUTINO">{uiMatriculas("EAD Matutino")}</option>
                  <option value="EAD_VESPERTINO">{uiMatriculas("EAD Vespertino")}</option>
                  <option value="EAD_NOTURNO">{uiMatriculas("EAD Noturno")}</option>
                  <option value="EAD_INTEGRAL">{uiMatriculas("EAD Integral")}</option>
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  Primeiro vencimento
                </label>
                <input
                  type="date"
                  value={matriculaEditando.primeiroVencimento}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, primeiroVencimento: e.target.value } : prev
                    )
                  }
                  className={`mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${contraste.dataCalendario}`}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Valor da mensalidade")}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  readOnly={Boolean(precoPorDisciplinasEdicao)}
                  value={matriculaEditando.valorMensalidade}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, valorMensalidade: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {t("bolsaEstudos")}
                </label>

                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={
                    matriculaEditando
                      .bolsaPercentual
                  }
                  onChange={(e) =>
                    setMatriculaEditando(
                      (prev) =>
                        prev
                          ? {
                              ...prev,
                              bolsaPercentual:
                                e.target.value,
                            }
                          : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  placeholder="0"
                />

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t("bolsaAjuda")}
                </p>
              </div>

              {matriculaEditando
                .valorMensalidade !== "" && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                  <p className="text-xs font-medium">
                    {Number(
                      matriculaEditando
                        .bolsaPercentual ||
                      0
                    ) >= 100
                      ? t("bolsaIntegral")
                      : t("valorAposBolsa")}
                  </p>

                  <p className="mt-1 text-lg font-semibold">
                    {formatarValorFinanceiro(
                      calcularValorAposBolsa(
                        matriculaEditando
                          .valorMensalidade,
                        matriculaEditando
                          .bolsaPercentual
                      ),
                      locale
                    )}
                  </p>
                </div>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400 md:col-span-2">
                {t("financeiroOpcionalAjuda")}
              </p>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {uiMatriculas("Quantidade de mensalidades")}
                </label>
                <input
                  type="number"
                  min="1"
                  value={matriculaEditando.quantidadeMensalidades}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev
                        ? { ...prev, quantidadeMensalidades: e.target.value }
                        : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-slate-200">
                  {ts("feeLabel")}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={matriculaEditando.valorPagoMatricula}
                  onChange={(e) =>
                    setMatriculaEditando((prev) =>
                      prev ? { ...prev, valorPagoMatricula: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border px-3 py-2 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {precoPorDisciplinasEdicao && <ResumoPrecoDisciplinas valorUnitario={precoPorDisciplinasEdicao.valorUnitario} regras={precoPorDisciplinasEdicao.regras} ids={disciplinasIdsSelecionadasEdicao} />}
            <div hidden={Boolean(precoPorDisciplinasEdicao || regrasIncluidasEdicao)} className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                {uiMatriculas("Escopo da contratação")}
              </h3>

              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {uiMatriculas("Defina o que faz parte do contrato. Este escopo é independente das disciplinas cursadas no período.")}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="radio"
                    name="tipoContratacaoEdicao"
                    checked={
                      tipoContratacaoEdicao ===
                      "CURSO_COMPLETO"
                    }
                    onChange={() =>
                      setTipoContratacaoEdicao(
                        "CURSO_COMPLETO"
                      )
                    }
                    className="mt-1"
                  />

                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {uiMatriculas("Curso completo")}
                    </p>

                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {uiMatriculas("Todos os módulos e disciplinas da grade fazem parte do contrato.")}
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-white p-4 dark:border-slate-700 dark:bg-slate-950">
                  <input
                    type="radio"
                    name="tipoContratacaoEdicao"
                    checked={
                      tipoContratacaoEdicao ===
                      "PARCIAL"
                    }
                    onChange={() =>
                      setTipoContratacaoEdicao(
                        "PARCIAL"
                      )
                    }
                    className="mt-1"
                  />

                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {uiMatriculas("Contratação parcial")}
                    </p>

                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {uiMatriculas("Escolha módulos completos ou disciplinas específicas.")}
                    </p>
                  </div>
                </label>
              </div>

              {tipoContratacaoEdicao ===
                "PARCIAL" && (
                <div className="mt-4 space-y-3">
                  {modulosContrataveisEdicao.map(
                    (modulo) => {
                      const idsModulo =
                        modulo.disciplinas.map(
                          (disciplina) =>
                            disciplina.id
                        );

                      const selecionadas =
                        idsModulo.filter((id) =>
                          disciplinasContratadasEdicaoSelecionadas.includes(
                            id
                          )
                        ).length;

                      const moduloCompleto =
                        idsModulo.length > 0 &&
                        selecionadas ===
                          idsModulo.length;

                      return (
                        <div
                          key={modulo.id}
                          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-950"
                        >
                          <label className="flex cursor-pointer items-start gap-3">
                            <input
                              type="checkbox"
                              checked={
                                moduloCompleto
                              }
                              onChange={() =>
                                alternarModuloContratadoEdicao(
                                  modulo.id
                                )
                              }
                              className="mt-1"
                            />

                            <div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {modulo.numero}{uiMatriculas("º módulo")}
                                {modulo.titulo
                                  ? ` — ${modulo.titulo}`
                                  : ""}
                              </p>

                              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                {selecionadas} de{" "}
                                {idsModulo.length} {uiMatriculas("disciplinas selecionadas")}
                              </p>
                            </div>
                          </label>

                          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                            {modulo.disciplinas.map(
                              (disciplina) => (
                                <label
                                  key={
                                    disciplina.id
                                  }
                                  className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                                >
                                  <input
                                    type="checkbox"
                                    checked={disciplinasContratadasEdicaoSelecionadas.includes(
                                      disciplina.id
                                    )}
                                    onChange={() =>
                                      alternarDisciplinaContratadaEdicao(
                                        disciplina.id
                                      )
                                    }
                                    className="mt-1"
                                  />

                                  <span className="text-sm text-slate-700 dark:text-slate-200">
                                    {disciplina.nome}
                                    {disciplina.cargaHoraria >
                                    0
                                      ? ` — ${disciplina.cargaHoraria}h`
                                      : ""}
                                  </span>
                                </label>
                              )
                            )}
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </div>
            {regrasIncluidasEdicao && <SelecaoDisciplinasIncluidas regras={regrasIncluidasEdicao} disciplinas={modulosContrataveisEdicao.flatMap(m => m.disciplinas)} selecionadas={disciplinasIdsSelecionadasEdicao} onChange={ids => { setDisciplinasEdicaoSelecionadas(ids); setDisciplinasExtrasEdicaoSelecionadas([]); }} />}
            <div hidden={Boolean(regrasIncluidasEdicao)} className="matriculas-multiselect-neutro mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <MultiSelectDisciplinas
                titulo={uiMatriculas("Disciplinas a cursar neste período")}
                disciplinas={
                  disciplinasDoSemestreEdicao
                }
                selecionadas={
                  disciplinasEdicaoSelecionadas
                }
                setSelecionadas={
                  setDisciplinasEdicaoSelecionadas
                }
              />

              {!precoPorDisciplinasEdicao && <MultiSelectDisciplinas
                titulo={uiMatriculas("Dependências, adiantamentos e outras disciplinas")}
                disciplinas={
                  disciplinasExtrasEdicaoDisponiveis
                }
                selecionadas={
                  disciplinasExtrasEdicaoSelecionadas
                }
                setSelecionadas={
                  setDisciplinasExtrasEdicaoSelecionadas
                }
              />}
            </div>

            {disciplinasIdsSelecionadasEdicao.length >
              0 && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">
                    {uiMatriculas("Oferta de cada disciplina")}
                  </h3>

                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {uiMatriculas("Escolha em qual turma o aluno cursará cada disciplina. Esta seleção é independente da turma principal do aluno.")}
                  </p>

                  <div className="mt-4 space-y-3">
                    {disciplinasIdsSelecionadasEdicao.map(
                      (disciplinaId) => {
                        const ofertas =
                          ofertasPorDisciplina.get(
                            disciplinaId
                          ) || [];

                        return (
                          <div
                            key={disciplinaId}
                            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 md:grid-cols-[1fr_280px] dark:border-slate-700"
                          >
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {obterNomeDisciplina(
                                  disciplinaId
                                )}
                              </p>

                              <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                                {labelTipoItem(
                                  classificarTipoItemEdicao(
                                    disciplinaId
                                  )
                                )}
                              </p>
                            </div>

                            <select
                              value={
                                turmaPorDisciplinaEdicao[
                                disciplinaId
                                ] || ""
                              }
                              onChange={(e) =>
                                setTurmaPorDisciplinaEdicao(
                                  (anterior) => ({
                                    ...anterior,

                                    [disciplinaId]:
                                      Number(
                                        e.target
                                          .value
                                      ),
                                  })
                                )
                              }
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                            >
                              <option value="">
                                {uiMatriculas("Selecione a turma da disciplina")}
                              </option>

                              {ofertas.map(
                                (oferta) => (
                                  <option
                                    key={`${disciplinaId}-${oferta.turmaId}`}
                                    value={
                                      oferta.turmaId
                                    }
                                  >
                                    {
                                      oferta.turmaNome
                                    }

                                    {oferta.turmaSemestre
                                      ? ` — ${formatarSemestreMatriculas(locale, oferta.turmaSemestre)}`
                                      : ""}

                                    {oferta.professorNome
                                      ? ` — ${uiMatriculas("Prof")} ${oferta.professorNome}`
                                      : ""}
                                  </option>
                                )
                              )}
                            </select>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={salvarEdicao}
                className="bg-green-600 text-white px-4 py-2 rounded-xl"
              >
                {uiMatriculas("Salvar")}
              </button>

              <button
                type="button"
                onClick={() => setMatriculaEditando(null)}
                className="bg-gray-400 text-white px-4 py-2 rounded-xl"
              >
                {uiMatriculas("Cancelar")}
              </button>
            </div>
          </div>
        </div>
      )}

      {modalCancelamentoAberto &&
        matriculaCancelamentoAlvo && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-950">
              <div className="space-y-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {t("cancelModal.title")}
                </h2>

                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {t("cancelModal.description")}
                </p>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t("modal.student")}
                </p>

                <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                  {matriculaCancelamentoAlvo.aluno?.nome || "?"}
                </p>
              </div>

              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200">
                <p className="font-semibold">
                  {t("cancelModal.warningTitle")}
                </p>

                <p className="mt-1 text-sm">
                  {t("cancelModal.warning")}
                </p>
              </div>

              <div className="mt-5">
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {t("cancelModal.reasonLabel")}
                </label>

                <textarea
                  value={motivoCancelamento}
                  onChange={(e) =>
                    setMotivoCancelamento(
                      e.target.value
                    )
                  }
                  rows={4}
                  maxLength={1000}
                  placeholder={t(
                    "cancelModal.reasonPlaceholder"
                  )}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-red-500 dark:focus:ring-red-950"
                />

                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t("cancelModal.reasonHelp")}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={fecharModalCancelamento}
                  disabled={
                    cancelandoMatriculaId !== null
                  }
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  {t("cancelModal.back")}
                </button>

                <button
                  type="button"
                  onClick={
                    confirmarCancelamentoMatricula
                  }
                  disabled={
                    cancelandoMatriculaId ===
                      matriculaCancelamentoAlvo.id ||
                    motivoCancelamento.trim()
                      .length < 3
                  }
                  className="rounded-xl border border-red-600 bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500 dark:bg-red-600 dark:hover:bg-red-700"
                >
                  {cancelandoMatriculaId ===
                  matriculaCancelamentoAlvo.id
                    ? t(
                        "cancelModal.confirming"
                      )
                    : t(
                        "cancelModal.confirm"
                      )}
                </button>
              </div>
            </div>
          </div>
        )}

      {modalQuarentenaAberto &&
        matriculaQuarentenaAlvo && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-950">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {t("modal.title")}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
                    {t("modal.description")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={fecharModalQuarentena}
                  aria-label={t("modal.cancel")}
                  className="rounded-lg px-2 py-1 text-2xl leading-none text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  ?
                </button>
              </div>

              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-slate-700 dark:bg-slate-900">
                <p className="text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">
                    {t("modal.student")}:
                  </span>{" "}
                  {matriculaQuarentenaAlvo
                    .aluno?.nome ||
                    "—"}
                </p>

                <p className="mt-1 text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">
                    {t("modal.course")}:
                  </span>{" "}
                  {matriculaQuarentenaAlvo
                    .curso?.nome ||
                    "—"}
                </p>

                <p className="mt-1 text-slate-700 dark:text-slate-200">
                  <span className="font-semibold">
                    {t("modal.registration")}:
                  </span>{" "}
                  #{matriculaQuarentenaAlvo.id}
                </p>
              </div>

              <div className="mt-5">
                <label className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {t("modal.reasonLabel")} *
                </label>

                <textarea
                  value={motivoExclusao}
                  onChange={(e) =>
                    setMotivoExclusao(
                      e.target.value
                    )
                  }
                  rows={4}
                  maxLength={1000}
                  placeholder={t(
                    "modal.reasonPlaceholder"
                  )}
                  className="mt-2 w-full resize-y rounded-xl border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                {t("modal.note")}
              </div>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={fecharModalQuarentena}
                  disabled={
                    removingId ===
                    matriculaQuarentenaAlvo.id
                  }
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t("modal.cancel")}
                </button>

                <button
                  type="button"
                  onClick={
                    confirmarEnvioQuarentena
                  }
                  disabled={
                    matriculaQuarentenaAlvo.status ===
                      "CANCELADA" ||
                    removingId ===
                      matriculaQuarentenaAlvo.id ||
                    motivoExclusao.trim()
                      .length < 3
                  }
                  className="rounded-xl bg-amber-600 px-4 py-2 font-semibold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {removingId ===
                  matriculaQuarentenaAlvo.id
                    ? t("actions.movendo")
                    : t("modal.confirm")}
                </button>
              </div>
            </div>
          </div>
        )}

      {modalSecretariaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {uiMatriculas("Assinatura do Atendente / Secretaria")}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {uiMatriculas("Assine abaixo para registrar a assinatura administrativa no contrato.")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalSecretariaAberto(false)}
                className="text-2xl font-bold text-slate-500 dark:text-slate-400 hover:text-red-600"
              >
                ×
              </button>
            </div>

            <canvas
              ref={canvasSecretariaRef}
              width={700}
              height={220}
              className="w-full rounded-xl border bg-white"
              onMouseDown={iniciarDesenhoSecretaria}
              onMouseUp={pararDesenhoSecretaria}
              onMouseMove={desenharSecretaria}
              onMouseLeave={pararDesenhoSecretaria}
            />

            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={limparAssinaturaSecretaria}
                disabled={salvandoSecretaria}
                className="rounded-xl bg-gray-500 px-4 py-2 text-white disabled:opacity-50"
              >
                Limpar
              </button>

              <button
                type="button"
                onClick={salvarAssinaturaSecretaria}
                disabled={salvandoSecretaria}
                className="rounded-xl bg-purple-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                {salvandoSecretaria ? uiMatriculas("Salvando...") : uiMatriculas("Salvar assinatura")}
              </button>
              <button
                type="button"
                onClick={assinarDigitalmenteSecretaria}
                disabled={salvandoSecretaria}
                className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
              >
                🔐 Assinar digitalmente
              </button>
            </div>
          </div>
        </div>
      )}

      <PhanyxConfirmModal
        aberto={confirmModalAberto}
        titulo={confirmTitulo}
        mensagem={confirmMensagem}
        textoConfirmar={confirmAcao ? uiMatriculas("Confirmar") : uiMatriculas("Entendi")}
        textoCancelar={confirmAcao ? uiMatriculas("Cancelar") : ""}
        onConfirmar={async () => {
          setConfirmModalAberto(false);

          if (confirmAcao) {
            await confirmAcao();
          }

          setConfirmAcao(null);
        }}
        onCancelar={() => {
          setConfirmModalAberto(false);
          setConfirmAcao(null);
        }}
      />

    </div>
  );
}

export default withAuth(AdminMatriculasPage, ["admin"]);
