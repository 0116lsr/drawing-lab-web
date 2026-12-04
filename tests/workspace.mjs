export async function expand(page, id) {
  const details = page.locator('#'+id);
  if (!await details.evaluate(node=>node.open)) await details.locator(':scope > summary').click();
}
export async function library(page, files=false) {
  if (!await page.locator('#courseLibrary').isVisible()) await page.locator('#courseMap').click();
  if (files) await expand(page,'savedLibrary');
}
export async function photo(page) {
  await library(page);
  await page.locator('#poseLab').click();
}
export async function selectLesson(page, id) {
  await library(page,true);
  await page.locator('#lesson').selectOption(id);
  if (await page.locator('#courseLibrary').isVisible()) await page.locator('#closeLibrary').click();
}
export async function settings(page, section) {
  if (!await page.locator('#settingsDialog').isVisible()) await page.locator('#openSettings').click();
  if (section) await expand(page,section);
}
export async function demo(page, options=false) {
  if (!await page.locator('#demoPanel').isVisible()) await page.locator('#phoneDemo').click();
  if (options) await expand(page,'demoOptions');
}
