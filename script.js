/* ExamEase – script.js
   Single-page app: every "page" is a function that writes HTML into #app.
   Data (users, session, results) lives in localStorage. */

/* ---------- Helpers ---------- */
const app = document.getElementById('app');
const DB = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v))
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const BRANCHES = ['CSE', 'ISE', 'ECE', 'EEE', 'Mechanical', 'Civil', 'Other'];

/* ---------- Sample data ---------- */
// [category, question, options, correctIndex]. Q=Quant, L=Logical, V=Verbal, P=Programming, T=Technical
const BANK = [
  ['Q', 'A train 120 m long crosses a pole in 6 seconds. Its speed is:', ['54 km/h', '72 km/h', '60 km/h', '80 km/h'], 1],
  ['Q', 'If 20% of a number is 50, the number is:', ['200', '250', '300', '150'], 1],
  ['Q', 'Simple interest on ₹5000 at 8% per year for 2 years is:', ['₹600', '₹800', '₹900', '₹1000'], 1],
  ['Q', 'A can finish a job in 10 days and B in 15 days. Together they finish in:', ['5 days', '6 days', '7 days', '8 days'], 1],
  ['Q', 'The average of the first five odd numbers is:', ['4', '5', '6', '7'], 1],
  ['L', 'Find the next number: 2, 6, 12, 20, 30, ?', ['40', '42', '44', '46'], 1],
  ['L', 'If A=1, B=2 ..., then DOG = 4+15+7 = ?', ['24', '26', '28', '30'], 1],
  ['L', 'Riya points to a man: "He is the son of my father\'s only brother." The man is her:', ['Brother', 'Cousin', 'Uncle', 'Nephew'], 1],
  ['L', 'All cats are animals. All animals are living things. Therefore:', ['All cats are living things', 'All living things are cats', 'No cat is an animal', 'Some animals are not living'], 0],
  ['L', 'Odd one out: 8, 27, 64, 100, 125', ['8', '27', '64', '100'], 3],
  ['V', 'Synonym of "Abundant":', ['Scarce', 'Plentiful', 'Rare', 'Limited'], 1],
  ['V', 'Antonym of "Expand":', ['Contract', 'Grow', 'Stretch', 'Enlarge'], 0],
  ['V', 'Choose the correct sentence:', ['She don\'t like tea', 'She doesn\'t likes tea', 'She doesn\'t like tea', 'She not like tea'], 2],
  ['V', 'He is very good ___ mathematics.', ['at', 'in', 'on', 'with'], 0],
  ['V', 'One word for "a lover of books":', ['Bibliophile', 'Philatelist', 'Numismatist', 'Misanthrope'], 0],
  ['P', 'Time complexity of binary search is:', ['O(n)', 'O(log n)', 'O(n log n)', 'O(1)'], 1],
  ['P', 'In Python, len("ExamEase") returns:', ['7', '8', '9', '6'], 1],
  ['P', 'Which data structure follows LIFO?', ['Queue', 'Stack', 'Array', 'Tree'], 1],
  ['P', 'In JavaScript, typeof null returns:', ['"null"', '"undefined"', '"object"', '"number"'], 2],
  ['P', 'Which keyword defines a function in Python?', ['func', 'def', 'function', 'define'], 1],
  ['T', 'Which SQL command quickly removes all rows from a table?', ['DELETE', 'DROP', 'TRUNCATE', 'REMOVE'], 2],
  ['T', 'Which OSI layer is responsible for routing?', ['Data Link', 'Network', 'Transport', 'Session'], 1],
  ['T', 'Which is NOT a pillar of OOP?', ['Inheritance', 'Polymorphism', 'Compilation', 'Encapsulation'], 2],
  ['T', 'Default port of HTTPS is:', ['80', '21', '443', '25'], 2],
  ['T', 'Database normalization is used to:', ['Increase redundancy', 'Reduce redundancy', 'Encrypt data', 'Back up data'], 1]
].map(([c, q, o, a]) => ({ c, q, o, a }));

