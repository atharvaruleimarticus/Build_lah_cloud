/* ============================================================================
   BUILD LAH! — templates.js
   The deterministic page builder. The AI supplies a small JSON plan; this file
   turns that plan into every pixel of the visitor's page — no model-written
   HTML or CSS ever reaches the screen.

   WHAT LIVES HERE
   1. TEMPLATES     — nine page types: five business (food / fashion / beauty /
                      gaming / service) + four general (portfolio / event /
                      blog / personal): labels, copy, fallback text, skins.
   2. THEME TABLES  — emoji hints, logo sets, six colour palettes, layouts.
   3. PAGE BITS     — pageBits() builds the hero/menu/reviews/CTA sections and
                      the per-build "variety pack" (style, layout, order, texture).
   4. OUTPUT        — renderReveal() for the kiosk preview; fullPageHTML() for
                      the standalone tab; openFullPage() opens it.
   SAFETY / PRIVACY
   - All model text is clamped and escaped; odd values fall back to template copy.
   - Nothing is stored: the standalone page is a Blob that lives in memory.
   - Skin strings below keep one CSS rule per line. Some rules are long because
     gradients/shadows are data; that is intentional, not a formatting miss.
   - Add a business type by copying a TEMPLATES entry and giving it keywords,
     defaults and a skin. Everything else picks it up automatically.
   ============================================================================ */

/* ============ 1. BUSINESS TEMPLATES + HERO EMOJI MAP ============ */

/* Pre-defined page templates — the one place to add or tune a business type.
   label/emoji -> Belle's reply · head/review -> page sections · cta/instagram
   -> buttons · defaults -> minimum-2-items fill (labelled "sample") ·
   keywords -> fallback routing.
   pageBg/skin are shared by the live build and the standalone page. */
const TEMPLATES = {
  food: {
    label: "Menu page",
    emoji: "🍜",
    fill: "menu",
    head: "MENU / SERVICES",
    review: '"Always fresh, and the queue moves fast" — sample review (labelled)',
    cta: "ENQUIRE",
    instagram: false,
    defchip: "🆕 DAILY FRESH",
    ticker: "🍜 ☕ 🧁 🍩 🥟 🍚 ",
    features: [
      { e: "🍜", t: "Fresh daily", d: "Cooked the same day, never reheated." },
      { e: "☕", t: "Local flavours", d: "Kopi, teh and familiar tastes." },
      { e: "🚗", t: "Easy ordering", d: "WhatsApp us and we handle the rest." },
      { e: "🚚", t: "Island delivery", d: "Delivered across Singapore, hot and on time." },
    ],
    faq: [
      { q: "Do you cater events?", a: "Yes — tell us the date and headcount, we will plan the menu." },
      { q: "Are the prices fixed?", a: "Menu prices stay as listed; seasonal specials may change." },
      { q: "Can I order by WhatsApp?", a: "Yes — send us a message and we will confirm your order." },
    ],
    defaults: [
      { name: "Signature Item", price: "$4.90" },
      { name: "Second Item", price: "$6.90" },
    ],
    keywords:
      /(hawker|stall|food|restaurant|cafe|kopi|coffee|tea|bakery|bake|cake|laksa|noodle|rice|nasi|mala|bubble|drink|catering|puff|toast|kitchen|dessert)/,
    pageBg: "#fff7f3",
    skin: `
      .tpl-food{--tpl-accent:#e2a93c;--tpl-accent-2:#f0c9b4;--tpl-surface:#fff7f3;}
      .tpl-food .hero{border-radius:0 0 22px 22px;box-shadow:0 10px 24px rgba(224,75,87,.25);}
      .tpl-food .slabel{color:#b3552e;}
      .tpl-food .menurow{border-bottom:1px dashed #f0c9b4;}
      .tpl-food .review{color:#8a5a44;}
      .tpl-food .promo{border-color:#e2a93c;}`,
  },
  fashion: {
    label: "Lookbook",
    emoji: "👗",
    fill: "collection",
    head: "THE COLLECTION",
    review: '"Great fit and finish, just as pictured" — sample review (labelled)',
    cta: "ORDER",
    instagram: true,
    defchip: "🧵 NEW IN",
    ticker: "👗 👜 👠 🧵 ✨ 🕶️ ",
    features: [
      { e: "👗", t: "New drops", d: "Fresh pieces land every week." },
      { e: "🧵", t: "Quality fabric", d: "Picked to last, not just to wear once." },
      { e: "📦", t: "Fast delivery", d: "Packed quick and sent island-wide." },
    ],
    faq: [
      { q: "What is the return policy?", a: "Unused items can be returned within 7 days." },
      { q: "Do you do alterations?", a: "Yes — most pieces can be adjusted for a better fit." },
    ],
    defaults: [
      { name: "Signature Piece", price: "$29" },
      { name: "Second Piece", price: "$39" },
    ],
    keywords: /(fashion|boutique|thrift|vintage|cloth|dress|jeans|shirt|tailor|alter|bag|jewel)/,
    pageBg: "#101014",
    skin: `
      .tpl-fashion{--dotc:rgba(255,255,255,.05);background:#101014;color:#e8e4dc;--tpl-accent:#d8b45e;--tpl-accent-2:#24242c;--tpl-surface:#101014;}
      .tpl-fashion .hero{background:#101014;color:#fff;}
      .tpl-fashion .hero .dish{background:#1b1b22;box-shadow:inset 0 0 0 1px #3a3a46,0 10px 22px rgba(0,0,0,.5);}
      .tpl-fashion .hero h2{font-family:Georgia,"Times New Roman",serif;letter-spacing:3px;font-weight:600;text-shadow:none;}
      .tpl-fashion .hero p{color:#b3ac9d;font-style:italic;}
      .tpl-fashion .slabel{color:#9b927d;letter-spacing:3px;}
      .tpl-fashion .section{border-bottom:1px solid #24242c;}
      .tpl-fashion .menurow{border-bottom:1px solid #24242c;font-size:14.5px;}
      .tpl-fashion .price{color:#d8b45e;}
      .tpl-fashion .stars{color:#d8b45e;}
      .tpl-fashion .review{color:#8f8878;}
      .tpl-fashion .reviewcard{background:rgba(255,255,255,.04);border-color:#24242c;box-shadow:none;}
      .tpl-fashion .promo{background:rgba(216,180,94,.07);border:1px solid rgba(216,180,94,.45);color:#d8b45e;}
      .tpl-fashion .mcard{background:#1b1b22;border-color:#33333c;box-shadow:0 6px 18px rgba(0,0,0,.35);}
      .tpl-fashion .mcard b{color:#e8e4dc;}
      .tpl-fashion .mcEmoji{background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.16),rgba(0,0,0,.35));box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);}
      .tpl-fashion .mcard .price{background:rgba(216,180,94,.15);}
      .tpl-fashion .mcask{background:rgba(255,255,255,.08);}
      .tpl-fashion .pchip{background:rgba(255,255,255,.08);color:#cfc9bd;border-color:rgba(255,255,255,.16);box-shadow:none;}
      .tpl-fashion .bannerrows .brow{background:rgba(255,255,255,.04);border-color:#24242c;box-shadow:none;}
      .tpl-fashion .qrrow{background:rgba(255,255,255,.04);border-color:#2c2c34;}
      .tpl-fashion .qrrow p{color:#8f8878;}
      .tpl-fashion .qrcube{box-shadow:0 0 0 2px #d8b45e;}
      .tpl-fashion .ailabel{color:#6d6758;}`,
  },
  beauty: {
    label: "Beauty page",
    emoji: "💅",
    fill: "treatments",
    head: "TREATMENTS",
    review: '"Careful work and a calm, clean studio" — sample review (labelled)',
    cta: "BOOK",
    instagram: false,
    defchip: "✨ PAINLESS",
    ticker: "💅 🌸 💄 🧖 ✨ 🛁 ",
    features: [
      { e: "💅", t: "Gentle care", d: "Steady hands, patient service." },
      { e: "🌸", t: "Clean tools", d: "Sanitised between every client." },
      { e: "⏱️", t: "Easy booking", d: "Pick a slot that fits your day." },
    ],
    faq: [
      { q: "Do I need an appointment?", a: "Walk-ins are welcome, but booking keeps your slot." },
      { q: "Which products do you use?", a: "Trusted, skin-safe brands — ask us anytime." },
    ],
    defaults: [
      { name: "Gel Manicure", price: "$25" },
      { name: "Classic Pedicure", price: "$35" },
    ],
    keywords: /(nail|manicure|pedicure|salon|spa|facial|hair|makeup|beauty)/,
    pageBg: "#fff5fa",
    skin: `
      .tpl-beauty{background:#fff5fa;--tpl-accent:#c2497f;--tpl-accent-2:#f3cfdf;--tpl-surface:#fff5fa;}
      .tpl-beauty .hero{background:linear-gradient(120deg,#f7a8c8 0%,#e88bb5 55%,#c77db8 100%);border-radius:0 0 28px 28px;}
      .tpl-beauty .hero .dish{background:radial-gradient(circle at 40% 35%,#ffe9f3 0%,#f7b8d8 60%,#e79ec6 100%);box-shadow:inset 0 0 0 4px rgba(255,255,255,.45);}
      .tpl-beauty .slabel{color:#b0577f;}
      .tpl-beauty .menurow{border-bottom:1px dashed #f3cfdf;}
      .tpl-beauty .price{color:#c2497f;}
      .tpl-beauty .stars{color:#e37ba6;}
      .tpl-beauty .review{color:#8f6478;}
      .tpl-beauty .promo{background:#ffeef6;border:1.5px dashed #e79ec6;color:#8f3d66;}
      .tpl-beauty .qrcube{box-shadow:0 0 0 2px #7c4a63;}`,
  },
  service: {
    label: "Services page",
    emoji: "🛠️",
    fill: "services",
    head: "SERVICES & RATES",
    review: '"Quick, clear and professional service" — sample review (labelled)',
    cta: "BOOK",
    instagram: false,
    defchip: "⏱️ SAME-DAY",
    ticker: "🛠️ 🔧 🚚 ❄️ 💪 📞 ",
    features: [
      { e: "🛠️", t: "Same-day work", d: "Most jobs finished in one visit." },
      { e: "💪", t: "Experienced team", d: "Years of hands-on trade work." },
      { e: "📞", t: "Clear quotes", d: "One price, no surprise add-ons." },
    ],
    faq: [
      { q: "How do I get a quote?", a: "Send us the job details and we will reply with a clear price." },
      { q: "Are you insured?", a: "Yes — every job is handled by our insured team." },
    ],
    defaults: [
      { name: "Basic Service", price: null },
      { name: "Full Package", price: null },
    ],
    keywords: null,
    pageBg: "#f4f8ff",
    skin: `
      .tpl-service{background:#f4f8ff;--tpl-accent:#1d5fa8;--tpl-accent-2:#dde8f7;--tpl-surface:#f4f8ff;}
      .tpl-service .hero{background:#123a6b;border-radius:0;}
      .tpl-service .hero .dish{background:#1d5fa8;box-shadow:inset 0 0 0 3px rgba(255,255,255,.28);}
      .tpl-service .slabel{color:#33629c;}
      .tpl-service .section{border-bottom:1px solid #dde8f7;}
      .tpl-service .menurow{border-bottom:1px solid #dde8f7;}
      .tpl-service .price{color:#1d5fa8;}
      .tpl-service .stars{color:#3d7ec2;}
      .tpl-service .review{color:#5a7796;}
      .tpl-service .promo{background:#eaf2ff;border:1px solid #9dc0ee;color:#1d4e8f;}`,
  },
  gaming: {
    label: "Game Zone page",
    emoji: "🎮",
    fill: "games",
    head: "GAMES & RATES",
    review: '"Smooth setup and a friendly crew" — sample review (labelled)',
    cta: "BOOK A SLOT",
    instagram: true,
    defchip: "🎮 NEW RIGS",
    ticker: "🎮 🕹️ 👾 🏆 🎯 ⚡ ",
    features: [
      { e: "🎮", t: "Latest rigs", d: "Smooth settings, fast load times." },
      { e: "🏆", t: "Tournaments", d: "Weekly brackets with real prizes." },
      { e: "🕹️", t: "Comfy zone", d: "Cool room, soft seats, good vibes." },
      { e: "🍕", t: "Snack bar", d: "Bites and drinks between rounds." },
    ],
    faq: [
      { q: "Can I book a slot?", a: "Yes — message us with your preferred time and rig." },
      { q: "Do you have consoles?", a: "PS5, Xbox and Switch are all available." },
      { q: "Is there an age limit?", a: "Most rigs are open to all; some mature games need ID." },
    ],
    defaults: [
      { name: "1-Hour Session", price: "$5" },
      { name: "Console Hours", price: "$8" },
    ],
    keywords:
      /(gaming|gamer|esports|xbox|playstation|ps5|console|arcade|roblox|minecraft|switch|sim racing|pc build|lan shop)/,
    pageBg: "#0e1122",
    skin: `
      .tpl-gaming{--dotc:rgba(255,255,255,.05);background:#0e1122;color:#e8ecff;--tpl-accent:#22d3ee;--tpl-accent-2:#262a45;--tpl-surface:#0e1122;}
      .tpl-gaming .hero{background:linear-gradient(120deg,#6d28d9 0%,#4c1d95 55%,#1e1b4b 100%);}
      .tpl-gaming .hero .dish{background:radial-gradient(circle at 40% 35%,#a78bfa 0%,#7c3aed 55%,#4c1d95 100%);box-shadow:inset 0 0 0 4px rgba(255,255,255,.3),0 10px 22px rgba(0,0,0,.45);}
      .tpl-gaming .slabel{color:#8b7cf6;}
      .tpl-gaming .menurow{border-bottom:1px solid #262a45;}
      .tpl-gaming .price{color:#22d3ee;}
      .tpl-gaming .stars{color:#facc15;}
      .tpl-gaming .review{color:#9aa3c7;}
      .tpl-gaming .reviewcard{background:rgba(255,255,255,.05);border-color:#262a45;box-shadow:none;}
      .tpl-gaming .promo{background:rgba(139,124,246,.09);border:1.5px dashed rgba(139,124,246,.55);color:#c4b5fd;}
      .tpl-gaming .cta{background:linear-gradient(135deg,#22d3ee,#0891b2);color:#06222b;box-shadow:0 12px 28px rgba(34,211,238,.3),inset 0 1px 0 rgba(255,255,255,.35);}
      .tpl-gaming .cta2{border-color:#22d3ee;color:#22d3ee;background:rgba(255,255,255,.05);}
      .tpl-gaming .mcard{background:#171b33;border-color:#333a5e;color:#e8ecff;box-shadow:0 6px 18px rgba(0,0,0,.35);}
      .tpl-gaming .mcard b{color:#e8ecff;}
      .tpl-gaming .mcEmoji{background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.16),rgba(0,0,0,.35));box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);}
      .tpl-gaming .mcard .price{background:rgba(34,211,238,.14);color:#22d3ee;}
      .tpl-gaming .mcask{background:rgba(255,255,255,.08);}
      .tpl-gaming .pchip{background:rgba(255,255,255,.08);color:#c7cdf1;border-color:rgba(255,255,255,.16);box-shadow:none;}
      .tpl-gaming .ticker{background:linear-gradient(90deg,#1e1b4b,#6d28d9 50%,#1e1b4b);}
      .tpl-gaming .bannerrows .brow{background:rgba(255,255,255,.05);border-color:#262a45;box-shadow:none;}
      .tpl-gaming .brow b{color:#e8ecff;}
      .tpl-gaming .qrrow{background:rgba(255,255,255,.04);border-color:#262a45;}
      .tpl-gaming .qrrow p{color:#9aa3c7;}
      .tpl-gaming .qrcube{box-shadow:0 0 0 2px #22d3ee;}
      .tpl-gaming .ailabel{color:#6d7599;}`,
  },

  /* ---- GENERAL PAGE TYPES (not businesses) — each has its own look ---- */
  portfolio: {
    label: "Portfolio",
    emoji: "🖼️",
    fill: "work",
    head: "SELECTED WORK",
    review: '"A joy to work with — clear ideas, clean delivery" — sample review (labelled)',
    cta: "HIRE ME",
    instagram: true,
    defchip: "✨ NEW WORK",
    ticker: "🖼️ ✨ 📚 🎨 🖋️ 🏆 ",
    features: [
      { e: "🖼️", t: "Selected projects", d: "A small shelf of things I am proud of." },
      { e: "🖋️", t: "My process", d: "Listen, sketch, build, polish — a steady finish." },
      { e: "🏆", t: "Recognition", d: "Little wins along the way, shared honestly." },
    ],
    faq: [
      { q: "Can you take on new work?", a: "Yes — tell me the scope and I will reply with availability." },
      { q: "Do you work remotely?", a: "Happy to work online or meet up locally." },
    ],
    defaults: [
      { name: "Featured Project", price: "" },
      { name: "Recent Project", price: "" },
    ],
    keywords: /(portfolio|selected work|project|designer|artist|photograph|creative|showcase)/,
    pageBg: "#faf6ee",
    skin: `
      .page.tpl-portfolio{ background:#faf6ee!important; color:#25231f!important;}
      .page.tpl-portfolio .hero{ background:linear-gradient(135deg,#2c2a26,#4a463d)!important; border-radius:0!important;}
      .page.tpl-portfolio .hero h2{ font-family:Georgia,"Times New Roman",serif!important; letter-spacing:3px!important; font-weight:600!important;}
      .page.tpl-portfolio .hero p{ color:#d8cdb8!important; font-style:italic!important;}
      .page.tpl-portfolio .slabel{ color:#9a7d4f!important; letter-spacing:3px!important;}
      .page.tpl-portfolio .price{ color:#9a7d4f!important;}
      .page.tpl-portfolio .stars{ color:#c8a45c!important;}
      .page.tpl-portfolio .review{ color:#6d675e!important;}
      .page.tpl-portfolio .mcard{ border-color:#e6dcc8!important; background:#fffdf8!important;}
      .page.tpl-portfolio .promo{ background:#f7eedb!important; border-color:#c8a45c!important; color:#7a5a2a!important;}`,
  },
  event: {
    label: "Event page",
    emoji: "🏮",
    fill: "programme",
    head: "PROGRAMME",
    review: '"Easy to find the details and the food was delicious" — sample review (labelled)',
    cta: "JOIN EVENT",
    instagram: false,
    defchip: "🎉 COMING SOON",
    ticker: "🏮 🎉 🎊 🎶 🍜 🎤 ",
    features: [
      { e: "🏮", t: "Programme", d: "Talks, games and good food, all in one place." },
      { e: "🎶", t: "Live acts", d: "Local performers keep the night moving." },
      { e: "🍜", t: "Food street", d: "Your favourite hawker bites, all nearby." },
    ],
    faq: [
      { q: "Is there an entry fee?", a: "Some sessions are free; ticketed ones are listed in the programme." },
      { q: "Can I bring kids?", a: "Yes — the whole family is welcome." },
    ],
    defaults: [
      { name: "Opening Ceremony", price: "Free" },
      { name: "Food Street", price: "$5" },
    ],
    keywords: /(event|festival|celebration|programme|concert|fair|workshop|carnival)/,
    pageBg: "#fff5ea",
    skin: `
      .page.tpl-event{ background:#fff5ea!important;}
      .page.tpl-event .hero{ background:linear-gradient(135deg,#c0392b,#e67e22 55%,#f1c40f)!important; border-radius:0 0 28px 28px!important;}
      .page.tpl-event .hero .dish{ background:radial-gradient(circle at 40% 35%,#fff3cf,#f5b041 65%,#c0392b)!important; box-shadow:inset 0 0 0 4px rgba(255,255,255,.5)!important;}
      .page.tpl-event .slabel{ color:#b04a2d!important; letter-spacing:2px!important;}
      .page.tpl-event .price{ color:#c0392b!important;}
      .page.tpl-event .stars{ color:#e67e22!important;}
      .page.tpl-event .review{ color:#8a5a44!important;}
      .page.tpl-event .promo{ background:#fff0d6!important; border:1.5px dashed #e67e22!important; color:#a04a22!important;}
      .page.tpl-event .pchip{ background:rgba(224,126,34,.12)!important; color:#9c4a22!important; border-color:rgba(224,126,34,.3)!important;}
      .page.tpl-event .cta{ background:linear-gradient(135deg,#e67e22,#c0392b)!important; color:#fff!important;}`,
  },
  blog: {
    label: "Blog page",
    emoji: "📝",
    fill: "posts",
    head: "LATEST STORIES",
    review: '"A nice read, felt like a chat with an old friend" — sample review (labelled)',
    cta: "READ MORE",
    instagram: false,
    defchip: "📝 NEW POST",
    ticker: "📝 ✨ 📚 🖋️ 💬 🌿 ",
    features: [
      { e: "📝", t: "Fresh posts", d: "Short notes from the neighbourhood." },
      { e: "🖋️", t: "Easy reading", d: "No long winded stories — straight to the point." },
      { e: "💬", t: "Join the chat", d: "Leave a note and keep the conversation going." },
    ],
    faq: [
      { q: "How often do you post?", a: "Whenever there is a good story to tell." },
      { q: "Can I contribute?", a: "Yes — drop a note and we will talk about it." },
    ],
    defaults: [
      { name: "Latest Story", price: "" },
      { name: "Popular Post", price: "" },
    ],
    keywords: /(blog|story|stories|journal|article|news|update|notes)/,
    pageBg: "#f4f8fb",
    skin: `
      .page.tpl-blog{ background:#f4f8fb!important; color:#1c3044!important;}
      .page.tpl-blog .hero{ background:#ffffff!important; color:#1c3044!important; border-radius:0!important; border-bottom:4px solid #2f7fb5!important;}
      .page.tpl-blog .hero h2{ color:#1c3044!important; font-family:Georgia,"Times New Roman",serif!important; letter-spacing:1px!important; text-shadow:none!important;}
      .page.tpl-blog .hero p{ color:#5a7288!important; font-style:italic!important;}
      .page.tpl-blog .herobadge{ background:#eaf4fb!important; border-color:#2f7fb5!important; color:#245d84!important;}
      .page.tpl-blog .themetag{ background:#eaf4fb!important; border-color:#2f7fb5!important; color:#245d84!important;}
      .page.tpl-blog .herobtn.ghost{ border-color:#2f7fb5!important; color:#245d84!important; background:#ffffff!important;}
      .page.tpl-blog .slabel{ color:#2f7fb5!important; letter-spacing:3px!important;}
      .page.tpl-blog .section{ border-left:3px solid #cfe3f2!important; padding-left:14px!important;}
      .page.tpl-blog .menurow{ border-bottom:1px solid #d8e8f3!important;}
      .page.tpl-blog .price{ color:#2f7fb5!important;}
      .page.tpl-blog .stars{ color:#5aa5d3!important;}
      .page.tpl-blog .review{ color:#5a7288!important;}
      .page.tpl-blog .promo{ background:#eaf4fb!important; border:1px dashed #7fb5d8!important; color:#245d84!important;}
      .page.tpl-blog .mcard{ background:#fff!important; border-color:#d8e8f3!important;}`,
  },
  personal: {
    label: "Personal page",
    emoji: "🙋",
    fill: "about",
    head: "ABOUT ME",
    review: '"Such a friendly hello — felt warm straight away" — sample review (labelled)',
    cta: "SAY HELLO",
    instagram: true,
    defchip: "👋 HELLO",
    ticker: "🙋 🌸 ✨ 📷 🎵 💬 ",
    features: [
      { e: "🙋", t: "Hello!", d: "A little corner to share what I do." },
      { e: "🌸", t: "Interests", d: "The things I love and keep learning." },
      { e: "📷", t: "Snapshots", d: "Small moments worth keeping." },
    ],
    faq: [
      { q: "How do I reach you?", a: "Use the say-hello button and I will get back to you." },
      { q: "Can we collaborate?", a: "Always happy to hear a good idea." },
    ],
    defaults: [
      { name: "About Me", price: "" },
      { name: "My Interests", price: "" },
    ],
    keywords: /(personal|about me|profile|resume|cv| myself)/,
    pageBg: "#fdf7fb",
    skin: `
      .page.tpl-personal{ background:#fdf7fb!important; color:#3a2a36!important;}
      .page.tpl-personal .hero{ background:linear-gradient(135deg,#f7b8d8,#eac6e8 55%,#d9e7fb)!important; border-radius:0 0 24px 24px!important;}
      .page.tpl-personal .hero .dish{ background:radial-gradient(circle at 40% 35%,#fff,#f7c8de 65%,#e3b7d8)!important; box-shadow:inset 0 0 0 4px rgba(255,255,255,.5)!important;}
      .page.tpl-personal .slabel{ color:#a25f88!important; letter-spacing:2px!important;}
      .page.tpl-personal .price{ color:#a25f88!important;}
      .page.tpl-personal .stars{ color:#d98fb8!important;}
      .page.tpl-personal .review{ color:#7a5b6e!important;}
      .page.tpl-personal .promo{ background:#fff0f7!important; border:1.5px dashed #e3a0c4!important; color:#8f3d66!important;}
      .page.tpl-personal .pchip{ background:rgba(227,160,196,.14)!important; color:#8f3d66!important; border-color:rgba(227,160,196,.35)!important;}`,
  },
};
/* General (non-business) page types get a final skin pass so their own look
   wins over the style + motif palettes injected before it. */
