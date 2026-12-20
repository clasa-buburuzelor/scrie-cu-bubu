"use strict";

const WORDS = [
  { text: "MAMA", picture: "👩" },
  { text: "TATA", picture: "👨" },
  { text: "BUBU", picture: "🐞" },
  { text: "CASA", picture: "🏠" },
  { text: "MAR", picture: "🍎" },
  { text: "SOARE", picture: "☀️" },
  { text: "FLOARE", picture: "🌸" },
  { text: "MINGE", picture: "⚽" },
  { text: "PISICA", picture: "🐱" },
  { text: "CAINE", picture: "🐶" },
];

const SECRET_WORD = "BUBU";
const SURPRISE_DURATION_MS = 7000;
const CLEAR_ANIMATION_MS = 450;
const MAIL_CELEBRATION_MS = 3400;
const HEART_COLORS = ["#e8222b", "#ff6b81", "#f783ac", "#ff8fa3", "#d6336c"];
const SPARKLE_COLORS = ["#ffd43b", "#fff3bf", "#ffe066", "#ffffff", "#ffa8a8"];
const NEXT_WORD_DELAY_MS = 2600;

const FREE_TEXT_STORAGE_KEY = "scrie-cu-bubu.free-text";

const MASCOT_IMAGE_PATH = "img/bubu.png";

const TILE_COLORS = ["#ff6b6b", "#f08c00", "#2f9e44", "#1c7ed6", "#7048e8", "#d6336c"];
const PENTATONIC_NOTES = [523, 587, 659, 784, 880, 1047];

const HELPER_WORD = "Scrie cuvântul de pe ecran!";

const ICON_ENTER_FULLSCREEN = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>`;
const ICON_EXIT_FULLSCREEN = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>`;

const FALLBACK_BUBU_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M72 42 Q62 16 44 12 M128 42 Q138 16 156 12" stroke="#222" stroke-width="5" fill="none" stroke-linecap="round"/>
  <circle cx="44" cy="12" r="6" fill="#222"/><circle cx="156" cy="12" r="6" fill="#222"/>
  <ellipse cx="100" cy="128" rx="72" ry="66" fill="#e8222b"/>
  <path d="M100 80 V194" stroke="#222" stroke-width="4"/>
  <g fill="#222"><circle cx="62" cy="120" r="11"/><circle cx="138" cy="120" r="11"/>
  <circle cx="58" cy="160" r="9"/><circle cx="142" cy="160" r="9"/></g>
  <ellipse cx="100" cy="64" rx="50" ry="40" fill="#222"/>
  <circle cx="84" cy="58" r="13" fill="#fff"/><circle cx="116" cy="58" r="13" fill="#fff"/>
  <circle cx="86" cy="60" r="6" fill="#222"/><circle cx="114" cy="60" r="6" fill="#222"/>
  <circle cx="68" cy="78" r="6" fill="#ff8fa3"/><circle cx="132" cy="78" r="6" fill="#ff8fa3"/>
  <path d="M86 78 Q100 94 114 78" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
