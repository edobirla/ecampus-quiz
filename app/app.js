// eCampus Quiz — app a pagina singola, senza dipendenze (KaTeX solo per le formule).
import { gradeOpen, CRITERIA } from "./grade.js";
import { migrate, mergeStats, rebuildQ, mergeNotes, mergeSettings } from "./sync.js";
import * as cloud from "./cloud.js";
import { mountNotes, HL_COLORS, INK_COLORS, INK_WIDTHS } from "./notes.js";
const EXAM = { closed: 24, open: 2, openMax: 3, pass: 18 };
const KATEX = { throwOnError: false, macros: { "\\chem": "\\mathrm{#1}" } };

// ---------- utilità
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const pad3 = (n) => String(n).padStart(2, "0");
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} if (/^ecq:(stats|notes|settings)/.test(k)) syncSoon(); },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const fmtDate = (t) => new Date(t).toLocaleDateString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2200);
}
function renderMath(root = document) {
  if (!window.katex) return;
  for (const el of root.querySelectorAll(".m:not([data-r])")) {
    try { katex.render(el.textContent, el, { ...KATEX, displayMode: el.classList.contains("d") }); } catch {}
    el.dataset.r = 1;
  }
}

// ---------- icone
const ico = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I = {
  home: ico('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>'),
  study: ico('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
  exam: ico('<path d="M9 3h6l1 2h3v16H5V5h3z"/><path d="m9 13 2 2 4-4"/>'),
  book: ico('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>'),
  more: ico('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  star: ico('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  starFill: ico('<path fill="currentColor" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  redo: ico('<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/>'),
  gear: ico('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  info: ico('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  x: ico('<path d="M6 6l12 12M18 6 6 18"/>'),
  chev: ico('<path d="m9 6 6 6-6 6"/>'),
  down: ico('<path d="m6 9 6 6 6-6"/>'),
  left: ico('<path d="m15 6-6 6 6 6"/>'),
  panel: ico('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>'),
  grid: ico('<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>'),
  plus: ico('<path d="M12 5v14M5 12h14"/>'),
  flag: ico('<path d="M5 21V4h11l-1.5 4L16 12H5"/>'),
  bolt: ico('<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>'),
  bulb: ico('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>'),
  search: ico('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  cal: ico('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  pen: ico('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
  marker: ico('<path d="M9 15l-4 4h5l2-2"/><path d="M9 15l6-10 4 3-7 9z"/>'),
  eraser: ico('<path d="M7 20h11"/><path d="M4 16l9-9 6 6-5 5H8z"/>'),
  undo: ico('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
  eye: ico('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  save: ico('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 17v3h16v-3"/>'),
  doc: ico('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'),
  trophy: ico('<path d="M8 4h8v6a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 14v3M8 21h8M9 17h6v4H9z"/>'),
};

// ---------- impostazioni e stato
const settings = Object.assign({ theme: "auto", timer: 60, extraInPractice: true, shuffle: true, shuffleOpts: true },
  store.get("ecq:settings", {}));
// impostazioni per materia: { [id]: valore }
for (const k of ["onlyPan", "pan", "examDate", "examBooked"]) if (typeof settings[k] !== "object" || !settings[k]) settings[k] = {};
delete settings.onlyPaniere;
if (typeof settings.smt !== "object" || !settings.smt) settings.smt = {};
const saveSettings = () => { store.set("ecq:settings", settings); applyTheme(); };
// impostazioni per materia: ogni valore ha la sua data di modifica (smt["examDate:fisica"]), così tra i dispositivi
// vince l'ultima modifica, anche quando è una cancellazione (data tolta dopo l'esito)
const SYNCED = ["examDate", "pan", "examBooked"];
function setSubj(k, subj, v) {
  if (v === undefined) delete settings[k][subj]; else settings[k][subj] = v;
  settings.smt[`${k}:${subj}`] = Date.now();
  saveSettings();
}
function applyTheme() {
  if (settings.theme === "auto") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = settings.theme;
}
applyTheme();
document.body.classList.toggle("navhidden", !!store.get("ecq:navhidden", false));

let subjects = [];
let S = null; // materia corrente (dati completi)
const loaded = {};
async function loadSubject(id) {
  if (!loaded[id]) {
    const meta = subjects.find((s) => s.id === id);
    const r = await fetch(`data/${id}/subject.json?v=${meta?.v || 0}`);
    const d = await r.json();
    d.byId = Object.fromEntries(d.questions.map((q) => [q.id, q]));
    d.byLesson = {};
    for (const q of d.questions) (d.byLesson[q.l] ||= []).push(q);
    loaded[id] = d;
  }
  S = loaded[id];
  store.set("ecq:subject", id);
  document.documentElement.style.setProperty("--accent", S.color || "#3b6fe0");
  return S;
}

// statistiche per materia (forma e unione dei backup in sync.js)
const statKey = (id = S.id) => `ecq:stats:${id}`;
const stats = (id = S.id) => migrate(store.get(statKey(id), {}));
const saveStats = (st, id = S.id) => store.set(statKey(id), st);
// assisted: risposta data dopo indizi o teoria (non fa salire la serie di risposte giuste "da sola")
function recordAnswer(st, id, ok, assisted = false) {
  const t = Date.now();
  st.log.push([id, ok ? 1 : 0, t, 0, assisted ? 1 : 0]);
  rebuildQ(st);
  return t;
}
// appunti sulla teoria (evidenziazioni e penna), per materia; unione nel backup con mergeNotes
const notesKey = (id = S.id) => `ecq:notes:${id}`;
const getNotes = (id = S.id) => Object.assign({ hl: {}, ink: {} }, store.get(notesKey(id), {}));
const saveNotes = (n, id = S.id) => store.set(notesKey(id), n);
let notesCtl = null;

// ripetizione spaziata: la domanda torna dopo 1, 3, 7, 14, 30 giorni in base alla serie di risposte giuste senza aiuti (st);
// dopo un errore o una risposta giusta con aiuti torna il giorno dopo. Vicino all'esame gli intervalli si accorciano
// (almeno ~3 ripassi prima della data).
const DAY = 864e5, GAPS = [1, 3, 7, 14, 30], KNOWN = 3;
const endOfToday = () => new Date().setHours(23, 59, 59, 999);
const startOfDay = (t = Date.now()) => new Date(t).setHours(0, 0, 0, 0);
const dueAt = (r, ex) => {
  let gap = r.a ? 1 : GAPS[Math.min(r.st, 4)];
  if (ex) gap = Math.min(gap, Math.max(1, Math.floor((ex - r.t) / DAY / 3)));
  return r.t + gap * DAY;
};
const isDue = (r, ex) => r && dueAt(r, ex) <= endOfToday();
// "saputa": KNOWN risposte giuste di fila, senza indizi né teoria e in momenti diversi (vedi sync.js). Due di fila non bastavano:
// durante lo studio si consultano teoria e indizi.
const known = (r) => r && r.st >= KNOWN;
// dopo almeno 2 comparse in studio, se l'ultima volta era giusta, la domanda torna "a prova": senza indizi né teoria
const blindQ = (r) => r && r.ok + r.ko >= 2 && r.l === 1;
// esame da paniere (Fisica): lo studio punta a sapere tutto il paniere; altrimenti conta ogni domanda della materia
const panExam = () => settings.pan[S.id] ?? !!S.paniere;
const targetQs = () => S.questions.filter((q) => validQ(q) && (!panExam() || q.src === "paniere"));
// da ripassare: l'ultima risposta era sbagliata (appena la azzecchi esce dalla lista)
const isToReview = (r) => r && r.l === 0;
const isRight = (q, a) => a === q.c;
const validQ = (q) => (q.type === "closed" ? Number.isInteger(q.c) && q.c >= 0 : !!q.a);

// ---------- sessione quiz/esame (sopravvive al ricaricamento)
let sess = store.get("ecq:session", null);
const saveSess = () => store.set("ecq:session", sess);
// le opzioni si mescolano (così impari la risposta, non la posizione) tranne quando si citano tra loro
const plainTxt = (h) => h.replace(/<[^>]+>/g, " ");
// Negli indizi le opzioni si citano con [[B]] (lettera dell'ordine originale), che diventa la lettera mostrata.
// Le spiegazioni invece citano le lettere in chiaro: se lo fanno, la domanda non si mescola.
const LETTER_REF = /\b([Oo]pzion[ei]|[Rr]ispost[ae]|[Ss]carta\w*|[Cc]adono|[Rr]esta(no)?|[Ee]limina\w*|[Ll][ae]|tra|fra|non)\s+\(?[A-E]\)?(?![\p{L}])|\b[A-E]\s+(e|ed|o)\s+[A-E](?![\p{L}])|\([A-Ea-e]\)|(^|\s)[a-eA-E]\)|[Rr]ispost\w*\W+[a-e](?![\p{L}])/u;
const citesLetters = (h) => LETTER_REF.test(plainTxt((h || "").replace(/\[\[[A-E]\]\]|<span class="m[^"]*">[\s\S]*?<\/span>/g, " ")));
const canShuffle = (q) => !q.o.some((o) => /precedent|tutte le|nessuna (delle|di queste)|entramb|sopra|\b[A-E]\s*(e|ed|,|o)\s*[A-E]\b|^\s*[A-E]\s*$/i.test(plainTxt(o)))
  && !citesLetters(q.e) && !(q.h || []).some(citesLetters);
const optLetters = (html, order) => html.replace(/\[\[([A-E])\]\]/g, (_, L) => "ABCDE"[order ? order.indexOf("ABCDE".indexOf(L)) : "ABCDE".indexOf(L)] || L);
function startSession({ mode, ids, title, sub, open = false, blind = {}, plan = false }) {
  if (!ids.length) return toast("Nessuna domanda disponibile");
  if (sess?.mode === "practice" && Object.keys(sess.done).length && !confirm("C'è una sessione in corso: iniziarne una nuova la sostituisce. Continuare?")) return;
  const perm = {};
  if (settings.shuffleOpts) for (const id of ids) { const q = S.byId[id]; if (q.type === "closed" && canShuffle(q)) perm[id] = shuffle(q.o.map((_, i) => i)); }
  sess = { mode, open, plan: plan ? S.id : undefined, blind, subj: S.id, ids, title, sub, i: 0, ans: {}, done: {}, hints: {}, thy: {}, t: {}, perm, start: Date.now(),
    deadline: mode === "exam" && settings.timer ? Date.now() + settings.timer * 60000 : null };
  saveSess();
  location.hash = "#/quiz";
}
const onlyPan = () => settings.onlyPan[S.id] ?? panExam();
function newExam(isOpen = false) {
  const pool = S.questions.filter((q) => validQ(q) && (!onlyPan() || q.src === "paniere"));
  // simulazioni diverse tra loro: prima le domande uscite meno volte negli esami precedenti
  const seenIn = {};
  for (const e of stats().exams) for (const it of e.items) seenIn[it.id] = (seenIn[it.id] || 0) + 1;
  const fresh = (qs) => qs.map((q) => [(seenIn[q.id] || 0) + Math.random(), q]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  let closed = fresh(pool.filter((q) => q.type === "closed")).slice(0, EXAM.closed);
  let open = fresh(pool.filter((q) => q.type === "open")).slice(0, EXAM.open);
  if (closed.length < EXAM.closed || open.length < EXAM.open) {
    // pool del paniere insufficiente: completa con le domande extra/generate
    const rest = S.questions.filter((q) => validQ(q) && !pool.includes(q));
    closed = closed.concat(shuffle(rest.filter((q) => q.type === "closed"))).slice(0, EXAM.closed);
    open = open.concat(shuffle(rest.filter((q) => q.type === "open"))).slice(0, EXAM.open);
  }
  startSession({ mode: "exam", open: isOpen, ids: [...closed, ...open].map((q) => q.id), title: isOpen ? "Esame con teoria" : "Esame simulato", sub: S.short || S.name });
}
function practice(qs, title, extra = {}) {
  qs = qs.filter(validQ);
  startSession({ mode: "practice", ids: (settings.shuffle ? shuffle(qs) : qs).map((q) => q.id), title, sub: S.short || S.name, ...extra });
}
// indizi o teoria usati su questa domanda nella sessione
const assisted = (q) => (sess.hints?.[q.id] || 0) > 0 || !!sess.thy?.[q.id];
// esercitazione per lezione: extra e generate solo se l'esame non è da paniere e l'opzione è attiva
const inPractice = (q) => validQ(q) && (q.src === "paniere" || (!panExam() && settings.extraInPractice));
const practiceLessons = (nums) => {
  const qs = nums.flatMap((n) => S.byLesson[n] || []).filter(inPractice);
  practice(qs, nums.length === 1 ? `Lezione ${pad3(nums[0])}` : `${nums.length} lezioni`);
};

// esercitazione: salva il riepilogo delle sole domande a cui hai risposto
function finishPractice() {
  const answered = sess.ids.filter((id) => sess.done[id]);
  const { title, start, ans: sess_ans, t: sess_t = {}, hints: sess_h = {} } = sess;
  sess = null; store.del("ecq:session");
  if (!answered.length) return (location.hash = "#/studio");
  const s = stats();
  const items = answered.map((id) => {
    const q = S.byId[id], a = sess_ans[id];
    return { id, a, t: sess_t[id], h: sess_h[id], p: q.type === "closed" ? (isRight(q, a) ? 1 : 0) : gradeOpen(q, a).pts };
  });
  s.lastPractice = { id: "pratica", d: Date.now(), mode: "practice", title, dur: Math.round((Date.now() - start) / 1000), items,
    score: items.reduce((x, it) => x + it.p, 0), max: items.reduce((x, it) => x + (S.byId[it.id].type === "closed" ? 1 : EXAM.openMax), 0),
    openPts: items.filter((it) => S.byId[it.id].type === "open").reduce((x, it) => x + it.p, 0) };
  saveStats(s);
  location.replace("#/risultati/pratica");
}

function gradeSession() {
  const st = stats();
  const items = sess.ids.map((id) => {
    const q = S.byId[id];
    const a = sess.ans[id];
    if (q.type === "closed") {
      const ok = isRight(q, a);
      return { id, a, h: sess.hints?.[id], t: a !== undefined ? recordAnswer(st, id, ok, assisted(q)) : undefined, p: ok ? 1 : 0 };
    }
    const g = gradeOpen(q, a);
    return { id, a, h: sess.hints?.[id], t: a ? recordAnswer(st, id, g.pts >= 2, assisted(q)) : undefined, p: g.pts };
  });
  const closedPts = items.filter((it) => S.byId[it.id].type === "closed").reduce((s, it) => s + it.p, 0);
  const openPts = items.filter((it) => S.byId[it.id].type === "open").reduce((s, it) => s + it.p, 0);
  const res = { id: Date.now().toString(36), d: Date.now(), mode: sess.mode, title: sess.title, dur: Math.round((Date.now() - sess.start) / 1000),
    items, closedPts, openPts, score: closedPts + openPts,
    max: items.reduce((s, it) => s + (S.byId[it.id].type === "closed" ? 1 : EXAM.openMax), 0) };
  res.passed = res.mode === "exam" ? res.score >= EXAM.pass : null;
  if (sess.open) res.open = 1; // con teoria e indizi: nello storico, ma fuori da voti e promozioni
  if (res.mode === "exam") st.exams.push(res);
  else st.lastPractice = res;
  saveStats(st);
  sess = null; store.del("ecq:session");
  location.replace(`#/risultati/${res.mode === "exam" ? res.id : "pratica"}`);
}

// ---------- avviso a tutto schermo: prenota l'esame
// Da lunedì della settimana prima di quella dell'esame, finché non lo segni come prenotato (una volta al giorno).
function bookingAlert() {
  const date = settings.examDate[S.id];
  if (!date || settings.examBooked[S.id]) return;
  const ex = new Date(date + "T12:00"), mon = new Date(ex);
  mon.setDate(ex.getDate() - ((ex.getDay() + 6) % 7) - 7); mon.setHours(0, 0, 0, 0);
  const today = new Date().toISOString().slice(0, 10), key = `ecq:booknag:${S.id}`;
  if (Date.now() < mon || startOfDay() > ex || store.get(key) === today) return;
  store.set(key, today);
  const days = Math.ceil((ex - Date.now()) / DAY);
  $("#fs").innerHTML = `<div class="fs-card"><div class="fs-ico">${I.cal}</div><h2>Prenota l'esame di ${esc(S.short || S.name)}</h2>
    <p>${days > 0 ? `L'esame è tra ${days} ${days === 1 ? "giorno" : "giorni"}` : "L'esame è oggi"}. Se non l'hai ancora fatto, prenotalo ora sul portale: i posti possono finire.</p>
    <button class="btn block" data-act="booked">Già prenotato</button>
    <button class="btn block secondary" data-act="fsclose" style="margin-top:10px">Ricordamelo domani</button></div>`;
  $("#fs").hidden = false;
}

// ---------- esiti degli esami veri: in stats(id).real, quindi vanno nel backup e nella sincronizzazione (unione in sync.js)
const localDay = (t = Date.now()) => new Date(t).toLocaleDateString("sv"); // AAAA-MM-GG nel fuso locale
const fmtDay = (d) => new Date(d + "T12:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
const realOf = (id) => stats(id).real.filter((r) => !r.del);
const subjName = (id) => { const s = subjects.find((x) => x.id === id); return s ? s.short || s.name : id; };
const gradeTxt = (r) => (r.res === "ok" ? (r.lode ? "30 e lode" : String(r.grade)) : r.res === "ko" ? "Non superato" : "In attesa");
// all'apertura: data d'esame passata senza esito (o con esito "in attesa") → chiede com'è andata, al massimo una volta al giorno per materia
function outcomePrompt() {
  const today = localDay();
  for (const s of subjects) {
    const date = settings.examDate[s.id], key = `ecq:outnag:${s.id}`;
    if (!date || date >= today || store.get(key) === today) continue;
    const r = realOf(s.id).find((x) => x.date === date);
    if (r && r.res !== "wait") continue;
    store.set(key, today);
    $("#fs").innerHTML = `<div class="fs-card"><div class="fs-ico">${I.trophy}</div><h2>Com'è andato l'esame di ${esc(s.short || s.name)}?</h2>
      <p>Era il ${fmtDay(date)}.${r ? " L'ultima volta aspettavi ancora il risultato." : ""}</p>${outcomeForm({ subj: s.id, date, rid: r?.id, prompt: true })}</div>`;
    $("#fs").hidden = false;
    return true;
  }
  return false;
}
function outcomeForm({ subj, date, rid, prompt }) {
  const r = rid ? realOf(subj).find((x) => x.id === rid) : null;
  const g = r?.res === "ok" ? (r.lode ? "30L" : String(r.grade)) : "";
  const grades = [...Array(13)].map((_, i) => String(18 + i)).concat("30L");
  return `<div class="outform" data-rid="${rid || ""}">
    ${prompt || rid ? `<input type="hidden" name="subj" value="${subj}">`
      : `<label class="fld">Materia<select class="date" name="subj">${subjects.map((s) => `<option value="${s.id}" ${s.id === subj ? "selected" : ""}>${esc(s.short || s.name)}</option>`).join("")}</select></label>`}
    ${prompt ? `<input type="hidden" name="date" value="${date}">` : `<label class="fld">Data dell'esame<input type="date" class="date" name="date" value="${date}"></label>`}
    <label class="fld">Voto, se l'hai superato<select class="date" name="grade"><option value="">—</option>
      ${grades.map((v) => `<option value="${v}" ${v === g ? "selected" : ""}>${v === "30L" ? "30 e lode" : v}</option>`).join("")}</select></label>
    <button class="btn block" data-act="outsave" data-res="ok">Superato</button>
    <div class="grid g2" style="margin-top:10px"><button class="btn secondary" data-act="outsave" data-res="ko">Non superato</button>
      <button class="btn secondary" data-act="outsave" data-res="wait">Aspetto il risultato</button></div>
    ${prompt ? `<div class="grid g2" style="margin-top:10px"><button class="btn ghost" data-act="outskip">Non l'ho sostenuto</button><button class="btn ghost" data-act="fsclose">Più tardi</button></div>`
      : rid ? `<button class="btn danger block" data-act="outdel" style="margin-top:10px">Elimina</button>` : ""}</div>`;
}
const clearExamDate = (subj) => { setSubj("examDate", subj, undefined); setSubj("examBooked", subj, undefined); };
function saveOutcome(el, res) {
  const f = el.closest(".outform"), v = (n) => f.querySelector(`[name=${n}]`).value;
  const subj = v("subj"), date = v("date"), g = v("grade");
  if (!date) return toast("Scegli la data dell'esame");
  if (res === "ok" && !g) return toast("Scegli il voto");
  const st = stats(subj);
  let r = st.real.find((x) => x.id === f.dataset.rid);
  if (!r) st.real.push((r = { id: "r" + Date.now().toString(36) }));
  Object.assign(r, { date, res, grade: res === "ok" ? (g === "30L" ? 30 : +g) : undefined, lode: res === "ok" && g === "30L" ? 1 : undefined, mt: Date.now() });
  st.real.sort((a, b) => (a.date < b.date ? -1 : 1));
  saveStats(st, subj);
  if (res !== "wait" && settings.examDate[subj] === date) clearExamDate(subj); // esame fatto: il piano aspetta la data del prossimo
  toast(res === "ok" ? `Complimenti per il ${gradeTxt(r)}!` : res === "ko" ? "Salvato. Imposta la data del prossimo appello quando la sai" : "Va bene, te lo richiedo nei prossimi giorni");
  return closeOutcome(el);
}
function closeOutcome(el) {
  if (el.closest("#fs")) { $("#fs").hidden = true; outcomePrompt(); } else closeSheet();
  route();
}

// ---------- shell: sidebar, topbar, tabbar
const NAV = [
  ["", "Home", I.home], ["studio", "Studio", I.study], ["esame", "Esame", I.exam], ["teoria", "Teoria", I.book], ["altro", "Altro", I.more],
];
function renderShell(route) {
  const top = route.split("/")[0];
  const on = (k) => (k === top || (k === "altro" && ["preferiti", "errori", "scheda", "impostazioni", "cerca", "appunti", "esiti"].includes(top)) ? "on" : "");
  const chip = `<button class="subject-chip" data-act="subjects"><i class="dot"></i><span>${esc(S.short || S.name)}</span>${I.down}</button>`;
  const href = (k) => (k === "teoria" ? theoryPos()?.h || "#/teoria" : `#/${k}`); // Teoria riapre la lezione lasciata
  $("#tabbar").innerHTML = NAV.map(([k, t, i]) => `<a href="${href(k)}" class="${on(k)}">${i}<span>${t}</span></a>`).join("");
  $("#sidebar").innerHTML = `
    <div class="brand"><img src="icons/icon.svg" alt="">eCampus Quiz</div>
    ${chip}
    ${NAV.slice(0, 4).map(([k, t, i]) => `<a class="side-link ${on(k)}" href="${href(k)}">${i}${t}</a>`).join("")}
    <div class="side-sep"></div>
    <a class="side-link ${top === "cerca" ? "on" : ""}" href="#/cerca">${I.search}Cerca</a>
    <a class="side-link ${top === "appunti" ? "on" : ""}" href="#/appunti">${I.pen}Appunti</a>
    <a class="side-link ${top === "esiti" ? "on" : ""}" href="#/esiti">${I.trophy}Esiti esami</a>
    <a class="side-link ${top === "preferiti" ? "on" : ""}" href="#/preferiti">${I.star}Preferiti</a>
    <a class="side-link ${top === "errori" ? "on" : ""}" href="#/errori">${I.redo}Ripasso errori</a>
    <a class="side-link ${top === "scheda" ? "on" : ""}" href="#/scheda">${I.doc}Scheda corso</a>
    <a class="side-link ${top === "impostazioni" ? "on" : ""}" href="#/impostazioni">${I.gear}Impostazioni</a>`;
  const titles = { "": "Home", studio: "Studio", esame: "Esame", teoria: "Teoria", altro: "Altro", preferiti: "Preferiti", errori: "Ripasso errori", scheda: "Scheda corso", impostazioni: "Impostazioni", risultati: "Risultati", cerca: "Cerca", appunti: "Appunti", esiti: "Esiti esami" };
  const hidden = document.body.classList.contains("navhidden");
  $("#topbar").innerHTML = `<button class="icon-btn navtoggle" data-act="navtoggle" aria-pressed="${!hidden}" aria-label="${hidden ? "Mostra" : "Nascondi"} il menu laterale" title="${hidden ? "Mostra" : "Nascondi"} il menu">${I.panel}</button><h1>${titles[top] ?? ""}</h1>${chip}`;
}

// ---------- viste
const views = {};

views[""] = () => {
  const st = stats();
  const ex = st.exams.filter((e) => !e.open);
  const passed = ex.filter((e) => e.passed).length;
  const answered = Object.values(st.q);
  const ok = answered.reduce((s, r) => s + r.ok, 0), ko = answered.reduce((s, r) => s + r.ko, 0);
  const valid = S.questions.filter(validQ);
  const seen = valid.filter((q) => st.q[q.id]).length;
  const review = valid.filter((q) => isToReview(st.q[q.id])).length;
  const avg = ex.length ? (ex.reduce((s, e) => s + e.score, 0) / ex.length).toFixed(1) : "–";
  const best = ex.length ? Math.max(...ex.map((e) => e.score)) : "–";
  // lezioni più deboli (almeno 3 risposte)
  const weak = S.lessons.map((L) => {
    const r = (S.byLesson[L.n] || []).map((q) => st.q[q.id]).filter(Boolean);
    const o = r.reduce((s, x) => s + x.ok, 0), k = r.reduce((s, x) => s + x.ko, 0);
    return { L, o, k, acc: o + k ? o / (o + k) : 1 };
  }).filter((x) => x.o + x.k >= 3 && x.acc < 0.85).sort((a, b) => a.acc - b.acc).slice(0, 5);
  const R = 40, C = 2 * Math.PI * R, fr = ok + ko ? ok / (ok + ko) : 0;
  return `
  <section class="hero" style="--brand-hero:${S.id === "fisica" ? "#132a6b" : "#0c3b33"}">
    <div class="kicker">${esc(S.corso || "eCampus")}${S.cfu ? ` · ${esc(S.cfu)} CFU` : ""}</div>
    <h2>${esc(S.name)}</h2>
    <p>${S.docente ? `Prof. ${esc(S.docente)} · ` : ""}${valid.length} domande</p>
    <div class="actions">
      <button class="btn" data-act="exam">${I.exam}Esame simulato</button>
      <a class="btn secondary" href="#/studio">${I.study}Studia per lezione</a>
    </div>
  </section>

  ${resumeCard()}
  ${todayCard(st)}

  <div class="section card stats-strip">
    <div class="stat"><div class="v">${ex.length}</div><div class="k">Esami svolti</div></div>
    <div class="stat ok"><div class="v">${passed}</div><div class="k">Promossi</div></div>
    <div class="stat ko"><div class="v">${ex.length - passed}</div><div class="k">Bocciati</div></div>
    <div class="stat"><div class="v">${avg}</div><div class="k">Media voto · max ${best}</div></div>
  </div>

  <div class="section grid g2" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
    <div class="card">
      <div class="ring-row">
        <svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--ko-soft)" stroke-width="12"/>
          ${fr ? `<circle cx="50" cy="50" r="${R}" fill="none" stroke="var(--ok)" stroke-width="12" stroke-linecap="round"
            stroke-dasharray="${C * fr} ${C}" transform="rotate(-90 50 50)"/>` : ""}
          <text x="50" y="56" text-anchor="middle" font-size="20">${ok + ko ? pct(ok, ok + ko) + "%" : "–"}</text></svg>
        <div class="legend">
          <b>Risposte date</b>
          <span><i style="background:var(--ok)"></i>${ok} corrette</span>
          <span><i style="background:var(--ko)"></i>${ko} sbagliate</span>
          <span class="muted small">${seen}/${valid.length} domande viste</span>
        </div>
      </div>
      <div class="bar ok" style="margin-top:14px"><span style="width:${pct(seen, valid.length)}%"></span></div>
    </div>
    <div class="card">
      <b>Andamento esami</b>
      ${ex.length ? chart(ex.slice(-12)) : `<p class="muted small" style="margin:8px 0 0">Ancora nessun esame simulato. Fanne uno per vedere qui l'andamento dei voti.</p>`}
    </div>
  </div>

  <div class="section">
    <div class="list">
      <button class="row" data-act="review"><span class="lnum" style="background:var(--ko-soft);color:var(--ko)">${I.redo}</span>
        <div class="grow"><div class="t">Ripasso errori</div><div class="s">${review ? `${review} domande da ripassare` : "Nessun errore da ripassare"}</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</button>
      <a class="row" href="#/preferiti"><span class="lnum" style="background:var(--warn-soft);color:#f5b301">${I.star}</span>
        <div class="grow"><div class="t">Preferiti</div><div class="s">${st.fav.length} domande salvate</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
      <a class="row" href="#/esiti"><span class="lnum">${I.trophy}</span>
        <div class="grow"><div class="t">Esiti esami</div><div class="s">Voti degli esami veri, media e andamento</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
      <button class="row" data-act="quick"><span class="lnum">${I.bolt}</span>
        <div class="grow"><div class="t">Quiz veloce</div><div class="s">20 domande casuali con correzione immediata</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</button>
    </div>
  </div>

  ${weak.length ? `<div class="section"><div class="section-h"><h2>Lezioni da rinforzare</h2></div><div class="list">
    ${weak.map(({ L, o, k, acc }) => `<button class="row" data-act="lesson" data-n="${L.n}"><span class="lnum">${pad3(L.n)}</span>
      <div class="grow"><div class="t">${esc(L.title)}</div><div class="bar" style="margin-top:6px"><span style="width:${Math.round(acc * 100)}%;background:${acc < 0.5 ? "var(--ko)" : "var(--warn)"}"></span></div></div>
      <span class="badge ${acc < 0.5 ? "ko" : "warn"}">${Math.round(acc * 100)}%</span></button>`).join("")}</div></div>` : ""}

  ${st.exams.length ? `<div class="section"><div class="section-h"><h2>Ultimi esami</h2></div><div class="list">
    ${st.exams.slice(-5).reverse().map((e) => `<a class="row" href="#/risultati/${e.id}"><span class="st ${e.open ? "na" : e.passed ? "ok" : "ko"}">${e.open ? I.book : e.passed ? "✓" : "✕"}</span>
      <div class="grow"><div class="t">${e.score}/30 · ${e.open ? "Con teoria" : e.passed ? "Promosso" : "Bocciato"}</div><div class="s">${fmtDate(e.d)} · ${fmtTime(e.dur)}</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>`).join("")}</div></div>` : ""}`;
};

// Piano di studio adattivo, ricalcolato a ogni apertura (giorni saltati, errori e voti delle simulazioni lo spostano da soli):
// - ripassi in scadenza (ripetizione spaziata, intervalli più corti vicino all'esame) + alcune domande "ostinate" (sbagliate ≥2 volte);
// - domande nuove: le non ancora viste divise sui giorni che restano fino a 7 giorni prima dell'esame (se salti un giorno, il giorno dopo ne fai di più);
//   l'ultima settimana è per prove d'esame e ripassi (se restano domande mai viste, si recuperano comunque nei giorni rimasti);
// - prove d'esame complete senza aiuti: a intervalli (ogni 7 giorni, poi 4, poi ogni 1-2 nell'ultima settimana); il giorno prima solo ripasso leggero.
const FINAL_DAYS = 7, MAX_DUE = 60, MAX_NEW = 40;
function todayPlan(st) {
  const qs = targetQs();
  const date = settings.examDate[S.id];
  const ex = date ? new Date(date + "T12:00").getTime() : null;
  const days = ex ? Math.ceil((ex - Date.now()) / DAY) : null;
  const unseen = qs.filter((q) => !st.q[q.id]).sort((a, b) => a.l - b.l);
  const first = {};
  for (const [id, , t] of st.log) first[id] ??= t;
  const today0 = startOfDay();
  const newToday = Object.values(first).filter((t) => t >= today0).length;
  // nuove al giorno: quelle che restano (più le già fatte oggi) sui giorni di studio che restano
  const studyDays = days == null ? null : days > FINAL_DAYS ? days - FINAL_DAYS : Math.max(1, days - 1);
  const perDay = studyDays ? Math.ceil((unseen.length + newToday) / studyDays) : 15;
  const behind = days != null && days > 0 && perDay > 30;
  // simulazioni
  const mocks = st.exams.filter((e) => !e.open).sort((x, y) => x.d - y.d);
  const lastMock = mocks.at(-1);
  const sinceMock = lastMock ? Math.round((today0 - startOfDay(lastMock.d)) / DAY) : Infinity;
  const mockAvg = mocks.length ? mocks.slice(-2).reduce((a, e) => a + e.score, 0) / Math.min(2, mocks.length) : null;
  const seenPct = qs.length ? 1 - unseen.length / qs.length : 0;
  const every = days == null ? 10 : days > 21 ? 7 : days > FINAL_DAYS ? 4 : unseen.length > qs.length / 4 ? 2 : 1;
  const eve = days === 1, over = days != null && days <= 0;
  const mockDue = !eve && !over && seenPct >= 0.25 && sinceMock >= every;
  // ripassi
  const dueAll = qs.filter((q) => isDue(st.q[q.id], ex)).sort((a, b) => dueAt(st.q[a.id], ex) - dueAt(st.q[b.id], ex));
  const weakMock = mockAvg != null && mockAvg < 24;
  const due = dueAll.slice(0, mockDue ? 25 : MAX_DUE);
  const leech = qs.filter((q) => { const r = st.q[q.id]; return r && r.ko >= 2 && !known(r) && !isDue(r, ex) && r.t < today0; })
    .sort((a, b) => st.q[b.id].ko - st.q[a.id].ko).slice(0, weakMock || eve ? 12 : 6);
  // nei giorni di simulazione o alla vigilia niente domande nuove
  const fresh = mockDue || eve || over ? [] : unseen.slice(0, Math.max(0, Math.min(perDay, MAX_NEW) - newToday));
  const lastDay = st.log.length ? startOfDay(st.log.at(-1)[2]) : null;
  const idle = lastDay != null ? Math.round((today0 - lastDay) / DAY) : 0;
  return { qs, due, dueAll, leech, unseen, fresh, days, date, perDay, newToday, knownN: qs.filter((q) => known(st.q[q.id])).length,
    mockDue, eve, over, sinceMock, lastMock, mockAvg, weakMock, behind, idle, every, st };
}
function todayCard(st) {
  const p = todayPlan(st);
  const nextL = !panExam() && p.fresh.length ? S.lessons.find((L) => L.n === p.fresh[0].l && L.theory) : null;
  const n = p.due.length + p.leech.length + p.fresh.length;
  const resuming = sess?.mode === "practice" && sess.plan === S.id;
  const when = p.date ? (p.days > 0 ? `Esame tra ${p.days} giorni` : p.days === 0 ? "L'esame è oggi" : "Data esame passata") : `<button class="link" data-act="plan">Imposta la data dell'esame</button> per un piano giornaliero`;
  const notes = [
    p.idle >= 2 && p.date && p.days > 0 ? `Hai saltato ${p.idle} giorni: ho ridistribuito le domande nuove sui giorni che restano.` : "",
    p.behind ? `Sei in ritardo: per finire servirebbero ${p.perDay} domande nuove al giorno. Oggi ne propongo ${Math.min(p.perDay, MAX_NEW)}: se puoi, aggiungi una sessione.` : "",
    p.weakMock ? `Le ultime simulazioni sono sotto il 24 (media ${p.mockAvg.toFixed(1)}): oggi più ripassi delle domande che sbagli.` : "",
    p.eve ? "Vigilia dell'esame: niente simulazioni né cose nuove, solo un ripasso leggero degli errori. Riposa." : "",
    p.dueAll.length > p.due.length ? `Altri ${p.dueAll.length - p.due.length} ripassi sono rimandati a domani.` : "",
  ].filter(Boolean);
  return `<div class="section card today">
    <div class="today-h"><span class="lnum">${I.cal}</span><div class="grow"><b>Studio di oggi</b><div class="muted small">${when}</div></div></div>
    ${p.mockDue ? `<div class="note trap-note" style="margin:12px 0 0"><b>Oggi: prova d'esame completa</b><br>${p.lastMock ? `Ultima simulazione ${p.sinceMock === 0 ? "oggi" : p.sinceMock + " giorni fa"}: ${p.lastMock.score}/30. ` : "Non ne hai ancora fatta una. "}Falla di seguito, senza indizi né teoria: è la prova di come andrà il giorno vero.
      <div class="actions" style="margin-top:10px"><button class="btn" data-act="exam">${I.exam}Inizia la simulazione</button></div></div>` : ""}
    <div class="today-n"><div><b>${p.due.length + p.leech.length}</b><span>da ripassare</span></div><div><b>${p.fresh.length}</b><span>nuove${p.newToday ? ` (+${p.newToday} fatte)` : ""}</span></div>
      <div><b>${pct(p.knownN, p.qs.length)}%</b><span>${panExam() ? "paniere saputo" : "domande sapute"}</span></div></div>
    <div class="bar ok"><span style="width:${pct(p.knownN, p.qs.length)}%"></span></div>
    ${notes.map((t) => `<p class="small" style="margin:8px 0 0">${t}</p>`).join("")}
    <p class="muted small" style="margin:8px 0 0">${panExam()
      ? `Esame da paniere: l'obiettivo è sapere tutte le ${p.qs.length} domande ufficiali. Una domanda è "saputa" quando la azzecchi ${KNOWN} volte di fila, in giorni diversi, senza indizi né teoria. Prima compare in studio (con aiuti); dopo un paio di volte torna "a prova", come all'esame.`
      : `Esame non da paniere: conta capire gli argomenti. Leggi la teoria della lezione, poi fai le sue domande (paniere, extra e generate). Una domanda è "saputa" dopo ${KNOWN} risposte giuste di fila in giorni diversi senza aiuti.`}
      Le simulazioni tornano ${p.days != null && p.days <= FINAL_DAYS + 1 ? "ogni giorno o quasi" : `ogni ${p.every} giorni`} e i ripassi si fanno più frequenti vicino all'esame.</p>
    <div class="actions" style="margin-top:12px">
      ${nextL ? `<a class="btn secondary" href="#/teoria/${S.id}/${nextL.n}">${I.book}Teoria · Lez. ${pad3(nextL.n)}</a>` : ""}
      ${resuming ? `<a class="btn" href="#/quiz">${I.redo}Riprendi la sessione</a>`
        : `<button class="btn ${p.mockDue ? "secondary" : ""}" data-act="today" ${n ? "" : "disabled"}>${n ? `${p.mockDue ? "Ripasso leggero" : "Inizia"} · ${n} domande` : "Tutto fatto per oggi ✓"}</button>`}
      ${p.date ? `<button class="btn ghost" data-act="plan">${I.cal}Cambia data</button>` : ""}
    </div></div>`;
}
// sessione di esercitazione lasciata a metà: si riprende da dove eri, con le risposte già date
const resumeCard = () => {
  if (sess?.mode !== "practice") return "";
  const done = sess.ids.filter((id) => sess.done[id]).length;
  return `<div class="section card today"><div class="today-h"><span class="lnum">${I.redo}</span><div class="grow"><b>Sessione in corso · ${esc(sess.title)}</b>
    <div class="muted small">${done}/${sess.ids.length} risposte · sei alla domanda ${sess.i + 1}</div></div></div>
    <div class="actions" style="margin-top:12px"><a class="btn" href="#/quiz">Riprendi</a><button class="btn ghost" data-act="finish">Termina e vedi il riepilogo</button></div></div>`;
};

// lo = voto in fondo all'asse; avg = media progressiva allineata a ex (null dove non c'è ancora)
function chart(ex, { lo = 0, avg } = {}) {
  const W = 320, H = 150, P = 22, n = ex.length;
  const x = (i) => P + (n === 1 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (n - 1));
  const y = (v) => H - P - ((v - lo) / (30 - lo)) * (H - 2 * P);
  const avgPts = (avg || []).map((v, i) => (v == null ? "" : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  const pts = ex.map((e, i) => `${x(i)},${y(e.score)}`).join(" ");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <line class="thr" x1="${P}" x2="${W - P}" y1="${y(18)}" y2="${y(18)}"/><text x="${W - P}" y="${y(18) - 5}" text-anchor="end">18</text>
    <polygon class="area" points="${x(0)},${H - P} ${pts} ${x(n - 1)},${H - P}"/>
    <polyline class="line" points="${pts}"/>
    ${avgPts ? `<polyline class="avg" points="${avgPts}"/>` : ""}
    ${ex.map((e, i) => `<circle class="${e.passed ? "" : "fail"}" cx="${x(i)}" cy="${y(e.score)}" r="4"/>`).join("")}
  </svg>`;
}

views.esiti = () => {
  const all = subjects.flatMap((s) => realOf(s.id).map((r) => ({ ...r, s: s.id }))).sort((a, b) => (a.date < b.date ? -1 : 1));
  const done = all.filter((r) => r.res !== "wait"), ok = done.filter((r) => r.res === "ok"), wait = all.length - done.length;
  const sum = ok.reduce((a, r) => a + r.grade, 0), avg = ok.length ? sum / ok.length : null;
  const per = subjects.map((s) => {
    const rs = done.filter((r) => r.s === s.id);
    return { s, rs, pass: rs.find((r) => r.res === "ok"), w: all.some((r) => r.s === s.id && r.res === "wait") };
  });
  const tried = per.filter((p) => p.rs.length), first = per.filter((p) => p.rs[0]?.res === "ok").length;
  let k = 0, acc = 0;
  const run = done.map((r) => (r.res === "ok" ? ((acc += r.grade), ++k, acc / k) : k ? acc / k : null));
  const f1 = (v) => v.toFixed(1).replace(".", ",");
  return `<button class="btn block" data-act="outadd" style="margin-bottom:14px">${I.plus}Aggiungi un esito</button>
  ${all.length ? `
  <div class="card stats-strip">
    <div class="stat ok"><div class="v">${ok.length}</div><div class="k">Superati</div></div>
    <div class="stat ko"><div class="v">${done.length - ok.length}</div><div class="k">Bocciature</div></div>
    <div class="stat"><div class="v">${avg ? f1(avg) : "–"}</div><div class="k">Media${avg ? ` · ${Math.round((avg * 110) / 30)}/110` : ""}</div></div>
    <div class="stat"><div class="v">${wait}</div><div class="k">In attesa</div></div>
  </div>
  <div class="section card stats-strip">
    <div class="stat"><div class="v">${done.length}</div><div class="k">Appelli sostenuti</div></div>
    <div class="stat"><div class="v">${tried.length ? f1(done.length / tried.length) : "–"}</div><div class="k">Tentativi per materia</div></div>
    <div class="stat"><div class="v">${tried.length ? pct(first, tried.length) + "%" : "–"}</div><div class="k">Al primo tentativo</div></div>
    <div class="stat"><div class="v">${ok.length ? Math.max(...ok.map((r) => r.grade)) : "–"}</div><div class="k">Voto max${ok.some((r) => r.lode) ? ` · lodi: ${ok.filter((r) => r.lode).length}` : ""}</div></div>
  </div>
  ${done.length ? `<div class="section card"><b>Andamento</b><span class="muted small"> · voti in ordine di data, in rosso le bocciature, tratteggiata la media</span>
    ${chart(done.map((r) => ({ score: r.res === "ok" ? r.grade : 17, passed: r.res === "ok" })), { lo: 16, avg: run })}</div>` : ""}
  <div class="section"><div class="section-h"><h2>Per materia</h2></div><div class="list">
    ${per.map(({ s, rs, pass, w }) => `<div class="row"><i class="dot" style="background:${s.color}"></i>
      <div class="grow"><div class="t">${esc(s.short || s.name)}</div><div class="s">${rs.length ? `${rs.length} ${rs.length === 1 ? "appello" : "appelli"}` : "Nessun appello sostenuto"}${w ? " · risultato in attesa" : ""}</div></div>
      ${pass ? `<span class="badge ok">${gradeTxt(pass)}</span>` : rs.length ? `<span class="badge ko">Da ridare</span>` : w ? `<span class="badge warn">In attesa</span>` : ""}</div>`).join("")}</div></div>
  <div class="section"><div class="section-h"><h2>Storico</h2></div><div class="list">
    ${all.slice().reverse().map((r) => `<button class="row" data-act="outedit" data-s="${r.s}" data-rid="${r.id}"><span class="st ${r.res === "ok" ? "ok" : r.res === "ko" ? "ko" : "na"}">${r.res === "ok" ? "✓" : r.res === "ko" ? "✕" : "…"}</span>
      <div class="grow"><div class="t">${esc(subjName(r.s))} · ${gradeTxt(r)}</div><div class="s">${fmtDay(r.date)}</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</button>`).join("")}</div></div>`
  : `<div class="card empty">${I.trophy}<p>Nessun esito ancora. Il giorno dopo la data dell'esame l'app ti chiede com'è andato; qui puoi aggiungere anche gli esami che hai già dato.</p></div>`}`;
};

let selLessons = new Set();
views.studio = () => {
  const st = stats();
  const rows = S.lessons.filter((L) => (S.byLesson[L.n] || []).some(validQ)).map((L) => {
    const qs = (S.byLesson[L.n] || []).filter(validQ);
    const r = qs.map((q) => st.q[q.id]).filter(Boolean);
    const o = r.reduce((s, x) => s + x.ok, 0), k = r.reduce((s, x) => s + x.ko, 0);
    const p = qs.filter((q) => q.src === "paniere").length;
    return `<button class="row ${selLessons.has(L.n) ? "sel" : ""}" data-act="sel" data-n="${L.n}">
      <span class="check"></span>
      <div class="grow"><div class="t">${L.n ? `Lez. ${pad3(L.n)} · ` : ""}${esc(L.title)}</div>
        <div class="s">${p ? `${p} paniere` : ""}${p && qs.length - p ? " · " : ""}${qs.length - p ? `${qs.length - p} extra` : ""}${r.length ? ` · ${r.length}/${qs.length} viste` : ""}</div>
        ${o + k ? `<div class="bar ok" style="margin-top:6px"><span style="width:${pct(o, o + k)}%"></span></div>` : ""}</div>
      ${o + k ? `<span class="badge ${o / (o + k) >= 0.7 ? "ok" : "ko"}">${pct(o, o + k)}%</span>` : ""}</button>`;
  });
  const nSel = [...selLessons].flatMap((n) => S.byLesson[n] || []).filter(inPractice).length;
  return `${resumeCard()}
  <div class="grid g3">
    <button class="card row" style="border-top:1px solid var(--border)" data-act="quick"><span class="lnum">${I.bolt}</span><div class="grow"><div class="t">Quiz veloce</div><div class="s">20 domande casuali</div></div></button>
    <button class="card row" style="border-top:1px solid var(--border)" data-act="review"><span class="lnum" style="background:var(--ko-soft);color:var(--ko)">${I.redo}</span><div class="grow"><div class="t">Ripasso errori</div><div class="s">Le domande che sbagli</div></div></button>
    <a class="card row" style="border-top:1px solid var(--border)" href="#/preferiti"><span class="lnum" style="background:var(--warn-soft);color:#f5b301">${I.star}</span><div class="grow"><div class="t">Preferiti</div><div class="s">Le domande salvate</div></div></a>
  </div>
  <div class="section">
    <div class="section-h"><h2>Scegli le lezioni</h2><button data-act="selall">${selLessons.size ? "Deseleziona" : "Seleziona tutte"}</button></div>
    ${panExam() ? "" : `<div class="list" style="margin-bottom:12px"><div class="toggle-row"><div><b>Includi domande extra</b><div class="muted small">Esercizi non presenti nel paniere ufficiale</div></div>
      <label class="switch"><input type="checkbox" data-set="extraInPractice" ${settings.extraInPractice ? "checked" : ""}><span></span></label></div></div>`}
    <div class="list">${rows.join("")}</div>
  </div>
  <div class="theory-foot" ${selLessons.size ? "" : "hidden"}><button class="btn block" data-act="startsel">Esercitati su ${nSel} domande</button></div>`;
};

views.esame = () => {
  const pool = S.questions.filter((q) => validQ(q) && q.src === "paniere");
  const nc = pool.filter((q) => q.type === "closed").length, no = pool.filter((q) => q.type === "open").length;
  return `
  <div class="card">
    <h2 style="font-size:22px">Simulazione d'esame</h2>
    <p class="muted">Come la prova scritta eCampus di <b>${esc(S.name)}</b>.</p>
    <div class="grid g3" style="margin:14px 0">
      <div class="card stat" style="box-shadow:none"><div class="v">24</div><div class="k">domande a crocette · 1 punto</div></div>
      <div class="card stat" style="box-shadow:none"><div class="v">2</div><div class="k">domande aperte · 0–3 punti</div></div>
      <div class="card stat" style="box-shadow:none"><div class="v">18/30</div><div class="k">per superare l'esame</div></div>
    </div>
    <p class="muted small">Risposta sbagliata o non data: 0 punti. Le aperte sono corrette in automatico con la griglia dei criteri della scheda corso (${CRITERIA.map((c) => c[0].toLowerCase()).join(", ")}: 1 punto ciascuno). La correzione è indicativa e puoi modificarla nei risultati.</p>
  </div>
  <div class="section list">
    <div class="toggle-row"><div><b>Timer</b><div class="muted small">Consegna automatica allo scadere</div></div>
      <div class="seg">${[0, 30, 45, 60, 90].map((m) => `<button data-timer="${m}" class="${settings.timer === m ? "on" : ""}">${m ? m + "′" : "No"}</button>`).join("")}</div></div>
    <div class="toggle-row"><div><b>Solo domande del paniere</b><div class="muted small">${nc} chiuse e ${no} aperte ufficiali disponibili${panExam() ? "" : " · spento: anche extra e generate, perché l'esame non è da paniere"}</div></div>
      <label class="switch"><input type="checkbox" data-setsubj="onlyPan" ${onlyPan() ? "checked" : ""}><span></span></label></div>
  </div>
  <div class="section grid g2">
    <button class="btn block" data-act="exam">${I.exam}Inizia l'esame</button>
    <button class="btn block secondary" data-act="openexam">${I.book}Esame con teoria e indizi</button>
  </div>
  <p class="muted small" style="margin:10px 4px">L'<b>esame con teoria</b> ha la stessa durata e lo stesso tipo di domande, ma puoi consultare la teoria e aprire fino a 3 indizi per domanda. Resta nello storico con l'etichetta "con teoria" e non conta nei voti e nelle promozioni.</p>`;
};

views.teoria = (subj, n, anchor) => {
  if (n !== undefined) return theoryLesson(+n, anchor);
  const L = S.lessons.filter((l) => l.theory);
  const noT = S.lessons.filter((l) => !l.theory);
  return `
  <a class="card row" href="#/scheda" style="border-top:1px solid var(--border)"><span class="lnum">${I.doc}</span><div class="grow"><div class="t">Scheda del corso</div><div class="s">Programma, modalità d'esame, testi consigliati</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
  <div class="section">
    ${L.length ? `<div class="list">${L.map((l) => `<a class="row" href="#/teoria/${S.id}/${l.n}"><span class="lnum">${l.n ? pad3(l.n) : "Σ"}</span>
      <div class="grow"><div class="t">${esc(l.title)}</div><div class="s">${l.q.paniere + l.q.other ? `${l.q.paniere + l.q.other} domande collegate` : "Nessuna domanda collegata"}${l.genTheory ? " · riassunto generato" : ""}</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>`).join("")}</div>`
      : `<div class="card empty">${I.book}<p>La teoria di questa materia non è ancora stata caricata.</p></div>`}
  </div>
  ${noT.length && L.length ? `<p class="muted small" style="margin:14px 4px">Senza teoria: ${noT.map((l) => pad3(l.n)).join(", ")}</p>` : ""}`;
};

async function theoryLesson(n, anchor) {
  const L = S.lessons.find((l) => l.n === n);
  if (!L?.theory) return `<div class="card empty">${I.book}<p>Teoria non disponibile per questa lezione.</p></div>`;
  const html = await fetch(`data/${S.id}/t/${n}.html?v=${subjects.find((s) => s.id === S.id)?.v || 0}`).then((r) => r.text());
  const withT = S.lessons.filter((l) => l.theory);
  const i = withT.indexOf(L), prev = withT[i - 1], next = withT[i + 1];
  const nq = (S.byLesson[n] || []).filter(inPractice).length;
  setTimeout(() => {
    if (anchor?.startsWith("hl-")) notesCtl?.scrollTo(anchor.slice(3));
    else if (anchor?.startsWith("q-")) focusTheory($("#lesson"), S.byId[anchor.slice(2)]);
    else if (anchor) document.getElementById(anchor)?.scrollIntoView({ block: "start" });
  }, 60);
  return `
  <div class="lesson-top"><div class="lesson-head"><a class="icon-btn" href="#/teoria" aria-label="Indietro">${I.left}</a>
    ${L.genTheory ? `<span class="badge warn" title="Da verificare con le dispense">Riassunto generato</span>` : ""}
    <span style="flex:1"></span>
    <button class="btn secondary sm" data-act="annot" aria-pressed="false">${I.pen}Annota</button></div>
  ${slideBtns(L)}
  ${annotBar()}</div>
  <article class="card prose annotable" id="lesson" data-n="${n}">${html}</article>
  <div class="theory-foot">
    ${prev ? `<a class="btn secondary" href="#/teoria/${S.id}/${prev.n}" aria-label="Lezione precedente">${I.left}</a>` : ""}
    ${nq ? `<button class="btn block" data-act="lesson" data-n="${n}">${I.study}Esercitati · ${nq}</button>` : `<span style="flex:1"></span>`}
    ${next ? `<a class="btn secondary" href="#/teoria/${S.id}/${next.n}" aria-label="Lezione successiva">${I.chev}</a>` : ""}
  </div>`;
}

// barra degli strumenti per annotare: evidenziatore (4 colori), penna (colori e spessori), gomma, annulla, mostra/nascondi
let annot = { tool: "hl", color: 0, pen: 0, width: 1 };
const annotBar = () => `<div class="annot-bar" id="annotbar" hidden role="toolbar" aria-label="Strumenti per annotare">
  <div class="annot-group" aria-label="Evidenziatore">
    ${HL_COLORS.map((c, i) => `<button class="swatch hl-${i} ${annot.tool === "marker" && annot.color === i ? "on" : ""}" data-act="hlc" data-c="${i}" aria-label="Evidenziatore ${c}" aria-pressed="${annot.tool === "marker" && annot.color === i}"></button>`).join("")}
  </div>
  <div class="annot-group" aria-label="Penna">
    ${INK_COLORS.map((c, i) => `<button class="swatch ink ${annot.tool === "pen" && annot.pen === i ? "on" : ""}" style="--c:${c}" data-act="penc" data-c="${i}" aria-label="Penna, colore ${i + 1}"></button>`).join("")}
    <button class="tool" data-act="penw" aria-label="Spessore della penna">${INK_WIDTHS.map((w, i) => `<i class="${annot.width === i ? "on" : ""}" style="height:${w + 1}px"></i>`).join("")}</button>
  </div>
  <div class="annot-group">
    <button class="tool ${annot.tool === "eraser" ? "on" : ""}" data-act="eraser" aria-label="Gomma">${I.eraser}</button>
    <button class="tool" data-act="undo" aria-label="Annulla">${I.undo}</button>
    <button class="tool" data-act="inkvis" aria-label="Mostra o nascondi la scrittura a mano">${I.eye}</button>
  </div>
  <p class="annot-hint">${{
    hl: "Tocca un colore e passa sul testo con la Apple Pencil, oppure seleziona il testo e tocca un colore. Tocca un'evidenziazione per aggiungere una nota.",
    marker: "Passa sul testo con la Apple Pencil (o il mouse): l'evidenziazione si allinea alle parole. Tocca di nuovo il colore per smettere. Doppio tocco con il dito: gomma.",
    pen: "Scrivi con la Apple Pencil (o il mouse); con il dito scorri la pagina. Doppio tocco con il dito: gomma.",
    eraser: "Passa su tratti ed evidenziazioni da cancellare. Doppio tocco con il dito: torni allo strumento di prima.",
  }[annot.tool]}</p>
</div>`;
// gomma ↔ strumento di prima (pulsante gomma o doppio tocco con il dito)
function toggleEraser() {
  if (annot.tool === "eraser") annot.tool = annot.prev || "pen";
  else { annot.prev = annot.tool; annot.tool = "eraser"; }
  notesCtl?.setTool(annot.tool, { color: annot.pen, width: annot.width, hlColor: annot.color });
  refreshAnnotBar();
  toast({ eraser: "Gomma", pen: "Penna", marker: "Evidenziatore", hl: "Selezione" }[annot.tool]);
}
function refreshAnnotBar() {
  const bar = $("#annotbar");
  if (!bar) return;
  const open = !bar.hidden;
  bar.outerHTML = annotBar();
  $("#annotbar").hidden = !open;
}
function editHighlight(id) {
  const h = notesCtl.get(id);
  openSheet(`<h3>Evidenziazione</h3>
    <blockquote class="hl-quote hlq-${h.c}">${esc(h.q.length > 240 ? h.q.slice(0, 240) + "…" : h.q)}</blockquote>
    <div class="annot-group" style="margin:12px 0">${HL_COLORS.map((c, i) => `<button class="swatch hl-${i} ${h.c === i ? "on" : ""}" data-act="hlrecolor" data-id="${id}" data-c="${i}" aria-label="${c}"></button>`).join("")}</div>
    <label class="small muted" for="hlnote">Nota</label>
    <textarea class="answer" id="hlnote" rows="3" placeholder="Scrivi una nota su questo passaggio…">${esc(h.n || "")}</textarea>
    <div class="grid g2" style="margin-top:12px">
      <button class="btn danger" data-act="hldel" data-id="${id}">Togli</button>
      <button class="btn" data-act="hlsave" data-id="${id}">Salva</button>
    </div>`, sheetCtl ? "sheet2" : "sheet");
}

// pagina con tutti gli appunti della materia
views.appunti = () => {
  const nt = getNotes();
  const hls = Object.entries(nt.hl).filter(([, h]) => !h.del);
  const inkBy = {};
  for (const s of Object.values(nt.ink)) if (!s.del) inkBy[s.l] = (inkBy[s.l] || 0) + 1;
  const lessons = [...new Set([...hls.map(([, h]) => h.l), ...Object.keys(inkBy).map(Number)])].sort((a, b) => a - b);
  if (!lessons.length) return `<div class="card empty">${I.pen}<p>Nessun appunto ancora. Apri una lezione di teoria e tocca <b>Annota</b> per evidenziare o scrivere con la Apple Pencil.</p></div>`;
  return lessons.map((n) => {
    const L = S.lessons.find((l) => l.n === n);
    const items = hls.filter(([, h]) => h.l === n).sort((a, b) => a[1].b0 - b[1].b0 || a[1].s - b[1].s);
    return `<section class="section"><div class="section-h"><h2>${L ? `Lez. ${pad3(n)} · ${esc(L.title)}` : `Lezione ${n}`}</h2>
      <a href="#/teoria/${S.id}/${n}">Apri</a></div>
      ${inkBy[n] ? `<p class="muted small" style="margin:0 4px 8px">${I.pen} ${inkBy[n]} ${inkBy[n] === 1 ? "tratto" : "tratti"} a mano</p>` : ""}
      <div class="list">${items.map(([id, h]) => `<a class="row hl-row" href="#/teoria/${S.id}/${n}/hl-${id}">
        <span class="hl-dot hlq-${h.c}"></span><div class="grow"><div class="t">${esc(h.q.length > 160 ? h.q.slice(0, 160) + "…" : h.q)}</div>${h.n ? `<div class="s">${esc(h.n)}</div>` : ""}</div></a>`).join("")}</div></section>`;
  }).join("");
};

views.scheda = () => `
  <div class="card"><h2 style="font-size:22px">${esc(S.name)}</h2>
    <p class="muted" style="margin:6px 0 0">${[S.corso, S.docente && "Prof. " + S.docente, S.cfu && S.cfu + " CFU", S.aa && "A.A. " + S.aa].filter(Boolean).map(esc).join(" · ")}</p></div>
  ${S.scheda.map((s) => `<details class="card section" ${/programma|modalit/i.test(s.title) ? "open" : ""}><summary style="font-weight:750;cursor:pointer">${esc(s.title)}</summary><div class="prose" style="margin-top:10px;font-size:15px">${s.html}</div></details>`).join("")}`;

views.altro = () => `
  <div class="list">
    <a class="row" href="#/cerca"><span class="lnum">${I.search}</span><div class="grow"><div class="t">Cerca</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/appunti"><span class="lnum">${I.pen}</span><div class="grow"><div class="t">Appunti</div><div class="s">Evidenziazioni e note sulla teoria</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/esiti"><span class="lnum">${I.trophy}</span><div class="grow"><div class="t">Esiti esami</div><div class="s">Voti, media e andamento degli esami veri</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/preferiti"><span class="lnum" style="background:var(--warn-soft);color:#f5b301">${I.star}</span><div class="grow"><div class="t">Preferiti</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/errori"><span class="lnum" style="background:var(--ko-soft);color:var(--ko)">${I.redo}</span><div class="grow"><div class="t">Ripasso errori</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/scheda"><span class="lnum">${I.doc}</span><div class="grow"><div class="t">Scheda corso</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <a class="row" href="#/impostazioni"><span class="lnum">${I.gear}</span><div class="grow"><div class="t">Impostazioni</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</a>
    <button class="row" data-act="addsubj"><span class="lnum">${I.plus}</span><div class="grow"><div class="t">Aggiungi una materia</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</button>
  </div>`;

function qList(qs, empty) {
  if (!qs.length) return `<div class="card empty">${I.star}<p>${empty}</p></div>`;
  return qs.map((q, i) => reviewItem(q, { idx: i + 1 })).join("");
}
views.preferiti = () => {
  const st = stats();
  const qs = st.fav.map((id) => S.byId[id]).filter(Boolean);
  return `${qs.length ? `<button class="btn block" data-act="favquiz" style="margin-bottom:14px">Esercitati sui preferiti (${qs.length})</button>` : ""}
    ${qList(qs, "Tocca la stella su una domanda per salvarla qui.")}`;
};
views.errori = () => {
  const st = stats();
  const qs = S.questions.filter((q) => validQ(q) && isToReview(st.q[q.id]));
  return `<p class="muted small" style="margin:0 4px 12px">Qui trovi le domande la cui ultima risposta era sbagliata. Escono dalla lista appena le azzecchi.</p>
    ${qs.length ? `<button class="btn block" data-act="review" style="margin-bottom:14px">Ripassa ${qs.length} domande</button>` : ""}
    ${qList(qs, "Nessun errore da ripassare.")}`;
};

const ago = (t) => { const d = new Date(t), today = localDay(), day = localDay(t), hm = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  return day === today ? `oggi alle ${hm}` : day === localDay(Date.now() - 864e5) ? `ieri alle ${hm}` : `il ${fmtDate(t)}`; };
views.impostazioni = () => {
  const last = store.get("ecq:lastBackup", 0), lastSync = store.get("ecq:lastSync", 0), syncOk = lastSync && !syncErr;
  return `
  <div class="list">
    <div class="toggle-row"><b>Aspetto</b><div class="seg">${[["auto", "Auto"], ["light", "Chiaro"], ["dark", "Scuro"]].map(([k, t]) => `<button data-theme="${k}" class="${settings.theme === k ? "on" : ""}">${t}</button>`).join("")}</div></div>
    <div class="toggle-row"><div><b>Ordine casuale</b><div class="muted small">Mescola le domande nelle esercitazioni</div></div>
      <label class="switch"><input type="checkbox" data-set="shuffle" ${settings.shuffle ? "checked" : ""}><span></span></label></div>
    <div class="toggle-row"><div><b>Mescola le risposte</b><div class="muted small">Cambia l'ordine delle opzioni, così impari la risposta e non la sua posizione</div></div>
      <label class="switch"><input type="checkbox" data-set="shuffleOpts" ${settings.shuffleOpts ? "checked" : ""}><span></span></label></div>
  </div>
  <div class="section-h" style="margin-top:22px"><h2>${esc(S.short || S.name)}</h2></div>
  <div class="list">
    <div class="toggle-row"><div><b>Esame da paniere</b><div class="muted small">Sì: le domande d'esame vengono dal paniere e il piano punta a saperlo tutto. No: il piano usa tutte le domande e la teoria.</div></div>
      <label class="switch"><input type="checkbox" data-setsubj="pan" ${panExam() ? "checked" : ""}><span></span></label></div>
    <div class="toggle-row"><div><b>Esame già prenotato</b><div class="muted small">Spegne l'avviso a tutto schermo della settimana prima</div></div>
      <label class="switch"><input type="checkbox" data-setsubj="examBooked" ${settings.examBooked[S.id] ? "checked" : ""}><span></span></label></div>
    <div class="toggle-row"><div><b>Data dell'esame</b><div class="muted small">Serve al piano di studio giornaliero</div></div>
      <input type="date" class="date" data-date value="${settings.examDate[S.id] || ""}"></div>
  </div>
  <div class="section-h" style="margin-top:22px"><h2>Account</h2></div>
  <div class="list">
    <button class="row" data-act="account"><span class="lnum">${I.gear}</span><div class="grow"><div class="t">${esc(cloud.nameOf(cloud.current()?.email))}</div><div class="s">Cambia username o password, sincronizza, esci</div></div>${I.chev.replace("<svg", '<svg class="chev"')}</button>
  </div>
  <div class="section-h" style="margin-top:22px"><h2>Backup</h2></div>
  <div class="list">
    <div class="row"><span class="lnum" style="${syncOk ? "background:var(--ok-soft);color:var(--ok)" : "background:var(--ko-soft);color:var(--ko)"}">${syncOk ? "✓" : "!"}</span><div class="grow"><div class="t">Online (account)</div>
      <div class="s">${lastSync ? `Ultima sincronizzazione ${ago(lastSync)}` : "Mai sincronizzato"}${!syncOk && syncMsg ? ` · ${esc(syncMsg)}` : ""}</div></div>
      <button class="btn secondary sm" data-act="syncnow">${I.redo}Ora</button></div>
    <button class="row" data-act="export"><span class="lnum" style="${last && Date.now() - last < 7 * 864e5 ? "background:var(--ok-soft);color:var(--ok)" : "background:var(--warn-soft);color:var(--warn)"}">${I.save}</span><div class="grow"><div class="t">Su file (locale)</div><div class="s">${last ? `Ultimo backup ${ago(last)}` : "Mai salvato"} · tocca per salvarne uno nuovo (statistiche, esami, preferiti e appunti di tutte le materie)</div></div></button>
    <label class="row" style="cursor:pointer"><span class="lnum">${I.redo}</span><div class="grow"><div class="t">Carica backup</div><div class="s">Unisce i dati del file a quelli di questo dispositivo, senza doppioni</div></div>
      <input type="file" accept=".json,application/json" data-import hidden></label>
  </div>
  <p class="muted small" style="margin:10px 4px">Con l'account i dati si sincronizzano da soli tra i tuoi dispositivi (all'apertura, pochi secondi dopo ogni modifica e quando torni nell'app). Il backup su file è una copia di sicurezza in più: conviene salvarlo ogni tanto in iCloud Drive.</p>
  <div class="section-h" style="margin-top:22px"><h2>Aggiornamenti</h2></div>
  <div class="list">${updateRows()}</div>
  <div class="section list">
    <button class="row" data-act="addsubj"><span class="lnum">${I.plus}</span><div class="grow"><div class="t">Aggiungi una materia</div><div class="s">Come caricare un nuovo paniere</div></div></button>
    <button class="row" data-act="reset"><span class="lnum" style="background:var(--ko-soft);color:var(--ko)">${I.redo}</span><div class="grow"><div class="t" style="color:var(--ko)">Azzera statistiche di ${esc(S.short || S.name)}</div><div class="s">Simulazioni, risposte e preferiti di questa materia (gli esiti degli esami veri restano)</div></div></button>
  </div>
  <p class="muted small" style="margin:18px 4px">I dati sono su questo dispositivo e, con l'account, nel cloud. ${subjects.length} materie · ${S.questions.length} domande in ${esc(S.short)}.</p>`;
};

// ---------- ricerca in domande e teoria
const plainNorm = (h) => norm(h.replace(/<span class="m[^"]*">([\s\S]*?)<\/span>/g, " $1 ").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&"));
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
let searchQ = "";
async function theoryTexts() {
  if (!S.tt) {
    const v = subjects.find((s) => s.id === S.id)?.v || 0;
    S.tt = await Promise.all(S.lessons.filter((L) => L.theory).map(async (L) =>
      ({ L, raw: (await fetch(`data/${S.id}/t/${L.n}.html?v=${v}`).then((r) => r.text()).catch(() => ""))
        .replace(/<span class="m[^"]*">[\s\S]*?<\/span>/g, " … ").replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ") })));
    for (const x of S.tt) x.txt = norm(x.raw); // stessa lunghezza del testo originale: gli accenti tolti non spostano gli indici
  }
  return S.tt;
}
async function searchResults(q) {
  const w = norm(q.trim());
  if (w.length < 3) return `<p class="muted small" style="margin:12px 4px">Scrivi almeno 3 lettere.</p>`;
  const qs = S.questions.filter((x) => validQ(x) && plainNorm(x.t + " " + (x.o || []).join(" ")).includes(w));
  const th = (await theoryTexts()).map(({ L, txt, raw }) => ({ L, n: txt.split(w).length - 1, i: txt.indexOf(w), txt: raw })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  return `
    <div class="section-h"><h2>Teoria · ${th.length} lezioni</h2></div>
    ${th.length ? `<div class="list">${th.slice(0, 15).map(({ L, n, i, txt }) => `<a class="row" href="#/teoria/${S.id}/${L.n}"><span class="lnum">${pad3(L.n)}</span>
      <div class="grow"><div class="t">${esc(L.title)}</div><div class="s">${n} volte · …${esc(txt.slice(Math.max(0, i - 50), i + 70))}…</div></div></a>`).join("")}</div>` : `<p class="muted small">Nessuna lezione.</p>`}
    <div class="section-h" style="margin-top:18px"><h2>Domande · ${qs.length}</h2>${qs.length ? `<button data-act="searchquiz">Esercitati</button>` : ""}</div>
    ${qs.slice(0, 40).map((x, i) => reviewItem(x, { idx: i + 1 })).join("")}
    ${qs.length > 40 ? `<p class="muted small">…e altre ${qs.length - 40}. Affina la ricerca.</p>` : ""}`;
}
views.cerca = async () => `
  <input type="search" class="search" id="search" placeholder="Cerca in domande e teoria (es. entalpia)" value="${esc(searchQ)}" autocomplete="off">
  <div id="sres">${searchQ ? await searchResults(searchQ) : ""}</div>`;

// ---------- runner
views.quiz = () => {
  if (!sess) { location.replace("#/"); return ""; }
  if (sess.subj !== S.id) { loadSubject(sess.subj).then(route); return ""; }
  document.body.classList.add("runner");
  const q = S.byId[sess.ids[sess.i]];
  const n = sess.ids.length, exam = sess.mode === "exam";
  const a = sess.ans[q.id];
  const done = sess.done[q.id];
  const st = stats();
  const fav = st.fav.includes(q.id);
  const answeredN = sess.ids.filter((id) => sess.ans[id] !== undefined && sess.ans[id] !== "").length;
  let body;
  const order = sess.perm?.[q.id] || q.o?.map((_, i) => i);
  if (q.type === "closed") {
    body = `<div class="opts">${order.map((i, pos) => {
      let cls = "";
      if (done) cls = isRight(q, i) ? "right" : i === a ? "wrong" : "";
      else if (a === i) cls = "sel";
      return `<button class="opt ${cls}" data-act="pick" data-i="${i}" ${done ? "disabled" : ""}><span class="l">${"ABCDE"[pos]}</span><span class="ot">${q.o[i]}</span></button>`;
    }).join("")}</div>`;
  } else {
    body = `<textarea class="answer" id="answer" placeholder="Scrivi qui la tua risposta…" ${done ? "readonly" : ""} autocapitalize="sentences" spellcheck="true">${esc(a || "")}</textarea>`;
  }
  let fb = "";
  if (done) fb = feedback(q, a, order);
  // indizi e teoria: nelle esercitazioni e nell'esame con teoria, non nell'esame simulato
  const blind = !!sess.blind?.[q.id];
  const helps = (!exam || sess.open) && !blind;
  const nh = sess.hints?.[q.id] || 0;
  const hintsHtml = helps && nh ? `<ol class="hints">${q.h.slice(0, nh).map((h, i) => `<li><b>Indizio ${i + 1}</b> ${optLetters(h, order)}</li>`).join("")}</ol>` : "";
  const hasTheory = S.lessons.some((l) => l.theory);
  const tools = helps && !done && (q.h?.length > nh || hasTheory) ? `<div class="q-tools">
    ${q.h?.length > nh ? `<button class="btn secondary" data-act="hint">${I.bulb}${nh ? "Altro indizio" : "Indizio"} · ${nh}/${q.h.length}</button>` : ""}
    ${hasTheory ? `<button class="btn secondary" data-act="theory" data-n="${q.l}">${I.book}Teoria</button>` : ""}</div>` : "";
  const last = sess.i === n - 1;
  const nav = sess.ids.map((id, i) => {
    const qq = S.byId[id], d = sess.done[id], aa = sess.ans[id];
    let cls = i === sess.i ? "cur " : "";
    if (!exam && d) cls += qq.type === "closed" ? (isRight(qq, aa) ? "ok" : "ko") : gradeOpen(qq, aa).pts >= 2 ? "ok" : "ko";
    else if (aa !== undefined && aa !== "") cls += "done";
    if (qq.type === "open") cls += " open";
    return `<button class="${cls}" data-act="go" data-i="${i}">${i + 1}</button>`;
  }).join("");
  const primary = !exam && !done
    ? (q.type === "open" ? `<button class="btn" data-act="check">Verifica</button>` : `<button class="btn secondary" data-act="next">Salta</button>`)
    : last ? `<button class="btn" data-act="finish">${exam ? "Consegna" : "Termina"}</button>` : `<button class="btn" data-act="next">Avanti</button>`;
  return `
  <div class="run-top">
    <button class="icon-btn" data-act="quit" aria-label="Esci">${I.x}</button>
    <div class="title"><b>${esc(sess.title)}</b><small>${esc(sess.sub)} · ${answeredN}/${n} risposte</small></div>
    ${sess.deadline ? `<span class="timer" id="timer">--:--</span>` : ""}
    <button class="icon-btn" data-act="navtoggle" aria-label="Elenco domande">${I.grid}</button>
  </div>
  <div class="progress"><span style="width:${((sess.i + 1) / n) * 100}%"></span></div>
  <div class="run-grid">
    <div>
      <div class="card q-card">
        <div class="q-meta"><div class="grow" style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge acc">Domanda ${sess.i + 1} di ${n}</span>
          ${q.type === "open" ? `<span class="badge warn">Aperta · 0–3 punti</span>` : ""}
          ${q.src !== "paniere" ? `<span class="badge">${q.src === "gen" ? "Generata" : "Extra"}</span>` : ""}
          ${blind ? `<span class="badge acc" title="Già vista in studio: ora rispondi senza aiuti">A prova · senza aiuti</span>` : ""}
          ${q.u ? `<span class="badge ko">Risposta da verificare</span>` : ""}</div>
          <button class="icon-btn ${fav ? "on" : ""}" data-act="fav" data-id="${q.id}" aria-label="Preferito">${fav ? I.starFill : I.star}</button>
        </div>
        <div class="q-text">${q.t}</div>
        ${hintsHtml}
        ${body}
        ${tools}
        ${fb}
        <div class="run-actions">
          ${sess.i > 0 ? `<button class="btn secondary" data-act="prev" style="flex:0 0 56px" aria-label="Precedente">${I.left}</button>` : ""}
          ${primary}
        </div>
      </div>
      <p class="muted small" style="margin:10px 4px">${esc(q.ref)} · Lez. ${pad3(q.l)}</p>
    </div>
    <aside class="run-side card" id="runside">
      <b>Domande</b>
      <div class="navgrid" style="margin:12px 0 14px">${nav}</div>
      <button class="btn block ${exam ? "" : "secondary"}" data-act="finish">${exam ? "Consegna esame" : "Termina esercitazione"}</button>
    </aside>
  </div>`;
};

const trap = (q) => (q.tr ? `<div class="note trap-note"><b>⚠ Domanda a trabocchetto</b> ${q.tr}</div>` : "");
const critList = (g) => `<ul class="crit">${CRITERIA.map(([t, d], i) => `<li class="${g.crit[i] ? "ok" : "ko"}" title="${esc(d)}">${g.crit[i] ? "✓" : "✕"} ${t}</li>`).join("")}</ul>`;
function feedback(q, a, order) {
  const theory = q.th || `#/teoria/${S.id}/${q.l}/q-${q.id}`;
  const hasTheory = q.th || S.lessons.find((l) => l.n === q.l)?.theory;
  const tlink = hasTheory ? `<a href="${theory}" data-act="theorylink">Vai alla teoria →</a>` : "";
  if (q.type === "closed") {
    const ok = isRight(q, a);
    const L = "ABCDE"[order.indexOf(q.c)];
    return `<div class="feedback ${ok ? "ok" : "ko"}"><h3>${ok ? "✓ Corretto" : a === undefined ? "Risposta corretta: " + L : "✕ Sbagliato — corretta: " + L}</h3>
      ${trap(q)}
      ${q.e ? `<details class="more" ${ok ? "" : "open"}><summary>Spiegazione</summary><div class="explain">${q.e}</div></details>` : ""}
      <div style="margin-top:10px;font-weight:600">${tlink}</div></div>`;
  }
  const g = gradeOpen(q, a);
  return `<div class="feedback ${g.pts >= 2 ? "ok" : g.pts === 1 ? "mid" : "ko"}"><h3>${g.pts}/3 punti <span class="muted small" style="font-weight:500">correzione automatica indicativa</span></h3>
    ${critList(g)}
    ${g.hit.length || g.miss.length ? `<div class="kw">${g.hit.map((k) => `<span class="badge ok">✓ ${esc(k.split("|")[0])}</span>`).join("")}${g.miss.map((k) => `<span class="badge ko">✕ ${esc(k.split("|")[0])}</span>`).join("")}</div>` : ""}
    ${g.hasNum ? `<div class="small" style="margin-top:6px">${g.numOk ? "✓ Risultato numerico corretto" : "✕ Risultato numerico non trovato o diverso"}</div>` : ""}
    <details class="more" open><summary>Risposta modello</summary><div class="explain ans">${q.a || "<p class='muted'>Non disponibile</p>"}</div></details>
    <div style="margin-top:10px;font-weight:600">${tlink}</div></div>`;
}

function reviewItem(q, { idx, a, p, h, m, rid, i: itemI, showAnswer = true } = {}) {
  const st = stats();
  const fav = st.fav.includes(q.id);
  let status = "na", sym = "–";
  if (p !== undefined) {
    if (q.type === "closed") { status = a === undefined ? "na" : p ? "ok" : "ko"; sym = a === undefined ? "–" : p ? "✓" : "✕"; }
    else { status = !a ? "na" : p >= 2 ? "ok" : p === 1 ? "mid" : "ko"; sym = a ? p : "–"; }
  }
  // anteprima: testo HTML così com'è (entità e formule intatte), senza blocchi e immagini; il taglio lo fa il CSS
  const snippet = q.t.replace(/<img[^>]*>/g, "[figura]").replace(/<(?!\/?span\b)[^>]+>/g, " ");
  let body = `<div class="q-text" style="font-size:16px">${q.t}</div>`;
  if (q.type === "closed") {
    if (p !== undefined && a !== undefined && !isRight(q, a)) body += `<div class="ans-line ko"><b>La tua risposta</b>${q.o[a]}</div>`;
    if (p !== undefined && a === undefined) body += `<div class="ans-line na"><b>Non risposta</b>0 punti</div>`;
    if (showAnswer) body += `<div class="ans-line ok"><b>Risposta corretta</b>${q.o[q.c]}</div>`;
    if (q.tr) body += trap(q);
    if (q.e) body += `<details class="more"><summary>Spiegazione</summary><div class="explain">${q.e}</div></details>`;
  } else {
    if (p !== undefined) {
      const g = gradeOpen(q, a);
      body += `<div class="ans-line ${a ? (p >= 2 ? "ok" : "ko") : "na"}"><b>La tua risposta · ${p}/3${m ? " · corretto da te" : ""}</b>${a ? esc(a).replace(/\n/g, "<br>") : "Non risposta"}</div>`;
      if (a) body += critList(g);
      if (a && (g.hit.length || g.miss.length)) body += `<div class="kw">${g.hit.map((k) => `<span class="badge ok">✓ ${esc(k.split("|")[0])}</span>`).join("")}${g.miss.map((k) => `<span class="badge ko">✕ ${esc(k.split("|")[0])}</span>`).join("")}</div>`;
      if (rid !== undefined) body += `<div class="fix"><span class="small"><b>Correggi il voto</b> se la correzione automatica ha sbagliato (confronta con la risposta modello):</span>
        <div class="seg">${[0, 1, 2, 3].map((v) => `<button data-act="setpts" data-rid="${rid}" data-i="${itemI}" data-p="${v}" class="${p === v ? "on" : ""}">${v}</button>`).join("")}</div></div>`;
    }
    body += `<details class="more" ${p !== undefined ? "open" : ""}><summary>Risposta modello</summary><div class="explain ans">${q.a || ""}</div></details>`;
  }
  if (q.h) body += `<details class="more"><summary>Indizi${h ? ` · ne hai usati ${h}` : ""}</summary><ol class="hints">${q.h.map((x, i) => `<li><b>Indizio ${i + 1}</b> ${optLetters(x)}</li>`).join("")}</ol></details>`;
  const hasTheory = q.th || S.lessons.find((l) => l.n === q.l)?.theory;
  body += `<div style="display:flex;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap">
    ${hasTheory ? `<a class="btn secondary" style="min-height:40px;font-size:14px" href="${q.th || `#/teoria/${S.id}/${q.l}/q-${q.id}`}">${I.book}Teoria · Lez. ${pad3(q.l)}</a>` : `<span class="muted small">Teoria non ancora disponibile</span>`}
    <span class="muted small" style="flex:1">${esc(q.ref)}</span>
    <button class="icon-btn ${fav ? "on" : ""}" data-act="fav" data-id="${q.id}" aria-label="Preferito">${fav ? I.starFill : I.star}</button></div>`;
  return `<details class="card review-item" data-status="${status}" data-type="${q.type}">
    <summary><span class="st ${status}">${sym}</span><div class="qt"><span class="snip">${idx ? `<span class="muted">${idx}.</span> ` : ""}${snippet}${h ? ` <span class="badge warn">${I.bulb}${h}</span>` : ""}</span><span class="when-open muted">${idx ? `Domanda ${idx}` : "Domanda"}${q.src !== "paniere" ? ` · ${q.src === "gen" ? "generata" : "extra"}` : ""}</span></div></summary>
    <div class="body">${body}</div></details>`;
}

views.risultati = (id) => {
  document.body.classList.remove("runner");
  const st = stats();
  const r = id === "pratica" ? st.lastPractice : st.exams.find((e) => e.id === id);
  if (!r) return `<div class="card empty"><p>Risultato non trovato.</p></div>`;
  const items = r.items.filter((it) => S.byId[it.id]);
  const nClosed = items.filter((it) => S.byId[it.id].type === "closed").length;
  const okClosed = items.filter((it) => S.byId[it.id].type === "closed" && it.p).length;
  const wrong = items.filter((it) => (S.byId[it.id].type === "closed" ? !it.p : it.p < 2));
  const exam = r.mode === "exam";
  const nHints = items.reduce((s, it) => s + (it.h || 0), 0);
  return `
  <div class="score ${exam && !r.passed ? "fail" : !exam && r.score / r.max < 0.6 ? "fail" : ""}">
    <div class="big">${r.score}<small>/${r.max}</small></div>
    <div class="res">${exam ? (r.passed ? "Promosso" : "Non superato") + (r.open ? " · con teoria" : "") : `${pct(r.score, r.max)}% di punteggio`}</div>
    <div class="sub">${exam ? `Soglia 18/30 · ` : ""}Crocette ${okClosed}/${nClosed}${items.length > nClosed ? ` · Aperte ${r.openPts}/${(items.length - nClosed) * 3}` : ""} · ${fmtTime(r.dur)}${nHints ? ` · ${nHints} indizi` : ""}</div>
  </div>
  ${r.open ? `<p class="muted small" style="margin:10px 4px 0">Esame con teoria e indizi: è nello storico ma non conta nella media, nel grafico e nelle promozioni.</p>` : ""}
  <div class="section grid g2">
    ${exam ? `<button class="btn" data-act="exam">${I.redo}Nuovo esame</button>` : `<a class="btn" href="#/studio">${I.study}Studio</a>`}
    <button class="btn secondary" data-act="retrywrong" data-id="${id}" ${wrong.length ? "" : "disabled"}>Ripassa ${wrong.length} errori</button>
  </div>
  <div class="section">
    <div class="chips" id="filters">
      ${[["all", "Tutte", items.length], ["ko", "Sbagliate", items.filter((it) => (S.byId[it.id].type === "closed" ? it.a !== undefined && !it.p : it.a && it.p < 2)).length],
        ["ok", "Corrette", items.filter((it) => (S.byId[it.id].type === "closed" ? it.p : it.p >= 2)).length],
        ["na", "Non date", items.filter((it) => it.a === undefined || it.a === "").length], ["open", "Aperte", items.length - nClosed]]
        .map(([k, t, c], i) => `<button class="chip ${i ? "" : "on"}" data-filter="${k}">${t} · ${c}</button>`).join("")}
    </div>
    <div id="review">${r.items.map((it, i) => (S.byId[it.id] ? reviewItem(S.byId[it.id], { idx: i + 1, ...it, rid: id, i }) : "")).join("")}</div>
  </div>`;
};

// ---------- router
let timerInt = null;
// ultima posizione nella sezione Teoria, per materia: { h: "#/teoria/<id>/<n>" o "#/teoria", y: scroll }
const theoryPos = () => store.get("ecq:theorypos", {})[S.id];
let posT;
function saveTheoryPos() {
  const m = location.hash.match(/^#\/teoria(\/[^/]+\/[^/]+)?/);
  if (!m || !S || !$("#sheet").hidden) return;
  const all = store.get("ecq:theorypos", {}); all[S.id] = { h: m[0], y: Math.round(scrollY) }; store.set("ecq:theorypos", all);
}
window.addEventListener("scroll", () => { clearTimeout(posT); posT = setTimeout(saveTheoryPos, 250); }, { passive: true });
async function route() {
  if (!S) return; // cambio di link durante l'avvio: ci pensa start() a disegnare
  const tp = theoryPos();
  const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  let [name, ...args] = parts;
  if (name === "teoria" && args[0] && args[0] !== S.id && subjects.some((s) => s.id === args[0])) await loadSubject(args[0]);
  if (name === "teoria") args = args.slice(0);
  const view = views[name] ?? views[""];
  if (name !== "quiz") document.body.classList.remove("runner");
  if (name !== "teoria" && $("#pdfpane")) closeSlide();
  renderShell(name in views ? name : "");
  const html = await view(...args);
  notesCtl?.destroy(); notesCtl = null;
  $("#view").innerHTML = html;
  renderMath($("#view"));
  const lessonEl = $("#lesson");
  if (lessonEl) {
    notesCtl = mountNotes(lessonEl, { lesson: +lessonEl.dataset.n, get: () => getNotes(), save: (n) => saveNotes(n), onHighlightTap: editHighlight,
      onDoubleTap: toggleEraser });
    annot.tool = "hl"; notesCtl.setTool("hl");
  }
  if (name !== "teoria" || !args[2]) window.scrollTo(0, name === "teoria" && tp?.h === location.hash ? tp.y : 0);
  if (name === "teoria") saveTheoryPos();
  clearInterval(timerInt);
  if (name === "quiz" && sess?.deadline) {
    const tick = () => {
      const left = (sess.deadline - Date.now()) / 1000;
      const t = $("#timer");
      if (t) { t.textContent = fmtTime(Math.max(0, left)); t.classList.toggle("low", left < 300); }
      if (left <= 0) { clearInterval(timerInt); toast("Tempo scaduto: esame consegnato"); gradeSession(); }
    };
    tick(); timerInt = setInterval(tick, 1000);
  }
  if (name === "quiz") $("#answer")?.addEventListener("input", (e) => { sess.ans[S.byId[sess.ids[sess.i]].id] = e.target.value; saveSess(); });
}

// ---------- azioni
// #sheet2 sta sopra #sheet: serve a modificare un'evidenziazione senza chiudere la teoria aperta da una domanda
function openSheet(html, id = "sheet") {
  const sh = $("#" + id);
  sh.innerHTML = `<div class="panel" role="dialog"><div class="grab"></div>${html}</div>`;
  sh.hidden = false;
}
let sheetCtl = null; // appunti montati sulla teoria nel pannello
function closeSheet() {
  if (!$("#sheet2").hidden) { pdfJob++; $("#sheet2").hidden = true; $("#sheet2").classList.remove("wide", "pdf-sheet"); return; }
  $("#sheet").hidden = true; $("#sheet").classList.remove("wide"); $("#sheet2").classList.remove("wide");
  if (sheetCtl) { sheetCtl.destroy(); if (notesCtl === sheetCtl) notesCtl = null; sheetCtl = null; }
}
for (const id of ["sheet", "sheet2"]) $("#" + id).addEventListener("click", (e) => { if (e.target.id === id) closeSheet(); });

document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-act],[data-timer],[data-theme],[data-filter]");
  if (!el) return;
  if (el.dataset.timer !== undefined) { settings.timer = +el.dataset.timer; saveSettings(); return route(); }
  if (el.dataset.theme) { settings.theme = el.dataset.theme; saveSettings(); return route(); }
  if (el.dataset.filter) {
    $$("#filters .chip").forEach((c) => c.classList.toggle("on", c === el));
    const f = el.dataset.filter;
    $$("#review .review-item").forEach((it) => {
      const s = it.dataset.status;
      it.hidden = !(f === "all" || (f === "open" ? it.dataset.type === "open" : f === "ok" ? s === "ok" : f === "ko" ? s === "ko" || s === "mid" : s === "na"));
    });
    return;
  }
  const act = el.dataset.act;
  const st = () => stats();
  switch (act) {
    case "subjects":
      openSheet(`<h3>Materia</h3><div class="list">${subjects.map((s) => `<button class="row" data-act="setsubj" data-id="${s.id}">
        <i class="dot" style="background:${s.color}"></i><div class="grow"><div class="t">${esc(s.name)}</div><div class="s">${s.docente ? "Prof. " + esc(s.docente) + " · " : ""}${s.nq} domande</div></div>
        ${s.id === S.id ? `<span class="badge acc">Attiva</span>` : ""}</button>`).join("")}
        <button class="row" data-act="addsubj"><span class="lnum">${I.plus}</span><div class="grow"><div class="t">Aggiungi materia</div></div></button></div>`);
      break;
    case "setsubj": closeSheet(); selLessons = new Set(); await loadSubject(el.dataset.id); route(); break;
    case "addsubj":
      openSheet(`<h3>Aggiungere una materia</h3><div class="prose" style="font-size:15px">
        <ol><li>Metti nella cartella del progetto una nuova cartella con il nome della materia (es. <code>Analisi</code>).</li>
        <li>Dentro metti il <b>paniere</b> in PDF (va bene anche annotato: le risposte evidenziate vengono riconosciute), la <b>scheda del corso</b> e, se li hai, i riassunti di teoria.</li>
        <li>Chiedi a Claude: <i>“aggiungi la materia Analisi”</i>. Estrae domande, risposte, teoria e risposte modello, e la materia compare qui.</li></ol></div>
        <button class="btn block" data-act="closesheet">Ho capito</button>`);
      break;
    case "closesheet": closeSheet(); break;
    case "booked": setSubj("examBooked", S.id, true); $("#fs").hidden = true; toast("Perfetto, non te lo ricordo più"); break;
    case "fsclose": $("#fs").hidden = true; outcomePrompt(); break;
    case "outsave": saveOutcome(el, el.dataset.res); break;
    case "outskip": { const subj = el.closest(".outform").querySelector("[name=subj]").value; clearExamDate(subj); toast("Imposta la data del prossimo appello quando la sai"); closeOutcome(el); break; }
    case "outadd": openSheet(`<h3>Aggiungi un esito</h3>${outcomeForm({ subj: S.id, date: settings.examDate[S.id] || localDay() })}`); break;
    case "outedit": {
      const r = realOf(el.dataset.s).find((x) => x.id === el.dataset.rid);
      openSheet(`<h3>${esc(subjName(el.dataset.s))}</h3>${outcomeForm({ subj: el.dataset.s, date: r.date, rid: r.id })}`); break;
    }
    case "outdel": {
      if (!confirm("Eliminare questo esito?")) break;
      const f = el.closest(".outform"), subj = f.querySelector("[name=subj]").value, s = stats(subj);
      Object.assign(s.real.find((x) => x.id === f.dataset.rid), { del: 1, mt: Date.now() }); // resta come cancellazione, così si propaga agli altri dispositivi
      saveStats(s, subj); closeOutcome(el); break;
    }
    case "exam": newExam(); break;
    case "openexam": newExam(true); break;
    case "annot": {
      const bar = $("#annotbar"); bar.hidden = !bar.hidden;
      el.setAttribute("aria-pressed", String(!bar.hidden)); el.classList.toggle("on", !bar.hidden);
      $("#lesson")?.classList.toggle("annotating", !bar.hidden);
      if (bar.hidden) { annot.tool = "hl"; notesCtl?.setTool("hl"); }
      break;
    }
    case "hlc": {
      // con del testo selezionato lo evidenzia; altrimenti attiva l'evidenziatore (di nuovo lo stesso colore: lo spegne)
      const c = +el.dataset.c;
      if (notesCtl.highlight(c)) break;
      const off = annot.tool === "marker" && annot.color === c;
      annot.tool = off ? "hl" : "marker"; annot.color = c;
      notesCtl.setTool(annot.tool, { hlColor: c });
      refreshAnnotBar(); break;
    }
    case "penc": annot.tool = "pen"; annot.pen = +el.dataset.c; notesCtl.setTool("pen", { color: annot.pen, width: annot.width }); refreshAnnotBar(); break;
    case "penw": annot.width = (annot.width + 1) % INK_WIDTHS.length; annot.tool = "pen"; notesCtl.setTool("pen", { color: annot.pen, width: annot.width }); refreshAnnotBar(); break;
    case "eraser": toggleEraser(); break;
    case "undo": if (!notesCtl.undo()) toast("Niente da annullare"); break;
    case "inkvis": { const on = $("#lesson").classList.toggle("ink-hidden"); notesCtl.refresh(); toast(on ? "Scrittura a mano nascosta" : "Scrittura a mano visibile"); break; }
    case "hlrecolor": notesCtl.updateHighlight(el.dataset.id, { c: +el.dataset.c }); editHighlight(el.dataset.id); break;
    case "hlsave": notesCtl.updateHighlight(el.dataset.id, { n: $("#hlnote").value.trim() || undefined }); closeSheet(); toast("Nota salvata"); break;
    case "hldel": notesCtl.removeHighlight(el.dataset.id); closeSheet(); toast("Evidenziazione tolta"); break;
    case "today": {
      if (sess?.mode === "practice" && sess.plan === S.id) { location.hash = "#/quiz"; break; }
      const s = st(), p = todayPlan(s);
      const blind = {};
      for (const q of [...p.due, ...p.leech]) if (blindQ(s.q[q.id])) blind[q.id] = 1; // già viste in studio: ora a prova, senza aiuti
      practice([...p.due, ...p.leech, ...p.fresh], "Studio di oggi", { blind, plan: true });
      break;
    }
    case "plan":
      openSheet(`<h3>Data dell'esame di ${esc(S.short || S.name)}</h3>
        <p class="muted small" style="margin:0 4px 12px">Il piano divide le domande nuove sui giorni che mancano, in modo da finirle una settimana prima dell'esame (l'ultima settimana è per simulazioni e ripassi), fissa delle prove d'esame complete (più fitte vicino alla data) e si ricalcola da solo se salti dei giorni o se i risultati sono bassi.</p>
        <input type="date" class="date block" data-date value="${settings.examDate[S.id] || ""}">
        <button class="btn block" data-act="closesheet" style="margin-top:14px">Fatto</button>`);
      break;
    case "hint": {
      const q = S.byId[sess.ids[sess.i]];
      sess.hints[q.id] = (sess.hints[q.id] || 0) + 1;
      saveSess();
      const y = window.scrollY; await route(); window.scrollTo(0, y); break;
    }
    case "slide": openSlide(el.dataset.k, el.dataset.t); break;
    case "navtoggle": { // menu laterale nascosto o visibile (schermo largo), ricordato su questo dispositivo
      const h = document.body.classList.toggle("navhidden"); store.set("ecq:navhidden", h);
      el.setAttribute("aria-pressed", !h); el.setAttribute("aria-label", `${h ? "Mostra" : "Nascondi"} il menu laterale`); el.title = `${h ? "Mostra" : "Nascondi"} il menu`; break;
    }
    case "pdfclose": closeSlide(); break;
    case "pdfzoom": {
      const z = Math.min(2.5, Math.max(1, pdfZoom() + 0.25 * +el.dataset.z)); store.set("ecq:pdfzoom", z);
      el.closest(".pdf-pane, .panel").querySelector(".pdf-pages").style.setProperty("--z", z); break;
    }
    case "checkupd": toast("Controllo…"); await refreshUpdate(true); if (!ver.next) toast("Hai già l'ultima versione"); break;
    case "doupd": if (!swReg?.waiting) return refreshUpdate(true); updating = true; route(); swReg.waiting.postMessage("update"); break;
    case "theory": {
      const cq = sess && S.byId[sess.ids[sess.i]];
      if (cq && !sess.done[cq.id]) { (sess.thy ||= {})[cq.id] = 1; saveSess(); } // teoria consultata prima di rispondere: risposta "con aiuti"
      openTheory(+el.dataset.n, cq); break;
    }
    case "setpts": {
      e.preventDefault();
      const s = st(), rid = el.dataset.rid, p = +el.dataset.p;
      const r = rid === "pratica" ? s.lastPractice : s.exams.find((x) => x.id === rid);
      const it = r.items[+el.dataset.i];
      it.p = p; it.m = 1; r.mt = Date.now();
      r.openPts = r.items.filter((x) => S.byId[x.id]?.type === "open").reduce((a, x) => a + x.p, 0);
      r.score = r.items.reduce((a, x) => a + x.p, 0);
      if (r.mode === "exam") r.passed = r.score >= EXAM.pass;
      // anche la statistica della domanda segue il voto corretto
      const ev = s.log.find((x) => x[0] === it.id && x[2] === it.t);
      if (ev) { ev[1] = p >= 2 ? 1 : 0; ev[3] = r.mt; rebuildQ(s); }
      saveStats(s);
      const openItem = el.closest(".review-item"), idx = [...$$("#review .review-item")].indexOf(openItem);
      const y = window.scrollY; await route(); window.scrollTo(0, y);
      $$("#review .review-item")[idx]?.setAttribute("open", "");
      toast(`Voto aggiornato: ${r.score}/${r.max}`);
      break;
    }
    case "export": exportBackup(); break;
    case "account": accountSheet(); break;
    case "syncnow": await syncNow(false); closeSheet(); route(); break;
    case "logout":
      if (!confirm("Uscire? I tuoi dati restano nel cloud; su questo dispositivo vengono rimossi.")) break;
      await syncNow(false);
      if (syncMsg.startsWith("Sincronizzato")) { wipeLocal(); cloud.logout(); location.hash = "#/"; location.reload(); }
      else toast("Prima di uscire serve la rete, per non perdere i progressi");
      break;
    case "searchquiz": {
      const w = norm(searchQ.trim());
      practice(S.questions.filter((x) => validQ(x) && plainNorm(x.t + " " + (x.o || []).join(" ")).includes(w)), `Cerca: ${searchQ}`);
      break;
    }
    case "quick": practice(shuffle(S.questions.filter(validQ)).slice(0, 20), "Quiz veloce"); break;
    case "review": {
      const s = st();
      practice(S.questions.filter((q) => validQ(q) && isToReview(s.q[q.id])), "Ripasso errori");
      break;
    }
    case "favquiz": practice(st().fav.map((id) => S.byId[id]).filter(Boolean), "Preferiti"); break;
    case "lesson": practiceLessons([+el.dataset.n]); break;
    case "sel": {
      const n = +el.dataset.n;
      selLessons.has(n) ? selLessons.delete(n) : selLessons.add(n);
      const y = window.scrollY; await route(); window.scrollTo(0, y); break;
    }
    case "selall": {
      selLessons = selLessons.size ? new Set() : new Set(S.lessons.filter((L) => (S.byLesson[L.n] || []).some(validQ)).map((L) => L.n));
      const y = window.scrollY; await route(); window.scrollTo(0, y); break;
    }
    case "startsel": practiceLessons([...selLessons].sort((a, b) => a - b)); break;
    case "fav": {
      e.preventDefault(); e.stopPropagation();
      const s = st(), id = el.dataset.id;
      const i = s.fav.indexOf(id);
      i >= 0 ? s.fav.splice(i, 1) : s.fav.push(id);
      saveStats(s);
      el.classList.toggle("on", i < 0);
      el.innerHTML = i < 0 ? I.starFill : I.star;
      toast(i < 0 ? "Aggiunta ai preferiti" : "Rimossa dai preferiti");
      break;
    }
    case "reset":
      if (confirm(`Azzerare tutte le statistiche di ${S.short || S.name}?`)) { saveStats({ real: stats().real }); toast("Statistiche azzerate"); route(); } // gli esiti degli esami veri restano
      break;
    case "retrywrong": {
      const s = st();
      const r = el.dataset.id === "pratica" ? s.lastPractice : s.exams.find((x) => x.id === el.dataset.id);
      practice(r.items.filter((it) => (S.byId[it.id]?.type === "closed" ? !it.p : it.p < 2)).map((it) => S.byId[it.id]).filter(Boolean), "Ripasso errori");
      break;
    }
    // runner
    case "pick": {
      const q = S.byId[sess.ids[sess.i]];
      sess.ans[q.id] = +el.dataset.i;
      if (sess.mode === "practice") {
        sess.done[q.id] = true;
        const s = st(); sess.t[q.id] = recordAnswer(s, q.id, isRight(q, sess.ans[q.id]), assisted(q)); saveStats(s);
      }
      saveSess(); route(); break;
    }
    case "check": {
      const q = S.byId[sess.ids[sess.i]];
      sess.ans[q.id] = $("#answer")?.value || "";
      if (!sess.ans[q.id].trim()) return toast("Scrivi prima una risposta");
      sess.done[q.id] = true;
      const s = st(); sess.t[q.id] = recordAnswer(s, q.id, gradeOpen(q, sess.ans[q.id]).pts >= 2, assisted(q)); saveStats(s);
      saveSess(); route(); break;
    }
    case "next": if (sess.i < sess.ids.length - 1) { sess.i++; saveSess(); route(); } break;
    case "prev": if (sess.i > 0) { sess.i--; saveSess(); route(); } break;
    case "go": sess.i = +el.dataset.i; saveSess(); $("#runside")?.classList.remove("open"); route(); break;
    case "navtoggle": $("#runside")?.classList.toggle("open"); $("#runside")?.scrollIntoView({ behavior: "smooth" }); break;
    case "finish": {
      if (sess.mode === "exam") {
        const missing = sess.ids.filter((id) => sess.ans[id] === undefined || sess.ans[id] === "").length;
        if (!confirm(missing ? `Hai ${missing} domande senza risposta. Consegnare comunque?` : "Consegnare l'esame?")) return;
        gradeSession();
      } else finishPractice();
      break;
    }
    case "quit":
      if (sess.mode === "practice") { toast("Sessione salvata: la riprendi da Home o Studio"); location.hash = "#/"; }
      else if (confirm("Uscire? L'esame in corso verrà annullato.")) { sess = null; store.del("ecq:session"); location.hash = "#/"; }
      break;
    case "theorylink": if (sess?.mode === "practice") saveSess(); break;
  }
});
document.addEventListener("change", async (e) => {
  const d = e.target.dataset;
  if (d.set) { settings[d.set] = e.target.checked; saveSettings(); route(); }
  if (d.setsubj) { setSubj(d.setsubj, S.id, e.target.checked); route(); }
  if (d.pdfsel !== undefined) { const o = e.target.selectedOptions[0]; openSlide(o.value, o.textContent, [...e.target.options].map((x) => ({ k: x.value, t: x.textContent }))); }
  if (d.date !== undefined) { setSubj("examDate", S.id, e.target.value || undefined); } // ponytail: niente route(): su iOS ridisegnare chiude il selettore appena aperto
  if (d.theorysel !== undefined) openTheory(+e.target.value);
  if (d.import !== undefined && e.target.files[0]) importBackup(e.target.files[0]);
});
$("#sheet").addEventListener("click", (e) => { if (e.target.closest("[data-act=closesheet]") && location.hash === "#/") route(); });
let searchT;
document.addEventListener("input", (e) => {
  if (e.target.id !== "search") return;
  searchQ = e.target.value;
  clearTimeout(searchT);
  searchT = setTimeout(async () => { $("#sres").innerHTML = await searchResults(searchQ); renderMath($("#sres")); }, 250);
});

// ---------- teoria consultabile durante esercitazioni ed esame con teoria (il timer continua)
// dispense in PDF della lezione (da Firebase, solo con l'account): pdf.js le disegna pagina per pagina come immagini,
// perché su iPad un PDF in un iframe mostra solo la prima pagina
const slideBtns = (L) => (L.sl?.length && cloud.current() ? `<div class="slide-btns">${L.sl.map((x) =>
  `<button class="btn secondary sm" data-act="slide" data-k="${x.k}" data-t="${esc(x.t)}">${I.doc}${esc(x.t)}</button>`).join("")}</div>` : "");
// Schermo largo (iPad, Mac): la dispensa si apre in un pannello a destra e la teoria resta a sinistra, ognuna con il suo
// scorrimento; il divisorio si trascina. Telefono: pannello a tutto schermo sopra la teoria.
const SPLIT_MIN = 760;
let pdfJob = 0;
async function renderPdf(box, key, zoom = 1) {
  const job = ++pdfJob;
  box.innerHTML = `<p class="muted small pdf-msg">Carico la dispensa…</p>`;
  try {
    const [blob, pdfjs] = await Promise.all([cloud.slide(S.id, key), import("./vendor/pdfjs/pdf.min.mjs")]);
    pdfjs.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.mjs";
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    if (job !== pdfJob) return pdf.destroy();
    box.innerHTML = "";
    // risoluzione per lo zoom massimo, così ingrandire non sfoca
    const w = Math.min(Math.max(box.clientWidth, 600) * Math.min(devicePixelRatio || 1, 2) * 1.5, 2400);
    for (let i = 1; i <= pdf.numPages && job === pdfJob && box.isConnected; i++) {
      const page = await pdf.getPage(i), vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: w / vp0.width });
      const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
      // immagini JPEG invece di tante canvas: il browser libera la memoria delle pagine fuori schermo
      const img = new Image(); img.alt = `Pagina ${i} di ${pdf.numPages}`; img.src = URL.createObjectURL(await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85)));
      box.append(img); c.width = 0;
    }
    pdf.destroy();
  } catch (e) { if (job === pdfJob) box.innerHTML = `<p class="small pdf-msg" style="color:var(--ko)">${esc(e.friendly ? e.message : "Impossibile aprire la dispensa")}</p>`; }
}
const pdfZoom = () => +store.get("ecq:pdfzoom", 1);
const pdfBar = (key, title, list) => `<div class="pdf-bar">
  ${list?.length > 1 ? `<select data-pdfsel aria-label="Dispensa">${list.map((x) => `<option value="${x.k}" ${x.k === key ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select>` : `<b class="grow">${esc(title)}</b>`}
  <button class="icon-btn" data-act="pdfzoom" data-z="-1" aria-label="Rimpicciolisci">−</button>
  <button class="icon-btn" data-act="pdfzoom" data-z="1" aria-label="Ingrandisci">+</button>
  <button class="icon-btn" data-act="pdfclose" aria-label="Chiudi la dispensa">${I.x}</button></div>`;
function openSlide(key, title, list) {
  const L = S.lessons.find((l) => l.n === +($("#lesson")?.dataset.n));
  list ||= L?.sl;
  const inSheet = !$("#sheet").hidden; // teoria aperta da una domanda: la dispensa va sopra, a tutto schermo
  if (innerWidth >= SPLIT_MIN && !inSheet) {
    let pane = $("#pdfpane");
    if (!pane) {
      pane = document.createElement("aside"); pane.id = "pdfpane"; pane.className = "pdf-pane";
      pane.setAttribute("aria-label", "Dispensa");
      document.body.append(pane);
    }
    pane.innerHTML = `<div class="pdf-grip" title="Trascina per cambiare la larghezza"></div>${pdfBar(key, title, list)}<div class="pdf-pages"></div>`;
    document.body.classList.add("split");
    document.documentElement.style.setProperty("--pdfw", `${store.get("ecq:pdfw", 50)}vw`);
    gripDrag(pane.querySelector(".pdf-grip"));
    const box = pane.querySelector(".pdf-pages");
    box.style.setProperty("--z", pdfZoom());
    return renderPdf(box, key);
  }
  openSheet(`${pdfBar(key, title, list)}<div class="pdf-pages" style="--z:${pdfZoom()}"></div>`, "sheet2");
  const sh = $("#sheet2");
  sh.classList.add("wide", "pdf-sheet");
  renderPdf($(".pdf-pages", sh), key);
}
function closeSlide() {
  pdfJob++;
  $("#pdfpane")?.remove();
  document.body.classList.remove("split");
  if ($("#sheet2").classList.contains("pdf-sheet")) { $("#sheet2").classList.remove("pdf-sheet"); closeSheet(); }
}
// divisorio: trascinando cambia la larghezza della dispensa (tra 30% e 70% dello schermo), ricordata
function gripDrag(g) {
  g.addEventListener("pointerdown", (e) => {
    e.preventDefault(); g.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const pct = Math.min(70, Math.max(30, ((innerWidth - ev.clientX) / innerWidth) * 100));
      document.documentElement.style.setProperty("--pdfw", `${pct}vw`); store.set("ecq:pdfw", Math.round(pct));
    };
    g.addEventListener("pointermove", move);
    g.addEventListener("pointerup", () => g.removeEventListener("pointermove", move), { once: true });
  });
}
// paragrafo della teoria più vicino alla domanda: parole in comune (peso idf) con testo, risposta giusta e spiegazione.
// ponytail: euristica a runtime, nessuna mappa domanda→paragrafo nei dati; se sbaglia spesso, precalcolarla nella build.
const STOPW = new Set("della delle dello degli nella nelle negli sono come quale quali quando questo questa questi queste quello quella essere viene vengono anche perche tutti tutte ogni sempre dove cosa molto altro altri altra hanno dalla dalle sulla sulle alla alle loro tale tali dopo prima solo ovvero oppure mentre ancora risposta corretta errore tipico opzione opzioni domanda sceglie quindi cioe infatti valore mathrm frac text".split(" "));
const qWords = (s) => (s || "").replace(/<[^>]+>/g, " ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .match(/[a-z]{4,}/g)?.filter((w) => !STOPW.has(w)).map((w) => w.slice(0, 6)) || [];
function focusTheory(root, q) {
  if (!root || !q) return;
  const blocks = [...root.querySelectorAll("p, li, tr")].filter((b) => !b.querySelector("p, li, tr") && b.textContent.trim().length > 20);
  const sets = blocks.map((b) => new Set(qWords(b.textContent)));
  const df = {};
  sets.forEach((s) => s.forEach((w) => (df[w] = (df[w] || 0) + 1)));
  const qw = {};
  const add = (s, k) => qWords(s).forEach((w) => (qw[w] = Math.max(qw[w] || 0, k)));
  add(q.e, 1); add(q.a, 1); add(q.t, 2); if (q.o) add(q.o[q.c], 2);
  let best = 0, el = null;
  sets.forEach((s, i) => {
    let sc = 0;
    for (const w in qw) if (s.has(w)) sc += qw[w] * Math.log(1 + blocks.length / df[w]);
    sc /= Math.sqrt(s.size + 8); // i paragrafi lunghi non vincono solo perché lunghi
    if (sc > best) { best = sc; el = blocks[i]; }
  });
  if (!el) return;
  root.querySelectorAll(".q-focus").forEach((x) => x.classList.remove("q-focus"));
  el.classList.add("q-focus");
  el.scrollIntoView({ block: "center" });
}
async function openTheory(n, q) {
  const withT = S.lessons.filter((l) => l.theory);
  const L = withT.find((l) => l.n === n) || withT[0];
  const html = await fetch(`data/${S.id}/t/${L.n}.html?v=${subjects.find((s) => s.id === S.id)?.v || 0}`).then((r) => r.text()).catch(() => "<p>Teoria non disponibile offline.</p>");
  if (sheetCtl) { sheetCtl.destroy(); sheetCtl = null; }
  openSheet(`<div class="lesson-top"><div class="theory-bar"><select data-theorysel aria-label="Lezione">${withT.map((l) => `<option value="${l.n}" ${l.n === L.n ? "selected" : ""}>${l.n ? pad3(l.n) + " · " : ""}${esc(l.title)}</option>`).join("")}</select>
    <button class="btn secondary sm" data-act="annot" aria-pressed="false">${I.pen}Annota</button>
    <button class="icon-btn" data-act="closesheet" aria-label="Chiudi">${I.x}</button></div>
    ${slideBtns(L)}${annotBar()}</div>
    ${L.genTheory ? `<span class="badge warn">Riassunto generato</span>` : ""}<article class="prose" id="lesson" data-n="${L.n}" style="margin-top:8px">${html}</article>`);
  const sh = $("#sheet");
  sh.classList.add("wide");
  sh.querySelector(".panel").scrollTop = 0;
  // i link interni della teoria porterebbero fuori dall'esame: dentro il pannello restano testo
  sh.querySelectorAll("article a[href^='#/']").forEach((a) => a.removeAttribute("href"));
  renderMath(sh);
  const art = sh.querySelector("article");
  art.classList.add("annotable");
  // stessi appunti della sezione Teoria: evidenziazioni e scrittura a mano si vedono da una parte e dall'altra
  notesCtl = sheetCtl = mountNotes(art, { lesson: L.n, get: () => getNotes(), save: (n) => saveNotes(n), onHighlightTap: editHighlight, onDoubleTap: toggleEraser });
  annot.tool = "hl"; sheetCtl.setTool("hl");
  if (q?.l === L.n) focusTheory(art, q);
}

// ---------- backup e sincronizzazione: un solo formato (tutte le materie); caricare unisce (sync.js), non sovrascrive
const buildBackup = () => ({ app: "ecampus-quiz", v: 2, d: Date.now(), settings: { examDate: settings.examDate, pan: settings.pan, examBooked: settings.examBooked, smt: settings.smt },
  stats: Object.fromEntries(subjects.map((s) => [s.id, stats(s.id)])),
  notes: Object.fromEntries(subjects.map((s) => [s.id, getNotes(s.id)])) });
function applyBackup(data) {
  let answers = 0, exams = 0, notesN = 0;
  for (const [id, inc] of Object.entries(data.stats || {})) {
    const { st, added } = mergeStats(stats(id), inc);
    saveStats(st, id);
    answers += added.answers; exams += added.exams;
  }
  for (const [id, inc] of Object.entries(data.notes || {})) {
    const { notes, added } = mergeNotes(getNotes(id), inc);
    saveNotes(notes, id); notesN += added;
  }
  mergeSettings(settings, data.settings || {}, SYNCED);
  store.set("ecq:settings", settings);
  return { answers, exams, notesN };
}
async function exportBackup() {
  const name = "ecampus-quiz-backup.json"; // sempre lo stesso nome: sostituisce il file precedente, così non si carica un backup vecchio
  const file = new File([JSON.stringify(buildBackup())], name, { type: "application/json" });
  store.set("ecq:lastBackup", Date.now());
  // su iPhone/iPad il foglio di condivisione permette "Salva su File" (iCloud Drive)
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: "Backup eCampus Quiz" }); return route(); } catch (err) { if (err.name === "AbortError") return; }
  }
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  route();
}
async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast("File non valido"); }
  if (data?.app !== "ecampus-quiz" || typeof data.stats !== "object") return toast("Non è un backup di eCampus Quiz");
  const { answers, exams, notesN } = applyBackup(data);
  toast(answers || exams || notesN ? `Unito: ${answers} risposte, ${exams} esami, ${notesN} appunti nuovi` : "Niente di nuovo: dati già presenti");
  route();
}

// ---------- account (Firebase): ogni utente ha i suoi dati, uniti tra i dispositivi
let syncing = false, syncTimer, syncMsg = "", syncErr = false;
function syncSoon() { if (syncing || !cloud.current()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => syncNow(), 4000); }
async function syncNow(quiet = true) {
  if (syncing || !cloud.current()) return;
  syncing = true;
  try {
    const remote = await cloud.pull();
    const snap = () => JSON.stringify({ ...buildBackup(), d: 0 });
    const before = snap();
    if (remote) applyBackup(remote);
    const changed = snap() !== before; // anche modifiche (esito, data d'esame), non solo dati nuovi
    await cloud.push(buildBackup());
    cloud.putPassed(subjects.filter((s) => realOf(s.id).some((r) => r.res === "ok")).map((s) => s.id)).catch(() => {});
    syncMsg = `Sincronizzato ${fmtDate(Date.now())}`; store.set("ecq:lastSync", Date.now());
    syncErr = false;
    if (!quiet) toast(syncMsg);
    // nuovi dati arrivati da un altro dispositivo: ridisegna, ma non nel mezzo di una domanda
    if (changed && !location.hash.startsWith("#/quiz") && $("#sheet").hidden && $("#fs").hidden) route();
  } catch (e) { syncMsg = e.message; syncErr = true; if (!quiet) toast(e.message); }
  syncing = false;
  if (location.hash === "#/impostazioni" && $("#sheet").hidden) route(); // stato del backup sempre aggiornato
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
window.addEventListener("online", () => syncNow());

// dati locali di un altro utente non devono mai mescolarsi: cambiando account si svuotano (erano già nel cloud)
const wipeLocal = () => { for (const k of Object.keys(localStorage)) if (k.startsWith("ecq:") && k !== "ecq:auth") localStorage.removeItem(k); };
function showLogin(onDone) {
  $("#fs").innerHTML = `<form class="fs-card" id="loginform"><img src="icons/icon.svg" alt="" width="64" height="64"><h2>eCampus Quiz</h2>
    <p>Accedi con il tuo username e la tua password: le statistiche e gli esami sono tuoi e si sincronizzano tra i tuoi dispositivi.</p>
    <input class="search" name="u" placeholder="Username" autocomplete="username" autocapitalize="none" autocorrect="off" required style="margin-bottom:10px">
    <input class="search" name="p" type="password" placeholder="Password" autocomplete="current-password" required>
    <p class="small" id="loginerr" style="color:var(--ko);min-height:22px;margin:10px 0"></p>
    <button class="btn block" type="submit">Accedi</button></form>`;
  $("#fs").hidden = false;
  $("#loginform").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button", f), err = $("#loginerr");
    btn.disabled = true; err.textContent = "";
    try {
      const prev = store.get("ecq:uid", null);
      const a = await cloud.login(f.u.value, f.p.value);
      const hasLocal = Object.keys(localStorage).some((k) => /^ecq:(stats|notes)/.test(k));
      if (prev !== a.uid) {
        // dati già su questo dispositivo senza proprietario (prima degli account): si uniscono solo se lo vuoi
        const adopt = !prev && hasLocal && confirm("Su questo dispositivo ci sono già dei progressi. Sono tuoi? OK = li unisco al tuo account, Annulla = li cancello.");
        if (!adopt) { wipeLocal(); Object.assign(settings, { examDate: {}, pan: {}, onlyPan: {}, examBooked: {} }); }
        store.set("ecq:uid", a.uid);
      }
      await syncNow();
      if (prev !== a.uid) return location.reload(); // le impostazioni in memoria erano di un altro utente
      $("#fs").hidden = true;
      onDone();
    } catch (x) { err.textContent = x.friendly ? x.message : "Errore di accesso"; btn.disabled = false; }
  });
}
function accountSheet() {
  const a = cloud.current();
  openSheet(`<h3>Account</h3><p class="muted small" style="margin:0 4px 14px">Accesso come <b>${esc(cloud.nameOf(a.email))}</b>. ${esc(syncMsg || (store.get("ecq:lastSync") ? `Ultima sincronizzazione ${fmtDate(store.get("ecq:lastSync"))}` : ""))}</p>
    <form id="accform" class="acc-form"><input class="search" name="cur" type="password" placeholder="Password attuale (serve per le modifiche)" autocomplete="current-password">
    <input class="search" name="u" placeholder="Nuovo username" autocomplete="off" autocapitalize="none">
    <input class="search" name="p" type="password" placeholder="Nuova password (min. 6 caratteri)" autocomplete="new-password">
    <p class="small" id="accerr" style="color:var(--ko);min-height:20px;margin:6px 0"></p>
    <button class="btn block" type="submit">Salva modifiche</button></form>
    <div class="grid g2" style="margin-top:12px"><button class="btn secondary" data-act="syncnow">${I.redo}Sincronizza ora</button><button class="btn danger" data-act="logout">Esci</button></div>`);
  $("#accform").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, err = $("#accerr"), nu = f.u.value.trim(), np = f.p.value;
    err.style.color = "var(--ko)"; err.textContent = "";
    if (!f.cur.value) return (err.textContent = "Inserisci la password attuale");
    if (!nu && !np) return (err.textContent = "Scrivi un nuovo username o una nuova password");
    if (nu && !cloud.validUsername(nu)) return (err.textContent = "Username: 3-30 caratteri tra lettere, numeri, punto, trattino");
    try {
      if (nu) await cloud.changeUsername(f.cur.value, nu);
      if (np) await cloud.changePassword(f.cur.value, np);
      toast("Account aggiornato"); closeSheet(); route();
    } catch (x) { err.textContent = x.friendly ? x.message : "Errore: riprova"; }
  });
}

window.addEventListener("scroll", () => $("#topbar").classList.toggle("scrolled", scrollY > 4), { passive: true });
window.addEventListener("hashchange", route);

// ---------- aggiornamenti: il service worker nuovo resta in attesa; in Impostazioni si vedono le novità e si preme "Aggiorna"
let swReg = null, news = null, updating = false;
const verOf = (k) => +(k.match(/^ecq-v(\d+)$/) || [])[1] || 0;
async function versions() { // in uso = cache più vecchia, disponibile = più nuova (esistono entrambe finché l'aggiornamento aspetta)
  const vs = (await caches.keys().catch(() => [])).map(verOf).filter(Boolean).sort((a, b) => a - b);
  return { cur: vs[0] || 0, next: swReg?.waiting ? vs[vs.length - 1] : 0 };
}
let ver = { cur: 0, next: 0 };
async function refreshUpdate(check) {
  if (!swReg) return;
  if (check) await swReg.update().catch(() => {});
  ver = await versions();
  if (ver.next) news = await fetch("news.json", { cache: "no-store" }).then((r) => r.json()).catch(() => news);
  if (location.hash === "#/impostazioni" && $("#sheet").hidden) route();
}
function updateRows() {
  if (!swReg) return `<div class="row"><span class="lnum">${I.redo}</span><div class="grow"><div class="t">Aggiornamenti automatici non disponibili</div><div class="s">Servono l'app installata e la connessione https</div></div></div>`;
  if (!ver.next) return `<div class="row"><span class="lnum" style="background:var(--ok-soft);color:var(--ok)">✓</span><div class="grow"><div class="t">Versione ${ver.cur || "—"}</div><div class="s">È l'ultima disponibile</div></div>
    <button class="btn secondary sm" data-act="checkupd">Controlla</button></div>`;
  const items = (news || []).filter((n) => n.v > ver.cur).flatMap((n) => n.t);
  return `<div class="row" style="display:block"><div class="t"><b>Nuova versione ${ver.next}</b> <span class="muted small">(ora hai la ${ver.cur})</span></div>
    ${items.length ? `<ul class="news">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="muted small">Miglioramenti e correzioni.</p>`}
    <button class="btn block" data-act="doupd" ${updating ? "disabled" : ""}>${I.redo}${updating ? "Aggiorno…" : "Aggiorna ora"}</button></div>`;
}

// ---------- avvio
async function start() {
  subjects = await fetch("data/subjects.json", { cache: "no-cache" }).then((r) => r.json());
  const want = store.get("ecq:subject", subjects[0].id);
  await loadSubject(subjects.some((s) => s.id === want) ? want : subjects[0].id);
  if (sess?.mode === "exam" && location.hash !== "#/quiz" && !location.hash.startsWith("#/teoria")) location.hash = "#/quiz";
  route();
  if (!outcomePrompt()) bookingAlert();
  syncNow();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    swReg = await navigator.serviceWorker.register("sw.js");
    swReg.addEventListener("updatefound", () => swReg.installing?.addEventListener("statechange", (e) => {
      if (e.target.state === "installed" && navigator.serviceWorker.controller) { toast("Aggiornamento disponibile: Impostazioni → Aggiorna"); refreshUpdate(); }
    }));
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating) location.reload(); });
    refreshUpdate(true);
    // uso offline: scarica in background tutte le materie e la teoria (il service worker le mette in cache)
    setTimeout(async () => {
      for (const s of subjects) {
        const d = loaded[s.id] || (await fetch(`data/${s.id}/subject.json?v=${s.v}`).then((r) => r.json()).catch(() => null));
        for (const L of d?.lessons || []) if (L.theory) await fetch(`data/${s.id}/t/${L.n}.html?v=${s.v}`).catch(() => {});
        // figure delle domande
        const imgs = new Set(JSON.stringify(d?.questions || []).match(/data\/[a-z]+\/img\/[^"\\]+/g) || []);
        for (const u of imgs) await fetch(u).catch(() => {});
      }
      // caratteri delle formule (KaTeX li carica solo quando servono)
      const css = await fetch("vendor/katex/katex.min.css").then((r) => r.text()).catch(() => "");
      for (const [, f] of css.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)) await fetch(`vendor/katex/${f}`).catch(() => {});
    }, 4000);
  }
}
if (cloud.current()) start(); else showLogin(start);
