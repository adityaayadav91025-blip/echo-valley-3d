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

  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    return !!canvas && canvas.width > 0 && canvas.height > 0 && !!canvas.getContext('webgl2');
  }, null, { timeout: 20000 });

  if (pageErrors.length) throw new Error('Browser runtime error: ' + pageErrors.join(' | '));
  console.log('PASS: page loads, character selection works, Enter Valley closes the menu, and the 3D WebGL canvas initializes.');
} finally {
  await browser.close();
}
