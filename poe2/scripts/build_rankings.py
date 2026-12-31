#!/usr/bin/env python3
"""Pocket PoE2 - daily white-base & unique market rankings from the official PoE2 trade site.

Data sources (official GGG / Kakao only):
  * leagues : https://www.pathofexile.com/api/trade2/data/leagues  (+ Kakao for Korean league name)
  * items   : https://www.pathofexile.com/api/trade2/data/items  +  https://poe.kakaogames.com/api/trade2/data/items
  * prices  : POST /api/trade2/search/poe2/{league} + GET /api/trade2/fetch/...  (rate-limit headers obeyed)
  * rates   : GGG hourly Currency Exchange  https://web.poecdn.com/api/currency-exchange/poe2/{hour}
Output: market_rankings.json (schemaVersion 1).

Usage: python3 poe2/scripts/build_rankings.py --out poe2/db/market_rankings.json [--mode full|fast]
         [--limit-bases N] [--limit-uniques N] [--no-discovery]
  --mode full (default): re-price every item already in --out (curated + previously discovered), run discovery of new
         popular ilvl82+ bases, new 'any item level' bases and expensive uniques, then write the merged result.
  --mode fast (every 4 h): refresh currency rates and re-price the items already in --out only (no discovery sweep).
         Items found by an earlier full run are kept.
White bases:
  * ilvl 82+ tier (minIlvl 82, exceptional quality>=21 with minIlvl 81), kept when median >= 1 Exalted (WHITE_MIN_EXALTED)
  * 'any item level' / 레벨 무관 tier (minIlvl null): every curated + previously listed base is also priced without an
    item-level filter and kept when median >= 1 Exalted (WHITE_MIN_EXALTED). IDs: <slug>_82 / <slug>_81_exc / <slug>_any.
"""
import argparse, collections, datetime, gzip, json, os, re, statistics, sys, tempfile, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
UA = 'PocketPoE2-MarketRankings/1.0 (appbee.co.kr; contact: hongkin0220@gmail.com)'
GLOBAL = 'https://www.pathofexile.com'
KAKAO = 'https://poe.kakaogames.com'
CX = 'https://web.poecdn.com/api/currency-exchange/poe2/'
CX_CATALOG = 'https://appbee.co.kr/poe2/db/cx_catalog.json.gz'
DEPLOYED = 'https://appbee.co.kr/poe2/db/market_rankings.json'
KST = datetime.timezone(datetime.timedelta(hours=9))
EXALTED_META = 'Metadata/Items/Currency/CurrencyAddModToRare'
DIVINE_META = 'Metadata/Items/Currency/CurrencyModValues'
CORE_CURRENCY = {
    'Exalted Orb': EXALTED_META, 'Divine Orb': DIVINE_META, 'Chaos Orb': 'Metadata/Items/Currency/CurrencyRerollRare',
    'Orb of Annulment': 'Metadata/Items/Currency/CurrencyRemoveMod', 'Regal Orb': 'Metadata/Items/Currency/CurrencyUpgradeMagicToRare',
    'Orb of Alchemy': 'Metadata/Items/Currency/CurrencyUpgradeToRare', 'Vaal Orb': 'Metadata/Items/Currency/CurrencyCorrupt',
    'Mirror of Kalandra': 'Metadata/Items/Currency/CurrencyDuplicate',
}
STATUS = 'available'          # instant buyout + online in-person sellers
BASE_ILVL = 82
EXC_ILVL = 81
MIN_LISTINGS = 3
MIN_EXALTED_FALLBACK = 10.0   # cutoff if no chaos rate; normally cutoff = 1 Chaos (live)
CHAOS_META = 'Metadata/Items/Currency/CurrencyRerollRare'
MAX_UNIQUES = 50
MIN_RESULTS = 5            # fewer bases/uniques than this => keep old JSON, exit 2
WHITE_MIN_EXALTED = 1.0    # every white-base tier (레벨 무관 / ilvl 82+ / exceptional): keep when median >= 1 Exalted
                           # (the app has its own min-price filter: 1/5/10/50 Ex, 1 Div, custom)
ANY_MIN_EXALTED = WHITE_MIN_EXALTED
# fast refresh (every 4 hours): re-price at most this many rows per tier (most expensive first); rows beyond the cap are
# carried over unchanged so the run stays bounded.
FAST_CAP = {'high': 60, 'any': 60, 'exc': 10, 'uniq': 50}

