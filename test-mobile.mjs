import { chromium, devices } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, userAgent: devices['iPhone 13'].userAgent });
const page = await ctx.newPage();
const logs = [];
page.on('pageerror', e => logs.push('ERR '+e.message.slice(0,300)));
await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.body.innerText.includes('START SHIFT'), { timeout: 45000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/m-menu.png' });
out('menu scrollH ' + await page.evaluate(() => document.documentElement.scrollHeight) + ' vs 844');
await page.getByText('START SHIFT').first().click();
await page.waitForTimeout(3200);
await page.screenshot({ path: 'shots/m-play.png' });
// touch steering: tap and hold right button
const right = page.getByLabel('Steer right');
const box = await right.boundingBox();
out('right pad box ' + JSON.stringify(box));
if (box) {
  await page.mouse.move(box.x + box.width/2, box.y + box.height/2);
  await page.mouse.down();
  await page.waitForTimeout(1600);
  await page.mouse.up();
}
const boost = page.getByLabel('Nitro boost');
const bb = await boost.boundingBox();
if (bb) {
  await page.mouse.move(bb.x + bb.width/2, bb.y + bb.height/2);
  await page.mouse.down();
  await page.waitForTimeout(1400);
  await page.mouse.up();
}
await page.screenshot({ path: 'shots/m-play2.png' });
out('state ' + JSON.stringify(await page.evaluate(() => { const d = window.__NS__.getDebug(); return {x: Math.round(d.x*10)/10, z: Math.round(d.z), sp: Math.round(d.speed), score: Math.round(d.score)}; })));
await page.getByLabel('Pause (Esc)').click();
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/m-pause.png' });
out('pause visible ' + await page.getByText('RESUME SHIFT').count());
await page.getByText('SETTINGS').first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: 'shots/m-settings.png' });
out('LOGS: ' + logs.slice(0,6).join(' | '));
await browser.close(); process.exit(0);
