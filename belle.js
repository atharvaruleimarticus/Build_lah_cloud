/* ============================================================================
   BUILD LAH! — belle.js
   Belle is the kiosk host: the supplied anime cyber-mage artwork, the spoken
   voice. Everything here runs offline.

   RESPONSIBILITIES
   1. Character — mount the hand-cleaned reference artwork in each screen slot
                  (her helmet already carries the official hexagon crest), a
                  stage, name tag and the stable DOM hooks the harness
                  asserts. Five poses (wave / listen / think / write / cheer)
                  and all idle motion are CSS on the mounted art; no script
                  touches pixels.
   2. Voice     — speak short lines with the browser's built-in text-to-speech.
                  While talking, the mouth pulses and a warm halo rings the body.

   PUBLIC API (used by app.js)
     belle(pose, size)  -> HTML string for a character host element
     pose(id, pose, size) -> mount/replace the character inside #id
     bellePeek(on)      -> lean the chat character out of its corner, or settle back
     speak(text)        -> say a line in Belle's voice
     speakLine(id,t) -> play voice/wav/<id>.wav offline, else voice/mp3, else TTS
     rebump(el)         -> restart the CSS "pop" animation on an element
     mouthStop()        -> stop the talking state, clear timers

   ASSETS
     belle-reference.png — the team's supplied Belle artwork, cleaned locally
                      (white background + title removed, alpha preserved).
                      Bundled locally; no CDN, no runtime image processing.
     bells-logo.png — the official BELLS logo supplied by the team. Kept as a
                      hidden DOM hook on the character (img.belle-logo); not
                      painted on her forehead. Never modified.
   ============================================================================ */

/* ============ 1. CHARACTER: markup, mounting, poses ============ */

/* Screen-reader labels — the character is decorative but still announced politely. */
const BELLE_LABEL = {
  wave: "Belle waves hello",
  listen: "Belle listens",
  think: "Belle thinks",
  write: "Belle builds your page",
  cheer: "Belle celebrates",
};

/* Shared talking state. Declared here because pose() runs at boot, before the
   speech section below is evaluated; the voice-halo can then survive a remount. */
let belleTalkingOn = false;

/* Markup only. The supplied artwork is the body; the official BELLS lockup is
   a small crest on the forehead — no white card or lettering on the chest. The
   hidden face/legs nodes are kept solely as harness hooks. Spotlight, aura,
   sparks, shadow and name tag live outside the art frame. */
function belle(p, sz) {
  const pose = BELLE_LABEL[p] ? p : "wave";
  return (
    '<div class="belle-char pose-' +
    pose +
    '" data-pose="' +
    pose +
    '" role="img" aria-label="' +
    BELLE_LABEL[pose] +
    '" style="width:' +
    sz +
    "px;height:" +
    sz +
    "px;--belle-size:" +
    sz +
    'px">' +
    '<span class="belle-aura" aria-hidden="true"></span>' +
    '<span class="belle-spark s1" aria-hidden="true"></span>' +
    '<span class="belle-spark s2" aria-hidden="true"></span>' +
    '<span class="belle-spark s3" aria-hidden="true"></span>' +
    '<span class="belle-spark s4" aria-hidden="true"></span>' +
    '<span class="belle-spark s5" aria-hidden="true"></span>' +
    '<span class="belle-shadow" aria-hidden="true"></span>' +
    '<span class="belle-figure" aria-hidden="true">' +
    '<span class="belle-artbox">' +
    '<img class="belle-reference-art" src="belle-reference.png?v=41" alt="" draggable="false" />' +
    '<span class="belle-legs">' +
    '<span class="belle-leg left"><span class="belle-boot"></span></span>' +
    '<span class="belle-leg right"><span class="belle-boot"></span></span>' +
    "</span>" +
    '<span class="belle-badge">' +
    '<img class="belle-logo" src="bells-logo.png" alt="" draggable="false" />' +
    "</span>" +
    '<span class="belle-face">' +
    '<span class="belle-eye left"></span>' +
    '<span class="belle-eye right"></span>' +
    '<span class="belle-blush left"></span>' +
    '<span class="belle-blush right"></span>' +
    '<span class="belle-mouth"></span>' +
    '<span class="belle-mouth-open"></span>' +
    "</span>" +
    "</span>" +
    "</span>" +
    '<span class="belle-name" aria-hidden="true">Belle</span>' +
    '<span class="belle-greet" aria-hidden="true"></span>' +
    "</div>"
  );
}
/* Public: replace the character inside any screen slot with a new pose. */
function pose(id, p, sz) {
  const host = document.getElementById(id);
  if (!host) return;
  host.innerHTML = belle(p, sz);
  /* A reply can remount the character a beat after speak() starts; keep the
     voice-halo and corner lean attached to the fresh element. */
  if (belleTalkingOn) {
    const el = host.querySelector(".belle-char");
    if (el) el.classList.add("talking");
    bellePeek(true);
  }
}
/* Public: cheeky corner behaviour. The chat character rests slightly tucked
   into the card edge; while speaking she leans toward the visitor. */
