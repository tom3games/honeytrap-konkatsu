// 推理が理不尽でないか・考えずに当たらないかを数える。node sim.mjs
// 旧版と比べる時: HT_DIR=<data.js と judge.js のあるフォルダ> node sim.mjs
// w は「人がどう読むか」の重み（+は怪しく見える）。表と裏の版で同じ台詞は同じ w にしてあるので、w を足すだけでは正体は写せない
import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const DIR = process.env.HT_DIR || import.meta.dirname
globalThis.window = globalThis
await import(DIR + '/data.js')
const HT = require(DIR + '/judge.js')
const D = globalThis.HT_DATA
const N = Number(process.env.SEEDS || 2000)
const OLD_PAIRS = { akari: [['q:family', 'q:love', 3]] }   // 旧版のデータには pairs が無い
const pairsOf = id => (D.WOMEN[id].pairs || OLD_PAIRS[id] || []).map(p => [p[0], p[1], p[2]])
const honestOf = id => D.WOMEN[id].truth === 'honest'
const faceOf = id => D.WOMEN[id].face || id
const BASE_HONEST = new Set(['minori', 'reina', 'sayaka', 'tsubasa'])   // 初版で本命だった顔（覚えて選ぶ人の当て先）

function score(id, got) {
  let s = got.reduce((n, g) => n + (g.w || 0), 0)
  const keys = new Set(got.map(g => g.key))
  for (const [a, b, add] of pairsOf(id)) if (keys.has(a) && keys.has(b)) s += add
  return s
}
const MONEY = /円|万|お金|投資|貯金|年収|口座|積み立て|給料|節税|運用|配当|副業|稼/g
const textOf = (id, key) => { const w = D.WOMEN[id]; if (key === 'bait' || key === 'rumor') return ''; const [k, x] = key.split(':'); const c = k === 'q' ? w.q[x] : k === 'deep' ? w.deep : w.obs.find(o => o.id === x); return c ? c.t : '' }

// 1) 1人ずつ: 手がかりの向き
const rows = []
for (const id of Object.keys(D.WOMEN)) {
  const w = D.WOMEN[id], sg = honestOf(id) ? -1 : 1
  const all = Object.values(w.q).concat(w.obs, w.deep ? [w.deep] : [])
  const rev = all.filter(c => c.w * sg < 0).length, strong = all.filter(c => c.w * sg >= 2).length
  // 3手（深掘りが開けば追う）＋返しで、正しい側に傾く割合
  let lean = 0, wrong = 0
  for (let s = 1; s <= 600; s++) {
    const r = HT.rng(s * 13 + 5), qs = HT.shuffle(Object.keys(w.q), r).slice(0, HT.NQ)
    const P = { women: [{ id, qs, used: [], got: [], left: HT.TALK }] }
    HT.bait(D, P, 0, Math.floor(r() * 3))
    for (let t = 0; t < HT.TALK; t++) { const acts = HT.actions(D, P, 0); HT.act(D, P, 0, acts.find(x => x.kind === 'deep') || acts[Math.floor(r() * acts.length)]) }
    const sc = score(id, P.women[0].got) * sg
    if (sc > 0) lean++; if (sc < 0) wrong++
  }
  rows.push(`${id.padEnd(10)} ${w.truth.padEnd(8)} 逆向き${rev} 1個で決まる${strong} 組${pairsOf(id).length} / ${all.length}  3手で正しく傾く${(lean / 6).toFixed(0).padStart(3)}% 逆に傾く${(wrong / 6).toFixed(0).padStart(3)}%`)
}
console.log('1人ずつ（逆向き=正体と逆に見える手がかり・1個で決まる=|w|>=2で正しい向き）')
console.log(rows.join('\n'))

