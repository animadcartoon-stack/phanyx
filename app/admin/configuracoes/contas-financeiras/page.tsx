"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import SugerirBanco from "./SugerirBanco";
import VerificarConexao from "./VerificarConexao";
import ExtratoConta from "./ExtratoConta";
import RegistroConta from "./RegistroConta";
import { AjudaCredenciaisAsaas, UrlWebhookAsaas } from "./AjudaIntegracaoAsaas";
import { useLocale, useTranslations } from "next-intl";
import { buscarInstituicoesBancarias, catalogoBancario, type InstituicaoCatalogo } from "@/lib/financeiro/catalogo-bancario";

const exclusaoTextos: Record<string, { botao: string; aviso: string; padrao: string; integrada: string; historico: string; erro: string; sucesso: string }> = {
  "pt": {
    "botao": "Excluir",
    "aviso": "Esta operação é definitiva. Somente contas sem vínculos financeiros ou integração configurada podem ser excluídas.",
    "padrao": "Defina outra conta padrão antes de excluir.",
    "integrada": "Conta integrada protegida. Não exclua uma conta que possa receber pagamentos.",
    "historico": "A conta possui histórico financeiro e não pode ser excluída.",
    "erro": "Não foi possível excluir a conta.",
    "sucesso": "Conta excluída com sucesso."
  },
  "en": {
    "botao": "Delete",
    "aviso": "This action is permanent. Only accounts without financial records or configured integration can be deleted.",
    "padrao": "Set another default account before deleting.",
    "integrada": "Integrated account protected. Do not delete an account that may receive payments.",
    "historico": "This account has financial records and cannot be deleted.",
    "erro": "Unable to delete the account.",
    "sucesso": "Account deleted successfully."
  },
  "es": {
    "botao": "Eliminar",
    "aviso": "Esta acción es definitiva. Solo se pueden eliminar cuentas sin historial financiero ni integración configurada.",
    "padrao": "Seleccione otra cuenta predeterminada antes de eliminar.",
    "integrada": "Cuenta integrada protegida. No elimine una cuenta que pueda recibir pagos.",
    "historico": "Esta cuenta tiene historial financiero y no se puede eliminar.",
    "erro": "No se pudo eliminar la cuenta.",
    "sucesso": "Cuenta eliminada correctamente."
  },
  "fr": {
    "botao": "Supprimer",
    "aviso": "Cette action est définitive. Seuls les comptes sans historique financier ni intégration configurée peuvent être supprimés.",
    "padrao": "Choisissez un autre compte par défaut avant la suppression.",
    "integrada": "Compte intégré protégé. Ne supprimez pas un compte susceptible de recevoir des paiements.",
    "historico": "Ce compte possède un historique financier et ne peut pas être supprimé.",
    "erro": "Impossible de supprimer le compte.",
    "sucesso": "Compte supprimé avec succès."
  },
  "it": {
    "botao": "Elimina",
    "aviso": "Questa azione è definitiva. Si possono eliminare solo conti senza storico finanziario o integrazione configurata.",
    "padrao": "Imposta un altro conto predefinito prima di eliminare.",
    "integrada": "Conto integrato protetto. Non eliminare un conto che può ricevere pagamenti.",
    "historico": "Questo conto ha uno storico finanziario e non può essere eliminato.",
    "erro": "Impossibile eliminare il conto.",
    "sucesso": "Conto eliminato correttamente."
  },
  "de": {
    "botao": "Löschen",
    "aviso": "Diese Aktion ist endgültig. Nur Konten ohne Finanzhistorie oder konfigurierte Integration können gelöscht werden.",
    "padrao": "Legen Sie vor dem Löschen ein anderes Standardkonto fest.",
    "integrada": "Integriertes Konto geschützt. Löschen Sie kein Konto, das Zahlungen empfangen kann.",
    "historico": "Dieses Konto hat eine Finanzhistorie und kann nicht gelöscht werden.",
    "erro": "Das Konto konnte nicht gelöscht werden.",
    "sucesso": "Konto erfolgreich gelöscht."
  }
};

