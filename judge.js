// 進行の決まり（画面に依存しない。game.js と sim.mjs の両方が使う）
;(function (root) {
  const TALK = 3      // 1人あたりのトーク回数（質問か観察）
  const NQ = 4        // 1人あたり出てくる質問の数
  const PARTY = 5     // 1回のパーティーの人数（本命1〜2・ハニートラップ3〜4）
  function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
  function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  // パーティーを組む: 本命1〜2人とハニートラップ3〜4人。質問は1人6つのうち4つを出す（伏線つきの物が2つ以上になるように）
  function makeParty(D, seed) {
    const r = rng(seed)
    const ids = Object.keys(D.WOMEN)
    // 本命は1人か2人（毎回変わる）。全員がハニートラップにはならない
    const nh = r() < 0.5 ? 1 : 2
    const honest = shuffle(ids.filter(i => D.WOMEN[i].truth === 'honest'), r).slice(0, nh)
    const trap = shuffle(ids.filter(i => D.WOMEN[i].truth !== 'honest'), r).slice(0, PARTY - nh)
    const order = shuffle(honest.concat(trap), r)
    const women = order.map(id => {
      const w = D.WOMEN[id]
      const qs = Object.keys(w.q)
      let pick
      for (let t = 0; t < 50; t++) { pick = shuffle(qs, r).slice(0, NQ); if (pick.filter(q => w.q[q].k).length >= 2) break }
      return { id, qs: pick, used: [], got: [], bait: null, left: TALK }
    })
    return { seed, women, cur: 0, breakDone: false, choice: null }
  }

  // 1人ぶんの「取れる手」の一覧
  function actions(D, P, wi) {
    const s = P.women[wi], w = D.WOMEN[s.id], out = []
    for (const q of s.qs) out.push({ kind: 'q', id: q, label: D.Q[q] })
    if (w.deep && s.used.includes('q:' + w.deep.after)) out.push({ kind: 'deep', id: 'deep', label: w.deep.q })
    for (const o of w.obs) out.push({ kind: 'o', id: o.id, label: o.l })
    return out.filter(a => !s.used.includes(a.kind + ':' + a.id))
  }
  function clueOf(D, id, a) {
    const w = D.WOMEN[id]
    if (a.kind === 'q') return w.q[a.id]
    if (a.kind === 'deep') return w.deep
    return w.obs.find(o => o.id === a.id)
  }
  // 手を打つ: 調査メモに残す
  function act(D, P, wi, a) {
    const s = P.women[wi]
    if (s.left <= 0) return null
    const c = clueOf(D, s.id, a)
    s.used.push(a.kind + ':' + a.id); s.left--
    s.got.push({ key: a.kind + ':' + a.id, m: c.m, w: c.w, k: c.k || null })
    return c
  }
  function bait(D, P, wi, i) {
    const s = P.women[wi], w = D.WOMEN[s.id]
    s.bait = i
    const r = w.ask.r[i]
    s.got.push({ key: 'bait', m: '「' + D.BAIT[i] + '」への返し: ' + r[0], w: r[1], k: null })
    return r
  }
  function overhear(D, P, wi) {
    const s = P.women[wi], w = D.WOMEN[s.id]
    s.got.push({ key: 'rumor', m: w.rumor.who + ': ' + w.rumor.t, w: w.rumor.w, k: null })
    P.breakDone = true
    return w.rumor
  }

  // 伏線の一覧（その人の全部）と、取った物
  function foreshadow(D, id, got) {
    const w = D.WOMEN[id], all = []
    for (const q in w.q) if (w.q[q].k) all.push({ key: 'q:' + q, m: w.q[q].m, k: w.q[q].k, src: D.Q[q] })
    for (const o of w.obs) if (o.k) all.push({ key: 'o:' + o.id, m: o.m, k: o.k, src: o.l })
    if (w.deep && w.deep.k) all.push({ key: 'deep:deep', m: w.deep.m, k: w.deep.k, src: w.deep.q })
    const have = new Set(got.map(g => g.key))
    return all.map(f => Object.assign({ got: have.has(f.key) }, f))
  }

  // 人生のステータスを進める（貯金が足りない分は借金になる）
  function applyStep(L, st) {
    L.save += st.save || 0; L.debt += st.debt || 0
    if (L.save < 0) { L.debt += -L.save; L.save = 0 }
    L.trust = Math.max(0, Math.min(100, L.trust + (st.trust || 0)))
    L.mind = Math.max(0, Math.min(100, L.mind + (st.mind || 0)))
    return L
  }

  // 結末と称号
  function verdict(D, P, choiceId) {
    const L = { save: D.HERO.save, debt: 0, trust: 100, mind: 100 }
    const keysTaken = id => { const s = P.women.find(x => x.id === id); return s ? foreshadow(D, id, s.got).filter(f => f.got).length : 0 }
    const trapIds = P.women.filter(s => D.WOMEN[s.id].truth !== 'honest').map(s => s.id)
    const trapKeys = trapIds.reduce((n, id) => n + keysTaken(id), 0)
    if (!choiceId) {
      const e = D.SINGLE
      applyStep(L, e)
      return { end: e, kind: 'single', life: L, title: trapKeys >= 4 ? '疑心暗鬼の独身貴族' : '婚活おつかれさまでした', win: false }
    }
    const w = D.WOMEN[choiceId], k = keysTaken(choiceId)
    if (w.truth === 'honest') {
      applyStep(L, w.end)
      let title = k >= 3 ? '婚活マスター' : k >= 1 ? '見る目のある男' : '勘だけで勝った男'
      if (w.look >= 1 && k >= 1) title = '見た目に惑わされない男'
      if (k >= 3 && trapKeys >= 4) title = 'ハニートラップ完全攻略'
      return { end: w.end, kind: w.rich ? 'special' : 'happy', life: L, title, win: true }
    }
    const b = w.bad
    for (const st of b.steps) applyStep(L, st)
    let title = b.title
    if (k >= 2) title = 'ヒントを集めて無視した男'
    else if (w.look <= -1) title = '一番怪しくない人に人生を賭けた男'
    return { end: b, kind: 'bad', life: L, title, win: false }
  }

  const API = { TALK, NQ, PARTY, rng, shuffle, makeParty, actions, clueOf, act, bait, overhear, foreshadow, applyStep, verdict }
  if (typeof module !== 'undefined') module.exports = API; else root.HT = API
})(typeof window !== 'undefined' ? window : globalThis)
