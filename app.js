import { nanoid } from "nanoid";
import { WORDS as BASE_WORDS } from "./data.js";

const els = {
  category: document.getElementById("category"),
  customField: document.getElementById("customField"),
  customWords: document.getElementById("customWords"),
  players: document.getElementById("players"),
  impostors: document.getElementById("impostors"),
  startBtn: document.getElementById("startBtn"),
  setup: document.getElementById("setup"),
  play: document.getElementById("play"),
  roundInfo: document.getElementById("roundInfo"),
  playerTitle: document.getElementById("playerTitle"),
  revealBtn: document.getElementById("revealBtn"),
  wordBox: document.getElementById("wordBox"),
  timerBar: document.getElementById("timerBar"),
  resetBtn: document.getElementById("resetBtn"),
  impostorInfo: document.getElementById("impostorInfo"),
  impostorHelp: document.getElementById("impostorHelp"),
  splash: document.getElementById("splash"),
  startSplashBtn: document.getElementById("startSplashBtn")
};

let state = null;
let WORDS = { ...BASE_WORDS }; // local editable copy

// load saved words from localStorage if present
try {
  const saved = JSON.parse(localStorage.getItem("impostor_words_v1") || "null");
  if (saved && typeof saved === "object") WORDS = { ...WORDS, ...saved };
} catch (e) { /* ignore */ }

const pick = (arr) => {
  if (!Array.isArray(arr) || arr.length === 0) return "";
  return arr[Math.floor(Math.random() * arr.length)];
};
const randIndices = (n, k) => {
  const idxs = [...Array(n).keys()], res = [];
  for (let i = 0; i < k; i++) res.push(idxs.splice(Math.floor(Math.random() * idxs.length), 1)[0]);
  return res;
};

function validateInputs() {
  const p = Number(els.players.value);
  const imps = Number(els.impostors.value);
  els.impostors.max = Math.max(1, p - 1);
  els.impostorHelp.textContent = `Impostores: 1 hasta ${Math.max(1, p - 1)}.`;
  if (p < 5 || p > 10) return "Elige entre 5 y 10 jugadores.";
  if (imps < 1 || imps >= p) return "Los impostores deben ser al menos 1 y menos que los jugadores.";
  return null;
}

function startGame() {
  // play a brief launch animation before actually starting to avoid abrupt switch
  els.startBtn.classList.add("launching");
  setTimeout(() => {
    els.startBtn.classList.remove("launching");
    startGameNow();
  }, 420);
}

function animateSwap(hideEl, showEl) {
  // if hiding element exists and visible, animate out then hide
  if (hideEl && !hideEl.classList.contains("hidden")) {
    hideEl.classList.add("anim-out");
    hideEl.addEventListener("animationend", function onOut() {
      hideEl.classList.remove("anim-out");
      hideEl.classList.add("hidden");
      hideEl.removeEventListener("animationend", onOut);
    });
  }
  // show element with anim-in (avoid flash on mobile by keeping it invisible until animation starts)
  if (showEl) {
    // ensure it's removed from visual flow and fully invisible before revealing to prevent a momentary peek on mobile
    showEl.style.visibility = "hidden";
    showEl.style.opacity = "0";
    showEl.style.transform = "translateY(8px) scale(0.998)";
    showEl.classList.remove("hidden");
    // force layout so styles apply before animation
    void showEl.offsetHeight;
    requestAnimationFrame(() => {
      showEl.style.visibility = "";
      // clear manual starter styles so CSS animation can run, then add anim-in
      showEl.style.opacity = "";
      showEl.style.transform = "";
      showEl.classList.add("anim-in");
      showEl.addEventListener("animationend", function onIn() {
        showEl.classList.remove("anim-in");
        showEl.removeEventListener("animationend", onIn);
      });
    });
  }
}

