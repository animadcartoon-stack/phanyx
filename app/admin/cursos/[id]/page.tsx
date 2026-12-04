"use client";
import { disciplinasPendentesDaEtapa, adicionarPendenciasGrade } from "@/lib/academico/pendencias-grade";
import OptativasCursoAvulso from "@/components/admin/OptativasCursoAvulso";
import CamposCursosAdicionais from "@/components/admin/CamposCursosAdicionais";
import CamposPlanosPagamento, { planosParaFormulario, type PlanoPagamentoFormulario } from "@/components/admin/CamposPlanosPagamento";
import type { ConfiguracaoPlanosPagamento } from "@/lib/matriculas/planos-pagamento";
import ConfiguracaoDisciplinasIncluidas from "@/components/admin/ConfiguracaoDisciplinasIncluidas";
import CamposRequisitosCursos, { type CursoOpcaoRequisito } from "@/components/admin/CamposRequisitosCursos";
import CamposPrecoDisciplinas, { type FaixaDisciplinasFormulario } from "@/components/admin/CamposPrecoDisciplinas";
import { normalizarRegrasDisciplinas } from "@/lib/matriculas/preco-disciplinas";
import ResumoPrecosCursoLivre from "@/components/admin/ResumoPrecosCursoLivre";
import CamposPrecoIntegralCurso, { precoIntegralParaFormulario, ResumoPrecoIntegralCurso, type PrecoIntegralFormulario } from "@/components/admin/CamposPrecoIntegralCurso";
import CamposDescontoMensalidade, { ResumoDescontoMensalidade } from "@/components/admin/CamposDescontoMensalidade";
import CamposCursoLivre from "@/components/admin/CamposCursoLivre";
import { OrganizacaoCursoSelect } from "@/components/OrganizacaoCursoSelect";
import { ModoMatriculaCurso, AtalhoCursoSemGrade, ResumoModoSemGrade } from "@/components/admin/ConverterCadastroAvulso";
import PhanyxConfirmModal from "@/components/ui/PhanyxConfirmModal";

import CamposComboCurso, { type FaixaComboFormulario } from "@/components/admin/CamposComboCurso";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";

type Disciplina = {
  cursoId?: number | null;
  semestre?: number | null;
  ativo?: boolean;
  id: number;
  nome: string;
  codigo?: string | null;
};

type ModalidadeCertificado =
  | "GERAL"
  | "BACHARELADO"
  | "LICENCIATURA"
  | "TECNOLOGO"
  | "POS_GRADUACAO"
  | "MBA"
  | "MESTRADO"
  | "DOUTORADO"
  | "TECNICO"
  | "CURSO_LIVRE"
  | "OFICINA"
  | "ENSINO_MEDIO"
  | "ENSINO_FUNDAMENTAL"
  | "EDUCACAO_INFANTIL"
  | "PRE_ESCOLA"
  | "EXTENSAO"
  | "CAPACITACAO"
  | "TREINAMENTO"
  | "EJA"
  | "OUTRO";

const OPCOES_MODALIDADE_CERTIFICADO: ModalidadeCertificado[] = [
  "GERAL",
  "BACHARELADO",
  "LICENCIATURA",
  "TECNOLOGO",
  "POS_GRADUACAO",
  "MBA",
  "MESTRADO",
  "DOUTORADO",
  "TECNICO",
  "CURSO_LIVRE",
  "OFICINA",
  "ENSINO_MEDIO",
  "ENSINO_FUNDAMENTAL",
  "EDUCACAO_INFANTIL",
  "PRE_ESCOLA",
  "EXTENSAO",
  "CAPACITACAO",
  "TREINAMENTO",
  "EJA",
  "OUTRO",
];

type Curso = {
  requisitosConjuntos?: { cursoObrigatorioId: number; cursoObrigatorio: CursoOpcaoRequisito }[];
  organizacaoCurricular?: string;
  quantidadeEtapas?: number | null;
  id: number;
  nome: string;
  codigo?: string | null;
  descricao?: string | null;
  modalidadeCertificado?: ModalidadeCertificado | null;
  quantidadeSemestres?: number | null;
  valorMatricula?: number | null;
  valorSemanal?: string | number | null;
  valorMensalidade?: number | null;
  precoIntegral?: unknown;
  descontoMensalidadePercentual?: string | number | null;
  permiteCursosAdicionais?: boolean;
  matriculaDiretaTurma?: boolean;
  disponivelComoAdicional?: boolean;
  regrasPrecoDisciplinas?: unknown;
  regrasSelecaoDisciplinas?: unknown;
  participaCombo?: boolean;
  valorMensalidadeCombo?: string | number | null;
  precosComboPorQuantidade?: { quantidadeAtividades: number; valorMensalidade: string }[];
  quantidadeParcelas?: number | null;
  planosPagamento?: ConfiguracaoPlanosPagamento | null;
  ativo?: boolean;
  publicacaoRedeDestino?: {
    id: number;
    status: string;
    cursoOrigemId: number;
    instituicaoOrigemId: number;

    cursoOrigem?: {
      id: number;
      nome: string;
      codigo?: string | null;
    } | null;

    instituicaoOrigem?: {
      id: number;
      nome: string;
    } | null;
  } | null;
};

type CursoSemestreDisciplina = {
  id: number;
  disciplinaId: number;
  disciplina: Disciplina;
};

type CursoSemestre = {
  id: number;
  numero: number;
  titulo?: string | null;
  descricao?: string | null;
  cargaMinima?: number | string | null;
  cargaMaxima?: number | string | null;
  disciplinas: CursoSemestreDisciplina[];
};

type FeedbackTipo = "sucesso" | "erro" | "";

function formatarMoeda(valor: number, localeAtual: string) {
  return Number(valor || 0).toLocaleString(localeAtual, {
    style: "currency",
    currency: "BRL",
  });
}

