// 進行の決まり（画面に依存しない。game.js と sim.mjs の両方が使う）
;(function (root) {
  const TALK = 3      // 1人あたりのトーク回数（質問か観察）
  const NQ = 4        // 1人あたり出てくる質問の数
  const PARTY = 5     // 1回のパーティーの人数（本命1〜2・ハニートラップ3〜4）
  function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
  function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

  const faceOf = (D, id) => D.WOMEN[id].face || id
  // パーティーを組む: 本命1〜2人とハニートラップ3〜4人。同じ顔は1人だけ
  // 顔ごとに表と裏の版があれば、どちらで出るかを毎回決める（顔で正体を覚えても当たらない）
  // 質問は1人6つのうち4つを出す（伏線つきの物が1つ以上になるように）
  function makeParty(D, seed) {
    const r = rng(seed)
    const byFace = {}
    for (const id of Object.keys(D.WOMEN)) (byFace[faceOf(D, id)] = byFace[faceOf(D, id)] || []).push(id)
    // 本命は1人か2人（毎回変わる）。全員がハニートラップにはならない
    const nh = r() < 0.5 ? 1 : 2
    let honest = [], trap = []
    for (let t = 0; t < 200; t++) {
      const ver = Object.values(byFace).map(v => v[Math.floor(r() * v.length)])
      const hs = shuffle(ver.filter(i => D.WOMEN[i].truth === 'honest'), r), ts = shuffle(ver.filter(i => D.WOMEN[i].truth !== 'honest'), r)
      if (hs.length >= nh && ts.length >= PARTY - nh) { honest = hs.slice(0, nh); trap = ts.slice(0, PARTY - nh); break }
    }
    const order = shuffle(honest.concat(trap), r)
    const women = order.map(id => {
      const w = D.WOMEN[id]
      const qs = Object.keys(w.q)
      let pick
      for (let t = 0; t < 50; t++) { pick = shuffle(qs, r).slice(0, NQ); if (pick.filter(q => w.q[q].k).length >= 1) break }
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
    const who = w.rumor.who || D.RUMOR_WHO || '参加者のひそひそ'
    s.got.push({ key: 'rumor', m: '噂: ' + w.rumor.t.replace(/｜/g, ''), w: w.rumor.w, k: null })
    P.breakDone = true
    return Object.assign({ who }, w.rumor)
  }

  // 2つそろうと意味が決まる組
  const pairsOf = (D, id) => D.WOMEN[id].pairs || []
  function pairScore(D, id, got) {
    const keys = new Set(got.map(g => g.key))
    return pairsOf(D, id).reduce((n, p) => n + (keys.has(p[0]) && keys.has(p[1]) ? p[2] : 0), 0)
  }
  // 手の名前・メモ（答え合わせの表示用）
  function clueByKey(D, id, key) {
    const w = D.WOMEN[id], [k, x] = key.split(':')
    if (k === 'q') return { c: w.q[x], src: D.Q[x] }
    if (k === 'deep') return { c: w.deep, src: w.deep && w.deep.q }
    const o = w.obs.find(o => o.id === x); return { c: o, src: o && o.l }
  }
  // 伏線の一覧（その回に出ていた物だけ）と、取った物。出ていない質問は「見逃し」に並べない
  function foreshadow(D, s) {
    const id = s.id, w = D.WOMEN[id], all = []
    const qs = s.qs || Object.keys(w.q)
    const avail = key => { const [k, x] = key.split(':'); return k === 'q' ? qs.includes(x) : k === 'deep' ? !!w.deep && qs.includes(w.deep.after) : true }
    for (const q of qs) if (w.q[q] && w.q[q].k) all.push({ key: 'q:' + q, m: w.q[q].m, k: w.q[q].k, src: D.Q[q] })
    for (const o of w.obs) if (o.k) all.push({ key: 'o:' + o.id, m: o.m, k: o.k, src: o.l })
    if (w.deep && w.deep.k && avail('deep:deep')) all.push({ key: 'deep:deep', m: w.deep.m, k: w.deep.k, src: w.deep.q })
    const have = new Set(s.got.map(g => g.key))
    const out = all.map(f => Object.assign({ got: have.has(f.key) }, f))
    for (const [a, b, , k] of pairsOf(D, id)) {
      if (!k || !avail(a) || !avail(b)) continue
      const A = clueByKey(D, id, a), B = clueByKey(D, id, b)
      out.push({ key: 'pair:' + a + '+' + b, pair: true, m: A.c.m + ' ＋ ' + B.c.m, k, src: '「' + A.src + '」と「' + B.src + '」の組み合わせ', got: have.has(a) && have.has(b) })
    }
    return out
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
    const keysTaken = id => { const s = P.women.find(x => x.id === id); return s ? foreshadow(D, s).filter(f => f.got).length : 0 }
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

  const API = { TALK, NQ, PARTY, rng, shuffle, makeParty, actions, clueOf, act, bait, overhear, foreshadow, pairsOf, pairScore, applyStep, verdict }
  if (typeof module !== 'undefined') module.exports = API; else root.HT = API
})(typeof window !== 'undefined' ? window : globalThis)
