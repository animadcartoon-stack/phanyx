// Catalogo inicial de sugestoes, nao um diretorio de roteamento validado.
// Codigos nacionais devem ser confirmados antes de movimentar dinheiro.
export type InstituicaoCatalogo = { id: string; pais: string; nome: string; aliases: string[]; codigos: { tipo: string; valor: string }[] };
export const catalogoBancario: InstituicaoCatalogo[] = [
  {
    "id": "BR-1",
    "pais": "BR",
    "nome": "Banco do Brasil",
    "aliases": [
      "BB"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "001"
      }
    ]
  },
  {
    "id": "BR-2",
    "pais": "BR",
    "nome": "Santander",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "033"
      }
    ]
  },
  {
    "id": "BR-3",
    "pais": "BR",
    "nome": "Banco Inter",
    "aliases": [
      "Inter"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "077"
      }
    ]
  },
  {
    "id": "BR-4",
    "pais": "BR",
    "nome": "Caixa Economica Federal",
    "aliases": [
      "CEF"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "104"
      }
    ]
  },
  {
    "id": "BR-5",
    "pais": "BR",
    "nome": "Unicred",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "136"
      }
    ]
  },
  {
    "id": "BR-6",
    "pais": "BR",
    "nome": "Stone",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "197"
      }
    ]
  },
  {
    "id": "BR-7",
    "pais": "BR",
    "nome": "BTG Pactual",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "208"
      }
    ]
  },
  {
    "id": "BR-8",
    "pais": "BR",
    "nome": "Bradesco",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "237"
      }
    ]
  },
  {
    "id": "BR-9",
    "pais": "BR",
    "nome": "Nu Pagamentos",
    "aliases": [
      "Nubank"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "260"
      }
    ]
  },
  {
    "id": "BR-10",
    "pais": "BR",
    "nome": "PagBank",
    "aliases": [
      "PagSeguro"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "290"
      }
    ]
  },
  {
    "id": "BR-11",
    "pais": "BR",
    "nome": "Mercado Pago",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "323"
      }
    ]
  },
  {
    "id": "BR-12",
    "pais": "BR",
    "nome": "C6 Bank",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "336"
      }
    ]
  },
  {
    "id": "BR-13",
    "pais": "BR",
    "nome": "Itau Unibanco",
    "aliases": [
      "Itau"
    ],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "341"
      }
    ]
  },
  {
    "id": "BR-14",
    "pais": "BR",
    "nome": "Banco Safra",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "422"
      }
    ]
  },
  {
    "id": "BR-15",
    "pais": "BR",
    "nome": "Sicredi",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "748"
      }
    ]
  },
  {
    "id": "BR-16",
    "pais": "BR",
    "nome": "Sicoob",
    "aliases": [],
    "codigos": [
      {
        "tipo": "NUMERO_BANCARIO",
        "valor": "756"
      }
    ]
  },
  {
    "id": "BR-17",
    "pais": "BR",
    "nome": "Asaas",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-18",
    "pais": "BR",
    "nome": "Neon",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-19",
    "pais": "BR",
    "nome": "PicPay",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-20",
    "pais": "BR",
    "nome": "Banco Original",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-21",
    "pais": "BR",
    "nome": "Banco PAN",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-22",
    "pais": "BR",
    "nome": "Banco BMG",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-23",
    "pais": "BR",
    "nome": "Banco Daycoval",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-24",
    "pais": "BR",
    "nome": "Banco BV",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-25",
    "pais": "BR",
    "nome": "Banrisul",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-26",
    "pais": "BR",
    "nome": "Banestes",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-27",
    "pais": "BR",
    "nome": "Banco do Nordeste",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-28",
    "pais": "BR",
    "nome": "Banco da Amazonia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BR-29",
    "pais": "BR",
    "nome": "Banco BRB",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "PT-1",
    "pais": "PT",
    "nome": "Novo Banco",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0007"
      }
    ]
  },
  {
    "id": "PT-2",
    "pais": "PT",
    "nome": "Banco BPI",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0010"
      }
    ]
  },
  {
    "id": "PT-3",
    "pais": "PT",
    "nome": "Santander Totta",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0018"
      }
    ]
  },
  {
    "id": "PT-4",
    "pais": "PT",
    "nome": "ActivoBank",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0023"
      }
    ]
  },
  {
    "id": "PT-5",
    "pais": "PT",
    "nome": "Banco Comercial Portugues",
    "aliases": [
      "Millennium BCP"
    ],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0033"
      }
    ]
  },
  {
    "id": "PT-6",
    "pais": "PT",
    "nome": "Caixa Geral de Depositos",
    "aliases": [
      "CGD"
    ],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0035"
      }
    ]
  },
  {
    "id": "PT-7",
    "pais": "PT",
    "nome": "Banco Montepio",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0036"
      }
    ]
  },
  {
    "id": "PT-8",
    "pais": "PT",
    "nome": "Credito Agricola",
    "aliases": [],
    "codigos": [
      {
        "tipo": "CODIGO_IBAN_PT",
        "valor": "0045"
      }
    ]
  },
  {
    "id": "PT-9",
    "pais": "PT",
    "nome": "Banco Invest",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "PT-10",
    "pais": "PT",
    "nome": "Banco Finantia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "PT-11",
    "pais": "PT",
    "nome": "Banco CTT",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "PT-12",
    "pais": "PT",
    "nome": "Banco BAI Europa",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-1",
    "pais": "US",
    "nome": "JPMorgan Chase",
    "aliases": [
      "Chase"
    ],
    "codigos": []
  },
  {
    "id": "US-2",
    "pais": "US",
    "nome": "Bank of America",
    "aliases": [
      "BofA"
    ],
    "codigos": []
  },
  {
    "id": "US-3",
    "pais": "US",
    "nome": "Wells Fargo",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-4",
    "pais": "US",
    "nome": "Citibank",
    "aliases": [
      "Citi"
    ],
    "codigos": []
  },
  {
    "id": "US-5",
    "pais": "US",
    "nome": "Capital One",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-6",
    "pais": "US",
    "nome": "U.S. Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-7",
    "pais": "US",
    "nome": "PNC Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-8",
    "pais": "US",
    "nome": "TD Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-9",
    "pais": "US",
    "nome": "Truist",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-10",
    "pais": "US",
    "nome": "Goldman Sachs",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-11",
    "pais": "US",
    "nome": "Morgan Stanley",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-12",
    "pais": "US",
    "nome": "Ally Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-13",
    "pais": "US",
    "nome": "Discover Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-14",
    "pais": "US",
    "nome": "SoFi Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-15",
    "pais": "US",
    "nome": "Chime",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-16",
    "pais": "US",
    "nome": "Varo Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-17",
    "pais": "US",
    "nome": "American Express National Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-18",
    "pais": "US",
    "nome": "Fifth Third Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-19",
    "pais": "US",
    "nome": "Citizens Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "US-20",
    "pais": "US",
    "nome": "Huntington Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-1",
    "pais": "FR",
    "nome": "BNP Paribas",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-2",
    "pais": "FR",
    "nome": "Credit Agricole",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-3",
    "pais": "FR",
    "nome": "Societe Generale",
    "aliases": [
      "SG"
    ],
    "codigos": []
  },
  {
    "id": "FR-4",
    "pais": "FR",
    "nome": "Credit Mutuel",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-5",
    "pais": "FR",
    "nome": "Caisse d Epargne",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-6",
    "pais": "FR",
    "nome": "Banque Populaire",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-7",
    "pais": "FR",
    "nome": "La Banque Postale",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-8",
    "pais": "FR",
    "nome": "LCL",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-9",
    "pais": "FR",
    "nome": "BoursoBank",
    "aliases": [
      "Boursorama"
    ],
    "codigos": []
  },
  {
    "id": "FR-10",
    "pais": "FR",
    "nome": "Fortuneo",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-11",
    "pais": "FR",
    "nome": "Hello bank!",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-12",
    "pais": "FR",
    "nome": "Nickel",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-13",
    "pais": "FR",
    "nome": "Qonto",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "FR-14",
    "pais": "FR",
    "nome": "CIC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-1",
    "pais": "ES",
    "nome": "Banco Santander",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-2",
    "pais": "ES",
    "nome": "BBVA",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-3",
    "pais": "ES",
    "nome": "CaixaBank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-4",
    "pais": "ES",
    "nome": "Banco Sabadell",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-5",
    "pais": "ES",
    "nome": "Bankinter",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-6",
    "pais": "ES",
    "nome": "Openbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-7",
    "pais": "ES",
    "nome": "Unicaja Banco",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-8",
    "pais": "ES",
    "nome": "Abanca",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-9",
    "pais": "ES",
    "nome": "Ibercaja",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-10",
    "pais": "ES",
    "nome": "Kutxabank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-11",
    "pais": "ES",
    "nome": "ING",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-12",
    "pais": "ES",
    "nome": "EVO Banco",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ES-13",
    "pais": "ES",
    "nome": "MyInvestor",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-1",
    "pais": "GB",
    "nome": "Barclays",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-2",
    "pais": "GB",
    "nome": "HSBC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-3",
    "pais": "GB",
    "nome": "Lloyds Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-4",
    "pais": "GB",
    "nome": "NatWest",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-5",
    "pais": "GB",
    "nome": "Royal Bank of Scotland",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-6",
    "pais": "GB",
    "nome": "Santander UK",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-7",
    "pais": "GB",
    "nome": "Monzo",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-8",
    "pais": "GB",
    "nome": "Starling Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-9",
    "pais": "GB",
    "nome": "Metro Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-10",
    "pais": "GB",
    "nome": "Nationwide",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "GB-11",
    "pais": "GB",
    "nome": "First Direct",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-1",
    "pais": "DE",
    "nome": "Deutsche Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-2",
    "pais": "DE",
    "nome": "Commerzbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-3",
    "pais": "DE",
    "nome": "Sparkasse",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-4",
    "pais": "DE",
    "nome": "Volksbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-5",
    "pais": "DE",
    "nome": "Postbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-6",
    "pais": "DE",
    "nome": "ING",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-7",
    "pais": "DE",
    "nome": "N26",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-8",
    "pais": "DE",
    "nome": "DKB",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "DE-9",
    "pais": "DE",
    "nome": "Comdirect",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-1",
    "pais": "IT",
    "nome": "UniCredit",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-2",
    "pais": "IT",
    "nome": "Intesa Sanpaolo",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-3",
    "pais": "IT",
    "nome": "Banco BPM",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-4",
    "pais": "IT",
    "nome": "BPER Banca",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-5",
    "pais": "IT",
    "nome": "FinecoBank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-6",
    "pais": "IT",
    "nome": "Mediobanca",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IT-7",
    "pais": "IT",
    "nome": "illimity Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-1",
    "pais": "CA",
    "nome": "Royal Bank of Canada",
    "aliases": [
      "RBC"
    ],
    "codigos": []
  },
  {
    "id": "CA-2",
    "pais": "CA",
    "nome": "TD Canada Trust",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-3",
    "pais": "CA",
    "nome": "Scotiabank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-4",
    "pais": "CA",
    "nome": "BMO",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-5",
    "pais": "CA",
    "nome": "CIBC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-6",
    "pais": "CA",
    "nome": "National Bank of Canada",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-7",
    "pais": "CA",
    "nome": "Tangerine",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CA-8",
    "pais": "CA",
    "nome": "EQ Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-1",
    "pais": "AU",
    "nome": "Commonwealth Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-2",
    "pais": "AU",
    "nome": "Westpac",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-3",
    "pais": "AU",
    "nome": "ANZ",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-4",
    "pais": "AU",
    "nome": "National Australia Bank",
    "aliases": [
      "NAB"
    ],
    "codigos": []
  },
  {
    "id": "AU-5",
    "pais": "AU",
    "nome": "Macquarie Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-6",
    "pais": "AU",
    "nome": "Bendigo Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AU-7",
    "pais": "AU",
    "nome": "Up",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "NL-1",
    "pais": "NL",
    "nome": "ING",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "NL-2",
    "pais": "NL",
    "nome": "ABN AMRO",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "NL-3",
    "pais": "NL",
    "nome": "Rabobank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "NL-4",
    "pais": "NL",
    "nome": "bunq",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "NL-5",
    "pais": "NL",
    "nome": "SNS Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BE-1",
    "pais": "BE",
    "nome": "KBC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BE-2",
    "pais": "BE",
    "nome": "Belfius",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BE-3",
    "pais": "BE",
    "nome": "BNP Paribas Fortis",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "BE-4",
    "pais": "BE",
    "nome": "ING Belgium",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CH-1",
    "pais": "CH",
    "nome": "UBS",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CH-2",
    "pais": "CH",
    "nome": "PostFinance",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CH-3",
    "pais": "CH",
    "nome": "Raiffeisen",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CH-4",
    "pais": "CH",
    "nome": "Zurcher Kantonalbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CH-5",
    "pais": "CH",
    "nome": "Yuh",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-1",
    "pais": "JP",
    "nome": "MUFG Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-2",
    "pais": "JP",
    "nome": "Mizuho Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-3",
    "pais": "JP",
    "nome": "SMBC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-4",
    "pais": "JP",
    "nome": "Japan Post Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-5",
    "pais": "JP",
    "nome": "Rakuten Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "JP-6",
    "pais": "JP",
    "nome": "PayPay Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-1",
    "pais": "MX",
    "nome": "BBVA Mexico",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-2",
    "pais": "MX",
    "nome": "Banorte",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-3",
    "pais": "MX",
    "nome": "Santander Mexico",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-4",
    "pais": "MX",
    "nome": "Banamex",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-5",
    "pais": "MX",
    "nome": "HSBC Mexico",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-6",
    "pais": "MX",
    "nome": "Nu Mexico",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MX-7",
    "pais": "MX",
    "nome": "Hey Banco",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-1",
    "pais": "AR",
    "nome": "Banco Nacion",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-2",
    "pais": "AR",
    "nome": "Banco Galicia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-3",
    "pais": "AR",
    "nome": "Banco Santander Argentina",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-4",
    "pais": "AR",
    "nome": "Banco Macro",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-5",
    "pais": "AR",
    "nome": "BBVA Argentina",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-6",
    "pais": "AR",
    "nome": "Uala",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "AR-7",
    "pais": "AR",
    "nome": "Mercado Pago",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-1",
    "pais": "CL",
    "nome": "BancoEstado",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-2",
    "pais": "CL",
    "nome": "Banco de Chile",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-3",
    "pais": "CL",
    "nome": "Santander Chile",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-4",
    "pais": "CL",
    "nome": "BCI",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-5",
    "pais": "CL",
    "nome": "Scotiabank Chile",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CL-6",
    "pais": "CL",
    "nome": "Tenpo",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-1",
    "pais": "CO",
    "nome": "Bancolombia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-2",
    "pais": "CO",
    "nome": "Davivienda",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-3",
    "pais": "CO",
    "nome": "Banco de Bogota",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-4",
    "pais": "CO",
    "nome": "BBVA Colombia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-5",
    "pais": "CO",
    "nome": "Nequi",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "CO-6",
    "pais": "CO",
    "nome": "Nu Colombia",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IN-1",
    "pais": "IN",
    "nome": "State Bank of India",
    "aliases": [
      "SBI"
    ],
    "codigos": []
  },
  {
    "id": "IN-2",
    "pais": "IN",
    "nome": "HDFC Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IN-3",
    "pais": "IN",
    "nome": "ICICI Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IN-4",
    "pais": "IN",
    "nome": "Axis Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IN-5",
    "pais": "IN",
    "nome": "Kotak Mahindra Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "IN-6",
    "pais": "IN",
    "nome": "Paytm Payments Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "SG-1",
    "pais": "SG",
    "nome": "DBS",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "SG-2",
    "pais": "SG",
    "nome": "OCBC",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "SG-3",
    "pais": "SG",
    "nome": "UOB",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "SG-4",
    "pais": "SG",
    "nome": "Standard Chartered",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "SG-5",
    "pais": "SG",
    "nome": "Trust Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ZA-1",
    "pais": "ZA",
    "nome": "Standard Bank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ZA-2",
    "pais": "ZA",
    "nome": "First National Bank",
    "aliases": [
      "FNB"
    ],
    "codigos": []
  },
  {
    "id": "ZA-3",
    "pais": "ZA",
    "nome": "Absa",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ZA-4",
    "pais": "ZA",
    "nome": "Nedbank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ZA-5",
    "pais": "ZA",
    "nome": "Capitec",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "ZA-6",
    "pais": "ZA",
    "nome": "TymeBank",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-1",
    "pais": "MULTI",
    "nome": "Wise",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-2",
    "pais": "MULTI",
    "nome": "Revolut",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-3",
    "pais": "MULTI",
    "nome": "Payoneer",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-4",
    "pais": "MULTI",
    "nome": "PayPal",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-5",
    "pais": "MULTI",
    "nome": "Stripe",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-6",
    "pais": "MULTI",
    "nome": "Airwallex",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-7",
    "pais": "MULTI",
    "nome": "Mercado Pago",
    "aliases": [],
    "codigos": []
  },
  {
    "id": "MULTI-8",
    "pais": "MULTI",
    "nome": "Western Union",
    "aliases": [],
    "codigos": []
  }
];
export function normalizarBuscaBancaria(valor: string): string { return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }
export function buscarInstituicoesBancarias(termo: string, pais = '', limite = 30, fonte: InstituicaoCatalogo[] = catalogoBancario): InstituicaoCatalogo[] {
 const q = normalizarBuscaBancaria(termo);
 const p = pais.trim().toUpperCase();
 return fonte.filter(b => (!p || b.pais === p || b.pais === 'MULTI') && (!q || [b.nome,...b.aliases,...b.codigos.map(c=>c.valor)].some(v=>normalizarBuscaBancaria(v).includes(q)))).sort((a,b)=> Number(b.codigos.some(c=>c.valor===q))-Number(a.codigos.some(c=>c.valor===q)) || a.nome.localeCompare(b.nome)).slice(0,Math.max(0,limite));
}
