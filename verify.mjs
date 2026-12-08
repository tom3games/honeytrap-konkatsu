// 検証（ハニートラップを見抜け！）。node verify.mjs（音は出さない）
// スマホ縦3サイズ × 全画面 × Chromium/WebKit・本物のクリックで通し・全エンディング・何もしない・OGP・古い iPhone の書き方
import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = Number(process.env.VPORT || 6123)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0
const results = []
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null
async function t(name, fn) {
  if (ONLY && !ONLY.test(name)) return
  const t0 = Date.now()
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
  console.log(results[results.length - 1] + `  (${Math.round((Date.now() - t0) / 1000)}s)`)
}
const expect = (c, msg) => { if (!c) throw new Error(msg) }
async function open(browser, vp = { width: 390, height: 844 }, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: vp, hasTouch: vp.width < 600 })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/fonts\.(googleapis|gstatic)|googletagmanager/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__htReady, null, { timeout: 20000 })
  await p.waitForFunction(() => window.__htAll, null, { timeout: 20000 }); await p.waitForTimeout(300)
  return p
}
const idle = p => p.waitForFunction(() => !ht.busy, null, { timeout: 20000 })
const visible = (p, sel) => p.waitForSelector(sel, { state: 'visible', timeout: 20000 })
// 1画面に収まるか・横にはみ出さないか・押す物が画面内か
const fit = p => p.evaluate(() => {
  const H = innerHeight, W = document.documentElement.clientWidth, de = document.documentElement, bad = []
  if (de.scrollHeight > H + 1) bad.push('page:' + de.scrollHeight)
  for (const el of document.querySelectorAll('main:not([hidden]) button, .ovl:not([hidden]) button, main:not([hidden]) h1, main:not([hidden]) h2, #herB:not([hidden]), #youB:not([hidden])')) {
    if (el.closest('[hidden]')) continue
    const r = el.getBoundingClientRect(); if (!r.width) continue
    if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1) bad.push((el.id || el.className || el.tagName) + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round))
  }
  return bad
})
const lap = (a, b) => a && b && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
const rect = (p, s) => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden || e.closest('[hidden]')) return null; const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom } }, s)

// 1人ぶんを本物のクリックで進める（相手の質問に返す → 3回トーク → 次へ）
async function talk(p, pickAct = 0, baitI = 0) {
  await visible(p, '#acts .q.bait'); await idle(p)
  await p.locator('#acts .q.bait').nth(baitI).click()
  for (let k = 0; k < 3; k++) {
    await idle(p)
    const n = await p.locator('#acts .q, #acts .o').count()
    await p.locator('#acts .q, #acts .o').nth((pickAct + k) % n).click()
  }
  await idle(p); await visible(p, '#bNext'); await p.click('#bNext')
}
// ある女性がいる種を探して、通しで遊んで、その人を選ぶ
async function playTo(p, target, shotPrefix) {
  const seed = await p.evaluate(t => { for (let s = 1; s < 5000; s++) { const P = ht.HT.makeParty(ht.D, s); if (!t || P.women.some(w => w.id === t)) return s } }, target)
  await p.evaluate(s => { ht.fast(true); ht.seed(s) }, seed)
  await p.click('#bStart')
  if (await p.locator('#bEnter').isVisible()) await p.click('#bEnter')
  for (let i = 0; i < 5; i++) {
    await talk(p, i, i % 3)
    if (i === 2) { await visible(p, '#brk:not([hidden]) .q'); await p.locator('#brk .q').first().click(); await p.waitForTimeout(150) }
  }
  await visible(p, '#vChoose:not([hidden])'); await idle(p)
  if (shotPrefix) await p.screenshot({ path: `shots/${shotPrefix}-choose.png` })
  if (target) { const i = await p.evaluate(t => ht.P.women.findIndex(w => w.id === t), target); await p.locator('.th').nth(i).click(); await p.click('#bChoose') }
  else await p.click('#bNobody')
  await visible(p, '#bLife:not([hidden])')
  if (shotPrefix) await p.screenshot({ path: `shots/${shotPrefix}-life.png` })
  await p.click('#bLife'); await visible(p, '#vEnd:not([hidden])')
  if (shotPrefix) await p.screenshot({ path: `shots/${shotPrefix}-end.png` })
  return p.evaluate(() => ({ end: ht.result.end.id, title: ht.result.title, win: ht.result.win }))
}

const B = { chromium: await chromium.launch(MUTE_LAUNCH), webkit: await webkit.launch() }

// 1) 起動・エラー0・題名
for (const [bn, br] of Object.entries(B)) {
  await t(`${bn} 起動とエラー0`, async () => { const p = await open(br); expect(await p.isVisible('#bStart'), 'no start'); expect(!p.errs.length, p.errs.join(' | ')); await p.context().close() })
}

