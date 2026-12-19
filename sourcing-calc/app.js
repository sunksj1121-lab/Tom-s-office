/* ==========================================================================
   SourcingCalc — 1688 / Taobao sourcing margin & duty calculator
   Single-page static app · no dependencies · everything in localStorage
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const LS_STATE = 'sourcingcalc.state.v1';
  const LS_SAVED = 'sourcingcalc.saved.v1';
  const DE_MINIMIS_USD = 150;
  const MAX_PRICE = 10000000;

  /* ------------------------------------------------------------------ *
   *  Presets — 2026-12-19 1688 listed prices (roadmap 3.2 / 3.3)
   * ------------------------------------------------------------------ */
  const PRESETS = [
    // Track A — desk setup
    { id: 'a1', track: 'A', cny: 16, shipCny: 2, weight: 0.7, forward: 6900, sale: 24900,
      name: { ko: '알루미늄 접이식 노트북 거치대', en: 'Aluminum Foldable Laptop Stand' },
      desc: { ko: '6~8단 각도조절 · 11~17인치 · 1688 ¥12.5~20', en: '6–8 angles · 11–17 in · 1688 ¥12.5–20' } },
    { id: 'a2', track: 'A', cny: 12, shipCny: 2, weight: 0.4, forward: 5000, sale: 16900,
      name: { ko: 'PU/펠트 데스크매트 80×40', en: 'PU / Felt Desk Mat 80×40' },
      desc: { ko: 'PU가죽·펠트 80×40cm · 1688 ¥10~15', en: 'PU leather / felt 80×40 cm · 1688 ¥10–15' } },
    { id: 'a3', track: 'A', cny: 10, shipCny: 2, weight: 0.4, forward: 5000, sale: 13900,
      name: { ko: '접이식 독서대', en: 'Foldable Book Stand' },
      desc: { ko: '각도조절 아크릴·알루미늄 · 1688 ¥8.5~12', en: 'Adjustable acrylic / aluminum · 1688 ¥8.5–12' } },
    { id: 'a4', track: 'A', cny: 13, shipCny: 1.5, weight: 0.2, forward: 3800, sale: 12900,
      name: { ko: '메모리폼 팜레스트', en: 'Memory Foam Palm Rest' },
      desc: { ko: '키보드 손목받침대 · 1688 ¥6~20', en: 'Keyboard wrist rest · 1688 ¥6–20' } },
    { id: 'a5', track: 'A', cny: 8, shipCny: 2, weight: 0.25, forward: 4100, sale: 16900,
      name: { ko: '케이블 트레이·클립 세트', en: 'Cable Tray + Clip Set' },
      desc: { ko: '트레이+클립 10개+슬리브 세트 · 1688 ¥3~10', en: 'Tray + 10 clips + sleeves set · 1688 ¥3–10' } },
    // Track B — street & keyrings
    { id: 'b1', track: 'B', cny: 4, shipCny: 1.5, weight: 0.15, forward: 3400, sale: 9900,
      name: { ko: '슈레이스 5켤레 세트', en: 'Shoelaces 5-Pair Set' },
      desc: { ko: '8mm 편평 1.0~1.6m · 5켤레 · 1688 ¥0.19~0.82/켤레', en: '8 mm flat 1.0–1.6 m · 5 pairs · 1688 ¥0.19–0.82/pair' } },
    { id: 'b2', track: 'B', cny: 4, shipCny: 1.5, weight: 0.08, forward: 3000, sale: 8900,
      name: { ko: '카라비너 키링 세트 (3개)', en: 'Carabiner Keyring Set (3 pcs)' },
      desc: { ko: '알루미늄 D링·스트랩 클립 · 1688 ¥0.21~3.4/개', en: 'Aluminum D-ring + strap clip · 1688 ¥0.21–3.4 each' } },
    { id: 'b3', track: 'B', cny: 14, shipCny: 2, weight: 0.15, forward: 3400, sale: 14900,
      name: { ko: 'EDC 미니 파우치', en: 'EDC Mini Pouch' },
      desc: { ko: 'MOLLE·미니 수납 파우치 · 1688 ¥4~18', en: 'MOLLE / mini utility pouch · 1688 ¥4–18' } },
    { id: 'b4', track: 'B', cny: 26, shipCny: 2, weight: 0.4, forward: 5000, sale: 24900,
      name: { ko: '미니 크로스백', en: 'Mini Crossbody Bag' },
      desc: { ko: '슬링·웨이스트 크로스백 · 1688 ¥15~36', en: 'Sling / waist crossbody · 1688 ¥15–36' } },
    { id: 'b5', track: 'B', cny: 15, shipCny: 2, weight: 0.12, forward: 3300, sale: 16900,
      name: { ko: '무지 볼캡', en: 'Blank Baseball Cap' },
      desc: { ko: '성인용 프리사이즈 · 자수 옵션 · 1688 ¥9.5~17.5', en: 'Adult one-size · embroidery option · 1688 ¥9.5–17.5' } },
  ];

  /* ------------------------------------------------------------------ *
   *  Defaults
   * ------------------------------------------------------------------ */
  const DEFAULTS = {
    lang: 'ko',
    track: 'A',
    presetId: 'a1',
    mode: 'agency',
    party: 'simplified',
    name: '',
    cny: 16,
    shipCny: 2,
    weight: 0.7,
    forward: 6900,
    sale: 24900,
    cnyRate: 195,
    usdRate: 1380,
    payFee: 3,
    platformFee: 6.6,
    domesticShip: 3000,
    dutyRate: 8,
    qty: 10,
    clearanceFee: 33000,
    targetMargin: 30,
  };

  /* ------------------------------------------------------------------ *
   *  i18n
   * ------------------------------------------------------------------ */
  const I18N = {
    ko: {
      brandTag: '소싱 마진 · 관부가세 계산기',
      navCalc: '계산기',
      navSaved: '비교 목록',
      heroBadge: 'MICRO SAAS · MVP 03',
      heroTitle1: '1688 위안화 가격만 넣으면,',
      heroTitle2: '마진과 관부가세까지 한 번에.',
      heroSub: '위안화 단가·무게·판매가를 입력하면 착지 원가, 150달러 목록통관 판정, 스마트스토어 수수료, 구매대행(525105) 대행수수료와 사입(525101) 마진을 실시간으로 계산합니다.',
      chip1: '트랙 A·B 프리셋 10종',
      chip2: '$150 목록통관 자동 판정',
      chip3: '구매대행 525105 · 사입 525101',
      chip4: '견적 요약 복사 · 브라우저 저장',
      presetsTitle: '프리셋으로 시작',
      presetsDesc: '2026-12-19 조사한 1688 노출가 기준의 트랙 A·B 품목입니다. 클릭하면 단가·무게·배대지 비용·판매가가 채워지고 바로 시뮬레이션됩니다.',
      trackATab: '트랙 A · 데스크테리어',
      trackBTab: '트랙 B · 스트릿·키링',
      modeTitle: '거래 모드',
      modeDesc: '고객 명의로 통관하는 구매대행과, 사업자 명의로 들여와 파는 사입은 세금 구조가 다릅니다.',
      modeAgencyName: '해외직구 구매대행',
      modeAgencyCode: '업종 525105',
      modeAgencyDesc: '고객 명의 통관 · $150 목록통관 면세 자동 판정 · 대행수수료만 매출',
      modeWholesaleName: '일반 사입 · B2B 도매',
      modeWholesaleCode: '업종 525101',
      modeWholesaleDesc: '사업자 통관 · 관세 8% + 부가세 10% · 통관수수료 수량 배분 · 간이/일반과세',
      productTitle: '상품·물류 입력',
      productDesc: '1688 단가와 무게, 국내 판매가를 입력하세요. 모든 값은 즉시 반영됩니다.',
      labelName: '상품명 (선택)',
      phName: '예: 알루미늄 접이식 노트북 거치대',
      labelCny: '위안화 단가 (¥, 개당)',
      labelShipCny: '중국 내 배송비 (¥, 주문 기준)',
      labelWeight: '무게 (kg)',
      labelForward: '배대지 비용 (₩ · 국제배송+검수)',
      btnAuto: '무게로 자동 계산',
      labelSale: '국내 판매가 (₩, 고객 결제가)',
      forwardHint: '무게 추정: 국제배송 1,500 + 6,250×kg + 검수 1,000원 (0.1kg≈3,100 · 0.3kg≈4,400 · 0.5kg≈5,600 · 0.8kg≈7,500). 실제 배대지 요금표로 조정하세요.',
      feesTitle: '환율·수수료·세금',
      feesDesc: '2026년 12월 기준 기본값입니다. 요금제·환율에 맞게 직접 수정하세요.',
      labelCnyRate: 'CNY→KRW 환율 (₩)',
      labelUsdRate: 'USD→KRW 환율 (₩)',
      labelPayFee: '결제/송금 수수료 (%)',
      labelPlatformFee: '플랫폼 수수료 (%)',
      chipSmart: '스마트스토어 6.6%',
      chipMarketing: '마케팅 링크 4.63%',
      chipKmong: '크몽 21.7%',
      chipSoomgo: '숨고 0%',
      labelDomesticShip: '국내 택배비·포장비 (₩, 개당)',
      labelDuty: '관세율 (%)',
      platformHint: '플랫폼 수수료: 스마트스토어 = Npay 3.63% + 판매 3% (신규 일반 등급·네이버 유입) = 6.6% · 마케팅 링크 유입은 +1% (4.63%) · 결제/송금: 타오바오 카드 3% + 카드사 해외서비스 1.2~1.4% ≈ 4.3%, 콰징바오 0.8%.',
      labelQty: '주문 수량 (MOQ)',
      labelClearance: '통관수수료 (₩, 출고 1묶음)',
      partyLabel: '과세유형',
      partySimple: '간이과세자',
      partyGeneral: '일반과세자',
      partySimpleHint: '간이과세(소매 부가가치율 15%): 부가세 = 매출 × 1.5% · 수입 부가세 매입세액 공제 없음 · 신규·연 공급대가 4,800만 원 미만이면 납부의무 면제 대상.',
      partyGeneralHint: '일반과세: 판매가에 포함된 매출세액 10% − 수입세금계산서 매입세액(수입 부가세) 공제. 플랫폼·택배 부가세 공제는 단순화를 위해 제외.',
      clearanceHint: '통관수수료(배대지 관세사 대행료 2.5만~4.4만원)는 수량 N개로 나눠 개당으로 반영합니다. 관세·부가세는 사업자통관 시 금액과 무관하게 과세됩니다.',
      dutyHint: "관세율은 HS코드별로 다릅니다(기본 8%, 의류 13% 등). 정확한 세액은 관세청 UNI-PASS '해외직구물품 예상세액 조회'로 확인하세요.",
      liveEyebrow: '실시간 시뮬레이션',
      netProfitLabel: '개당 순수익 (세후)',
      netMarginLabel: '순마진율',
      statMargin: '순마진율',
      statMarginSub: '세후 순수익 ÷ 판매가',
      statRoi: '투자 대비 수익률 (ROI)',
      statBreakeven: '손익분기 최소 판매가',
      statBreakevenSub: '순수익 0원이 되는 판매가',
      statTarget: '목표 마진 도달 권장 판매가',
      targetLabel: '목표 마진율',
      costBarTitle: '비용 구성',
      breakdownTitle: '상세 내역',
      saveBtn: '이 상품 저장',
      copyBtn: '요약 복사',
      summaryTitle: '견적·소명용 요약',
      summaryNote: '주문별 대행수수료 산출·B2B 제안에 그대로 붙여넣을 수 있습니다.',
      savedTitle: '저장한 상품 비교',
      savedDesc: '계산한 상품을 저장해 한 표에서 비교합니다. 이 브라우저(localStorage)에만 보관되며 [불러오기]로 입력값을 다시 채울 수 있습니다.',
      clearSaved: '전체 삭제',
      savedEmpty: '아직 저장한 상품이 없습니다. 위 계산기에서 [이 상품 저장]을 누르면 여기에 쌓입니다.',
      footerTagline: '1688·타오바오 소싱과 판매 마진을 한 화면에.',
      footerNote: '참고용 시뮬레이션입니다. 세무·법률 자문이 아니며 실제 세액은 관세청 UNI-PASS와 세무서·관세사 확인이 필요합니다. 입력값과 저장 목록은 이 브라우저에만 저장됩니다.',
      customItem: '사용자 입력 상품',
      // dynamic
      rowGoods: '상품 원가',
      rowChinaShip: '중국 내 배송비',
      rowChinaShipUnit: '중국 내 배송비 (개당 배분)',
      rowForward: '배대지 비용 (국제배송+검수)',
      rowClearance: '통관수수료 (개당 배분)',
      rowPayFee: '결제/송금 수수료',
      rowPlatform: '플랫폼 수수료',
      rowDomShip: '국내 택배비·포장비',
      rowDuty: '관세',
      rowImportVat: '수입 부가세',
      rowVatSimple: '부가세 (간이 1.5%)',
      rowVatGeneral: '부가세 (일반 매출세액 10%)',
      rowGross: '대행수수료 (부가세 전)',
      rowTotalCostPre: '비용 합계 (부가세 전)',
      rowTotalCost: '총비용 (부가세 포함)',
      rowNet: '세후 순수익',
      cifLabel: '과세가격 CIF',
      tagExempt: '면세',
      tagCredit: '매입세액 공제',
      excludedTag: '(비용 제외)',
      badgePartySimple: '간이과세자',
      badgePartyGeneral: '일반과세자',
      badgeAgency: '모드 1 · 구매대행 525105',
      badgeWholesale: '모드 2 · 사입 525101',
      badgeExempt: '목록통관 면세 · 물품가 {v} ≤ $150',
      badgeTaxable: '과세 대상 · 물품가 {v} > $150 → 관세+부가세',
      badgeBusiness: '사업자통관 · 금액 무관 과세',
      roiSub: '투자원가 {amt} 기준',
      batchTotal: '수량 {n}개 총 순수익 {amt}',
      notAchievable: '달성 불가',
      costTotalFmt: '판매가 {amt} 기준',
      legGoods: '원가',
      legLogistics: '물류·관세',
      legFees: '수수료·세금',
      legProfit: '순수익',
      legLoss: '순수익 (적자)',
      noteExempt: '물품가 = (상품가 + 중국 내 배송비) ÷ USD 환율 = {v} ≤ $150 → 목록통관 면세(관세·부가세 0원). 합배송은 묶인 전체 금액으로 판정됩니다.',
      noteTaxable: '물품가 {v} > $150 → 초과분이 아니라 전체 과세가격(CIF)에 관세 {duty} · 부가세 {vat}이 과세됩니다. 같은 해외공급자·같은 날짜 분할 구매는 합산과세 대상이며, 판매용 물량은 금액과 무관하게 사업자통관(모드 2)이어야 합니다.',
      noteTaxableShort: '물품가 {v} > $150 → 관세·부가세 과세 대상입니다.',
      noteSimplifiedAgency: '간이과세(525105) 부가세는 대행수수료 × 부가가치율 15% × 10% = 1.5%로 추정했습니다. 국세청 4요건(고객 명의 통관·재고 없음·대행 명시·주문별 수수료 산출)과 증빙 보관이 필요합니다.',
      noteGeneralAgency: '일반과세(525105): 대행수수료(부가세 포함)의 10/110을 부가세로 납부합니다. 해외 결제분은 국내 매입세액 공제가 없습니다.',
      noteWholesaleDuty: '사업자통관은 금액과 무관하게 과세됩니다. 과세가격(CIF) {cif} · 관세 {duty} · 수입 부가세 {vat}.',
      noteSimpleImportVat: '간이과세자는 수입 부가세를 매입세액으로 공제받지 못해 원가에 포함했습니다.',
      noteSimplifiedWholesale: '간이과세 부가세는 판매가 × 15% × 10% = 1.5%로 추정했습니다. 신규 사업자·연 공급대가 4,800만 원 미만이면 납부의무 면제 대상입니다.',
      noteGeneralCredit: '수입 부가세 {amt}은 수입세금계산서 매입세액 공제로 돌려받습니다. 플랫폼 수수료·택배비 부가세 공제는 단순화를 위해 제외했습니다.',
      noteForwardWholesale: '사입은 배대지 비용을 개당 기준으로 입력했습니다 — 수량이 늘면 국제배송 단가가 내려가니 실제 배대지 요금표로 조정하세요.',
      // saved table
      svName: '상품',
      svMode: '모드',
      svSale: '판매가',
      svCost: '총비용',
      svNet: '순수익',
      svMargin: '순마진율',
      svRoi: 'ROI',
      svBreakeven: '손익분기',
      svTarget: '권장가',
      svActions: '관리',
      btnLoad: '불러오기',
      btnDelete: '삭제',
      modeShortAgency: '구매대행',
      modeShortWholesale: '사입',
      savedCountFmt: '{n}개 저장됨',
      savedToast: '비교 목록에 저장했습니다.',
      deletedToast: '삭제했습니다.',
      clearedToast: '저장 목록을 비웠습니다.',
      loadedToast: '입력값을 불러왔습니다.',
      copiedToast: '요약을 클립보드에 복사했습니다.',
      copyFailToast: '복사가 차단되었습니다. 요약을 길게 눌러 직접 복사하세요.',
      autoForwardToast: '무게 기준 배대지 비용 {amt} 적용 — 실제 요금표로 확인하세요.',
      summaryStamp: '생성',
      // summary text
      sumHeader: 'SourcingCalc 견적·마진 요약',
      sumProduct: '상품',
      sumMode: '거래 모드',
      sumModeAgency: '해외직구 구매대행 (업종 525105 · {party}) · 고객 명의 통관',
      sumModeWholesale: '일반 사입·B2B 도매 (업종 525101 · 사업자 통관 · {party})',
      sumQty: '주문 수량',
      sumQtyVal: '{n}개 (MOQ)',
      sumFx: '환율',
      sumFxVal: '1 CNY = {cny}원 · 1 USD = {usd}원',
      sumSale: '[판매가]',
      sumSaleUnit: '{amt} (개당)',
      sumCostHead: '[매입·물류 비용]',
      sumTaxHead: '[통관·세금]',
      sumFeeHead: '[플랫폼·세금]',
      sumResultHead: '[결과]',
      sumDutyLine: '관세({rate}% · 과세가격 {cif})',
      sumImportVatLine: '수입 부가세(10%)',
      sumImportVatCredit: ' — 매입세액 공제',
      sumClearanceLine: '통관수수료 ({fee} ÷ {n}개)',
      sumChinaShipUnitLine: '중국 내 배송비(개당 배분): ¥{cny} × {rate} ÷ {n} = {amt}',
      sumGrossLine: '대행수수료(부가세 전)',
      sumExemptLine: '물품가 USD 환산 {v} → $150 이하 목록통관 면세 (관세·부가세 0원)',
      sumTaxableLine: '물품가 USD 환산 {v} → $150 초과 과세 (관세 {duty} · 부가세 {vat})',
      sumNetAgency: '세후 순수익(대행수수료)',
      sumNet: '세후 순수익',
      sumNetSuffix: ' — 순마진율 {pct}',
      sumRoi: 'ROI: {pct} (투자원가 {amt} 기준)',
      sumBreakeven: '손익분기 최소 판매가: {amt}',
      sumTarget: '목표 마진 {m}% 권장 판매가: {amt}',
      sumBatch: '수량 {n}개 총 순수익: {amt}',
      sumFooter: '※ 참고용 시뮬레이션 · 세무·법률 자문 아님 · 정확한 세액은 관세청 UNI-PASS 예상세액 조회로 확인',
      sumPartySimple: '간이과세',
      sumPartyGeneral: '일반과세',
    },
    en: {},
  };

  /* ------------------------------------------------------------------ *
   *  English dictionary
   * ------------------------------------------------------------------ */
  const EN = {
    brandTag: 'Sourcing margin · duty calculator',
    navCalc: 'Calculator',
    navSaved: 'Comparison',
    heroBadge: 'MICRO SAAS · MVP 03',
    heroTitle1: 'Type in the 1688 CNY price —',
    heroTitle2: 'get margin and duty at once.',
    heroSub: 'Enter the CNY price, weight and sale price to get landed cost, a $150 de minimis check, SmartStore fees, and both purchase-agency (525105) fee income and bulk-import (525101) margin in real time.',
    chip1: '10 Track A·B presets',
    chip2: 'Automatic $150 de minimis check',
    chip3: 'Agency 525105 · Wholesale 525101',
    chip4: 'Copy quote · saved in browser',
    presetsTitle: 'Start from a preset',
    presetsDesc: 'Track A/B items based on 1688 listed prices surveyed on 2026-12-19. Click one to fill unit cost, weight, forwarder cost and sale price, and simulate instantly.',
    trackATab: 'Track A · Desk setup',
    trackBTab: 'Track B · Street & keyrings',
    modeTitle: 'Business mode',
    modeDesc: 'Purchase agency (cleared under the customer’s name) and bulk import (cleared under your business) have different tax structures.',
    modeAgencyName: 'Cross-border purchase agency',
    modeAgencyCode: 'Code 525105',
    modeAgencyDesc: 'Customer-name clearance · $150 de minimis check · only the fee counts as revenue',
    modeWholesaleName: 'Bulk import · B2B wholesale',
    modeWholesaleCode: 'Code 525101',
    modeWholesaleDesc: 'Business clearance · 8% duty + 10% VAT · clearance fee split by quantity · simplified / general VAT',
    productTitle: 'Product & logistics',
    productDesc: 'Enter the 1688 unit price, weight and domestic sale price. Every value updates instantly.',
    labelName: 'Product name (optional)',
    phName: 'e.g. Aluminum Foldable Laptop Stand',
    labelCny: 'Unit price (¥ each)',
    labelShipCny: 'China domestic shipping (¥ per order)',
    labelWeight: 'Weight (kg)',
    labelForward: 'Forwarder cost (₩ · intl shipping + inspection)',
    btnAuto: 'Estimate from weight',
    labelSale: 'Domestic sale price (₩, customer pays)',
    forwardHint: 'Weight estimate: intl shipping 1,500 + 6,250×kg + inspection 1,000 (0.1 kg≈3,100 · 0.3 kg≈4,400 · 0.5 kg≈5,600 · 0.8 kg≈7,500). Adjust to your forwarder’s rate card.',
    feesTitle: 'FX, fees & tax',
    feesDesc: 'Defaults as of December 2026. Edit them to match your rates and plan.',
    labelCnyRate: 'CNY→KRW rate (₩)',
    labelUsdRate: 'USD→KRW rate (₩)',
    labelPayFee: 'Payment / transfer fee (%)',
    labelPlatformFee: 'Platform fee (%)',
    chipSmart: 'SmartStore 6.6%',
    chipMarketing: 'Marketing link 4.63%',
    chipKmong: 'Kmong 21.7%',
    chipSoomgo: 'Soomgo 0%',
    labelDomesticShip: 'Domestic shipping & packaging (₩ each)',
    labelDuty: 'Duty rate (%)',
    platformHint: 'Platform fee: SmartStore = Npay 3.63% + 3% sales fee (new general tier, Naver traffic) = 6.6% · marketing-link traffic adds 1% (4.63%) · Payment/transfer: Taobao card 3% + card FX 1.2–1.4% ≈ 4.3%, WorldFirst 0.8%.',
    labelQty: 'Order quantity (MOQ)',
    labelClearance: 'Clearance fee (₩ per shipment)',
    partyLabel: 'VAT status',
    partySimple: 'Simplified VAT',
    partyGeneral: 'General VAT',
    partySimpleHint: 'Simplified VAT (retail value-added ratio 15%): VAT = revenue × 1.5% · no input VAT credit on import VAT · exempt if new and annual supplies under ₩48M.',
    partyGeneralHint: 'General VAT: 10% output VAT in the sale price − input VAT credit from the import tax invoice. Platform and courier VAT credits are omitted for simplicity.',
    clearanceHint: 'The clearance fee (forwarder broker fee ₩25k–44k) is divided by quantity N and applied per unit. Under business clearance, duty and VAT apply regardless of value.',
    dutyHint: 'Duty rates vary by HS code (8% default, apparel 13%, etc.). Verify the exact amount on Korea Customs UNI-PASS.',
    liveEyebrow: 'Live simulation',
    netProfitLabel: 'Net profit per unit (after tax)',
    netMarginLabel: 'net margin',
    statMargin: 'Net margin',
    statMarginSub: 'After-tax net profit ÷ sale price',
    statRoi: 'Return on investment (ROI)',
    statBreakeven: 'Break-even minimum price',
    statBreakevenSub: 'Price where net profit hits zero',
    statTarget: 'Recommended price for target margin',
    targetLabel: 'Target margin',
    costBarTitle: 'Cost breakdown',
    breakdownTitle: 'Detailed breakdown',
    saveBtn: 'Save this item',
    copyBtn: 'Copy summary',
    summaryTitle: 'Quote & customs-explain summary',
    summaryNote: 'Paste straight into a per-order agency fee statement or a B2B proposal.',
    savedTitle: 'Saved item comparison',
    savedDesc: 'Save calculated items and compare them in one table. Stored only in this browser (localStorage); use [Load] to refill the inputs.',
    clearSaved: 'Clear all',
    savedEmpty: 'No saved items yet. Press [Save this item] in the calculator above and they will pile up here.',
    footerTagline: '1688 / Taobao sourcing and sale margin on one screen.',
    footerNote: 'Reference simulation only. Not tax or legal advice — verify actual amounts with Korea Customs UNI-PASS and your tax office or broker. Inputs and saved items stay in this browser only.',
    customItem: 'Custom item',
    // dynamic
    rowGoods: 'Product cost',
    rowChinaShip: 'China domestic shipping',
    rowChinaShipUnit: 'China domestic shipping (per unit share)',
    rowForward: 'Forwarder (intl shipping + inspection)',
    rowClearance: 'Clearance fee (per unit share)',
    rowPayFee: 'Payment / transfer fee',
    rowPlatform: 'Platform fee',
    rowDomShip: 'Domestic shipping & packaging',
    rowDuty: 'Customs duty',
    rowImportVat: 'Import VAT',
    rowVatSimple: 'VAT (simplified 1.5%)',
    rowVatGeneral: 'VAT (general output tax 10%)',
    rowGross: 'Agency fee (before VAT)',
    rowTotalCostPre: 'Total costs (before VAT)',
    rowTotalCost: 'Total cost (incl. VAT)',
    rowNet: 'Net profit after tax',
    cifLabel: 'CIF customs value',
    tagExempt: 'Exempt',
    tagCredit: 'Input VAT credit',
    excludedTag: '(excluded)',
    badgePartySimple: 'Simplified VAT',
    badgePartyGeneral: 'General VAT',
    badgeAgency: 'Mode 1 · Agency 525105',
    badgeWholesale: 'Mode 2 · Wholesale 525101',
    badgeExempt: 'De minimis exempt · goods {v} ≤ $150',
    badgeTaxable: 'Dutiable · goods {v} > $150 → duty + VAT',
    badgeBusiness: 'Business clearance · dutiable at any value',
    roiSub: 'vs. invested cost {amt}',
    batchTotal: 'Total net profit for {n} units: {amt}',
    notAchievable: 'Not achievable',
    costTotalFmt: 'of sale price {amt}',
    legGoods: 'Product cost',
    legLogistics: 'Logistics & duty',
    legFees: 'Fees & tax',
    legProfit: 'Net profit',
    legLoss: 'Net profit (loss)',
    noteExempt: 'Goods value = (product price + China domestic shipping) ÷ USD rate = {v} ≤ $150 → de minimis exempt (duty and VAT ₩0). Consolidated shipments are judged on the combined total.',
    noteTaxable: 'Goods value {v} > $150 → duty {duty} and VAT {vat} apply to the entire CIF value, not just the excess. Split orders from the same supplier on the same date are aggregated, and goods for resale must use business clearance (Mode 2) at any value.',
    noteTaxableShort: 'Goods value {v} > $150 → subject to duty and VAT.',
    noteSimplifiedAgency: 'Simplified VAT (525105) is estimated at agency fee × 15% value-added ratio × 10% = 1.5%. Keep the NTS four requirements (customer-name clearance, no inventory, agency disclosed, per-order fee calculation) and evidence on file.',
    noteGeneralAgency: 'General VAT (525105): pay 10/110 of the agency fee (VAT-inclusive) as output VAT. Overseas purchases carry no domestic input VAT credit.',
    noteWholesaleDuty: 'Business clearance is dutiable regardless of value. CIF customs value {cif} · duty {duty} · import VAT {vat}.',
    noteSimpleImportVat: 'Simplified-VAT businesses cannot credit import VAT, so it is included in cost.',
    noteSimplifiedWholesale: 'Simplified VAT is estimated at sale price × 15% × 10% = 1.5%. New businesses with annual supplies under ₩48M are exempt from payment.',
    noteGeneralCredit: 'Import VAT of {amt} is recovered as input VAT credit via the import tax invoice. Platform and courier VAT credits are omitted for simplicity.',
    noteForwardWholesale: 'For bulk import, the forwarder cost is entered per unit — per-unit shipping falls as quantity grows, so adjust to your forwarder’s rate card.',
    // saved table
    svName: 'Item',
    svMode: 'Mode',
    svSale: 'Sale price',
    svCost: 'Total cost',
    svNet: 'Net profit',
    svMargin: 'Net margin',
    svRoi: 'ROI',
    svBreakeven: 'Break-even',
    svTarget: 'Recommended',
    svActions: 'Manage',
    btnLoad: 'Load',
    btnDelete: 'Delete',
    modeShortAgency: 'Agency',
    modeShortWholesale: 'Wholesale',
    savedCountFmt: '{n} saved',
    savedToast: 'Saved to the comparison list.',
    deletedToast: 'Removed.',
    clearedToast: 'Comparison list cleared.',
    loadedToast: 'Inputs loaded.',
    copiedToast: 'Summary copied to the clipboard.',
    copyFailToast: 'Copy was blocked. Press and hold the summary to copy it manually.',
    autoForwardToast: 'Forwarder cost from weight: {amt} — check your rate card.',
    summaryStamp: 'Generated',
    // summary text
    sumHeader: 'SourcingCalc quote · margin summary',
    sumProduct: 'Product',
    sumMode: 'Business mode',
    sumModeAgency: 'Cross-border purchase agency (Code 525105 · {party}) · customer-name clearance',
    sumModeWholesale: 'Bulk import / B2B wholesale (Code 525101 · business clearance · {party})',
    sumQty: 'Order quantity',
    sumQtyVal: '{n} pcs (MOQ)',
    sumFx: 'FX rate',
    sumFxVal: '1 CNY = ₩{cny} · 1 USD = ₩{usd}',
    sumSale: '[Sale price]',
    sumSaleUnit: '{amt} (per unit)',
    sumCostHead: '[Purchase & logistics]',
    sumTaxHead: '[Customs & tax]',
    sumFeeHead: '[Platform & tax]',
    sumResultHead: '[Result]',
    sumDutyLine: 'Duty ({rate}% · CIF {cif})',
    sumImportVatLine: 'Import VAT (10%)',
    sumImportVatCredit: ' — input VAT credit',
    sumClearanceLine: 'Clearance fee ({fee} ÷ {n} pcs)',
    sumChinaShipUnitLine: 'China domestic shipping (per unit share): ¥{cny} × {rate} ÷ {n} = {amt}',
    sumGrossLine: 'Agency fee (before VAT)',
    sumExemptLine: 'Goods value in USD {v} → $150 or less, de minimis exempt (duty and VAT ₩0)',
    sumTaxableLine: 'Goods value in USD {v} → over $150, dutiable (duty {duty} · VAT {vat})',
    sumNetAgency: 'Net profit after tax (agency fee)',
    sumNet: 'Net profit after tax',
    sumNetSuffix: ' — net margin {pct}',
    sumRoi: 'ROI: {pct} (vs. invested cost {amt})',
    sumBreakeven: 'Break-even minimum price: {amt}',
    sumTarget: 'Recommended price at {m}% target margin: {amt}',
    sumBatch: 'Total net profit for {n} units: {amt}',
    sumFooter: '※ Reference simulation only · not tax/legal advice · verify exact amounts on Korea Customs UNI-PASS',
    sumPartySimple: 'Simplified VAT',
    sumPartyGeneral: 'General VAT',
  };
  I18N.en = EN;
  I18N.ko.sumPartySimple = '간이과세';
  I18N.ko.sumPartyGeneral = '일반과세';

  /* ------------------------------------------------------------------ *
   *  Storage helpers
   * ------------------------------------------------------------------ */
  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  };
  const save = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
  };

  const num = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  const clampPct = (v) => Math.min(100, Math.max(0, v));
  const roundTo100 = (v) => Math.round(v / 100) * 100;
  const esc = (str) => String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtWon(v) {
    if (!Number.isFinite(v)) return '—';
    const sign = v < 0 ? '-' : '';
    return `${sign}₩${Math.round(Math.abs(v)).toLocaleString('en-US')}`;
  }
  const fmtKrwNum = (v) => `${v < 0 ? '-' : ''}${Math.round(Math.abs(v)).toLocaleString('en-US')}`;
  const fmtPct = (v, signed = false) => {
    if (!Number.isFinite(v)) return '—';
    const k = v > 0 && signed ? '+' : '';
    return `${k}${v.toFixed(1)}%`;
  };
  const fmtUsd = (v) => (Number.isFinite(v) ? `$${v.toFixed(2)}` : '—');
  const fmtNum = (v) => {
    if (!Number.isFinite(v)) return '0';
    return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  };

  function stamp() {
    try {
      return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
      }).format(new Date());
    } catch (e) {
      const d = new Date();
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  }

  /* ------------------------------------------------------------------ *
   *  State
   * ------------------------------------------------------------------ */
  const stored = load(LS_STATE, null);
  const state = Object.assign({}, DEFAULTS, stored && typeof stored === 'object' ? stored : {});
  if (state.lang !== 'ko' && state.lang !== 'en') state.lang = 'ko';
  if (state.mode !== 'agency' && state.mode !== 'wholesale') state.mode = 'agency';
  if (state.party !== 'simplified' && state.party !== 'general') state.party = 'simplified';
  if (state.track !== 'A' && state.track !== 'B') state.track = 'A';
  if (!PRESETS.some((p) => p.id === state.presetId)) state.presetId = null;

  let savedItems = load(LS_SAVED, []);
  if (!Array.isArray(savedItems)) savedItems = [];

  const t = (key, vars) => {
    let str = (I18N[state.lang] && I18N[state.lang][key]) || I18N.ko[key] || key;
    if (vars) {
      Object.keys(vars).forEach((k) => { str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]); });
    }
    return str;
  };

  const presetById = (id) => PRESETS.find((p) => p.id === id) || null;

  /* ------------------------------------------------------------------ *
   *  Calculation engine
   * ------------------------------------------------------------------ */
  function calc(s) {
    const core = calcCore(s, null);
    const breakEven = solvePrice((p) => calcCore(s, p).net >= -1e-9);
    const tm = core.targetMargin / 100;
    const targetPrice = tm > 0
      ? solvePrice((p) => p > 0 && calcCore(s, p).net - tm * p >= -1e-9)
      : breakEven;
    return Object.assign({}, core, { breakEven, targetPrice });
  }

  function calcCore(s, saleOverride) {
    const cnyRate = Math.max(0, num(s.cnyRate));
    const usdRate = Math.max(0, num(s.usdRate));
    const cny = Math.max(0, num(s.cny));
    const shipCny = Math.max(0, num(s.shipCny));
    const kg = Math.max(0, num(s.weight));
    const forward = Math.max(0, num(s.forward));
    const sale = Math.max(0, saleOverride != null ? saleOverride : num(s.sale));
    const payRate = clampPct(num(s.payFee)) / 100;
    const platRate = clampPct(num(s.platformFee)) / 100;
    const domShip = Math.max(0, num(s.domesticShip));
    const dutyRate = clampPct(num(s.dutyRate)) / 100;
    const clearanceFee = Math.max(0, num(s.clearanceFee));
    const qty = Math.max(1, Math.floor(num(s.qty) || 1));
    const targetMargin = Math.max(0, num(s.targetMargin)) / 100;
    const mode = s.mode === 'wholesale' ? 'wholesale' : 'agency';
    const party = s.party === 'general' ? 'general' : 'simplified';

    const goods = cny * cnyRate;
    const chinaShip = shipCny * cnyRate; // per order
    const usdValue = usdRate > 0 ? (goods + chinaShip) / usdRate : Infinity;

    const platformFee = sale * platRate;
    const payFee = (goods + chinaShip) * payRate;

    let chinaShipUnit = chinaShip;
    let clearancePerUnit = 0;
    let duty = 0;
    let importVat = 0;
    let importVatCredited = false;
    let exempt = false;
    let taxable = false;
    let gross = 0;
    let vat = 0;
    let net = 0;
    let cif = 0;

    if (mode === 'agency') {
      exempt = usdValue <= DE_MINIMIS_USD;
      taxable = !exempt;
      cif = goods + chinaShip + forward;
      if (taxable) {
        duty = cif * dutyRate;
        importVat = (cif + duty) * 0.10;
      }
      const costPre = goods + chinaShip + forward + payFee + domShip + duty + importVat + platformFee;
      gross = sale - costPre;
      if (party === 'general') vat = gross > 0 ? gross * 10 / 110 : 0;
      else vat = gross > 0 ? gross * 0.015 : 0;
      net = gross - vat;
    } else {
      taxable = true;
      exempt = false;
      chinaShipUnit = chinaShip / qty;
      clearancePerUnit = clearanceFee / qty;
      cif = goods + chinaShipUnit + forward;
      duty = cif * dutyRate;
      importVat = (cif + duty) * 0.10;
      importVatCredited = party === 'general';
      if (party === 'general') {
        vat = sale * 10 / 110;
        net = sale - vat - goods - chinaShipUnit - forward - clearancePerUnit - domShip - duty - payFee - platformFee;
      } else {
        vat = sale * 0.015;
        net = sale - vat - goods - chinaShipUnit - forward - clearancePerUnit - domShip - duty - importVat - payFee - platformFee;
      }
    }

    const totalCost = sale - net;
    const logisticsDuty = mode === 'agency'
      ? chinaShip + forward + domShip + duty + importVat
      : chinaShipUnit + forward + clearancePerUnit + domShip + duty + (importVatCredited ? 0 : importVat);
    const feesTax = payFee + platformFee + vat;

    const invested = goods + (mode === 'agency' ? chinaShip : chinaShipUnit) + forward + clearancePerUnit + domShip + payFee + duty + (importVatCredited ? 0 : importVat);
    const marginPct = sale > 0 ? (net / sale) * 100 : 0;
    const roiPct = invested > 0 ? (net / invested) * 100 : 0;

    return {
      mode, party, qty, sale, goods, chinaShip, chinaShipPerUnit: chinaShipUnit, forward, kg,
      payFee, platformFee, domShip, clearancePerUnit, duty, importVat, importVatCredited,
      exempt, taxable, gross, vat, net, totalCost, logisticsDuty, feesTax, invested,
      marginPct, roiPct, usdValue, cif, targetMargin: targetMargin * 100,
      cnyRate, usdRate, payRate, platRate, dutyRate,
    };
  }

  function solvePrice(pred) {
    if (!pred(MAX_PRICE)) return null;
    let lo = 0;
    let hi = MAX_PRICE;
    for (let i = 0; i < 80; i += 1) {
      const mid = (lo + hi) / 2;
      if (pred(mid)) hi = mid; else lo = mid;
    }
    return Math.ceil(hi / 100) * 100;
  }

  /* ------------------------------------------------------------------ *
   *  DOM shortcuts
   * ------------------------------------------------------------------ */
  const el = {
    presetGrid: $('#presetGrid'),
    feeChips: $$('.fee-chip'),
    modeBtns: $$('.mode-btn'),
    trackTabs: $$('.track-tab'),
    partyBtns: $$('.party-btn'),
    wholesaleFields: $('#wholesaleFields'),
    partyHint: $('#partyHint'),
    resultName: $('#resultName'),
    badges: $('#badges'),
    profitHero: $('.profit-hero'),
    netProfit: $('#netProfit'),
    marginBig: $('#marginBig'),
    batchNote: $('#batchNote'),
    profitSep: $('.profit-sep'),
    statMargin: $('#statMargin'),
    statRoi: $('#statRoi'),
    statRoiSub: $('#statRoiSub'),
    statBreakeven: $('#statBreakeven'),
    statTarget: $('#statTarget'),
    costTotal: $('#costTotal'),
    costbar: $('#costbar'),
    costLegend: $('#costLegend'),
    breakdownTable: $('#breakdownTable'),
    notes: $('#notes'),
    summaryText: $('#summaryText'),
    saveBtn: $('#saveBtn'),
    copyBtn: $('#copyBtn'),
    autoForward: $('#autoForward'),
    savedTable: $('#savedTable'),
    savedTableWrap: $('#savedTableWrap'),
    savedEmpty: $('#savedEmpty'),
    savedCount: $('#savedCount'),
    clearSaved: $('#clearSaved'),
    toast: $('#toast'),
  };

  const FIELDS = {
    fName: ['name', 'text'],
    fCny: ['cny', 'num'],
    fShipCny: ['shipCny', 'num'],
    fWeight: ['weight', 'num'],
    fForward: ['forward', 'num'],
    fSale: ['sale', 'num'],
    fCnyRate: ['cnyRate', 'num'],
    fUsdRate: ['usdRate', 'num'],
    fPayFee: ['payFee', 'num'],
    fPlatformFee: ['platformFee', 'num'],
    fDomShip: ['domesticShip', 'num'],
    fDuty: ['dutyRate', 'num'],
    fQty: ['qty', 'num'],
    fClearance: ['clearanceFee', 'num'],
    fTarget: ['targetMargin', 'num'],
  };

  function writeForm() {
    Object.keys(FIELDS).forEach((id) => {
      const [key, kind] = FIELDS[id];
      const input = document.getElementById(id);
      if (!input) return;
      input.value = kind === 'text' ? (state[key] || '') : String(state[key] === '' || state[key] == null ? 0 : state[key]);
    });
  }

  function persist() {
    save(LS_STATE, state);
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  /* ------------------------------------------------------------------ *
   *  Presets
   * ------------------------------------------------------------------ */
  function applyPreset(id, opts = {}) {
    const p = presetById(id);
    if (!p) return;
    state.presetId = p.id;
    state.track = p.track;
    state.cny = p.cny;
    state.shipCny = p.shipCny;
    state.weight = p.weight;
    state.forward = p.forward;
    state.sale = p.sale;
    state.name = p.name[state.lang];
    if (opts.writeForm !== false) writeForm();
    persist();
    renderPresets();
    render();
  }

  function renderPresets() {
    if (!el.presetGrid) return;
    const list = PRESETS.filter((p) => p.track === state.track);
    el.presetGrid.innerHTML = '';
    list.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-card' + (state.presetId === p.id ? ' active' : '');
      btn.dataset.preset = p.id;
      btn.setAttribute('aria-pressed', state.presetId === p.id ? 'true' : 'false');
      const name = document.createElement('span');
      name.className = 'preset-name';
      name.textContent = p.name[state.lang];
      const desc = document.createElement('span');
      desc.className = 'preset-desc';
      desc.textContent = p.desc[state.lang];
      const meta = document.createElement('span');
      meta.className = 'preset-meta';
      const cny = document.createElement('span');
      cny.textContent = `¥${fmtNum(p.cny)} · ${fmtNum(p.weight)}kg`;
      const sale = document.createElement('span');
      sale.className = 'preset-sale';
      sale.textContent = fmtWon(p.sale);
      meta.appendChild(cny);
      meta.appendChild(sale);
      btn.appendChild(name);
      btn.appendChild(desc);
      btn.appendChild(meta);
      el.presetGrid.appendChild(btn);
    });
    el.trackTabs.forEach((tab) => {
      const active = tab.dataset.track === state.track;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------------ *
   *  Static language
   * ------------------------------------------------------------------ */
  function applyStaticLang() {
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach((node) => { node.setAttribute('placeholder', t(node.dataset.i18nPlaceholder)); });
    el.modeBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === state.mode);
      btn.setAttribute('aria-pressed', btn.dataset.mode === state.mode ? 'true' : 'false');
    });
    el.partyBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.party === state.party);
      btn.setAttribute('aria-pressed', btn.dataset.party === state.party ? 'true' : 'false');
    });
    $$('.lang-btn').forEach((btn) => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    el.partyHint.textContent = state.party === 'general' ? t('partyGeneralHint') : t('partySimpleHint');
    el.wholesaleFields.classList.toggle('is-hidden', state.mode !== 'wholesale');
    document.title = state.lang === 'en'
      ? 'SourcingCalc — 1688 / Taobao sourcing margin & duty calculator'
      : 'SourcingCalc — 1688·타오바오 소싱 마진·관부가세 계산기';
    renderFeeChips();
  }

  function renderFeeChips() {
    const current = num(state.platformFee);
    el.feeChips.forEach((chip) => {
      chip.classList.toggle('active', Math.abs(parseFloat(chip.dataset.fee) - current) < 0.005);
    });
  }

  /* ------------------------------------------------------------------ *
   *  Results rendering
   * ------------------------------------------------------------------ */
  function currentItemName() {
    const manual = (state.name || '').trim();
    if (manual) return manual;
    const p = presetById(state.presetId);
    if (p) return p.name[state.lang];
    return t('customItem');
  }

  function render() {
    const r = calc(state);

    /* Header & badges */
    el.resultName.textContent = currentItemName();
    const badges = [];
    badges.push(`<span class="rbadge ${r.mode === 'agency' ? 'ok' : 'warn'}">${esc(t(r.mode === 'agency' ? 'badgeAgency' : 'badgeWholesale'))}</span>`);
    if (r.mode === 'wholesale') {
      badges.push(`<span class="rbadge">${esc(t(r.party === 'general' ? 'badgePartyGeneral' : 'badgePartySimple'))}</span>`);
      badges.push(`<span class="rbadge info">${esc(t('badgeBusiness'))}</span>`);
    } else if (r.exempt) {
      badges.push(`<span class="rbadge ok">${esc(t('badgeExempt', { v: fmtUsd(r.usdValue) }))}</span>`);
    } else {
      badges.push(`<span class="rbadge warn">${esc(t('badgeTaxable', { v: fmtUsd(r.usdValue) }))}</span>`);
    }
    el.badges.innerHTML = badges.join('');

    /* Profit hero */
    const negative = r.net < 0;
    el.netProfit.textContent = fmtWon(r.net);
    el.netProfit.classList.toggle('negative', negative);
    el.profitHero.classList.toggle('loss', negative);
    el.marginBig.textContent = fmtPct(r.marginPct);
    if (r.mode === 'wholesale') {
      el.batchNote.textContent = t('batchTotal', { n: r.qty, amt: fmtWon(r.net * r.qty) });
      el.profitSep.style.display = '';
    } else {
      el.batchNote.textContent = '';
      el.profitSep.style.display = 'none';
    }

    /* Stats */
    el.statMargin.textContent = fmtPct(r.marginPct);
    el.statMargin.classList.toggle('negative', negative);
    el.statRoi.textContent = fmtPct(r.roiPct);
    el.statRoi.classList.toggle('emerald', r.roiPct >= 0);
    el.statRoi.classList.toggle('negative', r.roiPct < 0);
    el.statRoiSub.textContent = t('roiSub', { amt: fmtWon(r.invested) });
    el.statBreakeven.textContent = r.breakEven != null ? fmtWon(r.breakEven) : t('notAchievable');
    el.statBreakeven.classList.toggle('amber', r.breakEven != null);
    el.statTarget.textContent = r.targetPrice != null ? fmtWon(r.targetPrice) : t('notAchievable');
    el.statTarget.classList.toggle('negative', r.targetPrice == null);
    el.statTarget.classList.toggle('emerald', r.targetPrice != null);

    /* Cost bar */
    const denom = r.sale > 0 ? r.sale : (r.goods + r.logisticsDuty + r.feesTax) || 1;
    const pctOf = (v) => Math.max(0, (v / denom) * 100);
    const segs = [];
    if (!negative) {
      segs.push(['goods', r.goods]);
      segs.push(['logistics', r.logisticsDuty]);
      segs.push(['fees', r.feesTax]);
      segs.push(['profit', r.net]);
    } else {
      const costSum = r.goods + r.logisticsDuty + r.feesTax || 1;
      segs.push(['goods', r.goods, costSum]);
      segs.push(['logistics', r.logisticsDuty, costSum]);
      segs.push(['fees', r.feesTax, costSum]);
    }
    el.costbar.innerHTML = segs.map(([cls, val, base]) => {
      const total = base || denom;
      const w = total > 0 ? Math.max(0, Math.min(100, (val / total) * 100)) : 0;
      return `<div class="seg seg-${cls}" style="width:${w.toFixed(2)}%"></div>`;
    }).join('');
    el.costTotal.textContent = t('costTotalFmt', { amt: fmtWon(r.sale) });

    const legend = [
      ['goods', t('legGoods'), r.goods],
      ['logistics', t('legLogistics'), r.logisticsDuty],
      ['fees', t('legFees'), r.feesTax],
    ];
    if (!negative) legend.push(['profit', t('legProfit'), r.net]);
    else legend.push(['loss', t('legLoss'), r.net]);
    const legendBase = negative ? (r.goods + r.logisticsDuty + r.feesTax) || 1 : denom;
    el.costLegend.innerHTML = legend.map(([cls, name, val]) => (
      `<li><span class="dot ${cls}"></span><span class="leg-name">${esc(name)}</span>` +
      `<span class="leg-num">${esc(fmtWon(val))}</span>` +
      `<span class="leg-pct">${esc(fmtPct((val / legendBase) * 100))}</span></li>`
    )).join('');

    /* Breakdown table */
    renderBreakdown(r);

    /* Notes */
    renderNotes(r);

    /* Summary text */
    el.summaryText.textContent = buildSummary(r);
  }

  function renderBreakdown(r) {
    const isW = r.mode === 'wholesale';
    const rows = [];
    const push = (label, sub, value, o = {}) => rows.push(Object.assign({ label, sub, value }, o));

    push(t('rowGoods'), `¥${fmtNum(state.cny)} × ₩${fmtNum(state.cnyRate)}`, r.goods);
    if (isW) {
      push(t('rowChinaShipUnit'), `¥${fmtNum(state.shipCny)} × ₩${fmtNum(state.cnyRate)} ÷ ${r.qty}`, r.chinaShipPerUnit);
    } else {
      push(t('rowChinaShip'), `¥${fmtNum(state.shipCny)} × ₩${fmtNum(state.cnyRate)}`, r.chinaShip);
    }
    push(t('rowForward'), `${fmtNum(r.kg)}kg`, r.forward);
    if (isW) push(t('rowClearance'), `${fmtWon(num(state.clearanceFee))} ÷ ${r.qty}`, r.clearancePerUnit);
    push(t('rowDuty'), `${fmtNum(state.dutyRate)}% · ${t('cifLabel')} ${fmtWon(r.cif)}`, r.duty,
      { tag: (!isW && r.exempt) ? t('tagExempt') : null });
    if (isW && r.party === 'general') {
      push(t('rowImportVat'), '10%', r.importVat, { tag: t('tagCredit'), cls: 'credit', excluded: true });
    } else {
      push(t('rowImportVat'), '10%', r.importVat, { tag: (!isW && r.exempt) ? t('tagExempt') : null });
    }
    push(t('rowPayFee'), `${fmtNum(state.payFee)}%`, r.payFee);
    push(t('rowPlatform'), `${fmtNum(state.platformFee)}%`, r.platformFee);
    push(t('rowDomShip'), null, r.domShip);

    if (!isW) {
      const costPre = r.sale - r.gross;
      push(t('rowTotalCostPre'), null, costPre, { cls: 'total' });
      push(t('rowGross'), null, r.gross, { cls: 'subtotal' });
      push(t(r.party === 'general' ? 'rowVatGeneral' : 'rowVatSimple'), r.party === 'general' ? '10/110' : '15% × 10%', r.vat);
    } else {
      push(t(r.party === 'general' ? 'rowVatGeneral' : 'rowVatSimple'), r.party === 'general' ? '10/110' : '15% × 10%', r.vat);
      push(t('rowTotalCost'), null, r.totalCost, { cls: 'total' });
    }

    let html = '';
    rows.forEach((row) => { html += rowHtml(row); });
    html += `<tr class="highlight${r.net < 0 ? ' negative' : ''}"><td>${esc(t('rowNet'))}</td><td class="num">${esc(fmtWon(r.net))}</td></tr>`;
    el.breakdownTable.innerHTML = html;

    function rowHtml(row) {
      const cls = row.cls ? ` class="${row.cls}"` : '';
      const sub = row.sub ? `<span class="bd-sub">${esc(row.sub)}</span>` : '';
      const tagCls = row.tag === t('tagExempt') ? ' warn' : '';
      const tag = row.tag ? `<span class="tag${tagCls}">${esc(row.tag)}</span>` : '';
      const val = row.excluded
        ? `${fmtWon(row.value)} <span class="bd-sub" style="display:inline">${esc(t('excludedTag'))}</span>`
        : fmtWon(row.value);
      return `<tr${cls}><td><span class="bd-key">${esc(row.label)}</span>${tag}${sub}</td><td class="num">${val}</td></tr>`;
    }
  }

  function renderNotes(r) {
    const notes = [];
    if (r.mode === 'agency') {
      if (r.exempt) {
        notes.push({ cls: 'ok', text: t('noteExempt', { v: fmtUsd(r.usdValue) }) });
      } else {
        notes.push({ cls: 'warn', text: t('noteTaxable', { v: fmtUsd(r.usdValue), duty: fmtWon(r.duty), vat: fmtWon(r.importVat) }) });
      }
      notes.push({ cls: '', text: t(r.party === 'general' ? 'noteGeneralAgency' : 'noteSimplifiedAgency') });
    } else {
      notes.push({ cls: 'warn', text: t('noteWholesaleDuty', { cif: fmtWon(r.cif), duty: fmtWon(r.duty), vat: fmtWon(r.importVat) }) });
      if (r.party === 'general') {
        notes.push({ cls: 'ok', text: t('noteGeneralCredit', { amt: fmtWon(r.importVat) }) });
      } else {
        notes.push({ cls: '', text: t('noteSimpleImportVat') });
        notes.push({ cls: '', text: t('noteSimplifiedWholesale') });
      }
      notes.push({ cls: '', text: t('noteForwardWholesale') });
    }
    el.notes.innerHTML = notes.map((n) => `<li${n.cls ? ` class="${n.cls}"` : ''}>${esc(n.text)}</li>`).join('');
  }

  /* ------------------------------------------------------------------ *
   *  Summary text (copy / preview)
   * ------------------------------------------------------------------ */
  function buildSummary(r) {
    const L = [];
    const line = '────────────────────────────';
    const partyTxt = t(r.party === 'general' ? 'sumPartyGeneral' : 'sumPartySimple');
    L.push(`📦 ${t('sumHeader')} (${t('summaryStamp')} ${stamp()})`);
    L.push(`${t('sumProduct')}: ${currentItemName()}`);
    L.push(`${t('sumMode')}: ${t(r.mode === 'agency' ? 'sumModeAgency' : 'sumModeWholesale', { party: partyTxt })}`);
    if (r.mode === 'wholesale') L.push(`${t('sumQty')}: ${t('sumQtyVal', { n: r.qty })}`);
    L.push(`${t('sumFx')}: ${t('sumFxVal', { cny: num(state.cnyRate).toLocaleString('en-US'), usd: num(state.usdRate).toLocaleString('en-US') })}`);
    L.push(line);
    L.push(`${t('sumSale')} ${r.mode === 'wholesale' ? t('sumSaleUnit', { amt: fmtWon(r.sale) }) : fmtWon(r.sale)}`);
    L.push(t('sumCostHead'));

    L.push(`· ${t('rowGoods')}: ¥${fmtNum(state.cny)} × ₩${fmtNum(state.cnyRate)} = ${fmtWon(r.goods)}`);
    if (r.mode === 'wholesale') {
      L.push(`· ${t('sumChinaShipUnitLine', { cny: fmtNum(state.shipCny), rate: fmtNum(state.cnyRate), n: r.qty, amt: fmtWon(r.chinaShipPerUnit) })}`);
      L.push(`· ${t('rowForward')}: ${fmtNum(r.kg)}kg → ${fmtWon(r.forward)}`);
      L.push(`· ${t('sumClearanceLine', { fee: fmtWon(num(state.clearanceFee)), n: r.qty })}: ${fmtWon(r.clearancePerUnit)}`);
    } else {
      L.push(`· ${t('rowChinaShip')}: ¥${fmtNum(state.shipCny)} × ₩${fmtNum(state.cnyRate)} = ${fmtWon(r.chinaShip)}`);
      L.push(`· ${t('rowForward')}: ${fmtNum(r.kg)}kg → ${fmtWon(r.forward)}`);
    }
    L.push(`· ${t('rowPayFee')} (${fmtNum(state.payFee)}%): ${fmtWon(r.payFee)}`);
    L.push(`· ${t('rowDomShip')}: ${fmtWon(r.domShip)}`);

    if (r.mode === 'agency') {
      L.push(t('sumTaxHead'));
      if (r.exempt) {
        L.push(`· ${t('sumExemptLine', { v: fmtUsd(r.usdValue) })}`);
      } else {
        L.push(`· ${t('sumTaxableLine', { v: fmtUsd(r.usdValue), duty: fmtWon(r.duty), vat: fmtWon(r.importVat) })}`);
        L.push(`· ${t('sumDutyLine', { rate: fmtNum(state.dutyRate), cif: fmtWon(r.cif) })}: ${fmtWon(r.duty)}`);
        L.push(`· ${t('sumImportVatLine')}: ${fmtWon(r.importVat)}`);
      }
      L.push(t('sumFeeHead'));
      L.push(`· ${t('rowPlatform')} (${fmtNum(state.platformFee)}%): ${fmtWon(r.platformFee)}`);
      L.push(`· ${t('sumGrossLine')}: ${fmtWon(r.gross)}`);
      L.push(`· ${t(r.party === 'general' ? 'rowVatGeneral' : 'rowVatSimple')}: ${fmtWon(r.vat)}`);
    } else {
      L.push(t('sumTaxHead'));
      L.push(`· ${t('sumDutyLine', { rate: fmtNum(state.dutyRate), cif: fmtWon(r.cif) })}: ${fmtWon(r.duty)}`);
      L.push(`· ${t('sumImportVatLine')}: ${fmtWon(r.importVat)}${r.importVatCredited ? t('sumImportVatCredit') : ''}`);
      L.push(`· ${t(r.party === 'general' ? 'rowVatGeneral' : 'rowVatSimple')}: ${fmtWon(r.vat)}`);
      L.push(t('sumFeeHead'));
      L.push(`· ${t('rowPlatform')} (${fmtNum(state.platformFee)}%): ${fmtWon(r.platformFee)}`);
    }

    L.push(t('sumResultHead'));
    L.push(`· ${t(r.mode === 'agency' ? 'sumNetAgency' : 'sumNet')}: ${fmtWon(r.net)}${t('sumNetSuffix', { pct: fmtPct(r.marginPct) })}`);
    L.push(`· ${t('sumRoi', { pct: fmtPct(r.roiPct), amt: fmtWon(r.invested) })}`);
    L.push(`· ${t('sumBreakeven', { amt: r.breakEven != null ? fmtWon(r.breakEven) : t('notAchievable') })}`);
    L.push(`· ${t('sumTarget', { m: fmtNum(r.targetMargin), amt: r.targetPrice != null ? fmtWon(r.targetPrice) : t('notAchievable') })}`);
    if (r.mode === 'wholesale') L.push(`· ${t('sumBatch', { n: r.qty, amt: fmtWon(r.net * r.qty) })}`);
    L.push(line);
    L.push(t('sumFooter'));
    return L.join('\n');
  }

  /* ------------------------------------------------------------------ *
   *  Saved items
   * ------------------------------------------------------------------ */
  function snapshotState() {
    const p = presetById(state.presetId);
    const manual = (state.name || '').trim();
    const isPresetName = p && (manual === '' || manual === p.name.ko || manual === p.name.en);
    return {
      id: `it_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ts: Date.now(),
      presetId: isPresetName ? p.id : null,
      name: isPresetName ? null : (manual || null),
      data: {
        mode: state.mode,
        party: state.party,
        cny: num(state.cny),
        shipCny: num(state.shipCny),
        weight: num(state.weight),
        forward: num(state.forward),
        sale: num(state.sale),
        cnyRate: num(state.cnyRate),
        usdRate: num(state.usdRate),
        payFee: num(state.payFee),
        platformFee: num(state.platformFee),
        domesticShip: num(state.domesticShip),
        dutyRate: num(state.dutyRate),
        qty: Math.max(1, Math.floor(num(state.qty) || 1)),
        clearanceFee: num(state.clearanceFee),
        targetMargin: num(state.targetMargin),
      },
    };
  }

  function savedItemName(item) {
    if (item.name) return item.name;
    const p = presetById(item.presetId);
    if (p) return p.name[state.lang];
    return t('customItem');
  }

  function renderSaved() {
    if (!el.savedTable || !el.savedEmpty) return;
    el.savedCount.textContent = t('savedCountFmt', { n: savedItems.length });
    el.clearSaved.style.display = savedItems.length ? '' : 'none';
    el.savedEmpty.classList.toggle('is-hidden', savedItems.length > 0);
    el.savedTableWrap.classList.toggle('is-hidden', savedItems.length === 0);
    if (!savedItems.length) {
      el.savedTable.innerHTML = '';
      return;
    }
    const head = ['svName', 'svMode', 'svSale', 'svCost', 'svNet', 'svMargin', 'svRoi', 'svBreakeven', 'svTarget', 'svActions'];
    let html = `<thead><tr>${head.map((k) => `<th>${esc(t(k))}</th>`).join('')}</tr></thead><tbody>`;
    savedItems.forEach((item) => {
      const r = calc(item.data);
      const isW = item.data.mode === 'wholesale';
      const neg = r.net < 0;
      html += `<tr data-id="${esc(item.id)}">` +
        `<td class="s-name"><div class="saved-name">${esc(savedItemName(item))}</div>` +
        `<div class="saved-sub">${isW ? `${r.qty} × ` : ''}¥${fmtNum(item.data.cny)} · ${fmtNum(item.data.weight)}kg</div></td>` +
        `<td><span class="s-mode ${isW ? 'wholesale' : 'agency'}">${esc(t(isW ? 'modeShortWholesale' : 'modeShortAgency'))}</span></td>` +
        `<td class="num">${esc(fmtWon(r.sale))}</td>` +
        `<td class="num">${esc(fmtWon(r.totalCost))}</td>` +
        `<td class="num ${neg ? 'neg' : 'pos'}">${esc(fmtWon(r.net))}</td>` +
        `<td class="num ${neg ? 'neg' : 'pos'}">${esc(fmtPct(r.marginPct))}</td>` +
        `<td class="num ${r.roiPct < 0 ? 'neg' : 'pos'}">${esc(fmtPct(r.roiPct))}</td>` +
        `<td class="num">${esc(r.breakEven != null ? fmtWon(r.breakEven) : '—')}</td>` +
        `<td class="num">${esc(r.targetPrice != null ? fmtWon(r.targetPrice) : '—')}</td>` +
        `<td><div class="saved-actions"><button type="button" class="mini-btn" data-act="load" data-id="${esc(item.id)}">${esc(t('btnLoad'))}</button>` +
        `<button type="button" class="mini-btn danger" data-act="delete" data-id="${esc(item.id)}">${esc(t('btnDelete'))}</button></div></td>` +
        `</tr>`;
    });
    html += '</tbody>';
    el.savedTable.innerHTML = html;
  }

  function saveCurrent() {
    savedItems.push(snapshotState());
    if (savedItems.length > 60) savedItems = savedItems.slice(savedItems.length - 60);
    save(LS_SAVED, savedItems);
    renderSaved();
    showToast(t('savedToast'));
  }

  function loadSaved(id) {
    const item = savedItems.find((x) => x.id === id);
    if (!item) return;
    const d = item.data;
    state.mode = d.mode === 'wholesale' ? 'wholesale' : 'agency';
    state.party = d.party === 'general' ? 'general' : 'simplified';
    ['cny', 'shipCny', 'weight', 'forward', 'sale', 'cnyRate', 'usdRate', 'payFee', 'platformFee', 'domesticShip', 'dutyRate', 'qty', 'clearanceFee', 'targetMargin'].forEach((k) => {
      if (d[k] != null) state[k] = num(d[k]);
    });
    state.presetId = item.presetId || null;
    state.name = item.name || (presetById(item.presetId) ? presetById(item.presetId).name[state.lang] : '');
    if (state.presetId) state.track = presetById(state.presetId).track;
    writeForm();
    persist();
    applyStaticLang();
    renderPresets();
    render();
    showToast(t('loadedToast'));
    const target = document.getElementById('calc');
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function deleteSaved(id) {
    savedItems = savedItems.filter((x) => x.id !== id);
    save(LS_SAVED, savedItems);
    renderSaved();
    showToast(t('deletedToast'));
  }

  /* ------------------------------------------------------------------ *
   *  Copy
   * ------------------------------------------------------------------ */
  async function copySummary() {
    const text = el.summaryText.textContent || '';
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
    }
    if (ok) showToast(t('copiedToast'));
    else {
      showToast(t('copyFailToast'));
      try {
        const range = document.createRange();
        range.selectNodeContents(el.summaryText);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      } catch (e) { /* ignore */ }
    }
  }

  /* ------------------------------------------------------------------ *
   *  Language switch
   * ------------------------------------------------------------------ */
  function autoForwardCost(kg) {
    const v = 2500 + 6250 * Math.max(0, kg);
    return roundTo100(v);
  }

  function setLang(lang) {
    if (lang !== 'ko' && lang !== 'en') return;
    const prev = state.lang;
    if (prev === lang) return;
    const p = presetById(state.presetId);
    state.lang = lang;
    if (p && (state.name === '' || state.name === p.name.ko || state.name === p.name.en)) {
      state.name = p.name[lang];
      const nameInput = document.getElementById('fName');
      if (nameInput) nameInput.value = state.name;
    }
    persist();
    applyStaticLang();
    renderPresets();
    render();
    renderSaved();
  }

  /* ------------------------------------------------------------------ *
   *  Events
   * ------------------------------------------------------------------ */
  function bindEvents() {
    $$('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => setLang(btn.dataset.lang));
    });

    el.trackTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        state.track = tab.dataset.track === 'B' ? 'B' : 'A';
        persist();
        renderPresets();
      });
    });

    el.presetGrid.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.preset-card');
      if (!btn) return;
      applyPreset(btn.dataset.preset, { writeForm: true });
    });

    el.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode === 'wholesale' ? 'wholesale' : 'agency';
        persist();
        applyStaticLang();
        render();
      });
    });

    el.partyBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.party = btn.dataset.party === 'general' ? 'general' : 'simplified';
        persist();
        applyStaticLang();
        render();
      });
    });

    el.feeChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        state.platformFee = parseFloat(chip.dataset.fee);
        const inp = document.getElementById('fPlatformFee');
        if (inp) inp.value = String(state.platformFee);
        persist();
        renderFeeChips();
        render();
      });
    });

    Object.keys(FIELDS).forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      const [key, kind] = FIELDS[id];
      const handler = () => {
        if (kind === 'text') {
          state[key] = input.value;
        } else {
          state[key] = input.value === '' ? 0 : num(input.value);
          if (key === 'qty' && state.qty < 1) state.qty = 1;
        }
        persist();
        render();
      };
      input.addEventListener('input', handler);
      input.addEventListener('change', handler);
    });

    if (el.autoForward) {
      el.autoForward.addEventListener('click', () => {
        const kg = num(document.getElementById('fWeight').value);
        const cost = autoForwardCost(kg);
        state.forward = cost;
        const inp = document.getElementById('fForward');
        if (inp) inp.value = String(cost);
        persist();
        render();
        showToast(t('autoForwardToast', { amt: fmtWon(cost) }));
      });
    }

    if (el.saveBtn) el.saveBtn.addEventListener('click', saveCurrent);
    if (el.copyBtn) el.copyBtn.addEventListener('click', copySummary);

    if (el.savedTable) {
      el.savedTable.addEventListener('click', (ev) => {
        const btn = ev.target.closest('button[data-act]');
        if (!btn) return;
        const id = btn.dataset.id;
        if (btn.dataset.act === 'load') loadSaved(id);
        else if (btn.dataset.act === 'delete') deleteSaved(id);
      });
    }

    if (el.clearSaved) {
      el.clearSaved.addEventListener('click', () => {
        if (!savedItems.length) return;
        savedItems = [];
        save(LS_SAVED, savedItems);
        renderSaved();
        showToast(t('clearedToast'));
      });
    }
  }

  /* ------------------------------------------------------------------ *
   *  Init
   * ------------------------------------------------------------------ */
  function init() {
    if (!stored) {
      // first visit — start from the Track A laptop stand preset
      const p = presetById('a1');
      state.presetId = p.id;
      state.track = p.track;
      state.cny = p.cny;
      state.shipCny = p.shipCny;
      state.weight = p.weight;
      state.forward = p.forward;
      state.sale = p.sale;
    } else if (state.name === '' && state.presetId) {
      const p = presetById(state.presetId);
      if (p) state.name = p.name[state.lang];
    }
    writeForm();
    applyStaticLang();
    renderPresets();
    render();
    renderSaved();
    bindEvents();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