const paisesBancarios = ["AD","AE","AF","AG","AI","AL","AM","AO","AQ","AR","AS","AT","AU","AW","AX","AZ","BA","BB","BD","BE","BF","BG","BH","BI","BJ","BL","BM","BN","BO","BQ","BR","BS","BT","BV","BW","BY","BZ","CA","CC","CD","CF","CG","CH","CI","CK","CL","CM","CN","CO","CR","CU","CV","CW","CX","CY","CZ","DE","DJ","DK","DM","DO","DZ","EC","EE","EG","EH","ER","ES","ET","FI","FJ","FK","FM","FO","FR","GA","GB","GD","GE","GF","GG","GH","GI","GL","GM","GN","GP","GQ","GR","GS","GT","GU","GW","GY","HK","HM","HN","HR","HT","HU","ID","IE","IL","IM","IN","IO","IQ","IR","IS","IT","JE","JM","JO","JP","KE","KG","KH","KI","KM","KN","KP","KR","KW","KY","KZ","LA","LB","LC","LI","LK","LR","LS","LT","LU","LV","LY","MA","MC","MD","ME","MF","MG","MH","MK","ML","MM","MN","MO","MP","MQ","MR","MS","MT","MU","MV","MW","MX","MY","MZ","NA","NC","NE","NF","NG","NI","NL","NO","NP","NR","NU","NZ","OM","PA","PE","PF","PG","PH","PK","PL","PM","PN","PR","PS","PT","PW","PY","QA","RE","RO","RS","RU","RW","SA","SB","SC","SD","SE","SG","SH","SI","SJ","SK","SL","SM","SN","SO","SR","SS","ST","SV","SX","SY","SZ","TC","TD","TF","TG","TH","TJ","TK","TL","TM","TN","TO","TR","TT","TV","TW","TZ","UA","UG","UM","US","UY","UZ","VA","VC","VE","VG","VI","VN","VU","WF","WS","YE","YT","ZA","ZM","ZW"];
const textosBanco: Record<string,string[]> = {"pt":["País da conta","Banco ou instituição financeira","Pesquisar por nome ou código","Usar nome informado / cadastro manual","Sugestões — confirme os códigos com seu banco","Sem integração automática","Integração ainda não disponível","Número de roteamento local","Selecione o país"],"en":["Account country","Bank or financial institution","Search by name or code","Use entered name / manual entry","Suggestions — confirm codes with your bank","No automatic integration","Integration not yet available","Local routing number","Select country"],"es":["País de la cuenta","Banco o institución financiera","Buscar por nombre o código","Usar nombre indicado / registro manual","Sugerencias — confirme los códigos con su banco","Sin integración automática","Integración aún no disponible","Código de ruta local","Seleccione el país"],"fr":["Pays du compte","Banque ou établissement financier","Rechercher par nom ou code","Utiliser le nom saisi / saisie manuelle","Suggestions — confirmez les codes auprès de votre banque","Sans intégration automatique","Intégration non disponible","Code de routage local","Sélectionnez le pays"],"it":["Paese del conto","Banca o istituto finanziario","Cerca per nome o codice","Usa nome inserito / inserimento manuale","Suggerimenti — verifica i codici con la banca","Senza integrazione automatica","Integrazione non disponibile","Codice di instradamento locale","Seleziona paese"],"de":["Kontoland","Bank oder Finanzinstitut","Nach Name oder Code suchen","Eingegebenen Namen verwenden","Vorschläge — Codes bei der Bank bestätigen","Keine automatische Integration","Integration noch nicht verfügbar","Lokale Bankleitzahl","Land auswählen"]};

const tiposContaInternacionais = ['BANCO','CORRENTE','POUPANCA','PAGAMENTO','INVESTIMENTO','CARTEIRA_DIGITAL','CAIXA_FISICO','OUTROS'];
const provedoresFuturos = ['Stripe','PayPal','Mercado Pago','PagBank','Pagar.me','Efí Bank','Adyen','GoCardless','Square','Integração bancária direta'];
const textosContaInternacional: Record<string,string[]> = {"pt":["Conta bancária (genérica)","Conta corrente","Poupança","Conta de pagamento","Investimento","Carteira digital","Caixa físico","Outra","Integração ainda indisponível","Pesquisar moeda por nome, código ou símbolo"],"en":["Bank account (generic)","Checking account","Savings account","Payment account","Investment account","Digital wallet","Cash on hand","Other","Integration not yet available","Search currency by name, code or symbol"],"es":["Cuenta bancaria (genérica)","Cuenta corriente","Cuenta de ahorro","Cuenta de pago","Cuenta de inversión","Billetera digital","Caja física","Otra","Integración aún no disponible","Buscar moneda por nombre, código o símbolo"],"fr":["Compte bancaire (générique)","Compte courant","Compte épargne","Compte de paiement","Compte de placement","Portefeuille numérique","Caisse physique","Autre","Intégration non disponible","Rechercher une devise par nom, code ou symbole"],"it":["Conto bancario (generico)","Conto corrente","Conto di risparmio","Conto di pagamento","Conto di investimento","Portafoglio digitale","Cassa fisica","Altro","Integrazione non disponibile","Cerca valuta per nome, codice o simbolo"],"de":["Bankkonto (allgemein)","Girokonto","Sparkonto","Zahlungskonto","Anlagekonto","Digitale Geldbörse","Bargeldkasse","Sonstiges","Integration noch nicht verfügbar","Währung nach Name, Code oder Symbol suchen"]};
// Intl fornece nomes e símbolos localizados. Não se trata de lista de moedas aceitas pelo Asaas.
const moedasFallback = 'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWG'.split(' ');

type ContaFinanceira = {
  id: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  nome: string;
  provedor: string;
  tipo: string;
  moeda: string;
  ambienteIntegracao: string;
  contaExternaId: string | null;
  paisBanco: string | null;
  nomeBanco: string | null;
  swiftBic: string | null;
  iban: string | null;
  routingNumber: string | null;
  bancoCodigo: string | null;
  agencia: string | null;
  conta: string | null;
  contaDigito: string | null;
  titularNome: string | null;
  titularDocumento: string | null;
  pixTipo: string | null;
  pixChave: string | null;
  integracaoAtiva: boolean;
  webhookAtivo: boolean;
  suportaBoleto: boolean;
  conexaoVerificadaEm?: string | null;
  identidadeFinanceiraVinculada?: boolean;
  padraoRecebimentos: boolean;
  ativa: boolean;
  credenciaisConfiguradas: boolean;
  webhookSecretConfigurado: boolean;
};