// 2) 全エンディング（本物のクリックで通す）。Chromium で9つ、WebKit で2つ
const ENDS = { minori: 'happy_minori', minori_t: 'bad_minori', reina: 'happy_reina', reina_t: 'bad_reina', sayaka: 'special_sayaka', sayaka_t: 'bad_sayaka', tsubasa: 'happy_tsubasa', tsubasa_t: 'bad_tsubasa', yui: 'bad_invest', yui_h: 'happy_yui', akari: 'bad_marriage', himari: 'bad_mlm', shizuka: 'bad_gold', shizuka_h: 'happy_shizuka', '': 'normal_single' }
for (const [who, end] of Object.entries(ENDS)) {
  await t(`chromium 通し → ${end}`, async () => {
    const p = await open(B.chromium)
    const r = await playTo(p, who || null, who === 'yui' ? 'bad' : who === 'sayaka' ? 'happy' : null)
    expect(r.end === end, 'got ' + r.end)
    expect(!p.errs.length, p.errs.join(' | '))
    const coll = await p.textContent('#coll'); expect(/エンディング 1 \/ 15/.test(coll), coll)
    // 答え合わせ: 結果の顔は版に合った絵・「見逃し」にその回に出なかった質問が無い・同じ顔が2人いない
    const chk = await p.evaluate(w => {
      const D = ht.D, P = ht.P, bad = []
      const faces = P.women.map(s => D.WOMEN[s.id].face || s.id); if (new Set(faces).size !== faces.length) bad.push('dup face')
      if (w) {
        const v = D.WOMEN[w], want = v.truth === 'honest' ? (v.face || w) : (v.rimg || (v.face || w) + '_r')
        if (!document.querySelector('#rFace').style.backgroundImage.includes('img/' + want + '.webp')) bad.push('face ' + document.querySelector('#rFace').style.backgroundImage)
        const s = P.women.find(x => x.id === w), shown = new Set(s.qs.map(q => D.Q[q]))
        const notShown = Object.keys(D.Q).filter(q => !s.qs.includes(q)).map(q => D.Q[q])
        for (const e of document.querySelectorAll('#checkBody .fs.miss b')) if (notShown.some(t => e.textContent.includes(t)) && !shown.size) bad.push('miss ' + e.textContent)
        for (const e of document.querySelectorAll('#checkBody .fs.miss b')) { const t = e.textContent.replace('（見逃し）', ''); if (Object.values(D.Q).includes(t) && !shown.has(t)) bad.push('not shown ' + t) }
      }
      // 選んだ人以外の正体が結果のDOMに無い（名前・正体の文言・発表の絵）
      const end = document.querySelector('#vEnd'), txt = end.innerText + ' ' + end.innerHTML, all = document.documentElement.innerHTML
      if (end.querySelector('.oth') || /ほかの人|全員の正体|伏線を取れず/.test(txt)) bad.push('others block')
      for (const s of P.women) {
        if (s.id === w) continue
        const o = D.WOMEN[s.id]
        if (txt.includes(o.name)) bad.push('name ' + o.name)
        const own = w ? D.WOMEN[w] : null
        if (o.truth !== (own && own.truth) && txt.includes(D.KIND[o.truth])) bad.push('kind ' + D.KIND[o.truth])
        const ri = o.rimg || (o.face || s.id) + '_r'
        if (ri !== (own && (own.rimg || (own.face || w) + '_r')) && all.includes('img/' + ri + '.webp') && !(document.querySelector('#rFace').style.backgroundImage || '').includes(ri)) bad.push('rimg ' + ri)
      }
      return bad
    }, who || null)
    expect(!chk.length, chk.join(' | '))
    expect(await p.evaluate(() => window.__muteOk ? window.__muteOk() : true), 'sound not muted')
    await p.context().close(); return r.title
  })
}
for (const who of ['akari', 'reina']) await t(`webkit 通し → ${ENDS[who]}`, async () => { const p = await open(B.webkit); const r = await playTo(p, who); expect(r.end === ENDS[who], r.end); expect(!p.errs.length, p.errs.join(' | ')); await p.context().close() })

// 3) 何もしないで誰も選ばない → 独身（勝ちにならない）。タイトルから直接「誰も選ばない」までの最短
await t('何もしない通しは勝ちにならない', async () => {
  const p = await open(B.chromium); const r = await playTo(p, null); expect(!r.win && r.end === 'normal_single', JSON.stringify(r)); await p.context().close()
})

// 4) もう一回で別の組み合わせ・2回目は主人公紹介を飛ばす・エンディング数が増える
await t('もう一回で組み合わせが変わる', async () => {
  const p = await open(B.chromium); await playTo(p, 'yui')
  const a = await p.evaluate(() => ht.P.women.map(w => w.id).join())
  await p.evaluate(() => { ht.fast(true); ht.seed(777) }); await p.click('#bAgain')
  await visible(p, '#acts .q.bait')
  const b = await p.evaluate(() => ht.P.women.map(w => w.id).join())
  expect(a !== b, 'same party'); expect(!(await p.isVisible('#vHero')), 'hero shown again')
  await p.context().close(); return [a, b]
})

