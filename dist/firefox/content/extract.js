(() => {
  const TC = window.__TC;
  if (!TC || TC.extractReady) return;
  TC.extractReady = true;
  TC.candidates = new Map();
  TC.jobs = new Map();
  TC.learnedNextByEl = new WeakMap();
  TC._scanSeq = 0;
  const CONTROL_SEL = 'select,input,textarea,button,a,[contenteditable="true"],[contenteditable=""]';
  const ACTION_TXT = /^\[?(复制磁连|复制磁力|复制链接|复制|下载|播放|copy|download|play)\]?$/i;
  const escAttr = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escText = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  TC.absUrl = (href) => {
    const h = TC.norm(href || '');
    if (!h || h[0] === '#' || /^(javascript|data|blob):/i.test(h)) return '';
    try { return new URL(h, location.href).href; } catch (e) { return h; }
  };
  TC.isActionLink = (a) => {
    if (!a || a.tagName !== 'A') return false;
    if (a.hasAttribute('data-clipboard-text') || a.hasAttribute('data-magnet')) return true;
    const tokens = (typeof a.className === 'string' ? a.className : '').toLowerCase().split(/\s+/);
    if (tokens.some((t) => t === 'magnet-link' || t === 'js-magnet' || t === 'copy-link' || t === 'copy' || t.indexOf('js-copy') === 0)) return true;
    return ACTION_TXT.test(TC.norm(a.innerText || ''));
  };
  const SEP_RE = /^[\s\/／·|,，、]+$/;
  TC.anchorVariants = (a) => {
    const out = [];
    if (!a) return out;
    let nodes = [];
    try { nodes = [...a.querySelectorAll('[lang]')]; } catch (e) { return out; }
    for (const n of nodes) {
      if (n.querySelector('[lang]')) continue;
      const t = TC.norm(n.textContent || '').replace(/^[\s\/／·|,，、]+/, '').replace(/[\s\/／·|,，、]+$/, '');
      if (!t || SEP_RE.test(t)) continue;
      if (!out.some((v) => v.text === t)) out.push({ lang: TC.norm(n.getAttribute('lang') || ''), text: t });
    }
    if (out.length < 2) return [];
    const sum = out.reduce((s, v) => s + v.text.length, 0);
    const full = TC.norm((a.textContent || '').replace(/[\s\/／·|,，、]+/g, ' ')).length;
    return full > sum * 1.6 + 8 ? [] : out;
  };
  TC.linkHtml = (href, label) => '<a href="' + escAttr(href) + '">' + escText(label == null ? '' : label) + '</a>';
  TC.anchorHtml = (a) => {
    if (!a) return '';
    let href = TC.absUrl(a.getAttribute('href') || '');
    if (!href) {
      const raw = TC.norm(a.getAttribute('data-clipboard-text') || a.getAttribute('data-magnet') || '');
      href = raw ? (TC.absUrl(raw) || raw) : '';
    }
    if (!href) return '';
    const vars = TC.anchorVariants(a);
    if (vars.length > 1) {
      return '<a href="' + escAttr(href) + '">' + vars.map((v) => '<span' + (v.lang ? ' lang="' + escAttr(v.lang) + '"' : '') + '>' + escText(v.text) + '</span>').join(' / ') + '</a>';
    }
    let label = TC.norm(a.innerText || '') || TC.norm(a.getAttribute('aria-label') || a.title || '');
    if (!label) { const img = a.querySelector('img[alt]'); if (img) label = TC.norm(img.alt || ''); }
    if (TC.isActionLink(a) && ACTION_TXT.test(label)) label = '';
    return TC.linkHtml(href, label);
  };
  TC.cellValue = (cell, rich) => {
    if (!cell) return '';
    if (rich && cell.tagName === 'A') return TC.anchorHtml(cell) || TC.norm(cell.innerText || cell.textContent || '');
    if (!cell.querySelector(CONTROL_SEL)) {
      const t = cell.innerText != null ? cell.innerText : cell.textContent;
      return TC.norm(t);
    }
    const parts = [];
    const walk = (node) => {
      if (node.nodeType === 3) {
        const t = TC.norm(node.nodeValue);
        if (t) parts.push(t);
        return;
      }
      if (node.nodeType !== 1) return;
      const el = node;
      const tag = el.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEMPLATE' || tag === 'NOSCRIPT') return;
      if (tag === 'SELECT') {
        const txt = [...el.selectedOptions].map((o) => TC.norm(o.textContent)).filter(Boolean).join(', ');
        if (txt) parts.push(txt);
        return;
      }
      if (tag === 'INPUT') {
        const type = (el.type || 'text').toLowerCase();
        if (type === 'checkbox' || type === 'radio') {
          if (el.checked) parts.push(el.value && el.value !== 'on' ? TC.norm(el.value) : '✓');
        } else {
          const t = TC.norm(el.value);
          if (t) parts.push(t);
        }
        return;
      }
      if (tag === 'TEXTAREA') { const t = TC.norm(el.value); if (t) parts.push(t); return; }
      if (tag === 'BUTTON') {
        const t = TC.norm(el.innerText || el.getAttribute('aria-label') || el.title);
        if (t) parts.push(t);
        return;
      }
      if (tag === 'A') {
        if (!rich && TC.isActionLink(el)) return;
        if (rich) {
          const html = TC.anchorHtml(el);
          if (html) { parts.push(html); return; }
        }
        const t = TC.norm(el.innerText || '') || TC.norm(el.getAttribute('aria-label') || el.title || '');
        if (t) parts.push(t);
        return;
      }
      if (tag === 'BR') { parts.push(' '); return; }
      if (tag === 'IMG') { const t = TC.norm(el.getAttribute('alt') || ''); if (t) parts.push(t); return; }
      if (tag === 'svg' || tag === 'SVG') return;
      if (el.hidden) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return;
      for (const child of el.childNodes) walk(child);
    };
    for (const child of cell.childNodes) walk(child);
    return TC.norm(parts.join(' '));
  };
  TC.headerValue = (cell) => {
    if (!cell) return '';
    let t = TC.norm(cell.innerText || '');
    if (!t) t = TC.norm(cell.textContent || '');
    return t;
  };
  const spanOf = (cell, attr) => {
    const n = parseInt(cell.getAttribute && cell.getAttribute(attr) || '1', 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : 1;
  };
  TC.expandRows = (rows, valueFn, colMeta) => {
    const grid = [];
    const origins = [];
    rows.forEach((row, r) => {
      grid[r] = grid[r] || [];
      origins[r] = origins[r] || [];
      let c = 0;
      const cells = row.cells || [];
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci];
        while (grid[r][c] !== undefined) c++;
        const rs = spanOf(cell, 'rowspan');
        const cs = spanOf(cell, 'colspan');
        const val = valueFn(cell);
        const hasCb = !!cell.querySelector('input[type="checkbox"],input[type="radio"]');
        const hasBtn = !!cell.querySelector('button,input[type="button"],input[type="submit"]');
        let hasLinkOnly = false;
        if (!hasBtn) {
          const a = cell.querySelector('a');
          if (a) {
            const full = TC.norm(cell.innerText || '');
            const linkTxt = TC.norm(a.innerText || '');
            hasLinkOnly = !!linkTxt && full === linkTxt;
          }
        }
        const linkOnly = val === '' && !hasCb && !!cell.querySelector('a[href], img, i, svg');
        const iconLink = !hasCb && !hasBtn && !!cell.querySelector('a[href]') && TC.norm(cell.innerText || '') === '';
        for (let dr = 0; dr < rs; dr++) {
          grid[r + dr] = grid[r + dr] || [];
          origins[r + dr] = origins[r + dr] || [];
          for (let dc = 0; dc < cs; dc++) {
            grid[r + dr][c + dc] = val;
            origins[r + dr][c + dc] = ci;
            if (colMeta) {
              const col = c + dc;
              const m = colMeta[col] = colMeta[col] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
              m.n++;
              if (hasCb) m.checkbox++;
              if (hasBtn || hasLinkOnly) m.button++;
              if (linkOnly || iconLink) m.linkOnly++;
            }
          }
        }
        c += cs;
      }
    });
    let cols = 0;
    grid.forEach((g) => { if (g && g.length > cols) cols = g.length; });
    const out = [];
    const oout = [];
    for (let r = 0; r < rows.length; r++) {
      const g = grid[r] || [];
      const og = origins[r] || [];
      const row = new Array(cols);
      const orow = new Array(cols);
      for (let c = 0; c < cols; c++) {
        row[c] = g[c] === undefined ? '' : g[c];
        orow[c] = og[c] === undefined ? -1 : og[c];
      }
      out.push(row);
      oout.push(orow);
    }
    return { rows: out, cols, origins: oout };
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
  TC.splitGroupRows = (rows) => {
    const list = rows || [];
    let maxSpan = 0;
    for (const row of list) {
      for (const cell of (row.cells || [])) {
        const cs = spanOf(cell, 'colspan');
        if (cs > maxSpan) maxSpan = cs;
      }
    }
    const isGroup = (row) => {
      if (maxSpan < 2) return false;
      const cells = [...(row.cells || [])];
      if (cells.length !== 1) return false;
      const cell = cells[0];
      if (spanOf(cell, 'rowspan') !== 1 || spanOf(cell, 'colspan') < 2) return false;
      if (cell.querySelector('table')) return false;
      const t = TC.norm(cell.innerText || cell.textContent || '');
      return t.length >= 1 && t.length <= 80;
    };
    if (!list.some(isGroup)) return { rows: list, groups: list.map(() => ''), hasGroup: false };
    const out = [];
    const groups = [];
    let cur = '';
    for (const row of list) {
      if (isGroup(row)) {
        const t = TC.norm(row.cells[0].innerText || row.cells[0].textContent || '');
        if (t) cur = t;
        continue;
      }
      out.push(row);
      groups.push(cur);
    }
    return { rows: out, groups, hasGroup: groups.some(Boolean) };
  };
  TC.inferHeaders = (rows, cols) => {
    if (!rows || !rows.length) return null;
    const vals = (c) => rows.map((r) => TC.norm(r[c] || ''));
    const nonEmpty = (arr) => arr.filter(Boolean);
    if (cols >= 3) {
      const no = vals(0);
      const dur = vals(cols - 1);
      const noOk = no.length >= 2 && no.every((v) => /^\d{1,4}[.)]?$/.test(v));
      const durOk = dur.length >= 2 && dur.every((v) => /^\d{1,2}:\d{2}(?::\d{2})?$/.test(v));
      const midHasText = rows.filter((r) => {
        for (let c = 1; c < cols - 1; c++) if (TC.norm(r[c] || '')) return true;
        return false;
      }).length >= Math.ceil(rows.length * 0.8);
      if (noOk && durOk && midHasText) {
        const out = new Array(cols).fill('');
        out[0] = TC.t('col.no');
        out[cols - 1] = TC.t('col.duration');
        for (let c = 1; c < cols - 1; c++) out[c] = TC.t('col.title') + (c > 1 ? ' ' + c : '');
        return out;
      }
    }
    if (cols === 2) {
      const first = nonEmpty(vals(0));
      const second = nonEmpty(vals(1));
      const labelLike = first.length >= 2 && first.filter((v) => v.length <= 40 && !/^https?:/i.test(v)).length >= Math.ceil(first.length * 0.8);
      if (labelLike && second.length >= 2) return [TC.t('col.field'), TC.t('col.value')];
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
    const rowBlank = (row) => !Array.from(row.cells || []).some((c) => TC.norm(c.innerText || '') || c.querySelector('input,textarea,select,button,a[href],[data-clipboard-text],[data-magnet],img,svg,video,canvas,iframe'));
    drows = drows.filter((row) => !rowBlank(row));
    const gr = TC.splitGroupRows(drows);
    const dataRows2 = gr.rows;
    if (!dataRows2.length) return { headers: [], rows: [], cols: 0, hasMerged: false, columnFlags: { selection: [], action: [] }, headerSource: source };
    const colMeta = [];
    const exp = TC.expandRows(dataRows2, (cell) => TC.cellValue(cell, rich), colMeta);
    const expH = hrows.length ? TC.expandRows(hrows, TC.headerValue) : { rows: [], cols: 0, origins: [] };
    const C = Math.max(exp.cols, expH.cols);
    const pad = (r, c, fill) => { const o = new Array(c); for (let i = 0; i < c; i++) o[i] = r && r[i] !== undefined ? r[i] : fill; return o; };
    const dval = exp.rows.map((r) => pad(r, C, ''));
    const dorig = exp.origins.map((r) => pad(r, C, -1));
    const hval = expH.rows.map((r) => pad(r, C, ''));
    const horig = expH.origins.map((r) => pad(r, C, -1));
    const spans = (vals, origs, c) => vals.length > 0 && vals.every((r, i) => origs[i][c] >= 0 && origs[i][c] === origs[i][c - 1] && r[c] === r[c - 1]);
    const keep = [];
    for (let c = 0; c < C; c++) {
      if (c > 0 && spans(dval, dorig, c) && (hval.length === 0 || spans(hval, horig, c))) continue;
      keep.push(c);
    }
    const drop = new Set();
    for (const c of keep) {
      const hv = hval.map((r) => TC.norm(r[c] || '')).filter(Boolean);
      const allEmpty = dval.every((r) => !TC.norm(r[c] || ''));
      const m = colMeta[c] || {};
      const widget = (m.checkbox || 0) + (m.button || 0) + (m.linkOnly || 0) > 0;
      if (allEmpty && !hv.length && !widget) drop.add(c);
    }
    const cols = keep.filter((c) => !drop.has(c));
    let headers = cols.map((c, i) => {
      const vals = [];
      for (const r of hval) { const v = TC.norm(r[c] || ''); if (v && !vals.includes(v)) vals.push(v); }
      return vals.join(' ');
    });
    let rows = dval.map((r) => cols.map((c) => r[c]));
    let cmeta = cols.map((c) => { const m = colMeta[c] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 }; return { n: m.n || 0, checkbox: m.checkbox || 0, button: m.button || 0, linkOnly: m.linkOnly || 0 }; });
    if (!hrows.length) {
      const inf = TC.inferHeaders(rows, cols.length);
      if (inf) headers = inf;
    }
    headers = headers.map((h, i) => h || ('Column' + (i + 1)));
    if (gr.hasGroup) {
      headers = [TC.t('col.group')].concat(headers);
      rows = rows.map((r, i) => [gr.groups[i] || ''].concat(r));
      cmeta = [{ n: rows.length, checkbox: 0, button: 0, linkOnly: 0 }].concat(cmeta);
    }
    let merged = false;
    for (const row of hrows.concat(dataRows2)) {
      for (const cell of (row.cells || [])) {
        if (spanOf(cell, 'rowspan') > 1 || spanOf(cell, 'colspan') > 1) { merged = true; break; }
      }
      if (merged) break;
    }
    const flags = TC.columnFlags(headers, cmeta);
    return { headers, rows, cols: headers.length, hasMerged: merged, columnFlags: flags, headerSource: source };
  };
  TC.wrapperOf = (table) => {
    if (table.closest('.dataTables_scrollHeadInner, .dataTables_scrollHead, .fixed-table-header, .el-table__header-wrapper, .layui-table-header, .datagrid-header, .layui-table-fixed, .datagrid-view1')) {
      return { skip: true, type: null, root: null, headerTable: null };
    }
    const dtWrap = table.closest('.dataTables_wrapper');
    if (dtWrap) {
      const h = dtWrap.querySelector('.dataTables_scrollHeadInner > table, .dataTables_scrollHead table');
      return { type: 'datatables', root: dtWrap, headerTable: h && h !== table ? h : null, skip: false };
    }
    const bsWrap = table.closest('.bootstrap-table');
    if (bsWrap) {
      const h = bsWrap.querySelector('.fixed-table-header table');
      return { type: 'bootstrap-table', root: bsWrap, headerTable: h && h !== table ? h : null, skip: false };
    }
    const layWrap = table.closest('.layui-table-view');
    if (layWrap) {
      const h = layWrap.querySelector('.layui-table-header table');
      return { type: 'layui', root: layWrap, headerTable: h && h !== table ? h : null, skip: false };
    }
    const elWrap = table.closest('.el-table');
    if (elWrap) {
      const h = elWrap.querySelector('.el-table__header-wrapper table');
      return { type: 'el-table', root: elWrap, headerTable: h && h !== table ? h : null, skip: false };
    }
    const easyWrap = table.closest('.datagrid-wrap, .datagrid-view');
    if (easyWrap) {
      const root = table.closest('.datagrid-wrap') || easyWrap;
      const h = root.querySelector('.datagrid-view2 .datagrid-header table, .datagrid-header table');
      return { type: 'easyui', root, headerTable: h && h !== table ? h : null, skip: false };
    }
    return { type: null, root: null, headerTable: null, skip: false };
  };
  TC.tableHeaderRows = (table, wrapper) => {
    const w = wrapper || TC.wrapperOf(table);
    let headerRows = [];
    let source = 'none';
    if (w && w.headerTable) {
      const hr = w.headerTable.tHead ? [...w.headerTable.tHead.rows] : [];
      if (hr.length) { headerRows = hr; source = 'clone'; }
    }
    if (!headerRows.length && table.tHead && table.tHead.rows.length) {
      headerRows = [...table.tHead.rows];
      source = 'thead';
    }
    const allRows = [...table.rows];
    if (!headerRows.length) {
      const first = allRows[0];
      if (first && first.cells.length) {
        const cells = [...first.cells];
        if (cells.every((c) => c.tagName === 'TH')) {
          headerRows = [first];
          source = 'first-row';
        } else {
          const nonEmpty = cells.filter((c) => TC.norm(c.innerText || c.textContent || ''));
          const headingCells = nonEmpty.filter((c) => c.querySelector('h1,h2,h3,h4,h5,h6,[role="columnheader"]') || c.getAttribute('role') === 'columnheader');
          const cls = (typeof first.className === 'string' ? first.className : '') + ' ' + cells.map((c) => typeof c.className === 'string' ? c.className : '').join(' ');
          const rowCls = /(^|\s)(thead|tablehead|head-row|header-row|table-header)(\s|$)/i.test(cls);
          if (cells.length >= 2 && ((nonEmpty.length === cells.length || nonEmpty.length >= 2) && headingCells.length >= Math.max(1, Math.ceil(nonEmpty.length * 0.8)))) {
            headerRows = [first];
            source = 'first-row';
          } else if (rowCls && cells.length >= 2) {
            headerRows = [first];
            source = 'first-row';
          }
        }
      }
    }
    const hset = new Set(headerRows);
    const dataRows = allRows.filter((r) => !(r.closest && r.closest('thead')) && !hset.has(r));
    return { headerRows, dataRows, source };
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
  TC.genericNext = (info) => {
    const PAG_SEL = '.pagination, .pager, [class*="pag"], [id*="pag"], [aria-label*="pagination"], .layui-laypage, .datagrid-pager';
    const frameHidden = TC.frameInfo().hidden;
    const skip = (e) => info.el.contains(e) || (e.closest && e.closest('table') === info.el);
    const isNext = (e) => {
      if (skip(e) || (!frameHidden && !TC.isVisible(e))) return false;
      const txt = TC.norm(e.innerText || e.getAttribute('aria-label') || e.title || '');
      const aria = (e.getAttribute('aria-label') || '') + ' ' + (e.title || '');
      const cls = typeof e.className === 'string' ? e.className : '';
      let ok = /^(下一页|下页|后一页|下一頁|next|next page)$/i.test(txt) || /\bnext\b/i.test(aria);
      if (!ok && /(^|\s)(next|page-next|pagination-next|paginate_button next|btn-next)(\s|$)/i.test(cls)) ok = true;
      if (!ok && e.closest(PAG_SEL) && /^(›|»|>)$/.test(txt)) ok = true;
      return ok;
    };
    const score = (e) => {
      let s = 0;
      if (e.closest(PAG_SEL)) s += 100;
      if (info.pagerRoot && info.pagerRoot.contains(e)) s += 80;
      const txt = TC.norm(e.innerText || '');
      if (/^(下一页|下页|next|next page)$/i.test(txt)) s += 20;
      if (e.tagName === 'A' || e.tagName === 'BUTTON') s += 5;
      return s;
    };
    let pool;
    if (info.pagerRoot) {
      pool = [...info.pagerRoot.querySelectorAll('a, button, [role="button"], li')];
    } else {
      pool = [...document.querySelectorAll('a, button, [role="button"], li')].filter((e) => e.closest(PAG_SEL));
    }
    let best = null;
    let bestScore = -1;
    for (const e of pool) {
      if (!isNext(e)) continue;
      const sc = score(e);
      if (sc > bestScore) { best = e; bestScore = sc; }
    }
    return best ? { el: best } : null;
  };
  TC.findExpand = (info) => {
    const el = info && info.el;
    if (!el || !el.isConnected) return null;
    const frameHidden = TC.frameInfo().hidden;
    const RE = /^(显示更多|加载更多|查看更多|展开更多|展开全部|show more|load more|more|expand)$/i;
    const match = (e) => {
      if (!e || el.contains(e)) return false;
      if (!frameHidden && !TC.isVisible(e)) return false;
      const txt = TC.norm(e.innerText || e.getAttribute('aria-label') || e.title || '');
      return RE.test(txt);
    };
    const pick = (node) => {
      if (node.matches && node.matches('a, button, [role="button"]')) return match(node) ? node : null;
      for (const e of node.querySelectorAll('a, button, [role="button"]')) {
        if (match(e)) return e;
      }
      return null;
    };
    let cur = el;
    for (let depth = 0; depth < 3 && cur && cur !== document.body && cur !== document.documentElement; depth++) {
      let sib = cur.nextElementSibling;
      for (let i = 0; i < 3 && sib; i++, sib = sib.nextElementSibling) {
        if (sib.tagName === 'TABLE' || sib.querySelector('table')) continue;
        const hit = pick(sib);
        if (hit) return { el: hit, disabled: false, type: 'expand' };
      }
      if (cur.classList && cur.classList.contains('episode-table')) break;
      cur = cur.parentElement;
    }
    return null;
  };
  TC.findNext = (info) => {
    const learned = TC.learnedNextByEl.get(info.el);
    if (learned) {
      let el = learned.el;
      if (!el || !el.isConnected) {
        try { el = learned.selector ? document.querySelector(learned.selector) : null; } catch (e) { el = null; }
      }
      if (el) return { el: TC.clickableOf(el), disabled: TC.isDisabled(el), type: 'learned' };
    }
    if (info.kind === 'table') {
      const wrapper = TC.wrapperOf(info.el);
      const root = (wrapper && wrapper.root) || info.pagerRoot;
      if (wrapper && !wrapper.skip && root) {
        if (wrapper.type === 'datatables') {
          const li = root.querySelector('.dataTables_paginate li.paginate_button.next, .dataTables_paginate a.paginate_button.next');
          if (li) return { el: TC.clickableOf(li), disabled: TC.isDisabled(li), type: 'datatables' };
        } else if (wrapper.type === 'bootstrap-table') {
          const li = root.querySelector('.fixed-table-pagination li.page-item.page-next, .fixed-table-pagination li.page-next, .fixed-table-pagination li.next');
          if (li) {
            let disabled = TC.isDisabled(li);
            if (!disabled) {
              const pi = TC.pageInfo(info);
              if (pi.totalPages != null && pi.currentPage != null && pi.currentPage >= pi.totalPages) disabled = true;
            }
            return { el: TC.clickableOf(li), disabled, type: 'bootstrap-table' };
          }
        } else if (wrapper.type === 'layui') {
          const a = root.querySelector('.layui-table-page .layui-laypage-next, .layui-laypage .layui-laypage-next');
          if (a) return { el: TC.clickableOf(a), disabled: TC.isDisabled(a), type: 'layui' };
        } else if (wrapper.type === 'easyui') {
          const a = root.querySelector('.datagrid-pager .pagination-next, .pagination-next');
          if (a) return { el: TC.clickableOf(a), disabled: TC.isDisabled(a), type: 'easyui' };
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
          if (pi && typeof pi.pages === 'number') {
            res.type = 'datatables';
            res.label = 'DataTables';
            res.totalPages = pi.pages;
            res.currentPage = pi.page + 1;
            res.totalRows = pi.recordsDisplay != null ? pi.recordsDisplay : pi.recordsTotal;
            res.pageSize = pi.length;
            return res;
          }
        }
      } catch (e) {}
      try {
        if (jq.fn.bootstrapTable && jq(el).data('bootstrap.table')) {
          const opts = jq(el).bootstrapTable('getOptions');
          if (opts) {
            let total = typeof opts.total === 'number' ? opts.total : null;
            if (total == null && (!opts.sidePagination || opts.sidePagination === 'client')) {
              try {
                const d = jq(el).bootstrapTable('getData');
                if (Array.isArray(d) && d.length) total = d.length;
              } catch (e2) {}
            }
            if (total != null && total >= 0) {
              const ps = opts.pageSize || 10;
              res.type = 'bootstrap-table';
              res.label = 'bootstrap-table';
              res.totalRows = total;
              res.pageSize = ps;
              res.currentPage = opts.pageNumber || 1;
              res.totalPages = Math.max(1, Math.ceil(total / ps));
              return res;
            }
          }
        }
      } catch (e) {}
    }
    const root = info.pagerRoot || (info.kind === 'table' ? el.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap, .el-table') : null) || el.parentElement;
    const scope = root || document;
    const infoEl = scope.querySelector('.dataTables_info, .pagination-info, .layui-laypage-count, .datagrid-info');
    const txt = TC.norm(infoEl ? (infoEl.innerText || infoEl.textContent) : '');
    let m;
    if ((m = txt.match(/共\s*([\d,]+)\s*项/)) || (m = txt.match(/总共\s*([\d,]+)\s*条/)) || (m = txt.match(/共\s*([\d,]+)\s*条/)) || (m = txt.match(/of\s+([\d,]+)\s+(?:entries|rows)/i))) {
      res.totalRows = parseInt(m[1].replace(/,/g, ''), 10);
    }
    const cur = scope.querySelector('.paginate_button.active, .paginate_button.current, .page-item.active, .page-item.active .page-link, .layui-laypage-curr em, .pagination-active');
    if (cur) {
      const n = parseInt(TC.norm(cur.innerText || cur.textContent), 10);
      if (n > 0) res.currentPage = n;
    }
    if (!res.currentPage && (m = txt.match(/第\s*(\d+)\s*页/))) res.currentPage = parseInt(m[1], 10);
    let ps = null;
    const psSel = scope.querySelector('.dataTables_length select, .page-list .page-size, select.page-size, select[name="pageSize"]');
    if (psSel) {
      let v = parseInt(psSel.value, 10);
      if (!(v > 0)) v = parseInt(TC.norm(psSel.innerText || psSel.textContent), 10);
      if (v > 0) ps = v;
    }
    if (!ps && info.kind === 'table' && (!res.currentPage || res.currentPage === 1)) {
      const tb = el.tBodies && el.tBodies[0];
      const tr = tb ? tb.rows.length : 0;
      if (tr > 0 && res.totalRows && res.totalRows > tr) ps = tr;
    }
    res.pageSize = ps;
    if (res.totalRows != null && ps) res.totalPages = Math.max(1, Math.ceil(res.totalRows / ps));
    if (!res.totalPages) {
      let max = 0;
      scope.querySelectorAll('.dataTables_paginate a, .pagination a, .layui-laypage a, .datagrid-pager a').forEach((a) => {
        const n = parseInt(TC.norm(a.innerText || a.textContent), 10);
        if (n > max && n < 100000) max = n;
      });
      if (max > 0) res.totalPages = max;
    }
    if (res.totalRows != null || res.totalPages != null) {
      if (scope.querySelector('.dataTables_info, .dataTables_paginate, .dataTables_wrapper')) {
        res.type = 'datatables';
        res.label = 'DataTables';
      } else if (scope.querySelector('.fixed-table-pagination, .bootstrap-table')) {
        res.type = 'bootstrap-table';
        res.label = 'bootstrap-table';
      } else {
        res.type = 'generic';
        res.label = TC.t('pager.generic');
      }
    }
    return res;
  };
  TC.pagerMeta = (info) => {
    const pi = TC.pageInfo(info);
    const learned = TC.learnedNextByEl.get(info.el);
    const next = TC.findNext(info);
    let type = pi.type;
    let label = pi.label || '';
    if (learned) {
      type = 'learned';
      label = TC.t('pager.manual', { label: learned.label });
    } else if (!type && next.el) {
      type = next.type === 'expand' ? 'expand' : 'generic';
      label = TC.t(type === 'expand' ? 'pager.expand' : 'pager.generic');
    }
    const totalPages = pi.totalPages != null ? pi.totalPages : null;
    const paged = learned ? true : (totalPages != null ? totalPages > 1 : (!!next.el && !next.disabled));
    return {
      detected: !!(type || next.el),
      type,
      label,
      totalPages,
      totalRows: pi.totalRows,
      pageSize: pi.pageSize,
      currentPage: pi.currentPage,
      hasNext: !!next.el && !next.disabled,
      learned: learned ? learned.label : null,
      paged
    };
  };
  TC.walkRoots = (root, fn) => {
    fn(root);
    let els;
    try { els = root.querySelectorAll('*'); } catch (e) { return; }
    for (const el of els) {
      if (el.shadowRoot) TC.walkRoots(el.shadowRoot, fn);
    }
  };
  TC.frameworkLabel = (type) => ({
    'datatables': 'DataTables',
    'bootstrap-table': 'bootstrap-table',
    'layui': 'Layui',
    'easyui': 'EasyUI',
    'el-table': 'Element UI'
  }[type] || TC.t('kind.table'));
  TC.kindLabel = (info) => info.kind === 'table' ? TC.frameworkLabel(info.wrapperType) : info.kind === 'list' ? TC.t('kind.list') : info.kind === 'aria' ? TC.t('kind.aria') : TC.t('kind.div');
  TC.precedingTitle = (table) => {
    const skipSel = '.popover, .mikan-rss, .subgroup-subscribe, .subscribed, button, script, style, select, input, textarea, ul, ol, .tabnav';
    const discRe = /^(disc|disk|cd|vol\.?|volume|part|side)\b/i;
    let cur = table.closest('.episode-table') || table;
    for (let depth = 0; depth < 3 && cur && cur !== document.body && cur !== document.documentElement; depth++) {
      let sib = cur.previousElementSibling;
      const cands = [];
      for (let i = 0; i < 6 && sib; i++, sib = sib.previousElementSibling) {
        if (sib.tagName === 'TABLE' || sib.querySelector('table')) continue;
        const clone = sib.cloneNode(true);
        clone.querySelectorAll(skipSel).forEach((n) => n.remove());
        const t = TC.norm(clone.textContent || '');
        if (t.length >= 1 && t.length <= 40 && /[A-Za-z\u4e00-\u9fff]/.test(t)) cands.push(t);
      }
      if (cands.length) {
        const disc = cands.find((t) => discRe.test(t));
        return disc || cands[0];
      }
      if (cur.classList && cur.classList.contains('episode-table')) break;
      cur = cur.parentElement;
    }
    return '';
  };
  TC.nearestHeading = (el) => {
    let best = '';
    try {
      const heads = document.querySelectorAll('h2,h3,h4,h5,h6,[role="heading"]');
      for (const h of heads) {
        if (el.contains(h)) continue;
        const ht = h.closest('table');
        if (ht && ht !== el && !ht.contains(el)) continue;
        if (h.closest('nav, header, footer, aside, .vbmenu_popup, .popover, [hidden]')) continue;
        if (!TC.isVisible(h)) continue;
        if (!(h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const tabHost = h.closest('[role="tablist"], .tabnav, .tabs, .nav-tabs, .tab-bar, .tabbar');
        if (tabHost) {
          const item = h.closest('li, [role="tab"]');
          if (item) {
            const sel = item.getAttribute('aria-selected') === 'true' || /(^|[\s_-])(active|selected|current|on)([\s_-]|$)/i.test(listClassStr(item) + ' ' + (item.id || ''));
            if (!sel) continue;
          }
        }
        let t = '';
        try {
          const clone = h.cloneNode(true);
          clone.querySelectorAll('ul, ol, .tabnav, script, style, select').forEach((n) => n.remove());
          t = TC.norm(clone.innerText || clone.textContent || '');
        } catch (e) { t = TC.norm(h.innerText || h.textContent || ''); }
        if (t && t.length >= 2) best = TC.truncate(t, 40);
      }
    } catch (e) {}
    return best;
  };
  TC.sectionHeading = (el) => {
    let best = '';
    try {
      const heads = document.querySelectorAll('h1,h2');
      for (const h of heads) {
        if (el.contains(h)) continue;
        if (h.closest('nav, header, footer, aside, .vbmenu_popup, [hidden]')) continue;
        if (!TC.isVisible(h)) continue;
        if (!(h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
        const t = TC.norm(h.innerText || h.textContent || '');
        if (t && t.length >= 2) best = TC.truncate(t, 40);
      }
    } catch (e) {}
    return best;
  };
  TC.describeTable = (table) => {
    try {
      const wrapper = TC.wrapperOf(table);
      if (!wrapper || wrapper.skip) return null;
      if (table.closest('.dataTables_scrollHeadInner, .fixed-table-header, .el-table__header-wrapper, .layui-table-header, .datagrid-header, .layui-table-fixed, .datagrid-view1')) return null;
      const frameHidden = TC.frameInfo().hidden;
      const cs = getComputedStyle(table);
      const r = table.getBoundingClientRect();
      const rendered = cs.display !== 'none' && cs.visibility !== 'hidden' && (r.width > 0 || r.height > 0);
      if (!rendered && !frameHidden) return null;
      const hr = TC.tableHeaderRows(table, wrapper);
      if (!hr.dataRows.length) return null;
      let nestedTables = [];
      try { nestedTables = [...table.querySelectorAll('table')].filter((t) => t !== table && TC.isVisible(t)); } catch (e) {}
      if (nestedTables.length && (hr.dataRows.length <= 4 || nestedTables.some((t) => t.rows.length > hr.dataRows.length))) return null;
      const ownCells = [];
      hr.dataRows.forEach((row) => { ownCells.push(...row.cells); });
      if (ownCells.length >= 2 && hr.dataRows.length <= 4) {
        const isMedia = (c) => {
          if (c.querySelector('img') || /background(-image)?\s*:/i.test(c.getAttribute('style') || '') || c.querySelector('[style*="background-image"]')) return true;
          const a = c.querySelector('a[href]');
          return !!(a && /\.(png|jpe?g|gif|webp|bmp|avif)(\?|#|$)/i.test(a.getAttribute('href') || ''));
        };
        const contentCells = ownCells.filter((c) => isMedia(c) || TC.norm(c.innerText || c.textContent || ''));
        const imgCells = contentCells.filter(isMedia).length;
        if (contentCells.length >= 2 && imgCells / contentCells.length >= 0.8) return null;
      }
      const core = TC.coreTable(hr.headerRows, hr.dataRows, { source: hr.source });
      if (!core.rows.length) return null;
      if (!hr.headerRows.length && core.rows.length < 2) return null;
      const cols = core.cols;
      if (cols < 1) return null;
      const hasTh = hr.headerRows.length > 0 || !!table.querySelector('th');
      if (!hasTh && !table.caption && !table.id && core.rows.length * cols <= 12 && TC.norm((table.textContent || '').slice(0, 300)).length < 20) return null;
      if (cols === 1 && core.rows.length <= 3 && !hasTh) return null;
      const caption = table.caption ? TC.norm(table.caption.innerText || table.caption.textContent) : '';
      let title = caption || TC.norm(table.getAttribute('aria-label') || '') || TC.norm(table.getAttribute('summary') || '');
      const dupId = (() => {
        if (!table.id) return false;
        try { return document.querySelectorAll('table[id="' + (window.CSS && CSS.escape ? CSS.escape(table.id) : table.id) + '"]').length > 1; } catch (e) { return false; }
      })();
      if (!title) {
        if (table.id && !dupId) {
          title = '#' + table.id;
        } else {
          try {
            const box = table.closest('section, .card, .panel, .box, .widget, .portlet, fieldset');
            const h = box && box.querySelector('h1,h2,h3,h4,.title,.panel-title,.box-title,legend');
            if (h) title = TC.truncate(TC.norm(h.innerText || h.textContent), 30);
          } catch (e) {}
          if (!title) title = TC.precedingTitle(table);
          if (!title) title = TC.nearestHeading(table);
          if (!title && table.id) title = '#' + table.id;
        }
      }
      if (!title) title = TC.t('name.table');
      if (/^#/.test(title) && core.headers[0] === TC.t('col.field')) title = TC.t('name.info');
      const nested = !!(table.parentElement && table.parentElement.closest && table.parentElement.closest('table'));
      const pagerRoot = wrapper.root || table.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap, .el-table');
      const info = {
        kind: 'table',
        el: table,
        wrapperType: wrapper.type,
        title,
        headerSource: core.headerSource,
        hasMerged: core.hasMerged,
        pagerRoot,
        nested,
        cols,
        rowCount: core.rows.length
      };
      const pm = TC.pagerMeta(info);
      info.pager = pm;
      info.headerSig = core.headers.map((h) => (/^Column\d+$/.test(h) ? '' : h)).join('\u001f');
      info.preview = {
        headers: core.headers.slice(0, 4),
        rows: core.rows.slice(0, 2).map((row) => {
          const o = row.slice(0, 4);
          while (o.length < Math.min(4, cols)) o.push('');
          return o;
        })
      };
      info.hasControls = !!table.querySelector('select,input,textarea,button');
      info.score = core.rows.length * cols + (hr.headerRows.length ? 50 : 0) + (pm.paged ? 100 : 0) + (info.hasControls ? 10 : 0) + (core.hasMerged ? 5 : 0) - (nested ? 40 : 0);
      return info;
    } catch (e) {
      return null;
    }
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
  TC.describeAria = (root) => {
    try {
      if (root.closest && root.closest('[role="table"],[role="grid"],[role="treegrid"]') && root.closest('[role="table"],[role="grid"],[role="treegrid"]') !== root) return null;
      const frameHidden = TC.frameInfo().hidden;
      if (!frameHidden && !TC.isVisible(root)) return null;
      const parts = TC.ariaParts(root);
      if (parts.dataRows.length < 1) return null;
      let cols = 0;
      parts.dataRows.forEach((r) => { if (r.cells.length > cols) cols = r.cells.length; });
      if (cols < 2) return null;
      let title = TC.norm(root.getAttribute('aria-label') || '') || (root.id ? '#' + root.id : '');
      if (!title) {
        const box = root.closest('section, .card, .panel, .box, .widget');
        const h = box && box.querySelector('h1,h2,h3,h4,.title,.panel-title,.box-title');
        if (h) title = TC.truncate(TC.norm(h.innerText || h.textContent), 30);
      }
      if (!title) title = TC.t('kind.aria');
      const info = { kind: 'aria', el: root, wrapperType: null, title, headerSource: parts.headerRows.length ? 'aria' : 'none', hasMerged: false, pagerRoot: root.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap, .el-table'), nested: false, cols, rowCount: parts.dataRows.length };
      const pm = TC.pagerMeta(info);
      info.pager = pm;
      const previewHeaders = [];
      if (parts.headerRows.length) {
        const hrCells = parts.headerRows[0].cells;
        for (let c = 0; c < Math.min(4, cols); c++) previewHeaders.push(hrCells[c] ? (TC.headerValue(hrCells[c]) || 'Column' + (c + 1)) : 'Column' + (c + 1));
      } else {
        for (let c = 0; c < Math.min(4, cols); c++) previewHeaders.push('Column' + (c + 1));
      }
      const previewRows = parts.dataRows.slice(0, 2).map((r) => {
        const o = [];
        for (let c = 0; c < Math.min(4, cols); c++) o.push(r.cells[c] ? TC.cellValue(r.cells[c]) : '');
        return o;
      });
      info.preview = { headers: previewHeaders, rows: previewRows };
      info.hasControls = !!root.querySelector('select,input,textarea,button');
      info.score = parts.dataRows.length * cols * 0.8 + (parts.headerRows.length ? 40 : 0) + (pm.paged ? 80 : 0);
      return info;
    } catch (e) {
      return null;
    }
  };
  TC.findDivGrids = (root) => {
    const out = [];
    const frameHidden = TC.frameInfo().hidden;
    let els;
    try { els = root.querySelectorAll('div, section, main, article'); } catch (e) { return out; }
    for (const el of els) {
      if (out.length >= 3) break;
      try {
        if (el.closest('table')) continue;
        if (el.matches('[role="table"],[role="grid"],[role="treegrid"]')) continue;
        if (el.querySelector('table,[role="table"],[role="grid"]')) continue;
        const cls = (typeof el.className === 'string' ? el.className : '') + ' ' + (el.id || '');
        if (/menu|nav|tree|breadcrumb|pagination|toolbar|form|list|tab|carousel|calendar|datepicker/i.test(cls)) continue;
        if (!frameHidden && !TC.isVisible(el)) continue;
        const rows = [...el.children].filter((c) => c.nodeType === 1);
        if (rows.length < 3 || rows.length > 2000) continue;
        const tag0 = rows[0].tagName;
        if (rows.some((r) => r.tagName !== tag0)) continue;
        if (tag0 === 'LI' || tag0 === 'UL' || tag0 === 'OL') continue;
        let okRows = 0;
        let cols = 0;
        const sample = rows.slice(0, 8);
        for (const r of sample) {
          const cells = [...r.children].filter((c) => c.nodeType === 1);
          if (cells.length < 2) { okRows = 0; break; }
          const nonEmpty = cells.filter((c) => TC.norm(c.textContent || '').length > 0).length;
          if (nonEmpty >= 2) okRows++;
          if (cells.length > cols) cols = cells.length;
        }
        if (okRows < Math.min(3, sample.length)) continue;
        let childQualifies = false;
        for (const r of rows.slice(0, 3)) {
          const cells = [...r.children].filter((c) => c.nodeType === 1);
          if (cells.length >= 2 && cells.every((c) => c.children.length >= 2)) { childQualifies = true; break; }
        }
        if (childQualifies) continue;
        out.push({ el, rows: rows.length, cols });
      } catch (e) {}
    }
    return out;
  };
  TC.gridRows = (el) => {
    const rows = [...el.children].filter((c) => c.nodeType === 1);
    const headerFirst = rows.length > 0 && ([...rows[0].children].some((c) => c.getAttribute && c.getAttribute('role') === 'columnheader') || /(^|\s|_)(head|header|thead)(\s|_|$)/i.test(typeof rows[0].className === 'string' ? rows[0].className : ''));
    return { rows, headerFirst };
  };
  TC.describeGrid = (g) => {
    try {
      const el = g.el;
      const { rows, headerFirst } = TC.gridRows(el);
      const dataRows = headerFirst ? rows.slice(1) : rows;
      if (dataRows.length < 2) return null;
      let cols = 0;
      dataRows.forEach((r) => { const n = [...r.children].filter((c) => c.nodeType === 1).length; if (n > cols) cols = n; });
      if (cols < 2) return null;
      let title = TC.norm(el.getAttribute('aria-label') || '') || (el.id ? '#' + el.id : '');
      if (!title) {
        const box = el.closest('section, .card, .panel, .box, .widget');
        const h = box && box.querySelector('h1,h2,h3,h4,.title,.panel-title,.box-title');
        if (h) title = TC.truncate(TC.norm(h.innerText || h.textContent), 30);
      }
      if (!title) title = TC.t('kind.div');
      const info = { kind: 'grid', el, wrapperType: null, title, headerSource: headerFirst ? 'grid-head' : 'none', hasMerged: false, pagerRoot: el.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap'), nested: false, cols, rowCount: dataRows.length };
      const pm = TC.pagerMeta(info);
      info.pager = pm;
      const headCells = headerFirst ? [...rows[0].children].filter((c) => c.nodeType === 1) : [];
      const previewHeaders = [];
      for (let c = 0; c < Math.min(4, cols); c++) previewHeaders.push(headCells[c] ? (TC.cellValue(headCells[c]) || 'Column' + (c + 1)) : 'Column' + (c + 1));
      const previewRows = dataRows.slice(0, 2).map((r) => {
        const cells = [...r.children].filter((c) => c.nodeType === 1);
        const o = [];
        for (let c = 0; c < Math.min(4, cols); c++) o.push(cells[c] ? TC.cellValue(cells[c]) : '');
        return o;
      });
      info.preview = { headers: previewHeaders, rows: previewRows };
      info.hasControls = !!el.querySelector('select,input,textarea,button');
      info.score = dataRows.length * cols * 0.6 + (headerFirst ? 20 : 0) + (pm.paged ? 40 : 0);
      return info;
    } catch (e) {
      return null;
    }
  };
  const LIST_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'svg', 'SELECT', 'INPUT', 'TEXTAREA', 'BUTTON', 'OPTION', 'BR', 'HR']);
  const LIST_BLOCK = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'DL', 'DT', 'DD', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'BLOCKQUOTE', 'PRE', 'FIGURE', 'FIGCAPTION', 'FORM', 'FIELDSET', 'NAV', 'DETAILS', 'SUMMARY']);
  const LIST_NOISE_RE = /(^|[-_\s])(nav|navbar|navigation|menu|menubar|submenu|dropdown|breadcrumb|breadcrumbs|pagination|pager|paging|paginator|footer|header|masthead|sidebar|widget|social|share|toolbar|language|langswitch|login|signin|cookie|consent|popup|modal|dialog|carousel|slider|swiper|slick|tabs?|calendar|datepicker|autocomplete|suggest|search|related|recommend|advert|ads|banner|skip)([-_\s]|$)/i;
  const LIST_STATE_RE = /^(active|selected|current|open|opened|show|shown|hidden|hide|first|last|odd|even|featured|disabled|hover|focus|expanded|collapsed|clearfix|animated|fadein)$/i;
  const LIST_NOISE_TAGS = new Set(['NAV', 'HEADER', 'FOOTER', 'ASIDE']);
  const LIST_NOISE_ROLES = new Set(['navigation', 'banner', 'contentinfo', 'complementary', 'menu', 'menubar', 'toolbar', 'search', 'tablist']);
  const listClassStr = (el) => (typeof el.className === 'string' ? el.className : '');
  const listNoiseStr = (s) => String(s || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/(top|sub|main|side|left|right|bottom|primary|secondary|global|site|page|head|foot|user|account|lang|nav|menu|tab|tabs|button|pager|pagination)(nav|menu|bar)/gi, '$1 $2')
    .replace(/([a-z]{2,})(nav|menu)$/gi, '$1 $2');
  const listIdNoise = (el) => LIST_NOISE_RE.test(listNoiseStr(listClassStr(el) + ' ' + (el.id || '')));
  TC.listNoise = (el) => {
    let cur = el;
    for (let d = 0; d < 6 && cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement; d++, cur = cur.parentElement) {
      if (LIST_NOISE_TAGS.has(cur.tagName)) return true;
      const role = (cur.getAttribute('role') || '').toLowerCase();
      if (LIST_NOISE_ROLES.has(role)) return true;
      if (listIdNoise(cur)) return true;
    }
    return false;
  };
  const listVisible = (el) => {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    if (el.getClientRects().length === 0) return false;
    return true;
  };
  TC.listAtoms = (item) => {
    const atoms = [];
    const scan = (container) => {
      for (const c of container.children) {
        if (LIST_SKIP_TAGS.has(c.tagName)) continue;
        if (c.getAttribute('aria-hidden') === 'true') continue;
        if (!listVisible(c)) continue;
        const txt = TC.norm(c.innerText || c.textContent || '');
        if (!txt) continue;
        if (c.tagName === 'A' || c.tagName === 'IMG') { atoms.push(c); continue; }
        let hasBlock = false;
        for (const k of c.children) {
          if (LIST_SKIP_TAGS.has(k.tagName)) continue;
          if (!LIST_BLOCK.has(k.tagName)) continue;
          if (!listVisible(k)) continue;
          if (!TC.norm(k.innerText || k.textContent || '')) continue;
          hasBlock = true; break;
        }
        if (hasBlock) scan(c); else atoms.push(c);
      }
    };
    scan(item || {});
    return atoms;
  };
  TC.listAtomSig = (el) => {
    const tokens = listClassStr(el).trim().split(/\s+/).filter((t) => t && !LIST_STATE_RE.test(t) && !/\d{3,}/.test(t)).sort();
    const link = (el.tagName === 'A' && el.hasAttribute('href')) || !!el.querySelector('a[href]');
    return el.tagName + '.' + tokens.join('.') + (link ? '@L' : '');
  };
  const listAtomsFor = (items) => items.map((item) => TC.listAtoms(item).map((el, idx) => ({
    el,
    sig: TC.listAtomSig(el),
    plain: TC.norm(el.innerText || el.textContent || ''),
    idx
  })));
  const listAnalyze = (parent, items) => {
    const data = listAtomsFor(items);
    const n = items.length;
    const stats = new Map();
    data.forEach((atoms) => {
      const seen = new Set();
      for (const a of atoms) {
        let st = stats.get(a.sig);
        if (!st) { st = { sig: a.sig, count: 0, idxSum: 0, idxN: 0, lenSum: 0 }; stats.set(a.sig, st); }
        if (!seen.has(a.sig)) { st.count++; seen.add(a.sig); }
        st.idxSum += a.idx; st.idxN++; st.lenSum += a.plain.length;
      }
    });
    const minCount = Math.max(2, Math.ceil(n * 0.15));
    const kept = [...stats.values()].filter((st) => st.count >= minCount && st.idxN > 0);
    if (!kept.length) return null;
    kept.forEach((st) => { st.avgIdx = st.idxSum / st.idxN; st.avgLen = st.lenSum / st.idxN; });
    kept.sort((a, b) => a.avgIdx - b.avgIdx || a.sig.localeCompare(b.sig));
    const stable = kept.filter((st) => st.count >= Math.ceil(n * 0.6));
    if (!stable.length) return null;
    const label = (TC.listGroupLabel && TC.listGroupLabel(parent)) || '';
    const parentCls = listClassStr(parent).trim().split(/\s+/).filter((t) => t && !LIST_STATE_RE.test(t)).sort().join('.');
    const sig = parent.tagName + '.' + parentCls + '|' + kept.map((st) => st.sig).join('\u001e');
    return { parent, items, data, n, stats, kept, stable, sig, label };
  };
  TC.listGroupLabel = (parent) => {
    const skipTags = new Set(['SCRIPT', 'STYLE', 'UL', 'OL', 'TABLE']);
    let cur = parent;
    for (let depth = 0; depth < 5 && cur && cur !== document.body && cur !== document.documentElement; depth++, cur = cur.parentElement) {
      let sib = cur.previousElementSibling;
      for (let i = 0; i < 10 && sib; i++, sib = sib.previousElementSibling) {
        if (skipTags.has(sib.tagName)) continue;
        if (sib.querySelector && sib.querySelector('ul, ol, table')) continue;
        const cls = listClassStr(sib) + ' ' + (sib.id || '');
        const headingLike = /^H[1-6]$/.test(sib.tagName) || sib.getAttribute('role') === 'heading' ||
          /(^|[-_\s])(title|head|header|label|caption|day|date|group|section|month|year|week|row|tab|period|weekday)([-_\s]|$)/i.test(cls);
        if (!headingLike) continue;
        const t = TC.norm(sib.innerText || sib.textContent || '');
        if (t.length >= 1 && t.length <= 24 && /[A-Za-z\u4e00-\u9fff0-9]/.test(t)) return t;
      }
    }
    return '';
  };
  const listHeaderName = (col, samples, idx) => {
    const sig = col.sig;
    const low = sig.toLowerCase();
    const vals = samples.map((s) => TC.norm(s || '')).filter(Boolean);
    const pct = (fn) => (vals.length ? vals.filter(fn).length / vals.length : 0);
    if (/(^|\.)(title|name|subject|headline)(\.|@|$)/.test(low)) return TC.t('col.title');
    if (/(^|\.)(date|time|updated|update|published|pubdate|timestamp)(\.|@|$)/.test(low)) return TC.t('col.date');
    if (/(^|\.)(price|cost|amount)(\.|@|$)/.test(low)) return TC.t('col.price');
    if (/(^|\.)(author|artist|creator|byline)(\.|@|$)/.test(low)) return TC.t('col.author');
    if (/(^|\.)(score|rating|rate)(\.|@|$)/.test(low)) return TC.t('col.score');
    if (/(^|\.)(cat|catalog|sku)(\.|@|$)/.test(low)) return TC.t('col.catalog');
    if (/(^|\.)(role|roles|credit|credits)(\.|@|$)/.test(low)) return TC.t('col.role');
    if (/(^|\.)(count|num|number|qty)(\.|@|$)/.test(low)) return TC.t('col.number');
    if (/(^|\.)(tag|tags|category|categories|genre)(\.|@|$)/.test(low)) return TC.t('col.category');
    if (/(^|\.)(desc|description|summary|excerpt)(\.|@|$)/.test(low)) return TC.t('col.summary');
    if (pct((v) => /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(v) || /^\d{1,2}:\d{2}(:\d{2})?$/.test(v) || /(年|月|日|更新|date|time)/i.test(v)) >= 0.7) return TC.t('col.date');
    if (pct((v) => /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}$/i.test(v) || /^\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+\d{4}$/i.test(v)) >= 0.7) return TC.t('col.date');
    if (vals.length && pct((v) => /^\d+(?:[.,]\d+)?$/.test(v)) >= 0.8) return TC.t('col.number');
    if (/@L$/.test(sig) && col.avgLen >= 2) return TC.t('col.title');
    return TC.t('col.fieldN', { n: idx + 1 });
  };
  TC.findRawListGroups = (root) => {
    const out = [];
    let parents;
    try { parents = root.querySelectorAll('ul, ol, div, section, main, article, dl'); } catch (e) { return out; }
    for (const parent of parents) {
      if (out.length >= 80) break;
      try {
        const hostTable = parent.closest('table');
        if (hostTable) {
          const shell = hostTable.rows.length <= 1 || hostTable.querySelectorAll('table').length > 0;
          if (!shell) continue;
        }
        if (parent.tagName === 'DIV' && parent.children.length < 3) continue;
        if (TC.listNoise(parent)) continue;
        if (!listVisible(parent)) continue;
        const all = [...parent.children].filter((c) => c.nodeType === 1);
        if (all.length < 3) continue;
        const byTag = new Map();
        for (const c of all) {
          if (!byTag.has(c.tagName)) byTag.set(c.tagName, []);
          byTag.get(c.tagName).push(c);
        }
        let items = [], tag = '';
        for (const [k, arr] of byTag) {
          if (arr.length > items.length) { items = arr; tag = k; }
        }
        if (items.length < 3 || items.length / all.length < 0.5) continue;
        if (items.length > 2000) continue;
        if (tag === 'OPTION' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'BR') continue;
        const visibleItems = items.filter(listVisible);
        if (visibleItems.length < 3 || visibleItems.length < Math.ceil(items.length * 0.6)) continue;
        if (visibleItems.filter(listIdNoise).length >= Math.ceil(visibleItems.length * 0.6)) continue;
        let textSum = 0, linkItems = 0, longItems = 0;
        for (const it of visibleItems.slice(0, 8)) {
          const t = TC.norm(it.innerText || it.textContent || '');
          textSum += t.length;
          if (t.length > 600) longItems++;
          if (it.matches('a[href]') || it.querySelector('a[href]')) linkItems++;
        }
        const sampleN = Math.min(8, visibleItems.length);
        const avgText = textSum / sampleN;
        if (avgText < 2 || avgText > 500 || longItems * 2 > sampleN) continue;
        if (!linkItems && visibleItems.length < 5) continue;
        const info = listAnalyze(parent, visibleItems);
        if (!info) continue;
        if (info.kept.length > 12) continue;
        const filled = info.data.filter((atoms) => atoms.some((a) => a.plain)).length;
        if (filled / Math.max(1, info.data.length) < 0.75) continue;
        let good = 0, covN = 0;
        for (let i = 0; i < Math.min(8, info.n); i++) {
          const item = info.items[i], atoms = info.data[i] || [];
          const full = TC.norm(item.innerText || '').length;
          if (!full) continue;
          covN++;
          const got = atoms.reduce((s, a) => s + a.plain.length, 0);
          if (Math.min(1, got / full) >= 0.8) good++;
        }
        if (!covN || good / covN < 0.7) continue;
        let media = 0, mediaN = 0;
        for (const it of visibleItems.slice(0, 8)) {
          mediaN++;
          const a = it.matches('a[href]') ? it : it.querySelector('a[href]');
          const imgLink = a && /\.(png|jpe?g|gif|webp|bmp|avif|svg)(\?|#|$)/i.test(a.getAttribute('href') || '');
          const hasImg = !!it.querySelector('img');
          const txt = TC.norm(it.innerText || '');
          if ((imgLink && txt.length < 60) || (hasImg && txt.length < 4) || (a && hasImg && txt.length === 0)) media++;
        }
        if (mediaN && media / mediaN >= 0.6) continue;
        out.push(info);
      } catch (e) {}
    }
    return out;
  };
  TC.describeListAgg = (groups) => {
    try {
      const first = groups[0];
      const entries = [];
      const groupLabels = [];
      const colMap = new Map();
      for (const g of groups) {
        groupLabels.push(g.label || '');
        for (const st of g.kept) {
          if (!colMap.has(st.sig)) colMap.set(st.sig, { sig: st.sig, avgIdx: st.avgIdx, avgLen: st.avgLen, samples: [] });
        }
        let picked = 0;
        for (let k = 0; k < g.items.length && picked < 10; k++) {
          const d = g.data[k];
          if (!d || !d.length) continue;
          const seen = new Map();
          for (const a of d) {
            if (!colMap.has(a.sig)) continue;
            const arr = seen.get(a.sig) || [];
            arr.push(a.plain);
            seen.set(a.sig, arr);
          }
          for (const [sig, arr] of seen) {
            const st = colMap.get(sig);
            if (st.samples.length < 20) st.samples.push(arr.join(' '));
          }
          picked++;
        }
        for (const it of g.items) entries.push({ el: it, label: g.label || '' });
      }
      if (entries.length < 3) return null;
      const withGroup = groupLabels.some(Boolean) && groups.length > 1;
      const colList = [...colMap.values()].sort((a, b) => (a.avgIdx - b.avgIdx) || a.sig.localeCompare(b.sig));
      const colsBase = colList.map((st, i) => ({ sig: st.sig, header: listHeaderName(st, st.samples, i) }));
      const used = new Set(withGroup ? [TC.t('col.group')] : []);
      for (const c of colsBase) {
        let h = c.header || TC.t('col.field');
        if (used.has(h)) { let k = 2; while (used.has(h + ' ' + k)) k++; h = h + ' ' + k; }
        used.add(h); c.header = h;
      }
      const headers = (withGroup ? [TC.t('col.group')] : []).concat(colsBase.map((c) => c.header));
      const rows = [];
      for (const it of entries.slice(0, 2)) {
        const r = TC.listRow(it.el, colsBase, false);
        rows.push((withGroup ? [it.label] : []).concat(r).slice(0, 4));
      }
      let title = TC.nearestHeading(first.parent) || '';
      if (!title || groups.some((g) => g.label && g.label === title)) title = TC.sectionHeading(first.parent) || title || TC.t('name.list');
      const info = {
        kind: 'list', el: first.parent, jobKey: TC.uuid(), title,
        listEls: groups.map((g) => g.parent), listGroups: groupLabels, listSig: first.sig, listCols: colsBase,
        listHasGroupCol: withGroup, headerSource: 'list', hasMerged: false, pagerRoot: null,
        _items: entries.map((e) => e.el),
        cols: headers.length, rowCount: entries.length, preview: { headers: headers.slice(0, 4), rows },
        hasControls: false, score: 0
      };
      const pm = TC.pagerMeta(info);
      info.pager = pm;
      info.score = entries.length * Math.max(2, Math.min(5, colsBase.length)) * 0.8 + 15 + (pm.paged ? 30 : 0) + (first.stable.length >= 2 ? 10 : 0);
      info.headerSig = headers.map((h) => (/^Column\d+$/.test(h) ? '' : h)).join('\u001f');
      return info;
    } catch (e) {
      return null;
    }
  };
  TC.findListCandidates = (root, limit) => {
    const raw = TC.findRawListGroups(root);
    const agg = new Map();
    for (const g of raw) {
      if (!agg.has(g.sig)) agg.set(g.sig, []);
      agg.get(g.sig).push(g);
    }
    const out = [];
    for (const groups of agg.values()) {
      const info = TC.describeListAgg(groups);
      if (info) out.push(info);
    }
    const list = out.filter((a) => !out.some((b) => b !== a && b.rowCount >= 2 && (a._items || []).some((it) => it === b.el || it.contains(b.el))));
    list.sort((a, b) => b.score - a.score);
    return list.slice(0, limit || 6);
  };
  TC.listRow = (item, colsBase, rich) => {
    const atoms = TC.listAtoms(item).map((el) => ({ el, sig: TC.listAtomSig(el) }));
    const bySig = new Map();
    for (const a of atoms) {
      if (!bySig.has(a.sig)) bySig.set(a.sig, []);
      bySig.get(a.sig).push(a.el);
    }
    const row = [];
    for (const c of colsBase) {
      const vals = [];
      for (const el of (bySig.get(c.sig) || [])) {
        const v = TC.cellValue(el, rich);
        if (v) vals.push(v);
      }
      row.push(vals.join(' '));
    }
    return row;
  };
  TC.ensureListEls = (info) => {
    if (!info || info.kind !== 'list') return false;
    if (info.listEls && info.listEls.length && info.listEls.every((el) => el && el.isConnected)) return true;
    const raw = TC.findRawListGroups(document);
    const match = raw.filter((g) => g.sig === info.listSig);
    if (!match.length) return false;
    info.listEls = match.map((g) => g.parent);
    info.listGroups = match.map((g) => g.label || '');
    info.el = info.listEls[0];
    if (match[0].kept && match[0].kept.length === info.listCols.length) {
      info.listCols = info.listCols.map((c, i) => ({ sig: match[0].kept[i].sig, header: c.header }));
    }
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
    const colsBase = info.listCols || [];
    const withGroup = !!info.listHasGroupCol;
    const rich = !!(opts && opts.withLinks);
    const headers = (withGroup ? [TC.t('col.group')] : []).concat(colsBase.map((c) => c.header));
    const rows = [];
    const listEls = info.listEls || [];
    const labels = info.listGroups || [];
    for (let gi = 0; gi < listEls.length; gi++) {
      const parent = listEls[gi];
      let items = [];
      try { items = [...parent.children].filter((c) => c.nodeType === 1 && listVisible(c)); } catch (e) {}
      for (const item of items) {
        const r = TC.listRow(item, colsBase, rich);
        if (!r.some((v) => v !== '')) continue;
        rows.push((withGroup ? [labels[gi] || ''] : []).concat(r));
      }
    }
    if (!rows.length) return null;
    const flags = { selection: [], action: [] };
    return { headers, rows, cols: headers.length, hasMerged: false, headerSource: 'list', columnFlags: flags, learnedNext: null };
  };
  TC.publicInfo = (info, frameHidden) => {
    const job = TC.jobs.get(info.jobKey || info.el);
    const learned = TC.learnedNextByEl.get(info.el);
    const pm = info.pager || TC.pagerMeta(info);
    return {
      id: info.id,
      title: info.title,
      kind: info.kind,
      kindLabel: TC.kindLabel(info),
      rows: info.rowCount,
      cols: info.cols,
      totalPages: pm.totalPages,
      totalRows: pm.totalRows,
      pageSize: pm.pageSize,
      currentPage: pm.currentPage,
      paged: !!pm.paged,
      pagerType: pm.type,
      pagerLabel: pm.label,
      hasMerged: !!info.hasMerged,
      hasControls: !!info.hasControls,
      headerSource: info.headerSource,
      headerSig: info.headerSig || ((info.preview && info.preview.headers) || []).map((h) => (/^Column\d+$/.test(h || '') ? '' : h)).join('\u001f'),
      preview: info.preview || { headers: [], rows: [] },
      frameHidden: !!frameHidden,
      job: job ? { rows: job.rows.length, pages: job.pagesCollected, status: job.status, running: !!job.running } : null,
      learnedNext: learned ? learned.label : null,
      score: info.score || 0
    };
  };
  TC.scan = (scanId) => {
    TC.candidates = new Map();
    TC._scanSeq = 0;
    const frame = TC.frameInfo();
    const list = [];
    const add = (info) => {
      if (!info) return;
      const id = 't' + (++TC._scanSeq);
      info.id = id;
      TC.candidates.set(id, info);
      list.push(TC.publicInfo(info, frame.hidden));
    };
    TC.walkRoots(document, (root) => {
      try { root.querySelectorAll('table').forEach((t) => add(TC.describeTable(t))); } catch (e) {}
      try {
        root.querySelectorAll('[role="table"], [role="grid"], [role="treegrid"]').forEach((g) => {
          if (g.tagName === 'TABLE') return;
          add(TC.describeAria(g));
        });
      } catch (e) {}
    });
    TC.walkRoots(document, (root) => {
      try { TC.findDivGrids(root).forEach((g) => add(TC.describeGrid(g))); } catch (e) {}
    });
    TC.walkRoots(document, (root) => {
      try { TC.findListCandidates(root, 6).forEach((info) => add(info)); } catch (e) {}
    });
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
    let headerCells = [];
    let dataCells = [];
    let headerSource = info.headerSource;
    if (info.kind === 'aria') {
      const parts = TC.ariaParts(info.el);
      headerCells = parts.headerRows.map((r) => r.cells);
      dataCells = parts.dataRows.map((r) => r.cells);
    } else {
      const { rows, headerFirst } = TC.gridRows(info.el);
      const all = rows.map((r) => [...r.children].filter((c) => c.nodeType === 1));
      if (headerFirst) { headerCells = all.slice(0, 1); dataCells = all.slice(1); } else { dataCells = all; }
    }
    if (opts && opts.firstRowHeader === true && !headerCells.length && dataCells.length > 1) {
      headerCells = [dataCells[0]];
      dataCells = dataCells.slice(1);
      headerSource = 'user-first';
    }
    let cols = 0;
    dataCells.forEach((r) => { if (r.length > cols) cols = r.length; });
    headerCells.forEach((r) => { if (r.length > cols) cols = r.length; });
    const headers = [];
    for (let c = 0; c < cols; c++) {
      const vals = [];
      for (const hr of headerCells) {
        const cell = hr[c];
        const v = cell ? (info.kind === 'aria' ? TC.headerValue(cell) : TC.cellValue(cell)) : '';
        if (v && !vals.includes(v)) vals.push(v);
      }
      headers.push(vals.join(' ') || 'Column' + (c + 1));
    }
    const colMeta = [];
    const rich = !!(opts && opts.withLinks);
    const rows = dataCells.map((cells) => {
      const row = new Array(cols);
      for (let c = 0; c < cols; c++) {
        const cell = cells[c];
        row[c] = cell ? TC.cellValue(cell, rich) : '';
        const m = colMeta[c] = colMeta[c] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
        m.n++;
        if (cell && cell.querySelector('input[type="checkbox"],input[type="radio"]')) m.checkbox++;
        if (cell && (cell.querySelector('button,input[type="button"],input[type="submit"]') || (cell.querySelector('a') && TC.norm(cell.innerText || '') === TC.norm(cell.querySelector('a').innerText || '')))) m.button++;
        if (cell && TC.norm(cell.innerText || '') === '' && !cell.querySelector('input[type="checkbox"],input[type="radio"]') && cell.querySelector('a[href], img, i, svg')) m.linkOnly++;
      }
      return row;
    });
    const flags = TC.columnFlags(headers, colMeta);
    const learned = TC.learnedNextByEl.get(info.el);
    return { headers, rows, cols: headers.length, hasMerged: false, headerSource, columnFlags: flags, learnedNext: learned ? learned.label : null };
  };
  TC.extractForPanel = (args) => {
    const info = TC.candidates.get(args.candidateId);
    if (!info) return { error: TC.t('err.stale') };
    const opts = args.opts || {};
    const snap = TC.extractTable(info, opts);
    if (!snap) return { error: TC.t('err.extract') };
    const job = TC.jobs.get(info.jobKey || info.el);
    return {
      headers: snap.headers,
      rows: snap.rows,
      meta: {
        title: info.title,
        kindLabel: TC.kindLabel(info),
        rowCount: snap.rows.length,
        cols: snap.headers.length,
        hasMerged: !!snap.hasMerged,
        headerSource: snap.headerSource,
        columnFlags: snap.columnFlags,
        pager: TC.pagerMeta(info),
        learnedNext: snap.learnedNext,
        job: job ? TC.jobSummary(job) : null,
        frameHidden: TC.frameInfo().hidden
      }
    };
  };
})();
