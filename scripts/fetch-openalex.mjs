// Lấy toàn bộ dữ liệu trực tiếp từ OpenAlex. Cần mạng tới api.openalex.org.
import { readFileSync } from 'node:fs';
import { save } from './lib.mjs';
const cfg = JSON.parse(readFileSync('config.json', 'utf8'));
const sel = 'id,publication_year,cited_by_count,doi,title,primary_location,authorships,referenced_works';
const out = []; let cursor = '*', count;
while (cursor) {
  const r = await fetch(`https://api.openalex.org/works?filter=author.orcid:${cfg.orcid}&per-page=100&select=${sel}&cursor=${encodeURIComponent(cursor)}`);
  if (!r.ok) throw new Error(`OpenAlex trả về ${r.status}`);
  const d = await r.json(); count = d.meta.count; cursor = d.results.length ? d.meta.next_cursor : null;
  for (const w of d.results) {
    if (!w.title || !w.publication_year) continue;
    out.push({
      id: w.id.split('/').pop(), year: w.publication_year, cited: w.cited_by_count, doi: (w.doi ?? '').replace('https://doi.org/', ''),
      venue: w.primary_location?.source?.display_name ?? '', title: w.title,
      authors: w.authorships.map((a) => (a.author.orcid?.endsWith(cfg.orcid) ? cfg.owner : a.author.display_name)),
      refs: w.referenced_works.map((x) => x.split('/').pop()),
    });
  }
}
save(out, count);