// 5) 3サイズ × 全画面 × 2エンジンで一画面・はみ出しなし・吹き出しが名札や操作欄に重ならない
const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 375, height: 553 }]
for (const [bn, br] of Object.entries(B)) for (const vp of SIZES) {
  await t(`${bn} ${vp.width}x${vp.height} 全画面が収まる`, async () => {
    const p = await open(br, vp), tag = `${bn}-${vp.width}x${vp.height}`, bad = {}
    const chk = async n => { const f = await fit(p); if (f.length) bad[n] = f.slice(0, 3) }
    await chk('title'); if (bn === 'chromium' && vp.width === 390) await p.screenshot({ path: `shots/${tag}-title.png` })
    const seed = 11
    await p.evaluate(s => { ht.seed(s) }, seed)
    await p.click('#bStart'); await visible(p, '#bEnter'); await chk('hero')
    await p.click('#bEnter'); await visible(p, '#acts .q.bait'); await idle(p); await chk('bait')
    await p.locator('#acts .q.bait').first().click(); await visible(p, '#acts .o'); await idle(p); await chk('acts')
    // 一番長い吹き出しを出したまま重なりを測る
    await p.locator('#acts .q').first().click(); await p.waitForFunction(() => !document.querySelector('#herB').hidden && document.querySelector('#herB').className === '', null, { timeout: 8000 })
    await p.waitForTimeout(150)
    const hb = await rect(p, '#herB'), yb = await rect(p, '#youB'), pl = await rect(p, '#plate'), pn = await rect(p, '#panel')
    if (lap(hb, pl) || lap(yb, pl) || lap(hb, yb) || (hb && pn && hb.bottom > pn.top + 1)) bad.bubble = { hb, yb, pl: pl && pl.bottom, pn: pn && pn.top }
    await chk('talk'); if (bn === 'chromium') await p.screenshot({ path: `shots/${tag}-talk.png` })
    await p.click('#bProf'); await chk('prof'); await p.click('#profO .close')
    await p.click('#bMemo'); await chk('memo'); if (bn === 'chromium' && vp.width === 390) await p.screenshot({ path: `shots/${tag}-memo.png` }); await p.click('#memoO .close')
    await p.evaluate(() => ht.fast(true))
    await idle(p)
    for (let k = 0; k < 2; k++) { await idle(p); await p.locator('#acts .q, #acts .o').first().click() }
    await idle(p); await p.click('#bNext')
    for (let i = 1; i < 5; i++) { await talk(p, i); if (i === 2) { await visible(p, '#brk:not([hidden]) .q'); await chk('break'); await p.locator('#brk .q').first().click() } }
    await visible(p, '#vChoose:not([hidden])'); await idle(p); await chk('choose')
    await p.locator('.th').nth(1).click(); await chk('choose2')
    await p.click('#bChoose'); await visible(p, '#vReveal:not([hidden])'); await chk('reveal')
    await visible(p, '#bLife:not([hidden])'); await chk('life')
    await p.click('#bLife'); await visible(p, '#vEnd:not([hidden])'); await p.waitForTimeout(200); await chk('end')
    if (bn === 'chromium') await p.screenshot({ path: `shots/${tag}-end.png` })
    expect(!Object.keys(bad).length, JSON.stringify(bad)); expect(!p.errs.length, p.errs.join(' | '))
    await p.context().close()
  })
}

// 6) X の中（下52px）で操作欄と結果のボタンがバーに入らない
await t('X の中で下のボタンが隠れない', async () => {
  const p = await open(B.chromium, { width: 390, height: 844 }, '?inapp=x'); await playTo(p, 'minori')
  const r = await rect(p, '#bAgain'); expect(r.bottom <= 844 - 52, 'bAgain ' + r.bottom); await p.context().close()
})

// 7) PC の幅でも崩れない（撮るだけ＋はみ出し）
await t('PC 1280x800', async () => {
  const p = await open(B.chromium, { width: 1280, height: 800 }); await p.screenshot({ path: 'shots/pc-title.png' })
  await p.evaluate(() => ht.seed(5)); await p.click('#bStart'); await p.click('#bEnter'); await visible(p, '#acts .q.bait'); await idle(p)
  await p.locator('#acts .q.bait').first().click(); await visible(p, '#acts .o'); await idle(p)
  await p.screenshot({ path: 'shots/pc-play.png' })
  const f = await fit(p); expect(!f.length, f.join()); await p.context().close()
})

// 8) OGP と古い iPhone で落ちる書き方
await t('OGP と後読みなし', async () => {
  const html = readFileSync(ROOT + '/index.html', 'utf8')
  for (const k of ['og:title', 'og:image', 'og:description', 'twitter:card', 'canonical', 'maximum-scale=1']) expect(html.includes(k), k)
  for (const f of ['game.js', 'judge.js', 'data.js', 'sound.js']) expect(!/\(\?<[=!]/.test(readFileSync(ROOT + '/' + f, 'utf8')), 'lookbehind ' + f)
  return true
})

for (const b of Object.values(B)) await b.close()
server.kill()
console.log(fail ? `NG ${fail} / ok ${pass}` : `ALL OK ${pass}`)
process.exit(fail ? 1 : 0)
