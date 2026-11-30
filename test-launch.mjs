import { chromium } from 'playwright';
console.log('launching');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
console.log('launched');
const page = await browser.newPage();
await page.goto('about:blank');
console.log('ok', await page.evaluate(() => 1+1));
await browser.close();
process.exit(0);
