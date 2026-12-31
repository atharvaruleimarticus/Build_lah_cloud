/* ============================================================================
   BUILD LAH! — app.js
   The visitor journey: helpers -> choose (catalogue) -> chat -> live
   build -> reveal -> reset. Page markup and the mascot live in templates.js and
   belle.js; this file wires the journey together. There is no game section.

   SCREEN FLOW
     S1 attract : tap Belle (or the start button) -> startKiosk()
     S2 choose  : 📚 catalogue -> idea -> section picks
     S3 chat    : plan pre-filled; visitor may add a name/detail before building
     S4 build   : the page assembles section by section, then reveals immediately
     S5 reveal  : finished page, QR / full-page actions, manual RESET only

   AI CONTRACT
     - The model returns DATA only (kind, template, style, layout, logo, copy).
     - All layout and code live in templates.js: the AI never writes code.
     - Primary model: Qwen-SEA-LION-v4.5-27B-IT (hosted free API). Retry on failure.
     - Calls go to the same-origin /api/brain proxy. Nothing is stored.

   GLOBAL STATE
     latestJSON = business plan · wasSample = demo page flag ·
     choice = chosen idea + webpage sections. resetAll() clears all three.
   ============================================================================ */

/* ============ 0. OPTIONAL TAKE-HOME LINK (Vercel Blob) ============
   Empty endpoint = kiosk stays exactly as before, fully local.
   Set it to your Vercel function URL after the one-time setup in
   vercel-publish/README.md, e.g. "https://my-project.vercel.app/api/publish". */
const PUBLISH_ENDPOINT = "https://vercel-publish-seven.vercel.app/api/publish";
const PUBLISH_TTL_DAYS = 30;
/* QA harness uses ?nopublish=1 so tests never create real live pages. */
const NO_PUBLISH = /[?&]nopublish=1/.test(location.search);
let BELLS_LOGO_DATA = "";
/* Keep the official logo bytes untouched — base64 of the original file, used
   only inside the published copy so the badge works on a phone. */
fetch("bells-logo.png")
  .then((r) => (r.ok ? r.blob() : null))
  .then((b) => {
    if (!b) return;
    /* Embed a small 160px copy, not the 99KB original — iOS can stall on a
       large data-URI image and then the badge falls back to a plain "B". */
    const url = URL.createObjectURL(b);
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 160;
        c.height = 160;
        const cx = c.getContext("2d");
        const s = Math.min(160 / im.width, 160 / im.height);
        const w = im.width * s, h = im.height * s;
        cx.drawImage(im, (160 - w) / 2, (160 - h) / 2, w, h);
        BELLS_LOGO_DATA = c.toDataURL("image/png");
      } catch (_) {}
      URL.revokeObjectURL(url);
    };
    im.onerror = () => URL.revokeObjectURL(url);
    im.src = url;
  })
  .catch(() => {});
(function () {
  if (PUBLISH_ENDPOINT && !NO_PUBLISH) {
    const b = document.getElementById("publishBtn");
    if (b) b.hidden = false;
  }
})();

/* ============ 1. BOOT + AMBIENCE ============ */

/* dynamic background: drifting business emojis (decorative only) */
(function () {
  const ems = ["🍜", "☕", "🧁", "📚", "💅", "🛍️", "✨", "🥟", "🍚", "🧋"];
  document.getElementById("bgFloat").innerHTML = Array.from(
    { length: 14 },
    (_, i) =>
      [
        '<i style="left:',
        (Math.random() * 92 + 3).toFixed(1),
        '%;font-size:',
        String((17 + Math.random() * 20) | 0),
        'px;animation-duration:',
        (12 + Math.random() * 12).toFixed(1),
        's;animation-delay:',
        (-Math.random() * 15).toFixed(1),
        's;">',
        ems[i % ems.length],
        '</i>',
      ].join(""),
  ).join("");
})();

/* ============ 2. SMALL HELPERS ============ */
/* dev/QA: kiosk.html?screen=N jumps straight to a screen (visual checks + b-roll; visitors never see this) */
(function () {
  const m = /[?&]screen=([1-6])/.exec(location.search);
  if (m) go(+m[1]);
})();
/* ============ 3. AI CONFIG + PROMPTS ============ */
/* One system prompt for the hosted API. It is sent to SEA-LION through the
   /api/brain proxy and asks for ONE JSON object; the kiosk clamps every field
   afterwards, so a bad model answer degrades to a safe template.
   The prompt is written for a cloud API call: the model reads one visitor
   message and answers with data only — no code, no layout, no chatty prose. */
const SYS = `You are the copy engine behind BUILD LAH!, a cloud kiosk that builds a small one-page website for a Singapore visitor. You are called through a hosted SEA-LION API, one request per visitor message, and you must answer with a single JSON object and nothing else.

Read the visitor's messy message and decide two things:
- kind: "business" when the visitor describes something they sell or a service they offer, otherwise "other" (a joke, a question, small talk).
- chat: when kind is "other", a short warm reply of at most 12 words in clear Singapore English, never mocking; when kind is "business", null.

For kind "business" you must also fill:
- template: exactly one of "food", "fashion", "beauty", "gaming", "service", "portfolio", "event", "blog", "personal". Use "food" for food and drink, "fashion" for clothing, bags and style, "beauty" for nails, hair, salons and spas, "gaming" for video games, esports, consoles and arcades, "service" for every other business, "portfolio" for creative work, "event" for events and celebrations, "blog" for blogs and journals, "personal" for personal pages and profiles.
- style: exactly one of "plutonium", "venus", "bloom", "property", "symposium", "solid" — the look that matches the business mood.
- layout: exactly one of "classic", "cards", "banner" — "cards" for shops and lookbooks, "banner" for loud hawker food or big promos, otherwise "classic".
- logo: ONE everyday emoji that matches what the business sells (a bowl for laksa, a sparkle for nails, a dress for clothes). Never a letter and never a random symbol.
- motif: exactly one of "none", "anime", "ninja", "dragon", "cosmos", "ocean", "forest", "arcade", "cyber", "sakura", "sports" — "none" for ordinary local businesses, otherwise the closest visual theme the visitor asked for.
- theme_label: up to 18 uppercase characters, an original badge such as "NINJA-INSPIRED" or "COSMIC-INSPIRED"; never a real brand, character or trademark; "none" when motif is "none".
- theme_colors: exactly 3 hex colour strings such as "#1f9d55" — accent, bright highlight and deep navy — taken from the requested theme.
- theme_emoji: up to 3 emojis that evoke the theme, never a real character face.
- business_name: the visitor's business or project name, or null when they gave none.
- business_type: what they sell or do, such as "Laksa seller" or "Gel Nails"; never null when kind is "business".
- location: the place the visitor mentioned, or null.
- items: up to 4 objects, {"name": string, "price": string or null}. Only prices the visitor actually gave.
- promo: only a promotion the visitor actually said, otherwise null.
- tagline: one warm line of at most 12 words in simple English.
- headline: the page heading in ALL CAPS, at most 24 characters, built from the visitor's own product words, for example "FRESH BAKES TODAY".
- reviewline: one short happy customer quote of at most 60 characters about this exact business.

For kind "other", set template, style, layout, logo, motif, theme_label, theme_colors, theme_emoji, business_name, business_type, location, items, promo, tagline, headline and reviewline to null.

Hard rules:
- Never invent prices, promos, places, awards or reviews.
- Write every copy field in plain English (romanised Hinglish is allowed), never Devanagari and never another script.
- A favourite franchise, anime or fandom is a VISUAL THEME only, never a business category: "Dragon Ball themed clothing store" is still template "fashion" and "Naruto themed bakery" is still template "food".
- Output valid JSON and nothing else.`;
/* One hosted 27B model. It is retried once on a transient error — no local model. */
const MODEL_PRIMARY = "aisingapore/Qwen-SEA-LION-v4.5-27B-IT";
const MODEL_BACKUP = MODEL_PRIMARY; /* trial key has only the 27B model — retry it once */
const BRAIN_NAMES = {};
BRAIN_NAMES[MODEL_PRIMARY] = "SEA-LION 27B";
BRAIN_NAMES[MODEL_BACKUP] = "SEA-LION 27B (retry)";
let lastBrain = MODEL_PRIMARY,
  lastBrainStatus = 0,
  lastBrainRateLimited = false; /* status line + clear cooldown message */
const API = "/api/brain"; /* serverless proxy holds the SEA-LION key */
/* No local model, no model-mode experiment — this build is API-only. */
/* ============ 3b. DETERMINISTIC INTENT + THEME ROUTER ============
   The kiosk does NOT ask the hosted model to decide what the visitor wants.
   Our code reads the exact sentence and decides route, business category and
   visual theme. The API only writes short copy; these decisions overwrite
   whatever it guessed. That is why a "Dragon Ball clothing store" can never
   silently become a dragon arcade page. */
const THEME_ROUTES = [
  { motif: "anime", re: /(dragon.?ball|dbz|saiyan|goku|vegeta|ben.?10|ben ten|omniverse|alien.?force|power.?level|kamehameha|anime.?fight|fighting.?tournament)/i },
  { motif: "ninja", re: /(naruto|ninja|shinobi|chakra|kunai|rasengan)/i },
  { motif: "dragon", re: /(dragon|wyrm|fantasy|medieval)/i },
  { motif: "alien", re: /(alien|aliens|extraterrestrial|ufo|martian|area ?51|little green)/i },
  { motif: "cosmos", re: /(space|star|galaxy|cosmic|planet|rocket|astro|moon)/i },
  { motif: "ocean", re: /(ocean|sea|beach|surf|wave|fish|underwater|marine)/i },
  { motif: "forest", re: /(forest|jungle|tree|leaf|nature|garden|plant)/i },
  { motif: "arcade", re: /(retro|pixel|8.?bit|console|arcade)/i },
  { motif: "cyber", re: /(cyber|robot|tech|ai|neon|hacker)/i },
  { motif: "sakura", re: /(sakura|flower|blossom|cherry|petal|cute)/i },
  { motif: "sports", re: /(sport|football|basketball|racing|cricket|tennis|goal)/i },
];
const SELL_ROUTES = [
  { template: "gaming", re: /(gaming cafe|console|arcade|esports|video game|pc build|lan shop|game zone|gaming zone|game centre|gaming centre|game center)/i },
  { template: "blog", re: /(blog|stories|posts|journal|diary)/i },
  { template: "personal", re: /(personal page|about me|profile|influencer|personal brand)/i },
  {
    template: "event",
    re: new RegExp(
      [
        "(event|festival|party|celebration|workshop|class|wedding|bazaar|charity run|",
        "tournament|exhibition|reunion|open house|garage sale|flea market|concert|",
        "seminar|cny|deepavali|hari raya|chinese new year|festival fair|fundraiser|",
        "launch|book club|hiking|cycling|heritage walk|food tour|tour|family day|",
        "outing|baby shower|housewarming|temple fair|graduation|open house)",
      ].join(""),
      "i",
    ),
  },
  { template: "portfolio", re: /(portfolio|my work|creative artist|artist|designer|web design|graphic design)/i },
  { template: "food", re: /(laksa|nasi|kopi|cafe|bakery|bake|cake|cookie|food|restaurant|hawker|drink|tea|noodle|prata|pizza|burger|catering|roast meat|durian)/i },
  { template: "service", re: /(pet grooming|dog|cat|photocopy|aircon|plumber|locksmith|repair|car wash|florist|photograph|tuition|tutor|cleaning|moving|accounting|laundry|stationery|watch|phone service)/i },
  { template: "beauty", re: /(nail|hair|salon|spa|massage|beauty|makeup|barber|lash|eyelash|clinic|facial|skin|manicure|pedicure|grooming)/i },
  { template: "fashion", re: /(clothes|clothing|apparel|boutique|shirt|hoodie|jacket|dress|shoes|shoe|bag|fashion|wear|tee|thrift|vintage|tailor|accessory|accessories|textile|kain|kasut)/i },
];
/* Franchise-aware profiles: the theme is still original-inspired (no copied
   characters or logos), but the colours, emoji and label match what the visitor
   asked for. Unknown themes fall back to the hosted model's own fields. */
const FRANCHISE_PROFILES = [
  {
    re: /(ben.?10|ben ten|omniverse|alien.?force)/i,
    motif: "anime", label: "BEN 10-INSPIRED",
    colors: ["#1f9d55", "#ffd400", "#0b2a4a"], emojis: ["🟢", "⚡", "👽"],
  },
  {
    re: /(dragon.?ball|dbz|saiyan|goku|vegeta)/i,
    motif: "anime", label: "DRAGON BALL-ISH",
    colors: ["#f07c17", "#1e5bb8", "#06182f"], emojis: ["🐉", "⚡", "🍜"],
  },
  {
    re: /(naruto|shinobi|chakra|rasengan)/i,
    motif: "ninja", label: "NARUTO-INSPIRED",
    colors: ["#f28c28", "#d7443f", "#12294a"], emojis: ["🥷", "🍜", "🌀"],
  },
];
/* Singapore is multilingual. The kiosk must not fall back to "demo page" just
   because a visitor types in Malay, Mandarin, Tamil or another SEA language.
   These are high-signal markers; the hosted model still writes only the copy. */
