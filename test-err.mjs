import { chromium } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', e => out('PAGEERROR: '+e.message.slice(0,800)));
page.on('console', m => { if (m.type()==='error'||m.type()==='warning') out('CONSOLE '+m.type()+' '+m.text().slice(0,500)); });
await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
for (let i=0;i<8;i++){
  await page.waitForTimeout(3000);
  const t = await page.locator('body').innerText();
  out(`t=${(i+1)*3}s len=${t.length} :: `+t.replace(/\n/g,' | ').slice(0,140));
  if (t.includes('Start shift')) break;
}
await page.screenshot({ path: 'shots/loading-check.png' });
await browser.close(); process.exit(0);
