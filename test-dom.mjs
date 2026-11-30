import { chromium } from 'playwright';
const out = (s) => process.stdout.write(s + '\n');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
for (const vp of [{width:1440,height:900},{width:1280,height:800}]) {
  const page = await browser.newPage({ viewport: vp });
  await page.goto('file:///home/user/sandbox/dist/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  const info = await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Start shift'));
    const h1 = document.querySelector('h1');
    const main = document.querySelector('main');
    const cs = btn ? getComputedStyle(btn) : null;
    const par = btn?.closest('.anim-rise');
    const pcs = par ? getComputedStyle(par) : null;
    return {
      btn: btn ? { ...btn.getBoundingClientRect().toJSON(), opacity: cs.opacity, visibility: cs.visibility, display: cs.display, anim: cs.animationName } : null,
      parentOpacity: pcs?.opacity, parentAnim: pcs?.animationName, parentFill: pcs?.animationFillMode, parentDelay: pcs?.animationDelay, parentPlay: pcs?.animationPlayState,
      h1: h1 ? { ...h1.getBoundingClientRect().toJSON(), opacity: getComputedStyle(h1).opacity, text: h1.textContent } : null,
      main: main ? main.getBoundingClientRect().toJSON() : null,
      scrollY: window.scrollY, docH: document.documentElement.scrollHeight,
      anims: document.getAnimations().length,
    };
  });
  out(JSON.stringify(info, null, 1));
  await page.close();
}
await browser.close(); process.exit(0);
