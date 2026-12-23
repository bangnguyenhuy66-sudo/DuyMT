import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { works, TOPICS, ORCID, RETRIEVED, CONFIG, fold, PERIODS, BURST, when } from './data.js';
import { STR } from './strings.js';
import * as L from './layout.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const T = STR[CONFIG.lang ?? 'vi'];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const byId = new Map(works.map((w, i) => [w.id, i]));
const citedBy = works.map(() => []);
L.citeLinks.forEach(([a, b]) => citedBy[b].push(a));
const hay = works.map((w) => fold([w.title, w.venue, w.year, w.doi, TOPICS[w.topic].name, ...w.authors].join(' ')));

const state = { mode: 'time', q: '', topics: new Set(Object.keys(TOPICS)), year: L.Y1, work: null, person: null };
const HINTS = { time: BURST ? T.hBurst(PERIODS.findIndex((p) => p.label.includes('/')) , PERIODS) : T.hTime, net: T.hNet, people: T.hPeople + (L.people.length < L.authorTotal ? T.capped(L.people.length, L.authorTotal) : '') };

/* ---------- cảnh 3D ---------- */
const canvas = $('#gl'), stage = $('#stage'), labels = $('#labels'), tip = $('#tip');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch {
  stage.insertAdjacentHTML('beforeend', `<p class="nogl">${T.nogl}</p>`);
}
const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#e6ebf2', 130, 330);
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = !still; controls.dampingFactor = 0.09; controls.minDistance = 14; controls.maxDistance = 300;
scene.add(new THREE.HemisphereLight('#ffffff', '#aab6cc', 2.3));
const sun = new THREE.DirectionalLight('#ffffff', 1.9); sun.position.set(40, 90, 70); scene.add(sun);

const ball = new THREE.SphereGeometry(1, 32, 22);
const SEG = 14;

function makeSet(items, radiusOf, colorOf, links, bend) {
  const group = new THREE.Group();
  const nodes = items.map((it, i) => {
    const m = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ color: colorOf(it), roughness: 0.42, transparent: true }));
    m.userData.i = i; m.userData.r = radiusOf(it); m.scale.setScalar(m.userData.r); group.add(m); return m;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(links.length * SEG * 6), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(links.length * SEG * 8), 4));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  lines.frustumCulled = false; group.add(lines);
  const beams = new THREE.Group(); group.add(beams);
  scene.add(group);
  return { group, items, nodes, links, geo, beams, bend, colors: items.map((it) => new THREE.Color(colorOf(it))), pos: null, on: items.map(() => true) };
}
const W = makeSet(works, L.radius, (w) => TOPICS[w.topic].color, L.citeLinks, 0.16);
const P = makeSet(L.people, L.personRadius, (q) => (q.owner ? '#142440' : TOPICS[q.topic].color), L.pairLinks, 0);
const v3 = (a) => a.map((q) => new THREE.Vector3(...q));
// tính khi mở chế độ xem đó lần đầu, để trang mở nhanh
const LAY = { cache: {}, get(m) { return (this.cache[m] ??= v3({ time: L.timeLayout, net: L.netLayout, people: L.peopleLayout }[m]())); } };

// khung thời gian: vạch năm trên hai mép
const axis = new THREE.Group(); scene.add(axis);
{
  const pts = [], y = -L.RING - 9;
  for (let k = L.Y0; k <= L.Y1; k++) pts.push(L.xOf(k), y, -L.RING - 6, L.xOf(k), y, L.RING + 6);
  for (const z of [-L.RING - 6, L.RING + 6]) pts.push(L.xOf(L.Y0), y, z, L.xOf(L.Y1), y, z);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  axis.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#a9b6c9' })));
}

const curve = (S, a, b) => {
  const p = S.pos[a], q = S.pos[b], mid = p.clone().add(q).multiplyScalar(0.5);
  if (S.bend) mid.multiply(new THREE.Vector3(1, 1 - S.bend * 2.6, 1 - S.bend * 2.6));
  return new THREE.QuadraticBezierCurve3(p, mid, q);
};
const active = () => (state.mode === 'people' ? P : W);
const selected = () => (state.mode === 'people' ? state.person : state.work);
function neighbours(S, i) {
  const n = new Set([i]); S.links.forEach(([a, b]) => { if (a === i) n.add(b); if (b === i) n.add(a); }); return n;
}