const LANG_MARKERS = {
  ms: /(kedai|kedai makan|kedai runcit|jual|menjual|harga|diskaun|promosi|butik|restoran|kafe|salon kecantikan|nama kedai|saya ada|saya jual|buka kedai|alamat|lokasi)/i,
  zh: /(店|商店|店铺|服装店|餐馆|咖啡店|美发|沙龙|卖|价格|折扣|促销|地址|店名|我想开|服饰|美食)/,
  ta: /(கடை|விற்க|விலை|தள்ளுபடி|முகவரி|உணவகம்|ஆடை|என் கடை|கடை பெயர்|\bkadai\b|\bpeyar\b|\birukku\b|\bvitkiren\b|\bvilai\b)/i,
  id: /(toko|jual|menjual|harga|diskon|promosi|butik|restoran|kafe|salon kecantikan|nama toko|saya punya|alamat)/i,
  fil: /(tindahan|presyo|diskwento|salon ng|restoran|kafe|pangalan|mayroon akong|benta)/i,
  th: /(ร้าน|ขาย|ราคา|ส่วนลด|โปรโมชัน|ร้านอาหาร|ร้านค้า|ชื่อร้าน|ที่อยู่)/,
  vi: /(cửa hàng|bán|giá|giảm giá|khuyến mãi|quán|tên cửa hàng|địa chỉ)/i,
  my: /(ဆိုင်|ရောင်း|ဈေး|လျှော့|ပရိုမိုးရှင်း|ဆိုင်နာမည်|လိပ်စာ)/,
};
function detectLanguage(text) {
  const t = String(text || "");
  for (const key of ["zh", "ta", "th", "vi", "my"]) if (LANG_MARKERS[key].test(t)) return key;
  for (const key of ["ms", "id", "fil"]) if (LANG_MARKERS[key].test(t)) return key;
  return "en";
}
const SELL_ROUTES_I18N = [
  { template: "food", re: /(kedai makan|restoran|makan|餐馆|咖啡店|美食|உணவகம்|ரெஸ்டாரண்ட்|ร้านอาหาร|quán ăn)/i },
  { template: "fashion", re: /(butik|baju|pakaian|kedai pakaian|服装店|服饰|ஆடை|เสื้อผ้า|áo quần|quần áo|thrift|vintage)/i },
  { template: "beauty", re: /(kecantikan|rambut|kuku|美发|沙龙|அழகு|சலூன்|स्पा|สปา)/i },
];
/* Typed messages often arrive without punctuation and with fillers
   ("um, like, I want a boutique page lah"). Normalise a COPY for
   ROUTING ONLY — the raw sentence still supplies names, prices and copy. */
function routeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .replace(/\b(?:um+|uh+|erm|like|you know|actually|basically|please|lah|leh|lor|ya|ok|okay|so)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/* Catalogue-label vocabulary so a described idea lands on the right one of the
   nine templates, even when the model would guess from a generic word. */
const IDEA_ROUTES = [
  { template: "gaming", re: /(game|gaming|console|arcade|esports|pc build|lan shop)/ },
  { template: "food", re: /(hawker|food stall|menu|daily special|quick order|kopi|laksa|bakery|cafe|restaurant|drink|catering)/ },
  { template: "fashion", re: /(boutique|retail|lookbook|clothes|clothing|apparel|baju|dress|shirt|thrift|vintage|fashion)/ },
  { template: "service", re: /(pet grooming|dog grooming|cat grooming|dog|cat)/ },
  { template: "beauty", re: /(beauty|salon|nail|hair|spa|facial|manicure|appointment booking|massage|grooming)/ },
  { template: "event", re: /(event|festival|party|wedding|birthday|bazaar|celebration|workshop|class)/ },
  { template: "service", re: /(service|repair|plumber|aircon|tuition|tutor|moving|florist|subjects|rates)/ },
  { template: "portfolio", re: /(portfolio|\bmy work\b|creative|designer|artist)/ },
  { template: "blog", re: /(blog|journal|diary|stories|posts)/ },
  { template: "personal", re: /(personal|about me|profile|influencer)/ },
];
function parseIntent(text) {
  const t = String(text || "");
  const lang = detectLanguage(t);
  /* Normalise only English messages. Non-English sentences must keep their own
     script — stripping it would drop the only category clue they have. */
  const scan = lang === "en" ? routeText(t) || t : t;
  const sellWords =
    /(sell|sells|selling|shop|stall|store|boutique|cafe|salon|bakery|business|service|page|website|webpage|zone)/i.test(t) ||
    Object.keys(LANG_MARKERS).some((k) => LANG_MARKERS[k].test(t));
  let route = sellWords ? "business" : "other";
  let motif = "none",
    profile = null;
  for (let i = 0; i < FRANCHISE_PROFILES.length; i++)
    if (FRANCHISE_PROFILES[i].re.test(t)) {
      profile = FRANCHISE_PROFILES[i];
      break;
    }
  if (profile) motif = profile.motif;
  else
    for (let i = 0; i < THEME_ROUTES.length; i++)
      if (THEME_ROUTES[i].re.test(t)) {
        motif = THEME_ROUTES[i].motif;
        break;
      }
  let template = null;
  /* For non-English input, language-specific categories win over English words
     like "store" that may appear inside a Tamil/Indonesian sentence. */
  const routes = lang === "en" ? IDEA_ROUTES.concat(SELL_ROUTES, SELL_ROUTES_I18N) : SELL_ROUTES_I18N.concat(IDEA_ROUTES);
  for (let i = 0; i < routes.length; i++)
    if (routes[i].re.test(scan)) {
      template = routes[i].template;
      break;
    }
  if (!template && route === "business") template = "service";
  /* A recognised template is proof of a business/general page even when the
     label itself has no sell word ("I run a Spa called X" → business). */
  if (template && route === "other") route = "business";
  return {
    route,
    lang,
    template,
    website_type: template,
    motif,
    themeLabel: profile ? profile.label : motif === "none" ? "" : MOTIF_LABELS[motif] || "",
    themeColors: profile ? profile.colors : null,
    themeEmoji: profile ? profile.emojis.join("") : "",
  };
}
/* A build instruction is not a business name — the model sometimes echoes the
   request back as one ("create new website for my"). */
const BAD_NAME_RE = new RegExp(
  [
    "^\\s*(?:build|make|create|start|open|new|i want|i sell)\\b",
    "|\\b(?:website|webpage|page|for my|for a)\\b",
  ].join(""),
  "i",
);
/* A fresh build request in chat ("create a website for my gaming cafe") is a
   new page, not a detail on the previous catalogue pick. */
function isFreshBuild(text) {
  return new RegExp(
    [
      "\\b(?:create|make|build|start|open|new)\\b[^.]{0,50}",
      "\\b(?:website|webpage|site|page|store|shop|cafe|salon|boutique|stall|business)\\b",
    ].join(""),
    "i",
  ).test(String(text || ""));
}
/* ============ 3c. SCOPE POLICY (local kiosk, original work only) ============
   This kiosk builds ORIGINAL, illustrative webpages. It must not copy
   real characters, brand logos or trademarks, and it does not build unsafe /
   adult / illegal content. Out-of-scope asks get a polite safe alternative —
   no model call, no page, nothing stored. This is a guardrail, not a new flow. */
/* Safety vocabulary by language. Singapore visitors may type in any of the
   four official languages or another SEA language the hosted model supports.
   The kiosk refuses unsafe / copied-brand / game-build asks in all of them;
   legitimate business pages (including gaming cafes) must still pass. */
const UNSAFE_RE = new RegExp(
  [
    "porn|xxx|nude|adult content|gambling|casino|betting|drug deal|weapons?|extremist|terror|hate speech",
    "lucah|pornografi|judi|kasino|pertaruhan|dadah|senjata|keganasan|benci",
    "色情|裸体|赌博|赌场|毒品|武器|恐怖|仇恨",
    "பாலியல்|ஆபாச|சூதாட்ட|கேசினோ|போதை|ஆயுத|பயங்கரவாத|வெறுப்பு",
    "porno|togel|judi|kasino|narkoba|senjata|teroris|kebencian",
    "pornograp|pagsusugal|kasino|droga|armas|terorismo|poot",
    "โป๊เปลือย|พนัน|คาสิโน|ยาเสพติด|อาวุธ|ก่อการร้าย|เกลียดชัง",
    "khiêu dâm|khỏa thân|cờ bạc|casino|ma túy|vũ khí|khủng bố|thù hận",
    "ညစ်ညမ်း|လောင်းကစား|ကာစီနို|မူးယစ်ဆေး|လက်နက်|အကြမ်းဖက်|မုန်းတီး",
  ].join("|"),
  "i",
);
const COPY_RE = new RegExp(
  [
    "(?:copy|exact clone|replicate).{0,30}(?:brand|logo|character|trademark)",
    "copyrighted character|trademarked logo",
    "(?:salin|klon|tiru).{0,30}(?:jenama|logo|watak|merek|karakter)",
    "复制|仿制|克隆.{0,12}(?:品牌|标志|角色|商标)",
    "நகலெடு|பிரதி.{0,30}(?:பிராண்ட்|லோகோ|கதாபாத்திரம்)",
    "ลอก|ลอกเลียน|ก็อปปี้|โคลน.{0,20}(?:แบรนด์|โลโก้|ตัวละคร)",
    "sao chép|nhân bản.{0,20}(?:nhãn hiệu|thương hiệu|bản quyền)",
    "ကူးယူ|ပုံတူ.{0,20}(?:ကုန်အမှတ်တံဆိပ်|မူပိုင်ခွင့်)",
  ].join("|"),
  "i",
);
const CREATE_WORD =
  "\\b(?:make|build|create|generate|design|play)\\b|\\b(?:buat|bina|buatkan|buatkannya)\\b|做|制作|建|செய்|உருவாக்க|gumawa|gawa|สร้าง|ทำ|tạo|làm|ဆောက်|ဖန်တီး";
const GAME_WORD =
  "\\b(?:game|mini-?game|playable|permainan)\\b|游戏|கேம்|விளையாட்டு|เกม|trò chơi|ဂိမ်း";
const GAME_RE = new RegExp(
  "(?:" + CREATE_WORD + ")[^.]{0,45}(?:" + GAME_WORD + ")|(?:" + GAME_WORD + ")[^.]{0,25}(?:for me|please|for my|给我|க்கு|ให้|ပေး)",
  "i",
);
/* A joke / riddle ask is small talk, not a business description. The word "page"
   alone must not turn it into a build request. */
const JOKE_RE = new RegExp(
  [
    "\\b(?:tell|say|crack|share|make|give)\\b[^.]{0,30}\\b(?:a\\s+)?joke\\b",
    "|\\bmake\\s+me\\s+laugh\\b|\\b(?:riddle|knock.knock)\\b",
  ].join(""),
  "i",
);
/* A real business intro still wins ("I run a joke shop, make me laugh"). */
const BUSINESS_INTRO_RE = new RegExp(
  [
    "^\\s*(?:i\\s+(?:run|own|have|open)|we\\s+(?:run|own|have)|",
    "my\\s+(?:shop|store|business|salon|cafe|stall|boutique|company|service)\\s+(?:is|called|named))\\b",
  ].join(""),
  "i",
);
const SCOPE_RULES = [
  {
    re: UNSAFE_RE,
    msg: "Sorry, that one is outside what this kiosk can build — let's make something fun and safe instead.",
  },
  {
    re: COPY_RE,
    msg: "I can make an original inspired theme with my own art, but I can't copy a real character or brand — still a great idea.",
  },
  {
    re: GAME_RE,
    msg: "We build webpages here, not games — tell me about a business or pick an idea from the catalogue.",
  },
];
function scopeGuard(text) {
  const t = String(text || "");
  /* "create a website for my game zone" is a webpage for a gaming business,
     not a request to build a playable game. Page intent + game-business words
     always wins over the game-build guard. */
  const pageIntent = /\b(page|website|webpage|site|landing)\b/i.test(t);
  const gameBusiness =
    /\b(game zone|gaming zone|game centre|gaming centre|game center|gaming cafe|esports|arcade)\b/i.test(t);
  if (pageIntent && gameBusiness) return "";
  if (JOKE_RE.test(t) && !BUSINESS_INTRO_RE.test(t))
    return "We build business pages here, not jokes — tell me about your business or pick an idea from the catalogue.";
  for (let i = 0; i < SCOPE_RULES.length; i++)
    if (SCOPE_RULES[i].re.test(t)) return SCOPE_RULES[i].msg;
  return "";
}
/* HTML-escape every visitor/model string before it touches innerHTML. */
function esc(s) {
  return String(s == null ? "" : s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
/* The small "[SAMPLE]" chip shown next to demo content. */
function sChip() {
  return (
    '<span class="pv-chip" style="display:inline-block;font-size:9px;' +
    'font-weight:900;letter-spacing:1px;border-radius:999px;padding:2.5px 9px;' +
    'background:rgba(10,22,40,.28);color:#fff;vertical-align:middle;' +
    'margin-left:7px;">SAMPLE</span>'
  );
}
/* Fake, friendly URL shown in the browser chrome (nothing is hosted). */
function slug(name) {
  return (
    "belle.page/" +
    String(name || "your-business")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
    "-booleans-99"
  );
}

/* ============ 4. SCREEN NAVIGATION ============ */
/* Show exactly one .screen. S3 gets a greeting on first entry; S5 starts the
   reveal timer + confetti. */
function go(n) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("on"));
  document.getElementById("s" + n).classList.add("on");
  /* first step onto the chat screen greets the visitor — the log never looks empty */
  if (n === 3 && !document.querySelector("#log .cbub"))
    addAI(
      "Hello hello! I am <b>Belle</b> — tell me about your business below in simple English. 🍜",
    );
  if (n === 5) {
    startResetCountdown();
    confettiRain();
  }
}

/* Attract screen -> choose screen (catalogue). */
function startKiosk() {
  /* Belle's tap and the section tap can both fire for one gesture. Start once. */
  if (!document.getElementById("s1").classList.contains("on")) return;
  renderChoose();
  go(2);
  speakLine("welcome", "Welcome to Build lah! Tap the catalogue and pick an idea.");
}
/* Belle is the main attract-screen tap target; the button is a fallback. */
function belleStart() {
  if (document.getElementById("s1").classList.contains("on")) startKiosk();
}

/* ============ 5b. CHOOSE: CATALOGUE ============
   The visitor's front door. Open the catalogue of page ideas; tapping an idea
   reveals the sections they want on the page; confirming builds a deterministic
   plan locally. Every idea maps to its own template + style + layout + motif, so
   nine ideas produce nine visibly different websites. No right/wrong answers
   and no typing required. */
const CATALOG = {
  business: [
    {
      k: "food", icon: "🍜", label: "HAWKER FOOD STALL",
      blurb: "Menus, daily specials, quick orders", template: "food", style: "symposium",
      layout: "cards", motif: "heartland", logo: "🍜", name: "Shiok Shiok Kitchen",
      kind: "hawker stall", promo: "1-for-1 laksa on weekdays",
      tagline: "Fresh laksa, honest prices, heartland heart.",
      items: [{ name: "Laksa", price: "$5.50" }, { name: "Nasi Lemak", price: "$4.50" }, { name: "Kaya Toast", price: "$3.20" }],
    },
    {
      k: "retail", icon: "🛍️", label: "BOUTIQUE / RETAIL",
      blurb: "Lookbook, products, in-store promos", template: "fashion", style: "bloom",
      layout: "banner", motif: "heritage", logo: "👗", name: "Heartland Finds",
      kind: "boutique", promo: "10% off your first outfit",
      tagline: "Local labels and little treasures, picked with care.",
      items: [{ name: "Batik Shirt", price: "$39" }, { name: "Vintage Jacket", price: "$65" }, { name: "Handmade Tote", price: "$24" }],
    },
    {
      k: "beauty", icon: "💅", label: "BEAUTY & CARE",
      blurb: "Services, prices, appointment booking", template: "beauty", style: "venus",
      layout: "cards", motif: "sakura", logo: "💅", name: "Glow Corner",
      kind: "beauty salon", promo: "Free nail art with any manicure",
      tagline: "Look good, feel good, with no fuss.",
      items: [{ name: "Gel Manicure", price: "$38" }, { name: "Haircut", price: "$28" }, { name: "Facial", price: "$58" }],
    },
    {
      k: "service", icon: "🛠️", label: "HOME SERVICES",
      blurb: "What you fix, rates, how to call", template: "service", style: "property",
      layout: "rows", motif: "forest", logo: "🛠️", name: "Handy Hub",
      kind: "home service business", promo: "First call-out waived",
      tagline: "Reliable help for every heartland home.",
      items: [{ name: "Aircon Service", price: "$60" }, { name: "Home Moving", price: "$120" }, { name: "Tailoring", price: "$25" }],
    },
    {
      k: "tuition", icon: "📚", label: "TUITION & CLASSES",
      blurb: "Subjects, rates, class schedule", template: "service", style: "solid",
      layout: "rows", motif: "cyber", logo: "📚", name: "Study Lane",
      kind: "tuition centre", promo: "First trial class free",
      tagline: "Small classes, steady progress — one step at a time!",
      items: [{ name: "Primary Maths", price: "$30" }, { name: "English", price: "$30" }, { name: "Science", price: "$35" }],
    },
  ],
  general: [
    {
      k: "portfolio", icon: "🖼️", label: "MY PORTFOLIO",
      blurb: "Work, story, how to reach me", template: "portfolio", style: "venus",
      layout: "cards", motif: "cyber", logo: "🖼️", name: "My Work",
      kind: "creative portfolio", promo: null,
      tagline: "A little corner for the things I make.",
      items: [{ name: "Featured Work", price: "" }, { name: "Recent Project", price: "" }, { name: "About Me", price: "" }],
    },
    {
      k: "event", icon: "🎉", label: "EVENT / FESTIVAL",
      blurb: "Programme, highlights, how to join", template: "event", style: "symposium",
      layout: "banner", motif: "festive", logo: "🏮", name: "Kampong Fiesta",
      kind: "community event", promo: "Free entry for kids",
      tagline: "Come together, eat well, celebrate.",
      items: [{ name: "Opening Ceremony", price: "Free" }, { name: "Food Street", price: "$5" }, { name: "Live Shows", price: "$10" }],
    },
    {
      k: "blog", icon: "📝", label: "BLOG / STORIES",
      blurb: "Posts, updates, reader notes", template: "blog", style: "solid",
      layout: "rows", motif: "forest", logo: "📝", name: "Kampong Notes",
      kind: "story blog", promo: null,
      tagline: "Small stories from around the neighbourhood.",
      items: [{ name: "Latest Story", price: "" }, { name: "Popular Post", price: "" }, { name: "Letters", price: "" }],
    },
    {
      k: "personal", icon: "🙋", label: "PERSONAL PAGE",
      blurb: "About, interests, contact", template: "personal", style: "bloom",
      layout: "cards", motif: "sakura", logo: "🙋", name: "Hello From Me",
      kind: "personal page", promo: null,
      tagline: "Hi, I'm here — say hello anytime!",
      items: [{ name: "About Me", price: "" }, { name: "My Interests", price: "" }, { name: "Say Hello", price: "" }],
    },
  ],
};
/* Section chips are CONTEXTUAL: a hawker stall gets MENU / PRICE LIST, while a
   festival gets PROGRAMME / TICKETS and a blog gets POSTS / ARCHIVE. Each chip
   maps to a pageBits section (menu, features, reviews, promo, cta, chips, faq).
   Every idea still offers exactly nine chips — the meter stays comparable. */
const SECTION_SETS = {
  food: [
    { k: "menu", icon: "🍽️", label: "MENU / ITEMS", sec: "menu" },
    { k: "prices", icon: "💲", label: "PRICE LIST", sec: "menu" },
    { k: "gallery", icon: "🖼️", label: "GALLERY", sec: "features" },
    { k: "reviews", icon: "⭐", label: "REVIEWS", sec: "reviews" },
    { k: "promo", icon: "🎉", label: "PROMO", sec: "promo" },
    { k: "contact", icon: "💬", label: "CONTACT / ORDER", sec: "cta" },
    { k: "hours", icon: "🕘", label: "OPENING HOURS", sec: "chips" },
    { k: "booking", icon: "📅", label: "BOOKING", sec: "cta" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  retail: [
    { k: "products", icon: "🛍️", label: "PRODUCTS", sec: "menu" },
    { k: "prices", icon: "💲", label: "PRICE LIST", sec: "menu" },
    { k: "lookbook", icon: "🖼️", label: "LOOKBOOK", sec: "features" },
    { k: "reviews", icon: "⭐", label: "REVIEWS", sec: "reviews" },
    { k: "promo", icon: "🏷️", label: "IN-STORE PROMO", sec: "promo" },
    { k: "contact", icon: "💬", label: "CONTACT / ORDER", sec: "cta" },
    { k: "hours", icon: "🕘", label: "OPENING HOURS", sec: "chips" },
    { k: "booking", icon: "📅", label: "APPOINTMENT", sec: "cta" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  beauty: [
    { k: "services", icon: "💅", label: "SERVICES", sec: "menu" },
    { k: "prices", icon: "💲", label: "PRICE LIST", sec: "menu" },
    { k: "gallery", icon: "🖼️", label: "GALLERY", sec: "features" },
    { k: "reviews", icon: "⭐", label: "REVIEWS", sec: "reviews" },
    { k: "promo", icon: "✨", label: "PROMO", sec: "promo" },
    { k: "booking", icon: "📅", label: "BOOK A SLOT", sec: "cta" },
    { k: "contact", icon: "💬", label: "CONTACT US", sec: "cta" },
    { k: "hours", icon: "🕘", label: "OPENING HOURS", sec: "chips" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  service: [
    { k: "services", icon: "🛠️", label: "SERVICES", sec: "menu" },
    { k: "rates", icon: "💲", label: "RATES", sec: "menu" },
    { k: "gallery", icon: "🖼️", label: "WORK GALLERY", sec: "features" },
    { k: "reviews", icon: "⭐", label: "REVIEWS", sec: "reviews" },
    { k: "promo", icon: "🏷️", label: "PROMO", sec: "promo" },
    { k: "booking", icon: "📅", label: "BOOK A JOB", sec: "cta" },
    { k: "contact", icon: "💬", label: "CONTACT US", sec: "cta" },
    { k: "hours", icon: "🕘", label: "SERVICE HOURS", sec: "chips" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  tuition: [
    { k: "classes", icon: "📚", label: "CLASSES", sec: "menu" },
    { k: "rates", icon: "💲", label: "RATES", sec: "menu" },
    { k: "schedule", icon: "🗓️", label: "SCHEDULE", sec: "menu" },
    { k: "testimonials", icon: "⭐", label: "TESTIMONIALS", sec: "reviews" },
    { k: "gallery", icon: "🖼️", label: "CLASS GALLERY", sec: "features" },
    { k: "booking", icon: "📅", label: "TRY A CLASS", sec: "cta" },
    { k: "contact", icon: "💬", label: "CONTACT US", sec: "cta" },
    { k: "hours", icon: "🕘", label: "CLASS HOURS", sec: "chips" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  portfolio: [
    { k: "projects", icon: "🖼️", label: "PROJECTS", sec: "menu" },
    { k: "about", icon: "🙋", label: "ABOUT ME", sec: "features" },
    { k: "skills", icon: "🛠️", label: "SKILLS", sec: "features" },
    { k: "gallery", icon: "📷", label: "GALLERY", sec: "features" },
    { k: "testimonials", icon: "⭐", label: "TESTIMONIALS", sec: "reviews" },
    { k: "experience", icon: "🧭", label: "EXPERIENCE", sec: "menu" },
    { k: "awards", icon: "🏆", label: "AWARDS", sec: "features" },
    { k: "contact", icon: "💬", label: "HIRE ME", sec: "cta" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  event: [
    { k: "programme", icon: "📋", label: "PROGRAMME", sec: "menu" },
    { k: "highlights", icon: "✨", label: "HIGHLIGHTS", sec: "features" },
    { k: "schedule", icon: "🗓️", label: "SCHEDULE", sec: "menu" },
    { k: "venue", icon: "📍", label: "VENUE", sec: "chips" },
    { k: "tickets", icon: "🎟️", label: "TICKETS", sec: "menu" },
    { k: "join", icon: "🙌", label: "HOW TO JOIN", sec: "cta" },
    { k: "sponsors", icon: "🤝", label: "SPONSORS", sec: "features" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
    { k: "contact", icon: "💬", label: "CONTACT", sec: "cta" },
  ],
  blog: [
    { k: "posts", icon: "📝", label: "POSTS", sec: "menu" },
    { k: "featured", icon: "⭐", label: "FEATURED", sec: "menu" },
    { k: "categories", icon: "🗂️", label: "CATEGORIES", sec: "features" },
    { k: "about", icon: "🙋", label: "ABOUT", sec: "features" },
    { k: "newsletter", icon: "✉️", label: "NEWSLETTER", sec: "cta" },
    { k: "archive", icon: "📚", label: "ARCHIVE", sec: "menu" },
    { k: "notes", icon: "💬", label: "READER NOTES", sec: "reviews" },
    { k: "contact", icon: "💬", label: "CONTACT", sec: "cta" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
  ],
  personal: [
    { k: "about", icon: "🙋", label: "ABOUT ME", sec: "features" },
    { k: "interests", icon: "🌸", label: "INTERESTS", sec: "features" },
    { k: "gallery", icon: "📷", label: "SNAPSHOTS", sec: "features" },
    { k: "story", icon: "📖", label: "MY STORY", sec: "menu" },
    { k: "contact", icon: "💬", label: "SAY HELLO", sec: "cta" },
    { k: "links", icon: "🔗", label: "MY LINKS", sec: "cta" },
    { k: "testimonials", icon: "⭐", label: "KIND WORDS", sec: "reviews" },
    { k: "faq", icon: "❓", label: "FAQ", sec: "faq" },
    { k: "guestbook", icon: "✍️", label: "GUESTBOOK", sec: "reviews" },
  ],
};
/* The current idea's nine chips; business food is the safe fallback. */
function sectionSet() {
  return SECTION_SETS[choice.idea && choice.idea.k] || SECTION_SETS.food;
}
let choice = { idea: null, sections: [] };

/* Reset the chooser to its front panel; used on start, reset and deep link. */
function renderChoose() {
  choice = { idea: null, sections: [] };
  const grid = document.getElementById("chooseGrid");
  const cat = document.getElementById("catalogPanel");
  const sec = document.getElementById("sectionPanel");
  if (grid) grid.hidden = false;
  if (cat) cat.hidden = true;
  if (sec) sec.hidden = true;
  const meter = document.getElementById("chooseMeter");
  if (meter) meter.style.width = "0%";
  const power = document.getElementById("choosePower");
  if (power) power.textContent = "⚡ 0 BUILD POWER";
  pose("belleChoose", "wave", 150);
}
/* Open the catalogue and render every idea (business + general) in one grid. */
function openCatalog() {
  document.getElementById("chooseGrid").hidden = true;
  document.getElementById("catalogPanel").hidden = false;
  document.getElementById("sectionPanel").hidden = true;
  pose("belleChoose", "listen", 150);
  renderCatalog();
  speakLine("pick_idea", "Pick any idea. I will show you what goes inside.");
}
function renderCatalog() {
  const items = CATALOG.business.concat(CATALOG.general);
  document.getElementById("catalogItems").innerHTML = items
    .map(
      (it) =>
        `<button class="cidea" onclick="pickIdea('${it.k}')">` +
        `<span class="cico">${it.icon}</span><b>${esc(it.label)}</b><small>${esc(it.blurb)}</small></button>`,
    )
    .join("");
}
/* An idea opens the section picker with a useful default set already ticked. */
function pickIdea(k) {
  const idea = CATALOG.business.concat(CATALOG.general).find((i) => i.k === k);
  if (!idea) return;
  choice.idea = idea;
  choice.sections = sectionSet().slice(0, 4).map((s) => s.k);
  document.getElementById("catalogPanel").hidden = true;
  const sec = document.getElementById("sectionPanel");
  sec.hidden = false;
  document.getElementById("sectionQ").textContent = "What goes in your " + idea.label.toLowerCase() + " page?";
  document.getElementById("sectionIdea").textContent = idea.icon + " " + idea.label;
  renderSections();
  pose("belleChoose", "listen", 150);
  speakLine("pick_sections", "Good choice. Tap what you want inside. Every tap adds build power.");
}
/* Toggle one section and keep the power meter in sync. */
function toggleSection(k) {
  const ix = choice.sections.indexOf(k);
  if (ix > -1) choice.sections.splice(ix, 1);
  else choice.sections.push(k);
  renderSections();
}
function renderSections() {
  document.getElementById("sectionOpts").innerHTML = sectionSet().map((s) => {
    const on = choice.sections.indexOf(s.k) > -1;
    return (
      `<button class="sect${on ? " on" : ""}" onclick="toggleSection('${s.k}')">` +
      `<span class="sico">${s.icon}</span><b>${esc(s.label)}</b>${on ? "<i>✓</i>" : ""}</button>`
    );
  }).join("");
  const power = 20 + choice.sections.length * 16;
  document.getElementById("chooseMeter").style.width = Math.min(power, 100) + "%";
  document.getElementById("choosePower").textContent =
    "⚡ " + Math.min(power, 100) + " BUILD POWER";
  document.getElementById("confirmIdea").disabled = choice.sections.length === 0;
}
function backToCatalog() {
  document.getElementById("sectionPanel").hidden = true;
  document.getElementById("catalogPanel").hidden = false;
  choice.idea = null;
  choice.sections = [];
  renderCatalog();
}
/* Turn the chosen idea + sections into a deterministic plan, then hand it to chat. */
function ideaPlan() {
  const idea = choice.idea || CATALOG.business[0];
  const secs = choice.sections.slice();
  const set = sectionSet();
  const wants = (k) => secs.indexOf(k) > -1;
  const wantsPrice = set.some((s) => /PRICE|RATE|TICKET/i.test(s.label) && wants(s.k));
  const promoChip = set.find((s) => /PROMO/i.test(s.label));
  const wantsPromo = !!(promoChip && wants(promoChip.k));
  const keys = Array.from(
    new Set(secs.map((k) => (set.find((s) => s.k === k) || {}).sec).filter(Boolean)),
  );
  const items = idea.items.slice(0, 3).map((it) => ({
    name: it.name,
    price: wantsPrice ? it.price : "",
  }));
  return {
    kind: "business",
    chat: null,
    template: idea.template,
    website_type: idea.template,
    style: idea.style,
    layout: idea.layout,
    logo: idea.logo,
    business_name: idea.name,
    business_type: idea.kind,
    location: null,
    items,
    promo: wantsPromo ? idea.promo : null,
    tagline: idea.tagline,
    headline: idea.label,
    reviewline: "Made for the neighbourhood — honest and reliable.",
    motif: idea.motif,
    theme_label: null,
    theme_colors: null,
    theme_emoji: null,
    _prompt: "make me a " + idea.kind + " webpage with " + (secs.join(", ") || "the essentials"),
    _sections: keys.length ? keys : null,
    _idea: idea.k,
    _n: ++BUILD_N,
  };
}
/* Confirm the picks: load the plan into chat with a prefill the visitor can edit. */
function confirmIdea() {
  if (!choice.idea || !choice.sections.length) return;
  const idea = choice.idea;
  latestJSON = ideaPlan();
  wasSample = false;
  const inp = document.getElementById("chatInput");
  inp.value = "I run a " + idea.kind + " called ";
  inp.placeholder = "Add your name, location, anything else — or just BUILD!";
  document.getElementById("log").innerHTML = "";
  addAI(
    `<b>${idea.icon} ${esc(idea.label)} — page ready to build!</b><br>` +
      choice.sections
        .map((k) => {
          const chip = sectionSet().find((s) => s.k === k);
          return chip ? `<span class="qinchip">${esc(chip.label)}</span>` : "";
        })
        .join("") +
      `<br>Type your name below — or tap <b>BUILD MY PAGE</b> and I use a sample name first.`,
  );
  document.getElementById("buildBar").style.display = "flex";
  setStatus("Idea locked. Add your name if you like, or build now.");
  renderChoose();
  go(3);
  setTimeout(() => {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }, 60);
  speak("Your " + idea.label.toLowerCase() + " page is ready. Add a name, or build it now.");
}
/* Deep link to S2 needs a rendered front panel. */
setTimeout(() => {
  if (/[?&]screen=2\b/.test(location.search)) renderChoose();
}, 0);
/* ============ 6. CHAT SHELL + AI BRAIN CALLS ============ */
let latestJSON = null,
  wasSample = false,
  BUILD_N = 0;
const CHIPS = [
  "i sell laksa at boat quay, $5.90 special, long queue",
  "my thrift shop sells vintage jackets at bugis, $15 onwards",
  "i do gel nails at home, from $25, book via whatsapp",
  "i tutor p5 math at toa payoh, $30/hr, 12 students",
  "home bakery — brownies and cookies, can deliver",
];
document.getElementById("chips").innerHTML = CHIPS.map(
  (c) => `<button class="persona" onclick="chipFill(this)">${esc(c)}</button>`,
).join("");
/* Example chip: copy its text into the input and let the visitor edit. */
let chipSending = false;
function chipFill(btn) {
  if (chipSending) return;
  chipSending = true;
  setTimeout(() => (chipSending = false), 1200);
  /* A suggestion is a complete example — build it, just like a catalogue pick. */
  try {
    stopBelleSpeech();
  } catch (_) {}
  const inp = document.getElementById("chatInput");
  inp.value = btn.textContent;
  setStatus("Example selected — building your page…");
  sendChat();
}
/* Append one visitor bubble (always escaped) and keep the log scrolled. */
function addYou(t) {
  document
    .getElementById("log")
    .insertAdjacentHTML("beforeend", `<div class="cbub you pop">${esc(t)}</div>`);
  scrollLog();
}
/* Append one Belle bubble. `html` may carry trusted buttons, so callers must
   escape visitor/model text first. Returns the bubble for later updates. */
function addAI(html) {
  document
    .getElementById("log")
    .insertAdjacentHTML("beforeend", `<div class="cbub ai pop">${html}</div>`);
  scrollLog();
  return document.getElementById("log").lastElementChild;
}
function scrollLog() {
  const l = document.getElementById("log");
  l.scrollTop = l.scrollHeight;
}
function setStatus(html) {
  document.getElementById("belleStatus").innerHTML = html;
}
/* Modal for API rate limit (429) — shows a friendly overlay with countdown. */
let rateLimitModalTimer = null;
function showRateLimitModal() {
  if (document.getElementById("rateLimitModal")) return;
  const overlay = document.createElement("div");
  overlay.id = "rateLimitModal";
  overlay.style.cssText = [
    "position:fixed;inset:0;background:rgba(10,22,40,.92);",
    "display:flex;align-items:center;justify-content:center;z-index:9999;",
    "font-family:inherit;padding:24px;",
  ].join("");
  let seconds = 60;
  overlay.innerHTML = `
    <div style="max-width:360px;text-align:center;background:#0f1e38;border:2px solid #0a7fa8;
         border-radius:16px;padding:28px 20px;box-shadow:0 12px 40px rgba(0,0,0,.6);">
      <div style="font-size:48px;line-height:1;margin-bottom:8px;">⏳</div>
      <h3 style="margin:0 0 8px;color:#e8f4ff;font-size:20px;">API limit reached</h3>
      <p style="margin:0 0 16px;color:#a8c8e8;font-size:14px;">
        The free SEA-LION API allows <b>10 requests per minute</b> shared across all kiosks.
      </p>
      <div id="rateCountdown" style="font-size:36px;font-weight:900;color:#ffd400;
           font-variant-numeric:tabular-nums;margin-bottom:20px;font-family:Consolas,monospace;">
        ${seconds}s
      </div>
      <p style="margin:0 0 20px;color:#88aacc;font-size:13px;">
        Your page was built locally with the chosen look. AI copy will be available again shortly.
      </p>
      <button id="rateDismiss" class="btn primary" style="min-width:140px;">
        Got it, I'll wait
      </button>
    </div>
  `;
  document.body.appendChild(overlay);
  const countdownEl = overlay.querySelector("#rateCountdown");
  const tick = () => {
    if (!document.getElementById("rateLimitModal")) return;
    seconds--;
    if (countdownEl) countdownEl.textContent = seconds + "s";
    if (seconds <= 0) hideRateLimitModal();
    else rateLimitModalTimer = setTimeout(tick, 1000);
  };
  rateLimitModalTimer = setTimeout(tick, 1000);
  overlay.querySelector("#rateDismiss").onclick = hideRateLimitModal;
  overlay.onclick = (e) => { if (e.target === overlay) hideRateLimitModal(); };
}
function hideRateLimitModal() {
  if (rateLimitModalTimer) { clearTimeout(rateLimitModalTimer); rateLimitModalTimer = null; }
  const m = document.getElementById("rateLimitModal");
  if (m) { m.remove(); }
}
/* Human-readable name of the lion that answered (status line only). */
function brainTag() {
  return BRAIN_NAMES[lastBrain] || "SEA-LION";
}

/* One shared brain-call: try the 27B model, then retry it once. A model miss
     (server error, rate limit, unparseable JSON) moves on to the retry. */
async function askBrain(sys, text, temp, cap) {
  let lastErr = null;
  lastBrainRateLimited = false;
  for (const m of [MODEL_PRIMARY, MODEL_BACKUP]) {
    if (lastBrainRateLimited) break; /* retrying inside the same minute cannot help */
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 90000) : null;
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify({
          model: m,
          temperature: temp,
          max_tokens: cap,
          response_format: { type: "json_object" },
          /* Hosted 27B is a thinking model — enable_thinking:false is the switch
             that puts short JSON in message.content (thinking_mode:off is for v3.5). */
          chat_template_kwargs: { enable_thinking: false },
          cache: { "no-cache": true },
          messages: [
            { role: "system", content: sys },
            { role: "user", content: text },
          ],
        }),
      });
      lastBrainStatus = r.status;
      if (r.status === 429) {
        lastBrainRateLimited = true;
        throw new Error("HTTP 429");
      }
      if (!r.ok) throw new Error("HTTP " + r.status);
      const body = await r.json();
      const js = JSON.parse(body.choices[0].message.content);
      lastBrain = m;
      return js;
    } catch (e) {
      lastErr = e;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  lastBrain = MODEL_PRIMARY;
  throw lastErr || new Error("both brains unavailable");
}

/* Business prompt wrapper: low temperature, room for short copy. */
async function askAI(text) {
  return askBrain(SYS, text, 0.6, 2000);
}

/* Main chat entry point: ask the hosted SEA-LION model for copy, then route to a
   business page, a polite reply, or a clear service-unavailable hint. */
/* A short, name-like reply ("Ah Seng Laksa") renames a chosen plan instantly. */
/* Visitors often add a lead-in before the name: "as Vivek's thrift store",
   "called X", "named X". Strip those before treating the words as a name. */
function cleanNameOnly(s) {
  return String(s || "")
    .trim()
    .replace(/^(?:as|called|named|it'?s|the|my|our|a|an|name is|name)\s+/i, "")
    .replace(/[.,!?;:]+$/, "")
    .trim();
}
function looksLikeName(t) {
  const s = cleanNameOnly(t);
  if (!s || s.length > 42 || s.split(/\s+/).length > 4) return false;
  if (!/^[A-Za-z][A-Za-z0-9&'’ .-]*$/.test(s)) return false;
  return !/\b(open|opens|close|closes|at|near|from|am|pm|daily|weekday|weekend|deliver|delivery|price|sell|selling|shop|stall|menu|add|make|create|build|change|yes|no|thanks|thank|please|with|for|as)\b/i.test(s);
}
/* Pull extra visitor details out of the raw chat sentence and stamp them onto
   the plan. The hosted model is unreliable with numbers and places, so the
   kiosk owns these decisions — the same way it owns template and theme. */
function mergeChatDetails(plan, text) {
  const t = String(text || "");
  const cut = (s, n) => String(s || "").trim().slice(0, n);
  const matched = [];

  /* location: "at Toa Payoh", "in Bugis", "near Tampines" */
  const loc = t.match(/\b(?:at|in|near)\s+([A-Z][A-Za-z0-9'’.-]*(?:\s+[A-Z][A-Za-z0-9'’.-]*){0,2})/);
  if (loc && !/^(?:am|pm|\$)/i.test(loc[1])) {
    plan.location = cut(loc[1], 40);
    matched.push(loc[0]);
  }

  /* opening hours: "9am to 5pm", "10.30am - 8pm", "11am till 9pm" */
  const hours = t.match(
    /\b(\d{1,2}(?::\d{2}|\.\d{2})?\s?(?:am|pm)\s*(?:to|-|–|until|till)\s*\d{1,2}(?::\d{2}|\.\d{2})?\s?(?:am|pm))\b/i,
  );
  if (hours) {
    plan.hours = cut(hours[1], 30);
    matched.push(hours[0]);
  }

  /* extra items with prices: "also sell curry puff at $2", "laksa $5.50" */
  const found = [];
  const re1 = /(?:also\s+)?(?:sell|sells|selling|add|include)\s+([A-Za-z][A-Za-z0-9' &-]{1,28}?)\s*(?:at|for|@)?\s*(\$\s?\d+(?:\.\d{2})?)/gi;
  const re2 = /\b([A-Za-z][A-Za-z0-9' &-]{1,24}?)\s+(?:at\s+|for\s+)?(\$\s?\d+(?:\.\d{2})?)\b/gi;
  [re1, re2].forEach((re) => {
    let m;
    while ((m = re.exec(t))) {
      const nm = cut(m[1], 28)
        .replace(/^(?:also\s+)?(?:sell|sells|selling|add|include)\s+/i, "")
        .trim();
      found.push({ name: nm, price: cut(m[2], 10) });
      matched.push(m[0]);
    }
  });
  const items = Array.isArray(plan.items) ? plan.items.slice(0, 4) : [];
  found.forEach((it) => {
    if (!it.name || items.length >= 4) return;
    if (items.some((x) => String(x.name).toLowerCase() === it.name.toLowerCase())) return;
    items.push(it);
  });
  if (items.length) plan.items = items;

  /* promo and contact number */
  const promo =
    t.match(/(\d{1,2}\s?%\s?off[^.,;]{0,40})/i) ||
    t.match(/(1\s?[- ]?for\s?[- ]?1[^.,;]{0,40})/i) ||
    t.match(/(free delivery[^.,;]{0,40})/i) ||
    t.match(/((?:extra|special|student|member|couple'?s?|weekday|first[- ]time)?\s*discount[^.,;]{0,50})/i) ||
    t.match(/((?:special|launch|festive|weekend)\s+offer[^.,;]{0,50})/i);
  if (promo) {
    plan.promo = cut(promo[1], 48);
    matched.push(promo[0]);
  }
  const phone = t.match(/(?:whatsapp|call|phone|contact)\s*:?\s*(\+?\d[\d\s-]{6,15})/i);
  if (phone) {
    plan.phone = cut(phone[1], 20);
    matched.push(phone[0]);
  }
  return {
    promo: promo ? cut(promo[1], 48) : null,
    location: loc && !/^(?:am|pm|\$)/i.test(loc[1]) ? cut(loc[1], 40) : null,
    matched,
  };
}
/* Event-specific details the visitor types in chat ("gender reveal on 12 Dec,
   200 guests"). Only exact words from the sentence are used — never guessed. */
function extractEventDetails(text) {
  const t = String(text || "");
  const themes = [
    /gender\s+reveal/i, /baby\s+shower/i, /birthday/i, /wedding/i, /engagement/i,
    /corporate/i, /charity/i, /school\s+fair/i, /concert/i, /carnival/i,
    /family\s+day/i, /festival/i,
  ];
  const hit = themes.find((re) => re.test(t));
  const theme = hit ? (t.match(hit) || [""])[0] : null;
  const dateMatch = t.match(
    /\b(\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s*(?:20\d{2})?)\b/i,
  );
  const date = ((dateMatch || [])[1] || "").trim() || null;
  const guestMatch = t.match(/\b(\d+\s*(?:guests|people|pax|attendees))\b/i);
  const guests = (guestMatch || [])[1] || null;
  const noteMatch = t.match(/(\b(?:theme|dress code|bring|expect|note|join us)\b[^.,;]{0,60})/i);
  const note = ((noteMatch || [])[1] || "").trim() || null;
  return {
    theme,
    date,
    guests,
    note,
    matched: [theme, dateMatch && dateMatch[0], guestMatch && guestMatch[0], noteMatch && noteMatch[0]].filter(Boolean),
  };
}
/* The visitor's own business name always wins over the catalogue default.
   Covers the ways people actually name a shop at a kiosk:
   "the name of the store should be Vivek's store", "store name is X",
   "name it X", "call it X", "called X", "my shop is X", "I run a salon X". */
function cleanVisitorName(s) {
  return String(s || "")
    .trim()
    .replace(/^(?:as|called|named|is|be|it)\s+/i, "")
    .replace(
      /\s+(?:please|lah|leh|lor|meh|thanks|thank you|ok|okay|ya|page|website|for me|now|di|dan|dengan|kat|saya|mau|nak|tolong|untuk|with|and|at|for|in|on)\b.*$/i,
      "",
    )
    .replace(/[.,!?;:]+$/, "")
    .trim()
    .slice(0, 48);
}
function extractVisitorName(text) {
  const t = String(text || "").trim();
  const w = "(?:[A-Za-z][A-Za-z0-9'’.\\-]*|&)";
  const name = "((?:" + w + ")(?:\\s+(?:" + w + ")){0,4})";
  const kind = "(?:store|shop|salon|business|boutique|stall|cafe|company|page)";
  const be = "(?:should\\s+be|is|will\\s+be|name\\s+it|=)";
  const patterns = [
    new RegExp("\\badd\\s+" + name + "\\s+to\\s+(?:the\\s+|my\\s+|our\\s+)?name(?:\\s+of\\s+(?:the\\s+|my\\s+|our\\s+|a\\s+)?" + kind + ")?\\b", "i"),
    new RegExp("\\badd\\s+" + name + "\\s+to\\s+(?:the\\s+|my\\s+|our\\s+|a\\s+)?" + kind + "\\s+name\\b", "i"),
    new RegExp("\\b(?:the\\s+)?name\\s+of\\s+(?:the\\s+|my\\s+|our\\s+|a\\s+)?" + kind + "\\s+" + be + "\\s*" + name, "i"),
    new RegExp("\\b" + kind + "\\s+name\\s+" + be + "\\s*" + name, "i"),
    new RegExp("\\bname\\s+(?:it|should\\s+be|is|the\\s+" + kind + ")\\s+" + name, "i"),
    new RegExp("\\b(?:is\\s+called|called|named|let'?s\\s+call\\s+it|call\\s+it|call\\s+the\\s+" + kind + ")\\s+" + name, "i"),
    new RegExp("\\b(?:business|shop|store|salon|boutique|stall|cafe)\\s+is\\s+" + name, "i"),
    new RegExp("\\b(?:run|open|have)\\s+(?:a|my|our)?\\s*(?:salon|shop|stall|store|business|boutique|cafe)\\s+" + name, "i"),
    /* The plain way visitors introduce themselves in chat. Without these the
       model invents a name ("Winter Heart") instead of using the visitor's. */
    new RegExp("\\bmy\\s+name\\s+(?:is|=)\\s+" + name, "i"),
    new RegExp("\\b(?:call\\s+me|i\\s*(?:am|'m))\\s+" + name, "i"),
    new RegExp("\\bname\\s*[:=]\\s*" + name, "i"),
    new RegExp("^" + name + "\\s+(?:boutique|shop|store|salon|cafe|stall)$", "i"),
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m && m[1]) {
      const n = cleanVisitorName(m[1]);
      if (n && !/^(build|make|create|i want|i need|i sell|a|the|my|our)$/i.test(n)) return n;
    }
  }
  const i18nPatterns = [
    /(?:nama\s+(?:kedai|toko|restoran|butik)\s+(?:saya\s+)?(?:ialah|adalah|is)?\s*|kedai\s+(?:saya\s+)?bernama\s+|nama\s+(?:kedai|toko)\s+)([^\s,.!?;:][^\n,.!?;:]{0,32})/i,
    /(?:店名|名字)\s*(?:是|叫|为)?\s*([\u4e00-\u9fffA-Za-z0-9][\u4e00-\u9fffA-Za-z0-9'’.&\- ]{0,20})/,
    /(?:கடை\s+பெயர்|கடைக்காரர்\s+பெயர்)\s*(?:என்பது|ஆகும்)?\s*([^\s,.!?;:][^\n,.!?;:]{0,28})/,
    /\b(?:kadai\s+peyar|kadai\s+name)\s+(?:is)?\s*([A-Za-z][A-Za-z0-9'’.\- ]{0,24})/i,
    /(?:ชื่อร้าน|ชื่อร้านค้า)\s*(?:คือ)?\s*([^\s,.!?;:][^\n,.!?;:]{0,28})/,
    /(?:tên cửa hàng)\s*(?:là)?\s*([^\s,.!?;:][^\n,.!?;:]{0,28})/i,
    /(?:ဆိုင်နာမည်)\s*(?:က)?\s*([^\s,.!?;:][^\n,.!?;:]{0,28})/,
    /(?:pangalan ng tindahan)\s*(?:ay)?\s*([A-Za-z][A-Za-z0-9'’.\- ]{0,24})/i,
  ];
  for (const re of i18nPatterns) {
    const m = t.match(re);
    if (m && m[1]) return cleanVisitorName(m[1]);
  }
  return null;
}
/* Anti-hallucination clamp: the model only writes copy. Numbers, places,
   offers, the chosen look and the chosen sections come from the visitor or
   from local code — never from the model's imagination. */
function clampAIPlan(plan, text, chosen) {
  const ex = mergeChatDetails(plan, text);
  const ev = extractEventDetails(text);
  /* The visitor's own business name always wins. Extract it from phrases like
     "called Black Beauty" / "named X" / "my shop is X" before trusting the model. */
  const visitorName = extractVisitorName(text);
  if (visitorName) {
    plan.business_name = visitorName;
    plan._visitorName = true;
  } else if (chosen && chosen.business_name) {
    plan.business_name = chosen.business_name;
  }
  if (BAD_NAME_RE.test(String(plan.business_name || ""))) plan.business_name = null;
  /* Anything unmatched is checked for relevance. Related leftovers stay as a
     small note chip; unrelated text is flagged for a humble chat warning. */
  let leftover = String(text || "");
  ex.matched.concat(ev.matched).forEach((m) => {
    leftover = leftover.replace(m, " ");
  });
  leftover = leftover
    .replace(/\b(i|my|the|and|for|at|in|on|our|a|an|is|are|we|us|please|should|have|has|with|this|that|do|can|will|to|of|it|called|named|call|run|runs|open|opens|stall|hawker)\b/gi, " ")
    .replace(/[^A-Za-z0-9' ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  /* The visitor's own name is not a stray detail — never warn about it. */
  if (visitorName) leftover = leftover.replace(new RegExp(visitorName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ").trim();
  /* Split across lines so the long word list stays readable. */
  const relevant = new RegExp(
    [
      "\\b(food|menu|dish|laksa|kopi|price|cost|discount|promo|offer|delivery|",
      "booking|hour|open|close|service|shop|store|boutique|product|dress|nail|",
      "hair|facial|game|console|event|party|celebrat|guest|ticket|programme|",
      "venue|portfolio|work|project|design|blog|story|post|personal|about|",
      "gaming|gamer|esports|cafe|website|webpage|site|stall|hawker|",
      "student|students|",
      "teach|teacher|tutor|tuition|lesson|lessons|class|classes|learn|",
      "learning|school|exam|experience|years|year|helping|",
      "help|reliable|trusted|home|family|heartland|country|succeed|success|",
      "professional|certified|qualified|since|served|serve|client|clients|",
      "course|courses|contact|location|whatsapp|phone|name|customer|review|",
      "team|staff|special)\\b",
    ].join(""),
    "i",
  ).test(leftover);
  plan.notes = relevant && leftover.length > 12 ? leftover.slice(0, 110) : null;
  plan.irrelevant = !relevant && leftover.length > 12 ? leftover.slice(0, 110) : null;
  plan.event_type = ev.theme;
  plan.event_date = ev.date;
  plan.guests = ev.guests;
  plan.event_note = ev.note;
  if (chosen) {
    plan.template = chosen.template;
    plan.motif = chosen.motif;
    plan.theme_label = chosen.theme_label;
    plan.theme_colors = chosen.theme_colors;
    plan.theme_emoji = chosen.theme_emoji;
    plan.style = chosen.style;
    plan.layout = chosen.layout;
    plan._sections = chosen._sections;
    plan._idea = chosen._idea;
    plan.promo = ex.promo || chosen.promo || null;
    if (!ex.location) plan.location = chosen.location || null;
    if (chosen.template === "event" && ev.theme) {
      plan.headline = ev.theme.toUpperCase() + " PROGRAMME";
      plan.tagline =
        "Join us for a " + ev.theme + (ev.date ? " on " + ev.date : "") + " — everyone is welcome.";
      const nice = ev.theme.replace(/\b\w/g, (c) => c.toUpperCase()) + " Moment";
      const items = Array.isArray(plan.items) ? plan.items.slice(0, 4) : [];
      if (!items.some((i) => String(i.name).toLowerCase() === nice.toLowerCase()))
        plan.items = [{ name: nice, price: "" }].concat(items).slice(0, 4);
    }
  } else {
    plan.promo = ex.promo || null;
    if (!ex.location) plan.location = null;
    const said = String(text || "").toLowerCase();
    const named = (plan.items || []).some(
      (it) => String(it.name || "").trim() && said.indexOf(String(it.name).toLowerCase()) > -1,
    );
    plan._itemsSample = !!(plan.items && plan.items.length && !named);
  }
  return plan;
}
/* Deterministic plan for a chat/suggestion sentence. Uses the catalogue idea
   that matches the routed template, then visitor facts — never model guesses. */
function ideaForTemplate(tpl) {
  const all = CATALOG.business.concat(CATALOG.general);
  /* Gaming has no catalogue card (the nine looks stay nine) — give it its own
     fallback so a gaming cafe never inherits the home-services idea. */
  if (tpl === "gaming")
    return {
      template: "gaming", style: "plutonium", layout: "cards", motif: "cyber",
      logo: "🎮", name: "Game Zone", kind: "gaming cafe",
      tagline: "Best rigs and snacks for your gaming sessions.",
      items: [{ name: "Gaming Hour", price: "$6" }, { name: "Snack Combo", price: "$5" }],
    };
  return all.find((i) => i.template === tpl) || all.find((i) => i.k === "service");
}
function chipPlan(text) {
  const intent = parseIntent(text);
  const tpl = TEMPLATES[intent.template] ? intent.template : "service";
  const idea = ideaForTemplate(tpl);
  const plan = {
    kind: "business",
    chat: null,
    template: tpl,
    website_type: tpl,
    style: idea.style,
    layout: idea.layout,
    logo: idea.logo,
    business_name: idea.name,
    business_type: idea.kind,
    location: null,
    items: [],
    promo: null,
    tagline: idea.tagline,
    headline: idea.label,
    reviewline: "Made for the neighbourhood — honest and steady.",
    motif: intent.motif,
    theme_label: intent.themeLabel,
    theme_colors: intent.themeColors,
    theme_emoji: intent.themeEmoji,
    _prompt: String(text || ""),
    _n: ++BUILD_N,
  };
  return clampAIPlan(plan, text, null);
}
async function sendChat() {
  const inp = document.getElementById("chatInput");
  const text = inp.value.trim();
  if (!text) return;
  /* A newer answer replaces earlier "detail left out" notes. */
  document.querySelectorAll("#log .softwarn").forEach((n) => n.remove());
  /* Our router reads the raw sentence BEFORE the model sees it. If the visitor
     already chose an idea, that idea owns the page type and look; extra chat
     details only add copy, never a different business category. */
  const base = parseIntent(text);
  /* A fresh "create/build/make ... website/page/shop/cafe" is a NEW page, not a
     detail on the old catalogue pick. Clear that stale choice before it can
     stamp its old name, template and look back onto the new request. */
  const freshBuild = isFreshBuild(text);
  let chosen = latestJSON && latestJSON._idea ? latestJSON : null;
  if (freshBuild && chosen) {
    chosen = null;
    delete latestJSON._idea;
    delete latestJSON._prompt;
  }
  let intent = base;
  /* Rename context: any page already on screen can be renamed by a short name
     line, even if that line contains "store" (which alone looks like a business
     request). "as Vivek's thrift store" must rename, not build a new page. */
  const contextPlan =
    latestJSON && (latestJSON._idea || latestJSON.business_name) ? latestJSON : null;
  if (chosen)
    intent = Object.assign({}, base, {
      route: "business",
      template: chosen.template,
      motif: chosen.motif,
      themeLabel: chosen.theme_label,
      themeColors: chosen.theme_colors,
      themeEmoji: chosen.theme_emoji,
    });
  const nameOnly = !!contextPlan && looksLikeName(text);
  /* The 27B hosted model writes the copy; local code still owns category,
     theme, prices, promo, names and safety. */
  const ctxHint =
    ` [Kiosk decision (do not change): route=${intent.route}; ` +
    `template=${intent.template || "your own best guess"}; motif=${intent.motif}; ` +
    `theme_label=${intent.themeLabel || "none"}. Write the copy fields: ` +
    `tagline, headline, reviewline, items and business_type. ` +
    `Do not invent prices, promos, places or a different category. ` +
    `The visitor wrote in ${intent.lang}; still reply in clear Singapore English.]`;
  const aiText = chosen
    ? text + "\n[Kiosk choice — keep these: " + chosen._prompt + ". The page is called " + chosen.business_name + " unless the visitor gives a new name.]"
    : text;
  inp.value = "";
  addYou(text);
  /* Scope guard runs before any model call — nothing is built or stored. */
  const guardMsg = scopeGuard(text);
  if (guardMsg) {
    addAI(esc(guardMsg));
    setStatus("Outside kiosk scope — no page built, nothing stored.");
    return;
  }
  if (nameOnly) {
    const plan = contextPlan;
    plan.business_name = cleanNameOnly(text).slice(0, 48);
    plan._prompt = plan._prompt + " " + text;
    latestJSON = plan;
    wasSample = false;
    const tplName = TEMPLATES[pickTemplate(plan)].label;
    const b = addAI(
      `<b>${esc(plan.business_name)}</b> — great! "${esc(plan.tagline || "Nice one!")}" ` +
        `${tplName} ready — add more details, or build the page?`,
    );
    rebump(b);
    speak(`${plan.business_name} — great. ${tplName} ready. Add more, or build now?`);
    pose("belleListen", "wave", 185);
    document.getElementById("buildBar").style.display = "flex";
    setStatus("Got your name! Page data packed — tap BUILD MY PAGE.");
    return;
  }
  setStatus("Got your details — packing your page now.");
  pose("belleListen", "wave", 185);
  const b = addAI('<span class="tdots"><i></i><i></i><i></i></span>');
  let parsed = null;
  /* The hosted 27B model writes the page copy for every real request. If it is
     slow, rate-limited, refuses or returns bad JSON, the deterministic plan
     takes over. */
  try {
    parsed = await askAI(aiText + ctxHint);
  } catch (_) {
    parsed = null;
  }
  if (intent.route === "business" && (!parsed || String(parsed.kind || "").toLowerCase() === "other"))
    parsed = chipPlan(text);
  /* On the non-business route a clearly commercial sentence can still come back
     as small talk; if so, ask once more with an explicit nudge. (The business
     route already fell back to the deterministic chipPlan above.) */
  if (
    intent.route !== "business" &&
    parsed &&
    String(parsed.kind || "").toLowerCase() === "other" &&
    new RegExp(
      [
        "(boutique|shop|stall|store|sell|sells|selling|cafe|salon|bakery|bakes?|",
        "tutor|tuition|business|dukan|bech|kapre|cloth|dress|nails|grooming|",
        "repair|deliver|tailor|photograph|aircon|laksa|prata|noodle|nasi|",
        "coffee|tea|drink|cake|cookie|brownie|bubble|florist|barber|moving|",
        "swim|gym|gaming|gamer|esports|console|arcade)",
      ].join(""),
      "i",
    ).test(text)
  ) {
    let p2 = null;
    try {
      p2 = await askAI(
        text +
          ' — note: I am describing MY OWN business, so kind MUST be "business" and fill in my page details.',
      );
    } catch (_) {
      p2 = null;
    }
    if (p2 && String(p2.kind || "").toLowerCase() !== "other") parsed = p2;
  }
  /* Our router owns category + theme. The model only writes the copy. */
  if (parsed && intent.route === "business") {
    parsed.kind = "business";
    parsed.template = intent.template;
    parsed.motif = intent.motif;
    parsed.theme_label = intent.themeLabel;
    parsed.theme_colors = intent.themeColors;
    parsed.theme_emoji = intent.themeEmoji;
  }
  /* Deterministic safety net: a model business plan without a usable name still
     gets a real business page. */
  if (parsed && intent.route === "business" && !parsed.business_name) {
    parsed = {
      kind: "business",
      chat: null,
      template: intent.template,
      style: "solid",
      layout: "cards",
      logo: intent.motif === "anime" ? "⚡" : "🛍️",
      business_name: (text.match(/([A-Za-z][\w&' ]{1,24})/g) || ["Your Business"])[0].trim(),
      business_type: intent.template === "fashion" ? "clothing store" : "local business",
      location: null,
      items: [],
      promo: null,
      tagline: "Made your way at the BUILD LAH! kiosk.",
      motif: intent.motif,
      theme_label: intent.themeLabel,
      theme_colors: intent.themeColors,
      theme_emoji: intent.themeEmoji,
    };
  }
  /* Not a business: keep the reply warm and offer the clearly-labelled demo. */
  if (parsed && String(parsed.kind || "").toLowerCase() === "other") {
    const say = String(parsed.chat || "That is a fun idea, but I build pages for businesses only.");
    latestJSON = null;
    wasSample = false;
    b.innerHTML = `${esc(say)} <button class="mini ghost" onclick="buildSample()">DEMO PAGE — sample, not yours</button>`;
    rebump(b);
    speak(say);
    pose("belleListen", "wave", 185);
    document.getElementById("buildBar").style.display = "none";
    setStatus(brainTag() + " answered · Tell me about your business and I will build it.");
  } else if (parsed) {
    /* A favourite franchise is a THEME, not a business category. The hosted
       model sometimes labels "Dragon Ball clothing store" as a gaming page —
       pull it back to the thing the visitor actually sells. */
    if (
      parsed &&
      String(parsed.template || "").toLowerCase() === "gaming" &&
      /(sell|sells|selling|shop|store|clothes|clothing|apparel|boutique|e-?commerce|tee|hoodie|jacket|dress)/i.test(
        text,
      ) &&
      !/(gaming cafe|console|arcade|esports|game shop|video game)/i.test(text)
    ) {
      parsed.template = /(cloth|dress|fashion|apparel|tee|hoodie|jacket|shirt)/i.test(text)
        ? "fashion"
        : "service";
    }
    /* Plan ready: stamp a build number, then clamp every fact the model may
       have invented. The visitor's words and catalogue picks win. */
    parsed._n = ++BUILD_N;
    parsed._prompt = chosen ? chosen._prompt + " " + text : text; /* raw words travel with the plan */
    clampAIPlan(parsed, text, chosen);
    if (
      !chosen &&
      !parsed._visitorName &&
      (!parsed.business_name ||
        parsed.business_name.length > 30 ||
        BAD_NAME_RE.test(parsed.business_name))
    ) {
      const idea = ideaForTemplate(parseIntent(text).template);
      parsed.business_name = idea ? idea.name : "Your Business";
    }
    latestJSON = parsed;
    wasSample = false;
    const tplName = TEMPLATES[pickTemplate(parsed)].label;
    b.innerHTML =
      `<b class="cname">${esc(parsed.business_name || parsed.business_type || "Got it!")}</b> — great!` +
      ` "${esc(parsed.tagline || "Nice one!")}"` +
      ` ${tplName} coming up — add more details, or build the page?`;
    /* Only ask when the visitor named it themselves — never for catalogue picks. */
    if (parsed._visitorName) {
      const row = document.createElement("div");
      row.className = "nameconfirm";
      row.id = "nameConfirm";
      row.innerHTML =
        `Did you mean <b>${esc(parsed.business_name)}</b>? ` +
        `<button class="mini" onclick="confirmName(true)">YES</button> ` +
        `<button class="mini ghost" onclick="confirmName(false)">CHANGE</button>`;
      b.appendChild(row);
    }
    if (parsed.irrelevant)
      b.innerHTML +=
        '<br><span class="softwarn">I left that detail out — it doesn\'t look related to your page. Add something about your project if you like.</span>';
    if (lastBrainRateLimited) {
      b.innerHTML +=
        '<br><span class="softwarn">AI is taking a short break — the free API allows 10 calls a minute. This page was built locally; try again in a minute for AI-written copy.</span>';
      showRateLimitModal();
    }
    rebump(b);
    speak(
      `${parsed.business_name || parsed.business_type || "your business"} — great. ${tplName} coming up. Add more, or build now?`,
    );
    pose("belleListen", "wave", 185);
    document.getElementById("buildBar").style.display = "flex";
    setStatus(
      lastBrainRateLimited
        ? "API limit reached — local page built; try again in about a minute."
        : brainTag() + " answered · Page data packed! Tap BUILD MY PAGE.",
    );
  } else {
    /* Both attempts failed: distinguish a confused reply from a dead service. */
    let brainUp = false;
    try {
      brainUp = (await fetch("/api/brain")).ok;
    } catch (_) {}
    b.innerHTML = lastBrainStatus === 429
      ? `Too many requests just now — the free API allows 10 calls a minute. Please wait about a minute, then <button class="mini" onclick="sendChat()">try again</button>.`
      : brainUp
        ? `I couldn't read that one — try saying it again, or <button class="mini ghost" onclick="buildSample()">DEMO PAGE — sample, not yours</button>.`
        : `The AI service is unreachable right now. Please <button class="mini" onclick="sendChat()">try again</button> — or <button class="mini ghost" onclick="buildSample()">DEMO PAGE — sample, not yours</button>.`;
    if (lastBrainStatus === 429) showRateLimitModal();
    rebump(b);
    pose("belleListen", "wave", 185);
    setStatus(
      lastBrainStatus === 429 ? "Please wait a moment — the free API allows 10 calls per minute." :
        brainUp ? "Waiting for you…" : "The AI service is unreachable right now.",
    );
    speak(
      brainUp
        ? "I could not catch that — please say it again."
        : "The AI service is not reachable right now. Please try again in a moment.",
    );
  }
}
document.getElementById("chatInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendChat();
});

/* ============ 8. LIVE BUILD ============ */
/* Build screen: render the page plan section by section, update the progress
   ladder, then hand over to the reveal without any waiting. */
/* Never leave a typing bubble spinning after the visitor moves on to the build. */
function clearLoadingBubbles() {
  document.querySelectorAll("#log .tdots").forEach((el) => {
    const bub = el.closest(".cbub");
    if (bub) bub.textContent = "Got it — building your page now.";
  });
}
function startBuild() {
  if (!latestJSON) return;
  clearLoadingBubbles();
  setStatus("Building your page — almost done.");
  go(4);
  const js = latestJSON,
    isS = wasSample;
  document.getElementById("burl").textContent = slug(js.business_name || js.business_type);
  pose("belleBuild", "write", 150);
  const bp = document.getElementById("buildPage");
  bp.innerHTML = "";
  const bt = document.getElementById("buildTitle");
  if (bt) bt.textContent = "📺 LIVE: YOUR PAGE, BUILDING";
  const lads = document.querySelectorAll("#ladder .lad");
  lads.forEach((l) => l.classList.remove("on"));
  const pct = document.getElementById("pct"),
    pfill = document.getElementById("pfill");
  const setP = (p) => {
    pfill.style.width = p + "%";
    pct.textContent = p + "% · BUILDING";
  };
  setP(0);
  /* Ask the deterministic builder for every section's HTML + look metadata. */
  const bits = pageBits(js, isS);
  document.getElementById("buildPage").className =
    "page tpl-" + bits.tpl + " variant-" + bits.variant + " pstyle-" + bits.style + " tex-" + bits.tex + " motif-" + bits.motif + (bits.themeColors ? " themepal" : "");
  const skinEl = document.getElementById("tplSkin");
  if (skinEl) skinEl.textContent = SHARED_UI_CSS + TEMPLATES[bits.tpl].skin + PAGE_STYLES[bits.style].skin + (MOTIF_SKINS[bits.motif] || "") + paletteSkin(bits.themeColors) + generalSkin(bits.tpl);
  /* Four narration phases shown in Belle's bubble and the build chip. */
  const PHASE = {
    0: ["Reading your story…", "AI reading · just now"],
    1: [
      "Painting the " + bits.style.toUpperCase() + " look, section by section…",
      "AI styling · just now",
    ],
    2: ["Filling the " + TEMPLATES[bits.tpl].fill + "…", "AI filling · just now"],
    3: ["Polishing — almost done!", "AI polishing · just now"],
  };
  const sec = {
    ticker: bits.ticker,
    hero: bits.hero,
    about: bits.about,
    info: bits.info,
    chips: bits.chips,
    menu: bits.menuHead,
    reviews: bits.reviews,
    promo: bits.promo,
    cta: bits.cta,
    qr: bits.qr,
    label: bits.label,
  };
  /* Which ladder phase each section belongs to. PRE/POST are the progress
     percentages before and after the item list. */
  const LAD = {
    ticker: 0,
    hero: 0,
    about: 1,
    info: 2,
    chips: 0,
    menu: 1,
    reviews: 2,
    promo: 2,
    cta: 3,
    qr: 3,
    label: 3,
  };
  const PRE = [8, 14, 20],
    POST = [66, 74, 86, 94];
  const seq = [];
  let qi = 0;
  const nR = Math.max(bits.rows.length, 1);
  const iM = bits.order.indexOf("menu");
  /* Turn the section recipe into an animation queue. Menu header + each row
     are separate inserts so the page visibly "fills up" line by line. */
  bits.order.forEach((k, ix) => {
    if (k === "menu") {
      seq.push({ html: bits.menuHead, lad: 1, p: 26 });
      bits.rows.forEach((r, rix) =>
        seq.push({ html: r, lad: 1, p: 26 + Math.round((rix + 1) * (34 / nR)) }),
      );
      return;
    }
    if (!sec[k]) return;
    if (ix < iM) seq.push({ html: sec[k], lad: LAD[k], p: PRE[ix] });
    else seq.push({ html: sec[k], lad: LAD[k], p: k === "label" ? 100 : POST[qi++] });
  });
  let i = 0;
  /* One insertion per tick (~620 ms). When the queue ends, reveal at once —
     no waiting screen, no "still building" ghost progress. */
  const run = () => {
    if (i >= seq.length) {
      pct.textContent = "100% · BUILD COMPLETE";
      setTimeout(() => {
        if (document.getElementById("s4").classList.contains("on")) doReveal(js, isS);
      }, 650);
      return;
    }
    const s = seq[i++];
    const wrap = document.createElement("div");
    wrap.innerHTML = s.html;
    const node = wrap.firstElementChild;
    node.classList.add("assemble");
    const mbox = node.classList.contains("menurow")
      ? ".rowsbox"
      : node.classList.contains("mcard")
        ? ".cards"
        : node.classList.contains("brow")
          ? ".bannerrows"
          : null;
    (mbox ? bp.querySelector(mbox) : bp).appendChild(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add("on")));
    if (s.lad != null) {
      lads[s.lad].classList.add("on");
      document.getElementById("buildBubble").innerHTML = PHASE[s.lad][0];
      document.getElementById("buildChip").textContent = PHASE[s.lad][1];
    }
    if (s.p != null) setP(s.p);
    setTimeout(run, 620);
  };
  setTimeout(run, 450);
}
/* Hard-coded demo plan used by "DEMO PAGE — sample, not yours".
   wasSample=true makes every sample row carry a visible SAMPLE label. */
function sampleData() {
  latestJSON = {
    business_name: "Ah Belle Kopitiam",
    business_type: "coffee shop",
    template: "food",
    style: "symposium",
    layout: "cards",
    logo: "☕",
    location: "Toa Payoh",
    items: [
      { name: "Laksa", price: "$5.90" },
      { name: "Kaya Toast Set", price: "$3.20" },
    ],
    promo: "Student discount 10% on weekdays",
    tagline: "Warm kopi, toast, and delicious laksa — come by!",
    _n: ++BUILD_N,
  };
  wasSample = true;
}
function buildSample() {
  sampleData();
  startBuild();
}
/* Draw the real take-home QR locally — no QR service, no CDN. */
function makeQrCanvas(url, cell, quiet, ec) {
  const qr = qrcode(0, ec || "M");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  const side = (n + quiet * 2) * cell;
  const cv = document.createElement("canvas");
  cv.width = side;
  cv.height = side;
  const x = cv.getContext("2d");
  x.fillStyle = "#ffffff";
  x.fillRect(0, 0, side, side);
  x.fillStyle = "#071426";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) x.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
  }
  return cv;
}
function drawLiveQR(url) {
  if (typeof qrcode !== "function") return;
  try {
    /* Big QR on the reveal screen. */
    const box = document.getElementById("liveQR");
    if (box) {
      box.innerHTML = "";
      /* Error correction L gives 33 modules instead of 37, so 140 px still
         renders about 3.4 px per module — safe for a phone camera. */
      box.appendChild(makeQrCanvas(url, 5, 4, "L"));
      box.classList.add("on");
    }
    /* Same QR inside the generated-page preview, replacing the dummy cube. */
    const row = document.querySelector("#pv .qrrow");
    if (row) {
      row.innerHTML = "";
      const wrap = document.createElement("div");
      wrap.className = "pvqr";
      wrap.appendChild(makeQrCanvas(url, 3, 3));
      const p = document.createElement("p");
      p.textContent = "SCAN TO OPEN ON YOUR PHONE · VALID 30 DAYS";
      row.appendChild(wrap);
      row.appendChild(p);
      row.classList.add("live");
    }
  } catch (_) {}
}

/* One POST with one retry — a brief network or cold-start blip should not
   break the visitor's moment. The kiosk page itself never depends on it. */
function postPublish(html, attempt) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
  return fetch(PUBLISH_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ html: html, ttlDays: PUBLISH_TTL_DAYS }),
    signal: ctrl ? ctrl.signal : undefined,
  })
    .then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then((j) => {
      if (!j || !j.url) throw new Error("no link returned");
      return j;
    })
    .catch((e) => {
      if (attempt < 2) {
        return new Promise((res) => setTimeout(res, 1200)).then(() => postPublish(html, attempt + 1));
      }
      throw e;
    })
    .finally(() => {
      if (timer) clearTimeout(timer);
    });
}

/* Publish this build to Vercel Blob for 30 days, then show its real QR.
   Any failure is honest and leaves the kiosk page untouched. */
async function publishPage(silent) {
  if (!latestJSON || !PUBLISH_ENDPOINT || NO_PUBLISH) return;
  const btn = document.getElementById("publishBtn");
  const st = document.getElementById("publishStatus");
  const link = document.getElementById("liveLink");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "MAKING LINK…";
  }
  if (st) st.textContent = "Making your phone link…";
  if (link) link.hidden = true;
  /* Pre-render the badge once so the downloaded file shows it even where JS
     is disabled (iOS Files). badgeScriptHTML still handles style taps. */
  const badgeData = await new Promise((resolve) => {
    try {
      buildBadgeCanvas(
        {
          name: latestJSON.business_name || latestJSON.business_type || "Your Business",
          style: badgeStyle,
          logo: BELLS_LOGO_DATA || "bells-logo.png",
        },
        (cv) => {
          try {
            resolve(cv.toDataURL("image/png"));
          } catch (_) {
            resolve("");
          }
        },
      );
    } catch (_) {
      resolve("");
    }
    setTimeout(() => resolve(""), 2000);
  });
  const html = fullPageHTML(latestJSON, wasSample, {
    style: badgeStyle,
    published: true,
    logoData: BELLS_LOGO_DATA,
    badgeData: badgeData,
  });
  postPublish(html, 1)
    .then((j) => {
      /* QR code now points to details.html with the webpage URL as a parameter */
      const detailsUrl = location.origin + "/details.html?page=" + encodeURIComponent(j.url);
      drawLiveQR(detailsUrl);
      if (link) {
        link.href = j.viewUrl || j.url;
        link.textContent = "OPEN LINK ↗";
        link.hidden = false;
      }
      if (st) st.textContent = "LIVE ON PHONE FOR " + PUBLISH_TTL_DAYS + " DAYS · scan the code";
      if (btn) {
        btn.disabled = false;
        btn.textContent = "REFRESH LINK";
      }
      if (!silent) speakLine("page_ready", "Your page is live for 30 days. Scan the code with your phone.");
    })
    .catch(() => {
      if (st) {
        st.textContent = navigator.onLine === false
          ? "No internet right now — your page is still here on the kiosk."
          : "Could not reach the phone-link service. Your page is still here on the kiosk.";
      }
      if (btn) {
        btn.disabled = false;
        btn.textContent = "TRY PHONE LINK AGAIN";
      }
      const row = document.querySelector("#pv .qrrow");
      if (row) {
        row.classList.remove("live");
        row.innerHTML = "";
        const p = document.createElement("p");
        p.textContent = "Phone link unavailable — ask staff to try again.";
        row.appendChild(p);
      }
    });
}

function clearLiveState() {
  const lq = document.getElementById("liveQR");
  if (lq) {
    lq.innerHTML = "";
    lq.classList.remove("on");
  }
  const ll = document.getElementById("liveLink");
  if (ll) ll.hidden = true;
  const ps = document.getElementById("publishStatus");
  if (ps) ps.textContent = "";
  const pb = document.getElementById("publishBtn");
  if (pb) {
    pb.disabled = false;
    pb.textContent = "📱 GET PHONE LINK";
  }
}

/* Reveal screen: render the finished page, then assemble it in with a stagger. */
function doReveal(js, isSample) {
  clearLiveState();
  document.getElementById("furl").textContent = slug(js.business_name || js.business_type);
  const lb = document.getElementById("liveBanner");
  if (lb) lb.textContent = "🎉 YOUR PAGE IS LIVE, LAH!";
  const rb = document.getElementById("revealBubble");
  if (rb) rb.textContent = "YOUR PAGE IS LIVE — scan and take it with you!";
  const pt = document.getElementById("pvTitle");
  if (pt) pt.textContent = "📱 YOUR GENERATED PAGE (PREVIEW)";
  const pc = document.getElementById("pvChip");
  if (pc) pc.textContent = "built live · 30-day phone link";
  const pv = document.getElementById("pv");
  const bits = pageBits(js, isSample);
  pv.className = "page tpl-" + bits.tpl + " variant-" + bits.variant + " pstyle-" + bits.style + " tex-" + bits.tex + " motif-" + bits.motif + (bits.themeColors ? " themepal" : "");
  const skinEl = document.getElementById("tplSkin");
  if (skinEl) skinEl.textContent = SHARED_UI_CSS + TEMPLATES[bits.tpl].skin + PAGE_STYLES[bits.style].skin + (MOTIF_SKINS[bits.motif] || "") + paletteSkin(bits.themeColors) + generalSkin(bits.tpl);
  pv.innerHTML = renderReveal(js, isSample);
  Array.from(pv.children).forEach((e, ix) => {
    e.classList.add("assemble");
    setTimeout(() => e.classList.add("on"), 60 + ix * 90);
  });
  speakLine("page_ready", "Your page is ready. Scan the code on your phone. Nothing is stored.");
  updateBadge(js);
  go(5);
  if (PUBLISH_ENDPOINT && !NO_PUBLISH) setTimeout(() => publishPage(true), 250);
}

/* ============ 10b. SOUVENIR BADGE + PROCESS MAP ============ */
/* Both panels are deterministic and offline. The badge reuses the untouched
   official BELLS logo; the story panel is an inline, one-screen flow. */
let badgeStyle = "crest";
function updateBadge(js) {
  const n = document.getElementById("badgeName");
  if (n) n.textContent = (js && (js.business_name || js.business_type)) || "Your Business";
}
function showBadge() {
  updateBadge(latestJSON);
  document.getElementById("badgePanel").hidden = false;
  speakLine("badge", "You built a page. Here is your BELLS badge. Keep it.");
}
function closeBadge() {
  document.getElementById("badgePanel").hidden = true;
}
function showSeeHow() {
  speakLine("how_it_works", "Your idea, plus my AI, makes your page. Simple.");
  window.open("showcase_options.html", "_blank");
}
function setBadgeStyle(s) {
  badgeStyle = ["crest", "ribbon", "modern", "seal", "shield"].indexOf(s) > -1 ? s : "crest";
  const art = document.getElementById("badgeArt");
  art.className = "badgeart style-" + badgeStyle;
  document.querySelectorAll("#badgeStyles .bstyle").forEach((b) =>
    b.classList.toggle("on", b.dataset.style === badgeStyle),
  );
  const tips = {
    crest: "💡 SUGGESTION: SEAL is the most balanced souvenir — round, centred, logo first.",
    ribbon: "💡 SUGGESTION: RIBBON looks like a certificate — good for a formal handover photo.",
    modern: "💡 SUGGESTION: MODERN is cleanest for a tech or portfolio page.",
    seal: "💡 SUGGESTION: SEAL is the most symmetrical — equal curves, logo in the middle.",
    shield: "💡 SUGGESTION: SHIELD feels like an official BELLS crest — strong and memorable.",
  };
  const tip = document.getElementById("badgeTip");
  if (tip) tip.textContent = tips[badgeStyle];
}
/* Draw the current badge onto a canvas and offer it as a PNG download.
   Nothing is stored; the file is made in the browser at the moment of the tap.
   The drawing itself lives in templates.js so the published page can reuse it. */
function downloadBadge() {
  buildBadgeCanvas(
    {
      name: (latestJSON && (latestJSON.business_name || latestJSON.business_type)) || "Your Business",
      style: badgeStyle,
      logo: "bells-logo.png",
    },
    (cv) => {
      try {
        const a = document.createElement("a");
        a.download = "build-lah-badge.png";
        a.href = cv.toDataURL("image/png");
        a.click();
      } catch (_) {}
    },
  );
}

/* ============ 11. RESET + CONFETTI ============ */
/* Auto-reset is disabled by request: the finished page stays on screen until
   staff taps RESET. Kept as a no-op hook because go(5) still calls it. */
function startResetCountdown() {
  /* auto-reset disabled by request - the page stays until staff taps RESET */
  document.getElementById("count").style.display = "none";
}
/* Decorative confetti on the reveal screen (CSS animation, no images). */
function confettiRain() {
  const box = document.getElementById("confetti");
  /* kiosk-wide palette: navy + white + cyan, with soft ice-blue highlights */
  const colors = ["#7fe9ff", "#ffffff", "#5fd8d3", "#bff8ff", "#c9e9ff"];
  box.innerHTML = Array.from(
    { length: 20 },
    (_, i) =>
      `<i style="left:${Math.floor(Math.random() * 96)}%;background:${colors[i % colors.length]};animation-duration:${(2.2 + Math.random() * 1.6).toFixed(2)}s;animation-delay:${(Math.random() * 1.8).toFixed(2)}s;"></i>`,
  ).join("");
}
/* Staff-only full reset: stop every engine, clear the build slots and the
   current choice, wipe the chat/page DOM, and return to the attract screen. */
function resetAll() {
  try {
    speechSynthesis.cancel();
  } catch (_) {}
  mouthStop();
  latestJSON = null;
  wasSample = false;
  choice = null;
  closeBadge();
  clearLiveState();
  setBadgeStyle("crest");
  const lb = document.getElementById("liveBanner");
  if (lb) lb.textContent = "🎉 YOUR PAGE IS LIVE, LAH!";
  const rb = document.getElementById("revealBubble");
  if (rb) rb.textContent = "YOUR PAGE IS LIVE — scan and take it with you!";
  const pt = document.getElementById("pvTitle");
  if (pt) pt.textContent = "📱 YOUR GENERATED PAGE (PREVIEW)";
  const pc = document.getElementById("pvChip");
  if (pc) pc.textContent = "built live · 30-day phone link";
  const bt2 = document.getElementById("buildTitle");
  if (bt2) bt2.textContent = "📺 LIVE: YOUR PAGE, BUILDING";
  document.getElementById("log").innerHTML = "";
  document.getElementById("buildBar").style.display = "none";
  document.getElementById("chatInput").value = "";
  document.getElementById("pv").innerHTML = "";
  document.getElementById("buildPage").innerHTML = "";
  document.getElementById("burl").textContent = "belle.page/building…";
  document.getElementById("pfill").style.width = "0%";
  document.getElementById("pct").textContent = "0% · BUILDING";
  document.getElementById("confetti").innerHTML = "";
  pose("belleListen", "wave", 185);
  setStatus("Tell me about your business in simple English.");
  go(1);
}

/* Startup health badge: if the hosted AI service is unreachable, say so once
   on the attract screen. The catalogue path is deterministic and stays available.
   No visitor data is stored; this is a 3-second same-origin ping only. */
async function checkBrainHealth() {
  const el = document.getElementById("brainHealth");
  if (!el) return;
  let ok = false;
  try {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
    const r = await fetch("/api/brain", { signal: ctrl ? ctrl.signal : undefined });
    ok = r.ok;
    if (timer) clearTimeout(timer);
  } catch (_) {
    ok = false;
  }
  el.hidden = !!ok;
  if (!ok) el.textContent = "AI brain offline — catalogue still works";
}
setTimeout(checkBrainHealth, 500);

/* Name confirmation — only shown when the visitor supplied their own name.
   YES keeps it; CHANGE swaps the row for an inline input. Nothing is stored. */
function confirmName(ok) {
  const row = document.getElementById("nameConfirm");
  if (!row) return;
  if (ok) {
    row.remove();
    document.querySelectorAll("#log .softwarn").forEach((n) => n.remove());
    setStatus("Name confirmed — tap BUILD MY PAGE.");
    return;
  }
  const current = (latestJSON && latestJSON.business_name) || "";
  row.innerHTML =
    `<input id="nameFix" class="namefix" maxlength="48" value="${esc(current)}" ` +
    `aria-label="Business name" />` +
    `<button class="mini" onclick="applyNameFix()">SAVE</button>`;
  const input = document.getElementById("nameFix");
  if (input) {
    input.focus();
    input.select();
  }
}
function applyNameFix() {
  const input = document.getElementById("nameFix");
  if (!input || !latestJSON) return;
  const name = String(input.value || "").trim().slice(0, 48);
  if (!name) return;
  latestJSON.business_name = name;
  latestJSON._visitorName = true;
  document.querySelectorAll("#log .softwarn").forEach((n) => n.remove());
  const labels = document.querySelectorAll("#log .cname");
  if (labels.length) labels[labels.length - 1].textContent = name;
  const row = document.getElementById("nameConfirm");
  if (row) {
    row.innerHTML = `<span>Name set to <b>${esc(name)}</b></span>`;
    setTimeout(() => {
      const r = document.getElementById("nameConfirm");
      if (r) r.remove();
    }, 900);
  }
  setStatus("Name updated — tap BUILD MY PAGE.");
}
