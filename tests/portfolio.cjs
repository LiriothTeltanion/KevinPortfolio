// The default target is public. Local preview is opt-in and fixed to loopback.
// The check never submits forms or plays media.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const pdfHashes = require('./cv-sha256.json');

const publicOrigin = 'https://kevincusnir.com';
const origin = process.argv.includes('--local')
  ? 'http://localhost:3000'
  : publicOrigin;
// The portfolio defaults to Spanish, while the shared directory defaults to English.
const directories = { en: '/links/', es: '/es/links/', he: '/he/links/' };
const linktree = 'https://linktr.ee/kevincusnir';
const cases = [
  ['en', '/en/', 1366, 'ltr'],
  ['es', '/', 393, 'ltr'],
  ['he', '/he/', 375, 'rtl'],
];

function verifyReadme() {
  const readme = readFileSync(join(__dirname, '..', 'README.md'), 'utf8');
  const links = [...readme.matchAll(/\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)/g)];
  const course = publicOrigin + '/fullstack2026';
  for (const url of [linktree, course, course + '/demos', ...Object.values(directories).map(path => publicOrigin + path)]) {
    assert.ok(links.some(([, label, href]) => label.trim() && href === url), 'Missing README link to ' + url);
  }
}

// A site can return 200 for an unknown URL by rendering its home page.
// Check the final route and actual repository links, without calling GitHub.
async function verifyDirectory(page, locale, direction) {
  const path = directories[locale];
  const link = page.locator('a[href="' + path + '"], a[href="' + path.slice(0, -1) + '"]')
    .filter({ visible: true }).first();
  await link.waitFor({ state: 'visible', timeout: 10000 });
  assert.ok((await link.innerText()).trim(), 'The directory needs a visible label');
  const socialLink = 'a[href="' + linktree + '"]:visible';
  assert.ok(await page.locator(socialLink).count(), 'Missing Linktree link on the portfolio');
  const directory = await page.context().browser().newPage({
    viewport: page.viewportSize(),
    locale,
    reducedMotion: 'reduce',
  });
  const errors = [];
  directory.on('pageerror', error => errors.push(error.message));
  await directory.route('**/*', route => {
    const request = route.request();
    return new URL(request.url()).origin === origin && request.method() === 'GET'
      ? route.continue()
      : route.abort();
  });
  try {
    const response = await directory.goto(await link.evaluate(a => a.href), { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    assert.equal(directory.url().replace(/\/$/, ''), origin + path.slice(0, -1));
    assert.equal((await directory.locator('html').getAttribute('lang')).split('-')[0], locale);
    assert.equal(await directory.locator('body').evaluate(el => getComputedStyle(el).direction), direction);
    const repoLinks = directory.locator('a[href^="https://github.com/LiriothTeltanion/"]').filter({ visible: true });
    await repoLinks.first().waitFor({ timeout: 10000 });
    assert.ok(await directory.locator(socialLink).count(), 'Missing Linktree link in the project directory');
    const urls = await repoLinks.evaluateAll(links => links.map(a => a.href.replace(/\/$/, '')));
    const repos = [...new Set(urls)].sort();
    for (const name of ['KevinPortfolio', 'CV', 'IvritSheli']) {
      assert.ok(repos.includes('https://github.com/LiriothTeltanion/' + name), 'Missing repository ' + name);
    }
    assert.ok(await directory.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'The project directory overflows horizontally in ' + locale);
    assert.deepEqual(errors, []);
    console.log('PASS', locale, path, repos.length, 'distinct repository links');
    return repos;
  } finally {
    await directory.close();
  }
}

// Check the actual anchor destinations. Third-party pages do not need to load
// for the portfolio to prove that it passes the chosen language through.
async function verifyCaseStudy(page, locale) {
  const demo = page.locator('a.case-try');
  const source = page.locator('a.case-source');
  for (const link of [demo, source]) {
    await link.waitFor({ state: 'visible', timeout: 10000 });
    assert.ok((await link.innerText()).trim(), 'Case study link needs a visible label');
  }
  const expected = new URL('https://ivrit-sheli.onrender.com/');
  expected.searchParams.set('collection', 'illustrated');
  expected.searchParams.set('volume', '3');
  expected.searchParams.set('lang', locale);
  const actual = new URL(await demo.getAttribute('href'), page.url());
  // Sort both sides to accept reordered keys while still catching duplicates.
  expected.searchParams.sort();
  actual.searchParams.sort();
  assert.equal(actual.href, expected.href, 'The illustrated lesson must open in the page language');
  assert.equal(
    await source.getAttribute('href'),
    'https://github.com/LiriothTeltanion/IvritSheli',
    'The source link must lead to the project repository',
  );
  console.log('PASS', locale, 'illustrated lesson, volume 3 and repository');
}

async function verifyResumes(page, locale, checked) {
  const localized = 'kevin-cusnir-' + locale + '.pdf';
  const support = 'kevin-cusnir-support-es.pdf';
  assert.equal(await page.locator('a.cover-cv').getAttribute('href'), '/cv/' + localized);
  for (const name of [localized, support]) {
    const path = '/cv/' + name;
    const links = page.locator('a[download][href="' + path + '"]');
    assert.ok(await links.count() > 0, 'Missing download for ' + name);
    // The same Spanish support resume is available in every language.
    // Verify the link on every page, then fetch each distinct file just once.
    if (checked.has(name)) continue;
    const response = await page.request.get(origin + path, { maxRedirects: 0, timeout: 15000 });
    try {
      assert.equal(response.status(), 200, 'Unavailable download: ' + name);
      const body = await response.body();
      assert.equal(body.subarray(0, 5).toString('ascii'), '%PDF-', name);
      assert.equal(createHash('sha256').update(body).digest('hex'), pdfHashes[name],
        'Unexpected PDF bytes. Compare the approved public resume before changing its digest: ' + name);
      checked.add(name);
      console.log('PASS', name, 'SHA-256');
    } finally {
      await response.dispose();
    }
  }
}

// The tour is a separate page so it can load its 3D engine on demand.
// Keyboard navigation also works with its still-image fallback.
async function verifyTour(page, locale, direction) {
  const link = page.locator('a.island-launch');
  const href = '/media/islands/tour.html?lang=' + locale;
  assert.equal(await link.getAttribute('href'), href);
  const tour = await page.context().browser().newPage({
    viewport: page.viewportSize(),
    locale,
    reducedMotion: 'reduce',
  });
  await tour.route('**/*', route => {
    const request = route.request();
    if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue();
    return route.abort();
  });
  const errors = [];
  tour.on('pageerror', error => errors.push(error.message));
  try {
    const response = await tour.goto(origin + href, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    assert.equal(new URL(tour.url()).origin, origin);
    assert.equal(await tour.locator('html').getAttribute('lang'), locale);
    assert.equal(await tour.locator('body').evaluate(el => getComputedStyle(el).direction), direction);
    const chapters = tour.locator('#chapters button');
    assert.equal(await chapters.count(), 6);
    const topics = new Set();
    // Move away from the first island before checking its shortcut.
    // Otherwise a broken key 1 could pass because that island starts selected.
    for (const i of [1, 2, 3, 4, 5, 0]) {
      await tour.keyboard.press(String(i + 1));
      assert.equal(await chapters.nth(i).getAttribute('aria-pressed'), 'true');
      assert.equal(await tour.locator('#chapters button[aria-pressed="true"]').count(), 1);
      topics.add((await tour.locator('#topic').innerText()).trim());
    }
    assert.ok(!topics.has('') && topics.size === 6, 'Each island needs a distinct topic');
    assert.deepEqual(errors, []);
    console.log('PASS', locale, 'six island keyboard selections');
  } finally {
    await tour.close();
  }
}

async function verifyPage(browser, [locale, path, width, direction], checked) {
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
    await verifyCaseStudy(page, locale);
    await verifyResumes(page, locale, checked);
    await verifyTour(page, locale, direction);
    await page.waitForLoadState('load');
    const tabs = page.locator('[name=cover-preview]');
    await tabs.first().waitFor({ state: 'attached' });
    assert.equal(await tabs.count(), 4);
    const screen = page.locator('.cover-screen img.exposure-in');
    await screen.evaluate(img => img.decode());
    for (const project of ['novafit', 'passkey']) {
      const choice = page.locator('[name="cover-preview"][value="' + project + '"]');
      await page.locator('.cover-keys label').filter({ has: choice }).click({ timeout: 10000 });
      // Avoid stale image reads when the tab transition and the network finish separately.
      await page.waitForFunction(name => {
        const img = document.querySelector('.cover-screen img.exposure-in');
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
    return await verifyDirectory(page, locale, direction);
  } finally {
    await page.close();
  }
}

async function main() {
  verifyReadme();
  const browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
  try {
    const checked = new Set();
    let repositories;
    for (const row of cases) {
      const actual = await verifyPage(browser, row, checked);
      repositories ??= actual;
      assert.deepEqual(actual, repositories, 'All languages should list the same repositories');
    }
    assert.equal(checked.size, 4);
    assert.deepEqual([...checked].sort(), Object.keys(pdfHashes).sort());
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
