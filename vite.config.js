import { defineConfig } from 'vite';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { STR } from './src/strings.js';
const cfg = JSON.parse(readFileSync('config.json', 'utf8'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// base './' để cùng một bản chạy được trên Vercel, GitHub Pages (thư mục con) và claude.ai
export default defineConfig(({ mode }) => {
  let out;
  return {
    base: './',
    build: { chunkSizeWarningLimit: 1500, ...(mode === 'single' ? { assetsInlineLimit: 1e8, cssCodeSplit: false } : {}) },
    plugins: [{
      name: 'research-map',
      configResolved(c) { out = c.build.outDir; },
      transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/<!--raw-->.*?<!--\/raw-->\n?/s, '').replace(/\{\{(\w+)\}\}/g, (_, k) => {
        const v = cfg[k] ?? STR[cfg.lang ?? 'vi'][k] ?? (k === 'note' ? '' : undefined);
        if (v === undefined) throw new Error(`Thiếu "${k}" trong config.json`);
        return esc(v);
      }) },
      closeBundle() {
        if (mode !== 'single') { if (out === 'docs') writeFileSync(join(out, '.nojekyll'), ''); return; }
        // gộp CSS và JS vào một file HTML mở được bằng cách bấm đúp
        const f = join(out, 'index.html'); let html = readFileSync(f, 'utf8');
        const read = (p) => readFileSync(join(out, p), 'utf8');
        let js = '';
        html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, p) => `<style>${read(p)}</style>`)
          .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, p) => { js = read(p); return ''; })
          .replace('</body>', () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>\n</body>`);
        writeFileSync(f, html); rmSync(join(out, 'assets'), { recursive: true, force: true });
      },
    }],
  };
});
