// Ghép works.json (dữ liệu gốc đã làm sạch) với config.json (tên tác giả, chủ đề, bài loại bỏ).
// Sửa config.json là có hiệu lực ngay, không cần lấy lại dữ liệu.
import raw from './works.json' with { type: 'json' };
import cfg from '../config.json' with { type: 'json' };

export const CONFIG = cfg;
export const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').normalize('NFKC').toLowerCase().replace(/[.\s]+/g, ' ').trim();

const alias = new Map();
for (const [name, list] of Object.entries(cfg.aliases ?? {})) for (const a of [name, ...list]) alias.set(fold(a), name);
if (!alias.has(fold(cfg.owner))) alias.set(fold(cfg.owner), cfg.owner);

// Tên chỉ khác dấu hoặc chữ hoa thường được gộp, giữ cách viết gặp nhiều nhất.
const seen = new Map();
for (const w of raw.works) for (const a of w.authors) {
  const k = fold(a); if (!seen.has(k)) seen.set(k, new Map());
  seen.get(k).set(a, (seen.get(k).get(a) ?? 0) + 1);
}
const spelling = (k) => [...seen.get(k)].sort((a, b) => b[1] - a[1])[0][0];
export const autoMerged = [...seen].filter(([k, m]) => m.size > 1 && !alias.has(k)).map(([, m]) => [...m.keys()]);
const canon = (a) => alias.get(fold(a)) ?? spelling(fold(a));

// thứ tự trong topics là thứ tự làn; matchOrder (nếu có) là thứ tự ưu tiên khi một tên bài khớp nhiều chủ đề
const rules = [...new Set([...(cfg.matchOrder ?? []), ...Object.keys(cfg.topics)])].map((k) => [k, cfg.topics[k]]).map(([k, t]) => [k, (t.match ?? []).map((m) => new RegExp(m, 'i'))]);
const topicOf = (w) => cfg.assign?.[w.id] ?? rules.find(([, rs]) => rs.some((r) => r.test(w.title)))?.[0] ?? 'other';

const drop = new Set(cfg.exclude ?? []);
const kept = raw.works.filter((w) => !drop.has(w.id));
const ids = new Set(kept.map((w) => w.id));
export const works = kept.map((w) => ({
  ...w, topic: topicOf(w),
  authors: [...new Set(w.authors.map(canon))],
  refs: [...new Set(w.refs)].filter((r) => ids.has(r) && r !== w.id),
  url: w.url ?? (w.doi ? `https://doi.org/${w.doi}` : `https://openalex.org/${w.id}`),
})).sort((a, b) => a.year - b.year || (a.date ?? '').localeCompare(b.date ?? ''));

// Các mốc trên trục thời gian. Thường là từng năm; khi phần lớn công trình dồn vào năm cuối
// thì gọn các năm trước lại và chia năm cuối theo tuần. w.t là số thứ tự mốc.
const lastYear = works.at(-1).year;
export const BURST = works.every((w) => w.date) && works.filter((w) => w.year === lastYear).length > works.length * 0.6 && new Set(works.map((w) => w.year)).size < 12;
export const PERIODS = [];
const vn = (d) => d.toISOString().slice(0, 10).split('-').reverse();
if (BURST) {
  for (const y of new Set(works.map((w) => w.year))) if (y !== lastYear) PERIODS.push({ label: String(y), until: String(y), major: true });
  const DAY = 864e5, burst = works.filter((w) => w.year === lastYear), t0 = Date.parse(burst[0].date);
  const monday = t0 - ((new Date(t0).getUTCDay() + 6) % 7) * DAY, first = PERIODS.length;
  for (const w of burst) w.t = first + Math.floor((Date.parse(w.date) - monday) / (7 * DAY));
  for (let k = first; k <= works.at(-1).t; k++) {
    const a = new Date(monday + (k - first) * 7 * DAY), b = new Date(+a + 6 * DAY), [d, m] = vn(a);
    PERIODS.push({ label: `${d}/${m}`, until: vn(new Date(Math.min(+b, Date.parse(works.at(-1).date)))).slice(0, 2).join('/'), major: true });
  }
  for (const w of works) w.t ??= PERIODS.findIndex((p) => p.label === String(w.year));
} else {
  for (let y = works[0].year; y <= lastYear; y++) PERIODS.push({ label: String(y), until: String(y), major: y % 5 === 0 });
  for (const w of works) w.t = w.year - works[0].year;
}
export const when = (w) => (BURST && w.year === lastYear ? w.date.split('-').reverse().join('/') : w.year);

const all = { ...cfg.topics, other: cfg.topics.other ?? { name: cfg.lang === 'en' ? 'Other' : 'Chủ đề khác', color: '#64748b' } };
export const TOPICS = Object.fromEntries(Object.entries(all).filter(([k]) => works.some((w) => w.topic === k)));
export const OWNER = cfg.owner;
export const ORCID = cfg.orcid;
export const RETRIEVED = raw.retrieved;
export const EXPECTED = raw.expected;