type Formulario = {
  nome: string;
  provedor: string;
  tipo: string;
  moeda: string;
  ambienteIntegracao: string;
  contaExternaId: string;
  paisBanco: string;
  nomeBanco: string;
  swiftBic: string;
  iban: string;
  routingNumber: string;
  bancoCodigo: string;
  agencia: string;
  conta: string;
  contaDigito: string;
  titularNome: string;
  titularDocumento: string;
  pixTipo: string;
  pixChave: string;
  credencial: string;
  webhookSecret: string;
  integracaoAtiva: boolean;
  webhookAtivo: boolean;
  suportaBoleto: boolean;
  padraoRecebimentos: boolean;
  ativa: boolean;
};

const inicial: Formulario = {
  nome: "",
  provedor: "MANUAL",
  tipo: "BANCO",
  moeda: "BRL",
  ambienteIntegracao: "PRODUCAO",
  contaExternaId: "",
  paisBanco: "",
  nomeBanco: "",
  swiftBic: "",
  iban: "",
  routingNumber: "",
  bancoCodigo: "",
  agencia: "",
  conta: "",
  contaDigito: "",
  titularNome: "",
  titularDocumento: "",
  pixTipo: "",
  pixChave: "",
  credencial: "",
  webhookSecret: "",
  integracaoAtiva: false,
  webhookAtivo: false,
  suportaBoleto: false,
  padraoRecebimentos: false,
  ativa: true,
};