function generalSkin(tpl) {
  return ["portfolio", "event", "blog", "personal"].indexOf(tpl) > -1
    ? TEMPLATES[tpl].skin
    : "";
}
/* business_type → hero emoji (template emoji is the fallback) */
const DISH_EMOJI = {
  hawker: "🍜",
  stall: "🍜",
  food: "🍜",
  noodle: "🍜",
  coffee: "☕",
  kopi: "☕",
  cafe: "☕",
  bakery: "🧁",
  bake: "🧁",
  cake: "🧁",
  tuition: "📚",
  salon: "💅",
  nail: "💅",
  shop: "🛍️",
  store: "🛍️",
  tailor: "🧵",
  dress: "👗",
  fashion: "👗",
  boutique: "👗",
  thrift: "👜",
  vintage: "👜",
  bag: "👜",
  manicure: "💅",
  pedicure: "💅",
  hair: "💇",
  barber: "💈",
  spa: "💆",
  facial: "🧖",
  service: "🛠️",
  repair: "🔧",
  moving: "🚚",
  mover: "🚚",
  lorry: "🚚",
  photo: "📷",
  photographer: "📷",
  aircon: "❄️",
  clean: "🧹",
  groom: "🐶",
  pet: "🐶",
  dog: "🐶",
  cat: "🐶",
  coach: "🏊",
  swim: "🏊",
  fitness: "💪",
  yoga: "🧘",
  phone: "📱",
  case: "📱",
  flower: "💐",
  florist: "💐",
  gaming: "🎮",
  gamer: "🎮",
  esports: "🎮",
  console: "🎮",
  xbox: "🎮",
  playstation: "🎮",
  arcade: "🕹️",
  chili: "🦀",
  crab: "🦀",
  satay: "🍢",
  steamboat: "🍲",
  hotpot: "🍲",
  catering: "🍲",
  wedding: "💍",
  birthday: "🎂",
  graduation: "🎓",
  festival: "🎊",
  concert: "🎤",
  exhibition: "🎨",
  tournament: "🏆",
  cycling: "🚴",
  hiking: "🥾",
  tour: "🎫",
  workshop: "📅",
  dental: "🦷",
  clinic: "🩺",
  pharmacy: "💊",
  music: "🎵",
  dance: "💃",
  accounting: "📊",
  legal: "⚖️",
};

/* ============ 3. PAGE LOGO EMOJIS + KEYWORD FALLBACK ============ */
/* Whitelist of business logos accepted from the model. */
const PAGE_EMOJIS = [
  "🍪",
  "🥞",
  "🎂",
  "🧁",
  "🍩",
  "🍫",
  "🥐",
  "🍕",
  "🍔",
  "🍟",
  "🍣",
  "🍜",
  "🍚",
  "🥟",
  "🧋",
  "☕",
  "🍵",
  "🥤",
  "🍦",
  "🍎",
  "👗",
  "🧥",
  "👕",
  "👖",
  "👟",
  "👜",
  "💍",
  "💅",
  "💇",
  "💈",
  "💄",
  "🧖",
  "🧵",
  "🛍️",
  "📚",
  "📱",
  "💻",
  "🔧",
  "🛠️",
  "❄️",
  "🚚",
  "📷",
  "📸",
  "🐶",
  "🐾",
  "💐",
  "💪",
  "🧘",
  "🏊",
  "🧹",
  "🎉",
  "🎊",
  "🎁",
  "🎈",
  "🎓",
  "🧧",
  "🎪",
  "🎤",
  "🎫",
  "📅",
  "🎨",
  "🏆",
  "🚴",
  "🥾",
  "🍲",
  "🦀",
  "🍢",
  "🍮",
  "🫖",
  "🌙",
  "🪔",
  "🦷",
  "🩺",
  "💊",
  "🎵",
  "💃",
  "📊",
  "⚖️",
];
const PAGE_EMOJI_OK = PAGE_EMOJIS.map((e) => e.replace(/\uFE0F/g, ""));
/* ordered keyword → emoji rules, most specific first. This keeps the hero/item emoji
     correct even when the model returns no logo (or a wrong one): "cookies and bakery"
     → 🍪, "thrift jacket" → 🧥 — never the template's default bowl/gown again. */
const EMOJI_HINTS = [
  [/chili crab|crab/, "🦀"],
  [/satay|bbq|barbecue|\bgrill/, "🍢"],
  [/steamboat|hot ?pot|buffet|catering/, "🍲"],
  [/milo|chocolate drink/, "🍫"],
  [/teh tarik|\bmilk tea\b|boba|bubble tea/, "🧋"],
  [/wedding|kahwin|marriage/, "💍"],
  [/birthday|baby shower/, "🎂"],
  [/graduation|convocation/, "🎓"],
  [/national day|independence day|🇸🇬/, "🎉"],
  [/chinese new year|\bcny\b|lunar new year/, "🧧"],
  [/hari raya|eid|ramadan/, "🌙"],
  [/deepavali|diwali/, "🪔"],
  [/festival|fiesta|celebration|party|open house/, "🎊"],
  [/concert|live music|\bband\b|karaoke/, "🎤"],
  [/exhibition|art show|gallery|\bart\b/, "🎨"],
  [/tournament|competition|esports|\bsport\b/, "🏆"],
  [/cycling|bike|\bcycle\b/, "🚴"],
  [/hiking|trek|\bwalk\b|heritage/, "🥾"],
  [/ticket|admission|\btour\b/, "🎫"],
  [/workshop|\bclass\b|seminar|conference/, "📅"],
  [/cookie|brownie|choc ?chip/, "🍪"],
  [/pancake|prata|\broti\b|paratha|crepe/, "🥞"],
  [/bento|\bcakes?\b|\bcake\b/, "🎂"],
  [/cupcake|muffin|kueh|kuih/, "🧁"],
  [/donut|doughnut/, "🍩"],
  [/chocolate|cocoa/, "🍫"],
  [/\bbuns?\b|bread|pastry|croissant|puff|\bbakes?\b|bakery|toast|kaya/, "🥐"],
  [/pizza/, "🍕"],
  [/burger|patty/, "🍔"],
  [/fries/, "🍟"],
  [/sushi|sashimi|\bdon\b/, "🍣"],
  [/ramen|laksa|\bmee\b|noodle|pasta|spaghetti|maggi/, "🍜"],
  [/\brice\b|\bnasi\b|biryani|briyani/, "🍚"],
  [/dumpling|momo|\bbao\b/, "🥟"],
  [/boba|bubble tea|milk ?tea/, "🧋"],
  [/coffee|kopi|latte|espresso|\bcafe\b|caf\u00e9/, "☕"],
  [/\bteas?\b|teh|matcha|\bchai\b/, "🍵"],
  [/juice|smoothie|shake|soda|soft drink/, "🥤"],
  [/ice ?cream|gelato|sundae/, "🍦"],
  [/\bdress|\bgown|saree|kebaya/, "👗"],
  [/jacket|hoodie|coat|blazer|sweater|windbreaker/, "🧥"],
  [/\bshirts?\b|\btees?\b|t-?shirt|blouse/, "👕"],
  [/jeans|denim|trousers|\bpants\b|shorts|skirt/, "👖"],
  [/shoe|sneaker|boot|sandal|slipper|\bheels?\b|footwear/, "👟"],
  [/\bbags?\b|handbag|tote|purse|wallet|backpack|pouch/, "👜"],
  [/\bjewel|\brings?\b|earring|necklace|bracelet|pendant/, "💍"],
  [/\bnails?\b|manicure|pedicure|gelish/, "💅"],
  [/\bhair|haircut|hairdo|perm|rebond|\bsalon\b/, "💇"],
  [/barber|shave/, "💈"],
  [/makeup|cosmetic|lipstick|\blash|\bbrows?\b/, "💄"],
  [/\bspa\b|massage|facial|sauna|wellness/, "🧖"],
  [/\bsew|\btailor|stitch|\balter|\bmend/, "🧵"],
  [/thrift|vintage|pre-?loved|secondhand|resale/, "🛍️"],
  [/shop|store|boutique|retail/, "🛍️"],
  [/tuition|tutor|teach|lesson|\bclass\b|school|study|exam/, "📚"],
  [/phone|mobile/, "📱"],
  [/laptop|computer|software|tech/, "💻"],
  [/repair|fix|handyman|plumb|electric/, "🔧"],
  [/aircon|cooling|fridge|chiller/, "❄️"],
  [/movers?|moving|delivery|courier|parcel|freight|lorry|logistic/, "🚚"],
  [/camera|photo|portrait/, "📷"],
  [/\bpets?\b|groom|puppy|kitten|\bdog\b|\bcat\b|\bvet\b/, "🐶"],
  [/flower|florist|bouquet|plant|garden|nursery/, "💐"],
  [/gym|fitness|train|workout|crossfit/, "💪"],
  [/yoga|pilates|meditat/, "🧘"],
  [/swim|pool|aquatic/, "🏊"],
  [/clean|laundry|wash|maid/, "🧹"],
  [/dim sum|dumpling|momo/, "🥢"],
  [/noodle|pasta/, "🍝"],
  [/frozen yogurt|yogurt/, "🍦"],
  [/herbal tea|chrysanthemum/, "🫖"],
];
/* Deterministic logo lookup: first matching rule wins. Used when the model
   omits a logo or returns one that is not in the whitelist. */
function pickEmoji(hay) {
  const s = String(hay || "").toLowerCase();
  for (const h of EMOJI_HINTS) if (h[0].test(s)) return h[1];
  return "";
}

/* ============ 4. PAGE LOOK STYLES (fixed skins, AI picks only the word) ============ */
/* Six premium looks inspired by the reference decks the client shortlisted:
     plutonium — dark product/startup launch, neon cyan + violet glow
     venus     — editorial portfolio, cream paper + serif + gold rules
     bloom     — e-commerce storefront, blush + white product cards
     property  — real-estate trust, navy + brass + listing cards
     symposium — event/conference, burgundy + amber + ticket styling
     solid     — clean SaaS, royal blue + crisp white panels
   The AI may only return one of these words; unknown values fall back to the
   per-build hash in pageBits(), so a page never renders unstyled. Each skin
   deliberately covers every component the five business skins can touch, so a
   light look never inherits dark text from the fashion/gaming templates. */
