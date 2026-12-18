// Run against the public portfolio only. The check never submits forms or plays media.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const origin = 'https://kevin-cv-online-20260710.kevincusnir.chatgpt.site';
const cases = [
  ['en', '/en/', 1366, 'ltr'],
  ['es', '/', 393, 'ltr'],
  ['he', '/he/', 375, 'rtl'],
];

async function verifyPage(browser, [locale, path, width, direction]) {
  const page = await browser.newPage({
    viewport: { width, height: 850 },
    locale,
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const request = route.request();
    return request.resourceType() === 'media' || !['GET', 'HEAD'].includes(request.method())
      ? route.abort()
      : route.continue();
  });
  try {
    const response = await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    assert.equal(new URL(page.url()).origin, origin);
    assert.equal((await page.locator('html').getAttribute('lang')).split('-')[0], locale);
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).direction), direction);
    const tabs = page.locator('[name=cover-preview]');
    await tabs.first().waitFor({ state: 'attached' });
    assert.equal(await tabs.count(), 4);
    const screen = page.locator('.cover-screen img');
    await screen.evaluate(img => img.decode());
    for (const project of ['novafit', 'passkey']) {
      const choice = page.locator('[name="cover-preview"][value="' + project + '"]');
      await choice.check({ timeout: 10000 });
      // Avoid stale image reads when the tab transition and the network finish separately.
      await page.waitForFunction(name => {
        const img = document.querySelector('.cover-screen img');
        return img && img.src.includes('/' + name + '/') && img.complete && img.naturalWidth > 0;
      }, project, { timeout: 10000 });
      const src = await screen.evaluate(async img => {
        await img.decode();
        return img.getAttribute('src');
      });
      assert.ok(await choice.isChecked());
      if (project === 'novafit') assert.ok(src.includes('overview-' + locale + '-'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'The document overflows horizontally at ' + width + ' px');
      console.log('PASS', locale, direction, width, project, src);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  try {
    for (const row of cases) await verifyPage(browser, row);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
