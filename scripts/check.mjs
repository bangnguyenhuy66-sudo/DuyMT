import { works, TOPICS, OWNER, EXPECTED, CONFIG, autoMerged, fold } from '../src/data.js';
const err = [], warn = [];
const by = new Map(works.map((w) => [w.id, w]));
if (!works.length) err.push('Chưa có công trình nào trong src/works.json');
if (by.size !== works.length) err.push('Trùng id');
const dropped = CONFIG.exclude?.length ?? 0;
if (EXPECTED == null) warn.push('Không có COUNT nên chưa đối chiếu được số bài với OpenAlex');
else if (works.filter((w) => !w.extra).length + dropped !== EXPECTED) err.push(`Có ${works.length} bài (loại ${dropped}) nhưng OpenAlex báo ${EXPECTED}: còn thiếu trang dữ liệu`);
for (const w of works) {
  if (!w.authors.includes(OWNER)) err.push(`${w.id} không có "${OWNER}": thêm cách viết tên vào aliases, hoặc bài của người trùng tên thì thêm vào exclude. Tác giả: ${w.authors.slice(0, 8).join('; ')}`);
  if (/\\|<|\{/.test(w.title)) warn.push(`${w.id} tên bài còn ký hiệu lạ: ${w.title}`);
  if (!w.venue) warn.push(`${w.id} chưa có tên tạp chí`);
  for (const r of w.refs) if (by.get(r).year > w.year + 1) warn.push(`${w.id} (${w.year}) trích dẫn ${r} (${by.get(r).year}): kiểm tra lại`);
}
for (const k of Object.keys(CONFIG.assign ?? {})) { if (!by.has(k)) warn.push(`assign có id lạ ${k}`); else if (!CONFIG.topics[CONFIG.assign[k]] && CONFIG.assign[k] !== 'other') err.push(`assign ${k} trỏ tới chủ đề không tồn tại`); }
const dup = new Map(); for (const w of works) { const k = fold(w.title); dup.set(k, [...(dup.get(k) ?? []), w.id]); }
for (const [t, l] of dup) if (l.length > 1) warn.push(`Trùng tên bài ${l.join(', ')}: "${t.slice(0, 70)}" (bản in lại hay hai bài khác nhau?)`);
// tên có thể là một người: đảo thứ tự, hoặc viết tắt
const n = new Map(); works.forEach((w) => w.authors.forEach((a) => n.set(a, (n.get(a) ?? 0) + 1)));
const names = [...n.keys()].map((a) => ({ a, t: fold(a).replace(/-/g, ' ').split(' ') }));
const same = [];
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const [x, y] = [names[i].t, names[j].t], init = x.some((s) => s.length === 1) || y.some((s) => s.length === 1);
  if ([...x].sort().join() === [...y].sort().join() || (init && x.at(-1) === y.at(-1) && x[0][0] === y[0][0])) same.push(`${names[i].a} (${n.get(names[i].a)}) ~ ${names[j].a} (${n.get(names[j].a)})`);
}
console.log(`${works.length} công trình, ${works.reduce((s, w) => s + w.refs.length, 0)} trích dẫn nội bộ, ${n.size} tác giả, ${works.reduce((s, w) => s + w.cited, 0)} lượt trích dẫn, ${works[0]?.year}–${works.at(-1)?.year}\n\nChủ đề:`);
for (const [k, t] of Object.entries(TOPICS)) {
  const l = works.filter((w) => w.topic === k); console.log(`- ${k} (${t.name}): ${l.length}`);
  if (process.argv.includes('--titles') || k === 'other') l.forEach((w) => console.log(`    ${w.id} ${w.year} ${w.title}`));
}
if (autoMerged.length) console.log('\nĐã gộp vì chỉ khác dấu hoặc chữ hoa (tách nhầm người thì báo người dùng):\n' + autoMerged.map((m) => '- ' + m.join(' = ')).join('\n'));
if (same.length) console.log('\nCó thể là cùng một người, xem rồi thêm vào aliases:\n' + same.map((s) => '- ' + s).join('\n'));
if (warn.length) console.log('\nLưu ý:\n' + warn.map((s) => '- ' + s).join('\n'));
if (err.length) { console.log('\nLỖI:\n' + err.map((s) => '- ' + s).join('\n')); process.exit(1); }
console.log('\nDữ liệu hợp lệ.');
