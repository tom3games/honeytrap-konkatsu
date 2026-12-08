import '../mute-auto.mjs'   // ブラウザでは音を出さない。音は記録して後から重ねる
// X 用のプレイ動画（正方形 1080x1080）。node promo/film.mjs   SEED=42 CAP='...'
// 筋: 会場に入る → 1人目と話す（等速）→ 早送り → 最後の選択 → 人生崩壊 → 結果（選んだ相手だけの答え合わせ）
// 正方形は真ん中に縦の画面・後ろにぼかし・上に字幕1つ・最後に題名の一枚（鹿の大行列 film-online と同じ組み方）
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve, open, Recorder, mix, encode, inspect, stills } from '../../_shared/promo-film.mjs'

const ROOT = new URL('..', import.meta.url).pathname
const SLUG = 'honeytrap-konkatsu', SEED = +(process.env.SEED || 42)
const TMP = process.env.FRAMES || join(tmpdir(), `${SLUG}-frames-${Date.now()}`); mkdirSync(TMP, { recursive: true })
const OUT_DIR = join(homedir(), 'Desktop/バカゲー動画'); mkdirSync(OUT_DIR, { recursive: true })

const srv = await serve(ROOT)
const { b, p, errs } = await open({ chromium, port: srv.port, path: '/', ready: '__htReady', gpu: false })
await p.evaluate(seed => {
  const F = window.__film
  ht.seed(seed)
  F.hookSnd(); F.on()
  const st = document.createElement('style')
  st.textContent = '.__tap{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.55);border:3px solid rgba(20,20,20,.55);pointer-events:none;z-index:99999;animation:__tp .38s ease-out forwards}@keyframes __tp{from{transform:scale(.5);opacity:1}to{transform:scale(1.25);opacity:0}}#tmSupport,#affBox{display:none!important}'
  document.head.appendChild(st)
  const vis = q => { const e = document.querySelector(q); return e && !e.hidden && e.getClientRects().length > 0 ? e : null }
  const tap = el => { if (!el) return false; const r = el.getBoundingClientRect(); const d = document.createElement('div'); d.className = '__tap'; d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px'; document.body.appendChild(d); window.setTimeout(() => d.remove(), 420); el.click(); return true }
  F.vis = vis
  F.sc = { wait: 30, n: 0, think: 34 }
  // 人の速さで押す bot（live.mjs と同じ順: 仕掛けの質問 → 3つ → 次へ。休憩は最初の札）
  F.bot = () => {
    const S = F.sc
    if (S.wait-- > 0) return
    let el = null
    if (vis('#brk .q')) el = vis('#brk .q')
    else if (ht.busy) return
    else if (vis('#vHero')) el = vis('#bEnter')
    else if (vis('#brk .q')) el = vis('#brk .q')
    else if (vis('#vChoose')) el = vis('#bChoose')
    else if (vis('#bLife')) el = vis('#bLife')
    else if (vis('#vPlay')) {
      if (S.n >= 4 && vis('#bNext')) { el = vis('#bNext'); S.n = -1 }
      else if (S.n === 0) el = vis('#acts .q.bait')
      else el = [...document.querySelectorAll('#acts .q:not(.bait), #acts .o')].find(e => e.getClientRects().length)
      if (el) S.n++
    }
    if (tap(el)) S.wait = S.think
  }
}, SEED)
const tick = (F, a) => {
  F.bot()
  if (F.cid !== a.id) { F.cid = a.id; F.cn = 0 } F.cn++
  const N = n => F.cn >= n, vis = F.vis
  return !!(0, eval)('(function(F,N,vis){return ' + a.cond + '})')(F, N, vis)
}
const rec = new Recorder(p, TMP)
const segs = []; let sid = 0
const seg = async (name, cond, o = {}) => { const id = ++sid; const t0 = rec.sec; const k = await rec.run(tick, { max: 30 * (o.max || 60), ff: !!o.ff, arg: { cond, id } }); segs.push([name, +t0.toFixed(2), +rec.sec.toFixed(2)]); console.log(name, rec.sec.toFixed(2), 'frames', k) }

await seg('題名', 'N(30)', { max: 2 })
await p.evaluate(() => { const F = window.__film; const b = document.querySelector('#bStart'); const r = b.getBoundingClientRect(); const d = document.createElement('div'); d.className = '__tap'; d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = (r.top + r.height / 2) + 'px'; document.body.appendChild(d); window.setTimeout(() => d.remove(), 420); b.click(); F.sc.wait = 20 })
await seg('1人目', 'F.sc.n >= 3 && F.sc.wait > 0 && N(60)', { max: 40 })
await seg('ff 選ぶまで', '!!vis("#vChoose")', { ff: true, max: 600 })
await seg('選ぶ', '!vis("#vChoose") && N(30)', { max: 10 })
await seg('人生', '!!vis("#vEnd") && N(30)', { max: 40 })
await seg('結果', 'N(150)', { max: 6 })
const end = await p.evaluate(() => ({ end: ht.result && ht.result.end.id, title: (document.querySelector('#rTitle') || {}).textContent }))
console.log(JSON.stringify(segs), JSON.stringify(end), errs.slice(0, 3))
const log = await p.evaluate(() => ({ rec: window.__film.rec, gains: window.__film.gains }))
await b.close(); srv.close()

const dur = rec.sec, wav = join(TMP, 'mix.wav'), portrait = join(TMP, 'portrait.mp4')
mix({ rec: log.rec, gains: log.gains, dur, root: ROOT, out: wav })
encode({ frames: TMP, wav, out: portrait })
writeFileSync(join(TMP, 'segs.json'), JSON.stringify(segs))

// 字幕は1つだけ。これから見る結果を予告する言い方（伸びた型:「勉強しかしなかった結果」）
const CAP = process.env.CAP || 'ハニトラを見抜けなかった結果'
const S = 1080, GY = 150, GH = S - GY, GW = Math.round(GH * 9 / 16), END = 3
const font = "'Zen Kaku Gothic New'", fontUrl = 'https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@700;900&display=swap'
const bb = await chromium.launch(), pp = await bb.newPage({ viewport: { width: S, height: S } })
const shot = async (html, f) => { await pp.setContent(`<!doctype html><meta charset="utf-8"><link href="${fontUrl}" rel="stylesheet"><style>*{margin:0}html,body{width:${S}px;height:${S}px;background:transparent;overflow:hidden}.s{font:900 40px ${font};color:#fbf3e2;text-shadow:0 3px 0 #000a,0 0 16px #000a;text-align:center}.b{font:900 64px/1.1 ${font};color:#fbf3e2;-webkit-text-stroke:4px #2a1212;paint-order:stroke;text-shadow:0 5px 0 #0007;text-align:center}</style>${html}`); await pp.evaluate(() => document.fonts.ready); await pp.screenshot({ path: join(TMP, f), omitBackground: true }) }
await shot(`<div class="b" style="position:absolute;left:0;right:0;top:${(GY - 76) / 2}px;font-size:68px">${CAP}</div>`, 'cap0.png')
await shot(`<div style="position:absolute;inset:0;background:#160c0ed9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px"><div class="b" style="font-size:104px">ハニートラップを<br>見抜け！</div><div class="s" style="font-size:44px">婚活パーティーで本命を探せ</div><div class="s" style="font-size:40px">tom3games.com/play/honeytrap-konkatsu/</div><div class="s" style="font-size:30px;opacity:.85">ブラウザでそのまま遊べます</div></div>`, 'end.png')
await bb.close()
const out = join(OUT_DIR, `${SLUG}-x-1080x1080.mp4`)
const fc = `[0:v]tpad=stop_mode=clone:stop_duration=${END},split[a][b];[a]scale=${S}:${S}:force_original_aspect_ratio=increase,crop=${S}:${S},boxblur=24:2,eq=brightness=-0.12[bg];[b]scale=${GW}:${GH}:flags=lanczos[g];[bg][g]overlay=(W-w)/2:${GY}[v0];[v0][1:v]overlay=0:0:enable='lt(t,${dur.toFixed(2)})'[v1];[v1][2:v]overlay=0:0:enable='gte(t,${dur.toFixed(2)})',format=yuv420p,scale=out_color_matrix=bt709:out_range=tv[vo];[0:a]apad=pad_dur=${END}[ao]`
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', portrait, '-loop', '1', '-i', join(TMP, 'cap0.png'), '-loop', '1', '-i', join(TMP, 'end.png'), '-filter_complex', fc, '-map', '[vo]', '-map', '[ao]', '-t', String(dur + END), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out])
console.log(JSON.stringify({ out, dur: dur + END, info: inspect(out), stills: stills(out, [0.5, 3, 6, dur * 0.4, dur * 0.6, dur - 4, dur - 1, dur + 1.5], join(TMP, 'still')) }, null, 1))