const PAGE_STYLES = {
  plutonium: {
    bg: "#070b14",
    skin: `
      .pstyle-plutonium{--pagebg:#070b14;--dotc:rgba(120,200,255,.06);background:#070b14;color:#e6eeff;font-family:"Segoe UI",Calibri,Arial,sans-serif;}
      .pstyle-plutonium .section{border-bottom:1px solid #1b2740;}
      .pstyle-plutonium .hero{background:linear-gradient(125deg,#0c1730 0%,#122346 45%,#241a52 100%);color:#eaf4ff;}
      .pstyle-plutonium .hero h2{color:#f2f8ff;letter-spacing:-.4px;text-shadow:0 2px 18px rgba(0,212,255,.25);}
      .pstyle-plutonium .hero p{color:#a9c0e0;}
      .pstyle-plutonium .hero .dish{background:radial-gradient(circle at 38% 32%,#1b3a63 0%,#0b1730 70%);box-shadow:inset 0 0 0 3px rgba(127,233,255,.45),0 10px 26px rgba(0,180,255,.25);}
      .pstyle-plutonium .herobadge{background:rgba(0,212,255,.14);border-color:rgba(127,233,255,.55);color:#bff4ff;}
      .pstyle-plutonium .herobtn.primary{background:#7fe9ff;color:#04101f;}
      .pstyle-plutonium .herobtn.ghost{border-color:rgba(127,233,255,.6);color:#eaf4ff;background:rgba(127,233,255,.1);}
      .pstyle-plutonium .slabel{color:#7fe9ff;letter-spacing:3px;}
      .pstyle-plutonium .menurow{border-bottom:1px solid #1b2740;}
      .pstyle-plutonium .price{color:#7fe9ff;}
      .pstyle-plutonium .stars{color:#b49cff;}
      .pstyle-plutonium .reviewcard{background:rgba(255,255,255,.04);border-color:#1e2b44;box-shadow:none;}
      .pstyle-plutonium .review{color:#9fb4d4;}
      .pstyle-plutonium .promo{background:rgba(0,212,255,.07);border:1px dashed rgba(127,233,255,.5);color:#bff4ff;}
      .pstyle-plutonium .mcard{background:#0f1a2d;border-color:#23324e;color:#e6eeff;box-shadow:0 8px 22px rgba(0,0,0,.35);}
      .pstyle-plutonium .mcard b{color:#e6eeff;}
      .pstyle-plutonium .mcard small{color:#9fb4d4;}
      .pstyle-plutonium .mcEmoji{background:radial-gradient(circle at 35% 30%,rgba(127,233,255,.22),rgba(255,255,255,.04));box-shadow:inset 0 0 0 1px rgba(127,233,255,.22);}
      .pstyle-plutonium .mcard .price{background:rgba(127,233,255,.14);color:#bff4ff;}
      .pstyle-plutonium .mcask{background:rgba(255,255,255,.06);color:#9fb4d4;}
      .pstyle-plutonium .pchip{background:rgba(255,255,255,.06);color:#cfe0f2;border-color:#24344f;box-shadow:none;}
      .pstyle-plutonium .ticker{background:#07101f;color:#7fe9ff;border-bottom:1px solid #1b2740;}
      .pstyle-plutonium .stats{background:linear-gradient(135deg,#0a1424,#101f3a);box-shadow:inset 0 0 0 1px #1e2b44,0 14px 30px rgba(0,0,0,.35);}
      .pstyle-plutonium .stat b{color:#7fe9ff;}
      .pstyle-plutonium .stat span{color:#8fa8c8;}
      .pstyle-plutonium .stat i:after{background:linear-gradient(90deg,#7fe9ff,#b49cff);}
      .pstyle-plutonium .bannerrows .brow{background:#0f1a2d;border-color:#23324e;box-shadow:none;}
      .pstyle-plutonium .brow b{color:#e6eeff;}
      .pstyle-plutonium .cta{background:linear-gradient(135deg,#00d4ff,#8b5cf6);color:#04101f;box-shadow:0 12px 28px rgba(0,180,255,.28),inset 0 1px 0 rgba(255,255,255,.35);}
      .pstyle-plutonium .cta2{border-color:#7fe9ff;color:#7fe9ff;background:rgba(127,233,255,.06);}
      .pstyle-plutonium .qrrow{background:rgba(255,255,255,.04);border-color:#23324e;}
      .pstyle-plutonium .qrrow p{color:#9fb4d4;}
      .pstyle-plutonium .qrcube{box-shadow:0 0 0 2px #7fe9ff;}
      .pstyle-plutonium .faqsec details{background:rgba(255,255,255,.04);border-color:#23324e;}
      .pstyle-plutonium .faqsec summary:after{color:#7fe9ff;}
      .pstyle-plutonium .ailabel{color:#8fa8c8;}
      .pstyle-plutonium .pagenav{background:#060c17;}`,
  },
  venus: {
    bg: "#faf6ee",
    skin: `
      .pstyle-venus{--pagebg:#faf6ee;--dotc:rgba(90,70,40,.05);background:#faf6ee;color:#2b2621;font-family:Georgia,"Times New Roman",serif;}
      .pstyle-venus .section{border-bottom:1px solid #e6dac4;}
      .pstyle-venus .hero{background:linear-gradient(125deg,#efe3cf 0%,#e3d2b4 60%,#d8c3a0 100%);color:#2b2621;}
      .pstyle-venus .hero h2{color:#241f1a;font-weight:600;letter-spacing:1px;text-shadow:none;}
      .pstyle-venus .hero p{color:#5c4f40;}
      .pstyle-venus .hero .dish{background:radial-gradient(circle at 40% 35%,#fffaf1 0%,#e8d7bb 70%);box-shadow:inset 0 0 0 2px #b99a6b,0 10px 22px rgba(90,70,40,.14);}
      .pstyle-venus .herobadge{background:rgba(43,38,33,.07);border-color:rgba(43,38,33,.22);color:#4a3f33;}
      .pstyle-venus .herobtn.primary{background:#2b2621;color:#f8f2e7;}
      .pstyle-venus .herobtn.ghost{border-color:#2b2621;color:#2b2621;background:transparent;}
      .pstyle-venus .slabel{color:#9a7644;letter-spacing:3px;}
      .pstyle-venus .menurow{border-bottom:1px solid #e6dac4;}
      .pstyle-venus .price{color:#8a5a2b;}
      .pstyle-venus .stars{color:#b08d57;}
      .pstyle-venus .reviewcard{background:#fffdf8;border-color:#e6dac4;border-radius:4px;box-shadow:0 4px 14px rgba(90,70,40,.06);}
      .pstyle-venus .review{color:#6f6455;}
      .pstyle-venus .promo{background:#f7efe0;border:1px solid #d9c3a0;color:#6d4f2a;}
      .pstyle-venus .mcard{background:#fffdf8;border-color:#e6dac4;border-radius:4px;box-shadow:0 4px 14px rgba(90,70,40,.06);}
      .pstyle-venus .mcard b{color:#241f1a;}
      .pstyle-venus .mcard small{color:#7b6c58;}
      .pstyle-venus .mcEmoji{background:transparent;box-shadow:inset 0 0 0 1px #d9c3a0;}
      .pstyle-venus .mcard .price{background:#f1e7d4;color:#7a5a30;}
      .pstyle-venus .mcask{background:#f5eee1;color:#8a7a63;}
      .pstyle-venus .pchip{background:#fffdf8;color:#5c4f40;border-color:#e6dac4;box-shadow:none;}
      .pstyle-venus .ticker{background:#2b2621;color:#e9dcc4;letter-spacing:5px;}
      .pstyle-venus .stats{background:#2b2621;box-shadow:0 14px 30px rgba(43,38,33,.2);}
      .pstyle-venus .stat b{color:#d9b877;}
      .pstyle-venus .stat span{color:#bfae94;}
      .pstyle-venus .stat i:after{background:linear-gradient(90deg,#d9b877,#f0d9a6);}
      .pstyle-venus .bannerrows .brow{background:#fffdf8;border-color:#e6dac4;box-shadow:none;}
      .pstyle-venus .brow b{color:#241f1a;}
      .pstyle-venus .cta{background:#2b2621;color:#f8f2e7;letter-spacing:2px;box-shadow:0 12px 28px rgba(43,38,33,.22);}
      .pstyle-venus .cta2{border-color:#9a7644;color:#7a5a30;background:transparent;}
      .pstyle-venus .qrrow{background:#fffdf8;border-color:#e6dac4;}
      .pstyle-venus .qrrow p{color:#6f6455;}
      .pstyle-venus .qrcube{box-shadow:0 0 0 2px #9a7644;}
      .pstyle-venus .faqsec details{background:transparent;border-color:#e6dac4;}
      .pstyle-venus .faqsec summary:after{color:#9a7644;}
      .pstyle-venus .pagenav{background:#241f1a;}`,
  },
  bloom: {
    bg: "#fff9fa",
    skin: `
      .pstyle-bloom{--pagebg:#fff9fa;--dotc:rgba(214,69,122,.05);background:#fff9fa;color:#33262c;font-family:"Trebuchet MS","Segoe UI",sans-serif;}
      .pstyle-bloom .section{border-bottom:1px solid #f7dbe4;}
      .pstyle-bloom .hero{background:linear-gradient(125deg,#ffd7e2 0%,#ffb3c9 55%,#f78fb3 100%);color:#4a2033;}
      .pstyle-bloom .hero h2{color:#4a2033;text-shadow:0 1px 0 rgba(255,255,255,.45);letter-spacing:-.3px;}
      .pstyle-bloom .hero p{color:#7a3d56;}
      .pstyle-bloom .hero .dish{background:radial-gradient(circle at 38% 32%,#ffffff 0%,#ffe3ec 60%,#ffc3d6 100%);box-shadow:inset 0 0 0 3px rgba(255,255,255,.7),0 10px 22px rgba(214,69,122,.2);}
      .pstyle-bloom .herobadge{background:rgba(255,255,255,.55);border-color:rgba(255,255,255,.9);color:#7a2c48;}
      .pstyle-bloom .herobtn.primary{background:#4a2033;color:#fff0f5;}
      .pstyle-bloom .herobtn.ghost{border-color:#4a2033;color:#4a2033;background:rgba(255,255,255,.35);}
      .pstyle-bloom .slabel{color:#c2567f;letter-spacing:2.5px;}
      .pstyle-bloom .menurow{border-bottom:1px dashed #f7dbe4;}
      .pstyle-bloom .price{color:#d6457a;}
      .pstyle-bloom .stars{color:#f2a541;}
      .pstyle-bloom .reviewcard{background:#ffffff;border-color:#f7dbe4;border-radius:18px;box-shadow:0 8px 20px rgba(214,69,122,.08);}
      .pstyle-bloom .review{color:#7c6a72;}
      .pstyle-bloom .promo{background:#fff1f6;border:1.5px dashed #f0a3bd;color:#9c3a5e;}
      .pstyle-bloom .mcard{background:#ffffff;border-color:#f7dbe4;border-radius:18px;box-shadow:0 10px 24px rgba(214,69,122,.1);}
      .pstyle-bloom .mcard b{color:#33262c;}
      .pstyle-bloom .mcard small{color:#8a6f7a;}
      .pstyle-bloom .mcEmoji{background:radial-gradient(circle at 35% 30%,#fff,#ffe3ec 70%);box-shadow:inset 0 0 0 1px #fbd3e0;}
      .pstyle-bloom .mcard .price{background:#ffe3ec;color:#c23a6b;}
      .pstyle-bloom .mcask{background:#fdeef3;color:#a0788a;}
      .pstyle-bloom .pchip{background:#ffffff;color:#7a4a5e;border-color:#f7dbe4;box-shadow:none;}
      .pstyle-bloom .ticker{background:#4a2033;color:#ffd7e2;}
      .pstyle-bloom .stats{background:#4a2033;box-shadow:0 14px 30px rgba(74,32,51,.22);}
      .pstyle-bloom .stat b{color:#ffd3e0;}
      .pstyle-bloom .stat span{color:#d9a5b8;}
      .pstyle-bloom .stat i:after{background:linear-gradient(90deg,#ffd3e0,#ff8fb1);}
      .pstyle-bloom .bannerrows .brow{background:#ffffff;border-color:#f7dbe4;box-shadow:none;}
      .pstyle-bloom .brow b{color:#33262c;}
      .pstyle-bloom .cta{background:linear-gradient(135deg,#e35d8f,#ff8fb1);color:#ffffff;box-shadow:0 12px 28px rgba(227,93,143,.3);}
      .pstyle-bloom .cta2{border-color:#d6457a;color:#c23a6b;background:#ffffff;}
      .pstyle-bloom .qrrow{background:#ffffff;border-color:#f7dbe4;}
      .pstyle-bloom .qrrow p{color:#7c6a72;}
      .pstyle-bloom .qrcube{box-shadow:0 0 0 2px #d6457a;}
      .pstyle-bloom .faqsec details{background:#fff5f8;border-color:#f7dbe4;}
      .pstyle-bloom .faqsec summary:after{color:#d6457a;}
      .pstyle-bloom .pagenav{background:#3d2130;}`,
  },
  property: {
    bg: "#f6f7f9",
    skin: `
      .pstyle-property{--pagebg:#f6f7f9;--dotc:rgba(15,47,79,.05);background:#f6f7f9;color:#1e2937;font-family:"Segoe UI",Calibri,Arial,sans-serif;}
      .pstyle-property .section{border-bottom:1px solid #dde4ec;}
      .pstyle-property .hero{background:linear-gradient(125deg,#0e2b47 0%,#15466f 55%,#0a1f34 100%);color:#f4f8fc;}
      .pstyle-property .hero h2{font-family:Georgia,"Times New Roman",serif;color:#ffffff;letter-spacing:.3px;text-shadow:0 2px 12px rgba(0,0,0,.28);}
      .pstyle-property .hero p{color:#cadcec;}
      .pstyle-property .hero .dish{background:radial-gradient(circle at 38% 32%,#1d5a8c,#0e2f4d 72%);border-radius:10px;box-shadow:inset 0 0 0 2px #c9a227,0 10px 22px rgba(0,0,0,.3);}
      .pstyle-property .herobadge{background:rgba(201,162,39,.16);border-color:rgba(226,184,102,.65);color:#f0d9a0;}
      .pstyle-property .herobtn.primary{background:#ffffff;color:#0f2f4f;}
      .pstyle-property .herobtn.ghost{border-color:#e2b866;color:#f4e3bb;background:rgba(255,255,255,.06);}
      .pstyle-property .slabel{color:#b0873f;letter-spacing:3px;}
      .pstyle-property .menurow{border-bottom:1px solid #dde4ec;}
      .pstyle-property .price{color:#0f4c81;}
      .pstyle-property .stars{color:#c9a227;}
      .pstyle-property .reviewcard{background:#ffffff;border-color:#dde4ec;border-radius:8px;box-shadow:inset 3px 0 0 #c9a227,0 6px 18px rgba(15,47,79,.06);}
      .pstyle-property .review{color:#5b6b7c;}
      .pstyle-property .promo{background:#fdf6e6;border:1.5px dashed #d9b45e;color:#7a5c18;}
      .pstyle-property .mcard{background:#ffffff;border-color:#dde4ec;border-radius:8px;box-shadow:0 6px 18px rgba(15,47,79,.07);}
      .pstyle-property .mcard b{color:#14263a;}
      .pstyle-property .mcard small{color:#5f7285;}
      .pstyle-property .mcEmoji{background:#eef3f8;box-shadow:inset 0 0 0 1px #cfdce8;}
      .pstyle-property .mcard .price{background:#e8f0f8;color:#0f4c81;}
      .pstyle-property .mcask{background:#eef2f6;color:#6b7f93;}
      .pstyle-property .pchip{background:#ffffff;color:#33465c;border-color:#dde4ec;box-shadow:none;}
      .pstyle-property .ticker{background:#0b2239;color:#d8e6f5;}
      .pstyle-property .stats{background:#0f2f4f;box-shadow:0 14px 30px rgba(15,47,79,.24);}
      .pstyle-property .stat b{color:#e2b866;}
      .pstyle-property .stat span{color:#a9c2d8;}
      .pstyle-property .stat i:after{background:linear-gradient(90deg,#e2b866,#f4d79a);}
      .pstyle-property .bannerrows .brow{background:#ffffff;border-color:#dde4ec;box-shadow:none;}
      .pstyle-property .brow b{color:#14263a;}
      .pstyle-property .cta{background:#c9a227;color:#1e2937;box-shadow:0 12px 28px rgba(201,162,39,.3);}
      .pstyle-property .cta2{border-color:#0f4c81;color:#0f4c81;background:#ffffff;}
      .pstyle-property .qrrow{background:#ffffff;border-color:#dde4ec;}
      .pstyle-property .qrrow p{color:#5b6b7c;}
      .pstyle-property .qrcube{box-shadow:0 0 0 2px #0f4c81;}
      .pstyle-property .faqsec details{background:#ffffff;border-color:#dde4ec;}
      .pstyle-property .faqsec summary:after{color:#b0873f;}
      .pstyle-property .pagenav{background:#0b2239;}`,
  },
  symposium: {
    bg: "#fff8f2",
    skin: `
      .pstyle-symposium{--pagebg:#fff8f2;--dotc:rgba(142,42,54,.05);background:#fff8f2;color:#2a2320;font-family:"Segoe UI",Calibri,Arial,sans-serif;}
      .pstyle-symposium .section{border-bottom:1px solid #ecd9c9;}
      .pstyle-symposium .hero{background:linear-gradient(125deg,#5e1620 0%,#8e2a36 55%,#c25b4a 100%);color:#fff3ea;}
      .pstyle-symposium .hero h2{font-family:Georgia,"Times New Roman",serif;color:#fff6ee;letter-spacing:.5px;text-shadow:0 2px 12px rgba(0,0,0,.28);}
      .pstyle-symposium .hero p{color:#f3cbbc;}
      .pstyle-symposium .hero .dish{background:radial-gradient(circle at 38% 32%,#fff6ea,#f0d3b2 75%);border-radius:10px;box-shadow:inset 0 0 0 2px #d99a3d,0 10px 22px rgba(0,0,0,.28);}
      .pstyle-symposium .herobadge{background:rgba(255,214,160,.16);border-color:rgba(244,201,138,.6);color:#ffdfb0;}
      .pstyle-symposium .herobtn.primary{background:#fff6ee;color:#5e1620;}
      .pstyle-symposium .herobtn.ghost{border-color:#f4c98a;color:#ffe7cf;background:rgba(255,255,255,.06);}
      .pstyle-symposium .slabel{color:#a3482f;letter-spacing:3px;}
      .pstyle-symposium .menurow{border-bottom:1px solid #ecd9c9;}
      .pstyle-symposium .price{color:#b34a2f;}
      .pstyle-symposium .stars{color:#d99a3d;}
      .pstyle-symposium .reviewcard{background:#fffdf9;border-color:#ecd9c9;border-radius:8px;box-shadow:0 6px 18px rgba(142,42,54,.07);}
      .pstyle-symposium .review{color:#7a5f52;}
      .pstyle-symposium .promo{background:#fff1df;border:1.5px dashed #d99a3d;color:#7a4a18;}
      .pstyle-symposium .mcard{background:#fffdf9;border-color:#ecd9c9;border-radius:10px;box-shadow:0 6px 18px rgba(142,42,54,.07);}
      .pstyle-symposium .mcard b{color:#4a1a22;}
      .pstyle-symposium .mcard small{color:#7f6658;}
      .pstyle-symposium .mcEmoji{background:#fbeee3;box-shadow:inset 0 0 0 1px #e8cdb8;}
      .pstyle-symposium .mcard .price{background:#f7e6d6;color:#9c3d26;}
      .pstyle-symposium .mcask{background:#f5ece3;color:#8a7466;}
      .pstyle-symposium .pchip{background:#fffdf9;color:#5e4a3e;border-color:#ecd9c9;box-shadow:none;}
      .pstyle-symposium .ticker{background:#8e2a36;color:#ffe7d6;}
      .pstyle-symposium .stats{background:#4a1a22;box-shadow:0 14px 30px rgba(74,26,34,.26);}
      .pstyle-symposium .stat b{color:#f4c98a;}
      .pstyle-symposium .stat span{color:#d3a9a0;}
      .pstyle-symposium .stat i:after{background:linear-gradient(90deg,#f4c98a,#ffdfb0);}
      .pstyle-symposium .bannerrows .brow{background:#fffdf9;border-color:#ecd9c9;box-shadow:none;}
      .pstyle-symposium .brow b{color:#4a1a22;}
      .pstyle-symposium .cta{background:#b34a2f;color:#fff6ee;letter-spacing:1px;box-shadow:0 12px 28px rgba(179,74,47,.3);}
      .pstyle-symposium .cta2{border-color:#b34a2f;color:#a3482f;background:#fffdf9;}
      .pstyle-symposium .qrrow{background:#fffdf9;border-color:#ecd9c9;}
      .pstyle-symposium .qrrow p{color:#7a5f52;}
      .pstyle-symposium .qrcube{box-shadow:0 0 0 2px #b34a2f;}
      .pstyle-symposium .faqsec details{background:#fffaf4;border-color:#ecd9c9;}
      .pstyle-symposium .faqsec summary:after{color:#b34a2f;}
      .pstyle-symposium .pagenav{background:#3a1319;}`,
  },
  solid: {
    bg: "#f4f7ff",
    skin: `
      .pstyle-solid{--pagebg:#f4f7ff;--dotc:rgba(47,111,237,.05);background:#f4f7ff;color:#16233a;font-family:"Segoe UI",Calibri,Arial,sans-serif;}
      .pstyle-solid .section{border-bottom:1px solid #dbe5f7;}
      .pstyle-solid .hero{background:linear-gradient(125deg,#2f6fed 0%,#1c4fd0 55%,#123a9e 100%);color:#f2f7ff;}
      .pstyle-solid .hero h2{color:#ffffff;letter-spacing:-.4px;text-shadow:0 2px 14px rgba(6,24,70,.3);}
      .pstyle-solid .hero p{color:#d3e2ff;}
      .pstyle-solid .hero .dish{background:radial-gradient(circle at 38% 32%,#ffffff,#dbe8ff 78%);box-shadow:inset 0 0 0 3px rgba(255,255,255,.6),0 10px 22px rgba(18,58,158,.3);}
      .pstyle-solid .herobadge{background:rgba(255,255,255,.22);border-color:rgba(255,255,255,.7);color:#ffffff;}
      .pstyle-solid .herobtn.primary{background:#ffffff;color:#123a9e;}
      .pstyle-solid .herobtn.ghost{border-color:rgba(255,255,255,.75);color:#ffffff;background:rgba(255,255,255,.12);}
      .pstyle-solid .slabel{color:#2f6fed;letter-spacing:2.5px;}
      .pstyle-solid .menurow{border-bottom:1px solid #dbe5f7;}
      .pstyle-solid .price{color:#2f6fed;}
      .pstyle-solid .stars{color:#f2b53d;}
      .pstyle-solid .reviewcard{background:#ffffff;border-color:#dbe5f7;border-radius:14px;box-shadow:0 8px 20px rgba(47,111,237,.07);}
      .pstyle-solid .review{color:#5a6b85;}
      .pstyle-solid .promo{background:#eef4ff;border:1.5px dashed #a9c4f5;color:#1c4fd0;}
      .pstyle-solid .mcard{background:#ffffff;border-color:#e0e9f9;border-radius:14px;box-shadow:0 8px 20px rgba(47,111,237,.08);}
      .pstyle-solid .mcard b{color:#16233a;}
      .pstyle-solid .mcard small{color:#63748f;}
      .pstyle-solid .mcEmoji{background:#eef4ff;box-shadow:inset 0 0 0 1px #d3e2ff;}
      .pstyle-solid .mcard .price{background:#e8f0ff;color:#1c4fd0;}
      .pstyle-solid .mcask{background:#eef2fa;color:#6b7c95;}
      .pstyle-solid .pchip{background:#ffffff;color:#33465c;border-color:#dbe5f7;box-shadow:none;}
      .pstyle-solid .ticker{background:#0e1f3d;color:#cfe0ff;}
      .pstyle-solid .stats{background:#102a5e;box-shadow:0 14px 30px rgba(16,42,94,.26);}
      .pstyle-solid .stat b{color:#8fc0ff;}
      .pstyle-solid .stat span{color:#a9bede;}
      .pstyle-solid .stat i:after{background:linear-gradient(90deg,#8fc0ff,#cfe0ff);}
      .pstyle-solid .bannerrows .brow{background:#ffffff;border-color:#e0e9f9;box-shadow:none;}
      .pstyle-solid .brow b{color:#16233a;}
      .pstyle-solid .cta{background:#2f6fed;color:#ffffff;box-shadow:0 12px 28px rgba(47,111,237,.3);}
      .pstyle-solid .cta2{border-color:#2f6fed;color:#2f6fed;background:#ffffff;}
      .pstyle-solid .qrrow{background:#ffffff;border-color:#dbe5f7;}
      .pstyle-solid .qrrow p{color:#5a6b85;}
      .pstyle-solid .qrcube{box-shadow:0 0 0 2px #2f6fed;}
      .pstyle-solid .faqsec details{background:#ffffff;border-color:#dbe5f7;}
      .pstyle-solid .faqsec summary:after{color:#2f6fed;}
      .pstyle-solid .pagenav{background:#0e1f3d;}`,
  },
};

