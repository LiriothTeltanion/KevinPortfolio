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
// A direct visit and the explicit English path both need to work.
const directories = { en: '/links/', es: '/es/links/', he: '/he/links/' };
const linktree = 'https://linktr.ee/kevincusnir';
const cases = [
  ['en', '/', 390, 'ltr'],
  ['en', '/en/', 1366, 'ltr'],
  ['es', '/es/', 393, 'ltr'],
  ['he', '/he/', 375, 'rtl'],
];

const github = 'https://github.com/LiriothTeltanion/';
const sources = {
  'nova-daw': 'NovaDAW-Studio',
  'casa-bat-yam': 'CasaBatYam3D',
  leonida: 'LeonidaGuide',
  fullstack: 'Fullstack2026',
  'nova-music': 'NovaMusicLab',
  'ivrit-sheli': 'IvritSheli',
  novafit: 'NovaFit',
  christopher: 'ChristopherRodriguezCVOnline',
  jetstream89: 'Jetstream89',
  passkey: 'PassKey-Desktop',
};
const localProjects = ['nova-lights', 'nova-player'];
const directoryRepos = [
  ...Object.values(sources), 'KevinPortfolio', 'CV', 'bitpip-privacy', 'LiriothTeltanion',
].map(name => github + name).sort();

function verifyReadme() {
  const readme = readFileSync(join(__dirname, '..', 'README.md'), 'utf8');
  const links = [...readme.matchAll(/\[([^\]\n]+)\]\((https:\/\/[^)\s]+)\)/g)];
  const course = publicOrigin + '/fullstack2026';
  const demos = links.filter(([, label]) => label.toLowerCase() === 'interactive demos');
  assert.equal(demos.length, 2);
  for (const [, , href] of demos) assert.equal(href, course);
  const pages = [...cases.map(([, path]) => path), ...Object.values(directories)];
  const expected = [
    linktree, course, course + '/demos', ...pages.map(path => publicOrigin + path),
    ...Object.values(sources).map(name => github + name),
  ];
  for (const url of expected) {
    assert.ok(links.some(([, label, href]) => label.trim() && href === url), 'Missing README link to ' + url);
  }
  // Keep the reduced-motion image and the tour in the same edition.
  const folder = 'proof/2027-01-01/';
  const stills = ['cover', 'nova-daw', 'studio', 'casa-bat-yam', 'projects', 'cards', 'en-390', 'mobile-studio'];
  for (const name of stills) {
    const path = folder + name + '.jpg';
    assert.ok(readme.includes(path), 'Missing still ' + path);
    assert.equal(readFileSync(join(__dirname, '..', path)).readUInt16BE(0), 0xffd8, path);
  }
  assert.ok(readme.includes('media="(prefers-reduced-motion: reduce)" srcset="' + folder + 'cover.jpg"'));
  assert.ok(readme.includes('src="' + folder + 'tour.gif"'));
  const gif = readFileSync(join(__dirname, '..', folder, 'tour.gif'));
  assert.equal(gif.subarray(0, 6).toString('ascii'), 'GIF89a');
  assert.ok(gif.includes('NETSCAPE2.0') && gif.length < 2 * 1024 * 1024, 'Expected a light looping tour');
  console.log('PASS README links, eight screenshots and reduced-motion fallback');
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
    assert.deepEqual(repos, directoryRepos, 'Public project directory in ' + locale);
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

async function verifyCatalogue(page, locale) {
  const cards = page.locator('#proyectos article[data-project]');
  const actual = await cards.evaluateAll(nodes => nodes.map(card => ({
    id: card.dataset.project,
    source: card.querySelector('a.project-code')?.getAttribute('href'),
    demo: card.querySelector('a.project-live')?.getAttribute('href'),
    gallery: card.querySelectorAll('figure .mg-thumb').length,
  })));
  assert.deepEqual(actual.map(item => item.id).sort(), [...Object.keys(sources), ...localProjects].sort());
  for (const { id, source, demo, gallery } of actual) {
    if (localProjects.includes(id)) {
      assert.ok(!demo && !source, 'Unexpected public destination for ' + id);
    } else {
      assert.equal(source, github + sources[id], 'Wrong source for ' + id);
    }
    assert.ok(gallery > 0, 'Missing gallery for ' + id);
  }
  assert.equal(await page.locator('#proyectos .group-study article').getAttribute('data-project'), 'fullstack');
  console.log('PASS', locale, 'twelve galleries, ten repositories and separate coursework');
}

