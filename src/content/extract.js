(() => {
  const TC = window.__TC;
  if (!TC || TC.extractReady) return;
  TC.extractReady = true;
  TC.candidates = new Map();
  TC.jobs = new Map();
  TC.learnedNextByEl = new WeakMap();
  TC._scanSeq = 0;
  const CTRL_SEL = 'select,input,textarea,button,[contenteditable="true"],[contenteditable=""]';
  const WRAP_SEL = '.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap, .el-table';
  const PAG_SEL = '.pagination, .pager, [class*="pag"], [id*="pag"], [aria-label*="pagination"], .layui-laypage, .datagrid-pager';
  const LIST_NOISE_RE = /(^|[-_\s])(nav|navbar|navigation|menu|submenu|dropdown|breadcrumb|pagination|paginate|pager|footer|header|sidebar|widget|share|toolbar|login|signup|cookie|popup|modal|dialog|carousel|slider|calendar|search|banner)s?([-_\s]|$)|(nav|menu)$/i;
  const LIST_NOISE_TAGS = new Set(['NAV', 'HEADER', 'FOOTER', 'ASIDE']);
  const LIST_NOISE_ROLES = new Set(['navigation', 'banner', 'contentinfo', 'complementary', 'menu', 'menubar', 'toolbar', 'search', 'tablist']);
  const LIST_SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'svg', 'SELECT', 'INPUT', 'TEXTAREA', 'BUTTON', 'OPTION', 'BR', 'HR']);
  const LIST_SIBLING_SKIP = new Set(['SCRIPT', 'STYLE', 'TABLE', 'UL', 'OL', 'NAV', 'BR', 'HR', 'FORM']);
  const LIST_BLOCK = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'DL', 'DT', 'DD', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'BLOCKQUOTE', 'PRE', 'FIGURE', 'FIGCAPTION', 'FORM', 'FIELDSET', 'NAV', 'DETAILS', 'SUMMARY']);
  let wrapCache = null;
  let pageInfoCache = null;
  let headingCache = null;
  let frameHiddenCache = null;
  let scanning = false;
  let pagPool = null;
  const frameHiddenNow = () => {
    if (frameHiddenCache === null) frameHiddenCache = TC.frameInfo().hidden;
    return frameHiddenCache;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  TC.absUrl = (href) => {
    const h = TC.norm(href || '');
    if (!h || h[0] === '#' || /^(javascript|data|blob):/i.test(h)) return '';
    try { return new URL(h, location.href).href; } catch (e) { return h; }
  };
  const SEP_RE = /^[\s\/／·|,，、]+$/;
  TC.anchorVariants = (a) => {
    const out = [];
    if (!a) return out;
    let nodes;
    try { nodes = a.querySelectorAll('[lang]'); } catch (e) { return out; }
    for (const n of nodes) {
      if (n.querySelector('[lang]')) continue;
      const t = TC.norm(n.textContent || '').replace(/^[\s\/／·|,，、]+/, '').replace(/[\s\/／·|,，、]+$/, '');
      if (!t || SEP_RE.test(t)) continue;
      if (!out.some((v) => v.text === t)) out.push({ lang: TC.norm(n.getAttribute('lang') || ''), text: t });
    }
    if (out.length < 2) return [];
    let sum = 0;
    for (const v of out) sum += v.text.length;
    const full = TC.norm((a.textContent || '').replace(/[\s\/／·|,，、]+/g, ' ')).length;
    return full > sum * 1.6 + 8 ? [] : out;
  };
  const linkHtml = (href, label) => '<a href="' + esc(href) + '">' + esc(label == null ? '' : label) + '</a>';
  TC.anchorHtml = (a) => {
    if (!a) return '';
    let href = TC.absUrl(a.getAttribute('href') || '');
    if (!href) {
      const raw = TC.norm(a.getAttribute('data-clipboard-text') || '');
      href = raw ? (TC.absUrl(raw) || raw) : '';
    }
    if (!href) return '';
    const vars = TC.anchorVariants(a);
    if (vars.length > 1) {
      return '<a href="' + esc(href) + '">' + vars.map((v) => '<span' + (v.lang ? ' lang="' + esc(v.lang) + '"' : '') + '>' + esc(v.text) + '</span>').join(' / ') + '</a>';
    }
    let label = TC.norm(a.innerText || '') || TC.norm(a.getAttribute('aria-label') || a.title || '');
    if (!label) { const img = a.querySelector('img[alt]'); if (img) label = TC.norm(img.alt || ''); }
    return linkHtml(href, label);
  };
  TC.cellValue = (cell, rich) => {
    if (!cell) return '';
    if (rich && cell.tagName === 'A') return TC.anchorHtml(cell) || TC.norm(cell.innerText || cell.textContent || '');
    if (!cell.firstElementChild) return TC.norm(cell.textContent);
    if (!cell.querySelector(rich ? 'a,' + CTRL_SEL : CTRL_SEL)) return TC.norm(cell.innerText != null ? cell.innerText : cell.textContent);
    if (rich && cell.childNodes.length === 1 && cell.firstElementChild.tagName === 'A') {
      const h = TC.anchorHtml(cell.firstElementChild);
      if (h) return h;
    }
    const parts = [];
    const push = (t) => { t = TC.norm(t); if (t) parts.push(t); };
    const walk = (node) => {
      if (node.nodeType === 3) { push(node.nodeValue); return; }
      if (node.nodeType !== 1) return;
      const el = node, tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEMPLATE' || tag === 'NOSCRIPT') return;
      if (tag === 'SELECT') { push([...el.selectedOptions].map((o) => TC.norm(o.textContent)).filter(Boolean).join(', ')); return; }
      if (tag === 'INPUT') {
        const type = (el.type || 'text').toLowerCase();
        if (type === 'checkbox' || type === 'radio') { if (el.checked) push(el.value && el.value !== 'on' ? el.value : '\u2713'); }
        else push(el.value);
        return;
      }
      if (tag === 'TEXTAREA') { push(el.value); return; }
      if (tag === 'BUTTON') { push(el.innerText || el.getAttribute('aria-label') || el.title); return; }
      if (tag === 'A') {
        if (rich) { const html = TC.anchorHtml(el); if (html) { parts.push(html); return; } }
        push(el.innerText || el.getAttribute('aria-label') || el.title);
        return;
      }
      if (tag === 'BR') { parts.push(' '); return; }
      if (tag === 'IMG') { push(el.getAttribute('alt')); return; }
      if (tag === 'svg' || tag === 'SVG') return;
      if (el.hidden) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return;
      for (const child of el.childNodes) walk(child);
    };
    for (const child of cell.childNodes) walk(child);
    return TC.norm(parts.join(' '));
  };
  TC.headerValue = (cell) => cell ? (TC.norm(cell.innerText || '') || TC.norm(cell.textContent || '')) : '';
  const spanOf = (cell, attr) => {
    const n = parseInt(cell.getAttribute && cell.getAttribute(attr) || '1', 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : 1;
  };
  const gridShape = (rows) => {
    const grid = [];
    let hasMerged = false;
    rows.forEach((row, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      for (const cell of (row.cells || [])) {
        while (grid[r][c] !== undefined) c++;
        const rs = spanOf(cell, 'rowspan');
        const cs = spanOf(cell, 'colspan');
        if (rs > 1 || cs > 1) hasMerged = true;
        for (let dr = 0; dr < rs; dr++) {
          grid[r + dr] = grid[r + dr] || [];
          for (let dc = 0; dc < cs; dc++) grid[r + dr][c + dc] = 1;
        }
        c += cs;
      }
    });
    let cols = 0;
    grid.forEach((g) => { if (g && g.length > cols) cols = g.length; });
    return { rowCount: rows.length, cols, hasMerged };
  };
  TC.expandRows = (rows, valueFn, colMeta, fillCols) => {
    const grid = [];
    rows.forEach((row, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      const cells = row.cells || [];
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci];
        while (grid[r][c] !== undefined) c++;
        const rs = spanOf(cell, 'rowspan');
        const cs = spanOf(cell, 'colspan');
        const val = valueFn(cell);
        let hasCb = false, hasBtn = false, hasLink = false;
        if (colMeta) {
          hasCb = !!cell.querySelector('input[type="checkbox"],input[type="radio"]');
          const btn = cell.querySelector('button,input[type="button"],input[type="submit"]');
          const a = btn ? null : cell.querySelector('a');
          const linkTextOnly = !!a && !!TC.norm(a.textContent || '') && TC.norm(cell.textContent || '') === TC.norm(a.textContent || '');
          hasBtn = !!btn || linkTextOnly;
          hasLink = (val === '' && !hasCb && !!cell.querySelector('a[href], img, i, svg')) ||
            (!hasCb && !btn && !!cell.querySelector('a[href]') && TC.norm(cell.innerText || '') === '');
        }
        for (let dr = 0; dr < rs; dr++) {
          grid[r + dr] = grid[r + dr] || [];
          for (let dc = 0; dc < cs; dc++) {
            grid[r + dr][c + dc] = fillCols || dc === 0 ? val : '';
            if (colMeta && dc === 0) {
              const m = colMeta[c] = colMeta[c + dc] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
              m.n++;
              if (hasCb) m.checkbox++;
              if (hasBtn) m.button++;
              if (hasLink) m.linkOnly++;
            }
          }
        }
        c += cs;
      }
    });
    let cols = 0;
    grid.forEach((g) => { if (g && g.length > cols) cols = g.length; });
    return { rows: grid.map((g) => { const row = new Array(cols); for (let c = 0; c < cols; c++) row[c] = g && g[c] !== undefined ? g[c] : ''; return row; }), cols };
  };
  TC.columnFlags = (headers, colMeta) => {
    const selection = [];
    const action = [];
    headers.forEach((h, c) => {
      const m = colMeta && colMeta[c] ? colMeta[c] : { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
      const unnamed = /^Column\d+$/.test(h);
      const selHead = /^(选择|全选|勾选|选择列|select|choose)$/i.test(h) || /选择|全选/.test(h);
      const actHead = /^(操作|功能|管理|动作|action|actions|操作列|功能列)$/i.test(h);
      if (m.n && m.checkbox / m.n >= 0.6 && (selHead || unnamed)) selection.push(c);
      if (m.n && m.button / m.n >= 0.6 && (actHead || unnamed)) action.push(c);
      else if (m.n && (m.linkOnly || 0) / m.n >= 0.6) action.push(c);
    });
    return { selection, action };
  };
  TC.buildHeaders = (headerRows, minCols) => {
    let grid = [];
    if (headerRows && headerRows.length) grid = TC.expandRows(headerRows, TC.headerValue, null, true).rows;
    let hcols = 0;
    grid.forEach((r) => { if (r.length > hcols) hcols = r.length; });
    const cols = Math.max(minCols || 0, hcols);
    const headers = [];
    for (let c = 0; c < cols; c++) {
      const vals = [];
      for (let r = 0; r < grid.length; r++) {
        const v = TC.norm(grid[r][c] || '');
        if (v && !vals.includes(v)) vals.push(v);
      }
      headers.push(vals.join(' ') || 'Column' + (c + 1));
    }
    return { headers, cols };
  };
  TC.splitGroupRows = (rows) => {
    const list = rows || [];
    let maxSpan = 0;
    for (const row of list) for (const cell of (row.cells || [])) { const cs = spanOf(cell, 'colspan'); if (cs > maxSpan) maxSpan = cs; }
    const groupText = (row) => {
      if (maxSpan < 2) return '';
      const cells = [...(row.cells || [])];
      if (cells.length !== 1) return '';
      const cell = cells[0];
      if (spanOf(cell, 'rowspan') !== 1 || spanOf(cell, 'colspan') < 2 || cell.querySelector('table')) return '';
      const t = TC.norm(cell.innerText || cell.textContent || '');
      return t.length >= 1 && t.length <= 80 ? t : '';
    };
    if (!list.some((row) => groupText(row))) return { rows: list, groups: list.map(() => ''), hasGroup: false };
    const out = [];
    const groups = [];
    let cur = '';
    for (const row of list) {
      const t = groupText(row);
      if (t) { cur = t; continue; }
      out.push(row);
      groups.push(cur);
    }
    return { rows: out, groups, hasGroup: groups.some(Boolean) };
  };
  const kvRows = (rows) => {
    let n = 0, ok = 0;
    for (const r of rows.slice(0, 5)) {
      if (!r || !r[0]) continue;
      const t = TC.norm(r[0]);
      if (!t) continue;
      n++;
      if (t.length <= 40 && !/^https?:/i.test(t)) ok++;
    }
    return n >= 2 && ok >= Math.ceil(n * 0.8);
  };
  TC.inferHeaders = (rows, cols) => {
    if (!rows || !rows.length) return null;
    const vals = (c) => rows.map((r) => TC.norm(r[c] || ''));
    if (cols >= 3) {
      const no = vals(0);
      const dur = vals(cols - 1);
      const noOk = no.every((v) => /^\d{1,4}[.)]?$/.test(v));
      const durOk = dur.every((v) => /^\d{1,2}:\d{2}(?::\d{2})?$/.test(v));
      const mid = rows.filter((r) => { for (let c = 1; c < cols - 1; c++) if (TC.norm(r[c] || '')) return true; return false; }).length;
      if (noOk && durOk && mid >= Math.ceil(rows.length * 0.8)) {
        const out = new Array(cols).fill('');
        out[0] = TC.t('col.no');
        out[cols - 1] = TC.t('col.duration');
        for (let c = 1; c < cols - 1; c++) out[c] = TC.t('col.title') + (c > 1 ? ' ' + c : '');
        return out;
      }
    }
    if (cols === 2) {
      const second = vals(1).filter(Boolean);
      if (second.length >= 2 && kvRows(rows)) return [TC.t('col.field'), TC.t('col.value')];
    }
    return null;
  };
  TC.coreTable = (headerRows, dataRows, opts) => {
    opts = opts || {};
    let hrows = (headerRows || []).slice();
    let drows = (dataRows || []).slice();
    let source = opts.source || (hrows.length ? 'first-row' : 'none');
    if (opts.firstRowHeader && !hrows.length && drows.length > 1) {
      hrows = [drows[0]];
      drows = drows.slice(1);
      source = 'user-first';
    }
    const rich = !!opts.withLinks;
    const rowBlank = (row) => !Array.from(row.cells || []).some((c) => TC.norm(c.textContent || '') || c.querySelector('input,textarea,select,button,a[href],img,svg,video,canvas,iframe'));
    drows = drows.filter((row) => !rowBlank(row));
    const gr = TC.splitGroupRows(drows);
    const dataRows2 = gr.rows;
    if (!dataRows2.length) return { headers: [], rows: [], cols: 0, hasMerged: false, columnFlags: { selection: [], action: [] }, headerSource: source };
    const colMeta = [];
    const exp = TC.expandRows(dataRows2, (cell) => TC.cellValue(cell, rich), colMeta);
    const expH = hrows.length ? TC.expandRows(hrows, TC.headerValue, null, true) : { rows: [], cols: 0 };
    const C = Math.max(exp.cols, expH.cols);
    const pad = (rows) => rows.map((r) => { const o = new Array(C); for (let i = 0; i < C; i++) o[i] = r[i] !== undefined ? r[i] : ''; return o; });
    const dval = pad(exp.rows);
    const hval = pad(expH.rows);
    const cols = [];
    for (let c = 0; c < C; c++) {
      const hv = hval.some((r) => TC.norm(r[c] || ''));
      const nonEmpty = dval.some((r) => TC.norm(r[c] || ''));
      const m = colMeta[c] || {};
      if (hv || nonEmpty || (m.checkbox || 0) + (m.button || 0) + (m.linkOnly || 0) > 0) cols.push(c);
    }
    if (!cols.length) for (let c = 0; c < C; c++) cols.push(c);
    let headers = cols.map((c, i) => {
      const vals = [];
      for (const r of hval) { const v = TC.norm(r[c] || ''); if (v && !vals.includes(v)) vals.push(v); }
      return vals.join(' ') || 'Column' + (i + 1);
    });
    let rows = dval.map((r) => cols.map((c) => r[c]));
    let cmeta = cols.map((c) => Object.assign({ n: 0, checkbox: 0, button: 0, linkOnly: 0 }, colMeta[c] || {}));
    if (!hrows.length) {
      const inf = TC.inferHeaders(rows, cols.length);
      if (inf) headers = inf;
    }
    if (gr.hasGroup) {
      headers = [TC.t('col.group')].concat(headers);
      rows = rows.map((r, i) => [gr.groups[i] || ''].concat(r));
      cmeta = [{ n: rows.length, checkbox: 0, button: 0, linkOnly: 0 }].concat(cmeta);
    }
    const merged = hrows.concat(dataRows2).some((row) => [...(row.cells || [])].some((cell) => spanOf(cell, 'rowspan') > 1 || spanOf(cell, 'colspan') > 1));
    return { headers, rows, cols: headers.length, hasMerged: merged, headerSource: source, columnFlags: TC.columnFlags(headers, cmeta) };
  };
  const WRAP_RULES = [
    ['.dataTables_wrapper', 'datatables', '.dataTables_scrollHeadInner > table, .dataTables_scrollHead table'],
    ['.bootstrap-table', 'bootstrap-table', '.fixed-table-header table'],
    ['.layui-table-view', 'layui', '.layui-table-header table'],
    ['.el-table', 'el-table', '.el-table__header-wrapper table'],
    ['.datagrid-wrap, .datagrid-view', 'easyui', '.datagrid-view2 .datagrid-header table, .datagrid-header table']
  ];
  const WRAP_SKIP = '.dataTables_scrollHeadInner, .dataTables_scrollHead, .fixed-table-header, .el-table__header-wrapper, .layui-table-header, .datagrid-header, .layui-table-fixed, .datagrid-view1';
  TC.wrapperOf = (table) => {
    if (wrapCache && wrapCache.has(table)) return wrapCache.get(table);
    let res = null;
    if (table.closest(WRAP_SKIP)) {
      res = { skip: true, type: null, root: null, headerTable: null };
    } else {
      for (const [cls, type, hsel] of WRAP_RULES) {
        const root = table.closest(cls);
        if (!root) continue;
        const h = root.querySelector(hsel);
        res = { type, root: root.tagName ? (type === 'easyui' ? (table.closest('.datagrid-wrap') || root) : root) : root, headerTable: h && h !== table ? h : null, skip: false };
        break;
      }
      if (!res) res = { type: null, root: null, headerTable: null, skip: false };
    }
    if (wrapCache) wrapCache.set(table, res);
    return res;
  };
  TC.tableHeaderRows = (table, wrapper) => {
    const w = wrapper || TC.wrapperOf(table);
    let headerRows = [], source = 'none';
    if (w && w.headerTable && w.headerTable.tHead && w.headerTable.tHead.rows.length) { headerRows = [...w.headerTable.tHead.rows]; source = 'clone'; }
    if (!headerRows.length && table.tHead && table.tHead.rows.length) { headerRows = [...table.tHead.rows]; source = 'thead'; }
    const allRows = [...table.rows];
    if (!headerRows.length) {
      const first = allRows[0];
      if (first && first.cells.length && [...first.cells].every((c) => c.tagName === 'TH')) { headerRows = [first]; source = 'first-row'; }
    }
    const hset = new Set(headerRows);
    return { headerRows, dataRows: allRows.filter((r) => !(r.closest && r.closest('thead')) && !hset.has(r)), source };
  };
  TC.clickableOf = (e) => {
    if (!e) return null;
    if (e.tagName === 'LI') {
      const a = e.querySelector('a, button, [role="button"]');
      if (a) return a;
    }
    return e;
  };
  TC.isDisabled = (e) => {
    if (!e) return true;
    if (e.disabled === true) return true;
    if (e.getAttribute && e.getAttribute('aria-disabled') === 'true') return true;
    const cls = typeof e.className === 'string' ? e.className : '';
    if (/(^|\s)(disabled|is-disabled|layui-disabled|l-btn-disabled)(\s|$)/i.test(cls)) return true;
    if (e.closest && e.closest('.disabled, .is-disabled, .layui-disabled, .l-btn-disabled')) return true;
    return false;
  };
  TC.clickEl = (el) => {
    try { el.click(); } catch (e) { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); }
  };
  const getPagPool = () => {
    if (scanning && pagPool) return pagPool;
    const pool = [];
    let boxes;
    try { boxes = document.querySelectorAll(PAG_SEL); } catch (e) { return pool; }
    for (const b of boxes) {
      for (const e of b.querySelectorAll('a, button, [role="button"], li')) pool.push(e);
    }
    if (scanning) pagPool = pool;
    return pool;
  };
  TC.genericNext = (info) => {
    const frameHidden = frameHiddenNow();
    const pool = info.pagerRoot ? info.pagerRoot.querySelectorAll('a, button, [role="button"], li') : getPagPool();
    const textOf = (e) => TC.norm(e.innerText || e.getAttribute('aria-label') || e.title || '');
    let best = null;
    let bestScore = -1;
    for (const e of pool) {
      if (info.el.contains(e) || (e.closest && e.closest('table') === info.el)) continue;
      const txt = textOf(e);
      const aria = (e.getAttribute('aria-label') || '') + ' ' + (e.title || '');
      const cls = typeof e.className === 'string' ? e.className : '';
      let ok = /^(下一页|下页|后一页|下一頁|next|next page)$/i.test(txt) || /\bnext\b/i.test(aria) || /(^|\s)(next|page-next|pagination-next|paginate_button next|btn-next)(\s|$)/i.test(cls);
      if (!ok && e.closest(PAG_SEL) && /^(›|»|>)$/.test(txt)) ok = true;
      if (!ok || !(frameHidden || TC.isVisible(e))) continue;
      let sc = (e.closest(PAG_SEL) ? 100 : 0) + (info.pagerRoot && info.pagerRoot.contains(e) ? 80 : 0) + (/^(下一页|下页|next|next page)$/i.test(txt) ? 20 : 0) + (e.tagName === 'A' || e.tagName === 'BUTTON' ? 5 : 0);
      if (sc > bestScore) { best = e; bestScore = sc; }
    }
    return best ? { el: best } : null;
  };
  TC.findExpand = (info) => {
    const el = info && info.el;
    if (!el || !el.isConnected) return null;
    const frameHidden = frameHiddenNow();
    const RE = /^(显示更多|加载更多|查看更多|展开更多|展开全部|show more|load more|more|expand)$/i;
    const match = (e) => !!e && !el.contains(e) && RE.test(TC.norm(e.innerText || e.getAttribute('aria-label') || e.title || '')) && (frameHidden || TC.isVisible(e));
    const pick = (node) => {
      if (node.matches && node.matches('a, button, [role="button"]')) return match(node) ? node : null;
      for (const e of node.querySelectorAll('a, button, [role="button"]')) if (match(e)) return e;
      return null;
    };
    for (let depth = 0, cur = el; depth < 3 && cur && cur !== document.body && cur !== document.documentElement; depth++, cur = cur.parentElement) {
      for (let i = 0, sib = cur.nextElementSibling; i < 3 && sib; i++, sib = sib.nextElementSibling) {
        if (sib.tagName === 'TABLE' || sib.querySelector('table')) continue;
        const hit = pick(sib);
        if (hit) return { el: hit, disabled: false, type: 'expand' };
      }
    }
    return null;
  };
  TC.findNext = (info) => {
    const learned = TC.learnedNextByEl.get(info.el);
    if (learned) {
      let el = learned.el;
      if (!el || !el.isConnected) { try { el = learned.selector ? document.querySelector(learned.selector) : null; } catch (e) { el = null; } }
      if (el) return { el: TC.clickableOf(el), disabled: TC.isDisabled(el), type: 'learned' };
    }
    if (info.kind === 'table') {
      const wrapper = TC.wrapperOf(info.el);
      const root = (wrapper && wrapper.root) || info.pagerRoot;
      if (wrapper && !wrapper.skip && root) {
        const sels = {
          'datatables': '.dataTables_paginate li.paginate_button.next, .dataTables_paginate a.paginate_button.next',
          'bootstrap-table': '.fixed-table-pagination li.page-item.page-next, .fixed-table-pagination li.page-next, .fixed-table-pagination li.next',
          'layui': '.layui-table-page .layui-laypage-next, .layui-laypage .layui-laypage-next',
          'easyui': '.datagrid-pager .pagination-next, .pagination-next'
        };
        const sel = sels[wrapper.type];
        const node = sel ? root.querySelector(sel) : null;
        if (node) {
          let disabled = TC.isDisabled(node);
          if (!disabled && wrapper.type === 'bootstrap-table') {
            const pi = TC.pageInfo(info);
            if (pi.totalPages != null && pi.currentPage != null && pi.currentPage >= pi.totalPages) disabled = true;
          }
          return { el: TC.clickableOf(node), disabled, type: wrapper.type };
        }
      }
    }
    const cand = TC.genericNext(info);
    if (cand) return { el: TC.clickableOf(cand.el), disabled: TC.isDisabled(cand.el), type: 'generic' };
    const exp = info.kind === 'list' ? null : TC.findExpand(info);
    if (exp) return exp;
    return { el: null, disabled: true, type: null };
  };
  TC.pageInfo = (info) => {
    const el = info.el;
    const res = { type: null, label: '', totalPages: null, currentPage: null, totalRows: null, pageSize: null };
    const jq = window.jQuery || window.$;
    if (info.kind === 'table' && jq && jq.fn) {
      try {
        if (jq.fn.dataTable && jq.fn.dataTable.isDataTable && jq.fn.dataTable.isDataTable(el)) {
          const pi = jq(el).DataTable().page.info();
          if (pi && typeof pi.pages === 'number') return Object.assign(res, { type: 'datatables', label: 'DataTables', totalPages: pi.pages, currentPage: pi.page + 1, totalRows: pi.recordsDisplay != null ? pi.recordsDisplay : pi.recordsTotal, pageSize: pi.length });
        }
      } catch (e) {}
      try {
        if (jq.fn.bootstrapTable && jq(el).data('bootstrap.table')) {
          const opts = jq(el).bootstrapTable('getOptions');
          let total = opts && typeof opts.total === 'number' ? opts.total : null;
          if (opts && total == null && (!opts.sidePagination || opts.sidePagination === 'client')) {
            try { const d = jq(el).bootstrapTable('getData'); if (Array.isArray(d) && d.length) total = d.length; } catch (e2) {}
          }
          if (opts && total != null && total >= 0) {
            const ps = opts.pageSize || 10;
            return Object.assign(res, { type: 'bootstrap-table', label: 'bootstrap-table', totalRows: total, pageSize: ps, currentPage: opts.pageNumber || 1, totalPages: Math.max(1, Math.ceil(total / ps)) });
          }
        }
      } catch (e) {}
    }
    const root = info.pagerRoot || (info.kind === 'table' ? el.closest(WRAP_SEL) : null) || el.parentElement;
    const scope = root || document;
    const cached = pageInfoCache && pageInfoCache.get(scope);
    if (cached) Object.assign(res, cached);
    else {
      const q = (sel) => scope.querySelector(sel);
      const infoEl = q('.dataTables_info, .pagination-info, .layui-laypage-count, .datagrid-info');
      const txt = TC.norm(infoEl ? (infoEl.innerText || infoEl.textContent) : '');
      let m;
      if ((m = txt.match(/(?:共|总共)\s*([\d,]+)\s*[项条]/)) || (m = txt.match(/of\s+([\d,]+)\s+(?:entries|rows)/i))) res.totalRows = parseInt(m[1].replace(/,/g, ''), 10);
      const cur = q('.paginate_button.active, .paginate_button.current, .page-item.active, .page-item.active .page-link, .layui-laypage-curr em, .pagination-active');
      let page = cur ? parseInt(TC.norm(cur.innerText || cur.textContent), 10) : 0;
      if (!(page > 0) && (m = txt.match(/第\s*(\d+)\s*页/))) page = parseInt(m[1], 10);
      if (page > 0) res.currentPage = page;
      const psSel = q('.dataTables_length select, .page-list .page-size, select.page-size, select[name="pageSize"]');
      if (psSel) {
        const v = parseInt(psSel.value, 10) || parseInt(TC.norm(psSel.innerText || psSel.textContent), 10);
        if (v > 0) res.pageSize = v;
      }
      if (res.totalRows != null && res.pageSize) res.totalPages = Math.max(1, Math.ceil(res.totalRows / res.pageSize));
      if (!res.totalPages) {
        for (const a of scope.querySelectorAll('.dataTables_paginate a, .pagination a, .layui-laypage a, .datagrid-pager a')) {
          const n = parseInt(TC.norm(a.innerText || a.textContent), 10);
          if (n > 0 && n < 100000 && n > (res.totalPages || 0)) res.totalPages = n;
        }
      }
      if (res.totalRows != null || res.totalPages != null) {
        const dt = !!q('.dataTables_info, .dataTables_paginate, .dataTables_wrapper');
        const bs = !dt && !!q('.fixed-table-pagination, .bootstrap-table');
        res.type = dt ? 'datatables' : bs ? 'bootstrap-table' : 'generic';
        res.label = dt ? 'DataTables' : bs ? 'bootstrap-table' : TC.t('pager.generic');
      }
      if (pageInfoCache) pageInfoCache.set(scope, { type: res.type, label: res.label, totalPages: res.totalPages, currentPage: res.currentPage, totalRows: res.totalRows, pageSize: res.pageSize });
    }
    if (!res.pageSize && info.kind === 'table' && (!res.currentPage || res.currentPage === 1)) {
      const tb = el.tBodies && el.tBodies[0];
      const tr = tb ? tb.rows.length : 0;
      if (tr > 0 && res.totalRows && res.totalRows > tr) { res.pageSize = tr; res.totalPages = Math.max(1, Math.ceil(res.totalRows / tr)); }
    }
    return res;
  };
  TC.pagerMeta = (info) => {
    const pi = TC.pageInfo(info);
    const learned = TC.learnedNextByEl.get(info.el);
    const next = TC.findNext(info);
    let type = pi.type, label = pi.label || '';
    if (learned) { type = 'learned'; label = TC.t('pager.manual', { label: learned.label }); }
    else if (!type && next.el) { type = next.type === 'expand' ? 'expand' : 'generic'; label = TC.t(type === 'expand' ? 'pager.expand' : 'pager.generic'); }
    const totalPages = pi.totalPages != null ? pi.totalPages : null;
    const paged = learned ? true : (totalPages != null ? totalPages > 1 : (!!next.el && !next.disabled));
    return { detected: !!(type || next.el), type, label, totalPages, totalRows: pi.totalRows, pageSize: pi.pageSize, currentPage: pi.currentPage, hasNext: !!next.el && !next.disabled, learned: learned ? learned.label : null, paged };
  };
  TC.frameworkLabel = (type) => ({
    'datatables': 'DataTables',
    'bootstrap-table': 'bootstrap-table',
    'layui': 'Layui',
    'easyui': 'EasyUI',
    'el-table': 'Element UI'
  }[type] || TC.t('kind.table'));
  TC.kindLabel = (info) => info.kind === 'table' ? TC.frameworkLabel(info.wrapperType) : info.kind === 'list' ? TC.t('kind.list') : info.kind === 'aria' ? TC.t('kind.aria') : TC.t('kind.div');
  const VIS_SKIP = /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|svg|SELECT|INPUT|TEXTAREA|BUTTON|UL|OL)$/;
  const visText = (el, stopAt) => {
    let out = '';
    const walk = (n) => {
      if (out.length > stopAt) return;
      if (n.nodeType === 3) { const t = TC.norm(n.nodeValue); if (t) out += (out ? ' ' : '') + t; return; }
      if (n.nodeType !== 1 || VIS_SKIP.test(n.tagName) || n.hidden || n.getAttribute('aria-hidden') === 'true') return;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return;
      for (const c of n.childNodes) walk(c);
    };
    walk(el);
    return TC.norm(out);
  };
  const labelOf = (s, maxLen) => {
    if (s.querySelector && s.querySelector('button,input,select,textarea,form')) return '';
    let t = /^H[1-6]$/.test(s.tagName) ? visText(s, maxLen) : '';
    if (!t) {
      let own = '';
      for (const n of s.childNodes) if (n.nodeType === 3) own += ' ' + n.nodeValue;
      t = TC.norm(own) || visText(s, 0);
    }
    return t && t.length <= maxLen && /[A-Za-z\u4e00-\u9fff0-9]/.test(t) ? t : '';
  };
  TC.prevText = (el, maxDepth, exclude) => {
    for (let d = 0, cur = el; d < (maxDepth || 4) && cur && cur !== document.body && cur !== document.documentElement; d++, cur = cur.parentElement) {
      for (let i = 0, s = cur.previousElementSibling; i < 3 && s; i++, s = s.previousElementSibling) {
        const tag = s.tagName;
        if (LIST_SIBLING_SKIP.has(tag)) continue;
        const heading = /^H[1-6]$/.test(tag);
        if (!heading && s.querySelector && s.querySelector('table, ul, ol')) continue;
        const t = labelOf(s, heading ? 40 : 30);
        if (t && !(exclude && exclude.has(t))) return t;
      }
    }
    return '';
  };
  const headings = () => {
    if (headingCache) return headingCache;
    headingCache = [];
    let hs;
    try { hs = document.querySelectorAll('h2,h3,h4,h5,h6'); } catch (e) { return headingCache; }
    for (const h of hs) {
      if (h.closest('nav, header, footer, aside, [hidden], [aria-hidden="true"]')) continue;
      const tab = h.closest('[role="tablist"], .tabnav, .tabs, .nav-tabs, .tab-bar, .tabbar');
      const item = tab && h.closest('li, [role="tab"]');
      if (item && item.getAttribute('aria-selected') !== 'true' && !/(^|[\s_-])(active|selected|current|on)([\s_-]|$)/i.test(classStr(item) + ' ' + (item.id || ''))) continue;
      if (!TC.isVisible(h)) continue;
      const t = TC.truncate(visText(h, 80), 40);
      if (t) headingCache.push({ el: h, text: t });
    }
    return headingCache;
  };
  TC.prevHeading = (el, exclude) => {
    let best = '';
    for (const h of headings()) {
      if (el.contains(h.el) || h.el.contains(el) || !(h.el.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (!(exclude && exclude.has(h.text))) best = h.text;
    }
    return best;
  };
  const classStr = (el) => (typeof el.className === 'string' ? el.className : '');
  const STATE_CLS = /^(active|selected|current|hover|open|show|first|last|odd|even|disabled|hidden|clearfix)$/i;
  const classToks = (el) => classStr(el).trim().split(/\s+/).filter((t) => t && !STATE_CLS.test(t) && !/\d{3,}/.test(t)).sort();
  const classKey = (el) => el.tagName + '.' + classToks(el).join('.');
  const listNoise = (el) => {
    for (let d = 0, cur = el; d < 5 && cur && cur.nodeType === 1; d++, cur = cur.parentElement) {
      if (LIST_NOISE_TAGS.has(cur.tagName) || LIST_NOISE_ROLES.has((cur.getAttribute('role') || '').toLowerCase()) || LIST_NOISE_RE.test(classStr(cur) + ' ' + (cur.id || ''))) return true;
    }
    return false;
  };
  TC.listAtoms = (item) => {
    const out = [];
    const scan = (box) => {
      for (const c of box.children) {
        if (LIST_SKIP.has(c.tagName) || c.getAttribute('aria-hidden') === 'true' || !TC.norm(c.textContent || '')) continue;
        if (c.tagName === 'A' || c.tagName === 'IMG') { out.push(c); continue; }
        let block = false;
        for (const k of c.children) if (LIST_BLOCK.has(k.tagName) && TC.norm(k.textContent || '')) { block = true; break; }
        if (block) scan(c); else out.push(c);
      }
    };
    scan(item);
    return out;
  };
  TC.listAtomSig = (el) => classKey(el) + ((el.tagName === 'A' && el.hasAttribute('href')) || el.querySelector('a[href]') ? '@L' : '');
  TC.listRow = (item, cols, rich) => {
    const bySig = new Map();
    for (const el of TC.listAtoms(item)) {
      const s = TC.listAtomSig(el);
      if (!bySig.has(s)) bySig.set(s, []);
      bySig.get(s).push(el);
    }
    return cols.map((c) => {
      const els = bySig.get(c.sig);
      if (!els) return '';
      const vals = [];
      for (const el of els) {
        const v = rich ? (TC.isVisible(el) ? TC.cellValue(el, true) : '') : TC.norm(el.innerText || el.textContent || '');
        if (v) vals.push(v);
      }
      return vals.join(' ');
    });
  };
  const listStats = (items) => {
    const stats = new Map();
    for (const it of items) {
      const seen = new Set();
      TC.listAtoms(it).forEach((el, idx) => {
        const sig = TC.listAtomSig(el);
        let st = stats.get(sig);
        if (!st) stats.set(sig, (st = { sig, count: 0, idxSum: 0, lenSum: 0 }));
        st.idxSum += idx;
        st.lenSum += TC.norm(el.textContent || '').length;
        if (!seen.has(sig)) { st.count++; seen.add(sig); }
      });
    }
    const min = Math.max(2, Math.ceil(items.length * 0.4));
    return [...stats.values()].filter((st) => st.count >= min)
      .sort((a, b) => (a.idxSum / a.count - b.idxSum / b.count) || a.sig.localeCompare(b.sig)).slice(0, 12);
  };
  const listBox = (box) => {
    const kids = [...box.children].filter((c) => c.tagName !== 'SCRIPT' && c.tagName !== 'STYLE' && c.tagName !== 'TEMPLATE');
    if (kids.length < 3 || kids.length > 2000) return null;
    const byTag = new Map();
    for (const c of kids) { if (!byTag.has(c.tagName)) byTag.set(c.tagName, []); byTag.get(c.tagName).push(c); }
    let items = [];
    let tag = '';
    for (const [k, arr] of byTag) if (arr.length > items.length) { items = arr; tag = k; }
    if (items.length < 3 || items.length < kids.length * 0.8 || tag === 'OPTION' || tag === 'BR') return null;
    if (listNoise(box) || !TC.isVisible(box)) return null;
    const visible = items.filter(TC.isVisible);
    if (visible.length < 3 || visible.length < items.length * 0.6) return null;
    const sample = visible.slice(0, 6);
    let textSum = 0, links = 0;
    for (const it of sample) {
      textSum += TC.norm(it.textContent || '').length;
      if (it.matches('a[href]') || it.querySelector('a[href]')) links++;
    }
    const avg = textSum / sample.length;
    if (avg < 2 || avg > 500 || (!links && visible.length < 5)) return null;
    const cols = listStats(visible);
    if (!cols.length) return null;
    return { parent: box, tag, items: visible, cols, label: TC.prevText(box, 2), key: classKey(box) + '|' + cols.map((c) => c.sig).join('\u001e') };
  };
  const listInfo = (groups) => {
    try {
      const first = groups[0];
      const colMap = new Map();
      for (const g of groups) for (const c of g.cols) if (!colMap.has(c.sig)) colMap.set(c.sig, { sig: c.sig, idx: c.idxSum / c.count, len: c.lenSum / Math.max(1, c.count) });
      const cols = [...colMap.values()].sort((a, b) => (a.idx - b.idx) || a.sig.localeCompare(b.sig)).slice(0, 12);
      const rowCount = groups.reduce((n, g) => n + g.items.length, 0);
      if (!cols.length || rowCount < 3) return null;
      const labels = groups.map((g) => g.label || '');
      const withGroup = groups.length > 1 && labels.some(Boolean);
      const listCols = cols.map((c, i) => ({ sig: c.sig, header: /@L$/.test(c.sig) && c.len >= 4 ? TC.t('col.title') : TC.t('col.fieldN', { n: i + 1 }) }));
      const headers = (withGroup ? [TC.t('col.group')] : []).concat(listCols.map((c) => c.header));
      const previewRows = [];
      for (const g of groups) {
        for (const it of g.items) if (previewRows.length < 2) previewRows.push((withGroup ? [g.label || ''] : []).concat(TC.listRow(it, listCols, false)).slice(0, 4));
        if (previewRows.length >= 2) break;
      }
      const exclude = new Set(labels.filter(Boolean));
      const title = TC.prevHeading(first.parent, exclude) || TC.prevText(first.parent, 2, exclude) || TC.t('name.list');
      return {
        kind: 'list', el: first.parent, jobKey: TC.uuid(), title,
        listEls: groups.map((g) => g.parent), listTags: groups.map((g) => g.tag), listGroups: labels,
        listSig: first.key, listCols, listHasGroupCol: withGroup,
        headerSource: 'list', hasMerged: false, pagerRoot: null,
        cols: headers.length, rowCount, preview: { headers: headers.slice(0, 4), rows: previewRows },
        hasControls: false, score: 0,
        headerSig: headers.map((h) => (/^Column\d+$/.test(h) ? '' : h)).join('\u001f'),
        _items: groups.flatMap((g) => g.items)
      };
    } catch (e) { return null; }
  };
  const buildListInfos = (raw) => {
    const agg = new Map();
    for (const g of raw) { if (!agg.has(g.key)) agg.set(g.key, []); agg.get(g.key).push(g); }
    const out = [];
    for (const groups of agg.values()) { const info = listInfo(groups); if (info) out.push(info); }
    const res = out.filter((a) => !out.some((b) => b !== a && b._items.some((it) => it === a.el || it.contains(a.el))));
    for (const info of res) delete info._items;
    return res;
  };
  const collectListInfos = (root) => {
    const raw = [];
    let boxes;
    try { boxes = root.querySelectorAll('ul, ol, dl, div, section, main, article'); } catch (e) { return []; }
    for (const box of boxes) { const g = listBox(box); if (g) raw.push(g); }
    return buildListInfos(raw);
  };
  TC.ensureListEls = (info) => {
    if (!info || info.kind !== 'list') return false;
    if (info.listEls && info.listEls.length && info.listEls.every((el) => el && el.isConnected)) return true;
    const hit = collectListInfos(document).find((c) => c.listSig === info.listSig);
    if (!hit) return false;
    Object.assign(info, { el: hit.el, listEls: hit.listEls, listTags: hit.listTags, listGroups: hit.listGroups, listHasGroupCol: hit.listHasGroupCol, listCols: hit.listCols, rowCount: hit.rowCount });
    return true;
  };
  TC.listQuickSig = (info) => {
    if (!info || info.kind !== 'list') return '';
    TC.ensureListEls(info);
    let s = 'list|' + (info.listEls ? info.listEls.length : 0) + '|';
    for (const el of (info.listEls || [])) {
      s += TC.norm(el.innerText || el.textContent || '').slice(0, 1200) + '\u001e';
      if (s.length > 4000) break;
    }
    return s;
  };
  TC.extractList = (info, opts) => {
    if (!info || !TC.ensureListEls(info)) return null;
    const rich = !!(opts && opts.withLinks);
    const cols = info.listCols || [], els = info.listEls || [], tags = info.listTags || [], labels = info.listGroups || [];
    const withGroup = !!info.listHasGroupCol;
    const rows = [];
    for (let gi = 0; gi < els.length; gi++) {
      let items;
      try { items = [...els[gi].children].filter((c) => c.nodeType === 1 && (!tags[gi] || c.tagName === tags[gi]) && TC.isVisible(c)); } catch (e) { items = []; }
      for (const it of items) {
        const r = TC.listRow(it, cols, rich);
        if (r.some((v) => v !== '')) rows.push(withGroup ? [labels[gi] || ''].concat(r) : r);
      }
    }
    if (!rows.length) return null;
    const headers = (withGroup ? [TC.t('col.group')] : []).concat(cols.map((c) => c.header));
    return { headers, rows, cols: headers.length, hasMerged: false, headerSource: 'list', columnFlags: { selection: [], action: [] }, learnedNext: null };
  };
  const isGallery = (rows) => {
    const cells = [];
    for (const row of rows) {
      for (const c of (row.cells || [])) {
        if (c.querySelector('img') || /background(-image)?\s*:/i.test(c.getAttribute('style') || '') || c.querySelector('[style*="background-image"]')) { cells.push(true); continue; }
        const a = c.querySelector('a[href]');
        if (a && /\.(png|jpe?g|gif|webp|bmp|avif|svg)(\?|#|$)/i.test(a.getAttribute('href') || '')) { cells.push(true); continue; }
        if (TC.norm(c.textContent || '')) cells.push(false);
      }
    }
    if (cells.length < 4) return false;
    let media = 0;
    for (const b of cells) if (b) media++;
    return media / cells.length >= 0.8;
  };
  const boxTitle = (el) => {
    const box = el.closest('section, .card, .panel, .box, .widget, .portlet, fieldset');
    const h = box && box.querySelector('h1,h2,h3,h4,.title,.panel-title,.box-title,legend');
    return h ? TC.truncate(TC.norm(h.innerText || h.textContent), 30) : '';
  };
  TC.describeTable = (table) => {
    try {
      const wrapper = TC.wrapperOf(table);
      if (!wrapper || wrapper.skip) return null;
      const frameHidden = frameHiddenNow();
      const cs = getComputedStyle(table);
      const r = table.getBoundingClientRect();
      if (!frameHidden && (cs.display === 'none' || cs.visibility === 'hidden' || (!r.width && !r.height))) return null;
      const hr = TC.tableHeaderRows(table, wrapper);
      if (!hr.dataRows.length) return null;
      if (table.querySelector('table')) {
        if (hr.dataRows.length <= 4) return null;
        let biggest = 0;
        try { table.querySelectorAll('table').forEach((t) => { if (t.rows && t.rows.length > biggest) biggest = t.rows.length; }); } catch (e) {}
        if (biggest > hr.dataRows.length) return null;
      }
      if (hr.dataRows.length <= 4 && isGallery(hr.dataRows)) return null;
      const shape = gridShape(hr.dataRows);
      const hshape = hr.headerRows.length ? gridShape(hr.headerRows) : { hasMerged: false, cols: 0 };
      const cols = Math.max(shape.cols, hshape.cols);
      if (cols < 1) return null;
      const caption = table.caption ? TC.norm(table.caption.innerText || table.caption.textContent) : '';
      const hasTh = hr.headerRows.length > 0 || !!table.querySelector('th');
      if (!hasTh && !caption && !table.id && shape.rowCount * cols <= 12 && TC.norm((table.textContent || '').slice(0, 300)).length < 20) return null;
      if (cols === 1 && shape.rowCount <= 3 && !hasTh) return null;
      let title = caption || TC.norm(table.getAttribute('aria-label') || '') || TC.norm(table.getAttribute('summary') || '');
      if (!title && table.id) {
        try { if (document.querySelectorAll('table[id="' + (window.CSS && CSS.escape ? CSS.escape(table.id) : table.id) + '"]').length <= 1) title = '#' + table.id; } catch (e) {}
      }
      if (!title) title = boxTitle(table) || TC.prevText(table, 3) || TC.prevHeading(table) || (table.id ? '#' + table.id : '') || TC.t('name.table');
      const nested = !!(table.parentElement && table.parentElement.closest && table.parentElement.closest('table'));
      const info = { kind: 'table', el: table, wrapperType: wrapper.type, title, headerSource: hr.source, hasMerged: shape.hasMerged || hshape.hasMerged, pagerRoot: wrapper.root || table.closest(WRAP_SEL), nested, cols, rowCount: shape.rowCount };
      const pm = info.pager = TC.pagerMeta(info);
      const headers = TC.buildHeaders(hr.headerRows, cols).headers;
      if (/^#/.test(title) && !hr.headerRows.length && cols === 2 && kvRows(TC.expandRows(hr.dataRows.slice(0, 5), TC.cellValue).rows)) info.title = TC.t('name.info');
      info.headerSig = headers.map((h) => (/^Column\d+$/.test(h) ? '' : h)).join('\u001f');
      const previewRows = TC.expandRows(hr.dataRows.slice(0, 2), TC.cellValue).rows.map((row) => {
        const o = row.slice(0, 4);
        while (o.length < Math.min(4, cols)) o.push('');
        return o;
      });
      info.preview = { headers: headers.slice(0, 4), rows: previewRows };
      info.hasControls = !!table.querySelector(CTRL_SEL);
      info.score = shape.rowCount * cols + (hr.headerRows.length ? 50 : 0) + (pm.paged ? 100 : 0) + (info.hasControls ? 10 : 0) + (info.hasMerged ? 5 : 0) - (nested ? 40 : 0);
      return info;
    } catch (e) { return null; }
  };
  TC.directCells = (row) => {
    let cells = [...row.children].filter((c) => {
      const r = c.getAttribute && c.getAttribute('role');
      return r === 'cell' || r === 'gridcell' || r === 'columnheader' || r === 'rowheader';
    });
    if (!cells.length) {
      cells = [...row.querySelectorAll('[role="cell"],[role="gridcell"],[role="columnheader"],[role="rowheader"]')];
    }
    return cells;
  };
  TC.ariaParts = (root) => {
    const rows = [...root.querySelectorAll('[role="row"]')].filter((r) => r.closest('[role="table"],[role="grid"],[role="treegrid"]') === root);
    const headerRows = [];
    const dataRows = [];
    for (const r of rows) {
      const cells = TC.directCells(r);
      if (!cells.length) continue;
      if (cells.every((c) => c.getAttribute('role') === 'columnheader')) headerRows.push({ row: r, cells });
      else dataRows.push({ row: r, cells });
    }
    return { headerRows, dataRows };
  };
  const finishVirtual = (info, headCells, dataCells, scoreFn) => {
    info.pager = TC.pagerMeta(info);
    const n = Math.min(4, info.cols);
    const ph = [];
    for (let c = 0; c < n; c++) ph.push(headCells[c] ? (TC.headerValue(headCells[c]) || 'Column' + (c + 1)) : 'Column' + (c + 1));
    info.headerSig = headCells.slice(0, info.cols).map((c) => TC.headerValue(c)).join('\u001f');
    info.preview = { headers: ph, rows: dataCells.slice(0, 2).map((cells) => Array.from({ length: n }, (_, c) => cells[c] ? TC.cellValue(cells[c]) : '')) };
    info.hasControls = !!info.el.querySelector(CTRL_SEL);
    info.score = scoreFn(info);
    return info;
  };
  TC.describeAria = (root) => {
    try {
      const owner = root.closest && root.closest('[role="table"],[role="grid"],[role="treegrid"]');
      if (owner && owner !== root) return null;
      if (!frameHiddenNow() && !TC.isVisible(root)) return null;
      const parts = TC.ariaParts(root);
      if (!parts.dataRows.length) return null;
      let cols = 0;
      for (const r of parts.dataRows) if (r.cells.length > cols) cols = r.cells.length;
      if (cols < 2) return null;
      const title = TC.norm(root.getAttribute('aria-label') || '') || (root.id ? '#' + root.id : '') || boxTitle(root) || TC.t('kind.aria');
      const info = { kind: 'aria', el: root, wrapperType: null, title, headerSource: parts.headerRows.length ? 'aria' : 'none', hasMerged: false, pagerRoot: root.closest(WRAP_SEL), nested: false, cols, rowCount: parts.dataRows.length };
      return finishVirtual(info, parts.headerRows.length ? parts.headerRows[0].cells : [], parts.dataRows.map((r) => r.cells),
        (i) => parts.dataRows.length * cols * 0.8 + (parts.headerRows.length ? 40 : 0) + (i.pager.paged ? 80 : 0));
    } catch (e) { return null; }
  };
  TC.gridRows = (el) => {
    const rows = [...el.children].filter((c) => c.nodeType === 1);
    const c0 = rows[0];
    const headerFirst = !!c0 && ([...c0.children].some((c) => c.getAttribute && c.getAttribute('role') === 'columnheader') || /(^|\s|_)(head|header|thead)(\s|_|$)/i.test(classStr(c0)));
    return { rows, headerFirst };
  };
  TC.describeGrid = (el) => {
    try {
      const kids = el.children;
      if (kids.length < 3 || kids.length > 2000) return null;
      const tag0 = kids[0].tagName;
      if (tag0 === 'LI' || tag0 === 'UL' || tag0 === 'OL') return null;
      for (const c of kids) if (c.tagName !== tag0) return null;
      if (el.matches('[role="table"],[role="grid"],[role="treegrid"]') || el.closest('table') || el.querySelector('table,[role="table"],[role="grid"]')) return null;
      if (/menu|nav|tree|breadcrumb|pagination|toolbar|form|list|tab|carousel|calendar|datepicker/i.test(classStr(el) + ' ' + (el.id || ''))) return null;
      if (!frameHiddenNow() && !TC.isVisible(el)) return null;
      const rows = [...kids];
      const cellsOf = (r) => [...r.children].filter((c) => c.nodeType === 1);
      let okRows = 0;
      const sample = rows.slice(0, 8);
      for (const r of sample) {
        const cells = cellsOf(r);
        if (cells.length < 2) { okRows = 0; break; }
        let nonEmpty = 0;
        for (const c of cells) if (TC.norm(c.textContent || '')) nonEmpty++;
        if (nonEmpty >= 2) okRows++;
      }
      if (okRows < Math.min(3, sample.length)) return null;
      for (const r of rows.slice(0, 3)) {
        const cells = cellsOf(r);
        if (cells.length >= 2 && cells.every((c) => c.children.length >= 2)) return null;
      }
      const gr = TC.gridRows(el);
      const all = gr.rows.map(cellsOf);
      const dataCells = gr.headerFirst ? all.slice(1) : all;
      if (dataCells.length < 2) return null;
      let gcols = 0;
      for (const r of dataCells) if (r.length > gcols) gcols = r.length;
      if (gcols < 2) return null;
      const title = TC.norm(el.getAttribute('aria-label') || '') || (el.id ? '#' + el.id : '') || boxTitle(el) || TC.t('kind.div');
      const info = { kind: 'grid', el, wrapperType: null, title, headerSource: gr.headerFirst ? 'grid-head' : 'none', hasMerged: false, pagerRoot: el.closest(WRAP_SEL), nested: false, cols: gcols, rowCount: dataCells.length };
      return finishVirtual(info, gr.headerFirst ? all[0] : [], dataCells,
        (i) => dataCells.length * gcols * 0.6 + (gr.headerFirst ? 20 : 0) + (i.pager.paged ? 40 : 0));
    } catch (e) { return null; }
  };
  TC.publicInfo = (info, frameHidden) => {
    const job = TC.jobs.get(info.jobKey || info.el);
    const learned = TC.learnedNextByEl.get(info.el);
    const pm = info.pager || TC.pagerMeta(info);
    const headers = (info.preview && info.preview.headers) || [];
    return {
      id: info.id, title: info.title, kind: info.kind, kindLabel: TC.kindLabel(info),
      rows: info.rowCount, cols: info.cols,
      totalPages: pm.totalPages, totalRows: pm.totalRows, pageSize: pm.pageSize, currentPage: pm.currentPage,
      paged: !!pm.paged, pagerType: pm.type, pagerLabel: pm.label,
      hasMerged: !!info.hasMerged, hasControls: !!info.hasControls, headerSource: info.headerSource,
      headerSig: info.headerSig || headers.map((h) => (/^Column\d+$/.test(h || '') ? '' : h)).join('\u001f'),
      preview: info.preview || { headers: [], rows: [] },
      frameHidden: !!frameHidden,
      job: job ? { rows: job.rows.length, pages: job.pagesCollected, status: job.status, running: !!job.running } : null,
      learnedNext: learned ? learned.label : null, score: info.score || 0
    };
  };
  TC.scan = (scanId) => {
    TC.candidates = new Map();
    TC._scanSeq = 0;
    wrapCache = new WeakMap();
    pageInfoCache = new WeakMap();
    headingCache = frameHiddenCache = pagPool = null;
    scanning = true;
    const frame = TC.frameInfo();
    const list = [];
    const add = (info) => {
      if (!info) return;
      const id = 't' + (++TC._scanSeq);
      info.id = id;
      TC.candidates.set(id, info);
      list.push(TC.publicInfo(info, frame.hidden));
    };
    const roots = [], allEls = [];
    const collect = (root) => {
      roots.push(root);
      let els;
      try { els = root.querySelectorAll('*'); } catch (e) { els = []; }
      allEls.push(els);
      for (const el of els) if (el.shadowRoot && el.tagName !== 'TABLECOPY-ROOT') collect(el.shadowRoot);
    };
    collect(document);
    const rawLists = [], tables = new Set();
    const inTable = (el) => { const h = el.parentElement ? el.parentElement.closest('table') : null; return !!(h && tables.has(h)); };
    for (let ri = 0; ri < roots.length; ri++) {
      let grids = 0;
      for (const el of allEls[ri]) {
        const tag = el.tagName;
        if (tag === 'TABLE') {
          const info = TC.describeTable(el);
          if (info) { tables.add(el); add(info); }
          continue;
        }
        const role = el.getAttribute && el.getAttribute('role');
        if (role === 'table' || role === 'grid' || role === 'treegrid') { add(TC.describeAria(el)); continue; }
        const box = tag === 'DIV' || tag === 'SECTION' || tag === 'MAIN' || tag === 'ARTICLE';
        const lst = tag === 'UL' || tag === 'OL' || tag === 'DL';
        if (!box && !lst || inTable(el)) continue;
        if (box && grids < 3) {
          const gi = TC.describeGrid(el);
          if (gi) { grids++; add(gi); continue; }
        }
        const g = listBox(el);
        if (g) rawLists.push(g);
      }
    }
    for (const info of buildListInfos(rawLists)) {
      info.pager = TC.pagerMeta(info);
      info.score = info.rowCount * Math.min(4, info.listCols.length) * 0.8 + 15 + (info.pager.paged ? 30 : 0);
      add(info);
    }
    scanning = false;
    wrapCache = pageInfoCache = headingCache = frameHiddenCache = pagPool = null;
    list.sort((a, b) => b.score - a.score);
    return { frameHidden: frame.hidden, frameLabel: TC.frameLabel(), candidates: list };
  };
  TC.extractTable = (info, opts) => {
    if (!info) return null;
    opts = opts || {};
    if (info.kind === 'table') {
      const wrapper = TC.wrapperOf(info.el);
      if (!wrapper || wrapper.skip) return null;
      const hr = TC.tableHeaderRows(info.el, wrapper);
      if (!hr.dataRows.length) return null;
      const core = TC.coreTable(hr.headerRows, hr.dataRows, { firstRowHeader: !!opts.firstRowHeader, withLinks: !!opts.withLinks, source: hr.source });
      if (!core.rows.length) return null;
      const learned = TC.learnedNextByEl.get(info.el);
      return { headers: core.headers, rows: core.rows, cols: core.cols, hasMerged: core.hasMerged, headerSource: core.headerSource, columnFlags: core.columnFlags, learnedNext: learned ? learned.label : null };
    }
    if (info.kind === 'list') return TC.extractList(info, opts);
    return TC.extractVirtual(info, opts);
  };
  TC.extractVirtual = (info, opts) => {
    let heads = [], datas = [];
    if (info.kind === 'aria') {
      const p = TC.ariaParts(info.el);
      heads = p.headerRows.map((r) => ({ cells: r.cells }));
      datas = p.dataRows.map((r) => ({ cells: r.cells }));
    } else {
      const gr = TC.gridRows(info.el);
      const all = gr.rows.map((r) => ({ cells: [...r.children].filter((c) => c.nodeType === 1) }));
      if (gr.headerFirst) { heads = all.slice(0, 1); datas = all.slice(1); } else datas = all;
    }
    const core = TC.coreTable(heads, datas, { firstRowHeader: !!(opts && opts.firstRowHeader), withLinks: !!(opts && opts.withLinks), source: info.headerSource });
    const learned = TC.learnedNextByEl.get(info.el);
    return { headers: core.headers, rows: core.rows, cols: core.cols, hasMerged: core.hasMerged, headerSource: core.headerSource, columnFlags: core.columnFlags, learnedNext: learned ? learned.label : null };
  };
  TC.extractForPanel = (args) => {
    const info = TC.candidates.get(args.candidateId);
    if (!info) return { error: TC.t('err.stale') };
    const snap = TC.extractTable(info, args.opts || {});
    if (!snap) return { error: TC.t('err.extract') };
    const job = TC.jobs.get(info.jobKey || info.el);
    return {
      headers: snap.headers,
      rows: snap.rows,
      meta: {
        title: info.title, kindLabel: TC.kindLabel(info), rowCount: snap.rows.length, cols: snap.headers.length,
        hasMerged: !!snap.hasMerged, headerSource: snap.headerSource, columnFlags: snap.columnFlags,
        pager: TC.pagerMeta(info), learnedNext: snap.learnedNext,
        job: job ? TC.jobSummary(job) : null, frameHidden: TC.frameInfo().hidden
      }
    };
  };
})();
