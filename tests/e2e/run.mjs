// اختبار المسار الكامل (القسم 15) بطرفين حقيقيين: سياقا متصفح منفصلان (جهازان) على شاشة 390×844
// التشغيل: npm run e2e   (يبني قاعدة e2e.db نظيفة ويشغّل الخادم على 3100)
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
const sharp = require('sharp');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const PORT = 3100, BASE = `http://localhost:${PORT}`;
const env = { ...process.env, DATABASE_URL: 'file:./e2e.db', ANTHROPIC_API_KEY: '', PORT: String(PORT) };
const out = path.join(root, 'test-results');
fs.mkdirSync(out, { recursive: true });

for (const f of ['e2e.db', 'e2e.db-journal']) fs.rmSync(path.join(root, 'prisma', f), { force: true });
execSync('npx prisma db push --skip-generate', { cwd: root, env, stdio: 'ignore' });
const server = spawn('npx', ['next', 'start', '-p', String(PORT)], { cwd: root, env, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid, 'SIGTERM'); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 60; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }

const img = async (name, color) => {
  const p = path.join(out, name);
  await sharp({ create: { width: 64, height: 64, channels: 3, background: color } }).png().toFile(p);
  return p;
};
const files = {
  plumbing: await img('plumbing.png', '#336699'),
  insA: await img('insulation-A.png', '#996633'),
  insB: await img('insulation-B.png', '#669933'),
  leak: await img('leak-test.png', '#339966'),
};

const steps = [];
const step = async (name, fn) => { const t = Date.now(); await fn(); steps.push(`✓ ${name} (${Date.now() - t}ms)`); console.log(`✓ ${name}`); };

const browser = await chromium.launch();
const device = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar-SA', deviceScaleFactor: 1 };
const clientCtx = await browser.newContext(device);
const providerCtx = await browser.newContext(device);
const errors = [];
const watch = (page, who) => {
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
};
const C = await clientCtx.newPage(); watch(C, 'client');
const P = await providerCtx.newPage(); watch(P, 'provider');
const noHScroll = async (page, label) => {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  assert.ok(w[0] <= w[1], `${label}: تمرير أفقي ${w[0]} > ${w[1]}`);
};
const approve = async (page, n) => {
  await page.reload();
  await page.getByTestId('approve').click();
  await page.waitForResponse((r) => r.url().includes('/approve'));
};
const upload = async (page, key, file) => {
  const resp = page.waitForResponse((r) => r.url().includes('/evidence') && r.request().method() === 'POST');
  await page.getByTestId(`upload-${key}`).setInputFiles(file);
  const r = await resp;
  assert.equal(r.status(), 200, `رفع ${key}: ${await r.text()}`);
  await page.waitForSelector(`[data-req="${key}"][data-status="recorded"]`);
};
const tab = (page, name) => page.getByRole('tab', { name }).click();

