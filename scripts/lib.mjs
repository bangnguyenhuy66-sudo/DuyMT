import { writeFileSync } from 'node:fs';
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', n: 'ⁿ' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋' };
const map = (t, m, open) => ([...t].every((c) => m[c]) ? [...t].map((c) => m[c]).join('') : open + t);
const TEX = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', Delta: 'Δ', lambda: 'λ', Lambda: 'Λ', mu: 'μ', pi: 'π', Pi: 'Π', sigma: 'σ', Sigma: 'Σ', omega: 'ω', Omega: 'Ω', Xi: 'Ξ', chi: 'χ', phi: 'φ', psi: 'ψ', times: '×', to: '→', rightarrow: '→' };
// Tên bài trong OpenAlex hay lẫn LaTeX và thẻ HTML/MathML
export function cleanTitle(s) {
  return s.replace(/<sup>(.*?)<\/sup>/gi, (_, t) => map(t.trim(), SUP, '^')).replace(/<sub>(.*?)<\/sub>/gi, (_, t) => map(t.trim(), SUB, ''))
    .replace(/<\/?[a-z][^>]*>/gi, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\\\(|\\\)|\$/g, '').replace(/\\(?:mathrm|text|rm|mathbf)\s*\{([^}]*)\}/g, '$1')
    .replace(/\\([A-Za-z]+)/g, (m, k) => TEX[k] ?? m)
    .replace(/\^\{([^}]*)\}|\^(\w)/g, (_, a, b) => map(a ?? b, SUP, '^')).replace(/_\{([^}]*)\}|_(\w)/g, (_, a, b) => map(a ?? b, SUB, ''))
    .replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
}
export const today = () => new Intl.DateTimeFormat('en-GB').format(new Date());
export function save(records, expected) {
  const seen = new Set(), works = records.filter((w) => !seen.has(w.id) && seen.add(w.id));
  const ids = new Set(works.map((w) => w.id));
  for (const w of works) { w.title = cleanTitle(w.title); w.refs = [...new Set(w.refs)].filter((r) => ids.has(r)); }
  works.sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  writeFileSync('src/works.json', `{"retrieved":"${today()}","expected":${expected ?? null},"works":[\n${works.map((w) => JSON.stringify(w)).join(',\n')}\n]}\n`);
  console.log(`Đã ghi ${works.length} công trình, ${works.reduce((s, w) => s + w.refs.length, 0)} trích dẫn nội bộ vào src/works.json`);
}
