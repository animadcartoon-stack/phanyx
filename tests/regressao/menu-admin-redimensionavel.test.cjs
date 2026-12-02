const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const test = require('node:test');
const ts = require('typescript');
require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'CommonJS', moduleResolution: 'node' } });
const menu = require('../../lib/admin/menu-lateral.ts');
const shell = readFileSync('app/admin/AdminShell.tsx', 'utf8');
const css = readFileSync('app/admin/AdminShell.module.css', 'utf8');

test('largura do menu respeita os limites e conserva o padrão anterior', () => {
  assert.equal(menu.MENU_ADMIN_PADRAO, 288);
  assert.equal(menu.MENU_ADMIN_COMPACTO, 68);
  assert.equal(menu.limitarLarguraMenuAdmin(10), 200);
  assert.equal(menu.limitarLarguraMenuAdmin(500), 360);
  assert.equal(menu.limitarLarguraMenuAdmin(253.6), 254);
  assert.equal(menu.limitarLarguraMenuAdmin(NaN), 288);
});

test('preferências preservam a última largura expandida e rejeitam dados inválidos', () => {
  assert.deepEqual(menu.lerPreferenciasMenuAdmin('{"largura":312,"recolhido":true}'), { largura: 312, recolhido: true });
  assert.deepEqual(menu.lerPreferenciasMenuAdmin('{"largura":999,"recolhido":false}'), { largura: 360, recolhido: false });
  for (const valor of [null, '', 'inválido', '{}', '{"largura":"250","recolhido":true}', '{"largura":250,"recolhido":"false"}']) {
    assert.deepEqual(menu.lerPreferenciasMenuAdmin(valor), { largura: 288, recolhido: false });
  }
});

