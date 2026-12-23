// Drives the production build in Chromium. Horizon is stubbed unless --live is passed.
// Usage: npm run build && npm run test:browser [-- --live]
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const live = process.argv.includes('--live');
const server = await preview({ preview: { host: '127.0.0.1', port: 0, strictPort: true } });
let browser;
try {
  const address = server.httpServer.address();
  assert.ok(address && typeof address === 'object');
  const channel = existsSync(chromium.executablePath()) ? undefined : 'chrome';
  browser = await chromium.launch({ headless: true, channel });
  const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
  const errors = [];
  const methods = new Set();
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('horizon-testnet')) methods.add(request.method());
  });

  const response = await page.goto(`http://127.0.0.1:${address.port}`, { waitUntil: 'load' });
  assert.equal(response?.status(), 200);
  const verdict = page.locator('#verdict');
  const next = page.locator('#next');
  const at = page.getByLabel('Suppose the claim is in a ledger that closes at (UTC)');
  const source = page.getByLabel('Source');

  assert.equal(await verdict.textContent(), 'Time window closed');
  assert.equal(await next.textContent(), 'It opens at 2027-01-08T00:00:00Z.');
  await page.getByRole('button', { name: 'at 2027-01-08T00:00:00Z' }).click();
  assert.equal(await verdict.textContent(), 'Time window open');
  await page.getByRole('button', { name: '1 s before 2027-01-08T00:00:00Z' }).click();
  assert.equal(await verdict.textContent(), 'Time window closed');

  await at.fill('tomorrow');
  await at.press('Enter');
  assert.match(await page.getByRole('alert').textContent(), /must look like/);
  assert.equal(await page.locator('#results').isHidden(), true);

  await page.getByLabel('Example').selectOption({ label: 'Two windows and a gap' });
  assert.equal(await page.locator('#stretches tr').count(), 3);
  assert.equal(await verdict.textContent(), 'Time window closed');

  await page.getByText('Edit the rule').click();
  await page.getByLabel('Predicate').fill('{"rel_before": "-5"}');
  await page.getByRole('button', { name: 'Explain this rule' }).click();
  assert.match(await page.getByRole('alert').textContent(), /rel_before/);
  await page.getByLabel('Predicate').fill('{"unconditional": true}');
  await page.getByRole('button', { name: 'Explain this rule' }).click();
  assert.equal(await verdict.textContent(), 'Time window open');

  if (!live) {
    await page.route('https://horizon-testnet.stellar.org/**', (route) => route.fulfill({
      status: 503,
      headers: { 'access-control-allow-origin': '*' },
      body: '',
    }));
  }
  await source.selectOption('project');
  if (live) {
    await page.getByText('Loaded from Testnet.', { exact: false }).waitFor();
    assert.equal(await verdict.isVisible(), true);
    await page.getByLabel('Balance', { exact: true }).selectOption({ label: 'Already claimed' });
    await page.getByText('The balance is gone.', { exact: false }).waitFor();
    assert.match(await page.locator('#availability').textContent(), /no longer exists/);
    console.log('Live Testnet balances loaded, including the claimed one.');
  } else {
    await page.getByText('Horizon request failed with status 503.').waitFor();
    assert.equal(await page.locator('#results').isHidden(), true);
  }

  assert.deepEqual([...methods], ['GET'], 'the app only reads from Horizon');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('PASS browser check: worked examples, endpoints, input errors and Testnet source');
} finally {
  await browser?.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) =>
    error ? reject(error) : resolve()));
}