export default function CursoDetalhePage() {
  const params = useParams();
  const te = useTranslations("CourseStageDeletion");
  const ti = useTranslations("AcademicIntegrity");
  const to = useTranslations("CourseOrganizationChange");
  const ta = useTranslations("AcademicStructure");
  const t = useTranslations("AdminCourses");
  const tg = useTranslations("CurriculumRepair");
  const tc = useTranslations("EnrollmentCombos");
  const tl = useTranslations("CoursePeriods");
  const td = useTranslations("CourseMonthlyDiscount");
  const tp = useTranslations("SubjectPricing");
  const tr = useTranslations("CourseRequirements");
  const tca = useTranslations("AdditionalCourses");
  const locale = useLocale();
  const cursoId = Number(params.id);

  const [cursosRequisitos, setCursosRequisitos] = useState<CursoOpcaoRequisito[]>([]);
  const [curso, setCurso] = useState<Curso | null>(null);
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([]);
  const [semestres, setSemestres] = useState<CursoSemestre[]>([]);
  const [loading, setLoading] = useState(true);

  const [editandoCurso, setEditandoCurso] = useState(false);
  const dadosCursoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loading || window.location.hash !== "#dados-curso") return;
    dadosCursoRef.current?.scrollIntoView({ block: "start" });
  }, [loading, cursoId]);
  const [salvandoCurso, setSalvandoCurso] = useState(false);
  const [convertendoCurso, setConvertendoCurso] = useState(false);
  const formularioSalvoRef = useRef("");
  const [criandoSemestre, setCriandoSemestre] = useState(false);
  const [excluindoSemestreId, setExcluindoSemestreId] = useState<number | null>(null);
  const [etapaParaExcluir, setEtapaParaExcluir] = useState<CursoSemestre | null>(null);
  const [erroExclusao, setErroExclusao] = useState<{ id: number; mensagem: string } | null>(null);
  const [salvandoSemestreId, setSalvandoSemestreId] = useState<number | null>(null);

  const [feedback, setFeedback] = useState("");
  const [feedbackTipo, setFeedbackTipo] = useState<FeedbackTipo>("");

  const [formCurso, setFormCurso] = useState({
    cursoObrigatorioIds: [] as number[],
    nome: "",
    codigo: "",
    descricao: "",
    modalidadeCertificado: "GERAL" as ModalidadeCertificado,
    organizacaoCurricular: "SEMESTRAL",
    quantidadeSemestres: "",
    valorMatricula: "",
    valorMensalidade: "",
    valorSemanal: "",
    precoIntegral: null as PrecoIntegralFormulario | null,
    descontoMensalidadePercentual: "",
    permiteCursosAdicionais: false,
    matriculaDiretaTurma: false,
    disponivelComoAdicional: false,
    precoPorDisciplina: false,
    faixasDisciplinas: [{ quantidade: "1", descontoPercentual: "0" }] as FaixaDisciplinasFormulario[],
    participaCombo: false,
    valorMensalidadeCombo: "",
    precosComboPorQuantidade: [] as FaixaComboFormulario[],
    quantidadeParcelas: "",
    planosPagamento: [] as PlanoPagamentoFormulario[],
    ativo: true,
  });

  const [novoSemestre, setNovoSemestre] = useState({
    numero: "",
    titulo: "",
    descricao: "",
  });

  const [selecionadas, setSelecionadas] = useState<Record<number, number[]>>({});
  const [semestresAbertos, setSemestresAbertos] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (!feedback || feedbackTipo === "erro") return;

    const timer = setTimeout(() => {
      setFeedback("");
      setFeedbackTipo("");
    }, 3500);

    return () => clearTimeout(timer);
  }, [feedback, feedbackTipo]);

  function mostrarFeedback(tipo: Exclude<FeedbackTipo, "">, mensagem: string) {
    setFeedbackTipo(tipo);
    setFeedback(mensagem);
  }

  async function carregarCurso() {
    const res = await fetch("/api/admin/cursos", {
      credentials: "include",
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(t("errors.loadCourses"));
    }

    const cursos: Curso[] = await res.json();
    setCursosRequisitos(cursos);
    const encontrado =
      cursos.find((c) => Number(c.id) === Number(cursoId)) || null;

    setCurso(encontrado);

    if (encontrado) {
      const formulario = {
        cursoObrigatorioIds: (encontrado.requisitosConjuntos || []).map(r => r.cursoObrigatorioId),
        nome: encontrado.nome ?? "",
        codigo: encontrado.codigo ?? "",
        descricao: encontrado.descricao ?? "",
        modalidadeCertificado:
          encontrado.modalidadeCertificado || "GERAL",
        organizacaoCurricular: encontrado.organizacaoCurricular || "SEMESTRAL",
        quantidadeSemestres:
          (encontrado.quantidadeEtapas ?? encontrado.quantidadeSemestres) != null
            ? String(encontrado.quantidadeEtapas ?? encontrado.quantidadeSemestres)
            : "",
        valorMatricula:
          encontrado.valorMatricula != null
            ? String(encontrado.valorMatricula)
            : "",
        participaCombo: Boolean(encontrado.participaCombo),
        valorMensalidadeCombo: encontrado.valorMensalidadeCombo == null ? "" : String(encontrado.valorMensalidadeCombo),
        precosComboPorQuantidade: (encontrado.precosComboPorQuantidade || []).map(f => ({ quantidadeAtividades: String(f.quantidadeAtividades), valorMensalidade: String(f.valorMensalidade) })),
        permiteCursosAdicionais: Boolean(encontrado.permiteCursosAdicionais),
        matriculaDiretaTurma: encontrado.matriculaDiretaTurma === true,
        disponivelComoAdicional: Boolean(encontrado.disponivelComoAdicional),
        precoPorDisciplina: Boolean(encontrado.regrasPrecoDisciplinas),
        faixasDisciplinas: normalizarRegrasDisciplinas(encontrado.regrasPrecoDisciplinas)?.faixas.map(f => ({ quantidade: String(f.quantidade), descontoPercentual: String(f.descontoPercentual) })) ?? [{ quantidade: "1", descontoPercentual: "0" }],
        precoIntegral: precoIntegralParaFormulario(encontrado.precoIntegral),
        descontoMensalidadePercentual: encontrado.descontoMensalidadePercentual == null ? "" : String(encontrado.descontoMensalidadePercentual),
        valorSemanal: encontrado.valorSemanal == null ? "" : String(encontrado.valorSemanal),
        valorMensalidade:
          encontrado.valorMensalidade != null
            ? String(encontrado.valorMensalidade)
            : "",
        quantidadeParcelas:
          encontrado.quantidadeParcelas != null
            ? String(encontrado.quantidadeParcelas)
            : "",
        planosPagamento: planosParaFormulario(encontrado.planosPagamento),
        ativo: Boolean(encontrado.ativo),
      };
      formularioSalvoRef.current = JSON.stringify(formulario);
      setFormCurso(formulario);
    }
  }

  async function carregarDisciplinas() {
    const res = await fetch("/api/disciplina", {
      credentials: "include",
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(t("errors.loadSubjects"));
    }

    const data = await res.json();
    setDisciplinas(Array.isArray(data) ? data : []);
  }

  async function carregarSemestres() {
    const res = await fetch(`/api/admin/curso-etapas?cursoId=${cursoId}`, {
      credentials: "include",
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok) {
      console.error("Erro ao carregar semestres do curso:", data);
      throw new Error(t("errors.loadCourseSemesters"));
    }

    const lista: CursoSemestre[] = Array.isArray(data) ? data : [];

    console.log("📘 Semestres carregados na página do curso:", lista);

    setSemestres(lista);

    const mapa: Record<number, number[]> = {};
    lista.forEach((semestre) => {
      mapa[semestre.id] = Array.isArray(semestre.disciplinas)
        ? semestre.disciplinas.map((d) => d.disciplinaId)
        : [];
    });

    setSelecionadas(mapa);
  }

  async function carregarTudo() {
    try {
      setLoading(true);
      await Promise.all([carregarCurso(), carregarDisciplinas(), carregarSemestres()]);
    } catch (error) {
      console.error("Erro ao carregar dados do curso:", error);
      mostrarFeedback("erro", t("errors.loadCourseData"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!cursoId || Number.isNaN(cursoId)) return;
    setEditandoCurso(new URLSearchParams(window.location.search).get("editar") === "1");
    carregarTudo();
  }, [cursoId]);

  async function salvarEdicaoCurso() {
    if (!curso) return;

    try {
      setSalvandoCurso(true);
      setFeedback("");
      setFeedbackTipo("");

      const res = await fetch("/api/admin/cursos", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: curso.id,
          nome: formCurso.nome,
          codigo: formCurso.codigo || null,
          descricao: formCurso.descricao || null,
          modalidadeCertificado: formCurso.modalidadeCertificado,
          organizacaoCurricular: formCurso.organizacaoCurricular,
          cursoObrigatorioIds: formCurso.cursoObrigatorioIds,
          quantidadeEtapas: formCurso.quantidadeSemestres ? Number(formCurso.quantidadeSemestres) : null,
          quantidadeSemestres: formCurso.quantidadeSemestres
            ? Number(formCurso.quantidadeSemestres)
            : null,
          valorMatricula: formCurso.valorMatricula
            ? Number(formCurso.valorMatricula)
            : null,
          permiteCursosAdicionais: formCurso.permiteCursosAdicionais,
          matriculaDiretaTurma: formCurso.matriculaDiretaTurma,
          disponivelComoAdicional: formCurso.disponivelComoAdicional,
          participaCombo: formCurso.participaCombo,
          valorMensalidadeCombo: formCurso.valorMensalidadeCombo || null,
          precosComboPorQuantidade: formCurso.precosComboPorQuantidade,
          valorSemanal: formCurso.valorSemanal || null,
          descontoMensalidadePercentual: formCurso.precoPorDisciplina ? null : formCurso.descontoMensalidadePercentual || null,
          regrasPrecoDisciplinas: formCurso.precoPorDisciplina ? { versao: 1, faixas: formCurso.faixasDisciplinas } : null,
          valorMensalidade: formCurso.valorMensalidade
            ? Number(formCurso.valorMensalidade)
            : null,
          quantidadeParcelas: formCurso.quantidadeParcelas
            ? Number(formCurso.quantidadeParcelas)
            : null,
          precoIntegral: formCurso.organizacaoCurricular === "LIVRE" ? null : formCurso.precoIntegral,
          planosPagamento: { versao: 1, planos: formCurso.planosPagamento },
          ativo: formCurso.ativo,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const chaveErro = typeof data.codigo === "string" ? `errors.${data.codigo}` : "";
        const mensagem = tca.has(`errors.${data.codigo}`) ? tca(`errors.${data.codigo}`) : tr.has(`errors.${data.codigo}`) ? tr(`errors.${data.codigo}`) : tp.has(`errors.${data.codigo}`) ? tp(`errors.${data.codigo}`) : td.has(`errors.${data.codigo}`) ? td(`errors.${data.codigo}`) : tl.has(`errors.${data.codigo}`) ? tl(`errors.${data.codigo}`) : typeof data.codigo === "string" && ti.has(data.codigo) ? ti(data.codigo) : chaveErro && t.has(chaveErro)
          ? t(chaveErro)
          : chaveErro && tc.has(chaveErro)
            ? tc(chaveErro)
            : typeof data.error === "string" && data.error.trim()
              ? data.error
              : t("errors.editCourse");
        throw new Error(mensagem);
      }

      await Promise.all([carregarCurso(), carregarSemestres()]);
      setEditandoCurso(false);
      mostrarFeedback(
        "sucesso",
        cursoRecebidoDaRede
          ? t("messages.localValuesUpdated")
          : curso.organizacaoCurricular !== formCurso.organizacaoCurricular
            ? to("updated")
            : t("messages.courseUpdated")
      );
    } catch (error: any) {
      console.error("Erro ao editar curso:", error);
      mostrarFeedback("erro", error?.message || t("errors.editCourse"));
    } finally {
      setSalvandoCurso(false);
    }
  }

  async function criarSemestre(e: React.FormEvent) {
    e.preventDefault();

    try {
      setCriandoSemestre(true);
      setFeedback("");
      setFeedbackTipo("");

      const res = await fetch("/api/admin/curso-etapas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          cursoId,
          numero: Number(novoSemestre.numero),
          titulo: novoSemestre.titulo || null,
          descricao: novoSemestre.descricao || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("Erro ao criar semestre:", data);
        throw new Error(t("errors.createSemester"));
      }

      setNovoSemestre({
        numero: "",
        titulo: "",
        descricao: "",
      });

      const semestreCriado: CursoSemestre = {
        ...data,
        disciplinas: Array.isArray(data?.disciplinas) ? data.disciplinas : [],
      };

      setSemestres((prev) => {
        const semDuplicado = prev.filter((s) => s.id !== semestreCriado.id);
        return [...semDuplicado, semestreCriado].sort((a, b) => a.numero - b.numero);
      });

      setSelecionadas((prev) => ({
        ...prev,
        [semestreCriado.id]: Array.isArray(semestreCriado.disciplinas)
          ? semestreCriado.disciplinas.map((d) => d.disciplinaId)
          : [],
      }));

      await carregarSemestres();
      mostrarFeedback("sucesso", t("messages.semesterCreated"));
    } catch (error: any) {
      console.error("Erro ao criar semestre:", error);
      mostrarFeedback("erro", error?.message || t("errors.createSemester"));
    } finally {
      setCriandoSemestre(false);
    }
  }

  async function excluirSemestre(semestre: CursoSemestre) {
    if (cursoRecebidoDaRede || excluindoSemestreId !== null ||
        salvandoSemestreId !== null || criandoSemestre) return;
    setExcluindoSemestreId(semestre.id);
    setErroExclusao(null);
    try {
      const res = await fetch("/api/admin/curso-etapas", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id: semestre.id, cursoId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const chave = `errors.${data.codigo}`;
        const base = te.has(chave) ? te(chave) : te("errors.DELETE_FAILED");
        const nomeTurma = data.codigo === "STAGE_IN_USE" && typeof data.detalhes?.turma?.nome === "string"
          ? data.detalhes.turma.nome : "";
        throw new Error(base + (nomeTurma ? " " + te("linkedClass", { nome: nomeTurma }) : ""));
      }
      setSemestres((prev) => prev.filter((s) => s.id !== semestre.id));
      setSelecionadas((prev) => {
        const proximo = { ...prev };
        delete proximo[semestre.id];
        return proximo;
      });
      setSemestresAbertos((prev) => {
        const proximo = { ...prev };
        delete proximo[semestre.id];
        return proximo;
      });
      mostrarFeedback("sucesso", te("deleted"));
    } catch (error: unknown) {
      setErroExclusao({ id: semestre.id, mensagem: error instanceof Error
        ? error.message : te("errors.DELETE_FAILED") });
    } finally {
      setExcluindoSemestreId(null);
      setEtapaParaExcluir(null);
    }
  }

  function toggleDisciplina(cursoSemestreId: number, disciplinaId: number) {
    const atuais = selecionadas[cursoSemestreId] || [];
    const existe = atuais.includes(disciplinaId);

    const atualizadas = existe
      ? atuais.filter((id) => id !== disciplinaId)
      : [...atuais, disciplinaId];

    setSelecionadas((prev) => ({
      ...prev,
      [cursoSemestreId]: atualizadas,
    }));
  }

  async function salvarDisciplinas(cursoSemestreId: number) {
    try {
      setSalvandoSemestreId(cursoSemestreId);
      setFeedback("");
      setFeedbackTipo("");

      const disciplinaIds = selecionadas[cursoSemestreId] || [];

      const res = await fetch("/api/admin/curso-etapa-disciplinas", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          cursoSemestreId,
          disciplinaIds,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(t("errors.saveSubjects"));
      }

      await carregarSemestres();
      mostrarFeedback(
        "sucesso",
        t("messages.subjectsSaved", {
          semester:
            semestres.find((s) => s.id === cursoSemestreId)?.numero ?? "",
        })
      );
    } catch (error: any) {
      console.error("Erro ao salvar disciplinas:", error);
      mostrarFeedback("erro", error?.message || t("errors.saveSubjects"));
    } finally {
      setSalvandoSemestreId(null);
    }
  }

  async function salvarCargaSemestre(semestre: CursoSemestre) {
    try {
      const cargaMinimaVazia =
        semestre.cargaMinima === "" ||
        semestre.cargaMinima === null ||
        semestre.cargaMinima === undefined;

      const cargaMaximaVazia =
        semestre.cargaMaxima === "" ||
        semestre.cargaMaxima === null ||
        semestre.cargaMaxima === undefined;

      if (cargaMinimaVazia || cargaMaximaVazia) {
        mostrarFeedback("erro", t("validation.workloadRequired"));
        return;
      }

      const cargaMinimaNumero = Number(semestre.cargaMinima);
      const cargaMaximaNumero = Number(semestre.cargaMaxima);

      if (
        !Number.isFinite(cargaMinimaNumero) ||
        !Number.isFinite(cargaMaximaNumero) ||
        cargaMinimaNumero <= 0 ||
        cargaMaximaNumero <= 0
      ) {
        mostrarFeedback("erro", t("validation.workloadPositive"));
        return;
      }

      if (cargaMinimaNumero > cargaMaximaNumero) {
        mostrarFeedback("erro", t("validation.workloadOrder"));
        return;
      }
      setSalvandoSemestreId(semestre.id);
      setFeedback("");
      setFeedbackTipo("");

      const res = await fetch("/api/admin/curso-etapas", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          id: semestre.id,
          cargaMinima: cargaMinimaNumero,
          cargaMaxima: cargaMaximaNumero,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(t("errors.saveWorkload"));
      }

      await carregarSemestres();

      mostrarFeedback("sucesso", t("messages.workloadSaved"));
    } catch (error: any) {
      console.error("Erro ao salvar carga horária:", error);
      mostrarFeedback("erro", error?.message || t("errors.saveWorkload"));
    } finally {
      setSalvandoSemestreId(null);
    }
  }

  const semestresOrdenados = useMemo(() => {
    return [...semestres].sort((a, b) => a.numero - b.numero);
  }, [semestres]);

  const cursoRecebidoDaRede =
    Boolean(curso?.publicacaoRedeDestino);

  const classeCampoAcademico =
    cursoRecebidoDaRede
      ? "cursor-not-allowed bg-slate-100 text-slate-500 opacity-80 dark:bg-slate-900 dark:text-slate-400"
      : "";

  if (loading) {
    return <p className="text-gray-500 dark:text-slate-400">{t("detail.loading")}</p>;
  }

  if (!curso) {
    return <p className="text-red-600 dark:text-red-300">{t("detail.notFound")}</p>;
  }

  return (
    <div className="space-y-8 text-slate-900 dark:text-slate-100">
      {feedback && (
        <div
          role={feedbackTipo === "erro" ? "alert" : "status"}
          className={`rounded-2xl border px-4 py-3 text-sm shadow-sm ${feedbackTipo === "sucesso"
            ? "border-green-200 bg-green-50 text-green-700"
            : "border-red-200 bg-red-50 text-red-700"
            }`}
        >
          {feedback}
        </div>
      )}

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            🎓 {t("detail.header.title")}
          </h1>
          <p className="text-gray-600 dark:text-slate-300">
            {t("detail.header.description")}
          </p>
        </div>

        <Link
          href="/admin/cursos"
          className="bg-gray-800 text-white px-4 py-2 rounded-lg"
        >
          {t("detail.header.backCourses")}
        </Link>
      </div>

      {!curso.matriculaDiretaTurma && <ConfiguracaoDisciplinasIncluidas key={curso.id} cursoId={curso.id} />}

      {cursoRecebidoDaRede && (
        <div className="rounded-2xl border border-blue-300 bg-blue-50 p-5 shadow-sm dark:border-blue-800 dark:bg-blue-950/30">
          <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-blue-950 dark:text-blue-100">
                  {t("detail.network.receivedTitle")}
                </h2>

                <span className="rounded-full border border-blue-300 bg-white px-3 py-1 text-xs font-bold text-blue-800 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200">
                  {t("detail.network.synced")}
                </span>
              </div>

              <p className="mt-2 text-sm leading-6 text-blue-900 dark:text-blue-200">
                {t.rich("detail.network.publishedBy", {
                  institution:
                    curso.publicacaoRedeDestino?.instituicaoOrigem?.nome ||
                    t("detail.network.otherInstitution"),
                  strong: (chunks) => <strong>{chunks}</strong>,
                })}
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-900 dark:text-blue-200">
                {t("detail.network.controlledByOrigin")}
              </p>

              <p className="mt-2 text-sm leading-6 text-blue-900 dark:text-blue-200">
                {t("detail.network.localConfiguration")}
              </p>
            </div>

            <div className="shrink-0 rounded-xl border border-blue-200 bg-white p-3 text-sm text-slate-700 dark:border-blue-800 dark:bg-slate-950 dark:text-slate-300">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t("detail.network.originCourse")}
              </p>

              <p className="mt-1 font-bold">
                {curso.publicacaoRedeDestino
                  ?.cursoOrigem?.nome ||
                  curso.nome}
              </p>

              <p className="mt-1 text-xs">
                {t("detail.network.originId")}:{" "}
                {curso.publicacaoRedeDestino
                  ?.cursoOrigemId}
              </p>
            </div>
          </div>
        </div>
      )}

      <div id="dados-curso" ref={dadosCursoRef} className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            {editandoCurso ? (
              <div className="space-y-4">
                {cursoRecebidoDaRede && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                    {t("detail.network.editRestriction")}
                  </div>
                )}
                <input
                  disabled={cursoRecebidoDaRede}
                  type="text"
                  value={formCurso.nome}
                  onChange={(e) =>
                    setFormCurso({ ...formCurso, nome: e.target.value })
                  }
                  className={`w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-2xl font-semibold text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${classeCampoAcademico}`}
                  placeholder={t("detail.courseForm.namePlaceholder")}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {t("common.code")}
                    </label>
                    <input
                      disabled={cursoRecebidoDaRede}
                      type="text"
                      value={formCurso.codigo}
                      onChange={(e) =>
                        setFormCurso({ ...formCurso, codigo: e.target.value })
                      }
                      className={`w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${classeCampoAcademico}`}
                      placeholder={t("detail.courseForm.examples.code")}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {t("common.modality")}
                    </label>

                    <select
                      disabled={cursoRecebidoDaRede}
                      value={formCurso.modalidadeCertificado}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          modalidadeCertificado:
                            e.target.value as ModalidadeCertificado,
                        })
                      }
                      className={`phanyx-curso-modalidade-select phanyx-course-native-select w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 ${classeCampoAcademico}`}
                    >
                      {OPCOES_MODALIDADE_CERTIFICADO.map((valor) => (
                        <option key={valor} value={valor}>
                          {t(`modalities.${valor}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <CamposRequisitosCursos cursos={cursosRequisitos} ids={formCurso.cursoObrigatorioIds} cursoAtualId={cursoId} disabled={cursoRecebidoDaRede} onChange={ids => setFormCurso(prev => ({ ...prev, cursoObrigatorioIds: ids }))} />

                  <Link href="/admin/matriculas/cursos-livres" className="font-semibold text-blue-700 underline dark:text-blue-300">{tl("title")}</Link>
          <OrganizacaoCursoSelect value={formCurso.organizacaoCurricular} disabled={cursoRecebidoDaRede} onChange={valor => setFormCurso({ ...formCurso, organizacaoCurricular: valor, ...(valor === "LIVRE" ? { quantidadeSemestres: "", valorMatricula: "0", quantidadeParcelas: "", precoPorDisciplina: false } : {}) })} />
                  {curso.organizacaoCurricular !== formCurso.organizacaoCurricular &&
                    curso.organizacaoCurricular !== "LIVRE" && formCurso.organizacaoCurricular !== "LIVRE" && (
                      <p role="status" className="md:col-span-2 rounded-lg border border-slate-300 p-3 text-sm text-slate-900 dark:text-slate-100">
                        {to("keepCurriculum")}
                      </p>
                    )}
                  <div hidden={curso.matriculaDiretaTurma || formCurso.organizacaoCurricular === "LIVRE"}>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {ta(formCurso.organizacaoCurricular === "ANUAL" ? "yearsCount" : "semestersCount")}
                    </label>
                    <input
                      disabled={cursoRecebidoDaRede || formCurso.organizacaoCurricular === "LIVRE"}
                      type="number"
                      min="0"
                      step="1"
                      aria-describedby="curso-semestres-ajuda"
                      value={formCurso.quantidadeSemestres}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          quantidadeSemestres: e.target.value,
                        })
                      }
                      className={`w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${classeCampoAcademico}`}
                      placeholder={t("detail.courseForm.examples.semesters")}
                    />
                    <p id="curso-semestres-ajuda" className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      {ta("quantityHelp")}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {t("common.enrollmentValue")}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      disabled={formCurso.organizacaoCurricular === "LIVRE"}
              value={formCurso.valorMatricula}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          valorMatricula: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                      placeholder={t("detail.courseForm.examples.enrollmentValue")}
                    />
                  </div>

                  <div hidden={formCurso.organizacaoCurricular === "LIVRE"}>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {formCurso.precoPorDisciplina ? tp("unitMonthlyLabel") : t("common.monthlyValue")}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      hidden={formCurso.organizacaoCurricular === "LIVRE"}
            value={formCurso.valorMensalidade}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          valorMensalidade: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                      placeholder={t("detail.courseForm.examples.monthlyValue")}
                    />
                  </div>

          {formCurso.organizacaoCurricular !== "LIVRE" && <CamposPrecoIntegralCurso
            preco={formCurso.precoIntegral}
            taxa={formCurso.valorMatricula}
            quantidadeParcelas={formCurso.quantidadeParcelas}
            onChange={precoIntegral => setFormCurso(prev => ({ ...prev, precoIntegral }))}
          />}
          {formCurso.organizacaoCurricular === "LIVRE" && <CamposCursoLivre valorSemanal={formCurso.valorSemanal} valorMensal={formCurso.valorMensalidade} onChangeMensal={valor => setFormCurso({ ...formCurso, valorMensalidade: valor })} onChange={valor => setFormCurso({ ...formCurso, valorSemanal: valor })} />}
                  {formCurso.organizacaoCurricular !== "LIVRE" && <CamposPrecoDisciplinas ativo={formCurso.precoPorDisciplina} faixas={formCurso.faixasDisciplinas} onChange={dados => setFormCurso(prev => ({ ...prev, precoPorDisciplina: dados.ativo ?? prev.precoPorDisciplina, faixasDisciplinas: dados.faixas ?? prev.faixasDisciplinas, ...(dados.ativo ? { participaCombo: false } : {}) }))} />}
          {curso.matriculaDiretaTurma ? <>
          <div className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-slate-900 dark:border-blue-800 dark:bg-slate-900 dark:text-slate-100">
            <label className="flex items-start gap-3 text-sm font-semibold">
              <input type="checkbox" className="mt-1" disabled={cursoRecebidoDaRede || formCurso.organizacaoCurricular === "LIVRE" || formCurso.precoPorDisciplina || Boolean(curso?.regrasSelecaoDisciplinas)}
                checked={formCurso.matriculaDiretaTurma}
                onChange={e => setFormCurso(anterior => ({ ...anterior, matriculaDiretaTurma: e.target.checked }))} />
              <span>Curso avulso sem grade — matrícula diretamente na turma</span>
            </label>
            <p className="mt-2 text-xs leading-5 text-slate-700 dark:text-slate-300">
              Para cursos sem disciplinas, como Balé ou Robótica. Antes da ativação, o servidor verifica
              a existência de disciplinas, turmas legadas e matrículas anteriores. Não altera históricos
              nem permite matrículas reais enquanto a liberação do sistema estiver desativada.
            </p>
          </div>
          </> : !cursoRecebidoDaRede && curso.organizacaoCurricular !== "LIVRE" && !curso.regrasPrecoDisciplinas && !curso.regrasSelecaoDisciplinas && <ModoMatriculaCurso id={cursoId}
            disabled={salvandoCurso || JSON.stringify(formCurso) !== formularioSalvoRef.current}
            edicoesPendentes={JSON.stringify(formCurso) !== formularioSalvoRef.current}
            onOcupadoChange={setConvertendoCurso}
            onConcluido={async () => { await Promise.all([carregarCurso(), carregarDisciplinas(), carregarSemestres()]); setEditandoCurso(false); setErroExclusao(null); setEtapaParaExcluir(null); }} />}
          <CamposCursosAdicionais permite={formCurso.permiteCursosAdicionais} disponivel={formCurso.disponivelComoAdicional} incompativel={formCurso.precoPorDisciplina || formCurso.organizacaoCurricular === "LIVRE" || Boolean(curso?.regrasSelecaoDisciplinas)} disabled={cursoRecebidoDaRede} onChange={dados => setFormCurso(prev => ({ ...prev, ...dados }))} />
          {!formCurso.precoPorDisciplina && <CamposDescontoMensalidade valorMensalidade={formCurso.valorMensalidade} percentual={formCurso.descontoMensalidadePercentual} onChange={valor => setFormCurso({ ...formCurso, descontoMensalidadePercentual: valor })} />}
          {!formCurso.precoPorDisciplina && <CamposComboCurso participaCombo={formCurso.participaCombo} valorMensalidadeCombo={formCurso.valorMensalidadeCombo} precosComboPorQuantidade={formCurso.precosComboPorQuantidade}
                    onChange={dados => setFormCurso(prev => ({ ...prev, ...dados }))} />}

                  <div hidden={formCurso.organizacaoCurricular === "LIVRE"}>
                    <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                      {t("common.installments")}
                    </label>
                    <input
                      type="number"
                      disabled={formCurso.organizacaoCurricular === "LIVRE"}
              value={formCurso.quantidadeParcelas}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          quantidadeParcelas: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
                      placeholder={t("detail.courseForm.examples.installments")}
                    />
                  </div>

                  <CamposPlanosPagamento planos={formCurso.planosPagamento} onChange={planosPagamento => setFormCurso(prev => ({...prev, planosPagamento}))} disabled={cursoRecebidoDaRede || formCurso.organizacaoCurricular === "LIVRE" || formCurso.precoPorDisciplina} />

                  <label className={`mt-6 flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 ${cursoRecebidoDaRede
                    ? "cursor-not-allowed bg-slate-100 text-slate-500 opacity-80 dark:bg-slate-900 dark:text-slate-400"
                    : ""
                    }`}>
                    <input
                      type="checkbox"
                      disabled={cursoRecebidoDaRede}
                      checked={formCurso.ativo}
                      onChange={(e) =>
                        setFormCurso({
                          ...formCurso,
                          ativo: e.target.checked,
                        })
                      }
                    />
                    {t("detail.courseForm.activeCourse")}
                  </label>
                </div>

                <textarea
                  disabled={cursoRecebidoDaRede}
                  value={formCurso.descricao}
                  onChange={(e) =>
                    setFormCurso({ ...formCurso, descricao: e.target.value })
                  }
                  className={`w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${classeCampoAcademico}`}
                  rows={4}
                  placeholder={t("detail.courseForm.descriptionPlaceholder")}
                />

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={salvarEdicaoCurso}
                    disabled={salvandoCurso || convertendoCurso}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                  >
                    {salvandoCurso
                      ? t("common.saving")
                      : cursoRecebidoDaRede
                        ? t("detail.courseForm.saveLocalValues")
                        : t("detail.courseForm.saveChanges")}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditandoCurso(false)}
                    className="rounded-lg bg-gray-200 px-4 py-2 text-gray-800 hover:bg-gray-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                  >
                    {t("common.cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditandoCurso(true)}
                  className="text-left"
                >
                  <h2 className="text-2xl font-semibold text-gray-900 hover:text-blue-700 dark:text-white dark:hover:text-blue-300">
                    {curso.nome}
                  </h2>
                </button>

                <div className="mt-3 space-y-1 text-sm text-gray-700 dark:text-slate-300">
                  <p>{t("common.code")}: {curso.codigo || t("common.notInformed")}</p>

                  <p>
                    {t("common.modality")}:{" "}
                    {t(`modalities.${curso.modalidadeCertificado || "GERAL"}`)}
                  </p>

                  <p>{t("common.description")}: {curso.descricao || t("common.notInformedFeminine")}</p>
                  {Boolean(curso.requisitosConjuntos?.length) && <p>{tr("requires")}: {curso.requisitosConjuntos!.map(r => r.cursoObrigatorio.nome).join(", ")}</p>}
                  {curso.matriculaDiretaTurma ? <ResumoModoSemGrade /> : <>
                  <p>
                    {curso.organizacaoCurricular === "LIVRE" ? ta("organization") : t("detail.courseInfo.expectedSemesters")}:{" "}
                    {curso.organizacaoCurricular === "LIVRE" ? "" : `${curso.quantidadeEtapas ?? curso.quantidadeSemestres ?? t("common.notInformed")} · `}{ta(curso.organizacaoCurricular === "LIVRE" ? "LIVRE" : curso.organizacaoCurricular === "ANUAL" ? "ANUAL" : "SEMESTRAL")}
                  </p>
                  </>}
                  <p>
                    {t("common.enrollmentValue")}:{" "}
                    {curso.valorMatricula != null
                      ? formatarMoeda(curso.valorMatricula, locale)
                      : t("common.notInformed")}
                  </p>
                  {curso.organizacaoCurricular === "LIVRE" ? <><ResumoPrecosCursoLivre valorSemanal={curso.valorSemanal} valorMensal={curso.valorMensalidade} /><ResumoDescontoMensalidade valorMensalidade={curso.valorMensalidade} percentual={curso.descontoMensalidadePercentual} livre /></> : <>
<p>
                    {curso.regrasPrecoDisciplinas ? tp("unitMonthlyLabel") : t("common.monthlyValue")}:{" "}
                    {curso.valorMensalidade != null
                      ? formatarMoeda(curso.valorMensalidade, locale)
                      : t("common.notInformed")}
                  </p>
                  <ResumoPrecoIntegralCurso preco={curso.precoIntegral} taxa={curso.valorMatricula} />
                  <ResumoDescontoMensalidade valorMensalidade={curso.valorMensalidade} percentual={curso.descontoMensalidadePercentual} />
<p>
                    {t("common.installments")}:{" "}
                    {curso.quantidadeParcelas != null
                      ? curso.quantidadeParcelas
                      : t("common.notInformed")}
                  </p>
</>}
<p>{t("common.status")}: {curso.ativo ? t("status.active") : t("status.inactive")}</p>
<p className="text-sm">Matrícula: {curso.matriculaDiretaTurma ? "Direto na turma (sem disciplinas)" : "Grade curricular tradicional"}</p>
                </div>
              </>
            )}
          </div>

          {!editandoCurso ? (
            <button
              type="button"
              onClick={() => setEditandoCurso(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg"
            >
              {cursoRecebidoDaRede
                ? t("detail.courseForm.configureLocalValues")
                : t("detail.courseForm.editCourse")}
            </button>
          ) : null}
        </div>
      </div>

      {curso.matriculaDiretaTurma && !cursoRecebidoDaRede && !editandoCurso && <OptativasCursoAvulso key={cursoId} cursoId={cursoId} />}

      {!curso.matriculaDiretaTurma && <>
      {curso.organizacaoCurricular === "LIVRE" && (
        <div className="rounded-xl border border-slate-300 p-5 text-slate-900 dark:text-white">
          <p>{tl("courseHelp")}</p>
          <p className="mt-2 text-sm">{tl("optionalStagesHelp")}</p>
        </div>
      )}
      {cursoRecebidoDaRede ? (
        <div className="rounded-xl border border-slate-300 bg-slate-50 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/60">
          <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {t("detail.network.academicStructureReceived")}
          </h3>

          <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">
            {t("detail.network.academicStructureHelp")}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-xl font-semibold mb-4">+ {t("detail.semesters.addTitle")}</h3>

          <form
            onSubmit={criarSemestre}
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              type="number"
              placeholder={t("detail.semesters.numberPlaceholder")}
              min="1"
              step="1"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              value={novoSemestre.numero}
              onChange={(e) =>
                setNovoSemestre({ ...novoSemestre, numero: e.target.value })
              }
              required
            />

            <input
              type="text"
              placeholder={t("detail.semesters.titlePlaceholder")}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              value={novoSemestre.titulo}
              onChange={(e) =>
                setNovoSemestre({ ...novoSemestre, titulo: e.target.value })
              }
            />

            <input
              type="text"
              placeholder={t("detail.semesters.descriptionPlaceholder")}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
              value={novoSemestre.descricao}
              onChange={(e) =>
                setNovoSemestre({ ...novoSemestre, descricao: e.target.value })
              }
            />

            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={criandoSemestre || excluindoSemestreId !== null}
                className="bg-purple-600 text-white px-5 py-2 rounded-lg disabled:opacity-50"
              >
                {criandoSemestre ? t("common.adding") : t("detail.semesters.addButton")}
              </button>
            </div>
          </form>
        </div>
      )}

      {semestresOrdenados.length === 0 ? (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-6 dark:border-yellow-900 dark:bg-yellow-950/40">
          <p className="text-yellow-800 dark:text-yellow-200">
            {t("detail.semesters.none")}
          </p>
        </div>
      ) : (
        semestresOrdenados.map((semestre) => {
          const idsSelecionados = selecionadas[semestre.id] || [];
          const pendentes = curso?.organizacaoCurricular === "SEMESTRAL" &&
            !curso.matriculaDiretaTurma
            ? disciplinasPendentesDaEtapa(
                disciplinas, semestres, curso.id, semestre.id
              )
            : [];

          return (
            <div
              key={semestre.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setSemestresAbertos((prev) => ({
                      ...prev,
                      [semestre.id]: !prev[semestre.id],
                    }))
                  }
                  aria-expanded={Boolean(semestresAbertos[semestre.id])}
                  className="flex min-w-0 flex-1 items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-left dark:border-slate-700 dark:bg-slate-950"
                >
                  <span className="font-bold text-gray-900 dark:text-white">
                    {t("detail.semesters.semesterLabel", { number: semestre.numero })}
                    {semestre.titulo ? ` - ${semestre.titulo}` : ""}
                  </span>

                  <span className="text-sm text-gray-500 dark:text-slate-400">
                    {semestresAbertos[semestre.id] ? t("common.closeWithArrow") : t("common.openWithArrow")}
                  </span>
                </button>
                {!cursoRecebidoDaRede && (
                  <button
                    type="button"
                    onClick={() => setEtapaParaExcluir(semestre)}
                    disabled={excluindoSemestreId !== null || salvandoSemestreId !== null || criandoSemestre}
                    aria-label={te("deleteNamed", { number: semestre.numero, title: semestre.titulo || "" })}
                    className="phanyx-delete-stage shrink-0 rounded-lg px-4 py-2 text-sm font-semibold disabled:cursor-wait disabled:opacity-60"
                  >
                    {excluindoSemestreId === semestre.id ? te("deleting") : te("delete")}
                  </button>
                )}
              </div>
              {erroExclusao?.id === semestre.id && (
                <p role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100">
                  {erroExclusao.mensagem}
                </p>
              )}
              {erroExclusao?.id === semestre.id && !cursoRecebidoDaRede && <AtalhoCursoSemGrade onClick={() => {
                setEditandoCurso(true);
                requestAnimationFrame(() => document.getElementById("modo-matricula-curso")?.scrollIntoView({ block: "start" }));
              }} />}
              {semestresAbertos[semestre.id] && (
                <>
                  <div className="mb-4">
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">

                      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">

                        <div>
                          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                            {t("detail.semesters.minimumWorkload")}
                          </label>
                          <input
                            type="number"
                            disabled={cursoRecebidoDaRede}
                            placeholder={t("detail.semesters.examples.minimumWorkload")}
                            className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${cursoRecebidoDaRede
                              ? "cursor-not-allowed bg-slate-100 opacity-80 dark:bg-slate-900"
                              : ""
                              }`}
                            value={(semestre as any).cargaMinima ?? ""}
                            onChange={(e) => {
                              const valor = e.target.value;

                              setSemestres((prev) =>
                                prev.map((s) =>
                                  s.id === semestre.id
                                    ? { ...s, cargaMinima: valor }
                                    : s
                                )
                              );
                            }}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm font-medium text-gray-700 dark:text-slate-300">
                            {t("detail.semesters.maximumWorkload")}
                          </label>
                          <input
                            type="number"
                            disabled={cursoRecebidoDaRede}
                            placeholder={t("detail.semesters.examples.maximumWorkload")}
                            className={`w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${cursoRecebidoDaRede
                              ? "cursor-not-allowed bg-slate-100 opacity-80 dark:bg-slate-900"
                              : ""
                              }`}
                            value={(semestre as any).cargaMaxima ?? ""}
                            onChange={(e) => {
                              const valor = e.target.value;

                              setSemestres((prev) =>
                                prev.map((s) =>
                                  s.id === semestre.id
                                    ? { ...s, cargaMaxima: valor }
                                    : s
                                )
                              );
                            }}
                          />
                        </div>

                      </div>

                      {t("detail.semesters.semesterLabel", { number: semestre.numero })}
                      {semestre.titulo ? ` - ${semestre.titulo}` : ""}
                    </h3>

                    {semestre.descricao ? (
                      <p className="mt-1 text-sm text-gray-600 dark:text-slate-300">
                        {semestre.descricao}
                      </p>
                    ) : null}
                  </div>

                  <div className="mb-5">
                    <h4 className="mb-2 text-sm font-semibold text-gray-700 dark:text-slate-300">
                      {t("detail.subjects.linkedTitle")}
                    </h4>

                    {semestre.disciplinas.length === 0 ? (
                      <p className="text-sm text-gray-500 dark:text-slate-400">
                        {t("detail.subjects.noneLinked")}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {semestre.disciplinas.map((item) => (
                          <span
                            key={item.id}
                            className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-800 dark:bg-green-950/50 dark:text-green-200"
                          >
                            {item.disciplina.nome}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {!cursoRecebidoDaRede && pendentes.length > 0 && (
                    <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
                      <h4 className="font-semibold">
                        {tg("title")}
                      </h4>
                      <p className="mt-2 text-sm">
                        {tg("description", { count: pendentes.length })}
                      </p>
                      <ul className="my-3 list-disc space-y-1 pl-5 text-sm">
                        {pendentes.map(d => (
                          <li key={d.id}>{d.nome}</li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        disabled={salvandoSemestreId !== null || excluindoSemestreId !== null}
                        onClick={() => setSelecionadas(prev => ({
                          ...prev,
                          [semestre.id]: adicionarPendenciasGrade(
                            prev[semestre.id] || [],
                            pendentes.map(d => d.id)
                          ),
                        }))}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {tg("select")}
                      </button>
                      <p className="mt-3 text-xs">
                        {tg("review")}
                      </p>
                    </div>
                  )}

                  {disciplinas.length === 0 ? (
                    <p className="text-gray-500 dark:text-slate-400">{t("detail.subjects.noneRegistered")}</p>
                  ) : (
                    <>
                      {cursoRecebidoDaRede && (
                        <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-200">
                          {t("detail.subjects.readOnlyNetwork")}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {disciplinas.map((disciplina) => {
                          const marcada = idsSelecionados.includes(disciplina.id);

                          return (
                            <button
                              key={disciplina.id}
                              type="button"
                              disabled={cursoRecebidoDaRede}
                              onClick={() => {
                                if (cursoRecebidoDaRede) {
                                  return;
                                }

                                toggleDisciplina(
                                  semestre.id,
                                  disciplina.id
                                );
                              }}
                              className={`text-left border rounded-lg p-3 transition select-none ${cursoRecebidoDaRede
                                  ? "cursor-default opacity-80"
                                  : "cursor-pointer"
                                } ${marcada
                                  ? "border-blue-500 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/50"
                                  : "border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-blue-700 dark:hover:bg-blue-950/30"
                                }`}
                            >
                              <div className="flex items-start gap-3">
                                <input
                                  type="checkbox"
                                  checked={marcada}
                                  readOnly
                                  className="mt-1 pointer-events-none"
                                />

                                <div>
                                  <p className="font-medium text-gray-900 dark:text-slate-100">
                                    {disciplina.nome}
                                  </p>
                                  <p className="text-sm text-gray-500 dark:text-slate-400">
                                    {t("common.code")}: {disciplina.codigo || t("common.notInformed")}
                                  </p>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4">
                        {!cursoRecebidoDaRede && (
                          <div className="mt-4">
                            <button
                              type="button"
                              onClick={() => salvarDisciplinas(semestre.id)}
                              disabled={salvandoSemestreId === semestre.id || excluindoSemestreId !== null}
                              className="bg-blue-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                            >
                              {salvandoSemestreId === semestre.id
                                ? t("common.saving")
                                : t("detail.subjects.updateSemester", {
                                    number: semestre.numero,
                                  })}
                            </button>

                            <button
                              type="button"
                              onClick={() => salvarCargaSemestre(semestre)}
                              disabled={salvandoSemestreId === semestre.id || excluindoSemestreId !== null}
                              className="ml-2 bg-green-600 text-white px-4 py-2 rounded-lg disabled:opacity-50"
                            >
                              {salvandoSemestreId === semestre.id ? t("common.saving") : t("detail.semesters.saveWorkload")}
                            </button>
                          </div>
                        )}

                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          );
        })
      )}
      </>}
      <PhanyxConfirmModal
        aberto={etapaParaExcluir !== null}
        titulo={te("delete")}
        mensagem={etapaParaExcluir ? te("confirm", { stage: `${ta(curso?.organizacaoCurricular === "ANUAL" ? "year" : "semester")} ${etapaParaExcluir.numero}${etapaParaExcluir.titulo ? ` — ${etapaParaExcluir.titulo}` : ""}` }) : ""}
        textoConfirmar={te("delete")}
        textoCancelar={t("common.cancel")}
        textoCarregando={te("deleting")}
        carregando={excluindoSemestreId !== null}
        tipo="perigo"
        onConfirmar={() => { if (etapaParaExcluir) void excluirSemestre(etapaParaExcluir); }}
        onCancelar={() => { if (excluindoSemestreId === null) setEtapaParaExcluir(null); }}
      />
      <style jsx global>{`
        html[data-theme] main button.phanyx-delete-stage {
          background-color: #b91c1c !important;
          color: #ffffff !important;
          -webkit-text-fill-color: #ffffff !important;
          border: 1px solid #fca5a5;
        }
        html[data-theme] main button.phanyx-delete-stage:hover:not(:disabled) {
          background-color: #991b1b !important;
        }
        html[data-theme] main button.phanyx-delete-stage:focus-visible {
          outline: 3px solid #f87171;
          outline-offset: 3px;
        }

        html[data-theme-choice="system"][data-theme="dark"]
          .phanyx-course-native-select,
        html[data-theme-choice="system"][data-theme="dark"]
          .phanyx-course-native-select option,
        html[data-theme="system"].dark
          .phanyx-course-native-select,
        html[data-theme="system"].dark
          .phanyx-course-native-select option {
          background-color: #18181b !important;
          color: #fafafa !important;
        }

        html[data-theme-choice="system"][data-theme="light"]
          .phanyx-course-native-select,
        html[data-theme-choice="system"][data-theme="light"]
          .phanyx-course-native-select option,
        html[data-theme="system"]:not(.dark)
          .phanyx-course-native-select,
        html[data-theme="system"]:not(.dark)
          .phanyx-course-native-select option {
          background-color: #ffffff !important;
          color: #0f172a !important;
        }
      `}</style>

    </div>
  );
}