function paintLines(S) {
  const pos = S.geo.attributes.position.array, col = S.geo.attributes.color.array, sel = selected();
  const v = new THREE.Vector3(), u = new THREE.Vector3(), c = new THREE.Color();
  const thin = Math.min(1, Math.sqrt(400 / Math.max(1, S.links.length))); // nhiều đường nối thì mờ bớt
  S.links.forEach(([a, b, n], k) => {
    const cv = curve(S, a, b), vis = S.on[a] && S.on[b];
    let al = !vis ? 0 : sel != null ? 0.05 : S === P ? (S.links.length < 40 ? 0.9 : Math.min(0.12 + n * 0.02, 0.5)) : 0.34;
    if (S === P && sel == null && S.links.length >= 40 && (S.items[a].owner || S.items[b].owner)) al *= 0.45;
    al *= thin;
    for (let s = 0; s < SEG; s++) {
      cv.getPoint(s / SEG, v); cv.getPoint((s + 1) / SEG, u);
      const o = (k * SEG + s) * 6; pos.set([v.x, v.y, v.z, u.x, u.y, u.z], o);
      for (let e = 0; e < 2; e++) {
        c.copy(S.colors[a]).lerp(S.colors[b], (s + e) / SEG); col.set([c.r, c.g, c.b, al], (k * SEG + s) * 8 + e * 4);
      }
    }
  });
  S.geo.attributes.position.needsUpdate = S.geo.attributes.color.needsUpdate = true;
}
function paintBeams(S) {
  S.beams.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); S.beams.clear();
  const sel = selected(); if (sel == null) return;
  S.links.forEach(([a, b, n]) => {
    if ((a !== sel && b !== sel) || !S.on[a] || !S.on[b]) return;
    const w = S === P ? Math.min(0.08 + n * 0.018, 0.5) : 0.17;
    S.beams.add(new THREE.Mesh(new THREE.TubeGeometry(curve(S, a, b), 20, w, 6), new THREE.MeshBasicMaterial({ color: S.colors[a === sel ? b : a], transparent: true, opacity: 0.8 })));
  });
}
function paint() {
  const S = active(); W.group.visible = S === W; P.group.visible = S === P; axis.visible = state.mode === 'time';
  const sel = selected(), near = sel != null ? neighbours(S, sel) : null;
  S.nodes.forEach((m, i) => {
    m.visible = S.on[i];
    const dim = near && !near.has(i);
    m.material.opacity = dim ? 0.16 : 1; m.material.depthWrite = !dim;
    m.material.emissive.set(i === sel ? S.colors[i] : '#000'); m.material.emissiveIntensity = 0.35;
  });
  paintLines(S); paintBeams(S); buildLabels(); dirty();
}

