// Đọc raw/works*.txt và raw/refs*.txt (dán từ WebFetch) thành src/works.json. Định dạng: xem references/data.md của skill.
import { readdirSync, readFileSync } from 'node:fs';
import { save } from './lib.mjs';
const read = (p) => readdirSync('raw').filter((f) => f.startsWith(p) && f.endsWith('.txt')).sort().flatMap((f) => readFileSync(`raw/${f}`, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean));
let expected; const works = [], bad = [];
for (const l of read('works')) {
  const c = l.match(/^COUNT\s*=\s*(\d+)/i); if (c) { expected = +c[1]; continue; }
  const f = l.split('|'); // tên bài có thể chứa dấu |
  if (!/^W\d+$/.test(f[0]) || f.length < 7 || !/^\d{4}$/.test(f[1])) { bad.push(l); continue; }
  const authors = f.at(-1).split(';').map((a) => a.trim()).filter(Boolean);
  works.push({ id: f[0], year: +f[1], cited: +f[2] || 0, doi: f[3].replace(/^https?:\/\/(dx\.)?doi\.org\//i, ''), venue: f[4], title: f.slice(5, -1).join('|'), authors, refs: [] });
}
const by = new Map(works.map((w) => [w.id, w])), covered = new Set();
for (const l of read('refs')) {
  const m = l.match(/^(W\d+)\s*:\s*(.*)$/); if (!m) { bad.push(l); continue; }
  covered.add(m[1]); by.get(m[1])?.refs.push(...(m[2].match(/W?\d+/g) ?? []).map((r) => (r[0] === 'W' ? r : 'W' + r)));
}
save(works, expected);
if (bad.length) console.log(`Bỏ qua ${bad.length} dòng sai định dạng:\n  ${bad.map((b) => b.slice(0, 120)).join('\n  ')}`);
const miss = [...by.keys()].filter((i) => !covered.has(i));
if (miss.length) console.log(`Chưa có dòng trích dẫn cho ${miss.length} bài: ${miss.join(' ')}`);
