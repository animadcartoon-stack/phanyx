"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import styles from "./matricula.module.css";

export function FormularioMatricula({ precoCotacao }: { precoCotacao: string }) {
  const router = useRouter();
  const enviando = useRef(false);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    setProcessando(true);
    setErro("");
    const dados = new FormData(event.currentTarget);
    try {
      const resposta = await fetch("/api/ibe/profetas-menores/matricula", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: dados.get("nome"), email: dados.get("email"), whatsapp: dados.get("whatsapp"),
          cpf: dados.get("cpf"), ciente: dados.get("ciente") === "on", precoCotacao,
        }),
      });
      const resultado = await resposta.json();
      if (!resposta.ok || !resultado.urlPagamento) {
        throw new Error(resultado.error || "Não foi possível iniciar a inscrição. Tente novamente.");
      }
      router.push(resultado.urlPagamento);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível iniciar a inscrição.");
      enviando.current = false;
      setProcessando(false);
    }
  }

  return (
    <form onSubmit={enviar} aria-busy={processando}>
      <h3>Dados para a matrícula</h3>
      <p>Você receberá o acesso ao Portal do Aluno e o contrato para assinatura digital por e-mail assim que o pagamento for confirmado.</p>
      <div className={styles.fields}>
        <label>Nome completo<input name="nome" autoComplete="name" required maxLength={160} /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
        <label>WhatsApp com DDD<input name="whatsapp" type="tel" autoComplete="tel" required maxLength={22} placeholder="(48) 90000-0000" /></label>
        <label>CPF<input name="cpf" inputMode="numeric" required maxLength={14} placeholder="000.000.000-00" /></label>
      </div>
      <label className={styles.consent}>
        <input name="ciente" type="checkbox" required />
        <span>Li a <a href="/politica-de-privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a> e estou ciente de que receberei o contrato para assinatura.</span>
      </label>
      {erro && <p className={styles.error} role="alert">{erro}</p>}
      <button className={styles.cta} type="submit" disabled={processando}>{processando ? "Iniciando inscrição…" : "Continuar para o pagamento"}<span aria-hidden="true">→</span></button>
      <p className={styles.secure}>Confira a forma de pagamento disponível na próxima etapa.</p>
    </form>
  );
}

export function FormularioRecuperacaoPix() {
  const enviando = useRef(false);
  const [processando, setProcessando] = useState(false);
  const [erro, setErro] = useState("");
  const [solicitado, setSolicitado] = useState(false);

  async function solicitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    setProcessando(true);
    setErro("");
    setSolicitado(false);

    const dados = new FormData(event.currentTarget);
    try {
      const resposta = await fetch("/api/ibe/profetas-menores/recuperar-pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: dados.get("email"), cpf: dados.get("cpf") }),
      });
      if (!resposta.ok) {
        const resultado = await resposta.json().catch(() => null);
        setErro(resultado?.error || "Não foi possível solicitar o link agora. Tente novamente.");
        return;
      }
      setSolicitado(true);
    } catch {
      setErro("Não foi possível comunicar com o servidor. Tente novamente.");
    } finally {
      enviando.current = false;
      setProcessando(false);
    }
  }

  return (
    <section id="recuperar-pix" className={styles.recuperarPix} aria-labelledby="titulo-recuperar-pix">
      <h3 id="titulo-recuperar-pix">Já iniciou a inscrição?</h3>
      <p>Use o e-mail e o CPF da inscrição original para receber o link do Pix da sua matrícula.</p>
      <form onSubmit={solicitar} aria-busy={processando}>
        <div className={styles.fields}>
          <label>E-mail da inscrição<input name="email" type="email" autoComplete="section-recuperacao email" required maxLength={254} /></label>
          <label>CPF da inscrição<input name="cpf" inputMode="numeric" required maxLength={14} placeholder="000.000.000-00" /></label>
        </div>
        <button className={styles.textButton} type="submit" disabled={processando}>
          {processando ? "Solicitando…" : "Receber link do Pix por e-mail"}
        </button>
        {erro && <p className={styles.error} role="alert">{erro}</p>}
        {solicitado && <p role="status">Se houver um Pix vigente para esses dados, o link será enviado ao e-mail da inscrição. Confira também o spam. Se não encontrar o link, procure a secretaria do IBE.</p>}
      </form>
    </section>
  );
}
