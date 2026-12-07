// 推理が理不尽でないか・見た目だけで勝てないかを数える。node sim.mjs
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
globalThis.window = globalThis
await import('./data.js')
const HT = require('./judge.js')
const D = globalThis.HT_DATA
const PAIRS = { akari: [['q:family', 'q:love', 3]] }   // 2つそろうと食い違いが見える組

function score(id, got) {
  let s = got.reduce((n, g) => n + g.w, 0)
  const keys = new Set(got.map(g => g.key))
  for (const [a, b, add] of PAIRS[id] || []) if (keys.has(a) && keys.has(b)) s += add
  return s
}
// 1) 1人ずつ: 出る質問の組 × 3手の全組み合わせで、取った物だけで正しい側に傾くか
function combos(a, k) { const out = []; const f = (i, cur) => { if (cur.length === k) return out.push(cur.slice()); for (let j = i; j < a.length; j++) { cur.push(a[j]); f(j + 1, cur); cur.pop() } }; f(0, []); return out }
const report = []
let worst = 1
for (const id of Object.keys(D.WOMEN)) {
  const w = D.WOMEN[id], honest = w.truth === 'honest'
  let n = 0, ok = 0, lean = 0, keyHit = 0
  for (const qs of combos(Object.keys(w.q), HT.NQ)) {
    if (qs.filter(q => w.q[q].k).length < 2) continue
    const acts = qs.map(q => ({ kind: 'q', id: q })).concat(w.obs.map(o => ({ kind: 'o', id: o.id })))
    for (const pick of combos(acts, 3)) for (let b = 0; b < 3; b++) {
      // 深掘りが開いたら、3手目をそれに替えた形も数える
      const variants = [pick]
      if (w.deep && pick.slice(0, 2).some(a => a.kind === 'q' && a.id === w.deep.after)) variants.push(pick.slice(0, 2).concat([{ kind: 'deep', id: 'deep' }]))
      for (const p of variants) {
        const got = p.map(a => { const c = HT.clueOf(D, id, a); return { key: a.kind + ':' + a.id, w: c.w, k: c.k } })
        got.push({ key: 'bait', w: w.ask.r[b][1] })
        const s = score(id, got)
        n++
        if (honest ? s <= -2 : s >= 2) ok++
        if (honest ? s < 0 : s > 0) lean++
        if (got.some(g => g.k)) keyHit++
      }
    }
  }
  worst = Math.min(worst, lean / n)
  report.push(`${id.padEnd(8)} ${w.truth.padEnd(8)} 見た目${String(w.look).padStart(2)}  はっきり${(ok / n * 100).toFixed(0).padStart(3)}%  傾く${(lean / n * 100).toFixed(0).padStart(3)}%  伏線に当たる${(keyHit / n * 100).toFixed(0).padStart(3)}%  (${n}通り)`)
}
console.log('1人ずつ（ランダムに3手・相手の質問への返しも全通り）')
console.log(report.join('\n'))

// 2) パーティー全体: 遊び方ごとの本命を選べた割合
function play(seed, bot) {
  const P = HT.makeParty(D, seed), r = HT.rng(seed * 7 + 1)
  P.women.forEach((s, wi) => {
    HT.bait(D, P, wi, Math.floor(r() * 3))
    for (let t = 0; t < HT.TALK; t++) {
      const acts = HT.actions(D, P, wi)
      let a
      if (bot === 'obsOnly') a = acts.find(x => x.kind === 'o') || acts[0]
      else if (bot === 'qOnly') a = acts.find(x => x.kind !== 'o') || acts[0]
      else a = (bot === 'deep' && acts.find(x => x.kind === 'deep')) || acts[Math.floor(r() * acts.length)]
      HT.act(D, P, wi, a)
    }
  })
  // 休憩: ランダムな1人の噂
  HT.overhear(D, P, Math.floor(r() * P.women.length))
  let pick
  if (bot === 'random') pick = P.women[Math.floor(r() * P.women.length)].id
  else if (bot === 'look') pick = P.women.slice().sort((a, b) => D.WOMEN[a.id].look - D.WOMEN[b.id].look || r() - 0.5)[0].id
  else if (bot === 'baitOnly') pick = P.women.slice().sort((a, b) => a.got[0].w - b.got[0].w || r() - 0.5)[0].id
  else if (bot === 'human' || bot === 'swayed') {
    // 人の読み違い: 1つずつのヒントの受け取り方がぶれる（±1.5 くらい）。swayed は見た目にも引っぱられる
    const g = () => (r() + r() + r() - 1.5) * 3
    const sc = s => score(s.id, s.got) + s.got.reduce(n => n + g(), 0) + (bot === 'swayed' ? D.WOMEN[s.id].look * 0.8 : 0)
    pick = P.women.map(s => [s.id, sc(s)]).sort((a, b) => a[1] - b[1])[0][0]
  }
  else pick = P.women.slice().sort((a, b) => score(a.id, a.got) - score(b.id, b.got) || r() - 0.5)[0].id
  return HT.verdict(D, P, pick)
}
console.log('\nパーティー全体（種 400 回）: 本命を選べた割合')
const res = {}
for (const bot of ['reason', 'deep', 'human', 'swayed', 'obsOnly', 'qOnly', 'baitOnly', 'look', 'random']) {
  let win = 0; const ends = {}
  for (let s = 1; s <= 400; s++) { const v = play(s, bot); if (v.win) win++; ends[v.end.id] = (ends[v.end.id] || 0) + 1 }
  res[bot] = win / 400
  console.log(`${bot.padEnd(9)} ${(win / 4).toFixed(0).padStart(3)}%  ` + Object.entries(ends).map(([k, v]) => k.replace(/^(happy|bad|special)_/, '') + ':' + v).join(' '))
}
const okAll = worst >= 0.6 && res.reason >= 0.7 && res.human >= 0.5 && res.human < res.reason && res.look <= 0.35 && res.random <= 0.5
console.log('\n' + (okAll ? 'SIM OK' : 'SIM NG') + `  最も読みにくい人でも傾く割合 ${(worst * 100).toFixed(0)}%`)
process.exit(okAll ? 0 : 1)
