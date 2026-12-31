/* 포켓 PoE2 web app — 앱 소개 / 시세표 / 내 상점 */
(function () {
  'use strict';

  // ======================= CONFIG =======================
  // Google Analytics 4: paste the measurement ID (e.g. 'G-XXXXXXXXXX') to enable tracking.
  const GA4_MEASUREMENT_ID = '';
  // Cloudflare Workers CORS proxy for 내 상점 (e.g. 'https://poe2-shop.<account>.workers.dev').
  // Leave empty until the proxy is deployed; the tab then shows the "connecting" notice.
  // Expected proxy contract (forwards to GGG trade, adds CORS headers):
  //   POST {PROXY}/search?realm=kakao|global&league=<league>   body = trade search JSON  -> {id, total, result:[ids]}
  //   GET  {PROXY}/fetch?realm=kakao|global&ids=<id1,..,id10>&query=<searchId>          -> {result:[...]}
  const MY_SHOP_PROXY_URL = 'https://poe2-shop-proxy.hongkin0220.workers.dev';
  // Store links: fill when published (empty = "출시 준비 중" badges).
  const STORE_LINKS = { play: 'https://play.google.com/store/apps/details?id=com.appbee.pocketpoe2', appStore: '' };

  const DATA_LOCAL = './db/market_rankings.json';
  const DATA_FALLBACK = 'https://appbee.co.kr/poe2/db/market_rankings.json';
  const CACHE_KEY = 'poe2web_rankings_cache_v1';

  // ======================= GA4 =======================
  function initGA() {
    if (!GA4_MEASUREMENT_ID) return;
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA4_MEASUREMENT_ID);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA4_MEASUREMENT_ID);
  }
  function trackEvent(name, params) {
    try { if (GA4_MEASUREMENT_ID && typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {}
  }
  initGA();

  // ======================= i18n =======================
  const I18N = {
    ko: {
      skip: '본문으로 건너뛰기', brand: '포켓 PoE2', tabIntro: '앱 소개', tabMarket: '시세표', tabShop: '내 상점',
      ctaTop: '앱 출시 준비 중', ctaTopLive: '앱 다운로드',
      heroEyebrow: 'Path of Exile 2 · 카카오 / 글로벌 서버',
      heroTitle: '카메라로 찍으면<br><em>바로 보이는</em> PoE2 시세',
      heroLead: '게임 화면을 휴대폰 카메라로 비추면 아이템을 인식해 거래소 시세를 즉시 알려드려요. 흰색 베이스·고유 시세표와 내 상점 매물 관리까지 한 앱에서.',
      heroCta1: '앱 다운로드 안내', heroCta2: '웹 시세표 보기',
      heroP1: '공식 · 카카오 거래소 데이터', heroP2: '한국어 / English', heroP3: '로그인 없이 내 상점 조회',
      mockPrice: '거래소 시세', officialTrade: '공식 거래소', kakaoTrade: '카카오 거래소',
      featuresTitle: '주요 기능',
      f1t: '카메라 시세 스캔', f1d: '모니터나 TV에 띄운 게임 화면을 비추면 아이템을 인식하고, 공식·카카오 거래소 시세를 바로 보여드려요. 게임 화면을 가리거나 따로 검색할 필요가 없어요.',
      f2t: '실시간 시세표', f2d: '화폐 · 흰색 베이스 · 고유 아이템 시세를 한눈에. 1엑잘 이상 거래되는 흰색 베이스를 레벨 무관 / ilvl 82+ / 퀄리티 21%+로 나눠 모으고, 4시간마다 자동으로 갱신해요.',
      f3t: '내 상점 매물 조회', f3d: '계정명#태그만 입력하면 지금 판매 중인 내 아이템, 가격, 등록 후 지난 시간을 한 화면에서 확인해요. 오래 안 팔린 매물도 바로 눈에 띄어요.',
      f4t: '공식 · 카카오 거래소 바로가기', f4d: '시세표의 아이템마다 공식 거래소와 카카오 거래소 검색 링크가 바로 열려요. 카카오 거래소는 한국어 아이템 이름으로 검색돼요.',
      webTitle: '웹에서도 시세표를 바로 볼 수 있어요', webDesc: '듀얼 모니터로 게임하면서 옆 화면에 띄워 두세요. 앱과 같은 시세 데이터, 같은 최소 가격 필터를 그대로 쓸 수 있어요.',
      dlTitle: '포켓 PoE2 다운로드', dlStatus: 'Android 출시 · iOS 출시 준비 중', soon: '출시 준비 중', dlLive: '다운로드',
      dlNote: 'Android 버전은 Google Play에서 바로 받을 수 있어요. iOS 버전은 App Store 출시를 준비 중이에요.',
      footerNote: '포켓 PoE2는 appbee Soft가 만든 비공식 팬 도구이며, Grinding Gear Games와 관련이 없습니다. Path of Exile은 Grinding Gear Games의 상표입니다.',
      footerHome: 'appbee 홈페이지',
      league: '리그', updated: '업데이트', refresh: '새로고침',
      whiteBases: '흰색 베이스', uniques: '고유', currency: '화폐',
      sortLabel: '정렬', sortDesc: '높은 가격순', sortAsc: '낮은 가격순', sortListings: '매물순',
      all: '전체', anyIlvl: '레벨 무관', q21: '퀄리티 21%+', minPrice: '최소 가격',
      ex5: '5엑잘+', ex10: '10엑잘+', ex50: '50엑잘+', div1: '1디바인+', custom: '직접 입력', customSet: '직접: {n}엑잘+',
      apply: '적용', customPh: '엑잘',
      weapons: '무기', armour: '방어구', accessories: '장신구', jewels: '주얼', flasks: '플라스크',
      searchWhite: '베이스 이름·부위 검색 (한국어 / English)', searchUnique: '고유 이름·베이스 검색 (한국어 / English)',
      countN: '{n}개', hRank: '#', hItem: '아이템', hPrice: '시세', hListings: '매물', hTrade: '거래소',
      listingsN: '{n}개', minShort: '최저 {p}', medShort: '중앙값 {p}',
      emptyWhite: '조건에 맞는 흰색 베이스가 없어요.', emptyUnique: '최소 가격 조건에 맞는 고유 아이템이 없어요.', emptyGeneric: '검색 결과가 없어요.',
      resetMin: '최소 가격 전체로', resetAll: '필터 초기화',
      loading: '시세를 불러오는 중…', loadError: '시세 데이터를 불러오지 못했어요. 잠시 후 새로고침해 주세요.',
      offlineCache: '서버에 연결하지 못해 마지막으로 받은 시세를 보여드려요.',
      tierAny: '레벨 무관', tierHigh: 'ilvl 82+', tierQ: '퀄 21%+',
      ex: '엑잘', div: '디바인', chaos: '카오스',
      rateDiv: '1 디바인 = {n} 엑잘', rateChaos: '1 카오스 = {n} 엑잘',
      curDivine: '디바인 오브', curChaos: '카오스 오브', curExalted: '엑잘티드 오브',
      curNote: '화폐 시세표의 전체 화폐 목록(GGG 화폐 거래소 기준)은 포켓 PoE2 앱의 시세 → 화폐에서 볼 수 있어요. 웹에서는 시세 데이터가 제공하는 디바인 · 카오스 · 엑잘 환율을 보여드려요.',
      curPer: '= {n} 엑잘', curBase: '기준 화폐',
      cxPopular: '인기 많은 것', cxVolatile: '변동폭 심한 것', cxRising: '많이 오른 것', cxFalling: '많이 내린 것',
      cxHeadPopular: '24시간 동안 거래가 많은 것', cxHeadVolatile: '변동폭 심한 것', cxHeadRising: '많이 오른 것', cxHeadFalling: '많이 내린 것',
      cxAllPrices: '전체 시세', cxOmen: '징조', cxGem: '젬', cxSearch: '화폐 이름 검색 (한국어 / English)',
      cxSortVol: '거래량순', cxSortRise: '많이 오른순', cxSortFall: '많이 내린순',
      cxVolume: '거래량 {v}', cxValue: '거래액 {v} 엑잘', cxSwing: '변동폭 {n}%',
      cxAsOf: 'GGG 화폐 거래소 기준 · {t} 스냅샷', cxLoading: '화폐 시세를 불러오는 중…', cxError: '화폐 시세를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
      cxEmpty: '검색 결과가 없어요.',
      cxFooter: '최근 1시간에 거래가 있었던 항목만 보여줘요. 변동폭·상승·하락은 24시간 거래액 5만엑잘 이상이면서 최근 24시간 중 20시간 이상 거래된 항목으로 순위를 매겨요. 데이터: GGG 공식 화폐 거래소 (1시간 단위, 1~2시간 지연). 카카오와 글로벌은 같은 데이터를 써요.',
      guideTitle: 'PoE2 시세 & 거래 가이드',
      g1t: '시세는 어떻게 계산되나요?', g1d: '공식 거래소의 즉시 구매(온라인) 매물을 가격순으로 정렬한 뒤, 너무 싸게 잘못 올라온 경우를 걸러내기 위해 가장 싼 2개를 제외해요. 최저가는 3번째 매물, 시세는 3~7번째 매물의 중앙값이에요. 모든 가격은 시간당 화폐 거래소 환율로 엑잘 기준으로 환산돼요.',
      g2t: '레벨 무관 · ilvl 82+ · 퀄리티 21%+ 는 뭐가 다른가요?', g2d: '흰색(일반) 베이스는 아이템 레벨과 퀄리티에 따라 가격이 크게 달라져요. 레벨 무관은 아이템 레벨 조건 없이 거래되는 베이스, ilvl 82+는 아이템 레벨 82 이상 매물, 퀄리티 21%+는 퀄리티 21% 이상(ilvl 81 이상) 매물 기준이에요.',
      g3t: '엑잘, 디바인, 카오스 환율은?', g3d: '상단 상태 줄에 1 디바인과 1 카오스가 몇 엑잘인지 표시돼요. 1디바인+ 최소 가격 필터도 이 실시간 환율을 따라가요. 디바인 가격은 1디바인 이상인 아이템에만 함께 표시돼요.',
      g4t: '공식 거래소와 카카오 거래소', g4d: '각 아이템의 거래소 버튼을 누르면 같은 조건(희귀도, 아이템 레벨, 퀄리티)으로 검색된 거래소 페이지가 새 탭에서 열려요. 카카오 거래소 링크는 한국어 아이템 이름으로 검색돼요.',
      g5t: '시세는 얼마나 자주 바뀌나요?', g5d: '시세표는 4시간마다 가격이 갱신되고, 하루 한 번 새벽에 새로 거래되는 아이템을 찾아 목록에 추가해요. 새로고침 버튼으로 언제든 최신 데이터를 다시 불러올 수 있어요.',
      g6t: '최소 가격 필터는 저장되나요?', g6d: '네. 흰색 베이스와 고유의 최소 가격 선택은 각각 따로 이 브라우저에 저장돼서, 다음에 다시 열어도 그대로 유지돼요.',
      shopTitle: '내 상점', shopLead: '계정명#태그로 지금 판매 중인 내 매물을 한눈에 확인하세요. 로그인은 필요 없어요.',
      account: '계정명', server: '서버', serverKakao: '카카오', serverGlobal: '글로벌', lookup: '조회',
      recent: '최근 조회', clearRecent: '지우기',
      pendingTitle: '웹 내 상점 조회는 연결 준비 중이에요',
      pendingBody: '웹 브라우저는 보안 정책(CORS) 때문에 거래소 서버에 직접 조회할 수 없어서, 중계 서버(Cloudflare Workers)를 연결하고 있어요. 연결되면 이 화면에서 바로 내 매물을 볼 수 있어요.',
      pendingApp: '지금 바로 내 상점을 보고 싶다면 포켓 PoE2 앱의 내 상점 탭을 이용해 주세요. 앱에서는 로그인 없이 바로 조회돼요.',
      goIntro: '앱 소개 보기', goMarket: '시세표 보기',
      badAccount: '계정명을 이름#1234 형식으로 입력해 주세요.',
      shopLoading: '내 상점을 조회하는 중…', shopError: '조회에 실패했어요. 잠시 후 다시 시도해 주세요.',
      shopEmpty: '이 계정의 판매 중인 매물을 찾지 못했어요. 계정명·서버·리그를 확인해 주세요.',
      shopTotal: '전체 매물', shopShown: '표시', noPrice: '가격 없음', instant: '즉시 구매',
      stash: '보관함',
    },
    en: {
      skip: 'Skip to content', brand: 'Pocket PoE2', tabIntro: 'About', tabMarket: 'Market', tabShop: 'My Shop',
      ctaTop: 'App coming soon', ctaTopLive: 'Download app',
      heroEyebrow: 'Path of Exile 2 · Kakao / Global servers',
      heroTitle: 'Point your camera.<br><em>See the PoE2 price</em> instantly.',
      heroLead: 'Aim your phone camera at the game screen: Pocket PoE2 recognizes the item and shows its trade price right away. White-base & unique market rankings and My Shop listing management, all in one app.',
      heroCta1: 'Download info', heroCta2: 'Open web market',
      heroP1: 'Official & Kakao trade data', heroP2: '한국어 / English', heroP3: 'My Shop lookup without login',
      mockPrice: 'Trade price', officialTrade: 'Official trade', kakaoTrade: 'Kakao trade',
      featuresTitle: 'Features',
      f1t: 'Camera price scan', f1d: 'Point your phone at the game on a monitor or TV. The app recognizes the item and shows official and Kakao trade prices instantly, without covering the game or searching by hand.',
      f2t: 'Live market rankings', f2d: 'Currency, white bases and uniques at a glance. White bases trading from 1 Exalted are collected by Any ilvl / ilvl 82+ / Quality 21%+, and prices refresh every 4 hours.',
      f3t: 'My Shop listings', f3d: 'Enter Account#Tag to see everything you have listed, its price and how long it has been listed. Listings that have sat unsold stand out right away.',
      f4t: 'Official & Kakao trade links', f4d: 'Every item in the rankings links straight to the official and Kakao trade searches. Kakao trade links search by the Korean item name.',
      webTitle: 'Check the market right here on the web', webDesc: 'Keep it open on your second monitor while you play. Same price data and same minimum price filters as the app.',
      dlTitle: 'Download Pocket PoE2', dlStatus: 'Available on Android · iOS coming soon', soon: 'Coming soon', dlLive: 'Download',
      dlNote: 'The Android version is available now on Google Play. The iOS version is coming soon to the App Store.',
      footerNote: 'Pocket PoE2 is an unofficial fan tool made by appbee Soft and is not affiliated with Grinding Gear Games. Path of Exile is a trademark of Grinding Gear Games.',
      footerHome: 'appbee homepage',
      league: 'League', updated: 'Updated', refresh: 'Refresh',
      whiteBases: 'White bases', uniques: 'Uniques', currency: 'Currency',
      sortLabel: 'Sort', sortDesc: 'Price: High', sortAsc: 'Price: Low', sortListings: 'Most listed',
      all: 'All', anyIlvl: 'Any ilvl', q21: 'Quality 21%+', minPrice: 'Min price',
      ex5: '5 Ex+', ex10: '10 Ex+', ex50: '50 Ex+', div1: '1 Div+', custom: 'Custom', customSet: 'Custom: {n} Ex+',
      apply: 'Apply', customPh: 'Exalted',
      weapons: 'Weapons', armour: 'Armour', accessories: 'Accessories', jewels: 'Jewels', flasks: 'Flasks',
      searchWhite: 'Search base name or slot (Korean / English)', searchUnique: 'Search unique or base (Korean / English)',
      countN: '{n} items', hRank: '#', hItem: 'Item', hPrice: 'Price', hListings: 'Listed', hTrade: 'Trade',
      listingsN: '{n}', minShort: 'Low {p}', medShort: 'Median {p}',
      emptyWhite: 'No white bases match these filters.', emptyUnique: 'No uniques match the min price.', emptyGeneric: 'No results.',
      resetMin: 'Reset min price to All', resetAll: 'Reset filters',
      loading: 'Loading prices…', loadError: 'Could not load market data. Please refresh in a moment.',
      offlineCache: 'Could not reach the server - showing the last saved prices.',
      tierAny: 'Any ilvl', tierHigh: 'ilvl 82+', tierQ: 'Q 21%+',
      ex: 'Ex', div: 'Div', chaos: 'Chaos',
      rateDiv: '1 Divine = {n} Exalted', rateChaos: '1 Chaos = {n} Exalted',
      curDivine: 'Divine Orb', curChaos: 'Chaos Orb', curExalted: 'Exalted Orb',
      curNote: 'The full currency list (GGG Currency Exchange) is available in the Pocket PoE2 app under Market → Currency. The web shows the Divine, Chaos and Exalted rates provided by the market data.',
      curPer: '= {n} Exalted', curBase: 'Base currency',
      cxPopular: 'Popular', cxVolatile: 'Volatile', cxRising: 'Rising', cxFalling: 'Falling',
      cxHeadPopular: 'Most traded in 24h', cxHeadVolatile: 'Most volatile', cxHeadRising: 'Biggest risers', cxHeadFalling: 'Biggest fallers',
      cxAllPrices: 'All prices', cxOmen: 'Omens', cxGem: 'Gems', cxSearch: 'Search currency (English / 한국어)',
      cxSortVol: 'Most traded', cxSortRise: 'Biggest gain', cxSortFall: 'Biggest drop',
      cxVolume: 'Vol {v}', cxValue: 'Value {v} Exalted', cxSwing: 'Swing {n}%',
      cxAsOf: 'GGG Currency Exchange · snapshot {t}', cxLoading: 'Loading currency prices…', cxError: 'Could not load currency prices. Please try again shortly.',
      cxEmpty: 'No results.',
      cxFooter: 'Only items with trades in the latest hour are shown. Volatile, rising and falling rank items with at least 50,000 exalted of 24h trade value, traded in at least 20 of the last 24 hours. Data: GGG official Currency Exchange (hourly, 1-2 h delay). Kakao and global use the same data.',
      guideTitle: 'PoE2 prices & trading guide',
      g1t: 'How are prices calculated?', g1d: 'Instant-buyout (online) listings on the official trade site are sorted by price, and the 2 cheapest are dropped to filter out mispriced listings. Lowest = the 3rd cheapest; price = the median of the 3rd to 7th. All prices are converted to Exalted using hourly Currency Exchange rates.',
      g2t: 'Any ilvl vs ilvl 82+ vs Quality 21%+?', g2d: 'White (normal) bases vary a lot in price by item level and quality. Any ilvl = bases traded without an item-level condition, ilvl 82+ = listings with item level 82 or higher, Quality 21%+ = listings with quality 21% or higher (ilvl 81+).',
      g3t: 'Exalted, Divine and Chaos rates', g3d: 'The status bar shows how many Exalted one Divine and one Chaos are worth. The 1 Div+ minimum price filter follows this live rate. A Divine price is also shown for items worth at least 1 Divine.',
      g4t: 'Official trade and Kakao trade', g4d: 'The trade buttons on each item open the trade site in a new tab with the same conditions (rarity, item level, quality). Kakao trade links search by the Korean item name.',
      g5t: 'How often do prices change?', g5d: 'Prices refresh every 4 hours, and once a day overnight newly traded items are discovered and added. Use the refresh button to reload the latest data anytime.',
      g6t: 'Are min price filters saved?', g6d: 'Yes. White bases and uniques each keep their own minimum price in this browser, so it stays the next time you open the page.',
      shopTitle: 'My Shop', shopLead: 'See everything your account is selling by Account#Tag. No login needed.',
      account: 'Account', server: 'Server', serverKakao: 'Kakao', serverGlobal: 'Global', lookup: 'Look up',
      recent: 'Recent', clearRecent: 'Clear',
      pendingTitle: 'Web My Shop lookup is being connected',
      pendingBody: 'Browsers cannot query the trade servers directly because of CORS security rules, so we are connecting a relay (Cloudflare Workers). Once connected, your listings will show right here.',
      pendingApp: 'To check your shop right now, use the My Shop tab in the Pocket PoE2 app, which already looks up listings without login.',
      goIntro: 'About the app', goMarket: 'Open market',
      badAccount: 'Please enter the account as Name#1234.',
      shopLoading: 'Looking up your shop…', shopError: 'Lookup failed. Please try again in a moment.',
      shopEmpty: 'No active listings found for this account. Check the account, server and league.',
      shopTotal: 'Total listings', shopShown: 'Shown', noPrice: 'No price', instant: 'Instant buyout',
      stash: 'Stash',
    },
  };

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let lang = ls.get('poe2web_lang', 'ko') === 'en' ? 'en' : 'ko';
  const ko = () => lang === 'ko';
  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.ko[key] || key;
    if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
    return s;
  }
  function fmtNum(v, maxFrac) {
    if (v == null || !isFinite(v)) return '—';
    return Number(v).toLocaleString(ko() ? 'ko-KR' : 'en-US', { maximumFractionDigits: maxFrac == null ? 1 : maxFrac });
  }
  function fmtShort(v) {
    if (v >= 100) return fmtNum(Math.round(v), 0);
    return fmtNum(Math.round(v * 10) / 10, 1);
  }

  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.getAttribute('data-i18n')); });
    $$('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.getAttribute('data-i18n-html')); });
    $$('.lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    document.title = ko() ? '포켓 PoE2 — 카메라로 찍는 PoE2 시세 · 시세표 · 내 상점' : 'Pocket PoE2 — Camera price check · Market · My Shop';
    const live = STORE_LINKS.play || STORE_LINKS.appStore;
    $('#topCta').textContent = live ? t('ctaTopLive') : t('ctaTop');
    renderStoreBadges();
    renderMarket();
    renderShopStatic();
  }

  // ======================= TABS =======================
  const TABS = ['intro', 'market', 'shop'];
  let currentTab = 'intro';
  function tabFromHash() {
    const h = (location.hash || '').replace(/^#/, '').split(/[?&]/)[0];
    if (h === 'download') return 'intro';
    return TABS.includes(h) ? h : 'intro';
  }
  function showTab(tab, opts) {
    currentTab = tab;
    $$('.panel').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    $$('.tabs a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.tabLink === tab)));
    if (tab === 'market') { ensureData(); }
    if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
    if (!(opts && opts.silent)) trackEvent('tab_view', { tab_name: tab });
  }
  window.addEventListener('hashchange', () => {
    const tab = tabFromHash();
    showTab(tab, { keepScroll: location.hash === '#download' });
    if (location.hash === '#download') { const d = $('#download'); if (d) d.scrollIntoView(); }
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-track]');
    if (a) trackEvent(a.dataset.track, {});
    const tl = e.target.closest('a.trade-link');
    if (tl) trackEvent('trade_link_click', { trade_site: tl.dataset.site, item_id: tl.dataset.item || '' });
  });
  $$('.lang button').forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang === 'en' ? 'en' : 'ko';
    ls.set('poe2web_lang', lang);
    applyLang();
    trackEvent('language_change', { language: lang });
  }));

  function renderStoreBadges() {
    $$('.badge').forEach((b) => {
      const store = b.querySelector('small');
      if (!store) return;
      const isPlay = store.textContent.trim() === 'Google Play';
      const isApple = store.textContent.trim() === 'App Store';
      const url = isPlay ? STORE_LINKS.play : isApple ? STORE_LINKS.appStore : '';
      const label = b.querySelector('b');
      if (url && label) {
        label.textContent = t('dlLive');
        if (label.hasAttribute('data-i18n')) label.setAttribute('data-i18n', 'dlLive');
        if (label.hasAttribute('data-ko')) {
          label.setAttribute('data-ko', I18N.ko.dlLive);
          label.setAttribute('data-en', I18N.en.dlLive);
        }
        b.removeAttribute('aria-disabled');
        if (b.tagName !== 'A') {
          const a = document.createElement('a');
          a.className = b.className; a.innerHTML = b.innerHTML; a.href = url; a.target = '_blank'; a.rel = 'noopener';
          a.dataset.track = isPlay ? 'store_play_click' : 'store_appstore_click';
          b.replaceWith(a);
        } else b.href = url;
      }
    });
    const note = $('.sg-soon-note');
    if (note && (STORE_LINKS.play || STORE_LINKS.appStore)) {
      note.setAttribute('data-ko', I18N.ko.dlNote);
      note.setAttribute('data-en', I18N.en.dlNote);
      note.textContent = t('dlNote');
    }
  }

  // ======================= DATA =======================
  let data = null;
  let dataState = 'idle'; // idle | loading | ready | error
  let fromCache = false;
  let loadPromise = null;

  function validData(j) { return j && (Array.isArray(j.whiteBases) || Array.isArray(j.uniques)); }
  async function fetchJson(url) {
    const sep = url.includes('?') ? '&' : '?';
    const r = await fetch(url + sep + 't=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    if (!validData(j)) throw new Error('bad data');
    return j;
  }
  function normalize(j) {
    const mk = (arr, kind) => (Array.isArray(arr) ? arr : []).filter((x) => x && typeof x === 'object').map((x) => Object.assign({}, x, {
      kind,
      nameKo: x.nameKo || x.nameEn || '',
      medianExalted: Number(x.medianExalted) || 0,
      minExalted: Number(x.minExalted) || 0,
      listings: Number(x.listings) || 0,
      minIlvl: x.minIlvl == null ? null : Number(x.minIlvl),
      minQuality: x.minQuality == null ? null : Number(x.minQuality),
    }));
    const league = j.league || 'Standard';
    const lp = encodeURIComponent(league);
    const tq = j.tradeQueryCommon || {};
    return {
      league, leagueKo: j.leagueKo || league,
      updatedAt: j.updatedAt || '',
      divineToExalted: Number(j.divineToExalted) || 0,
      chaosToExalted: Number(j.chaosToExalted) || 0,
      refreshNoteKo: j.refreshNoteKo || '', refreshNoteEn: j.refreshNoteEn || '',
      status: tq.status && typeof tq.status === 'object' ? tq.status : { option: 'available' },
      sort: tq.sort && typeof tq.sort === 'object' ? tq.sort : { price: 'asc' },
      searchUrl: tq.searchUrl || ('https://www.pathofexile.com/trade2/search/poe2/' + lp + '?q='),
      searchUrlKakao: tq.searchUrlKakao || ('https://poe.kakaogames.com/trade2/search/poe2/' + lp + '?q='),
      whiteBases: mk(j.whiteBases, 'white'),
      uniques: mk(j.uniques, 'unique'),
      currencies: Array.isArray(j.currencies) ? j.currencies : null,
    };
  }
  async function loadData(force) {
    if (loadPromise && !force) return loadPromise;
    dataState = data ? dataState : 'loading';
    renderMarket();
    loadPromise = (async () => {
      let j = null;
      fromCache = false;
      try { j = await fetchJson(DATA_LOCAL); }
      catch (e1) {
        try { j = await fetchJson(DATA_FALLBACK); }
        catch (e2) {
          const cached = ls.get(CACHE_KEY, null);
          if (cached) { try { j = JSON.parse(cached); fromCache = true; } catch (e3) {} }
        }
      }
      if (j && validData(j)) {
        data = normalize(j);
        dataState = 'ready';
        if (!fromCache) ls.set(CACHE_KEY, JSON.stringify(j));
      } else {
        dataState = data ? 'ready' : 'error';
        if (data) fromCache = true;
      }
      renderMarket();
      renderHeroMock();
      fillShopLeagues();
    })();
    return loadPromise;
  }
  function ensureData() { if (dataState === 'idle') loadData(false); }

  // Same trade URL rules as the app (MarketRankings.tradeQueryFor / tradeUrl)
  function tradeUrl(it, kakao) {
    const q = JSON.parse(JSON.stringify(it.tradeQuery || {}));
    if (kakao) {
      if (it.kind === 'white') {
        if (q.type != null && it.nameKo) q.type = it.nameKo;
      } else {
        if (q.type != null && it.baseTypeKo) q.type = it.baseTypeKo;
        if (q.name != null && it.nameKo) q.name = it.nameKo;
      }
    }
    q.status = data.status;
    const full = { query: q, sort: data.sort };
    return (kakao ? data.searchUrlKakao : data.searchUrl) + encodeURIComponent(JSON.stringify(full));
  }

  function kstString(raw) {
    const d = new Date(raw);
    if (isNaN(d)) return raw || '—';
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
    const g = (k) => (parts.find((p) => p.type === k) || {}).value;
    let hh = g('hour'); if (hh === '24') hh = '00';
    return g('month') + '/' + g('day') + ' ' + hh + ':' + g('minute') + ' KST';
  }

  // ======================= MARKET STATE =======================
  const M = {
    sub: ['white', 'unique', 'currency'].includes(ls.get('poe2web_market_sub', 'white')) ? ls.get('poe2web_market_sub', 'white') : 'white',
    tier: 'all',      // white: all | any | high | exc
    wcat: 'all',
    ucat: 'all',
    query: '',
    sort: 'priceDesc',
    min: { white: loadMin('white'), unique: loadMin('unique') },
    customOpen: false,
  };
  function loadMin(kind) {
    const p = ls.get(kind + '_min_price_preset_web_v1', 'all');
    const c = parseFloat(ls.get(kind + '_min_price_custom_ex_web_v1', '0')) || 0;
    if (!['all', 'ex5', 'ex10', 'ex50', 'divine1', 'custom'].includes(p)) return { preset: 'all', custom: 0 };
    if (p === 'custom' && !(c > 0)) return { preset: 'all', custom: 0 };
    return { preset: p, custom: c };
  }
  function saveMin(kind, f) {
    ls.set(kind + '_min_price_preset_web_v1', f.preset);
    ls.set(kind + '_min_price_custom_ex_web_v1', String(f.custom || 0));
  }
  function minThreshold(f) {
    switch (f.preset) {
      case 'ex5': return 5;
      case 'ex10': return 10;
      case 'ex50': return 50;
      case 'divine1': return data && data.divineToExalted > 0 ? data.divineToExalted : 0;
      case 'custom': return f.custom > 0 ? f.custom : 0;
      default: return 0;
    }
  }
  function minActive(f) { return f.preset !== 'all' && !(f.preset === 'custom' && !(f.custom > 0)); }

  function whiteTier(it) {
    if (it.category === 'exceptional' || (it.minQuality != null && it.minQuality >= 21)) return 'exc';
    if (it.minIlvl == null) return 'any';
    return 'high';
  }
  function matches(it, q) {
    q = q.trim().toLowerCase();
    if (!q) return true;
    const qn = q.replace(/\s+/g, '');
    return [it.nameKo, it.nameEn, it.subCategoryKo, it.subCategoryEn, it.baseTypeKo || '', it.baseTypeEn || ''].some((h) => {
      const s = String(h || '').toLowerCase();
      return s.includes(q) || s.replace(/\s+/g, '').includes(qn);
    });
  }
  function filteredRows() {
    const kind = M.sub;
    let items = kind === 'white' ? data.whiteBases : data.uniques;
    const minEx = minThreshold(M.min[kind]);
    const out = items.filter((e) => {
      if (kind === 'white') {
        if (M.tier !== 'all' && whiteTier(e) !== M.tier) return false;
        if (M.wcat !== 'all' && e.category !== M.wcat) return false;
      } else if (M.ucat !== 'all' && e.category !== M.ucat) return false;
      if (minEx > 0 && e.medianExalted < minEx) return false;
      return matches(e, M.query);
    });
    const byPrice = (a, b) => (a.medianExalted - b.medianExalted) || (a.minExalted - b.minExalted);
    if (M.sort === 'priceDesc') out.sort((a, b) => byPrice(b, a));
    else if (M.sort === 'priceAsc') out.sort(byPrice);
    else out.sort((a, b) => (b.listings - a.listings) || byPrice(b, a));
    return out;
  }

  function pill(label, pressed, attrs, small) {
    return '<button type="button" class="pill' + (small ? ' small' : '') + '" aria-pressed="' + (pressed ? 'true' : 'false') + '" ' + attrs + '>' + esc(label) + '</button>';
  }

  function priceHtml(it) {
    // Same as the app row: main price = priceLabel (median of 3rd-7th), small line = lowest (3rd cheapest).
    const label = String(it.priceLabel || '').trim();
    const m = /^\s*([0-9][0-9.,]*)/.exec(label);
    let inDiv;
    if (/div$/i.test(label)) inDiv = true; else if (/ex$/i.test(label)) inDiv = false; else inDiv = Number(it.medianDivine) >= 1;
    const num = m ? m[1] : fmtShort(inDiv ? Number(it.medianDivine) : it.medianExalted);
    const main = esc(num) + ' <small>' + (inDiv ? t('div') : t('ex')) + '</small>';
    const minText = inDiv ? fmtNum(it.minDivine, 2) + ' ' + t('div') : fmtNum(it.minExalted, 1) + ' ' + t('ex');
    const sub = Math.abs((inDiv ? Number(it.minDivine) : it.minExalted) - parseFloat(String(num).replace(/,/g, ''))) < 0.05 ? '' : t('minShort', { p: minText });
    return '<div class="price-main">' + main + '</div>' + (sub ? '<div class="price-sub">' + esc(sub) + '</div>' : '');
  }

  function rowHtml(it, i) {
    const name = ko() ? it.nameKo : it.nameEn;
    const alt = ko() ? it.nameEn : it.nameKo;
    const tags = [];
    if (it.kind === 'white') {
      const tier = whiteTier(it);
      if (tier === 'exc') tags.push('<span class="tag tier-exc">' + t('tierQ') + '</span>');
      else if (tier === 'any') tags.push('<span class="tag tier-any">' + t('tierAny') + '</span>');
      else tags.push('<span class="tag tier-high">ilvl ' + (it.minIlvl || 82) + '+</span>');
      const sub = ko() ? it.subCategoryKo : it.subCategoryEn;
      if (sub) tags.push('<span class="tag">' + esc(sub) + '</span>');
    } else {
      const bt = ko() ? (it.baseTypeKo || it.baseTypeEn) : it.baseTypeEn;
      if (bt) tags.push('<span class="tag">' + esc(bt) + '</span>');
      const sub = ko() ? it.subCategoryKo : it.subCategoryEn;
      if (sub) tags.push('<span class="tag">' + esc(sub) + '</span>');
    }
    const icon = it.iconUrl ? '<img src="' + esc(it.iconUrl) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '';
    return '<div class="rank-row" data-id="' + esc(it.id) + '">' +
      '<div class="rank-no' + (i < 3 ? ' top' : '') + '">' + (i + 1) + '</div>' +
      '<div class="item"><div class="item-icon">' + icon + '</div><div class="item-text">' +
        '<div class="item-name' + (it.kind === 'unique' ? ' unique' : '') + '">' + esc(name) + '</div>' +
        (alt && alt !== name ? '<div class="item-alt">' + esc(alt) + '</div>' : '') +
        '<div class="item-tags">' + tags.join('') + '</div>' +
      '</div></div>' +
      '<div class="price">' + priceHtml(it) + '</div>' +
      '<div class="listings">' + esc(t('listingsN', { n: fmtNum(it.listings, 0) })) + '</div>' +
      '<div class="trade-links">' +
        '<a class="trade-link" data-site="official" data-item="' + esc(it.id) + '" href="' + esc(tradeUrl(it, false)) + '" target="_blank" rel="noopener">' + t('officialTrade') + '</a>' +
        '<a class="trade-link kakao" data-site="kakao" data-item="' + esc(it.id) + '" href="' + esc(tradeUrl(it, true)) + '" target="_blank" rel="noopener">' + t('kakaoTrade') + '</a>' +
      '</div></div>';
  }

  function renderStatus() {
    if (!data) {
      $('#stLeague').textContent = '—'; $('#stDiv').textContent = '—'; $('#stChaos').textContent = '—'; $('#stUpdated').textContent = '—'; $('#stNote').textContent = '';
      return;
    }
    $('#stLeague').textContent = ko() ? data.leagueKo : data.league;
    $('#stDiv').textContent = t('rateDiv', { n: fmtNum(data.divineToExalted, 1) });
    $('#stChaos').textContent = t('rateChaos', { n: fmtNum(data.chaosToExalted, 2) });
    $('#stUpdated').textContent = kstString(data.updatedAt);
    $('#stNote').textContent = ko() ? data.refreshNoteKo : data.refreshNoteEn;
    const n = $('#marketNotice');
    if (fromCache) { n.hidden = false; n.textContent = t('offlineCache'); } else { n.hidden = true; }
  }

  function renderControls() {
    const kind = M.sub;
    const tierRow = $('#tierRow'), minRow = $('#minRow'), catRow = $('#catRow');
    if (kind === 'white') {
      tierRow.hidden = false;
      tierRow.innerHTML = [['all', t('all')], ['any', t('anyIlvl')], ['high', 'ilvl 82+'], ['exc', t('q21')]]
        .map(([id, l]) => pill(l, M.tier === id, 'data-tier="' + id + '"')).join('');
    } else tierRow.hidden = true;

    const f = M.min[kind];
    let mh = '<span class="pill-label">' + esc(t('minPrice')) + '</span>';
    mh += [['all', t('all')], ['ex5', t('ex5')], ['ex10', t('ex10')], ['ex50', t('ex50')], ['divine1', t('div1')]]
      .map(([id, l]) => pill(l, f.preset === id, 'data-min="' + id + '"', true)).join('');
    const customLabel = f.preset === 'custom' ? t('customSet', { n: fmtShort(f.custom) }) : t('custom');
    mh += pill(customLabel, f.preset === 'custom', 'data-min="custom"', true);
    if (M.customOpen) {
      mh += '<span class="custom-input"><input type="text" inputmode="decimal" id="customMinInput" placeholder="' + esc(t('customPh')) + '" value="' + (f.custom > 0 ? f.custom : '') + '"><span>' + esc(t('ex')) + '</span><button type="button" id="customMinApply">' + esc(t('apply')) + '</button></span>';
    }
    minRow.innerHTML = mh;

    const cats = kind === 'white'
      ? [['all', t('all')], ['weapon', t('weapons')], ['armour', t('armour')], ['accessory', t('accessories')]]
      : [['all', t('all')], ['armour', t('armour')], ['accessory', t('accessories')], ['jewel', t('jewels')], ['flask', t('flasks')], ['weapon', t('weapons')]];
    const cur = kind === 'white' ? M.wcat : M.ucat;
    catRow.innerHTML = cats.map(([id, l]) => pill(l, cur === id, 'data-cat="' + id + '"')).join('');

    const si = $('#searchInput');
    si.placeholder = kind === 'white' ? t('searchWhite') : t('searchUnique');
    if (si.value !== M.query) si.value = M.query;
    $('#searchClear').hidden = !M.query;
    $('#sortSelect').value = M.sort;
  }

  function renderMarket() {
    $$('.subtabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sub === M.sub)));
    renderStatus();
    const list = $('#rankList'), cv = $('#currencyView'), controls = $('#rankControls');
    if (M.sub === 'currency') {
      controls.hidden = true; list.hidden = true; cv.hidden = false;
      renderCurrency();
      $('#methodNote').textContent = '';
      return;
    }
    controls.hidden = false; list.hidden = false; cv.hidden = true;
    renderControls();
    if (!data) {
      $('#itemCount').textContent = '—';
      list.innerHTML = dataState === 'error'
        ? '<div class="empty">' + esc(t('loadError')) + '</div>'
        : '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      return;
    }
    const rows = filteredRows();
    $('#itemCount').textContent = t('countN', { n: fmtNum(rows.length, 0) });
    $('#methodNote').textContent = ko()
      ? '공식 거래소 즉시 구매 매물 기준 · 최저가는 이상치를 뺀 3번째 매물, 시세는 3~7번째 매물 중앙값이에요.'
      : 'Based on instant-buyout listings on the official trade site. Lowest = 3rd cheapest (outliers dropped), price = median of the 3rd-7th.';
    if (!rows.length) {
      const f = M.min[M.sub];
      const active = minActive(f) && minThreshold(f) > 0;
      const msg = active ? (M.sub === 'unique' ? t('emptyUnique') : t('emptyWhite')) : t('emptyGeneric');
      list.innerHTML = '<div class="empty">' + esc(msg) + '<br>' +
        (active ? '<button type="button" class="btn ghost small" data-reset="min">' + esc(t('resetMin')) + '</button>' : '<button type="button" class="btn ghost small" data-reset="all">' + esc(t('resetAll')) + '</button>') +
        '</div>';
      return;
    }
    // fix header columns: listings column is 4th visible? header grid has 6 columns same as rows
    list.innerHTML = '<div class="rank-head"><span></span><span>' + t('hItem') + '</span><span class="r">' + t('hPrice') + '</span><span class="r h-listings">' + t('hListings') + '</span><span class="r">' + t('hTrade') + '</span></div>' +
      rows.map(rowHtml).join('');
  }

  // renderCurrency(): see CURRENCY section below

  function renderHeroMock() {
    const mp = $('#mockPrice'), card = $('#mockCard');
    if (!data) { mp.textContent = '—'; card.innerHTML = ''; return; }
    const top = data.whiteBases.slice().sort((a, b) => b.medianExalted - a.medianExalted);
    const fmtP = (it) => {
      const d = data.divineToExalted;
      const v = it.medianExalted; return d > 0 && v >= d ? fmtShort(v / d) + ' ' + t('div') : fmtShort(v) + ' ' + t('ex');
    };
    const first = top[0];
    if (first) {
      const nm = $('.scan-item-name'), sub = $('.scan-item-sub');
      nm.textContent = ko() ? first.nameKo : first.nameEn;
      const tier = whiteTier(first);
      sub.textContent = (ko() ? first.nameEn : first.nameKo) + ' · ' + (tier === 'exc' ? t('tierQ') : tier === 'any' ? t('tierAny') : 'ilvl ' + (first.minIlvl || 82) + '+');
      mp.textContent = fmtP(first);
    }
    card.innerHTML = '<div class="fc-title">' + esc(t('tabMarket')) + ' · ' + esc(ko() ? data.leagueKo : data.league) + '</div>' +
      top.slice(1, 4).map((it) => '<div class="fc-row"><span>' + esc(ko() ? it.nameKo : it.nameEn) + '</span><b>' + esc(fmtP(it)) + '</b></div>').join('');
  }

  // controls events
  $$('.subtabs button').forEach((b) => b.addEventListener('click', () => {
    M.sub = b.dataset.sub; M.customOpen = false;
    ls.set('poe2web_market_sub', M.sub);
    renderMarket();
    trackEvent('market_subtab', { subtab: M.sub });
  }));
  $('#rankControls').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const kind = M.sub;
    if (b.dataset.tier) { M.tier = b.dataset.tier; renderMarket(); trackEvent('market_filter', { filter: 'tier', value: M.tier }); }
    else if (b.dataset.min) {
      const id = b.dataset.min;
      if (id === 'custom') {
        M.customOpen = !M.customOpen; renderMarket();
        const inp = $('#customMinInput'); if (inp) inp.focus();
        return;
      }
      const f = M.min[kind];
      M.min[kind] = (f.preset === id && id !== 'all') ? { preset: 'all', custom: f.custom } : { preset: id, custom: f.custom };
      M.customOpen = false;
      saveMin(kind, M.min[kind]);
      renderMarket();
      trackEvent('market_filter', { filter: 'min_price', kind, value: M.min[kind].preset });
    } else if (b.id === 'customMinApply') applyCustom();
    else if (b.dataset.cat) {
      if (kind === 'white') M.wcat = b.dataset.cat; else M.ucat = b.dataset.cat;
      renderMarket();
      trackEvent('market_filter', { filter: 'category', kind, value: b.dataset.cat });
    }
  });
  function parseCustom(s) {
    let v = String(s || '').trim().replace(/,/g, '').replace(/\s+/g, '');
    v = v.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    const n = parseFloat(v);
    if (!isFinite(n) || n <= 0) return null;
    return Math.min(n, 1000000);
  }
  function applyCustom() {
    const inp = $('#customMinInput');
    if (!inp) return;
    const v = parseCustom(inp.value);
    const kind = M.sub;
    if (v == null) { M.min[kind] = { preset: 'all', custom: 0 }; }
    else M.min[kind] = { preset: 'custom', custom: v };
    saveMin(kind, M.min[kind]);
    M.customOpen = false;
    renderMarket();
    trackEvent('market_filter', { filter: 'min_price', kind, value: 'custom' });
  }
  $('#rankControls').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'customMinInput') { e.preventDefault(); applyCustom(); }
    if (e.key === 'Escape' && e.target.id === 'customMinInput') { M.customOpen = false; renderMarket(); }
  });
  $('#rankList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-reset]');
    if (!b) return;
    const kind = M.sub;
    M.min[kind] = { preset: 'all', custom: M.min[kind].custom };
    saveMin(kind, M.min[kind]);
    if (b.dataset.reset === 'all') {
      M.query = ''; M.tier = 'all'; M.wcat = 'all'; M.ucat = 'all';
    }
    renderMarket();
  });
  let searchTimer = null;
  $('#searchInput').addEventListener('input', (e) => {
    M.query = e.target.value;
    $('#searchClear').hidden = !M.query;
    renderMarket();
    clearTimeout(searchTimer);
    if (M.query) searchTimer = setTimeout(() => trackEvent('market_search', { kind: M.sub }), 1200);
  });
  $('#searchClear').addEventListener('click', () => { M.query = ''; renderMarket(); $('#searchInput').focus(); });
  $('#sortSelect').addEventListener('change', (e) => { M.sort = e.target.value; renderMarket(); trackEvent('market_sort', { sort: M.sort }); });
  $('#refreshBtn').addEventListener('click', async () => {
    const btn = $('#refreshBtn');
    btn.classList.add('loading');
    await Promise.all([loadData(true), (CX.data || M.sub === 'currency') ? loadCurrency(true) : Promise.resolve()]);
    btn.classList.remove('loading');
    trackEvent('market_refresh', {});
  });


  // ======================= CURRENCY (화폐) — same source/logic as the app's 시세 → 화폐 =======================
  // Live Currency Exchange prices computed by the Cloudflare Worker from GGG's hourly CX API
  // (https://web.poecdn.com/api/currency-exchange/poe2/{hour}), edge-cached 10 min.
  const CX_URL = MY_SHOP_PROXY_URL.replace(/\/+$/, '') + '/currency';
  const CX_CATALOG_URL = './db/cx_catalog.json.gz';
  // In-game Currency Exchange categories (same table as the Pocket PoE2 app).
  const CX_CATEGORIES = ['all', 'currency', 'essences', 'delirium', 'breach', 'abyss', 'temple', 'fragments', 'runes', 'ritual', 'soulCores', 'idols', 'uncutGems', 'expedition', 'gems', 'conquerors'];
  const CX_CAT_LABELS = {
    ko: { all: '모두', currency: '화폐', essences: '에센스', delirium: '환영', breach: '균열', abyss: '심연', temple: '앗지리의 사원', fragments: '조각', runes: '룬', ritual: '의식', soulCores: '영혼 핵', idols: '우상', uncutGems: '미가공 젬', expedition: '탐험', gems: '젬', conquerors: '정복자' },
    en: { all: 'All', currency: 'Currency', essences: 'Essences', delirium: 'Delirium', breach: 'Breach', abyss: 'Abyss', temple: "Atziri's Temple", fragments: 'Fragments', runes: 'Runes', ritual: 'Ritual', soulCores: 'Soul Cores', idols: 'Idols', uncutGems: 'Uncut Gems', expedition: 'Expedition', gems: 'Gems', conquerors: 'Conquerors' },
  };
  const CX_CATEGORY_BY_ID = {
    // currency (38)
    'Metadata/Items/Currency/CurrencyAddEquipmentSocket': 'currency',
    'Metadata/Items/Currency/CurrencyAddEquipmentSocketShard': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToMagic': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToMagic2': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToMagic3': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToRare': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToRare2': 'currency',
    'Metadata/Items/Currency/CurrencyAddModToRare3': 'currency',
    'Metadata/Items/Currency/CurrencyAddSkillGemSocket3': 'currency',
    'Metadata/Items/Currency/CurrencyAddSkillGemSocket4': 'currency',
    'Metadata/Items/Currency/CurrencyAddSkillGemSocket5': 'currency',
    'Metadata/Items/Currency/CurrencyArmourQuality': 'currency',
    'Metadata/Items/Currency/CurrencyCorrupt': 'currency',
    'Metadata/Items/Currency/CurrencyDuplicate': 'currency',
    'Metadata/Items/Currency/CurrencyFlaskQuality': 'currency',
    'Metadata/Items/Currency/CurrencyFractureRare': 'currency',
    'Metadata/Items/Currency/CurrencyGemQuality': 'currency',
    'Metadata/Items/Currency/CurrencyHinekorasLock': 'currency',
    'Metadata/Items/Currency/CurrencyIdentification': 'currency',
    'Metadata/Items/Currency/CurrencyMagicQuality': 'currency',
    'Metadata/Items/Currency/CurrencyModValues': 'currency',
    'Metadata/Items/Currency/CurrencyRemoveMod': 'currency',
    'Metadata/Items/Currency/CurrencyRerollRare': 'currency',
    'Metadata/Items/Currency/CurrencyRerollRare2': 'currency',
    'Metadata/Items/Currency/CurrencyRerollRare3': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeMagicToRare': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeMagicToRare2': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeMagicToRare3': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeMagicToRareShard': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeRandomly': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeRandomlyShard': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeToMagic': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeToMagic2': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeToMagic3': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeToMagicShard': 'currency',
    'Metadata/Items/Currency/CurrencyUpgradeToRare': 'currency',
    'Metadata/Items/Currency/CurrencyWeaponQuality': 'currency',
    'Metadata/Items/Currency/StrongboxKey': 'currency',
    // essences (82)
    'Metadata/Items/Currency/CurrencyCorruptedEssenceAbyss': 'essences',
    'Metadata/Items/Currency/CurrencyCorruptedEssenceBreach': 'essences',
    'Metadata/Items/Currency/CurrencyCorruptedEssenceDelirium': 'essences',
    'Metadata/Items/Currency/CurrencyCorruptedEssenceHorror': 'essences',
    'Metadata/Items/Currency/CurrencyCorruptedEssenceHysteria': 'essences',
    'Metadata/Items/Currency/CurrencyCorruptedEssenceInsanity': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceAlly': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceAttack': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceAttribute': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceCaster': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceChaos': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceCold': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceColdResist': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceCritical': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceDefences': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceFire': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceFireResist': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceLife': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceLightning': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceLightningResist': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceMana': 'essences',
    'Metadata/Items/Currency/CurrencyEssencePhysical': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceRarity': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceSpeed': 'essences',
    'Metadata/Items/Currency/CurrencyEssenceSpeedCaster': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceAlly': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceAttack': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceAttribute': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceCaster': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceChaos': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceCold': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceColdResist': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceCritical': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceDefences': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceFire': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceFireResist': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceLife': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceLightning': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceLightningResist': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceMana': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssencePhysical': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceRarity': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceSpeed': 'essences',
    'Metadata/Items/Currency/CurrencyGreaterEssenceSpeedCaster': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceAlly': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceAttack': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceAttribute': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceCaster': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceChaos': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceCold': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceColdResist': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceCritical': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceDefences': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceFire': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceFireResist': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceLife': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceLightning': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceLightningResist': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceMana': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssencePhysical': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceRarity': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceSpeed': 'essences',
    'Metadata/Items/Currency/CurrencyLesserEssenceSpeedCaster': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceAlly': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceAttack': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceAttribute': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceCaster': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceChaos': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceCold': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceColdResist': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceCritical': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceDefences': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceFire': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceFireResist': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceLife': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceLightning': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceLightningResist': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceMana': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssencePhysical': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceRarity': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceSpeed': 'essences',
    'Metadata/Items/Currency/CurrencyPerfectEssenceSpeedCaster': 'essences',
    // delirium (30)
    'Metadata/Items/Currency/CurrencyAfflictionShard': 'delirium',
    'Metadata/Items/Currency/Delirium/DeliriumPinnacleKey': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion1': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion10': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion2': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion3': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion4': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion5': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion6': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion7': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion8': 'delirium',
    'Metadata/Items/Currency/DistilledEmotion9': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost1': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost10': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost2': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost3': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost4': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost5': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost6': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost7': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost8': 'delirium',
    'Metadata/Items/Currency/DistilledEmotionTimeLost9': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotion1': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotion2': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotion3': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotionTimeLost1': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotionTimeLost2': 'delirium',
    'Metadata/Items/Currency/EndgameDistilledEmotionTimeLost3': 'delirium',
    'Metadata/Items/MapFragments/CurrencyAfflictionFragment': 'delirium',
    'Metadata/Items/SoulCores/AugmentAnoint': 'delirium',
    // breach (29)
    'Metadata/Items/Currency/Breach/BreachPinnacleKey': 'breach',
    'Metadata/Items/Currency/CurrencyBreachShard': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityAttack': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityAttribute': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityCaster': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityChaos': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityCold': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityDefences': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityFire': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityLife': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityLightning': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityMana': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityMinion': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualityPhysical': 'breach',
    'Metadata/Items/Currency/CurrencyJewelQualitySpeed': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityAttack': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityAttribute': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityCaster': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityChaos': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityCold': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityDefences': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityFire': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityLife': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityLightning': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityMana': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityMinion': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualityPhysical': 'breach',
    'Metadata/Items/Currency/CurrencyJewelleryQualitySpeed': 'breach',
    'Metadata/Items/MapFragments/CurrencyBreachFragment': 'breach',
    // abyss (25)
    'Metadata/Items/Currency/Abyss/AbyssPinnacleKey': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketArmour': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketArmourHigh': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketArmourLow': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketBreach': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketJewel': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketJewellery': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketJewelleryHigh': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketJewelleryLow': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketWaystone': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketWeapon': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketWeaponHigh': 'abyss',
    'Metadata/Items/Currency/AbyssalBenchTicketWeaponLow': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssAddPrefixes': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssAddSuffixes': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod1': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod2': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod3': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssRerollOptions': 'abyss',
    'Metadata/Items/Currency/OmenOnAbyssVeilAllAndCorrupt': 'abyss',
    'Metadata/Items/Currency/OmenOnAnnulRemoveAbyssMod': 'abyss',
    'Metadata/Items/SoulCores/AmanamusGaze': 'abyss', 'Metadata/Items/SoulCores/KurgalsGaze': 'abyss',
    'Metadata/Items/SoulCores/TecrodsGaze': 'abyss', 'Metadata/Items/SoulCores/UlamansGaze': 'abyss',
    // temple (19)
    'Metadata/Items/Currency/CurrencyIncursionCasterWeaponQuality': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionCorruptTablet': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionDoubleCorrupt': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionDoubleCorruptGem': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionExtractAllSocketablesCurrency': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionJewelleryQuality': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMartialWeaponQuality': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionModifySoulCore': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantArmour': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantJewel': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantJewellery': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantWeapon': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionMutateUnique': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionVaalIncubator': 'temple',
    'Metadata/Items/Currency/CurrencyIncursionWeaponOrArmourQualityHigh': 'temple',
    'Metadata/Items/SoulCores/ThesisOfBlood': 'temple',
    'Metadata/Items/SoulCores/ThesisOfExperiments': 'temple',
    'Metadata/Items/SoulCores/ThesisOfSacrifice': 'temple',
    'Metadata/Items/SoulCores/ThesisOfSouls': 'temple',
    // fragments (23)
    'Metadata/Items/MapFragments/VaultKeyAzmeriSpirits': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyBreach': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyDelirium': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyExpedition': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyPinnacle': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyRitual': 'fragments',
    'Metadata/Items/MapFragments/VaultKeySanctumRelic2': 'fragments',
    'Metadata/Items/MapFragments/VaultKeySanctumRelic3': 'fragments',
    'Metadata/Items/MapFragments/VaultKeySanctumRelic4': 'fragments',
    'Metadata/Items/MapFragments/VaultKeySanctumRelic5': 'fragments',
    'Metadata/Items/MapFragments/VaultKeySanctumRelic6': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyUltimatum': 'fragments',
    'Metadata/Items/MapFragments/VaultKeyWorldDrop': 'fragments',
    'Metadata/Items/Pinnacle/BurningMonolithKey1': 'fragments',
    'Metadata/Items/Pinnacle/BurningMonolithKey2': 'fragments',
    'Metadata/Items/Pinnacle/BurningMonolithKey3': 'fragments',
    'Metadata/Items/Pinnacle/MothersoulCombined': 'fragments',
    'Metadata/Items/Pinnacle/MothersoulEgg': 'fragments',
    'Metadata/Items/Pinnacle/MothersoulEmbryo': 'fragments',
    'Metadata/Items/Pinnacle/RitualPinnacleEffigyPiece': 'fragments',
    'Metadata/Items/Ultimatum/TrialmasterKey1': 'fragments',
    'Metadata/Items/Ultimatum/TrialmasterKey2': 'fragments',
    'Metadata/Items/Ultimatum/TrialmasterKey3': 'fragments',
    // runes (149)
    'Metadata/Items/SoulCores/EmergentInstinct': 'runes',
    'Metadata/Items/SoulCores/EmergentPossibility': 'runes',
    'Metadata/Items/SoulCores/EmergentProtection': 'runes',
    'Metadata/Items/SoulCores/EmergentVigour': 'runes', 'Metadata/Items/SoulCores/RuneAccuracy': 'runes',
    'Metadata/Items/SoulCores/RuneAccuracyGreater': 'runes',
    'Metadata/Items/SoulCores/RuneAccuracyLesser': 'runes',
    'Metadata/Items/SoulCores/RuneAccuracyPerfect': 'runes', 'Metadata/Items/SoulCores/RuneCold': 'runes',
    'Metadata/Items/SoulCores/RuneColdGreater': 'runes', 'Metadata/Items/SoulCores/RuneColdLesser': 'runes',
    'Metadata/Items/SoulCores/RuneColdPerfect': 'runes', 'Metadata/Items/SoulCores/RuneConvertChaos': 'runes',
    'Metadata/Items/SoulCores/RuneConvertCold': 'runes', 'Metadata/Items/SoulCores/RuneConvertFire': 'runes',
    'Metadata/Items/SoulCores/RuneConvertLightning': 'runes',
    'Metadata/Items/SoulCores/RuneDexterity': 'runes',
    'Metadata/Items/SoulCores/RuneDexterityGreater': 'runes',
    'Metadata/Items/SoulCores/RuneDexterityLesser': 'runes',
    'Metadata/Items/SoulCores/RuneDexterityPerfect': 'runes', 'Metadata/Items/SoulCores/RuneEnhance': 'runes',
    'Metadata/Items/SoulCores/RuneEnhanceGreater': 'runes',
    'Metadata/Items/SoulCores/RuneEnhanceLesser': 'runes',
    'Metadata/Items/SoulCores/RuneEnhancePerfect': 'runes', 'Metadata/Items/SoulCores/RuneFire': 'runes',
    'Metadata/Items/SoulCores/RuneFireGreater': 'runes', 'Metadata/Items/SoulCores/RuneFireLesser': 'runes',
    'Metadata/Items/SoulCores/RuneFirePerfect': 'runes', 'Metadata/Items/SoulCores/RuneIntelligence': 'runes',
    'Metadata/Items/SoulCores/RuneIntelligenceGreater': 'runes',
    'Metadata/Items/SoulCores/RuneIntelligenceLesser': 'runes',
    'Metadata/Items/SoulCores/RuneIntelligencePerfect': 'runes', 'Metadata/Items/SoulCores/RuneLife': 'runes',
    'Metadata/Items/SoulCores/RuneLifeGreater': 'runes', 'Metadata/Items/SoulCores/RuneLifeLesser': 'runes',
    'Metadata/Items/SoulCores/RuneLifePerfect': 'runes', 'Metadata/Items/SoulCores/RuneLifeRecovery': 'runes',
    'Metadata/Items/SoulCores/RuneLifeRecoveryGreater': 'runes',
    'Metadata/Items/SoulCores/RuneLifeRecoveryLesser': 'runes',
    'Metadata/Items/SoulCores/RuneLifeRecoveryPerfect': 'runes',
    'Metadata/Items/SoulCores/RuneLightning': 'runes',
    'Metadata/Items/SoulCores/RuneLightningGreater': 'runes',
    'Metadata/Items/SoulCores/RuneLightningLesser': 'runes',
    'Metadata/Items/SoulCores/RuneLightningPerfect': 'runes', 'Metadata/Items/SoulCores/RuneMana': 'runes',
    'Metadata/Items/SoulCores/RuneManaGreater': 'runes', 'Metadata/Items/SoulCores/RuneManaLesser': 'runes',
    'Metadata/Items/SoulCores/RuneManaPerfect': 'runes', 'Metadata/Items/SoulCores/RuneManaRecovery': 'runes',
    'Metadata/Items/SoulCores/RuneManaRecoveryGreater': 'runes',
    'Metadata/Items/SoulCores/RuneManaRecoveryLesser': 'runes',
    'Metadata/Items/SoulCores/RuneManaRecoveryPerfect': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients1': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients10': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients11': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients12': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients13': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients14': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients15': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients16': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients17': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients18': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients19': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients2': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients20': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients21': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients22': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients23': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients24': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients25': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients26': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients27': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients28': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients29': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients3': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients4': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients5': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients6': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients7': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients8': 'runes',
    'Metadata/Items/SoulCores/RuneOfTheAncients9': 'runes', 'Metadata/Items/SoulCores/RuneSpecial1': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial10': 'runes', 'Metadata/Items/SoulCores/RuneSpecial11': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial12': 'runes', 'Metadata/Items/SoulCores/RuneSpecial13': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial14': 'runes', 'Metadata/Items/SoulCores/RuneSpecial15': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial16': 'runes', 'Metadata/Items/SoulCores/RuneSpecial17': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial18': 'runes', 'Metadata/Items/SoulCores/RuneSpecial19': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial2': 'runes', 'Metadata/Items/SoulCores/RuneSpecial20': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial21': 'runes', 'Metadata/Items/SoulCores/RuneSpecial22': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial23': 'runes', 'Metadata/Items/SoulCores/RuneSpecial24': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial25': 'runes', 'Metadata/Items/SoulCores/RuneSpecial3': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial4': 'runes', 'Metadata/Items/SoulCores/RuneSpecial5': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial6': 'runes', 'Metadata/Items/SoulCores/RuneSpecial7': 'runes',
    'Metadata/Items/SoulCores/RuneSpecial8': 'runes', 'Metadata/Items/SoulCores/RuneSpecial9': 'runes',
    'Metadata/Items/SoulCores/RuneStrength': 'runes', 'Metadata/Items/SoulCores/RuneStrengthGreater': 'runes',
    'Metadata/Items/SoulCores/RuneStrengthLesser': 'runes',
    'Metadata/Items/SoulCores/RuneStrengthPerfect': 'runes', 'Metadata/Items/SoulCores/RuneStun': 'runes',
    'Metadata/Items/SoulCores/RuneStunGreater': 'runes', 'Metadata/Items/SoulCores/RuneStunLesser': 'runes',
    'Metadata/Items/SoulCores/RuneStunPerfect': 'runes', 'Metadata/Items/SoulCores/RuneUpgrade': 'runes',
    'Metadata/Items/SoulCores/RuneWard1Greater': 'runes', 'Metadata/Items/SoulCores/RuneWard1Lesser': 'runes',
    'Metadata/Items/SoulCores/RuneWard1Normal': 'runes', 'Metadata/Items/SoulCores/RuneWard1Perfect': 'runes',
    'Metadata/Items/SoulCores/RuneWard2Greater': 'runes', 'Metadata/Items/SoulCores/RuneWard2Normal': 'runes',
    'Metadata/Items/SoulCores/RuneWard2Perfect': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial1': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial10': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial13': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial14': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial15': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial16': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial18': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial19': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial2': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial20': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial21': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial23': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial24': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial3': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial4': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial8': 'runes',
    'Metadata/Items/SoulCores/RuneWardSpecial9': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingAdditionalCraftedMod': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingAdditionalSuffix': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingBerserkerInfluence': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingDecayInfluence': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingDestructionInfluence': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingMarksmanInfluence': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingOlrothsLegacy': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingSoulInfluence': 'runes',
    'Metadata/Items/SoulCores/RuneWarpingTimeInfluence': 'runes',
    // ritual (31)
    'Metadata/Items/Currency/OmenGambleNoGoldCost': 'ritual',
    'Metadata/Items/Currency/OmenOnAnnulRemovePrefixes': 'ritual',
    'Metadata/Items/Currency/OmenOnAnnulRemoveSuffixes': 'ritual',
    'Metadata/Items/Currency/OmenOnChanceAncientOrb': 'ritual',
    'Metadata/Items/Currency/OmenOnChanceNotDestroy': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosLowestLevelMod': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosMapItemRarity': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosMapMonsterEffectiveness': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosMapMonsterRarity': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosMapPackSize': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosPrefix': 'ritual',
    'Metadata/Items/Currency/OmenOnChaosSuffix': 'ritual',
    'Metadata/Items/Currency/OmenOnDeathPreventExpLoss': 'ritual',
    'Metadata/Items/Currency/OmenOnDivineRerollImplicits': 'ritual',
    'Metadata/Items/Currency/OmenOnDivineSanctify': 'ritual',
    'Metadata/Items/Currency/OmenOnExaltAddPrefixes': 'ritual',
    'Metadata/Items/Currency/OmenOnExaltAddSuffixes': 'ritual',
    'Metadata/Items/Currency/OmenOnExaltAddTwoMods': 'ritual',
    'Metadata/Items/Currency/OmenOnExaltConsumeQuality': 'ritual',
    'Metadata/Items/Currency/OmenOnLowLifeFullyHeal': 'ritual',
    'Metadata/Items/Currency/OmenOnLowLifeRecoverCharges': 'ritual',
    'Metadata/Items/Currency/OmenOnPerfectEssencePrefix': 'ritual',
    'Metadata/Items/Currency/OmenOnPerfectEssenceSuffix': 'ritual',
    'Metadata/Items/Currency/OmenRogueExileSummonsPartyMember': 'ritual',
    'Metadata/Items/Currency/OmenSellVendorRandomise': 'ritual',
    'Metadata/Items/Currency/OmenShrineAdditionalEffect': 'ritual',
    'Metadata/Items/Currency/OmenStrongboxOpenableAgain': 'ritual',
    'Metadata/Items/Currency/OmenTormentedMonsterReleased': 'ritual',
    'Metadata/Items/Currency/Ritual/RitualPinnacleKey': 'ritual',
    'Metadata/Items/MapFragments/CurrencyRitualBossFragment': 'ritual',
    'Metadata/Items/MapFragments/CurrencyWildwoodFragment': 'ritual',
    // soulCores (47)
    'Metadata/Items/SoulCores/SoulCoreBleed': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreChaos': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreCrit': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreDexterity': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreElemental': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreEnlighten': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreFreeze': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreIgnite': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreIntelligence': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreLight': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreMaxLife': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreMaxMana': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreShock': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial1': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial10': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial11': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial12': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial13': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial14': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial15': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial16': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial17': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial18': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial19': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial2': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial20': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial21': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial22': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial23': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial24': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial25': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial26': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial27': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial28': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial29': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial3': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial30': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial31': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial32': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial4': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial5': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial6': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial7': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial8': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpecial9': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreSpeed': 'soulCores',
    'Metadata/Items/SoulCores/SoulCoreStrength': 'soulCores',
    // idols (35)
    'Metadata/Items/SoulCores/CarvedCunning': 'idols', 'Metadata/Items/SoulCores/CarvedMajesty': 'idols',
    'Metadata/Items/SoulCores/CarvedMischief': 'idols', 'Metadata/Items/SoulCores/CarvedTenacity': 'idols',
    'Metadata/Items/SoulCores/IdolCorrupted1': 'idols', 'Metadata/Items/SoulCores/IdolCorrupted2': 'idols',
    'Metadata/Items/SoulCores/IdolCorrupted3': 'idols', 'Metadata/Items/SoulCores/IdolHawk': 'idols',
    'Metadata/Items/SoulCores/IdolPanther': 'idols', 'Metadata/Items/SoulCores/IdolSpecial1': 'idols',
    'Metadata/Items/SoulCores/IdolSpecial2': 'idols', 'Metadata/Items/SoulCores/IdolSpecial3': 'idols',
    'Metadata/Items/SoulCores/IdolSpecial4': 'idols', 'Metadata/Items/SoulCores/IdolSpecial5': 'idols',
    'Metadata/Items/SoulCores/IdolSpecial6': 'idols', 'Metadata/Items/SoulCores/IdolSpecial7': 'idols',
    'Metadata/Items/SoulCores/IdolStoat': 'idols', 'Metadata/Items/SoulCores/TalismanBear': 'idols',
    'Metadata/Items/SoulCores/TalismanBoar': 'idols', 'Metadata/Items/SoulCores/TalismanCat': 'idols',
    'Metadata/Items/SoulCores/TalismanFox': 'idols', 'Metadata/Items/SoulCores/TalismanMonkey': 'idols',
    'Metadata/Items/SoulCores/TalismanOwl': 'idols', 'Metadata/Items/SoulCores/TalismanOx': 'idols',
    'Metadata/Items/SoulCores/TalismanRabbit': 'idols', 'Metadata/Items/SoulCores/TalismanSnake': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial1': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial2': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial3': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial4': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial5': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial6': 'idols',
    'Metadata/Items/SoulCores/TalismanSpecial7': 'idols', 'Metadata/Items/SoulCores/TalismanStag': 'idols',
    'Metadata/Items/SoulCores/TalismanWolf': 'idols',
    // uncutGems (42)
    'Metadata/Items/Gems/ReservationGemUncut10': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut11': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut12': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut13': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut14': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut15': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut16': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut17': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut18': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut19': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut20': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut4': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut5': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut6': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut7': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut8': 'uncutGems',
    'Metadata/Items/Gems/ReservationGemUncut9': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut1': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut10': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut11': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut12': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut13': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut14': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut15': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut16': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut17': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut18': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut19': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut2': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut20': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut3': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut4': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut5': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut6': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut7': 'uncutGems',
    'Metadata/Items/Gems/SkillGemUncut8': 'uncutGems', 'Metadata/Items/Gems/SkillGemUncut9': 'uncutGems',
    'Metadata/Items/Gems/SupportGemUncut1': 'uncutGems', 'Metadata/Items/Gems/SupportGemUncut2': 'uncutGems',
    'Metadata/Items/Gems/SupportGemUncut3': 'uncutGems', 'Metadata/Items/Gems/SupportGemUncut4': 'uncutGems',
    'Metadata/Items/Gems/SupportGemUncut5': 'uncutGems',
    // expedition (54)
    'Metadata/Items/Currency/CurrencyArcaneFluxChaos': 'expedition',
    'Metadata/Items/Currency/CurrencyArcaneFluxCold': 'expedition',
    'Metadata/Items/Currency/CurrencyArcaneFluxFire': 'expedition',
    'Metadata/Items/Currency/CurrencyArcaneFluxLightning': 'expedition',
    'Metadata/Items/Currency/CurrencyRerollRemnant': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel10': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel11': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel12': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel13': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel14': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel15': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel16': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel17': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel18': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel19': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel20': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel5': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel6': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel7': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel8': 'expedition',
    'Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel9': 'expedition',
    'Metadata/Items/Currency/CurrencyUpgradeInherentTo20': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy1': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy10': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy11': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy12': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy13': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy2': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy3': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy4': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy5': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy6': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy7': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy8': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumAlloy9': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetal1': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetal2': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetalUnique1': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetalUnique2': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetalUnique3': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumMetalUnique4': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumOreUniqueEventidePetals': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumOreUniqueEyesOfTheRunefather': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumOreUniqueSerlesGrit': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumOreUniqueStolvarheim': 'expedition',
    'Metadata/Items/Currency/CurrencyVerisiumOreUniqueTheUnleashed': 'expedition',
    'Metadata/Items/Currency/Expedition/ExpeditionPinnacleKey': 'expedition',
    'Metadata/Items/Currency/Expedition/ExpeditionPinnacleKeyShard': 'expedition',
    'Metadata/Items/Expedition/Expedition2Logbook': 'expedition',
    'Metadata/Items/Expedition/Expedition2LogbookMedved': 'expedition',
    'Metadata/Items/Expedition/Expedition2LogbookOlroth': 'expedition',
    'Metadata/Items/Expedition/Expedition2LogbookSpecial': 'expedition',
    'Metadata/Items/Expedition/Expedition2LogbookUhtred': 'expedition',
    'Metadata/Items/Expedition/Expedition2LogbookVorana': 'expedition',
    // gems (89)
    'Metadata/Items/Gem/SupportGemAmanamusTithe': 'gems',
    'Metadata/Items/Gem/SupportGemAmmoConservationFour': 'gems',
    'Metadata/Items/Gem/SupportGemArakaalisLust': 'gems',
    'Metadata/Items/Gem/SupportGemArbitersIgnition': 'gems',
    'Metadata/Items/Gem/SupportGemArbitersReach': 'gems',
    'Metadata/Items/Gem/SupportGemAtzirisAllure': 'gems',
    'Metadata/Items/Gem/SupportGemAtzirisCommunion': 'gems',
    'Metadata/Items/Gem/SupportGemAtzirisImpatience': 'gems',
    'Metadata/Items/Gem/SupportGemBreachlordsAmalgam': 'gems',
    'Metadata/Items/Gem/SupportGemBreachlordsRift': 'gems',
    'Metadata/Items/Gem/SupportGemCombatReload': 'gems',
    'Metadata/Items/Gem/SupportGemDaressosPassion': 'gems',
    'Metadata/Items/Gem/SupportGemDarktonguesReproach': 'gems',
    'Metadata/Items/Gem/SupportGemDiallasDesire': 'gems',
    'Metadata/Items/Gem/SupportGemDoedresUndoing': 'gems', 'Metadata/Items/Gem/SupportGemEshsProwess': 'gems',
    'Metadata/Items/Gem/SupportGemEshsRadiance': 'gems', 'Metadata/Items/Gem/SupportGemFlamepierce': 'gems',
    'Metadata/Items/Gem/SupportGemFlukeTwo': 'gems', 'Metadata/Items/Gem/SupportGemFreezefork': 'gems',
    'Metadata/Items/Gem/SupportGemGarukhansResolve': 'gems', 'Metadata/Items/Gem/SupportGemGreatwood': 'gems',
    'Metadata/Items/Gem/SupportGemGuatelitzi': 'gems',
    'Metadata/Items/Gem/SupportGemHardyTotemsThree': 'gems',
    'Metadata/Items/Gem/SupportGemHayoxisFulmination': 'gems',
    'Metadata/Items/Gem/SupportGemHelbrymsHide': 'gems',
    'Metadata/Items/Gem/SupportGemHerDeclaration': 'gems',
    'Metadata/Items/Gem/SupportGemKalisasCrescendo': 'gems',
    'Metadata/Items/Gem/SupportGemKaomsMadness': 'gems',
    'Metadata/Items/Gem/SupportGemKhatalsRejuvenation': 'gems',
    'Metadata/Items/Gem/SupportGemKulemaksDominion': 'gems',
    'Metadata/Items/Gem/SupportGemKurgalsLeash': 'gems', 'Metadata/Items/Gem/SupportGemLundarasGale': 'gems',
    'Metadata/Items/Gem/SupportGemMedvedsFelling': 'gems',
    'Metadata/Items/Gem/SupportGemMeginordsPride': 'gems',
    'Metadata/Items/Gem/SupportGemMorganasTempest': 'gems',
    'Metadata/Items/Gem/SupportGemMorrigansInsight': 'gems',
    'Metadata/Items/Gem/SupportGemPietysMercy': 'gems',
    'Metadata/Items/Gem/SupportGemPrototypeSeventeen': 'gems',
    'Metadata/Items/Gem/SupportGemRakiatasFlow': 'gems',
    'Metadata/Items/Gem/SupportGemRigwaldsFerocity': 'gems',
    'Metadata/Items/Gem/SupportGemRomirasRequital': 'gems',
    'Metadata/Items/Gem/SupportGemSeraphsHeart': 'gems',
    'Metadata/Items/Gem/SupportGemStyrnsFerocity': 'gems',
    'Metadata/Items/Gem/SupportGemStyrnsMountain': 'gems', 'Metadata/Items/Gem/SupportGemTacatisIre': 'gems',
    'Metadata/Items/Gem/SupportGemTangmazusThurible': 'gems',
    'Metadata/Items/Gem/SupportGemTasaliosRhythm': 'gems',
    'Metadata/Items/Gem/SupportGemTecrodsRevenge': 'gems',
    'Metadata/Items/Gem/SupportGemTrickstersShard': 'gems',
    'Metadata/Items/Gem/SupportGemTulsAvalanche': 'gems',
    'Metadata/Items/Gem/SupportGemTulsStillness': 'gems',
    'Metadata/Items/Gem/SupportGemUhtredsAugury': 'gems',
    'Metadata/Items/Gem/SupportGemUhtredsConstellation': 'gems',
    'Metadata/Items/Gem/SupportGemUhtredsExodus': 'gems', 'Metadata/Items/Gem/SupportGemUhtredsOmen': 'gems',
    'Metadata/Items/Gem/SupportGemUhtredsRite': 'gems',
    'Metadata/Items/Gem/SupportGemUulNetolsEmbrace': 'gems',
    'Metadata/Items/Gem/SupportGemVarashtasBlessing': 'gems',
    'Metadata/Items/Gem/SupportGemVoranasSiege': 'gems',
    'Metadata/Items/Gem/SupportGemVruunsAftermath': 'gems',
    'Metadata/Items/Gem/SupportGemVruunsInevitability': 'gems',
    'Metadata/Items/Gem/SupportGemWildshardsThree': 'gems',
    'Metadata/Items/Gem/SupportGemXibaquasRending': 'gems', 'Metadata/Items/Gem/SupportGemXophsPyre': 'gems',
    'Metadata/Items/Gem/SupportGemZarokhsRefrain': 'gems',
    'Metadata/Items/Gem/SupportGemZerphisLegacy': 'gems', 'Metadata/Items/Gems/SupportGemAhnsCitadel': 'gems',
    'Metadata/Items/Gems/SupportGemAilithLineage': 'gems',
    'Metadata/Items/Gems/SupportGemAtaluiBloodletting': 'gems',
    'Metadata/Items/Gems/SupportGemBhatairsVengeance': 'gems',
    'Metadata/Items/Gems/SupportGemBrutusBrain': 'gems',
    'Metadata/Items/Gems/SupportGemCorruptingCryThree': 'gems',
    'Metadata/Items/Gems/SupportGemEinharsBeastrite': 'gems',
    'Metadata/Items/Gems/SupportGemEonyrsThunder': 'gems',
    'Metadata/Items/Gems/SupportGemGreatwolfsBane': 'gems',
    'Metadata/Items/Gems/SupportGemHyrrisDraw': 'gems',
    'Metadata/Items/Gems/SupportGemLineageViridisLead': 'gems',
    'Metadata/Items/Gems/SupportGemNgamahusFire': 'gems', 'Metadata/Items/Gems/SupportGemOisinsOath': 'gems',
    'Metadata/Items/Gems/SupportGemOlrothsHubris': 'gems',
    'Metadata/Items/Gems/SupportGemSevirasDevotion': 'gems',
    'Metadata/Items/Gems/SupportGemSevirasMalice': 'gems',
    'Metadata/Items/Gems/SupportGemSilasHunger': 'gems',
    'Metadata/Items/Gems/SupportGemSoleraisSpite': 'gems',
    'Metadata/Items/Gems/SupportGemUruksSmelting': 'gems',
    'Metadata/Items/Gems/SupportGemVilentasPropulsion': 'gems',
    'Metadata/Items/Gems/SupportGemZarokhsRevolt': 'gems',
    'Metadata/Items/Gems/SupportOlrothsConviction': 'gems',
    // conquerors (22)
    'Metadata/Items/Currency/Conquerors/EzomyteKey': 'conquerors',
    'Metadata/Items/Currency/Conquerors/KaruiKey': 'conquerors',
    'Metadata/Items/Currency/Conquerors/MarakethKey': 'conquerors',
    'Metadata/Items/Currency/ConquerorsBloodmoon': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeArmour': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeArmourHigh': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeArmourLow': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeArmourModTier': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeEzomyte': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeJewel': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeJewellery': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeJewelleryHigh': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeJewelleryLow': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeJewelleryModTier': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeKarui': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeMaraketh': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeVampireJewel': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeVampireJewellery': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeWeapon': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeWeaponHigh': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeWeaponLow': 'conquerors',
    'Metadata/Items/Currency/ConquerorsReforgeWeaponModTier': 'conquerors',
  };
  function cxCategoryFallback(id, kind) {
    const p = String(id || '').replace('Metadata/Items/', '');
    const tail = p.split('/').pop();
    const has = (s) => p.indexOf(s) >= 0;
    if (/(Skill|Support|Reservation)GemUncut/.test(p)) return 'uncutGems';
    if (/^Gems?\//.test(p) && has('SupportGem')) return 'gems';
    if (tail.indexOf('Essence') >= 0 && tail.indexOf('Omen') < 0) return 'essences';
    if (tail.indexOf('DistilledEmotion') >= 0 || has('Affliction') || has('/Delirium/') || tail === 'AugmentAnoint') return 'delirium';
    if (tail.indexOf('Incursion') >= 0 || tail.indexOf('ThesisOf') === 0) return 'temple';
    if (tail.indexOf('VaultKey') >= 0 || p.indexOf('Pinnacle/') === 0 || p.indexOf('Ultimatum/') === 0) return 'fragments';
    if (has('AbyssalBenchTicket')) return 'abyss';
    if (has('Breach') || tail.indexOf('JewelQuality') >= 0 || tail.indexOf('JewelleryQuality') >= 0) return 'breach';
    if (has('Abyss') || tail.indexOf('Gaze') >= 0) return 'abyss';
    if (has('Conquerors')) return 'conquerors';
    if (p.indexOf('SoulCores/Rune') === 0 || tail.indexOf('Emergent') === 0) return 'runes';
    if (tail.indexOf('SoulCore') === 0) return 'soulCores';
    if (tail.indexOf('Idol') >= 0 || tail.indexOf('Talisman') >= 0 || tail.indexOf('Carved') === 0) return 'idols';
    if (tail.indexOf('Verisium') >= 0 || tail.indexOf('Flux') >= 0 || has('Expedition') || tail.indexOf('Kalguuran') >= 0 || tail === 'CurrencyUpgradeInherentTo20' || tail === 'CurrencyRerollRemnant') return 'expedition';
    if (tail.indexOf('Omen') >= 0 || has('Ritual')) return 'ritual';
    if (p.indexOf('MapFragments/') === 0) return 'fragments';
    if (kind === 'gem') return 'gems';
    return 'currency';
  }
  function cxCategoryOf(id, kind) { return CX_CATEGORY_BY_ID[id] || cxCategoryFallback(id, kind); }
  function cxCatLabel(id) { return (CX_CAT_LABELS[lang === 'ko' ? 'ko' : 'en'] || CX_CAT_LABELS.en)[id] || id; }
  const CX_DIV_ID = 'Metadata/Items/Currency/CurrencyModValues';
  const CX = {
    state: 'idle', data: null, cat: null, error: '',
    chip: 0,                                   // 0 popular | 1 volatile | 2 rising | 3 falling (top-5 ranking, like the app)
    kind: CX_CATEGORIES.includes(ls.get('poe2web_cx_kind', 'all')) ? ls.get('poe2web_cx_kind', 'all') : 'all',
    query: '',
    sort: ['vol', 'priceDesc', 'priceAsc', 'rise', 'fall'].includes(ls.get('poe2web_cx_sort', 'vol')) ? ls.get('poe2web_cx_sort', 'vol') : 'vol',
    loading: null,
  };
  const CX_MIN_VALUE = 50000, CX_MIN_HOURS = 20;

  async function loadCxCatalog() {
    if (CX.cat) return CX.cat;
    const r = await fetch(CX_CATALOG_URL, { cache: 'default' });
    if (!r.ok) throw new Error('catalog HTTP ' + r.status);
    const buf = await r.arrayBuffer();
    const b = new Uint8Array(buf);
    let text;
    if (b.length > 2 && b[0] === 0x1f && b[1] === 0x8b) {
      text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    } else text = new TextDecoder().decode(buf);
    CX.cat = JSON.parse(text);
    return CX.cat;
  }
  function loadCurrency(force) {
    if (CX.loading && !force) return CX.loading;
    if (CX.state === 'ready' && !force) return Promise.resolve();
    CX.state = CX.data ? 'ready' : 'loading';
    if (M.sub === 'currency') renderMarket();
    CX.loading = (async () => {
      try {
        const league = data && data.league ? data.league : '';
        const [j] = await Promise.all([
          fetch(CX_URL + (league ? '?league=' + encodeURIComponent(league) : ''), { cache: force ? 'reload' : 'default' }).then((r) => { if (!r.ok) throw new Error('currency HTTP ' + r.status); return r.json(); }),
          loadCxCatalog().catch(() => null),
        ]);
        if (!j || !Array.isArray(j.items)) throw new Error('bad currency data');
        const cat = CX.cat || {};
        j.items = j.items.map((it) => {
          const m = cat[it.id] || {};
          const fb = String(it.id).split('/').pop();
          return Object.assign({}, it, { en: m.en || fb, ko: m.ko || m.en || fb, icon: m.icon || '', kind: m.kind === 'gem' ? 'gem' : m.kind === 'omen' ? 'omen' : 'currency', cxCat: cxCategoryOf(it.id, m.kind) });
        });
        CX.data = j; CX.state = 'ready'; CX.error = '';
      } catch (e) {
        CX.error = String(e && e.message || e);
        CX.state = CX.data ? 'ready' : 'error';
      }
      CX.loading = null;
      if (M.sub === 'currency') renderMarket();
    })();
    return CX.loading;
  }

  // App formatters (mock.dart fmtNum / fmtCompact)
  function cxFmtNum(v) {
    if (v == null || !isFinite(v)) return '—';
    if (v >= 1000) return Math.round(v).toLocaleString('en-US');
    if (v >= 100) return String(Math.round(v));
    let s = v >= 1 ? v.toFixed(1) : v.toFixed(2);
    if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
    return s;
  }
  function cxCompact(v) {
    if (ko()) return v >= 10000 ? cxFmtNum(v / 10000) + '만' : cxFmtNum(v);
    return v >= 1000 ? cxFmtNum(v / 1000) + 'K' : cxFmtNum(v);
  }
  // App displayPrice: show Divine when price >= 0.95 divine; Divine Orb itself always in Exalted.
  function cxPriceHtml(it) {
    const d = CX.data.divRate;
    const useDiv = it.id !== CX_DIV_ID && d > 0 && it.ex >= d * 0.95;
    const main = useDiv
      ? '<b>' + esc(cxFmtNum(it.ex / d)) + '</b> <small>' + esc(t('div')) + '</small>'
      : '<b>' + esc(cxFmtNum(it.ex)) + '</b> <small>' + esc(t('ex')) + '</small>';
    const sub = useDiv ? '<div class="cx-price-sub">' + esc(cxFmtNum(it.ex)) + ' ' + esc(t('ex')) + '</div>' : '';
    return '<div class="cx-price-main">' + main + '</div>' + sub;
  }
  function cxIconOf(id) { const m = CX.cat && CX.cat[id]; return m && m.icon ? m.icon : ''; }
  function cxChangeHtml(ch, hasPrev) {
    if (!hasPrev) return '<span class="cx-chg flat">—</span>';
    const up = ch >= 0;
    return '<span class="cx-chg ' + (up ? 'up' : 'down') + '">' + (up ? '▲' : '▼') + ' ' + esc(Math.abs(ch).toFixed(1)) + '%</span>';
  }
  function cxSpark(hist, up) {
    const h = (hist || []).filter((x) => isFinite(x));
    if (h.length < 2) return '';
    const lo = Math.min.apply(null, h), hi = Math.max.apply(null, h), w = 64, ht = 24, pad = 2;
    const pts = h.map((v, i) => {
      const x = pad + (w - 2 * pad) * i / (h.length - 1);
      const y = hi > lo ? pad + (ht - 2 * pad) * (1 - (v - lo) / (hi - lo)) : ht / 2;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return '<svg class="cx-spark" viewBox="0 0 ' + w + ' ' + ht + '" width="' + w + '" height="' + ht + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + (up ? '#3FBF7F' : '#E5705B') + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }
  function cxName(it) { return ko() ? (it.ko || it.en) : (it.en || it.ko); }
  function cxIconHtml(it) {
    return '<span class="cx-icon' + (it.kind === 'gem' ? ' gem' : '') + '">' + (it.icon ? '<img src="' + esc(it.icon) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '') + '</span>';
  }
  function cxTop() {
    const l = CX.data.items.slice();
    const liquid = (e) => e.volEx >= CX_MIN_VALUE && e.hours >= CX_MIN_HOURS;
    if (CX.chip === 0) l.sort((a, b) => b.volEx - a.volEx);
    else if (CX.chip === 1) { for (let i = l.length - 1; i >= 0; i--) if (!liquid(l[i])) l.splice(i, 1); l.sort((a, b) => b.swing - a.swing); }
    else if (CX.chip === 2) { for (let i = l.length - 1; i >= 0; i--) if (!liquid(l[i]) || !l[i].hasPrev) l.splice(i, 1); l.sort((a, b) => b.change - a.change); }
    else { for (let i = l.length - 1; i >= 0; i--) if (!liquid(l[i]) || !l[i].hasPrev) l.splice(i, 1); l.sort((a, b) => a.change - b.change); }
    return l.slice(0, 5);
  }
  function cxFull() {
    const q = CX.query.trim().toLowerCase();
    const l = CX.data.items.filter((e) => CX.kind === 'all' || e.cxCat === CX.kind)
      .filter((e) => !q || String(e.ko).toLowerCase().includes(q) || String(e.en).toLowerCase().includes(q));
    const s = CX.sort;
    l.sort(s === 'priceDesc' ? (a, b) => b.ex - a.ex : s === 'priceAsc' ? (a, b) => a.ex - b.ex
      : s === 'rise' ? (a, b) => b.change - a.change : s === 'fall' ? (a, b) => a.change - b.change
      : (a, b) => b.volEx - a.volEx);
    return l;
  }
  function cxRowHtml(it, rank) {
    const sub = rank != null && CX.chip === 1
      ? t('cxSwing', { n: Math.round(it.swing) })
      : t('cxVolume', { v: cxCompact(it.volume) });
    return '<div class="cx-row" data-kind="' + esc(it.kind) + '">' +
      (rank != null ? '<span class="cx-rank' + (rank <= 3 ? ' top' : '') + '">' + rank + '</span>' : '') +
      cxIconHtml(it) +
      '<div class="cx-name"><div class="cx-nm k-' + esc(it.kind) + '">' + esc(cxName(it)) + '</div><div class="cx-sub">' + esc(sub) + (rank == null && it.volEx ? ' · ' + esc(t('cxValue', { v: cxCompact(it.volEx) })) : '') + '</div></div>' +
      '<div class="cx-sparkwrap">' + cxSpark(it.hist, it.change >= 0) + '</div>' +
      '<div class="cx-price">' + cxPriceHtml(it) + cxChangeHtml(it.change, it.hasPrev) + '</div>' +
      '</div>';
  }
  function cxHourKst(hour) {
    // snapshot covers [hour, hour+1h); show the end of the hour, like the app's age
    return kstString(new Date((hour + 3600) * 1000).toISOString());
  }
  function renderCurrency() {
    const cv = $('#currencyView');
    if (CX.state === 'idle') loadCurrency(false);
    if (!CX.data) {
      cv.innerHTML = '<div class="cur-note">' + esc(CX.state === 'error' ? t('cxError') : t('cxLoading')) +
        (CX.state === 'error' ? ' <button type="button" class="btn ghost small" data-cx-retry>' + esc(t('refresh')) + '</button>' : '') + '</div>';
      return;
    }
    const d = CX.data;
    const chips = [[0, 'cxPopular'], [1, 'cxVolatile'], [2, 'cxRising'], [3, 'cxFalling']];
    const heads = ['cxHeadPopular', 'cxHeadVolatile', 'cxHeadRising', 'cxHeadFalling'];
    const counts = { all: d.items.length };
    d.items.forEach((e) => { counts[e.cxCat] = (counts[e.cxCat] || 0) + 1; });
    // In-game Currency Exchange categories; hide categories with no items in this league.
    const kinds = CX_CATEGORIES.filter((id) => id === 'all' || counts[id] > 0);
    if (kinds.indexOf(CX.kind) < 0) CX.kind = 'all';
    const top = cxTop(), full = cxFull();
    let html = '';
    html += '<div class="cx-summary">' +
      '<div class="cur-card"><div class="cur-name"><i class="orb divine"></i>' + esc(t('curDivine')) + '</div><div class="cur-val">' + esc(t('curPer', { n: cxFmtNum(d.divRate) })) + '</div><div class="cur-sub">Divine Orb · ' + cxChangeHtml(d.divChange, true).replace('cx-chg', 'cx-chg') + ' <span class="cx-24h">24h</span></div></div>' +
      '<div class="cur-card"><div class="cur-name"><i class="orb chaos"></i>' + esc(t('curChaos')) + '</div><div class="cur-val">' + esc(t('curPer', { n: cxFmtNum(d.chaosRate) })) + '</div><div class="cur-sub">Chaos Orb' + (d.chaosRate > 0 && d.divRate > 0 ? ' · 1 ' + esc(t('div')) + ' = ' + esc(cxFmtNum(d.divRate / d.chaosRate)) + ' ' + esc(t('chaos')) : '') + '</div></div>' +
      '<div class="cur-card"><div class="cur-name"><i class="orb exalted"></i>' + esc(t('curExalted')) + '</div><div class="cur-val">1 ' + esc(t('ex')) + '</div><div class="cur-sub">' + esc(t('curBase')) + '</div></div>' +
      '</div>';
    html += '<div class="cx-meta">' + esc(t('cxAsOf', { t: cxHourKst(d.hour) })) + '</div>';
    html += '<div class="pill-row cx-chips" role="group" aria-label="ranking">' + chips.map(([i, k]) => pill(t(k), CX.chip === i, 'data-cx-chip="' + i + '"')).join('') + '</div>';
    html += '<div class="cx-section"><span>' + esc(t(heads[CX.chip])) + '</span></div>';
    html += '<div class="cx-list cx-top">' + (top.length ? top.map((it, i) => cxRowHtml(it, i + 1)).join('') : '<div class="empty">' + esc(t('emptyGeneric')) + '</div>') + '</div>';
    html += '<div class="cx-section" id="cxAllHead"><span>' + esc(t('cxAllPrices')) + '</span><span class="count">' + esc(t('countN', { n: fmtNum(full.length, 0) })) + '</span></div>';
    html += '<div class="cx-tools">' +
      '<label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
      '<input type="search" id="cxSearch" autocomplete="off" spellcheck="false" placeholder="' + esc(t('cxSearch')) + '" value="' + esc(CX.query) + '"></label>' +
      '<label class="sort"><span class="sr">' + esc(t('sortLabel')) + '</span><select id="cxSort">' +
      [['vol', 'cxSortVol'], ['priceDesc', 'sortDesc'], ['priceAsc', 'sortAsc'], ['rise', 'cxSortRise'], ['fall', 'cxSortFall']].map(([v, k]) => '<option value="' + v + '"' + (CX.sort === v ? ' selected' : '') + '>' + esc(t(k)) + '</option>').join('') +
      '</select></label></div>';
    html += '<div class="pill-row cx-kinds" role="group" aria-label="category">' + kinds.map((id) => pill(cxCatLabel(id) + ' ' + counts[id], CX.kind === id, 'data-cx-kind="' + id + '"')).join('') + '</div>';
    html += '<div class="cx-list" id="cxList">' + (full.length ? full.map((it) => cxRowHtml(it, null)).join('') : '<div class="empty">' + esc(t('cxEmpty')) + '</div>') + '</div>';
    html += '<div class="cur-note cx-foot">' + esc(t('cxFooter')) + '</div>';
    cv.innerHTML = html;
  }
  function cxRerenderList() {
    // re-render only the full list + count so the search input keeps focus
    const full = cxFull();
    const list = $('#cxList');
    if (!list) { renderCurrency(); return; }
    list.innerHTML = full.length ? full.map((it) => cxRowHtml(it, null)).join('') : '<div class="empty">' + esc(t('cxEmpty')) + '</div>';
    const c = $('#cxAllHead .count');
    if (c) c.textContent = t('countN', { n: fmtNum(full.length, 0) });
  }
  $('#currencyView').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.cxChip != null) { CX.chip = Number(b.dataset.cxChip) || 0; renderCurrency(); trackEvent('currency_chip', { chip: CX.chip }); }
    else if (b.dataset.cxKind != null) {
      CX.kind = b.dataset.cxKind; ls.set('poe2web_cx_kind', CX.kind);
      $$('#currencyView .cx-kinds .pill').forEach((p) => p.setAttribute('aria-pressed', String(p.dataset.cxKind === CX.kind)));
      cxRerenderList(); trackEvent('currency_kind', { kind: CX.kind });
    } else if (b.hasAttribute('data-cx-retry')) loadCurrency(true);
  });
  $('#currencyView').addEventListener('input', (e) => {
    if (e.target && e.target.id === 'cxSearch') { CX.query = e.target.value; cxRerenderList(); }
  });
  $('#currencyView').addEventListener('change', (e) => {
    if (e.target && e.target.id === 'cxSort') { CX.sort = e.target.value; ls.set('poe2web_cx_sort', CX.sort); cxRerenderList(); trackEvent('currency_sort', { sort: CX.sort }); }
  });

  // ======================= MY SHOP (app guide + example preview) =======================
  // The web tab no longer runs live trade lookups (shared proxy IPs get GGG rate limits).
  // It shows an app guide, an interactive preview with example data (shop_module.js), and
  // links that open the official trade site directly (no proxy calls).
  let shopDemoView = null;
  let shopDemoLang = null;
  const SG_TRADE_HOST = { kakao: 'https://poe.kakaogames.com', global: 'https://www.pathofexile.com' };
  function sgLeague() { return data && data.league ? data.league : 'Conquerors of Wraeclast'; }
  function fillShopLeagues() {
    const sel = $('#sgTradeLeague');
    if (!sel) return;
    const league = sgLeague();
    const label = data ? (ko() ? data.leagueKo + ' (' + data.league + ')' : data.league) : league;
    sel.innerHTML = '<option value="' + esc(league) + '">' + esc(label) + '</option>';
  }
  function applyShopGuideLang() {
    const L = ko() ? 'ko' : 'en';
    $$('#panel-shop [data-ko]').forEach((el) => { el.textContent = el.getAttribute('data-' + L); });
    $$('#panel-shop [data-ko-html]').forEach((el) => { el.innerHTML = el.getAttribute('data-' + L + '-html'); });
    $$('#panel-shop [data-ko-placeholder]').forEach((el) => { el.placeholder = el.getAttribute('data-' + L + '-placeholder'); });
    $$('#panel-shop [data-ko-aria]').forEach((el) => { el.setAttribute('aria-label', el.getAttribute('data-' + L + '-aria')); });
  }
  function renderShopDemo() {
    const mount = $('#shopDemoMount');
    if (!mount || !window.PocketPoE2Shop || typeof window.PocketPoE2Shop.demoEntries !== 'function') return;
    if (shopDemoView && shopDemoLang === lang) { shopDemoView.setLang(lang); return; }
    const prev = shopDemoView ? shopDemoView.getState() : null;
    shopDemoView = window.PocketPoE2Shop.mount(mount, window.PocketPoE2Shop.demoEntries(lang), {
      lang,
      account: window.PocketPoE2Shop.demoAccount || 'ExileDemo#1234',
      status: 'any',
      view: prev ? prev.view : 'grid',
      league: sgLeague(),
      repriceNote: {
        ko: '미리보기에서는 실제 시세를 조회하지 않아요. 포켓 PoE2 앱에서는 이 버튼을 누르면 이 매물의 옵션 확인 화면이 열리고, 옵션을 체크·해제하며 현재 거래소 시세를 바로 다시 검색할 수 있어요.',
        en: 'The preview does not run a real price check. In the Pocket PoE2 app, this button opens the option review screen for this listing, where you can tick or untick options and immediately search current trade prices again.',
      },
    });
    shopDemoLang = lang;
    if (prev) {
      // keep the visitor's demo choices across a language switch (data is re-localized)
      const root = shopDemoView.el;
      const click = (sel) => { const b = root.querySelector(sel); if (b) b.click(); };
      if (prev.sort && prev.sort !== 'oldest') click('[data-seg="sort"][data-val="' + prev.sort + '"]');
      if (prev.sale === 'instant') click('[data-seg="sale"][data-val="instant"]');
      if (prev.rarity && prev.rarity !== 'all') click('[data-chip="rarity"][data-val="' + prev.rarity + '"]');
      if (prev.currency && prev.currency !== 'all') click('[data-chip="currency"][data-val="' + prev.currency + '"]');
    }
  }
  function renderShopStatic() {
    fillShopLeagues();
    applyShopGuideLang();
    renderShopDemo();
  }
  function sgTradeUrl(account, realm, league) {
    const q = {
      query: {
        status: { option: 'any' },
        stats: [{ type: 'and', filters: [] }],
        filters: { trade_filters: { filters: { account: { input: account.trim() } } } },
      },
      sort: { indexed: 'asc' },
    };
    return SG_TRADE_HOST[realm] + '/trade2/search/poe2/' + encodeURIComponent(league) + '?q=' + encodeURIComponent(JSON.stringify(q));
  }
  (function initShopGuide() {
    const form = $('#sgTradeForm');
    if (form) {
      let realm = 'kakao';
      form.querySelectorAll('button[data-realm]').forEach((b) => b.addEventListener('click', () => { realm = b.dataset.realm === 'global' ? 'global' : 'kakao'; }));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const acc = $('#sgTradeAccount').value.trim();
        const msg = $('#sgTradeMsg');
        if (!/^[^#\s]+#\d{3,}$/.test(acc)) {
          msg.textContent = t('badAccount');
          $('#sgTradeAccount').focus();
          return;
        }
        msg.textContent = '';
        const league = ($('#sgTradeLeague') && $('#sgTradeLeague').value) || sgLeague();
        trackEvent('shop_trade_link', { realm });
        window.open(sgTradeUrl(acc, realm, league), '_blank', 'noopener');
      });
    }
    $$('[data-sg-scroll]').forEach((a) => a.addEventListener('click', (e) => {
      const el = document.getElementById(a.dataset.sgScroll);
      if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    }));
  })();

  // ======================= INIT =======================
  showTab(tabFromHash(), { silent: true, keepScroll: location.hash === '#download' });
  applyLang();
  loadData(false);
  if (location.hash === '#download') { const d = $('#download'); if (d) setTimeout(() => d.scrollIntoView(), 0); }
  window.POE2WEB = { trackEvent, get data() { return data; }, MY_SHOP_PROXY_URL, GA4_MEASUREMENT_ID };
})();
