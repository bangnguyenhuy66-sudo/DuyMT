# Bản đồ công trình của Mai Thế Duy

Bản đồ 3D liên kết các công trình của Mai Thế Duy, Trường Đại học FPT.

Dữ liệu: [OpenAlex](https://openalex.org) theo ORCID [0009-0009-8735-6264](https://orcid.org/0009-0009-8735-6264). Số trích dẫn là của OpenAlex, có thể khác Google Scholar hay Scopus. Đường nối chỉ gồm trích dẫn giữa các bài trong danh mục.

## Chạy trên máy

Cần Node.js 22 trở lên.

```bash
npm install
npm run dev            # chạy thử
npm test               # kiểm tra dữ liệu
npm run build          # bản cho Vercel, trong dist/
npm run build:pages    # bản cho GitHub Pages, trong docs/
npm run build:single   # một file HTML duy nhất, trong single/
```

## Cập nhật

- **Lấy bài mới:** `npm run update`, rồi `npm test`, xem lại chủ đề của bài mới và commit.
- **Sửa chủ đề, tên tác giả, bài loại bỏ:** sửa `config.json`, không cần lấy lại dữ liệu.
- **Vercel** tự deploy khi push lên `main`. **GitHub Pages** (nhánh `main`, thư mục `/docs`) cần chạy `npm run build:pages` rồi commit `docs/`.
