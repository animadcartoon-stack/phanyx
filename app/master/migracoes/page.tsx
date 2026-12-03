"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Solicitacao = {
  id: string;
  cnpj: string;
  nomeInstituicao: string;
  emailContato: string;
  sistemaAnterior: string;
  status: string;
  comprovanteChave?: string | null;
  motivoDecisao?: string | null;
  descontoPercentual: string | number;
  quantidadeMensalidades: number;
  createdAt: string;
  adesaoInstituicaoId?: string | null;
  conviteExpiraEm?: string | null;
  conviteUsadoEm?: string | null;
  ultimoErroSincronizacao?: string | null;
};
type Decisao = { id: string; nome: string; decisao: "APROVAR" | "REPROVAR" };
const camposElegiveis = ["base", "alunos", "polos"] as const;
const rotulosElegibilidade = { base: "Mensalidade base", alunos: "Alunos ativos", polos: "Polos excedentes" };
const vazio = { nomeInstituicao: "", cnpj: "", emailContato: "", sistemaAnterior: "", comprovanteChave: "" };

export default function MasterMigracoesPage() {
  const [registros, setRegistros] = useState<Solicitacao[]>([]);
  const [novo, setNovo] = useState(vazio);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [erro, setErro] = useState("");
  const [decisao, setDecisao] = useState<Decisao | null>(null);
  const [motivo, setMotivo] = useState("");
  const [referencia, setReferencia] = useState("");
  const [ativacao, setAtivacao] = useState<{id:string;nome:string}|null>(null);
  const [elegiveis, setElegiveis] = useState({base:true,alunos:true,polos:false});
  const [automacaoHabilitada, setAutomacaoHabilitada] = useState(false);
  const [convite, setConvite] = useState<{ id: string; nome: string } | null>(null);
  const [planoConvite, setPlanoConvite] = useState("PROFISSIONAL");
  const [unidadesIncluidas, setUnidadesIncluidas] = useState("");
  const [valorPoloExtra, setValorPoloExtra] = useState("");
  const [linkConvite, setLinkConvite] = useState("");
  const [expiracaoConvite, setExpiracaoConvite] = useState("");

  async function atualizar() {
    setCarregando(true);
    try {
      const resp = await fetch("/api/master/migracoes", { cache: "no-store", credentials: "same-origin" });
      const dados = await resp.json();
      if (!resp.ok) throw new Error(dados.error || "Não foi possível carregar solicitações.");
      setRegistros(dados.registros || []);
      setAutomacaoHabilitada(dados.automacaoHabilitada === true);
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível atualizar."); }
    finally { setCarregando(false); }
  }
  useEffect(() => { void atualizar(); }, []);

  useEffect(() => {
    if (convite) document.getElementById("convite-adesao-migracao")?.scrollIntoView({ block: "start" });
  }, [convite]);

  async function cadastrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    setErro(""); setFeedback(""); setEnviando(true);
    try {
      const resp = await fetch("/api/master/migracoes", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(novo),
      });
      const dados = await resp.json();
      if (!resp.ok) throw new Error(dados.error || "Erro no cadastro.");
      setNovo(vazio);
      setFeedback("Solicitação registrada como pendente. Nenhuma cobrança foi alterada.");
      await atualizar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível cadastrar."); }
    finally { setEnviando(false); }
  }

  async function registrarDecisao() {
    if (!decisao || enviando) return;
    setErro(""); setFeedback(""); setEnviando(true);
    try {
      const resp = await fetch(`/api/master/migracoes/${encodeURIComponent(decisao.id)}`, {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisao: decisao.decisao, motivoDecisao: motivo, comprovanteChave: referencia }),
      });
      const dados = await resp.json();
      if (!resp.ok) throw new Error(dados.error || "Erro na decisão.");
      setFeedback("Decisão registrada. A aprovação ainda NÃO alterou a assinatura no Asaas.");
      setDecisao(null); setMotivo(""); setReferencia("");
      await atualizar();
    } catch (e) { setErro(e instanceof Error ? e.message : "Não foi possível registrar a decisão."); }
    finally { setEnviando(false); }
  }

  async function ativarPromocao() {
    if(!ativacao || enviando) return;
    setEnviando(true); setErro(""); setFeedback("");
    try {
      const resp=await fetch(`/api/master/migracoes/${encodeURIComponent(ativacao.id)}/ativar`,{
        method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({itensElegiveis:elegiveis}),
      });
      const data=await resp.json();
      if(!resp.ok) throw new Error(data.error || "Não foi possível ativar a promoção.");
      setFeedback("Benefício ativado; cobrança conciliada no ambiente financeiro autorizado.");
      setAtivacao(null); await atualizar();
    } catch(e) { setErro(e instanceof Error?e.message:"Falha na ativação da promoção."); }
    finally { setEnviando(false); }
  }

  async function gerarConvite(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!convite || enviando) return;
    setEnviando(true);
    setErro("");
    setFeedback("");
    setLinkConvite("");
    try {
      const resposta = await fetch(`/api/master/migracoes/${encodeURIComponent(convite.id)}/convite`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...elegiveis,
          plano: planoConvite,
          ...(planoConvite === "ENTERPRISE" ? {
            unidadesIncluidas: Number(unidadesIncluidas),
            unidadeExtraCentavos: Math.round(Number(valorPoloExtra) * 100),
          } : {}),
        }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.error || "Não foi possível gerar o convite.");
      setLinkConvite(new URL(dados.caminho, window.location.origin).href);
      setExpiracaoConvite(dados.expiraEm);
      await atualizar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o convite.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 text-slate-900 dark:text-slate-100 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/master" className="text-sm text-blue-700 underline dark:text-blue-300">Voltar ao painel Master</Link>
          <h1 className="mt-3 text-3xl font-extrabold">Migração de instituições — PHANYX</h1>
          <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-300">Analise solicitações, gere convites de adesão e acompanhe a sincronização das cobranças promocionais.</p>
        </div>
        <button type="button" onClick={() => void atualizar()} disabled={carregando} className="rounded-xl border border-slate-300 px-4 py-2 font-semibold dark:border-slate-600">Atualizar</button>
      </div>

      {!carregando && !automacaoHabilitada && (
        <p role="status" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
          A adesão promocional está desativada neste ambiente. Você pode registrar e analisar solicitações.
        </p>
      )}
      {feedback && <p role="status" className="mb-5 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-emerald-900">{feedback}</p>}
      {erro && <p role="alert" className="mb-5 rounded-lg border border-red-300 bg-red-50 p-3 text-red-800">{erro}</p>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-2 text-xl font-bold">Registrar solicitação recebida</h2>
        <p className="mb-4 text-sm text-slate-500">Cadastro interno da equipe. Não é um formulário público e não realiza descontos nem cobranças.</p>
        <form onSubmit={cadastrar} className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Instituição
            <input required maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" value={novo.nomeInstituicao} onChange={e=>setNovo(x=>({...x,nomeInstituicao:e.target.value}))}/>
          </label>
          <label className="block text-sm font-semibold">CNPJ
            <input required inputMode="numeric" maxLength={18} placeholder="00.000.000/0000-00" className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" value={novo.cnpj} onChange={e=>setNovo(x=>({...x,cnpj:e.target.value}))}/>
          </label>
          <label className="block text-sm font-semibold">E-mail de contato
            <input required type="email" maxLength={200} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" value={novo.emailContato} onChange={e=>setNovo(x=>({...x,emailContato:e.target.value}))}/>
          </label>
          <label className="block text-sm font-semibold">Sistema utilizado anteriormente
            <input required maxLength={160} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" value={novo.sistemaAnterior} onChange={e=>setNovo(x=>({...x,sistemaAnterior:e.target.value}))}/>
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">Chave privada do comprovante (opcional)
            <input maxLength={500} placeholder="migracoes/referencia-interna" className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" value={novo.comprovanteChave} onChange={e=>setNovo(x=>({...x,comprovanteChave:e.target.value}))}/>
            <span className="mt-1 block font-normal text-slate-500">Informe apenas uma referência de arquivo já guardado em armazenamento privado. Não coloque URLs públicas, CPF de alunos ou senhas.</span>
          </label>
          <button type="submit" disabled={enviando} className="rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-50 sm:col-span-2">{enviando ? "Registrando..." : "Registrar pedido para análise"}</button>
        </form>
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-xl font-bold">Solicitações cadastradas</h2>
        {carregando ? <p>Carregando...</p> : registros.length === 0 ? <p className="text-slate-500">Nenhuma solicitação encontrada.</p> : (
          <div className="space-y-4">
            {registros.map(item => (
              <article key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="font-bold">{item.nomeInstituicao}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">CNPJ: {item.cnpj} · Anterior: {item.sistemaAnterior}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{item.emailContato}</p>
                    <p className="text-xs text-slate-500">Comprovante: {item.comprovanteChave ? "referência registrada" : "pendente"} · Criado em {new Date(item.createdAt).toLocaleDateString("pt-BR")}</p>
                  </div>
                  <div className="space-y-2 text-right">
                    <p className="font-semibold">{item.status}</p>
                    <p className="text-xs text-slate-500">{String(item.descontoPercentual)}% · {item.quantidadeMensalidades} parcelas</p>
                    {item.ultimoErroSincronizacao && <p className="max-w-sm text-sm text-red-700 dark:text-red-300">{item.ultimoErroSincronizacao}</p>}
                    {item.status === "APROVADA" && item.conviteUsadoEm && (
                      <p className="text-sm text-amber-700 dark:text-amber-300">Adesão em processamento ou revisão. Referência {item.adesaoInstituicaoId}</p>
                    )}
                    {item.status === "APROVADA" && !item.conviteUsadoEm && automacaoHabilitada && (
                      <div className="flex flex-wrap justify-end gap-2">
                        <button type="button" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white" onClick={() => {
                          setAtivacao(null);
                          setConvite({ id: item.id, nome: item.nomeInstituicao });
                          setLinkConvite("");
                          setElegiveis({ base: true, alunos: true, polos: true });
                        }}>{item.conviteExpiraEm ? "Gerar novo convite" : "Gerar convite de adesão"}</button>
                        <button type="button" className="rounded-lg border border-blue-500 px-3 py-2 text-sm font-semibold text-blue-700 dark:text-blue-300" onClick={() => {
                          setConvite(null);
                          setAtivacao({ id: item.id, nome: item.nomeInstituicao });
                          setElegiveis({ base: true, alunos: true, polos: false });
                        }}>Vincular adesão existente</button>
                      </div>
                    )}
                    {item.status === "PENDENTE" && <div className="flex gap-2">
                      <button type="button" className="rounded-lg border border-emerald-500 px-3 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300" onClick={()=>{setDecisao({id:item.id,nome:item.nomeInstituicao,decisao:"APROVAR"});setReferencia(item.comprovanteChave || "");setMotivo("");}}>Analisar aprovação</button>
                      <button type="button" className="rounded-lg border border-red-400 px-3 py-2 text-sm font-semibold text-red-700 dark:text-red-300" onClick={()=>{setDecisao({id:item.id,nome:item.nomeInstituicao,decisao:"REPROVAR"});setReferencia(item.comprovanteChave || "");setMotivo("");}}>Analisar recusa</button>
                    </div>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {convite && (
        <section id="convite-adesao-migracao" className="mt-6 scroll-mt-24 rounded-2xl border-2 border-blue-400 bg-white p-6 dark:bg-slate-900" aria-label="Convite de migração">
          <h2 className="text-xl font-bold">Convite de adesão para {convite.nome}</h2>
          <p className="mt-2 text-sm">Selecione as condições da proposta comercial. O link é válido por 14 dias e aceito uma vez, com o CNPJ e o e-mail aprovados.</p>
          <form onSubmit={gerarConvite} className="mt-4 grid gap-4 text-sm">
            <label>Plano contratado
              <select value={planoConvite} onChange={evento => setPlanoConvite(evento.target.value)} className="ml-2 rounded-lg border border-slate-400 bg-white p-2 text-slate-900">
                <option value="ESSENCIAL">Essencial</option>
                <option value="PROFISSIONAL">Profissional</option>
                <option value="ENTERPRISE">Enterprise</option>
              </select>
            </label>
            {planoConvite === "ENTERPRISE" && (
              <div className="flex flex-wrap gap-4">
                <label>Polos incluídos no contrato
                  <input type="number" required min={1} step={1} value={unidadesIncluidas} onChange={evento => setUnidadesIncluidas(evento.target.value)} className="ml-2 w-24 rounded-lg border border-slate-400 bg-white p-2 text-slate-900"/>
                </label>
                <label>Valor mensal por polo excedente (R$)
                  <input type="number" required min={0} step={0.01} value={valorPoloExtra} onChange={evento => setValorPoloExtra(evento.target.value)} className="ml-2 w-32 rounded-lg border border-slate-400 bg-white p-2 text-slate-900"/>
                </label>
              </div>
            )}
            <fieldset className="flex flex-wrap gap-4">
              <legend className="mb-2 font-semibold">Itens que recebem o desconto</legend>
              {camposElegiveis.map(campo => <label key={campo} className="flex items-center gap-2">
                <input type="checkbox" checked={elegiveis[campo]} onChange={evento => setElegiveis(atual => ({ ...atual, [campo]: evento.target.checked }))}/>
                {rotulosElegibilidade[campo]}
              </label>)}
            </fieldset>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={enviando || linkConvite !== "" || !Object.values(elegiveis).some(Boolean)} className="rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-50">Gerar link privado</button>
              <button type="button" disabled={enviando} className="rounded-xl border px-5 py-3" onClick={() => setConvite(null)}>Fechar</button>
            </div>
          </form>
          {linkConvite && (
            <div className="mt-4 grid gap-2">
              <label className="text-sm font-bold" htmlFor="link-convite-migracao">Link para enviar ao contato aprovado</label>
              <input id="link-convite-migracao" readOnly value={linkConvite} onFocus={evento => evento.target.select()} className="w-full rounded-lg border border-slate-400 bg-white p-2 text-sm text-slate-900"/>
              <p className="text-sm">Válido até {new Date(expiracaoConvite).toLocaleDateString("pt-BR")}.</p>
            </div>
          )}
        </section>
      )}

      {ativacao && <section className="mt-6 rounded-2xl border-2 border-blue-400 bg-white p-6 dark:bg-slate-900" aria-label="Ativação promocional">
        <h2 className="text-xl font-bold">Ativar promoção na assinatura Asaas: {ativacao.nome}</h2>
        <p className="mt-2 text-sm">Exige adesão existente com CNPJ e e-mail aprovados. Esta ação altera cobranças apenas se o ambiente financeiro estiver explicitamente autorizado.</p>
        <div className="mt-4 grid gap-3 text-sm">
          {(["base","alunos","polos"] as const).map((k)=><label key={k} className="flex items-center gap-2"><input type="checkbox" checked={elegiveis[k]} onChange={e=>setElegiveis(v=>({...v,[k]:e.target.checked}))}/>{k==="base"?"Mensalidade base":k==="alunos"?"Alunos ativos":"Unidades adicionais"}</label>)}
        </div>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={enviando || !Object.values(elegiveis).some(Boolean)} className="rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-50" onClick={()=>void ativarPromocao()}>{enviando?"Conciliando...":"Confirmar ativação"}</button>
          <button type="button" disabled={enviando} className="rounded-xl border px-5 py-3" onClick={()=>setAtivacao(null)}>Cancelar</button>
        </div>
      </section>}

      {decisao && <section className="mt-6 rounded-2xl border-2 border-blue-400 bg-white p-6 dark:bg-slate-900" aria-label="Confirmar decisão comercial">
        <h2 className="text-xl font-bold">{decisao.decisao === "APROVAR" ? "Revisar aprovação" : "Revisar recusa"}: {decisao.nome}</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Confirme somente depois de verificar a documentação. O registro não muda cobranças no Asaas.</p>
        <label className="mt-4 block text-sm font-semibold">Justificativa (obrigatória)
          <textarea rows={3} value={motivo} onChange={e=>setMotivo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" maxLength={2000} />
        </label>
        <label className="mt-4 block text-sm font-semibold">Referência privada do comprovante (obrigatória para aprovação)
          <input value={referencia} onChange={e=>setReferencia(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900" maxLength={500} />
        </label>
        <div className="mt-4 flex gap-3">
          <button type="button" disabled={enviando || motivo.trim().length < 10 || (decisao.decisao === "APROVAR" && !referencia.trim())} onClick={()=>void registrarDecisao()} className="rounded-xl bg-blue-700 px-5 py-3 font-bold text-white disabled:opacity-50">{enviando ? "Salvando..." : "Confirmar decisão"}</button>
          <button type="button" disabled={enviando} onClick={()=>setDecisao(null)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold">Cancelar</button>
        </div>
      </section>}
    </main>
  );
}
