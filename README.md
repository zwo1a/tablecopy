# TableCopy

Copy any table on a web page to the clipboard (TSV) or download it as CSV. Paginated tables can be auto-paged, stopped, resumed, and split into parts when large.

Requires Chrome/Edge 116+ or Firefox 140+.

## Install

- **Chrome / Edge**: `chrome://extensions` (or `edge://extensions`) → enable Developer mode → Load unpacked → select `dist/chrome`.
- **Firefox**: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → select `dist/firefox/manifest.json`. For a permanent install, use a signed build from AMO or an unlisted-signed xpi.

## Usage

1. Click the TableCopy toolbar icon on any page. A panel opens on the right.
2. Pick a table. Iframes, Shadow DOM, ARIA grids and DIV grids are detected; hover highlights the table.
3. Choose columns, toggle "First row as header", preview rows, check pager detection.
4. Paginated tables: auto-detected for DataTables, bootstrap-table, Layui, EasyUI and common pagers; otherwise click "Pick next button" and click the page's next button. Leave pages empty to grab until the last page, or set a page limit.
5. Start, stop, or resume at any time. Closing the panel does not stop the job.
6. Output: **Copy TSV** to clipboard or **Download CSV** (UTF-8 BOM on by default). Files over 8 MB are split into `-partN` files with the header repeated.

## Behavior notes

- Waits for loading placeholders to disappear and rows to stabilize before capturing each page.
- Deduplicates pages by row signature; stops on repeated pages, disabled next buttons, or no change after 6 s.
- Max 2000 pages per job.
- Non-secure (http) pages fall back to `textarea` + `execCommand('copy')` when the Clipboard API is unavailable.
- CSV filename: `tablecopy-<host>-<table>-<timestamp>[-partN].csv`.

## Permissions

- `activeTab`, `scripting`: inject content scripts into the current tab after a click.
- `<all_urls>`: find and read tables on any site, including cross-origin iframes. No network requests; data stays local.
- `clipboardWrite`: copy TSV.
- `storage`: save preferences (CSV BOM, language).

## Limitations

- Reads only the rendered DOM; does not bypass logins.
- Canvas tables and virtualized lists yield only the currently rendered rows.
- DIV grid detection is heuristic (max 3).
- Layui / EasyUI / el-table pagers are based on common DOM structures; use "Pick next button" if detection fails.
- Jobs stop on navigation or reload.
- Multiple downloads may need a one-time "allow" in Chrome/Edge.

## Build

```bash
python build.py
```

Outputs `dist/chrome`, `dist/firefox`, `dist/tablecopy-chrome-1.0.0.zip`, `dist/tablecopy-firefox-1.0.0.xpi`.

## Firefox signing (AMO)

Unlisted (self-distributed):

```bash
web-ext sign --source-dir dist/firefox --artifacts-dir dist/signed \
  --api-key "$AMO_JWT_ISSUER" --api-secret "$AMO_JWT_SECRET" --channel unlisted
```

Use `--channel listed` to submit to the public store. The add-on id `tablecopy@zwo1a.github.io` is permanent after the first submission.

## License

GPL-3.0-or-later. See `LICENSE`.
