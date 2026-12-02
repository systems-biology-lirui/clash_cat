const {chromium} = require(process.env.MEOW_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:950}});
    await page.goto('http://127.0.0.1:5174/');
    await page.getByRole('button',{name:'Routing',exact:true}).click();
    await page.getByRole('button',{name:'Build chain'}).click();
    const cats = page.locator('.mc-pcat[draggable=true]');
    await cats.nth(0).dragTo(cats.nth(1));
    await page.getByText('Tokyo 01 → US West',{exact:true}).waitFor();
    await page.getByText('Draft YAML').click();
    assert.match(await page.locator('pre').innerText(),/dialer-proxy: Tokyo 01/);
    await page.getByText('Close draft').click();
    await page.getByText('Auto demo · Proxy').click();
    const status = page.getByText(/Simulated latency/);
    const first = await status.innerText();
    await page.waitForFunction(text => !document.body.innerText.includes(text),first,{timeout:14000});
    const proxies = {Front:{type:'ss'},Exit:{type:'ss','dialer-proxy':'FRONT'},Solo:{type:'ss'},
      FRONT:{type:'Selector',all:['Front'],now:'Front'},OUT:{type:'Selector',all:['Exit','Solo'],now:'Exit'}};
    await page.route('**/api/live/*',r=>{
      const key = new URL(r.request().url()).pathname.split('/').pop();
      const data = {proxies:{proxies},configs:{mode:'rule'},rules:{rules:[]},connections:{connections:[
        {id:'one',metadata:{host:'example.com'},chains:['Exit','OUT'],upload:0,download:0}]}};
      return r.fulfill({json:data[key]});
    });
    await page.getByRole('button',{name:'Live',exact:true}).click();
    await page.locator('.mc-dialer-edge[data-from=FRONT][data-to=OUT]').waitFor();
    assert.match(await page.locator('.mc-rim-option').innerText(),/Solo.*Single hop/s);
    await page.locator('.mc-pcat').filter({hasText:'Selected'}).filter({hasText:'Exit'}).waitFor();
    await page.locator('.mc-site').filter({hasText:'example.com'}).dblclick();
    await page.getByRole('button',{name:'Inspect pinned example.com'}).waitFor();
    console.log('Map gestures, auto switch and member labels passed.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
