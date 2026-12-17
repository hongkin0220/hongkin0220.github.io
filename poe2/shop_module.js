/*!
 * Pocket PoE2 web — 내 상점 (My Shop) module: mobile-style filters, summary card,
 * list view and 상점 격자 (stash grid). Standalone; wires into app.js later.
 *
 * Mirrors the Pocket PoE2 mobile app "내 상점" (lib/screens/my_shop.dart, lib/trade/shop_api.dart):
 *   - search over name / type line / base type / stash tab ("탭 X", "tab X")
 *   - sort: 오래된 순 / 최신 순 / 높은 가격순 / 낮은 가격순 (price sorts convert currencies to exalted)
 *   - sale mode: 즉시 구입 (instant buy) / 전체
 *   - view: 목록 (list) / 보관함 격자 (stash grid)
 *   - summary card: listing count, total listed value in Divine (≈ Exalted), per-currency breakdown, notes
 *   - stash grid: tabs by listing.stash.name, 12×12 or 24×24 (quad when any item reaches past 12),
 *     items placed at (x, y) spanning w × h, rarity tint + border, age colour (amber 3d+, coral 7d+),
 *     "N일" / "Nd" age label, click → detail
 *   - detail: mini stash grid of the tab with the item highlighted, position text, price, age, ilvl,
 *     corrupted, character, properties, mod sections (enchant / implicit / rune / fractured / explicit /
 *     desecrated / crafted / granted skill)
 * Web additions requested for the site: stash-tab filter in list view, rarity filter, price-currency
 * filter, stash-name sort, price badge on grid tiles, search/filter highlight.
 *
 * API:
 *   const view = PocketPoE2Shop.mount(containerEl, entries, options)
 *   entries: raw GGG /fetch result array (or {result:[...]}); raw fields are read directly.
 *   options: { lang:'ko'|'en', realm, league, account, total, divineToExalt, chaosToExalt,
 *              rates:{tradeCurrencyId: exaltedValue}, currencyUrl|proxyUrl (live CX rates),
 *              status:'instant'|'any' (sale mode of the loaded search),
 *              onQueryChange(fn? {sort,status}) → called when sort / sale mode needs a new server search,
 *              onReprice(listing) }
 *   view.setLang(lang)  view.update(entries, options)  view.destroy()  view.getState()
 */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';

  // ---------------------------------------------------------------- i18n
  var T = {
    ko: {
      search: '아이템 이름 · 베이스 · 탭 검색', clearSearch: '검색어 지우기',
      oldest: '오래된 순', newest: '최신 순', priceHigh: '높은 가격순', priceLow: '낮은 가격순', stashSort: '창고 이름순',
      instantBuy: '즉시 구입', all: '전체', list: '목록', grid: '보관함 격자',
      viewLabel: '보기', sortLabel: '정렬', saleLabel: '판매 방식',
      tabAll: '전체 탭', tabQ: '탭 ?', tabPrefix: '탭 ',
      rarityLabel: '희귀도', rUnique: '고유', rRare: '희귀', rMagic: '마법', rNormal: '일반/베이스', rOther: '화폐·기타',
      currencyLabel: '가격 화폐', noPrice: '가격 없음', reset: '필터 초기화',
      shownOf: '표시 {a} / 전체 {b}', loadedOf: '불러온 {a}개 매물 · 등록 총액', totalN: '총 {a}개 매물 · 등록 총액',
      divine: '디바인', ex: '엑잘', totalPrefix: '총 ', tabsN: '창고 탭 {a}개',
      moreKinds: '외 {a}종', unpriced: '가격 미설정 {a}개', noRate: '환율 없는 화폐 {a}개 제외',
      basedOn: '전체 {a}개 중 {b}개 기준', filteredNote: '필터 적용: 표시 {a}개 기준',
      nothing: '표시할 매물이 없어요.', noMatch: '검색 결과가 없어요.',
      gridNote: '불러온 매물만 표시돼요 · 테두리 색: 경과 시간 (3일+ 주황, 7일+ 빨강)',
      gridNoteAll: '창고 탭별로 격자를 보여드려요. 탭을 누르면 한 탭만 볼 수 있어요.',
      days: '{a}일', instant: '즉시 구입',
      stashPos: '보관함 위치', posText: '왼쪽에서 {a}번째, 위에서 {b}번째', size: '{a}×{b}칸', quad: '쿼드 탭 (24×24)',
      price: '가격', listed: '경과 시간', ageDetail: '마지막 등록·수정 후 {a} 경과',
      ilvl: '아이템 레벨', corrupted: '타락', yes: '타락됨', no: '아님', character: '캐릭터',
      properties: '속성', requirements: '요구 사항', close: '닫기', prev: '이전 매물', next: '다음 매물',
      reprice: '현재 시세 재검색', detail: '매물 상세', saleType: '판매 방식', listedAt: '등록 시각',
      priceTypeBo: '즉시 구입가', priceTypePrice: '정가', priceTypeNote: '가격 메모',
      stack: '수량', quality: '품질',
    },
    en: {
      search: 'Search name, base or tab', clearSearch: 'Clear search',
      oldest: 'Oldest', newest: 'Newest', priceHigh: 'Price: High', priceLow: 'Price: Low', stashSort: 'Stash name',
      instantBuy: 'Instant buy', all: 'All', list: 'List', grid: 'Stash grid',
      viewLabel: 'View', sortLabel: 'Sort', saleLabel: 'Sale type',
      tabAll: 'All tabs', tabQ: 'Tab ?', tabPrefix: 'Tab ',
      rarityLabel: 'Rarity', rUnique: 'Unique', rRare: 'Rare', rMagic: 'Magic', rNormal: 'Normal / base', rOther: 'Currency & other',
      currencyLabel: 'Price currency', noPrice: 'No price', reset: 'Reset filters',
      shownOf: 'Shown {a} / {b} total', loadedOf: '{a} loaded listings · total value', totalN: '{a} listings · total value',
      divine: 'Divine', ex: 'Ex', totalPrefix: '', tabsN: '{a} stash tabs',
      moreKinds: '+{a} more', unpriced: '{a} unpriced', noRate: '{a} w/o rate excluded',
      basedOn: 'Based on {b} of {a}', filteredNote: 'Filtered: based on {a} shown',
      nothing: 'Nothing to show.', noMatch: 'Nothing matches.',
      gridNote: 'Loaded listings only · age colour: orange 3d+, red 7d+',
      gridNoteAll: 'One grid per stash tab. Pick a tab to see it alone.',
      days: '{a}d', instant: 'Instant',
      stashPos: 'Stash position', posText: 'column {a}, row {b}', size: '{a}×{b}', quad: 'Quad tab (24×24)',
      price: 'Price', listed: 'Listed', ageDetail: '{a} since last listed / edited',
      ilvl: 'Item level', corrupted: 'Corrupted', yes: 'Yes', no: 'No', character: 'Character',
      properties: 'Properties', requirements: 'Requirements', close: 'Close', prev: 'Previous listing', next: 'Next listing',
      reprice: 'Check current price', detail: 'Listing details', saleType: 'Sale type', listedAt: 'Listed at',
      priceTypeBo: 'Buyout', priceTypePrice: 'Fixed price', priceTypeNote: 'Price note',
      stack: 'Stack', quality: 'Quality',
    },
  };

  var CUR_SHORT = {
    exalted: ['엑잘', 'Exalted', 'ex'], divine: ['디바인', 'Divine', 'div'], chaos: ['카오스', 'Chaos', 'c'],
    annul: ['소멸', 'Annul', 'ann'], regal: ['제왕', 'Regal', 'reg'], alch: ['연금술', 'Alchemy', 'alc'],
    vaal: ['바알', 'Vaal', 'vaal'], mirror: ['거울', 'Mirror', 'mir'], transmute: ['변환', 'Transmute', 'tm'],
    aug: ['확대', 'Augment', 'aug'], chance: ['기회', 'Chance', 'ch'], gcp: ['보석 세공인', 'Gemcutter', 'gcp'],
  };

  // trade currency id -> [Currency Exchange metadata id, ko name, en name] (from the app's OCR/CX DB)
  var CUR_MAP = {"wisdom":["Metadata/Items/Currency/CurrencyIdentification","감정 주문서","Scroll of Wisdom"],"transmute":["Metadata/Items/Currency/CurrencyUpgradeToMagic","진화의 오브","Orb of Transmutation"],"greater-orb-of-transmutation":["Metadata/Items/Currency/CurrencyUpgradeToMagic2","상위 진화의 오브","Greater Orb of Transmutation"],"perfect-orb-of-transmutation":["Metadata/Items/Currency/CurrencyUpgradeToMagic3","완벽한 진화의 오브","Perfect Orb of Transmutation"],"aug":["Metadata/Items/Currency/CurrencyAddModToMagic","확장의 오브","Orb of Augmentation"],"greater-orb-of-augmentation":["Metadata/Items/Currency/CurrencyAddModToMagic2","상위 확장의 오브","Greater Orb of Augmentation"],"perfect-orb-of-augmentation":["Metadata/Items/Currency/CurrencyAddModToMagic3","완벽한 확장의 오브","Perfect Orb of Augmentation"],"chance":["Metadata/Items/Currency/CurrencyUpgradeRandomly","기회의 오브","Orb of Chance"],"alch":["Metadata/Items/Currency/CurrencyUpgradeToRare","연금술의 오브","Orb of Alchemy"],"chaos":["Metadata/Items/Currency/CurrencyRerollRare","카오스 오브","Chaos Orb"],"greater-chaos-orb":["Metadata/Items/Currency/CurrencyRerollRare2","상위 카오스 오브","Greater Chaos Orb"],"perfect-chaos-orb":["Metadata/Items/Currency/CurrencyRerollRare3","완벽한 카오스 오브","Perfect Chaos Orb"],"vaal":["Metadata/Items/Currency/CurrencyCorrupt","바알 오브","Vaal Orb"],"regal":["Metadata/Items/Currency/CurrencyUpgradeMagicToRare","제왕의 오브","Regal Orb"],"greater-regal-orb":["Metadata/Items/Currency/CurrencyUpgradeMagicToRare2","상위 제왕의 오브","Greater Regal Orb"],"perfect-regal-orb":["Metadata/Items/Currency/CurrencyUpgradeMagicToRare3","완벽한 제왕의 오브","Perfect Regal Orb"],"exalted":["Metadata/Items/Currency/CurrencyAddModToRare","엑잘티드 오브","Exalted Orb"],"greater-exalted-orb":["Metadata/Items/Currency/CurrencyAddModToRare2","상위 엑잘티드 오브","Greater Exalted Orb"],"perfect-exalted-orb":["Metadata/Items/Currency/CurrencyAddModToRare3","완벽한 엑잘티드 오브","Perfect Exalted Orb"],"divine":["Metadata/Items/Currency/CurrencyModValues","신성한 오브","Divine Orb"],"annul":["Metadata/Items/Currency/CurrencyRemoveMod","소멸의 오브","Orb of Annulment"],"artificers":["Metadata/Items/Currency/CurrencyAddEquipmentSocket","숙련공의 오브","Artificer's Orb"],"fracturing-orb":["Metadata/Items/Currency/CurrencyFractureRare","분열의 오브","Fracturing Orb"],"mirror":["Metadata/Items/Currency/CurrencyDuplicate","칼란드라의 거울","Mirror of Kalandra"],"hinekoras-lock":["Metadata/Items/Currency/CurrencyHinekorasLock","히네코라의 머리카락","Hinekora's Lock"],"cryptic-key":["Metadata/Items/Currency/StrongboxKey","난해한 열쇠","Cryptic Key"],"lesser-jewellers-orb":["Metadata/Items/Currency/CurrencyAddSkillGemSocket3","하위 쥬얼러 오브","Lesser Jeweller's Orb"],"greater-jewellers-orb":["Metadata/Items/Currency/CurrencyAddSkillGemSocket4","상위 쥬얼러 오브","Greater Jeweller's Orb"],"perfect-jewellers-orb":["Metadata/Items/Currency/CurrencyAddSkillGemSocket5","완벽한 쥬얼러 오브","Perfect Jeweller's Orb"],"scrap":["Metadata/Items/Currency/CurrencyArmourQuality","방어구 장인의 고철","Armourer's Scrap"],"whetstone":["Metadata/Items/Currency/CurrencyWeaponQuality","대장장이의 숫돌","Blacksmith's Whetstone"],"etcher":["Metadata/Items/Currency/CurrencyMagicQuality","신비학자의 식각기","Arcanist's Etcher"],"bauble":["Metadata/Items/Currency/CurrencyFlaskQuality","유리직공의 방울","Glassblower's Bauble"],"gcp":["Metadata/Items/Currency/CurrencyGemQuality","세공사의 프리즘","Gemcutter's Prism"],"transmutation-shard":["Metadata/Items/Currency/CurrencyUpgradeToMagicShard","진화의 파편","Transmutation Shard"],"chance-shard":["Metadata/Items/Currency/CurrencyUpgradeRandomlyShard","기회의 파편","Chance Shard"],"regal-shard":["Metadata/Items/Currency/CurrencyUpgradeMagicToRareShard","제왕의 파편","Regal Shard"],"artificers-shard":["Metadata/Items/Currency/CurrencyAddEquipmentSocketShard","숙련공의 파편","Artificer's Shard"],"kulemaks-invitation":["Metadata/Items/Currency/Abyss/AbyssPinnacleKey","쿨레막의 초대","Kulemak's Invitation"],"breachlord-sac":["Metadata/Items/Currency/Breach/BreachPinnacleKey","균열 군주 낭","Breachlord Sac"],"cowardly-fate":["Metadata/Items/Ultimatum/TrialmasterKey1","비겁한 운명","Cowardly Fate"],"deadly-fate":["Metadata/Items/Ultimatum/TrialmasterKey2","치명적인 운명","Deadly Fate"],"victorious-fate":["Metadata/Items/Ultimatum/TrialmasterKey3","승리의 운명","Victorious Fate"],"ancient-crisis-fragment":["Metadata/Items/Pinnacle/BurningMonolithKey1","고대 위기 조각","Ancient Crisis Fragment"],"faded-crisis-fragment":["Metadata/Items/Pinnacle/BurningMonolithKey2","빛바랜 위기 조각","Faded Crisis Fragment"],"weathered-crisis-fragment":["Metadata/Items/Pinnacle/BurningMonolithKey3","풍화된 위기 조각","Weathered Crisis Fragment"],"origin-spark":["Metadata/Items/Pinnacle/MothersoulEmbryo","기원 전기불꽃","Origin Spark"],"origin-cradle":["Metadata/Items/Pinnacle/MothersoulEgg","기원 요람","Origin Cradle"],"origin-core":["Metadata/Items/Pinnacle/MothersoulCombined","기원 핵","Origin Core"],"seviras-first-signet":["Metadata/Items/Currency/Conquerors/EzomyteKey","세비라의 첫 번째 인장","Sevira's First Signet"],"seviras-second-signet":["Metadata/Items/Currency/Conquerors/MarakethKey","세비라의 두 번째 인장","Sevira's Second Signet"],"seviras-third-signet":["Metadata/Items/Currency/Conquerors/KaruiKey","세비라의 세 번째 인장","Sevira's Third Signet"],"twilight-reliquary-key":["Metadata/Items/MapFragments/VaultKeyWorldDrop","황혼 성유물 보관실 열쇠","Twilight Reliquary Key"],"xeshts-reliquary-key":["Metadata/Items/MapFragments/VaultKeyBreach","제쉬트의 성유물 보관실 열쇠","Xesht's Reliquary Key"],"the-trialmasters-reliquary-key":["Metadata/Items/MapFragments/VaultKeyUltimatum","시련의 대가의 성유물 보관실 열쇠","The Trialmaster's Reliquary Key"],"ritualistic-reliquary-key":["Metadata/Items/MapFragments/VaultKeyRitual","의식의 성유물 보관실 열쇠","Ritualistic Reliquary Key"],"tangmazus-reliquary-key":["Metadata/Items/MapFragments/VaultKeyDelirium","탕마주의 성유물 보관실 열쇠","Tangmazu's Reliquary Key"],"olroths-reliquary-key":["Metadata/Items/MapFragments/VaultKeyExpedition","올로스의 성유물 보관실 열쇠","Olroth's Reliquary Key"],"the-arbiters-reliquary-key":["Metadata/Items/MapFragments/VaultKeyPinnacle","중재자의 성유물 보관실 열쇠","The Arbiter's Reliquary Key"],"against-the-darkness":["Metadata/Items/MapFragments/VaultKeySanctumRelic2","자로크의 성유물 보관실 열쇠: 어둠 저항","Zarokh's Reliquary Key: Against the Darkness"],"sandstorm-visage":["Metadata/Items/MapFragments/VaultKeySanctumRelic3","자로크의 성유물 보관실 열쇠: 모래 폭풍의 얼굴","Zarokh's Reliquary Key: Sandstorm Visage"],"blessed-bonds":["Metadata/Items/MapFragments/VaultKeySanctumRelic4","자로크의 성유물 보관실 열쇠: 축복받은 유대","Zarokh's Reliquary Key: Blessed Bonds"],"sekhemas-resolve":["Metadata/Items/MapFragments/VaultKeySanctumRelic5","자로크의 성유물 보관실 열쇠: 세케마의 결의","Zarokh's Reliquary Key: Sekhema's Resolve"],"temporalis":["Metadata/Items/MapFragments/VaultKeySanctumRelic6","자로크의 성유물 보관실 열쇠: 템포랄리스","Zarokh's Reliquary Key: Temporalis"],"azmeri-reliquary-key":["Metadata/Items/MapFragments/VaultKeyAzmeriSpirits","아즈메리 성유물 보관실 열쇠","Azmeri Reliquary Key"],"crimson-iron":["Metadata/Items/Currency/ConquerorsReforgeWeaponLow","진홍철","Crimson Iron"],"sanguine-iron":["Metadata/Items/Currency/ConquerorsReforgeWeapon","핏빛철","Sanguine Iron"],"sovereign-iron":["Metadata/Items/Currency/ConquerorsReforgeWeaponHigh","군왕철","Sovereign Iron"],"crimson-copper":["Metadata/Items/Currency/ConquerorsReforgeWeaponModTier","진홍 구리","Crimson Copper"],"scarlet-hide":["Metadata/Items/Currency/ConquerorsReforgeArmourLow","다홍색 가죽","Scarlet Hide"],"incurable-hide":["Metadata/Items/Currency/ConquerorsReforgeArmour","보존 불가능한 가죽","Incurable Hide"],"undying-hide":["Metadata/Items/Currency/ConquerorsReforgeArmourHigh","죽지 않는 가죽","Undying Hide"],"crimson-leather":["Metadata/Items/Currency/ConquerorsReforgeArmourModTier","진홍 가죽","Crimson Leather"],"vermilion-gold":["Metadata/Items/Currency/ConquerorsReforgeJewelleryLow","주홍빛 골드","Vermilion Gold"],"auric-gold":["Metadata/Items/Currency/ConquerorsReforgeJewellery","금빛 골드","Auric Gold"],"eternal-gold":["Metadata/Items/Currency/ConquerorsReforgeJewelleryHigh","영원의 골드","Eternal Gold"],"crimson-silver":["Metadata/Items/Currency/ConquerorsReforgeJewelleryModTier","진홍 은","Crimson Silver"],"raw-bloodstone":["Metadata/Items/Currency/ConquerorsReforgeJewel","미가공 혈석","Raw Bloodstone"],"bloodvial-of-komaki":["Metadata/Items/Currency/ConquerorsReforgeKarui","코마키의 피 약병","Bloodvial of Komaki"],"bloodvial-of-eldra":["Metadata/Items/Currency/ConquerorsReforgeEzomyte","엘드라의 피 약병","Bloodvial of Eldra"],"bloodvial-of-rithva":["Metadata/Items/Currency/ConquerorsReforgeMaraketh","리트바의 피 약병","Bloodvial of Rithva"],"bloodvial-of-sevira":["Metadata/Items/Currency/ConquerorsReforgeVampireJewellery","세비라의 피 약병","Bloodvial of Sevira"],"bloodstone-of-sevira":["Metadata/Items/Currency/ConquerorsReforgeVampireJewel","세비라의 혈석","Bloodstone of Sevira"],"verisium":["Metadata/Items/Currency/CurrencyVerisiumMetal1","베리시움","Verisium"],"exceptional-verisium":["Metadata/Items/Currency/CurrencyVerisiumMetal2","특출난 베리시움","Exceptional Verisium"],"medveds-crest-of-the-circle":["Metadata/Items/Currency/CurrencyVerisiumMetalUnique1","메드베드의 원 문양","Medved's Crest of the Circle"],"voranas-crest-of-the-scythe":["Metadata/Items/Currency/CurrencyVerisiumMetalUnique2","보라나의 낫 문양","Vorana's Crest of the Scythe"],"uhtreds-crest-of-the-chalice":["Metadata/Items/Currency/CurrencyVerisiumMetalUnique3","우트레드의 성배 문양","Uhtred's Crest of the Chalice"],"olroths-crest-of-the-sun":["Metadata/Items/Currency/CurrencyVerisiumMetalUnique4","올로스의 태양 문양","Olroth's Crest of the Sun"],"runic-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy1","룬 합금","Runic Alloy"],"adaptive-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy2","적응형 합금","Adaptive Alloy"],"protective-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy3","보호의 합금","Protective Alloy"],"expansive-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy4","팽창하는 합금","Expansive Alloy"],"swift-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy5","재빠른 합금","Swift Alloy"],"cyclonic-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy6","회오리바람 합금","Cyclonic Alloy"],"prismatic-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy7","분광 합금","Prismatic Alloy"],"mystic-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy8","신비한 합금","Mystic Alloy"],"sovereign-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy9","군왕의 합금","Sovereign Alloy"],"celestial-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy10","천공의 합금","Celestial Alloy"],"transcendent-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy11","초월의 합금","Transcendent Alloy"],"the-runebinders-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy12","룬 결속사의 합금","The Runebinder's Alloy"],"the-runefathers-alloy":["Metadata/Items/Currency/CurrencyVerisiumAlloy13","룬 아버지의 합금","The Runefather's Alloy"],"venerable-starlit-ore":["Metadata/Items/Currency/CurrencyVerisiumOreUniqueEyesOfTheRunefather","덕망 있는 별빛 광석","Venerable Starlit Ore"],"revered-starlit-ore":["Metadata/Items/Currency/CurrencyVerisiumOreUniqueTheUnleashed","존경받는 별빛 광석","Revered Starlit Ore"],"veridical-starlit-ore":["Metadata/Items/Currency/CurrencyVerisiumOreUniqueEventidePetals","진실한 별빛 광석","Veridical Starlit Ore"],"warding-starlit-ore":["Metadata/Items/Currency/CurrencyVerisiumOreUniqueStolvarheim","수호하는 별빛 광석","Warding Starlit Ore"],"starlit-ore":["Metadata/Items/Currency/CurrencyVerisiumOreUniqueSerlesGrit","별빛 광석","Starlit Ore"],"liquid-verisium":["Metadata/Items/Currency/CurrencyRerollRemnant","액체 베리시움","Liquid Verisium"],"lesser-desert-rune":["Metadata/Items/SoulCores/RuneFireLesser","하위 사막 룬","Lesser Desert Rune"],"lesser-glacial-rune":["Metadata/Items/SoulCores/RuneColdLesser","하위 빙하 룬","Lesser Glacial Rune"],"lesser-storm-rune":["Metadata/Items/SoulCores/RuneLightningLesser","하위 폭풍 룬","Lesser Storm Rune"],"lesser-iron-rune":["Metadata/Items/SoulCores/RuneEnhanceLesser","하위 철 룬","Lesser Iron Rune"],"lesser-body-rune":["Metadata/Items/SoulCores/RuneLifeLesser","하위 육신 룬","Lesser Body Rune"],"lesser-mind-rune":["Metadata/Items/SoulCores/RuneManaLesser","하위 정신 룬","Lesser Mind Rune"],"lesser-rebirth-rune":["Metadata/Items/SoulCores/RuneLifeRecoveryLesser","하위 부활 룬","Lesser Rebirth Rune"],"lesser-inspiration-rune":["Metadata/Items/SoulCores/RuneManaRecoveryLesser","하위 영감 룬","Lesser Inspiration Rune"],"lesser-stone-rune":["Metadata/Items/SoulCores/RuneStunLesser","하위 돌 룬","Lesser Stone Rune"],"lesser-vision-rune":["Metadata/Items/SoulCores/RuneAccuracyLesser","하위 환영 룬","Lesser Vision Rune"],"lesser-robust-rune":["Metadata/Items/SoulCores/RuneStrengthLesser","하위 왕성 룬","Lesser Robust Rune"],"lesser-adept-rune":["Metadata/Items/SoulCores/RuneDexterityLesser","하위 숙달 룬","Lesser Adept Rune"],"lesser-resolve-rune":["Metadata/Items/SoulCores/RuneIntelligenceLesser","하위 투지 룬","Lesser Resolve Rune"],"lesser-ward-rune":["Metadata/Items/SoulCores/RuneWard1Lesser","하위 수호 룬","Lesser Ward Rune"],"desert-rune":["Metadata/Items/SoulCores/RuneFire","사막 룬","Desert Rune"],"glacial-rune":["Metadata/Items/SoulCores/RuneCold","빙하 룬","Glacial Rune"],"storm-rune":["Metadata/Items/SoulCores/RuneLightning","폭풍 룬","Storm Rune"],"iron-rune":["Metadata/Items/SoulCores/RuneEnhance","철 룬","Iron Rune"],"body-rune":["Metadata/Items/SoulCores/RuneLife","육신 룬","Body Rune"],"mind-rune":["Metadata/Items/SoulCores/RuneMana","정신 룬","Mind Rune"],"rebirth-rune":["Metadata/Items/SoulCores/RuneLifeRecovery","부활 룬","Rebirth Rune"],"inspiration-rune":["Metadata/Items/SoulCores/RuneManaRecovery","영감 룬","Inspiration Rune"],"stone-rune":["Metadata/Items/SoulCores/RuneStun","돌 룬","Stone Rune"],"vision-rune":["Metadata/Items/SoulCores/RuneAccuracy","환영 룬","Vision Rune"],"robust-rune":["Metadata/Items/SoulCores/RuneStrength","왕성한 룬","Robust Rune"],"adept-rune":["Metadata/Items/SoulCores/RuneDexterity","숙달 룬","Adept Rune"],"resolve-rune":["Metadata/Items/SoulCores/RuneIntelligence","투지 룬","Resolve Rune"],"ward-rune":["Metadata/Items/SoulCores/RuneWard1Normal","수호 룬","Ward Rune"],"charging-rune":["Metadata/Items/SoulCores/RuneWard2Normal","충전 룬","Charging Rune"],"greater-desert-rune":["Metadata/Items/SoulCores/RuneFireGreater","상위 사막 룬","Greater Desert Rune"],"greater-glacial-rune":["Metadata/Items/SoulCores/RuneColdGreater","상위 빙하 룬","Greater Glacial Rune"],"greater-storm-rune":["Metadata/Items/SoulCores/RuneLightningGreater","상위 폭풍 룬","Greater Storm Rune"],"greater-iron-rune":["Metadata/Items/SoulCores/RuneEnhanceGreater","상위 철 룬","Greater Iron Rune"],"greater-body-rune":["Metadata/Items/SoulCores/RuneLifeGreater","상위 육신 룬","Greater Body Rune"],"greater-mind-rune":["Metadata/Items/SoulCores/RuneManaGreater","상위 정신 룬","Greater Mind Rune"],"greater-rebirth-rune":["Metadata/Items/SoulCores/RuneLifeRecoveryGreater","상위 부활 룬","Greater Rebirth Rune"],"greater-inspiration-rune":["Metadata/Items/SoulCores/RuneManaRecoveryGreater","상위 영감 룬","Greater Inspiration Rune"],"greater-stone-rune":["Metadata/Items/SoulCores/RuneStunGreater","상위 돌 룬","Greater Stone Rune"],"greater-vision-rune":["Metadata/Items/SoulCores/RuneAccuracyGreater","상위 환영 룬","Greater Vision Rune"],"greater-robust-rune":["Metadata/Items/SoulCores/RuneStrengthGreater","상위 왕성 룬","Greater Robust Rune"],"greater-adept-rune":["Metadata/Items/SoulCores/RuneDexterityGreater","상위 숙달 룬","Greater Adept Rune"],"greater-resolve-rune":["Metadata/Items/SoulCores/RuneIntelligenceGreater","상위 투지 룬","Greater Resolve Rune"],"greater-ward-rune":["Metadata/Items/SoulCores/RuneWard1Greater","상위 수호 룬","Greater Ward Rune"],"greater-charging-rune":["Metadata/Items/SoulCores/RuneWard2Greater","상위 충전 룬","Greater Charging Rune"],"perfect-desert-rune":["Metadata/Items/SoulCores/RuneFirePerfect","완벽한 사막 룬","Perfect Desert Rune"],"perfect-glacial-rune":["Metadata/Items/SoulCores/RuneColdPerfect","완벽한 빙하 룬","Perfect Glacial Rune"],"perfect-storm-rune":["Metadata/Items/SoulCores/RuneLightningPerfect","완벽한 폭풍 룬","Perfect Storm Rune"],"perfect-iron-rune":["Metadata/Items/SoulCores/RuneEnhancePerfect","완벽한 철 룬","Perfect Iron Rune"],"perfect-body-rune":["Metadata/Items/SoulCores/RuneLifePerfect","완벽한 육신 룬","Perfect Body Rune"],"perfect-mind-rune":["Metadata/Items/SoulCores/RuneManaPerfect","완벽한 정신 룬","Perfect Mind Rune"],"perfect-rebirth-rune":["Metadata/Items/SoulCores/RuneLifeRecoveryPerfect","완벽한 부활 룬","Perfect Rebirth Rune"],"perfect-inspiration-rune":["Metadata/Items/SoulCores/RuneManaRecoveryPerfect","완벽한 영감 룬","Perfect Inspiration Rune"],"perfect-stone-rune":["Metadata/Items/SoulCores/RuneStunPerfect","완벽한 돌 룬","Perfect Stone Rune"],"perfect-vision-rune":["Metadata/Items/SoulCores/RuneAccuracyPerfect","완벽한 환영 룬","Perfect Vision Rune"],"perfect-robust-rune":["Metadata/Items/SoulCores/RuneStrengthPerfect","완벽한 왕성한 룬","Perfect Robust Rune"],"perfect-adept-rune":["Metadata/Items/SoulCores/RuneDexterityPerfect","완벽한 숙달 룬","Perfect Adept Rune"],"perfect-resolve-rune":["Metadata/Items/SoulCores/RuneIntelligencePerfect","완벽한 투지 룬","Perfect Resolve Rune"],"perfect-ward-rune":["Metadata/Items/SoulCores/RuneWard1Perfect","완벽한 수호 룬","Perfect Ward Rune"],"perfect-charging-rune":["Metadata/Items/SoulCores/RuneWard2Perfect","완벽한 충전 룬","Perfect Charging Rune"],"greater-rune-of-leadership":["Metadata/Items/SoulCores/RuneSpecial1","통솔의 상위 룬","Greater Rune of Leadership"],"greater-rune-of-tithing":["Metadata/Items/SoulCores/RuneSpecial2","십일조의 상위 룬","Greater Rune of Tithing"],"greater-rune-of-alacrity":["Metadata/Items/SoulCores/RuneSpecial3","기민성의 상위 룬","Greater Rune of Alacrity"],"greater-rune-of-nobility":["Metadata/Items/SoulCores/RuneSpecial4","고결성의 상위 룬","Greater Rune of Nobility"],"hedgewitch-assandras-rune-of-wisdom":["Metadata/Items/SoulCores/RuneSpecial5","산울마녀 아산드라의 지혜의 룬","Hedgewitch Assandra's Rune of Wisdom"],"saqawals-rune-of-the-sky":["Metadata/Items/SoulCores/RuneSpecial6","사카왈의 하늘의 룬","Saqawal's Rune of the Sky"],"fenumus-rune-of-agony":["Metadata/Items/SoulCores/RuneSpecial7","페누무스의 괴로움의 룬","Fenumus' Rune of Agony"],"farruls-rune-of-grace":["Metadata/Items/SoulCores/RuneSpecial8","페룰의 은총의 룬","Farrul's Rune of Grace"],"farruls-rune-of-the-chase":["Metadata/Items/SoulCores/RuneSpecial9","페룰의 추격의 룬","Farrul's Rune of the Chase"],"craiceanns-rune-of-warding":["Metadata/Items/SoulCores/RuneSpecial10","크라칸의 수호의 룬","Craiceann's Rune of Warding"],"saqawals-rune-of-memory":["Metadata/Items/SoulCores/RuneSpecial11","사카왈의 기억의 룬","Saqawal's Rune of Memory"],"saqawals-rune-of-erosion":["Metadata/Items/SoulCores/RuneSpecial12","사카왈의 침식의 룬","Saqawal's Rune of Erosion"],"farruls-rune-of-the-hunt":["Metadata/Items/SoulCores/RuneSpecial13","페룰의 사냥의 룬","Farrul's Rune of the Hunt"],"craiceanns-rune-of-recovery":["Metadata/Items/SoulCores/RuneSpecial14","크라칸의 회복의 룬","Craiceann's Rune of Recovery"],"courtesan-mannans-rune-of-cruelty":["Metadata/Items/SoulCores/RuneSpecial15","매춘부 마난의 잔혹의 룬","Courtesan Mannan's Rune of Cruelty"],"thane-grannells-rune-of-mastery":["Metadata/Items/SoulCores/RuneSpecial16","테인 그라넬의 숙련의 룬","Thane Grannell's Rune of Mastery"],"fenumus-rune-of-spinning":["Metadata/Items/SoulCores/RuneSpecial17","페누무스의 회전의 룬","Fenumus' Rune of Spinning"],"countess-seskes-rune-of-archery":["Metadata/Items/SoulCores/RuneSpecial18","세스케 백작 부인의 궁술의 룬","Countess Seske's Rune of Archery"],"thane-girts-rune-of-wildness":["Metadata/Items/SoulCores/RuneSpecial19","테인 거트의 야생의 룬","Thane Girt's Rune of Wildness"],"fenumus-rune-of-draining":["Metadata/Items/SoulCores/RuneSpecial20","페누무스의 고갈의 룬","Fenumus' Rune of Draining"],"thane-myrks-rune-of-summer":["Metadata/Items/SoulCores/RuneSpecial21","테인 머크의 여름의 룬","Thane Myrk's Rune of Summer"],"lady-hestras-rune-of-winter":["Metadata/Items/SoulCores/RuneSpecial22","헤스트라 부인의 겨울의 룬","Lady Hestra's Rune of Winter"],"thane-lelds-rune-of-spring":["Metadata/Items/SoulCores/RuneSpecial23","테인 렐드의 봄의 룬","Thane Leld's Rune of Spring"],"the-greatwolfs-rune-of-claws":["Metadata/Items/SoulCores/RuneSpecial24","위대한 늑대의 발톱의 룬","The Greatwolf's Rune of Claws"],"the-greatwolfs-rune-of-willpower":["Metadata/Items/SoulCores/RuneSpecial25","위대한 늑대의 의지의 룬","The Greatwolf's Rune of Willpower"],"rune-of-vitality":["Metadata/Items/SoulCores/RuneOfTheAncients14","활력의 룬","Rune of Vitality"],"rune-of-the-hunt":["Metadata/Items/SoulCores/RuneOfTheAncients15","사냥의 룬","Rune of the Hunt"],"rune-of-acrobatics":["Metadata/Items/SoulCores/RuneOfTheAncients16","해방의 룬","Rune of Liberation"],"rune-of-culmination":["Metadata/Items/SoulCores/RuneOfTheAncients17","고조의 룬","Rune of Culmination"],"rune-of-renown":["Metadata/Items/SoulCores/RuneOfTheAncients18","명성의 룬","Rune of Renown"],"rune-of-accumulation":["Metadata/Items/SoulCores/RuneOfTheAncients19","축적의 룬","Rune of Accumulation"],"rune-of-foundations":["Metadata/Items/SoulCores/RuneOfTheAncients20","기초의 룬","Rune of Foundations"],"rune-of-the-prism":["Metadata/Items/SoulCores/RuneOfTheAncients21","분광기의 룬","Rune of the Prism"],"rune-of-the-blossom":["Metadata/Items/SoulCores/RuneOfTheAncients22","만개의 룬","Rune of the Blossom"],"rune-of-consistency":["Metadata/Items/SoulCores/RuneOfTheAncients23","일관성의 룬","Rune of Consistency"],"rune-of-reach":["Metadata/Items/SoulCores/RuneOfTheAncients24","범위의 룬","Rune of Reach"],"rune-of-vital-flame":["Metadata/Items/SoulCores/RuneOfTheAncients25","활력 불길의 룬","Rune of Vital Flame"],"rune-of-confrontation":["Metadata/Items/SoulCores/RuneOfTheAncients26","대적의 룬","Rune of Confrontation"],"ancient-rune-of-extraction":["Metadata/Items/SoulCores/RuneOfTheAncients27","추출의 고대 룬","Ancient Rune of Extraction"],"ancient-rune-of-blades":["Metadata/Items/SoulCores/RuneOfTheAncients28","칼날의 고대 룬","Ancient Rune of Blades"],"ancient-rune-of-mechanism":["Metadata/Items/SoulCores/RuneOfTheAncients29","기계 장치의 고대 룬","Ancient Rune of Mechanism"],"masterwork-rune":["Metadata/Items/SoulCores/RuneUpgrade","일품 룬","Masterwork Rune"],"passion-of-aldur":["Metadata/Items/SoulCores/RuneConvertFire","알두르의 열정","Passion of Aldur"],"breath-of-aldur":["Metadata/Items/SoulCores/RuneConvertCold","알두르의 숨결","Breath of Aldur"],"ire-of-aldur":["Metadata/Items/SoulCores/RuneConvertLightning","알두르의 노여움","Ire of Aldur"],"betrayal-of-aldur":["Metadata/Items/SoulCores/RuneConvertChaos","알두르의 배신","Betrayal of Aldur"],"serles-triumph":["Metadata/Items/SoulCores/RuneWarpingAdditionalSuffix","세를의 승리","Serle's Triumph"],"cadigans-epiphany":["Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket","캐디건의 통찰","Cadigan's Epiphany"],"astrids-creativity":["Metadata/Items/SoulCores/RuneWarpingAdditionalCraftedMod","아스트리드의 창의성","Astrid's Creativity"],"uhtreds-sidereus":["Metadata/Items/SoulCores/RuneWarpingTimeInfluence","우트레드의 성좌","Uhtred's Sidereus"],"kolrs-hunt":["Metadata/Items/SoulCores/RuneWarpingMarksmanInfluence","콜르의 사냥","Kolr's Hunt"],"voranas-carnage":["Metadata/Items/SoulCores/RuneWarpingBerserkerInfluence","보라나의 학살","Vorana's Carnage"],"thruds-might":["Metadata/Items/SoulCores/RuneWarpingDestructionInfluence","스루드의 완력","Thrud's Might"],"medveds-tending":["Metadata/Items/SoulCores/RuneWarpingSoulInfluence","메드베드의 보살핌","Medved's Tending"],"katlas-gloom":["Metadata/Items/SoulCores/RuneWarpingDecayInfluence","카틀라의 순흑","Katla's Gloom"],"aldurs-legacy":["Metadata/Items/SoulCores/RuneWarpingOlrothsLegacy","알두르의 유산","Aldur's Legacy"],"warding-rune-of-reinforcement":["Metadata/Items/SoulCores/RuneWardSpecial1","보강의 수호하는 룬","Warding Rune of Reinforcement"],"warding-rune-of-protection":["Metadata/Items/SoulCores/RuneWardSpecial2","보호의 수호하는 룬","Warding Rune of Protection"],"warding-rune-of-disintegration":["Metadata/Items/SoulCores/RuneWardSpecial3","분해의 수호하는 룬","Warding Rune of Disintegration"],"warding-rune-of-desperation":["Metadata/Items/SoulCores/RuneWardSpecial4","필사의 수호하는 룬","Warding Rune of Desperation"],"warding-rune-of-symbiosis":["Metadata/Items/SoulCores/RuneWardSpecial8","공생의 수호하는 룬","Warding Rune of Symbiosis"],"warding-rune-of-courage":["Metadata/Items/SoulCores/RuneWardSpecial9","용기의 수호하는 룬","Warding Rune of Courage"],"warding-rune-of-stability":["Metadata/Items/SoulCores/RuneWardSpecial10","안정성의 수호하는 룬","Warding Rune of Stability"],"warding-rune-of-glancing":["Metadata/Items/SoulCores/RuneWardSpecial13","튕김의 수호하는 룬","Warding Rune of Glancing"],"warding-rune-of-heart":["Metadata/Items/SoulCores/RuneWardSpecial14","심장의 수호하는 룬","Warding Rune of Heart"],"warding-rune-of-nourishment":["Metadata/Items/SoulCores/RuneWardSpecial15","자양분의 수호하는 룬","Warding Rune of Nourishment"],"warding-rune-of-annihilation":["Metadata/Items/SoulCores/RuneWardSpecial16","전멸의 수호하는 룬","Warding Rune of Annihilation"],"warding-rune-of-armature":["Metadata/Items/SoulCores/RuneWardSpecial18","골조의 수호하는 룬","Warding Rune of Armature"],"warding-rune-of-obsession":["Metadata/Items/SoulCores/RuneWardSpecial19","집착의 수호하는 룬","Warding Rune of Obsession"],"warding-rune-of-equinox":["Metadata/Items/SoulCores/RuneWardSpecial20","지점의 수호하는 룬","Warding Rune of Equinox"],"warding-rune-of-salvaging":["Metadata/Items/SoulCores/RuneWardSpecial21","분해의 수호하는 룬","Warding Rune of Salvaging"],"warding-rune-of-bodyguards":["Metadata/Items/SoulCores/RuneWardSpecial23","호위병의 수호하는 룬","Warding Rune of Bodyguards"],"warding-rune-of-hollowing":["Metadata/Items/SoulCores/RuneWardSpecial24","공동화의 수호하는 룬","Warding Rune of Hollowing"],"ancient-rune-of-splinters":["Metadata/Items/SoulCores/RuneOfTheAncients1","파편의 고대 룬","Ancient Rune of Splinters"],"ancient-rune-of-dueling":["Metadata/Items/SoulCores/RuneOfTheAncients2","결투의 고대 룬","Ancient Rune of Dueling"],"ancient-rune-of-the-titan":["Metadata/Items/SoulCores/RuneOfTheAncients3","거신의 고대 룬","Ancient Rune of the Titan"],"ancient-rune-of-shattering":["Metadata/Items/SoulCores/RuneOfTheAncients4","산산조각의 고대 룬","Ancient Rune of Shattering"],"ancient-rune-of-prowess":["Metadata/Items/SoulCores/RuneOfTheAncients5","기량의 고대 룬","Ancient Rune of Prowess"],"ancient-rune-of-control":["Metadata/Items/SoulCores/RuneOfTheAncients6","통제의 고대 룬","Ancient Rune of Control"],"ancient-rune-of-discovery":["Metadata/Items/SoulCores/RuneOfTheAncients7","발견의 고대 룬","Ancient Rune of Discovery"],"ancient-rune-of-decay":["Metadata/Items/SoulCores/RuneOfTheAncients8","부패의 고대 룬","Ancient Rune of Decay"],"ancient-rune-of-witchcraft":["Metadata/Items/SoulCores/RuneOfTheAncients9","마술의 고대 룬","Ancient Rune of Witchcraft"],"ancient-rune-of-the-horde":["Metadata/Items/SoulCores/RuneOfTheAncients10","떼의 고대 룬","Ancient Rune of the Horde"],"ancient-rune-of-animosity":["Metadata/Items/SoulCores/RuneOfTheAncients11","적대감의 고대 룬","Ancient Rune of Animosity"],"ancient-rune-of-detonation":["Metadata/Items/SoulCores/RuneOfTheAncients12","기폭의 고대 룬","Ancient Rune of Detonation"],"ancient-rune-of-retaliation":["Metadata/Items/SoulCores/RuneOfTheAncients13","보복의 고대 룬","Ancient Rune of Retaliation"],"expedition-logbook":["Metadata/Items/Expedition/Expedition2Logbook","탐험 일지","Expedition Logbook"],"aldurs-saga":["Metadata/Items/Expedition/Expedition2LogbookSpecial","알두르의 영웅담","Aldur's Saga"],"medveds-saga":["Metadata/Items/Expedition/Expedition2LogbookMedved","메드베드의 영웅담","Medved's Saga"],"voranas-saga":["Metadata/Items/Expedition/Expedition2LogbookVorana","보라나의 영웅담","Vorana's Saga"],"uhtreds-saga":["Metadata/Items/Expedition/Expedition2LogbookUhtred","우트레드의 영웅담","Uhtred's Saga"],"olroths-saga":["Metadata/Items/Expedition/Expedition2LogbookOlroth","올로스의 영웅담","Olroth's Saga"],"blazing-flux":["Metadata/Items/Currency/CurrencyArcaneFluxFire","맹렬한 유동체","Blazing Flux"],"chilling-flux":["Metadata/Items/Currency/CurrencyArcaneFluxCold","오싹한 유동체","Chilling Flux"],"crackling-flux":["Metadata/Items/Currency/CurrencyArcaneFluxLightning","치직대는 유동체","Crackling Flux"],"void-flux":["Metadata/Items/Currency/CurrencyArcaneFluxChaos","공허 유동체","Void Flux"],"thaumaturgic-flux-8":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel8","마석학 유동체 (8레벨)","Thaumaturgic Flux (Level 8)"],"thaumaturgic-flux-9":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel9","마석학 유동체 (9레벨)","Thaumaturgic Flux (Level 9)"],"thaumaturgic-flux-10":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel10","마석학 유동체 (10레벨)","Thaumaturgic Flux (Level 10)"],"thaumaturgic-flux-11":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel11","마석학 유동체 (11레벨)","Thaumaturgic Flux (Level 11)"],"thaumaturgic-flux-12":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel12","마석학 유동체 (12레벨)","Thaumaturgic Flux (Level 12)"],"thaumaturgic-flux-13":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel13","마석학 유동체 (13레벨)","Thaumaturgic Flux (Level 13)"],"thaumaturgic-flux-14":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel14","마석학 유동체 (14레벨)","Thaumaturgic Flux (Level 14)"],"thaumaturgic-flux-15":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel15","마석학 유동체 (15레벨)","Thaumaturgic Flux (Level 15)"],"thaumaturgic-flux-16":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel16","마석학 유동체 (16레벨)","Thaumaturgic Flux (Level 16)"],"thaumaturgic-flux-17":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel17","마석학 유동체 (17레벨)","Thaumaturgic Flux (Level 17)"],"thaumaturgic-flux-18":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel18","마석학 유동체 (18레벨)","Thaumaturgic Flux (Level 18)"],"thaumaturgic-flux-19":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel19","마석학 유동체 (19레벨)","Thaumaturgic Flux (Level 19)"],"thaumaturgic-flux-20":["Metadata/Items/Currency/CurrencySetKalguuranSkillGemLevel20","마석학 유동체 (20레벨)","Thaumaturgic Flux (Level 20)"],"perfect-flux":["Metadata/Items/Currency/CurrencyUpgradeInherentTo20","완벽한 유동체","Perfect Flux"],"emergent-vigour":["Metadata/Items/SoulCores/EmergentVigour","발현된 활력","Emergent Vigour"],"emergent-possibility":["Metadata/Items/SoulCores/EmergentPossibility","발현된 가능성","Emergent Possibility"],"emergent-protection":["Metadata/Items/SoulCores/EmergentProtection","발현된 보호","Emergent Protection"],"emergent-instinct":["Metadata/Items/SoulCores/EmergentInstinct","발현된 본능","Emergent Instinct"],"carved-cunning":["Metadata/Items/SoulCores/CarvedCunning","조각된 교활함","Carved Cunning"],"carved-majesty":["Metadata/Items/SoulCores/CarvedMajesty","조각된 위엄","Carved Majesty"],"carved-mischief":["Metadata/Items/SoulCores/CarvedMischief","조각된 장난기","Carved Mischief"],"carved-tenacity":["Metadata/Items/SoulCores/CarvedTenacity","조각된 참을성","Carved Tenacity"],"architects-orb":["Metadata/Items/Currency/CurrencyIncursionDoubleCorrupt","건축가의 오브","Architect's Orb"],"crystallised-corruption":["Metadata/Items/Currency/CurrencyIncursionDoubleCorruptGem","결정화된 타락","Crystallised Corruption"],"core-destabiliser":["Metadata/Items/Currency/CurrencyIncursionModifySoulCore","핵 불안정화기","Core Destabiliser"],"ancient-infuser":["Metadata/Items/Currency/CurrencyIncursionCorruptTablet","고대 주입기","Ancient Infuser"],"vaal-cultivation-orb":["Metadata/Items/Currency/CurrencyIncursionMutateUnique","바알 함양 오브","Vaal Cultivation Orb"],"yaomacs-orb-of-sacrifice":["Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantWeapon","야오맥의 희생의 오브","Yaomac's Orb of Sacrifice"],"kopecs-orb-of-sacrifice":["Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantArmour","코펙의 희생의 오브","Kopec's Orb of Sacrifice"],"kamasas-orb-of-sacrifice":["Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantJewellery","카마사의 희생의 오브","Kamasa's Orb of Sacrifice"],"yuguls-orb-of-sacrifice":["Metadata/Items/Currency/CurrencyIncursionMutateCorruptionEnchantJewel","유굴의 희생의 오브","Yugul's Orb of Sacrifice"],"vaal-armourers-infuser":["Metadata/Items/Currency/CurrencyIncursionWeaponOrArmourQualityHigh","바알 방어구 장인의 주입기","Vaal Armourer's Infuser"],"vaal-blacksmiths-infuser":["Metadata/Items/Currency/CurrencyIncursionMartialWeaponQuality","바알 대장장이의 주입기","Vaal Blacksmith's Infuser"],"vaal-arcanists-infuser":["Metadata/Items/Currency/CurrencyIncursionCasterWeaponQuality","바알 신비학자의 주입기","Vaal Arcanist's Infuser"],"vaal-catalysing-infuser":["Metadata/Items/Currency/CurrencyIncursionJewelleryQuality","바알 촉진시키는 주입기","Vaal Catalysing Infuser"],"orb-of-extraction":["Metadata/Items/Currency/CurrencyIncursionExtractAllSocketablesCurrency","추출의 오브","Orb of Extraction"],"vaal-siphoner":["Metadata/Items/Currency/CurrencyIncursionVaalIncubator","바알 착취기","Vaal Siphoner"],"guatelitzis-thesis":["Metadata/Items/SoulCores/ThesisOfBlood","과텔리치의 명제","Guatelitzi's Thesis"],"citaqualotls-thesis":["Metadata/Items/SoulCores/ThesisOfSacrifice","시타콰로틀의 명제","Citaqualotl's Thesis"],"jiquanis-thesis":["Metadata/Items/SoulCores/ThesisOfSouls","지콰니의 명제","Jiquani's Thesis"],"quipolatls-thesis":["Metadata/Items/SoulCores/ThesisOfExperiments","퀴폴라틀의 명제","Quipolatl's Thesis"],"soul-core-of-tacati":["Metadata/Items/SoulCores/SoulCoreChaos","타카티의 영혼 핵","Soul Core of Tacati"],"soul-core-of-opiloti":["Metadata/Items/SoulCores/SoulCoreBleed","오필로티의 영혼 핵","Soul Core of Opiloti"],"soul-core-of-jiquani":["Metadata/Items/SoulCores/SoulCoreMaxLife","지콰니의 영혼 핵","Soul Core of Jiquani"],"soul-core-of-zalatl":["Metadata/Items/SoulCores/SoulCoreMaxMana","잘라틀의 영혼 핵","Soul Core of Zalatl"],"soul-core-of-citaqualotl":["Metadata/Items/SoulCores/SoulCoreEnlighten","시타콰로틀의 영혼 핵","Soul Core of Citaqualotl"],"soul-core-of-puhuarte":["Metadata/Items/SoulCores/SoulCoreIgnite","푸후알테의 영혼 핵","Soul Core of Puhuarte"],"soul-core-of-tzamoto":["Metadata/Items/SoulCores/SoulCoreFreeze","자모토의 영혼 핵","Soul Core of Tzamoto"],"soul-core-of-xopec":["Metadata/Items/SoulCores/SoulCoreShock","조펙의 영혼 핵","Soul Core of Xopec"],"soul-core-of-azcapa":["Metadata/Items/SoulCores/SoulCoreLight","아즈카파의 영혼 핵","Soul Core of Azcapa"],"soul-core-of-topotante":["Metadata/Items/SoulCores/SoulCoreElemental","토포탄테의 영혼 핵","Soul Core of Topotante"],"soul-core-of-quipolatl":["Metadata/Items/SoulCores/SoulCoreSpeed","퀴폴라틀의 영혼 핵","Soul Core of Quipolatl"],"soul-core-of-ticaba":["Metadata/Items/SoulCores/SoulCoreCrit","티카바의 영혼 핵","Soul Core of Ticaba"],"soul-core-of-atmohua":["Metadata/Items/SoulCores/SoulCoreStrength","앗모후아의 영혼 핵","Soul Core of Atmohua"],"soul-core-of-cholotl":["Metadata/Items/SoulCores/SoulCoreDexterity","촐로틀의 영혼 핵","Soul Core of Cholotl"],"soul-core-of-zantipi":["Metadata/Items/SoulCores/SoulCoreIntelligence","잔티피의 영혼 핵","Soul Core of Zantipi"],"hayoxis-soul-core-of-heatproofing":["Metadata/Items/SoulCores/SoulCoreSpecial1","하욕시의 내열의 영혼 핵","Hayoxi's Soul Core of Heatproofing"],"zalatls-soul-core-of-insulation":["Metadata/Items/SoulCores/SoulCoreSpecial2","잘라틀의 절연의 영혼 핵","Zalatl's Soul Core of Insulation"],"topotantes-soul-core-of-dampening":["Metadata/Items/SoulCores/SoulCoreSpecial3","토포탄테의 완화의 영혼 핵","Topotante's Soul Core of Dampening"],"atmohuas-soul-core-of-retreat":["Metadata/Items/SoulCores/SoulCoreSpecial4","앗모후아의 후퇴의 영혼 핵","Atmohua's Soul Core of Retreat"],"quipolatls-soul-core-of-flow":["Metadata/Items/SoulCores/SoulCoreSpecial5","퀴폴라틀의 흐름의 영혼 핵","Quipolatl's Soul Core of Flow"],"tzamotos-soul-core-of-ferocity":["Metadata/Items/SoulCores/SoulCoreSpecial6","자모토의 흉포함의 영혼 핵","Tzamoto's Soul Core of Ferocity"],"uromotis-soul-core-of-attenuation":["Metadata/Items/SoulCores/SoulCoreSpecial7","우로모티의 감쇠의 영혼 핵","Uromoti's Soul Core of Attenuation"],"opilotis-soul-core-of-assault":["Metadata/Items/SoulCores/SoulCoreSpecial8","오필로티의 맹공의 영혼 핵","Opiloti's Soul Core of Assault"],"guatelitzis-soul-core-of-endurance":["Metadata/Items/SoulCores/SoulCoreSpecial9","과텔리치의 인내의 영혼 핵","Guatelitzi's Soul Core of Endurance"],"xopecs-soul-core-of-power":["Metadata/Items/SoulCores/SoulCoreSpecial10","조펙의 힘의 영혼 핵","Xopec's Soul Core of Power"],"estazuntis-soul-core-of-convalescence":["Metadata/Items/SoulCores/SoulCoreSpecial11","에스타준티의 요양의 영혼 핵","Estazunti's Soul Core of Convalescence"],"tacatis-soul-core-of-affliction":["Metadata/Items/SoulCores/SoulCoreSpecial12","타카티의 수난의 영혼 핵","Tacati's Soul Core of Affliction"],"cholotls-soul-core-of-war":["Metadata/Items/SoulCores/SoulCoreSpecial13","촐로틀의 전쟁의 영혼 핵","Cholotl's Soul Core of War"],"citaqualotls-soul-core-of-foulness":["Metadata/Items/SoulCores/SoulCoreSpecial14","시타콰로틀의 부정의 영혼 핵","Citaqualotl's Soul Core of Foulness"],"xipocados-soul-core-of-dominion":["Metadata/Items/SoulCores/SoulCoreSpecial15","지포카도의 지배의 영혼 핵","Xipocado's Soul Core of Dominion"],"jiquanis-soul-core-of-automation":["Metadata/Items/SoulCores/SoulCoreSpecial16","지콰니의 자동화 영혼 핵","Jiquani's Soul Core of Automation"],"jiquanis-soul-core-of-malediction":["Metadata/Items/SoulCores/SoulCoreSpecial17","지콰니의 악담 영혼 핵","Jiquani's Soul Core of Malediction"],"jiquanis-soul-core-of-targeting":["Metadata/Items/SoulCores/SoulCoreSpecial18","지콰니의 대상 지정 영혼 핵","Jiquani's Soul Core of Targeting"],"jiquanis-soul-core-of-rallying":["Metadata/Items/SoulCores/SoulCoreSpecial19","지콰니의 재집결 영혼 핵","Jiquani's Soul Core of Rallying"],"jiquanis-soul-core-of-radiance":["Metadata/Items/SoulCores/SoulCoreSpecial20","지콰니의 광휘 영혼 핵","Jiquani's Soul Core of Radiance"],"jiquanis-soul-core-of-severing":["Metadata/Items/SoulCores/SoulCoreSpecial21","지콰니의 단절 영혼 핵","Jiquani's Soul Core of Severing"],"jiquanis-soul-core-of-rippling":["Metadata/Items/SoulCores/SoulCoreSpecial22","지콰니의 물결 영혼 핵","Jiquani's Soul Core of Rippling"],"jiquanis-soul-core-of-quaking":["Metadata/Items/SoulCores/SoulCoreSpecial23","지콰니의 진동 영혼 핵","Jiquani's Soul Core of Quaking"],"jiquanis-soul-core-of-munitions":["Metadata/Items/SoulCores/SoulCoreSpecial24","지콰니의 군수품 영혼 핵","Jiquani's Soul Core of Munitions"],"jiquanis-soul-core-of-snares":["Metadata/Items/SoulCores/SoulCoreSpecial25","지콰니의 올가미 영혼 핵","Jiquani's Soul Core of Snares"],"jiquanis-soul-core-of-abundance":["Metadata/Items/SoulCores/SoulCoreSpecial26","지콰니의 풍부 영혼 핵","Jiquani's Soul Core of Abundance"],"jiquanis-soul-core-of-squalls":["Metadata/Items/SoulCores/SoulCoreSpecial27","지콰니의 돌풍 영혼 핵","Jiquani's Soul Core of Squalls"],"jiquanis-soul-core-of-thundering":["Metadata/Items/SoulCores/SoulCoreSpecial28","지콰니의 천둥 영혼 핵","Jiquani's Soul Core of Thundering"],"atziris-soul-core-of-devotion":["Metadata/Items/SoulCores/SoulCoreSpecial29","앗지리의 헌신 영혼 핵","Atziri's Soul Core of Devotion"],"atziris-soul-core-of-vitality":["Metadata/Items/SoulCores/SoulCoreSpecial30","앗지리의 활력 영혼 핵","Atziri's Soul Core of Vitality"],"atziris-soul-core-of-alacrity":["Metadata/Items/SoulCores/SoulCoreSpecial31","앗지리의 기민성 영혼 핵","Atziri's Soul Core of Alacrity"],"atziris-soul-core-of-inoculation":["Metadata/Items/SoulCores/SoulCoreSpecial32","앗지리의 접종 영혼 핵","Atziri's Soul Core of Inoculation"],"simulacrum-splinter":["Metadata/Items/Currency/CurrencyAfflictionShard","복제된 영토 파편","Simulacrum Splinter"],"simulacrum":["Metadata/Items/MapFragments/CurrencyAfflictionFragment","복제된 영토","Simulacrum"],"diluted-liquid-ire":["Metadata/Items/Currency/DistilledEmotion1","희석된 액체 진노","Diluted Liquid Ire"],"diluted-liquid-guilt":["Metadata/Items/Currency/DistilledEmotion2","희석된 액체 죄책감","Diluted Liquid Guilt"],"diluted-liquid-greed":["Metadata/Items/Currency/DistilledEmotion3","희석된 액체 탐욕","Diluted Liquid Greed"],"liquid-paranoia":["Metadata/Items/Currency/DistilledEmotion4","액체 집착","Liquid Paranoia"],"liquid-envy":["Metadata/Items/Currency/DistilledEmotion5","액체 선망","Liquid Envy"],"liquid-disgust":["Metadata/Items/Currency/DistilledEmotion6","액체 혐오","Liquid Disgust"],"liquid-despair":["Metadata/Items/Currency/DistilledEmotion7","액체 절망","Liquid Despair"],"concentrated-liquid-fear":["Metadata/Items/Currency/DistilledEmotion8","농축된 액체 두려움","Concentrated Liquid Fear"],"concentrated-liquid-suffering":["Metadata/Items/Currency/DistilledEmotion9","농축된 액체 고통","Concentrated Liquid Suffering"],"concentrated-liquid-isolation":["Metadata/Items/Currency/DistilledEmotion10","농축된 액체 고립","Concentrated Liquid Isolation"],"potent-liquid-melancholy":["Metadata/Items/Currency/EndgameDistilledEmotion1","위력적인 액체 우울","Potent Liquid Melancholy"],"potent-liquid-ferocity":["Metadata/Items/Currency/EndgameDistilledEmotion2","위력적인 액체 흉포함","Potent Liquid Ferocity"],"potent-liquid-contempt":["Metadata/Items/Currency/EndgameDistilledEmotion3","위력적인 액체 경멸","Potent Liquid Contempt"],"ancient-potent-liquid-melancholy":["Metadata/Items/Currency/EndgameDistilledEmotionTimeLost1","고대 위력적인 액체 우울","Ancient Potent Liquid Melancholy"],"ancient-potent-liquid-ferocity":["Metadata/Items/Currency/EndgameDistilledEmotionTimeLost2","고대 위력적인 액체 흉포함","Ancient Potent Liquid Ferocity"],"ancient-potent-liquid-contempt":["Metadata/Items/Currency/EndgameDistilledEmotionTimeLost3","고대 위력적인 액체 경멸","Ancient Potent Liquid Contempt"],"ancient-diluted-liquid-ire":["Metadata/Items/Currency/DistilledEmotionTimeLost1","고대 희석된 액체 진노","Ancient Diluted Liquid Ire"],"ancient-diluted-liquid-guilt":["Metadata/Items/Currency/DistilledEmotionTimeLost2","고대 희석된 액체 죄책감","Ancient Diluted Liquid Guilt"],"ancient-diluted-liquid-greed":["Metadata/Items/Currency/DistilledEmotionTimeLost3","고대 희석된 액체 탐욕","Ancient Diluted Liquid Greed"],"ancient-liquid-paranoia":["Metadata/Items/Currency/DistilledEmotionTimeLost4","고대 액체 집착","Ancient Liquid Paranoia"],"ancient-liquid-envy":["Metadata/Items/Currency/DistilledEmotionTimeLost5","고대 액체 선망","Ancient Liquid Envy"],"ancient-liquid-disgust":["Metadata/Items/Currency/DistilledEmotionTimeLost6","고대 액체 혐오","Ancient Liquid Disgust"],"ancient-liquid-despair":["Metadata/Items/Currency/DistilledEmotionTimeLost7","고대 액체 절망","Ancient Liquid Despair"],"ancient-concentrated-liquid-fear":["Metadata/Items/Currency/DistilledEmotionTimeLost8","고대 농축된 액체 두려움","Ancient Concentrated Liquid Fear"],"ancient-concentrated-liquid-suffering":["Metadata/Items/Currency/DistilledEmotionTimeLost9","고대 농축된 액체 고통","Ancient Concentrated Liquid Suffering"],"ancient-concentrated-liquid-isolation":["Metadata/Items/Currency/DistilledEmotionTimeLost10","고대 농축된 액체 고립","Ancient Concentrated Liquid Isolation"],"breach-splinter":["Metadata/Items/Currency/CurrencyBreachShard","균열 파편","Breach Splinter"],"breachstone":["Metadata/Items/MapFragments/CurrencyBreachFragment","균열석","Breachstone"],"flesh-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityLife","육체 기폭제","Flesh Catalyst"],"neural-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityMana","신경 기폭제","Neural Catalyst"],"carapace-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityDefences","갑각 기폭제","Carapace Catalyst"],"uul-netols-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityPhysical","울네톨의 기폭제","Uul-Netol's Catalyst"],"xophs-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityFire","조프의 기폭제","Xoph's Catalyst"],"tuls-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityCold","툴의 기폭제","Tul's Catalyst"],"eshs-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityLightning","에쉬의 기폭제","Esh's Catalyst"],"chayulas-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityChaos","차율라의 기폭제","Chayula's Catalyst"],"reaver-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityAttack","강탈자 기폭제","Reaver Catalyst"],"sibilant-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityCaster","쇳소리 기폭제","Sibilant Catalyst"],"skittering-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualitySpeed","달리는 기폭제","Skittering Catalyst"],"adaptive-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityAttribute","적응형 기폭제","Adaptive Catalyst"],"necrotic-catalyst":["Metadata/Items/Currency/CurrencyJewelleryQualityMinion","괴사의 기폭제","Necrotic Catalyst"],"refined-flesh-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityLife","제련된 육체 기폭제","Refined Flesh Catalyst"],"refined-neural-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityMana","제련된 신경 기폭제","Refined Neural Catalyst"],"refined-carapace-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityDefences","제련된 갑각 기폭제","Refined Carapace Catalyst"],"refined-uul-netols-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityPhysical","제련된 울네톨의 기폭제","Refined Uul-Netol's Catalyst"],"refined-xophs-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityFire","제련된 조프의 기폭제","Refined Xoph's Catalyst"],"refined-tuls-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityCold","제련된 툴의 기폭제","Refined Tul's Catalyst"],"refined-eshs-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityLightning","제련된 에쉬의 기폭제","Refined Esh's Catalyst"],"refined-chayulas-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityChaos","제련된 차율라의 기폭제","Refined Chayula's Catalyst"],"refined-reaver-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityAttack","제련된 강탈자 기폭제","Refined Reaver Catalyst"],"refined-sibilant-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityCaster","제련된 쇳소리 기폭제","Refined Sibilant Catalyst"],"refined-skittering-catalyst":["Metadata/Items/Currency/CurrencyJewelQualitySpeed","제련된 달리는 기폭제","Refined Skittering Catalyst"],"refined-adaptive-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityAttribute","제련된 적응형 기폭제","Refined Adaptive Catalyst"],"refined-necrotic-catalyst":["Metadata/Items/Currency/CurrencyJewelQualityMinion","제련된 괴사의 기폭제","Refined Necrotic Catalyst"],"an-audience-with-the-king":["Metadata/Items/MapFragments/CurrencyRitualBossFragment","왕 알현","An Audience with the King"],"call-of-the-shadows":["Metadata/Items/Pinnacle/RitualPinnacleEffigyPiece","그림자의 부름","Call of the Shadows"],"head-of-the-king":["Metadata/Items/Currency/Ritual/RitualPinnacleKey","왕의 머리","Head of the King"],"sacred-bloom":["Metadata/Items/MapFragments/CurrencyWildwoodFragment","신성한 꽃","Sacred Bloom"],"omen-of-refreshment":["Metadata/Items/Currency/OmenOnLowLifeRecoverCharges","원기 회복의 징조","Omen of Refreshment"],"omen-of-resurgence":["Metadata/Items/Currency/OmenOnLowLifeFullyHeal","재기의 징조","Omen of Resurgence"],"omen-of-amelioration":["Metadata/Items/Currency/OmenOnDeathPreventExpLoss","개량의 징조","Omen of Amelioration"],"omen-of-whittling":["Metadata/Items/Currency/OmenOnChaosLowestLevelMod","절사의 징조","Omen of Whittling"],"omen-of-sinistral-erasure":["Metadata/Items/Currency/OmenOnChaosPrefix","좌측 말소의 징조","Omen of Sinistral Erasure"],"omen-of-dextral-erasure":["Metadata/Items/Currency/OmenOnChaosSuffix","우측 말소의 징조","Omen of Dextral Erasure"],"omen-of-greater-exaltation":["Metadata/Items/Currency/OmenOnExaltAddTwoMods","상위 찬미의 징조","Omen of Greater Exaltation"],"omen-of-sinistral-exaltation":["Metadata/Items/Currency/OmenOnExaltAddPrefixes","좌측 찬미의 징조","Omen of Sinistral Exaltation"],"omen-of-dextral-exaltation":["Metadata/Items/Currency/OmenOnExaltAddSuffixes","우측 찬미의 징조","Omen of Dextral Exaltation"],"omen-of-sinistral-annulment":["Metadata/Items/Currency/OmenOnAnnulRemovePrefixes","좌측 소멸의 징조","Omen of Sinistral Annulment"],"omen-of-dextral-annulment":["Metadata/Items/Currency/OmenOnAnnulRemoveSuffixes","우측 소멸의 징조","Omen of Dextral Annulment"],"omen-of-answered-prayers":["Metadata/Items/Currency/OmenShrineAdditionalEffect","응답받은 기도의 징조","Omen of Answered Prayers"],"omen-of-the-hunt":["Metadata/Items/Currency/OmenTormentedMonsterReleased","사냥의 징조","Omen of the Hunt"],"omen-of-reinforcements":["Metadata/Items/Currency/OmenRogueExileSummonsPartyMember","보강의 징조","Omen of Reinforcements"],"omen-of-secret-compartments":["Metadata/Items/Currency/OmenStrongboxOpenableAgain","비밀 공간의 징조","Omen of Secret Compartments"],"omen-of-gambling":["Metadata/Items/Currency/OmenGambleNoGoldCost","도박의 징조","Omen of Gambling"],"omen-of-bartering":["Metadata/Items/Currency/OmenSellVendorRandomise","물물교환의 징조","Omen of Bartering"],"omen-of-the-blessed":["Metadata/Items/Currency/OmenOnDivineRerollImplicits","축복받은 자의 징조","Omen of the Blessed"],"omen-of-chaotic-rarity":["Metadata/Items/Currency/OmenOnChaosMapItemRarity","혼란스러운 희귀도의 징조","Omen of Chaotic Rarity"],"omen-of-chaotic-quantity":["Metadata/Items/Currency/OmenOnChaosMapPackSize","혼란스러운 수량의 징조","Omen of Chaotic Quantity"],"omen-of-chaotic-monsters":["Metadata/Items/Currency/OmenOnChaosMapMonsterRarity","혼란스러운 괴물의 징조","Omen of Chaotic Monsters"],"omen-of-chaotic-effectiveness":["Metadata/Items/Currency/OmenOnChaosMapMonsterEffectiveness","혼란스러운 효율의 징조","Omen of Chaotic Effectiveness"],"omen-of-chance":["Metadata/Items/Currency/OmenOnChanceNotDestroy","기회의 징조","Omen of Chance"],"omen-of-the-ancients":["Metadata/Items/Currency/OmenOnChanceAncientOrb","고대인의 징조","Omen of the Ancients"],"omen-of-sanctification":["Metadata/Items/Currency/OmenOnDivineSanctify","축성의 징조","Omen of Sanctification"],"omen-of-dextral-crystallisation":["Metadata/Items/Currency/OmenOnPerfectEssenceSuffix","우측 결정화의 징조","Omen of Dextral Crystallisation"],"omen-of-sinistral-crystallisation":["Metadata/Items/Currency/OmenOnPerfectEssencePrefix","좌측 결정화의 징조","Omen of Sinistral Crystallisation"],"omen-of-catalysing-exaltation":["Metadata/Items/Currency/OmenOnExaltConsumeQuality","촉진하는 찬미의 징조","Omen of Catalysing Exaltation"],"omen-of-abyssal-echoes":["Metadata/Items/Currency/OmenOnAbyssRerollOptions","심연의 메아리의 징조","Omen of Abyssal Echoes"],"omen-of-the-sovereign":["Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod1","군주의 징조","Omen of the Sovereign"],"omen-of-the-liege":["Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod2","군왕의 징조","Omen of the Liege"],"omen-of-the-blackblooded":["Metadata/Items/Currency/OmenOnAbyssGuarenteeLichTypeMod3","검은 피의 징조","Omen of the Blackblooded"],"omen-of-putrefaction":["Metadata/Items/Currency/OmenOnAbyssVeilAllAndCorrupt","부패의 징조","Omen of Putrefaction"],"omen-of-light":["Metadata/Items/Currency/OmenOnAnnulRemoveAbyssMod","빛의 징조","Omen of Light"],"omen-of-sinistral-necromancy":["Metadata/Items/Currency/OmenOnAbyssAddPrefixes","좌측 강령술의 징조","Omen of Sinistral Necromancy"],"omen-of-dextral-necromancy":["Metadata/Items/Currency/OmenOnAbyssAddSuffixes","우측 강령술의 징조","Omen of Dextral Necromancy"],"raven-touched-shard":["Metadata/Items/SoulCores/AugmentAnoint","큰까마귀의 손길에 닿은 파편","Raven-Touched Shard"],"bear-idol":["Metadata/Items/SoulCores/TalismanBear","곰 우상","Bear Idol"],"primate-idol":["Metadata/Items/SoulCores/TalismanMonkey","영장류 우상","Primate Idol"],"stag-idol":["Metadata/Items/SoulCores/TalismanStag","수사슴 우상","Stag Idol"],"boar-idol":["Metadata/Items/SoulCores/TalismanBoar","멧돼지 우상","Boar Idol"],"snake-idol":["Metadata/Items/SoulCores/TalismanSnake","독사 우상","Snake Idol"],"wolf-idol":["Metadata/Items/SoulCores/TalismanWolf","늑대 우상","Wolf Idol"],"cat-idol":["Metadata/Items/SoulCores/TalismanCat","고양이 우상","Cat Idol"],"owl-idol":["Metadata/Items/SoulCores/TalismanOwl","올빼미 우상","Owl Idol"],"ox-idol":["Metadata/Items/SoulCores/TalismanOx","소 우상","Ox Idol"],"fox-idol":["Metadata/Items/SoulCores/TalismanFox","여우 우상","Fox Idol"],"rabbit-idol":["Metadata/Items/SoulCores/TalismanRabbit","토끼 우상","Rabbit Idol"],"idol-of-sirrius":["Metadata/Items/SoulCores/TalismanSpecial1","시리우스의 우상","Idol of Sirrius"],"idol-of-thruldana":["Metadata/Items/SoulCores/TalismanSpecial2","스룰다나의 우상","Idol of Thruldana"],"idol-of-grold":["Metadata/Items/SoulCores/TalismanSpecial3","그롤드의 우상","Idol of Grold"],"idol-of-eeshta":["Metadata/Items/SoulCores/TalismanSpecial4","이쉬타의 우상","Idol of Eeshta"],"idol-of-egrin":["Metadata/Items/SoulCores/TalismanSpecial5","에그린의 우상","Idol of Egrin"],"idol-of-maxarius":["Metadata/Items/SoulCores/TalismanSpecial6","막사리우스의 우상","Idol of Maxarius"],"idol-of-ralakesh":["Metadata/Items/SoulCores/TalismanSpecial7","랄라케쉬의 우상","Idol of Ralakesh"],"idol-of-the-sycophant":["Metadata/Items/SoulCores/IdolCorrupted1","아첨꾼의 우상","Idol of the Sycophant"],"idol-of-the-martyr":["Metadata/Items/SoulCores/IdolCorrupted2","순교자의 우상","Idol of the Martyr"],"idol-of-the-pharisee":["Metadata/Items/SoulCores/IdolCorrupted3","바리새인의 우상","Idol of the Pharisee"],"idol-of-greust":["Metadata/Items/SoulCores/IdolSpecial1","그루스트의 우상","Idol of Greust"],"idol-of-yeena":["Metadata/Items/SoulCores/IdolSpecial2","이이나의 우상","Idol of Yeena"],"idol-of-eramir":["Metadata/Items/SoulCores/IdolSpecial3","에라미어의 우상","Idol of Eramir"],"idol-of-oak":["Metadata/Items/SoulCores/IdolSpecial4","오크의 우상","Idol of Oak"],"idol-of-alira":["Metadata/Items/SoulCores/IdolSpecial5","알리라의 우상","Idol of Alira"],"idol-of-kraityn":["Metadata/Items/SoulCores/IdolSpecial6","크레이틴의 우상","Idol of Kraityn"],"idol-of-silk":["Metadata/Items/SoulCores/IdolSpecial7","실크의 우상","Idol of Silk"],"gnawed-jawbone":["Metadata/Items/Currency/AbyssalBenchTicketWeaponLow","갉힌 턱뼈","Gnawed Jawbone"],"preserved-jawbone":["Metadata/Items/Currency/AbyssalBenchTicketWeapon","보존된 턱뼈","Preserved Jawbone"],"ancient-jawbone":["Metadata/Items/Currency/AbyssalBenchTicketWeaponHigh","고대 턱뼈","Ancient Jawbone"],"gnawed-rib":["Metadata/Items/Currency/AbyssalBenchTicketArmourLow","갉힌 갈비뼈","Gnawed Rib"],"preserved-rib":["Metadata/Items/Currency/AbyssalBenchTicketArmour","보존된 갈비뼈","Preserved Rib"],"ancient-rib":["Metadata/Items/Currency/AbyssalBenchTicketArmourHigh","고대 갈비뼈","Ancient Rib"],"gnawed-collarbone":["Metadata/Items/Currency/AbyssalBenchTicketJewelleryLow","갉힌 빗장뼈","Gnawed Collarbone"],"preserved-collarbone":["Metadata/Items/Currency/AbyssalBenchTicketJewellery","보존된 빗장뼈","Preserved Collarbone"],"ancient-collarbone":["Metadata/Items/Currency/AbyssalBenchTicketJewelleryHigh","고대 빗장뼈","Ancient Collarbone"],"altered-collarbone":["Metadata/Items/Currency/AbyssalBenchTicketBreach","뒤바뀐 빗장뼈","Altered Collarbone"],"preserved-cranium":["Metadata/Items/Currency/AbyssalBenchTicketJewel","보존된 두개골","Preserved Cranium"],"preserved-vertebrae":["Metadata/Items/Currency/AbyssalBenchTicketWaystone","보존된 등골","Preserved Vertebrae"],"amanamus-gaze":["Metadata/Items/SoulCores/AmanamusGaze","아마나무의 응시","Amanamu's Gaze"],"tecrods-gaze":["Metadata/Items/SoulCores/TecrodsGaze","테크로드의 응시","Tecrod's Gaze"],"kurgals-gaze":["Metadata/Items/SoulCores/KurgalsGaze","쿠르갈의 응시","Kurgal's Gaze"],"ulamans-gaze":["Metadata/Items/SoulCores/UlamansGaze","울라만의 응시","Ulaman's Gaze"],"lesser-essence-of-the-body":["Metadata/Items/Currency/CurrencyLesserEssenceLife","하위 육신의 에센스","Lesser Essence of the Body"],"lesser-essence-of-the-mind":["Metadata/Items/Currency/CurrencyLesserEssenceMana","하위 정신의 에센스","Lesser Essence of the Mind"],"lesser-essence-of-enhancement":["Metadata/Items/Currency/CurrencyLesserEssenceDefences","하위 강화의 에센스","Lesser Essence of Enhancement"],"lesser-essence-of-abrasion":["Metadata/Items/Currency/CurrencyLesserEssencePhysical","하위 마모의 에센스","Lesser Essence of Abrasion"],"lesser-essence-of-flames":["Metadata/Items/Currency/CurrencyLesserEssenceFire","하위 화염의 에센스","Lesser Essence of Flames"],"lesser-essence-of-insulation":["Metadata/Items/Currency/CurrencyLesserEssenceFireResist","하위 절연의 에센스","Lesser Essence of Insulation"],"lesser-essence-of-ice":["Metadata/Items/Currency/CurrencyLesserEssenceCold","하위 얼음의 에센스","Lesser Essence of Ice"],"lesser-essence-of-thawing":["Metadata/Items/Currency/CurrencyLesserEssenceColdResist","하위 해동의 에센스","Lesser Essence of Thawing"],"lesser-essence-of-electricity":["Metadata/Items/Currency/CurrencyLesserEssenceLightning","하위 전기의 에센스","Lesser Essence of Electricity"],"lesser-essence-of-grounding":["Metadata/Items/Currency/CurrencyLesserEssenceLightningResist","하위 접지의 에센스","Lesser Essence of Grounding"],"lesser-essence-of-ruin":["Metadata/Items/Currency/CurrencyLesserEssenceChaos","하위 폐허의 에센스","Lesser Essence of Ruin"],"lesser-essence-of-command":["Metadata/Items/Currency/CurrencyLesserEssenceAlly","하위 지휘의 에센스","Lesser Essence of Command"],"lesser-essence-of-battle":["Metadata/Items/Currency/CurrencyLesserEssenceAttack","하위 전투의 에센스","Lesser Essence of Battle"],"lesser-essence-of-sorcery":["Metadata/Items/Currency/CurrencyLesserEssenceCaster","하위 마술의 에센스","Lesser Essence of Sorcery"],"lesser-essence-of-haste":["Metadata/Items/Currency/CurrencyLesserEssenceSpeed","하위 가속의 에센스","Lesser Essence of Haste"],"lesser-essence-of-alacrity":["Metadata/Items/Currency/CurrencyLesserEssenceSpeedCaster","하위 기민성의 에센스","Lesser Essence of Alacrity"],"lesser-essence-of-the-infinite":["Metadata/Items/Currency/CurrencyLesserEssenceAttribute","하위 무한의 에센스","Lesser Essence of the Infinite"],"lesser-essence-of-seeking":["Metadata/Items/Currency/CurrencyLesserEssenceCritical","하위 추구의 에센스","Lesser Essence of Seeking"],"lesser-essence-of-opulence":["Metadata/Items/Currency/CurrencyLesserEssenceRarity","하위 풍요의 에센스","Lesser Essence of Opulence"],"essence-of-the-body":["Metadata/Items/Currency/CurrencyEssenceLife","육신의 에센스","Essence of the Body"],"essence-of-the-mind":["Metadata/Items/Currency/CurrencyEssenceMana","정신의 에센스","Essence of the Mind"],"essence-of-enhancement":["Metadata/Items/Currency/CurrencyEssenceDefences","강화의 에센스","Essence of Enhancement"],"essence-of-abrasion":["Metadata/Items/Currency/CurrencyEssencePhysical","마모의 에센스","Essence of Abrasion"],"essence-of-flames":["Metadata/Items/Currency/CurrencyEssenceFire","화염의 에센스","Essence of Flames"],"essence-of-insulation":["Metadata/Items/Currency/CurrencyEssenceFireResist","절연의 에센스","Essence of Insulation"],"essence-of-ice":["Metadata/Items/Currency/CurrencyEssenceCold","얼음의 에센스","Essence of Ice"],"essence-of-thawing":["Metadata/Items/Currency/CurrencyEssenceColdResist","해동의 에센스","Essence of Thawing"],"essence-of-electricity":["Metadata/Items/Currency/CurrencyEssenceLightning","전기의 에센스","Essence of Electricity"],"essence-of-grounding":["Metadata/Items/Currency/CurrencyEssenceLightningResist","접지의 에센스","Essence of Grounding"],"essence-of-ruin":["Metadata/Items/Currency/CurrencyEssenceChaos","폐허의 에센스","Essence of Ruin"],"essence-of-command":["Metadata/Items/Currency/CurrencyEssenceAlly","지휘의 에센스","Essence of Command"],"essence-of-battle":["Metadata/Items/Currency/CurrencyEssenceAttack","전투의 에센스","Essence of Battle"],"essence-of-sorcery":["Metadata/Items/Currency/CurrencyEssenceCaster","마술의 에센스","Essence of Sorcery"],"essence-of-haste":["Metadata/Items/Currency/CurrencyEssenceSpeed","가속의 에센스","Essence of Haste"],"essence-of-alacrity":["Metadata/Items/Currency/CurrencyEssenceSpeedCaster","기민성의 에센스","Essence of Alacrity"],"essence-of-the-infinite":["Metadata/Items/Currency/CurrencyEssenceAttribute","무한의 에센스","Essence of the Infinite"],"essence-of-seeking":["Metadata/Items/Currency/CurrencyEssenceCritical","추구의 에센스","Essence of Seeking"],"essence-of-opulence":["Metadata/Items/Currency/CurrencyEssenceRarity","풍요의 에센스","Essence of Opulence"],"greater-essence-of-the-body":["Metadata/Items/Currency/CurrencyGreaterEssenceLife","상위 육신의 에센스","Greater Essence of the Body"],"greater-essence-of-the-mind":["Metadata/Items/Currency/CurrencyGreaterEssenceMana","상위 정신의 에센스","Greater Essence of the Mind"],"greater-essence-of-enhancement":["Metadata/Items/Currency/CurrencyGreaterEssenceDefences","상위 강화의 에센스","Greater Essence of Enhancement"],"greater-essence-of-abrasion":["Metadata/Items/Currency/CurrencyGreaterEssencePhysical","상위 마모의 에센스","Greater Essence of Abrasion"],"greater-essence-of-flames":["Metadata/Items/Currency/CurrencyGreaterEssenceFire","상위 화염의 에센스","Greater Essence of Flames"],"greater-essence-of-insulation":["Metadata/Items/Currency/CurrencyGreaterEssenceFireResist","상위 절연의 에센스","Greater Essence of Insulation"],"greater-essence-of-ice":["Metadata/Items/Currency/CurrencyGreaterEssenceCold","상위 얼음의 에센스","Greater Essence of Ice"],"greater-essence-of-thawing":["Metadata/Items/Currency/CurrencyGreaterEssenceColdResist","상위 해동의 에센스","Greater Essence of Thawing"],"greater-essence-of-electricity":["Metadata/Items/Currency/CurrencyGreaterEssenceLightning","상위 전기의 에센스","Greater Essence of Electricity"],"greater-essence-of-grounding":["Metadata/Items/Currency/CurrencyGreaterEssenceLightningResist","상위 접지의 에센스","Greater Essence of Grounding"],"greater-essence-of-ruin":["Metadata/Items/Currency/CurrencyGreaterEssenceChaos","상위 폐허의 에센스","Greater Essence of Ruin"],"greater-essence-of-command":["Metadata/Items/Currency/CurrencyGreaterEssenceAlly","상위 지휘의 에센스","Greater Essence of Command"],"greater-essence-of-battle":["Metadata/Items/Currency/CurrencyGreaterEssenceAttack","상위 전투의 에센스","Greater Essence of Battle"],"greater-essence-of-sorcery":["Metadata/Items/Currency/CurrencyGreaterEssenceCaster","상위 마술의 에센스","Greater Essence of Sorcery"],"greater-essence-of-haste":["Metadata/Items/Currency/CurrencyGreaterEssenceSpeed","상위 가속의 에센스","Greater Essence of Haste"],"greater-essence-of-alacrity":["Metadata/Items/Currency/CurrencyGreaterEssenceSpeedCaster","상위 기민성의 에센스","Greater Essence of Alacrity"],"greater-essence-of-the-infinite":["Metadata/Items/Currency/CurrencyGreaterEssenceAttribute","상위 무한의 에센스","Greater Essence of the Infinite"],"greater-essence-of-seeking":["Metadata/Items/Currency/CurrencyGreaterEssenceCritical","상위 추구의 에센스","Greater Essence of Seeking"],"greater-essence-of-opulence":["Metadata/Items/Currency/CurrencyGreaterEssenceRarity","상위 풍요의 에센스","Greater Essence of Opulence"],"perfect-essence-of-the-body":["Metadata/Items/Currency/CurrencyPerfectEssenceLife","완벽한 육신의 에센스","Perfect Essence of the Body"],"perfect-essence-of-the-mind":["Metadata/Items/Currency/CurrencyPerfectEssenceMana","완벽한 정신의 에센스","Perfect Essence of the Mind"],"perfect-essence-of-enhancement":["Metadata/Items/Currency/CurrencyPerfectEssenceDefences","완벽한 강화의 에센스","Perfect Essence of Enhancement"],"perfect-essence-of-abrasion":["Metadata/Items/Currency/CurrencyPerfectEssencePhysical","완벽한 마모의 에센스","Perfect Essence of Abrasion"],"perfect-essence-of-flames":["Metadata/Items/Currency/CurrencyPerfectEssenceFire","완벽한 화염의 에센스","Perfect Essence of Flames"],"perfect-essence-of-insulation":["Metadata/Items/Currency/CurrencyPerfectEssenceFireResist","완벽한 절연의 에센스","Perfect Essence of Insulation"],"perfect-essence-of-ice":["Metadata/Items/Currency/CurrencyPerfectEssenceCold","완벽한 얼음의 에센스","Perfect Essence of Ice"],"perfect-essence-of-thawing":["Metadata/Items/Currency/CurrencyPerfectEssenceColdResist","완벽한 해동의 에센스","Perfect Essence of Thawing"],"perfect-essence-of-electricity":["Metadata/Items/Currency/CurrencyPerfectEssenceLightning","완벽한 전기의 에센스","Perfect Essence of Electricity"],"perfect-essence-of-grounding":["Metadata/Items/Currency/CurrencyPerfectEssenceLightningResist","완벽한 접지의 에센스","Perfect Essence of Grounding"],"perfect-essence-of-ruin":["Metadata/Items/Currency/CurrencyPerfectEssenceChaos","완벽한 폐허의 에센스","Perfect Essence of Ruin"],"perfect-essence-of-command":["Metadata/Items/Currency/CurrencyPerfectEssenceAlly","완벽한 지휘의 에센스","Perfect Essence of Command"],"perfect-essence-of-battle":["Metadata/Items/Currency/CurrencyPerfectEssenceAttack","완벽한 전투의 에센스","Perfect Essence of Battle"],"perfect-essence-of-sorcery":["Metadata/Items/Currency/CurrencyPerfectEssenceCaster","완벽한 마술의 에센스","Perfect Essence of Sorcery"],"perfect-essence-of-haste":["Metadata/Items/Currency/CurrencyPerfectEssenceSpeed","완벽한 가속의 에센스","Perfect Essence of Haste"],"perfect-essence-of-alacrity":["Metadata/Items/Currency/CurrencyPerfectEssenceSpeedCaster","완벽한 기민성의 에센스","Perfect Essence of Alacrity"],"perfect-essence-of-the-infinite":["Metadata/Items/Currency/CurrencyPerfectEssenceAttribute","완벽한 무한의 에센스","Perfect Essence of the Infinite"],"perfect-essence-of-seeking":["Metadata/Items/Currency/CurrencyPerfectEssenceCritical","완벽한 추구의 에센스","Perfect Essence of Seeking"],"perfect-essence-of-opulence":["Metadata/Items/Currency/CurrencyPerfectEssenceRarity","완벽한 풍요의 에센스","Perfect Essence of Opulence"],"essence-of-hysteria":["Metadata/Items/Currency/CurrencyCorruptedEssenceHysteria","발작의 에센스","Essence of Hysteria"],"essence-of-delirium":["Metadata/Items/Currency/CurrencyCorruptedEssenceDelirium","섬망의 에센스","Essence of Delirium"],"essence-of-horror":["Metadata/Items/Currency/CurrencyCorruptedEssenceHorror","경악의 에센스","Essence of Horror"],"essence-of-insanity":["Metadata/Items/Currency/CurrencyCorruptedEssenceInsanity","광기의 에센스","Essence of Insanity"],"essence-of-the-abyss":["Metadata/Items/Currency/CurrencyCorruptedEssenceAbyss","심연의 에센스","Essence of the Abyss"],"essence-of-the-breach":["Metadata/Items/Currency/CurrencyCorruptedEssenceBreach","균열의 에센스","Essence of the Breach"],"uncut-support-gem-1":["Metadata/Items/Gems/SupportGemUncut1","미가공 보조 젬 (1레벨)","Uncut Support Gem (Level 1)"],"uncut-support-gem-2":["Metadata/Items/Gems/SupportGemUncut2","미가공 보조 젬 (2레벨)","Uncut Support Gem (Level 2)"],"uncut-support-gem-3":["Metadata/Items/Gems/SupportGemUncut3","미가공 보조 젬 (3레벨)","Uncut Support Gem (Level 3)"],"uncut-support-gem-4":["Metadata/Items/Gems/SupportGemUncut4","미가공 보조 젬 (4레벨)","Uncut Support Gem (Level 4)"],"uncut-support-gem-5":["Metadata/Items/Gems/SupportGemUncut5","미가공 보조 젬 (5레벨)","Uncut Support Gem (Level 5)"],"uncut-spirit-gem-4":["Metadata/Items/Gems/ReservationGemUncut4","미가공 정신력 젬 (4레벨)","Uncut Spirit Gem (Level 4)"],"uncut-spirit-gem-5":["Metadata/Items/Gems/ReservationGemUncut5","미가공 정신력 젬 (5레벨)","Uncut Spirit Gem (Level 5)"],"uncut-spirit-gem-6":["Metadata/Items/Gems/ReservationGemUncut6","미가공 정신력 젬 (6레벨)","Uncut Spirit Gem (Level 6)"],"uncut-spirit-gem-7":["Metadata/Items/Gems/ReservationGemUncut7","미가공 정신력 젬 (7레벨)","Uncut Spirit Gem (Level 7)"],"uncut-spirit-gem-8":["Metadata/Items/Gems/ReservationGemUncut8","미가공 정신력 젬 (8레벨)","Uncut Spirit Gem (Level 8)"],"uncut-spirit-gem-9":["Metadata/Items/Gems/ReservationGemUncut9","미가공 정신력 젬 (9레벨)","Uncut Spirit Gem (Level 9)"],"uncut-spirit-gem-10":["Metadata/Items/Gems/ReservationGemUncut10","미가공 정신력 젬 (10레벨)","Uncut Spirit Gem (Level 10)"],"uncut-spirit-gem-11":["Metadata/Items/Gems/ReservationGemUncut11","미가공 정신력 젬 (11레벨)","Uncut Spirit Gem (Level 11)"],"uncut-spirit-gem-12":["Metadata/Items/Gems/ReservationGemUncut12","미가공 정신력 젬 (12레벨)","Uncut Spirit Gem (Level 12)"],"uncut-spirit-gem-13":["Metadata/Items/Gems/ReservationGemUncut13","미가공 정신력 젬 (13레벨)","Uncut Spirit Gem (Level 13)"],"uncut-spirit-gem-14":["Metadata/Items/Gems/ReservationGemUncut14","미가공 정신력 젬 (14레벨)","Uncut Spirit Gem (Level 14)"],"uncut-spirit-gem-15":["Metadata/Items/Gems/ReservationGemUncut15","미가공 정신력 젬 (15레벨)","Uncut Spirit Gem (Level 15)"],"uncut-spirit-gem-16":["Metadata/Items/Gems/ReservationGemUncut16","미가공 정신력 젬 (16레벨)","Uncut Spirit Gem (Level 16)"],"uncut-spirit-gem-17":["Metadata/Items/Gems/ReservationGemUncut17","미가공 정신력 젬 (17레벨)","Uncut Spirit Gem (Level 17)"],"uncut-spirit-gem-18":["Metadata/Items/Gems/ReservationGemUncut18","미가공 정신력 젬 (18레벨)","Uncut Spirit Gem (Level 18)"],"uncut-spirit-gem-19":["Metadata/Items/Gems/ReservationGemUncut19","미가공 정신력 젬 (19레벨)","Uncut Spirit Gem (Level 19)"],"uncut-spirit-gem-20":["Metadata/Items/Gems/ReservationGemUncut20","미가공 정신력 젬 (20레벨)","Uncut Spirit Gem (Level 20)"],"uncut-skill-gem-1":["Metadata/Items/Gems/SkillGemUncut1","미가공 스킬 젬 (1레벨)","Uncut Skill Gem (Level 1)"],"uncut-skill-gem-2":["Metadata/Items/Gems/SkillGemUncut2","미가공 스킬 젬 (2레벨)","Uncut Skill Gem (Level 2)"],"uncut-skill-gem-3":["Metadata/Items/Gems/SkillGemUncut3","미가공 스킬 젬 (3레벨)","Uncut Skill Gem (Level 3)"],"uncut-skill-gem-4":["Metadata/Items/Gems/SkillGemUncut4","미가공 스킬 젬 (4레벨)","Uncut Skill Gem (Level 4)"],"uncut-skill-gem-5":["Metadata/Items/Gems/SkillGemUncut5","미가공 스킬 젬 (5레벨)","Uncut Skill Gem (Level 5)"],"uncut-skill-gem-6":["Metadata/Items/Gems/SkillGemUncut6","미가공 스킬 젬 (6레벨)","Uncut Skill Gem (Level 6)"],"uncut-skill-gem-7":["Metadata/Items/Gems/SkillGemUncut7","미가공 스킬 젬 (7레벨)","Uncut Skill Gem (Level 7)"],"uncut-skill-gem-8":["Metadata/Items/Gems/SkillGemUncut8","미가공 스킬 젬 (8레벨)","Uncut Skill Gem (Level 8)"],"uncut-skill-gem-9":["Metadata/Items/Gems/SkillGemUncut9","미가공 스킬 젬 (9레벨)","Uncut Skill Gem (Level 9)"],"uncut-skill-gem-10":["Metadata/Items/Gems/SkillGemUncut10","미가공 스킬 젬 (10레벨)","Uncut Skill Gem (Level 10)"],"uncut-skill-gem-11":["Metadata/Items/Gems/SkillGemUncut11","미가공 스킬 젬 (11레벨)","Uncut Skill Gem (Level 11)"],"uncut-skill-gem-12":["Metadata/Items/Gems/SkillGemUncut12","미가공 스킬 젬 (12레벨)","Uncut Skill Gem (Level 12)"],"uncut-skill-gem-13":["Metadata/Items/Gems/SkillGemUncut13","미가공 스킬 젬 (13레벨)","Uncut Skill Gem (Level 13)"],"uncut-skill-gem-14":["Metadata/Items/Gems/SkillGemUncut14","미가공 스킬 젬 (14레벨)","Uncut Skill Gem (Level 14)"],"uncut-skill-gem-15":["Metadata/Items/Gems/SkillGemUncut15","미가공 스킬 젬 (15레벨)","Uncut Skill Gem (Level 15)"],"uncut-skill-gem-16":["Metadata/Items/Gems/SkillGemUncut16","미가공 스킬 젬 (16레벨)","Uncut Skill Gem (Level 16)"],"uncut-skill-gem-17":["Metadata/Items/Gems/SkillGemUncut17","미가공 스킬 젬 (17레벨)","Uncut Skill Gem (Level 17)"],"uncut-skill-gem-18":["Metadata/Items/Gems/SkillGemUncut18","미가공 스킬 젬 (18레벨)","Uncut Skill Gem (Level 18)"],"uncut-skill-gem-19":["Metadata/Items/Gems/SkillGemUncut19","미가공 스킬 젬 (19레벨)","Uncut Skill Gem (Level 19)"],"uncut-skill-gem-20":["Metadata/Items/Gems/SkillGemUncut20","미가공 스킬 젬 (20레벨)","Uncut Skill Gem (Level 20)"]};

  var SECTIONS = [
    ['enchant', '인챈트', 'Enchant'], ['implicit', '고정 옵션', 'Implicit'], ['rune', '룬 옵션', 'Rune'],
    ['fractured', '분열 옵션', 'Fractured'], ['explicit', '명시 옵션', 'Explicit'], ['desecrated', '모독 옵션', 'Desecrated'],
    ['crafted', '제작 옵션', 'Crafted'], ['skill', '부여 스킬', 'Granted skill'],
  ];
  var MOD_KEYS = [['enchantMods', 'enchant'], ['implicitMods', 'implicit'], ['runeMods', 'rune'], ['fracturedMods', 'fractured'],
    ['explicitMods', 'explicit'], ['desecratedMods', 'desecrated'], ['craftedMods', 'crafted']];

  // ---------------------------------------------------------------- helpers
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(tpl, a, b) { return String(tpl).replace('{a}', a).replace('{b}', b); }
  function fmtNum(v, ko) {
    if (v == null || !isFinite(v)) return '—';
    if (v >= 1000) return Math.round(v).toLocaleString(ko ? 'ko-KR' : 'en-US');
    if (v >= 100) return String(Math.round(v));
    var s = v >= 1 ? v.toFixed(1) : v.toFixed(2);
    return s.replace(/\.?0+$/, '');
  }
  function fmtAmount(a, ko) {
    if (a == null || !isFinite(a)) return '';
    return a === Math.round(a) ? String(Math.round(a)) : String(Math.round(a * 100) / 100);
  }
  var TAG_RE = /\[([^\]|]*)\|?([^\]]*)\]/g;
  function clean(s) {
    return String(s == null ? '' : s).replace(TAG_RE, function (_, a, b) { return b ? b : a; }).trim();
  }
  function intOf(v, d) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? Math.floor(n) : d; }

  function rarityOf(frameType, rarityText) {
    switch (frameType) {
      case 0: return 'normal';
      case 1: return 'magic';
      case 2: return 'rare';
      case 3: return 'unique';
      case 4: return 'gem';
      case 5: return 'currency';
      default:
        var r = String(rarityText || '').toLowerCase();
        return r || 'normal';
    }
  }
  function rarityGroup(r) {
    if (r === 'unique') return 'unique';
    if (r === 'rare') return 'rare';
    if (r === 'magic') return 'magic';
    if (r === 'normal') return 'normal';
    return 'other';
  }

  function propLines(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      var vals = Array.isArray(p.values) ? p.values : [];
      var v = vals.length && Array.isArray(vals[0]) ? String(vals[0][0]) : '';
      out.push([clean(p.name), clean(v)]);
    });
    return out;
  }

  /** Parse one raw GGG fetch entry ({id, listing, item}) into a listing model. */
  function parseEntry(e, idx) {
    e = e || {};
    var l = e.listing || {}, it = e.item || {};
    var price = l.price || {}, st = l.stash || {}, acc = l.account || {};
    var mods = [];
    MOD_KEYS.forEach(function (k) {
      var raw = it[k[0]];
      if (!Array.isArray(raw)) return;
      raw.forEach(function (m) {
        var text = m && typeof m === 'object' ? (m.description || '') : String(m == null ? '' : m);
        text = clean(text);
        if (text) mods.push({ section: k[1], text: text });
      });
    });
    if (Array.isArray(it.grantedSkills)) {
      it.grantedSkills.forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        var vals = Array.isArray(s.values) ? s.values : [];
        var parts = [];
        if (s.name != null) parts.push(clean(s.name));
        if (vals.length && Array.isArray(vals[0])) parts.push(clean(vals[0][0]));
        var t = parts.filter(Boolean).join(': ');
        if (t) mods.push({ section: 'skill', text: t });
      });
    }
    var frameType = intOf(it.frameType, -1);
    var indexed = l.indexed ? new Date(l.indexed) : null;
    if (indexed && isNaN(indexed)) indexed = null;
    var amount = typeof price.amount === 'number' ? price.amount : parseFloat(price.amount);
    if (!isFinite(amount)) amount = 0;
    var name = String(it.name || ''), typeLine = String(it.typeLine || it.baseType || '');
    return {
      raw: e,
      order: idx,
      id: String(e.id || it.id || idx),
      name: name,
      typeLine: typeLine,
      baseType: String(it.baseType || typeLine),
      title: name || typeLine,
      icon: String(it.icon || ''),
      ilvl: it.ilvl != null ? intOf(it.ilvl, null) : null,
      corrupted: it.corrupted === true,
      identified: it.identified !== false,
      frameType: frameType,
      rarity: rarityOf(frameType, it.rarity),
      w: Math.max(1, intOf(it.w, 1)),
      h: Math.max(1, intOf(it.h, 1)),
      x: Math.max(0, intOf(st.x, 0)),
      y: Math.max(0, intOf(st.y, 0)),
      stash: String(st.name == null ? '' : st.name),
      amount: amount,
      currency: String(price.currency || ''),
      priceType: String(price.type || ''),
      fee: l.fee != null ? l.fee : null,
      instant: l.fee != null,
      indexed: indexed,
      character: String(acc.lastCharacterName || ''),
      account: String(acc.name || ''),
      stackSize: it.stackSize != null ? intOf(it.stackSize, null) : null,
      properties: propLines(it.properties),
      requirements: propLines(it.requirements),
      mods: mods,
    };
  }

  function parseEntries(entries) {
    var arr = Array.isArray(entries) ? entries : (entries && Array.isArray(entries.result) ? entries.result : []);
    var out = [];
    arr.forEach(function (e, i) { if (e && (e.item || e.listing)) out.push(parseEntry(e, i)); });
    return out;
  }

  function minutesAgo(s, now) {
    if (!s.indexed) return null;
    return Math.max(0, Math.floor(((now || Date.now()) - s.indexed.getTime()) / 60000));
  }
  function ageBucket(m) {
    if (m < 60) return 'fresh';
    if (m < 1440) return 'hours';
    var d = Math.floor(m / 1440);
    if (d < 3) return 'days';
    if (d < 7) return 'aging';
    return 'stale';
  }
  function ageHot(m) { return m != null && m >= 3 * 1440; }
  function ageBadge(m, ko) {
    if (m == null) return '';
    m = Math.max(0, m);
    var d = Math.floor(m / 1440);
    switch (ageBucket(m)) {
      case 'fresh': return ko ? Math.max(1, m) + '분 전' : Math.max(1, m) + 'm ago';
      case 'hours': return ko ? Math.floor(m / 60) + '시간째' : Math.floor(m / 60) + 'h';
      case 'days': return ko ? d + '일째' : d + 'd';
      case 'aging': return ko ? d + '일째 미판매' : d + 'd listed';
      default: return ko ? d + '일+ 장기 미판매' : d + 'd+ stale';
    }
  }
  function ageLong(m, ko) {
    if (m == null) return '';
    if (m < 60) { var mm = Math.max(1, m); return ko ? mm + '분' : mm + 'm'; }
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    if (d === 0) return ko ? h + '시간' : h + 'h';
    return ko ? d + '일 ' + h + '시간' : d + 'd ' + h + 'h';
  }
  function ageClass(m) {
    if (m == null) return '';
    var b = ageBucket(m);
    return b === 'stale' ? ' p2shop-age-stale' : b === 'aging' ? ' p2shop-age-aging' : '';
  }

  function curName(id, ko) {
    var e = CUR_SHORT[id];
    if (e) return ko ? e[0] : e[1];
    var m = CUR_MAP[id];
    if (m) return ko ? m[1] : m[2];
    return id;
  }
  function curAbbr(id) {
    var e = CUR_SHORT[id];
    if (e) return e[2];
    var m = CUR_MAP[id];
    var n = m ? m[2] : id;
    n = String(n).replace(/^(Orb of |Greater |Perfect )/i, '');
    return n.length > 5 ? n.slice(0, 4) : n;
  }
  function priceText(s, ko, t) {
    if (!(s.amount > 0) || !s.currency) return t.noPrice;
    return fmtAmount(s.amount) + ' ' + curName(s.currency, ko);
  }
  function priceBadge(s) {
    if (!(s.amount > 0) || !s.currency) return '';
    return fmtAmount(s.amount) + curAbbr(s.currency);
  }

  function tabLabel(stash, t) { return stash === '' ? t.tabQ : t.tabPrefix + stash; }

  /** 12 (normal) or 24 (quad) when any item reaches past column/row 12. */
  function stashGridSize(items) {
    for (var i = 0; i < items.length; i++) {
      var s = items[i];
      if (s.x + s.w > 12 || s.y + s.h > 12) return 24;
    }
    return 12;
  }
  function stashTabs(items) {
    items = items.slice().sort(function (a, b) { return a.order - b.order; }); // stable: order of appearance in the data
    var out = [];
    items.forEach(function (s) { if (out.indexOf(s.stash) < 0) out.push(s.stash); });
    return out;
  }

  // ---------------------------------------------------------------- component
  var uid = 0;

  function mount(container, entries, options) {
    if (!container) throw new Error('PocketPoE2Shop.mount: container element required');
    options = options || {};
    var id = 'p2shop' + (++uid);
    var st = {
      lang: options.lang === 'en' ? 'en' : 'ko',
      items: parseEntries(entries),
      total: options.total != null ? Number(options.total) : null,
      account: options.account || '',
      realm: options.realm || '',
      league: options.league || '',
      query: '',
      sort: options.sort || 'oldest',
      sale: options.status === 'any' ? 'any' : 'instant',
      serverStatus: options.status === 'any' ? 'any' : 'instant',
      view: options.view === 'grid' ? 'grid' : 'list',
      tab: null, // null = all tabs
      rarity: 'all',
      currency: 'all',
      detailId: null,
      repriceShown: false,
      rates: null,
      divineEx: null,
    };
    var opts = options;
    var root = document.createElement('div');
    root.className = 'p2shop';
    root.setAttribute('data-p2shop', id);
    container.innerHTML = '';
    container.appendChild(root);

    function ko() { return st.lang === 'ko'; }
    function t() { return T[st.lang]; }

    // ---- rates (exalted per trade currency)
    function baseRates() {
      var r = { exalted: 1 };
      var div = Number(opts.divineToExalt != null ? opts.divineToExalt : opts.divineToExalted);
      if (!(div > 0)) div = 196;
      r.divine = div;
      var ch = Number(opts.chaosToExalt != null ? opts.chaosToExalt : opts.chaosToExalted);
      if (ch > 0) r.chaos = ch;
      if (opts.rates && typeof opts.rates === 'object') {
        Object.keys(opts.rates).forEach(function (k) { if (Number(opts.rates[k]) > 0) r[k] = Number(opts.rates[k]); });
      }
      return r;
    }
    st.rates = baseRates();
    function loadLiveRates() {
      var url = opts.currencyUrl || (opts.proxyUrl ? String(opts.proxyUrl).replace(/\/+$/, '') + '/currency?league=' + encodeURIComponent(opts.league || 'Conquerors of Wraeclast') : '');
      if (!url || typeof fetch !== 'function') return;
      fetch(url).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || !Array.isArray(j.items)) return;
        var byMeta = {};
        j.items.forEach(function (it) { if (it && it.id && Number(it.ex) > 0) byMeta[it.id] = Number(it.ex); });
        var r = baseRates();
        if (Number(j.divRate) > 0 && !(opts.rates && opts.rates.divine)) r.divine = Number(j.divRate);
        if (Number(j.chaosRate) > 0 && !(opts.rates && opts.rates.chaos) && !(Number(opts.chaosToExalt) > 0)) r.chaos = Number(j.chaosRate);
        Object.keys(CUR_MAP).forEach(function (tid) {
          if (opts.rates && Number(opts.rates[tid]) > 0) return;
          var v = byMeta[CUR_MAP[tid][0]];
          if (v > 0 && !(tid === 'exalted')) r[tid] = v;
        });
        r.exalted = 1;
        st.rates = r;
        render();
      }).catch(function () {});
    }

    function priceEx(s) {
      if (!(s.amount > 0) || !s.currency) return null;
      var r = st.rates[s.currency];
      return r > 0 ? s.amount * r : null;
    }

    // ---- filtering
    function matchesQuery(s, k) {
      if (!k) return true;
      var fields = [s.name, s.typeLine, s.baseType, s.stash, '탭 ' + s.stash, 'tab ' + s.stash];
      for (var i = 0; i < s.mods.length; i++) fields.push(s.mods[i].text);
      for (var j = 0; j < fields.length; j++) if (String(fields[j] || '').toLowerCase().indexOf(k) >= 0) return true;
      return false;
    }
    function filtered(ignoreTab) {
      var k = st.query.trim().toLowerCase();
      return st.items.filter(function (s) {
        if (st.sale === 'instant' && st.serverStatus === 'any' && !s.instant) return false;
        if (!ignoreTab && st.tab != null && s.stash !== st.tab) return false;
        if (st.rarity !== 'all' && rarityGroup(s.rarity) !== st.rarity) return false;
        if (st.currency !== 'all') {
          if (st.currency === '__none') { if (s.amount > 0 && s.currency) return false; }
          else if (s.currency !== st.currency || !(s.amount > 0)) return false;
        }
        return matchesQuery(s, k);
      });
    }
    function sorted(list) {
      var arr = list.slice();
      if (st.sort === 'oldest') arr.sort(function (a, b) { return timeOf(a) - timeOf(b) || a.order - b.order; });
      else if (st.sort === 'newest') arr.sort(function (a, b) { return timeOf(b) - timeOf(a) || a.order - b.order; });
      else if (st.sort === 'stash') arr.sort(function (a, b) {
        var c = a.stash.localeCompare(b.stash, undefined, { numeric: true, sensitivity: 'base' });
        return c || a.y - b.y || a.x - b.x || a.order - b.order;
      });
      else if (st.sort === 'priceHigh' || st.sort === 'priceLow') {
        var high = st.sort === 'priceHigh';
        var rows = arr.map(function (s, i) {
          var ex = priceEx(s);
          var tier = !(s.amount > 0) ? 2 : (ex == null ? 1 : 0);
          return { i: i, s: s, ex: ex, tier: tier };
        });
        rows.sort(function (a, b) {
          if (a.tier !== b.tier) return a.tier - b.tier;
          var va = a.tier === 0 ? a.ex : a.s.amount, vb = b.tier === 0 ? b.ex : b.s.amount;
          var c = a.tier === 2 ? 0 : (high ? vb - va : va - vb);
          return c || a.i - b.i;
        });
        arr = rows.map(function (r) { return r.s; });
      }
      return arr;
    }
    function timeOf(s) { return s.indexed ? s.indexed.getTime() : 0; }
    function filtersActive() {
      return !!(st.query.trim() || st.rarity !== 'all' || st.currency !== 'all' || st.tab != null);
    }

    function totals(list) {
      var count = 0, unpriced = 0, unknown = 0, total = 0, amounts = {};
      list.forEach(function (s) {
        count++;
        if (!(s.amount > 0) || !s.currency) { unpriced++; return; }
        amounts[s.currency] = (amounts[s.currency] || 0) + s.amount;
        var ex = priceEx(s);
        if (ex == null) unknown++; else total += ex;
      });
      var cur = Object.keys(amounts);
      cur.sort(function (a, b) {
        var ka = st.rates[a] > 0, kb = st.rates[b] > 0;
        if (ka !== kb) return ka ? -1 : 1;
        return (st.rates[b] || 0) * amounts[b] - (st.rates[a] || 0) * amounts[a];
      });
      var div = st.rates.divine > 0 ? st.rates.divine : 196;
      return { count: count, unpriced: unpriced, unknownRate: unknown, totalEx: total, totalDivine: total / div,
        byCurrency: cur.map(function (c) { return [c, amounts[c]]; }) };
    }

    // ---- rendering pieces
    function iconHtml(s, cls) {
      var fb = '<span class="p2shop-icon-fb" aria-hidden="true"></span>';
      if (!/^https?:\/\//.test(s.icon)) return '<span class="p2shop-icon ' + (cls || '') + '">' + fb + '</span>';
      return '<span class="p2shop-icon ' + (cls || '') + '"><img src="' + esc(s.icon) + '" alt="" loading="lazy" referrerpolicy="no-referrer" draggable="false"></span>';
    }

    function seg(name, items, current, label) {
      return '<div class="p2shop-seg" role="group" aria-label="' + esc(label) + '">' + items.map(function (it) {
        var on = String(it[0]) === String(current);
        return '<button type="button" class="p2shop-seg-btn' + (on ? ' is-on' : '') + '" data-seg="' + name + '" data-val="' + esc(it[0]) + '" aria-pressed="' + on + '">' + esc(it[1]) + '</button>';
      }).join('') + '</div>';
    }
    function chip(kind, val, label, count, on, extraCls) {
      return '<button type="button" class="p2shop-chip' + (on ? ' is-on' : '') + (extraCls ? ' ' + extraCls : '') + '" data-chip="' + kind + '" data-val="' + esc(val) + '" aria-pressed="' + on + '">' +
        label + (count != null ? ' <span class="p2shop-chip-n">' + count + '</span>' : '') + '</button>';
    }

    function renderToolbar() {
      var tt = t(), k = ko();
      var html = '<div class="p2shop-toolbar">';
      html += '<div class="p2shop-search"><span class="p2shop-search-ico" aria-hidden="true"></span>' +
        '<input type="search" class="p2shop-search-input" placeholder="' + esc(tt.search) + '" aria-label="' + esc(tt.search) + '" value="' + esc(st.query) + '" autocomplete="off" spellcheck="false">' +
        (st.query ? '<button type="button" class="p2shop-search-clear" data-act="clearSearch" aria-label="' + esc(tt.clearSearch) + '">×</button>' : '') +
        '</div>';
      html += '<div class="p2shop-row p2shop-row-segs">' +
        seg('sort', [['oldest', tt.oldest], ['newest', tt.newest], ['priceHigh', tt.priceHigh], ['priceLow', tt.priceLow], ['stash', tt.stashSort]], st.sort, tt.sortLabel) +
        seg('sale', [['instant', tt.instantBuy], ['any', tt.all]], st.sale, tt.saleLabel) +
        seg('view', [['list', tt.list], ['grid', tt.grid]], st.view, tt.viewLabel) +
        '</div>';

      // stash tabs (counts respect the other filters)
      var base = filtered(true);
      var tabs = stashTabs(st.items);
      if (tabs.length) {
        html += '<div class="p2shop-row p2shop-chips p2shop-tabs" role="group">';
        html += chip('tab', '__all', esc(tt.tabAll), base.length, st.tab == null);
        tabs.forEach(function (tb) {
          var n = base.filter(function (s) { return s.stash === tb; }).length;
          html += chip('tab', tb, '<span class="p2shop-chip-ico" aria-hidden="true"></span>' + esc(tabLabel(tb, tt)), n, st.tab === tb);
        });
        html += '</div>';
      }
      // rarity
      var groups = [['all', tt.all], ['unique', tt.rUnique], ['rare', tt.rRare], ['magic', tt.rMagic], ['normal', tt.rNormal], ['other', tt.rOther]];
      var present = {};
      st.items.forEach(function (s) { present[rarityGroup(s.rarity)] = (present[rarityGroup(s.rarity)] || 0) + 1; });
      html += '<div class="p2shop-row p2shop-chips p2shop-rarity"><span class="p2shop-lbl">' + esc(tt.rarityLabel) + '</span>';
      groups.forEach(function (g) {
        if (g[0] !== 'all' && !present[g[0]] && st.rarity !== g[0]) return;
        html += chip('rarity', g[0], esc(g[1]), g[0] === 'all' ? null : present[g[0]] || 0, st.rarity === g[0], 'p2shop-r-' + g[0]);
      });
      html += '</div>';
      // price currency
      var curs = {}, none = 0;
      st.items.forEach(function (s) {
        if (s.amount > 0 && s.currency) curs[s.currency] = (curs[s.currency] || 0) + 1; else none++;
      });
      var curKeys = Object.keys(curs).sort(function (a, b) {
        var order = ['divine', 'exalted', 'chaos'];
        var ia = order.indexOf(a), ib = order.indexOf(b);
        if (ia < 0) ia = 99; if (ib < 0) ib = 99;
        return ia - ib || curs[b] - curs[a];
      });
      if (curKeys.length > 1 || none) {
        html += '<div class="p2shop-row p2shop-chips p2shop-curs"><span class="p2shop-lbl">' + esc(tt.currencyLabel) + '</span>';
        html += chip('currency', 'all', esc(tt.all), null, st.currency === 'all');
        curKeys.forEach(function (c) { html += chip('currency', c, esc(curName(c, k)), curs[c], st.currency === c); });
        if (none) html += chip('currency', '__none', esc(tt.noPrice), none, st.currency === '__none');
        html += '</div>';
      }
      if (filtersActive()) html += '<div class="p2shop-row"><button type="button" class="p2shop-reset" data-act="reset">' + esc(tt.reset) + '</button></div>';
      html += '</div>';
      return html;
    }

    function renderSummary(shown) {
      var tt = t(), k = ko();
      var to = totals(shown);
      var loaded = st.items.length;
      var listed = st.total != null && isFinite(st.total) ? st.total : loaded;
      var breakdown = to.byCurrency.slice(0, 4).map(function (e) { return fmtAmount(e[1]) + ' ' + curName(e[0], k); });
      if (to.byCurrency.length > 4) breakdown.push(fmt(tt.moreKinds, to.byCurrency.length - 4));
      var notes = [];
      if (to.unpriced > 0) notes.push(fmt(tt.unpriced, to.unpriced));
      if (to.unknownRate > 0) notes.push(fmt(tt.noRate, to.unknownRate));
      if (listed > loaded) notes.push(fmt(tt.basedOn, listed, loaded));
      if (shown.length !== loaded) notes.push(fmt(tt.filteredNote, shown.length));
      var tabs = stashTabs(st.items).length;
      var head = listed > loaded ? fmt(tt.loadedOf, to.count) : fmt(tt.totalN, to.count);
      return '<div class="p2shop-summary">' +
        '<div class="p2shop-summary-main">' +
          '<div class="p2shop-summary-ico" aria-hidden="true"></div>' +
          '<div class="p2shop-summary-txt">' +
            '<div class="p2shop-summary-head">' + esc(head) + '</div>' +
            '<div class="p2shop-summary-total"><b>' + esc(tt.totalPrefix + fmtNum(to.totalDivine, k)) + '</b> <span>' + esc(tt.divine) + '</span>' +
              '<span class="p2shop-summary-ex">≈ ' + esc(fmtNum(to.totalEx, k) + ' ' + tt.ex) + '</span></div>' +
          '</div>' +
          '<div class="p2shop-summary-counts">' +
            '<div>' + esc(fmt(tt.shownOf, shown.length, listed)) + '</div>' +
            '<div class="p2shop-dim">' + esc(fmt(tt.tabsN, tabs)) + '</div>' +
          '</div>' +
        '</div>' +
        (breakdown.length ? '<div class="p2shop-summary-break">' + esc(breakdown.join(' · ')) + '</div>' : '') +
        (notes.length ? '<div class="p2shop-summary-notes">' + esc(notes.join(' · ')) + '</div>' : '') +
        '</div>';
    }

    function renderList(shown) {
      var tt = t(), k = ko();
      if (!shown.length) return '<div class="p2shop-note">' + esc(st.items.length ? tt.noMatch : tt.nothing) + '</div>';
      var hi = filtersActive();
      return '<div class="p2shop-list">' + shown.map(function (s) {
        var m = minutesAgo(s);
        var hot = ageHot(m);
        return '<article class="p2shop-card p2shop-rar-' + esc(s.rarity) + (hot ? ageClass(m) : '') + (hi ? ' is-match' : '') + '" data-id="' + esc(s.id) + '" tabindex="0" role="button">' +
          '<div class="p2shop-card-icon p2shop-rar-' + esc(s.rarity) + '">' + iconHtml(s) + '</div>' +
          '<div class="p2shop-card-body">' +
            '<div class="p2shop-card-title p2shop-c-' + esc(s.rarity) + '">' + esc(s.title) + '</div>' +
            (s.name && s.typeLine && s.name !== s.typeLine ? '<div class="p2shop-card-type">' + esc(s.typeLine) + '</div>' : '') +
            '<div class="p2shop-card-meta">' +
              (m != null ? '<span class="p2shop-pill p2shop-age' + ageClass(m) + (hot ? ' is-filled' : '') + '">' + esc(ageBadge(m, k)) + '</span>' : '') +
              (s.instant ? '<span class="p2shop-pill p2shop-instant">⚡ ' + esc(tt.instant) + '</span>' : '') +
              (s.corrupted ? '<span class="p2shop-pill p2shop-corrupt">' + esc(tt.corrupted) + '</span>' : '') +
              (s.ilvl != null ? '<span class="p2shop-dim">ilvl ' + s.ilvl + '</span>' : '') +
              '<span class="p2shop-dim p2shop-pos">' + esc(tabLabel(s.stash, tt)) + ' · (' + s.x + ',' + s.y + ')</span>' +
            '</div>' +
          '</div>' +
          '<div class="p2shop-card-price">' + esc(priceText(s, k, tt)) + '</div>' +
        '</article>';
      }).join('') + '</div>';
    }

    function gridHtml(items, n, o) {
      o = o || {};
      var tt = t(), k = ko();
      var hi = !!o.highlightId;
      var match = !!o.match;
      var cells = '';
      var lines = '';
      items.forEach(function (s) {
        if (!(hi && s.id === o.highlightId)) cells += tile(s, false);
      });
      if (hi) items.forEach(function (s) { if (s.id === o.highlightId) cells += tile(s, true); });
      function tile(s, isHi) {
        var m = minutesAgo(s);
        var x = Math.min(s.x, n - 1), y = Math.min(s.y, n - 1);
        var w = Math.max(1, Math.min(s.w, n - x)), h = Math.max(1, Math.min(s.h, n - y));
        var ageCls = ageHot(m) ? ageClass(m) : '';
        var pb = priceBadge(s);
        var cls = 'p2shop-tile p2shop-rar-' + esc(s.rarity) + ageCls + (isHi ? ' is-hi' : '') + (hi && !isHi ? ' is-dim' : '') + (match && !hi ? ' is-match' : '');
        var d = Math.floor((m || 0) / 1440);
        return '<button type="button" class="' + cls + '" data-id="' + esc(s.id) + '" style="--x:' + x + ';--y:' + y + ';--w:' + w + ';--h:' + h + '"' +
          ' title="' + esc(s.title + ' · ' + priceText(s, k, tt)) + '" aria-label="' + esc(s.title + ', ' + priceText(s, k, tt)) + '">' +
          iconHtml(s, 'p2shop-tile-icon') +
          (pb && !o.mini ? '<span class="p2shop-tile-price p2shop-cur-' + esc(s.currency) + '">' + esc(pb) + '</span>' : '') +
          (o.showAge && m != null ? '<span class="p2shop-tile-age' + ageCls + '">' + esc(fmt(tt.days, d)) + '</span>' : '') +
          '</button>';
      }
      return '<div class="p2shop-grid n' + n + (o.mini ? ' is-mini' : '') + '" style="--n:' + n + '" data-n="' + n + '">' + cells + lines + '</div>';
    }

    function renderGrid(shownAll) {
      var tt = t();
      // shownAll ignores tab selection; grid picks one tab (mobile) or shows every tab
      if (!shownAll.length) return '<div class="p2shop-note">' + esc(st.items.length ? tt.nothing : tt.nothing) + '</div>';
      var tabs = stashTabs(shownAll);
      var match = filtersActive();
      var html = '<div class="p2shop-grids">';
      var list = st.tab != null && tabs.indexOf(st.tab) >= 0 ? [st.tab] : (st.tab != null ? [tabs[0]] : tabs);
      if (st.view === 'grid' && st.tab == null && tabs.length > 1) {
        // all tabs: one grid per tab
      }
      list.forEach(function (tb) {
        var inTab = shownAll.filter(function (s) { return s.stash === tb; });
        if (!inTab.length) return;
        var n = stashGridSize(shownAll.filter(function (s) { return s.stash === tb; }).concat(st.items.filter(function (s) { return s.stash === tb; })));
        html += '<section class="p2shop-grid-sec">' +
          '<header class="p2shop-grid-head"><span class="p2shop-grid-tab">' + esc(tabLabel(tb, tt)) + '</span>' +
          '<span class="p2shop-chip-n">' + inTab.length + '</span>' +
          (n === 24 ? '<span class="p2shop-dim">' + esc(tt.quad) + '</span>' : '') + '</header>' +
          '<div class="p2shop-grid-scroll">' + gridHtml(inTab, n, { showAge: true, match: match }) + '</div>' +
        '</section>';
      });
      html += '</div>';
      html += '<div class="p2shop-grid-note">' + esc(tt.gridNote) + (list.length > 1 ? ' · ' + esc(tt.gridNoteAll) : '') + '</div>';
      return html;
    }

    function row(k, v) {
      return '<div class="p2shop-kv"><div class="p2shop-kv-k">' + esc(k) + '</div><div class="p2shop-kv-v">' + v + '</div></div>';
    }

    function renderDetail() {
      if (!st.detailId) return '';
      var s = null;
      for (var i = 0; i < st.items.length; i++) if (st.items[i].id === st.detailId) { s = st.items[i]; break; }
      if (!s) return '';
      var tt = t(), k = ko();
      var m = minutesAgo(s);
      var same = st.items.filter(function (o) { return o.stash === s.stash; });
      var n = stashGridSize(same.length ? same : [s]);
      var nav = currentOrder();
      var idx = nav.map(function (o) { return o.id; }).indexOf(s.id);
      var html = '<div class="p2shop-modal" data-act="backdrop"><div class="p2shop-dialog" role="dialog" aria-modal="true" aria-label="' + esc(tt.detail) + '">';
      html += '<div class="p2shop-dialog-bar"><div class="p2shop-handle" aria-hidden="true"></div>' +
        '<div class="p2shop-dialog-nav">' +
        (idx > 0 ? '<button type="button" class="p2shop-nav-btn" data-act="prev" aria-label="' + esc(tt.prev) + '">‹</button>' : '') +
        (idx >= 0 && idx < nav.length - 1 ? '<button type="button" class="p2shop-nav-btn" data-act="next" aria-label="' + esc(tt.next) + '">›</button>' : '') +
        '<button type="button" class="p2shop-close" data-act="close" aria-label="' + esc(tt.close) + '">×</button></div></div>';
      html += '<div class="p2shop-dialog-body">';
      html += '<div class="p2shop-d-head"><div class="p2shop-card-icon p2shop-rar-' + esc(s.rarity) + ' p2shop-d-icon">' + iconHtml(s) + '</div>' +
        '<div><div class="p2shop-d-title p2shop-c-' + esc(s.rarity) + '">' + esc(s.title) + '</div>' +
        (s.name && s.typeLine && s.name !== s.typeLine ? '<div class="p2shop-card-type">' + esc(s.typeLine) + '</div>' : '') +
        (s.corrupted ? '<span class="p2shop-pill p2shop-corrupt">' + esc(k ? '타락' : 'Corrupted') + '</span>' : '') +
        '</div></div>';
      html += '<h4 class="p2shop-h">' + esc(tt.stashPos) + '</h4>';
      html += '<div class="p2shop-mini-wrap">' + gridHtml(same, n, { highlightId: s.id, mini: true }) + '</div>';
      html += '<div class="p2shop-d-pos">📍 ' + esc(tabLabel(s.stash, tt) + ' · ' + fmt(tt.posText, s.x + 1, s.y + 1) + ' (' + fmt(tt.size, s.w, s.h) + ')') + '</div>';
      if (n === 24) html += '<div class="p2shop-d-quad">' + esc(tt.quad) + '</div>';
      html += '<div class="p2shop-panel">';
      html += row(tt.price, '<span class="p2shop-d-price">' + esc(priceText(s, k, tt)) + '</span>' + (s.instant ? ' <span class="p2shop-pill p2shop-instant">⚡ ' + esc(tt.instant) + '</span>' : ''));
      if (m != null) {
        var when = s.indexed ? s.indexed.toLocaleString(k ? 'ko-KR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        html += row(tt.listed, '<span class="p2shop-age' + (ageHot(m) ? ageClass(m) + ' is-hot' : '') + '">' + esc(fmt(tt.ageDetail, ageLong(m, k))) + '</span>' +
          (when ? ' <span class="p2shop-dim">(' + esc(when) + ')</span>' : ''));
      }
      if (s.ilvl != null) html += row(tt.ilvl, esc(s.ilvl));
      html += row(tt.corrupted, '<span' + (s.corrupted ? ' class="p2shop-corrupt-txt"' : '') + '>' + esc(s.corrupted ? tt.yes : tt.no) + '</span>');
      if (s.character) html += row(tt.character, esc(s.character));
      if (s.stackSize != null && s.stackSize > 1) html += row(tt.stack, esc(s.stackSize));
      html += '</div>';
      if (s.properties.length) {
        html += '<h4 class="p2shop-h">' + esc(tt.properties) + '</h4>';
        s.properties.forEach(function (p) {
          html += '<div class="p2shop-prop">' + esc(p[1] ? p[0] + ': ' + p[1] : p[0]) + '</div>';
        });
      }
      if (s.requirements.length) {
        html += '<h4 class="p2shop-h">' + esc(tt.requirements) + '</h4>';
        s.requirements.forEach(function (p) {
          html += '<div class="p2shop-prop">' + esc(p[1] ? p[0] + ': ' + p[1] : p[0]) + '</div>';
        });
      }
      SECTIONS.forEach(function (sec) {
        var mods = s.mods.filter(function (mm) { return mm.section === sec[0]; });
        if (!mods.length) return;
        html += '<h4 class="p2shop-h">' + esc(k ? sec[1] : sec[2]) + '</h4>';
        mods.forEach(function (mm) { html += '<div class="p2shop-mod p2shop-mod-' + sec[0] + '">' + esc(mm.text) + '</div>'; });
      });
      if (typeof opts.onReprice === 'function' || opts.repriceNote) {
        html += '<button type="button" class="p2shop-reprice" data-act="reprice">' + esc(tt.reprice) + '</button>';
        if (opts.repriceNote) {
          html += '<div class="p2shop-reprice-hint">' + esc(k ? '옵션을 체크·해제하며 지금 시세와 바로 비교할 수 있어요' : 'Tick or untick options to compare with current prices') + '</div>';
          if (st.repriceShown) html += '<div class="p2shop-reprice-note" role="status">' + esc(typeof opts.repriceNote === 'object' ? (opts.repriceNote[st.lang] || opts.repriceNote.ko || '') : String(opts.repriceNote)) + '</div>';
        }
      }
      html += '</div></div></div>';
      return html;
    }

    function currentOrder() {
      if (st.view === 'grid') {
        var g = sorted(filtered(false));
        return g;
      }
      return sorted(filtered(false));
    }

    var lastFocusSearch = false, selStart = null;
    function render() {
      var active = document.activeElement;
      lastFocusSearch = !!(active && active.classList && active.classList.contains('p2shop-search-input') && root.contains(active));
      if (lastFocusSearch) selStart = active.selectionStart;
      var shown = sorted(filtered(false));
      var shownAllTabs = sorted(filtered(true));
      var html = renderToolbar();
      if (st.items.length) html += renderSummary(shown);
      html += '<div class="p2shop-body">' + (st.view === 'grid' ? renderGrid(st.tab != null ? shown : shownAllTabs) : renderList(shown)) + '</div>';
      html += renderDetail();
      root.innerHTML = html;
      root.setAttribute('lang', st.lang);
      if (lastFocusSearch) {
        var inp = root.querySelector('.p2shop-search-input');
        if (inp) { inp.focus(); try { inp.setSelectionRange(selStart, selStart); } catch (e) {} }
      }
      document.documentElement.classList.toggle('p2shop-lock', !!st.detailId);
    }

    function openDetail(idv) { st.detailId = idv; st.repriceShown = false; render(); var c = root.querySelector('.p2shop-close'); if (c) c.focus(); }
    function closeDetail() { st.detailId = null; render(); }
    function step(dir) {
      st.repriceShown = false;
      var nav = currentOrder();
      var idx = -1;
      nav.forEach(function (o, i) { if (o.id === st.detailId) idx = i; });
      var nx = idx + dir;
      if (nx >= 0 && nx < nav.length) { st.detailId = nav[nx].id; render(); }
    }

    function onClick(ev) {
      var el = ev.target.closest('[data-seg],[data-chip],[data-act],[data-id]');
      if (!el || !root.contains(el)) {
        if (ev.target.classList && ev.target.classList.contains('p2shop-modal')) closeDetail();
        return;
      }
      if (el.dataset.seg) {
        var v = el.dataset.val;
        if (el.dataset.seg === 'sort') {
          st.sort = v;
          if (typeof opts.onQueryChange === 'function') opts.onQueryChange({ sort: st.sort, status: st.sale });
        } else if (el.dataset.seg === 'sale') {
          st.sale = v === 'any' ? 'any' : 'instant';
          if (typeof opts.onQueryChange === 'function') opts.onQueryChange({ sort: st.sort, status: st.sale });
        } else if (el.dataset.seg === 'view') {
          st.view = v === 'grid' ? 'grid' : 'list';
        }
        render();
        return;
      }
      if (el.dataset.chip) {
        var cv = el.dataset.val, kind = el.dataset.chip;
        if (kind === 'tab') st.tab = cv === '__all' ? null : cv;
        else if (kind === 'rarity') st.rarity = cv;
        else if (kind === 'currency') st.currency = cv;
        render();
        return;
      }
      if (el.dataset.act) {
        var a = el.dataset.act;
        if (a === 'clearSearch') { st.query = ''; render(); var inp = root.querySelector('.p2shop-search-input'); if (inp) inp.focus(); }
        else if (a === 'reset') { st.query = ''; st.rarity = 'all'; st.currency = 'all'; st.tab = null; render(); }
        else if (a === 'close') closeDetail();
        else if (a === 'backdrop') { if (ev.target === el) closeDetail(); }
        else if (a === 'prev') step(-1);
        else if (a === 'next') step(1);
        else if (a === 'reprice') {
          var s = st.items.filter(function (o) { return o.id === st.detailId; })[0];
          if (s && typeof opts.onReprice === 'function') opts.onReprice(s);
          else if (opts.repriceNote) { st.repriceShown = true; render(); var nb = root.querySelector('.p2shop-reprice-note'); if (nb) nb.scrollIntoView({ block: 'nearest' }); }
        }
        return;
      }
      if (el.dataset.id) openDetail(el.dataset.id);
    }
    function onInput(ev) {
      if (ev.target.classList && ev.target.classList.contains('p2shop-search-input')) {
        st.query = ev.target.value;
        render();
      }
    }
    function onKey(ev) {
      if (ev.key === 'Escape' && st.detailId) { closeDetail(); return; }
      if (st.detailId && ev.key === 'ArrowLeft' && !(ev.target && ev.target.tagName === 'INPUT')) { step(-1); return; }
      if (st.detailId && ev.key === 'ArrowRight' && !(ev.target && ev.target.tagName === 'INPUT')) { step(1); return; }
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.classList && ev.target.classList.contains('p2shop-card')) {
        ev.preventDefault();
        openDetail(ev.target.dataset.id);
      }
    }
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('keydown', onKey);
    document.addEventListener('keydown', onKey);

    var view = {
      el: root,
      setLang: function (lang) { st.lang = lang === 'en' ? 'en' : 'ko'; render(); },
      update: function (newEntries, newOpts) {
        if (newOpts) {
          opts = Object.assign({}, opts, newOpts);
          if (newOpts.lang) st.lang = newOpts.lang === 'en' ? 'en' : 'ko';
          if (newOpts.total !== undefined) st.total = newOpts.total != null ? Number(newOpts.total) : null;
          if (newOpts.account !== undefined) st.account = newOpts.account || '';
          if (newOpts.status) { st.serverStatus = newOpts.status === 'any' ? 'any' : 'instant'; st.sale = st.serverStatus; }
          if (newOpts.divineToExalt != null || newOpts.rates) st.rates = Object.assign(baseRates(), {});
        }
        if (newEntries !== undefined) {
          st.items = parseEntries(newEntries);
          if (st.total == null) st.total = st.items.length;
          st.detailId = null;
          if (st.tab != null && stashTabs(st.items).indexOf(st.tab) < 0) st.tab = null;
        }
        render();
      },
      setRates: function (rates, divineToExalt) {
        if (divineToExalt > 0) opts.divineToExalt = divineToExalt;
        opts.rates = Object.assign({}, opts.rates || {}, rates || {});
        st.rates = baseRates();
        render();
      },
      openDetail: openDetail,
      closeDetail: closeDetail,
      getState: function () {
        return { lang: st.lang, view: st.view, sort: st.sort, sale: st.sale, tab: st.tab, rarity: st.rarity, currency: st.currency,
          query: st.query, count: st.items.length, shown: filtered(false).length, total: st.total, rates: Object.assign({}, st.rates) };
      },
      destroy: function () {
        document.removeEventListener('keydown', onKey);
        document.documentElement.classList.remove('p2shop-lock');
        if (root.parentNode) root.parentNode.removeChild(root);
      },
    };
    if (st.total == null && options.total === undefined) st.total = st.items.length;
    render();
    loadLiveRates();
    return view;
  }

  global.PocketPoE2Shop = {
    version: VERSION,
    mount: mount,
    parseEntries: parseEntries,
    stashGridSize: function (entries) { return stashGridSize(parseEntries(entries)); },
  };
})(typeof window !== 'undefined' ? window : this);