// m = marks per question, neg = negative marks per wrong answer, n = number of questions
const EXAMS = [
  { id: 'apt', icon: '🧮', name: 'Aptitude Test', d: 'Mixed quantitative, logical and verbal questions.', cats: 'QLV', n: 10, min: 15, m: 1, neg: 0 },
  { id: 'log', icon: '🧩', name: 'Logical Reasoning', d: 'Series, coding-decoding, blood relations, syllogisms.', cats: 'L', n: 5, min: 8, m: 1, neg: 0 },
  { id: 'qua', icon: '➗', name: 'Quantitative Aptitude', d: 'Percentages, time & work, interest, averages.', cats: 'Q', n: 5, min: 10, m: 1, neg: 0.25 },
  { id: 'ver', icon: '📖', name: 'Verbal Ability', d: 'Vocabulary, grammar and sentence correction.', cats: 'V', n: 5, min: 6, m: 1, neg: 0 },
  { id: 'pro', icon: '💻', name: 'Programming Test', d: 'Core programming concepts and complexity.', cats: 'P', n: 5, min: 10, m: 1, neg: 0.25 },
  { id: 'tec', icon: '🛠️', name: 'Technical MCQ Test', d: 'DBMS, networks, OOP and web fundamentals.', cats: 'T', n: 5, min: 10, m: 1, neg: 0.25 },
  { id: 'full', icon: '🎯', name: 'Full Placement Assessment', d: 'All sections in one real-pattern assessment.', cats: 'QLVPT', n: 25, min: 30, m: 1, neg: 0.25 }
];
const PASS_PERCENT = 40;

/* ---------- State ---------- */
let user = null, view = 'landing', param = null, cur = null, ex = null;

function go(v, p) { view = v; param = p; render(); window.scrollTo(0, 0); }
function render() {
  if (!user && !['landing', 'login', 'register'].includes(view)) view = 'landing';
  ({ landing, login: () => authView('login'), register: () => authView('register'),
     dashboard, exams, instructions, exam: renderExam, result, details, results, profile })[view]();
}

/* ---------- Modal ---------- */
// buttons: [[label, cssClass, callback], ...]
function modal(title, body, btns) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'overlay'; m.id = 'modal';
  m.innerHTML = `<div class="modal"><h3>${title}</h3><div>${body}</div><div class="row">${btns.map((b, i) => `<button class="btn ${b[1]}" data-i="${i}">${b[0]}</button>`).join('')}</div></div>`;
  m.onclick = e => { const i = e.target.dataset.i; if (i !== undefined) { closeModal(); if (btns[i][2]) btns[i][2](); } };
  document.body.appendChild(m);
}
function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); }

/* ---------- Landing ---------- */
function landing() {
  app.innerHTML = `<div class="hero"><nav><div class="logo"><b>E</b>Exam<span>Ease</span></div>
    <div class="row" style="margin:0"><button class="btn" onclick="go('login')">Login</button><button class="btn primary" onclick="go('register')">Register</button></div></nav>
    <div class="hero-grid"><div><h1>Practice Smart. Prepare Better. Get Placed.</h1>
    <p>ExamEase helps students practise real placement examinations – aptitude, reasoning, verbal, programming and technical tests – with timers, instant scoring and a full result history.</p>
    <div class="row"><button class="btn primary" onclick="go('register')">Create free account</button><button class="btn" onclick="go('login')">I already have an account</button></div></div>
    <div class="demo"><span class="t">09:42</span><b>Question 4/10</b><p style="margin:.8rem 0">A can finish a job in 10 days and B in 15 days. Together they finish in:</p>
    <div class="o">A. 5 days</div><div class="o on">B. 6 days</div><div class="o">C. 7 days</div></div></div>
    <div class="feat"><div class="card"><b>Timed exams</b><small>Countdown, auto-submit and question navigator.</small></div>
    <div class="card"><b>Exam-hall rules</b><small>Tab-switch warnings and copy protection.</small></div>
    <div class="card"><b>Track progress</b><small>Scores and answers saved after every attempt.</small></div></div></div>`;
}