# --- curated endgame white bases (top drop-level per defence type / weapon class + popular crafting accessories)
# (nameEn, category, tradeCategory)
BASES = [
    # body armour
    ('Warlord Cuirass', 'armour', 'armour.chest'), ('Corsair Coat', 'armour', 'armour.chest'),
    ('Feathered Raiment', 'armour', 'armour.chest'), ('Thane Mail', 'armour', 'armour.chest'),
    ('Seastorm Mantle', 'armour', 'armour.chest'), ('Austere Garb', 'armour', 'armour.chest'),
    # helmets
    ('Imperial Greathelm', 'armour', 'armour.helmet'), ('Freebooter Cap', 'armour', 'armour.helmet'),
    ('Ancestral Tiara', 'armour', 'armour.helmet'), ('Gladiatorial Helm', 'armour', 'armour.helmet'),
    ('Cryptic Crown', 'armour', 'armour.helmet'), ('Grinning Mask', 'armour', 'armour.helmet'),
    # gloves
    ('Massive Mitts', 'armour', 'armour.gloves'), ('Polished Bracers', 'armour', 'armour.gloves'),
    ('Sirenscale Gloves', 'armour', 'armour.gloves'), ('Blacksteel Gauntlets', 'armour', 'armour.gloves'),
    ('Adherent Cuffs', 'armour', 'armour.gloves'), ('Secured Wraps', 'armour', 'armour.gloves'),
    # boots
    ('Tasalian Greaves', 'armour', 'armour.boots'), ('Drakeskin Boots', 'armour', 'armour.boots'),
    ('Sekhema Sandals', 'armour', 'armour.boots'), ('Blacksteel Sabatons', 'armour', 'armour.boots'),
    ('Cryptic Leggings', 'armour', 'armour.boots'), ('Daggerfoot Shoes', 'armour', 'armour.boots'),
    # off-hand
    ('Tawhoan Tower Shield', 'armour', 'armour.towershield'), ('Golden Targe', 'armour', 'armour.targe'),
    ('Blacksteel Crest Shield', 'armour', 'armour.crestshield'), ('Desert Buckler', 'armour', 'armour.buckler'),
    ('Tasalian Focus', 'armour', 'armour.focus'),
    # weapons
    ('Gemini Bow', 'weapon', 'weapon.bow'), ('Fanatic Bow', 'weapon', 'weapon.bow'),
    ('Siege Crossbow', 'weapon', 'weapon.crossbow'), ('Gemini Crossbow', 'weapon', 'weapon.crossbow'),
    ('Twisted Wand', 'weapon', 'weapon.wand'), ('Permafrost Staff', 'weapon', 'weapon.staff'),
    ('Reflecting Staff', 'weapon', 'weapon.staff'), ('Aegis Quarterstaff', 'weapon', 'weapon.warstaff'),
    ('Grand Spear', 'weapon', 'weapon.spear'), ('Fortified Hammer', 'weapon', 'weapon.onemace'),
    ('Ruination Maul', 'weapon', 'weapon.twomace'), ('Maji Talisman', 'weapon', 'weapon.talisman'),
    ('Chronal Sceptre', 'weapon', 'weapon.sceptre'),
    # accessories
    ('Sapphire Ring', 'accessory', 'accessory.ring'), ('Ruby Ring', 'accessory', 'accessory.ring'),
    ('Topaz Ring', 'accessory', 'accessory.ring'), ('Amethyst Ring', 'accessory', 'accessory.ring'),
    ('Prismatic Ring', 'accessory', 'accessory.ring'), ('Gold Ring', 'accessory', 'accessory.ring'),
    ('Emerald Ring', 'accessory', 'accessory.ring'), ('Solar Amulet', 'accessory', 'accessory.amulet'),
    ('Gold Amulet', 'accessory', 'accessory.amulet'), ('Lapis Amulet', 'accessory', 'accessory.amulet'),
    ('Heavy Belt', 'accessory', 'accessory.belt'), ('Utility Belt', 'accessory', 'accessory.belt'),
]
# exceptional (quality >= 21) versions of popular bases
EXCEPTIONAL = ['Feathered Raiment', 'Austere Garb', 'Corsair Coat', 'Gemini Bow', 'Siege Crossbow', 'Twisted Wand']

UNIQUES = [
    'Headhunter', 'Mageblood', 'Temporalis', 'Astramentis', 'Ingenuity', 'Dream Fragments', 'Against the Darkness',
    'Controlled Metamorphosis', "Kalandra's Touch", 'Rite of Passage', 'Original Sin', 'Morior Invictus',
    'Hand of Wisdom and Action', "Atziri's Acuity", 'Prism of Belief', 'Svalinn', 'Ghostwrithe', 'Heroic Tragedy',
    'Megalomaniac', 'From Nothing', 'Grand Spectrum', 'Darkness Enthroned', 'Strugglescream', "Atziri's Disdain",
    'The Adorned', 'Bones of Ullr', 'Defiance of Destiny', 'Polcirkeln', "Ventor's Gamble", "Ming's Heart",
    'Death Rush', 'Seed of Cataclysm', 'Carnage Heart', 'Choir of the Storm', 'The Taming', "Shavronne's Satchel",
    "Doryani's Prototype", 'Ab Aeterno', 'Briarpatch', "Zerphi's Genesis", 'Necromantle', "Kaom's Heart",
    'Tabula Rasa', 'Sacred Flame', "Arvil's Wheel", 'Perfidy', 'Quill Rain', 'The Unborn Lich', "Lioneye's Glare",
    'Widowhail', "Nazir's Judgement", 'Pillar of the Caged God', 'Trephina', "Cospri's Will", "Voll's Protector",
    'Skin of the Loyal', "Olroth's Resolve", 'Keeper of the Arc', 'Bijouborne', 'Blackheart', "Thief's Torment",
    'Soul Tether', "Atziri's Step", "Chernobog's Pillar", 'Sacrosanctum', "Saffell's Frame", 'Melting Maelstrom',
    "Mahuxotl's Machination", 'Collapsing Horizon', "Atziri's Rule", 'The Coming Calamity', 'Hateforge',
]
SHIELD_KO = {'armour.towershield': '방패', 'armour.targe': '방패', 'armour.crestshield': '방패', 'armour.shield': '방패'}
SHIELD_EN = {'armour.towershield': 'Shield', 'armour.targe': 'Shield', 'armour.crestshield': 'Shield'}

def log(*a):
    print(time.strftime('%H:%M:%S'), *a, file=sys.stderr, flush=True)