/* ---------- nhãn ---------- */
let tags = [];
function tag(text, cls, pos, color, dy = 0, pri = 0, start = false) {
  const e = document.createElement('span'); e.className = cls; e.textContent = text; if (color) e.style.color = color;
  labels.append(e); tags.push({ e, pos, dy, pri, start, w: e.offsetWidth, h: e.offsetHeight });
}
function buildLabels() {
  labels.replaceChildren(); tags = []; if (!renderer) return;
  if (state.mode === 'time') {
    for (let y = L.Y0; y <= L.Y1; y++) tag(PERIODS[y].label, 'yr', new THREE.Vector3(L.xOf(y), -L.RING - 11, L.RING + 7), null, 0, PERIODS[y].major ? 3 : 1);
    for (const [k, t] of Object.entries(TOPICS)) {
      if (!state.topics.has(k)) continue;
      const a = L.angleOf(k); tag(t.name, 'topic', new THREE.Vector3(L.xOf(L.Y1) + 7, Math.sin(a) * L.RING, Math.cos(a) * L.RING), t.color, 0, 5, true);
    }
  } else if (state.mode === 'people') {
    const sel = state.person, near = sel != null ? neighbours(P, sel) : null;
    P.items.forEach((q, i) => { if (P.on[i] && (near ? near.has(i) : q.n >= L.labelFrom)) tag(q.name, 'person', P.pos[i], null, P.nodes[i].userData.r, i === sel ? 999 : q.n); });
  } else {
    for (const [k, t] of Object.entries(TOPICS)) {
      const ps = W.pos.filter((_, i) => W.on[i] && works[i].topic === k); if (!ps.length) continue;
      tag(t.name, 'topic', ps.reduce((s, q) => s.add(q), new THREE.Vector3()).multiplyScalar(1.3 / ps.length), t.color, 0, 5);
    }
  }
  tags.sort((a, b) => b.pri - a.pri);
}
const pv = new THREE.Vector3(), up = new THREE.Vector3();
function placeLabels() {
  const w = stage.clientWidth, h = stage.clientHeight, used = [];
  for (const t of tags) {
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    pv.copy(t.pos).addScaledVector(up, -t.dy - (t.dy ? 0.6 : 0)).project(camera);
    const x = Math.round(((pv.x + 1) / 2) * w - (t.start ? 0 : t.w / 2)); let y = Math.round(((1 - pv.y) / 2) * h - (t.dy ? 0 : t.h / 2));
    const over = () => used.some((u) => x < u[2] + 5 && x + t.w + 5 > u[0] && y < u[3] && y + t.h > u[1]);
    if (t.start) for (let k = 0; k < 8 && over(); k++) y += Math.ceil(t.h / 2); // nhãn làn: đẩy xuống thay vì ẩn
    const hit = pv.z > 1 || x < 2 || y < 2 || x + t.w > w - 2 || y + t.h > h - 2 || over();
    t.e.style.visibility = hit ? 'hidden' : 'visible'; if (hit) continue;
    t.e.style.transform = `translate(${x}px,${y}px)`; used.push([x, y, x + t.w, y + t.h]);
  }
}

/* ---------- vòng vẽ: chỉ vẽ khi có thay đổi ---------- */
let queued = false, move = null, fly = null;
function dirty() { if (!queued && renderer) { queued = true; requestAnimationFrame(frame); } }
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
function frame(now) {
  queued = false;
  if (move) {
    const t = Math.min((now - move.t0) / move.ms, 1), e = ease(Math.max(t, 0));
    W.pos.forEach((p, i) => { p.lerpVectors(move.from[i], move.to[i], e); W.nodes[i].position.copy(p); });
    if (t >= 1) { move = null; paint(); } else paintLines(W);
    dirty();
  }
  if (fly) {
    const t = Math.min((now - fly.t0) / fly.ms, 1), e = ease(Math.max(t, 0));
    camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.q0, fly.q1, e);
    if (t >= 1) fly = null; dirty();
  }
  controls.update(); renderer.render(scene, camera); placeLabels();
}
controls.addEventListener('change', dirty);
controls.addEventListener('start', () => { fly = null; tip.hidden = true; });
function flyTo(pos, target) {
  const now = performance.now();
  fly = { t0: now, ms: still ? 1 : 750, p0: camera.position.clone(), p1: pos, q0: controls.target.clone(), q1: target }; dirty();
}
function home(instant) {
  const a = camera.aspect, D = { time: [0.3, 0.3, 1], net: [0.35, 0.25, 1], people: [0.1, 0.25, 1] }[state.mode];
  // lùi máy đến khi mọi nút lọt khung
  const dir = new THREE.Vector3(...D).normalize(), target = state.mode === 'time' ? new THREE.Vector3(14, -4, 0) : new THREE.Vector3();
  const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), upv = dir.clone().cross(right), tv = Math.tan((camera.fov * Math.PI) / 360) * 0.86;
  const pts = [...LAY.get(state.mode)];
  if (state.mode === 'time') for (const x of [L.xOf(L.Y0), L.xOf(L.Y1) + (a > 1 ? 40 : 34)]) for (const y of [-L.RING - 11, L.RING + 3]) for (const z of [-L.RING, L.RING]) pts.push(new THREE.Vector3(x, y, z));
  let d = 0; for (const p of pts) { const q = p.clone().sub(target), z = q.dot(dir); d = Math.max(d, z + Math.abs(q.dot(upv)) / tv, z + Math.abs(q.dot(right)) / (tv * a)); }
  scene.fog.near = d * 0.95; scene.fog.far = d * 2.3; controls.maxDistance = d * 1.8;
  const pos = target.clone().addScaledVector(dir, d);
  if (instant) { camera.position.copy(pos); controls.target.copy(target); dirty(); } else flyTo(pos, target);
}
function focus(p) {
  const dir = camera.position.clone().sub(controls.target), d = Math.min(dir.length(), 95);
  flyTo(p.clone().addScaledVector(dir.normalize(), d), p.clone());
}

