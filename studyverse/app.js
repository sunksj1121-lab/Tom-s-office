/* ==========================================================================
   STUDYVERSE — Phase 1 & 2
   Real study time  →  coins · XP · energy  →  one persistent world
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* utils                                                               */
  /* ------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmt = (n) => Math.round(n).toLocaleString('ko-KR');

  const APP_VERSION = '0.4.3';
  const STORE_KEY = 'studyverse.v1';
  const WEEK_LABELS = ['월', '화', '수', '목', '금', '토', '일'];

  function dayKey(ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function weekStartDate(ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    d.setHours(0, 0, 0, 0);
    const dow = (d.getDay() + 6) % 7; // Mon = 0
    d.setDate(d.getDate() - dow);
    return d;
  }
  function weekKey(ts) { return 'W' + dayKey(weekStartDate(ts).getTime()); }
  function hhmm(ts) {
    const d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function mmss(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function humanDur(sec) {
    if (sec < 60) return Math.max(0, Math.round(sec)) + '초';
    const m = Math.round(sec / 60);
    if (m < 60) return m + '분';
    const h = Math.floor(m / 60), r = m % 60;
    return r ? h + '시간 ' + r + '분' : h + '시간';
  }
  function uid() {
    return 's_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function vibrate(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* sound                                                               */
  /* ------------------------------------------------------------------ */
  const Sfx = {
    ctx: null,
    enabled: true,
    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
      return this.ctx;
    },
    tone(freq, dur, type, gain, delay, glideTo) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.07, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    },
    noise(dur, gain) {
      const ctx = this.ensure();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = gain || 0.05;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1800;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
    },
    click() { this.tone(660, 0.05, 'triangle', 0.035); },
    nav() { this.tone(420, 0.07, 'sine', 0.04); this.tone(620, 0.06, 'sine', 0.03, 0.05); },
    start() { this.tone(392, 0.1, 'sine', 0.06); this.tone(587, 0.16, 'sine', 0.055, 0.09); },
    pause() { this.tone(330, 0.12, 'sine', 0.05); },
    resume() { this.tone(494, 0.1, 'sine', 0.05); this.tone(660, 0.1, 'sine', 0.045, 0.09); },
    complete() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.34, 'sine', 0.055, i * 0.085));
      this.noise(0.25, 0.02);
    },
    claim() {
      this.tone(880, 0.08, 'triangle', 0.05);
      this.tone(1174.7, 0.12, 'triangle', 0.045, 0.07);
      this.tone(1567.98, 0.22, 'sine', 0.035, 0.15);
    },
    level() {
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.05, i * 0.1));
    },
    error() { this.tone(180, 0.18, 'square', 0.03, 0, 120); }
  };

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  const DEFAULT_SUBJECTS = [
    { id: 'math', name: '수학', color: 'math' },
    { id: 'eng', name: '영어', color: 'eng' },
    { id: 'chn', name: '중국어', color: 'chn' },
    { id: 'his', name: '역사', color: 'his' },
    { id: 'sci', name: '과학', color: 'sci' }
  ];

  function defaults() {
    return {
      v: 1,
      createdAt: Date.now(),
      profile: {
        name: '상중',
        avatar: '🦊',
        level: 1,
        xp: 0,
        totalXp: 0,
        coins: 50,
        energy: 50
      },
      settings: {
        dailyGoal: 120,
        weeklyGoal: 600,
        energyMax: 60,
        sound: true,
        dailyBonusCoins: 50,
        dailyBonusXp: 50,
        dailyBonusEnergy: 20,
        weeklyBonusCoins: 150,
        weeklyBonusXp: 150,
        weeklyBonusEnergy: 40,
        rw25: { c: 25, x: 25, e: 10 },
        rw50: { c: 55, x: 55, e: 25 },
        minSessionSec: 60,
        overflowCoinPerMin: 1,
        overflowXpPerMin: 1,
        overflowEnergyPer10: 1
      },
      subjects: DEFAULT_SUBJECTS.slice(),
      activeSubject: 'math',
      sessions: [],
      timer: null,
      claims: { daily: {}, weekly: {}, missions: {} },
      game: {
        best: 0, plays: 0, coinsEarned: 0, xpEarned: 0,
        freeDay: null, freeCount: 0, launchBonus: false, lastPlayed: 0
      },
      meta: { firstRunDone: true }
    };
  }

  let storageOK = true;
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaults();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return defaults();
      return migrate(parsed);
    } catch (e) {
      storageOK = false;
      console.warn('STUDYVERSE: storage read failed', e);
      return defaults();
    }
  }
  function migrate(s) {
    const d = defaults();
    const out = Object.assign(d, s);
    out.profile = Object.assign(d.profile, s.profile || {});
    out.settings = Object.assign(d.settings, s.settings || {});
    out.settings.rw25 = Object.assign(d.settings.rw25, (s.settings || {}).rw25 || {});
    out.settings.rw50 = Object.assign(d.settings.rw50, (s.settings || {}).rw50 || {});
    out.claims = Object.assign({ daily: {}, weekly: {}, missions: {} }, s.claims || {});
    out.subjects = Array.isArray(s.subjects) && s.subjects.length ? s.subjects : d.subjects;
    out.sessions = Array.isArray(s.sessions) ? s.sessions : [];
    out.game = Object.assign(d.game, s.game || {});
    out.v = 1;
    return out;
  }
  let state = load();

  let saveTimer = null;
  function save(now) {
    if (now) {
      clearTimeout(saveTimer); saveTimer = null;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { storageOK = false; }
      return;
    }
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; save(true); }, 400);
  }
  window.addEventListener('pagehide', function () { save(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') save(true);
  });

  /* ------------------------------------------------------------------ */
  /* economy                                                             */
  /* ------------------------------------------------------------------ */
  function needXp(level) { return 100 + (level - 1) * 50; }

  function rankTitle(lvl) {
    if (lvl >= 30) return 'STUDYVERSE 마스터';
    if (lvl >= 22) return '차원의 현자';
    if (lvl >= 16) return '별의 항해자';
    if (lvl >= 11) return '지식의 수집가';
    if (lvl >= 6) return '새벽의 탐구자';
    if (lvl >= 3) return '열공의 견습생';
    return '입문 학도';
  }

  // Verified reward calculation — single source of truth (also printed in the UI).
  function calcReward(sec) {
    const s = state.settings;
    const min = Math.floor(sec / 60);
    if (sec < s.minSessionSec) {
      return { coins: 0, xp: 0, energy: 0, tier: 'none', min: min, overflow: 0 };
    }
    let coins, xp, energy, tier, base;
    if (min >= 50) {
      base = s.rw50; tier = 'deep';
    } else if (min >= 25) {
      base = s.rw25; tier = 'focus';
    } else {
      base = { c: min, x: min, e: 0 }; tier = 'light';
    }
    const overflow = base === s.rw50 ? Math.max(0, min - 50)
      : base === s.rw25 ? Math.max(0, min - 25) : 0;
    coins = base.c + overflow * s.overflowCoinPerMin;
    xp = base.x + overflow * s.overflowXpPerMin;
    energy = base.e + Math.floor(overflow / 10) * s.overflowEnergyPer10;
    return { coins: Math.round(coins), xp: Math.round(xp), energy: Math.round(energy), tier: tier, min: min, overflow: overflow };
  }

  function grantRewards(r) {
    const p = state.profile;
    p.coins = Math.max(0, p.coins + (r.coins || 0));
    const xp = r.xp || 0;
    p.totalXp += xp;
    p.xp += xp;
    let gained = 0;
    let guard = 0;
    while (p.xp >= needXp(p.level) && guard++ < 200) {
      p.xp -= needXp(p.level);
      p.level += 1;
      gained += 1;
    }
    const maxE = state.settings.energyMax;
    p.energy = clamp(p.energy + (r.energy || 0), 0, maxE);
    return gained;
  }

  /* ------------------------------------------------------------------ */
  /* dodge runner — economy bridge (Phase 4)                             */
  /* ------------------------------------------------------------------ */
  const DODGE_COST = 5;
  const DODGE_LAUNCH_BONUS = 30;

  function gameData() {
    if (!state.game || typeof state.game !== 'object') state.game = {};
    const g = state.game;
    if (typeof g.best !== 'number') g.best = 0;
    if (typeof g.plays !== 'number') g.plays = 0;
    if (typeof g.freeCount !== 'number') g.freeCount = 0;
    if (g.freeDay === undefined) g.freeDay = null;
    if (g.launchBonus === undefined) g.launchBonus = false;
    return g;
  }

  function dodgeStatus() {
    const g = gameData();
    return {
      best: g.best,
      plays: g.plays,
      energy: state.profile.energy,
      coins: state.profile.coins,
      cost: DODGE_COST,
      freeLeft: g.freeDay === dayKey() ? 0 : 1,
      launchBonus: !!g.launchBonus,
      muted: !state.settings.sound
    };
  }

  // 1) pay energy → 2) one-time launch bonus (only when short) → 3) one free run per day
  function dodgeDeduct() {
    const g = gameData(), p = state.profile;
    if (p.energy >= DODGE_COST) {
      p.energy -= DODGE_COST;
      save(true);
      return { ok: true, via: 'energy' };
    }
    if (!g.launchBonus) {
      const add = Math.min(DODGE_LAUNCH_BONUS, Math.max(0, state.settings.energyMax - p.energy));
      p.energy += add;
      g.launchBonus = true;
      p.energy = Math.max(0, p.energy - DODGE_COST);
      save(true);
      renderAll();
      toast('🎁 런칭 보너스 +' + add + ' 에너지 · 바로 플레이!', 'gold', 3200);
      return { ok: true, via: 'bonus', bonus: add };
    }
    if (g.freeDay !== dayKey()) {
      g.freeDay = dayKey();
      g.freeCount += 1;
      save(true);
      renderAll();
      toast('오늘의 무료 플레이 1회 사용', 'good', 2400);
      return { ok: true, via: 'free' };
    }
    return { ok: false, message: '⚡ 에너지가 부족합니다. STUDY 탭에서 타이머를 돌려 에너지를 모아 보세요.' };
  }

  function dodgeFinish(res) {
    const g = gameData(), p = state.profile;
    const score = Math.max(0, Math.round(res.score || 0));
    g.plays += 1;
    g.lastPlayed = Date.now();
    const newBest = score > g.best;
    if (newBest) g.best = score;
    const coins = clamp(Math.round((res.coins || 0) + score / 120), 0, 60);
    const xp = clamp(Math.round(score / 60) + (res.feverSec >= 4 ? 2 : 0), 0, 25);
    const levels = grantRewards({ coins: coins, xp: xp, energy: 0 });
    pendingLevel += levels;
    g.coinsEarned = (g.coinsEarned || 0) + coins;
    g.xpEarned = (g.xpEarned || 0) + xp;
    save(true);
    renderAll();
    return { coins: coins, xp: xp, best: g.best, newBest: newBest, energy: p.energy, levelUps: levels, level: p.level };
  }

  function openDodge() {
    if (!window.DODGE) { toast('게임 모듈을 불러오지 못했습니다', 'bad'); return; }
    gameData();
    Sfx.click();
    window.DODGE.open({
      status: dodgeStatus,
      muted: !state.settings.sound,
      onDeduct: dodgeDeduct,
      onFinish: dodgeFinish,
      onSound: function (muted) {
        state.settings.sound = !muted;
        Sfx.enabled = !muted;
        save(true);
        renderChrome();
      },
      onExit: function () {
        renderAll();
        if (pendingLevel > 0) { const lv = pendingLevel; pendingLevel = 0; showLevelUp(lv); }
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* derived stats                                                       */
  /* ------------------------------------------------------------------ */
  const verifiedSessions = () => state.sessions.filter(function (s) { return s.verified; });

  function sessionsOn(key) {
    return verifiedSessions().filter(function (s) { return dayKey(s.end) === key; });
  }
  function minutesOn(key) {
    return Math.round(sessionsOn(key).reduce(function (a, s) { return a + s.sec; }, 0) / 60);
  }
  function weekSessions(ts) {
    const start = weekStartDate(ts).getTime();
    const end = start + 7 * 864e5;
    return verifiedSessions().filter(function (s) { return s.end >= start && s.end < end; });
  }
  function weekMinutes(ts) {
    return Math.round(weekSessions(ts).reduce(function (a, s) { return a + s.sec; }, 0) / 60);
  }
  function calcStreak() {
    const days = {};
    verifiedSessions().forEach(function (s) { days[dayKey(s.end)] = true; });
    let d = new Date();
    if (!days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days[dayKey(d.getTime())] && n < 3650) {
      n++; d.setDate(d.getDate() - 1);
    }
    return n;
  }
  function subjectById(id) {
    return state.subjects.find(function (s) { return s.id === id; }) || { id: id, name: id, color: 'custom' };
  }
  function subjectColor(id) {
    const s = subjectById(id);
    const map = { math: '#4fe3ff', eng: '#8b7bff', chn: '#ff7a9c', his: '#f5c15a', sci: '#35e0a1', custom: '#9fb2d6' };
    return map[s.color] || '#9fb2d6';
  }

  function dailyClaimed() { return !!state.claims.daily[dayKey()]; }
  function weeklyClaimed() { return !!state.claims.weekly[weekKey()]; }
  function missionClaimed(id) {
    const d = state.claims.missions[dayKey()];
    return !!(d && d[id]);
  }

  const MISSIONS = [
    {
      id: 'm1', icon: '⏱️', title: '25분 이상 집중 1회', unit: '회',
      desc: '검증된 집중 세션', reward: { c: 10, x: 10 },
      get() {
        const n = sessionsOn(dayKey()).filter(function (s) { return s.sec >= 25 * 60; }).length;
        return { cur: Math.min(n, 1), goal: 1, done: n >= 1 };
      }
    },
    {
      id: 'm2', icon: '📚', title: '서로 다른 2과목 공부', unit: '과목',
      desc: '오늘의 과목 다양성', reward: { c: 15, x: 15 },
      get() {
        const set = {};
        sessionsOn(dayKey()).forEach(function (s) { set[s.subject] = true; });
        const n = Object.keys(set).length;
        return { cur: Math.min(n, 2), goal: 2, done: n >= 2 };
      }
    },
    {
      id: 'm3', icon: '🎯', title: '일일 목표 60% 달성', unit: '분',
      desc: '목표 페이스 유지', reward: { c: 20, x: 20 },
      get() {
        const goal = Math.max(1, state.settings.dailyGoal);
        const need = Math.ceil(goal * 0.6);
        const today = minutesOn(dayKey());
        return { cur: Math.min(today, need), goal: need, done: today >= need };
      }
    }
  ];

  const ACHIEVEMENTS = [
    { id: 'first', em: '🌱', name: '첫 걸음', goal: 1, unit: '세션', get: function () { return verifiedSessions().length; } },
    { id: 'ten', em: '🔥', name: '10세션', goal: 10, unit: '세션', get: function () { return verifiedSessions().length; } },
    { id: 'tenh', em: '📖', name: '누적 10시간', goal: 600, unit: '분', get: function () { return Math.round(verifiedSessions().reduce(function (a, s) { return a + s.sec; }, 0) / 60); } },
    { id: 'deep', em: '⚡', name: '딥포커스 5회', goal: 5, unit: '회', get: function () { return verifiedSessions().filter(function (s) { return s.sec >= 50 * 60; }).length; } },
    { id: 'streak3', em: '🕯️', name: '3일 연속', goal: 3, unit: '일', get: function () { return calcStreak(); } },
    { id: 'streak7', em: '🏅', name: '7일 연속', goal: 7, unit: '일', get: function () { return calcStreak(); } },
    { id: 'lvl5', em: '💠', name: '레벨 5', goal: 5, unit: 'LV', get: function () { return state.profile.level; } },
    { id: 'week', em: '👑', name: '주간 목표', goal: 1, unit: '회', get: function () { return Object.keys(state.claims.weekly).length; } }
  ];

  /* ------------------------------------------------------------------ */
  /* toast / modal / particles                                           */
  /* ------------------------------------------------------------------ */
  let toastSeq = 0;
  function toast(msg, kind, ms) {
    const wrap = $('toasts');
    if (!wrap) return;
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    t.dataset.id = 't' + (++toastSeq);
    wrap.appendChild(t);
    while (wrap.children.length > 3) wrap.removeChild(wrap.firstChild);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 320);
    }, ms || 2600);
  }

  function sparkle(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('i');
      p.className = 'spark';
      const ang = Math.random() * Math.PI * 2;
      const dist = 34 + Math.random() * 46;
      p.style.left = (cx - 3) + 'px';
      p.style.top = (cy - 3) + 'px';
      p.style.background = ['#f5c15a', '#4fe3ff', '#35e0a1', '#ffffff'][i % 4];
      p.style.boxShadow = '0 0 8px currentColor';
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      document.body.appendChild(p);
      setTimeout(function () { p.remove(); }, 1050);
    }
  }

  let pendingLevel = 0;

  function showLevelUp(n) {
    const lv = state.profile.level;
    $('levelTitle').textContent = 'LEVEL ' + lv;
    $('levelSub').textContent = rankTitle(lv) + ' · 새로운 단계에 진입했습니다';
    $('levelDetail').innerHTML = '<b>+' + n + ' 레벨</b> 상승. XP <b>' + fmt(state.profile.totalXp) + '</b> 누적 · 다음 레벨까지 <b>' + fmt(needXp(lv) - state.profile.xp) + ' XP</b> 남았습니다.';
    setTimeout(function () { $('levelModal').classList.add('show'); Sfx.level(); sparkle($('levelModal').querySelector('.reward-emblem')); }, 260);
  }

  function showRewardModal(o) {
    $('rewardEmblem').textContent = o.emblem || '⚔️';
    $('rewardEmblem').className = 'reward-emblem ' + (o.cyan ? 'cyan' : '');
    $('rewardKicker').textContent = o.kicker || 'SESSION CLEARED';
    $('rewardTitle').textContent = o.title || '집중 완료';
    $('rewardSub').textContent = o.sub || '';
    $('rwCoins').textContent = '+' + fmt(o.coins || 0);
    $('rwXp').textContent = '+' + fmt(o.xp || 0);
    $('rwEnergy').textContent = '+' + fmt(o.energy || 0);
    $('rewardDetail').innerHTML = o.detail || '';
    $('rewardModal').classList.add('show');
    sparkle($('rewardEmblem'));
    Sfx.claim();
  }
  function closeRewardModal() {
    $('rewardModal').classList.remove('show');
    if (pendingLevel > 0) {
      const lv = pendingLevel;
      pendingLevel = 0;
      showLevelUp(lv);
    }
  }

  let confirmHandler = null;
  function askConfirm(o) {
    $('confirmTitle').textContent = o.title || '확인';
    $('confirmSub').textContent = o.sub || '';
    $('confirmEmblem').textContent = o.emblem || '!';
    $('confirmKicker').textContent = o.kicker || 'CONFIRM';
    $('confirmYes').textContent = o.yes || '확인';
    $('confirmYes').className = 'btn ' + (o.danger ? 'btn-danger' : 'btn-primary');
    $('confirmNo').textContent = o.no || '취소';
    confirmHandler = o.onYes || null;
    $('confirmModal').classList.add('show');
  }

  /* ------------------------------------------------------------------ */
  /* navigation                                                          */
  /* ------------------------------------------------------------------ */
  let activeView = 'home';
  function switchView(name, opts) {
    if (!name || name === activeView) {
      if (name === activeView) window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    activeView = name;
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.dataset.view === name); });
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.nav === name); });
    if (!opts || !opts.silent) { Sfx.nav(); vibrate(8); }
    window.scrollTo(0, 0);
    renderView(name);
  }
  function renderView(name) {
    if (name === 'home') renderHome();
    else if (name === 'study') renderStudy();
    else if (name === 'games') renderGames();
    else if (name === 'kingdom') renderKingdom();
    else if (name === 'profile') renderProfile();
  }

  /* ------------------------------------------------------------------ */
  /* render — shared                                                     */
  /* ------------------------------------------------------------------ */
  function renderChrome() {
    const p = state.profile;
    $('topLevel').textContent = p.level;
    $('homeAvatar').firstChild.nodeValue = p.avatar;
    $('homeAvatarLvl').textContent = p.level;
    $('homeName').textContent = p.name;
    $('homeTitle').textContent = rankTitle(p.level) + ' · 시즌 1';
    $('profileAvatar').firstChild.nodeValue = p.avatar;
    $('profileAvatarLvl').textContent = p.level;
    $('profileName').textContent = p.name;
    $('profileLvl').textContent = p.level;
    $('profileTitle').textContent = rankTitle(p.level) + ' · STUDYVERSE 시즌 1';
    $('pCoins').textContent = fmt(p.coins);
    $('pEnergy').textContent = fmt(p.energy);
    $('pTotalXp').textContent = fmt(p.totalXp);
    const soundOn = state.settings.sound;
    $('soundToggle').classList.toggle('off', !soundOn);
    $('soundToggle').querySelector('.mute-slash').style.display = soundOn ? 'none' : '';
    $('soundToggleRow').classList.toggle('on', soundOn);
    const bv = $('buildVersion');
    if (bv) bv.textContent = APP_VERSION;
  }

  function paintXp() {
    const p = state.profile;
    const need = needXp(p.level);
    const pct = clamp(Math.round((p.xp / need) * 100), 0, 100);
    $('xpNow').textContent = fmt(p.xp);
    $('xpNeed').textContent = fmt(need);
    $('xpPct').textContent = pct + '%';
    $('xpFill').style.width = pct + '%';
    $('pXpNow').textContent = fmt(p.xp);
    $('pXpNeed').textContent = fmt(need);
    $('pXpPct').textContent = pct + '%';
    $('pXpFill').style.width = pct + '%';
  }

  /* ------------------------------------------------------------------ */
  /* render — home                                                       */
  /* ------------------------------------------------------------------ */
  function renderHome() {
    renderChrome();
    paintXp();
    const p = state.profile;
    const today = minutesOn(dayKey());
    const goal = state.settings.dailyGoal;
    const pct = clamp(Math.round((today / goal) * 100), 0, 100);

    $('homeCoins').textContent = fmt(p.coins);
    $('homeEnergy').innerHTML = fmt(p.energy) + '<small>/' + state.settings.energyMax + '</small>';
    $('homeStreak').innerHTML = calcStreak() + '<small>일</small>';

    const C = 2 * Math.PI * 44;
    $('goalRing').setAttribute('stroke-dasharray', C.toFixed(1));
    $('goalRing').setAttribute('stroke-dashoffset', (C * (1 - pct / 100)).toFixed(1));
    $('goalPct').textContent = pct;
    $('todayMin').textContent = fmt(today);
    $('goalMin').textContent = goal;

    const badge = $('goalBadge');
    badge.className = 'goal-badge';
    if (dailyClaimed()) {
      badge.classList.add('locked');
      badge.textContent = '✓ 오늘 보너스 수령 완료';
      badge.style.cursor = 'default';
      $('goalMsg').textContent = '오늘의 목표를 완료했습니다 · 내일 다시';
    } else if (today >= goal) {
      badge.classList.add('claim');
      badge.textContent = '🎁 목표 달성 · 보너스 수령';
      badge.style.cursor = 'pointer';
      $('goalMsg').textContent = '목표 달성! 보너스를 수령하세요';
    } else {
      badge.classList.add('locked');
      badge.textContent = (goal - today) + '분 남음';
      badge.style.cursor = 'default';
      $('goalMsg').textContent = today === 0 ? '첫 세션으로 세계를 깨워 보세요' : '목표까지 ' + (goal - today) + '분 남았어요';
    }
    badge.onclick = function () {
      if (!dailyClaimed() && today >= goal) claimDaily();
    };

    renderMissions();
    renderBonusCard();
    renderHomeGames();
    renderWeekChart();
  }

  function renderMissions() {
    const wrap = $('missionList');
    wrap.innerHTML = '';
    MISSIONS.forEach(function (m) {
      const st = m.get();
      const claimed = missionClaimed(m.id);
      const row = document.createElement('div');
      row.className = 'mission' + (st.done ? ' done' : '');
      const pct = clamp(Math.round((st.cur / Math.max(1, st.goal)) * 100), 0, 100);
      row.innerHTML =
        '<div class="m-icon">' + m.icon + '</div>' +
        '<div class="m-body">' +
        '<div class="m-title">' + m.title + (claimed ? ' <span style="font-size:9px;color:var(--emerald-2);font-weight:800;letter-spacing:.08em">CLEARED</span>' : '') + '</div>' +
        '<div class="m-sub">' + st.cur + ' / ' + st.goal + ' ' + m.unit +
        ' <span class="m-reward">+' + m.reward.c + 'C · +' + m.reward.x + 'XP</span></div>' +
        '<div class="m-bar"><i style="width:' + pct + '%"></i></div>' +
        '</div>';
      const btn = document.createElement('button');
      if (claimed) {
        btn.className = 'm-check';
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.4 4.4L19 7"/></svg>';
        btn.disabled = true;
      } else {
        btn.className = 'm-claim';
        btn.textContent = st.done ? '수령' : '진행중';
        btn.disabled = !st.done;
        btn.addEventListener('click', function () { claimMission(m, btn); });
      }
      row.appendChild(btn);
      wrap.appendChild(row);
    });
  }

  function renderBonusCard() {
    const today = minutesOn(dayKey());
    const wk = weekMinutes();
    const rows = [];
    const dReady = today >= state.settings.dailyGoal && !dailyClaimed();
    const wReady = wk >= state.settings.weeklyGoal && !weeklyClaimed();
    if (!dReady && !wReady && !dailyClaimed() && !weeklyClaimed()) {
      $('bonusCard').style.display = 'none';
      return;
    }
    $('bonusCard').style.display = '';
    if (dailyClaimed()) rows.push({ label: '오늘 목표 보너스', state: 'done' });
    else if (dReady) rows.push({ label: '일일 목표 달성 보너스', sub: '+' + state.settings.dailyBonusCoins + 'C · +' + state.settings.dailyBonusXp + 'XP · +' + state.settings.dailyBonusEnergy + 'E', state: 'daily' });
    if (weeklyClaimed()) rows.push({ label: '이번 주 특별 보상', state: 'done' });
    else if (wReady) rows.push({ label: '주간 목표 달성 특별 보상', sub: '+' + state.settings.weeklyBonusCoins + 'C · +' + state.settings.weeklyBonusXp + 'XP · +' + state.settings.weeklyBonusEnergy + 'E', state: 'weekly' });
    else rows.push({ label: '주간 목표 진행', sub: wk + ' / ' + state.settings.weeklyGoal + '분', state: 'progress' });

    $('bonusList').innerHTML = '';
    rows.forEach(function (r) {
      const d = document.createElement('div');
      d.className = 'mission';
      d.style.marginBottom = '7px';
      if (r.state === 'done') {
        d.innerHTML = '<div class="m-icon">✅</div><div class="m-body"><div class="m-title">' + r.label + '</div><div class="m-sub">수령 완료</div></div><div class="m-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m5 12.5 4.4 4.4L19 7"/></svg></div>';
      } else if (r.state === 'progress') {
        const pct = clamp(Math.round((wk / Math.max(1, state.settings.weeklyGoal)) * 100), 0, 100);
        d.innerHTML = '<div class="m-icon">🗓️</div><div class="m-body"><div class="m-title">' + r.label +
          '</div><div class="m-sub">' + r.sub + ' · ' + pct + '%</div>' +
          '<div class="m-bar"><i style="width:' + pct + '%"></i></div></div>';
      } else {
        d.innerHTML = '<div class="m-icon">🎁</div><div class="m-body"><div class="m-title">' + r.label + '</div><div class="m-sub">' + r.sub + '</div></div>';
        const b = document.createElement('button');
        b.className = 'm-claim';
        b.textContent = '수령';
        b.addEventListener('click', function () {
          if (r.state === 'daily') claimDaily(b); else claimWeekly(b);
        });
        d.appendChild(b);
      }
      $('bonusList').appendChild(d);
    });
  }

  const HOME_GAMES = [
    { id: 'dodge', phase: 4, name: 'DODGE RUNNER', glyph: '🐇', ga1: 'rgba(79,227,255,.30)', ga2: 'rgba(139,123,255,.26)', energy: 5, playable: true },
    { id: 'kingdom', phase: 5, name: 'IDLE KINGDOM', glyph: '🏰', ga1: 'rgba(53,224,161,.28)', ga2: 'rgba(245,193,90,.22)', energy: 0 },
    { id: 'rpg', phase: 6, name: 'RPG ASCENSION', glyph: '🗡️', ga1: 'rgba(245,193,90,.26)', ga2: 'rgba(255,122,156,.24)', energy: 10 }
  ];

  function renderHomeGames() {
    const row = $('homeGameRow');
    row.innerHTML = '';
    HOME_GAMES.forEach(function (g) {
      const b = document.createElement('button');
      b.className = 'game-card';
      b.innerHTML =
        '<div class="game-art" style="--ga1:' + g.ga1 + ';--ga2:' + g.ga2 + '">' +
        '<div class="game-phase">PHASE ' + g.phase + '</div>' +
        (g.playable
          ? '<div class="game-lock" style="background:linear-gradient(180deg,#7df0ff,#35b6ea);color:#04131d;border:0">' +
            '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 4.8 19 12 7.5 19.2V4.8Z"/></svg></div>'
          : '<div class="game-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10.5" width="14" height="9" rx="2"/><path d="M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5"/></svg></div>') +
        '<div class="game-glyph">' + g.glyph + '</div></div>' +
        '<div class="game-body"><div class="game-name">' + g.name + '</div>' +
        '<div class="game-meta">' + (g.playable ? '<span class="pill" style="color:#03131c;background:linear-gradient(180deg,#9af4ff,#4fe3ff);border:0">PLAY</span>' : '<span class="pill">오픈 예정</span>') +
        (g.energy ? '<span class="energy">⚡ ' + g.energy + ' / 회</span>' : '<span>상시 운영</span>') +
        '</div></div>';
      b.addEventListener('click', function () {
        Sfx.click();
        if (g.playable) { openDodge(); return; }
        switchView('games');
        toast(g.name + ' — Phase ' + g.phase + '에서 실제 플레이가 열립니다', 'gold');
      });
      row.appendChild(b);
    });
  }

  function renderWeekChart() {
    const start = weekStartDate();
    const wrap = $('weekBars');
    wrap.innerHTML = '';
    let total = 0;
    const vals = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getTime() + i * 864e5);
      const key = dayKey(d.getTime());
      const m = minutesOn(key);
      vals.push({ d: d, m: m, key: key });
      total += m;
    }
    const max = Math.max(60, Math.max.apply(null, vals.map(function (v) { return v.m; })));
    const todayK = dayKey();
    vals.forEach(function (v) {
      const isToday = v.key === todayK;
      const h = Math.max(v.m > 0 ? 8 : 5, Math.round((v.m / max) * 62));
      const col = document.createElement('div');
      col.className = 'bar-col' + (isToday ? ' today' : '');
      col.innerHTML =
        '<div class="bar-val">' + (v.m || '') + '</div>' +
        '<div class="bar ' + (v.m ? 'has' : '') + (isToday ? ' today' : '') + '" style="height:' + h + '%"></div>' +
        '<div class="bar-cap">' + WEEK_LABELS[(v.d.getDay() + 6) % 7] + '</div>';
      wrap.appendChild(col);
    });
    $('weekTotal').textContent = fmt(total);
    const end = new Date(start.getTime() + 6 * 864e5);
    $('weekRange').textContent = (start.getMonth() + 1) + '.' + start.getDate() + ' – ' + (end.getMonth() + 1) + '.' + end.getDate();
  }

  /* ------------------------------------------------------------------ */
  /* claims                                                              */
  /* ------------------------------------------------------------------ */
  function claimMission(m, btn) {
    const st = m.get();
    if (!st.done || missionClaimed(m.id)) return;
    const k = dayKey();
    state.claims.missions[k] = state.claims.missions[k] || {};
    state.claims.missions[k][m.id] = true;
    const levels = grantRewards({ coins: m.reward.c, xp: m.reward.x, energy: 0 });
    pendingLevel += levels;
    save(true);
    Sfx.claim(); vibrate(20);
    if (btn) sparkle(btn);
    toast('미션 완료 · +' + m.reward.c + 'C +' + m.reward.x + 'XP', 'gold');
    renderHome();
    renderChrome();
  }

  function claimDaily(btn) {
    if (dailyClaimed() || minutesOn(dayKey()) < state.settings.dailyGoal) return;
    state.claims.daily[dayKey()] = true;
    const r = { coins: state.settings.dailyBonusCoins, xp: state.settings.dailyBonusXp, energy: state.settings.dailyBonusEnergy };
    const levels = grantRewards(r);
    pendingLevel += levels;
    save(true);
    if (btn) sparkle(btn);
    showRewardModal({
      emblem: '🎁', cyan: true, kicker: 'DAILY GOAL COMPLETE', title: '일일 목표 달성',
      sub: state.settings.dailyGoal + '분 목표를 채웠습니다',
      coins: r.coins, xp: r.xp, energy: r.energy,
      detail: '<b>중복 수령 방지</b> · 오늘(' + dayKey() + ') 보너스는 1회만 지급됩니다. 내일 00:00에 다시 열립니다.'
    });
    renderHome();
    renderChrome();
  }

  function claimWeekly(btn) {
    if (weeklyClaimed() || weekMinutes() < state.settings.weeklyGoal) return;
    state.claims.weekly[weekKey()] = true;
    const r = { coins: state.settings.weeklyBonusCoins, xp: state.settings.weeklyBonusXp, energy: state.settings.weeklyBonusEnergy };
    const levels = grantRewards(r);
    pendingLevel += levels;
    save(true);
    if (btn) sparkle(btn);
    showRewardModal({
      emblem: '👑', kicker: 'WEEKLY MILESTONE', title: '주간 목표 달성',
      sub: '이번 주 ' + weekMinutes() + '분 · 특별 보상',
      coins: r.coins, xp: r.xp, energy: r.energy,
      detail: '<b>주 1회 한정</b> · ' + weekKey() + ' 보상은 다시 지급되지 않습니다. Phase 5에서 왕국 특별 아이템이 추가됩니다.'
    });
    renderHome();
    renderChrome();
  }

  /* ------------------------------------------------------------------ */
  /* timer                                                               */
  /* ------------------------------------------------------------------ */
  let selectedPreset = 25;
  let customMinutes = 30;
  let tickHandle = null;

  function plannedSec() {
    return (selectedPreset === 'custom' ? customMinutes : selectedPreset) * 60;
  }
  function elapsedMs() {
    const t = state.timer;
    if (!t) return 0;
    return t.accum + (t.running ? Math.max(0, Date.now() - t.startedAt) : 0);
  }

  function startTimer() {
    if (state.timer) return;
    const sec = plannedSec();
    if (!sec || sec < 60) { toast('최소 1분 이상 설정해 주세요', 'bad'); Sfx.error(); return; }
    state.timer = {
      id: uid(),
      subject: state.activeSubject,
      plannedSec: sec,
      mode: selectedPreset === 'custom' ? 'custom' : String(selectedPreset),
      accum: 0,
      startedAt: Date.now(),
      createdAt: Date.now(),
      running: true
    };
    save(true);
    Sfx.start(); vibrate(18);
    paintTimer();
    renderStudy();
    toast(subjectById(state.activeSubject).name + ' · ' + Math.round(sec / 60) + '분 집중 시작', 'good', 1800);
    ensureTicker();
  }

  function pauseTimer() {
    const t = state.timer;
    if (!t || !t.running) return;
    t.accum += Math.max(0, Date.now() - t.startedAt);
    t.startedAt = null;
    t.running = false;
    save(true);
    Sfx.pause(); vibrate(10);
    paintTimer();
    renderStudy();
    stopTickerIfIdle();
  }

  function resumeTimer() {
    const t = state.timer;
    if (!t || t.running) return;
    t.startedAt = Date.now();
    t.running = true;
    save(true);
    Sfx.resume(); vibrate(10);
    paintTimer();
    renderStudy();
    ensureTicker();
  }

  function finishTimer(skipConfirm) {
    const t = state.timer;
    if (!t) return;
    const previewSec = Math.floor(elapsedMs() / 1000);
    const doFinish = function () {
      const sec = Math.floor(elapsedMs() / 1000);
      state.timer = null;
      stopTickerIfIdle();
      if (sec < state.settings.minSessionSec) {
        save(true);
        Sfx.error();
        toast('1분 미만 세션은 검증되지 않아 보상이 없습니다', 'bad', 3200);
        paintTimer();
        renderStudy();
        return;
      }
      if (sec > 12 * 3600) {
        save(true);
        toast('비정상적으로 긴 세션(12시간 초과)은 기록되지 않습니다', 'bad', 3400);
        paintTimer();
        renderStudy();
        return;
      }
      const reward = calcReward(sec);
      const subj = subjectById(t.subject);
      const end = Date.now();
      const session = {
        id: t.id,
        subject: t.subject,
        subjectName: subj.name,
        start: t.createdAt || (end - sec * 1000),
        end: end,
        sec: sec,
        plannedSec: t.plannedSec,
        mode: t.mode,
        coins: reward.coins,
        xp: reward.xp,
        energy: reward.energy,
        tier: reward.tier,
        verified: true
      };
      const dup = state.sessions.some(function (s) { return s.id === session.id; });
      if (dup) {
        save(true);
        toast('이미 처리된 세션입니다 · 중복 보상이 차단되었습니다', 'bad');
        return;
      }
      state.sessions.push(session);
      if (state.sessions.length > 2000) state.sessions = state.sessions.slice(-2000);
      const levels = grantRewards(reward);
      pendingLevel += levels;
      save(true);
      Sfx.complete(); vibrate([25, 60, 30]);
      const tierLabel = reward.tier === 'deep' ? 'DEEP FOCUS' : reward.tier === 'focus' ? 'FOCUS CLEARED' : 'LIGHT SESSION';
      showRewardModal({
        emblem: reward.tier === 'deep' ? '⚔️' : reward.tier === 'focus' ? '🛡️' : '🕯️',
        kicker: tierLabel,
        title: reward.tier === 'deep' ? '딥 포커스 완료' : reward.tier === 'focus' ? '집중 완료' : '짧은 집중 기록',
        sub: subj.name + ' · ' + humanDur(sec) + ' 검증됨',
        coins: reward.coins, xp: reward.xp, energy: reward.energy,
        detail: '세션 ID <b>' + session.id.slice(-6) + '</b> · ' + hhmm(session.start) + '–' + hhmm(session.end) +
          '<br />보상은 <b>최초 1회만</b> 지급되며 이 세션은 다시 수령할 수 없습니다.' +
          (reward.tier === 'light' ? '<br />25분 미만 세션은 분당 1C · 1XP로 계산됩니다.' : '')
      });
      paintTimer();
      renderStudy();
      renderHome();
      renderChrome();
    };
    if (skipConfirm) { doFinish(); return; }
    if (previewSec < state.settings.minSessionSec) {
      askConfirm({
        title: '1분 미만 세션입니다',
        sub: '검증 최소 시간(1분)을 채우지 못해 보상이 없습니다. 지금까지 ' + previewSec + '초는 저장되지 않습니다.',
        emblem: '⌛', kicker: 'SESSION TOO SHORT', yes: '기록 없이 종료', danger: true,
        onYes: doFinish
      });
      return;
    }
    askConfirm({
      title: '세션을 완료할까요?',
      sub: humanDur(previewSec) + ' · ' + subjectById(t.subject).name + ' · 보상 ' + calcReward(previewSec).coins + 'C',
      emblem: '✓', kicker: 'FINISH SESSION', yes: '완료하고 보상 받기',
      onYes: doFinish
    });
  }

  function cancelTimer() {
    const t = state.timer;
    if (!t) return;
    askConfirm({
      title: '세션을 취소할까요?',
      sub: '지금까지의 ' + humanDur(Math.floor(elapsedMs() / 1000)) + ' 기록은 저장되지 않습니다.',
      emblem: '×', kicker: 'ABANDON SESSION', yes: '기록 없이 취소', no: '계속 공부', danger: true,
      onYes: function () {
        state.timer = null;
        stopTickerIfIdle();
        save(true);
        paintTimer();
        renderStudy();
        toast('세션을 취소했습니다', 'bad');
      }
    });
  }

  function ensureTicker() {
    if (tickHandle) return;
    tickHandle = setInterval(function () {
      paintTimer();
      if (state.timer && state.timer.running) {
        const el = Math.floor(elapsedMs() / 1000);
        const t = state.timer;
        const left = t.plannedSec - el;
        document.title = left > 0 ? mmss(left) + ' · ' + subjectById(t.subject).name + ' — STUDYVERSE' : '초과 +' + mmss(-left) + ' — STUDYVERSE';
        if (left === 0 && !t.chimed) {
          t.chimed = true;
          Sfx.complete();
          vibrate([30, 50, 30]);
          toast('목표 시간 달성! 완료를 눌러 보상을 받으세요', 'good', 4000);
          save(true);
        }
      }
    }, 500);
  }
  function stopTickerIfIdle() {
    if (!state.timer && tickHandle) { clearInterval(tickHandle); tickHandle = null; document.title = 'STUDYVERSE — 공부가 세계를 키운다'; }
  }

  function paintTimer() {
    const t = state.timer;
    const planned = t ? t.plannedSec : plannedSec();
    const el = t ? Math.floor(elapsedMs() / 1000) : 0;
    const left = Math.max(0, planned - el);
    const C = 2 * Math.PI * 104;
    const pct = clamp(el / planned, 0, 1);
    $('timerRing').setAttribute('stroke-dasharray', C.toFixed(2));
    $('timerRing').setAttribute('stroke-dashoffset', (C * (1 - pct)).toFixed(2));
    $('timerTime').textContent = mmss(left);
    $('timerCard').classList.toggle('timer-fg-gold', !!(t && el > planned));
    const st = $('timerStatus');
    if (!t) { st.textContent = 'READY'; st.className = 't-status'; }
    else if (t.running) { st.textContent = el >= planned ? 'OVERTIME' : 'FOCUSING'; st.className = 't-status live'; }
    else { st.textContent = 'PAUSED'; st.className = 't-status paused'; }
    const over = $('timerOver');
    if (t && el > planned) { over.style.display = ''; over.textContent = '초과 +' + mmss(el - planned); }
    else over.style.display = 'none';

    $('btnStart').style.display = t ? 'none' : '';
    $('btnPause').style.display = t && t.running ? '' : 'none';
    $('btnResume').style.display = t && !t.running ? '' : 'none';
    $('btnFinish').style.display = t ? '' : 'none';
    $('btnCancel').style.display = t ? '' : 'none';
    $('sessionLive').classList.toggle('show', !!t);
    if (t) {
      $('liveElapsed').textContent = mmss(el);
      const subj = subjectById(t.subject);
      $('timerSubjectName').textContent = subj.name;
      $('timerSubjectChip').querySelector('.t-dot').style.color = subjectColor(t.subject);
      $('timerSubjectChip').querySelector('.t-dot').style.background = subjectColor(t.subject);
      $('timerModeChip').textContent = (Math.round(t.plannedSec / 60) + ' MIN ' + (t.mode === 'custom' ? 'CUSTOM' : 'FOCUS')).toUpperCase();
    } else {
      const subj = subjectById(state.activeSubject);
      $('timerSubjectName').textContent = subj.name;
      $('timerSubjectChip').querySelector('.t-dot').style.color = subjectColor(subj.id);
      $('timerSubjectChip').querySelector('.t-dot').style.background = subjectColor(subj.id);
      $('timerModeChip').textContent = selectedPreset === 'custom' ? (customMinutes + ' MIN CUSTOM') : (selectedPreset + ' MIN FOCUS');
    }
  }

  /* ------------------------------------------------------------------ */
  /* render — study                                                      */
  /* ------------------------------------------------------------------ */
  function renderStudy() {
    renderChrome();
    const t = state.timer;
    paintTimer();
    const today = minutesOn(dayKey());
    $('studyToday').textContent = today;
    $('statToday').innerHTML = fmt(today) + '<small>분</small>';
    const ts = sessionsOn(dayKey());
    $('statTodaySub').textContent = '세션 ' + ts.length + '회';
    const wk = weekMinutes();
    $('statWeek').innerHTML = fmt(wk) + '<small>분</small>';
    $('statWeekSub').textContent = '목표 ' + state.settings.weeklyGoal + '분 · ' + clamp(Math.round((wk / state.settings.weeklyGoal) * 100), 0, 100) + '%';
    const tc = ts.reduce(function (a, s) { return a + (s.coins || 0); }, 0);
    const tx = ts.reduce(function (a, s) { return a + (s.xp || 0); }, 0);
    $('statCoin').innerHTML = fmt(tc) + '<small>C</small>';
    $('statCoinSub').textContent = '+' + fmt(tx) + ' XP';
    const avg = ts.length ? Math.round(ts.reduce(function (a, s) { return a + s.sec; }, 0) / 60 / ts.length) : 0;
    $('statAvg').innerHTML = avg + '<small>분</small>';
    $('studyGoalVal').textContent = state.settings.dailyGoal;
    $('goalMin').textContent = state.settings.dailyGoal;

    renderPresets();
    renderSubjects();
    renderHistory();
    renderRules();
  }

  function renderPresets() {
    $$('#presetRow .preset').forEach(function (b) {
      b.classList.toggle('active', String(selectedPreset) === b.dataset.preset && !state.timer);
      b.disabled = !!state.timer;
      b.style.opacity = state.timer ? '.5' : '1';
    });
    $('customRow').classList.toggle('show', selectedPreset === 'custom' && !state.timer);
    $('customMin').value = customMinutes;
    const r25 = calcReward(25 * 60), r50 = calcReward(50 * 60);
    const rw = $$('#presetRow .rw');
    if (rw[0]) rw[0].textContent = r25.coins + 'C · ' + r25.xp + 'XP';
    if (rw[1]) rw[1].textContent = r50.coins + 'C · ' + r50.xp + 'XP';
    if (rw[2] && selectedPreset === 'custom') rw[2].textContent = Math.round(customMinutes) + '분 → ' + calcReward(customMinutes * 60).coins + 'C';
  }

  function renderSubjects() {
    const wrap = $('subjectRow');
    wrap.innerHTML = '';
    state.subjects.forEach(function (s) {
      const b = document.createElement('button');
      b.className = 'subj' + (state.activeSubject === s.id ? ' active' : '');
      b.dataset.color = s.color || 'custom';
      b.innerHTML = '<span class="dot" style="color:' + subjectColor(s.id) + ';background:' + subjectColor(s.id) + '"></span>' + s.name;
      b.disabled = !!state.timer;
      b.style.opacity = state.timer && state.activeSubject !== s.id ? '.45' : '1';
      b.addEventListener('click', function () {
        if (state.timer) { toast('세션 중에는 과목을 바꿀 수 없습니다', 'bad'); return; }
        state.activeSubject = s.id;
        save(true);
        Sfx.click();
        renderSubjects();
        paintTimer();
      });
      wrap.appendChild(b);
    });
    const add = document.createElement('button');
    add.className = 'subj add';
    add.innerHTML = '＋ 과목 추가';
    add.addEventListener('click', addSubjectFlow);
    if (state.timer) add.style.display = 'none';
    wrap.appendChild(add);
    if (state.timer) $('subjectAddRow').classList.remove('show');
  }

  function addSubjectFlow() {
    if (state.timer) { toast('세션 중에는 과목을 추가할 수 없습니다', 'bad'); return; }
    const row = $('subjectAddRow');
    const show = !row.classList.contains('show');
    row.classList.toggle('show', show);
    if (show) { $('newSubjectName').value = ''; setTimeout(function () { $('newSubjectName').focus(); }, 60); }
  }

  function commitSubject() {
    const trimmed = String($('newSubjectName').value || '').trim().slice(0, 10);
    if (!trimmed) { toast('과목 이름을 입력해 주세요', 'bad'); return; }
    if (state.subjects.some(function (s) { return s.name === trimmed; })) { toast('이미 있는 과목입니다', 'bad'); return; }
    const id = 'c' + Date.now().toString(36);
    state.subjects.push({ id: id, name: trimmed, color: 'custom', custom: true });
    state.activeSubject = id;
    save(true);
    Sfx.claim();
    $('subjectAddRow').classList.remove('show');
    $('newSubjectName').value = '';
    renderSubjects();
    paintTimer();
    toast('과목 추가 · ' + trimmed, 'good');
  }

  function renderHistory() {
    const wrap = $('historyList');
    const list = verifiedSessions().slice().sort(function (a, b) { return b.end - a.end; });
    $('histCount').textContent = list.length ? '최근 ' + Math.min(30, list.length) + '개 · 총 ' + list.length + '개' : '기록 없음';
    wrap.innerHTML = '';
    if (!list.length) {
      wrap.innerHTML = '<div class="empty"><b>아직 기록이 없습니다</b>첫 세션을 완료하면 이곳에 보상과 함께 남습니다.</div>';
      return;
    }
    list.slice(0, 30).forEach(function (s) {
      const d = document.createElement('div');
      d.className = 'hist-item';
      const c = subjectColor(s.subject);
      d.innerHTML =
        '<span class="hist-dot" style="background:' + c + ';color:' + c + '"></span>' +
        '<div class="hist-main"><div class="hist-sub">' + (s.subjectName || subjectById(s.subject).name) +
        ' <span class="hist-time">' + hhmm(s.start) + '–' + hhmm(s.end) + ' · ' + (dayKey(s.end) === dayKey() ? '오늘' : dayKey(s.end).slice(5).replace('-', '/')) + '</span></div>' +
        '<div class="hist-time">' + (s.tier === 'deep' ? '딥 포커스' : s.tier === 'focus' ? '집중' : '라이트') + ' · ' + Math.round(s.plannedSec / 60) + '분 계획</div></div>' +
        '<div style="text-align:right"><div class="hist-dur">' + humanDur(s.sec) + '</div>' +
        '<div class="hist-rw">+' + s.coins + 'C <b>+' + s.xp + 'XP</b></div></div>';
      wrap.appendChild(d);
    });
  }

  function renderRules() {
    const s = state.settings;
    const body = $('rulesBody');
    body.innerHTML =
      '<div class="rr"><span>25분 이상 검증</span><b>' + s.rw25.c + 'C · ' + s.rw25.x + 'XP · ' + s.rw25.e + 'E</b></div>' +
      '<div class="rr"><span>50분 이상 검증</span><b>' + s.rw50.c + 'C · ' + s.rw50.x + 'XP · ' + s.rw50.e + 'E</b></div>' +
      '<div class="rr"><span>50분 초과분</span><b>분당 ' + s.overflowCoinPerMin + 'C · ' + s.overflowXpPerMin + 'XP / 10분당 ' + s.overflowEnergyPer10 + 'E</b></div>' +
      '<div class="rr"><span>1–24분 (검증)</span><b>분당 1C · 1XP · 에너지 없음</b></div>' +
      '<div class="rr"><span>1분 미만</span><b>보상 없음 (기록 안 됨)</b></div>' +
      '<div class="rr"><span>일일 목표 보너스</span><b>' + s.dailyBonusCoins + 'C · ' + s.dailyBonusXp + 'XP · ' + s.dailyBonusEnergy + 'E (1일 1회)</b></div>' +
      '<div class="rr"><span>주간 목표 특별 보상</span><b>' + s.weeklyBonusCoins + 'C · ' + s.weeklyBonusXp + 'XP · ' + s.weeklyBonusEnergy + 'E (주 1회)</b></div>' +
      '<p style="margin:10px 0 0">• 모든 보상은 <b>세션 ID</b> 단위로 검증되며, 같은 세션은 다시 보상되지 않습니다.<br />' +
      '• 타이머는 <b>실제 경과 시간</b>(시작 시각 기준)으로 계산하고, 새로고침해도 이어집니다.<br />' +
      '• 기기 시계를 되돌려도 완료된 세션의 보상은 중복 지급되지 않습니다.<br />' +
      '• Phase 3에서 서버 검증(계정 동기화)이 추가됩니다.</p>';
  }

  /* ------------------------------------------------------------------ */
  /* render — games / kingdom                                            */
  /* ------------------------------------------------------------------ */
  const GAMES = [
    {
      id: 'dodge', phase: 4, name: 'DODGE RUNNER', sub: 'Three-Lane Endless Dodge', glyph: '🐇',
      ga1: 'rgba(79,227,255,.32)', ga2: 'rgba(139,123,255,.28)', energy: 5, playable: true,
      desc: '졸음·폰 알림·딴짓·야식이 3개 레인을 막습니다. 좌우로 피하고 코인을 모아 콤보를 쌓으면 FEVER가 터집니다. 달리는 중 열리는 퀴즈 게이트에서 정답 레인을 통과하면 2초 무적 부스트. 1회 플레이에 에너지 5.',
      unlock: ''
    },
    {
      id: 'kingdom', phase: 5, name: 'IDLE KINGDOM', sub: 'Persistent Kingdom Builder', glyph: '🏰',
      ga1: 'rgba(53,224,161,.32)', ga2: 'rgba(245,193,90,.24)', energy: 0,
      desc: '집·농장·상점·성을 짓고 업그레이드합니다. 거주민이 자동으로 자원을 생산하고 오프라인 진행이 이어집니다. 왕국 성장은 실제 공부 성과에 비례합니다.',
      stats: [['BUILDINGS', '0 / 4'], ['RESIDENTS', '0'], ['STATUS', '준비 중']],
      unlock: 'Phase 5 · 왕국 건설 & 오프라인 생산'
    },
    {
      id: 'rpg', phase: 6, name: 'RPG ASCENSION', sub: 'Character Progression', glyph: '🗡️',
      ga1: 'rgba(245,193,90,.30)', ga2: 'rgba(255,122,156,.26)', energy: 10,
      desc: '캐릭터 커스터마이즈, 장비·의상, 펫, 스킬, 퀘스트, 업적 수집. 공부가 캐릭터 성장으로 직결됩니다. 딥 포커스 퀘스트 1회에 에너지 10.',
      stats: [['SKILLS', '0'], ['OUTFITS', '0'], ['STATUS', '준비 중']],
      unlock: 'Phase 6 · 캐릭터 성장 & 장비 시스템'
    }
  ];

  function renderGames() {
    renderChrome();
    const gd = gameData();
    $('gamesEnergy').textContent = fmt(state.profile.energy);
    const wrap = $('gamesHub');
    wrap.innerHTML = '';
    GAMES.forEach(function (g) {
      const d = document.createElement('div');
      d.className = 'card hub-card' + (g.playable ? ' play' : '');
      if (g.playable) {
        const freeLeft = gd.freeDay === dayKey() ? 0 : 1;
        d.innerHTML =
          '<div class="hub-top" style="--ga1:' + g.ga1 + ';--ga2:' + g.ga2 + '">' +
          '<canvas class="hub-preview"></canvas>' +
          '<div class="hub-badge"><span class="badge play">PHASE ' + g.phase + '</span><span class="badge play">PLAYABLE</span></div>' +
          '<div class="hub-overlay"></div>' +
          '<div class="hub-name"><h3>' + g.name + '</h3><p>' + g.sub + '</p></div></div>' +
          '<div class="hub-body"><p class="hub-desc">' + g.desc + '</p>' +
          '<div class="hub-stats">' +
            '<span class="hub-stat">BEST <b>' + fmt(gd.best) + '</b></span>' +
            '<span class="hub-stat">RUNS <b>' + fmt(gd.plays) + '</b></span>' +
            '<span class="hub-stat">ENERGY <b>' + g.energy + '</b> / 회</span>' +
          '</div>' +
          '<div class="hub-play"><button class="btn btn-primary" id="dodgePlay">PLAY</button>' +
            '<span class="hub-live"><i></i>' + (freeLeft ? '무료 1회 가능' : '바로 플레이') + '</span></div>' +
          '</div>';
        wrap.appendChild(d);
        const btn = d.querySelector('#dodgePlay');
        btn.addEventListener('click', openDodge);
        const pv = d.querySelector('.hub-preview');
        if (window.DODGE && pv) { try { window.DODGE.preview(pv); } catch (e) {} }
        return;
      }
      d.innerHTML =
        '<div class="hub-top" style="--ga1:' + g.ga1 + ';--ga2:' + g.ga2 + '">' +
        '<div class="hub-badge"><span class="badge lock">PHASE ' + g.phase + '</span><span class="badge">COMING SOON</span></div>' +
        '<div class="hub-glyph">' + g.glyph + '</div><div class="hub-overlay"></div>' +
        '<div class="hub-name"><h3>' + g.name + '</h3><p>' + g.sub + '</p></div></div>' +
        '<div class="hub-body"><p class="hub-desc">' + g.desc + '</p>' +
        '<div class="hub-stats">' + (g.stats || []).map(function (s) { return '<span class="hub-stat">' + s[0] + ' <b>' + s[1] + '</b></span>'; }).join('') + '</div>' +
        '<div class="hub-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="5" y="10.5" width="14" height="9" rx="2"/><path d="M8.4 10.5V8a3.6 3.6 0 0 1 7.2 0v2.5"/></svg>' +
        '<span>준비 중입니다 · ' + g.unlock + '. 지금 모은 코인·XP·에너지는 그대로 이어집니다.</span></div>' +
        '</div>';
      wrap.appendChild(d);
    });
  }

  function renderKingdom() {
    renderChrome();
    const total = Math.round(verifiedSessions().reduce(function (a, s) { return a + s.sec; }, 0) / 60);
    $('kingdomTotalMin').textContent = fmt(total) + '분';
    const pct = clamp(Math.round((total / 600) * 100), 0, 100); // 10h study → fully primed for Phase 5
    $('kingdomPct').textContent = pct + '%';
    $('kingdomBar').style.width = pct + '%';
  }

  /* ------------------------------------------------------------------ */
  /* render — profile                                                    */
  /* ------------------------------------------------------------------ */
  const AVATARS = ['🦊', '🐺', '🦉', '🐉', '🦅', '🐈'];

  function renderProfile() {
    renderChrome();
    paintXp();
    $('setDailyGoal').textContent = state.settings.dailyGoal;
    $('setWeeklyGoal').textContent = state.settings.weeklyGoal;
    $('bonusDaily').value = state.settings.dailyBonusCoins;
    $('bonusWeekly').value = state.settings.weeklyBonusCoins;
    $('rw25c').value = state.settings.rw25.c;
    $('rw50c').value = state.settings.rw50.c;
    $('energyMax').value = state.settings.energyMax;
    $('nameInput').value = state.profile.name;
    $('soundToggleRow').classList.toggle('on', state.settings.sound);

    const picker = $('avatarPicker');
    picker.innerHTML = '';
    AVATARS.forEach(function (a) {
      const b = document.createElement('button');
      b.textContent = a;
      b.className = state.profile.avatar === a ? 'sel' : '';
      b.addEventListener('click', function () {
        state.profile.avatar = a;
        save(true); Sfx.click(); sparkle(b);
        renderProfile();
      });
      picker.appendChild(b);
    });

    const grid = $('achGrid');
    grid.innerHTML = '';
    let unlocked = 0;
    ACHIEVEMENTS.forEach(function (a) {
      const v = a.get();
      const on = v >= a.goal;
      if (on) unlocked++;
      const d = document.createElement('div');
      d.className = 'ach' + (on ? ' on' : '');
      d.innerHTML = '<div class="em">' + a.em + '</div><b>' + a.name + '</b><div class="pg">' + (on ? '달성' : Math.min(v, a.goal - 1) + ' / ' + a.goal) + '</div>';
      grid.appendChild(d);
    });
    $('achCount').textContent = unlocked + ' / ' + ACHIEVEMENTS.length;
    $('sessionCount').textContent = verifiedSessions().length;
    $('totalMinutes').textContent = fmt(Math.round(verifiedSessions().reduce(function (a, s) { return a + s.sec; }, 0) / 60));
  }

  /* ------------------------------------------------------------------ */
  /* settings actions                                                    */
  /* ------------------------------------------------------------------ */
  function setGoal(kind, dir) {
    const s = state.settings;
    if (kind === 'daily') s.dailyGoal = clamp(s.dailyGoal + dir * 15, 15, 480);
    else s.weeklyGoal = clamp(s.weeklyGoal + dir * 60, 60, 3000);
    save(true); Sfx.click();
    renderProfile(); renderHome(); renderStudy();
  }

  function bindNumber(id, path, min, max, after) {
    const el = $(id);
    el.addEventListener('change', function () {
      let v = Number(el.value);
      if (!isFinite(v)) v = min;
      v = clamp(Math.round(v), min, max);
      el.value = v;
      const parts = path.split('.');
      let o = state.settings;
      for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
      o[parts[parts.length - 1]] = v;
      if (after) after(v);
      save(true);
      renderProfile(); renderHome(); renderStudy();
      toast('설정 저장됨', 'good', 1400);
    });
  }

  function bindAll() {
    $$('.nav-btn').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.dataset.nav); });
    });
    $('soundToggle').addEventListener('click', toggleSound);
    $('soundToggleRow').addEventListener('click', toggleSound);

    $('btnStart').addEventListener('click', startTimer);
    $('btnPause').addEventListener('click', pauseTimer);
    $('btnResume').addEventListener('click', resumeTimer);
    $('btnFinish').addEventListener('click', function () { finishTimer(false); });
    $('btnCancel').addEventListener('click', cancelTimer);

    $$('#presetRow .preset').forEach(function (b) {
      b.addEventListener('click', function () {
        if (state.timer) { toast('세션 중에는 프리셋을 바꿀 수 없습니다', 'bad'); return; }
        selectedPreset = b.dataset.preset === 'custom' ? 'custom' : Number(b.dataset.preset);
        Sfx.click();
        renderPresets();
        paintTimer();
      });
    });
    $('addSubjectBtn').addEventListener('click', commitSubject);
    $('newSubjectName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commitSubject(); }
    });
    $('applyCustom').addEventListener('click', function () {
      const v = clamp(parseInt($('customMin').value, 10) || 30, 1, 240);
      customMinutes = v;
      $('customMin').value = v;
      selectedPreset = 'custom';
      Sfx.click();
      renderPresets();
      paintTimer();
      toast(v + '분 커스텀 타이머 설정', 'good', 1500);
    });
    $('customMin').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('applyCustom').click(); });

    $('studyGoalEdit').addEventListener('click', function () { switchView('profile'); toast('프로필에서 목표를 조절할 수 있어요', '', 1800); });

    $$('[data-goal]').forEach(function (b) {
      b.addEventListener('click', function () { setGoal(b.dataset.goal, Number(b.dataset.dir)); });
    });

    bindNumber('bonusDaily', 'dailyBonusCoins', 0, 500, function (v) { state.settings.dailyBonusXp = v; });
    bindNumber('bonusWeekly', 'weeklyBonusCoins', 0, 2000, function (v) { state.settings.weeklyBonusXp = v; });
    bindNumber('rw25c', 'rw25.c', 0, 500, function (v) { state.settings.rw25.x = v; state.settings.rw25.e = Math.round(v * 0.4); });
    bindNumber('rw50c', 'rw50.c', 0, 1000, function (v) { state.settings.rw50.x = v; state.settings.rw50.e = Math.round(v * 0.45); });
    bindNumber('energyMax', 'energyMax', 20, 999, function (v) {
      state.profile.energy = Math.min(state.profile.energy, v);
    });

    $('nameInput').addEventListener('change', function () {
      const v = String($('nameInput').value || '').trim().slice(0, 12) || '상중';
      state.profile.name = v;
      $('nameInput').value = v;
      save(true);
      renderChrome();
      toast('이름 저장 · ' + v, 'good', 1500);
    });

    $('btnExport').addEventListener('click', exportData);
    $('btnImport').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', importData);
    $('btnReset').addEventListener('click', resetFlow);

    $('rewardClose').addEventListener('click', closeRewardModal);
    $('levelClose').addEventListener('click', function () {
      $('levelModal').classList.remove('show');
      renderAll();
    });
    $('confirmNo').addEventListener('click', function () {
      $('confirmModal').classList.remove('show');
      confirmHandler = null;
    });
    $('confirmYes').addEventListener('click', function () {
      const fn = confirmHandler;
      confirmHandler = null;
      $('confirmModal').classList.remove('show');
      if (fn) fn();
    });
    [$('rewardModal'), $('levelModal'), $('confirmModal')].forEach(function (m) {
      m.addEventListener('click', function (e) {
        if (e.target !== m) return;
        if (m.id === 'rewardModal') closeRewardModal();
        else if (m.id === 'levelModal') { m.classList.remove('show'); renderAll(); }
        else { m.classList.remove('show'); confirmHandler = null; }
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        $('rewardModal').classList.remove('show');
        $('levelModal').classList.remove('show');
        $('confirmModal').classList.remove('show');
        confirmHandler = null;
      }
    });
  }

  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    Sfx.enabled = state.settings.sound;
    save(true);
    renderChrome();
    if (state.settings.sound) { Sfx.click(); toast('효과음 켜짐', 'good', 1400); }
    else toast('효과음 꺼짐', '', 1400);
  }

  function exportData() {
    try {
      const data = JSON.stringify(state, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'studyverse-backup-' + dayKey().replace(/-/g, '') + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
      toast('백업 파일을 내보냈습니다', 'good');
      Sfx.claim();
    } catch (e) {
      toast('백업 실패: ' + e.message, 'bad');
    }
  }

  function importData(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || typeof obj !== 'object' || !obj.profile || !Array.isArray(obj.sessions)) throw new Error('형식이 올바르지 않습니다');
        askConfirm({
          title: '백업을 복원할까요?',
          sub: '현재 기록(' + verifiedSessions().length + '세션)이 백업 내용으로 교체됩니다.',
          emblem: '⟲', kicker: 'RESTORE BACKUP', yes: '복원', danger: true,
          onYes: function () {
            state = migrate(obj);
            save(true);
            renderAll();
            toast('백업 복원 완료 · ' + state.sessions.length + '세션', 'good');
            Sfx.claim();
          }
        });
      } catch (err) {
        toast('복원 실패: ' + err.message, 'bad', 3200);
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  function resetFlow() {
    askConfirm({
      title: '모든 데이터를 초기화할까요?',
      sub: '세션 기록 ' + verifiedSessions().length + '개, 코인 ' + state.profile.coins + ', 레벨 ' + state.profile.level + '이 모두 사라집니다. 되돌릴 수 없습니다.',
      emblem: '!', kicker: 'RESET ALL DATA', yes: '초기화', danger: true,
      onYes: function () {
        try { localStorage.removeItem(STORE_KEY); } catch (e) {}
        try { localStorage.removeItem('studyverse.quiz.v1'); } catch (e) {}
        state = defaults();
        save(true);
        selectedPreset = 25;
        renderAll();
        toast('초기화되었습니다', 'bad');
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* boot                                                                */
  /* ------------------------------------------------------------------ */
  function renderAll() {
    renderChrome();
    renderHome();
    renderStudy();
    renderGames();
    renderKingdom();
    renderProfile();
    paintTimer();
  }

  function boot() {
    Sfx.enabled = state.settings.sound;
    // clean up impossible timers from a long-closed tab
    if (state.timer && state.timer.running && elapsedMs() > 4 * 3600 * 1000) {
      state.timer = null;
      save(true);
      setTimeout(function () { toast('4시간 넘게 방치된 세션을 정리했습니다', '', 3000); }, 600);
    }
    if (state.timer && !state.timer.running) state.timer.running = false;
    bindAll();
    renderAll();
    if (state.timer) ensureTicker();
    if (!storageOK) toast('이 브라우저에서는 기록 저장이 제한됩니다', 'bad', 4000);

    // deep-link support: #study, #games ...
    const h = (location.hash || '').replace('#', '');
    if (['home', 'study', 'games', 'kingdom', 'profile'].indexOf(h) >= 0) switchView(h, { silent: true });
    else switchView('home', { silent: true });

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
