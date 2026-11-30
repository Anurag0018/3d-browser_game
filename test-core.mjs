import { chromium } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
const logs = [];
page.on('pageerror', e => logs.push('ERR '+e.message.slice(0,300)));
page.on('console', m => { if (m.type()==='error') logs.push('CONSOLE '+m.text().slice(0,200)); });
await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.body.innerText.includes('DISTRICT CONDITIONS'), { timeout: 40000 });
await page.waitForTimeout(1000);
await page.getByText('START SHIFT').first().click();
await page.waitForTimeout(2200);
// autopilot toward nearest parcel x, hold throttle
for (let i = 0; i < 40; i++) {
  const st = await page.evaluate(() => window.__NS__?.getDebug());
  if (!st || st.mode !== 'playing') break;
  let target = 0;
  const cands = [...(st.nearestParcels||[]), ...(st.nearestCars||[])];
  const p = (st.nearestParcels||[])[0];
  if (p) target = p.x;
  await page.evaluate(([t, b]) => { window.__NS__.setSteer(Math.max(-1, Math.min(1, (t - window.__NS__.getDebug().x) * 0.9))); window.__NS__.setBoost(b); }, [target, true]);
  if (i % 6 === 0) out(`i${i} `+JSON.stringify({z:Math.round(st.z), x:st.x, sp:Math.round(st.speed), parcels:st.parcels, gates:st.gatesPassed, np:(st.nearestParcels||[]).length, nc:(st.nearestCars||[])[0]?.z, t:st.timeLeft.toFixed(1)}));
  if (i === 10) await page.screenshot({ path: 'shots/gate-approach.png' });
  await page.waitForTimeout(700);
}
await page.screenshot({ path: 'shots/action.png' });
let st = await page.evaluate(() => window.__NS__?.getDebug());
out('AFTER DRIVE '+JSON.stringify(st));
// pause + settings
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
await page.getByText('Settings').first().click();
await page.waitForTimeout(700);
await page.screenshot({ path: 'shots/settings.png' });
await page.getByRole('button', { name: 'Controls' }).click();
await page.waitForTimeout(400);
// change quality to low then high
await page.getByText('Apply & close').click();
await page.waitForTimeout(400);
await page.getByText('Resume shift').click();
await page.waitForTimeout(1200);
// force game over
await page.evaluate(() => window.__NS__.debugForce(0.4));
await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/gameover.png' });
const goText = await page.locator('body').innerText();
out('GAMEOVER visible: ' + goText.includes('SHIFT TERMINATED') + ' / ' + goText.includes('LOCAL LEADERBOARD'));
// restart via button
await page.getByText('Ride again').click();
await page.waitForTimeout(2000);
out('restarted state ' + JSON.stringify(await page.evaluate(() => { const d = window.__NS__.getDebug(); return {mode:d.mode, z:d.z, score:d.score}; })));
const stored = await page.evaluate(() => localStorage.getItem('nightshift.scores.v1'));
out('stored scores: ' + (stored ? stored.slice(0,160) : 'none'));
await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/menu-after.png' });
out('LOGS:\n'+logs.slice(0,10).join('\n'));
await browser.close(); process.exit(0);