# ---------------------------------------------------------------- rate limiting
class RateLimiter:
    """GGG trade API rate limiting, tracked PER RULE (per window).

    Why per rule: X-Rate-Limit-Ip-State reports the hit count of each window separately, including the long
    6-hour window (search 600:21600, fetch 1000:21600). The previous version kept ONE timestamp list per policy
    and, when the server's 6-hour count was higher than ours, appended the missing hits stamped 'now'. Those
    fake 'now' stamps then also filled the 10 s / 60 s / 300 s windows, so the short-window counts no longer
    matched reality and the script kept running into 429 (Retry-After 600 s) every ~10 items.
    Now each (policy, window) keeps its own request times, and server-reported hits that we did not send are
    added only to that window. Server hits are placed at the time of the server's answer (the latest they can
    have happened), so they leave the window by themselves.

    Limits: every rule GGG returns is obeyed with a safety margin (mx-2 for mx >= 4, mx-1 for mx 2..3) to leave
    room for the user's own trade searches on the same home IP, plus EXTRA_CAPS (search: at most 12 per 60 s).
    Plus minimum spacing and a buffer after each window reset. On 429 the request waits Retry-After (or the
    restriction time from the state header) and is retried instead of aborting the run.
    """
    MIN_INTERVAL = 1.5        # seconds between consecutive trade API requests (search/fetch)
    SEARCH_MIN_INTERVAL = 0.0 # seconds between consecutive searches (0 = off; MIN_INTERVAL still applies)
    RESET_BUFFER = 1.5        # extra seconds after a window reset before using it again
    # own stricter caps (max requests, period seconds), applied on top of the server rules
    EXTRA_CAPS = {'search': [(12, 60)], 'fetch': []}
    # Hidden limit (not advertised in GGG's rate-limit headers): since 2026-12-17 the trade API answers
    # 429 with Retry-After 600 after roughly 16 requests within ~12 minutes (observed per endpoint).
    # Stay at or below HIDDEN_MAX requests per HIDDEN_WINDOW seconds for search and for fetch separately.
    HIDDEN_MAX = 14
    HIDDEN_WINDOW = 720
    STATE_KEEP = 21600 + 600      # keep 6 h of history (+margin) in the state file
    STATE_DIR = os.path.expanduser('~/Library/Application Support/appbee_poe2_market')
    DEFAULTS = {'search': [(5, 10, 60), (15, 60, 300), (30, 300, 1800), (600, 21600, 3600)],
                'fetch': [(12, 4, 10), (16, 12, 300), (50, 300, 300), (1000, 21600, 1800)]}

    @staticmethod
    def safe_limit(mx):
        if mx >= 4:
            return max(1, mx - 2)
        if mx >= 2:
            return max(1, mx - 1)
        return 1

    def __init__(self, state_path=None):
        self.rules = {k: list(v) for k, v in self.DEFAULTS.items()}   # pol -> [(mx, period, penalty)]
        self.hist = collections.defaultdict(list)     # (pol, period) -> [request times]
        self.blocked_until = collections.defaultdict(float)
        self.last_req = 0.0
        self.last_search = 0.0
        self.sent = collections.Counter()             # pol -> requests sent in this run
        self.own = {'search': [], 'fetch': []}         # requests WE sent (persisted); server-reported extra hits are not
        self.logged_first = set()
        if state_path is None:
            state_path = (os.path.join(self.STATE_DIR, 'rate_state.json') if os.path.isdir(self.STATE_DIR)
                          else os.path.join(tempfile.gettempdir(), 'poe2_market_rate_state.json'))
        self.state_path = state_path
        self._load_state()

    # ---- persistent request history shared by consecutive runs / processes on this Mac
    def _load_state(self):
        try:
            with open(self.state_path, encoding='utf-8') as f:
                st = json.load(f)
        except (OSError, ValueError):
            return
        now = time.time()
        n = 0
        for pol in ('search', 'fetch'):
            ts = sorted(float(t) for t in (st.get('sent') or {}).get(pol, []) if now - float(t) < self.STATE_KEEP)
            if ts:
                self._record(pol, ts)
                self.own[pol] = ts
                n += len(ts)
            b = float((st.get('blocked_until') or {}).get(pol, 0) or 0)
            if b > now:
                self.blocked_until[pol] = b
        if n:
            log(f'rate state loaded from {self.state_path}: {n} earlier trade requests in the last 6 h '
                f'(search {self.hidden_count("search")}, fetch {self.hidden_count("fetch")} in last {self.HIDDEN_WINDOW}s)')

    def save_state(self):
        if not self.state_path:
            return
        now = time.time()
        st = {'savedAt': now, 'sent': {}, 'blocked_until': {}}
        for pol in ('search', 'fetch'):
            self.own[pol] = [t for t in self.own[pol] if now - t < self.STATE_KEEP]
            st['sent'][pol] = sorted(round(t, 3) for t in self.own[pol])
            st['blocked_until'][pol] = self.blocked_until[pol] if self.blocked_until[pol] > now else 0
        try:
            tmp = self.state_path + '.tmp'
            with open(tmp, 'w', encoding='utf-8') as f:
                json.dump(st, f)
            os.replace(tmp, self.state_path)
        except OSError as e:
            log('  rate state save failed:', e)

    def _periods(self, pol):
        pers = [per for _mx, per, _b in self.rules[pol]]
        for _lim, per in self.EXTRA_CAPS.get(pol, []):
            if per not in pers:
                pers.append(per)
        if self.HIDDEN_WINDOW not in pers:
            pers.append(self.HIDDEN_WINDOW)
        return pers

    def _record(self, pol, times):
        for per in self._periods(pol):
            self.hist[(pol, per)].extend(times)

    def hidden_count(self, pol, now=None):
        now = time.time() if now is None else now
        return len([t for t in self.hist[(pol, self.HIDDEN_WINDOW)] if now - t < self.HIDDEN_WINDOW])

    def _caps(self, pol):
        caps = {}
        for mx, per, _ban in self.rules[pol]:
            lim = self.safe_limit(mx)
            if per > 600:          # long windows: keep a small reserve only
                lim = max(1, mx - 5)
            caps[per] = min(caps.get(per, lim), lim)
        for lim, per in self.EXTRA_CAPS.get(pol, []):
            caps[per] = min(caps.get(per, lim), lim)
        caps[self.HIDDEN_WINDOW] = min(caps.get(self.HIDDEN_WINDOW, self.HIDDEN_MAX), self.HIDDEN_MAX)
        return sorted(caps.items())   # [(period, allowed)]

    def _times(self, pol, per, now):
        key = (pol, per)
        h = sorted(t for t in self.hist[key] if now - t < per)
        self.hist[key] = h
        return h

    def wait(self, pol):
        while True:
            now = time.time()
            sleep = 0.0
            if now < self.blocked_until[pol]:
                sleep = self.blocked_until[pol] - now
            if self.last_req:
                sleep = max(sleep, self.last_req + self.MIN_INTERVAL - now)
            if pol == 'search' and self.last_search:
                sleep = max(sleep, self.last_search + self.SEARCH_MIN_INTERVAL - now)
            for per, allowed in self._caps(pol):
                win = self._times(pol, per, now)
                if len(win) >= allowed:
                    sleep = max(sleep, win[len(win) - allowed] + per - now + self.RESET_BUFFER)
            if sleep <= 0:
                self._record(pol, [now])
                self.own[pol].append(now)
                self.sent[pol] += 1
                self.last_req = now
                if pol == 'search':
                    self.last_search = now
                self.save_state()
                return
            if sleep > 5:
                log(f'  rate-limit wait {pol} {sleep:.0f}s')
            time.sleep(sleep)

    def update(self, pol, headers, status=200):
        rules = (headers.get('X-Rate-Limit-Rules') or '').split(',')
        new = []
        now = time.time()
        restricted = 0
        for r in rules:
            r = r.strip()
            spec = headers.get(f'X-Rate-Limit-{r}')
            state = headers.get(f'X-Rate-Limit-{r}-State')
            if not spec:
                continue
            try:
                specs = [tuple(int(x) for x in s.split(':')) for s in spec.split(',') if s.strip()]
                states = [tuple(int(x) for x in s.split(':')) for s in (state or '').split(',') if s.strip()]
            except ValueError:
                continue
            for i, sp in enumerate(specs):
                if len(sp) < 2:
                    continue
                mx, per = sp[0], sp[1]
                ban = sp[2] if len(sp) > 2 else 60
                new.append((mx, per, ban))
                if i < len(states) and states[i]:
                    hits = states[i][0]
                    if len(states[i]) > 2 and states[i][2] > 0:
                        restricted = max(restricted, states[i][2])
                    # requests the server counted in THIS window that we did not send (browser/app on the same
                    # IP, or an earlier run): add them to this window only, stamped at the answer time.
                    h = self.hist[(pol, per)]
                    local = len([t for t in h if now - t < per])
                    for _ in range(max(0, hits - local)):
                        h.append(now)
        if new:
            if new != self.rules[pol]:
                # server rules changed: make sure every recorded request is tracked in the new windows too
                allt = set()
                for (p, _per), h in self.hist.items():
                    if p == pol:
                        allt.update(h)
                self.rules[pol] = new
                for per in self._periods(pol):
                    if not self.hist[(pol, per)]:
                        self.hist[(pol, per)] = sorted(allt)
            self.rules[pol] = new
        if restricted > 0:
            self.blocked_until[pol] = max(self.blocked_until[pol], now + restricted + 1)
        if status == 429:
            try:
                ra = int(headers.get('Retry-After') or 0)
            except ValueError:
                ra = 0
            if ra <= 0:
                ra = max([b for _m, _p, b in self.rules[pol]] + [60])
                ra = min(ra, 600) if ra > 600 else ra
            self.blocked_until[pol] = max(self.blocked_until[pol], now + ra + 1)
            self.save_state()
            return ra
        self.save_state()
        return 0

    def log_headers(self, pol, headers, status, tag):
        keys = ['X-Rate-Limit-Rules', 'X-Rate-Limit-Ip', 'X-Rate-Limit-Ip-State', 'X-Rate-Limit-Account',
                'X-Rate-Limit-Account-State', 'Retry-After', 'CF-Ray', 'Server']
        parts = [f'{k}={headers.get(k)!r}' for k in keys if headers.get(k) is not None]
        now = time.time()
        log(f'  rate-headers [{tag}] {pol} HTTP {status}: ' + ('; '.join(parts) if parts else '(no rate-limit headers)'))
        log(f'    local count last {self.HIDDEN_WINDOW}s: search {self.hidden_count("search", now)}, '
            f'fetch {self.hidden_count("fetch", now)} (hidden cap {self.HIDDEN_MAX}); this run sent '
            f'search {self.sent["search"]}, fetch {self.sent["fetch"]}')

