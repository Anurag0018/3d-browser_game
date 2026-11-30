import { chromium } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => out('PAGEERROR: '+e.message.slice(0,800)));
await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.body.innerText.includes('DISTRICT CONDITIONS'), { timeout: 40000 });
await page.waitForTimeout(1500);
out('FULL TEXT:\n' + await page.locator('body').innerText());
const dbg = await page.evaluate(() => {
  const all = Array.from(document.querySelectorAll('button')).map(b => ({ t: b.textContent?.trim().slice(0,30), r: b.getBoundingClientRect().toJSON(), op: getComputedStyle(b).opacity, disp: getComputedStyle(b).display }));
  const main = document.querySelector('main');
  return { buttons: all, main: main?.getBoundingClientRect().toJSON(), mainHTML: main?.children.length, bodyOverflow: getComputedStyle(document.body).overflow };
});
out(JSON.stringify(dbg, null, 1));
await page.screenshot({ path: 'shots/menu.png' });
await browser.close(); process.exit(0);
