import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { once } from 'node:events';

const require = createRequire(import.meta.url);
const { chromium, webkit, firefox, devices } = require('playwright');
const fontFiles = ['fonts/luckiest-guy-latin.woff2', 'fonts/fredoka-latin.woff2'];
const publicFiles = ['index.html', 'styles.css', 'offline/balance-dispatch.js', ...fontFiles];
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', woff2: 'font/woff2' };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname.replace(/^\/demo\//, '/');
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!publicFiles.includes(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(`../${file}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/`;
const levels = [
  [['oats', 'l1'], ['jam', 'l2'], ['juice', 'r1']],
  [['tea', 'lf'], ['jam', 'ln'], ['coffee', 'rn']],
  [['tea', 'lf'], ['jam', 'lm'], ['oats', 'rm'], ['coffee', 'ln'], ['juice', 'rn']],
];
const product = (page, id) => page.locator(`[data-product="${id}"]`);
const slot = (page, id) => page.locator(`[data-slot="${id}"]`);
const action = (page, id) => page.locator(`[data-action="${id}"]`);
const introTitle = page => page.locator('#guide-title');

function monitor(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => errors.push(`Request failed ${request.url()}`));
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`HTTP ${response.status()} ${response.url()}`);
  });
  return errors;
}

async function activate(page, locator, input) {
  if (input === 'keyboard') {
    await locator.focus();
    await page.keyboard.press('Enter');
  } else if (input === 'touch') await locator.tap();
  else await locator.click();
}

async function enterGame(page, input = 'click', checkGuide = false) {
  await introTitle(page).waitFor();
  assert.equal(await page.locator('#play').isHidden(), true);
  await activate(page, action(page, 'start-practice'), input);
  assert.equal(await page.locator('#lesson-counter').textContent(), 'Step 1 of 8');
  assert.equal(await page.locator('#lesson-progress').evaluate(bar => bar.value), 1);
  if (checkGuide) {
    await activate(page, product(page, 'coffee'), input);
    assert.match(await page.locator('#lesson-feedback').textContent(), /Try the highlighted step/);
    assert.equal(await page.locator('#lesson-counter').textContent(), 'Step 1 of 8');
    assert.equal(await product(page, 'jam').getAttribute('data-guide-target'), '');
  }
  await activate(page, product(page, 'jam'), input);
  if (checkGuide) {
    await activate(page, slot(page, 'rn'), input);
    assert.equal(await page.locator('#load-count').textContent(), '0/4 loaded');
    assert.equal(await page.locator('#lesson-counter').textContent(), 'Step 2 of 8');
    await activate(page, action(page, 'guide-overview'), input);
    await activate(page, action(page, 'start-practice'), input);
    assert.equal(await page.locator('#lesson-counter').textContent(), 'Step 2 of 8');
  }
  await activate(page, slot(page, 'lf'), input);
  await activate(page, product(page, 'coffee'), input);
  await activate(page, slot(page, 'rf'), input);
  await activate(page, action(page, 'undo'), input);
  await activate(page, product(page, 'coffee'), input);
  await activate(page, slot(page, 'rn'), input);
  assert.equal(await action(page, 'dispatch').isDisabled(), true);
  await activate(page, product(page, 'cocoa'), input);
  await activate(page, slot(page, 'ln'), input);
  await activate(page, product(page, 'crackers'), input);
  await activate(page, slot(page, 'rf'), input);
  assert.equal(await page.locator('#lesson-counter').textContent(), 'Step 8 of 8');
  await activate(page, action(page, 'dispatch'), input);
  await page.getByRole('heading', { name: 'Practice order dispatched' }).waitFor();
  await activate(page, action(page, 'finish-practice'), input);
  await page.getByRole('heading', { name: 'Split the load' }).waitFor();
  assert.equal(await page.locator('#load-count').textContent(), '0/3 loaded');
}