function startGameNow() {
  const error = validateInputs();
  if (error) { alert(error); return; }

  const total = Number(els.players.value);
  const impostorCount = Number(els.impostors.value);
  const category = els.category.value;
  // determine source list; support custom textarea for 'custom' category
  let sourceList = [];
  if (category === "custom") {
    const txt = (els.customWords.value || "").split(",").map(s => s.trim()).filter(Boolean);
    sourceList = txt;
  } else {
    sourceList = (Array.isArray(WORDS[category]) && WORDS[category].length)
      ? WORDS[category]
      : (Array.isArray(BASE_WORDS[category]) ? BASE_WORDS[category] : []);
  }
  const word = pick(sourceList);
  if (!word) { alert("La categoría seleccionada no tiene palabras disponibles."); return; }
  
  const players = Array.from({ length: total }, (_, i) => ({ id: nanoid(), num: i + 1 }));
  // choose impostorCount distinct random indices using Math.floor(Math.random() * total)
  const impIdxs = new Set();
  while (impIdxs.size < impostorCount) {
    impIdxs.add(Math.floor(Math.random() * total));
  }
 
  state = { category, word, players, impIdxs, current: 0, revealed: false };

  animateSwap(els.setup, els.play);
  els.impostorInfo.textContent = `Impostores: ${impostorCount}`;
  updateUI();
}

function updateUI() {
  const total = state.players.length;
  const cur = state.current + 1;
  els.roundInfo.textContent = `Jugador ${cur} de ${total}`;
  els.playerTitle.textContent = `Turno del Jugador ${cur}`;
  els.wordBox.classList.add("hidden");
  els.timerBar.classList.add("hidden");
  els.revealBtn.disabled = false;
  state.revealed = false;
}

function revealWord() {
  if (state.revealed) return;
  state.revealed = true;
  els.revealBtn.disabled = true;

  const isImpostor = state.impIdxs.has(state.current);
  els.wordBox.textContent = isImpostor ? "IMPOSTOR" : state.word;
  // toggle visual class for impostor neon
  els.wordBox.classList.toggle("impostor", isImpostor);
  els.wordBox.classList.remove("hidden");

  // restart timer animation
  const bar = els.timerBar.querySelector(".bar");
  bar.style.animation = "none";
  void bar.offsetWidth; // reflow to restart animation
  bar.style.animation = "countdown 3s linear forwards";
  els.timerBar.classList.remove("hidden");

  state.timeoutId = setTimeout(() => {
    els.wordBox.classList.add("hidden");
    els.timerBar.classList.add("hidden");
    // auto-advance to next player or end game when timer finishes
    if (state.current < state.players.length - 1) {
      state.current++;
      updateUI();
    } else {
      alert("Fin de turnos. ¡Que comiencen las sospechas!");
      resetGame();
    }
  }, 3000);
}

function resetGame() {
  // clear pending reveal timeout and stop timer animation to avoid shortened runs
  if (state && state.timeoutId) {
    clearTimeout(state.timeoutId);
    state.timeoutId = null;
  }
  const bar = els.timerBar.querySelector(".bar");
  if (bar) bar.style.animation = "none";

  state = null;
  animateSwap(els.play, els.setup);
  els.revealBtn.disabled = false;
  els.wordBox.classList.add("hidden");
  els.timerBar.classList.add("hidden");
}

/* editor removed: words are read-only from data.js and persisted data (no runtime editing) */

els.players.addEventListener("input", validateInputs);
els.impostors.addEventListener("input", validateInputs);
els.startBtn.addEventListener("click", startGame);
els.revealBtn.addEventListener("click", revealWord);
els.resetBtn.addEventListener("click", resetGame);
els.startSplashBtn.addEventListener("click", () => {
  if (!els.splash) return;
  // animate splash out then hide
  els.splash.classList.add("anim-out");
  els.splash.addEventListener("animationend", function hideSplash() {
    els.splash.style.display = "none";
    els.splash.removeEventListener("animationend", hideSplash);
  });
});

validateInputs();

// show/hide custom textarea based on selected category
els.category.addEventListener("change", () => {
  if (els.category.value === "custom") els.customField.classList.remove("hidden");
  else els.customField.classList.add("hidden");
});