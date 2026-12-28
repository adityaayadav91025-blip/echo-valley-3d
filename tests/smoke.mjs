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
  if (await page.locator('#steeringWheel').count()) throw new Error('Old round steering wheel is still in the UI.');
  if (await page.locator('#reverse').count()) throw new Error('Separate reverse pedal should be replaced by BRAKE / REV.');
  if (!(await page.locator('#steerLeft').count()) || !(await page.locator('#steerRight').count())) {
    throw new Error('LEFT / RIGHT steering buttons are missing.');
  }
  if (!(await page.locator('#accelerator').textContent()).includes('GAS') ||
      !(await page.locator('#brake').textContent()).includes('BRAKE / REV')) {
    throw new Error('Updated GAS and BRAKE / REV pedals are missing.');
  }
  if (!(await page.locator('#speedometer').textContent()).includes('MAX 140')) {
    throw new Error('Speedometer does not show the 140 km/h cap.');
  }
  const stageSize = await page.locator('#stage').evaluate(el => ({w: el.clientWidth, h: el.clientHeight}));
  if (stageSize.w !== 844 || stageSize.h !== 390) throw new Error('Game stage is not filling the landscape viewport.');

  await page.waitForSelector('#game canvas', { state: 'attached', timeout: 20000 }).catch(() => {
    throw new Error('3D engine did not initialize. Browser errors: ' + pageErrors.join(' | '));
  });
  await page.locator('.char[data-char="1"]').click();
  if (!(await page.locator('.char[data-char="1"]').evaluate(el => el.classList.contains('selected')))) {
    throw new Error('Character selection did not update.');
  }

  await page.locator('#start').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#menu')).display === 'none', null, { timeout: 5000 });
  await page.locator('#mapOpen').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#mapSelectPanel')).display !== 'none');
  if (await page.locator('.mapChoice').count() !== 6) throw new Error('Six world destinations are not visible.');
  await page.locator('.mapChoice[data-map="himalaya"]').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#mapSelectPanel')).display === 'none');
  if (!(await page.locator('#district').textContent()).includes('HIMALAYA')) throw new Error('Himalaya destination did not activate.');
  await page.locator('#mapOpen').click();
  await page.locator('.mapChoice[data-map="mumbai"]').click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#mapSelectPanel')).display === 'none');
  if (!(await page.locator('#district').textContent()).includes('MUMBAI')) throw new Error('Mumbai destination did not activate.');

  // Walk from the spawn point to the parked starter car before checking vehicle-only controls.
  await page.keyboard.down('d');
  await page.waitForTimeout(4000);
  await page.keyboard.up('d');
  await page.locator('#drive').click();
  await page.waitForSelector('#steerControls', { state: 'visible', timeout: 5000 });
  await page.waitForSelector('#driveControls', { state: 'visible', timeout: 5000 });
  await page.waitForSelector('#speedometer', { state: 'visible', timeout: 5000 });
  await page.locator('#exitCar').click();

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