async function openingScreen(page, input, checkRules = false) {
  const rules = action(page, 'show-rules');
  const toggle = action(page, 'toggle-demo');
  await introTitle(page).waitFor();
  const loadedFonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(face => face.status === 'loaded').map(face => face.family.replaceAll('"', '')).sort();
  });
  assert.deepEqual(loadedFonts, ['Fredoka', 'Luckiest Guy']);
  const fits = await page.evaluate(() => {
    const { clientWidth, clientHeight, scrollWidth, scrollHeight } = document.documentElement;
    return scrollWidth <= clientWidth && scrollHeight <= clientHeight &&
      [...document.querySelectorAll('#guide button:not([hidden])')].every(button => {
        const box = button.getBoundingClientRect();
        return box.top >= 0 && box.bottom <= clientHeight && box.width >= 44 && box.height >= 44;
      });
  });
  assert.equal(fits, true, `Opening screen overflows at ${JSON.stringify(page.viewportSize())}`);
  if (!checkRules) return;
  await activate(page, toggle, input);
  assert.equal(await page.locator('#demo-right-pull').textContent(), '4');
  assert.match(await page.locator('#demo-status').textContent(), /Balanced/);
  await activate(page, toggle, input);
  assert.equal(await page.locator('#demo-right-pull').textContent(), '8');
  await activate(page, rules, input);
  const dialog = page.getByRole('dialog', { name: 'How to play' });
  await dialog.waitFor();
  const close = dialog.getByRole('button', { name: 'Close' });
  assert.equal(await close.evaluate(el => document.activeElement === el), true);
  if (input === 'keyboard') await page.keyboard.press('Escape');
  else await activate(page, close, input);
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await rules.evaluate(el => document.activeElement === el), true);
}