// A radio can be checked before the new preview has loaded. Wait for the
// selected image itself, including a successful decode.
async function verifyImage(page, filename) {
  const path = '/media/tours/live-27/' + filename + '.webp';
  const image = page.locator('.cover-screen img.exposure-in[src="' + path + '"]');
  await image.waitFor({ state: 'visible', timeout: 15000 });
  const width = await image.evaluate(async img => {
    await img.decode();
    return img.naturalWidth;
  });
  assert.ok(width > 0 && (await image.getAttribute('alt'))?.trim(), 'Invalid preview ' + path);
}

async function verifyCover(page, locale, width) {
  const photos = {
    'ivrit-sheli': 'ivrit-sheli-0',
    'nova-daw': 'nova-daw-0',
    'casa-bat-yam': 'casa-bat-yam-0',
    'nova-music': 'nova-music-0',
    novafit: 'novafit-1',
    passkey: 'passkey-0',
  };
  const controls = page.locator('.cover-keys input[type="radio"][name="cover-preview"]');
  const options = [...Object.keys(photos), 'crystal'];
  assert.deepEqual(await controls.evaluateAll(inputs => inputs.map(el => el.value)), options);
  assert.ok(await controls.first().isChecked(), 'The illustrated lesson must open first');

  // The Hebrew lesson has its own screenshot. Changing the preview should
  // neither flip the rest of the page nor change the outgoing lesson language.
  const initial = locale === 'he' ? 'ivrit-he' : photos['ivrit-sheli'];
  await verifyImage(page, initial);
  const toggle = page.locator('.cover-direction');
  await toggle.click();
  await verifyImage(page, locale === 'he' ? photos['ivrit-sheli'] : 'ivrit-he');
  if (locale !== 'he') {
    await toggle.click();
    await verifyImage(page, photos['ivrit-sheli']);
  }
  const compare = page.locator('.cover-compare');
  await compare.click();
  const slider = page.locator('.lesson-comparison input[type="range"]');
  assert.equal(await slider.inputValue(), '50');
  assert.ok((await slider.getAttribute('aria-label'))?.trim());
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(), '51');
  await slider.press('Escape');
  await verifyImage(page, photos['ivrit-sheli']);
  assert.equal(await compare.getAttribute('aria-pressed'), 'false');
  assert.ok(await compare.evaluate(el => document.activeElement === el), 'Escape must return focus');
  await verifyCaseStudy(page, locale);

  for (const [index, id] of options.entries()) {
    const choice = controls.nth(index);
    if (index) {
      const input = page.locator('input[name="cover-preview"][value="' + id + '"]');
      await page.locator('.cover-keys label').filter({ has: input }).click({ timeout: 10000 });
    }
    assert.ok(await choice.isChecked(), 'Preview not selected: ' + id);
    assert.equal(await choice.getAttribute('aria-controls'), 'cover-display');
    if (id === 'crystal') {
      assert.equal(await page.locator('#studio-crystal-inspect').getAttribute('hidden'), null);
      assert.equal(await page.locator('.cover-screen, .bench-play').count(), 0);
    } else {
      await verifyImage(page, photos[id]);
      if (id === 'novafit') {
        // All locales now use one dashboard image. Its description still
        // needs to tell each reader that the visible numbers are examples.
        const sample = { en: /sample data/i, es: /datos de ejemplo/i, he: /נתוני הדגמה/ };
        const alt = await page.locator('.cover-screen img.exposure-in').getAttribute('alt');
        assert.match(alt, sample[locale]);
      }
      assert.equal(await page.locator('a.case-source').getAttribute('href'), github + sources[id]);
      const play = page.locator('button.bench-play');
      assert.ok(await play.isVisible(), 'Expected a clip control for ' + id);
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator('video.bench-video').count(), 0, 'A clip must wait for input');
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      id + ' overflows horizontally at ' + width + ' px');
  }
  console.log('PASS', locale, width, 'RTL comparison, six clip controls and 3D selection');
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
    const destination = new URL(page.url());
    assert.equal(destination.origin, origin);
    assert.equal(destination.pathname.replace(/\/$/, ''), path.replace(/\/$/, ''), 'Unexpected portfolio route');
    assert.equal((await page.locator('html').getAttribute('lang')).split('-')[0], locale);
    assert.equal(await page.locator('body').evaluate(el => getComputedStyle(el).direction), direction);
    await verifyCaseStudy(page, locale);
    await verifyResumes(page, locale, checked);
    await verifyTour(page, locale, direction);
    await page.waitForLoadState('load');
    await verifyCatalogue(page, locale);
    await verifyCover(page, locale, width);
    assert.deepEqual(errors, []);
    return await verifyDirectory(page, locale, direction);
  } finally {
    await page.close();
  }
}

async function main() {
  verifyReadme();
  if (process.argv.includes('--readme-only')) return;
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