function bellePeek(on) {
  const el = document.querySelector("#belleListen .belle-char");
  if (el) el.classList.toggle("peeking", !!on);
}
/* Public: restart the CSS "pop" animation (used when a chat bubble updates). */
function rebump(el) {
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}
/* Mount the character once per screen at boot: attract, mode, chat, build, reveal. */
pose("belleWave", "wave", 235);
pose("belleMode", "wave", 170);
pose("belleListen", "listen", 185);
pose("belleBuild", "write", 150);
pose("belleCheer", "cheer", 185);
/* One shared listener for all five slots: tapping Belle gives a short happy
   bounce, a sparkle burst and a friendly English greeting. The artwork itself
   is never transformed, so it stays pixel-sharp. */
const BELLE_GREETINGS = [
  "Hello! What are we building today?",
  "Welcome! Tell me your idea.",
  "Belle here — let's make something good!",
  "Hi! I am all ears.",
];
let belleGreetIx = 0;
document.addEventListener("pointerdown", (e) => {
  const el = e.target && e.target.closest ? e.target.closest(".belle-char") : null;
  if (!el) return;
  el.classList.remove("belle-react");
  void el.offsetWidth; /* forces the one-shot animation to restart */
  el.classList.add("belle-react");
  setTimeout(() => el.classList.remove("belle-react"), 760);
  const g = el.querySelector(".belle-greet");
  if (g) {
    g.textContent = BELLE_GREETINGS[belleGreetIx++ % BELLE_GREETINGS.length];
    g.classList.remove("show");
    void g.offsetWidth;
    g.classList.add("show");
    clearTimeout(g._hideTimer);
    g._hideTimer = setTimeout(() => g.classList.remove("show"), 1900);
  }
});

/* ============ 2. SPEECH: offline text-to-speech + voice-halo ============ */
/* Toggle the talking class on every mounted character and lean the chat Belle in. */
function belleTalking(on) {
  belleTalkingOn = !!on;
  document
    .querySelectorAll(".belle-char")
    .forEach((el) => el.classList.toggle("talking", belleTalkingOn));
  bellePeek(belleTalkingOn);
}

/* Public: stop speaking visuals and clear timers. */
function mouthStop() {
  belleTalking(false);
}

/* Public: speak one short line. Prefers a natural/English voice and falls back
   to the system default. A watchdog clears the talking state if the browser
   never fires onend (a known Chrome quirk). */
let speechGeneration = 0; /* blocks a delayed TTS start after a newer speech call */
async function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    const gen = ++speechGeneration;
    ++voiceGeneration; /* a queued recording from an earlier call must not start */
    /* Stop a local recording first — speechSynthesis.cancel() alone cannot. */
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch (_) {}
      activeAudio = null;
    }
    activeAudio = null;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const vs = speechSynthesis.getVoices();
    /* Chrome loads voices asynchronously; if none are ready yet, wait once
       for the voiceschanged event so we don't fall back to a random system
       default (which can be male or robotic on different machines). */
    let ready = vs.length > 0;
    if (!ready) {
      await new Promise((resolve) => {
        const once = () => {
          speechSynthesis.removeEventListener("voiceschanged", once);
          resolve();
        };
        speechSynthesis.addEventListener("voiceschanged", once);
        setTimeout(once, 1500); /* safety net: never hang forever */
      });
    }
    const vs2 = speechSynthesis.getVoices();
    /* Keep the spoken fallback female. This PC has no en-SG voice, and before
       Chrome loads its online voices the only English choices are Microsoft
       David / Mark (male) — so prefer a named female voice explicitly. */
    const en = (x) => /^en([-_]|$)/i.test(x.lang);
    const female = (x) => /female|zira|samantha|aria|jenny|karen|moira|serena|victoria/i.test(x.name);
    const male = (x) => /\bmale\b|david|mark|george/i.test(x.name);
    const v =
      vs2.find((x) => en(x) && (/en[-_]SG/i.test(x.lang) || /singapore/i.test(x.name))) ||
      vs2.find((x) => en(x) && /en[-_]GB/i.test(x.lang) && female(x)) ||
      vs2.find((x) => en(x) && female(x)) ||
      vs2.find((x) => en(x) && !male(x)) ||
      vs2.find((x) => en(x));
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else {
      /* No English voice at all — don't invent a lang; let the browser use its
         default rather than forcing en-SG with no voice object. */
      u.lang = "en";
    }
    u.rate = 0.96; /* slightly slower — easier to follow, more natural */
    u.pitch = 1.05; /* less high-pitched than before, still warm */
    u.volume = BELLE_VOLUME;
    belleTalking(true);
    u.onend = mouthStop;
    u.onerror = mouthStop;
    setTimeout(() => {
      if (gen === speechGeneration) speechSynthesis.speak(u);
    }, 60);
    setTimeout(
      () => {
        if (!speechSynthesis.speaking) mouthStop();
      },
      Math.min(14000, 2500 + text.length * 70),
    );
  } catch (_) {}
}
/* Optional pre-recorded line. Try voice/wav/<id>.wav, then voice/mp3/<id>.mp3,
   then fall back to browser TTS. Files are local, so the kiosk stays offline. */