RL = RateLimiter()

class Resp:
    def __init__(self, status, headers, body):
        self.status_code, self.headers, self.content = status, headers, body
    @property
    def text(self):
        return self.content.decode('utf-8', 'replace')
    def json(self):
        return json.loads(self.content)
    def raise_for_status(self):
        if self.status_code >= 400:
            raise SystemExit(f'HTTP {self.status_code}')

class _Headers(dict):
    def get(self, k, d=None):
        return dict.get(self, k.lower(), d)

def http(method, url, json_body=None, timeout=40):
    data, hdr = None, {'User-Agent': UA, 'Accept': 'application/json'}
    if json_body is not None:
        data = json.dumps(json_body).encode()
        hdr['Content-Type'] = 'application/json'
    req = urllib.request.Request(url, data=data, headers=hdr, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return Resp(r.status, _Headers({k.lower(): v for k, v in r.headers.items()}), r.read())
    except urllib.error.HTTPError as e:
        return Resp(e.code, _Headers({k.lower(): v for k, v in e.headers.items()}), e.read())
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return Resp(599, _Headers(), str(e).encode())

class _S:
    def get(self, url, timeout=40):
        return http('GET', url, timeout=timeout)
    def request(self, method, url, timeout=40, json=None):
        return http(method, url, json_body=json, timeout=timeout)
S = _S()

def api(method, url, pol, **kw):
    r = None
    for attempt in range(6):
        RL.wait(pol)
        r = S.request(method, url, timeout=40, **kw)
        ra = RL.update(pol, r.headers, r.status_code)
        if r.status_code == 429:
            RL.log_headers(pol, r.headers, r.status_code, '429')
            if ra > 900:
                raise SystemExit(f'429 with Retry-After {ra}s - aborting, existing JSON kept')
            log(f'  429 ({pol}), waiting {ra}s (Retry-After)')
            continue
        if r.status_code in (403, 401):
            raise SystemExit(f'HTTP {r.status_code} from trade API (blocked?) - aborting, existing JSON kept')
        if r.status_code >= 500 or r.status_code == 599:
            time.sleep(5 * (attempt + 1))
            continue
        if pol not in RL.logged_first:
            RL.logged_first.add(pol)
            RL.log_headers(pol, r.headers, r.status_code, 'first ok')
        elif RL.sent[pol] % 10 == 0:
            RL.log_headers(pol, r.headers, r.status_code, 'periodic')
        return r
    return r

def get_json(url):
    r = S.get(url, timeout=40)
    r.raise_for_status()
    return r.json()

# ---------------------------------------------------------------- reference data
def pick_league():
    g = get_json(GLOBAL + '/api/trade2/data/leagues')['result']
    k = {x['id']: x['text'] for x in get_json(KAKAO + '/api/trade2/data/leagues')['result']}
    cands = [x for x in g if x.get('realm') == 'poe2' and not re.match(r'(?i)^(standard|hardcore|hc\b|ssf|solo)', x['id'])
             and 'ssf' not in x['id'].lower() and 'ruthless' not in x['id'].lower() and 'hardcore' not in x['id'].lower()]
    if not cands:
        raise SystemExit('no active SC challenge league found')
    lg = cands[0]['id']
    return lg, k.get(lg, lg)

def load_items():
    e = get_json(GLOBAL + '/api/trade2/data/items')['result']
    k = get_json(KAKAO + '/api/trade2/data/items')['result']
    return e, k

def load_ee2():
    """EN -> KO client names (ko_names.json next to this script) used only to align/verify the Kakao trade list."""
    m = {}
    try:
        d = json.load(open(os.path.join(HERE, 'ko_names.json'), encoding='utf-8'))
        for ns in ('ITEM', 'UNIQUE'):
            for en, ko in d.get(ns, {}).items():
                m[(ns, en)] = ko
    except FileNotFoundError:
        log('WARNING: ko_names.json missing - alignment falls back to unique flags only')
    return m

def build_name_maps(e, k, ee2):
    """Align global and Kakao trade item lists per group -> {('base'|'unique', nameEn): (nameKo, typeEn, typeKo, group)}"""
    import difflib
    out = {}
    stats = collections.Counter()
    kg = {g['id']: g for g in k}
    for g in e:
        if g['id'] not in kg:
            continue
        ea, kb = g['entries'], kg[g['id']]['entries']
        def sig_en(x):
            uniq = x.get('flags', {}).get('unique')
            t = ee2.get(('ITEM', x['type']), x['type'])
            return ('U|' if uniq else 'B|') + t
        def sig_ko(x):
            return ('U|' if x.get('flags', {}).get('unique') else 'B|') + x['type']
        sm = difflib.SequenceMatcher(None, [sig_en(x) for x in ea], [sig_ko(x) for x in kb], autojunk=False)
        pairs = []
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == 'equal' or (tag == 'replace' and i2 - i1 == j2 - j1):
                pairs += list(zip(range(i1, i2), range(j1, j2)))
        for i, j in pairs:
            a, b = ea[i], kb[j]
            if bool(a.get('flags', {}).get('unique')) != bool(b.get('flags', {}).get('unique')):
                continue
            if a.get('flags', {}).get('unique'):
                key = ('unique', a['name'])
                ko = b.get('name')
                ref = ee2.get(('UNIQUE', a['name']))
                stats['u_ok' if ref == ko else ('u_noref' if not ref else 'u_diff')] += 1
                if ref and ref != ko:
                    ko = ref  # alignment disagrees with client data -> trust client data only if it exists in Kakao list
                out.setdefault(key, (ko, a['type'], b['type'], g['id']))
            else:
                key = ('base', a['type'])
                out.setdefault(key, (b['type'], a['type'], b['type'], g['id']))
    kakao_names = {x.get('name') or x['type'] for g in k for x in g['entries']} | {x['type'] for g in k for x in g['entries']}
    for key, v in list(out.items()):
        if v[0] not in kakao_names:
            stats['not_in_kakao'] += 1
    log('name map', dict(stats))
    return out, kakao_names

def category_names():
    def cats(base):
        f = get_json(base + '/api/trade2/data/filters')['result']
        c = [x for gg in f if gg['id'] == 'type_filters' for x in gg['filters'] if x['id'] == 'category'][0]
        return {o['id']: o['text'] for o in c['option']['options'] if o['id']}
    return cats(GLOBAL), cats(KAKAO)

# ---------------------------------------------------------------- currency rates (GGG Currency Exchange)
def currency_rates(league):
    try:
        cat = json.loads(gzip.decompress(S.get(CX_CATALOG, timeout=40).content))
    except Exception:
        log('WARNING: cx_catalog unavailable - only core currencies convertible')
        cat = {m: {'en': n} for n, m in CORE_CURRENCY.items()}
    name2meta = {v['en']: m for m, v in cat.items()}
    now = int(time.time()) // 3600 * 3600
    markets, hours = [], []
    for back in range(0, 12):
        h = now - back * 3600
        r = S.get(CX + str(h), timeout=60)
        if r.status_code != 200:
            continue
        mk = [x for x in r.json().get('markets', []) if x.get('league') == league]
        if mk:
            markets += mk
            hours.append(h)
        if len(hours) >= 3:
            break
    if not markets:
        raise SystemExit('no currency exchange data for league')
    # aggregate volumes over the sampled hours
    vol = collections.defaultdict(lambda: collections.Counter())
    for m in markets:
        a, b = m['market_pair']
        key = frozenset((a, b))
        vol[key][a] += m['volume_traded'].get(a, 0)
        vol[key][b] += m['volume_traded'].get(b, 0)
    def ratio(x, y):  # price of 1 x in y
        v = vol.get(frozenset((x, y)))
        if v and v[x] > 0 and v[y] > 0:
            return v[y] / v[x]
        return None
    div = ratio(DIVINE_META, EXALTED_META)
    if not div:
        raise SystemExit('no divine/exalted rate')
    def to_ex(meta):
        if meta == EXALTED_META:
            return 1.0
        r1 = ratio(meta, EXALTED_META)
        if r1:
            return r1
        r2 = ratio(meta, DIVINE_META)
        return r2 * div if r2 else None
    return div, to_ex, name2meta, hours, to_ex(CHAOS_META)

# ---------------------------------------------------------------- trade queries
def make_query(type_en, name_en=None, rarity='normal', ilvl=None, quality=None):
    tf = {'rarity': {'option': rarity}}
    if ilvl:
        tf['ilvl'] = {'min': ilvl}
    if quality:
        tf['quality'] = {'min': quality}
    q = {'status': {'option': STATUS}, 'type': type_en, 'stats': [{'type': 'and', 'filters': []}],
         'filters': {'type_filters': {'filters': tf}}}
    if name_en:
        q['name'] = name_en
    return {'query': q, 'sort': {'price': 'asc'}}

def search(league, body):
    url = f"{GLOBAL}/api/trade2/search/poe2/{urllib.parse.quote(league)}"
    r = api('POST', url, 'search', json=body)
    if r.status_code != 200:
        log('  search failed', r.status_code, r.text[:200])
        return None
    return r.json()

def fetch(ids, qid):
    out = []
    for i in range(0, len(ids), 10):
        chunk = ids[i:i + 10]
        r = api('GET', f"{GLOBAL}/api/trade2/fetch/{','.join(chunk)}?query={qid}&realm=poe2", 'fetch')
        if r.status_code != 200:
            log('  fetch failed', r.status_code, r.text[:200])
            break
        out += [x for x in r.json().get('result', []) if x]
    return out

def price_item(league, body, price_ex, n_fetch=10):
    res = search(league, body)
    if not res:
        return None
    total, ids = res.get('total', 0), res.get('result', [])
    if total < MIN_LISTINGS or len(ids) < MIN_LISTINGS:
        return {'listings': total, 'skip': 'few'}
    items = fetch(ids[:n_fetch], res['id'])
    prices, icon = [], None
    for x in items:
        p = (x.get('listing') or {}).get('price') or {}
        v = price_ex(p.get('currency'), p.get('amount'))
        if v is not None:
            prices.append(v)
        icon = icon or (x.get('item') or {}).get('icon')
    prices.sort()
    if len(prices) < MIN_LISTINGS:
        return {'listings': total, 'skip': 'unpriced'}
    window = prices[2:7]          # drop the 2 cheapest (price-fishing / mistakes), keep listings 3..7
    return {'listings': total, 'minEx': window[0], 'medianEx': statistics.median(window), 'icon': icon,
            'searchId': res['id']}

# ---------------------------------------------------------------- previous snapshot / changePct
def load_baseline(path, today):
    """Previous day's medians from the existing output file. If that file is already from today
    (manual re-run), carry forward its own baseline so changePct stays 'vs previous day'."""
    if not os.path.exists(path):
        return None, {}
    try:
        d = json.load(open(path, encoding='utf-8'))
        dt = datetime.datetime.fromisoformat(d['updatedAt']).astimezone(KST).date().isoformat()
    except Exception:
        return None, {}
    items = d.get('whiteBases', []) + d.get('uniques', [])
    if dt < today:
        return dt, {x['id']: x.get('medianExalted') for x in items}
    return d.get('baselineDate'), {x['id']: x.get('prevMedianExalted') for x in items if x.get('prevMedianExalted')}

def r2(x):
    return None if x is None else (round(x, 2) if x < 100 else round(x, 1) if x < 1000 else round(x))

def label(ex, div):
    if ex >= div:
        d = ex / div
        return f"{d:.1f} Div" if d < 100 else f"{d:.0f} Div"
    return f"{ex:.0f} Ex" if ex >= 10 else f"{ex:.1f} Ex"

def slug(s):
    return re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')

def trade_urls(league, body):
    q = urllib.parse.quote(json.dumps({'query': body['query'], 'sort': body['sort']}, separators=(',', ':')))
    lg = urllib.parse.quote(league)
    return f"{GLOBAL}/trade2/search/poe2/{lg}?q={q}", f"{KAKAO}/trade2/search/poe2/{lg}?q={q}"

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(HERE, 'market_rankings.json'))
    ap.add_argument('--limit-bases', type=int, default=0)
    ap.add_argument('--limit-uniques', type=int, default=0)
    ap.add_argument('--no-discovery', action='store_true')
    ap.add_argument('--merge-discovery', action='store_true',
                    help='keep items already in --out, run only white-base discovery and price new bases, then merge')
    ap.add_argument('--mode', choices=('full', 'fast'), default='full',
                    help='full = re-price + discovery (default); fast = re-price of existing items only (every 4 hours)')
    a = ap.parse_args()
    t_start = time.time()

    league, league_ko = pick_league()
    log('league', league, '/', league_ko)
    e, k = load_items()
    names, kakao_names = build_name_maps(e, k, load_ee2())
    cat_en, cat_ko = category_names()
    div, to_ex, name2meta, hours, chaos_ex = currency_rates(league)
    cutoff = chaos_ex or MIN_EXALTED_FALLBACK
    log(f'1 Divine = {div:.1f} Exalted, 1 Chaos = {chaos_ex} Exalted, cutoff {cutoff:.2f} ex (cx hours {hours})')
    static = get_json(GLOBAL + '/api/trade2/data/static')['result']
    sid2meta = {}
    for gr in static:
        for x in gr['entries']:
            if x.get('text') in name2meta:
                sid2meta[x['id']] = name2meta[x['text']]
    unknown = collections.Counter()
    def price_ex(cur, amt):
        if not cur or amt is None:
            return None
        meta = sid2meta.get(cur)
        rate = to_ex(meta) if meta else None
        if rate is None:
            unknown[cur] += 1
            return None
        return float(amt) * rate

    today = datetime.datetime.now(KST).date().isoformat()
    baseline_date, prev_map = load_baseline(a.out, today)
    log('baseline', baseline_date, len(prev_map), 'items')
    def change(id_, med):
        p = prev_map.get(id_)
        return round((med / p - 1) * 100, 1) if p else None

    def row(id_, nameEn, nameKo, cat, subEn, subKo, ilvl, body, res, extra=None):
        mn, md = res['minEx'], res['medianEx']
        tq = {k: v for k, v in body['query'].items() if k not in ('status', 'stats')}
        d = {'id': id_, 'nameEn': nameEn, 'nameKo': nameKo, 'category': cat, 'subCategoryKo': subKo,
             'subCategoryEn': subEn}
        if 'baseTypeEn' not in (extra or {}):
            d['minIlvl'] = ilvl
        d.update(extra or {})
        d.update({'minExalted': r2(mn), 'medianExalted': r2(md), 'minDivine': round(mn / div, 2),
                  'medianDivine': round(md / div, 2), 'priceLabel': label(md, div), 'listings': res['listings'],
                  'changePct': change(id_, md), 'iconUrl': res.get('icon'), 'tradeQuery': tq})
        if prev_map.get(id_):
            d['prevMedianExalted'] = prev_map[id_]
        return d

    def discover_bases(ilvl):
        """Normal-rarity listings priced >= 1 Exalted / >= 2 chaos / >= 1 divine (ilvl 82+), or >= 1 / >= 5 Exalted / >= 1 divine (any ilvl);
        base types seen >= 2 times in the fetched results."""
        found, ok = {}, set()
        bands = ((('exalted', WHITE_MIN_EXALTED), ('chaos', 2), ('divine', 1)) if ilvl else
                 (('exalted', WHITE_MIN_EXALTED), ('exalted', 5), ('divine', 1)))
        for opt, mn in bands:
            tf = {'rarity': {'option': 'normal'}}
            if ilvl:
                tf['ilvl'] = {'min': ilvl}
            body = {'query': {'status': {'option': STATUS}, 'stats': [{'type': 'and', 'filters': []}],
                              'filters': {'type_filters': {'filters': tf},
                                          'trade_filters': {'filters': {'price': {'option': opt, 'min': mn}}}}},
                    'sort': {'price': 'asc'}}
            res = search(league, body)
            if not res:
                continue
            cnt = collections.Counter()
            for x in fetch(res['result'][:100 if not ilvl else 40], res['id']):
                it = x.get('item') or {}
                bt = it.get('baseType') or it.get('typeLine')
                if not bt:
                    continue
                cnt[bt] += 1
                props = it.get('properties') or []
                cls = props[0].get('name') if props and not props[0].get('values') else None
                found.setdefault(bt, cls)
            ok |= {bt for bt, c in cnt.items() if c >= 2}
        out = {bt: found[bt] for bt in ok}
        log(f'  base discovery ilvl={ilvl}: {sorted(out)}')
        return out

    en_cat_rev = {v: kk for kk, v in cat_en.items()}
    def tcat_for(nameEn, cls):
        grp = names[('base', nameEn)][3]
        tcat = en_cat_rev.get(cls) if cls else None
        if not tcat and cls:
            tcat = {'Quarterstaff': 'weapon.warstaff', 'Shield': 'armour.shield'}.get(cls)
        cat = grp if grp in ('armour', 'weapon', 'accessory') else 'other'
        return cat, tcat or grp

    # ---------------------------------------------------------------- tiers / ids
    curated = {b[0]: b for b in BASES}
    def tier_of(x):
        if x.get('category') == 'exceptional':
            return 'exc'
        return 'any' if x.get('minIlvl') is None else 'high'

    def base_id(nameEn, ilvl, is_exc):
        return f"{slug(nameEn)}_{ilvl or 'any'}" + ('_exc' if is_exc else '')

    old = None
    if os.path.exists(a.out):
        try:
            old = json.load(open(a.out, encoding='utf-8'))
        except Exception as e:
            log('WARNING: cannot read existing', a.out, e)
    if old and old.get('league') != league:
        log(f"existing file is for league {old.get('league')} != {league} - ignoring old items")
        old = None
    old_white = list((old or {}).get('whiteBases', []))
    old_uniq = list((old or {}).get('uniques', []))
    old_by_id = {x['id']: x for x in old_white + old_uniq}

    fast = a.mode == 'fast' and old is not None
    if a.mode == 'fast' and old is None:
        log('fast mode requested but no usable existing file - running full mode')
    log('mode', 'fast' if fast else 'full', f'(existing bases={len(old_white)} uniques={len(old_uniq)})')

    equip = lambda bt: ('base', bt) in names and names[('base', bt)][3] in ('armour', 'weapon', 'accessory')

    def base_job_from_row(x):
        """(nameEn, cat, tcat) for an existing white-base row."""
        tq = x.get('tradeQuery') or {}
        nameEn = tq.get('type') or x['nameEn']
        if nameEn in curated:
            _, cat, tcat = curated[nameEn]
        else:
            cat, tcat = tcat_for(nameEn, None) if ('base', nameEn) in names else (x.get('category'), None)
            if x.get('category') in ('armour', 'weapon', 'accessory'):
                cat = x['category']
        return (nameEn, cat, tcat)

    # jobs: id -> ((nameEn, cat, tcat), ilvl, is_exc)
    jobs = collections.OrderedDict()
    def add_job(nameEn, cat, tcat, ilvl, is_exc):
        jobs.setdefault(base_id(nameEn, ilvl, is_exc), ((nameEn, cat, tcat), ilvl, is_exc))

    bases = BASES[:a.limit_bases] if a.limit_bases else BASES
    exc = EXCEPTIONAL[:max(1, a.limit_bases // 10)] if a.limit_bases else EXCEPTIONAL
    carried = {}   # id -> old row kept without re-pricing (fast cap / transient failure)
    if fast:
        rows = sorted(old_white, key=lambda x: -(x.get('medianExalted') or 0))
        seen = collections.Counter()
        for x in rows:
            t = tier_of(x)
            seen[t] += 1
            if seen[t] > FAST_CAP[t]:
                carried[x['id']] = x
                continue
            ilvl = x.get('minIlvl')
            nameEn, cat, tcat = base_job_from_row(x)
            add_job(nameEn, cat, tcat, ilvl, t == 'exc')
        # make sure the curated any-ilvl (레벨 무관) tier exists even if an older file has none
        if not a.limit_bases and not any(tier_of(x) == 'any' for x in old_white):
            for nameEn, cat, tcat in BASES:
                add_job(nameEn, cat, tcat, None, False)
    else:
        for b in bases:
            add_job(b[0], b[1], b[2], BASE_ILVL, False)
        for n in exc:
            b = next(x for x in BASES if x[0] == n)
            add_job(b[0], b[1], b[2], EXC_ILVL, True)
        # curated bases at any item level (레벨 무관)
        for b in bases:
            add_job(b[0], b[1], b[2], None, False)
        # previously listed bases (discovered earlier or curated) are kept in the rotation
        if not a.limit_bases:
            for x in old_white:
                t = tier_of(x)
                nameEn, cat, tcat = base_job_from_row(x)
                if t == 'exc':
                    add_job(nameEn, cat, tcat, x.get('minIlvl') or EXC_ILVL, True)
                elif t == 'any':
                    add_job(nameEn, cat, tcat, None, False)
                else:
                    add_job(nameEn, cat, tcat, x.get('minIlvl') or BASE_ILVL, False)
        if not a.no_discovery and not a.limit_bases:
            known82 = {b[0] for b in BASES}
            for bt, cls in discover_bases(BASE_ILVL).items():
                if equip(bt) and bt not in known82:
                    cat, tcat = tcat_for(bt, cls)
                    add_job(bt, cat, tcat, BASE_ILVL, False)
            for bt, cls in discover_bases(None).items():
                if equip(bt):
                    cat, tcat = tcat_for(bt, cls)
                    add_job(bt, cat, tcat, None, False)
    log(f'base jobs: {len(jobs)} (+{len(carried)} carried over)')

    white = []
    for id_, ((nameEn, cat, tcat), ilvl, is_exc) in jobs.items():
        m = names.get(('base', nameEn))
        if not m:
            log('  SKIP base not in trade data:', nameEn)
            continue
        body = make_query(nameEn, rarity='normal', ilvl=ilvl, quality=21 if is_exc else None)
        res = price_item(league, body, price_ex)
        if not res or 'minEx' not in res:
            log('  no price', nameEn, ilvl, res)
            # transient failure (search error) -> keep the previous row; 'few'/'unpriced' -> drop
            if id_ in old_by_id and (res is None):
                carried[id_] = old_by_id[id_]
            continue
        subEn = SHIELD_EN.get(tcat, cat_en.get(tcat, tcat))
        subKo = SHIELD_KO.get(tcat, cat_ko.get(tcat, subEn))
        extra = {'minQuality': 21} if is_exc else None
        rw = row(id_, nameEn, m[0], 'exceptional' if is_exc else cat, subEn, subKo, ilvl, body, res, extra)
        rw['minIlvl'] = ilvl
        white.append(rw)
        log(f"  base {nameEn:28s} ilvl={ilvl}{' exc' if is_exc else ''} {res['medianEx']:9.1f} ex  n={res['listings']}")
    priced_ids = {x['id'] for x in white}
    white += [x for i, x in carried.items() if i not in priced_ids]
    # (C) same base at any-ilvl and ilvl82+: keep 82+ only if it costs >= 1.5x the any-ilvl price
    anyp = {x['nameEn']: x['medianExalted'] for x in white if tier_of(x) == 'any'}
    white = [x for x in white if not (x.get('minIlvl') == BASE_ILVL and x['category'] != 'exceptional'
                                      and x['nameEn'] in anyp and x['medianExalted'] < 1.5 * anyp[x['nameEn']])]

    # unique candidates: previously listed + curated (+ discovery of expensive listings in full mode)
    ulist = []
    if not a.limit_uniques:
        ulist += [((x.get('tradeQuery') or {}).get('name') or x['nameEn']) for x in
                  sorted(old_uniq, key=lambda x: -(x.get('medianExalted') or 0))]
    if not fast:
        ulist += list(UNIQUES)
    ulist = list(dict.fromkeys(ulist))
    if not fast and not a.no_discovery and not a.limit_uniques:
        for min_div in (5, 50):
            body = {'query': {'status': {'option': STATUS}, 'stats': [{'type': 'and', 'filters': []}],
                              'filters': {'type_filters': {'filters': {'rarity': {'option': 'unique'}}},
                                          'trade_filters': {'filters': {'price': {'option': 'divine', 'min': min_div}}}}},
                    'sort': {'price': 'asc'}}
            res = search(league, body)
            if not res:
                continue
            cnt = collections.Counter(x['item'].get('name') for x in fetch(res['result'][:40], res['id']) if x.get('item'))
            new = [n for n, c in cnt.items() if c >= 2 and ('unique', n) in names and n not in ulist]
            log(f'  discovery >= {min_div} div: {len(new)} new {new}')
            ulist += new
    if a.limit_uniques:
        ulist = ulist[:a.limit_uniques]
    ucarried = []
    if fast and len(ulist) > FAST_CAP['uniq']:
        keep_names = set(ulist[:FAST_CAP['uniq']])
        ucarried = [x for x in old_uniq if ((x.get('tradeQuery') or {}).get('name') or x['nameEn']) not in keep_names]
        ulist = ulist[:FAST_CAP['uniq']]
    log(f'unique jobs: {len(ulist)} (+{len(ucarried)} carried over)')
    uniq = []
    for n in ulist:
        m = names.get(('unique', n))
        if not m:
            log('  SKIP unique not in trade data:', n)
            continue
        nameKo, typeEn, typeKo, grp = m
        body = make_query(typeEn, name_en=n, rarity='unique')
        res = price_item(league, body, price_ex)
        if not res or 'minEx' not in res:
            log('  no price', n, res)
            if res is None and slug(n) in old_by_id:
                ucarried.append(old_by_id[slug(n)])
            continue
        cat = grp if grp in ('armour', 'weapon', 'accessory', 'jewel', 'flask') else 'other'
        bl = next(g for g in e if g['id'] == grp)['label']
        bk = next(g for g in k if g['id'] == grp)['label']
        uniq.append(row(slug(n), n, nameKo, cat, bl, bk, None, body, res,
                        {'baseTypeEn': typeEn, 'baseTypeKo': typeKo}))
        log(f"  uniq {n:28s} {res['medianEx']:9.1f} ex  n={res['listings']}")
    uids = {x['id'] for x in uniq}
    uniq += [x for x in ucarried if x['id'] not in uids]

    def keep_white(x):
        # all white-base tiers (레벨 무관 / ilvl 82+ / exceptional): >= 1 Exalted (uniques keep the 1 Chaos cutoff)
        return x['medianExalted'] >= WHITE_MIN_EXALTED
    white = sorted([x for x in white if keep_white(x)], key=lambda x: -x['medianExalted'])
    ids = [x['id'] for x in white]
    assert len(ids) == len(set(ids)), 'duplicate white base ids'
    uniq = sorted([x for x in uniq if x['medianExalted'] >= cutoff], key=lambda x: -x['medianExalted'])[:MAX_UNIQUES]
    if unknown:
        log('unconverted currencies', dict(unknown))
    out = {
        'schemaVersion': 1,
        'league': league,
        'leagueKo': league_ko,
        'updatedAt': datetime.datetime.now(KST).isoformat(timespec='seconds'),
        'divineToExalted': round(div, 1),
        'chaosToExalted': round(chaos_ex, 2) if chaos_ex else None,
        'minPriceExalted': round(cutoff, 2),
        'whiteMinPriceExalted': WHITE_MIN_EXALTED,
        'baselineDate': baseline_date,
        'source': 'Official PoE2 trade site (pathofexile.com / poe.kakaogames.com) + GGG Currency Exchange',
        'method': 'Instant-buyout/online listings sorted by price; 3rd-7th cheapest of first 10 (2 cheapest dropped as outliers): min = 3rd, median = median(3rd..7th). Prices converted to Exalted via hourly Currency Exchange. Uniques below 1 Chaos are dropped. White bases: curated ilvl82+ list + discovery of normal bases listed >= 1 Exalted / 2 chaos / 1 divine; any item level (minIlvl null) bases too; every white base kept when median >= 1 Exalted. Prices re-checked every 4 hours, discovery once a day.',
        'refreshNoteKo': '매일 새벽 2시 하루 1회 갱신',
        'refreshNoteEn': 'Updated once a day at 2 AM (KST)',
        'tradeQueryCommon': {
            'note': 'full query = {"query": {**tradeQuery, "status": status}, "sort": sort}; open = searchUrl + urlencode(json)',
            'status': {'option': STATUS}, 'sort': {'price': 'asc'},
            'searchUrl': f"{GLOBAL}/trade2/search/poe2/{urllib.parse.quote(league)}?q=",
            'searchUrlKakao': f"{KAKAO}/trade2/search/poe2/{urllib.parse.quote(league)}?q=",
        },
        'whiteBases': white,
        'uniques': uniq,
    }
    if len(white) < MIN_RESULTS or len(uniq) < MIN_RESULTS:
        log(f'ABORT: too few results (bases={len(white)} uniques={len(uniq)}) - keeping existing {a.out}')
        sys.exit(2)
    js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    tmp = a.out + '.tmp'
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    open(tmp, 'w', encoding='utf-8').write(js)
    os.replace(tmp, a.out)
    n_any = sum(1 for x in white if tier_of(x) == 'any')
    n_high = sum(1 for x in white if tier_of(x) == 'high')
    n_exc = sum(1 for x in white if tier_of(x) == 'exc')
    log(f'wrote {a.out} {len(js.encode())} bytes, bases={len(white)} (ilvl82+={n_high} any={n_any} exc={n_exc}) '
        f'uniques={len(uniq)} mode={"fast" if fast else "full"} elapsed={time.time() - t_start:.0f}s')

if __name__ == '__main__':
    main()