test('admin conserva uma única navegação, permissões e acesso aos grupos compactos', () => {
  assert.equal((shell.match(/<PortalNavigation\b/g) || []).length, 1);
  assert.equal((shell.match(/<nav data-portal-pages\b/g) || []).length, 1);
  assert.equal((shell.match(/data-admin-submenu className/g) || []).length, 12);
  assert.equal((shell.match(/data-admin-menu-group>/g) || []).length, 12);
  assert.match(shell, /function toggleMenu\(menu: string\)[\s\S]*?preferenciasMenu\.recolhido && window\.matchMedia[\s\S]*?recolhido: false[\s\S]*?setMenuAberto\(menu\)/);
  assert.match(shell, /\['ADMIN', 'SUPER_ADMIN'\]\.includes\(roleUsuario\) && !modoSuporte/);
  assert.match(shell, /phanyx:admin:menu:v1:\$\{usuarioInicial\.id\}:\$\{usuarioInicial\.instituicaoId/);
  assert.match(shell, /chaveMenuCarregada !== chaveMenuAdmin/);
  assert.match(shell, /data-admin-main=\{esconderSidebar \? undefined : "true"\}/);
  assert.match(shell, /!esconderSidebar && \(\s*<div className=\{styles\.menuDivider\}/);
  assert.match(css, /@media \(min-width: 64rem\)/);
  assert.match(css, /data-admin-menu-compacto="true"[\s\S]*?\[data-admin-submenu\] \{ display: none; \}/);
});

// Executa os handlers reais do JSX em uma casca DOM mínima, não o portal inteiro.
function criarFixture() {
  const ast = ts.createSourceFile('AdminShell.tsx', shell, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let divisor;
  const funcoes = {};
  function visitar(no) {
    if (ts.isJsxOpeningElement(no) && no.attributes.properties.some(p => ts.isJsxAttribute(p) && p.name.getText(ast) === 'role' && p.initializer?.getText(ast) === '"separator"')) divisor = no;
    if (ts.isFunctionDeclaration(no) && ['ajustarLarguraMenu', 'alternarMenuCompacto', 'toggleMenu'].includes(no.name?.text)) funcoes[no.name.text] = no.getText(ast);
    ts.forEachChild(no, visitar);
  }
  visitar(ast);
  assert.ok(divisor);
  const eventos = divisor.attributes.properties.filter(p => ts.isJsxAttribute(p) && /^on/.test(p.name.getText(ast))).map(p => {
    const evento = p.name.getText(ast).slice(2).toLowerCase();
    return `divisor.addEventListener(${JSON.stringify(evento)}, ${p.initializer.expression.getText(ast)});`;
  }).join('\n');
  const codigo = `
    const { limitarLarguraMenuAdmin, MENU_ADMIN_COMPACTO, MENU_ADMIN_MIN, MENU_ADMIN_MAX } = globalThis.menu;
    const raiz = document.querySelector('.workspace'), divisor = document.querySelector('.menuDivider');
    let preferenciasMenu = { largura: 288, recolhido: false }, larguraMenu = 288, grupo = 'configuracoes';
    const arrasteMenu = { current: null };
    function render() {
      larguraMenu = preferenciasMenu.recolhido ? MENU_ADMIN_COMPACTO : preferenciasMenu.largura;
      raiz.style.setProperty('--phanyx-admin-menu-width', larguraMenu + 'px');
      raiz.dataset.adminMenuCompacto = String(preferenciasMenu.recolhido);
      document.querySelector('[data-admin-submenu]').hidden = grupo !== 'configuracoes';
    }
    function setPreferenciasMenu(p) { preferenciasMenu = typeof p === 'function' ? p(preferenciasMenu) : p; render(); }
    function setMenuAberto(p) { grupo = typeof p === 'function' ? p(grupo) : p; render(); }
    ${Object.values(funcoes).join('\n')}
    ${eventos}
    document.querySelector('.menuControls button').addEventListener('click', alternarMenuCompacto);
    document.querySelector('[data-group-button]').addEventListener('click', () => toggleMenu('configuracoes'));
    render();`;
  const js = ts.transpileModule(codigo, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const helper = ts.transpileModule(readFileSync('lib/admin/menu-lateral.ts', 'utf8').replace(/^export /gm, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return `<!doctype html><html data-theme="light"><style>
    *{box-sizing:border-box}body{margin:0} .workspace{display:flex;min-height:100vh;flex-direction:column}
    aside{background:white;padding:16px} nav{display:flex;flex-direction:column} nav a,nav button{display:flex;align-items:center;gap:8px} main{flex:1;min-width:0}
    html[data-theme] main{width:100%!important;max-width:100%!important;min-width:0!important}
    @media(min-width:64rem){.workspace{flex-direction:row}aside{position:fixed;top:0;left:0;height:100vh;width:288px;padding:24px;overflow-y:auto}main{margin-left:288px;padding:40px}}
    ${css}
  </style><div class="workspace"><aside data-admin-sidebar><div class="menuControls"><button>«</button></div>
  <div data-portal-preferences>Preferências</div><nav data-portal-pages><a href="#"><span data-admin-menu-icon>📊</span><span data-admin-menu-label>Painel</span></a>
  <div><button data-group-button><span data-admin-menu-group><span data-admin-menu-icon>⚙</span><span data-admin-menu-label>Configurações</span></span><span>▸</span></button><div data-admin-submenu><a href="#">Instituição</a></div></div></nav></aside>
  <div class="menuDivider" role="separator" tabindex="0"><span></span></div><main data-admin-main>Documento</main></div>
  <script>(() => { ${helper} globalThis.menu={${Object.keys(menu).join(',')}}; })();${js}</script></html>`;
}

if (process.env.PHANYX_MENU_FIXTURE) {
  require('node:fs').writeFileSync(process.env.PHANYX_MENU_FIXTURE, criarFixture());
} else test('Chromium: divisória real, modo compacto, grupos, teclado e layout responsivo', async t => {
  const local = [process.env.CHROME_EXECUTABLE_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium'].find(p => p && existsSync(p));
  if (!local && process.platform !== 'linux') return t.skip('Configure CHROME_EXECUTABLE_PATH.');
  const chromium = (await import('@sparticuz/chromium')).default;
  const browser = await require('puppeteer-core').launch({ executablePath: local || await chromium.executablePath(), args: local ? ['--no-sandbox'] : chromium.args, headless: local ? true : 'shell' });
  t.after(() => browser.close());
  const pagina = await browser.newPage();
  await pagina.setViewport({ width: 1440, height: 900 });
  await pagina.setContent(criarFixture());
  const medir = () => pagina.evaluate(() => {
    const a = document.querySelector('aside').getBoundingClientRect(), m = document.querySelector('main').getBoundingClientRect();
    return { largura: a.width, esquerda: m.left, direita: m.right, divisor: getComputedStyle(document.querySelector('.menuDivider')).display, submenu: getComputedStyle(document.querySelector('[data-admin-submenu]')).display };
  });
  assert.equal((await medir()).largura, 288);
  await pagina.mouse.move(293, 450); await pagina.mouse.down(); await pagina.mouse.move(365, 450, { steps: 8 }); await pagina.mouse.up();
  assert.deepEqual(await medir(), { largura: 360, esquerda: 360, direita: 1440, divisor: 'flex', submenu: 'block' });
  await pagina.click('.menuControls button');
  assert.deepEqual(await medir(), { largura: 68, esquerda: 68, direita: 1440, divisor: 'flex', submenu: 'none' });
  await pagina.click('[data-group-button]');
  assert.equal((await medir()).largura, 360); assert.equal((await medir()).submenu, 'block');
  await pagina.focus('.menuDivider'); await pagina.keyboard.press('Home');
  assert.equal((await medir()).largura, 200);
  await pagina.keyboard.press('ArrowLeft'); assert.equal((await medir()).largura, 68);
  await pagina.keyboard.press('Enter'); assert.equal((await medir()).largura, 200);
  for (const width of [1024, 1366, 1920]) {
    await pagina.setViewport({ width, height: 900 });
    const m = await medir(); assert.equal(m.largura, 200); assert.equal(m.esquerda, 200); assert.equal(m.direita, width);
  }
  await pagina.click('.menuControls button');
  await pagina.setViewport({ width: 390, height: 844 });
  const mobile = await medir(); assert.equal(mobile.divisor, 'none'); assert.equal(mobile.submenu, 'block'); assert.equal(mobile.esquerda, 0); assert.equal(mobile.direita, 390);
});
