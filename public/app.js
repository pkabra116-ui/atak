const SCENES = [
  { t: "Convince Papa", who: "Your strict father", q: "Convince Papa to let you go on a college trip.", s: ["I really want to go because…", "You don't need to worry since…"] },
  { t: "Tough interviewer", who: "A job interviewer", q: "Why should we pick you over other students?", s: ["One thing I do well is…", "For example, last year I…"] },
  { t: "Late assignment", who: "Your professor", q: "Your assignment is late. Ask for two more days.", s: ["I'm sorry, the reason is…", "Could I please…"] },
  { t: "Cricket fight", who: "A friend who disagrees", q: "Defend your favourite player. Why are they the best?", s: ["For me, the best is…", "Remember the time when…"] },
  { t: "Show and tell", who: "A friend who missed it", q: "Explain the last show or movie you watched.", s: ["It's about a person who…", "The best part was when…"] }
];
const LIMITS = [60, 45, 30], NAMES = ["Say it your way", "Say it better", "Curveball"];
const app = document.getElementById("app");
const day = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const daily = Math.floor((Date.now() + 19800000) / 86400000) % SCENES.length;
let scene, take, takes, rec, urls = [];

const load = () => { try { return JSON.parse(localStorage.getItem("atak")) || {}; } catch { return {}; } };
const save = v => { try { localStorage.setItem("atak", JSON.stringify(v)); } catch {} };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return day(d); };

function stats() {
  const p = load(), live = p.last === day() || p.last === yesterday();
  document.getElementById("stats").textContent = `🔥 ${live ? p.streak : 0}  ·  Best ${p.best || 0}`;
}
function view(html) { app.innerHTML = html; stats(); scrollTo(0, 0); }
const on = (id, fn) => { document.getElementById(id).onclick = fn; };
function speak(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-IN"; u.rate = .95;
  speechSynthesis.speak(u);
}

function consent() {
  view(`<h1>Get stuck. Say it better.</h1>
  <p class="mute">Speak English in your own words. No scripts, no accent marks.</p>
  <div class="card">This prototype is for testers <b>18 or older</b>. Your audio is sent to Google's AI to be processed. We don't store it. Don't say private details.</div>
  <button id="ok">I'm 18+ and I agree</button>`);
  on("ok", () => { save({ ...load(), ok: true }); home(); });
}

function home() {
  urls.forEach(URL.revokeObjectURL); urls = [];
  view(`<div class="card"><div class="tag">Today's challenge</div><h1>${esc(SCENES[daily].t)}</h1>
  <p>${esc(SCENES[daily].q)}</p><button id="s${daily}">Start 3 takes</button></div>
  <p class="mute">Or practise another</p>
  ${SCENES.map((c, i) => i === daily ? "" : `<button class="alt" id="s${i}">${esc(c.t)}</button>`).join("")}
  <p class="mute">Friend duels and weekly leagues: coming soon.</p>`);
  SCENES.forEach((c, i) => on("s" + i, () => { scene = c; take = 0; takes = []; stage(); }));
}

const question = () => take === 2 ? takes[0].curveball : scene.q;

function stage() {
  const first = takes[0];
  view(`<div class="tag">Take ${take + 1} of 3 · ${NAMES[take]}</div>
  <div class="card"><div class="mute">${esc(scene.who)}</div><h1>${esc(question())}</h1>
  ${take === 1 ? `<p>Same message, your words. Try to use <b>“${esc(first.phrase.use)}”</b>.</p>` : ""}
  <button class="alt" id="hear">🔊 Hear the question</button></div>
  <div class="timer" id="time">${LIMITS[take]}s</div><div class="meter"><i id="lvl"></i></div>
  <button class="mic" id="mic">Tap to speak</button>
  <p class="mute" id="hint">Stuck? Describe it another way. Pausing is fine.</p>
  <button class="alt" id="quit">Leave</button>`);
  on("hear", () => speak(question()));
  on("mic", () => rec ? stop() : start());
  on("quit", () => { cancel(); home(); });
}

