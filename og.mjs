// SNS 用画像 og.png（1200x630）。見た目と本性の逆の2人（地味な人と派手な人）＋「本気はどっち？」＋題。node og.mjs
import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 6124
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 400))
const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Kaku+Gothic+New:wght@700;900&family=Zen+Old+Mincho:wght@900&display=swap" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#140d0b;font-family:'Zen Kaku Gothic New',sans-serif;position:relative}
.bg{position:absolute;left:0;top:0;width:640px;height:630px;background:url(img/bg.webp) 50% 30%/cover}
.bg::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,rgba(20,13,11,.1) 55%,#140d0b),linear-gradient(180deg,rgba(20,13,11,0) 70%,rgba(20,13,11,.9))}
.w{position:absolute;top:70px;height:640px}
.a{left:-40px}.b{left:270px}
.tag{position:absolute;top:500px;padding:8px 16px;background:#fbf5ea;color:#21160f;font-weight:900;font-size:24px;box-shadow:0 6px 16px rgba(0,0,0,.6)}
.ta{left:40px;transform:rotate(-2deg)}.tb{left:360px;transform:rotate(2deg)}
.q{position:absolute;left:150px;top:34px;padding:10px 22px;background:#e0607a;color:#fff;font-family:'Dela Gothic One';font-size:40px;transform:rotate(-3deg);box-shadow:0 6px 16px rgba(0,0,0,.5)}
.t{position:absolute;right:40px;top:70px;width:520px;text-align:center}
.t small{display:block;font-weight:900;font-size:22px;color:#e8b04a;letter-spacing:.2em;margin-bottom:14px}
.t h1{font-family:'Dela Gothic One';font-weight:400;font-size:62px;line-height:1.15;color:#fff6e0;text-shadow:0 4px 0 #5a1a24,0 0 26px rgba(232,176,74,.5)}
.t h1 em{display:block;font-style:normal;font-family:'Zen Old Mincho',serif;font-weight:900;font-size:40px;color:#e0607a;margin-top:12px;text-shadow:0 2px 0 #000}
.t p{margin-top:34px;font-weight:900;font-size:30px;color:#f8dca0;line-height:1.5}
.t p b{font-family:'Dela Gothic One';font-weight:400;color:#ff6b5a;font-size:36px}
</style></head><body><div class="bg"></div><img class="w a" src="img/akari.webp"><img class="w b" src="img/tsubasa.webp">
<div class="tag ta">控えめな事務職</div><div class="tag tb">金髪ギャル</div><div class="q">本気はどっち？</div>
<div class="t"><small>婚活推理バカゲー</small><h1>ハニートラップを<br>見抜け！<em>人生終了の婚活パーティー</em></h1><p>選び間違えたら<br>貯金500万円が <b>0円</b></p></div></body></html>`
const b = await chromium.launch(MUTE_LAUNCH), ctx = await b.newContext({ viewport: { width: 1200, height: 630 } }); await muteContext(ctx)
const p = await ctx.newPage()
await p.route('**/og-src.html', r => r.fulfill({ contentType: 'text/html', body: html }))
await p.goto(`http://localhost:${PORT}/og-src.html`); await p.waitForLoadState('networkidle'); await p.evaluate(() => document.fonts.ready)
await p.screenshot({ path: ROOT + '/og.png' }); await b.close(); server.kill(); console.log('og.png')
