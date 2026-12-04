const {chromium} = require('playwright-core');
const {setTimeout: delay} = require('node:timers/promises');
const assert = require('node:assert/strict');

async function verify() {
  const endpoint = 'http://127.0.0.1:9457';
  let browser;
  for (let attempt = 0; attempt < 45; attempt++) {
    try { browser = await chromium.connectOverCDP(endpoint); break; }
    catch { await delay(1000); }
  }
  assert.ok(browser, 'WebView2 did not start');
  try {
    const context = browser.contexts()[0];
    const page = context.pages()[0] || await context.waitForEvent('page');
    await page.waitForURL('https://drawingpractice.example/index.html');
    await page.locator('#courseMap').click();
    await page.getByRole('button', {name:'빛과 명암',exact:true}).click();
    await page.locator('#startDrill').click();
    assert.equal(await page.locator('#lesson').inputValue(), 'drill3d_valueBox');
    assert.ok(await page.locator('#paperHint').isVisible(), 'The rotatable drawing sheet did not open');
    await page.locator('#practiceMode').click();
    const rect = await page.locator('#ink').boundingBox();
    await page.mouse.move(rect.x + rect.width*.25, rect.y + rect.height*.25);
    await page.mouse.down();
    await page.mouse.move(rect.x + rect.width*.6, rect.y + rect.height*.45, {steps:6});
    await page.mouse.up();
    assert.ok(await page.evaluate(() => strokes.length > 0), 'No ink recorded');
    console.log('Installed app opened the curriculum and recorded a drawing.');
  } finally { await browser.close(); }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
