# Build-only fonts

Read by `scripts/gen-og.mjs` and never served. satori parses ttf/otf, not the
woff2 files that `next/font` self-hosts for the browser, so the OG cards need
their own copy of the face.

## Source Sans 3 - `SourceSans3-Regular.ttf`, `SourceSans3-Bold.ttf`

The site's face since 2026-11-06 (it was Gloock before). Licence: `OFL-SourceSans3.md`.

- Source: <https://github.com/adobe-fonts/source-sans/tree/release/TTF>
