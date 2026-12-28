import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl']
});
const page = await browser.newPage({
  viewport: { width: 844, height: 390 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true
});
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

try {
  const response = await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle', timeout: 45000 });
  if (!response || !response.ok()) throw new Error('Game page did not load successfully.');

  await page.waitForSelector('#start', { state: 'visible', timeout: 10000 });
  await page.locator('.char[data-char="1"]').click();
  if (!(await page.locator('.char[data-char="1"]').evaluate(el => el.classList.contains('selected')))) {
    throw new Error('Character selection did not update.');
  }

  await page.locator('#start').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#menu')).display === 'none', null, { timeout: 5000 });

  await page.locator('#wardrobe').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#wardrobePanel')).display !== 'none');
  await page.locator('.outfitChoice[data-outfit="4"]').click();
  if (!(await page.locator('.outfitChoice[data-outfit="4"]').evaluate(el => el.classList.contains('selected')))) {
    throw new Error('Wardrobe outfit selection did not update.');
  }
  await page.locator('#wardrobeClose').click();

  await page.locator('#settings').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#settingsPanel')).display !== 'none');
  await page.locator('.settingsTab[data-tab="graphics"]').click();
  await page.locator('#qualitySelect').selectOption('low');
  await page.locator('#settingsClose').click();

  await page.locator('#weather').click();
  if (!(await page.locator('#toast').textContent()).includes('Rain started')) {
    throw new Error('Rain toggle did not activate.');
  }
  await page.locator('#weather').click();

  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('#start').click();
  await page.locator('#settings').click();
  await page.locator('.settingsTab[data-tab="graphics"]').click();
  if ((await page.locator('#qualitySelect').inputValue()) !== 'low') {
    throw new Error('Graphics quality did not persist after reload.');
  }
  await page.locator('#settingsClose').click();

  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    return !!canvas && canvas.width > 0 && canvas.height > 0;
  }, null, { timeout: 20000 });

  if (pageErrors.length) throw new Error('Browser runtime error: ' + pageErrors.join(' | '));
  console.log('PASS: page loads, character selection works, wardrobe outfit selection works, settings persist, rain toggles, and the 3D WebGL canvas initializes.');
} finally {
  await browser.close();
}