</svg>`;

function loadMascot(imageElement) {
  imageElement.onerror = () => {
    imageElement.onerror = null;
    imageElement.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(FALLBACK_BUBU_SVG);
  };
  imageElement.src = MASCOT_IMAGE_PATH;
}

const board = document.getElementById("board");
const helperText = document.getElementById("helperText");
const wordPicture = document.getElementById("wordPicture");
const surprise = document.getElementById("surprise");
const soundButton = document.getElementById("soundButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const clearButton = document.getElementById("clearButton");
const clearConfirm = document.getElementById("clearConfirm");
const sendButton = document.getElementById("sendButton");
const tools = document.getElementById("tools");
const mail = document.getElementById("mail");
const mailBubu = document.getElementById("mailBubu");
const mailBubble = document.getElementById("mailBubble");
const envelope = document.getElementById("envelope");
const envelopeLetters = document.getElementById("envelopeLetters");
const freeModeButton = document.getElementById("freeModeButton");
const wordModeButton = document.getElementById("wordModeButton");

let mode = "free";
let typedText = "";
let wordIndex = 0;
let soundEnabled = false; // off by default: a quiet classroom; the button turns it on
let inputLocked = false;
let surpriseTimer = null;

let audioContext = null;

function playTone(frequency, duration = 0.15, type = "sine", delay = 0) {
  if (!soundEnabled) return;
  audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.18, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playKeySound() {
  const note = PENTATONIC_NOTES[Math.floor(Math.random() * PENTATONIC_NOTES.length)];
  playTone(note, 0.18, "triangle");
}

function playWrongSound() {
  playTone(180, 0.25, "sawtooth");
}

function playClearSound() {
  [784, 659, 523, 392].forEach((note, i) => playTone(note, 0.12, "triangle", i * 0.07));
}

function playSweep(fromFrequency, toFrequency, duration, delay = 0) {
  if (!soundEnabled) return;
  audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
  const start = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(fromFrequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(toFrequency, start + duration);
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playCelebrationSound() {
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((note, i) => playTone(note, 0.22, "triangle", i * 0.11));
}

function createTile(character, index, extraClass = "") {
  const tile = document.createElement("div");
  tile.className = "tile " + extraClass;
  tile.style.setProperty("--tile-color", TILE_COLORS[index % TILE_COLORS.length]);

  if (character === "\n") {
    tile.classList.add("line-break");
  } else if (character === " ") {
    tile.classList.add("space");
  } else {
    tile.textContent = character;
  }
  return tile;
}

function renderBoard() {
  board.replaceChildren();
  board.classList.toggle("writing", mode === "free");

  if (mode === "free") {
    saveFreeText();
    sendButton.disabled = !/[\p{L}\p{N}]/u.test(typedText); // nothing to send yet
    renderFreeText();
    board.scrollTop = board.scrollHeight; // always follow the newest letter
    return;
  }

  const target = WORDS[wordIndex].text;
  [...target].forEach((character, index) => {
    const isTyped = index < typedText.length;
    const isNext = index === typedText.length;
    const classes = isTyped ? (index === typedText.length - 1 ? "new" : "") : "empty" + (isNext ? " next" : "");
    board.append(createTile(character, index, classes));
  });
}

// The free text is kept on this computer, so a refresh or a mode switch does not lose it
function saveFreeText() {
  try {
    localStorage.setItem(FREE_TEXT_STORAGE_KEY, typedText);
  } catch {
    // storage unavailable (private window): the game still works, just without saving
  }
}

function loadFreeText() {
  try {
    return localStorage.getItem(FREE_TEXT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

// Letters of one word sit in a group, so a word is never split across two lines
function renderFreeText() {
  let word = null;
  [...typedText].forEach((character, index) => {
    const isNewest = index === typedText.length - 1;
    const tile = createTile(character, index, isNewest ? "new" : "");
    if (character === "\n") {
      board.append(tile);
      word = null;
      return;
    }
    if (!word) {
      word = document.createElement("span");
      word.className = "word";
      board.append(word);
    }
    word.append(tile);
    if (character === " ") word = null; // the space stays at the end of its word
  });

  // The blinking cursor shows where the next letter will appear; inside a word it stays with it
  const cursor = createTile("", typedText.length, "cursor");
  (word || board).append(cursor);
}

function setMode(newMode) {
  mode = newMode;
  typedText = mode === "free" ? loadFreeText() : "";
  inputLocked = false;
  freeModeButton.classList.toggle("active", mode === "free");
  tools.classList.toggle("hidden", mode !== "free");
  wordModeButton.classList.toggle("active", mode === "word");
  wordPicture.classList.toggle("hidden", mode !== "word");
  helperText.classList.toggle("hidden", mode !== "word");
  helperText.textContent = HELPER_WORD;
  showWord();
}

// Before wiping, ask with two big picture buttons (check / cross) that even non-readers understand
function askToClear() {
  if (mode !== "free" || inputLocked || typedText === "") return;
  inputLocked = true;
  clearConfirm.classList.remove("hidden");
  playTone(659, 0.15, "triangle");
}

function closeClearConfirm(shouldClear) {
  if (clearConfirm.classList.contains("hidden")) return;
  clearConfirm.classList.add("hidden");
  inputLocked = false;
  if (shouldClear) clearFreeText();
}

// ---------- Letter to Bubu ----------
// The letters fly into an envelope, the envelope grows wings and flies to Bubu, Bubu celebrates

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const randomBetween = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function centerOf(element) {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function makeIcon(symbolId, className, color, size) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", className);
  svg.style.color = color;
  svg.style.width = svg.style.height = size + "px";
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#" + symbolId);
  svg.append(use);
  return svg;
}

// Small icon placed with its center on (x, y), animated, then removed
function burstIcon(symbolId, color, size, x, y, keyframes, options) {
  const icon = makeIcon(symbolId, "mail-particle", color, size);
  icon.style.left = x - size / 2 + "px";
  icon.style.top = y - size / 2 + "px";
  mail.append(icon);
  icon.animate(keyframes, options).finished.then(() => icon.remove());
}

function resetMail() {
  [mail, mailBubu, mailBubble, envelope].forEach((element) => element.getAnimations().forEach((animation) => animation.cancel()));
  mail.querySelectorAll(".mail-particle").forEach((particle) => particle.remove());
  envelopeLetters.replaceChildren();
  envelope.classList.remove("sealed", "flying");
  envelope.style.visibility = "";
  mailBubble.classList.remove("show");
}

async function flyLettersIntoEnvelope() {
  const boardRect = board.getBoundingClientRect();
  const envelopeRect = envelope.getBoundingClientRect();
  const tileScale = getComputedStyle(board).getPropertyValue("--tile-scale") || "1";
  // Only the letters the child can see on the board fly; the rest are already "inside"
  const tiles = [...board.querySelectorAll(".tile:not(.cursor):not(.space):not(.line-break)")].filter((tile) => {
    const rect = tile.getBoundingClientRect();
    return rect.bottom > boardRect.top && rect.top < boardRect.bottom;
  });
  const step = Math.min(90, 1300 / Math.max(tiles.length, 1));
  const mouth = { x: envelopeRect.width / 2, y: envelopeRect.height * 0.55 };

  const flights = tiles.map((tile, index) => {
    const rect = tile.getBoundingClientRect();
    const flyer = tile.cloneNode(true);
    flyer.classList.remove("new");
    flyer.classList.add("flying-letter");
    flyer.style.setProperty("--tile-scale", tileScale);
    flyer.style.left = rect.left - envelopeRect.left + "px";
    flyer.style.top = rect.top - envelopeRect.top + "px";
    flyer.style.width = rect.width + "px";
    flyer.style.height = rect.height + "px";
    envelopeLetters.append(flyer);
    tile.style.visibility = "hidden";

    const dx = mouth.x - (rect.left - envelopeRect.left + rect.width / 2);
    const dy = mouth.y - (rect.top - envelopeRect.top + rect.height / 2);
    const spin = randomBetween(-40, 40);
    const delay = index * step;
    setTimeout(() => playTone(PENTATONIC_NOTES[index % PENTATONIC_NOTES.length], 0.12, "triangle"), delay + 450);
    return flyer.animate(
      [
        { transform: "translate(0, 0) rotate(0deg) scale(1)" },
        { transform: `translate(0, -18px) rotate(${-spin / 3}deg) scale(1.12)`, offset: 0.15 },
        { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 140}px) rotate(${spin}deg) scale(0.75)`, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy + 40}px) rotate(${spin * 2}deg) scale(0.3)` },
      ],
      { duration: 850, delay, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "forwards" },
    ).finished;
  });

  await Promise.all(flights);
  envelopeLetters.replaceChildren();
}

async function flyEnvelopeToBubu() {
  const from = centerOf(envelope);
  const to = centerOf(mailBubu);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  envelope.classList.add("flying");
  playSweep(300, 1200, 1.3);

  const sparkles = setInterval(() => {
    const { x, y } = centerOf(envelope);
    const size = randomBetween(14, 30);
    burstIcon("star", pick(SPARKLE_COLORS), size, x + randomBetween(-30, 30), y + randomBetween(-20, 20),
      [{ transform: "scale(1) rotate(0deg)", opacity: 1 }, { transform: `translateY(${randomBetween(20, 60)}px) scale(0) rotate(180deg)`, opacity: 0 }],
      { duration: 800, easing: "ease-out" });
  }, 45);

  await envelope.animate(
    [
      { transform: "translate(0, 0) rotate(0deg) scale(1)" },
      { transform: "translate(0, -30px) rotate(-6deg) scale(1.05)", offset: 0.15 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 220}px) rotate(10deg) scale(0.8)`, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) rotate(-12deg) scale(0.2)` },
    ],
    { duration: 1500, easing: "ease-in-out", fill: "forwards" },
  ).finished;

  clearInterval(sparkles);
  envelope.style.visibility = "hidden";
}

function celebrateWithBubu() {
  playCelebrationSound();
  mailBubu.animate(
    [
      { transform: "translateY(0) scale(1, 1)" },
      { transform: "translateY(0) scale(1.15, 0.85)", offset: 0.15 },
      { transform: "translateY(-90px) scale(0.92, 1.1) rotate(-8deg)", offset: 0.45 },
      { transform: "translateY(0) scale(1.1, 0.9)", offset: 0.75 },
      { transform: "translateY(0) scale(1, 1)" },
    ],
    { duration: 900, iterations: 2, easing: "ease-in-out" },
  );

  const { x, y } = centerOf(mailBubu);
  for (let i = 0; i < 18; i++) {
    const size = randomBetween(26, 56);
    burstIcon("heart", pick(HEART_COLORS), size, x + randomBetween(-30, 30), y,
      [
        { transform: "translate(0, 0) scale(0.2)", opacity: 1 },
        { transform: `translate(${randomBetween(-260, 120)}px, ${randomBetween(-380, -140)}px) scale(1) rotate(${randomBetween(-30, 30)}deg)`, opacity: 1, offset: 0.7 },
        { transform: `translate(${randomBetween(-300, 140)}px, ${randomBetween(-440, -200)}px) scale(0.8)`, opacity: 0 },
      ],
      { duration: randomBetween(1400, 2200), delay: i * 60, easing: "cubic-bezier(0.2, 0.8, 0.4, 1)" });
  }

  mailBubble.classList.add("show");
  launchConfetti(110);
  setTimeout(() => launchConfetti(70), 900);
}

async function sendLetterToBubu() {
  if (mode !== "free" || inputLocked || sendButton.disabled) return;
  inputLocked = true;
  resetMail();
  mail.classList.remove("hidden");
  document.body.classList.add("mail-open");

  // 1. Bubu comes in from the side and an open envelope appears
  mailBubu.animate([{ transform: "translateX(140%) rotate(20deg)" }, { transform: "translateX(0) rotate(0deg)" }],
    { duration: 800, easing: "cubic-bezier(0.3, 1.4, 0.5, 1)" });
  playSweep(500, 900, 0.3);
  await envelope.animate([{ transform: "scale(0) rotate(-20deg)" }, { transform: "scale(1) rotate(0deg)" }],
    { duration: 500, easing: "cubic-bezier(0.3, 1.6, 0.5, 1)" }).finished;

  // 2. Every letter jumps from the paper into the envelope
  await flyLettersIntoEnvelope();

  // 3. The flap closes and a heart seals the letter; the paper is now empty
  envelope.classList.add("sealed");
  playTone(440, 0.12, "triangle", 0.2);
  playTone(880, 0.18, "triangle", 0.45);
  typedText = "";
  renderBoard();
  await sleep(800);

  // 4. The envelope grows wings and flies to Bubu
  await flyEnvelopeToBubu();

  // 5. Bubu catches it and celebrates; a click ends the party early
  celebrateWithBubu();
  await Promise.race([sleep(MAIL_CELEBRATION_MS), new Promise((resolve) => (mail.onclick = resolve))]);
  mail.onclick = null;

  await mail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: "forwards" }).finished;
  mail.classList.add("hidden");
  document.body.classList.remove("mail-open");
  resetMail();
  inputLocked = false;
}

// The sponge wipes the whole board at once: the letters spin away, then a fresh page
function clearFreeText() {
  if (mode !== "free" || inputLocked || typedText === "") return;
  inputLocked = true;
  playClearSound();
  board.classList.add("clearing");
  setTimeout(() => {
    board.classList.remove("clearing");
    typedText = "";
    inputLocked = false;
    renderBoard();
  }, CLEAR_ANIMATION_MS);
}

function showWord() {
  if (mode === "word") wordPicture.textContent = WORDS[wordIndex].picture;
  renderBoard();
}

function goToNextWord() {
  wordIndex = (wordIndex + 1) % WORDS.length;
  typedText = "";
  inputLocked = false;
  showWord();
}

function handleKey(key) {
  if (inputLocked) return;

  if (key === "Backspace") {
    typedText = typedText.slice(0, -1);
    renderBoard();
    return;
  }

  if (key === "Enter" && mode === "free") {
    if (typedText.length > 0 && !typedText.endsWith("\n")) {
      typedText += "\n";
      renderBoard();
    }
    return;
  }

  if (key === " " && mode === "free") {
    if (typedText.length > 0 && !typedText.endsWith(" ") && !typedText.endsWith("\n")) {
      typedText += " ";
      renderBoard();
    }
    return;
  }

  // One printable character: letter, digit, punctuation mark or symbol
  if (!/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(key)) return;

  const letter = key.toUpperCase();

  if (mode === "free") {
    typedText += letter;
    playKeySound();
    renderBoard();
    return;
  }

  const target = WORDS[wordIndex].text;
  if (letter !== target[typedText.length]) {
    playWrongSound();
    board.classList.remove("shake");
    void board.offsetWidth; // restart the animation
    board.classList.add("shake");
    return;
  }

  typedText += letter;
  playKeySound();
  renderBoard();

  if (typedText === target) finishWord(target);
}

function finishWord(target) {
  inputLocked = true;
  if (target === SECRET_WORD) {
    showSurprise(() => goToNextWord());
    return;
  }
  playCelebrationSound();
  launchConfetti(110);
  setTimeout(goToNextWord, NEXT_WORD_DELAY_MS);
}

function showSurprise(onClose) {
  inputLocked = true;
  surprise.classList.remove("hidden");
  playCelebrationSound();
  launchConfetti(160);
  setTimeout(() => launchConfetti(120), 900);
  setTimeout(() => launchConfetti(120), 1800);

  const close = () => {
    clearTimeout(surpriseTimer);
    surprise.classList.add("hidden");
    surprise.onclick = null;
    inputLocked = false;
    if (onClose) onClose();
  };

  surprise.onclick = close;
  surpriseTimer = setTimeout(close, SURPRISE_DURATION_MS);
}

const canvas = document.getElementById("confettiCanvas");
const canvasContext = canvas.getContext("2d");
const CONFETTI_COLORS = ["#ff6b6b", "#ffd43b", "#69db7c", "#4dabf7", "#b197fc", "#f783ac"];
const CONFETTI_EMOJIS = ["🐞", "⭐", "🌸", "🎈", "💖"];
const EMOJI_SPRITE_SIZE = 48;
const FRAME_MS = 1000 / 60; // speeds below are "per frame at 60 fps"
let particles = [];
let animationRunning = false;
let lastConfettiTime = 0;

// Drawing an emoji from the font is slow; draw each one once on a small canvas and reuse that picture
const emojiSprites = new Map();
function getEmojiSprite(emoji) {
  if (!emojiSprites.has(emoji)) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = EMOJI_SPRITE_SIZE * 1.25;
    const context = sprite.getContext("2d");
    context.font = EMOJI_SPRITE_SIZE + "px serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(emoji, sprite.width / 2, sprite.height / 2);
    emojiSprites.set(emoji, sprite);
  }
  return emojiSprites.get(emoji);
}

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function launchConfetti(count) {
  for (let i = 0; i < count; i++) {
    const isEmoji = Math.random() < 0.18;
    particles.push({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      speedX: (Math.random() - 0.5) * 4,
      speedY: 2 + Math.random() * 4,
      size: isEmoji ? 26 + Math.random() * 16 : 8 + Math.random() * 8,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.25,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      sprite: isEmoji ? getEmojiSprite(CONFETTI_EMOJIS[Math.floor(Math.random() * CONFETTI_EMOJIS.length)]) : null,
    });
  }
  if (!animationRunning) {
    animationRunning = true;
    lastConfettiTime = performance.now();
    requestAnimationFrame(drawConfetti);
  }
}

function drawConfetti(now) {
  // Move by the time that really passed, so a slow frame does not make the confetti jump or crawl
  const steps = Math.min((now - lastConfettiTime) / FRAME_MS, 3);
  lastConfettiTime = now;

  canvasContext.setTransform(1, 0, 0, 1, 0, 0);
  canvasContext.clearRect(0, 0, canvas.width, canvas.height);
  particles = particles.filter((particle) => particle.y < canvas.height + 40);

  for (const particle of particles) {
    particle.x += particle.speedX * steps;
    particle.y += particle.speedY * steps;
    particle.rotation += particle.spin * steps;
    const cos = Math.cos(particle.rotation);
    const sin = Math.sin(particle.rotation);
    canvasContext.setTransform(cos, sin, -sin, cos, particle.x, particle.y);
    if (particle.sprite) {
      const drawSize = particle.size * 1.25; // the sprite has a margin around the emoji
      canvasContext.drawImage(particle.sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    } else {
      canvasContext.fillStyle = particle.color;
      canvasContext.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
    }
  }
  canvasContext.setTransform(1, 0, 0, 1, 0, 0);

  if (particles.length > 0) {
    requestAnimationFrame(drawConfetti);
  } else {
    animationRunning = false;
    canvasContext.clearRect(0, 0, canvas.width, canvas.height);
  }
}

document.addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === " " || event.key === "Backspace" || event.key === "Enter") event.preventDefault();
  if (event.repeat && event.key !== "Backspace") return;
  if (event.key === "Escape") closeClearConfirm(false);
  handleKey(event.key);
});

soundButton.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundButton.textContent = soundEnabled ? "🔊" : "🔇";
});
// Full screen hides the browser bar and tabs, so children are less likely to leave the game by accident
function updateFullscreenButton() {
  const isFullscreen = Boolean(document.fullscreenElement);
  fullscreenButton.innerHTML = isFullscreen ? ICON_EXIT_FULLSCREEN : ICON_ENTER_FULLSCREEN;
  fullscreenButton.setAttribute("aria-label", isFullscreen ? "Ieși din ecran întreg" : "Ecran întreg");
}

if (document.fullscreenEnabled) {
  fullscreenButton.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  updateFullscreenButton();
} else {
  fullscreenButton.classList.add("hidden"); // e.g. iPhone Safari has no full screen for pages
}

clearButton.addEventListener("click", askToClear);
sendButton.addEventListener("click", sendLetterToBubu);
document.getElementById("confirmYesButton").addEventListener("click", () => closeClearConfirm(true));
document.getElementById("confirmNoButton").addEventListener("click", () => closeClearConfirm(false));
clearConfirm.addEventListener("click", (event) => {
  if (event.target === clearConfirm) closeClearConfirm(false); // a click beside the card keeps the text
});
freeModeButton.addEventListener("click", () => setMode("free"));
wordModeButton.addEventListener("click", () => setMode("word"));
// A clicked button must not keep the focus: the next Space or Enter would press it again
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) button.blur();
});
window.addEventListener("resize", resizeCanvas);

loadMascot(document.getElementById("mascotSmall"));
loadMascot(document.getElementById("bubuImage"));
loadMascot(mailBubu);
resizeCanvas();
setMode("free");
