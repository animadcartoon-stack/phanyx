"use client";

import Image from "next/image";
import { OFERTA_PROFETAS_MENORES as oferta, formatarPrecoProfetasMenores } from "@/lib/ibe/profetas-menores-oferta";
import styles from "./matricula.module.css";

const formasProfetas = [
  { id: "PIX", nome: "Pix", descricao: "Pagamento à vista" },
  { id: "CREDIT_CARD", nome: "Cartão de crédito", descricao: "Pagamento em uma parcela" },
] as const;

const mensagens: Record<string, string> = {
  PREPARANDO_PAGAMENTO: "A sessão está sendo preparada. Você pode atualizar a situação nesta página.",
  AGUARDANDO_PAGAMENTO: "Conclua o pagamento no Asaas. Esta página será atualizada após a confirmação do pagamento.",
  AGUARDANDO_COMPENSACAO: "O Asaas confirmou o pagamento. Estamos verificando a inscrição para liberar seu acesso e contrato; não é necessário pagar novamente.",
  EXPIRADO: "A sessão de pagamento venceu.",
  CANCELADO: "O pagamento foi cancelado.",
  ESTORNADO: "O Asaas informou o estorno do pagamento.",
  ESTORNADO_PARCIAL: "O Asaas informou um estorno parcial. Para consultar a matrícula, procure a secretaria do IBE.",
  EM_CONCILIACAO: "O pagamento está em análise pelo IBE. Aguarde a orientação da secretaria antes de tentar pagar novamente.",
};

type Props = {
  valorTotal: number;
  nome: string;
  status: string;
  ofertaAberta: boolean;
  acessoEnviado: boolean;
  pagamento?: { urlPagamento?: string | null; expiraEm?: string | null };
  forma: string;
  selecionarForma: (forma: typeof formasProfetas[number]["id"]) => void;
  preparar: () => void;
  atualizar: () => void;
  aguardando: boolean;
  erro: string;
};

export function PagamentoProfetasMenores({
  valorTotal, nome, status, ofertaAberta, acessoEnviado, pagamento, forma, selecionarForma, preparar, atualizar, aguardando, erro,
}: Props) {
  const expirada = status === "AGUARDANDO_PAGAMENTO" && pagamento?.expiraEm && Date.parse(pagamento.expiraEm) <= Date.now();
  const estado = expirada ? "EXPIRADO" : status;
  const novaCobranca = estado === "AGUARDANDO_ESCOLHA_PAGAMENTO" && ofertaAberta;
  const sessao = estado === "AGUARDANDO_PAGAMENTO" ? pagamento?.urlPagamento : null;

  return (
    <main className={`${styles.page} ${styles.paymentPage}`}>
      <header className={styles.top}>
        <div className={styles.topInner}>
          <a href={oferta.caminho} aria-label="Matrícula no curso Profetas Menores">
            <Image src="/ibe/logo-branca.png" alt="Instituto Batista de Educação" width={132} height={66} className={styles.logo} priority />
          </a>
          <span className={styles.topLabel}>MATRÍCULA ONLINE</span>
        </div>
      </header>
      <div className={styles.paymentWrap}>
        <section className={styles.checkout}>
          <div className={styles.priceBox}>
            <h1>Pagamento da matrícula</h1>
            <p className={styles.regular}>Profetas Menores · Curso completo</p>
            <p className={styles.price}>{formatarPrecoProfetasMenores(Math.round(valorTotal * 100))}</p>
            <p className={styles.package}>Pagamento único pelos três módulos</p>
          </div>
          <div className={styles.formBox}>
            <h2>{estado === "PAGO" ? "Matrícula confirmada" : `Olá, ${nome}`}</h2>
            {erro && <p role="alert" className={styles.error}>{erro}</p>}
            {novaCobranca && (
              <>
                <fieldset className={styles.paymentChoices} disabled={aguardando}>
                  <legend>Escolha como pagar pelo Asaas</legend>
                  {formasProfetas.map((opcao) => (
                    <label key={opcao.id}>
                      <input type="radio" name="forma-pagamento" value={opcao.id} checked={forma === opcao.id} onChange={() => selecionarForma(opcao.id)} />
                      <span><strong>{opcao.nome}</strong><small>{opcao.descricao}</small></span>
                    </label>
                  ))}
                </fieldset>
                <p>O acesso será liberado após a confirmação do pagamento pelo Asaas, sem aguardar a disponibilização do dinheiro no cartão.</p>
                <button className={styles.cta} type="button" onClick={preparar} disabled={aguardando}>Preparar pagamento <span aria-hidden="true">→</span></button>
              </>
            )}
            {!novaCobranca && (
              <div role="status">
                <p>{estado === "PAGO"
                  ? acessoEnviado
                    ? "Enviamos por e-mail o link do Portal do Aluno e o contrato. Assine o contrato para acessar as aulas."
                    : "O pagamento foi confirmado. Estamos preparando o e-mail com o acesso e o contrato."
                  : mensagens[estado] ?? "As inscrições da promoção especial de Natal foram encerradas."}</p>
              </div>
            )}
            {sessao && <a className={styles.cta} href={sessao} rel="noreferrer">Abrir pagamento no Asaas <span aria-hidden="true">→</span></a>}
            {estado === "PAGO" && acessoEnviado && <a className={styles.cta} href="/login?portal=aluno">Acessar Portal do Aluno <span aria-hidden="true">→</span></a>}
            {!novaCobranca && <button className={styles.textButton} type="button" onClick={atualizar} disabled={aguardando}>Atualizar situação</button>}
            {(estado === "EXPIRADO" || estado === "CANCELADO") && ofertaAberta && <a className={styles.textButton} href={oferta.caminho}>Voltar à inscrição</a>}
          </div>
        </section>
      </div>
    </main>
  );
}
