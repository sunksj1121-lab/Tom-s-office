/* ==========================================================================
   STUDYVERSE — QUIZ BANK (Phase 4.5 · 학습 게이트)
   DODGE RUNNER 의 3레인 퀴즈 게이트가 쓰는 문제 뱅크.

   · 금융용어 : ../assets/finance-terms.js 의 window.FIN_TERMS 96선을 그대로 사용.
                (용어 → 짧은 뜻, 오답 보기는 다른 용어의 짧은 뜻에서 자동 추출)
   · CSCA 중문 / CSCA 수학 / 영단어 : 이 파일에 직접 수록.
   · 오답은 localStorage('studyverse.quiz.v1')에 기록되어 다음 게이트에 우선 출제.

   공개 API
     QUIZ.SUBJECTS            과목 목록
     QUIZ.getSubject()        현재 선택 과목 id
     QUIZ.setSubject(id)      과목 저장
     QUIZ.draw()              3지선다 문제 1개 (보기 순서 섞임) 또는 null
     QUIZ.record(q, correct)  채점 결과 저장 (오답 노트)
     QUIZ.wrongCount()        오답 노트 개수
     QUIZ.stats()             { answered, correct }
   ========================================================================== */
(function (global) {
  'use strict';

  var STORE = 'studyverse.quiz.v1';

  var SUBJECTS = [
    { id: 'all', name: '전체', color: '#4fe3ff' },
    { id: 'fin', name: '금융용어', color: '#f5c15a' },
    { id: 'cn', name: 'CSCA 중문', color: '#ff7a9c' },
    { id: 'math', name: 'CSCA 수학', color: '#8b7bff' },
    { id: 'eng', name: '영단어', color: '#35e0a1' }
  ];

  /* ------------------------------------------------------------------ */
  /* CSCA 문과중문 — 성어 · 어휘 · 어법 · 문언문                           */
  /* ------------------------------------------------------------------ */
  var CN = [
    { id: 'cn01', q: '「破釜沉舟」의 뜻으로 알맞은 것은?',
      o: ['물러설 길을 끊고 결사적으로 나아감', '이미 그른 일을 뒤늦게 후회함', '큰 배를 만들어 오래 준비함'], a: 0,
      n: '항우가 배를 가라앉히고 솥을 깨며 결전을 다짐한 데서 유래.' },
    { id: 'cn02', q: '「望梅止渴」의 뜻으로 알맞은 것은?',
      o: ['이룰 수 없는 것으로 잠시 위안을 삼음', '목이 말라 물을 찾아 헤맴', '먼 곳의 벗을 그리워함'], a: 0,
      n: '신 매실을 생각하며 침을 삼켜 갈증을 잊었다는 고사.' },
    { id: 'cn03', q: '「循序漸進」의 뜻으로 알맞은 것은?',
      o: ['순서를 따라 차근차근 나아감', '한 번에 빨리 끝내려 서두름', '남보다 앞서려고 앞질러 감'], a: 0,
      n: 'CSCA 작문·독해 단골 성어. 循序 = 순서를 따름.' },
    { id: 'cn04', q: '「守株待兔」의 뜻으로 알맞은 것은?',
      o: ['요행만 바라며 융통성 없이 기다림', '사냥감을 오래 기다려 잡음', '농사일을 성실히 해 부자가 됨'], a: 0,
      n: '그루터기에 토끼가 부딪혀 죽은 뒤 계속 기다린 우인 이야기.' },
    { id: 'cn05', q: '「刻舟求劍」의 뜻으로 알맞은 것은?',
      o: ['상황이 변했는데도 옛 방법만 고집함', '칼을 잃지 않으려 미리 표시함', '물속을 살펴 잃은 것을 찾음'], a: 0,
      n: '배에 칼자국을 새겨 두고 나중에 그 자리에서 칼을 찾은 우화.' },
    { id: 'cn06', q: '「亡羊補牢」의 뜻으로 알맞은 것은?',
      o: ['실수한 뒤라도 바로 고치면 늦지 않음', '양을 잃고서야 크게 노함', '양을 잃은 뒤 분노를 참지 못함'], a: 0,
      n: '양을 잃고 우리를 고치면 아직 늦지 않다.' },
    { id: 'cn07', q: '「畫蛇添足」의 뜻으로 알맞은 것은?',
      o: ['쓸데없는 것을 덧붙여 일을 그르침', '그림을 정교하게 다듬어 완성함', '뱀처럼 유연하게 처신함'], a: 0,
      n: '뱀을 다 그린 뒤 발을 더 그려 오히려 진 것에서 유래.' },
    { id: 'cn08', q: '「掩耳盜鈴」의 뜻으로 알맞은 것은?',
      o: ['제 귀를 막고 남을 속이려다 자신만 속음', '조용히 남의 물건을 가져감', '방울 소리를 없애려 애씀'], a: 0,
      n: '귀를 막고 방울을 훔치면 소리는 여전히 난다.' },
    { id: 'cn09', q: '「對牛彈琴」의 뜻으로 알맞은 것은?',
      o: ['상대를 모르고 헛수고함', '소처럼 우직하게 노력함', '음악으로 마음을 달램'], a: 0,
      n: '소에게 거문고를 타 주는 격.' },
    { id: 'cn10', q: '「三顧茅廬」의 뜻으로 알맞은 것은?',
      o: ['인재를 얻으려 정성을 다해 찾아감', '같은 실수를 세 번 되풀이함', '초가집에서 은둔 생활을 함'], a: 0,
      n: '유비가 제갈량을 세 번 찾아간 고사.' },
    { id: 'cn11', q: '「卧薪嘗膽」의 뜻으로 알맞은 것은?',
      o: ['치욕을 잊지 않고 복수를 다짐함', '쓴 것을 참으며 건강을 돌봄', '잠을 줄여 일에 몰두함'], a: 0,
      n: '장작 위에 자고 쓸개를 맛보며 원수를 잊지 않음.' },
    { id: 'cn12', q: '「井底之蛙」의 뜻으로 알맞은 것은?',
      o: ['견문이 좁은 사람', '욕심이 많은 사람', '겸손을 아는 사람'], a: 0, n: '우물 안 개구리.' },
    { id: 'cn13', q: '「濫竽充數」의 뜻으로 알맞은 것은?',
      o: ['실력 없이 자리만 채움', '수를 늘려 힘을 키움', '악기를 능숙하게 다룸'], a: 0,
      n: '제 선왕의 합주에 끼어 흉내만 내던 남곽의 이야기.' },
    { id: 'cn14', q: '「擧一反三」의 뜻으로 알맞은 것은?',
      o: ['하나를 듣고 셋을 깨달음', '세 가지 일을 한 번에 처리함', '반대로 뒤집어 생각함'], a: 0,
      n: '「一을 들어 三을 아는」 학습 태도.' },
    { id: 'cn15', q: '「名落孫山」의 뜻으로 알맞은 것은?',
      o: ['시험에 떨어짐', '이름이 널리 알려짐', '산속에 은거하며 지냄'], a: 0,
      n: '손산의 이름보다 뒤에 붙었다는 데서 온 말.' },
    { id: 'cn16', q: '「四面楚歌」의 뜻으로 알맞은 것은?',
      o: ['사방이 적에게 둘러싸여 고립됨', '노랫소리가 사방에 울려 퍼짐', '여러 나라와 화합을 이룸'], a: 0,
      n: '항우가 해하에서 사방의 초나라 노래를 듣고 고립을 깨달음.' },
    { id: 'cn17', q: '「走馬看花」의 뜻으로 알맞은 것은?',
      o: ['대충 훑어보기만 함', '말을 타고 꽃길을 달림', '아주 꼼꼼히 살펴봄'], a: 0, n: '겉만 보고 지나감.' },
    { id: 'cn18', q: '「因噎廢食」의 뜻으로 알맞은 것은?',
      o: ['사소한 탈 때문에 큰일을 그만둠', '먹는 양을 스스로 줄임', '병이 나서 일을 쉼'], a: 0,
      n: '체했다고 먹기를 끊는 것.' },
    { id: 'cn19', q: '「立刻」와 뜻이 가장 가까운 말은?',
      o: ['馬上', '逐漸', '偶爾'], a: 0, n: '立刻·馬上 = 곧, 즉시 / 逐漸 = 점차 / 偶爾 = 때때로.' },
    { id: 'cn20', q: '「忽然」과 뜻이 가장 가까운 말은?',
      o: ['突然', '依然', '逐漸'], a: 0, n: '忽然·突然 = 갑자기 / 依然 = 여전히 / 逐漸 = 점차.' },
    { id: 'cn21', q: '「豐富」의 반대말은?',
      o: ['匱乏', '充足', '豪華'], a: 0, n: '豐富(풍부) ↔ 匱乏(결핍) / 充足 = 충족.' },
    { id: 'cn22', q: '「節約」의 반대말은?',
      o: ['浪費', '節省', '環保'], a: 0, n: '節約(절약) ↔ 浪費(낭비) / 節省 = 절감.' },
    { id: 'cn23', q: '「鼓勵」와 뜻이 가장 가까운 말은?',
      o: ['激勵', '責備', '懷疑'], a: 0, n: '鼓勵·激勵 = 격려 / 責備 = 꾸짖음 / 懷疑 = 의심.' },
    { id: 'cn24', q: '다음 중 어법에 맞는 문장은?',
      o: ['我把作業做完了。', '我做完把作業了。', '我把做完了作業。'], a: 0,
      n: '把자문 어순: 主語 + 把 + 賓語 + 動詞 + 其他.' },
    { id: 'cn25', q: '다음 중 어법에 맞는 문장은?',
      o: ['我的錢包被小偷偷走了。', '我的錢包被小偷走了。', '小偷把我的錢包被偷走了。'], a: 0,
      n: '被자문: 被 + 동작을 한 주체 + 동사 + 결과보어.' },
    { id: 'cn26', q: '빈칸에 알맞은 말은? — 除了中文以外，他( )會說日文。',
      o: ['還', '再', '才'], a: 0, n: '除了 A 以外，還 B = A 말고도 B.' },
    { id: 'cn27', q: '빈칸에 알맞은 말은? — 只有努力，( )能成功。',
      o: ['才', '就', '也'], a: 0, n: '只有 … 才 … = 오직 …해야만 ….' },
    { id: 'cn28', q: '빈칸에 알맞은 양사는? — 一( )鉛筆',
      o: ['支', '頭', '匹'], a: 0, n: '支 = 가늘고 긴 물건 / 頭 = 소·돼지 / 匹 = 말.' },
    { id: 'cn29', q: '빈칸에 알맞은 양사는? — 一( )馬',
      o: ['匹', '張', '條'], a: 0, n: '匹 = 말·천 / 張 = 종이·책상 / 條 = 길고 가는 것.' },
    { id: 'cn30', q: '빈칸에 알맞은 말은? — 天氣越冷，我( )想喝熱湯。',
      o: ['越', '很', '太'], a: 0, n: '越 A 越 B = A할수록 더 B하다.' },
    { id: 'cn31', q: '「學而時習之，不亦說乎」의 「說」의 뜻은?',
      o: ['기뻐하다(悅)', '설명하다', '설득하다'], a: 0, n: '說 = 悅(기쁠 열). 배우고 익히면 기쁘지 않은가.' },
    { id: 'cn32', q: '「溫故而知新」의 뜻으로 알맞은 것은?',
      o: ['옛것을 익혀 새것을 앎', '오래된 책을 새로 삼', '옛 친구를 만나 새 사람이 됨'], a: 0,
      n: '溫故知新. 복습에서 새 깨달음을 얻음.' },
    { id: 'cn33', q: '「三人行，必有我師焉」의 뜻은?',
      o: ['여럿이 함께하면 배울 사람이 있다', '세 사람이 모여야 스승이 된다', '스승은 반드시 세 명이어야 한다'], a: 0,
      n: '《논어》 술이편. 함께하는 사람에게서도 배운다.' },
    { id: 'cn34', q: '「千里之行，始於足下」의 뜻은?',
      o: ['먼 길도 한 걸음에서 시작된다', '먼 길을 가려면 신발이 필요하다', '천 리를 가면 발이 아프다'], a: 0,
      n: '《노자》 64장. 큰일도 작은 시작에서.' },
    { id: 'cn35', q: '「己所不欲，勿施於人」의 뜻은?',
      o: ['자기가 싫은 것을 남에게 시키지 말라', '남이 싫어해도 내 뜻을 펴라', '내가 원하는 것을 남에게 주라'], a: 0,
      n: '《논어》 위령공편. 恕(서)의 실천.' },
    { id: 'cn36', q: '「學而時習之」의 「之」의 쓰임은?',
      o: ['배운 것을 가리키는 대명사', '소유를 나타내는 조사', '문장을 잇는 접속사'], a: 0,
      n: '之 = 學而時習한 것(배운 것)을 받는 목적어 대명사.' }
  ];

  /* ------------------------------------------------------------------ */
  /* CSCA 수학 — 수식 기호는 LaTeX 없이 한글·숫자·기본 기호만 사용        */
  /* ------------------------------------------------------------------ */
  var MATH = [
    { id: 'mt01', q: '다음 중 기함수(奇函數)인 것은?',
      o: ['sin x', 'cos x', 'x^2'], a: 0, n: 'sin(-x) = -sin x 이므로 기함수. cos(-x) = cos x 는 우함수.' },
    { id: 'mt02', q: '다음 중 우함수(偶函數)인 것은?',
      o: ['cos x', 'sin x', 'x^3'], a: 0, n: 'cos(-x) = cos x. 그래프가 y축 대칭.' },
    { id: 'mt03', q: 'sin(-30°)의 값은?',
      o: ['-1/2', '1/2', '루트3/2 (약 0.866)'], a: 0, n: 'sin 은 기함수: sin(-30°) = -sin 30° = -1/2.' },
    { id: 'mt04', q: 'cos(-60°)의 값은?',
      o: ['1/2', '-1/2', '루트3/2 (약 0.866)'], a: 0, n: 'cos 은 우함수: cos(-60°) = cos 60° = 1/2.' },
    { id: 'mt05', q: 'tan(-45°)의 값은?',
      o: ['-1', '1', '0'], a: 0, n: 'tan 은 기함수: tan(-45°) = -tan 45° = -1.' },
    { id: 'mt06', q: 'sin(180° - x) 와 같은 것은?',
      o: ['sin x', '-sin x', 'cos x'], a: 0, n: '180° - x 는 2사분면. 사인은 부호가 그대로 +.' },
    { id: 'mt07', q: 'cos(180° - x) 와 같은 것은?',
      o: ['-cos x', 'cos x', 'sin x'], a: 0, n: '2사분면의 코사인은 음수.' },
    { id: 'mt08', q: 'sin^2 x + cos^2 x 의 값은?',
      o: ['1', '0', '2 sin x cos x'], a: 0, n: '삼각함수의 기본 항등식.' },
    { id: 'mt09', q: 'sin 30° 의 값은?',
      o: ['1/2', '루트3/2 (약 0.866)', '루트2/2 (약 0.707)'], a: 0, n: '30°-60°-90° 삼각비.' },
    { id: 'mt10', q: 'tan 45° 의 값은?',
      o: ['1', '0', '루트3 (약 1.732)'], a: 0, n: '45°는 밑변과 높이가 같다.' },
    { id: 'mt11', q: '첫째항 3, 공차 4인 등차수열의 제10항은?',
      o: ['39', '43', '36'], a: 0, n: 'a10 = 3 + 9 × 4 = 39.' },
    { id: 'mt12', q: '1, 3, 5, ..., 19 를 모두 더하면?',
      o: ['100', '99', '110'], a: 0, n: '항 10개. (1 + 19) × 10 ÷ 2 = 100.' },
    { id: 'mt13', q: '첫째항 2, 공비 3인 등비수열의 제5항은?',
      o: ['162', '54', '81'], a: 0, n: '2 × 3^4 = 2 × 81 = 162.' },
    { id: 'mt14', q: '1, 2, 4, 8, ... 의 첫 5항의 합은?',
      o: ['31', '15', '32'], a: 0, n: '1+2+4+8+16 = 31.' },
    { id: 'mt15', q: 'log₂ 8 의 값은?',
      o: ['3', '2', '4'], a: 0, n: '2를 세 번 곱하면 8.' },
    { id: 'mt16', q: 'log 2 + log 5 의 값은? (밑이 같을 때)',
      o: ['1', '7', '10'], a: 0, n: 'log 2 + log 5 = log(2 × 5) = log 10 = 1.' },
    { id: 'mt17', q: '2^(-3) 의 값은?',
      o: ['1/8', '-8', '-6'], a: 0, n: '2^(-3) = 1 ÷ 2^3 = 1/8.' },
    { id: 'mt18', q: '(2^3)^2 의 값은?',
      o: ['64', '32', '12'], a: 0, n: '지수의 지수는 곱한다: 2^6 = 64.' },
    { id: 'mt19', q: 'y = x^2 - 4x + 3 의 꼭짓점은?',
      o: ['(2, -1)', '(-2, 3)', '(2, 3)'], a: 0, n: 'y = (x - 2)^2 - 1 이므로 꼭짓점 (2, -1).' },
    { id: 'mt20', q: 'x^2 - 4x + 3 = 0 의 두 근의 합은?',
      o: ['4', '-4', '3'], a: 0, n: '근의 합 = -b ÷ a = 4. (근은 1과 3)' },
    { id: 'mt21', q: 'x^2 + 2x + 5 = 0 의 판별식 D 는?',
      o: ['-16', '24', '4'], a: 0, n: 'D = 2^2 - 4 × 1 × 5 = -16. 실근이 없다.' },
    { id: 'mt22', q: '주사위를 한 번 던져 짝수가 나올 확률은?',
      o: ['1/2', '1/3', '1/6'], a: 0, n: '2, 4, 6 세 가지 ÷ 6 = 1/2.' },
    { id: 'mt23', q: '주사위 두 번을 던져 눈의 합이 7일 확률은?',
      o: ['1/6', '1/9', '7/36'], a: 0, n: '합이 7인 경우 6가지 ÷ 36 = 1/6.' },
    { id: 'mt24', q: '동전 두 번을 던져 모두 앞면일 확률은?',
      o: ['1/4', '1/2', '1/3'], a: 0, n: '1/2 × 1/2 = 1/4.' },
    { id: 'mt25', q: '5P3 의 값은?',
      o: ['60', '10', '125'], a: 0, n: '5 × 4 × 3 = 60. 순서를 구분.' },
    { id: 'mt26', q: '5C2 의 값은?',
      o: ['10', '20', '60'], a: 0, n: '5 × 4 ÷ 2 = 10. 순서를 구분하지 않음.' },
    { id: 'mt27', q: '수열 1, 4, 9, 16, ... 의 제6항은?',
      o: ['36', '25', '30'], a: 0, n: 'n^2 수열. 6^2 = 36.' },
    { id: 'mt28', q: '1 + 2 + 3 + ... + 10 의 값은?',
      o: ['55', '45', '100'], a: 0, n: '10 × 11 ÷ 2 = 55.' }
  ];

  /* ------------------------------------------------------------------ */
  /* 영단어 — IELTS · 고3 필수 어휘                                       */
  /* ------------------------------------------------------------------ */
  var ENG = [
    { id: 'en01', q: 'inevitable', o: ['피할 수 없는', '예측 가능한', '불필요한'], a: 0, n: 'inevitable = 반드시 일어나는.' },
    { id: 'en02', q: 'ambiguous', o: ['모호한', '분명한', '야심찬'], a: 0, n: 'ambiguity = 모호함.' },
    { id: 'en03', q: 'coherent', o: ['일관성 있는', '산발적인', '압도적인'], a: 0, n: 'coherence = 논리적 일관성.' },
    { id: 'en04', q: 'deteriorate', o: ['악화되다', '발전하다', '결정하다'], a: 0, n: '반대는 improve.' },
    { id: 'en05', q: 'alleviate', o: ['완화하다', '악화시키다', '허용하다'], a: 0, n: 'alleviate pain = 통증을 덜다.' },
    { id: 'en06', q: 'comprehensive', o: ['포괄적인', '이해하기 어려운', '임시의'], a: 0, n: 'comprehend(이해하다)와 같은 어원.' },
    { id: 'en07', q: 'scrutinize', o: ['면밀히 조사하다', '대충 훑어보다', '공개하다'], a: 0, n: 'scrutiny = 정밀 조사.' },
    { id: 'en08', q: 'plausible', o: ['그럴듯한', '불가능한', '칭찬할 만한'], a: 0, n: 'plausible excuse = 그럴듯한 변명.' },
    { id: 'en09', q: 'resilient', o: ['회복력 있는', '완고한', '무관심한'], a: 0, n: 'resilience = 회복 탄력성.' },
    { id: 'en10', q: 'obsolete', o: ['구식의', '최신의', '필수적인'], a: 0, n: 'obsolete technology = 진부해진 기술.' },
    { id: 'en11', q: 'meticulous', o: ['꼼꼼한', '느긋한', '소심한'], a: 0, n: 'meticulous care = 세심한 주의.' },
    { id: 'en12', q: 'candid', o: ['솔직한', '후보의', '신중한'], a: 0, n: 'candid answer = 솔직한 대답.' },
    { id: 'en13', q: 'lucrative', o: ['수익성이 좋은', '지루한', '위험한'], a: 0, n: 'lucrative business = 돈이 되는 사업.' },
    { id: 'en14', q: 'ubiquitous', o: ['어디에나 있는', '아주 드문', '일시적인'], a: 0, n: 'ubiquitous smartphone.' },
    { id: 'en15', q: 'prudent', o: ['신중한', '무모한', '관대한'], a: 0, n: 'prudence = 신중함.' },
    { id: 'en16', q: 'redundant', o: ['불필요하게 중복된', '간결한', '긴급한'], a: 0, n: 'redundancy = 중복 (감원이라는 뜻도).' },
    { id: 'en17', q: 'credible', o: ['신뢰할 수 있는', '의심스러운', '창의적인'], a: 0, n: 'credible source = 믿을 만한 출처.' },
    { id: 'en18', q: 'detrimental', o: ['해로운', '유익한', '중립적인'], a: 0, n: 'be detrimental to = ~에 해롭다.' },
    { id: 'en19', q: 'feasible', o: ['실행 가능한', '불가능한', '비용이 큰'], a: 0, n: 'feasibility study = 타당성 조사.' },
    { id: 'en20', q: 'intrinsic', o: ['내재적인', '외적인', '즉흥적인'], a: 0, n: 'intrinsic motivation = 내적 동기.' },
    { id: 'en21', q: 'endorse', o: ['지지하다', '반대하다', '무시하다'], a: 0, n: 'endorsement = 지지·보증.' },
    { id: 'en22', q: 'profound', o: ['심오한', '피상적인', '시끄러운'], a: 0, n: 'profound impact = 심대한 영향.' },
    { id: 'en23', q: 'versatile', o: ['다재다능한', '단조로운', '완고한'], a: 0, n: 'versatile tool = 다용도 도구.' },
    { id: 'en24', q: 'anticipate', o: ['예상하다', '참가하다', '지연시키다'], a: 0, n: 'anticipation = 예상.' },
    { id: 'en25', q: 'comply with', o: ['준수하다', '불평하다', '보완하다'], a: 0, n: 'comply with the rules = 규칙을 지키다.' },
    { id: 'en26', q: 'attribute A to B', o: ['A를 B의 탓으로 돌리다', 'A를 B와 비교하다', 'A를 B에게서 빌리다'], a: 0,
      n: 'attribute success to luck.' },
    { id: 'en27', q: 'chronological', o: ['시간 순서의', '화학적인', '무작위의'], a: 0, n: 'chronological order = 연대순.' },
    { id: 'en28', q: 'sustain', o: ['유지하다', '중단하다', '소모하다'], a: 0, n: 'sustainable = 지속 가능한.' },
    { id: 'en29', q: 'explicit', o: ['명백한', '암시적인', '애매한'], a: 0, n: '반대는 implicit(암묵적인).' }
  ];

  /* subject tags + readable prompts */
  CN.forEach(function (q) { q.s = 'cn'; });
  MATH.forEach(function (q) { q.s = 'math'; });
  ENG.forEach(function (q) { q.s = 'eng'; q.q = '「' + q.q + '」의 뜻으로 알맞은 것은?'; });

  /* ------------------------------------------------------------------ */
  /* 금융용어 — assets/finance-terms.js 의 96선으로 즉석 생성             */
  /* ------------------------------------------------------------------ */
  var finCache = null;

  function finPool() {
    if (finCache) return finCache;
    var terms = global.FIN_TERMS;
    if (!Array.isArray(terms) || !terms.length) return (finCache = []);

    var shorts = [];
    for (var i = 0; i < terms.length; i++) {
      var s = (terms[i] && terms[i].s) ? String(terms[i].s).trim() : '';
      if (s && shorts.indexOf(s) < 0) shorts.push(s);
    }

    finCache = terms.filter(function (t) { return t && t.t && t.s; }).map(function (t) {
      var right = String(t.s).trim();
      var other = shorts.filter(function (x) { return x !== right; });
      var picks = [];
      while (picks.length < 2 && other.length) {
        var pickIdx = (Math.random() * other.length) | 0;
        picks.push(other.splice(pickIdx, 1)[0]);
      }
      if (picks.length < 2) picks = ['다른 용어의 뜻', '해당 없음'];
      var o = [right].concat(picks);
      return {
        id: 'fin' + t.n,
        s: 'fin',
        q: '「' + t.t + '」의 뜻으로 알맞은 것은?',
        o: o,
        a: 0,
        n: (t.en ? t.en + ' · ' : '') + (t.d || '')
      };
    });
    return finCache;
  }

  /* ------------------------------------------------------------------ */
  /* storage                                                             */
  /* ------------------------------------------------------------------ */
  function blank() {
    return { v: 1, subject: 'all', wrong: {}, stats: { answered: 0, correct: 0 } };
  }

  function load() {
    var st = blank();
    try {
      var raw = global.localStorage && global.localStorage.getItem(STORE);
      if (!raw) return st;
      var p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return st;
      if (typeof p.subject === 'string') st.subject = p.subject;
      if (p.wrong && typeof p.wrong === 'object') st.wrong = p.wrong;
      if (p.stats && typeof p.stats === 'object') {
        st.stats.answered = p.stats.answered || 0;
        st.stats.correct = p.stats.correct || 0;
      }
      return st;
    } catch (e) { return st; }
  }

  function save(st) {
    try { global.localStorage && global.localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) {}
  }

  function validSubject(id) {
    for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return id;
    return 'all';
  }

  /* ------------------------------------------------------------------ */
  /* question pool                                                       */
  /* ------------------------------------------------------------------ */
  function pool(subject) {
    if (subject === 'fin') return finPool();
    if (subject === 'cn') return CN;
    if (subject === 'math') return MATH;
    if (subject === 'eng') return ENG;
    return finPool().concat(CN, MATH, ENG);
  }

  function subjectName(id) {
    for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i].name;
    return '전체';
  }

  function shuffle(q) {
    var order = [0, 1, 2];
    for (var i = order.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0;
      var t = order[i]; order[i] = order[j]; order[j] = t;
    }
    var o = [], a = 0;
    for (var k = 0; k < 3; k++) {
      o.push(q.o[order[k]]);
      if (order[k] === q.a) a = k;
    }
    return { id: q.id, s: q.s, q: q.q, o: o, a: a, n: q.n || '' };
  }

  var recent = [];

  function remember(id) {
    recent.push(id);
    if (recent.length > 8) recent.shift();
  }

  function wrongEntries(st, subject) {
    var out = [];
    Object.keys(st.wrong).forEach(function (k) {
      var w = st.wrong[k];
      if (!w || !w.o || w.o.length !== 3) return;
      if (subject === 'all' || !w.s || w.s === subject) out.push(w);
    });
    return out;
  }

  function draw(subject) {
    var st = load();
    var subj = validSubject(subject || st.subject);
    var q = null;

    // 오답 우선 출제 (45%)
    if (Math.random() < 0.45) {
      var wrong = wrongEntries(st, subj);
      if (wrong.length) q = wrong[(Math.random() * wrong.length) | 0];
    }

    if (!q) {
      var p = pool(subj);
      if (!p.length) return null;
      var fresh = p.filter(function (x) { return recent.indexOf(x.id) < 0; });
      var use = fresh.length ? fresh : p;
      q = use[(Math.random() * use.length) | 0];
    }

    if (!q) return null;
    remember(q.id);
    var out = shuffle(q);
    out.label = subjectName(out.s || subj);
    return out;
  }

  function record(q, correct) {
    if (!q) return;
    var st = load();
    st.stats.answered += 1;
    if (correct) {
      st.stats.correct += 1;
      if (st.wrong[q.id]) delete st.wrong[q.id];
    } else {
      var prev = st.wrong[q.id];
      st.wrong[q.id] = {
        id: q.id, s: q.s || '', q: q.q, o: q.o.slice(0, 3), a: q.a, n: q.n || '',
        hits: (prev && prev.hits ? prev.hits : 0) + 1, ts: Date.now()
      };
    }
    save(st);
  }

  function setSubject(id) {
    var st = load();
    st.subject = validSubject(id);
    save(st);
    return st.subject;
  }

  function getSubject() { return validSubject(load().subject); }

  function wrongCount() {
    var st = load();
    return Object.keys(st.wrong).length;
  }

  function stats() { return load().stats; }

  global.QUIZ = {
    SUBJECTS: SUBJECTS,
    draw: draw,
    record: record,
    setSubject: setSubject,
    getSubject: getSubject,
    wrongCount: wrongCount,
    stats: stats,
    subjectName: subjectName
  };
})(window);
