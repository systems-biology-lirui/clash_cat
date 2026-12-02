// Check the open local dashboard without saving host names or connection records.
const { chromium } = require(process.env.MEOW_PLAYWRIGHT || 'playwright');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1105, height: 893 } });
    await page.goto('http://127.0.0.1:5174/?live');
    const edge = page.locator('.mc-dialer-edge[data-from="FRONT"][data-to="OUT"]');
    await edge.waitFor({ timeout: 12000 });
    const path = edge.locator('path').first();
    const box = await path.boundingBox();
    if (!box || box.height < 40 || box.width < 20) throw Error('Expected a link spanning two separate cats');
    console.log('Live page shows FRONT -> OUT between separate lanes.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