async function start() {
  const mic = document.getElementById("mic");
  mic.disabled = true;
  window.speechSynthesis?.cancel();
  let stream, ctx;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume();
  } catch {
    stream?.getTracks().forEach(t => t.stop());
    mic.disabled = false;
    document.getElementById("hint").textContent = "I can't use the microphone. Allow mic access in your browser, then tap again.";
    return;
  }
  if (!mic.isConnected) { stream.getTracks().forEach(t => t.stop()); ctx.close(); return; }
  const src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), chunks = [];
  const began = Date.now();
  let quietSince = began;
  node.onaudioprocess = e => {
    const d = new Float32Array(e.inputBuffer.getChannelData(0));
    chunks.push(d);
    const level = rms(d);
    document.getElementById("lvl").style.width = Math.min(100, level * 600) + "%";
    if (level > .02) quietSince = Date.now();
    else if (Date.now() - quietSince > 5000)
      document.getElementById("hint").textContent = "Try starting with: “" + scene.s[take % 2] + "”";
  };
  src.connect(node); node.connect(ctx.destination);
  const tick = setInterval(() => {
    const left = LIMITS[take] - Math.floor((Date.now() - began) / 1000);
    document.getElementById("time").textContent = Math.max(0, left) + "s";
    if (left <= 0) stop();
  }, 250);
  rec = { stream, ctx, node, chunks, tick };
  mic.disabled = false; mic.textContent = "Done"; mic.classList.add("on");
}

function cancel() {
  if (!rec) return null;
  const r = rec; rec = null;
  clearInterval(r.tick); r.node.onaudioprocess = null; r.node.disconnect();
  r.stream.getTracks().forEach(t => t.stop());
  const rate = r.ctx.sampleRate; r.ctx.close();
  return { chunks: r.chunks, rate };
}

const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / (a.length || 1));

// Pauses = gaps of 0.8s or more between the first and last voiced frames.
function measure(samples, rate) {
  const size = Math.round(rate * .05), levels = [];
  for (let i = 0; i + size <= samples.length; i += size) levels.push(rms(samples.subarray(i, i + size)));
  const sorted = [...levels].sort((a, b) => a - b);
  const noise = sorted[Math.floor(sorted.length * .1)] || 0, peak = sorted[Math.floor(sorted.length * .95)] || 0;
  const cut = Math.max(.01, noise * 2.5, peak * .12);
  const voiced = levels.map(l => l > cut), a = voiced.indexOf(true), b = voiced.lastIndexOf(true);
  let pauses = 0, gap = 0, count = 0;
  for (let i = a; i >= 0 && i <= b; i++) {
    if (voiced[i]) { if (gap >= 16) pauses++; gap = 0; count++; } else gap++;
  }
  return { voiced: count * .05, span: a < 0 ? 0 : (b - a + 1) * .05, pauses, noisy: noise > .04 && peak < noise * 2.5 };
}

function wav(samples, rate) {
  const step = rate / 16000, n = Math.floor(samples.length / step), v = new DataView(new ArrayBuffer(44 + n * 2));
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const from = Math.floor(i * step), to = Math.max(from + 1, Math.floor((i + 1) * step));
    let s = 0; for (let j = from; j < to; j++) s += samples[j];
    v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s / (to - from))) * 32767, true);
  }
  return new Blob([v], { type: "audio/wav" });
}

function stop() {
  const r = cancel();
  if (!r) return;
  const all = new Float32Array(r.chunks.reduce((n, c) => n + c.length, 0));
  r.chunks.reduce((at, c) => (all.set(c, at), at + c.length), 0);
  const m = measure(all, r.rate);
  if (m.noisy) return retry("It's too noisy to hear you well. Move somewhere quieter or hold the phone closer.");
  if (m.voiced < 3) return retry("I heard very little. Speak for a few seconds, closer to the phone.");
  send(wav(all, r.rate), m);
}

function retry(msg, again) {
  view(`<div class="card err">${esc(msg)}</div>
  ${again ? `<button id="same">Send same recording again</button>` : ""}
  <button class="alt" id="re">Record again</button><button class="alt" id="quit">Leave</button>`);
  if (again) on("same", again);
  on("re", stage); on("quit", home);
}

const base64 = blob => new Promise((ok, no) => {
  const f = new FileReader(); f.onload = () => ok(f.result.split(",")[1]); f.onerror = no; f.readAsDataURL(blob);
});

