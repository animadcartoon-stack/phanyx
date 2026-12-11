"use client";

import Image from "next/image";
import { useState } from "react";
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
  pixDireto?: boolean;
  pixOpenFinance?: boolean;
  pagamento?: { urlPagamento?: string | null; expiraEm?: string | null; tipoIntegracao?:string; pixInstitucional?:{tipo:string;chave:string;titular:string;banco:string}|null };
  forma: string;
  selecionarForma: (forma: typeof formasProfetas[number]["id"]) => void;
  preparar: () => void;
  atualizar: () => void;
  aguardando: boolean;
  erro: string;
};

export function PagamentoProfetasMenores({
  valorTotal, nome, status, ofertaAberta, acessoEnviado, pagamento, pixDireto, pixOpenFinance, forma, selecionarForma, preparar, atualizar, aguardando, erro,
}: Props) {
  const [avisoCopia,setAvisoCopia]=useState("");
  const manual=pixDireto||pagamento?.tipoIntegracao==="PIX_INSTITUCIONAL";
  const integrado = pixOpenFinance || pagamento?.tipoIntegracao === "PLUGGY_PIX";
  const somentePix = manual || integrado;
  const pix=pagamento?.pixInstitucional;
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
                  <legend>{somentePix ? "Pix direto para a instituição" : "Escolha como pagar"}</legend>
                  {formasProfetas.filter(opcao=>!somentePix||opcao.id==="PIX").map((opcao) => (
                    <label key={opcao.id}>
                      <input type="radio" name="forma-pagamento" value={opcao.id} checked={somentePix ? opcao.id === "PIX" : forma === opcao.id} onChange={() => selecionarForma(opcao.id)} />
                      <span><strong>{opcao.nome}</strong><small>{opcao.descricao}</small></span>
                    </label>
                  ))}
                </fieldset>
                <p>{integrado ? "Autorize o Pix no seu banco. O acesso será liberado após a confirmação automática do crédito." : manual?"O pagamento será feito diretamente à instituição e o acesso será liberado após a conferência do crédito pelo financeiro.":"O acesso será liberado após a confirmação do pagamento pelo Asaas, sem aguardar a disponibilização do dinheiro no cartão."}</p>
                <button className={styles.cta} type="button" onClick={preparar} disabled={aguardando}>Preparar pagamento <span aria-hidden="true">→</span></button>
                <a className={styles.textButton} href={`${oferta.caminho}#recuperar-pix`}>Recuperar link do Pix</a>
              </>
            )}
            {!novaCobranca && (
              <div role="status">
                <p>{estado === "PAGO"
                  ? acessoEnviado
                    ? "Enviamos por e-mail o link do Portal do Aluno e o contrato. Assine o contrato para acessar as aulas."
                    : "O pagamento foi confirmado. Estamos preparando o e-mail com o acesso e o contrato."
                  : manual && estado==="AGUARDANDO_PAGAMENTO" ? "Realize o PIX no seu aplicativo bancário e confira o titular antes de confirmar. O financeiro verificará o crédito." : manual && estado==="EXPIRADO" ? "O prazo desta instrução de pagamento terminou. Não pague novamente; se já pagou, procure a secretaria." : integrado && estado === "AGUARDANDO_PAGAMENTO" ? "Autorize o Pix no seu banco e consulte a confirmação nesta página." : mensagens[estado] ?? "As inscrições da promoção especial de Natal foram encerradas."}</p>
              </div>
            )}
            {manual && estado==="AGUARDANDO_PAGAMENTO" && pix?.chave && <section aria-label="Dados do PIX institucional">
              <p><strong>Favorecido:</strong> {pix.titular}</p><p><strong>Banco:</strong> {pix.banco}</p>
              <p><strong>Valor:</strong> {formatarPrecoProfetasMenores(Math.round(valorTotal*100))}</p>
              <label>Chave PIX ({pix.tipo})<input readOnly value={pix.chave} style={{width:"100%",padding:12,border:"1px solid #ccc",borderRadius:8}} /></label>
              <button type="button" className={styles.cta} onClick={async()=>{try{await navigator.clipboard.writeText(pix.chave);setAvisoCopia("Chave copiada.");}catch{setAvisoCopia("Selecione a chave acima para copiar.");}}}>Copiar chave PIX</button>
              <p role="status">{avisoCopia}</p><p>Não pague se o nome do favorecido no banco estiver diferente. Guarde o comprovante e não pague duas vezes. A inscrição não é liberada pelo simples envio de comprovante.</p>
            </section>}
            {sessao && <a className={styles.cta} href={sessao} target={integrado ? "_blank" : undefined} rel="noreferrer">{integrado ? "Abrir Pix via Open Finance" : "Abrir pagamento no Asaas"} <span aria-hidden="true">→</span></a>}
            {estado === "PAGO" && acessoEnviado && <a className={styles.cta} href="/login?portal=aluno">Acessar Portal do Aluno <span aria-hidden="true">→</span></a>}
            {!novaCobranca && <button className={styles.textButton} type="button" onClick={atualizar} disabled={aguardando}>Atualizar situação</button>}
            {(!manual && (estado === "EXPIRADO" || estado === "CANCELADO")) && ofertaAberta && <a className={styles.textButton} href={oferta.caminho}>Voltar à inscrição</a>}
          </div>
        </section>
      </div>
    </main>
  );
}
