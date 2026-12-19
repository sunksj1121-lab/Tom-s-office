/* ==========================================================================
   DeskFlow — Desk Setup Builder + Deep-Work Focus Timer
   Single-page static app. No dependencies. Stores everything in localStorage.
   ========================================================================== */
(() => {
  'use strict';

  /* ------------------------------ helpers ------------------------------ */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  };

  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  /* ------------------------------- storage ------------------------------ */

  const K = {
    lang: 'deskflow.v1.lang',
    theme: 'deskflow.v1.theme',
    items: 'deskflow.v1.items',
    mat: 'deskflow.v1.mat',
    timer: 'deskflow.v1.timer',
    stats: 'deskflow.v1.stats',
    goal: 'deskflow.v1.goal',
    checklist: 'deskflow.v1.checklist',
  };

  /* -------------------------------- data -------------------------------- */

  const ITEMS = [
    { id: 'laptop', group: 'base', krw: 0, usd: 0 },
    { id: 'monitor', group: 'base', krw: 0, usd: 0 },
    { id: 'keyboard', group: 'base', krw: 0, usd: 0 },
    { id: 'mouse', group: 'base', krw: 0, usd: 0 },
    { id: 'stand', group: 'core', krw: 38000, usd: 29 },
    { id: 'mat', group: 'core', krw: 29000, usd: 22, variants: { felt: { krw: 29000, usd: 22 }, pu: { krw: 42000, usd: 32 } } },
    { id: 'bookstand', group: 'core', krw: 24000, usd: 18 },
    { id: 'palmrest', group: 'core', krw: 18000, usd: 14 },
    { id: 'cabletray', group: 'core', krw: 22000, usd: 17 },
    { id: 'screenbar', group: 'addon', krw: 49000, usd: 36 },
    { id: 'headstand', group: 'addon', krw: 19000, usd: 15 },
  ];

  const DEFAULT_ITEMS = {
    laptop: true, monitor: true, keyboard: true, mouse: true,
    stand: true, mat: true, bookstand: true, palmrest: true, cabletray: true,
    screenbar: false, headstand: false,
  };

  const ICONS = {
    laptop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/></svg>',
    monitor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
    keyboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
    mouse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/></svg>',
    stand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15h14"/><path d="M7 15l5-10 5 10"/><path d="M9 15v4M15 15v4"/></svg>',
    mat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h10"/></svg>',
    bookstand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.5-5-1.5-8-1v12c3-.5 6-.5 8 1 2-1.5 5-1.5 8-1V5c-3-.5-6-.5-8 1z"/><path d="M12 6v12"/></svg>',
    palmrest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="8" width="20" height="8" rx="4"/><path d="M6 12h12"/></svg>',
    cabletray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="6" rx="2"/><path d="M8 11c0 4-2 5-3 7M12 11v7M16 11c0 4 2 5 3 7"/></svg>',
    screenbar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="4" rx="2"/><path d="M7 11l-2 6M12 12v6M17 11l2 6"/></svg>',
    headstand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V9"/><path d="M8 20h8"/><path d="M6 11a6 6 0 0 1 12 0"/><rect x="4" y="11" width="4" height="6" rx="2"/><rect x="16" y="11" width="4" height="6" rx="2"/></svg>',
  };

  /* ------------------------------- i18n --------------------------------- */

  const I18N = {
    ko: {
      docTitle: 'DeskFlow — 데스크 셋업 빌더 & 딥워크 타이머',
      brandTag: '데스크 셋업 빌더 · 딥워크 타이머',
      navBuilder: '데스크 빌더',
      navTimer: '딥워크 타이머',

      heroBadge: 'MICRO SAAS · MVP 01',
      heroTitle1: '책상은 셋업하고,',
      heroTitle2: '집중은 지키세요.',
      heroSub: '예산에 맞춰 데스크 소품을 고르고 실시간 프리뷰로 확인한 뒤, 곧바로 딥워크 타이머로 오늘의 집중을 기록하세요.',
      heroCta1: '데스크 셋업 시작하기',
      heroCta2: '딥워크 타이머 켜기',
      chip1: '3가지 무드 프리셋',
      chip2: '핵심 소품 5종 + 업그레이드',
      chip3: '25 · 50분 · 커스텀 타이머',
      chip4: '브라우저에 자동 저장',

      builderEyebrow: '01 — DESK SETUP BUILDER',
      builderTitle: '나만의 데스크 셋업 만들기',
      builderDesc: '무드 프리셋을 고르고 소품을 토글하면 탑뷰 프리뷰와 예상 예산이 실시간으로 바뀝니다.',
      previewCap: '실시간 탑뷰 프리뷰',
      previewHint: '아이템을 눌러 켜고 끌 수 있어요',
      previewCount: '소품 {n}개 선택됨',

      presetTitle: '무드 프리셋',
      presetBlack: 'Minimal Matte Black',
      presetBlackSub: '무광 블랙 미니멀',
      presetWood: 'Warm Wood Study',
      presetWoodSub: '월넛 우드 스터디',
      presetWhite: 'Clean White Setup',
      presetWhiteSub: '클린 화이트',

      itemsTitle: '데스크 아이템',
      groupBase: '기본 구성 · 무료 포함',
      groupCore: '핵심 소품 · Track A',
      groupAddon: '업그레이드 추가',
      included: '기본 포함',

      item_laptop: '노트북',
      item_monitor: '모니터',
      item_keyboard: '키보드',
      item_mouse: '마우스',
      item_stand: '알루미늄 노트북 거치대',
      item_mat: '데스크매트',
      item_bookstand: '접이식 독서대',
      item_palmrest: '메모리폼 팜레스트',
      item_cabletray: '케이블 정리 트레이',
      item_screenbar: '모니터 라이트',
      item_headstand: '헤드폰 스탠드',

      desc_laptop: '메인 작업 화면',
      desc_monitor: '확장 외부 디스플레이',
      desc_keyboard: '기본 입력 장치',
      desc_mouse: '기본 포인팅 장치',
      desc_stand: '시선을 눈높이로, 목·어깨 부담 완화',
      desc_mat: '소음·스크래치 방지, 넓은 작업 면적',
      desc_bookstand: '교재를 세워 두는 각도 조절 독서대',
      desc_palmrest: '손목을 받쳐 주는 저반발 메모리폼',
      desc_cabletray: '책상 뒤 케이블을 한곳에 숨김',
      desc_screenbar: '반사 없이 책상면만 비추는 조명',
      desc_headstand: '헤드폰 보관 + 책상 정돈',

      matFelt: '펠트',
      matPu: 'PU 가죽',

      budgetLabel: '예상 세팅 예산',
      budgetSub: '기본 구성(노트북·모니터·키보드·마우스)을 뺀 소품 금액',
      budgetCount: '소품 {n}개',
      recoTitle: '추천 이유',
      recoEmpty: '소품을 선택하면 이 셋업에 맞는 추천 이유가 여기에 표시됩니다.',
      recoTheme_black: '무광 블랙 톤이라 모니터 빛이 튀지 않고, 밤늦게까지 집중해도 눈이 덜 피로합니다.',
      recoTheme_wood: '월넛 우드의 따뜻한 톤이 차가운 화면과 균형을 이뤄 장시간 공부의 피로를 덜어 줍니다.',
      recoTheme_white: '밝은 화이트 톤으로 책상이 넓어 보이고, 낮 시간대 집중에 산뜻한 분위기를 줍니다.',
      reco_stand: '노트북 화면을 눈높이로 올려 목·어깨 부담을 줄여 줍니다.',
      reco_mat_felt: '펠트 매트가 키보드·마우스 소음을 잡아 주고 차분한 질감을 더합니다.',
      reco_mat_pu: 'PU 가죽 매트가 책상을 긁힘과 오염에서 보호해 오래 쓸 수 있습니다.',
      reco_bookstand: '교재를 세워 두어 필기할 때 고개를 숙이는 자세를 줄여 줍니다.',
      reco_palmrest: '손목을 받쳐 주어 타이핑·마우스 사용 시 손목 피로를 덜어 줍니다.',
      reco_cabletray: '케이블을 책상 뒤로 숨겨 시야가 넓고 깔끔해집니다.',
      reco_screenbar: '화면 반사 없이 책상면만 밝혀 늦은 밤에도 눈을 편하게 지켜 줍니다.',
      reco_headstand: '헤드폰을 세워 두어 책상 위 공간을 넓게 씁니다.',

      ctaTitle: '선택한 소품 보기',
      ctaNote: '각 소품의 제휴·스마트스토어 링크는 곧 연결됩니다.',
      ctaEmpty: '선택한 소품이 없습니다. 위에서 아이템을 켜 보세요.',
      ctaButton: '이 셋업 소품 보기',
      toastCta: '제휴 링크는 준비 중이에요. 곧 스마트스토어와 연결됩니다.',

      timerEyebrow: '02 — DEEP-WORK FOCUS TIMER',
      timerTitle: '딥워크 타이머',
      timerDesc: '25분 포모도로, 50분 딥워크, 또는 원하는 만큼 설정하세요. 세션을 마치면 부드러운 차임벨이 울리고 오늘의 기록이 쌓입니다.',
      modePomo: '포모도로',
      modeDeep: '딥워크',
      modeCustom: '커스텀',
      customLabel: '분',
      apply: '적용',
      statusIdle: '준비됨',
      statusRunning: '집중 중',
      statusPaused: '일시정지',
      statusDone: '세션 완료',
      btnStart: '시작',
      btnPause: '일시정지',
      btnResume: '계속하기',
      btnRestart: '다시 시작',
      btnReset: '리셋',
      chimeTestTitle: '차임벨 미리듣기',
      chimeNote: '완료 시 부드러운 차임벨이 울려요 · 외부 오디오 파일 없이 브라우저에서 생성',
      toastDone: '집중 세션 완료! 오늘의 기록에 저장했어요.',

      goalLabel: '이번 세션 집중 목표',
      goalPlaceholder: '예: 미적분 기출 2세트 풀기',
      statSessions: '오늘 완료 세션',
      statTime: '오늘 누적 집중',

      checklistTitle: '데스크 체크리스트',
      check1: '물 한 잔 책상에 두기',
      check2: '폰은 손이 닿지 않는 곳에 두기',
      check3: '불필요한 탭·알림 끄기',
      check4: '이번 세션 목표 한 줄 적기',
      checkProgress: '{a} / {b} 완료',

      footerTagline: '데스크 셋업과 딥워크를 한곳에.',
      footerNote: '모든 설정과 기록은 이 브라우저에만 저장됩니다.',
    },

    en: {
      docTitle: 'DeskFlow — Desk Setup Builder & Deep-Work Timer',
      brandTag: 'Desk Setup Builder · Deep-Work Timer',
      navBuilder: 'Desk Builder',
      navTimer: 'Focus Timer',

      heroBadge: 'MICRO SAAS · MVP 01',
      heroTitle1: 'Set up your desk.',
      heroTitle2: 'Protect your focus.',
      heroSub: 'Pick the gear that fits your budget, preview it live from above, then start a deep-work session and log your focus right away.',
      heroCta1: 'Start building your desk',
      heroCta2: 'Open the focus timer',
      chip1: '3 mood presets',
      chip2: '5 core gear items + upgrades',
      chip3: '25 · 50 min · custom timer',
      chip4: 'Saved in your browser',

      builderEyebrow: '01 — DESK SETUP BUILDER',
      builderTitle: 'Build your desk setup',
      builderDesc: 'Pick a mood preset and toggle gear — the top-view preview and estimated budget update in real time.',
      previewCap: 'Live top-view preview',
      previewHint: 'Tap an item to toggle it on or off',
      previewCount: '{n} items selected',

      presetTitle: 'Mood preset',
      presetBlack: 'Minimal Matte Black',
      presetBlackSub: 'Matte black minimal',
      presetWood: 'Warm Wood Study',
      presetWoodSub: 'Walnut wood study',
      presetWhite: 'Clean White Setup',
      presetWhiteSub: 'Bright clean white',

      itemsTitle: 'Desk items',
      groupBase: 'Essentials · included',
      groupCore: 'Core gear · Track A',
      groupAddon: 'Optional upgrades',
      included: 'Included',

      item_laptop: 'Laptop',
      item_monitor: 'Monitor',
      item_keyboard: 'Keyboard',
      item_mouse: 'Mouse',
      item_stand: 'Aluminum Laptop Stand',
      item_mat: 'Desk Mat',
      item_bookstand: 'Foldable Book Stand',
      item_palmrest: 'Memory Foam Palm Rest',
      item_cabletray: 'Cable Management Tray',
      item_screenbar: 'Screen Bar Light',
      item_headstand: 'Headphone Stand',

      desc_laptop: 'Your main work screen',
      desc_monitor: 'External display for more room',
      desc_keyboard: 'Everyday typing',
      desc_mouse: 'Everyday pointing',
      desc_stand: 'Raises the screen to eye level',
      desc_mat: 'Less noise, no scratches, more room',
      desc_bookstand: 'Angle-adjustable stand for textbooks',
      desc_palmrest: 'Low-rebound foam for your wrists',
      desc_cabletray: 'Hides cables behind the desk',
      desc_screenbar: 'Lights the desk with zero glare',
      desc_headstand: 'Stores headphones, frees desk space',

      matFelt: 'Felt',
      matPu: 'PU leather',

      budgetLabel: 'Estimated setup budget',
      budgetSub: 'Gear only — core devices (laptop, monitor, keyboard, mouse) excluded',
      budgetCount: '{n} items',
      recoTitle: 'Why this setup',
      recoEmpty: 'Select some gear and the reasons behind this setup will appear here.',
      recoTheme_black: 'A matte black surface keeps monitor glare low and stays easy on the eyes during late-night deep work.',
      recoTheme_wood: 'Warm walnut balances a cold screen and takes the edge off long study sessions.',
      recoTheme_white: 'A bright white surface makes the desk feel bigger and adds a clean daytime mood.',
      reco_stand: 'Brings the laptop screen up to eye level to ease neck and shoulder strain.',
      reco_mat_felt: 'Felt damps keyboard and mouse noise and adds a calm texture.',
      reco_mat_pu: 'PU leather protects the desk from scratches and spills for the long run.',
      reco_bookstand: 'Holds textbooks upright so you look down less while taking notes.',
      reco_palmrest: 'Supports your wrists to reduce fatigue during long typing or mousing.',
      reco_cabletray: 'Tucks cables behind the desk for a wider, cleaner view.',
      reco_screenbar: 'Lights just the desk surface with no screen glare, even late at night.',
      reco_headstand: 'Stands your headphones up and keeps the desk tidy.',

      ctaTitle: 'Shop your selected gear',
      ctaNote: 'Affiliate and store links for each item are coming soon.',
      ctaEmpty: 'No gear selected yet. Toggle an item above.',
      ctaButton: 'View this item',
      toastCta: 'Affiliate link coming soon.',

      timerEyebrow: '02 — DEEP-WORK FOCUS TIMER',
      timerTitle: 'Deep-Work Focus Timer',
      timerDesc: 'Run a 25-minute pomodoro, a 50-minute deep-work block, or any length you like. A soft chime marks the end, and your daily record builds up.',
      modePomo: 'Pomodoro',
      modeDeep: 'Deep Work',
      modeCustom: 'Custom',
      customLabel: 'min',
      apply: 'Set',
      statusIdle: 'Ready',
      statusRunning: 'Focusing',
      statusPaused: 'Paused',
      statusDone: 'Session complete',
      btnStart: 'Start',
      btnPause: 'Pause',
      btnResume: 'Resume',
      btnRestart: 'Start again',
      btnReset: 'Reset',
      chimeTestTitle: 'Preview chime',
      chimeNote: 'A soft chime plays when time is up · generated in-browser, no audio files',
      toastDone: 'Focus session complete! Saved to today’s record.',

      goalLabel: 'Focus goal for this session',
      goalPlaceholder: 'e.g. Finish a calculus problem set',
      statSessions: 'Sessions today',
      statTime: 'Focus time today',

      checklistTitle: 'Desk checklist',
      check1: 'Water within reach',
      check2: 'Phone out of reach',
      check3: 'Close extra tabs and alerts',
      check4: 'Write one line for today’s goal',
      checkProgress: '{a} of {b} done',

      footerTagline: 'Desk setup and deep work in one place.',
      footerNote: 'All settings and records stay in this browser only.',
    },
  };

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || (I18N.en && I18N.en[key]) || key;

  /* ------------------------------- state -------------------------------- */

  const storedItems = load(K.items, {});
  const itemsState = { ...DEFAULT_ITEMS };
  if (storedItems && typeof storedItems === 'object') {
    ITEMS.forEach((it) => {
      if (typeof storedItems[it.id] === 'boolean') itemsState[it.id] = storedItems[it.id];
    });
  }

  const storedLang = load(K.lang, null);
  const state = {
    lang: storedLang === 'en' || storedLang === 'ko'
      ? storedLang
      : ((navigator.language || '').toLowerCase().startsWith('ko') ? 'ko' : 'en'),
    theme: ['black', 'wood', 'white'].includes(load(K.theme, 'black')) ? load(K.theme, 'black') : 'black',
    items: itemsState,
    mat: load(K.mat, 'felt') === 'pu' ? 'pu' : 'felt',
    goal: typeof load(K.goal, '') === 'string' ? load(K.goal, '') : '',
    checklist: null,
  };

  /* ------------------------------ DOM refs ------------------------------ */

  const previewStage = $('#previewStage');
  const deskSvg = $('#deskSvg');
  const previewMood = $('#previewMood');
  const previewCount = $('#previewCount');
  const pvCables = $('#pv-cables');
  const presetCards = $('#presetCards');
  const listBase = $('#listBase');
  const listCore = $('#listCore');
  const listAddon = $('#listAddon');
  const budgetCount = $('#budgetCount');
  const budgetTotal = $('#budgetTotal');
  const budgetAlt = $('#budgetAlt');
  const recoList = $('#recoList');
  const ctaList = $('#ctaList');

  const timerCard = $('.timer-card');
  const modeTabs = $('#modeTabs');
  const customRow = $('#customRow');
  const customMinInput = $('#customMin');
  const customApply = $('#customApply');
  const ringProgress = $('#ringProgress');
  const timerStatus = $('#timerStatus');
  const timerDisplay = $('#timerDisplay');
  const timerGoalPreview = $('#timerGoalPreview');
  const timerToggle = $('#timerToggle');
  const timerReset = $('#timerReset');
  const chimeTest = $('#chimeTest');
  const goalInput = $('#goalInput');
  const statSessions = $('#statSessions');
  const statTime = $('#statTime');
  const checklistEl = $('#checklist');
  const checklistProgress = $('#checklistProgress');
  const toastEl = $('#toast');

  /* --------------------------- builder helpers -------------------------- */

  const currentPrice = (it) => (it.variants ? it.variants[state.mat] : { krw: it.krw, usd: it.usd });

  const priceText = (it, price) => (state.lang === 'ko'
    ? `₩${price.krw.toLocaleString('ko-KR')}`
    : `$${price.usd}`);

  function totals() {
    let krw = 0, usd = 0, count = 0;
    ITEMS.forEach((it) => {
      if (it.group !== 'base' && state.items[it.id]) {
        const p = currentPrice(it);
        krw += p.krw; usd += p.usd; count += 1;
      }
    });
    return { krw, usd, count };
  }

  function applyStaticLang() {
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach((el) => { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
    $$('[data-i18n-title]').forEach((el) => { el.setAttribute('title', t(el.dataset.i18nTitle)); });
    $$('.lang-btn').forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderPresets() {
    $$('.preset-card', presetCards).forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.preset === state.theme ? 'true' : 'false');
    });
  }

  function renderItems() {
    const lists = { base: listBase, core: listCore, addon: listAddon };
    Object.values(lists).forEach((ul) => { ul.innerHTML = ''; });

    ITEMS.forEach((it) => {
      const on = !!state.items[it.id];
      const price = it.group === 'base' ? t('included') : priceText(it, currentPrice(it));
      const li = document.createElement('li');
      li.className = 'item-row' + (on ? ' on' : '');
      li.dataset.item = it.id;

      let html = `
        <button type="button" class="item-toggle" data-item="${it.id}" aria-pressed="${on}">
          <span class="item-icon" aria-hidden="true">${ICONS[it.id] || ''}</span>
          <span class="item-info">
            <span class="item-name">${esc(t('item_' + it.id))}</span>
            <span class="item-desc">${esc(t('desc_' + it.id))}</span>
          </span>
          <span class="item-price">${esc(price)}</span>
          <span class="switch" aria-hidden="true"></span>
        </button>`;

      if (it.variants && on) {
        html += `
          <div class="mat-variants" role="group" aria-label="${esc(t('item_mat'))}">
            <button type="button" class="mat-variant${state.mat === 'felt' ? ' active' : ''}" data-mat="felt" aria-pressed="${state.mat === 'felt'}">${esc(t('matFelt'))}</button>
            <button type="button" class="mat-variant${state.mat === 'pu' ? ' active' : ''}" data-mat="pu" aria-pressed="${state.mat === 'pu'}">${esc(t('matPu'))}</button>
          </div>`;
      }

      li.innerHTML = html;
      lists[it.group].appendChild(li);
    });
  }

  function renderBudget() {
    const { krw, usd, count } = totals();
    budgetCount.textContent = t('budgetCount').replace('{n}', count);
    const kr = `₩${krw.toLocaleString(state.lang === 'ko' ? 'ko-KR' : 'en-US')}`;
    if (state.lang === 'ko') {
      budgetTotal.textContent = kr;
      budgetAlt.textContent = `≈ $${usd} USD`;
    } else {
      budgetTotal.textContent = `$${usd} USD`;
      budgetAlt.textContent = `≈ ${kr} KRW`;
    }
  }

  function renderReco() {
    const selected = ITEMS.filter((it) => it.group !== 'base' && state.items[it.id]);
    const lines = [];
    if (!selected.length) {
      lines.push({ text: t('recoEmpty'), empty: true });
    } else {
      lines.push({ text: t('recoTheme_' + state.theme) });
      selected.forEach((it) => {
        const key = it.id === 'mat' ? (state.mat === 'felt' ? 'reco_mat_felt' : 'reco_mat_pu') : ('reco_' + it.id);
        lines.push({ text: t(key) });
      });
    }
    const spark = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg>';
    recoList.innerHTML = lines.map((l) => `<li${l.empty ? ' class="reco-empty"' : ''}>${spark}<span>${esc(l.text)}</span></li>`).join('');
  }

  function renderCta() {
    const selected = ITEMS.filter((it) => it.group !== 'base' && state.items[it.id]);
    if (!selected.length) {
      ctaList.innerHTML = `<div class="cta-empty">${esc(t('ctaEmpty'))}</div>`;
      return;
    }
    const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
    ctaList.innerHTML = selected.map((it) => {
      const p = currentPrice(it);
      const variant = it.id === 'mat' ? ` (${t(state.mat === 'felt' ? 'matFelt' : 'matPu')})` : '';
      const name = t('item_' + it.id) + variant;
      return `
        <div class="cta-row">
          <div class="cta-item">
            <span class="cta-dot" aria-hidden="true"></span>
            <span class="cta-name">${esc(name)}</span>
            <span class="cta-price">${esc(priceText(it, p))}</span>
          </div>
          <a class="btn-cta" href="#" data-affiliate="${it.id}" aria-label="${esc(t('ctaButton') + ' — ' + name)}">${esc(t('ctaButton'))}${arrow}</a>
        </div>`;
    }).join('');
  }

  function renderPreview() {
    previewStage.dataset.theme = state.theme;
    previewMood.textContent = t('preset' + state.theme.charAt(0).toUpperCase() + state.theme.slice(1));
    deskSvg.classList.toggle('mat-felt', state.mat === 'felt');
    deskSvg.classList.toggle('mat-pu', state.mat === 'pu');

    $$('.preview-item', deskSvg).forEach((g) => {
      const id = g.dataset.pv;
      g.classList.toggle('on', !!state.items[id]);
      const titleEl = g.querySelector('title');
      if (titleEl) titleEl.textContent = t('item_' + id);
    });

    pvCables.classList.toggle('on', !!state.items.monitor && !state.items.cabletray);
    previewCount.textContent = t('previewCount').replace('{n}', totals().count);
  }

  /* ----------------------------- timer logic ---------------------------- */

  const RING_C = 2 * Math.PI * 112;
  const timerState = {
    mode: '25',
    customMin: 30,
    duration: 25 * 60,
    remaining: 25 * 60,
    running: false,
    endAt: null,
    status: 'idle', // idle | running | paused | done
  };
  let tickId = null;

  const timerDurationFor = (mode, customMin) => {
    if (mode === '25') return 25 * 60;
    if (mode === '50') return 50 * 60;
    return clamp(Math.round(customMin), 1, 240) * 60;
  };

  const fmtTime = (sec) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  function fmtDuration(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    if (state.lang === 'ko') {
      if (h > 0) return m ? `${h}시간 ${m}분` : `${h}시간`;
      return `${m}분`;
    }
    if (h > 0) return m ? `${h}h ${m}m` : `${h}h`;
    return `${m}m`;
  }

  function todayStats() {
    const key = todayKey();
    let s = load(K.stats, null);
    if (!s || s.date !== key || typeof s.sessions !== 'number' || typeof s.minutes !== 'number') {
      s = { date: key, sessions: 0, minutes: 0 };
      save(K.stats, s);
    }
    return s;
  }

  function renderStats() {
    const s = todayStats();
    statSessions.textContent = state.lang === 'ko' ? `${s.sessions}회` : `${s.sessions}`;
    statTime.textContent = fmtDuration(s.minutes);
  }

  function restoreTimer() {
    const saved = load(K.timer, null);
    if (!saved || typeof saved !== 'object') return;
    timerState.mode = ['25', '50', 'custom'].includes(saved.mode) ? saved.mode : '25';
    timerState.customMin = clamp(Math.round(Number(saved.customMin) || 30), 1, 240);
    timerState.duration = timerDurationFor(timerState.mode, timerState.customMin);
    if (typeof saved.duration === 'number' && saved.duration > 0 && saved.duration <= 240 * 60) {
      timerState.duration = Math.round(saved.duration);
    }
    timerState.remaining = clamp(Number(saved.remaining) || timerState.duration, 0, timerState.duration);
    timerState.running = false;
    timerState.endAt = null;
    timerState.status = 'idle';

    if (saved.status === 'paused') {
      timerState.status = 'paused';
    } else if (saved.status === 'done') {
      timerState.status = 'done';
      timerState.remaining = 0;
    } else if (saved.status === 'running' && saved.endAt) {
      const remMs = saved.endAt - Date.now();
      if (remMs > 0) {
        timerState.running = true;
        timerState.endAt = saved.endAt;
        timerState.remaining = remMs / 1000;
        timerState.status = 'running';
        startTicking();
      } else {
        timerState.status = 'running';
        timerState.endAt = saved.endAt;
        completeSession(true);
      }
    }
  }

  function persistTimer() {
    save(K.timer, {
      mode: timerState.mode,
      customMin: timerState.customMin,
      duration: timerState.duration,
      remaining: Math.round(timerState.remaining * 10) / 10,
      status: timerState.running ? 'running' : timerState.status,
      endAt: timerState.running ? timerState.endAt : null,
    });
  }

  function updateTimerClock() {
    timerDisplay.textContent = fmtTime(timerState.remaining);
    const frac = timerState.duration > 0 ? clamp(timerState.remaining / timerState.duration, 0, 1) : 0;
    ringProgress.style.strokeDashoffset = String(RING_C * frac);
    ringProgress.style.opacity = frac >= 0.9999 ? '0' : '1';

    if (timerState.running) {
      document.title = `⏱ ${fmtTime(timerState.remaining)} — DeskFlow`;
    } else if (timerState.status === 'paused') {
      document.title = `⏸ ${fmtTime(timerState.remaining)} — DeskFlow`;
    } else {
      document.title = t('docTitle');
    }
  }

  function updateGoalPreview() {
    timerGoalPreview.textContent = state.goal.trim();
  }

  function renderTimer() {
    $$('.mode-tab', modeTabs).forEach((b) => {
      const sel = b.dataset.mode === timerState.mode;
      b.setAttribute('aria-selected', sel ? 'true' : 'false');
    });
    customRow.hidden = timerState.mode !== 'custom';
    if (document.activeElement !== customMinInput) customMinInput.value = timerState.customMin;

    timerCard.classList.toggle('is-running', timerState.running);
    timerCard.classList.toggle('is-paused', !timerState.running && timerState.status === 'paused');
    timerCard.classList.toggle('is-done', !timerState.running && timerState.status === 'done');

    const statusKey = timerState.running
      ? 'statusRunning'
      : ({ idle: 'statusIdle', paused: 'statusPaused', done: 'statusDone' }[timerState.status] || 'statusIdle');
    timerStatus.textContent = t(statusKey);

    let btnKey = 'btnStart';
    if (timerState.running) btnKey = 'btnPause';
    else if (timerState.status === 'paused') btnKey = 'btnResume';
    else if (timerState.status === 'done') btnKey = 'btnRestart';
    timerToggle.textContent = t(btnKey);
    timerReset.textContent = t('btnReset');
    chimeTest.setAttribute('aria-label', t('chimeTestTitle'));

    updateTimerClock();
    updateGoalPreview();
  }

  function startTicking() {
    if (tickId != null) return;
    tickId = setInterval(tick, 250);
  }

  function stopTicking() {
    if (tickId != null) { clearInterval(tickId); tickId = null; }
  }

  function tick() {
    if (!timerState.running || !timerState.endAt) { stopTicking(); return; }
    const remMs = timerState.endAt - Date.now();
    if (remMs <= 0) { completeSession(false); return; }
    timerState.remaining = remMs / 1000;
    updateTimerClock();
  }

  function completeSession(silent) {
    stopTicking();
    timerState.running = false;
    timerState.endAt = null;
    timerState.remaining = 0;
    timerState.status = 'done';

    const mins = Math.max(1, Math.round(timerState.duration / 60));
    const s = todayStats();
    s.sessions += 1;
    s.minutes += mins;
    save(K.stats, s);

    persistTimer();
    renderTimer();
    renderStats();

    if (!silent) {
      playChime();
      try { if (navigator.vibrate) navigator.vibrate([120, 70, 120]); } catch (e) { /* ignore */ }
    }
    showToast(t('toastDone'));
  }

  function toggleTimer() {
    if (timerState.running) {
      timerState.remaining = Math.max(0, (timerState.endAt - Date.now()) / 1000);
      timerState.running = false;
      timerState.endAt = null;
      timerState.status = 'paused';
      stopTicking();
      persistTimer();
      renderTimer();
      return;
    }
    ensureAudio();
    if (timerState.status === 'done' || timerState.remaining <= 0) {
      timerState.duration = timerDurationFor(timerState.mode, timerState.customMin);
      timerState.remaining = timerState.duration;
    }
    timerState.running = true;
    timerState.status = 'running';
    timerState.endAt = Date.now() + timerState.remaining * 1000;
    startTicking();
    persistTimer();
    renderTimer();
  }

  function resetTimer() {
    stopTicking();
    timerState.running = false;
    timerState.endAt = null;
    timerState.status = 'idle';
    timerState.duration = timerDurationFor(timerState.mode, timerState.customMin);
    timerState.remaining = timerState.duration;
    persistTimer();
    renderTimer();
  }

  function setMode(mode) {
    if (!['25', '50', 'custom'].includes(mode)) return;
    stopTicking();
    timerState.mode = mode;
    timerState.running = false;
    timerState.endAt = null;
    timerState.status = 'idle';
    timerState.duration = timerDurationFor(mode, timerState.customMin);
    timerState.remaining = timerState.duration;
    persistTimer();
    renderTimer();
  }

  function applyCustom() {
    const v = clamp(Math.round(Number(customMinInput.value) || timerState.customMin), 1, 240);
    timerState.customMin = v;
    customMinInput.value = v;
    if (timerState.mode === 'custom') {
      setMode('custom');
    } else {
      persistTimer();
    }
  }

  /* ------------------------------ checklist ----------------------------- */

  const CHECK_KEYS = ['check1', 'check2', 'check3', 'check4'];

  function ensureChecklist() {
    const key = todayKey();
    let cl = load(K.checklist, null);
    if (!cl || cl.date !== key || !Array.isArray(cl.done) || cl.done.length !== CHECK_KEYS.length) {
      cl = { date: key, done: CHECK_KEYS.map(() => false) };
      save(K.checklist, cl);
    }
    state.checklist = cl;
    return cl;
  }

  function updateChecklistProgress() {
    const done = state.checklist ? state.checklist.done.filter(Boolean).length : 0;
    checklistProgress.textContent = t('checkProgress').replace('{a}', done).replace('{b}', CHECK_KEYS.length);
  }

  function renderChecklist() {
    const cl = ensureChecklist();
    const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    checklistEl.innerHTML = CHECK_KEYS.map((k, i) => `
      <li>
        <label class="check-item">
          <input class="check-input" type="checkbox" data-idx="${i}"${cl.done[i] ? ' checked' : ''}>
          <span class="check-box" aria-hidden="true">${tick}</span>
          <span class="check-text">${esc(t(k))}</span>
        </label>
      </li>`).join('');
    updateChecklistProgress();
  }

  /* ------------------------------ SVG keys ------------------------------ */

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function buildKeys() {
    const kb = $('#kbKeys');
    if (kb && !kb.childElementCount) {
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 12; c += 1) {
          const rect = document.createElementNS(SVG_NS, 'rect');
          rect.setAttribute('x', 365 + c * 11);
          rect.setAttribute('y', 237 + r * 10);
          rect.setAttribute('width', 9);
          rect.setAttribute('height', 8);
          rect.setAttribute('rx', 2);
          rect.setAttribute('class', 'kb-key');
          kb.appendChild(rect);
        }
      }
    }
    const lk = $('#laptopKeys');
    if (lk && !lk.childElementCount) {
      for (let r = 0; r < 4; r += 1) {
        for (let c = 0; c < 12; c += 1) {
          const rect = document.createElementNS(SVG_NS, 'rect');
          rect.setAttribute('x', 11 + c * 11);
          rect.setAttribute('y', 34 + r * 10);
          rect.setAttribute('width', 9);
          rect.setAttribute('height', 8);
          rect.setAttribute('rx', 2);
          rect.setAttribute('class', 'laptop-key');
          lk.appendChild(rect);
        }
      }
    }
  }

  /* ------------------------------- audio -------------------------------- */

  let audioCtx = null;

  function ensureAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        const p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) { /* audio unavailable */ }
    return audioCtx;
  }

  // Soft bell-like arpeggio (G5 → B5 → E6) synthesized with Web Audio — no files needed.
  function playChime() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + 0.05;
      const master = ctx.createGain();
      master.gain.value = 0.55;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4200;
      master.connect(lp);
      lp.connect(ctx.destination);

      const notes = [
        { f: 783.99, t: 0 },     // G5
        { f: 987.77, t: 0.2 },   // B5
        { f: 1318.51, t: 0.4 },  // E6
      ];

      notes.forEach(({ f, t: dt }) => {
        const t0 = now + dt;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(0.34, t0 + 0.025);
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.8);
        env.connect(master);

        [
          { freq: f, type: 'sine', amp: 1 },
          { freq: f * 2, type: 'sine', amp: 0.18 },
          { freq: f * 3.01, type: 'triangle', amp: 0.05 },
        ].forEach(({ freq, type, amp }) => {
          const osc = ctx.createOscillator();
          osc.type = type;
          osc.frequency.value = freq;
          const g = ctx.createGain();
          g.gain.value = amp;
          osc.connect(g);
          g.connect(env);
          osc.start(t0);
          osc.stop(t0 + 1.9);
        });
      });
    } catch (e) { /* ignore audio errors */ }
  }

  /* ------------------------- toast + notifications ---------------------- */

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.classList.remove('show'); }, 2600);
  }

  /* ------------------------------- render ------------------------------- */

  function renderAll() {
    applyStaticLang();
    renderPresets();
    renderItems();
    renderBudget();
    renderReco();
    renderCta();
    renderPreview();
    renderTimer();
    renderStats();
    renderChecklist();
    if (goalInput.value !== state.goal) goalInput.value = state.goal;
  }

  function setLang(lang) {
    if (lang !== 'ko' && lang !== 'en') return;
    state.lang = lang;
    save(K.lang, lang);
    renderAll();
  }

  /* ------------------------------- events ------------------------------- */

  function bindEvents() {
    // language toggle
    $$('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    // preset cards
    presetCards.addEventListener('click', (e) => {
      const btn = e.target.closest('.preset-card');
      if (!btn) return;
      state.theme = btn.dataset.preset;
      save(K.theme, state.theme);
      renderAll();
    });

    // item toggles / mat variants / CTA placeholders (delegated)
    const builderPanel = $('#builderPanel');
    builderPanel.addEventListener('click', (e) => {
      const matBtn = e.target.closest('.mat-variant');
      if (matBtn) {
        state.mat = matBtn.dataset.mat === 'pu' ? 'pu' : 'felt';
        save(K.mat, state.mat);
        renderAll();
        return;
      }
      const cta = e.target.closest('.btn-cta');
      if (cta) {
        e.preventDefault();
        const id = cta.dataset.affiliate;
        showToast(`${t('item_' + id)} — ${t('toastCta')}`);
        return;
      }
      const toggle = e.target.closest('.item-toggle');
      if (!toggle) return;
      const id = toggle.dataset.item;
      if (!Object.prototype.hasOwnProperty.call(state.items, id)) return;
      state.items[id] = !state.items[id];
      save(K.items, state.items);
      renderAll();
    });

    // preview items are clickable too
    const onPreviewActivate = (e) => {
      const g = e.target.closest ? e.target.closest('[data-pv]') : null;
      if (!g) return;
      const id = g.dataset.pv;
      if (!Object.prototype.hasOwnProperty.call(state.items, id)) return;
      state.items[id] = !state.items[id];
      save(K.items, state.items);
      renderAll();
    };
    deskSvg.addEventListener('click', onPreviewActivate);
    deskSvg.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const g = e.target.closest ? e.target.closest('[data-pv]') : null;
        if (g) { e.preventDefault(); onPreviewActivate(e); }
      }
    });

    // timer
    modeTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.mode-tab');
      if (tab) setMode(tab.dataset.mode);
    });
    customApply.addEventListener('click', applyCustom);
    customMinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyCustom(); }
    });
    customMinInput.addEventListener('change', () => {
      const v = clamp(Math.round(Number(customMinInput.value) || timerState.customMin), 1, 240);
      customMinInput.value = v;
    });
    timerToggle.addEventListener('click', toggleTimer);
    timerReset.addEventListener('click', resetTimer);
    chimeTest.addEventListener('click', playChime);

    // goal
    goalInput.addEventListener('input', () => {
      state.goal = goalInput.value;
      save(K.goal, state.goal);
      updateGoalPreview();
    });

    // checklist
    checklistEl.addEventListener('change', (e) => {
      const input = e.target.closest('.check-input');
      if (!input || !state.checklist) return;
      const idx = Number(input.dataset.idx);
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.checklist.done.length) return;
      state.checklist.done[idx] = input.checked;
      save(K.checklist, state.checklist);
      updateChecklistProgress();
    });

    // keep "today" fresh if the tab stays open past midnight
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        if (timerState.running && timerState.endAt) tick();
        renderStats();
        if (!state.checklist || state.checklist.date !== todayKey()) renderChecklist();
      }
    });
  }

  /* -------------------------------- init -------------------------------- */

  buildKeys();
  bindEvents();
  restoreTimer();
  renderAll();
})();
