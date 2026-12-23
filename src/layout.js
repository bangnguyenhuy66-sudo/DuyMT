// Vị trí 3D của các nút. Tất định: cùng dữ liệu cho cùng bản đồ.
import { works, TOPICS, OWNER, PERIODS } from './data.js';
const topicKeys = Object.keys(TOPICS);
export const Y0 = 0; // mốc thời gian đầu và cuối (xem PERIODS trong data.js)
export const Y1 = PERIODS.length - 1;
// giữ trục dài cỡ như nhau dù sự nghiệp 5 hay 50 năm
const STEP = Math.min(14, 160 / Math.max(1, Y1 - Y0));
export const xOf = (y) => (y - (Y0 + Y1) / 2) * STEP;
export const RING = 27;
export const angleOf = (t) => Math.PI / 2 + 0.2 - (topicKeys.indexOf(t) / topicKeys.length) * Math.PI * 2;
// bài nhiều trích dẫn nhất có bán kính tối đa 3.4
const topCited = Math.max(1, ...works.map((w) => w.cited));
const CROWD = Math.min(1, Math.sqrt(140 / works.length));
export const radius = (w) => (0.95 + Math.sqrt(w.cited) * Math.min(0.29, 2.45 / Math.sqrt(topCited))) * CROWD;
// danh mục lớn thì ít vòng lặp hơn, để trang không bị treo
const rounds = (n, base) => Math.max(60, Math.round(base * Math.min(1, (130 / n) ** 1.6)));

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;

function separate(p, r, i, j, gap) {
  const a = p[i], b = p[j], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], need = r[i] + r[j] + gap, l2 = x * x + y * y + z * z;
  if (l2 >= need * need) return;
  const l = Math.sqrt(l2) || 1e-3, m = ((need - l) / l) * 0.5;
  a[0] -= x * m; a[1] -= y * m; a[2] -= z * m; b[0] += x * m; b[1] += y * m; b[2] += z * m;
}

// Trục dài là thời gian; mỗi chủ đề là một làn quanh trục.
export function timeLayout() {
  seed = 7;
  const r = works.map(radius);
  const home = works.map((w) => { const a = angleOf(w.topic); return [xOf(w.t), Math.sin(a) * RING, Math.cos(a) * RING]; });
  const p = home.map((h) => h.map((v) => v + rnd() * 3));
  for (let s = 0; s < rounds(works.length, 260); s++) {
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) separate(p, r, i, j, 0.8);
    p.forEach((q, i) => { q[0] += (home[i][0] - q[0]) * 0.25; q[1] += (home[i][1] - q[1]) * 0.03; q[2] += (home[i][2] - q[2]) * 0.03; });
  }
  return p;
}

function force(n, r, links, { repel, len, pull, steps = rounds(n, 420), start, pin = -1 }) {
  seed = 7;
  const p = start ?? Array.from({ length: n }, () => [rnd() * 60, rnd() * 60, rnd() * 60]);
  const v = p.map(() => [0, 0, 0]);
  const linked = new Set(links.flatMap(([i, j]) => [i, j])); // nút không có liên kết được kéo vào gần hơn
  for (let s = 0; s < steps; s++) {
    const t = 1 - s / steps;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = p[i], b = p[j], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
      const l2 = x * x + y * y + z * z + 4, f = (repel * t) / l2 / Math.sqrt(l2);
      v[i][0] -= x * f; v[i][1] -= y * f; v[i][2] -= z * f; v[j][0] += x * f; v[j][1] += y * f; v[j][2] += z * f;
    }
    for (const [i, j, w] of links) {
      const d = [0, 1, 2].map((a) => p[j][a] - p[i][a]);
      const l = Math.hypot(...d) || 1, f = ((l - len) / l) * w * t;
      for (let a = 0; a < 3; a++) { v[i][a] += d[a] * f; v[j][a] -= d[a] * f; }
    }
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) {
      v[i][a] = (v[i][a] - p[i][a] * pull * (linked.has(i) ? 1 : 3) * t) * 0.6;
      p[i][a] = i === pin ? 0 : p[i][a] + Math.max(-4, Math.min(4, v[i][a]));
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) separate(p, r, i, j, 1);
  }
  return p;
}

const idx = new Map(works.map((w, i) => [w.id, i]));
export const citeLinks = works.flatMap((w, i) => w.refs.map((x) => [i, idx.get(x)]));

export function netLayout() {
  const deg = works.map(() => 0);
  citeLinks.forEach(([a, b]) => { deg[a]++; deg[b]++; });
  return force(works.length, works.map(radius), citeLinks.map(([a, b]) => [a, b, 0.32 / Math.min(deg[a], deg[b])]), { repel: 260 * Math.min(1, 110 / works.length), len: 15, pull: 0.014 });
}

const papersOf = new Map();
works.forEach((w) => w.authors.forEach((a) => { if (!papersOf.has(a)) papersOf.set(a, []); papersOf.get(a).push(w); }));
export const authorTotal = papersOf.size;
const MAX_PEOPLE = 180; // nhiều hơn thì mạng rối và chậm
export const people = [...papersOf].map(([name, papers]) => ({ name, n: papers.length, first: papers[0].year, papers }))
  .sort((a, b) => (b.name === OWNER) - (a.name === OWNER) || b.n - a.n).slice(0, MAX_PEOPLE);
export const labelFrom = people.length <= 30 ? 1 : Math.max(2, people[Math.min(28, people.length - 1)]?.n ?? 2);
const shownNames = new Set(people.map((q) => q.name)), pair = new Map();
works.forEach((w) => {
  const l = w.authors.filter((a) => shownNames.has(a)).sort();
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const k = l[i] + '|' + l[j]; pair.set(k, (pair.get(k) || 0) + 1); }
});
people.forEach((q) => {
  const c = {}; q.papers.forEach((w) => (c[w.topic] = (c[w.topic] || 0) + 1));
  q.topic = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; q.owner = q.name === OWNER;
});
export const personRadius = (q) => (q.owner ? 3.6 : 0.85 + Math.min(2.4, Math.sqrt(q.n) * 0.36));
const pi = new Map(people.map((q, i) => [q.name, i]));
export const pairLinks = [...pair].map(([k, n]) => { const [a, b] = k.split('|'); return [pi.get(a), pi.get(b), n]; });
export function peopleLayout() {
  return force(people.length, people.map(personRadius), pairLinks.map(([a, b, n]) => [a, b, people[a].owner || people[b].owner ? 0.004 * n : 0.02 * Math.sqrt(n)]), { repel: 420, len: 13, pull: 0.012, pin: 0 });
}
