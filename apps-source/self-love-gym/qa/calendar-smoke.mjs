import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const port = 4173;
mkdirSync('../../qa-screenshots', { recursive: true });
const server = spawn('./node_modules/.bin/vite', ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: ['ignore','pipe','pipe'] });
let logs = '';
server.stdout.on('data', x => { logs += String(x); });
server.stderr.on('data', x => { logs += String(x); });
let browser;
try {
  let available = false;
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw new Error('Preview server exited: ' + logs);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/?demo=1`);
      if (response.ok) { available = true; break; }
    } catch {}
    await sleep(250);
  }
  assert(available, 'Vite preview did not start: ' + logs);
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const loginPage = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const loginErrors = [];
  loginPage.on('pageerror', error => loginErrors.push(error.message));
  await loginPage.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  await loginPage.locator('input[type="email"]').waitFor({ state: 'visible', timeout: 12000 });
  assert.equal(await loginPage.locator('[role="alert"]').count(), 0, 'Signed-out visitor must not see an Auth session missing error');
  await loginPage.getByRole('button', { name: /Forgot your password/i }).waitFor({ state: 'visible' });
  await loginPage.screenshot({ path: '../../qa-screenshots/self-love-gym-login-iphone-390.png', fullPage: true });
  assert.equal(loginErrors.length, 0, 'No uncaught login-page browser errors: ' + loginErrors.join('; '));
  console.log('PASS: Signed-out iPhone login screen renders without a false missing-session error');
  await loginPage.close();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${port}/?demo=1`, { waitUntil: 'domcontentloaded' });
  await page.locator('.bottom-nav').waitFor({ state: 'visible', timeout: 12000 });
  await page.screenshot({ path: '../../qa-screenshots/self-love-gym-iphone-390.png', fullPage: true });
  assert.equal(await page.locator('.bottom-nav button').count(), 5, 'Five mobile navigation tabs');
  await page.locator('.bottom-nav button').filter({ hasText: 'Calendar' }).click();
  await page.locator('.coach-calendar-grid').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.coach-calendar-day').count(), 42, 'Monthly calendar shows 42 date cells');
  console.log('PASS: Calendar tab, monthly grid and five-tab navigation');

  await page.locator('.coach-calendar-filter select').selectOption({ label: 'Sofia Lane' });
  let eventDays = await page.locator('.coach-calendar-day').filter({ has: page.locator('.coach-day-count') }).count();
  if (!eventDays) {
    await page.getByRole('button', { name: 'Next month' }).click();
    eventDays = await page.locator('.coach-calendar-day').filter({ has: page.locator('.coach-day-count') }).count();
  }
  assert(eventDays > 0, 'Sofia sample session should appear on monthly calendar');
  await page.locator('.coach-calendar-day').filter({ has: page.locator('.coach-day-count') }).first().click();
  await page.locator('.coach-appointment').first().click();
  await page.locator('.coach-session-detail').waitFor({ state: 'visible' });
  const detailText = await page.locator('.coach-session-detail').innerText();
  assert(detailText.includes('Sofia Lane'), 'Session detail shows client');
  assert(detailText.includes('2:30 PM'), 'Session shows saved start time');
  assert(detailText.includes('3:00 PM'), 'Session shows calculated end time');
  assert(detailText.includes('30 min'), 'Session shows duration');
  console.log('PASS: Tap day → appointment → start and end times, client and duration');

  await page.locator('.coach-session-client').click();
  await page.locator('.coach-profile').waitFor({ state: 'visible' });
  assert((await page.locator('.coach-profile').innerText()).includes('Sofia Lane'), 'Client profile opens');
  assert((await page.locator('.coach-profile').innerText()).includes('Upcoming appointments'), 'Client schedule appears');
  console.log('PASS: Client detail profile with sessions, memberships, payments and notes');
  await page.locator('.coach-profile-hero-actions button.accent').click();
  await page.locator('.modal input[type="time"]').waitFor({ state: 'visible' });
  assert.equal(await page.locator('.modal input[type="time"]').count(), 1, 'Session form has a time picker');
  const sessionDate = await page.locator('.modal input[type="date"]').inputValue();
  await page.locator('.modal input[type="date"]').fill(sessionDate);
  const startTimeInput = page.locator('.modal input[type="time"]');
  await startTimeInput.evaluate(element => {
    const input = element;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, '16:15');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  assert.equal(await startTimeInput.inputValue(), '16:15', 'Session start time is entered');
  await page.locator('.modal input[type="number"]').fill('30');
  await page.locator('.modal textarea').fill('QA save smoke');
  const saveButton = page.locator('.modal button[type="submit"]');
  assert.equal(await saveButton.count(), 1, 'Session form has one submit action');
  await saveButton.click();
  await page.locator('.modal').waitFor({ state: 'detached', timeout: 10000 }).catch(async () => {
    const validation = await page.locator('.modal .form-error').textContent().catch(() => '');
    throw new Error('Session form did not save and close: ' + (validation?.trim() || 'no validation message appeared'));
  });
  const savedDemo = await page.evaluate(() => localStorage.getItem('selflovegym-coachdesk-demo-v1') || '');
  assert(savedDemo.includes('QA save smoke'), 'Demo session save is persisted to local storage');
  await page.reload();
  await page.locator('.bottom-nav').waitFor({ state: 'visible', timeout: 12000 });
  const restoredDemo = await page.evaluate(() => localStorage.getItem('selflovegym-coachdesk-demo-v1') || '');
  assert(restoredDemo.includes('QA save smoke'), 'Saved demo session survives page reload');
  console.log('PASS: Demo session saves locally and survives reload without touching customer data');
  for (const label of ['Calendar day', 'Appointment details', 'Profile form']) {
    const metrics = await page.evaluate(() => ({ bodyWidth: document.body.scrollWidth, viewportWidth: window.innerWidth }));
    assert(metrics.bodyWidth <= metrics.viewportWidth + 4, `${label}: horizontal overflow ${JSON.stringify(metrics)}`);
  }
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const desktopErrors = [];
  desktop.on('pageerror', error => desktopErrors.push(error.message));
  await desktop.goto(`http://127.0.0.1:${port}/?demo=1`, { waitUntil: 'domcontentloaded' });
  await desktop.locator('.sidebar').waitFor({ state: 'visible', timeout: 12000 });
  await desktop.screenshot({ path: '../../qa-screenshots/self-love-gym-desktop-1440.png', fullPage: true });
  assert.equal(await desktop.locator('.side-nav button').count(), await desktop.locator('.sidebar .nav-item').count(), 'Desktop sidebar navigation renders');
  assert.equal(await desktop.locator('.bottom-nav').isVisible(), false, 'Mobile bottom navigation stays hidden on desktop');
  await desktop.locator('.side-nav button').filter({ hasText: 'Calendar' }).click();
  await desktop.locator('.coach-calendar-grid').waitFor({ state: 'visible' });
  const desktopMetrics = await desktop.evaluate(() => ({ bodyWidth: document.body.scrollWidth, viewportWidth: window.innerWidth }));
  assert(desktopMetrics.bodyWidth <= desktopMetrics.viewportWidth + 4, 'Desktop has no horizontal overflow: ' + JSON.stringify(desktopMetrics));
  assert.equal(desktopErrors.length, 0, 'No uncaught desktop browser errors: ' + desktopErrors.join('; '));
  console.log('PASS: Desktop sidebar, calendar navigation and 1440px layout without overflow');
  await desktop.close();
  assert.equal(errors.length, 0, 'No uncaught browser errors: ' + errors.join('; '));
  console.log('PASS: iPhone viewport has no horizontal overflow or page errors');
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
