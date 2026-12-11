const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const client = fs.readFileSync("app/removedor-de-fundo/RemovedorDeFundoClient.tsx", "utf8");
const page = fs.readFileSync("components/marketing/BackgroundRemoverPage.tsx", "utf8");
const dict = { exports: {} };
new Function("module", "exports", ts.transpileModule(fs.readFileSync("lib/background-remover-i18n.ts", "utf8"),
  { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(dict, dict.exports);

test("varinha usa o texto do idioma da página e idioma da navegação não é fixo", () => {
  assert.match(client, /tr\("Valor atual:"\)\}\s*\{toleranciaVarinha\}/);
  assert.match(page, /aria-label=\{backgroundRemoverT\(locale, "Idioma"\)\}/);
  assert.equal(dict.exports.backgroundRemoverT("fr-FR", "Valor atual:"), "Valeur actuelle :");
  assert.equal(dict.exports.backgroundRemoverT("en-US", "Idioma"), "Language");
});

test("envio de imagem é acessível ao teclado e rejeita arquivos acima do limite antes de limpar a edição", () => {
  const upload = client.split("function carregarImagem(file: File)")[1].split("const reader =")[0];
  assert.match(upload, /file\.size > LIMITE_IMAGEM_BYTES[\s\S]*return;[\s\S]*setImagemFinal\(null\)/);
  assert.match(client, /type="file"\s+accept="image\/\*"\s+className="sr-only"/);
  assert.match(client, /focus-within:ring-2/);
});

test("a página continua pública e o tema escuro não depende da preferência do portal", () => {
  assert.match(page, /<main className="min-h-screen bg-slate-950 text-white">/);
  assert.doesNotMatch(page, /PhanyxThemeToggle|withAuth/);
});

test("recorte de imagem pequena fica dentro da foto e zoom não altera a área em pixels", () => {
  const cropFile = "lib/background-remover-crop.ts";
  const m = { exports: {} };
  new Function("module", "exports", ts.transpileModule(fs.readFileSync(cropFile, "utf8"),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText)(m, m.exports);
  const { corteInicial, limitarCorte, corteParaPixels } = m.exports;
  const caixa = { largura: 160, altura: 120 };
  assert.deepEqual(corteInicial(caixa), { x: 16, y: 12, largura: 128, altura: 96 });
  assert.deepEqual(limitarCorte({ x: 60, y: 40, largura: 320, altura: 320 }, caixa),
    { x: 0, y: 0, largura: 160, altura: 120 });
  assert.deepEqual(corteParaPixels({ x: 16, y: 12, largura: 128, altura: 96 }, caixa, { largura: 640, altura: 480 }),
    { x: 64, y: 48, largura: 512, altura: 384 });
  assert.deepEqual(corteParaPixels({ x: 60, y: 40, largura: 320, altura: 320 }, { largura: 15, altura: 9 }, { largura: 15, altura: 9 }),
    { x: 0, y: 0, largura: 15, altura: 9 });
  const modal = fs.readFileSync("app/removedor-de-fundo/components/CropImageModal.tsx", "utf8");
  assert.match(modal, /\(e\.clientX - inicio\.x\) \/ zoom/);
});

test("textos estáticos do editor e avisos de IA não caem no português nos demais idiomas", () => {
  const ast = (text) => ts.createSourceFile("removedor.tsx", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const percorrer = (node, fn) => { fn(node); ts.forEachChild(node, (child) => percorrer(child, fn)); };
  let catalogo;
  percorrer(ast(fs.readFileSync("lib/background-remover-i18n.ts", "utf8")), (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === "translations") {
      catalogo = node.initializer.expression ?? node.initializer;
    }
  });
  const keys = new Set();
  for (const source of [client, page, fs.readFileSync("app/removedor-de-fundo/components/CropImageModal.tsx", "utf8")]) {
    percorrer(ast(source), (node) => {
      if (!ts.isCallExpression(node)) return;
      const method = node.expression.getText();
      const key = node.arguments[{tr: 0, backgroundRemoverT: 1, mensagemFalhaApi: 2}[method]];
      if (key && ts.isStringLiteral(key)) keys.add(key.text);
    });
  }
  assert(keys.size > 100);
  for (const locale of catalogo.properties) {
    const available = new Set(locale.initializer.properties.map((item) => item.name.text));
    assert.deepEqual([...keys].filter((key) => !available.has(key)), [], locale.name.text);
  }
});