const STYLE_WORDS = Object.keys(PAGE_STYLES);
const LAYOUT_WORDS = ["classic", "cards", "banner"];

/* ============ 4b. THEME MOTIFS (any visitor theme -> safe offline art) ============
   A visitor can ask for any world ("Dragon Ball", "underwater cafe", "space
   academy"). The model may only name one of these motifs; our code draws the
   art. No image downloads, no copied characters, no model-written markup.
   "none" is the honest default when a theme has no visual match. */
const MOTIF_WORDS = [
  "none",
  "custom",
  "anime",
  "ninja",
  "dragon",
  "alien",
  "cosmos",
  "ocean",
  "forest",
  "arcade",
  "cyber",
  "sakura",
  "sports",
  "heartland",
  "festive",
  "heritage",
];
const MOTIF_HINTS = [
  [/(heartland|kopitiam|kopi tiam|hawker|hdb|neighbourhood|neighborhood|shophouse|void deck)/i, "heartland"],
  [/(festive|lunar new year|\bcny\b|chinese new year|hari raya|deepavali|diwali|christmas|festival|celebration)/i, "festive"],
  [/(heritage|peranakan|kampong|traditional|baba nyonya|nyonya|batik)/i, "heritage"],
  [/(dragon.?ball|dbz|saiyan|goku|vegeta|ben.?10|ben ten|omniverse|alien.?force|anime.?battle|power.?level|kamehameha|fighting.?tournament)/i, "anime"],
  [/(naruto|ninja|shinobi|chakra|kunai|shuriken|rasengan)/i, "ninja"],
  [/(dragon|wyrm|fire.?ball|saiyan|kame)/i, "dragon"],
  [/(space|star|galaxy|cosmic|planet|rocket|astro|moon)/i, "cosmos"],
  [/(ocean|sea|beach|surf|wave|fish|underwater|marine)/i, "ocean"],
  [/(forest|jungle|tree|leaf|nature|garden|plant)/i, "forest"],
  [/(arcade|retro|pixel|game|console|8.?bit)/i, "arcade"],
  [/(cyber|robot|tech|ai|machine|neon|hacker)/i, "cyber"],
  [/(sakura|flower|blossom|cherry|petal|cute)/i, "sakura"],
  [/(sport|football|basket|racing|cricket|tennis|goal)/i, "sports"],
];
/* Pick a motif from the model's word first, then from the visitor's own text. */
function pickMotif(word, text) {
  const w = String(word || "").toLowerCase();
  if (MOTIF_WORDS.indexOf(w) > -1) return w;
  const hay = String(text || "");
  for (let i = 0; i < MOTIF_HINTS.length; i++)
    if (MOTIF_HINTS[i][0].test(hay)) return MOTIF_HINTS[i][1];
  /* Unknown-but-clearly-themed requests still deserve a designed page. Instead
     of adding a new motif for every fandom, they share a generic custom skin
     whose colours are derived from the request text (see customThemeCSS). */
  if (/(theme|themed|inspired|style of|based on|vibe|fandom|anime|cartoon|movie|series|world of)/i.test(hay))
    return "custom";
  return "none";
}
/* Hand-drawn SVG motifs — viewBox 0 0 200 200, currentColor set by MOTIF_CSS.
   Each one is a few paths/shapes so it stays readable in the source and cheap
   in the generated page. */
const MOTIF_ART = {
  none: "",
  /* generic themed art: a starburst that can stand in for any unlisted world */
  custom:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="64" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M100 16 L112 74 L170 58 L128 100 L170 142 L112 126 L100 184 L88 126 L30 142 L72 100 L30 58 L88 74 Z" fill="currentColor" opacity=".55"/><circle cx="100" cy="100" r="18" fill="#0b1526"/></svg>',
  /* anime battle: spiky energy aura + speed lines — no character copied */
  anime:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M20 74 H150 M10 102 H170 M34 130 H184" stroke="currentColor" stroke-width="7" stroke-linecap="round" opacity=".6"/>' +
      '<path d="M122 28 L134 64 L166 42 L150 78 L188 86 L150 104 L174 136 L136 118 L132 162 L112 124 L86 156 L92 116 L52 134 L78 100 L40 84 L82 76 L66 40 L102 62 Z" fill="currentColor" opacity=".5"/>' +
        '<circle cx="118" cy="100" r="20" fill="none" stroke="currentColor" stroke-width="7"/></svg>',
  /* ninja / anime-action: spiral, speed lines, shuriken — no character copied */
  ninja:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M18 50 H166 M8 72 H150 M26 148 H178 M44 170 H188" stroke="currentColor" stroke-width="7" stroke-linecap="round" opacity=".55"/>' +
      '<path d="M124 62 A46 46 0 1 0 150 132 A30 30 0 1 0 132 92" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M60 126 L86 100 L112 126 L86 152 Z" fill="currentColor" opacity=".65"/><circle cx="86" cy="126" r="7" fill="#0b1526"/></svg>',
  dragon:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M18 158 Q48 58 96 118 T182 44" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M92 106 L54 44 L112 78 Z" fill="currentColor" opacity=".6"/><path d="M128 88 L166 32 L162 100 Z" fill="currentColor" opacity=".45"/><circle cx="176" cy="48" r="6" fill="currentColor"/></svg>',
  alien:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="100" cy="72" rx="52" ry="34" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<ellipse cx="80" cy="70" rx="9" ry="14" fill="currentColor"/><ellipse cx="120" cy="70" rx="9" ry="14" fill="currentColor"/>' +
      '<path d="M84 96 Q100 110 116 96" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>' +
        '<ellipse cx="100" cy="146" rx="74" ry="20" fill="none" stroke="currentColor" stroke-width="6"/>' +
        '<path d="M26 146 Q100 184 174 146" fill="currentColor" opacity=".35"/></svg>',
  cosmos:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="112" cy="88" r="48" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<ellipse cx="112" cy="88" rx="82" ry="26" fill="none" stroke="currentColor" stroke-width="5" transform="rotate(-24 112 88)"/>' +
        '<circle cx="56" cy="146" r="5" fill="currentColor"/><circle cx="170" cy="140" r="3" fill="currentColor"/></svg>',
  ocean:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M8 92 Q38 62 68 92 T128 92 T188 92" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M8 128 Q38 98 68 128 T128 128 T188 128" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>' +
        '<circle cx="138" cy="52" r="9" fill="none" stroke="currentColor" stroke-width="5"/></svg>',
  forest:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M44 166 L82 72 L120 166 Z" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M112 166 L150 84 L188 166 Z" fill="currentColor" opacity=".45"/><path d="M82 166 L82 190" stroke="currentColor" stroke-width="7"/></svg>',
  arcade:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><rect x="36" y="46" width="56" height="56" rx="6" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<rect x="108" y="46" width="56" height="56" rx="6" fill="currentColor" opacity=".45"/>' +
        '<path d="M64 134 L64 176 M42 176 H86" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="142" cy="140" r="20" fill="none" stroke="currentColor" stroke-width="7"/></svg>',
  cyber:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M100 22 L168 64 V136 L100 178 L32 136 V64 Z" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M100 56 L136 78 V122 L100 144 L64 122 V78 Z" fill="currentColor" opacity=".4"/><path d="M8 100 H32 M168 100 H192" stroke="currentColor" stroke-width="6"/></svg>',
  sakura:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><g fill="currentColor" opacity=".65"><ellipse cx="100" cy="58" rx="20" ry="36"/>' +
      '<ellipse cx="100" cy="58" rx="20" ry="36" transform="rotate(72 100 100)"/><ellipse cx="100" cy="58" rx="20" ry="36" transform="rotate(144 100 100)"/>' +
      '<ellipse cx="100" cy="58" rx="20" ry="36" transform="rotate(216 100 100)"/>' +
        '<ellipse cx="100" cy="58" rx="20" ry="36" transform="rotate(288 100 100)"/></g><circle cx="100" cy="100" r="14" fill="currentColor"/></svg>',
  sports:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="72" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<circle cx="100" cy="100" r="40" fill="none" stroke="currentColor" stroke-width="7"/>' +
        '<path d="M100 28 V172 M28 100 H172" stroke="currentColor" stroke-width="5" opacity=".6"/><circle cx="100" cy="100" r="10" fill="currentColor"/></svg>',
  /* cultural motifs for the quiz vibes — original art, no brand references */
  heartland:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><rect x="30" y="78" width="140" height="102" rx="4" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M16 84 L100 30 L184 84" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/>' +
        '<path d="M48 78 V66 M72 78 V66 M96 78 V66 M120 78 V66 M144 78 V66" stroke="currentColor" stroke-width="5"/>' +
      '<rect x="52" y="112" width="34" height="34" fill="currentColor" opacity=".45"/>' +
        '<rect x="114" y="112" width="34" height="34" fill="none" stroke="currentColor" stroke-width="5"/>' +
        '<path d="M100 180 V132" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>',
  festive:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="M100 12 V30" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M72 30 H128" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M82 38 Q60 90 82 142 H118 Q140 90 118 38 Z" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M76 64 H124 M72 90 H128 M76 116 H124" fill="none" stroke="currentColor" stroke-width="5" opacity=".7"/><path d="M80 142 H120" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M100 142 V156" stroke="currentColor" stroke-width="6"/><path d="M86 160 Q100 170 114 160 M90 166 L86 184 M100 168 V190 M110 166 L114 184" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>',
  heritage:
    '<svg viewBox="0 0 200 200" aria-hidden="true"><rect x="26" y="26" width="148" height="148" rx="10" fill="none" stroke="currentColor" stroke-width="7"/>' +
      '<path d="M100 44 C132 68 132 104 100 128 C68 104 68 68 100 44 Z" fill="currentColor" opacity=".35"/>' +
        '<path d="M100 44 C132 68 132 104 100 128 C68 104 68 68 100 44 Z" fill="none" stroke="currentColor" stroke-width="5"/>' +
      '<circle cx="100" cy="86" r="11" fill="currentColor"/><path d="M46 154 Q72 132 100 154 T154 154" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".7"/></svg>',
};
const MOTIF_LABELS = {
  none: "",
  custom: "CUSTOM-INSPIRED",
  anime: "BATTLE-INSPIRED",
  ninja: "NINJA-INSPIRED",
  dragon: "DRAGON-INSPIRED",
  alien: "ALIEN-INSPIRED",
  cosmos: "COSMIC-INSPIRED",
  ocean: "OCEAN-INSPIRED",
  forest: "NATURE-INSPIRED",
  arcade: "ARCADE-INSPIRED",
  cyber: "CYBER-INSPIRED",
  sakura: "BLOSSOM-INSPIRED",
  sports: "SPORTS-INSPIRED",
  heartland: "HEARTLAND CLASSIC",
  festive: "FESTIVE SPIRIT",
  heritage: "HERITAGE COLOURS",
};
/* Shared by the kiosk preview and the standalone page / game page. Motif art
   sits above the engine background but below text, and never eats taps. */
const MOTIF_CSS = `
  .motif{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none;}
  .motif svg{position:absolute;right:-3%;top:-8%;width:44%;height:116%;opacity:.3;}
  .art-custom{color:#b49cff;} .art-anime{color:#ff8a1f;} .art-ninja{color:#ff9a2e;} .art-dragon{color:#b49cff;} .art-cosmos{color:#8fc0ff;} .art-ocean{color:#5fd8d3;}
  .art-forest{color:#9be8a5;} .art-arcade{color:#ffd25e;} .art-cyber{color:#7fe9ff;}
  .art-sakura{color:#ffb3c9;} .art-sports{color:#8fc0ff;}
  .art-heartland{color:#d9694f;} .art-festive{color:#ffcf5e;} .art-heritage{color:#5fd8d3;}
  .themetag{position:absolute;left:14px;top:9px;z-index:2;font-size:8.5px;font-weight:900;
    letter-spacing:1.4px;padding:3px 9px;border-radius:999px;background:rgba(6,19,31,.55);
    color:#eafcff;border:1px solid rgba(127,233,255,.5);}
  .gmotif{position:absolute;inset:0;z-index:2;pointer-events:none;opacity:.2;
    display:flex;align-items:center;justify-content:center;}
  .gmotif svg{width:100%;height:100%;}
`;
/* ============ 4c. THEME SKINS (the motif colours the WHOLE page) ============
   A theme is not a sticker: it drives the page background, hero, buttons,
   cards, ticker, stats, CTA, badges and the game frame. The five template
   skins and six named looks still provide layout and typography; this layer
   sits on top so "Naruto / ninja" actually looks orange-and-navy anime, not a
   generic page with a small picture in the corner. All colours are constants. */