try {
  let inviteLink, agreementUrl;
  await step('العميل: مثال جاهز ← تحليل بالقواعد', async () => {
    await C.goto(`${BASE}/new?example=1`);
    await C.getByRole('checkbox').check();
    await C.getByRole('button', { name: 'حلّل المحادثة' }).click();
    await C.waitForSelector('[data-testid="msg-row"]');
    const labels = await C.$$eval('[data-testid="msg-row"] .chip', (els) => els.map((e) => e.textContent));
    assert.deepEqual(labels, ['عرض', 'قبول محتمل مشروط', 'عرض مضاد', 'عبارة غامضة']);
    assert.equal(await C.getAttribute('[data-clause="duration"]', 'data-status'), 'conflicting');
    assert.equal(await C.getAttribute('[data-clause="price"]', 'data-status'), 'clear');
    assert.equal(await C.getByTestId('source').textContent(), 'قواعد نصية');
    await noHScroll(C, 'نتيجة التحليل');
    await C.screenshot({ path: path.join(out, '01-analysis.png'), fullPage: true });
  });
  await step('العميل: استكمال v1 (8,000 ريال، 10 أيام، عزل A) وإنشاء الاتفاق', async () => {
    await C.getByRole('button', { name: 'استكمال البنود' }).click();
    assert.match(await C.getByTestId('days-conflict').textContent(), /10 أو 15/);
    await C.fill('#t-days', '10');
    await C.fill('#t-spec', 'عزل A');
    await C.fill('#t-scope', 'إزالة، سباكة، عزل، بلاط');
    await C.getByRole('button', { name: 'إنشاء الاتفاق' }).click();
    inviteLink = await (await C.waitForSelector('[data-testid="invite-link"]')).inputValue();
    assert.match(inviteLink, /\/invite\/[A-Za-z0-9_-]{43}$/);
    await C.getByRole('button', { name: 'افتح لوحة الاتفاق' }).click();
    await C.waitForURL(/\/a\//);
    agreementUrl = C.url();
  });
  await step('مقدّم الخدمة يفتح الدعوة من جهاز آخر ويرى البنود', async () => {
    await P.goto(inviteLink);
    await P.getByText('8,000 ريال').waitFor();
    await noHScroll(P, 'الدعوة');
    await P.getByTestId('join').click();
    await P.waitForURL(/\/a\//);
    assert.equal(P.url(), agreementUrl);
  });
  await step('موافقة الطرفين على v1', async () => {
    await approve(P, 1);
    await approve(C, 1);
    await C.getByText('معتمد v1', { exact: true }).waitFor();
  });
  await step('مقدّم الخدمة يرفع صور السباكة ثم صور العزل A', async () => {
    await P.reload();
    await upload(P, 'plumbing_photos', files.plumbing);
    await upload(P, 'insulation_photos', files.insA);
    await noHScroll(P, 'المراحل');
  });
  await step('تعديل إلى العزل B (+1,500 ريال، +3 أيام) وموافقة الطرفين', async () => {
    await tab(P, 'تعديل');
    await P.fill('#e-spec', 'عزل B');
    await P.fill('#e-price', '1500');
    await P.fill('#e-days', '3');
    await P.fill('#e-reason', 'تغيير مادة العزل من A إلى B');
    assert.match(await P.getByTestId('diff').textContent(), /9,500 ريال/);
    await P.getByRole('button', { name: 'اقترح الإصدار الجديد' }).click();
    await P.waitForSelector('[data-testid="pending-approval"]');
    // قبل موافقة الطرفين: لا أثر
    assert.equal(await P.locator('[data-req="insulation_photos"][data-status="stale"]').count(), 0);
    await approve(P, 2);
    await approve(C, 2);
    await C.waitForSelector('[data-testid="impact-card"]');
    const impact = await C.getByTestId('impact-card').first().textContent();
    assert.match(impact, /إعادة تقييم انتقائية: 3 من 6 عناصر|إعادة تقييم انتقائية: \d+ من \d+ عناصر/);
    assert.match(impact, /لم يُحذف أي دليل/);
    await C.getByText('معتمد v2', { exact: true }).waitFor();
    await C.screenshot({ path: path.join(out, '02-impact.png'), fullPage: true });
  });
  await step('صور العزل A أصبحت «مرتبط بإصدار سابق» ولم تُحذف', async () => {
    await P.reload();
    await P.waitForSelector('[data-req="insulation_photos"][data-status="stale"]');
    assert.equal(await P.locator('[data-req="insulation_photos"] img').count(), 1);
    assert.equal(await P.getAttribute('[data-req="plumbing_photos"]', 'data-status'), 'recorded');
  });
  await step('«بكرا الصباح برنكب البلاط» ← تنبيه نافذة إثبات للطرفين', async () => {
    await tab(P, 'رسالة واردة');
    await P.fill('textarea[aria-label="نص الرسالة"]', 'بكرا الصباح برنكب البلاط');
    await P.getByRole('button', { name: 'تحليل الرسالة' }).click();
    await P.waitForSelector('[data-testid="event-result"][data-type="EvidenceWindowRisk"]');
    await C.reload();
    const alert = await C.getByTestId('window-alert').textContent();
    assert.match(alert, /نافذة إثبات مهددة بالضياع: البلاط سيغطي العزل/);
    assert.match(alert, /اختبار التسرب/);
    assert.match(alert, /عاجل/);
    assert.match(alert, /القرار لكم، وتَدراك لا يمنع العمل/);
    await noHScroll(C, 'التنبيه');
    await C.screenshot({ path: path.join(out, '03-window-alert.png'), fullPage: true });
  });
  await step('رفع دليل اختبار التسرب وصور العزل B (للإصدار v2)', async () => {
    await P.reload();
    await upload(P, 'leak_test', files.leak);
    await upload(P, 'insulation_photos', files.insB);
  });
  await step('نفس الرسالة ← لا تنبيه، «الأدلة مكتملة»', async () => {
    await tab(P, 'رسالة واردة');
    await P.fill('textarea[aria-label="نص الرسالة"]', 'بكرا الصباح برنكب البلاط');
    await P.getByRole('button', { name: 'تحليل الرسالة' }).click();
    await P.waitForSelector('[data-testid="window-ok"]');
    await C.reload();
    assert.equal(await C.getByTestId('window-alert').count(), 0);
  });
  await step('رفع نفس الملف مرتين يُرفض', async () => {
    await P.reload();
    const resp = P.waitForResponse((r) => r.url().includes('/evidence'));
    await P.getByTestId('upload-tiling_photos').setInputFiles(files.leak);
    assert.equal((await resp).status(), 409);
  });
  await step('السجل: التحقق من السلسلة', async () => {
    await tab(C, 'السجل');
    await C.getByRole('button', { name: 'تحقق من السلسلة' }).click();
    await C.getByTestId('chain-ok').waitFor();
    await C.screenshot({ path: path.join(out, '04-log.png'), fullPage: true });
  });
  await step('ملف الإثبات', async () => {
    await C.goto(agreementUrl + '/file');
    const t = await C.textContent('article');
    assert.match(t, /مرتبط بإصدار سابق/);
    assert.match(t, /9,500 ريال/);
    assert.match(t, /لا يُعد رأياً قانونياً/);
    await C.screenshot({ path: path.join(out, '05-proof-file.png'), fullPage: true });
  });
  await step('لا تمرير أفقي على 360px في كل الشاشات', async () => {
    await C.setViewportSize({ width: 360, height: 780 });
    for (const u of [BASE, `${BASE}/new?example=1`, agreementUrl, agreementUrl + '/file']) { await C.goto(u); await noHScroll(C, u); }
    for (const t of ['رسالة واردة', 'تعديل', 'البنود', 'السجل']) { await C.goto(agreementUrl); await tab(C, t); await noHScroll(C, t); }
  });
  // الخطأ 409 الوحيد المتوقع هو خطوة «رفع نفس الملف مرتين»
  const expected409 = errors.filter((e) => /status of 409/.test(e));
  assert.ok(expected409.length <= 1, 'أكثر من 409 غير متوقع');
  const relevant = errors.filter((e) => !/favicon/.test(e) && !/status of 409/.test(e));
  assert.deepEqual(relevant, [], 'أخطاء console');
  steps.push('✓ لا أخطاء في console');
  console.log('\nE2E PASSED');
  fs.writeFileSync(path.join(out, 'e2e-result.txt'), ['PASSED', ...steps].join('\n'));
} catch (e) {
  console.error('\nE2E FAILED:', e.message);
  await C.screenshot({ path: path.join(out, 'fail-client.png'), fullPage: true }).catch(() => {});
  await P.screenshot({ path: path.join(out, 'fail-provider.png'), fullPage: true }).catch(() => {});
  fs.writeFileSync(path.join(out, 'e2e-result.txt'), ['FAILED: ' + e.message, ...steps, ...errors].join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  stop();
}