/* ---------- lọc và chọn ---------- */
const match = (w, i) => w.t <= state.year && state.topics.has(w.topic) && fold(state.q).split(/\s+/).every((t) => hay[i].includes(t));
function refresh() {
  works.forEach((w, i) => (W.on[i] = match(w, i)));
  L.people.forEach((q, i) => (P.on[i] = q.papers.some((w) => W.on[byId.get(w.id)])));
  if (state.work != null && !W.on[state.work]) state.work = null;
  if (state.person != null && !P.on[state.person]) state.person = null;
  drawList(); drawDetail(); paint();
}
function drawList() {
  const shown = works.map((w, i) => i).filter((i) => W.on[i]).sort((a, b) => works[b].t - works[a].t || (BURST ? works[b].date.localeCompare(works[a].date) : 0) || works[b].cited - works[a].cited);
  $('#yout').textContent = T.until(PERIODS[state.year].until);
  $('#count').textContent = shown.length ? T.works(shown.length) : T.none;
  $('#list').innerHTML = shown.map((i) => `<li><button data-w="${i}" style="--c:${TOPICS[works[i].topic].color}" aria-current="${i === state.work}">${esc(works[i].title)}<small>${when(works[i])}, ${esc(works[i].venue)}</small></button></li>`).join('');
}
const rel = (h, ids) => (ids.length ? `<h3>${h} (${ids.length})</h3><ul class="rel">${ids.map((i) => `<li><button data-w="${i}">${esc(works[i].title)}<small>${when(works[i])}, ${esc(works[i].venue)}</small></button></li>`).join('')}</ul>` : '');
function drawDetail() {
  const d = $('#detail'), people = state.mode === 'people', i = selected(); d.hidden = i == null; if (i == null) return;
  const x = `<button class="close" aria-label="${T.close}">×</button>`;
  if (people) {
    const q = L.people[i]; d.style.setProperty('--c', q.owner ? '#142440' : TOPICS[q.topic].color);
    d.innerHTML = `${x}<h2>${esc(q.name)}</h2><p>${T.span(q.n, q.first, q.papers.at(-1).year)}</p>` + rel(T.list, q.papers.map((w) => byId.get(w.id)).filter((k) => W.on[k]).reverse());
  } else {
    const w = works[i]; d.style.setProperty('--c', TOPICS[w.topic].color);
    d.innerHTML = `${x}<h2>${esc(w.title)}</h2><p>${esc(w.venue)}, ${when(w)}</p><p class="names">${w.authors.map((a) => `<button data-p="${esc(a)}">${esc(a)}</button>`).join(', ')}</p><p>${esc(TOPICS[w.topic].name)}. ${T.cited(w.cited)}</p><a class="open" href="${esc(w.url)}" target="_blank" rel="noopener">${w.url.includes('openalex.org') ? T.openAlex : T.open}</a>`
      + rel(T.refs, w.refs.map((r) => byId.get(r))) + rel(T.citedBy, citedBy[i]);
  }
  d.scrollTop = 0;
}
function pickWork(i) {
  if (!W.on[i]) { state.q = ''; $('#q').value = ''; state.year = L.Y1; $('#year').value = L.Y1; state.topics.add(works[i].topic); drawTopics(); }
  if (state.mode === 'people') setMode('time', true);
  state.work = i; refresh(); focus((move ? move.to : W.pos)[i]);
}
function pickPerson(i) { if (state.mode !== 'people') setMode('people', true); state.person = i; refresh(); if (state.person != null) focus(P.pos[i]); }
function clear() { state.work = state.person = null; drawList(); drawDetail(); paint(); }
function setMode(m, keepCam) {
  const prev = state.mode; state.mode = m;
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m));
  $('#hint').textContent = HINTS[m];
  if (m === 'people' && !P.pos) { P.pos = LAY.get('people'); P.nodes.forEach((n, i) => n.position.copy(P.pos[i])); }
  if (m !== 'people') {
    const to = LAY.get(m);
    if (prev === 'people') { move = null; W.pos.forEach((p, i) => { p.copy(to[i]); W.nodes[i].position.copy(p); }); }
    else if (prev !== m) move = { t0: performance.now(), ms: still ? 1 : 1100, from: W.pos.map((p) => p.clone()), to };
  }
  drawDetail(); paint(); if (!keepCam) home(); else home(true);
}
function drawTopics() {
  $('#topics').innerHTML = Object.entries(TOPICS).map(([k, t]) => `<button data-t="${k}" style="--c:${t.color}" aria-pressed="${state.topics.has(k)}"><i></i>${esc(t.name)}<b>${works.filter((w) => w.topic === k).length}</b></button>`).join('');
}