const MOTIF_THEMES = {
  /* Fallback for worlds we have no named motif for. Its accent hue is replaced
     per request by customThemeCSS(), so every unknown theme still looks unique. */
  custom: {
    bg: "#f7f5ff", ink: "#231a3c", dot: "rgba(124,92,214,.1)",
    hero: "linear-gradient(120deg,#3a2a72 0%,#6b4fd0 55%,#b49cff 100%)",
    heroInk: "#ffffff", heroSub: "#e6dcff",
    a: "#7c5cd6", b: "#8fc0ff", c: "#171031", soft: "#eae3ff",
    edge: "rgba(124,92,214,.4)", btn: "#7c5cd6", btnInk: "#ffffff",
    artW: "56%", artO: ".38",
  },
  anime: {
    bg: "#fff3e4", ink: "#2b1a0b", dot: "rgba(232,83,26,.13)",
    hero: "linear-gradient(120deg,#d94715 0%,#ff8a1f 55%,#f7c948 100%)",
    heroInk: "#ffffff", heroSub: "#ffe8c9",
    a: "#e8531a", b: "#7fe9ff", c: "#11213a", soft: "#ffe3c2",
    edge: "rgba(232,83,26,.5)", btn: "#e8531a", btnInk: "#ffffff",
    artW: "68%", artO: ".42",
  },
  ninja: {
    bg: "#fff5e8", ink: "#3a1e0a", dot: "rgba(255,122,24,.13)",
    hero: "linear-gradient(120deg,#e85d12 0%,#ff8a1f 55%,#ffc247 100%)",
    heroInk: "#fff8ec", heroSub: "#ffe9c9",
    a: "#ff7a18", b: "#ffd25e", c: "#15243a", soft: "#ffe7cb",
    edge: "rgba(255,122,24,.5)", btn: "#ff8a1f", btnInk: "#2a1200",
    artW: "64%", artO: ".42",
  },
  dragon: {
    bg: "#0e0a18", ink: "#f3ecff", dot: "rgba(180,156,255,.1)",
    hero: "linear-gradient(120deg,#241046 0%,#4c2a86 55%,#1b1340 100%)",
    heroInk: "#ffffff", heroSub: "#ddd0ff",
    a: "#b49cff", b: "#7fe9ff", c: "#160d2e", soft: "rgba(180,156,255,.16)",
    edge: "rgba(180,156,255,.45)", btn: "#9b7cf6", btnInk: "#160b2e",
    artW: "56%", artO: ".4",
  },
  alien: {
    bg: "#f0fff4", ink: "#113d27", dot: "rgba(38,166,91,.12)",
    hero: "linear-gradient(120deg,#155f3c 0%,#26a65b 55%,#8ee06f 100%)",
    heroInk: "#ffffff", heroSub: "#d9ffe4",
    a: "#26a65b", b: "#b7f58c", c: "#072d1c", soft: "#e2ffe9",
    edge: "rgba(38,166,91,.4)", btn: "#198a49", btnInk: "#ffffff",
    artW: "62%", artO: ".42",
  },
  cosmos: {
    bg: "#f2f5ff", ink: "#172346", dot: "rgba(74,115,216,.1)",
    hero: "linear-gradient(120deg,#254bb0 0%,#3e74e0 55%,#7fa9ff 100%)",
    heroInk: "#ffffff", heroSub: "#d9e7ff",
    a: "#4a73d8", b: "#9fd8ff", c: "#0b1b3d", soft: "#e3ecff",
    edge: "rgba(74,115,216,.4)", btn: "#3567d8", btnInk: "#ffffff",
  },
  ocean: {
    bg: "#eafaff", ink: "#0d3b4a", dot: "rgba(14,159,189,.1)",
    hero: "linear-gradient(120deg,#06778f 0%,#0e9fbd 55%,#66d6de 100%)",
    heroInk: "#ffffff", heroSub: "#d7f7ff",
    a: "#0e9fbd", b: "#8ff0e6", c: "#062e3d", soft: "#d7f7fa",
    edge: "rgba(14,159,189,.4)", btn: "#0e9fbd", btnInk: "#ffffff",
  },
  forest: {
    bg: "#f1fbf1", ink: "#163a24", dot: "rgba(47,158,99,.1)",
    hero: "linear-gradient(120deg,#17693f 0%,#2f9e63 55%,#8ad79c 100%)",
    heroInk: "#ffffff", heroSub: "#dcf7df",
    a: "#2f9e63", b: "#b6f0c1", c: "#123a29", soft: "#e2f7e6",
    edge: "rgba(47,158,99,.4)", btn: "#2f9e63", btnInk: "#ffffff",
  },
  arcade: {
    bg: "#fff5fb", ink: "#3a1a3d", dot: "rgba(217,70,166,.1)",
    hero: "linear-gradient(120deg,#8c1d63 0%,#d946a6 55%,#ff9ad6 100%)",
    heroInk: "#ffffff", heroSub: "#ffd9f4",
    a: "#d946a6", b: "#ffd25e", c: "#25103a", soft: "#ffe1f4",
    edge: "rgba(217,70,166,.4)", btn: "#d946a6", btnInk: "#ffffff",
  },
  cyber: {
    bg: "#eef8ff", ink: "#0b2a45", dot: "rgba(15,159,216,.1)",
    hero: "linear-gradient(120deg,#07294a 0%,#0f6fa8 55%,#0f9fd8 100%)",
    heroInk: "#eafcff", heroSub: "#bfefff",
    a: "#0f9fd8", b: "#8df0ff", c: "#071f36", soft: "#dff4ff",
    edge: "rgba(15,159,216,.4)", btn: "#0f9fd8", btnInk: "#041521",
  },
  sakura: {
    bg: "#fff6f8", ink: "#4a2336", dot: "rgba(214,69,122,.1)",
    hero: "linear-gradient(120deg,#ffd7e2 0%,#ffb3c9 55%,#f78fb3 100%)",
    heroInk: "#4a2336", heroSub: "#7a3d56",
    a: "#d6457a", b: "#ffd0e0", c: "#3d1a2b", soft: "#ffe3ec",
    edge: "rgba(214,69,122,.4)", btn: "#d6457a", btnInk: "#ffffff",
    artW: "56%", artO: ".34",
  },
  sports: {
    bg: "#f3fbff", ink: "#10314a", dot: "rgba(22,118,194,.1)",
    hero: "linear-gradient(120deg,#0d3d70 0%,#1676c2 55%,#5fb6f2 100%)",
    heroInk: "#ffffff", heroSub: "#d9ecff",
    a: "#1676c2", b: "#a9dcff", c: "#0b2c47", soft: "#e0f1ff",
    edge: "rgba(22,118,194,.4)", btn: "#1676c2", btnInk: "#ffffff",
  },
  /* Cultural quiz vibes — light pages with warm local colour, designed so
     headlines and body copy keep strong contrast in the kiosk preview. */
  heartland: {
    bg: "#fff6ec", ink: "#3a2118", dot: "rgba(192,57,43,.1)",
    hero: "linear-gradient(120deg,#8f2b22 0%,#c0392b 55%,#e8a33d 100%)",
    heroInk: "#ffffff", heroSub: "#ffe7c9",
    a: "#c0392b", b: "#ffd25e", c: "#1d2a33", soft: "#ffe6cf",
    edge: "rgba(192,57,43,.42)", btn: "#c0392b", btnInk: "#ffffff",
    artW: "52%", artO: ".32",
  },
  festive: {
    bg: "#fff5f4", ink: "#3a0d14", dot: "rgba(200,16,46,.12)",
    hero: "linear-gradient(120deg,#8b0f22 0%,#c8102e 55%,#ffb43a 100%)",
    heroInk: "#fff8e8", heroSub: "#ffe0c2",
    a: "#c8102e", b: "#ffd25e", c: "#2a0b12", soft: "#ffe3cf",
    edge: "rgba(200,16,46,.45)", btn: "#c8102e", btnInk: "#ffffff",
    artW: "54%", artO: ".34",
  },
  heritage: {
    bg: "#f3fbfa", ink: "#143a3b", dot: "rgba(15,139,141,.12)",
    hero: "linear-gradient(120deg,#0b5f61 0%,#0f8b8d 55%,#f2a65a 100%)",
    heroInk: "#ffffff", heroSub: "#e9fffb",
    a: "#0f8b8d", b: "#f2a65a", c: "#2b1a3d", soft: "#dff6f4",
    edge: "rgba(15,139,141,.4)", btn: "#0f8b8d", btnInk: "#ffffff",
    artW: "56%", artO: ".34",
  },
};
/* Build one scoped CSS block per motif from the table above. Overrides use
   !important so a themed page wins over whichever template/style skin it got. */
function motifSkin(m) {
  const t = MOTIF_THEMES[m];
  if (!t) return "";
  return `
    .motif-${m}{--pagebg:${t.bg};--dotc:${t.dot};background:${t.bg};color:${t.ink};}
    .motif-${m} .hero{background:${t.hero}!important;color:${t.heroInk}!important;}
    .motif-${m} .hero:before{background:repeating-linear-gradient(115deg,rgba(255,255,255,.11) 0 16px,rgba(255,255,255,0) 16px 40px)!important;}
    .motif-${m} .hero h2{color:${t.heroInk}!important;text-shadow:0 2px 14px rgba(0,0,0,.28)!important;}
    .motif-${m} .hero p{color:${t.heroSub}!important;opacity:1!important;}
    .motif-${m} .herobadge{background:rgba(255,255,255,.18)!important;border-color:${t.b}!important;color:${t.heroInk}!important;}
    .motif-${m} .herobtn.primary{background:${t.btn}!important;color:${t.btnInk}!important;}
    .motif-${m} .herobtn.ghost{border-color:${t.b}!important;color:${t.heroInk}!important;background:rgba(255,255,255,.12)!important;}
    .motif-${m} .slabel{color:${t.a}!important;}
    .motif-${m} .pchip{background:#ffffff!important;color:${t.ink}!important;border-color:${t.edge}!important;}
    .motif-${m} .price{color:${t.a}!important;}
    .motif-${m} .mcEmoji{background:${t.soft}!important;box-shadow:inset 0 0 0 1px ${t.edge}!important;}
    .motif-${m} .mcard,.motif-${m} .reviewcard,.motif-${m} .bannerrows .brow{border-color:${t.edge}!important;}
    .motif-${m} .cta{background:${t.hero}!important;color:${t.heroInk}!important;box-shadow:0 12px 28px rgba(0,0,0,.22)!important;}
    .motif-${m} .cta2{border-color:${t.a}!important;color:${t.a}!important;background:#ffffff!important;}
    .motif-${m} .stats,.motif-${m} .ticker,.motif-${m} .pagenav{background:${t.c}!important;color:${t.b}!important;}
    .motif-${m} .stat b{color:${t.b}!important;}
    .motif-${m} .stat span{color:${t.heroSub}!important;}
    .motif-${m} .faqsec details,.motif-${m} .qrrow{background:#ffffff!important;border-color:${t.edge}!important;}
    .motif-${m} .themetag{background:${t.c}!important;border-color:${t.b}!important;color:${t.b}!important;}
    .motif-${m} .qrcube{box-shadow:0 0 0 2px ${t.a};}
    .motif-${m} .motif svg{width:${t.artW || "50%"};opacity:${t.artO || ".36"};}
    .motif-${m} #hud{background:${t.c}!important;color:${t.b}!important;}
    .motif-${m} #gcv{border:2px solid ${t.a};}
    .motif-${m} #tag{color:${t.ink}!important;}
  `;
}
const MOTIF_SKINS = MOTIF_WORDS.reduce((o, m) => {
  o[m] = motifSkin(m);
  return o;
}, {});
/* Any unlisted world gets a unique, deterministic palette derived from its
   own words — so we never need a new code branch for the next fandom. */
function customThemeCSS(seed) {
  const s = String(seed || "custom");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = h >>> 0;
  const hue = h % 360,
    hue2 = (hue + 42) % 360,
    deep = `hsl(${hue} 55% 16%)`;
  return (
    `.motif-custom{--pagebg:hsl(${hue} 70% 97%);}` +
    `.motif-custom{background:hsl(${hue} 70% 97%)!important;}` +
    `.motif-custom .hero{background:linear-gradient(120deg,hsl(${hue} 65% 34%),hsl(${hue2} 75% 52%),hsl(${hue2} 85% 75%))!important;}` +
    `.motif-custom .hero p{color:#f4eeff!important;}` +
    `.motif-custom .slabel,.motif-custom .price,.motif-custom .cta2{color:hsl(${hue} 65% 44%)!important;}` +
    `.motif-custom .herobtn.primary,.motif-custom .cta{background:hsl(${hue} 70% 46%)!important;color:#fff!important;}` +
    `.motif-custom .stats,.motif-custom .ticker,.motif-custom .pagenav,.motif-custom .themetag{background:${deep}!important;}` +
    `.motif-custom .stat b,.motif-custom .ticker{color:hsl(${hue2} 90% 78%)!important;}` +
    `.motif-custom .motif svg{color:hsl(${hue} 80% 62%)}` +
    `.motif-custom #hud{background:${deep}!important;color:hsl(${hue2} 90% 78%)!important;}`
  );
}
/* Franchise-specific palette supplied by the local plan (or our profile
   table). Three hex colours: accent, highlight, deep navy. */
