/* ==========================================================================
   STUDYVERSE — DODGE RUNNER · Phase 4
   3-lane endless dodge runner on Canvas 2D, wired into the STUDYVERSE economy.

   The host page (app.js) owns the wallet. This file owns the game:
     DODGE.open({ best, plays, energy, cost, freeLeft, launchBonus, muted,
                  onDeduct(), onFinish(result), onSound(muted), onExit() })
   ========================================================================== */
(function (global) {
  'use strict';

  var COST = 5;

  /* world units — 1 unit = PX px at the player plane (PX = yPlayer - horizon) */
  var LANE = 0.255;        // distance between lane centres
  var ROAD_HALF = 0.40;    // half width of the tarmac
  var Z_PLAYER = 1.9;      // depth of the player
  var Z_FAR = 26;          // spawn depth
  var Z_GONE = 1.34;       // despawn depth
  var HIT_X = 0.132;       // |lane distance| that counts as a collision

  var OB_TYPES = [
    { id: 'nap', glyph: '😴', label: '졸음', c1: '#b39bff', c2: '#6b4bd6' },
    { id: 'phone', glyph: '📱', label: '폰 알림', c1: '#ff9ab5', c2: '#d63a67' },
    { id: 'game', glyph: '🎮', label: '딴짓', c1: '#ffd98a', c2: '#c98a17' },
    { id: 'food', glyph: '🍜', label: '야식', c1: '#8dffcd', c2: '#1f9b6c' }
  ];

  var fmt = function (n) { return Math.round(n).toLocaleString('ko-KR'); };
  var clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (arr) { return arr[(Math.random() * arr.length) | 0]; };

  /* ------------------------------------------------------------------ */
  /* audio                                                               */
  /* ------------------------------------------------------------------ */
  var Sound = {
    ctx: null,
    muted: false,
    ensure: function () {
      if (!this.ctx) {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
      return this.ctx;
    },
    tone: function (freq, dur, type, gain, delay, glideTo) {
      if (this.muted) return;
      var c = this.ensure(); if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    },
    noise: function (dur, gain, freq) {
      if (this.muted) return;
      var c = this.ensure(); if (!c) return;
      var len = Math.max(1, Math.floor(c.sampleRate * dur));
      var buf = c.createBuffer(1, len, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = c.createBufferSource(); src.buffer = buf;
      var g = c.createGain(); g.gain.value = gain || 0.05;
      var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1600;
      src.connect(f).connect(g).connect(c.destination);
      src.start();
    },
    coin: function (n) {
      var base = 880 * Math.pow(1.06, Math.min(8, n || 0));
      this.tone(base, 0.07, 'triangle', 0.045);
      this.tone(base * 1.5, 0.09, 'triangle', 0.03, 0.04);
    },
    dash: function () { this.noise(0.16, 0.05, 900); this.tone(220, 0.18, 'sawtooth', 0.045, 0, 640); },
    shield: function () { this.tone(520, 0.1, 'sine', 0.05); this.tone(780, 0.14, 'sine', 0.045, 0.08); this.tone(1040, 0.2, 'sine', 0.03, 0.17); },
    magnet: function () { this.tone(420, 0.09, 'triangle', 0.05); this.tone(700, 0.14, 'triangle', 0.04, 0.07); },
    hit: function () { this.noise(0.3, 0.09, 420); this.tone(160, 0.32, 'square', 0.05, 0, 60); },
    break: function () { this.noise(0.14, 0.06, 2600); this.tone(300, 0.1, 'square', 0.03, 0, 160); },
    fever: function () { [523, 659, 784, 1046].forEach(function (f, i) { Sound.tone(f, 0.26, 'triangle', 0.05, i * 0.07); }); },
    over: function () { [392, 330, 262, 196].forEach(function (f, i) { Sound.tone(f, 0.34, 'sine', 0.055, i * 0.13); }); },
    quizOk: function () { [659, 880, 1175].forEach(function (f, i) { Sound.tone(f, 0.16, 'triangle', 0.055, i * 0.055); }); Sound.tone(1568, 0.22, 'triangle', 0.03, 0.17); },
    quizNo: function () { this.tone(330, 0.14, 'square', 0.035); this.tone(247, 0.22, 'square', 0.03, 0.11); },
    gate: function () { this.tone(520, 0.1, 'sine', 0.04); this.tone(780, 0.16, 'sine', 0.035, 0.09); },
    start: function () { this.tone(392, 0.1, 'sine', 0.05); this.tone(587, 0.12, 'sine', 0.045, 0.1); this.tone(784, 0.18, 'sine', 0.04, 0.2); },
    ui: function () { this.tone(620, 0.05, 'triangle', 0.03); }
  };

  /* ------------------------------------------------------------------ */
  /* module state                                                        */
  /* ------------------------------------------------------------------ */
  var cfg = null;
  var root = null, stage = null, canvas = null, ctx = null;
  var W = 0, H = 0, dpr = 1, horizon = 0, yPlayer = 0, focal = 0, PX = 0;
  var raf = 0, lastTs = 0, open = false;
  var city = [], citySpan = 1, stars = [];
  var G = {};               // cached gradients (rebuilt on layout)
  var ui = {};
  var game = null;
  var shake = 0, flash = 0, flashColor = '255,98,114';
  var lastHud = {};

  /* ------------------------------------------------------------------ */
  /* geometry                                                            */
  /* ------------------------------------------------------------------ */
  function layout() {
    if (!stage) return;
    var rect = stage.getBoundingClientRect();
    W = Math.max(240, Math.round(rect.width));
    H = Math.max(320, Math.round(rect.height));
    dpr = Math.min(1.5, global.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horizon = H * 0.265;
    yPlayer = H * 0.845;
    PX = yPlayer - horizon;
    focal = PX * Z_PLAYER;
    buildSky();
    buildCity();
    buildGradients();
  }

  function buildGradients() {
    var c = ctx;
    if (!c) return;
    var sky = c.createLinearGradient(0, 0, 0, horizon + 20);
    sky.addColorStop(0, '#070b16');
    sky.addColorStop(0.55, '#0a1224');
    sky.addColorStop(1, '#101d38');
    G.sky = sky;

    var glow = c.createRadialGradient(W * 0.5, horizon + 6, 8, W * 0.5, horizon + 6, W * 0.95);
    glow.addColorStop(0, 'rgba(79,227,255,.26)');
    glow.addColorStop(0.42, 'rgba(96,110,230,.14)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    G.skyGlow = glow;

    var g = c.createLinearGradient(0, horizon, 0, H);
    g.addColorStop(0, '#0a1526');
    g.addColorStop(0.35, '#070d18');
    g.addColorStop(1, '#04070e');
    G.ground = g;

    var ro = c.createLinearGradient(0, horizon, 0, H + 2);
    ro.addColorStop(0, 'rgba(22,36,60,.75)');
    ro.addColorStop(0.22, '#111c30');
    ro.addColorStop(1, '#0c1424');
    G.road = ro;

    var sh = c.createLinearGradient(W / 2 - 60, horizon, W / 2 + 60, H);
    sh.addColorStop(0, 'rgba(79,227,255,0)');
    sh.addColorStop(0.5, 'rgba(79,227,255,.05)');
    sh.addColorStop(1, 'rgba(79,227,255,0)');
    G.sheen = sh;

    var vg = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.55)');
    G.vignette = vg;

    var fg = c.createRadialGradient(W / 2, H * 0.62, 20, W / 2, H * 0.62, W * 0.9);
    fg.addColorStop(0, 'rgba(245,193,90,0)');
    fg.addColorStop(1, 'rgba(245,193,90,.20)');
    G.fever = fg;

    var mg = c.createRadialGradient(0, 0, 1, 0, 0, 1);
    G.dummy = mg;

    var moon = c.createRadialGradient(W * 0.78, horizon * 0.36, Math.min(W, H) * 0.011, W * 0.78, horizon * 0.36, Math.min(W, H) * 0.187);
    moon.addColorStop(0, 'rgba(255,240,210,.30)');
    moon.addColorStop(1, 'rgba(255,240,210,0)');
    G.moon = moon;
  }

  function yAt(z) { return horizon + focal / z; }
  function kAt(z) { return focal / z; }
  function xAt(wx, z) { return W / 2 + wx * kAt(z); }

  function buildSky() {
    stars = [];
    var n = Math.round(W * H / 16000);
    for (var i = 0; i < n; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * horizon * 0.92,
        r: Math.random() * 1.4 + 0.35,
        a: 0.18 + Math.random() * 0.55,
        tw: Math.random() * 6.28
      });
    }
  }

  function buildCity() {
    city = [];
    var x = 0;
    while (x < W * 2.4) {
      var w = rnd(14, 46);
      var h = rnd(12, 74);
      city.push({ x: x, w: w, h: h, win: Math.random() > 0.55 });
      x += w + rnd(5, 16);
    }
    citySpan = x;
  }

  /* ------------------------------------------------------------------ */
  /* DOM                                                                 */
  /* ------------------------------------------------------------------ */
  function h(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function svgIcon(paths, sw) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 1.9) +
      '" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg>';
  }

  var ICON = {
    mute: '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M16 9.2 21 14.8M21 9.2l-5 5.6"/>',
    sound: '<path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.2 8.6a4.8 4.8 0 0 1 0 6.8"/><path d="M17.8 6a8.4 8.4 0 0 1 0 12"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14"/>',
    play: '<path d="M7.5 4.8 19 12 7.5 19.2V4.8Z" fill="currentColor" stroke="none"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };

  function build() {
    root = h('div', 'dodge');
    root.id = 'dodgeRoot';
    root.innerHTML =
      '<div class="dodge-stage">' +
        '<canvas class="dodge-canvas"></canvas>' +
        '<div class="dodge-scan"></div>' +
        '<div class="dodge-hud">' +
          '<div class="dh-row">' +
            '<div class="dh-score"><b id="dScore">0</b><span>BEST <i id="dBestHud">0</i></span></div>' +
            '<div class="dh-btns">' +
              '<button class="dicon" id="dMute" aria-label="효과음">' + svgIcon(ICON.sound) + '</button>' +
              '<button class="dicon" id="dPause" aria-label="일시정지">' + svgIcon(ICON.pause) + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="dh-combo" id="dCombo"><b>x2</b> COMBO</div>' +
          '<div class="dh-fever" id="dFever"><span>FEVER</span><i></i></div>' +
          '<div class="dh-boost" id="dBoost"><span>BOOST</span><i></i></div>' +
          '<div class="dh-foot">' +
            '<div class="dh-energy" id="dEnergy">⚡ 0</div>' +
            '<button class="ddash" id="dDash"><b>DASH</b><span>SPACE</span><i></i></button>' +
          '</div>' +
          '<div class="dh-hint" id="dHint">← → 이동 · 스와이프 · SPACE 대시</div>' +
        '</div>' +
        '<div class="dcount" id="dCount"></div>' +
        '<div class="dquiz" id="dQuiz">' +
          '<div class="dq-banner">' +
            '<div class="dq-meta"><span id="dqTag">전체</span><span id="dqHint">정답 레인으로 이동</span></div>' +
            '<div class="dq-q" id="dqQ"></div>' +
            '<div class="dq-bar"><i id="dqBar"></i></div>' +
          '</div>' +
          '<div class="dq-opts" id="dqOpts"></div>' +
          '<div class="dq-fb" id="dqFb"><b></b><span></span></div>' +
        '</div>' +
        '<div class="dcard" id="dReady"><div class="dcard-in" id="dReadyIn"></div></div>' +
        '<div class="dcard" id="dOver"><div class="dcard-in" id="dOverIn"></div></div>' +
        '<div class="dcard" id="dPaused"><div class="dcard-in">' +
          '<div class="dkicker">PAUSED</div>' +
          '<h2 class="dtitle sm">일시정지</h2>' +
          '<p class="ddesc">달리던 자리에서 멈췄습니다.<br>이어서 달리면 점수가 계속 쌓입니다.</p>' +
          '<div class="dacts"><button class="dbtn ghost" id="dQuit">그만 두기</button>' +
          '<button class="dbtn primary" id="dResume">계속 달리기</button></div>' +
        '</div></div>' +
      '</div>';
    document.body.appendChild(root);

    stage = root.querySelector('.dodge-stage');
    canvas = root.querySelector('.dodge-canvas');
    ui = {
      score: root.querySelector('#dScore'),
      bestHud: root.querySelector('#dBestHud'),
      mute: root.querySelector('#dMute'),
      pause: root.querySelector('#dPause'),
      combo: root.querySelector('#dCombo'),
      fever: root.querySelector('#dFever'),
      energy: root.querySelector('#dEnergy'),
      dash: root.querySelector('#dDash'),
      hint: root.querySelector('#dHint'),
      count: root.querySelector('#dCount'),
      ready: root.querySelector('#dReady'),
      readyIn: root.querySelector('#dReadyIn'),
      over: root.querySelector('#dOver'),
      overIn: root.querySelector('#dOverIn'),
      paused: root.querySelector('#dPaused'),
      boost: root.querySelector('#dBoost'),
      quiz: root.querySelector('#dQuiz'),
      quizTag: root.querySelector('#dqTag'),
      quizHint: root.querySelector('#dqHint'),
      quizQ: root.querySelector('#dqQ'),
      quizBar: root.querySelector('#dqBar'),
      quizOpts: root.querySelector('#dqOpts'),
      quizFb: root.querySelector('#dqFb')
    };
    layout();
  }

  /* ------------------------------------------------------------------ */
  /* cards                                                               */
  /* ------------------------------------------------------------------ */
  function readyCard() {
    var st = cfg.status ? cfg.status() : {};
    var energy = st.energy || 0;
    var freeLeft = st.freeLeft || 0;
    var canPay = energy >= COST;
    var note = '', noteCls = '';
    if (!canPay && !st.launchBonus) {
      note = '지금은 에너지가 부족하지만 <b>런칭 보너스 +30 ⚡</b>가 자동 지급됩니다.';
      noteCls = ' gold';
    } else if (!canPay && freeLeft > 0) {
      note = '오늘의 <b>무료 플레이 1회</b>로 바로 달릴 수 있습니다.';
      noteCls = ' cyan';
    } else if (!canPay) {
      note = '에너지가 부족합니다. STUDY 탭의 타이머로 에너지를 모아 오세요.';
    } else if (freeLeft > 0 && energy < COST * 3) {
      note = '오늘의 무료 플레이도 1회 남아 있습니다.';
      noteCls = ' cyan';
    }

    var qz = global.QUIZ;
    var subj = qz ? qz.getSubject() : 'all';
    var wrongN = qz ? qz.wrongCount() : 0;
    var chips = '';
    if (qz) {
      chips = qz.SUBJECTS.map(function (s) {
        return '<button data-subj="' + s.id + '" class="' + (s.id === subj ? 'on' : '') + '">' + s.name + '</button>';
      }).join('');
    }
    var quizNote = '';
    if (qz) {
      quizNote = wrongN
        ? '📕 오답 노트 ' + wrongN + '개 · 틀린 문제가 다음 게이트에 먼저 나옵니다'
        : '🎯 첫 게이트는 시작 5초 뒤 · 이후 12~16초마다 열립니다';
    }

    ui.readyIn.innerHTML =
      '<button class="dclose" id="dExit" aria-label="닫기">' + svgIcon(ICON.close, 2.1) + '</button>' +
      '<div class="dkicker"><i></i>PHASE 4.5 · QUIZ GATE</div>' +
      '<h2 class="dtitle">DODGE<span>RUNNER</span></h2>' +
      '<p class="ddesc">졸음·폰 알림·딴짓·야식이 레인을 막습니다.<br>달리는 중 <b>퀴즈 게이트</b>가 열리면 도로가 잠시 정리됩니다. 정답 레인을 고르세요.</p>' +
      '<div class="dstats">' +
        '<div><b>' + fmt(st.best || 0) + '</b><span>BEST</span></div>' +
        '<div><b>' + fmt(st.plays || 0) + '</b><span>RUNS</span></div>' +
        '<div><b>' + COST + '</b><span>ENERGY</span></div>' +
      '</div>' +
      (chips ? '<div class="dpick-label">퀴즈 주제</div><div class="dpick" id="dPick">' + chips + '</div>' : '') +
      '<button class="dplay" id="dPlay">' + svgIcon(ICON.play, 2) +
        '<span>PLAY</span><small>' + (canPay ? '⚡ ' + COST : (!st.launchBonus ? '보너스 +30' : (freeLeft > 0 ? '무료 1회' : '⚡ ' + COST))) + '</small></button>' +
      '<div class="dkeys"><span><i>←</i><i>→</i> 레인 이동</span><span><i>SPACE</i> 대시</span><span><i>터치</i> 스와이프</span></div>' +
      (quizNote ? '<div class="dnote cyan">' + quizNote + '</div>' : '') +
      '<div class="dnote' + noteCls + '">' + note + '</div>' +
      '<div class="dwallet"><span>⚡ ' + fmt(energy) + '</span><span>🪙 ' + fmt(st.coins || 0) + '</span></div>';

    ui.readyIn.querySelector('#dExit').addEventListener('click', function () { quit(); });
    ui.readyIn.querySelector('#dPlay').addEventListener('click', function () { Sound.ui(); begin(); });
    var pick = ui.readyIn.querySelector('#dPick');
    if (pick && qz) {
      Array.prototype.forEach.call(pick.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          Sound.ui();
          qz.setSubject(b.getAttribute('data-subj'));
          readyCard();
        });
      });
    }
    ui.ready.classList.add('show');
    ui.over.classList.remove('show');
    ui.paused.classList.remove('show');
  }

  function overCard(res) {
    var rows = '';
    rows += '<div class="dover-head"><div class="dkicker">RUN ENDED</div>' +
      '<div class="dover-score">' + fmt(res.score) + '</div>' +
      '<div class="dover-best">BEST ' + fmt(res.best) + (res.newBest ? ' <em>NEW RECORD</em>' : '') + '</div></div>';
    rows += '<div class="dgain">' +
      '<div class="c1"><b>+' + fmt(res.coins) + '</b><span>COIN</span></div>' +
      '<div class="c2"><b>+' + fmt(res.xp) + '</b><span>XP</span></div>' +
      '<div class="c3"><b>' + fmt(res.energy) + '</b><span>ENERGY</span></div>' +
      '</div>';
    rows += '<div class="dmeta">생존 ' + Math.round(res.time) + '초 · 최고 콤보 <b>x' + res.maxCombo + '</b>' +
      (res.topLabel ? ' · 가장 많이 피한 것 <b>' + res.topGlyph + ' ' + res.topLabel + '</b>' : '') + '</div>';
    if (res.quizTotal) {
      rows += '<div class="dqres"><span>퀴즈 게이트</span><b>' + res.quizCorrect + ' / ' + res.quizTotal + '</b><em>정답</em></div>';
    }
    if (res.quizWrong && res.quizWrong.length) {
      rows += '<div class="dreview"><h4>방금 틀린 문제 복습</h4>' +
        res.quizWrong.map(function (w) {
          return '<div class="dr"><small>' + (w.label || '퀴즈') + '</small>' +
            '<b>' + w.q + '</b>' +
            '<span>정답 · ' + w.correct + '</span>' +
            (w.n ? '<em>' + w.n + '</em>' : '') + '</div>';
        }).join('') +
        '</div>';
    }
    if (res.levelUps > 0) rows += '<div class="dlevel">✦ LEVEL UP · LV ' + res.level + '</div>';
    rows += '<div class="dacts">' +
      '<button class="dbtn ghost" id="dOut">나가기</button>' +
      '<button class="dbtn primary" id="dAgain">다시 하기 <small>⚡' + COST + '</small></button>' +
      '</div>' +
      '<div class="dhintline" id="dAgainNote"></div>';
    ui.overIn.innerHTML = rows;
    ui.overIn.querySelector('#dOut').addEventListener('click', function () { Sound.ui(); quit(); });
    ui.overIn.querySelector('#dAgain').addEventListener('click', function () {
      Sound.ui();
      begin();
    });
    ui.over.classList.add('show');
    ui.ready.classList.remove('show');
    Sound.over();
    updateWallet();
  }

  function updateWallet() {
    var st = cfg.status ? cfg.status() : {};
    if (ui.energy) ui.energy.innerHTML = '⚡ ' + fmt(st.energy || 0);
    if (ui.bestHud) ui.bestHud.textContent = fmt(st.best || 0);
    if (ui.mute) ui.mute.innerHTML = svgIcon(st.muted ? ICON.mute : ICON.sound);
  }

  /* ------------------------------------------------------------------ */
  /* run lifecycle                                                       */
  /* ------------------------------------------------------------------ */
  function newGame() {
    return {
      state: 'count', count: 1.35, t: 0, speed: 4.9, scroll: 0, dist: 0, score: 0,
      lane: 0, laneTo: 0, lean: 0, runPhase: 0,
      coins: 0, maxCombo: 0, combo: 0, comboT: 0, fever: 0, feverTotal: 0, feverArmed: false,
      shield: 0, magnet: 0, dashT: 0, dashCd: 0, dashGhost: [],
      obs: [], items: [], parts: [], pops: [],
      spawnT: 0.95, itemT: 9.5, dodges: 0, dodgedByType: {},
      crashT: 0, death: false,
      gate: null, quizT: 5.2, boostT: 0,
      quizStats: { answered: 0, correct: 0 }, runWrong: []
    };
  }

  function begin() {
    var r = cfg.onDeduct ? cfg.onDeduct() : { ok: true };
    if (!r || !r.ok) {
      var msg = (r && r.message) || '에너지가 부족합니다';
      var liveNote = ui.over.classList.contains('show') ? ui.overIn.querySelector('#dAgainNote') : ui.readyIn.querySelector('.dnote');
      if (liveNote) liveNote.innerHTML = msg;
      Sound.tone(180, 0.16, 'square', 0.03);
      return;
    }
    updateWallet();
    game = newGame();
    if (r.via === 'free') pop('FREE PLAY', '#7de3ff');
    else if (r.via === 'bonus') pop('+' + (r.bonus || 30) + ' ⚡ BONUS', '#ffd76a');
    ui.ready.classList.remove('show');
    ui.over.classList.remove('show');
    ui.paused.classList.remove('show');
    if (ui.quiz) ui.quiz.classList.remove('show');
    if (stage) stage.classList.remove('quiz-on');
    ui.count.textContent = '3';
    ui.count.classList.add('show');
    ui.dash.classList.add('ready');
    Sound.start();
  }

  function quit() {
    if (cfg && cfg.onExit) cfg.onExit();
    close();
  }

  function crash() {
    if (game.death) return;
    game.death = true;
    game.state = 'crash';
    game.crashT = 0.55;
    hideQuiz();
    shake = 16;
    flash = 0.5;
    flashColor = '255,98,114';
    Sound.hit();
    for (var i = 0; i < 26; i++) {
      var a = Math.random() * Math.PI * 2;
      game.parts.push({
        x: W / 2 + game.lane * PX, y: yPlayer - PX * 0.14,
        vx: Math.cos(a) * rnd(40, 320), vy: Math.sin(a) * rnd(40, 300) - 90,
        life: rnd(0.4, 0.9), max: 0.9, size: rnd(2, 5), color: i % 3 ? '#ff6272' : '#ffd0a0', g: 620
      });
    }
    if (global.navigator && global.navigator.vibrate) { try { global.navigator.vibrate(60); } catch (e) {} }
  }

  function finishRun() {
    game.state = 'over';
    hideQuiz();
    var top = null, topN = 0;
    Object.keys(game.dodgedByType).forEach(function (k) {
      if (game.dodgedByType[k] > topN) { topN = game.dodgedByType[k]; top = k; }
    });
    var t = null;
    if (top) { for (var i = 0; i < OB_TYPES.length; i++) if (OB_TYPES[i].id === top) t = OB_TYPES[i]; }
    var res = cfg.onFinish({
      score: Math.round(game.score),
      coins: game.coins,
      time: game.t,
      maxCombo: game.maxCombo,
      dodges: game.dodges,
      feverSec: game.feverTotal
    }) || {};
    res.time = game.t;
    res.score = Math.round(game.score);
    res.maxCombo = Math.max(1, Math.floor(game.maxCombo));
    res.topGlyph = t ? t.glyph : '';
    res.topLabel = t ? t.label : '';
    res.quizTotal = game.quizStats.answered;
    res.quizCorrect = game.quizStats.correct;
    res.quizWrong = game.runWrong.slice(0, 6);
    overCard(res);
    if (global.navigator && global.navigator.vibrate) { try { global.navigator.vibrate([28, 40, 28]); } catch (e) {} }
  }

  /* ------------------------------------------------------------------ */
  /* gameplay                                                            */
  /* ------------------------------------------------------------------ */
  function moveLane(dir) {
    if (!game) return;
    if (game.state !== 'play') return;
    var i = Math.round(game.laneTo / LANE) + dir;
    i = clamp(i, -1, 1);
    var to = i * LANE;
    if (Math.abs(to - game.laneTo) < 0.001) return;
    game.laneTo = to;
    game.lean = dir * 0.16;
    Sound.tone(520 + Math.random() * 40, 0.045, 'triangle', 0.022);
    if (global.navigator && global.navigator.vibrate) { try { global.navigator.vibrate(6); } catch (e) {} }
  }

  function dash() {
    if (!game || game.state !== 'play') return;
    if (game.dashCd > 0) { Sound.tone(200, 0.07, 'square', 0.02); return; }
    game.dashCd = 5;
    game.dashT = 0.42;
    game.shield = Math.max(game.shield, 0.5);
    Sound.dash();
    shake = Math.max(shake, 5);
    for (var i = 0; i < 16; i++) {
      game.parts.push({
        x: W / 2 + game.lane * PX + rnd(-30, 30), y: yPlayer - PX * rnd(0.05, 0.5),
        vx: rnd(-40, 40), vy: rnd(120, 420), life: rnd(0.25, 0.55), max: 0.55,
        size: rnd(1.5, 3.6), color: '#9af4ff', g: 0
      });
    }
    if (global.navigator && global.navigator.vibrate) { try { global.navigator.vibrate(14); } catch (e) {} }
  }

  function addFever() {
    game.fever = 7.2;
    game.feverTotal += 7.2;
    game.combo = 0;
    game.comboT = 0;
    Sound.fever();
    flash = 0.45; flashColor = '245,193,90';
    shake = Math.max(shake, 7);
  }

  function bumpCombo(n) {
    game.combo += n;
    game.maxCombo = Math.max(game.maxCombo, game.combo);
    game.comboT = 3.4;
    if (game.combo >= 12 && game.fever <= 0) addFever();
  }

  /* ------------------------------------------------------------------ */
  /* quiz gate                                                           */
  /* ------------------------------------------------------------------ */
  var NUM = ['①', '②', '③'];
  var LANE_COL = ['#4fe3ff', '#8b7bff', '#ff7a9c'];
  var GATE_Z0 = 10.2;     // depth the gate is born at
  var GATE_DUR = 4.0;     // seconds of slow-motion approach

  function gateLaneIndex() { return clamp(Math.round(game.lane / LANE) + 1, 0, 2); }
  function gateZ(g) { return Z_PLAYER + (GATE_Z0 - Z_PLAYER) * (1 - g.p); }
  function shortText(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function moveToLane(idx) {
    if (!game || game.state !== 'play') return;
    idx = clamp(idx, 0, 2);
    var to = (idx - 1) * LANE;
    if (Math.abs(to - game.laneTo) < 0.001) return;
    game.lean = (to > game.laneTo ? 1 : -1) * 0.16;
    game.laneTo = to;
    Sound.tone(520 + Math.random() * 40, 0.045, 'triangle', 0.022);
  }

  function markSel(idx) {
    if (!ui.quizOpts) return;
    Array.prototype.forEach.call(ui.quizOpts.querySelectorAll('button'), function (b, i) {
      b.classList.toggle('sel', i === idx);
    });
  }

  function markResult(chosen, correct) {
    if (!ui.quizOpts) return;
    Array.prototype.forEach.call(ui.quizOpts.querySelectorAll('button'), function (b, i) {
      b.classList.remove('sel');
      b.classList.add('done');
      if (i === correct) b.classList.add('ok');
      else if (i === chosen) b.classList.add('no');
    });
  }

  function feedback(kind, big, sub) {
    if (!ui.quizFb) return;
    ui.quizFb.className = 'dq-fb show ' + kind;
    ui.quizFb.querySelector('b').textContent = big;
    ui.quizFb.querySelector('span').textContent = sub || '';
  }

  function showQuiz(q) {
    if (!ui.quiz) return;
    ui.quizQ.textContent = q.q;
    ui.quizTag.textContent = q.label || '퀴즈';
    ui.quizHint.textContent = '정답 레인으로 이동';
    ui.quizBar.style.width = '100%';
    ui.quizOpts.innerHTML = q.o.map(function (t, i) {
      return '<button class="dq-opt" type="button" data-lane="' + (i - 1) + '" data-i="' + i + '">' +
        '<span class="dq-num"><i>' + ['◀', '▲', '▶'][i] + '</i> ' + NUM[i] + '</span>' +
        '<span class="dq-txt">' + t + '</span></button>';
    }).join('');
    Array.prototype.forEach.call(ui.quizOpts.querySelectorAll('button'), function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (!game || !game.gate || game.gate.done) return;
        var idx = parseInt(b.getAttribute('data-i'), 10);
        moveToLane(idx);
        markSel(idx);
      });
    });
    ui.quizFb.className = 'dq-fb';
    ui.quizFb.querySelector('b').textContent = '';
    ui.quizFb.querySelector('span').textContent = '';
    ui.quiz.classList.add('show');
    if (stage) stage.classList.add('quiz-on');
    markSel(gateLaneIndex());
  }

  function startGate() {
    var q = null;
    if (global.QUIZ) { try { q = global.QUIZ.draw(); } catch (e) { q = null; } }
    if (!q) { game.quizT = 6; return; }
    // the quiz clears the road ahead — a calm zone to read the question in
    for (var i = 0; i < game.obs.length; i++) {
      var o = game.obs[i];
      if (o.z < 18) burst(W / 2 + o.lane * PX, yPlayer - PX * 0.36, o.type.c1, 7, 130);
    }
    game.obs = game.obs.filter(function (o) { return o.z >= 18; });
    game.gate = { q: q, t: 0, p: 0, dur: GATE_DUR, done: false, win: false, chosen: -1, after: 0, lane: gateLaneIndex() };
    game.quizT = 9999;
    game.spawnT = Math.max(game.spawnT, 1.4);
    showQuiz(q);
    Sound.gate();
    burst(W / 2 + game.lane * PX, yPlayer - PX * 0.4, '#7de3ff', 10, 150);
    pop('QUIZ GATE', '#7de3ff');
  }

  function resolveGate() {
    var g = game.gate, q = g.q;
    var idx = gateLaneIndex();
    var ok = idx === q.a;
    g.done = true;
    g.win = ok;
    g.chosen = idx;
    g.p = 1;
    game.quizStats.answered += 1;
    if (global.QUIZ) { try { global.QUIZ.record(q, ok); } catch (e) {} }

    if (ok) {
      game.quizStats.correct += 1;
      game.score += 120;
      game.coins += 4;
      bumpCombo(2);
      game.boostT = 2;
      game.shield = Math.max(game.shield, 2);
      Sound.quizOk();
      flash = 0.34; flashColor = '125,255,207';
      shake = Math.max(shake, 6);
      burst(W / 2 + game.lane * PX, yPlayer - PX * 0.5, '#7dffcf', 22, 260);
      pop('정답! +부스트', '#7dffcf');
      feedback('ok', '✓ 정답! +부스트', '+2 콤보 · 2초 무적 부스트');
      if (ui.quizHint) ui.quizHint.textContent = '통과! 부스트 가동';
    } else {
      var hadShield = game.shield > 0;
      if (hadShield) {
        game.shield = 0;
        pop('실드 소모', '#f5c15a');
      } else {
        game.combo = 0;
        game.comboT = 0;
        pop('콤보 초기화', '#ff8a9a');
      }
      Sound.quizNo();
      flash = 0.3; flashColor = '255,98,114';
      shake = Math.max(shake, 4);
      game.runWrong.push({ label: q.label, q: q.q, correct: q.o[q.a], note: q.n });
      feedback('no', '✗ 아쉽다', '정답 ' + NUM[q.a] + ' ' + shortText(q.o[q.a], 24));
      if (ui.quizHint) ui.quizHint.textContent = '오답 노트에 저장됨';
    }
    markResult(idx, q.a);
  }

  function stepGate(dt) {
    var g = game.gate;
    if (!g) return;
    if (g.done) {
      g.after += dt;
      if (g.after > 1.75) endGate();
      return;
    }
    g.t += dt;
    g.p = clamp(g.t / g.dur, 0, 1);
    if (ui.quizBar) ui.quizBar.style.width = ((1 - g.p) * 100).toFixed(1) + '%';
    var idx = gateLaneIndex();
    if (idx !== g.lane) { g.lane = idx; markSel(idx); }
    if (g.p >= 1) resolveGate();
  }

  function endGate() {
    game.gate = null;
    if (ui.quiz) ui.quiz.classList.remove('show');
    if (stage) stage.classList.remove('quiz-on');
    game.quizT = rnd(8.5, 12);
    game.spawnT = Math.min(game.spawnT, 0.9);
  }

  function hideQuiz() {
    if (ui.quiz) ui.quiz.classList.remove('show');
    if (stage) stage.classList.remove('quiz-on');
    if (game) game.gate = null;
  }

  function spawnWave() {
    var t = game.t;
    var blocked = [];
    var n = Math.random();
    var wave = n < 0.42 ? 1 : (n < 0.82 ? 2 : 1);
    var lanes = [-LANE, 0, LANE];
    var shuffled = lanes.slice().sort(function () { return Math.random() - 0.5; });
    var z = Z_FAR + rnd(0, 1.4);
    for (var i = 0; i < wave; i++) {
      var lane = shuffled[i];
      blocked.push(lane);
      var type = pick(OB_TYPES);
      if (wave === 1 && Math.random() < 0.4) {
        // twin panels in the same lane a little further out — a wall to swerve around
        game.obs.push(mkObs(lane, z + rnd(3.2, 4.4), pick(OB_TYPES)));
      }
      game.obs.push(mkObs(lane, z, type));
    }
    // a coin line in a free lane keeps the risk/reward loop interesting
    if (Math.random() < 0.62) {
      var free = lanes.filter(function (l) { return blocked.indexOf(l) < 0; });
      if (free.length) {
        var cl = pick(free);
        var count = 3 + ((Math.random() * 3) | 0);
        for (var c = 0; c < count; c++) game.items.push(mkItem('coin', cl, z + 2.2 + c * 2.1));
      }
    }
  }

  function mkObs(lane, z, type) {
    return { kind: 'obs', lane: lane, z: z, type: type, done: false, phase: Math.random() * 6.28, dead: false };
  }
  function mkItem(kind, lane, z) {
    return { kind: kind, lane: lane, z: z, phase: Math.random() * 6.28, taken: false, px: null };
  }

  function spawnItem() {
    var kind = Math.random() < 0.55 ? 'magnet' : 'shield';
    var lane = pick([-LANE, 0, LANE]);
    game.items.push(mkItem(kind, lane, Z_FAR + 1));
  }

  function collect(it) {
    if (it.taken) return;
    it.taken = true;
    var mult = game.fever > 0 ? 2 : 1;
    if (it.kind === 'coin') {
      game.coins += mult;
      game.score += 10 * mult;
      bumpCombo(1);
      Sound.coin(game.combo);
      burst(W / 2 + game.lane * PX, yPlayer - PX * 0.55, '#ffd76a', 9, 150);
    } else if (it.kind === 'magnet') {
      game.magnet = 8;
      bumpCombo(1);
      Sound.magnet();
      burst(W / 2 + game.lane * PX, yPlayer - PX * 0.55, '#7de3ff', 14, 190);
      pop('MAGNET', '#7de3ff');
    } else if (it.kind === 'shield') {
      game.shield = Math.max(game.shield, 6.5);
      Sound.shield();
      burst(W / 2 + game.lane * PX, yPlayer - PX * 0.55, '#7dffcf', 16, 210);
      pop('SHIELD', '#7dffcf');
    }
  }

  function burst(x, y, color, n, spd) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      game.parts.push({
        x: x, y: y,
        vx: Math.cos(a) * rnd(spd * 0.3, spd), vy: Math.sin(a) * rnd(spd * 0.3, spd) - 40,
        life: rnd(0.22, 0.55), max: 0.55, size: rnd(1.4, 3.2), color: color, g: 260
      });
    }
  }
  function pop(text, color) {
    game.pops.push({ text: text, color: color, x: W / 2 + game.lane * PX, y: yPlayer - PX * 0.78, life: 0.9, max: 0.9 });
  }

  function step(dt) {
    if (!game) return;
    game.runPhase += dt;

    if (game.state === 'ready') {
      game.scroll += 4.4 * dt;
      game.dist += 4.4 * dt;
      return;
    }

    if (game.state === 'count') {
      game.count -= dt;
      var n = Math.ceil(game.count / 0.45);
      ui.count.textContent = n > 0 ? String(Math.min(3, n)) : 'GO';
      game.scroll += 3.4 * dt;
      game.speed = 4.2;
      if (game.count <= 0) {
        game.state = 'play';
        ui.count.textContent = 'GO!';
        ui.count.classList.add('go');
        setTimeout(function () {
          if (ui.count) { ui.count.classList.remove('show'); ui.count.classList.remove('go'); }
        }, 420);
        Sound.tone(880, 0.1, 'triangle', 0.05);
        Sound.tone(1320, 0.16, 'triangle', 0.04, 0.08);
        game.spawnT = 0.55;
      }
      return;
    }

    if (game.state === 'over' || game.state === 'paused') {
      // keep sparks alive on the result screen
      updateParts(dt);
      flash *= 0.9;
      shake *= 0.9;
      return;
    }

    if (game.state === 'crash') {
      game.crashT -= dt;
      updateParts(dt);
      shake *= 0.9;
      if (game.crashT <= 0) finishRun();
      return;
    }

    /* --- playing --- */
    game.t += dt;
    game.speed = Math.min(13.2, 4.9 + game.t * 0.078);
    game.dashCd = Math.max(0, game.dashCd - dt);
    game.dashT = Math.max(0, game.dashT - dt);
    game.boostT = Math.max(0, game.boostT - dt);
    game.shield = Math.max(0, game.shield - dt);
    game.magnet = Math.max(0, game.magnet - dt);
    game.fever = Math.max(0, game.fever - dt);
    if (game.dashCd <= 0) ui.dash.classList.add('ready'); else ui.dash.classList.remove('ready');
    ui.dash.style.setProperty('--cd', Math.min(1, 1 - game.dashCd / 5).toFixed(3));

    // quiz gate: first one 5s in, then every 12~16s (it clears the road itself)
    if (!game.gate) {
      game.quizT -= dt;
      if (game.quizT <= 0 && game.t > 4.5) startGate();
    } else {
      stepGate(dt);
    }

    var slow = game.gate ? 0.4 : 1;
    var spam = (game.fever > 0 ? 1.14 : 1) * (game.dashT > 0 ? 1.9 : 1) * (game.boostT > 0 ? 1.4 : 1);
    var sp = game.speed * spam * slow;
    game.scroll += sp * dt;
    game.dist += sp * dt;
    game.score += sp * dt * (game.fever > 0 ? 2.4 : 1.15);

    // lateral movement — smooth, ends exactly on the lane
    var d = game.laneTo - game.lane;
    game.lane += d * Math.min(1, dt * 15);
    if (Math.abs(d) < 0.004) game.lane = game.laneTo;
    game.lean += (0 - game.lean) * Math.min(1, dt * 8);

    // combo decay
    if (game.combo > 0) {
      game.comboT -= dt;
      if (game.comboT <= 0) { game.combo = 0; }
    }

    // spawns
    game.spawnT -= dt;
    if (game.spawnT <= 0) {
      if (!game.gate) spawnWave();
      game.spawnT = Math.max(0.5, 1.02 - game.t * 0.0085) * rnd(0.86, 1.2);
    }
    game.itemT -= dt;
    if (game.itemT <= 0) { spawnItem(); game.itemT = rnd(8.5, 13.5); }

    // obstacles
    for (var i = game.obs.length - 1; i >= 0; i--) {
      var o = game.obs[i];
      o.z -= sp * dt;
      if (!o.done && o.z <= Z_PLAYER) {
        o.done = true;
        if (Math.abs(o.lane - game.lane) < HIT_X) {
          if (game.gate) {
            // the quiz gate owns this stretch of road — no crash mid-question
            o.dead = true;
          } else if (game.shield > 0 || game.dashT > 0) {
            o.dead = true;
            game.score += 25;
            bumpCombo(1);
            Sound.break();
            burst(W / 2 + o.lane * PX, yPlayer - PX * 0.3, o.type.c1, 16, 240);
            pop('BREAK', o.type.c1);
          } else {
            crash();
            return;
          }
        } else {
          game.dodges += 1;
          game.score += 6;
          game.dodgedByType[o.type.id] = (game.dodgedByType[o.type.id] || 0) + 1;
          if (Math.abs(o.lane - game.lane) < LANE * 1.6) bumpCombo(0.5);
        }
      }
      if (o.dead || o.z < Z_GONE) game.obs.splice(i, 1);
    }

    // items
    for (var j = game.items.length - 1; j >= 0; j--) {
      var it = game.items[j];
      it.z -= sp * dt;
      if (it.kind === 'coin' && game.magnet > 0 && it.z < 11 && it.z > Z_PLAYER) {
        it.lane += (game.lane - it.lane) * Math.min(1, dt * 5.5);
      }
      var near = it.z <= Z_PLAYER + 0.12;
      var reach = it.kind === 'coin' ? (game.magnet > 0 ? 0.26 : 0.15) : 0.17;
      if (!it.taken && near && Math.abs(it.lane - game.lane) < reach) collect(it);
      if ((it.taken && it.z < Z_PLAYER - 0.4) || it.z < Z_GONE) game.items.splice(j, 1);
    }

    // sparks that fly toward the camera
    for (var p = game.parts.length - 1; p >= 0; p--) {
      var pt = game.parts[p];
      if (pt.world) {
        pt.z -= sp * dt;
        if (pt.z < Z_GONE) game.parts.splice(p, 1);
      }
    }
    updateParts(dt);

    shake *= 0.88;
    flash *= 0.9;
  }

  function updateParts(dt) {
    for (var i = game.parts.length - 1; i >= 0; i--) {
      var pt = game.parts[i];
      if (pt.world) continue;
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.g || 0) * dt;
      if (pt.life <= 0) game.parts.splice(i, 1);
    }
    for (var j = game.pops.length - 1; j >= 0; j--) {
      var q = game.pops[j];
      q.life -= dt; q.y -= 40 * dt;
      if (q.life <= 0) game.pops.splice(j, 1);
    }
  }

  /* ------------------------------------------------------------------ */
  /* painting                                                            */
  /* ------------------------------------------------------------------ */
  function paintSky(c) {
    c.fillStyle = G.sky;
    c.fillRect(0, 0, W, horizon + 24);

    c.fillStyle = G.skyGlow;
    c.fillRect(0, 0, W, horizon + 60);

    // stars
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.55 + 0.45 * Math.sin(game.runPhase * 1.6 + s.tw);
      c.globalAlpha = s.a * tw;
      c.fillStyle = i % 7 === 0 ? '#9af4ff' : '#ffffff';
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.2832); c.fill();
    }
    c.globalAlpha = 1;

    // moon
    var mx = W * 0.78, my = horizon * 0.36, mr = Math.min(W, H) * 0.055;
    c.fillStyle = G.moon;
    c.beginPath(); c.arc(mx, my, mr * 3.4, 0, 6.2832); c.fill();
    c.fillStyle = '#f7f0dc';
    c.beginPath(); c.arc(mx, my, mr, 0, 6.2832); c.fill();
    c.fillStyle = 'rgba(180,190,215,.18)';
    c.beginPath(); c.arc(mx - mr * 0.3, my - mr * 0.25, mr * 0.22, 0, 6.2832); c.fill();
    c.beginPath(); c.arc(mx + mr * 0.34, my + mr * 0.2, mr * 0.15, 0, 6.2832); c.fill();

    // skyline
    var off = (game.dist * 7) % citySpan;
    c.fillStyle = '#0a1220';
    for (var k = 0; k < city.length; k++) {
      var b = city[k];
      var bx = b.x - off;
      if (bx > W + 60) continue;
      var by = horizon - b.h;
      c.fillRect(bx, by, b.w, b.h + 4);
      if (b.win) {
        c.fillStyle = 'rgba(120,200,255,.10)';
        c.fillRect(bx + 3, by + 5, Math.max(2, b.w - 8), Math.max(3, b.h - 12));
        c.fillStyle = '#0a1220';
      }
    }
    // second pass of the pattern for wrap-around
    for (var k2 = 0; k2 < city.length; k2++) {
      var b2 = city[k2];
      var bx2 = b2.x - off + citySpan;
      if (bx2 > W + 60 || bx2 < -80) continue;
      c.fillStyle = '#0a1220';
      c.fillRect(bx2, horizon - b2.h, b2.w, b2.h + 4);
    }
    c.fillStyle = 'rgba(79,227,255,.10)';
    c.fillRect(0, horizon - 1, W, 2);
  }

  function paintGround(c) {
    c.fillStyle = G.ground;
    c.fillRect(0, horizon, W, H - horizon);

    // perspective grid on the empty ground beside the road
    c.strokeStyle = 'rgba(90,150,255,.075)';
    c.lineWidth = 1;
    var zs = [2.2, 3, 4.2, 6, 8.6, 12.4, 18, 26];
    c.beginPath();
    for (var i = 0; i < zs.length; i++) {
      var y = yAt(zs[i]);
      if (y > H + 2) continue;
      c.moveTo(0, y); c.lineTo(W, y);
    }
    for (var wx = -3.6; wx <= 3.61; wx += 0.45) {
      if (Math.abs(wx) < ROAD_HALF + 0.12) continue;
      c.moveTo(xAt(wx, Z_GONE * 0.99), yAt(Z_GONE * 0.99));
      c.lineTo(xAt(wx, 40), yAt(40));
    }
    c.stroke();
  }

  function quad(c, z1, z2, x1, x2) {
    var k1 = kAt(z1), k2 = kAt(z2);
    c.beginPath();
    c.moveTo(W / 2 + x1 * k1, horizon + k1);
    c.lineTo(W / 2 + x2 * k1, horizon + k1);
    c.lineTo(W / 2 + x2 * k2, horizon + k2);
    c.lineTo(W / 2 + x1 * k2, horizon + k2);
    c.closePath();
  }

  function paintRoad(c) {
    var yb = H + 2;
    var xb = ROAD_HALF * (yb - horizon);
    var xh = ROAD_HALF * (horizon - horizon);

    // tarmac
    c.beginPath();
    c.moveTo(W / 2 + xh, horizon);
    c.lineTo(W / 2 + xb, yb);
    c.lineTo(W / 2 - xb, yb);
    c.lineTo(W / 2 - xh, horizon);
    c.closePath();
    c.fillStyle = G.road;
    c.fill();

    // soft inner sheen down the middle lane
    c.fillStyle = G.sheen;
    c.fill();

    // moving floor bands
    var span = 2.4;
    var off = game.scroll % span;
    c.fillStyle = 'rgba(120,190,255,.05)';
    for (var z = 1.05 + (span - off); z < Z_FAR; z += span) {
      quad(c, z, z + span * 0.5, -ROAD_HALF, ROAD_HALF);
      c.fill();
    }

    // lane dashes
    var dashSpan = 2.1, dashLen = 0.95;
    var doff = game.scroll % dashSpan;
    c.fillStyle = 'rgba(154,244,255,.42)';
    for (var d = 0; d < 2; d++) {
      var lx = d === 0 ? -LANE / 2 : LANE / 2;
      for (var z2 = 1.02 + (dashSpan - doff); z2 < Z_FAR; z2 += dashSpan) {
        quad(c, z2, z2 + dashLen, lx - 0.006, lx + 0.006);
        c.fill();
      }
    }

    // neon rails on both edges
    [-1, 1].forEach(function (sgn) {
      var x1 = sgn * ROAD_HALF, x2 = sgn * (ROAD_HALF + 0.022);
      c.fillStyle = 'rgba(120,240,255,.55)';
      quad(c, Z_GONE, Z_FAR, Math.min(x1, x2), Math.max(x1, x2));
      c.fill();
    });

    // side pylons rushing past
    var pSpan = 3.4;
    var poff = game.scroll % pSpan;
    for (var sgn2 = -1; sgn2 <= 1; sgn2 += 2) {
      for (var z3 = Z_GONE + (pSpan - poff); z3 < Z_FAR * 0.9; z3 += pSpan) {
        var k = kAt(z3);
        var x = W / 2 + sgn2 * (ROAD_HALF + 0.30) * k;
        var y0 = horizon + k;
        var hgt = 0.52 * k;
        var a = clamp(1 - z3 / 26, 0.06, 0.75);
        c.strokeStyle = 'rgba(154,244,255,' + (a * 0.5).toFixed(3) + ')';
        c.lineWidth = Math.max(1, 0.018 * k);
        c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y0 - hgt); c.stroke();
        c.fillStyle = 'rgba(154,244,255,' + (a * 0.8).toFixed(3) + ')';
        c.beginPath(); c.arc(x, y0 - hgt, Math.max(1.2, 0.035 * k), 0, 6.2832); c.fill();
      }
    }
  }

  function paintGateLane(c) {
    var g = game.gate;
    if (!g) return;
    var idx = gateLaneIndex();
    var lane = (idx - 1) * LANE;
    var alpha = g.done ? clamp(1 - g.after / 1.1, 0, 1) : 1;
    c.save();
    c.globalAlpha = 0.55 * alpha;
    c.fillStyle = hexA(g.done ? (g.win ? '#7dffcf' : '#ff6272') : LANE_COL[idx], 0.14);
    quad(c, gateZ(g), Z_PLAYER, lane - LANE * 0.42, lane + LANE * 0.42);
    c.fill();
    c.restore();
  }

  function paintGate(c) {
    var g = game.gate;
    if (!g) return;
    var z = gateZ(g);
    if (z < Z_GONE) return;
    var k = kAt(z);
    var yg = horizon + k;
    var alpha = g.done ? clamp(1 - g.after / 1.15, 0, 1) : clamp((Z_FAR - z) / 4, 0, 1);
    var hgt = 0.52 * k;
    var cur = gateLaneIndex();

    c.save();
    c.globalAlpha = alpha * 0.55;
    c.strokeStyle = 'rgba(154,244,255,.6)';
    c.lineWidth = Math.max(1, 0.012 * k);
    c.beginPath();
    c.moveTo(W / 2 - ROAD_HALF * k, yg);
    c.lineTo(W / 2 + ROAD_HALF * k, yg);
    c.stroke();
    c.restore();

    for (var i = 0; i < 3; i++) {
      var x = W / 2 + (i - 1) * LANE * k;
      var w = 0.225 * k;
      var col = LANE_COL[i];
      var state = '';
      if (g.done) {
        if (i === g.q.a) { col = '#7dffcf'; state = 'ok'; }
        else if (i === g.chosen) { col = '#ff6272'; state = 'no'; }
      }
      var sel = !g.done && i === cur;

      c.save();
      c.globalAlpha = alpha;
      var bg = c.createRadialGradient(x, yg, 1, x, yg, w * 1.5);
      bg.addColorStop(0, hexA(col, 0.26));
      bg.addColorStop(1, hexA(col, 0));
      c.fillStyle = bg;
      c.beginPath(); c.ellipse(x, yg, w * 1.5, w * 0.5, 0, 0, 6.2832); c.fill();

      c.fillStyle = hexA(col, state === 'ok' ? 0.18 : state === 'no' ? 0.16 : sel ? 0.11 : 0.05);
      c.beginPath();
      c.moveTo(x - w / 2, yg);
      c.lineTo(x - w / 2, yg - hgt);
      c.lineTo(x + w / 2, yg - hgt);
      c.lineTo(x + w / 2, yg);
      c.closePath();
      c.fill();

      c.strokeStyle = hexA(col, sel || state ? 0.95 : 0.62);
      c.lineWidth = Math.max(2, 0.02 * k) * (sel || state ? 1.5 : 1);
      c.beginPath();
      c.moveTo(x - w / 2, yg);
      c.lineTo(x - w / 2, yg - hgt);
      c.lineTo(x + w / 2, yg - hgt);
      c.lineTo(x + w / 2, yg);
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 ' + Math.round(Math.min(hgt * 0.46, 70)) + 'px Rajdhani, sans-serif';
      c.fillStyle = hexA(col, 0.95);
      c.fillText(NUM[i], x, yg - hgt * 0.62);

      if (state === 'ok') {
        c.globalAlpha = alpha * 0.4;
        c.fillStyle = hexA(col, 0.35);
        c.fillRect(x - w * 0.1, yg - hgt, w * 0.2, hgt);
      }
      c.restore();
    }
  }

  function paintObstacle(c, o) {
    var k = kAt(o.z);
    var x = W / 2 + o.lane * k;
    var yg = horizon + k;
    var w = 0.19 * k, hgt = 0.235 * k;
    var bob = Math.sin(game.runPhase * 3 + o.phase) * hgt * 0.05;
    var cy = yg - hgt * 0.74 - bob;
    var alpha = clamp((Z_FAR - o.z) / 3.4, 0, 1);
    var t = o.type;

    c.globalAlpha = alpha;

    // shadow on the tarmac
    c.fillStyle = 'rgba(0,0,0,.5)';
    c.beginPath();
    c.ellipse(x, yg - 1, w * 0.56, w * 0.19, 0, 0, 6.2832);
    c.fill();

    // base ring
    var pr = 0.6 + 0.4 * Math.sin(game.runPhase * 6 + o.phase);
    c.strokeStyle = t.c1;
    c.globalAlpha = alpha * 0.32 * pr;
    c.lineWidth = Math.max(1, k * 0.010);
    c.beginPath();
    c.ellipse(x, yg - 1, w * 0.64, w * 0.21, 0, 0, 6.2832);
    c.stroke();
    c.globalAlpha = alpha;

    // holo card
    var r = Math.max(3, w * 0.18);
    roundRect(c, x - w / 2, cy - hgt / 2, w, hgt, r);
    c.fillStyle = 'rgba(8,13,24,.82)';
    c.fill();
    c.lineWidth = Math.max(2.2, k * 0.016);
    c.strokeStyle = hexA(t.c1, 0.14);
    c.stroke();
    c.lineWidth = Math.max(1.2, k * 0.008);
    c.strokeStyle = hexA(t.c1, 0.95);
    c.stroke();

    // glyph
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = Math.round(Math.min(hgt * 1.05, 62)) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    c.fillText(t.glyph, x, cy + hgt * 0.01);
    c.globalAlpha = 1;
  }

  function paintItem(c, it) {
    var k = kAt(it.z);
    var x = W / 2 + it.lane * k;
    var yg = horizon + k;
    var alpha = clamp((Z_FAR - it.z) / 3, 0, 1);
    var bob = Math.sin(game.runPhase * 4 + it.phase) * k * 0.02;
    c.globalAlpha = alpha;

    if (it.kind === 'coin') {
      var r = 0.068 * k;
      var spin = Math.abs(Math.cos(game.runPhase * 4 + it.phase));
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.beginPath(); c.ellipse(x, yg - 1, r * 0.75, r * 0.26, 0, 0, 6.2832); c.fill();
      var cy = yg - r * 0.55 - bob - r * 0.9;
      c.save();
      c.translate(x, cy);
      c.scale(Math.max(0.18, spin), 1);
      c.beginPath(); c.arc(0, 0, r, 0, 6.2832);
      c.fillStyle = '#f5c15a'; c.fill();
      c.lineWidth = Math.max(1, r * 0.16);
      c.strokeStyle = 'rgba(255,246,214,.95)';
      c.stroke();
      c.fillStyle = 'rgba(255,235,170,.55)';
      c.beginPath(); c.arc(0, 0, r * 0.44, 0, 6.2832); c.fill();
      c.restore();
      c.globalAlpha = 1;
      return;
    }

    var w = 0.16 * k;
    var cy2 = yg - w * 1.6 - bob;
    var col = it.kind === 'magnet' ? '#7de3ff' : '#7dffcf';
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.beginPath(); c.ellipse(x, yg - 1, w * 0.5, w * 0.18, 0, 0, 6.2832); c.fill();
    var pg = c.createRadialGradient(x, cy2, w * 0.2, x, cy2, w * 1.5);
    pg.addColorStop(0, hexA(col, 0.4));
    pg.addColorStop(1, hexA(col, 0));
    c.fillStyle = pg;
    c.beginPath(); c.arc(x, cy2, w * 1.5, 0, 6.2832); c.fill();
    roundRect(c, x - w / 2, cy2 - w / 2, w, w, w * 0.28);
    c.fillStyle = hexA(col, 0.22); c.fill();
    c.strokeStyle = col; c.lineWidth = Math.max(1, w * 0.09); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = Math.round(w * 0.72) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    c.fillText(it.kind === 'magnet' ? '🧲' : '🛡️', x, cy2 + w * 0.03);
    c.globalAlpha = 1;
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* the runner — a neon fox seen from behind, scarf trailing */
  function paintFox(c, s, phase, opts) {
    opts = opts || {};
    var rim = opts.rim || '#9af4ff';
    var fur1 = opts.fur1 || '#3d517c';
    var fur2 = opts.fur2 || '#1a2338';
    var scarf = opts.scarf || '#ff7a9c';
    var gold = opts.gold;

    var bob = Math.sin(phase * 7.5) * s * 0.022;
    c.save();
    c.translate(0, bob);

    // tail
    var wag = Math.sin(phase * 5.4) * s * 0.13;
    var tg = c.createLinearGradient(-s * 0.62, -s * 1.0, 0, -s * 0.4);
    tg.addColorStop(0, '#f4f9ff');
    tg.addColorStop(0.40, '#cfdcf5');
    tg.addColorStop(0.62, fur1);
    tg.addColorStop(1, fur2);
    c.beginPath();
    c.moveTo(-s * 0.08, -s * 0.44);
    c.bezierCurveTo(-s * 0.40, -s * 0.44, -s * 0.62, -s * 0.68 + wag, -s * 0.55, -s * 1.0 + wag);
    c.bezierCurveTo(-s * 0.36, -s * 0.82 + wag * 0.6, -s * 0.16, -s * 0.62, -s * 0.01, -s * 0.58);
    c.closePath();
    c.fillStyle = tg;
    c.fill();
    c.strokeStyle = rim;
    c.globalAlpha = 0.30;
    c.lineWidth = Math.max(1, s * 0.01);
    c.stroke();
    c.globalAlpha = 1;

    // legs
    var sw = Math.sin(phase * 7.5);
    c.fillStyle = fur2;
    c.beginPath(); c.ellipse(-s * 0.11, -s * 0.10 + Math.max(0, sw) * s * 0.05, s * 0.072, s * 0.13, 0, 0, 6.2832); c.fill();
    c.beginPath(); c.ellipse(s * 0.11, -s * 0.10 + Math.max(0, -sw) * s * 0.05, s * 0.072, s * 0.13, 0, 0, 6.2832); c.fill();

    // arms
    c.fillStyle = fur1;
    c.beginPath(); c.ellipse(-s * 0.235, -s * 0.46 - sw * s * 0.03, s * 0.058, s * 0.11, 0.25, 0, 6.2832); c.fill();
    c.beginPath(); c.ellipse(s * 0.235, -s * 0.46 + sw * s * 0.03, s * 0.058, s * 0.11, -0.25, 0, 6.2832); c.fill();

    // body
    var bg = c.createLinearGradient(-s * 0.2, -s * 0.75, s * 0.2, -s * 0.15);
    bg.addColorStop(0, fur1);
    bg.addColorStop(0.6, '#2a3857');
    bg.addColorStop(1, fur2);
    c.beginPath();
    c.ellipse(0, -s * 0.43, s * 0.225, s * 0.295, 0, 0, 6.2832);
    c.fillStyle = bg;
    c.fill();
    c.strokeStyle = rim;
    c.globalAlpha = 0.35;
    c.lineWidth = Math.max(1, s * 0.012);
    c.stroke();
    c.globalAlpha = 1;

    // backpack with a glowing page
    roundRect(c, -s * 0.145, -s * 0.62, s * 0.29, s * 0.30, s * 0.07);
    c.fillStyle = '#1b2a48';
    c.fill();
    c.strokeStyle = gold || 'rgba(139,123,255,.9)';
    c.lineWidth = Math.max(1, s * 0.011);
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,.9)';
    roundRect(c, -s * 0.075, -s * 0.575, s * 0.15, s * 0.17, s * 0.02);
    c.fill();
    c.fillStyle = 'rgba(120,170,255,.55)';
    for (var i = 0; i < 3; i++) c.fillRect(-s * 0.055, -s * 0.53 + i * s * 0.043, s * 0.105, s * 0.012);

    // scarf band + trailing end
    c.fillStyle = scarf;
    c.beginPath();
    c.ellipse(0, -s * 0.675, s * 0.175, s * 0.055, 0, 0, 6.2832);
    c.fill();
    c.beginPath();
    c.moveTo(s * 0.10, -s * 0.675);
    c.bezierCurveTo(s * 0.30, -s * 0.70 + wag * 0.4, s * 0.42, -s * 0.55 + wag * 0.8, s * 0.34, -s * 0.36 + wag);
    c.bezierCurveTo(s * 0.26, -s * 0.48, s * 0.16, -s * 0.60, s * 0.06, -s * 0.63);
    c.closePath();
    c.fill();

    // head
    var hg = c.createLinearGradient(-s * 0.16, -s * 1.02, s * 0.16, -s * 0.72);
    hg.addColorStop(0, '#44598a');
    hg.addColorStop(1, '#232f4c');
    c.beginPath();
    c.arc(0, -s * 0.855, s * 0.19, 0, 6.2832);
    c.fillStyle = hg;
    c.fill();
    c.strokeStyle = rim;
    c.globalAlpha = 0.45;
    c.lineWidth = Math.max(1, s * 0.012);
    c.stroke();
    c.globalAlpha = 1;

    // ears
    c.fillStyle = '#33456e';
    [-1, 1].forEach(function (sgn) {
      c.beginPath();
      c.moveTo(sgn * s * 0.055, -s * 0.985);
      c.lineTo(sgn * s * 0.155, -s * 1.10);
      c.lineTo(sgn * s * 0.175, -s * 0.925);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255,154,181,.55)';
      c.beginPath();
      c.moveTo(sgn * s * 0.085, -s * 0.99);
      c.lineTo(sgn * s * 0.145, -s * 1.065);
      c.lineTo(sgn * s * 0.152, -s * 0.955);
      c.closePath();
      c.fill();
      c.fillStyle = '#33456e';
    });

    // rim light
    c.strokeStyle = rim;
    c.globalAlpha = 0.65;
    c.lineWidth = Math.max(1.2, s * 0.016);
    c.beginPath();
    c.arc(0, -s * 0.855, s * 0.19, Math.PI * 0.95, Math.PI * 1.55);
    c.stroke();
    c.globalAlpha = 1;
    c.restore();
  }

  function paintPlayer(c) {
    var x = W / 2 + game.lane * PX;
    var y = yPlayer;
    var s = PX * 0.25;
    var fever = game.fever > 0;

    // ground shadow
    c.fillStyle = 'rgba(0,0,0,.55)';
    c.beginPath();
    c.ellipse(x, y + s * 0.03, s * 0.33, s * 0.09, 0, 0, 6.2832);
    c.fill();

    // glow pool
    var g = c.createRadialGradient(x, y - s * 0.25, 2, x, y - s * 0.25, s * 0.95);
    g.addColorStop(0, fever ? 'rgba(245,193,90,.35)' : 'rgba(79,227,255,.30)');
    g.addColorStop(1, 'rgba(79,227,255,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y - s * 0.25, s * 0.95, 0, 6.2832); c.fill();

    // dash ghosts
    if (game.dashT > 0) {
      for (var i = 1; i <= 3; i++) {
        c.globalAlpha = 0.16 * (1 - i / 4);
        c.save();
        c.translate(x, y + i * s * 0.05);
        c.scale(1 - i * 0.04, 1 - i * 0.04);
        paintFox(c, s, game.runPhase - i * 0.06, { rim: '#9af4ff' });
        c.restore();
      }
      c.globalAlpha = 1;
    }

    c.save();
    c.translate(x, y);
    c.rotate(game.lean * 0.9);
    paintFox(c, s, game.runPhase, fever ? { rim: '#ffe1a0', scarf: '#ffd76a', gold: 'rgba(245,193,90,.95)' } : {});
    c.restore();

    // magnet field
    if (game.magnet > 0) {
      c.strokeStyle = 'rgba(125,227,255,' + (0.25 + 0.15 * Math.sin(game.runPhase * 8)) + ')';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(x, y - s * 0.35, s * 0.52, s * 0.62, 0, 0, 6.2832);
      c.stroke();
    }

    // shield bubble
    if (game.shield > 0) {
      var pulse = 0.35 + 0.2 * Math.sin(game.runPhase * 9);
      var fade = game.shield < 1.4 ? (Math.sin(game.runPhase * 22) * 0.5 + 0.5) * 0.6 + 0.4 : 1;
      var sg = c.createRadialGradient(x, y - s * 0.5, s * 0.2, x, y - s * 0.5, s * 0.72);
      sg.addColorStop(0, 'rgba(125,255,207,0)');
      sg.addColorStop(0.72, 'rgba(125,255,207,.10)');
      sg.addColorStop(1, 'rgba(125,255,207,' + (pulse * fade) + ')');
      c.fillStyle = sg;
      c.beginPath(); c.arc(x, y - s * 0.5, s * 0.72, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(125,255,207,' + (0.55 * fade) + ')';
      c.lineWidth = 2;
      c.beginPath(); c.arc(x, y - s * 0.5, s * 0.7, 0, 6.2832); c.stroke();
      // rotating arcs
      c.strokeStyle = 'rgba(255,255,255,' + (0.5 * fade) + ')';
      c.lineWidth = 2.4;
      for (var a = 0; a < 3; a++) {
        var st = game.runPhase * 2 + a * 2.09;
        c.beginPath(); c.arc(x, y - s * 0.5, s * 0.7, st, st + 0.5); c.stroke();
      }
    }
  }

  function paintFx(c) {
    // sparks
    for (var i = 0; i < game.parts.length; i++) {
      var p = game.parts[i];
      if (p.world) continue;
      var a = clamp(p.life / p.max, 0, 1);
      c.globalAlpha = a;
      c.fillStyle = p.color;
      c.beginPath();
      c.arc(p.x, p.y, p.size * (0.5 + a * 0.7), 0, 6.2832);
      c.fill();
    }
    c.globalAlpha = 1;

    // floating labels
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (var j = 0; j < game.pops.length; j++) {
      var q = game.pops[j];
      var al = clamp(q.life / q.max, 0, 1);
      c.globalAlpha = al;
      c.fillStyle = q.color;
      c.font = '700 ' + Math.round(PX * 0.05) + 'px Rajdhani, sans-serif';
      c.fillText(q.text, q.x, q.y);
    }
    c.globalAlpha = 1;

    // speed streaks
    var spd = game.state === 'play' ? game.speed : 0;
    if (spd > 6 || game.fever > 0 || game.dashT > 0) {
      var n = game.fever > 0 ? 16 : 8;
      c.strokeStyle = 'rgba(180,240,255,' + (game.fever > 0 ? 0.30 : 0.18) + ')';
      c.lineWidth = 1.4;
      for (var s = 0; s < n; s++) {
        var t = (game.runPhase * 2.2 + s * 0.37) % 1;
        var lx = s % 2 ? W * (0.03 + 0.09 * ((s * 7) % 5) / 5) : W * (0.88 + 0.09 * ((s * 3) % 5) / 5);
        var ly = horizon + (H - horizon) * (0.15 + t * 0.95);
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(lx, ly + 34 + t * 46);
        c.stroke();
      }
    }

    // fever tint
    if (game.fever > 0) {
      c.fillStyle = G.fever;
      c.fillRect(0, 0, W, H);
    }

    // quiz boost tint
    if (game.boostT > 0) {
      var ba = Math.min(1, game.boostT / 0.6) * 0.15;
      c.fillStyle = 'rgba(245,193,90,' + ba.toFixed(3) + ')';
      c.fillRect(0, 0, W, H);
    }

    // hit flash
    if (flash > 0.01) {
      c.fillStyle = 'rgba(' + flashColor + ',' + (flash * 0.42).toFixed(3) + ')';
      c.fillRect(0, 0, W, H);
    }

    // vignette
    c.fillStyle = G.vignette;
    c.fillRect(0, 0, W, H);
  }

  function render() {
    if (!ctx || !game) return;
    var c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (shake > 0.4) {
      c.translate(rnd(-shake, shake), rnd(-shake, shake));
    }
    paintSky(c);
    paintGround(c);
    paintRoad(c);
    paintGateLane(c);
    paintGate(c);

    var ents = [];
    for (var i = 0; i < game.obs.length; i++) ents.push(game.obs[i]);
    for (var j = 0; j < game.items.length; j++) if (!game.items[j].taken) ents.push(game.items[j]);
    ents.sort(function (a, b) { return b.z - a.z; });

    var drewPlayer = false;
    for (var e = 0; e < ents.length; e++) {
      var o = ents[e];
      if (!drewPlayer && o.z < Z_PLAYER) { paintPlayer(c); drewPlayer = true; }
      if (o.kind === 'obs') paintObstacle(c, o); else paintItem(c, o);
    }
    if (!drewPlayer) paintPlayer(c);

    paintFx(c);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    updateHud();
  }

  function updateHud() {
    if (!game) return;
    var sc = Math.round(game.score);
    if (lastHud.score !== sc) { ui.score.textContent = fmt(sc); lastHud.score = sc; }
    var combo = Math.floor(game.combo);
    if (lastHud.combo !== combo) {
      if (combo >= 2 && game.fever <= 0) {
        ui.combo.classList.add('show');
        ui.combo.querySelector('b').textContent = 'x' + combo;
      } else ui.combo.classList.remove('show');
      lastHud.combo = combo;
    }
    var fever = game.fever > 0;
    if (lastHud.fever !== fever) {
      ui.fever.classList.toggle('show', fever);
      lastHud.fever = fever;
    }
    if (fever) ui.fever.querySelector('i').style.width = (game.fever / 7.2 * 100).toFixed(1) + '%';
    var boost = game.boostT > 0 && !fever;
    if (lastHud.boost !== boost) {
      if (ui.boost) ui.boost.classList.toggle('show', boost);
      lastHud.boost = boost;
    }
    if (boost && ui.boost) ui.boost.querySelector('i').style.width = (game.boostT / 2 * 100).toFixed(1) + '%';
  }

  function loop(ts) {
    raf = requestAnimationFrame(loop);
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    step(dt);
    render();
  }

  /* ------------------------------------------------------------------ */
  /* input                                                               */
  /* ------------------------------------------------------------------ */
  function onKey(e) {
    if (!open) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); moveLane(-1); return; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); moveLane(1); return; }
    if (k === ' ' || k === 'Spacebar') {
      e.preventDefault();
      if (game && game.state === 'play') { dash(); return; }
      if (game && game.state === 'count') return;
      var btn = ui.ready.classList.contains('show') ? ui.readyIn.querySelector('#dPlay')
        : (ui.over.classList.contains('show') ? ui.overIn.querySelector('#dAgain') : null);
      if (btn) btn.click();
      return;
    }
    if (k === 'Escape') { e.preventDefault(); togglePause(); return; }
    if (k === 'Enter') {
      var b = ui.ready.classList.contains('show') ? ui.readyIn.querySelector('#dPlay')
        : (ui.over.classList.contains('show') ? ui.overIn.querySelector('#dAgain') : null);
      if (b) { e.preventDefault(); b.click(); }
    }
  }

  var ptr = null;
  function onPointerDown(e) {
    if (!game) return;
    if (game.state !== 'play') return;
    ptr = { x: e.clientX, y: e.clientY, t: Date.now(), used: false };
  }
  function onPointerUp(e) {
    if (!game || !ptr || game.state !== 'play') { ptr = null; return; }
    var dx = e.clientX - ptr.x, dy = e.clientY - ptr.y;
    var dt = Date.now() - ptr.t;
    ptr = null;
    if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy) * 0.7) { moveLane(dx > 0 ? 1 : -1); return; }
    if (dy < -34 && Math.abs(dx) < 40) { dash(); return; }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 400) {
      var rect = canvas.getBoundingClientRect();
      var rel = (e.clientX - rect.left) / rect.width;
      if (rel < 0.42) moveLane(-1);
      else if (rel > 0.58) moveLane(1);
      else dash();
    }
  }

  function togglePause() {
    if (!game) return;
    if (game.state === 'play') {
      game.state = 'paused';
      ui.paused.classList.add('show');
      Sound.tone(320, 0.1, 'sine', 0.04);
    } else if (game.state === 'paused') {
      game.state = 'play';
      ui.paused.classList.remove('show');
      Sound.tone(520, 0.1, 'sine', 0.04);
    }
  }

  function onResize() { if (open) layout(); }
  function onVis() {
    if (open && document.visibilityState === 'hidden' && game && game.state === 'play') togglePause();
  }

  function bind() {
    document.addEventListener('keydown', onKey);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', function () { ptr = null; });

    ui.dash.addEventListener('pointerdown', function (e) { e.preventDefault(); dash(); });
    ui.pause.addEventListener('click', function () { togglePause(); });
    ui.mute.addEventListener('click', function () {
      Sound.muted = !Sound.muted;
      if (cfg && cfg.onSound) cfg.onSound(Sound.muted);
      updateWallet();
      Sound.ui();
    });
    ui.paused.querySelector('#dResume').addEventListener('click', togglePause);
    ui.paused.querySelector('#dQuit').addEventListener('click', function () {
      // the run is already paid for; leaving keeps the score so far
      game.state = 'play';
      finishRun();
    });
    global.addEventListener('resize', onResize);
    global.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVis);
  }

  /* ------------------------------------------------------------------ */
  /* preview art for the games hub card                                  */
  /* ------------------------------------------------------------------ */
  function preview(cv, tries) {
    if (!cv) return;
    var rect = cv.getBoundingClientRect();
    if (rect.width < 40) {
      // the games tab is still hidden — try again once it is painted
      if ((tries || 0) < 8) requestAnimationFrame(function () { preview(cv, (tries || 0) + 1); });
      return;
    }
    var w = Math.round(rect.width), hh = Math.round(rect.height);
    var d = Math.min(2, global.devicePixelRatio || 1);
    cv.width = w * d; cv.height = hh * d;
    var c = cv.getContext('2d');
    c.setTransform(d, 0, 0, d, 0, 0);
    var hz = hh * 0.46, cx = w * 0.70, u = hh;

    c.fillStyle = '#070b14';
    c.fillRect(0, 0, w, hh);
    var sky = c.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#080e1c');
    sky.addColorStop(1, 'rgba(60,180,220,.34)');
    c.fillStyle = sky; c.fillRect(0, 0, w, hz);
    var halo = c.createRadialGradient(cx, hz, 2, cx, hz, w * 0.40);
    halo.addColorStop(0, 'rgba(79,227,255,.30)');
    halo.addColorStop(1, 'rgba(79,227,255,0)');
    c.fillStyle = halo; c.fillRect(0, 0, w, hh);

    // road
    c.beginPath();
    c.moveTo(cx, hz);
    c.lineTo(cx + u * 0.62, hh);
    c.lineTo(cx - u * 0.62, hh);
    c.closePath();
    var rg = c.createLinearGradient(0, hz, 0, hh);
    rg.addColorStop(0, 'rgba(18,30,52,.95)');
    rg.addColorStop(1, '#0b1222');
    c.fillStyle = rg; c.fill();

    // rails + lane lines
    c.strokeStyle = 'rgba(79,227,255,.55)';
    c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(cx, hz); c.lineTo(cx + u * 0.62, hh); c.stroke();
    c.beginPath(); c.moveTo(cx, hz); c.lineTo(cx - u * 0.62, hh); c.stroke();
    c.strokeStyle = 'rgba(154,244,255,.18)';
    c.lineWidth = 1;
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      c.beginPath();
      c.moveTo(cx + s2 * u * 0.006, hz);
      c.lineTo(cx + s2 * u * 0.30, hh);
      c.stroke();
    }

    // obstacle panels
    [[-0.34, 0.34, '📱', '#ff9ab5'], [0.34, 0.20, '😴', '#b39bff']].forEach(function (o) {
      var x = cx + o[0] * u, y = hz + (hh - hz) * o[1];
      var sz = u * 0.26;
      c.fillStyle = 'rgba(9,14,26,.85)';
      roundRect(c, x - sz / 2, y - sz / 2, sz, sz, sz * 0.26);
      c.fill();
      c.strokeStyle = o[3]; c.lineWidth = 1.2; c.stroke();
      c.font = Math.round(sz * 0.58) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(o[2], x, y + 1);
    });

    // coin trail
    for (var i = 0; i < 3; i++) {
      var cy = hz + (hh - hz) * (0.18 + i * 0.26);
      var r = u * (0.026 + i * 0.012);
      c.fillStyle = '#f5c15a';
      c.beginPath(); c.arc(cx - u * 0.14 - i * u * 0.03, cy, r, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(255,246,214,.75)'; c.lineWidth = 1; c.stroke();
    }

    // runner
    c.save();
    c.translate(cx, hh * 1.04);
    paintFox(c, u * 0.60, 0.4, {});
    c.restore();

    // keep the card copy readable on the left
    var fade = c.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, 'rgba(9,14,24,.97)');
    fade.addColorStop(0.42, 'rgba(9,14,24,.80)');
    fade.addColorStop(0.66, 'rgba(9,14,24,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, w, hh);
    var fade2 = c.createLinearGradient(0, hh * 0.66, 0, hh);
    fade2.addColorStop(0, 'rgba(9,14,24,0)');
    fade2.addColorStop(1, 'rgba(9,14,24,.55)');
    c.fillStyle = fade2;
    c.fillRect(0, 0, w, hh);
  }

  /* ------------------------------------------------------------------ */
  /* public API                                                          */
  /* ------------------------------------------------------------------ */
  function openGame(opts) {
    cfg = opts || {};
    Sound.muted = !!cfg.muted;
    if (open) { readyCard(); return; }
    open = true;
    document.body.classList.add('dodge-open');
    build();
    bind();
    game = newGame();
    game.state = 'ready';
    game.speed = 4.2;
    ui.ready.classList.add('show');
    updateWallet();
    readyCard();
    var d = cfg.status ? cfg.status() : {};
    Sound.muted = !!d.muted;
    lastTs = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function close() {
    open = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    document.removeEventListener('keydown', onKey);
    global.removeEventListener('resize', onResize);
    global.removeEventListener('orientationchange', onResize);
    document.removeEventListener('visibilitychange', onVis);
    document.body.classList.remove('dodge-open');
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null; stage = null; canvas = null; ctx = null; game = null;
    lastHud = {};
    cfg = null;
  }

  global.DODGE = {
    open: openGame,
    close: close,
    isOpen: function () { return open; },
    preview: preview,
    COST: COST
  };
})(window);