/* ---------- Register / Login ---------- */
const field = (id, label, type = 'text', val = '') => `<label>${label}<input id="${id}" type="${type}" value="${esc(val)}"></label>`;
const branchSel = (sel = '') => `<label>Branch<select id="branch"><option value="">Select branch</option>${BRANCHES.map(b => `<option ${b === sel ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
const val = id => document.getElementById(id).value.trim();
const setMsg = (t, c) => document.getElementById('msg').innerHTML = `<div class="msg ${c}">${t}</div>`;

function authView(mode) {
  const reg = mode === 'register';
  app.innerHTML = `<div class="auth"><form class="card" onsubmit="event.preventDefault();${reg ? 'doRegister()' : 'doLogin()'}">
    <div class="logo"><b>E</b>Exam<span>Ease</span></div><h2>${reg ? 'Student registration' : 'Student login'}</h2>
    ${reg ? field('name', 'Full name') : ''}${field('email', 'Student email', 'email')}
    ${reg ? field('college', 'College name') + field('usn', 'USN / Student ID') + branchSel() : ''}
    ${field('pw', 'Password', 'password')}${reg ? field('pw2', 'Confirm password', 'password') : ''}
    <div id="msg"></div><div class="row"><button class="btn primary" style="flex:1">${reg ? 'Register' : 'Login'}</button></div>
    <div class="row" style="justify-content:space-between">
    ${reg ? '' : '<button type="button" class="link" onclick="forgot()">Forgot password?</button>'}
    <button type="button" class="link" onclick="go('${reg ? 'login' : 'register'}')">${reg ? 'Already registered? Login' : 'New here? Register'}</button></div>
    <button type="button" class="link" style="margin-top:.8rem" onclick="go('landing')">← Back to home</button></form></div>`;
}

/* Validates the form and saves the new student in localStorage */
function doRegister() {
  const d = { name: val('name'), email: val('email').toLowerCase(), college: val('college'), usn: val('usn'), branch: val('branch'), pw: document.getElementById('pw').value };
  const users = DB.get('ee_users', []);
  if (Object.values(d).some(v => !v)) return setMsg('Please fill in every field.', 'err');
  if (!/^\S+@\S+\.\S+$/.test(d.email)) return setMsg('Enter a valid email address.', 'err');
  if (d.pw.length < 6) return setMsg('Password must be at least 6 characters.', 'err');
  if (d.pw !== document.getElementById('pw2').value) return setMsg('Passwords do not match.', 'err');
  if (users.some(u => u.email === d.email)) return setMsg('This email is already registered. Please login.', 'err');
  // NOTE: demo only – a real system must hash passwords on a server.
  users.push(d); DB.set('ee_users', users);
  setMsg('Registration successful! Redirecting to login…', 'ok');
  setTimeout(() => go('login'), 1200);
}

function doLogin() {
  const u = DB.get('ee_users', []).find(x => x.email === val('email').toLowerCase() && x.pw === document.getElementById('pw').value);
  if (!u) return setMsg('Incorrect email or password.', 'err');
  user = u; DB.set('ee_session', u.email); go('dashboard');
}
function forgot() { modal('Forgot password', 'Password reset is a UI placeholder in this demo. Please contact your placement cell to reset it.', [['OK', 'primary']]); }

/* ---------- Dashboard shell ---------- */
function shell(active, body) {
  const nav = [['dashboard', '🏠', 'Dashboard'], ['exams', '📝', 'Available Exams'], ['results', '📊', 'My Results'], ['profile', '👤', 'My Profile']];
  app.innerHTML = `<div class="layout"><aside class="side"><div class="logo"><b>E</b>Exam<span>Ease</span></div><nav>
    ${nav.map(n => `<button class="${n[0] === active ? 'on' : ''}" onclick="go('${n[0]}')">${n[1]} ${n[2]}</button>`).join('')}
    <button onclick="logout()">🚪 Logout</button></nav></aside><main class="main">${body}</main></div>`;
}
function logout() {
  modal('Log out?', 'Your saved results will still be here when you log in again.', [['Cancel', ''], ['Logout', 'danger', () => { user = null; localStorage.removeItem('ee_session'); go('landing'); }]]);
}

/* Summary numbers for the logged-in student */
function stats() {
  const r = DB.get('ee_results', []).filter(x => x.email === user.email), p = r.filter(x => x.pass).length;
  return { r, n: r.length, p, f: r.length - p, avg: r.length ? Math.round(r.reduce((a, x) => a + x.pct, 0) / r.length) : 0 };
}
const statCards = s => `<div class="stats"><div class="card stat"><b>${s.n}</b>Total tests taken</div><div class="card stat"><b>${s.p}</b>Tests passed</div><div class="card stat"><b>${s.f}</b>Tests failed</div><div class="card stat"><b>${s.avg}%</b>Average score</div></div>`;
const examCard = e => `<div class="card exam-card"><div class="ic">${e.icon}</div><h3>${e.name}</h3><p>${e.d}</p><ul class="meta"><li>❓ ${e.n} questions</li><li>⏱ ${e.min} minutes</li><li>🏆 ${e.n * e.m} marks</li><li>${e.neg ? '➖ −' + e.neg + ' per wrong answer' : '✅ No negative marking'}</li></ul><button class="btn primary" onclick="go('instructions','${e.id}')">Take Exam</button></div>`;
const rowHtml = r => `<tr><td>${esc(r.name)}</td><td>${r.date}</td><td>${r.total}</td><td>${r.marks}</td><td>${r.pct}%</td><td><span class="pill ${r.pass ? 'p' : 'f'}">${r.pass ? 'Passed' : 'Failed'}</span></td><td><button class="btn" onclick="viewRes('${r.id}')">View result</button></td></tr>`;
const head = '<tr><th>Exam</th><th>Date</th><th>Total marks</th><th>Marks obtained</th><th>%</th><th>Status</th><th></th></tr>';

function dashboard() {
  const s = stats();
  shell('dashboard', `<h1>Welcome back, ${esc(user.name.split(' ')[0])} 👋</h1><small>Pick a test and keep your streak going.</small>
    ${statCards(s)}<button class="btn primary" onclick="go('instructions','apt')">⚡ Quick Start Test</button>
    <h2 class="sec">Available placement exams</h2><div class="cards">${EXAMS.slice(0, 3).map(examCard).join('')}</div>
    <button class="btn" onclick="go('exams')">See all exams</button>
    <h2 class="sec">Recent activity</h2>${s.n ? `<div class="tbl"><table>${head}${s.r.slice(-3).reverse().map(rowHtml).join('')}</table></div>` : '<div class="card">No exams taken yet. Start your first test above.</div>'}`);
}
function exams() { shell('exams', `<h1>Available exams</h1><small>Choose an exam to see its instructions.</small><div class="cards">${EXAMS.map(examCard).join('')}</div>`); }

/* ---------- Instructions ---------- */
const RULES = ['Read all instructions carefully before starting the examination.', 'The examination has a fixed time limit.', 'The timer starts immediately after you click Start Exam.', 'Do not refresh or close the examination window.', 'Copying examination questions or answers is prohibited.', 'Text selection and copy/paste are disabled wherever technically possible.', 'Screenshot attempts are detected where the browser or operating system supports it.', 'Switching to another browser tab or window triggers a warning.', 'If you leave the examination window, a warning is displayed.', 'A maximum of THREE warnings are allowed.', 'After the third warning the examination is submitted automatically.', 'Do not use external websites, applications or other assistance.', 'Click Submit Exam after completing all questions.'];

function instructions() {
  const e = EXAMS.find(x => x.id === param);
  shell('exams', `<h1>${e.name} – Instructions</h1><small>${e.n} questions · ${e.min} minutes · ${e.n * e.m} marks · Pass mark ${PASS_PERCENT}%</small>
    <div class="card" style="margin-top:1rem"><ol class="rules">${RULES.map(r => `<li>${r}</li>`).join('')}</ol>
    <label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="agree" style="width:auto;margin:0" onchange="document.getElementById('go').disabled=!this.checked"> I have read and agree to the examination instructions.</label>
    <div class="row"><button class="btn primary" id="go" disabled onclick="startExam('${e.id}')">Start Exam</button><button class="btn" onclick="go('dashboard')">Back to Dashboard</button></div></div>`);
}

/* ---------- Examination ---------- */
/* SECURITY NOTE: Browser JavaScript can only make a *best-effort* attempt at exam security.
   It CANNOT fully stop screenshots, OS shortcuts, phones/cameras, second devices, virtual machines
   or screen-sharing. These protections discourage casual cheating; they are not a guarantee.
   Real proctored exams need server-side checks, lockdown browsers or human invigilation. */

/* Builds a random question set, starts the timer and turns on the protections */
function startExam(id) {
  const cfg = EXAMS.find(x => x.id === id);
  const qs = shuffle(BANK.filter(q => cfg.cats.includes(q.c))).slice(0, cfg.n);
  ex = { cfg, qs, ans: [], review: [], i: 0, warns: 0, left: cfg.min * 60, t0: Date.now(), done: false, lastWarn: 0 };
  ex.timer = setInterval(() => {
    ex.left--;
    const t = document.getElementById('tm');
    if (t) { t.textContent = fmt(ex.left); t.classList.toggle('low', ex.left <= 60); }
    if (ex.left <= 0) finish('Time ran out – exam submitted automatically.');
  }, 1000);
  guards(true); go('exam');
}

function renderExam() {
  const q = ex.qs[ex.i], n = ex.qs.length;
  const cls = k => k === ex.i ? 'c' : ex.review[k] ? 'r' : ex.ans[k] !== undefined ? 'a' : '';
  app.innerHTML = `<div class="noselect"><header class="ehead"><div><b>${esc(ex.cfg.name)}</b><small>${esc(user.name)}</small></div>
    <div class="timer ${ex.left <= 60 ? 'low' : ''}" id="tm">${fmt(ex.left)}</div><div>Question ${ex.i + 1} of ${n}<small>Warnings ${ex.warns}/3</small></div></header>
    <div class="ebody"><section class="card"><h2 style="font-size:1.2rem;margin-bottom:1rem">${ex.i + 1}. ${esc(q.q)}</h2>
    ${q.o.map((o, k) => `<button class="opt ${ex.ans[ex.i] === k ? 'sel' : ''}" onclick="pick(${k})"><i>${'ABCD'[k]}</i>${esc(o)}</button>`).join('')}
    <div class="row"><button class="btn" onclick="mv(-1)" ${ex.i ? '' : 'disabled'}>Previous</button>
    <button class="btn" onclick="mark()">${ex.review[ex.i] ? 'Unmark review' : 'Mark for review'}</button>
    <button class="btn" onclick="clr()">Clear response</button>
    <button class="btn primary" onclick="mv(1)" ${ex.i < n - 1 ? '' : 'disabled'}>Next</button></div></section>
    <aside class="card"><h3>Questions</h3><div class="grid">${ex.qs.map((_, k) => `<button class="pn ${cls(k)}" onclick="jump(${k})">${k + 1}</button>`).join('')}</div>
    <div class="legend">🟦 Current · 🟩 Answered · 🟧 Review · ⬜ Unanswered</div>
    <button class="btn danger" style="width:100%" onclick="askSubmit()">Submit Exam</button></aside></div></div>`;
}
const pick = k => { ex.ans[ex.i] = k; renderExam(); };
const clr = () => { delete ex.ans[ex.i]; renderExam(); };
const mark = () => { ex.review[ex.i] = !ex.review[ex.i]; renderExam(); };
const mv = d => { ex.i += d; renderExam(); };
const jump = k => { ex.i = k; renderExam(); };

function askSubmit() {
  const n = ex.qs.length, a = ex.ans.filter(x => x !== undefined).length, r = ex.review.filter(Boolean).length;
  modal('Submit exam?', `Answered: <b>${a}</b><br>Unanswered: <b>${n - a}</b><br>Marked for review: <b>${r}</b><br><br>You cannot change answers after submitting.`,
    [['Cancel', ''], ['Confirm Submit', 'primary', () => finish()]]);
}

/* Warning system: called on tab switch / window blur. 3 warnings => auto-submit */
function warn(why) {
  if (!ex || ex.done || Date.now() - ex.lastWarn < 1500) return; // cooldown: blur + visibilitychange often fire together
  ex.lastWarn = Date.now(); ex.warns++;
  if (ex.warns >= 3) return finish('Warning 3/3 – exam submitted automatically for leaving the exam window.');
  renderExam();
  modal(`⚠️ Warning ${ex.warns}/3`, `${why}<br>After the third warning the exam is submitted automatically.`, [['Return to exam', 'primary']]);
}

/* Event handlers for best-effort protection (see SECURITY NOTE above) */
const G = {
  vis: () => document.hidden && warn('You switched tabs or minimised the window.'),
  blur: () => warn('The exam window lost focus.'),
  block: e => e.preventDefault(),                      // right-click, copy, cut, paste, text selection
  unload: e => { e.preventDefault(); e.returnValue = ''; }, // asks the browser to confirm before refresh/close
  keys: e => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && 'cvxaups'.includes(k)) e.preventDefault();
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && 'ijc'.includes(k))) e.preventDefault();
  },
  shot: e => { // PrintScreen is only detectable on some browsers/OS. Clipboard is cleared as a deterrent.
    if (e.key === 'PrintScreen') { if (navigator.clipboard) navigator.clipboard.writeText('').catch(() => {}); modal('📵 Screenshot detected', 'Screenshots are not allowed during the exam.', [['OK', 'primary']]); }
  }
};
function guards(on) {
  const f = on ? 'addEventListener' : 'removeEventListener';
  document[f]('visibilitychange', G.vis); window[f]('blur', G.blur); window[f]('beforeunload', G.unload);
  ['contextmenu', 'copy', 'cut', 'paste', 'selectstart', 'dragstart'].forEach(t => document[f](t, G.block));
  document[f]('keydown', G.keys); document[f]('keyup', G.shot);
}

