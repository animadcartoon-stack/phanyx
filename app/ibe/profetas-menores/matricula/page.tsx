import type { Metadata } from "next";
import Image from "next/image";
import {
  OFERTA_PROFETAS_MENORES as oferta, formatarPrecoProfetasMenores, ofertaProfetasMenoresAberta, cotarOfertaProfetasMenores,
} from "@/lib/ibe/profetas-menores-oferta";
import { obterTurmaProfetasMenores } from "@/lib/ibe/profetas-menores-inscricao";
import { chaveCotacaoPrecoIntegral } from "@/lib/matriculas/preco-integral-curso";
import { FormularioMatricula, FormularioRecuperacaoPix } from "./formulario";
import styles from "./matricula.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Profetas Menores | Curso de Verão Online do IBE",
  description: "Estude os 12 Profetas Menores em três módulos online do Instituto Batista de Educação. Consulte a promoção de Natal para o curso completo.",
};

export default async function MatriculaProfetasMenores() {
  const aberta = ofertaProfetasMenoresAberta();
  const turma = aberta ? await obterTurmaProfetasMenores() : null;
  const cotacao = cotarOfertaProfetasMenores(turma?.curso);
  const preco = formatarPrecoProfetasMenores(cotacao.totalCentavos);
  const campanhaOriginal = cotacao.valorIntegralCentavos === oferta.precoRegularCentavos &&
    cotacao.valorFinalCentavos === oferta.precoCentavos && cotacao.taxaSeparadaCentavos === 0;
  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div className={styles.topInner}>
          <a href="https://www.institutobatista.com" aria-label="Site do Instituto Batista de Educação">
            <Image src="/ibe/logo-branca.png" alt="Instituto Batista de Educação" width={132} height={66} className={styles.logo} priority />
          </a>
          <span className={styles.topLabel}>MATRÍCULA ONLINE</span>
        </div>
      </header>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>CURSO DE VERÃO ONLINE</p>
          <h1>Profetas<br />Menores</h1>
          <p className={styles.lede}>Estude os 12 Profetas Menores com o Pr. Roberto Ramos da Silva em três módulos, com encontros ao vivo, videoaulas gravadas e material didático.</p>
          <div className={styles.figures} aria-label="Resumo do curso">
            <p><strong>3</strong><span>módulos</span></p>
            <p><strong>192</strong><span>horas-aula</span></p>
            <p><strong>100%</strong><span>online</span></p>
          </div>
          <a className={styles.mobileLink} href="#inscricao">{aberta ? `Inscreva-se por ${preco}` : "Consultar a oferta"}</a>
        </div>

        <aside id="inscricao" className={styles.checkout} aria-labelledby="promocao">
          <div className={styles.priceBox}>
            <h2 id="promocao">Promoção especial de Natal</h2>
            <p className={styles.regular}>Valor integral do curso {cotacao.descontoCentavos > 0
              ? <s>{formatarPrecoProfetasMenores(cotacao.valorIntegralCentavos)}</s>
              : formatarPrecoProfetasMenores(cotacao.valorIntegralCentavos)}</p>
            {cotacao.descontoCentavos > 0 && <p className={styles.regular}>Desconto de {formatarPrecoProfetasMenores(cotacao.descontoCentavos)}</p>}
            {cotacao.taxaSeparadaCentavos > 0 && <p className={styles.regular}>
              Valor final do curso {formatarPrecoProfetasMenores(cotacao.valorFinalCentavos)}
              {" · "}Taxa de matrícula {formatarPrecoProfetasMenores(cotacao.taxaSeparadaCentavos)}
            </p>}
            <p className={styles.price}>{preco}</p>
            <p className={styles.package}>Pagamento único pelos três módulos</p>
            <p className={styles.deadline}>Inscrições até <time dateTime="2026-12-13">{oferta.inscricoesAte}</time>.</p>
          </div>
          <div className={styles.formBox}>
            {aberta ? turma
              ? <FormularioMatricula precoCotacao={chaveCotacaoPrecoIntegral(cotacao)} />
              : <p>As inscrições estão temporariamente indisponíveis.</p> : <><h3>Inscrições encerradas</h3><p>A promoção de Natal terminou em {oferta.inscricoesAte}.</p></>}
            {aberta && <FormularioRecuperacaoPix />}
          </div>
        </aside>

        <section className={styles.details} aria-labelledby="modulos">
          <article className={styles.schedule}>
            <h2>Encontros e certificação</h2>
            <p>{oferta.periodoAulas}. Aulas ao vivo às segundas-feiras, das 19h às 22h, no horário de Brasília.</p>
            <p>Certificação do Instituto Batista de Educação após conclusão e aprovação.</p>
          </article>
          <h2 id="modulos">O que você vai estudar</h2>
          <ol className={styles.modules}>
            {oferta.modulos.map((modulo) => (
              <li key={modulo.codigo}>
                <div>
                  <h3>Módulo {modulo.numero}</h3>
                  <p>{modulo.livros}</p>
                </div>
                <small>64 h/a · {modulo.horario}</small>
              </li>
            ))}
          </ol>
          {campanhaOriginal && <details className={styles.art}>
            <summary>Ver arte da campanha de Natal</summary>
            <Image src="/ibe/profetas-menores-natal.webp" alt="Cartaz da promoção de Natal do curso Profetas Menores do IBE" width={1672} height={941} sizes="(max-width: 740px) 100vw, 620px" />
          </details>}
        </section>
      </div>
      <footer className={styles.footer}>Instituto Batista de Educação <span aria-hidden="true">·</span> Matrícula e acesso pelo PHANYX</footer>
    </main>
  );
}