function safeColors(v) {
  const a = Array.isArray(v) ? v : [];
  const ok = a.filter((c) => /^#[0-9a-fA-F]{6}$/.test(String(c))).slice(0, 3);
  return ok.length === 3 ? ok : null;
}
function paletteSkin(colors) {
  const c = safeColors(colors);
  if (!c) return "";
  const [accent, hi, deep] = c;
  return (
    `.themepal{background:${deep};}` +
    `.themepal .hero{background:linear-gradient(120deg,${deep},${accent} 62%,${deep})!important;color:#fff!important;}` +
    `.themepal .hero p{color:#f4f8ff!important;}` +
    `.themepal .slabel,.themepal .price,.themepal .cta2{color:${accent}!important;}` +
    `.themepal .herobtn.primary,.themepal .cta{background:${accent}!important;color:#fff!important;}` +
    `.themepal .stats,.themepal .ticker,.themepal .pagenav,.themepal .themetag{background:${deep}!important;color:#fff!important;}` +
    `.themepal .stat b,.themepal .ticker,.themepal .themetag{color:${hi}!important;}` +
    `.themepal .pchip{background:#fff!important;color:${deep}!important;}` +
    `.themepal .motif svg{color:${hi}!important;}` +
    `.themepal #hud{background:${deep}!important;color:${hi}!important;}` +
    `.themepal #gcv{border:2px solid ${accent};}`
  );
}
/* ============ 6. BUSINESS TEMPLATE PICKER ============ */
/* Choose the page template. Priority: model's specific pick > keyword match >
   generic "service". The model's "service" catch-all loses when the text names
   a clear trade (e.g. laksa seller). */
function pickTemplate(js) {
  const t = String(js.template || "").toLowerCase();
  const hay =
    String(js.business_type || "").toLowerCase() +
    " " +
    (Array.isArray(js.items) ? js.items.map((i) => i && i.name).join(" ") : "").toLowerCase();
  const kw = TEMPLATES.portfolio.keywords.test(hay)
    ? "portfolio"
    : TEMPLATES.event.keywords.test(hay)
      ? "event"
      : TEMPLATES.blog.keywords.test(hay)
        ? "blog"
        : TEMPLATES.personal.keywords.test(hay)
          ? "personal"
          : TEMPLATES.gaming.keywords.test(hay)
            ? "gaming"
            : TEMPLATES.beauty.keywords.test(hay)
              ? "beauty"
              : TEMPLATES.fashion.keywords.test(hay)
                ? "fashion"
                : TEMPLATES.food.keywords.test(hay)
                  ? "food"
                  : null;
  /* the model's specific pick (gaming/food/fashion/beauty) always wins; if it only gave the
       generic "service" catch-all but the words name a clear trade, route by keyword. */
  if (kw && (t === "service" || !t)) return kw;
  if (TEMPLATES[t]) return t;
  return kw || "service";
}
/* One word set per page type, so a boutique never says "SEE MENU" and a blog
   never pretends to sell food. Only the label changes; the section stays. */
function sectionWord(tpl) {
  const words = {
    food: ["Menu", "MENU"],
    fashion: ["Collection", "COLLECTION"],
    beauty: ["Services", "SERVICES"],
    service: ["Services", "SERVICES"],
    gaming: ["Games", "GAMES"],
    portfolio: ["Work", "WORK"],
    event: ["Programme", "PROGRAMME"],
    blog: ["Stories", "STORIES"],
    personal: ["About", "ABOUT"],
  };
  const p = words[tpl] || words.service;
  return { nav: p[0], see: p[1] };
}
/* ============ 7. COPY SANITISERS (model text -> safe template text) ============ */
/* AI-directed text slots — the model writes short copy per request; the engine
   clamps it: length caps, tag/quote stripping, script-word rejection. Anything
   odd falls back to the template's own text. Data only, never code. */
function cleanHead(s, fb) {
  const raw = String(s == null ? "" : s);
  if (/[<>{}]/.test(raw) || /script|javascript|onerror|onclick/i.test(raw)) return fb;
  const t = raw.replace(/["'`]/g, "").replace(/\s+/g, " ").trim().toUpperCase().slice(0, 24).trim();
  return t.length >= 3 && t.replace(/[^A-Z]/g, "").length >= 3 ? t : fb;
}
/* Same idea for the review line: keep it short, plain and quote-free. */
function cleanQuote(s, fb) {
  const raw = String(s == null ? "" : s);
  if (/[<>{}]/.test(raw) || /script|javascript|onerror|onclick/i.test(raw)) return fb;
  const t = raw.replace(/["'`]/g, "").replace(/\s+/g, " ").trim().slice(0, 70).trim();
  return t.length >= 8 && t.replace(/[^A-Za-z]/g, "").length >= 6 ? t : fb;
}
/* ============ 8. PAGE BLUEPRINT (all sections + per-build variety) ============ */
/* Build every section of a page as HTML strings. Pure function: same input ->
   same output, so it is easy to test and safe to call from the build animation.
   Returns hero/menuHead/rows/reviews/promo/cta/qr/label plus the look metadata
   (tpl, style, layout, box, ticker, chips, order, tex). */
const VARIANT_WORDS = ["restaurant", "corporate", "editorial"];
function pickVariant(tpl, js) {
  const req = String((js && js.design_variant) || "").toLowerCase();
  if (VARIANT_WORDS.indexOf(req) > -1) return req;
  if (tpl === "food") return "restaurant";
  if (tpl === "service") return "corporate";
  if (tpl === "portfolio" || tpl === "personal" || tpl === "blog") return "editorial";
  return "standard";
}
function pageBits(js, isSample) {
  const tpl = pickTemplate(js);
  const variant = pickVariant(tpl, js);
  const name =
    js.business_name || js.business_type || (isSample ? "Sample Kopitiam" : "Your Business");
  const tag = js.tagline || "Warm, friendly, made for everyone!";
  const loc = js.location;
  const hours = String(js.hours || "").trim();
  const phone = String(js.phone || "").trim();
  const evType = String(js.event_type || "").trim();
  const evDate = String(js.event_date || "").trim();
  const evGuests = String(js.guests || "").trim();
  const evNote = String(js.event_note || "").trim();
  const visitorNote = String(js.notes || "").trim();
  let items = Array.isArray(js.items) ? js.items.filter((it) => it && it.name) : [];
  const T = TEMPLATES[tpl];
  /* the AI picks the look (style + layout) — whitelist-clamped like the game engine.
       Garbage or missing values fall back to a hash of the page name, so even sample
       pages get variety instead of one default look. */
  /* per-build variety pack — every kiosk build carries a build number (js._n, set by app.js).
       It seeds the look: style/layout fallback, hero pose, section recipe, ticker speed and the
       background texture — so no two builds assemble identically, even for the same business.
       No _n (offline QA paths) → the legacy name-hash behaviour, byte for byte. */
  const hseed = (String(name).length + tpl.length) % 6;
  const bn = Number.isInteger(js._n) && js._n > 0 ? js._n : 0;
  let H = 0;
  if (bn) {
    H = 2166136261;
    const sd = String(name) + "|" + tpl + "|" + bn;
    for (let i = 0; i < sd.length; i++) {
      H ^= sd.charCodeAt(i);
      H = Math.imul(H, 16777619);
    }
    H = H >>> 0;
  }
  const style =
    STYLE_WORDS.indexOf(js.style) > -1 ? js.style : STYLE_WORDS[bn ? (H >>> 3) % 6 : hseed];
  const layout =
    LAYOUT_WORDS.indexOf(js.layout) > -1 ? js.layout : LAYOUT_WORDS[bn ? (H >>> 9) % 3 : hseed % 3];
  const box = layout === "cards" ? "cards" : layout === "banner" ? "bannerrows" : "rowsbox";
  /* Arbitrary themes land here: the AI's motif word wins, otherwise the
     visitor's own text is scanned, otherwise the page stays motif-free. */
  const motif = pickMotif(js.motif, [name, tag, js.business_type, js._prompt].join(" "));
  const themeColors = safeColors(js.theme_colors);
  const themeEmoji = String(js.theme_emoji || "")
    .replace(/[<>"']/g, "")
    .slice(0, 8);
  const badgeRaw = String(js.theme_label || "")
    .replace(/[<>"']/g, "")
    .trim()
    .toUpperCase()
    .slice(0, 18);
  const badgeText = badgeRaw && badgeRaw !== "NONE" ? badgeRaw : MOTIF_LABELS[motif];
  const motifArt =
    motif === "none"
      ? ""
      : `<div class="motif art-${motif}">${MOTIF_ART[motif]}</div>`;
  const themetag =
    motif === "none"
      ? ""
      : `<div class="themetag">${themeEmoji ? esc(themeEmoji) + " " : ""}${esc(badgeText)}</div>`;
  /* hero logo: the AI's own pick (logo field) wins, then the keyword matcher, then the
       exact business_type map, then the template default — so a cookies bakery never
       shows the ramen bowl and a thrift jacket shop never shows the gown. */
  const logoRaw = String(js.logo || "").trim();
  const dish =
    logoRaw && PAGE_EMOJI_OK.indexOf(logoRaw.replace(/\uFE0F/g, "")) > -1
      ? logoRaw
      : pickEmoji([js.business_type, name, tag].join(" ")) ||
        DISH_EMOJI[String(js.business_type || "").toLowerCase()] ||
        T.emoji;
  const itemsSample = items.length === 0;
  const origN = items.length;
  while (items.length < 2) items.push(T.defaults[items.length]);
  const note = (s) => ` <i style='color:#8aa2bd;font-weight:700;font-size:11px;'>${s}</i>`;
  const rows = items.slice(0, 4).map((it, ix) => {
    const em =
      pickEmoji(String(it.name || "")) ||
      DISH_EMOJI[String(it.name || "").toLowerCase()] ||
      (ix >= origN ? dish : T.emoji);
    const forcedSample = !!js._itemsSample;
    const sample = ix >= origN || forcedSample ? note("(sample)") : "";
    if (layout === "cards") {
      const price = it.price
        ? `<span class="price">${esc(it.price)}</span>`
        : `<span class="mcask">ask for price</span>`;
      const ribbon = ix === 1 ? '<span class="ribbon">POPULAR</span>' : "";
      return `<div class="mcard">${ribbon}<span class="mcEmoji">${em}</span><b>${esc(it.name)}${sample}</b>${price}</div>`;
    }
    if (layout === "banner") {
      const price = it.price
        ? `<span class="price">${esc(it.price)}</span>`
        : `<span class="mcask">ask for price</span>`;
      return `<div class="brow"><span class="bEmoji">${em}</span><b>${esc(it.name)}${sample}</b>${price}</div>`;
    }
    return `<div class="menurow"><span class="mrname">${esc(it.name)}${it.price ? "" : note("(ask for price)")}${sample}</span><span class="mrdots"></span><span class="price">${esc(it.price || "")}</span></div>`;
  });
  const hv = bn ? (H >>> 15) % 3 : 0;
  const hTitle = `${esc(name).toUpperCase()}${loc ? " — " + esc(loc) : ""}${name === "Your Business" ? sChip() : ""}`;
  const hTag = `"${esc(tag)}"${!js.tagline ? sChip() : ""}`;
  const badgeTxt = loc
    ? "📍 " + esc(loc)
    : evType
      ? "✨ " + esc(evType.toUpperCase())
      : "✨ LOCAL FAVOURITE";
  const badge = `<div class="herobadge">${badgeTxt}${name === "Your Business" ? sChip() : ""}</div>`;
  const SW = sectionWord(tpl);
  const heroBtns = `<div class="herobtns"><a class="herobtn primary" href="#contact">💬 ${T.cta} NOW</a><a class="herobtn ghost" href="#menu">SEE ${SW.see}</a></div>`;
  const blobs = `<span class="heroblob b1"></span><span class="heroblob b2"></span>`;
  const hero =
    variant === "corporate"
      ? `<div class="hero hero--split">${blobs}${motifArt}${themetag}<div class="hero-main">${badge}<h2>${hTitle}</h2><p>${hTag}</p>${heroBtns}</div><div class="hero-panel"><div class="dish">${dish}</div><div class="hp-meta"><b>${esc(js.business_type || T.label)}</b><span>${loc ? "📍 " + esc(loc) : "Trusted local service"}</span></div></div></div>`
      : variant === "editorial"
        ? `<div class="hero hero--editorial">${motifArt}${themetag}<div class="hero-ed-top"><span class="dish">${dish}</span>${badge}</div><h2>${hTitle}</h2><p>${hTag}</p>${heroBtns}</div>`
        : variant === "restaurant"
          ? `<div class="hero hero--restaurant">${blobs}${motifArt}${themetag}<div class="dish">${dish}</div><div class="hero-main">${badge}<h2>${hTitle}</h2><p>${hTag}</p>${heroBtns}</div></div>`
          : hv === 1
            ? `<div class="hero hero--c">${blobs}${motifArt}${themetag}${badge}<div class="dish">${dish}</div><div><h2>${hTitle}</h2><p>${hTag}</p></div>${heroBtns}</div>`
            : hv === 2
              ? `<div class="hero hero--r">${blobs}${motifArt}${themetag}<div>${badge}<h2>${hTitle}</h2><p>${hTag}</p>${heroBtns}</div><div class="dish">${dish}</div></div>`
              : `<div class="hero">${blobs}${motifArt}${themetag}<div class="dish">${dish}</div><div>${badge}<h2>${hTitle}</h2><p>${hTag}</p>${heroBtns}</div></div>`;
  const about =
    variant === "restaurant"
      ? `<div class="section aboutsec about--restaurant" id="about"><div class="slabel">OUR STORY &amp; KITCHEN</div><div class="aboutgrid"><div class="aboutcopy"><b>Welcome to ${esc(name)}</b><p>${esc(tag)} Freshly prepared every day with honest ingredients and neighbourhood warmth.</p></div><div class="abouthighlight"><span>${dish}</span><small>${js.promo ? esc(js.promo) : "Made fresh to order"}</small></div></div></div>`
      : variant === "corporate"
        ? `<div class="section aboutsec about--corporate" id="about"><div class="slabel">ABOUT &amp; BENEFITS</div><div class="aboutgrid"><div class="aboutcopy"><b>Why work with ${esc(name)}</b><p>${esc(tag)} Clear pricing, dependable scheduling, and responsive support.</p></div><div class="aboutlist"><span>✓ Clear upfront rates</span><span>✓ Fast local response</span><span>✓ Tailored to your needs</span></div></div></div>`
        : variant === "editorial"
          ? `<div class="section aboutsec about--editorial" id="about"><div class="slabel">INTRODUCTION</div><div class="aboutcopy"><p class="ed-lead">${esc(tag)}</p><p class="ed-sub">${esc(name)} — ${esc(js.business_type || "independent work & creative projects")}.</p></div></div>`
          : "";
  const info =
    variant === "restaurant"
      ? `<div class="section infosec" id="visit"><div class="slabel">OPENING HOURS &amp; LOCATION</div><div class="infogrid"><div class="infocard"><b>🕘 Opening Hours</b><span>${esc(hours || "Daily · 9:00 AM – 8:00 PM (sample)")}</span></div><div class="infocard"><b>📍 Location</b><span>${esc(loc || "Heartland Neighbourhood (sample)")}</span></div><div class="infocard"><b>📞 Contact</b><span>${esc(phone || "Enquire via WhatsApp below")}</span></div></div></div>`
      : "";
  const ticker = `<div class="ticker"><span style="animation-duration:${bn ? 18 + ((H >>> 24) % 8) : 22}s;">${T.ticker}${T.ticker}</span></div>`;
  const nav = `<div class="pagenav"><div class="navbrand">${dish} ${esc(name)}</div><div class="navlinks"><a href="#menu">${SW.nav}</a><a href="#reviews">Reviews</a><a href="#contact">Contact</a></div></div>`;
  /* ThemeWagon-style trust band: rating, build speed, personalisation, privacy.
     Numbers are fixed/derived from the build seed — never model-written. */
  const stats = `<div class="stats">${[
    { n: (4.6 + (bn ? (H % 4) * 0.1 : 0.2)).toFixed(1), l: "Average rating", w: 92 },
    { n: "2 min", l: "Build time", w: 70 },
    { n: "100%", l: "Made for you", w: 100 },
    { n: "0", l: "Data stored", w: 8 },
  ]
    .map(
      (s) =>
        `<div class="stat"><b>${s.n}</b><span>${s.l}</span><i style="--w:${s.w}%"></i></div>`,
    )
    .join("")}</div>`;
  const feats = `<div class="section featsec"><div class="slabel">WHY CHOOSE ${esc(name).toUpperCase()}?</div><div class="cards">${T.features
    .map(
      (f) =>
        `<div class="mcard featcard"><span class="mcEmoji">${f.e}</span><b>${esc(f.t)}</b><small>${esc(f.d)}</small></div>`,
    )
    .join("")}</div></div>`;
  const faq = `<div class="section faqsec"><div class="slabel">GOOD TO KNOW</div>${T.faq
    .map(
      (f) =>
        `<details class="faq"><summary>${esc(f.q)}</summary><div class="a"><p>${esc(f.a)}</p></div></details>`,
    )
    .join("")}</div>`;
  const chips = `<div class="chiprow">${[
    loc ? "📍 " + esc(loc) : null,
    evType ? "🎉 " + esc(evType.toUpperCase()) : null,
    evDate ? "🗓️ " + esc(evDate) : null,
    evGuests ? "👥 " + esc(evGuests) : null,
    evNote ? "✨ " + esc(evNote) : null,
    visitorNote ? "📝 DETAIL: " + esc(visitorNote) : null,
    hours ? "🕘 " + esc(hours) : null,
    phone ? "📞 " + esc(phone) : null,
    js.promo ? "🎉 PROMO LIVE" : null,
    T.instagram ? "📸 ON INSTAGRAM" : null,
    "💬 WHATSAPP ORDER",
    itemsSample ? T.defchip + " · SAMPLE" : null,
  ]
    .filter(Boolean)
    .map((c) => `<span class="pchip">${c}</span>`)
    .join("")}</div>`;
  const headTxt = cleanHead(js.headline, T.head);
  const menuHead = `<div class="section" id="menu"><div class="slabel">${esc(headTxt)}${itemsSample ? " — SAMPLE FILL" : ""} · ${layout.toUpperCase()} LAYOUT</div><div class="${box}"></div></div>`;
  const revTxt = cleanQuote(js.reviewline, null);
  /* Three clearly-labelled sample testimonials fill the section without
     inventing real customers or prices. */
  const baseReview = String(revTxt ? '"' + revTxt + '"' : T.review).replace(
    /— sample review \(labelled\)/g,
    "",
  ).trim();
  const quotes = [
    baseReview,
    "Smooth from first message to handover — would come again.",
    "Clear details, fair price and steady, friendly service.",
  ];
  const reviewers = ["Happy customer", "Local regular", "First-time visitor"];
  const reviews =
    `<div class="section reviewsec" id="reviews" style="padding-top:0;"><div class="slabel">WHAT CUSTOMERS SAY</div><div class="tgrid">` +
    quotes
      .map(
        (q, i) =>
          `<div class="tcard"><div class="stars">★★★★★</div><div class="review">${q}</div><div class="who">${reviewers[i]} · SAMPLE REVIEW</div></div>`,
      )
      .join("") +
    `</div></div>`;
  const promo = js.promo ? `<div class="promo">🎉 ${esc(js.promo)}</div>` : "";
  const cta =
    `<div class="cta" id="contact">💬 ${T.cta} VIA WHATSAPP<small>pre-filled: "Hi! Belle built my ${esc(name)} page. Show me how to build like this!"</small></div>` +
    (T.instagram ? `<div class="cta2">📸 FIND US ON INSTAGRAM</div>` : "");
  const qr = `<div class="qrrow"><div class="qrcube qrpulse"></div><p><b>TAKE-HOME QR:</b> preparing your phone link… your page will open for 30 days.</p></div>`;
  const label = `<div class="ailabel">AI-GENERATED — ILLUSTRATIVE · built live at the BUILD LAH! kiosk</div>`;
  const footer = `<div class="pagefooter"><div class="fbrand">${dish} ${esc(name)}</div><div class="flinks"><a href="#menu">${SW.nav}</a><a href="#reviews">Reviews</a><a href="#contact">Contact</a></div><div class="fnote">Built live at the BUILD LAH! kiosk · AI-generated illustrative page · nothing stored</div></div>`;
  /* section recipes — the tail order rotates per build (standard / deal-first / CTA-up) */
  const RECIPES = [
    ["nav", "ticker", "hero", "chips", "stats", "features", "menu", "reviews", "faq", "promo", "cta", "qr", "footer", "label"],
    ["nav", "ticker", "hero", "chips", "menu", "promo", "stats", "features", "reviews", "faq", "cta", "qr", "footer", "label"],
    ["nav", "ticker", "hero", "chips", "stats", "features", "menu", "reviews", "faq", "cta", "promo", "qr", "footer", "label"],
  ];
  /* Template-specific section order — a boutique, a festival and a blog no
     longer share the same page skeleton. */
  const TEMPLATE_ORDERS = {
    food: ["nav","ticker","hero","chips","about","promo","menu","info","stats","features","reviews","faq","cta","qr","footer","label"],
    fashion: ["nav","ticker","hero","chips","features","menu","stats","reviews","promo","faq","cta","qr","footer","label"],
    beauty: ["nav","ticker","hero","chips","stats","features","menu","reviews","promo","faq","cta","qr","footer","label"],
    service: ["nav","ticker","hero","chips","menu","stats","about","features","reviews","faq","promo","cta","qr","footer","label"],
    gaming: ["nav","ticker","hero","chips","stats","menu","features","reviews","promo","faq","cta","qr","footer","label"],
    portfolio: ["nav","ticker","hero","about","chips","features","menu","stats","reviews","faq","promo","cta","qr","footer","label"],
    event: ["nav","ticker","hero","chips","promo","menu","features","stats","reviews","faq","cta","qr","footer","label"],
    blog: ["nav","ticker","hero","about","chips","menu","features","reviews","stats","faq","promo","cta","qr","footer","label"],
    personal: ["nav","ticker","hero","about","chips","features","menu","reviews","stats","faq","promo","cta","qr","footer","label"],
  };
  /* Visitor-picked sections: the core chrome always stays, the rest follows the
     catalogue chips. No _sections (chat/demo paths) keeps the full recipe. */
  let order = (TEMPLATE_ORDERS[tpl] || RECIPES[bn ? (H >>> 18) % 3 : 0]).slice();
  if (Array.isArray(js._sections) && js._sections.length) {
    const core = ["nav", "ticker", "hero", "about", "info", "chips", "qr", "footer", "label"];
    const keep = new Set(core.concat(js._sections));
    order = order.filter((k) => keep.has(k));
  }
  const tex = ["dots", "diag", "none"][bn ? (H >>> 21) % 3 : 0];
  return {
    hero,
    about,
    info,
    menuHead,
    rows,
    reviews,
    promo,
    cta,
    qr,
    label,
    nav,
    stats,
    features: feats,
    faq,
    footer,
    tpl,
    variant,
    style,
    layout,
    motif,
    themeColors,
    box,
    ticker,
    chips,
    order,
    tex,
  };
}
/* ============ 9. REVEAL HTML (sections joined in the per-build order) ============ */
/* Compose the full page body for the kiosk preview by expanding the menu rows
   into their container and joining sections in pageBits.order. */
function renderReveal(js, isSample) {
  const b = pageBits(js, isSample);
  const menu = b.menuHead.replace(
    `<div class="${b.box}"></div>`,
    `<div class="${b.box}">${b.rows.join("")}</div>`,
  );
  const sec = {
    nav: b.nav,
    ticker: b.ticker,
    hero: b.hero,
    about: b.about,
    info: b.info,
    chips: b.chips,
    stats: b.stats,
    features: b.features,
    menu,
    reviews: b.reviews,
    faq: b.faq,
    promo: b.promo,
    cta: b.cta,
    qr: b.qr,
    footer: b.footer,
    label: b.label,
  };
  return b.order
    .map((k) => sec[k])
    .filter(Boolean)
    .join("");
}

/* ============ 10. STANDALONE PAGE (portable HTML in a new tab) ============ */
/* Base CSS shared by every standalone page. Template + palette skins are
   appended on top (see fullPageHTML), exactly like the kiosk preview. */
/* Shared v43 shell language. Appended to every generated page and the game
   page so both read like the kiosk: precise rounded surfaces, calm shadows,
   cyan focus. Theme palettes still supply the colours underneath. */
const SHARED_UI_CSS = `
  .stats,.reviewcard,.mcard,.bannerrows .brow,.qrrow,.faqsec details{
    border-radius:16px!important;
    border:1px solid rgba(127,233,255,.22)!important;
    box-shadow:0 12px 28px rgba(2,8,18,.24),inset 0 1px 0 rgba(255,255,255,.1)!important;}
  .herobtn,.cta,.cta2{border-radius:12px!important;letter-spacing:.6px!important;
    transition:transform .18s ease,box-shadow .18s ease,background .18s ease!important;}
  .herobtn:hover,.cta:hover,.cta2:hover{transform:translateY(-2px)!important;}
  .pchip{border-radius:10px!important;}
  .slabel{text-transform:uppercase!important;letter-spacing:2px!important;}
  .pagenav{box-shadow:0 8px 22px rgba(2,8,18,.3)!important;}
  body.gpage{background:radial-gradient(900px 620px at 12% -8%,rgba(127,233,255,.16),transparent 62%),
    linear-gradient(160deg,#0a1628,#06101e)!important;color:#eaf6ff!important;}
  body.gpage h1{font-size:21px!important;font-weight:800!important;letter-spacing:.6px!important;
    color:#eaf6ff!important;text-shadow:none!important;}
  body.gpage #tag{color:#9db8d6!important;font-style:normal!important;font-size:12px!important;}
  body.gpage #hud{background:linear-gradient(90deg,#0d3b66,#0e7fa8)!important;color:#fff!important;
    border-radius:999px!important;font-weight:800!important;letter-spacing:1.2px!important;}
  body.gpage #gcv{border:1px solid rgba(127,233,255,.45)!important;border-radius:14px!important;
    box-shadow:0 20px 50px rgba(0,0,0,.5)!important;}
  body.gpage .lbl{color:#8fa8c8!important;}
  body.gpage .gametag{background:rgba(127,233,255,.14)!important;border-color:rgba(127,233,255,.6)!important;
    color:#bff4ff!important;}
  /* reading progress + gentle scroll reveal + mobile sticky action */
  .readbar{position:fixed;left:0;top:0;height:3px;width:0;z-index:99;
    background:linear-gradient(90deg,#7fe9ff,#12a6d8);box-shadow:0 0 10px rgba(127,233,255,.6);}
  /* Visible by default — iOS Files preview does not run JavaScript at all. */
  .reveal{opacity:1;transform:none;transition:opacity .45s ease,transform .45s ease;}
  .reveal.in{opacity:1;transform:none;}
  @keyframes revealSoft{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:none;}}
  .reveal{animation:revealSoft .45s ease both;}
  .stickycta{position:fixed;left:50%;bottom:18px;z-index:40;
    transform:translate(-50%,140%);transition:transform .3s cubic-bezier(.22,1,.36,1);
    background:linear-gradient(105deg,#a9f2ff,#66dcf8);color:#04121f;
    font:800 13px "Segoe UI",Arial,sans-serif;letter-spacing:.6px;text-decoration:none;
    padding:11px 22px;border-radius:999px;box-shadow:0 12px 28px rgba(0,180,230,.35);}
  .stickycta.show{transform:translate(-50%,0);}
  .ribbon{position:absolute;top:0;right:0;z-index:2;
    background:linear-gradient(90deg,#0d3b66,#0e7fa8);color:#fff;
    font:800 8.5px "Segoe UI",Arial,sans-serif;letter-spacing:1px;
    padding:4px 10px;border-radius:0 16px 0 10px;}
  .tcard{background:rgba(255,255,255,.9);border:1px solid rgba(10,22,40,.09);
    border-radius:14px;padding:12px 13px;box-shadow:0 8px 20px rgba(10,22,40,.07);}
  .tcard .stars{font-size:12px;letter-spacing:2px;}
  .tcard .review{font-size:12px;margin:6px 0 8px;}
  .tcard .who{font-size:10.5px;font-weight:800;color:#41566b;}
  .tgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;}
  @media (max-width:640px){.tgrid{grid-template-columns:1fr;}}
  @media (prefers-reduced-motion:reduce){.reveal{opacity:1!important;transform:none!important;animation:none!important;}}
`;
const PAGE_CSS = `
    body{margin:0;font-family:"Segoe UI",Calibri,Arial,sans-serif;background:#fff7f3;color:#22333f;
      -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;font-size:14px;line-height:1.55;}
    .wrap{max-width:1120px;margin:0 auto;padding:0 0 30px;position:relative;}
    .wrap:after{content:"";position:absolute;inset:0;pointer-events:none;
      background:radial-gradient(var(--dotc,rgba(10,22,40,.05)) 1px,transparent 1.5px) 0 0/20px 20px;}
    .wrap.tex-none:after{display:none;}
    .wrap.tex-diag:after{background:repeating-linear-gradient(135deg,var(--dotc,rgba(10,22,40,.05)) 0 2px,transparent 2px 16px);}
    .hero{display:flex;gap:14px;align-items:center;position:relative;overflow:hidden;
      background:linear-gradient(120deg,#ff9a7b 0%,#ff6a5b 60%,#e04b57 100%);padding:20px 18px 26px;color:#fff;}
    .hero:before{content:"";position:absolute;inset:0;pointer-events:none;
      background:repeating-linear-gradient(115deg,rgba(255,255,255,.06) 0 18px,rgba(255,255,255,0) 18px 44px);}
    .hero .dish{width:74px;height:74px;border-radius:20px;flex:0 0 74px;position:relative;z-index:1;
      background:radial-gradient(circle at 40% 35%,#fff3e0 0%,#ffb74d 55%,#ff7043 100%);
      box-shadow:inset 0 0 0 4px rgba(255,255,255,.35),0 10px 22px rgba(0,0,0,.22);
      display:flex;align-items:center;justify-content:center;font-size:36px;
      animation:dishbob 3.2s ease-in-out infinite;}
    @keyframes dishbob{0%,100%{transform:translateY(0) rotate(-3deg);}50%{transform:translateY(-5px) rotate(3deg);}}
    .hero h2{font-size:22px;line-height:1.18;margin:0;position:relative;z-index:1;font-weight:800;letter-spacing:-.2px;
      text-shadow:0 2px 10px rgba(0,0,0,.25);}
    .hero p{font-size:13px;opacity:.95;margin:5px 0 0;line-height:1.5;position:relative;z-index:1;}
    .hero.hero--c{flex-direction:column;text-align:center;gap:10px;padding:22px 18px 26px;}
    .hero.hero--c .dish{margin:0 auto;}
    .hero.hero--r{text-align:right;}
    .pv-chip{display:inline-block;font-size:9px;font-weight:900;letter-spacing:1px;border-radius:999px;padding:2.5px 9px;background:rgba(10,22,40,.28);color:#fff;vertical-align:middle;margin-left:7px;}
    .slabel{font-size:10.5px;font-weight:900;letter-spacing:2px;text-transform:uppercase;color:#89675e;margin-bottom:10px;}
    .section{padding:13px 18px 10px;}
    .menurow{display:flex;align-items:baseline;gap:8px;font-size:13.5px;padding:7px 2px;}
    .mrdots{flex:1 1 auto;min-width:14px;border-bottom:2px dotted currentColor;opacity:.22;transform:translateY(-3px);}
    .price{font-weight:800;color:#e04b57;white-space:nowrap;}
    .stars{color:#f4b942;font-size:15px;letter-spacing:3px;}
    .reviewcard{background:rgba(255,255,255,.72);border:1px solid rgba(10,22,40,.08);border-radius:14px;
      padding:12px 14px;box-shadow:0 6px 16px rgba(10,22,40,.06);}
    .review{font-size:12.5px;color:#5f7280;font-style:italic;margin-top:5px;line-height:1.65;}
    .promo{margin:12px 18px 0;position:relative;background:#fff4d6;border:1.5px dashed #e2a93c;border-radius:12px;
      padding:11px 14px;font-size:12.5px;font-weight:700;color:#7a5200;box-shadow:0 6px 16px rgba(10,22,40,.05);}
    .promo:before,.promo:after{content:"";position:absolute;top:50%;width:16px;height:16px;border-radius:50%;
      background:var(--pagebg,#fff7f3);transform:translateY(-50%);}
    .promo:before{left:-9px;}
    .promo:after{right:-9px;}
    .cta{margin:14px 18px 8px;padding:15px;border-radius:13px;text-align:center;
      background:linear-gradient(115deg,#0d3b66,#0e7fa8);color:#ffffff;font-weight:800;font-size:14px;letter-spacing:.6px;
      box-shadow:0 12px 26px rgba(13,59,102,.26),inset 0 1px 0 rgba(255,255,255,.3);}
    .cta small{display:block;font-weight:700;font-size:10px;opacity:.85;margin-top:3px;}
    .cta2{margin:0 18px 12px;padding:11px;border-radius:12px;text-align:center;
      border:2px solid #e04b57;color:#e04b57;background:rgba(255,255,255,.7);font-weight:900;font-size:12.5px;box-sizing:border-box;width:calc(100% - 36px);}
    .qrrow{display:flex;gap:10px;align-items:center;background:rgba(255,255,255,.65);border:1px solid rgba(10,22,40,.1);
      border-radius:12px;padding:10px 12px;margin:6px 18px 14px;}
    .qrcube{width:44px;height:44px;flex:0 0 44px;border-radius:6px;border:3px solid #fff;box-shadow:0 0 0 2px #0a1628;background:conic-gradient(#000 25%,#fff 0 50%,#000 0 75%,#fff 0) 0 0/8px 8px;}
    .qrrow p{font-size:10.5px;color:#41566b;line-height:1.55;margin:0;}
    .qrpulse{animation:qp 1.6s ease-in-out infinite;}
    @keyframes qp{0%,100%{box-shadow:0 0 0 2px #0a1628;}50%{box-shadow:0 0 0 5px rgba(255,210,94,.55),0 0 0 2px #0a1628;}}
    .ailabel{padding:0 18px 14px;font-size:9.5px;font-weight:800;letter-spacing:.8px;color:#5f7389;}
    /* ---- makeover features (shared with kiosk.css) ---- */
    .ticker{overflow:hidden;background:linear-gradient(90deg,#0a1628,#22345a 50%,#0a1628);color:#fff;padding:8px 0;white-space:nowrap;font-size:13px;letter-spacing:6px;}
    .ticker span{display:inline-block;animation:tickmove 22s linear infinite;}
    @keyframes tickmove{from{transform:translateX(0);}to{transform:translateX(-50%);}}
    .chiprow{display:flex;flex-wrap:wrap;gap:7px;padding:12px 18px 2px;}
    .pchip{font-size:10.5px;font-weight:800;letter-spacing:.5px;padding:6px 12px;border-radius:10px;
      background:rgba(255,255,255,.82);color:#2a3f55;border:1px solid rgba(10,22,40,.1);box-shadow:0 2px 8px rgba(10,22,40,.06);}
    .cards{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:2px 0 6px;}
    .mcard{border:1px solid rgba(10,22,40,.09);border-radius:16px;padding:16px 11px;text-align:center;
      background:rgba(255,255,255,.86);box-shadow:0 8px 22px rgba(10,22,40,.07);}
    .mcEmoji{width:48px;height:48px;line-height:48px;margin:0 auto 7px;border-radius:50%;font-size:24px;display:block;
      background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.9),rgba(10,22,40,.07));box-shadow:inset 0 0 0 1px rgba(10,22,40,.05);}
    .mcard b{display:block;font-size:13px;color:#22333f;line-height:1.45;}
    .mcard .price{display:inline-block;font-size:12.5px;margin-top:6px;padding:2px 11px;border-radius:999px;background:rgba(10,22,40,.06);}
    .mcask{font-style:normal;font-weight:700;font-size:10.5px;color:#8aa2bd;display:inline-block;margin-top:6px;
      padding:2px 10px;border-radius:999px;background:rgba(10,22,40,.05);}
    .bannerrows .brow{display:flex;align-items:center;gap:11px;padding:10px 13px;border-radius:12px;margin-bottom:7px;
      background:rgba(255,255,255,.7);border:1px solid rgba(10,22,40,.06);box-shadow:0 3px 10px rgba(10,22,40,.05);}
    .bEmoji{font-size:26px;flex:0 0 auto;}
    .brow b{font-size:13.5px;color:#22333f;}
    .brow .price{margin-left:auto;}
    /* ---- ThemeWagon-style upgrade: sticky nav, hero CTAs, stats, cards, FAQ, footer ---- */
    .pagenav{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:10px;
      padding:10px 18px;background:rgba(10,22,40,.92);color:#fff;
      box-shadow:0 6px 18px rgba(3,10,24,.18);}
    .navbrand{font-weight:900;font-size:14px;letter-spacing:.4px;display:flex;align-items:center;gap:7px;
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%;}
    .navlinks{margin-left:auto;display:flex;gap:14px;flex:0 0 auto;}
    .navlinks a{color:#cfe0f2;text-decoration:none;font-size:12px;font-weight:800;letter-spacing:.4px;
      transition:color .25s ease;}
    .navlinks a:hover{color:#ffd25e;}
    .herobadge{display:inline-flex;align-items:center;gap:6px;width:fit-content;
      background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.5);color:#fff;
      font-size:10.5px;font-weight:900;letter-spacing:1.2px;padding:5px 11px;border-radius:999px;
      margin-bottom:10px;backdrop-filter:blur(6px);}
    .hero--c .herobadge{align-self:center;}
    .hero--r .herobadge{margin-left:auto;}
    .herobtns{display:flex;gap:9px;margin-top:13px;flex-wrap:wrap;}
    .hero--c .herobtns,.hero--r .herobtns{justify-content:center;}
    .hero--r .herobtns{justify-content:flex-end;}
    .herobtn{display:inline-flex;align-items:center;justify-content:center;padding:10px 17px;border-radius:11px;
      font-size:12.5px;font-weight:800;letter-spacing:.6px;text-decoration:none;
      transition:transform .25s ease,box-shadow .25s ease,background .25s ease;
      box-shadow:0 8px 20px rgba(0,0,0,.22);}
    .herobtn.primary{background:#fff;color:#12233a;}
    .herobtn.primary:hover{transform:translateY(-2px);box-shadow:0 12px 26px rgba(0,0,0,.3);}
    .herobtn.ghost{background:rgba(255,255,255,.16);color:#fff;border:1.5px solid rgba(255,255,255,.7);}
    .herobtn.ghost:hover{background:rgba(255,255,255,.28);transform:translateY(-2px);}
    .heroblob{position:absolute;border-radius:50%;filter:blur(18px);opacity:.4;pointer-events:none;
      animation:blobfloat 7s ease-in-out infinite;}
    .heroblob.b1{width:120px;height:120px;background:rgba(255,255,255,.35);right:-30px;top:-30px;}
    .heroblob.b2{width:90px;height:90px;background:rgba(255,210,94,.5);left:-20px;bottom:-20px;animation-delay:-3.5s;}
    @keyframes blobfloat{0%,100%{transform:translate(0,0) scale(1);}50%{transform:translate(10px,-12px) scale(1.12);}}
    .stats{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;padding:14px 18px;
      background:linear-gradient(135deg,rgba(10,22,40,.94),rgba(20,40,70,.9));color:#fff;
      margin:0 12px;border-radius:18px;box-shadow:0 14px 30px rgba(3,10,24,.22);
      position:relative;overflow:hidden;}
    .stats:before{content:"";position:absolute;inset:0;pointer-events:none;
      background:repeating-linear-gradient(115deg,rgba(255,255,255,.07) 0 10px,transparent 10px 24px);}
    .stat{position:relative;padding:6px 4px;text-align:center;}
    .stat b{display:block;font-size:22px;font-weight:900;color:#ffd25e;letter-spacing:.3px;line-height:1.1;}
    .stat span{font-size:9.5px;font-weight:800;letter-spacing:1px;color:#b9cfe8;text-transform:uppercase;}
    .stat i{display:block;height:4px;border-radius:99px;background:rgba(255,255,255,.14);margin:8px auto 0;
      width:70%;overflow:hidden;position:relative;}
    .stat i:after{content:"";position:absolute;inset:0;width:var(--w,70%);border-radius:99px;
      background:linear-gradient(90deg,#ffd25e,#ff9a7b);transform-origin:left;
      animation:barfill 1.4s cubic-bezier(.22,1,.36,1) both;}
    @keyframes barfill{from{transform:scaleX(0);}to{transform:scaleX(1);}}
    .mcard{position:relative;overflow:hidden;transition:transform .3s cubic-bezier(.22,1,.36,1),box-shadow .3s ease;}
    .mcard:hover{transform:translateY(-5px);box-shadow:0 16px 34px rgba(10,22,40,.16);}
    .mcard small{display:block;font-size:11px;color:#5f7280;margin-top:5px;line-height:1.45;}
    .mcard:after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
      background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.5) 50%,transparent 65%);
      background-size:250% 100%;background-position:120% 0;transition:background-position .8s ease;}
    .mcard:hover:after{background-position:-20% 0;}
    .bannerrows .brow{transition:transform .3s ease,box-shadow .3s ease;}
    .bannerrows .brow:hover{transform:translateY(-3px);box-shadow:0 12px 26px rgba(10,22,40,.14);}
    .faqsec details{background:rgba(120,140,170,.1);border:1px solid rgba(120,140,170,.28);
      border-radius:14px;margin-bottom:8px;overflow:hidden;transition:background .3s ease;}
    .faqsec details[open]{background:rgba(120,140,170,.16);}
    .faqsec summary{list-style:none;cursor:pointer;padding:12px 14px;font-size:13px;font-weight:800;
      display:flex;align-items:center;gap:9px;}
    .faqsec summary::-webkit-details-marker{display:none;}
    .faqsec summary:before{content:"❓";font-size:13px;flex:0 0 auto;}
    .faqsec summary:after{content:"+";margin-left:auto;font-size:16px;font-weight:900;color:#e2a93c;
      transition:transform .3s ease;}
    .faqsec details[open] summary:after{transform:rotate(45deg);}
    .faqsec .a{padding:0 14px 12px 36px;font-size:12px;line-height:1.55;color:inherit;opacity:.85;}
    .reviewer{display:flex;align-items:center;gap:9px;margin-top:10px;}
    .reviewer .avatar{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;
      font-size:18px;background:rgba(120,140,170,.18);box-shadow:inset 0 0 0 1px rgba(120,140,170,.3);}
    .reviewer b{font-size:12px;color:inherit;display:block;line-height:1.3;}
    .reviewer small{font-size:9.5px;color:#7a8ea3;letter-spacing:.8px;}
    .cta{position:relative;overflow:hidden;transition:transform .3s ease,box-shadow .3s ease;}
    .cta:hover{transform:translateY(-3px) scale(1.01);
      box-shadow:0 18px 36px rgba(37,211,102,.45),inset 0 1px 0 rgba(255,255,255,.35);}
    .cta:before{content:"";position:absolute;inset:0;pointer-events:none;
      background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.45) 50%,transparent 65%);
      background-size:250% 100%;background-position:120% 0;transition:background-position .9s ease;}
    .cta:hover:before{background-position:-20% 0;}
    .pagefooter{background:#0a1628;color:#cfe0f2;padding:18px;margin-top:16px;}
    .fbrand{font-weight:900;font-size:14px;color:#fff;display:flex;align-items:center;gap:8px;}
    .flinks{display:flex;flex-wrap:wrap;gap:14px;margin:10px 0;}
    .flinks a{color:#9fc0e8;text-decoration:none;font-size:12px;font-weight:800;transition:color .25s ease;}
    .flinks a:hover{color:#ffd25e;}
    .fnote{font-size:9.5px;color:#7f97b5;line-height:1.5;border-top:1px solid rgba(255,255,255,.1);
      padding-top:10px;}
    .pstyle-plutonium .mcard small,.tpl-fashion .mcard small,.tpl-gaming .mcard small{color:#b9c2d8;}
    .pstyle-plutonium .faqsec summary:after,.tpl-fashion .faqsec summary:after,.tpl-gaming .faqsec summary:after{color:#7fe9ff;}
    @media (min-width:720px){
      .hero{padding:34px 30px 40px;}
      .hero h2{font-size:38px;}
      .hero p{font-size:15px;}
      .hero .dish{width:104px;height:104px;flex-basis:104px;font-size:48px;border-radius:26px;}
      .stats{grid-template-columns:repeat(4,1fr);margin:0 20px;}
      .cards{grid-template-columns:repeat(3,1fr);}
      .reviewcard{padding:16px 18px;}
      .section{padding:16px 22px 12px;}
    }
    /* ---- Template A (Restaurant), B (Corporate), C (Editorial) distinct layouts ---- */
    .hero--restaurant{padding:28px 22px 32px;border-bottom:4px solid rgba(255,255,255,.35);}
    .hero--split{display:grid;grid-template-columns:1.3fr .85fr;gap:18px;align-items:center;padding:26px 22px;}
    .hero-panel{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.32);border-radius:18px;
      padding:16px;text-align:center;backdrop-filter:blur(6px);}
    .hero-panel .dish{margin:0 auto 10px;}
    .hp-meta b{display:block;font-size:12.5px;color:#fff;}
    .hp-meta span{font-size:11px;color:rgba(255,255,255,.88);}
    .hero--editorial{flex-direction:column;align-items:flex-start;text-align:left;padding:30px 24px;
      border-left:6px solid rgba(255,255,255,.65);}
    .hero-ed-top{display:flex;align-items:center;gap:12px;margin-bottom:6px;position:relative;z-index:1;}
    .hero--editorial .dish{width:54px;height:54px;flex:0 0 54px;font-size:26px;border-radius:14px;}
    .aboutgrid{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;align-items:stretch;}
    .aboutcopy,.abouthighlight,.aboutlist,.infocard{background:rgba(255,255,255,.86);
      border:1px solid rgba(10,22,40,.09);border-radius:14px;padding:14px 16px;box-shadow:0 6px 18px rgba(10,22,40,.06);}
    .aboutcopy b{display:block;font-size:14px;margin-bottom:4px;color:#162638;}
    .aboutcopy p{margin:0;font-size:12.5px;color:#4a5d70;line-height:1.55;}
    .abouthighlight{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:6px;}
    .abouthighlight span{font-size:30px;}
    .abouthighlight small{font-size:11.5px;font-weight:800;color:#22333f;}
    .aboutlist{display:flex;flex-direction:column;justify-content:center;gap:7px;font-size:12px;font-weight:800;color:#1b3652;}
    .about--editorial .aboutcopy{border-left:4px solid #0e7fa8;}
    .ed-lead{font-size:15px!important;font-weight:700;color:#162638!important;margin-bottom:4px!important;}
    .ed-sub{font-size:12px!important;color:#5f7280!important;}
    .infogrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}
    .infocard b{display:block;font-size:12px;color:#162638;margin-bottom:4px;}
    .infocard span{font-size:11.5px;color:#4a5d70;line-height:1.45;display:block;}
    .variant-editorial .pagefooter{background:transparent;color:#41566b;border-top:1px solid rgba(10,22,40,.12);}
    .variant-editorial .fbrand{color:#162638;}
    .variant-editorial .flinks a{color:#0e7fa8;}
    @media (max-width:680px){
      .hero--split,.aboutgrid,.infogrid{grid-template-columns:1fr;}
    }
    /* ===== FINAL POLISH (additive — never removes a theme rule) ===== */
    .wrap{isolation:isolate;}
    .hero{box-shadow:0 18px 40px rgba(10,22,40,.14);}
    .hero h2{letter-spacing:-.5px;line-height:1.1;}
    .section{padding:16px 20px 12px;}
    .section + .section{border-top:1px solid rgba(10,22,40,.06);}
    .slabel{letter-spacing:2.4px;opacity:.9;}
    .tcard,.reviewcard,.aboutcopy,.abouthighlight,.aboutlist,.infocard{
      transition:transform .22s ease,box-shadow .22s ease;
      box-shadow:0 8px 20px rgba(10,22,40,.08);}
    .tcard:hover,.reviewcard:hover{transform:translateY(-3px);box-shadow:0 14px 28px rgba(10,22,40,.12);}
    .cta:hover{transform:translateY(-2px) scale(1.01);box-shadow:0 18px 34px rgba(13,59,102,.32);}
    .cta2:hover{background:#fff3d8;}
    .menurow{padding:9px 2px;border-bottom:1px solid rgba(10,22,40,.06);}
    .pagefooter{padding-top:8px;}
    a:focus-visible,button:focus-visible{outline:3px solid #7fe9ff;outline-offset:3px;border-radius:8px;}
    @media (max-width:520px){
      .hero{padding:22px 16px 26px;}
      .section{padding:14px 16px 10px;}
      .cta,.cta2,.promo,.qrrow{margin-left:12px;margin-right:12px;width:calc(100% - 24px);box-sizing:border-box;}
      .hero h2{font-size:21px;}
    }
    /* ===== EXTRA POLISH (additive only) ===== */
    .hero h2{animation:heroRise .6s cubic-bezier(.22,1,.36,1) both;}
    @keyframes heroRise{from{opacity:0;transform:translateY(10px);}to{opacity:1;transform:none;}}
    .reveal.in:nth-child(2n){transition-delay:.05s;}
    .reveal.in:nth-child(3n){transition-delay:.1s;}
    .menurow{border-radius:8px;transition:background .2s ease,padding .2s ease;}
    .menurow:hover{background:rgba(10,127,168,.07);padding-left:8px;padding-right:8px;}
    .readbar{box-shadow:0 0 10px rgba(127,233,255,.6);}
    @media (prefers-reduced-motion:reduce){
      .hero h2{animation:none!important;}
      .reveal.in{transition-delay:0s!important;}
    }
  `;
/* ============ TAKE-HOME BADGE (shared canvas) ============
   One drawing routine serves two places: the kiosk SAVE BADGE button in app.js,
   and the published page on the phone (the source is embedded verbatim there).
   Nothing is stored — the PNG is made in the browser at the moment of the tap. */
function buildBadgeCanvas(opts, done) {
  opts = opts || {};
  const chosen = ["crest", "ribbon", "modern", "seal", "shield"];
  const style = chosen.indexOf(opts.style) > -1 ? opts.style : "crest";
  const name = String(opts.name || "Your Business").slice(0, 32);
  const logo = opts.logo || "bells-logo.png";
  const cv = document.createElement("canvas");
  cv.width = 760;
  cv.height = 420;
  const x = cv.getContext("2d");
  const modern = style === "modern";
  const seal = style === "seal";
  const shield = style === "shield";
  const ribbon = style === "ribbon";
  const ink = "#0b2033";
  const line = ribbon ? "#e8a93c" : modern || seal ? "#5fd8d3" : "#7fe9ff";
  const cx = 380, cy = 210, W = 760, H = 420;
  const poly = (pts, fill, stroke, lw) => {
    x.beginPath();
    pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
    x.closePath();
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 4; x.stroke(); }
  };
  const inner = (pts) => pts.map((p) => [cx + (p[0] - cx) * 0.94, cy + (p[1] - cy) * 0.94]);
  const crest = [[106,0],[654,0],[760,59],[760,361],[654,420],[106,420],[0,361],[0,59]];
  const hex = [[190,0],[570,0],[760,210],[570,420],[190,420],[0,210]];
  /* Any canvas API that is missing on an older iOS Safari must not stop the
     callback — the badge still needs to render, even in its simple form. */
  try {
    if (style === "crest") {
      poly(crest, "#7fe9ff");
      poly(inner(crest), "#f2fbff");
    } else if (modern) {
      poly(hex, "#5fd8d3");
      poly(inner(hex), "#eaf9ff");
    } else if (ribbon) {
      poly([[280,330],[328,330],[328,420],[304,392],[280,420]], "#e8a93c");
      poly([[432,330],[480,330],[480,420],[456,392],[432,420]], "#e8a93c");
      x.beginPath();
      x.arc(cx, cy, 190, 0, 7);
      x.fillStyle = "#fff3d8";
      x.fill();
      x.strokeStyle = "#e8a93c";
      x.lineWidth = 10;
      x.stroke();
    } else if (seal) {
      x.beginPath();
      x.arc(cx, cy, 196, 0, 7);
      x.fillStyle = "#ffffff";
      x.fill();
      x.strokeStyle = "#0a7fa8";
      x.lineWidth = 10;
      x.stroke();
      if (typeof x.setLineDash === "function") x.setLineDash([8, 8]);
      x.beginPath();
      x.arc(cx, cy, 176, 0, 7);
      x.lineWidth = 2;
      x.stroke();
      if (typeof x.setLineDash === "function") x.setLineDash([]);
      x.beginPath();
      x.arc(cx, cy, 160, 0, 7);
      x.globalAlpha = 0.35;
      x.stroke();
      x.globalAlpha = 1;
    } else if (shield) {
      const sh = [[380,18],[730,86],[730,285],[380,410],[30,285],[30,86]];
      poly(sh, "#eaf7ff", "#7fe9ff", 10);
      poly(inner(sh), null, "#7fe9ff", 2);
    }
  } catch (_) {}
  const draw = (img) => {
    const compact = seal || shield || ribbon;
    try {
      if (img) {
        x.drawImage(img, 320, compact ? 68 : 42, 120, compact ? 105 : 120);
      } else {
        x.fillStyle = line;
        x.font = "900 64px Segoe UI";
        x.textAlign = "center";
        x.fillText("B", 380, compact ? 140 : 130);
      }
      x.textAlign = "center";
      x.fillStyle = ink;
      x.font = "900 13px Segoe UI";
      x.fillText("BELLS · BUILD LAH!", 380, compact ? 192 : 190);
      x.font = `900 ${compact ? 26 : 34}px Segoe UI`;
      x.fillText("WEBPAGE BUILDER", 380, compact ? 235 : 245);
      x.font = `800 ${compact ? 15 : 19}px Segoe UI`;
      x.fillText(name, 380, compact ? 268 : 285);
      /* Keep the last line clear of the narrow bottom of a circle/shield. */
      x.font = `700 ${compact ? 9 : 10}px Segoe UI`;
      x.fillText(
        compact ? "COMPLETION BADGE · BUILT LIVE" : "COMPLETION BADGE · AI-GENERATED · BUILT LIVE",
        380,
        compact ? 310 : 360,
      );
    } catch (_) {}
    done(cv);
  };
  let painted = false;
  const finish = (img) => {
    if (painted) return;
    painted = true;
    draw(img);
  };
  const im = new Image();
  im.onload = () => finish(im);
  im.onerror = () => finish(null);
  im.src = logo;
  /* iOS can stall on a large data-URI image — draw the fallback anyway. */
  setTimeout(() => finish(null), 1200);
}

/* Badge block appended to the END of a published page, so a phone can save it. */
const BADGE_PAGE_CSS = `
.livecopy{margin:18px auto;padding:11px 14px;background:rgba(255,255,255,.82);
  border:1px solid #d6e6f1;border-radius:12px;text-align:center;font-size:12px;
  line-height:1.6;color:#0a7fa8;}
.takebadge{margin:34px auto 24px;max-width:560px;padding:20px;text-align:center;
  background:rgba(255,255,255,.92);border:2px solid #d6e6f1;border-radius:18px;
  box-shadow:0 10px 30px rgba(7,20,38,.10);}
.takebadge .tb-kicker{font-size:10px;letter-spacing:3px;font-weight:800;color:#0a7fa8;}
.takebadge h2{font-size:20px;margin:8px 0 12px;color:#071426;}
.takebadge .tb-styles{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:4px 0 12px;}
.takebadge .tb-styles,.takebadge .tb-btn{position:relative;z-index:2;}
.takebadge .tb-style,.takebadge .tb-btn{touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;}
.takebadge .tb-style{padding:6px 12px;border-radius:999px;border:2px solid #0a7fa8;
  background:#fff;color:#0a7fa8;font-size:11px;font-weight:800;cursor:pointer;font-family:inherit;}
.takebadge .tb-style.on{background:#0a7fa8;color:#fff;}
@media (max-width:520px){
  .takebadge .tb-style{padding:5px 9px;font-size:10.5px;}
  .takebadge .tb-styles{gap:4px;}
}
.takebadge .tb-preview{display:inline-block;padding:10px;background:#f2fbff;border-radius:14px;}
.takebadge #tbPng{display:block;width:100%;max-width:420px;height:auto;border-radius:8px;}
.takebadge .tb-preview img{transition:transform .3s cubic-bezier(.22,1,.36,1);}
.takebadge .tb-preview:hover img{transform:scale(1.03) rotate(-1deg);}
/* Completion pop — the hosted version of the reveal screen's party feel. */
.takebadge{position:relative;overflow:hidden;}
.takebadge .tb-stamp{display:inline-block;margin:0 0 6px;padding:4px 12px;border-radius:999px;
  background:#e6f8ff;color:#0a7fa8;font-size:9px;font-weight:900;letter-spacing:1px;
  opacity:0;transform:scale(.8) rotate(-6deg);}
.takebadge.seen .tb-stamp{animation:stampPop .5s cubic-bezier(.2,1.4,.4,1) .1s both;}
@keyframes stampPop{to{opacity:1;transform:scale(1) rotate(-3deg);}}
.takebadge .tb-confetti{position:absolute;inset:0;pointer-events:none;overflow:hidden;}
.takebadge .tb-confetti i{position:absolute;top:-14px;left:var(--x);width:7px;height:11px;border-radius:2px;
  background:var(--c);opacity:0;animation:confettiFall 1.1s ease-out var(--d) both;}
@keyframes confettiFall{
  0%{opacity:0;transform:translateY(-10px) rotate(0);}
  20%{opacity:1;}
  100%{opacity:0;transform:translateY(230px) rotate(420deg);}
}
@media (prefers-reduced-motion:reduce){
  .takebadge .tb-confetti{display:none;}
  .takebadge.seen .tb-stamp{animation:none;opacity:1;transform:none;}
}
/* User-tapped download — iOS requires a real gesture, not an auto-trigger.
   Chosen option: bottom-right circular button (option 12). */
.dl-fab{position:fixed;right:16px;bottom:16px;z-index:60;width:52px;height:52px;border-radius:50%;
  background:#0a7fa8;color:#fff;display:flex;align-items:center;justify-content:center;
  font-size:22px;text-decoration:none;box-shadow:0 8px 20px rgba(7,20,38,.35);
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;}
.takebadge .tb-btn{display:inline-block;margin-top:14px;padding:12px 22px;border-radius:999px;
  background:#0a7fa8;color:#fff;font-weight:800;font-size:14px;text-decoration:none;}
.takebadge .tb-more{margin-top:10px;}
.takebadge .tb-more a{display:inline-block;padding:9px 18px;border-radius:999px;
  border:2px solid #c98a17;color:#8a5a00;background:#fff8e6;font-weight:800;font-size:12.5px;text-decoration:none;}
.takebadge .tb-hint{font-size:11px;color:#5f7285;line-height:1.5;margin:10px 0 0;}
`;
function badgeSectionHTML(opts) {
  const name = esc(String(opts.name || "Your Business"));
  const current = String(opts.style || "crest");
  const styles = ["crest", "ribbon", "modern", "seal", "shield"];
  const buttons = styles
    .map(
      (s) =>
        `<button type="button" class="tb-style${s === current ? " on" : ""}" data-style="${s}">${s.toUpperCase()}</button>`,
    )
    .join("");
  return (
    `<div class="takebadge" id="takeBadge">` +
    `<div class="tb-kicker">YOUR SOUVENIR · KEEP IT</div>` +
    `<div class="tb-stamp" id="tbStamp">✓ BUILT LIVE IN 2 MINUTES</div>` +
    `<div class="tb-confetti" id="tbConfetti">` +
      `<i style="--x:22%;--c:#7fe9ff;--d:.05s"></i><i style="--x:36%;--c:#ffd25e;--d:.15s"></i>` +
      `<i style="--x:50%;--c:#5fd8d3;--d:.1s"></i><i style="--x:64%;--c:#7fe9ff;--d:.22s"></i>` +
      `<i style="--x:78%;--c:#ffd25e;--d:.08s"></i><i style="--x:88%;--c:#5fd8d3;--d:.18s"></i>` +
    `</div>` +
    `<h2>🎓 YOUR BUILDER BADGE</h2>` +
    `<p class="tb-hint">Built by ${name} in 2 minutes at the BUILD LAH! kiosk.</p>` +
    `<div class="tb-styles" id="tbStyles">${buttons}</div>` +
    `<p class="tb-hint">Pick a shape, then save it. The badge is made on your phone.</p>` +
    `<div class="tb-preview"><img id="tbPng" src="${opts.badgeData || ""}" alt="Your BUILD LAH! builder badge" /></div>` +
    `<a class="tb-btn" id="tbSave" download="build-lah-badge.png" href="${opts.badgeData || "#"}">SAVE BADGE ⬇</a>` +
    `<div class="tb-more"><a href="https://bells.sg/courses" target="_blank" rel="noopener">Know more · Click Here ↗</a></div>` +
    `<p class="tb-hint">Tap SAVE to download. On iPhone, hold the picture then “Save to Photos”.</p>` +
    `</div>` +
    `<a class="dl-fab" id="dlFab" href="?download=1" download="build-lah-page.html" title="Download this page" aria-label="Download this page">⬇</a>`
  );
}
function badgeScriptHTML(opts) {
  const safe = (s) => JSON.stringify(String(s)).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
  return (
    `<script>(function(){` +
    `var OPTS={name:${safe(opts.name)},style:${safe(opts.style)},logo:${safe(opts.logo || "bells-logo.png")}};` +
    `var make=${buildBadgeCanvas.toString()};` +
    `function paint(style){make({name:OPTS.name,style:style,logo:OPTS.logo},function(cv){` +
    `try{var u=cv.toDataURL("image/png");var a=document.getElementById("tbSave"),im=document.getElementById("tbPng");` +
    `if(a)a.href=u;if(im)im.src=u;}catch(e){}});}` +
    `paint(OPTS.style);` +
    `var fab=document.getElementById("dlFab");` +
    `if(fab){fab.addEventListener("click",function(){setTimeout(function(){fab.textContent="✓";fab.setAttribute("aria-label","Page saved");fab.style.background="#1b7f3b";},400);});}` +
    `var bar=document.getElementById("tbStyles");` +
    /* Direct listeners on every button — safer than delegation on iOS touch. */
    `if(bar){bar.querySelectorAll("button.tb-style").forEach(function(b){` +
    `function pick(){bar.querySelectorAll("button.tb-style").forEach(function(x){x.classList.remove("on");});` +
    `b.classList.add("on");paint(b.getAttribute("data-style"));}` +
    `b.addEventListener("click",pick);` +
    `b.addEventListener("touchend",function(e){e.preventDefault();pick();});});}` +
    `var badge=document.getElementById("takeBadge"),cta=document.getElementById("stickycta");` +
    `if(badge&&cta&&window.IntersectionObserver){var io=new IntersectionObserver(function(es){` +
    `if(es[0].isIntersecting){cta.style.display="none";badge.classList.add("seen");}` +
    `else cta.style.display="";},{threshold:.1});io.observe(badge);}` +
    /* iOS in-app browsers may never fire the observer — show the stamp anyway. */
    /* Hide the floating CTA too — it can cover the badge buttons on iOS. */
    `if(badge){setTimeout(function(){badge.classList.add("seen");var c=document.getElementById("stickycta");if(c)c.style.display="none";},1200);}` +
    `})();<\/script>`
  );
}

/* Wrap the rendered sections in a complete HTML document, with the template
   and palette skins inlined. Used for the "open full page" tab. */
function fullPageHTML(js, isSample, opts) {
  opts = opts || {};
  const published = !!opts.published;
  const b = pageBits(js, isSample);
  const badgeOpts = {
    name: js.business_name || js.business_type || (isSample ? "Sample Kopitiam" : "Your Business"),
    style: opts.style || "crest",
    logo: opts.logoData || "bells-logo.png",
    badgeData: opts.badgeData || "",
  };
  /* Hosted copy states its 30-day life. The local preview has no URL at all,
     so it never shows a fake scanner — the footer keeps "nothing stored". */
  const qr = published
    ? `<div class="livecopy"><b>✅ LIVE COPY · VALID 30 DAYS</b><br />Save the badge below, or share this page link with anyone you like.</div>`
    : `<div class="qrrow"><p><b>LOCAL PREVIEW:</b> this copy stays on the kiosk. Scan the code on the reveal screen to open the live page on your phone.</p></div>`;
  const footer = published ? b.footer.replace("nothing stored", "live copy · kept 30 days") : b.footer;
  const menu = b.menuHead.replace(
    `<div class="${b.box}"></div>`,
    `<div class="${b.box}">${b.rows.join("")}</div>`,
  );
  const sec = {
    nav: b.nav,
    ticker: b.ticker,
    hero: b.hero,
    about: b.about,
    info: b.info,
    chips: b.chips,
    stats: b.stats,
    features: b.features,
    menu,
    reviews: b.reviews,
    faq: b.faq,
    promo: b.promo,
    cta: b.cta,
    qr,
    footer,
    label: b.label,
  };
  const T = TEMPLATES[b.tpl];
  const S = PAGE_STYLES[b.style];
  return (
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>${esc(js.business_name || js.business_type || "Your page")} — BUILD LAH!</title>` +
    `<style>${PAGE_CSS + SHARED_UI_CSS + MOTIF_CSS + T.skin + S.skin + MOTIF_SKINS[b.motif] + (b.motif === "custom" ? customThemeCSS(js._prompt || js.business_name || "") : "") + paletteSkin(b.themeColors) + generalSkin(b.tpl) + (published ? BADGE_PAGE_CSS : "")} body{background:${S.bg};}</style></head><body>` +
    `<div class="readbar" id="readbar"></div>` +
    `<div class="wrap tpl-${b.tpl} variant-${b.variant} pstyle-${b.style} tex-${b.tex} motif-${b.motif}${b.themeColors ? " themepal" : ""}">` +
    b.order
      .map((k) => (!sec[k] ? "" : k === "nav" ? sec[k] : `<div class="reveal">${sec[k]}</div>`))
      .join("") +
    `</div>` +
    `<a class="stickycta" id="stickycta" href="#contact">💬 ${T.cta} NOW</a>` +
    `<script>(function(){var bar=document.getElementById("readbar"),cta=document.getElementById("stickycta");` +
    `function upd(){var h=document.documentElement.scrollHeight-window.innerHeight;` +
    `bar.style.width=(h>0?Math.min(100,Math.max(0,window.scrollY/h*100)):100)+"%";` +
    `cta.classList.toggle("show",window.scrollY>260);}` +
    `addEventListener("scroll",upd,{passive:true});addEventListener("resize",upd);upd();` +
    `if(window.IntersectionObserver){var io=new IntersectionObserver(function(es){es.forEach(function(e){` +
    `if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target);}});},{threshold:.1});` +
    `document.querySelectorAll(".reveal").forEach(function(el){io.observe(el);});}` +
    `else{document.querySelectorAll(".reveal").forEach(function(el){el.classList.add("in");});}` +
    /* Safety net: some in-app browsers never fire IntersectionObserver. */
    `setTimeout(function(){document.querySelectorAll(".reveal").forEach(function(el){el.classList.add("in");});},1200);` +
    `})();<\/script>` +
    (published ? badgeSectionHTML(badgeOpts) + badgeScriptHTML(badgeOpts) : "") +
    `</body></html>`
  );
}
/* Open the current build in a new tab as a Blob URL; revoke after a minute. */
function openFullPage() {
  if (!latestJSON) return;
  const blob = new Blob([fullPageHTML(latestJSON, wasSample)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  window.open(url, "_blank");
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
