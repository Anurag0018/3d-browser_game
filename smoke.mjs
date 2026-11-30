import { chromium } from 'playwright';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-gpu-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', m => { if (['error','warning'].includes(m.type())) logs.push(m.type()+': '+m.text().slice(0,400)); });
page.on('pageerror', e => logs.push('PAGEERROR: '+e.message.slice(0,600)));
await page.goto('http://localhost:4173', { waitUntil: 'load' });
await page.waitForTimeout(9000);
await page.screenshot({ path: '/tmp/menu.png' });
const menuVisible = await page.locator('text=Start shift').count();
console.log('menu buttons', menuVisible);
if (menuVisible) {
  await page.locator('text=Start shift').first().click();
  await page.waitForTimeout(3500);
  await page.screenshot({ path: '/tmp/play.png' });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1200);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(1800);
  await page.keyboard.up('ShiftLeft');
  await page.screenshot({ path: '/tmp/play2.png' });
}
console.log(logs.slice(0,25).join('\n'));
await browser.close();
