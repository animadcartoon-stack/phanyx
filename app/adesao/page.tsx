"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

export const dynamic = "force-dynamic";

type Plano = "ESSENCIAL" | "PROFISSIONAL" | "ENTERPRISE";
type FormaPagamento = "CREDIT_CARD" | "PIX" | "BOLETO";

const TRIAL_PADRAO_DIAS = 60;

function getValorPlano(plano: string) {
  const p = plano.toUpperCase();

  if (p === "ESSENCIAL") return "R$ 49,00";
  if (p === "PROFISSIONAL") return "R$ 99,00";
  if (p === "ENTERPRISE") return "R$ 199,00";

  return "R$ 99,00";
}

function getDetalhePlano(plano: string) {
  const p = plano.toUpperCase();

  if (p === "ESSENCIAL") {
    return "mensalidade base + alunos ativos + polos extras, conforme regra comercial do plano";
  }

  if (p === "ENTERPRISE") {
    return "mensalidade base + alunos ativos + polos extras, conforme regra comercial do plano";
  }

  return "mensalidade base + alunos ativos + polos extras, conforme regra comercial do plano";
}

function AdesaoContent() {
  const searchParams = useSearchParams();
  const planoQuery = searchParams.get("plano") || "PROFISSIONAL";
  const trialDias = TRIAL_PADRAO_DIAS;

  const plano = useMemo<Plano>(() => {
    const p = planoQuery.toUpperCase();

    if (p === "ESSENCIAL") return "ESSENCIAL";
    if (p === "ENTERPRISE") return "ENTERPRISE";
    return "PROFISSIONAL";
  }, [planoQuery]);

  const [nomeResponsavel, setNomeResponsavel] = useState("");
  const [nomeInstituicao, setNomeInstituicao] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [cpfCnpj, setCpfCnpj] = useState("");
  const [formaPagamento, setFormaPagamento] =
    useState<FormaPagamento>("CREDIT_CARD");

  const [conviteMigracao, setConviteMigracao] = useState<string | null>(null);
  const [leuConvite, setLeuConvite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [adesaoId, setAdesaoId] = useState<string | null>(null);
  const [statusPagamento, setStatusPagamento] = useState("PENDING");
  const [pagamentoConfirmado, setPagamentoConfirmado] = useState(false);

  const [cartao, setCartao] = useState({
  numero: "",
  nomeTitular: "",
  mesExpiracao: "",
  anoExpiracao: "",
  cvv: "",
  cpfCnpjTitular: "",
  cepTitular: "",
  numeroEnderecoTitular: "",
});

  useEffect(() => {
    const fragmento = new URLSearchParams(window.location.hash.slice(1));
    setConviteMigracao(fragmento.get("migracao"));
    setLeuConvite(true);
  }, []);

  useEffect(() => {
    setAdesaoId(null);
    setErro("");
    setStatusPagamento("PENDING");
    setPagamentoConfirmado(false);
  }, [plano, formaPagamento]);

  function atualizarCartao(campo: keyof typeof cartao, valor: string) {
  setCartao((atual) => ({
    ...atual,
    [campo]: valor,
  }));
}

  async function criarAdesao() {
    try {
      setLoading(true);
      setErro("");

      if (!nomeResponsavel || !nomeInstituicao || !email || !cpfCnpj) {
        setErro("Preencha todos os campos obrigatórios.");
        return;
      }

      if (formaPagamento === "CREDIT_CARD") {
  if (
    !cartao.numero ||
    !cartao.nomeTitular ||
    !cartao.mesExpiracao ||
    !cartao.anoExpiracao ||
    !cartao.cvv ||
    !cartao.cpfCnpjTitular ||
    !cartao.cepTitular ||
    !cartao.numeroEnderecoTitular
  ) {
    setErro("Preencha todos os dados do cartão para continuar.");
    return;
  }
}

      const res = await fetch("/api/adesao/criar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
  nomeResponsavel,
  nomeInstituicao,
  email,
  telefone,
  cpfCnpj,
  plano,
  formaPagamento,
  trialDias,
  conviteMigracao: conviteMigracao ?? undefined,
  cartao:
    formaPagamento === "CREDIT_CARD"
      ? cartao
      : null,
}),
      });

      const data = await res.json();

      if (!res.ok) {
        console.error("ERRO ADESAO FRONT:", data);
        setErro(data?.detalhe || data?.error || "Erro ao criar a adesão.");
        return;
      }

      setAdesaoId(data?.adesao?.id ? String(data.adesao.id) : null);
      setStatusPagamento(data?.adesao?.status || "PENDING");
      setPagamentoConfirmado(data?.adesao?.status === "PAGO");

      if (data?.trial === true || data?.adesao?.status === "TESTE_GRATIS") {
        setPagamentoConfirmado(true);
        setStatusPagamento("TESTE_GRATIS");

        setTimeout(() => {
          window.location.href = `/sucesso?adesao=${data?.adesao?.id}&trial=1`;
        }, 1000);

        return;
      }

      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    } catch (error) {
      console.error(error);
      setErro("Erro ao criar a adesão.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!adesaoId || pagamentoConfirmado) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/adesao/status/${adesaoId}`);
        const json = await res.json();

        if (!res.ok) return;

        const status = json?.adesao?.status || json?.status || "PENDING";

        setStatusPagamento(status);

        if (status === "PAGO" || status === "TESTE_GRATIS") {
          setPagamentoConfirmado(true);
          clearInterval(interval);

          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });

          setTimeout(() => {
            window.location.href =
              status === "TESTE_GRATIS"
                ? `/sucesso?adesao=${adesaoId}&trial=1`
                : `/sucesso?adesao=${adesaoId}`;
          }, 1200);
        }

        if (
          status === "CANCELADO" ||
          status === "CANCELED" ||
          status === "EXPIRED"
        ) {
          clearInterval(interval);

          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });

          setTimeout(() => {
            window.location.href = "/cancelado?motivo=cobranca-expirada";
          }, 800);
        }

        if (status === "ERRO") {
          clearInterval(interval);
          setErro(
            "Ocorreu um erro ao processar sua adesão. Gere uma nova adesão para continuar."
          );
        }
      } catch (error) {
        console.error("Erro ao consultar status da adesão:", error);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [adesaoId, pagamentoConfirmado]);

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 text-center">
          <p className="text-sm uppercase tracking-[0.2em] text-blue-300">
            Adesão institucional PHANYX
          </p>

          <h1 className="mt-3 text-4xl font-bold">
            Comece o PHANYX com {trialDias} dias grátis
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-slate-300">
            Preencha os dados da instituição para liberar o ambiente PHANYX em
            teste gratuito. Sua instituição poderá usar a plataforma por{" "}
            {trialDias} dias sem cobrança inicial. Se não houver cancelamento
            antes do fim do período, a cobrança mensal será iniciada conforme o
            plano escolhido, alunos ativos e polos cadastrados.
          </p>
        </div>

        {pagamentoConfirmado ? (
          <div className="mb-8 rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-emerald-200">
            <h3 className="text-xl font-bold">Teste gratuito iniciado ✅</h3>
            <p className="mt-2 text-sm leading-6">
              Sua instituição foi ativada com sucesso. O acesso administrativo
              será enviado automaticamente para o email informado.
            </p>
          </div>
        ) : null}

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
            <h2 className="text-2xl font-bold">Dados da adesão</h2>

            <p className="mt-2 text-sm text-slate-400">
              Plano selecionado:{" "}
              <strong className="text-white">{plano}</strong> • {trialDias}{" "}
              dias grátis.
              {conviteMigracao === null && ` Depois: ${getValorPlano(plano)} / mês + cobrança por aluno ativo e polos adicionais.`}
            </p>

            {conviteMigracao !== null && (
              <p className="mt-4 rounded-xl border border-sky-400/40 bg-sky-500/10 p-4 text-sm text-sky-100">
                Adesão por convite de migração. Após os 60 dias grátis, o Asaas aplica 70% de desconto aos itens elegíveis das 12 primeiras mensalidades. A partir da 13ª vale o preço regular conforme a proposta, os alunos ativos e os polos excedentes. Informe o CNPJ e o e-mail da instituição aprovados.
              </p>
            )}

            <div className="mt-8 grid gap-4">
              <input
                value={nomeResponsavel}
                onChange={(e) => setNomeResponsavel(e.target.value)}
                placeholder="Nome do responsável"
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />

              <input
                value={nomeInstituicao}
                onChange={(e) => setNomeInstituicao(e.target.value)}
                placeholder="Nome da instituição"
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />

              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email principal"
                type="email"
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />

              <input
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="Telefone"
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />

              <input
                value={cpfCnpj}
                onChange={(e) => setCpfCnpj(e.target.value)}
                placeholder={conviteMigracao === null ? "CPF ou CNPJ" : "CNPJ aprovado"}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-blue-500"
              />

              <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-5">
                <p className="text-sm font-black uppercase tracking-[0.18em] text-blue-200">
                  Forma de cobrança após os {trialDias} dias grátis
                </p>

                <h3 className="mt-2 text-xl font-black text-white">
                  Escolha como a instituição será cobrada depois do período
                  gratuito
                </h3>

                <p className="mt-3 text-sm leading-7 text-blue-100">
                  Nenhuma cobrança será feita agora. A forma escolhida será
                  usada somente após os {trialDias} dias gratuitos, caso a
                  instituição não cancele antes da primeira cobrança.
                </p>

                <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">
                  {conviteMigracao !== null
                    ? "A assinatura é cadastrada com os valores promocionais da proposta. O cálculo mensal acompanha os alunos ativos e os polos excedentes."
                    : "O valor exibido no ambiente de pagamento corresponde à mensalidade base do plano. Antes da primeira cobrança, o PHANYX recalcula o valor conforme os alunos ativos e polos cadastrados."}
                </div>

                <div className="mt-5 grid gap-3">
                  <button
                    type="button"
                    onClick={() => setFormaPagamento("CREDIT_CARD")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      formaPagamento === "CREDIT_CARD"
                        ? "border-emerald-400 bg-emerald-500/20 text-white shadow-[0_10px_30px_rgba(16,185,129,0.25)]"
                        : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-black">
                          Cartão de crédito
                          <span className="ml-2 rounded-full bg-emerald-400 px-2 py-1 text-[10px] font-black uppercase text-slate-950">
                            Recomendado
                          </span>
                        </p>

                        <p className="mt-1 text-sm leading-6">
                          Informe os dados do cartão para cadastrar a cobrança futura.
Nenhuma cobrança será feita hoje. O cartão será enviado com segurança
ao intermediador de pagamento apenas para criar a assinatura recorrente.
A primeira cobrança só ocorrerá após os 60 dias gratuitos.
                        </p>
                      </div>

                      <span className="text-xl">
                        {formaPagamento === "CREDIT_CARD" ? "●" : "○"}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormaPagamento("PIX")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      formaPagamento === "PIX"
                        ? "border-blue-400 bg-blue-500/20 text-white shadow-[0_10px_30px_rgba(59,130,246,0.25)]"
                        : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-black">Pix mensal</p>

                        <p className="mt-1 text-sm leading-6">
                          Após o período gratuito, será gerada uma cobrança
                          Pix mensal para pagamento manual. O valor será
                          calculado conforme o plano, alunos ativos e polos
                          cadastrados.
                        </p>
                      </div>

                      <span className="text-xl">
                        {formaPagamento === "PIX" ? "●" : "○"}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormaPagamento("BOLETO")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      formaPagamento === "BOLETO"
                        ? "border-amber-400 bg-amber-500/20 text-white shadow-[0_10px_30px_rgba(245,158,11,0.25)]"
                        : "border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-black">Boleto mensal</p>

                        <p className="mt-1 text-sm leading-6">
                          Após o período gratuito, será gerado um boleto
                          mensal. Essa opção depende de pagamento manual, e o
                          valor será calculado conforme o plano, alunos ativos e
                          polos cadastrados.
                        </p>
                      </div>

                      <span className="text-xl">
                        {formaPagamento === "BOLETO" ? "●" : "○"}
                      </span>
                    </div>
                  </button>
                </div>
              </div>
              {formaPagamento === "CREDIT_CARD" ? (
  <div className="mt-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
    <p className="text-sm font-black uppercase tracking-[0.18em] text-emerald-200">
      Dados do cartão
    </p>

    <p className="mt-2 text-sm leading-6 text-emerald-100">
      Nenhuma cobrança será feita hoje. O cartão será usado somente para
      criar a assinatura futura, com primeira cobrança após os {trialDias} dias
      gratuitos.
    </p>

    <div className="mt-5 grid gap-4">
      <input
        value={cartao.numero}
        onChange={(e) => atualizarCartao("numero", e.target.value)}
        placeholder="Número do cartão"
        inputMode="numeric"
        autoComplete="cc-number"
        className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
      />

      <input
        value={cartao.nomeTitular}
        onChange={(e) => atualizarCartao("nomeTitular", e.target.value)}
        placeholder="Nome impresso no cartão"
        autoComplete="cc-name"
        className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <input
          value={cartao.mesExpiracao}
          onChange={(e) => atualizarCartao("mesExpiracao", e.target.value)}
          placeholder="Mês"
          inputMode="numeric"
          autoComplete="cc-exp-month"
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
        />

        <input
          value={cartao.anoExpiracao}
          onChange={(e) => atualizarCartao("anoExpiracao", e.target.value)}
          placeholder="Ano"
          inputMode="numeric"
          autoComplete="cc-exp-year"
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
        />

        <input
          value={cartao.cvv}
          onChange={(e) => atualizarCartao("cvv", e.target.value)}
          placeholder="CVV"
          inputMode="numeric"
          autoComplete="cc-csc"
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
        />
      </div>

      <input
        value={cartao.cpfCnpjTitular}
        onChange={(e) => atualizarCartao("cpfCnpjTitular", e.target.value)}
        placeholder="CPF/CNPJ do titular do cartão"
        inputMode="numeric"
        className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
      />

      <div className="grid gap-4 sm:grid-cols-[1fr_0.6fr]">
        <input
          value={cartao.cepTitular}
          onChange={(e) => atualizarCartao("cepTitular", e.target.value)}
          placeholder="CEP do titular"
          inputMode="numeric"
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
        />

        <input
          value={cartao.numeroEnderecoTitular}
          onChange={(e) =>
            atualizarCartao("numeroEnderecoTitular", e.target.value)
          }
          placeholder="Número"
          className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-500"
        />
      </div>
    </div>

    <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-4 text-xs leading-6 text-slate-300">
      Os dados do cartão não serão salvos no PHANYX. Eles serão enviados apenas
      para o intermediador de pagamento no momento da criação da assinatura.
    </div>
  </div>
) : null}
            </div>

            {erro ? (
              <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                {erro}
              </div>
            ) : null}

            <button
              type="button"
              onClick={criarAdesao}
              disabled={loading || !leuConvite}
              className="mt-8 w-full rounded-2xl bg-blue-600 px-6 py-4 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-60"
            >
              {loading
                ? formaPagamento === "CREDIT_CARD"
                  ? "⏳ Criando assinatura segura..."
                  : "⏳ Liberando ambiente..."
                : formaPagamento === "CREDIT_CARD"
                  ? "Iniciar 60 dias grátis com cartão"
                  : `Começar ${trialDias} dias grátis`}
            </button>
          </div>

          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
              <h2 className="text-2xl font-bold">Resumo do teste gratuito</h2>

              <p className="mt-2 text-sm leading-6 text-slate-400">
                Nenhuma cobrança será gerada agora. O PHANYX liberará o
                ambiente institucional para uso por {trialDias} dias.
              </p>

              <div className="mt-6 rounded-2xl border border-slate-700 bg-slate-950 p-5">
                <p className="text-sm font-bold text-white">
                  O que será liberado?
                </p>

                <ul className="mt-4 space-y-3 text-sm leading-6 text-slate-300">
                  <li>✓ Ambiente administrativo da instituição</li>
                  <li>✓ Usuário administrador principal</li>
                  <li>✓ Área do professor e área do aluno</li>
                  <li>✓ Recursos do plano {plano}</li>
                  <li>✓ Período gratuito de {trialDias} dias</li>
                </ul>
              </div>

              <div className="mt-6 rounded-2xl border border-slate-700 bg-slate-950 p-5">
                <p className="text-sm font-bold text-white">
                  Como será a cobrança depois?
                </p>

                <p className="mt-3 text-sm leading-6 text-slate-300">
                  {conviteMigracao !== null
                    ? "O Asaas cobra as 12 mensalidades promocionais após o período gratuito. A partir da 13ª, o preço volta automaticamente ao valor regular do plano."
                    : `Depois dos ${trialDias} dias gratuitos, se a instituição não cancelar antes da primeira cobrança, será cobrada a mensalidade do plano escolhido. O valor poderá incluir ${getDetalhePlano(plano)}.`}
                </p>
              </div>

              {pagamentoConfirmado ? (
                <div className="mt-4 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-4 text-sm text-emerald-300">
                  Teste gratuito iniciado com sucesso. Sua instituição está
                  sendo ativada automaticamente.
                </div>
              ) : adesaoId ? (
                <div className="mt-4 rounded-2xl border border-blue-500/30 bg-blue-500/10 px-4 py-4 text-sm text-blue-200">
                  Estamos acompanhando automaticamente sua adesão.
                  <div className="mt-2 text-xs text-blue-300/80">
                    Status atual: {statusPagamento}
                  </div>
                  <div className="mt-1 text-xs text-blue-300/70">
                    Assim que a adesão for concluída, você será redirecionada
                    automaticamente.
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
              <h2 className="text-2xl font-bold">Acesso institucional</h2>

              <p className="mt-3 text-sm leading-7 text-slate-400">
                Ao iniciar o teste gratuito, o sistema criará automaticamente a
                instituição, o administrador principal, uma senha temporária e
                enviará os dados de acesso para o email informado.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdesaoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 px-6 py-10 text-white">
          <div className="mx-auto max-w-5xl">
            <div className="rounded-3xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
              Carregando adesão...
            </div>
          </div>
        </div>
      }
    >
      <AdesaoContent />
    </Suspense>
  );
}