function score(m, d) {
  const words = d.transcript.trim().split(/\s+/).filter(Boolean).length;
  const wpm = Math.round(words / Math.max(m.span, 1) * 60);
  const fillers = (d.transcript.match(/\b(um+|uh+|erm|hmm+|matlab|basically|you know)\b/gi) || []).length;
  const pace = wpm < 110 ? wpm / 110 : wpm > 170 ? Math.max(.5, 170 / wpm) : 1;
  const mins = Math.max(m.span, 10) / 60;
  const fluency = Math.max(0, 100 * pace - m.pauses / mins * 4 - fillers / mins * 3);
  const clarity = Math.max(0, Math.min(100, d.clarity));
  return { words, wpm, fillers, pauses: m.pauses, total: Math.round((fluency + clarity) / 2) };
}

async function send(blob, m) {
  view(`<div class="card">Listening to you…</div>`);
  const mine = takes, at = take;
  try {
    const res = await fetch("/api/coach", {
      method: "POST", headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(55000),
      body: JSON.stringify({ audio: await base64(blob), take: at + 1, scenario: `${scene.who}. ${scene.q}`, question: question(), targetPhrase: at === 1 ? takes[0].phrase.use : "" })
    });
    const d = await res.json().catch(() => ({}));
    if (mine !== takes) return;
    if (!res.ok || d.error) throw new Error(d.error || "The coach could not respond. Please retry.");
    if (!d.transcript?.trim()) return retry("I couldn't make out words. Try a quieter place.");
    const url = URL.createObjectURL(blob); urls.push(url);
    takes[at] = { ...d, ...score(m, d), url };
    feedback();
  } catch (e) {
    retry(e.name === "TimeoutError" || e instanceof TypeError ? "Connection problem. Your recording is safe, try sending again." : e.message, () => send(blob, m));
  }
}

function feedback() {
  const t = takes[take], last = take === 2;
  view(`<div class="tag">${esc(scene.who)} says</div>
  <div class="card"><b>“${esc(t.reply)}”</b><p class="mute">Convinced: ${Number(t.conviction) || 0}%</p><div class="meter"><i style="width:${Number(t.conviction) || 0}%"></i></div></div>
  <div class="card"><div class="tag">You said</div><p>${esc(t.transcript)}</p><audio controls src="${t.url}"></audio>
  <p class="mute">${t.wpm} words/min · ${t.pauses} long pauses · ${t.fillers} fillers</p></div>
  <div class="card"><div class="tag">Your idea, clearer</div><p>${esc(t.better)}</p><button class="alt" id="hear">🔊 Hear it</button></div>
  <div class="card"><div class="tag">✅ ${esc(t.strength)}</div><p>Instead of “${esc(t.phrase.said)}”, try <b>“${esc(t.phrase.use)}”</b>.</p><p class="mute">${esc(t.phrase.why)}</p>
  ${take === 1 ? `<p>${t.used_phrase ? "You used the new phrase 🎯" : "The new phrase didn't come in yet."}</p>` : ""}</div>
  <button id="next">${last ? "See my progress" : take === 0 ? "Hide script · Take 2" : "Face the curveball"}</button>`);
  on("hear", () => speak(t.better));
  on("next", () => { window.speechSynthesis?.cancel(); if (last) result(); else { take++; stage(); } });
}

function result() {
  const final = Math.round((takes[1].total + takes[2].total) / 2), p = load();
  if (p.last !== day()) p.streak = p.last === yesterday() ? (p.streak || 0) + 1 : 1;
  p.last = day(); p.best = Math.max(p.best || 0, final); save(p);
  const row = (name, k) => `<tr><td>${name}</td>${takes.map(t => `<td>${Number(t[k]) || 0}</td>`).join("")}</tr>`;
  view(`<div class="tag">Your Speak Score</div><p class="big">${final}</p>
  <div class="card"><table><tr><th></th><th>Take 1</th><th>Take 2</th><th>Curve</th></tr>
  ${row("Score", "total")}${row("Words/min", "wpm")}${row("Long pauses", "pauses")}${row("Fillers", "fillers")}${row("Convinced %", "conviction")}</table></div>
  <div class="card"><div class="tag">Hear the change</div>Take 1<audio controls src="${takes[0].url}"></audio>Take 2<audio controls src="${takes[1].url}"></audio></div>
  <div class="card">Phrase to keep: <b>${esc(takes[0].phrase.use)}</b></div>
  <button id="home">Done</button>`);
  on("home", home);
}

load().ok ? home() : consent();
