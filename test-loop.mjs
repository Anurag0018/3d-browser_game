import { chromium } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
page.on('pageerror', e => logs.push('ERR '+e.message.slice(0,400)));
page.on('console', m => { if (m.type()==='error') logs.push('CONSOLE '+m.text().slice(0,300)); });
await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.body.innerText.includes('START SHIFT'), { timeout: 30000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/menu.png' });
if (await page.getByText('Field manual').count()) { /* noop */ }
await page.getByText('Briefing').first().click().catch(()=>{});
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/briefing.png' });
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.getByText('START SHIFT').first().click();
await page.waitForTimeout(2500);
// drive, autopilot toward parcels: read state and steer
for (let i = 0; i < 22; i++) {
  const st = await page.evaluate(() => window.__NS__?.getDebug());
  if (st) {
    const g = st.activeGates?.[0];
    // steer toward the nearest gate lane center 0
    await page.evaluate((s) => { window.__NS__.setSteer(Math.max(-1, Math.min(1, s))); }, st.x > 0.4 ? -1 : st.x < -0.4 ? 1 : 0);
    await page.evaluate(() => window.__NS__.setBoost(true));
    if (i === 6) await page.screenshot({ path: 'shots/play1.png' });
    if (i === 12) await page.screenshot({ path: 'shots/play2.png' });
    if (i === 17) await page.screenshot({ path: 'shots/play3.png' });
    if (i === 3) out('state3 ' + JSON.stringify(st));
  }
  await page.waitForTimeout(900);
}
await page.evaluate(() => { window.__NS__.setBoost(false); window.__NS__.setSteer(0); });
const st = await page.evaluate(() => window.__NS__?.getDebug());
out('final ' + JSON.stringify(st));
// test pause
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/pause.png' });
const pauseVisible = await page.getByText('Resume shift').count();
out('pause ui: ' + pauseVisible);
await page.getByText('Resume shift').click();
await page.waitForTimeout(600);
// force game over via time? instead check restart
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.getByText('Restart').first().click();
await page.waitForTimeout(2500);
out('after restart ' + JSON.stringify(await page.evaluate(() => window.__NS__?.getDebug())));
await page.screenshot({ path: 'shots/restart.png' });
out('LOGS:\n'+logs.slice(0,10).join('\n'));
await browser.close(); process.exit(0);
