// ハニートラップを見抜け！ 画面と進行。決まりは judge.js（HT）、中身は data.js（HT_DATA）
window.__jsUp = true
;(function () {
  const D = window.HT_DATA, HT = window.HT
  const $ = s => document.querySelector(s)
  const V = '?v=3'
  const IDS = Object.keys(D.WOMEN)
  // 絵は顔ごと。裏の版は顔の絵を使い、正体の発表だけ別の絵（rimg）
  const face = id => D.WOMEN[id].face || id
  const rimg = id => D.WOMEN[id].rimg || face(id) + '_r'
  const wait = ms => new Promise(r => setTimeout(r, ms * (window.__htFast ? 0.03 : 1)))
  const src = n => 'img/' + n + '.webp' + V
  const man = n => n >= 10000 ? (Math.round(n / 1000) / 10) + '億円' : n > 0 ? n + '万円' : '0円'

  // ---- 画像 ----
  const IMG = {}
  const loadImg = n => new Promise(res => { if (IMG[n]) return res(); const im = new Image(); im.onload = () => { IMG[n] = im; res() }; im.onerror = () => { console.error('img ' + n); res() }; im.src = src(n) })
  const FIRST = ['reina']
  const LATER = [...new Set(IDS.flatMap(id => [face(id), rimg(id)]))].concat(['collapse']).filter(n => !FIRST.includes(n))

  function muteIco() { $('#bMute').style.opacity = Snd.muted ? 0.45 : 1; $('#bMute').setAttribute('aria-pressed', Snd.muted ? 'true' : 'false') }
  $('#bMute').onclick = () => { Snd.setMute(!Snd.muted); muteIco(); if (!Snd.muted && !$('#vPlay').hidden) ambOn() }

  // ---- 下の操作欄の高さから女性の立ち位置を決める ----
  let hbLast = 0
  function measure() { requestAnimationFrame(() => { const h = $('#vPlay').hidden ? 160 : $('#panel').offsetHeight; if (h !== hbLast) { hbLast = h; document.documentElement.style.setProperty('--hb', h + 'px') } }) }
  if (window.ResizeObserver) new ResizeObserver(measure).observe($('#panel'))
  window.addEventListener('resize', measure); window.visualViewport && visualViewport.addEventListener('resize', measure)

  function show(id) { for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== id; measure() }

  // ---- 状態 ----
  let P = null, wi = 0, busy = false, firstPlay = true, played = 0, result = null, choiceId = null
  const W = () => D.WOMEN[P.women[wi].id]
  const S = () => P.women[wi]
  // 読み切れる長さだけ待つ（1字80ms）
  const rt = t => Math.min(4200, Math.max(1300, 900 + t.length * 80))
  const lock = on => { busy = on; $('#panel').classList.toggle('wait', on) }

  function plate() {
    const w = W()
    $('#pNth').textContent = (wi + 1) + '人目 / ' + P.women.length
    $('#pName').textContent = w.name
    $('#pTag').textContent = w.age + '歳・' + w.prof.job
    $('#dots').innerHTML = ''
    for (let i = 0; i < HT.TALK; i++) { const d = document.createElement('i'); if (i >= S().left) d.className = 'off'; $('#dots').appendChild(d) }
  }
  function memoCount() {
    const n = P.women.reduce((a, s) => a + s.got.length, 0), b = $('#memoN')
    b.hidden = n === 0; if (b.textContent !== String(n)) { b.textContent = n; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop') }
  }
  function you(t) { const b = $('#youB'); if (!t) { b.hidden = true; return } b.textContent = t; b.hidden = false; placeYou() }
  function placeYou() { const h = $('#herB'); $('#youB').style.bottom = (hbLast + 10 + (h.hidden ? 0 : h.offsetHeight + 8)) + 'px' }
  function herSay(t, cls, who) {
    const b = $('#herB')
    if (!t) { b.hidden = true; placeYou(); return }
    b.className = cls || ''; if (who) b.dataset.who = who; b.textContent = t; b.hidden = false; placeYou()
    if (!cls) { const im = $('#her'); im.classList.remove('say'); void im.offsetWidth; im.classList.add('say') }
  }
  async function speak(text, cls, who) {
    const parts = text.split('｜')
    for (let i = 0; i < parts.length; i++) {
      herSay(parts[i], cls, who); Sfx(cls === 'obs' ? 'obs' : 'say')
      await wait(rt(parts[i]))
    }
  }

  // ---- 1人と話す ----
  async function enter(i) {
    wi = i; lock(true)
    const im = $('#her'); im.classList.add('out'); you(null); herSay(null)
    $('#acts').innerHTML = ''; $('#ask').hidden = true
    await wait(280)
    im.src = src(face(P.women[wi].id)); plate(); im.classList.remove('out'); Sfx('next')
    await wait(350)
    await speak(W().hi)
    // 相手からの質問（返し方は3つ）
    herSay(W().ask.t); Sfx('ask')
    $('#ask').textContent = '相手からの質問。どう返す？'
    $('#ask').hidden = false
    W().ask.o.forEach((o, k) => {
      const b = document.createElement('button'); b.className = 'q bait'; b.textContent = o
      b.onclick = () => onBait(k); $('#acts').appendChild(b)
    })
    lock(false); measure()
  }
  async function onBait(k) {
    if (busy) return
    lock(true); Sfx('tap')
    you(W().ask.o[k]); herSay(null)
    await wait(700)
    const r = HT.bait(D, P, wi, k); memoCount()
    await speak(r[0])
    you(null)
    deal()
  }
  const ICON = {
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    bag: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    act: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>',
    hand: '<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v6.5c0 4-2.5 7-6.5 7-3 0-4.5-1.5-6-4.5l-1.6-3a1.4 1.4 0 0 1 2.4-1.4L8 13"/>',
    watch: '<circle cx="12" cy="12" r="5.5"/><path d="M12 9.5V12l1.6 1.4M9 6.8 9.8 2.5h4.4L15 6.8M9 17.2l.8 4.3h4.4l.8-4.3"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M6.5 10h6M6.5 13.5h9"/>',
    bottle: '<path d="M10 2.5h4v3l1.5 2.5v13h-7V8L10 5.5z"/><path d="M8.5 12h7M8.5 16h7"/>',
  }
  function deal() {
    const box = $('#acts'); box.innerHTML = ''
    const s = S()
    if (s.left <= 0) {
      $('#ask').hidden = true
      const b = document.createElement('button'); b.id = 'bNext'
      b.textContent = wi + 1 < P.women.length ? '次の人へ' : 'パーティー終了'
      b.onclick = () => { if (busy) return; Sfx('tap'); next() }
      box.appendChild(b); lock(false); measure(); return
    }
    $('#ask').hidden = !firstPlay || wi > 0 || s.left < HT.TALK
    $('#ask').textContent = 'トークは1人3回。質問するか、観察する'
    const acts = HT.actions(D, P, wi)
    const qs = acts.filter(a => a.kind !== 'o').sort((a, b) => (b.kind === 'deep') - (a.kind === 'deep'))
    for (const a of qs) {
      const b = document.createElement('button'); b.className = 'q' + (a.kind === 'deep' ? ' deep' : ''); b.textContent = a.label
      b.onclick = () => doAct(a); box.appendChild(b)
    }
    const row = document.createElement('div'); row.className = 'obsRow'
    for (const a of acts.filter(a => a.kind === 'o')) {
      const b = document.createElement('button'); b.className = 'o'; b.dataset.id = a.id
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[a.id] || ICON.act) + '</svg>'
      const sp = document.createElement('span'); sp.textContent = a.label; b.appendChild(sp)
      b.onclick = () => doAct(a); row.appendChild(b)
    }
    if (row.children.length) box.appendChild(row)
    lock(false); measure()
  }
  async function doAct(a) {
    if (busy || S().left <= 0) return
    lock(true); Sfx(a.kind === 'o' ? 'tap' : 'ask')
    herSay(null)
    const c = HT.act(D, P, wi, a); plate()
    if (a.kind === 'o') { you(null); await wait(250); await speak(c.t, 'obs') }
    else { you(a.label); await wait(800); await speak(c.t) }
    memoCount(); Sfx('memo'); you(null)
    if (S().left <= 0) await wait(300)
    deal()
  }
  async function next() {
    lock(true); herSay(null); you(null)
    // 3人目のあとに休憩（どちらの話を聞くか選ぶ）
    if (wi === 2 && !P.breakDone) { await brk(); }
    if (wi + 1 < P.women.length) return enter(wi + 1)
    choose()
  }
  function brk() {
    return new Promise(res => {
      const r = HT.rng(P.seed * 31 + 7)
      // 噂は、もう会った3人のうち2人（まだ会っていない人の正体を先に漏らさない）
      const cand = HT.shuffle(P.women.slice(0, wi + 1).map((s, i) => i), r).slice(0, 2)
      const box = $('#brkB'); box.innerHTML = ''
      for (const i of cand) {
        const w = D.WOMEN[P.women[i].id]
        const b = document.createElement('button'); b.className = 'q'; b.textContent = w.name + 'さんの噂話'
        b.onclick = async () => {
          $('#brk').hidden = true; Sfx('tap')
          const ru = HT.overhear(D, P, i); memoCount()
          $('#her').classList.add('out')
          await speak(ru.t, 'rumor', ru.who)
          herSay(null); res()
        }
        box.appendChild(b)
      }
      $('#brk').hidden = false
    })
  }

  // ---- プロフィールと調査メモ ----
  function li(t) { const e = document.createElement('li'); e.textContent = t; return e }
  $('#bProf').onclick = () => {
    if (!P) return
    const w = W(); Sfx('memo')
    $('#profH').textContent = w.name + '（' + w.age + '）'
    const b = $('#profB'); b.innerHTML = ''
    const dl = document.createElement('dl')
    for (const [k, v] of [['職業', w.prof.job], ['年収', w.prof.inc], ['趣味', w.prof.hobby], ['休日', w.prof.off], ['結婚', w.prof.wish]]) {
      const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd)
    }
    const pr = document.createElement('p'); pr.className = 'pr'; pr.textContent = w.prof.pr
    b.append(dl, pr); $('#profO').hidden = false
  }
  function memoInto(box, upto) {
    box.innerHTML = ''
    P.women.slice(0, upto).forEach(s => {
      const w = D.WOMEN[s.id], d = document.createElement('div'); d.className = 'memoW'
      const h = document.createElement('h3'); h.textContent = w.name + '（' + w.age + '・' + w.prof.job + '）'
      const ul = document.createElement('ul')
      if (!s.got.length) { const n = document.createElement('p'); n.className = 'none'; n.textContent = 'まだ何もない'; ul.appendChild(n) }
      for (const g of s.got) ul.appendChild(li(g.m))
      d.append(h, ul); box.appendChild(d)
    })
  }
  $('#bMemo').onclick = () => { if (!P) return; Sfx('memo'); memoInto($('#memoB'), wi + 1); $('#memoO').hidden = false }
  for (const b of document.querySelectorAll('.ovl .close')) b.onclick = () => { Sfx('tap'); b.closest('.ovl').hidden = true }

  // ---- 最終選択 ----
  let sel = 0
  function choose() {
    show('vChoose'); $('#her').classList.add('out'); lock(false)
    const box = $('#thumbs'); box.innerHTML = ''
    P.women.forEach((s, i) => {
      const w = D.WOMEN[s.id], b = document.createElement('button'); b.className = 'th'
      const f = document.createElement('div'); f.className = 'face'; f.style.backgroundImage = 'url(' + src(face(s.id)) + ')'
      const n = document.createElement('span'); n.textContent = w.fn
      b.append(f, n); b.onclick = () => { Sfx('tap'); selPick(i) }; box.appendChild(b)
    })
    selPick(0)
  }
  function selPick(i) {
    sel = i
    document.querySelectorAll('.th').forEach((b, k) => b.classList.toggle('sel', k === i))
    const s = P.women[i], w = D.WOMEN[s.id]
    $('#pickName').innerHTML = ''; $('#pickName').append(w.name)
    const sm = document.createElement('small'); sm.textContent = w.age + '歳・' + w.prof.job; $('#pickName').appendChild(sm)
    const ul = $('#pickMemo'); ul.innerHTML = ''
    for (const g of s.got) ul.appendChild(li(g.m))
    $('#bChoose').textContent = w.fn + 'さんを選ぶ'
  }
  $('#bChoose').onclick = () => { if (busy) return; Sfx('tap'); reveal(P.women[sel].id) }
  $('#bNobody').onclick = () => { if (busy) return; Sfx('tap'); reveal(null) }

  // ---- 発表から人生まで ----
  let skip = null
  const step = ms => new Promise(r => { const t = setTimeout(r, ms * (window.__htFast ? 0.03 : 1)); skip = () => { clearTimeout(t); r() } })
  $('#vReveal').onclick = () => skip && skip()
  $('#chat').onclick = () => skip && skip()
  async function reveal(id) {
    busy = true; choiceId = id
    result = HT.verdict(D, P, id)
    played++
    window.TM && TM.end(result.win ? 1 : 0, result.win)
    try { const got = JSON.parse(localStorage.getItem('ht_ends') || '[]'); if (!got.includes(result.end.id)) { got.push(result.end.id); localStorage.setItem('ht_ends', JSON.stringify(got)) } } catch (e) {}
    if (!id) { return life() }
    const w = D.WOMEN[id]
    show('vReveal'); $('#stamp').className = ''; $('#stamp').innerHTML = ''
    $('#revImg').src = src(face(id)); $('#revName').textContent = w.name + 'の本当の目的は…'
    Snd.duck(0.3, 2.5)
    await step(1600)
    $('#revImg').src = src(rimg(id)); $('#revImg').classList.remove('flash'); void $('#revImg').offsetWidth; $('#revImg').classList.add('flash')
    const st = $('#stamp'), honest = w.truth === 'honest'
    st.style.color = honest ? '#2f7a48' : '#c0201a'
    st.innerHTML = ''; st.append(honest ? '本気' : 'ハニトラ'); const sm = document.createElement('small'); sm.textContent = D.KIND[w.truth]; st.appendChild(sm)
    st.classList.add('go'); Sfx('stamp')
    $('#revName').textContent = honest ? 'あなたとの結婚を、本気で考えていた' : D.KIND[w.truth] + 'だった'
    await step(2200)
    life()
  }
  function setStat(id, v, prev, unit) {
    const el = $(id); el.textContent = unit ? man(v) : v
    el.classList.remove('down', 'up'); void el.offsetWidth
    if (v !== prev) el.classList.add((id === '#sDebt' ? v < prev : v > prev) ? 'up' : 'down')
  }
  async function life() {
    show('vLife'); ambOff()
    const v = result, L = { save: D.HERO.save, debt: 0, trust: 100, mind: 100 }
    const chat = $('#chat'); for (const e of chat.querySelectorAll('.ln,.ntf')) e.remove()
    $('#flood').innerHTML = ''; $('#hero').className = ''; $('#over').className = ''; $('#over').innerHTML = ''
    $('#vLife').classList.toggle('happy', v.kind !== 'bad')
    $('#bLife').hidden = true
    const upd = (st) => { const o = Object.assign({}, L); HT.applyStep(L, st); setStat('#sSave', L.save, o.save, 1); setStat('#sDebt', L.debt, o.debt, 1); setStat('#sTrust', L.trust, o.trust); setStat('#sMind', L.mind, o.mind) }
    upd({})
    const add = (cls, t, face) => {
      const d = document.createElement('div'); d.className = 'ln ' + cls
      if (face) { const i = document.createElement('i'); i.style.backgroundImage = 'url(' + src(face) + ')'; d.appendChild(i) }
      const s = document.createElement('span'); s.textContent = t; d.appendChild(s)
      chat.insertBefore(d, $('#flood'))
      while (chat.querySelectorAll('.ln').length > 5) chat.querySelector('.ln').remove()
    }
    await step(500)
    if (v.kind === 'bad') {
      const id = choiceId
      for (const s of v.end.steps) {
        if (s.her) add('her', s.her, face(id)); else add('sys', s.sys)
        Sfx(s.fx === 'end' ? 'end' : s.fx)
        upd(s)
        if (s.fx === 'bill') bills()
        if (s.fx === 'buzz') notifs()
        if (s.fx === 'vanish') for (const e of chat.querySelectorAll('.ln.her')) e.classList.add('gone')
        if (s.fx === 'end') {
          const lns = chat.querySelectorAll('.ln'); lns.forEach((e, k) => { if (k < lns.length - 1) e.remove() })
          $('#hero').src = src('collapse'); $('#hero').classList.add('on')
          $('#vLife').classList.remove('shake'); void $('#vLife').offsetWidth; $('#vLife').classList.add('shake')
          bills()
          const o = $('#over'); o.innerHTML = ''; o.append('人生終了'); const sm = document.createElement('small'); sm.textContent = v.end.name; o.appendChild(sm); o.classList.add('go')
        }
        await step(s.fx === 'end' ? 1800 : 1900)
      }
    } else {
      for (const t of v.end.lines) { add('happy', t); Sfx('say'); await step(1500) }
      const o = $('#over'); o.innerHTML = ''
      o.style.color = '#fff'; o.style.webkitTextStroke = v.kind === 'single' ? '3px #3a4a5a' : '3px #8a5a10'
      o.append(v.kind === 'single' ? '独身貴族' : v.kind === 'special' ? '逆玉' : '結婚')
      const sm = document.createElement('small'); sm.textContent = v.end.name; o.appendChild(sm)
      o.style.top = '8%'; o.classList.add('go')
      if (choiceId) { $('#hero').src = src(rimg(choiceId)); $('#hero').classList.add('on') }
      upd({ save: v.end.save, debt: v.end.debt, trust: v.end.trust, mind: v.end.mind })
      Sfx(v.kind === 'single' ? 'win' : 'happy')
      await step(1400)
    }
    $('#bLife').hidden = false; busy = false
  }
  function bills() {
    const f = $('#flood')
    for (let i = 0; i < 14; i++) {
      const b = document.createElement('div'); b.className = 'bill'; b.textContent = i % 3 ? '請求書' : '督促状'
      b.style.left = (Math.random() * 90) + '%'; b.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg')
      b.style.animationDuration = (1.4 + Math.random() * 1.4) + 's'; b.style.animationDelay = (Math.random() * 0.8) + 's'
      f.appendChild(b); setTimeout(() => b.remove(), 4000)
    }
  }
  function notifs() {
    const f = $('#flood'), T = ['お支払いが確認できません', '本日が返済期日です', 'ご利用額が上限に達しました', 'お電話がつながりません', '至急ご連絡ください']
    T.forEach((t, i) => setTimeout(() => {
      const n = document.createElement('div'); n.className = 'ntf'; n.style.top = (8 + i * 54) + 'px'
      const b = document.createElement('b'); b.textContent = '通知・いま'; n.append(b, t); f.appendChild(n); setTimeout(() => n.remove(), 2600)
    }, i * 160 * (window.__htFast ? 0.03 : 1)))
  }
  $('#bLife').onclick = () => { Sfx('tap'); showEnd() }

  // ---- 結果 ----
  function showEnd() {
    show('vEnd')
    const v = result
    $('#rTitle').textContent = v.title
    $('#rEnd').textContent = v.end.name
    $('#rFace').style.backgroundImage = choiceId ? 'url(' + src(D.WOMEN[choiceId].truth === 'honest' ? face(choiceId) : rimg(choiceId)) + ')' : 'none'
    $('#rFace').hidden = !choiceId
    const L = v.life, sb = $('#rStats'); sb.innerHTML = ''
    for (const [k, val, debt] of [['貯金', man(L.save)], ['借金', man(L.debt), 1], ['信用', L.trust], ['余裕', L.mind]]) {
      const d = document.createElement('div'); d.className = 'st' + (debt && L.debt > 0 ? ' debt' : '')
      const s = document.createElement('small'); s.textContent = k; const b = document.createElement('b'); b.textContent = val; d.append(s, b); sb.appendChild(d)
    }
    const box = $('#checkBody'); box.innerHTML = ''
    if (choiceId) {
      const w = D.WOMEN[choiceId], s = P.women.find(x => x.id === choiceId)
      $('#checkH').textContent = '答え合わせ: ' + w.name + 'の伏線'
      for (const f of HT.foreshadow(D, s)) {
        const d = document.createElement('div'); d.className = 'fs ' + (f.got ? 'got' : 'miss')
        const i = document.createElement('i'); i.textContent = f.got ? '済' : '－'
        const t = document.createElement('div'); const b = document.createElement('b'); b.textContent = f.got ? (f.pair ? '組み合わせ: ' : '') + f.m : '（見逃し）' + f.src; const sp = document.createElement('span'); sp.textContent = f.k
        t.append(b, sp); d.append(i, t); box.appendChild(d)
      }
    } else $('#checkH').textContent = '答え合わせ'
    const o = document.createElement('div'); o.className = 'oth'
    const h = document.createElement('h4'); h.textContent = choiceId ? 'ほかの人の正体' : '全員の正体'; o.appendChild(h)
    for (const s of P.women) {
      if (s.id === choiceId) continue
      // 正体が分かるのは、伏線を1つ以上つかんだ人だけ（顔で正体を覚えさせない）
      const w = D.WOMEN[s.id], p = document.createElement('div'), n = HT.foreshadow(D, s), k = n.filter(f => f.got).length
      const tr = document.createElement('span')
      if (k) { tr.className = w.truth === 'honest' ? 'hn' : 'tr'; tr.textContent = D.KIND[w.truth] } else { tr.className = 'unk'; tr.textContent = '？' }
      p.append(w.name + '：', tr, k ? '（伏線 ' + k + '/' + n.length + '）' : '（伏線を取れず、正体は分からないまま）'); o.appendChild(p)
    }
    box.appendChild(o)
    let got = []; try { got = JSON.parse(localStorage.getItem('ht_ends') || '[]') } catch (e) {}
    $('#coll').textContent = 'エンディング ' + D.ENDS.filter(e => got.includes(e)).length + ' / ' + D.ENDS.length
    busy = false
  }
  function shareText() {
    const v = result, tag = '\n#婚活ハニトラ遊戯'
    if (v.kind === 'bad') return '婚活パーティーで' + v.end.kind + 'に引っかかった。貯金500万円が' + man(v.life.save) + '、借金' + man(v.life.debt) + '。称号「' + v.title + '」' + tag
    if (v.kind === 'single') return '婚活パーティーで全員を疑って、独身貴族になった。称号「' + v.title + '」' + tag
    return '婚活パーティーでハニートラップを見抜いて結婚した。称号「' + v.title + '」' + tag
  }
  $('#bPost').onclick = () => {
    window.TM && TM.share('x')
    const url = 'https://tom3games.com/play/honeytrap-konkatsu/'
    window.open('https://x.com/intent/post?text=' + encodeURIComponent(shareText()) + '&url=' + encodeURIComponent(url), '_blank', 'noopener')
  }

  // ---- はじめる ----
  function start() {
    if (busy) return
    Snd.init(); ambOn(); Sfx('tap')
    const seed = window.__htSeed || ((Date.now() ^ (Math.random() * 1e9)) >>> 0)
    P = HT.makeParty(D, seed); result = null; choiceId = null
    window.TM && TM.start()
    memoCount()
    if (firstPlay && played === 0) { show('vHero'); return }
    go()
  }
  function go() { show('vPlay'); enter(0) }
  $('#bEnter').onclick = () => { Sfx('tap'); go() }
  $('#bStart').onclick = start
  $('#bAgain').onclick = () => { firstPlay = false; ambOn(); start() }
  $('#bHow').onclick = () => { Sfx('tap'); $('#how').hidden = false }

  // スタート画面の人物は、題名の下からボタンの上までの空きに収める（広告が入ってボタンが上がっても顔にかからない）
  function textBottom(b) { const e = $('.sign h1'); const rg = document.createRange(); rg.selectNodeContents(e); for (const q of rg.getClientRects()) b = Math.max(b, q.bottom); return b }
  function placeTitle() {
    requestAnimationFrame(() => {
      if ($('#vTitle').hidden) return
      const tb = $('.tBottom').getBoundingClientRect(), sg = $('.sign').getBoundingClientRect(), im = $('#titleHer')
      const top = textBottom(sg.bottom) + 2, h = Math.max(100, Math.min(620, tb.top - top)), b = Math.round(innerHeight - tb.top + 2)
      if (im.dataset.k !== h + ',' + b) { im.dataset.k = h + ',' + b; im.style.height = h + 'px'; im.style.bottom = b + 'px' }
    })
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(placeTitle); ro.observe($('#vTitle')); ro.observe($('.tBottom')); ro.observe($('.sign')) }
  window.addEventListener('resize', placeTitle)
  new MutationObserver(placeTitle).observe($('#vTitle'), { childList: true, subtree: true })
  setInterval(placeTitle, 500)

  // ---- 検査用の窓口 ----
  window.ht = {
    get P() { return P }, get busy() { return busy }, get result() { return result }, get wi() { return wi }, HT, D,
    fast(on) { window.__htFast = !!on },
    seed(s) { window.__htSeed = s },
  }

  // ---- 読み込み ----
  muteIco()
  let done = 0; const all = FIRST.length + 1
  const bar = () => { $('#loadBar i').style.width = Math.round(done / all * 100) + '%' }
  const bgP = new Promise(r => { const im = new Image(); im.onload = im.onerror = () => { done++; bar(); r() }; im.src = 'img/bg.webp' + V })
  const hide = () => { const l = $('#loading'); if (!l || l.dataset.off) return; l.dataset.off = 1; l.style.opacity = 0; setTimeout(() => { l.style.display = 'none' }, 360) }
  setTimeout(hide, 12000)
  Promise.all([bgP, ...FIRST.map(n => loadImg(n).then(() => { done++; bar() }))]).then(() => {
    $('#titleHer').src = src('reina')
    hide(); window.__htReady = true
    Promise.all(LATER.map(loadImg)).then(() => { window.__htAll = true })
  })
})()
