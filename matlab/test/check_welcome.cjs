const { chromium } = require(process.env.MEOW_PLAYWRIGHT || 'playwright');
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({channel:'msedge'});
  try {
    const page = await browser.newPage();
    const requests = [];
    await page.route(/^https?:/, r => { requests.push(r.request().url()); return r.abort(); });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../../preview/index.html')).href);
    const button = name => page.getByRole('button',{name,exact:true});
    for (const external of [false,true]) {
      await page.getByRole('button',{name:/0.5 元新手教程包/}).click();
      await button('模拟支付 ¥0.50').click();
      await button('开启模拟连接').click();
      await button('微信卡顿？点我').click();
      for (let i=0;i<3;i++) await button('YouTube · 8 MB').click();
      assert(await button('ChatGPT · 2 MB').isDisabled());
      await button('继续选择订阅').click();
      if (external) {
        await button('看看其他服务商').click();
        await button('薄荷小站').click();
        await page.getByLabel('订阅链接',{exact:true}).fill('invalid');
        await button('导入并查看地图').click();
        await page.getByRole('alert').waitFor();
        await button('填入示例链接').click();
        await button('导入并查看地图').click();
      } else {
        await button('购买我们的流量包').click();
        await button('模拟购买并导入').click();
      }
      await page.getByRole('heading',{name:'你的猫咪地图'}).waitFor();
      await button('ChatGPT').click();
      assert.match(await page.getByRole('status').innerText(),/ChatGPT/);
      await button('重新开始').click();
    }
    assert.deepEqual(requests,[]);
    console.log('Both tutorial routes passed offline.');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e.message); process.exitCode=1; });
