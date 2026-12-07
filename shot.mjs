// 要所だけ撮る（幅を縮めて見る用）。node shot.mjs
import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 6125
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const b = await chromium.launch(MUTE_LAUNCH), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await muteContext(ctx)
const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log('CERR', m.text()))
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__htAll, null, { timeout: 20000 }); await p.waitForTimeout(500)
const out = process.env.OUT || ROOT + '/shots'
await p.screenshot({ path: out + '/s-title.png' })
await p.evaluate(() => ht.seed(11)); await p.click('#bStart'); await p.screenshot({ path: out + '/s-hero.png' }); await p.click('#bEnter')
await p.waitForSelector('#acts .q.bait'); await p.waitForFunction(() => !ht.busy); await p.screenshot({ path: out + '/s-bait.png' })
await p.locator('#acts .q.bait').nth(1).click(); await p.waitForSelector('#acts .o'); await p.waitForFunction(() => !ht.busy); await p.screenshot({ path: out + '/s-acts.png' })
await p.locator('#acts .q').first().click(); await p.waitForTimeout(1900); await p.screenshot({ path: out + '/s-answer.png' })
await p.waitForFunction(() => !ht.busy); await p.locator('#acts .o').first().click(); await p.waitForTimeout(900); await p.screenshot({ path: out + '/s-obs.png' })
await b.close(); server.kill()
