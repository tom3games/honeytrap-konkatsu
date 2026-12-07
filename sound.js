// 音の割り当て（全部録音素材。出所は CREDITS.md）。game.js は Sfx(n) と ambOn / ambOff を呼ぶ
(() => {
  const KEY = 'ht_mute'
  try { Snd.muted = localStorage.getItem(KEY) === '1' } catch (e) {}
  const setM = Snd.setMute
  Snd.setMute = function (m) { setM.call(this, m); try { localStorage.setItem(KEY, m ? '1' : '0') } catch (e) {} }
  Snd.def({
    card: ['snd/card1.mp3', 'snd/card2.mp3'], clink: ['snd/clink1.mp3', 'snd/clink2.mp3', 'snd/clink3.mp3'], paper: 'snd/paper.mp3', tap: 'snd/tap.mp3',
    bell: 'snd/bell.mp3', stamp: 'snd/stamp1.mp3', thwack: 'snd/thwack.mp3', coins: 'snd/coins.mp3', applause: 'snd/applause.mp3',
    win: 'snd/win.mp3', win2: 'snd/win2.mp3', lose: 'snd/lose.mp3', buzz: ['snd/buzz1.mp3', 'snd/buzz2.mp3', 'snd/buzz3.mp3'], notif: 'snd/notif1.mp3', swish: 'snd/swish1.mp3',
  })
  const CUE = {
    ask: [['card', { vol: 0.45 }]], say: [['clink', { vol: 0.3 }]], obs: [['swish', { vol: 0.5 }]], memo: [['paper', { vol: 0.5 }]], tap: [['tap', { vol: 0.5, jitter: 0 }]],
    next: [['bell', { vol: 0.35 }]], stamp: [['stamp', { vol: 1 }], ['thwack', { vol: 0.5, delay: 0.05 }]],
    coin: [['coins', { vol: 0.8 }]], bill: [['paper', { vol: 0.8 }], ['paper', { vol: 0.7, delay: 0.15, rate: 1.2 }], ['thwack', { vol: 0.4, delay: 0.2 }]],
    buzz: [0, 0.18, 0.36, 0.6].map(d => ['buzz', { vol: 0.6, delay: d }]).concat([['notif', { vol: 0.5, delay: 0.1 }]]),
    vanish: [['swish', { vol: 0.7, rate: 0.7 }]], heart: [['clink', { vol: 0.5 }]],
    end: [['thwack', { vol: 1, rate: 0.6 }], ['lose', { vol: 0.9, delay: 0.25 }]],
    happy: [['win2', { vol: 0.8 }], ['applause', { vol: 0.45, delay: 0.4, room: 0.3 }]], win: [['win', { vol: 0.8 }]], lose: [['lose', { vol: 0.8 }]],
  }
  window.Sfx = function (n) { Snd.played[n] = (Snd.played[n] || 0) + 1; for (const [k, o] of CUE[n] || []) Snd.play(k, o) }
  // 会場のざわめきとボサノバ
  window.ambOn = function () { Snd.init(); if (Snd._amb) return; Snd._amb = 1; Snd.loop('amb', 'snd/crowd.mp3', 0.08, 1); Snd.loop('bgm', 'snd/bgm.mp3', 0.22, 1) }
  window.ambOff = function () { Snd._amb = 0; Snd.loop('amb', null); Snd.loop('bgm', null) }
})()