export default function ContasFinanceirasPage() {
  const router = useRouter();
  const t = useTranslations("AdminFinanceAccounts");
  const idioma = useLocale().split("-")[0];
  const textos = exclusaoTextos[idioma] ?? exclusaoTextos.en;
  const tb = textosBanco[idioma] ?? textosBanco.en;
  const tc = textosContaInternacional[idioma] ?? textosContaInternacional.en;
  const pixTextos: Record<string,string[]> = {pt:["Tipo de chave PIX","Chave PIX institucional","Não configurada","Telefone","Aleatória","Informe a chave registrada no banco. Apenas conta manual em BRL. O cadastro não confirma pagamentos automaticamente."],en:["PIX key type","Institutional PIX key","Not configured","Phone","Random","Enter the key registered with your bank. Manual BRL account only. This setting does not confirm payments automatically."],es:["Tipo de clave PIX","Clave PIX institucional","No configurada","Teléfono","Aleatoria","Ingrese la clave registrada en el banco. Solo cuenta manual en BRL. No confirma pagos automáticamente."],fr:["Type de clé PIX","Clé PIX institutionnelle","Non configurée","Téléphone","Aléatoire","Saisissez la clé enregistrée auprès de la banque. Compte manuel en BRL uniquement. Aucun paiement n’est confirmé automatiquement."],it:["Tipo di chiave PIX","Chiave PIX istituzionale","Non configurata","Telefono","Casuale","Inserisci la chiave registrata presso la banca. Solo conto manuale in BRL. Non conferma automaticamente i pagamenti."],de:["PIX-Schlüsseltyp","Institutioneller PIX-Schlüssel","Nicht konfiguriert","Telefon","Zufällig","Geben Sie den bei der Bank registrierten Schlüssel ein. Nur manuelles BRL-Konto. Keine automatische Zahlungsbestätigung."]};
  const px = pixTextos[idioma] || pixTextos.en;
  const [fusoHorario, setFusoHorario] = useState("UTC");
  const [buscaMoeda, setBuscaMoeda] = useState("");
  const intlMoedas = Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] };
  const codigosMoeda = Array.from(new Set([...moedasFallback, ...(intlMoedas.supportedValuesOf?.("currency") ?? [])]));
  const nomesMoeda = new Intl.DisplayNames([idioma], { type: "currency" });
  const normalizarMoeda = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const opcoesMoeda = codigosMoeda.map(c => {
    const nome = nomesMoeda.of(c) || c;
    const simbolo = new Intl.NumberFormat(idioma, { style: "currency", currency: c, currencyDisplay: "narrowSymbol" }).formatToParts(0).find(p => p.type === "currency")?.value || c;
    return { c, nome, simbolo };
  }).filter(m => normalizarMoeda(m.c + " " + m.nome + " " + m.simbolo).includes(normalizarMoeda(buscaMoeda))).sort((a,b) => a.nome.localeCompare(b.nome, idioma));
  const [catalogoGlobal, setCatalogoGlobal] = useState<InstituicaoCatalogo[]>(catalogoBancario);
  useEffect(() => { const controller = new AbortController(); fetch('/api/financeiro/catalogo-bancario', { credentials: 'include', cache: 'no-store', signal: controller.signal }).then(async r => { if (r.ok) { const data = await r.json(); if (Array.isArray(data.bancos)) setCatalogoGlobal(data.bancos); } }).catch(() => {}); return () => controller.abort(); }, []);
  const [buscaBanco, setBuscaBanco] = useState("");
  const [sugerirBanco, setSugerirBanco] = useState(false);
  const nomesPais = new Intl.DisplayNames([idioma], { type: "region" });
  const opcoesPais = paisesBancarios.map(c => ({ c, nome: nomesPais.of(c) || c })).sort((a,b) => a.nome.localeCompare(b.nome, idioma));
  const arquivoLabels: Record<string,string[]> = {pt:["Arquivar","Arquivar conta? Novas emissões serão bloqueadas; histórico, credenciais e webhooks serão preservados.","Conta arquivada.","Não foi possível arquivar. Defina outra conta padrão ou atualize a página.","Exibir contas inativas / arquivadas"],en:["Archive","Archive account? New charges will be blocked; history, credentials and webhooks will be preserved.","Account archived.","Unable to archive. Set another default account or refresh.","Show inactive / archived accounts"],es:["Archivar","¿Archivar cuenta? Se bloquearán nuevos cobros; se conservarán historial, credenciales y webhooks.","Cuenta archivada.","No se pudo archivar. Defina otra cuenta predeterminada o actualice.","Mostrar cuentas inactivas / archivadas"],fr:["Archiver","Archiver le compte ? Les nouvelles émissions seront bloquées; historique, identifiants et webhooks seront conservés.","Compte archivé.","Archivage impossible. Choisissez un autre compte par défaut ou actualisez.","Afficher les comptes inactifs / archivés"],it:["Archivia","Archiviare il conto? Nuove emissioni bloccate; storico, credenziali e webhook conservati.","Conto archiviato.","Impossibile archiviare. Imposta un altro conto predefinito o aggiorna.","Mostra conti inattivi / archiviati"],de:["Archivieren","Konto archivieren? Neue Zahlungen werden blockiert; Verlauf, Zugangsdaten und Webhooks bleiben erhalten.","Konto archiviert.","Archivierung nicht möglich. Anderes Standardkonto festlegen oder aktualisieren.","Inaktive / archivierte Konten anzeigen"]};
  const ar=arquivoLabels[idioma]||arquivoLabels.en;
  const [mostrarInativas,setMostrarInativas]=useState(false);
  const [arquivando,setArquivando]=useState(false);
  const [excluir, setExcluir] = useState<ContaFinanceira | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [erroExclusao, setErroExclusao] = useState("");


  const [contas, setContas] = useState<ContaFinanceira[]>([]);
  const [podeEditar, setPodeEditar] = useState(false);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<ContaFinanceira | null>(null);
  const [form, setForm] = useState<Formulario>(inicial);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const carregar = useCallback(async () => {
    try {
      setLoading(true);
      setErro("");

      const res = await fetch(
        "/api/admin/financeiro/contas-financeiras",
        {
          credentials: "include",
          cache: "no-store",
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.error || t("messages.loadError")
        );
      }

      setContas(
        Array.isArray(data?.contas) ? data.contas : []
      );

      setPodeEditar(Boolean(data?.podeEditar));
      setFusoHorario(data?.fusoHorario || "UTC");
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : t("messages.loadError")
      );
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function alterar<K extends keyof Formulario>(
    campo: K,
    valor: Formulario[K]
  ) {
    setForm((atual) => ({
      ...atual,
      [campo]: valor,
    }));
  }

  function novaConta() {
    setEditando(null);
    setForm(inicial);
    setBuscaBanco("");
    setBuscaMoeda("");
    setSugerirBanco(false);
    setErro("");
    setSucesso("");
    setModal(true);
  }

  function editarConta(conta: ContaFinanceira) {
    setEditando(conta);
    setBuscaBanco(conta.nomeBanco || "");
    setBuscaMoeda("");
    setSugerirBanco(false);

    setForm({
      nome: conta.nome,
      provedor: conta.provedor,
      tipo: conta.tipo,
      moeda: conta.moeda,
      ambienteIntegracao: conta.ambienteIntegracao,
      contaExternaId: conta.contaExternaId || "",
      paisBanco: conta.paisBanco || "",
      nomeBanco: conta.nomeBanco || "",
      swiftBic: conta.swiftBic || "",
      iban: conta.iban || "",
      routingNumber: conta.routingNumber || "",
      bancoCodigo: conta.bancoCodigo || "",
      agencia: conta.agencia || "",
      conta: conta.conta || "",
      contaDigito: conta.contaDigito || "",
      titularNome: conta.titularNome || "",
      titularDocumento: conta.titularDocumento || "",
      pixTipo: conta.pixTipo || "",
      pixChave: conta.pixChave || "",
      credencial: "",
      webhookSecret: "",
      integracaoAtiva: conta.integracaoAtiva,
      webhookAtivo: conta.webhookAtivo,
      suportaBoleto: conta.suportaBoleto,
      padraoRecebimentos: conta.padraoRecebimentos,
      ativa: conta.ativa,
    });

    setErro("");
    setSucesso("");
    setModal(true);
  }

  async function salvar(event: FormEvent) {
    event.preventDefault();

    if (!form.nome.trim()) {
      setErro(t("messages.nameRequired"));
      return;
    }

    const temCredencial =
      Boolean(form.credencial.trim()) ||
      Boolean(editando?.credenciaisConfiguradas);

    if (form.integracaoAtiva && !temCredencial) {
      setErro(t("messages.credentialsRequired"));
      return;
    }

    const temWebhook =
      Boolean(form.webhookSecret.trim()) ||
      Boolean(editando?.webhookSecretConfigurado);

    if (form.webhookAtivo && !temWebhook) {
      setErro(t("messages.webhookSecretRequired"));
      return;
    }

    const payload: Record<string, unknown> = {
      nome: form.nome.trim(),
      provedor: form.provedor.trim().toUpperCase(),
      tipo: form.tipo.trim().toUpperCase(),
      moeda: form.moeda.trim().toUpperCase(),
      ambienteIntegracao: form.ambienteIntegracao,
      contaExternaId: form.contaExternaId.trim() || null,
      paisBanco: form.paisBanco.trim() || null,
      nomeBanco: form.nomeBanco.trim() || null,
      swiftBic: form.swiftBic.trim() || null,
      iban: form.iban.trim() || null,
      routingNumber: form.routingNumber.trim() || null,
      bancoCodigo: form.bancoCodigo.trim() || null,
      agencia: form.agencia.trim() || null,
      conta: form.conta.trim() || null,
      contaDigito: form.contaDigito.trim() || null,
      titularNome: form.titularNome.trim() || null,
      titularDocumento: form.titularDocumento.trim() || null,
      pixTipo: form.pixTipo || null,
      pixChave: form.pixChave.trim() || null,
      integracaoAtiva: form.integracaoAtiva,
      webhookAtivo: form.webhookAtivo,
      suportaBoleto: form.suportaBoleto,
      padraoRecebimentos: form.padraoRecebimentos,
      ativa: form.ativa,
    };

    if (editando) {
      payload.id = editando.id;

      if (form.credencial.trim()) {
        payload.credenciais = form.credencial.trim();
      }

      if (form.webhookSecret.trim()) {
        payload.webhookSecret = form.webhookSecret.trim();
      }
    } else {
      payload.credenciais =
        form.credencial.trim() || null;

      payload.webhookSecret =
        form.webhookSecret.trim() || null;
    }

    try {
      setSalvando(true);
      setErro("");

      const res = await fetch(
        "/api/admin/financeiro/contas-financeiras",
        {
          method: editando ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(
          data?.error || t("messages.saveError")
        );
      }

      setModal(false);
      setSucesso(
        editando
          ? t("messages.updateSuccess")
          : t("messages.createSuccess")
      );

      await carregar();
    } catch (error) {
      setErro(
        error instanceof Error
          ? error.message
          : t("messages.saveError")
      );
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarExclusao() {
    if (!excluir || excluindo) return;
    setExcluindo(true);
    setErroExclusao("");
    setSucesso("");
    try {
      const res = arquivando ? await fetch("/api/admin/financeiro/contas-financeiras",{method:"PATCH",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:excluir.id,acao:"ARQUIVAR"})}) : await fetch("/api/admin/financeiro/contas-financeiras?id=" + excluir.id, { method: "DELETE", credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const codigo = String(data.codigo || "");
        if(arquivando){setErroExclusao(ar[3]);return;}
        setErroExclusao(codigo === "CONTA_PADRAO_PROTEGIDA" ? textos.padrao : codigo === "CONTA_INTEGRADA_PROTEGIDA" ? textos.integrada : codigo === "CONTA_COM_HISTORICO" ? textos.historico : textos.erro);
        return;
      }
      setExcluir(null);
      setSucesso(arquivando?ar[2]:textos.sucesso);
      await carregar();
    } catch {
      setErroExclusao(textos.erro);
    } finally {
      setExcluindo(false);
    }
  }

  const input =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";
  return (
    <>
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <button
              type="button"
              onClick={() => router.push("/admin/configuracoes/instituicao")}
              className="mb-3 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
            >
              ← {t("back")}
            </button>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 sm:text-3xl">
              {t("title")}
            </h1>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              {t("subtitle")}
            </p>
          </div>

          {podeEditar && (
            <button
              type="button"
              onClick={novaConta}
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
            >
              + {t("newAccount")}
            </button>
          )}
        </div>

        {erro && !modal && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {erro}
          </div>
        )}

        {podeEditar && <SugerirBanco />}
        {sucesso && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {sucesso}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("summary.total")}
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-slate-100">
              {contas.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("summary.integrated")}
            </p>
            <p className="mt-2 text-3xl font-bold text-emerald-700 dark:text-emerald-300">
              {contas.filter((conta) => conta.ativa && conta.integracaoAtiva).length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("summary.default")}
            </p>
            <p className="mt-2 truncate text-lg font-bold text-blue-700 dark:text-blue-300">
              {contas.find((conta) => conta.padraoRecebimentos)?.nome ||
                t("notConfigured")}
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mostrarInativas} onChange={e=>setMostrarInativas(e.target.checked)}/>{ar[4]} ({contas.filter(c=>!c.ativa).length})</label>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t("loading")}
            </div>
          ) : contas.filter(c=>mostrarInativas||c.ativa).length === 0 ? (
            <div className="p-8 text-center">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {t("emptyTitle")}
              </p>

              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                {t("emptyDescription")}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {contas.filter(c=>mostrarInativas||c.ativa).map((conta) => (
                <div key={conta.id} className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <IdentidadeBanco nome={conta.nomeBanco || conta.nome} pais={conta.paisBanco} />
                        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                          {conta.nome}
                        </h2>

                        {conta.padraoRecebimentos && (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300">
                            {t("badges.default")}
                          </span>
                        )}

                        <span
                          className={
                            conta.ativa
                              ? "rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                          }
                        >
                          {conta.ativa
                            ? t("badges.active")
                            : t("badges.inactive")}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {conta.provedor} · {conta.ambienteIntegracao} ·{" "}
                        {conta.moeda}
                      </p>
                      {(conta.nomeBanco || conta.paisBanco || conta.bancoCodigo) && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{[conta.nomeBanco, conta.paisBanco && /^[A-Z]{2}$/.test(conta.paisBanco) ? (nomesPais.of(conta.paisBanco) || conta.paisBanco) : conta.paisBanco, conta.bancoCodigo].filter(Boolean).join(" · ")}</p>}
                    </div>

                    {podeEditar && (
                      <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => editarConta(conta)}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
                      >
                        {t("edit")}
                      </button>
                      {conta.ativa&&!conta.padraoRecebimentos&&<button type="button" onClick={()=>{setArquivando(true);setErroExclusao("");setExcluir(conta);}} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700">{ar[0]}</button>}
                      <button type="button" onClick={() => { setArquivando(false);setErroExclusao(""); setExcluir(conta); }} className="rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950">
                        {textos.botao}
                      </button>
                      </div>
                    )}
                  </div>

                  <RegistroConta id={conta.id} createdAt={conta.createdAt} updatedAt={conta.updatedAt} fusoHorario={fusoHorario} />

                  <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t("labels.integration")}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {conta.integracaoAtiva
                          ? t("status.enabled")
                          : t("status.disabled")}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t("labels.credentials")}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {conta.credenciaisConfiguradas
                          ? t("status.configured")
                          : t("status.notConfigured")}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t("labels.webhook")}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {conta.webhookAtivo
                          ? t("status.enabled")
                          : t("status.disabled")}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
                      <p className="text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t("labels.boleto")}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {conta.suportaBoleto
                          ? t("status.yes")
                          : t("status.no")}
                      </p>
                    </div>
                  </div>

                  <ExtratoConta id={conta.id} />
                  <VerificarConexao key={JSON.stringify([conta.id,conta.ambienteIntegracao,conta.conexaoVerificadaEm,conta.identidadeFinanceiraVinculada,conta.ativa,conta.integracaoAtiva,conta.credenciaisConfiguradas,conta.provedor])} id={conta.id} podeEditar={podeEditar} estado={{ativa:conta.ativa,provedor:conta.provedor,integracaoAtiva:conta.integracaoAtiva,credenciaisConfiguradas:conta.credenciaisConfiguradas,identidadeFinanceiraVinculada:!!conta.identidadeFinanceiraVinculada,conexaoVerificadaEm:conta.conexaoVerificadaEm || null}} />
                  {conta.provedor === "ASAAS" && (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {t("labels.webhookEndpoint")}
                      </p>

                      <UrlWebhookAsaas id={conta.id} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {excluir && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4">
          <div role="alertdialog" aria-modal="true" aria-labelledby="titulo-excluir-conta" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-950">
            <h2 id="titulo-excluir-conta" className="text-lg font-bold text-slate-900 dark:text-slate-100">{arquivando?ar[0]:textos.botao}: {excluir.nome}</h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{arquivando?ar[1]:textos.aviso}</p>
            {erroExclusao && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{erroExclusao}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" disabled={excluindo} onClick={() => setExcluir(null)} className="rounded-xl border border-slate-300 px-4 py-2 dark:border-slate-700">{t("cancel")}</button>
              <button type="button" disabled={excluindo} onClick={confirmarExclusao} className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{excluindo ? t("saving") : arquivando?ar[0]:textos.botao}</button>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !salvando
            ) {
              setModal(false);
            }
          }}
        >
          <form
            onSubmit={salvar}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-950 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {editando
                    ? t("modal.editTitle")
                    : t("modal.newTitle")}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {t("modal.description")}
                </p>
              </div>

              <button
                type="button"
                disabled={salvando}
                onClick={() => setModal(false)}
                className="rounded-lg px-3 py-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.name")}
                </span>
                <input
                  className={input}
                  value={form.nome}
                  onChange={(e) => alterar("nome", e.target.value)}
                  required
                />
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.provider")}
                </span>
                <select className={input} disabled={Boolean(editando?.credenciaisConfiguradas || editando?.webhookSecretConfigurado || editando?.integracaoAtiva)} value={form.provedor} onChange={e => {
                  const provedor = e.target.value;
                  setForm(a => ({ ...a, provedor, ...(provedor !== "ASAAS" ? { integracaoAtiva: false, webhookAtivo: false, suportaBoleto: false } : {}) }));
                }}>
                  {!['MANUAL','ASAAS'].includes(form.provedor) && <option value={form.provedor}>{form.provedor}</option>}
                  <option value="MANUAL">{tb[5]}</option>
                  <option value="ASAAS">Asaas</option>
                  {provedoresFuturos.map(p => <option key={p} value={"FUTURO:" + p} disabled>{p} — {tc[8]}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.type")}
                </span>
                <select className={input} value={form.tipo} onChange={e => alterar("tipo", e.target.value)}>
                  {!tiposContaInternacionais.includes(form.tipo) && <option value={form.tipo}>{form.tipo}</option>}
                  {tiposContaInternacionais.map((tipo,i) => <option key={tipo} value={tipo}>{tc[i]}</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.currency")}
                </span>
                <input className={input} value={buscaMoeda} onChange={e => setBuscaMoeda(e.target.value)} placeholder={tc[9]} aria-label={tc[9]} />
                <select className={input} value={form.moeda} onChange={e => { alterar("moeda", e.target.value); setBuscaMoeda(""); }}>
                  {!opcoesMoeda.some(m => m.c === form.moeda) && <option value={form.moeda}>{form.moeda}</option>}
                  {opcoesMoeda.map(m => <option key={m.c} value={m.c}>{m.c} — {m.nome} ({m.simbolo})</option>)}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.environment")}
                </span>

                <select
                  className={input}
                  value={form.ambienteIntegracao}
                  onChange={(e) =>
                    alterar(
                      "ambienteIntegracao",
                      e.target.value
                    )
                  }
                >
                  <option value="PRODUCAO">
                    {t("environments.production")}
                  </option>
                  <option value="HOMOLOGACAO">
                    {t("environments.staging")}
                  </option>
                  <option value="SANDBOX">
                    {t("environments.sandbox")}
                  </option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.externalAccount")}
                </span>
                <input
                  className={input}
                  value={form.contaExternaId}
                  onChange={(e) =>
                    alterar(
                      "contaExternaId",
                      e.target.value
                    )
                  }
                />
              </label>
            </div>

            <h3 className="mt-7 text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t("sections.bankData")}
            </h3>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-semibold">{tb[0]}</span>
                <select className={input} value={form.paisBanco} onChange={e => { const paisBanco = e.target.value; setForm(a => ({ ...a, paisBanco })); setSugerirBanco(false); }}>
                  <option value="">{tb[8]}</option>
                  {opcoesPais.map(p => <option key={p.c} value={p.c}>{p.nome} ({p.c})</option>)}
                </select>
              </label>
              <div className="space-y-1">
                <label htmlFor="busca-banco" className="text-sm font-semibold">{tb[1]}</label>
                <input id="busca-banco" className={input} value={buscaBanco} placeholder={tb[2]} onFocus={() => setSugerirBanco(true)} onChange={e => { setBuscaBanco(e.target.value); alterar("nomeBanco", e.target.value); setSugerirBanco(true); }} />
                {sugerirBanco && <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-700">
                  <p className="p-2 text-xs text-slate-500">{tb[4]}</p>
                  {buscarInstituicoesBancarias(buscaBanco, form.paisBanco, 30, catalogoGlobal).map(b => <button key={b.id} type="button" className="flex w-full items-center gap-3 border-b border-slate-100 px-3 py-2 text-left text-sm hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:border-slate-800 dark:hover:bg-slate-800" onClick={() => {
                    setBuscaBanco(b.nome); setSugerirBanco(false);
                    setForm(a => ({ ...a, nomeBanco: b.nome, paisBanco: b.pais === "MULTI" ? a.paisBanco : b.pais }));
                  }}><IdentidadeBanco nome={b.nome} pais={b.pais} /><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{b.nome}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{b.pais === "MULTI" ? "🌐" : (nomesPais.of(b.pais) || b.pais)}{b.codigos.length ? " · " + b.codigos.map(c => c.valor).join(", ") : ""}</span></span></button>)}
                  <button type="button" className="w-full border-t p-2 text-left text-sm font-semibold text-blue-600 dark:text-blue-300" onClick={() => setSugerirBanco(false)}>{tb[3]}</button>
                </div>}
              </div>
              <label className="space-y-1"><span className="text-sm font-semibold">IBAN</span><input className={input} value={form.iban} onChange={e => alterar("iban", e.target.value)} /></label>
              <label className="space-y-1"><span className="text-sm font-semibold">SWIFT/BIC</span><input className={input} value={form.swiftBic} onChange={e => alterar("swiftBic", e.target.value)} /></label>
              <label className="space-y-1"><span className="text-sm font-semibold">{tb[7]}</span><input className={input} value={form.routingNumber} onChange={e => alterar("routingNumber", e.target.value)} /></label>
            </div>

            <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.bankCode")}
                </span>
                <input
                  className={input}
                  value={form.bancoCodigo}
                  onChange={(e) =>
                    alterar("bancoCodigo", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.agency")}
                </span>
                <input
                  className={input}
                  value={form.agencia}
                  onChange={(e) =>
                    alterar("agencia", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.account")}
                </span>
                <input
                  className={input}
                  value={form.conta}
                  onChange={(e) =>
                    alterar("conta", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.digit")}
                </span>
                <input
                  className={input}
                  value={form.contaDigito}
                  onChange={(e) =>
                    alterar("contaDigito", e.target.value)
                  }
                />
              </label>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.holderName")}
                </span>
                <input
                  className={input}
                  value={form.titularNome}
                  onChange={(e) =>
                    alterar("titularNome", e.target.value)
                  }
                />
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.holderDocument")}
                </span>
                <input
                  className={input}
                  value={form.titularDocumento}
                  onChange={(e) =>
                    alterar(
                      "titularDocumento",
                      e.target.value
                    )
                  }
                />
              </label>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{px[0]}</span>
                <select className={input} value={form.pixTipo} onChange={(e)=>alterar("pixTipo",e.target.value)}>
                  <option value="">{px[2]}</option><option value="CPF">CPF</option><option value="CNPJ">CNPJ</option><option value="EMAIL">E-mail</option><option value="TELEFONE">{px[3]}</option><option value="ALEATORIA">{px[4]}</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{px[1]}</span>
                <input className={input} value={form.pixChave} maxLength={254} autoComplete="off" onChange={(e)=>alterar("pixChave",e.target.value)}/>
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400 md:col-span-2">{px[5]}</p>
            </div>
            <h3 className="mt-7 text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t("sections.security")}
            </h3>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.credentials")}
                </span>

                <input
                  type="password"
                  autoComplete="new-password"
                  className={input}
                  value={form.credencial}
                  onChange={(e) =>
                    alterar("credencial", e.target.value)
                  }
                  placeholder={
                    editando?.credenciaisConfiguradas
                      ? t("placeholders.keepCredential")
                      : t("placeholders.credential")
                  }
                />

                {editando?.credenciaisConfiguradas && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {t("security.credentialConfigured")}
                  </p>
                )}
              </label>

              <label className="space-y-1">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {t("fields.webhookSecret")}
                </span>

                <input
                  type="password"
                  autoComplete="new-password"
                  className={input}
                  value={form.webhookSecret}
                  onChange={(e) =>
                    alterar(
                      "webhookSecret",
                      e.target.value
                    )
                  }
                  placeholder={
                    editando?.webhookSecretConfigurado
                      ? t("placeholders.keepWebhookSecret")
                      : t("placeholders.webhookSecret")
                  }
                />

                {editando?.webhookSecretConfigurado && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {t("security.webhookConfigured")}
                  </p>
                )}
              </label>
            </div>

            <p className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs leading-5 text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              {t("security.explanation")}
            </p>
            {form.provedor === "ASAAS" && <AjudaCredenciaisAsaas tokenExistente={!!editando?.webhookSecretConfigurado} tokenDigitado={!!form.webhookSecret} onGerar={valor => alterar("webhookSecret", valor)} />}

            <h3 className="mt-7 text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t("sections.options")}
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Opcao
                label={t("options.integrationActive")}
                checked={form.integracaoAtiva}
                onChange={(v) =>
                  alterar("integracaoAtiva", form.provedor === "ASAAS" && v)
                }
              />

              <Opcao
                label={t("options.webhookActive")}
                checked={form.webhookAtivo}
                onChange={(v) =>
                  alterar("webhookAtivo", form.provedor === "ASAAS" && v)
                }
              />

              <Opcao
                label={t("options.supportsBoleto")}
                checked={form.suportaBoleto}
                onChange={(v) =>
                  alterar("suportaBoleto", form.provedor === "ASAAS" && v)
                }
              />

              <Opcao
                label={t("options.defaultReceipts")}
                checked={form.padraoRecebimentos}
                onChange={(v) =>
                  alterar("padraoRecebimentos", v)
                }
              />

              <Opcao
                label={t("options.accountActive")}
                checked={form.ativa}
                onChange={(v) =>
                  alterar("ativa", v)
                }
              />
            </div>

            {erro && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {erro}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={salvando}
                onClick={() => setModal(false)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {t("cancel")}
              </button>

              <button
                type="submit"
                disabled={salvando}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {salvando
                  ? t("saving")
                  : t("save")}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

// Identidade visual local: monogramas, nao marcas oficiais.
function IdentidadeBanco({ nome, pais }: { nome: string; pais?: string | null }) {
  const sigla = nome.trim().split(/\s+/).slice(0, 2).map(p => Array.from(p)[0] || "").join("").toUpperCase() || "–";
  const codigo = (pais || "").toUpperCase();
  const bandeira = /^[A-Z]{2}$/.test(codigo) ? String.fromCodePoint(...Array.from(codigo).map(c => c.charCodeAt(0) + 127397)) : "🌐";
  return <span aria-hidden="true" className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200">
    {sigla}<span className="absolute -bottom-1 -right-1 rounded bg-white px-0.5 text-xs dark:bg-slate-900">{bandeira}</span>
  </span>;
}

function Opcao({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (valor: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) =>
          onChange(event.target.checked)
        }
        className="h-4 w-4"
      />

      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>
    </label>
  );
}