// 2) パーティー全体
function play(seed, bot) {
  const P = HT.makeParty(D, seed), r = HT.rng(seed * 7 + 1)
  const talks = { talk0: 0, talk1: 1, phone1: 1, talk2: 2 }[bot] ?? HT.TALK
  P.women.forEach((s, wi) => {
    HT.bait(D, P, wi, Math.floor(r() * 3))
    for (let t = 0; t < talks; t++) {
      const acts = HT.actions(D, P, wi)
      let a
      if (bot === 'phone1') a = acts.find(x => x.kind === 'o' && x.id === 'phone') || acts.find(x => x.kind === 'o') || acts[0]
      else if (bot === 'reason' || bot === 'human') a = acts.find(x => x.kind === 'deep') || acts[Math.floor(r() * acts.length)]
      else a = acts[Math.floor(r() * acts.length)]
      HT.act(D, P, wi, a)
    }
  })
  if (talks === HT.TALK) {   // 休憩: 会った人の中から1人の噂
    const met = Math.min(3, P.women.length)
    HT.overhear(D, P, Math.floor(r() * met))
  }
  const W = P.women, rnd = a => a[Math.floor(r() * a.length)]
  const low = f => W.map(s => [s.id, f(s)]).sort((a, b) => a[1] - b[1] || r() - 0.5)[0][0]
  let pick
  if (bot === 'random') pick = rnd(W).id
  else if (bot === 'plain') pick = low(s => D.WOMEN[s.id].look)
  else if (bot === 'flashy') pick = low(s => -D.WOMEN[s.id].look)
  else if (bot === 'income') { const c = W.filter(s => /\d/.test(D.WOMEN[s.id].prof.inc)); pick = rnd(c.length ? c : W).id }
  else if (bot === 'memory') { const c = W.filter(s => BASE_HONEST.has(faceOf(s.id))); pick = rnd(c.length ? c : W).id }
  else if (bot === 'words') pick = low(s => s.got.reduce((n, g) => n + (textOf(s.id, g.key).match(MONEY) || []).length, 0))
  else if (bot === 'human') {
    // 人の読み違い: 1つずつのヒントの受け取り方がぶれる（±1 くらい）。見た目にも少し引っぱられる
    const g = () => (r() + r() + r() - 1.5) * 2
    pick = low(s => score(s.id, s.got) + s.got.reduce(n => n + g(), 0) + D.WOMEN[s.id].look * 0.4)
  }
  else pick = low(s => score(s.id, s.got))
  return HT.verdict(D, P, pick)
}
const BOTS = {
  talk0: 'トーク0回（相手の質問への返しだけ）', talk1: 'トーク1回（ランダム）', phone1: 'トーク1回（スマホがあればスマホ）', talk2: 'トーク2回（ランダム）',
  talk3: 'トーク3回（ランダム）＋噂', reason: '推理（深掘りを追う・3回＋噂）', human: '人の読み違いあり（推理＋ぶれ）',
  income: 'プロフィールで年収を数字で書いた人', flashy: '一番派手な人', plain: '一番地味な人（見た目だけ）', memory: '前に本命だった顔を選ぶ（暗記）',
  words: 'お金の単語が一番少ない人', random: 'でたらめ',
}
console.log(`\nパーティー全体（種 ${N} 回）: 本命を選べた割合`)
const res = {}
for (const bot of Object.keys(BOTS)) {
  let win = 0
  for (let s = 1; s <= N; s++) { const v = play(s, bot); if (v.win) win++ }
  res[bot] = win / N
  console.log(`${bot.padEnd(7)} ${(win / N * 100).toFixed(1).padStart(5)}%  ${BOTS[bot]}`)
}
// 全エンディングに届くか（その人を選べば必ずその結末）
const reach = new Set(['normal_single'])
for (let s = 1; s <= 3000 && reach.size < D.ENDS.length; s++) { const P = HT.makeParty(D, s); for (const w of P.women) reach.add(HT.verdict(D, P, w.id).end.id) }
const missing = D.ENDS.filter(e => !reach.has(e))
console.log(`\nエンディング ${D.ENDS.length - missing.length}/${D.ENDS.length} に届く` + (missing.length ? '  届かない: ' + missing.join(',') : ''))

const checks = [
  ['トーク0回 <= 50%', res.talk0 <= 0.5], ['スマホ1回 <= 60%', res.phone1 <= 0.6], ['年収の数字 <= 60%', res.income <= 0.6],
  ['見た目だけ（地味・派手）<= 60%', res.plain <= 0.6 && res.flashy <= 0.6], ['暗記 <= 60%', res.memory <= 0.6], ['単語の数 <= 60%', res.words <= 0.6],
  ['推理 80〜95%', res.reason >= 0.8 && res.reason <= 0.95], ['人のぶれ < 推理', res.human < res.reason], ['でたらめ <= 45%', res.random <= 0.45],
  ['全エンディングに届く', !missing.length],
]
for (const [n, ok] of checks) console.log((ok ? 'ok ' : 'NG ') + n)
const okAll = checks.every(c => c[1])
console.log('\n' + (okAll ? 'SIM OK' : 'SIM NG'))
process.exit(okAll ? 0 : 1)
