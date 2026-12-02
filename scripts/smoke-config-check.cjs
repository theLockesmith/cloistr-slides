'use strict';
// Smoke check, run after the shared smoke script in CI (see .gitlab-ci.yml).
//
// The image has no address defaults and @cloistr/collab-common fails closed:
// with an incomplete /config.js the page refuses to start and shows
// #cloistr-config-error. This checks the container the smoke job started was
// given a complete config, and that the page loads without that error.
const { chromium } = require('playwright');

const URL_ = process.env.SMOKE_URL || 'http://appundertest:8080';
const REQUIRED = ['relayUrl', 'blossomUrl', 'discoveryUrl', 'signerUrl', 'environment'];

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  try {
    const page = await browser.newPage();
    const res = await page.request.get(`${URL_}/config.js`);
    const body = await res.text();
    const match = /__CLOISTR_CONFIG__\s*=\s*(\{.*\})/s.exec(body);
    if (!match) throw new Error(`/config.js has no __CLOISTR_CONFIG__ (HTTP ${res.status()})`);
    const config = JSON.parse(match[1]);
    const missing = REQUIRED.filter((k) => typeof config[k] !== 'string' || config[k] === '');
    if (missing.length) throw new Error(`/config.js is missing ${missing.join(', ')}`);

    await page.goto(URL_, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    const banner = page.locator('#cloistr-config-error');
    if (await banner.count()) throw new Error(`page shows the config error: ${await banner.innerText()}`);
    console.log('[smoke] PASS: /config.js has every required value and the page shows no config error');
  } catch (err) {
    console.error(`[smoke] FAIL: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
