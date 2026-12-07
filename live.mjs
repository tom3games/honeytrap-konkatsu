import './mute-auto.mjs'  // テスト中は絶対に音を出さない（playwright を無音に差し替え）
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// 公開URLの確認。node live.mjs（ログインしていないブラウザで見る）。SKIPGH=1 で GitHub ページの確認を省く
// ハニートラップを見抜け！
import { chromium, webkit } from 'playwright'
import { execSync } from 'node:child_process'
// 個人のアカウント名は公開リポジトリに書かない。実行時に gh から取る（2026-11-02 live.mjs に名前が文字で入ったまま5本公開していた）
const OWNER = (() => { try { return execSync('gh api user -q .login', { encoding: 'utf8' }).trim().toLowerCase() } catch { return '' } })()
const URL0 = process.env.URL || 'https://tom3games.com/play/honeytrap-konkatsu/'
const out = []
for (const [name, bt, opts] of [['chromium', chromium, {}], ['webkit', webkit, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
  const b = await bt.launch(bt === chromium ? MUTE_LAUNCH : {}), ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  p.on('requestfailed', r => { if (!/googletagmanager|google-analytics|admax|ninja/.test(r.url())) errs.push('fail ' + r.url()) })
  await p.goto(URL0 + '?t=' + Date.now(), { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(() => window.__htReady, null, { timeout: 45000 })
  await p.evaluate(() => { ht.fast(true); ht.seed(42) })
  const tap = async s => { if (opts.hasTouch) await p.tap(s); else await p.click(s) }
  await tap('#bStart'); await p.waitForSelector('#bEnter', { state: 'visible' }); await tap('#bEnter')
  for (let i = 0; i < 5; i++) {
    await p.waitForSelector('#acts .q.bait', { state: 'visible', timeout: 20000 }); await p.waitForFunction(() => !ht.busy)
    await p.locator('#acts .q.bait').first().click()
    for (let k = 0; k < 3; k++) { await p.waitForFunction(() => !ht.busy && document.querySelector('#acts .q:not(.bait), #acts .o')); await p.locator('#acts .q, #acts .o').first().click() }
    await p.waitForSelector('#bNext', { state: 'visible' }); await p.waitForFunction(() => !ht.busy); await p.click('#bNext')
    if (i === 2) { await p.waitForSelector('#brk:not([hidden]) .q'); await p.locator('#brk .q').first().click() }
  }
  await p.waitForSelector('#vChoose:not([hidden])'); await p.click('#bChoose')
  await p.waitForSelector('#bLife:not([hidden])', { timeout: 30000 }); await p.click('#bLife')
  await p.waitForSelector('#vEnd:not([hidden])', { timeout: 15000 }); await p.waitForTimeout(1500)
  const first = await p.evaluate(() => ht.P.women.map(w => w.id).join())
  const end = await p.evaluate(() => ({ end: ht.result.end.id, title: document.querySelector('#rTitle').textContent, sup: !!document.getElementById('tmSupport'), mute: window.__muteOk && window.__muteOk() }))
  await p.screenshot({ path: `shots/live-${name}.png` })
  const og = await p.evaluate(async () => { const r = await fetch(document.querySelector('meta[property="og:image"]').content); return r.status + ' ' + r.headers.get('content-type') })
  out.push(`${name}: first=${JSON.stringify(first)} end=${JSON.stringify(end)} og=${og} errors=${errs.length ? errs.join(' | ') : 'none'}`)
  await b.close()
}
if (process.env.SKIPGH) { console.log(out.join('\n')); process.exit(0) }
// ログアウト状態でリポジトリ・更新履歴に個人のIDが出ていないか
const b = await chromium.launch(MUTE_LAUNCH), p = await b.newPage()
for (const u of ['https://github.com/tom3games/honeytrap-konkatsu', 'https://github.com/tom3games/honeytrap-konkatsu/commits/main']) {
  const res = await p.goto(u, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500)
  out.push(`${u} status=${res.status()} owner=${OWNER && (await p.content()).toLowerCase().includes(OWNER) ? 'FOUND' : 'none'}`)
}
await b.close()
console.log(out.join('\n'))
