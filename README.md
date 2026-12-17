# Fieldwork UI Showcase

A public, static showcase of the Rust Search Engine frontend. It is designed to let you try the interface without running the Rust server.

**This repository has no backend.** The page downloads a small, clearly labeled JSON sample corpus and searches it locally in your browser. The sample links point to external documentation, but the preview does not contact those sites. Search behavior here is illustrative; the real engine's parser, index, ranking, and crawler remain in the [main repository](https://github.com/everythingisopensource/rust-search-engine).

## Try it

The expected Pages URL is **[Fieldwork UI Showcase](https://everythingisopensource.github.io/rust-search-engine-frontend/)**. The repository owner must first enable Pages in **Settings → Pages** and set the build source to **GitHub Actions**; the workflow deploys automatically after that.

Try a query such as `rust`, `"ownership and borrowing"`, `title:tokio`, or `rust OR axum`. Search results, pagination, empty states, and mobile layouts are driven by the bundled sample data. Use the `/` key to focus the search field.

## Run locally

Because this is a static site, serve the repository root with any static file server:

```sh
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). No package installation, database, or API server is required.

Edit [`data/demo-documents.json`](data/demo-documents.json) to change the preview corpus. Keep in mind these records are demonstration content, not pages fetched by the crawler.

## Project files

- `index.html`, `app.css`, and `app.js`: frontend only
- `data/demo-documents.json`: small, local preview corpus
- `.github/workflows/pages.yml`: deploys this static site to GitHub Pages

## License

Licensed under Apache-2.0. See [`LICENSE`](LICENSE).