const BELLE_VOLUME = 1; /* one volume knob for TTS and local recordings */
const BELLE_AUDIO_V = 207; /* bump whenever a voice/wav or voice/mp3 file is replaced */
let activeAudio = null;
let voiceGeneration = 0; /* only the newest speakLine/speak call may play */
let pendingVoice = null;
let audioUnlockBound = false;
function bindAudioUnlock() {
  if (audioUnlockBound) return;
  audioUnlockBound = true;
  const retry = () => {
    if (!pendingVoice) return;
    const p = pendingVoice;
    pendingVoice = null;
    speakLine(p.id, p.text);
  };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) =>
    document.addEventListener(ev, retry, { capture: true, once: true }),
  );
}
/* Stop every way Belle can speak: browser TTS and a playing local recording. */
function stopBelleSpeech() {
  speechGeneration++;
  voiceGeneration++;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch (_) {}
    activeAudio = null;
  }
  mouthStop();
}
function speakLine(id, text) {
  if (!id) return speak(text);
  /* A TTS call made in the last 60ms is still waiting in speak()'s timer.
     Invalidate it here, otherwise a quick tap lets old TTS talk over the
     new recording. */
  const gen = ++speechGeneration;
  const vgen = ++voiceGeneration;
  /* Never let two recordings or a recording + TTS talk at the same time. */
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch (_) {}
    activeAudio = null;
  }
  if ("speechSynthesis" in window) {
    speechSynthesis.cancel();
    /* Chrome can let an already-started utterance linger for a moment after
       cancel(). Re-cancel briefly, but only while this line is still current. */
    setTimeout(() => {
      if (gen === speechGeneration) speechSynthesis.cancel();
    }, 80);
    setTimeout(() => {
      if (gen === speechGeneration) speechSynthesis.cancel();
    }, 220);
  }
  const tryFile = (dir, ext, next) => {
    let started = false;
    const fallback = () => {
      if (!started) next();
    };
    try {
      const a = new Audio("voice/" + dir + "/" + id + ext + "?v=" + BELLE_AUDIO_V);
      activeAudio = a;
      a.volume = BELLE_VOLUME;
      a.preload = "auto";
      a.onplaying = () => {
        if (vgen !== voiceGeneration) {
          try { a.pause(); } catch (_) {}
          return;
        }
        started = true;
        belleTalking(true);
      };
      a.onended = () => {
        if (activeAudio === a) activeAudio = null;
        if (vgen === voiceGeneration) mouthStop();
      };
      a.onerror = () => {
        if (activeAudio === a) activeAudio = null;
        if (vgen === voiceGeneration) fallback();
      };
      const p = a.play();
      if (p && typeof p.catch === "function")
        p.catch((err) => {
          if (vgen !== voiceGeneration) {
            try { a.pause(); } catch (_) {}
            return;
          }
          /* Chrome can block audio before the first real tap. Keep the recording
             queued and replay it on the next gesture; only use TTS if that fails. */
          if (err && /NotAllowed/i.test(String(err))) {
            pendingVoice = { id: id, text: text };
            bindAudioUnlock();
            setTimeout(() => {
              if (pendingVoice && pendingVoice.id === id) {
                pendingVoice = null;
                fallback();
              }
            }, 1500);
          } else fallback();
        });
    } catch (_) {
      fallback();
    }
  };
  /* Normalised WAV is preferred (consistent loudness); MP3 is the fallback. */
  tryFile("wav", ".wav", () => tryFile("mp3", ".mp3", () => speak(text)));
}
if ("speechSynthesis" in window) {
  speechSynthesis.getVoices();
  speechSynthesis.onvoiceschanged = () => {};
}