/* ---- Example demo data for the web #shop guide (generic account ExileDemo#1234, NOT a real account).
   18 curated example listings across a normal tab and a quad tab; indexed times are relative to "now"
   (AGE_<hours>) so the 3-day / 7-day stale highlights always show. ---- */
(function (global) {
  var DEMO = {"ko":[{"id":"demo00","listing":{"indexed":"AGE_26","stash":{"name":"판매 1","x":0,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":45,"currency":"divine"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQW11bGV0cy9VbmlxdWVzL0FzdHJhbWVudGlzIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/541d1c98f9/Astramentis.png","name":"별의 보석","typeLine":"별의 목걸이","baseType":"별의 목걸이","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"목걸이","values":[],"displayMode":0}],"implicitMods":[{"description":"+12 모든 능력치"}],"explicitMods":[{"description":"+92 모든 능력치"},{"description":"-4 물리 피해 감소"}]}},{"id":"demo01","listing":{"indexed":"AGE_50","stash":{"name":"판매 1","x":1,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":10,"currency":"exalted"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1J1YnlSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/4f0e6f99c1/RubyRing.png","name":"역병 관절","typeLine":"루비 반지","baseType":"루비 반지","ilvl":78,"identified":true,"frameType":2,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"[Resistances|화염] 저항 +24%"}],"explicitMods":[{"description":"마나 최대치 +64"},{"description":"[Dexterity|민첩] +10"},{"description":"생명력 재생 초당 2.4"}]}},{"id":"demo02","listing":{"indexed":"AGE_5","stash":{"name":"판매 1","x":2,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":1,"currency":"chaos"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1NhcHBoaXJlUmluZyIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/14608c24b1/SapphireRing.png","name":"","typeLine":"반짝이는 사파이어 반지","baseType":"사파이어 반지","ilvl":64,"identified":true,"frameType":1,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"[Resistances|냉기] 저항 +22%"}],"explicitMods":[{"description":"생명력 최대치 +41"},{"description":"[Resistances|번개] 저항 +18%"}]}},{"id":"demo03","listing":{"indexed":"AGE_96","stash":{"name":"판매 1","x":4,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":1,"currency":"divine"},"fee":1000},"item":{"w":2,"h":4,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9Ud29IYW5kV2VhcG9ucy9Cb3dzL0Jhc2V0eXBlcy9Cb3cwNyIsInciOjIsImgiOjQsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/7099d311a6/Bow07.png","name":"슬픔의 쐐기털","typeLine":"광신도 활","baseType":"광신도 활","ilvl":81,"identified":true,"frameType":2,"properties":[{"name":"활","values":[],"displayMode":0},{"name":"물리 피해","values":[["62-118",0]],"displayMode":0},{"name":"치명타 명중 확률","values":[["7.00%",0]],"displayMode":0},{"name":"초당 공격 횟수","values":[["1.25",0]],"displayMode":0}],"explicitMods":[{"description":"물리 피해 74% 증가"},{"description":"물리 피해 18~32 추가"},{"description":"공격 속도 12% 증가"},{"description":"치명타 확률 +2.1%"}]}},{"id":"demo04","listing":{"indexed":"AGE_120","stash":{"name":"판매 1","x":6,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":40,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":3,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9CYXNldHlwZXMvQm9keVN0cjEwIiwidyI6MiwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/23e350525b/BodyStr10.png","name":"공포의 껍질","typeLine":"전쟁군주 흉갑","baseType":"전쟁군주 흉갑","ilvl":82,"identified":true,"frameType":2,"properties":[{"name":"방어구","values":[],"displayMode":0},{"name":"방어도","values":[["712",0]],"displayMode":0}],"runeMods":[{"description":"[Resistances|화염] 저항 +12%"}],"explicitMods":[{"description":"방어도 86% 증가"},{"description":"생명력 최대치 +112"},{"description":"[Resistances|냉기] 저항 +38%"},{"description":"[Resistances|번개] 저항 +31%"}]}},{"id":"demo05","listing":{"indexed":"AGE_30","stash":{"name":"판매 1","x":8,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":25,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9IZWxtZXRzL0Jhc2V0eXBlcy9IZWxtZXRJbnQwOCIsInciOjIsImgiOjIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/6e0502ce1f/HelmetInt08.png","name":"","typeLine":"선대의 티아라","baseType":"선대의 티아라","ilvl":82,"identified":true,"frameType":0,"properties":[{"name":"방어구","values":[],"displayMode":0},{"name":"에너지 보호막","values":[["68",0]],"displayMode":0}]}},{"id":"demo06","listing":{"indexed":"AGE_196","stash":{"name":"판매 1","x":10,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":3,"currency":"divine"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvVW5pcXVlcy9EcmVhbUZyYWdtZW50cyIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/9cec05becb/DreamFragments.png","name":"꿈의 조각","typeLine":"사파이어 반지","baseType":"사파이어 반지","ilvl":79,"identified":true,"frameType":3,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"[Resistances|냉기] 저항 +25%"}],"explicitMods":[{"description":"마나 최대치 +30% 증가"},{"description":"[Resistances|냉기] 저항 +38%"},{"description":"동결 면역"}]}},{"id":"demo07","listing":{"indexed":"AGE_9","stash":{"name":"판매 1","x":0,"y":1},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":15,"currency":"exalted"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL0dvbGRSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/a138f2df65/GoldRing.png","name":"슬픔의 띠","typeLine":"황금 반지","baseType":"황금 반지","ilvl":75,"identified":true,"frameType":2,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"아이템 희귀도 12% 증가"}],"explicitMods":[{"description":"생명력 최대치 +78"},{"description":"모든 원소 [Resistances|저항] +14%"}]}},{"id":"demo08","listing":{"indexed":"AGE_3","stash":{"name":"판매 1","x":1,"y":1},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":2,"currency":"divine"}},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1J1YnlSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/4f0e6f99c1/RubyRing.png","name":"운명의 눈","typeLine":"루비 반지","baseType":"루비 반지","ilvl":80,"identified":true,"frameType":2,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"[Resistances|화염] 저항 +26%"}],"explicitMods":[{"description":"화염 피해 24% 증가"},{"description":"생명력 최대치 +65"},{"description":"[Strength|힘] +21"}]}},{"id":"demo09","listing":{"indexed":"AGE_175","stash":{"name":"판매 1","x":0,"y":3},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":5,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvQmFzZXR5cGVzL0dsb3Zlc1N0cjA2IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/20c9cbb22c/GlovesStr06.png","name":"파멸 조임쇠","typeLine":"거대한 미트","baseType":"거대한 미트","ilvl":81,"identified":true,"frameType":2,"properties":[{"name":"방어구","values":[],"displayMode":0},{"name":"방어도","values":[["388",0]],"displayMode":0}],"corrupted":true,"explicitMods":[{"description":"방어도 64% 증가"},{"description":"생명력 최대치 +84"},{"description":"공격 속도 9% 증가"},{"description":"[Resistances|화염] 저항 +27%"}]}},{"id":"demo10","listing":{"indexed":"AGE_70","stash":{"name":"판매 1","x":7,"y":4},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":60,"currency":"divine"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9IZWFkaHVudGVyIiwidyI6MiwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/24accb4eec/Headhunter.png","name":"헤드헌터","typeLine":"무거운 허리띠","baseType":"무거운 허리띠","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"허리띠","values":[],"displayMode":0}],"implicitMods":[{"description":"플라스크로 얻는 생명력 회복 20% 증가"}],"explicitMods":[{"description":"[Strength|힘] +45"},{"description":"[Dexterity|민첩] +42"},{"description":"희귀 몬스터를 처치하면 20초 동안 해당 몬스터의 속성 획득"}]}},{"id":"demo11","listing":{"indexed":"AGE_20","stash":{"name":"쿼드 판매","x":0,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":180,"currency":"divine"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9NYWdlYmxvb2QiLCJ3IjoyLCJoIjoxLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/79ac3ce7d3/Mageblood.png","name":"마법사의 피","typeLine":"특수 허리띠","baseType":"특수 허리띠","ilvl":81,"identified":true,"frameType":3,"properties":[{"name":"허리띠","values":[],"displayMode":0}],"implicitMods":[{"description":"플라스크 효과 지속시간 20% 증가"}],"explicitMods":[{"description":"왼쪽 4개 마법 유틸리티 플라스크가 계속 적용되고 효과 25% 증가"}]}},{"id":"demo12","listing":{"indexed":"AGE_240","stash":{"name":"쿼드 판매","x":3,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":2,"currency":"divine"},"fee":1000},"item":{"w":2,"h":4,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9Ud29IYW5kV2VhcG9ucy9Cb3dzL1VuaXF1ZXMvTGlvbmV5ZXNHbGFyZSIsInciOjIsImgiOjQsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/4c11ee6f9c/LioneyesGlare.png","name":"라이온아이의 섬광","typeLine":"무거운 활","baseType":"무거운 활","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"활","values":[],"displayMode":0}],"explicitMods":[{"description":"물리 피해 150% 증가"},{"description":"공격 속도 10% 증가"},{"description":"멀리 있는 적 명중 시 피해 100% 증폭"}]}},{"id":"demo13","listing":{"indexed":"AGE_60","stash":{"name":"쿼드 판매","x":13,"y":2},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":3,"currency":"divine"}},"item":{"w":2,"h":3,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9CYXNldHlwZXMvQm9keVN0cjEwIiwidyI6MiwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/23e350525b/BodyStr10.png","name":"불길의 장막","typeLine":"전쟁군주 흉갑","baseType":"전쟁군주 흉갑","ilvl":83,"identified":true,"frameType":2,"properties":[{"name":"방어구","values":[],"displayMode":0},{"name":"방어도","values":[["690",0]],"displayMode":0}],"fracturedMods":[{"description":"생명력 최대치 +120"}],"explicitMods":[{"description":"방어도 92% 증가"},{"description":"모든 원소 [Resistances|저항] +16%"},{"description":"[Resistances|혼돈] 저항 +21%"}]}},{"id":"demo14","listing":{"indexed":"AGE_8","stash":{"name":"쿼드 판매","x":20,"y":20},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":25,"currency":"divine"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvVW5pcXVlcy9PcmlnaW5hbFNpbiIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/b911400c32/OriginalSin.png","name":"원죄","typeLine":"자수정 반지","baseType":"자수정 반지","ilvl":82,"identified":true,"frameType":3,"properties":[{"name":"반지","values":[],"displayMode":0}],"implicitMods":[{"description":"[Resistances|혼돈] 저항 +11%"}],"explicitMods":[{"description":"원소 피해를 [Chaos|혼돈] 피해로 전환"}]}},{"id":"demo15","listing":{"indexed":"AGE_140","stash":{"name":"쿼드 판매","x":5,"y":13},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":8,"currency":"chaos"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvQmFzZXR5cGVzL0dsb3Zlc1N0cjA2IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/20c9cbb22c/GlovesStr06.png","name":"종말의 손아귀","typeLine":"거대한 미트","baseType":"거대한 미트","ilvl":82,"identified":true,"frameType":2,"properties":[{"name":"방어구","values":[],"displayMode":0},{"name":"방어도","values":[["402",0]],"displayMode":0}],"desecratedMods":[{"description":"물리 피해의 5%를 생명력으로 흡수"}],"explicitMods":[{"description":"방어도 71% 증가"},{"description":"생명력 최대치 +90"}]}},{"id":"demo16","listing":{"indexed":"AGE_48","stash":{"name":"쿼드 판매","x":16,"y":7},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":6,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvQmFzZXR5cGVzL0JlbHQwOSIsInciOjIsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/3299e86495/Belt09.png","name":"고통의 올가미","typeLine":"무거운 허리띠","baseType":"무거운 허리띠","ilvl":79,"identified":true,"frameType":2,"properties":[{"name":"허리띠","values":[],"displayMode":0}],"explicitMods":[{"description":"생명력 최대치 +95"},{"description":"[Strength|힘] +28"},{"description":"[Resistances|냉기] 저항 +30%"}]}},{"id":"demo17","listing":{"indexed":"AGE_15","stash":{"name":"쿼드 판매","x":22,"y":14},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQW11bGV0cy9CYXNldHlwZXMvR29sZEFtdWxldCIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/7da5b5dc6e/GoldAmulet.png","name":"","typeLine":"해진 황금 목걸이","baseType":"황금 목걸이","ilvl":70,"identified":true,"frameType":1,"properties":[{"name":"목걸이","values":[],"displayMode":0}],"explicitMods":[{"description":"[Intelligence|지능] +18"}]}}],"en":[{"id":"demo00","listing":{"indexed":"AGE_26","stash":{"name":"Sale 1","x":0,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":45,"currency":"divine"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQW11bGV0cy9VbmlxdWVzL0FzdHJhbWVudGlzIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/541d1c98f9/Astramentis.png","name":"Astramentis","typeLine":"Stellar Amulet","baseType":"Stellar Amulet","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"Amulet","values":[],"displayMode":0}],"implicitMods":[{"description":"+12 to all Attributes"}],"explicitMods":[{"description":"+92 to all Attributes"},{"description":"-4 Physical Damage taken from Hits"}]}},{"id":"demo01","listing":{"indexed":"AGE_50","stash":{"name":"Sale 1","x":1,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":10,"currency":"exalted"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1J1YnlSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/4f0e6f99c1/RubyRing.png","name":"Plague Knuckle","typeLine":"Ruby Ring","baseType":"Ruby Ring","ilvl":78,"identified":true,"frameType":2,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"+24% to [Resistances|Fire] Resistance"}],"explicitMods":[{"description":"+64 to maximum Mana"},{"description":"+10 to [Dexterity|Dexterity]"},{"description":"2.4 Life Regeneration per second"}]}},{"id":"demo02","listing":{"indexed":"AGE_5","stash":{"name":"Sale 1","x":2,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":1,"currency":"chaos"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1NhcHBoaXJlUmluZyIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/14608c24b1/SapphireRing.png","name":"","typeLine":"Glinting Sapphire Ring","baseType":"Sapphire Ring","ilvl":64,"identified":true,"frameType":1,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"+22% to [Resistances|Cold] Resistance"}],"explicitMods":[{"description":"+41 to maximum Life"},{"description":"+18% to [Resistances|Lightning] Resistance"}]}},{"id":"demo03","listing":{"indexed":"AGE_96","stash":{"name":"Sale 1","x":4,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":1,"currency":"divine"},"fee":1000},"item":{"w":2,"h":4,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9Ud29IYW5kV2VhcG9ucy9Cb3dzL0Jhc2V0eXBlcy9Cb3cwNyIsInciOjIsImgiOjQsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/7099d311a6/Bow07.png","name":"Sorrow Stinger","typeLine":"Fanatic Bow","baseType":"Fanatic Bow","ilvl":81,"identified":true,"frameType":2,"properties":[{"name":"Bow","values":[],"displayMode":0},{"name":"Physical Damage","values":[["62-118",0]],"displayMode":0},{"name":"Critical Hit Chance","values":[["7.00%",0]],"displayMode":0},{"name":"Attacks per Second","values":[["1.25",0]],"displayMode":0}],"explicitMods":[{"description":"74% increased Physical Damage"},{"description":"Adds 18 to 32 Physical Damage"},{"description":"12% increased Attack Speed"},{"description":"+2.1% to Critical Hit Chance"}]}},{"id":"demo04","listing":{"indexed":"AGE_120","stash":{"name":"Sale 1","x":6,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":40,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":3,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9CYXNldHlwZXMvQm9keVN0cjEwIiwidyI6MiwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/23e350525b/BodyStr10.png","name":"Dread Carapace","typeLine":"Warlord Cuirass","baseType":"Warlord Cuirass","ilvl":82,"identified":true,"frameType":2,"properties":[{"name":"Armour","values":[],"displayMode":0},{"name":"Armour","values":[["712",0]],"displayMode":0}],"runeMods":[{"description":"+12% to [Resistances|Fire] Resistance"}],"explicitMods":[{"description":"86% increased Armour"},{"description":"+112 to maximum Life"},{"description":"+38% to [Resistances|Cold] Resistance"},{"description":"+31% to [Resistances|Lightning] Resistance"}]}},{"id":"demo05","listing":{"indexed":"AGE_30","stash":{"name":"Sale 1","x":8,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":25,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9IZWxtZXRzL0Jhc2V0eXBlcy9IZWxtZXRJbnQwOCIsInciOjIsImgiOjIsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/6e0502ce1f/HelmetInt08.png","name":"","typeLine":"Ancestral Tiara","baseType":"Ancestral Tiara","ilvl":82,"identified":true,"frameType":0,"properties":[{"name":"Armour","values":[],"displayMode":0},{"name":"Energy Shield","values":[["68",0]],"displayMode":0}]}},{"id":"demo06","listing":{"indexed":"AGE_196","stash":{"name":"Sale 1","x":10,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":3,"currency":"divine"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvVW5pcXVlcy9EcmVhbUZyYWdtZW50cyIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/9cec05becb/DreamFragments.png","name":"Dream Fragments","typeLine":"Sapphire Ring","baseType":"Sapphire Ring","ilvl":79,"identified":true,"frameType":3,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"+25% to [Resistances|Cold] Resistance"}],"explicitMods":[{"description":"30% increased maximum Mana"},{"description":"+38% to [Resistances|Cold] Resistance"},{"description":"Cannot be Frozen"}]}},{"id":"demo07","listing":{"indexed":"AGE_9","stash":{"name":"Sale 1","x":0,"y":1},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":15,"currency":"exalted"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL0dvbGRSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/a138f2df65/GoldRing.png","name":"Sorrow Band","typeLine":"Gold Ring","baseType":"Gold Ring","ilvl":75,"identified":true,"frameType":2,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"12% increased Rarity of Items found"}],"explicitMods":[{"description":"+78 to maximum Life"},{"description":"+14% to all Elemental [Resistances|Resistances]"}]}},{"id":"demo08","listing":{"indexed":"AGE_3","stash":{"name":"Sale 1","x":1,"y":1},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":2,"currency":"divine"}},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvQmFzZXR5cGVzL1J1YnlSaW5nIiwidyI6MSwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/4f0e6f99c1/RubyRing.png","name":"Fate Eye","typeLine":"Ruby Ring","baseType":"Ruby Ring","ilvl":80,"identified":true,"frameType":2,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"+26% to [Resistances|Fire] Resistance"}],"explicitMods":[{"description":"24% increased Fire Damage"},{"description":"+65 to maximum Life"},{"description":"+21 to [Strength|Strength]"}]}},{"id":"demo09","listing":{"indexed":"AGE_175","stash":{"name":"Sale 1","x":0,"y":3},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":5,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvQmFzZXR5cGVzL0dsb3Zlc1N0cjA2IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/20c9cbb22c/GlovesStr06.png","name":"Doom Vise","typeLine":"Massive Mitts","baseType":"Massive Mitts","ilvl":81,"identified":true,"frameType":2,"properties":[{"name":"Armour","values":[],"displayMode":0},{"name":"Armour","values":[["388",0]],"displayMode":0}],"corrupted":true,"explicitMods":[{"description":"64% increased Armour"},{"description":"+84 to maximum Life"},{"description":"9% increased Attack Speed"},{"description":"+27% to [Resistances|Fire] Resistance"}]}},{"id":"demo10","listing":{"indexed":"AGE_70","stash":{"name":"Sale 1","x":7,"y":4},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":60,"currency":"divine"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9IZWFkaHVudGVyIiwidyI6MiwiaCI6MSwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/24accb4eec/Headhunter.png","name":"Headhunter","typeLine":"Heavy Belt","baseType":"Heavy Belt","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"Belt","values":[],"displayMode":0}],"implicitMods":[{"description":"20% increased Life Recovery from Flasks"}],"explicitMods":[{"description":"+45 to [Strength|Strength]"},{"description":"+42 to [Dexterity|Dexterity]"},{"description":"When you Kill a Rare monster, you gain its Modifiers for 20 seconds"}]}},{"id":"demo11","listing":{"indexed":"AGE_20","stash":{"name":"Quad Sale","x":0,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":180,"currency":"divine"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvVW5pcXVlcy9NYWdlYmxvb2QiLCJ3IjoyLCJoIjoxLCJzY2FsZSI6MSwicmVhbG0iOiJwb2UyIn1d/79ac3ce7d3/Mageblood.png","name":"Mageblood","typeLine":"Utility Belt","baseType":"Utility Belt","ilvl":81,"identified":true,"frameType":3,"properties":[{"name":"Belt","values":[],"displayMode":0}],"implicitMods":[{"description":"20% increased Flask Effect Duration"}],"explicitMods":[{"description":"Leftmost 4 Magic Utility Flasks constantly apply their Flask Effects and 25% increased Effect"}]}},{"id":"demo12","listing":{"indexed":"AGE_240","stash":{"name":"Quad Sale","x":3,"y":0},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":2,"currency":"divine"},"fee":1000},"item":{"w":2,"h":4,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvV2VhcG9ucy9Ud29IYW5kV2VhcG9ucy9Cb3dzL1VuaXF1ZXMvTGlvbmV5ZXNHbGFyZSIsInciOjIsImgiOjQsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/4c11ee6f9c/LioneyesGlare.png","name":"Lioneye's Glare","typeLine":"Heavy Bow","baseType":"Heavy Bow","ilvl":80,"identified":true,"frameType":3,"properties":[{"name":"Bow","values":[],"displayMode":0}],"explicitMods":[{"description":"150% increased Physical Damage"},{"description":"10% increased Attack Speed"},{"description":"Hits deal 100% more Damage to Distant Enemies"}]}},{"id":"demo13","listing":{"indexed":"AGE_60","stash":{"name":"Quad Sale","x":13,"y":2},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":3,"currency":"divine"}},"item":{"w":2,"h":3,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9Cb2R5QXJtb3Vycy9CYXNldHlwZXMvQm9keVN0cjEwIiwidyI6MiwiaCI6Mywic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/23e350525b/BodyStr10.png","name":"Blaze Shroud","typeLine":"Warlord Cuirass","baseType":"Warlord Cuirass","ilvl":83,"identified":true,"frameType":2,"properties":[{"name":"Armour","values":[],"displayMode":0},{"name":"Armour","values":[["690",0]],"displayMode":0}],"fracturedMods":[{"description":"+120 to maximum Life"}],"explicitMods":[{"description":"92% increased Armour"},{"description":"+16% to all Elemental [Resistances|Resistances]"},{"description":"+21% to [Resistances|Chaos] Resistance"}]}},{"id":"demo14","listing":{"indexed":"AGE_8","stash":{"name":"Quad Sale","x":20,"y":20},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":25,"currency":"divine"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvUmluZ3MvVW5pcXVlcy9PcmlnaW5hbFNpbiIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/b911400c32/OriginalSin.png","name":"Original Sin","typeLine":"Amethyst Ring","baseType":"Amethyst Ring","ilvl":82,"identified":true,"frameType":3,"properties":[{"name":"Ring","values":[],"displayMode":0}],"implicitMods":[{"description":"+11% to [Resistances|Chaos] Resistance"}],"explicitMods":[{"description":"Elemental Damage converted to [Chaos|Chaos] Damage"}]}},{"id":"demo15","listing":{"indexed":"AGE_140","stash":{"name":"Quad Sale","x":5,"y":13},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":8,"currency":"chaos"},"fee":1000},"item":{"w":2,"h":2,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQXJtb3Vycy9HbG92ZXMvQmFzZXR5cGVzL0dsb3Zlc1N0cjA2IiwidyI6MiwiaCI6Miwic2NhbGUiOjEsInJlYWxtIjoicG9lMiJ9XQ/20c9cbb22c/GlovesStr06.png","name":"Doom Grasp","typeLine":"Massive Mitts","baseType":"Massive Mitts","ilvl":82,"identified":true,"frameType":2,"properties":[{"name":"Armour","values":[],"displayMode":0},{"name":"Armour","values":[["402",0]],"displayMode":0}],"desecratedMods":[{"description":"5% of Physical Damage Leeched as Life"}],"explicitMods":[{"description":"71% increased Armour"},{"description":"+90 to maximum Life"}]}},{"id":"demo16","listing":{"indexed":"AGE_48","stash":{"name":"Quad Sale","x":16,"y":7},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"price":{"type":"~b/o","amount":6,"currency":"exalted"},"fee":1000},"item":{"w":2,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQmVsdHMvQmFzZXR5cGVzL0JlbHQwOSIsInciOjIsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/3299e86495/Belt09.png","name":"Pain Noose","typeLine":"Heavy Belt","baseType":"Heavy Belt","ilvl":79,"identified":true,"frameType":2,"properties":[{"name":"Belt","values":[],"displayMode":0}],"explicitMods":[{"description":"+95 to maximum Life"},{"description":"+28 to [Strength|Strength]"},{"description":"+30% to [Resistances|Cold] Resistance"}]}},{"id":"demo17","listing":{"indexed":"AGE_15","stash":{"name":"Quad Sale","x":22,"y":14},"account":{"name":"ExileDemo#1234","lastCharacterName":"ExileDemo"},"fee":1000},"item":{"w":1,"h":1,"icon":"https://web.poecdn.com/gen/image/WzI1LDE0LHsiZiI6IjJESXRlbXMvQW11bGV0cy9CYXNldHlwZXMvR29sZEFtdWxldCIsInciOjEsImgiOjEsInNjYWxlIjoxLCJyZWFsbSI6InBvZTIifV0/7da5b5dc6e/GoldAmulet.png","name":"","typeLine":"Tattered Gold Amulet","baseType":"Gold Amulet","ilvl":70,"identified":true,"frameType":1,"properties":[{"name":"Amulet","values":[],"displayMode":0}],"explicitMods":[{"description":"+18 to [Intelligence|Intelligence]"}]}}]};
  function demoEntries(lang) {
    var src = DEMO[lang === 'en' ? 'en' : 'ko'];
    var now = Date.now();
    return src.map(function (e) {
      var c = JSON.parse(JSON.stringify(e));
      var m = /^AGE_(\d+)$/.exec(c.listing.indexed || '');
      if (m) c.listing.indexed = new Date(now - Number(m[1]) * 3600000).toISOString();
      return c;
    });
  }
  if (global.PocketPoE2Shop) {
    global.PocketPoE2Shop.demoEntries = demoEntries;
    global.PocketPoE2Shop.demoAccount = 'ExileDemo#1234';
  }
})(typeof window !== 'undefined' ? window : this);