/* ---------- sự kiện ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, hover = null;
function hitTest(e) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(active().nodes.filter((m) => m.visible), false);
  return h.length ? h[0].object.userData.i : null;
}
canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
canvas.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return void (down = null);
  down = null; tip.hidden = true; const i = hitTest(e);
  if (i == null) { if (selected() != null) clear(); } else if (state.mode === 'people') pickPerson(i); else pickWork(i);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons || e.pointerType === 'touch') return;
  hover = hitTest(e); canvas.style.cursor = hover == null ? '' : 'pointer'; tip.hidden = hover == null; if (hover == null) return;
  const it = active().items[hover];
  tip.innerHTML = state.mode === 'people' ? `${esc(it.name)}<small>${T.works(it.n)}</small>` : `${esc(it.title)}<small>${when(it)}, ${T.cites(it.cited)}</small>`;
  const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  tip.style.transform = `translate(${Math.min(x + 14, r.width - tip.offsetWidth - 8)}px,${y + 18 + tip.offsetHeight > r.height ? y - tip.offsetHeight - 10 : y + 18}px)`;
});
canvas.addEventListener('pointerleave', () => (tip.hidden = true));
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mode) { stop(); setMode(b.dataset.mode); }
  else if (b.dataset.w) { stop(); pickWork(+b.dataset.w); }
  else if (b.dataset.p) { stop(); { const i = L.people.findIndex((q) => q.name === b.dataset.p); if (i >= 0) pickPerson(i); else { state.work = null; state.q = $('#q').value = b.dataset.p; refresh(); } } }
  else if (b.dataset.t) {
    const s = state.topics, k = b.dataset.t, all = Object.keys(TOPICS);
    // bấm lần đầu: chỉ xem chủ đề đó; bấm tiếp: thêm hoặc bớt
    if (s.size === all.length) { s.clear(); s.add(k); } else if (s.has(k)) s.delete(k); else s.add(k);
    if (!s.size) all.forEach((t) => s.add(t));
    drawTopics(); refresh(); $(`[data-t=${k}]`).focus();
  } else if (b.classList.contains('close')) clear();
  else if (b.id === 'home') { clear(); home(); }
  else if (b.id === 'play') playing ? stop() : play();
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && selected() != null) clear(); });
$('#q').addEventListener('input', (e) => { state.q = e.target.value.trim(); refresh(); });
const yr = $('#year'); yr.min = L.Y0; yr.max = L.Y1; yr.value = L.Y1;
yr.addEventListener('input', () => { stop(); state.year = +yr.value; refresh(); });
let playing = null;
function stop() { clearInterval(playing); playing = null; $('#play').textContent = T.play; }
function play() {
  state.work = state.person = null; state.year = L.Y0; yr.value = L.Y0; refresh(); home(); $('#play').textContent = T.stop;
  playing = setInterval(() => { state.year++; yr.value = state.year; refresh(); if (state.year >= L.Y1) stop(); }, Math.max(150, Math.min(700, 16000 / (L.Y1 - L.Y0 + 1))));
}
let wide = null;
new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
  renderer?.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer?.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (wide === null || wide !== w > h) { wide = w > h; home(true); } dirty();
}).observe(stage);

/* ---------- khởi động ---------- */
W.pos = LAY.get('time').map((p) => p.clone()); W.nodes.forEach((m, i) => m.position.copy(W.pos[i]));
$('#summary').textContent = T.summary(works.length, L.authorTotal - 1, works[0].year, works.at(-1).year);
$('#orcid').href = `https://orcid.org/${ORCID}`; $('#date').textContent = RETRIEVED; $('#hint').textContent = HINTS.time;
drawTopics(); refresh(); document.fonts?.ready.then(() => { buildLabels(); dirty(); });