/* Scores the exam, saves the result once, and shows the result page */
function finish(note) {
  if (!ex || ex.done) return; // prevents double submission
  ex.done = true; clearInterval(ex.timer); guards(false); closeModal();
  const { cfg, qs } = ex;
  let correct = 0, wrong = 0;
  const detail = qs.map((q, k) => { const s = ex.ans[k]; if (s !== undefined) { s === q.a ? correct++ : wrong++; } return { q: q.q, o: q.o, a: q.a, s: s === undefined ? null : s }; });
  const total = cfg.n * cfg.m, marks = Math.max(0, Math.round((correct * cfg.m - wrong * cfg.neg) * 100) / 100), pct = Math.round(marks / total * 100);
  const r = { id: 'r' + Date.now(), email: user.email, name: cfg.name, examId: cfg.id, student: user.name, date: new Date().toLocaleDateString(), n: qs.length, correct, wrong, un: qs.length - correct - wrong, total, marks, pct, pass: pct >= PASS_PERCENT, secs: Math.round((Date.now() - ex.t0) / 1000), note, detail };
  const all = DB.get('ee_results', []); all.push(r); DB.set('ee_results', all);
  ex = null; cur = r; go('result');
}

/* ---------- Result pages ---------- */
function viewRes(id) { cur = DB.get('ee_results', []).find(r => r.id === id); go('result'); }
function result() {
  const r = cur;
  shell('results', `<h1>Examination result</h1>${r.note ? `<div class="msg warn">${r.note}</div>` : ''}
    <div class="card" style="margin-top:1rem"><small>${esc(r.student)} · ${esc(r.name)} · ${r.date}</small>
    <div class="score">${r.pct}% <span class="pill ${r.pass ? 'p' : 'f'}">${r.pass ? 'PASS' : 'FAIL'}</span></div>
    <div class="rgrid"><div>Total questions<br><b>${r.n}</b></div><div>Correct<br><b>${r.correct}</b></div><div>Wrong<br><b>${r.wrong}</b></div><div>Unanswered<br><b>${r.un}</b></div>
    <div>Total marks<br><b>${r.total}</b></div><div>Marks obtained<br><b>${r.marks}</b></div><div>Time taken<br><b>${fmt(r.secs)}</b></div></div>
    <div class="row"><button class="btn primary" onclick="go('details')">View Detailed Answers</button><button class="btn" onclick="go('instructions','${r.examId}')">Retake Exam</button><button class="btn" onclick="go('dashboard')">Back to Dashboard</button></div></div>`);
}
function details() {
  shell('results', `<h1>Detailed answers – ${esc(cur.name)}</h1>${cur.detail.map((d, i) => `<div class="card ans ${d.s === null ? 'u' : d.s === d.a ? 'c' : 'w'}"><b>${i + 1}. ${esc(d.q)}</b>
    <p>Your answer: ${d.s === null ? '<i>Not answered</i>' : esc(d.o[d.s])}</p><p>Correct answer: <b>${esc(d.o[d.a])}</b></p></div>`).join('')}
    <div class="row"><button class="btn" onclick="go('result')">Back to result</button></div>`);
}
function results() {
  const s = stats();
  shell('results', `<h1>My results</h1>${statCards(s)}${s.n ? `<div class="tbl"><table>${head}${s.r.slice().reverse().map(rowHtml).join('')}</table></div>` : '<div class="card">No results yet. Take an exam to see it here.</div>'}`);
}

/* ---------- Profile ---------- */
function profile() {
  shell('profile', `<h1>My profile</h1><form class="card" style="max-width:480px;margin-top:1rem" onsubmit="event.preventDefault();saveProfile()">
    ${field('name', 'Full name', 'text', user.name)}<label>Email<input value="${esc(user.email)}" disabled></label>${field('usn', 'USN / Student ID', 'text', user.usn)}${field('college', 'College', 'text', user.college)}${branchSel(user.branch)}
    <div id="msg"></div><div class="row"><button class="btn primary">Save changes</button></div></form>`);
}
function saveProfile() {
  const d = { name: val('name'), usn: val('usn'), college: val('college'), branch: val('branch') };
  if (Object.values(d).some(v => !v)) return setMsg('Please fill in every field.', 'err');
  Object.assign(user, d);
  DB.set('ee_users', DB.get('ee_users', []).map(u => u.email === user.email ? user : u));
  setMsg('Profile updated.', 'ok');
}

/* ---------- Start-up: restore session if the student is already logged in ---------- */
(function boot() {
  const email = DB.get('ee_session', null);
  user = email ? DB.get('ee_users', []).find(u => u.email === email) || null : null;
  go(user ? 'dashboard' : 'landing');
})();
