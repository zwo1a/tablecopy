# TableCopy

Copy any web table to the clipboard (TSV) or download it as CSV. Auto-page paginated tables, stop/resume, split large files.

https://addons.mozilla.org/en-US/firefox/addon/tablecopy/

Chrome/Edge 116+ · Firefox 140+ · GPL-3.0-or-later

AI slop, provided as-is. Personal project shared in case it is useful; no updates or support. Feel free to copy the code and modify it.

## Install

- Chrome/Edge: `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- Firefox: `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

## Usage

1. Click the toolbar icon; the panel opens on the right.
2. Pick a table (iframes, Shadow DOM, ARIA/DIV grids detected).
3. Choose columns, toggle first-row header, preview, check pager.
4. Paginated tables: DataTables, bootstrap-table, Layui, EasyUI and common pagers are auto-detected; otherwise click "Pick next button". Leave pages empty for all pages, or set a limit.
5. Start, stop or resume anytime. Closing the panel keeps the job running.
6. Copy TSV or download CSV (UTF-8 BOM by default; files over 8 MB split into `-partN`).

## Permissions

- `activeTab`, `scripting`: inject scripts into the current tab after a click.
- `<all_urls>`: read tables on any site, including cross-origin iframes. No network requests.
- `clipboardWrite`: copy TSV.
- `storage`: save preferences (BOM, language).

## Limits

- Reads only the rendered DOM; no login bypass.
- Canvas tables and virtualized lists yield only rendered rows.
- Jobs stop on navigation or reload.
- Chrome/Edge may ask once to allow multiple downloads.

## Build

```bash
python build.py
```

Outputs `dist/chrome`, `dist/firefox`, `dist/tablecopy-chrome-1.1.0.zip`, `dist/tablecopy-firefox-1.1.0.xpi`.

## License

GPL-3.0-or-later. See `LICENSE`.