async function journey(browser, { title, input, options, nested = false, offline = false }) {
  const page = await browser.newPage(options);
  const errors = monitor(page);
  try {
    const entry = offline ? pathToFileURL(join(offlineFolder, 'index.html')).href : nested ? `${url}demo/` : url;
    await page.goto(entry);
    await openingScreen(page, input, nested || input === 'touch');
    await enterGame(page, input, nested);
    const requestsDuringPlay = [];
    await page.locator('[data-product="oats"]').waitFor();
    page.on('request', request => requestsDuringPlay.push(request.url()));
    for (const [i, moves] of levels.entries()) {
      await page.getByText(`Order ${i + 1} of 3`, { exact: true }).waitFor();
      assert.equal(await action(page, 'dispatch').isDisabled(), true);
      for (const [item, destination] of moves) {
        await activate(page, product(page, item), input);
        await activate(page, slot(page, destination), input);
      }
      const undersized = await page.locator('button:visible').evaluateAll(elements =>
        elements.filter(el => el.offsetWidth < 44 || el.offsetHeight < 44)
          .map(el => [el.getAttribute('aria-label') || el.textContent.trim(), el.offsetWidth, el.offsetHeight]));
      assert.deepEqual(undersized, []);
      assert.equal(await page.evaluate(() =>
        document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
      await activate(page, action(page, 'dispatch'), input);
      assert.equal(await action(page, 'dispatch').isHidden(), true);
      assert.equal(await action(page, 'advance').evaluate(el => document.activeElement === el), true);
      await activate(page, action(page, 'advance'), input);
    }
    await page.getByRole('heading', { name: 'All orders dispatched' }).waitFor();
    assert.match(await page.locator('#result-total').textContent(), /11 placement actions/);
    await activate(page, action(page, 'replay'), input);
    await page.getByRole('heading', { name: 'Split the load' }).waitFor();
    assert.equal(await page.locator('#load-count').textContent(), '0/3 loaded');
    assert.deepEqual(errors, []);
    assert.deepEqual(requestsDuringPlay, []);
    console.log(`PASS ${title}`);
  } finally {
    await page.close();
  }
}

async function recovery(browser) {
  const page = await browser.newPage({ viewport: { width: 430, height: 800 } });
  const errors = monitor(page);
  try {
    await page.goto(url);
    await enterGame(page);
    await product(page, 'oats').click();
    await slot(page, 'l1').click();
    await action(page, 'open-guide').click();
    await activate(page, action(page, 'start-practice'), 'click');
    await page.locator('#practice-actions [data-action="resume"]').click();
    assert.equal(await slot(page, 'l1').getAttribute('data-occupant'), 'oats');
    await product(page, 'jam').click();
    await slot(page, 'r1').click();
    await slot(page, 'l1').click();
    await slot(page, 'r1').click();
    assert.equal(await slot(page, 'r1').getAttribute('data-occupant'), 'oats');
    await action(page, 'undo').click();
    assert.equal(await slot(page, 'r1').getAttribute('data-occupant'), 'jam');
    await product(page, 'juice').click();
    await slot(page, 'l1').click();
    assert.equal(await product(page, 'oats').isEnabled(), true);
    await action(page, 'undo').click();
    await slot(page, 'r1').click();
    await action(page, 'return').click();
    assert.equal(await slot(page, 'r1').getAttribute('data-occupant'), '');
    await action(page, 'hint').click();
    assert.equal(await page.locator('#principle-hint').isVisible(), true);
    await action(page, 'solution').click();
    assert.equal(await page.locator('#solution-hint li').count(), 3);
    await page.keyboard.press('Escape');
    assert.equal(await action(page, 'hint').evaluate(el => document.activeElement === el), true);
    await action(page, 'reset').click();
    await action(page, 'hint').click();
    assert.equal(await page.locator('#solution-hint').isVisible(), true);
    assert.equal(await page.locator('#load-count').textContent(), '0/3 loaded');
    assert.deepEqual(errors, []);
    console.log('PASS swaps, replacement, return, undo, reset, hint levels and focus');
  } finally {
    await page.close();
  }
}

async function dragScenario(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  const errors = monitor(page);
  async function startDrag(id) {
    const source = await product(page, id).boundingBox();
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.down();
    await page.mouse.move(source.x + source.width / 2 + 12, source.y + source.height / 2);
  }
  async function endDrag(destination) {
    const target = await slot(page, destination).boundingBox();
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
    await page.mouse.up();
  }
  try {
    await page.goto(url);
    await enterGame(page);
    await startDrag('oats');
    await endDrag('l1');
    assert.equal(await slot(page, 'l1').getAttribute('data-occupant'), 'oats');
    await product(page, 'jam').click();
    await slot(page, 'l2').click();
    assert.equal(await slot(page, 'l2').getAttribute('data-occupant'), 'jam');
    await startDrag('juice');
    await page.keyboard.press('Escape');
    await endDrag('r2');
    assert.equal(await slot(page, 'r2').getAttribute('data-occupant'), '');
    await startDrag('juice');
    await page.mouse.move(5, 5);
    await page.mouse.up();
    assert.equal(await page.locator('#load-count').textContent(), '2/3 loaded');
    await startDrag('juice');
    await endDrag('r1');
    assert.equal(await action(page, 'dispatch').isEnabled(), true);
    await action(page, 'dispatch').focus();
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    assert.equal(await action(page, 'advance').isVisible(), true);
    assert.equal(await page.locator('#progress-label').textContent(), 'Order 1 of 3');
    await page.evaluate(() => document.querySelector('[data-action=dispatch]').click());
    await action(page, 'advance').click();
    assert.equal(await page.locator('#progress-label').textContent(), 'Order 2 of 3');
    await product(page, 'tea').click();
    await slot(page, 'lf').click();
    await startDrag('jam');
    await page.evaluate(() => document.querySelector('[data-action=reset]').click());
    await endDrag('ln');
    assert.equal(await page.locator('#load-count').textContent(), '0/3 loaded');
    await startDrag('jam');
    await page.setViewportSize({ width: 705, height: 390 });
    await endDrag('ln');
    assert.equal(await page.locator('#load-count').textContent(), '0/3 loaded');
    assert.deepEqual(errors, []);
    console.log('PASS drag, invalid drop, cancel, follow-up tap, held Enter, duplicate dispatch, reset and resize');
  } finally {
    await page.close();
  }
}

async function touchDrag(browser) {
  const page = await browser.newPage({ ...devices['Pixel 7'] });
  const errors = monitor(page);
  try {
    await page.goto(url);
    await enterGame(page, 'touch');
    await product(page, 'oats').waitFor();
    const session = await page.context().newCDPSession(page);
    const from = await product(page, 'oats').boundingBox();
    const to = await slot(page, 'l1').boundingBox();
    const point = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    const start = point(from);
    const end = point(to);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (const portion of [.2, .55, 1]) {
      const x = start.x + (end.x - start.x) * portion;
      const y = start.y + (end.y - start.y) * portion;
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await slot(page, 'l1').getAttribute('data-occupant'), 'oats');
    await product(page, 'jam').tap();
    await slot(page, 'l2').tap();
    assert.equal(await slot(page, 'l2').getAttribute('data-occupant'), 'jam');
    assert.deepEqual(errors, []);
    console.log('PASS emulated Android touch drag followed by ordinary tap');
  } finally {
    await page.close();
  }
}

async function failedStartup(browser) {
  const page = await browser.newPage();
  try {
    await page.route('**/offline/balance-dispatch.js', async route => {
      await introTitle(page).waitFor();
      assert.equal(await action(page, 'start-practice').isDisabled(), true);
      await route.abort();
    });
    await page.goto(url);
    await page.getByText('The game could not load. Reload this page to try again.').waitFor();
    assert.equal(await page.locator('#play').isHidden(), true);
    await page.unroute('**/offline/balance-dispatch.js');
    await page.reload();
    await introTitle(page).waitFor();
    assert.equal(await action(page, 'start-practice').isEnabled(), true);
    console.log('PASS opening screen during a slow load, script interruption and refresh recovery');
  } finally {
    await page.close();
  }
}

const matrix = {
  chromium: async () => {
    const browser = await chromium.launch(process.env.BALANCE_CHROMIUM
      ? { executablePath: process.env.BALANCE_CHROMIUM, args: ['--no-sandbox'] } : {});
    try {
      console.log(`Chromium ${browser.version()}`);
      await journey(browser, { title: 'double-clicked index.html from disk', input: 'click', offline: true });
      await journey(browser, { title: 'desktop mouse', input: 'click', options: { viewport: { width: 1024, height: 768 } } });
      await journey(browser, { title: '320px keyboard, reduced motion and nested root', input: 'keyboard', nested: true,
        options: { viewport: { width: 320, height: 700 }, reducedMotion: 'reduce' } });
      for (const width of [320, 375, 430, 700]) {
        await journey(browser, { title: `Android profile touch ${width}px`, input: 'touch',
          options: { ...devices['Pixel 7'], viewport: { width, height: width === 700 ? 370 : width === 320 ? 568 : 800 } } });
      }
      const shortPhone = await browser.newPage({ ...devices['Pixel 7'] });
      try {
        for (const viewport of [{ width: 320, height: 450 }, { width: 375, height: 520 }]) {
          await shortPhone.setViewportSize(viewport);
          await shortPhone.goto(url);
          await openingScreen(shortPhone, 'touch');
          console.log(`PASS opening screen at ${viewport.width} × ${viewport.height} with no scrolling`);
        }
      } finally {
        await shortPhone.close();
      }
      await recovery(browser);
      await dragScenario(browser);
      await touchDrag(browser);
      await failedStartup(browser);
    } finally {
      await browser.close();
    }
  },
  webkit: async () => {
    const browser = await webkit.launch(process.env.BALANCE_WEBKIT
      ? { executablePath: process.env.BALANCE_WEBKIT } : {});
    try {
      console.log(`WebKit ${browser.version()}`);
      await journey(browser, { title: 'WebKit file URL', input: 'click', offline: true });
      await journey(browser, { title: 'iPhone viewport and touch profile on WebKit', input: 'touch',
        options: { ...devices['iPhone 13'] } });
      await journey(browser, { title: 'iPhone landscape viewport on WebKit', input: 'touch',
        options: { ...devices['iPhone 13 landscape'] } });
      await dragScenario(browser);
    } finally {
      await browser.close();
    }
  },
  firefox: async () => {
    const browser = await firefox.launch();
    try {
      console.log(`Firefox ${browser.version()}`);
      await journey(browser, { title: 'Firefox file URL', input: 'click', offline: true });
      await journey(browser, { title: 'Firefox desktop mouse', input: 'click',
        options: { viewport: { width: 1024, height: 768 } } });
    } finally {
      await browser.close();
    }
  },
};

const offlineFolder = await mkdtemp(join(tmpdir(), 'Balance Dispatch (extracted) '));
try {
  await Promise.all(['offline', 'fonts'].map(folder => mkdir(join(offlineFolder, folder))));
  await Promise.all(publicFiles.map(file =>
    copyFile(new URL(`../${file}`, import.meta.url), join(offlineFolder, file))));
  const requested = process.argv.slice(2);
  for (const key of requested.length ? requested : Object.keys(matrix)) await matrix[key]();
} finally {
  server.close();
  await rm(offlineFolder, { recursive: true, force: true });
}
