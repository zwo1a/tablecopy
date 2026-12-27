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
  TC.isActionLink = (a) => {
    if (!a || a.tagName !== 'A') return false;
    if (a.hasAttribute('data-clipboard-text') || a.hasAttribute('data-magnet')) return true;
    const tokens = (typeof a.className === 'string' ? a.className : '').toLowerCase().split(/\s+/);
    if (tokens.some((t) => t === 'magnet-link' || t === 'js-magnet' || t === 'copy-link' || t === 'copy' || t.indexOf('js-copy') === 0)) return true;
    return ACTION_TXT.test(TC.norm(a.innerText || ''));
  };
  TC.cellLinks = (cell) => {
    const out = [];
    if (!cell) return out;
    const add = (v) => { const u = TC.norm(v || ''); if (u && u !== '#' && !/^javascript:/i.test(u) && !out.includes(u)) out.push(u); };
    for (const a of cell.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href') || '';
      if (!href || href[0] === '#') continue;
      try { add(new URL(href, location.href).href); } catch (e) { add(href); }
    }
    for (const e of cell.querySelectorAll('[data-clipboard-text], [data-magnet]')) {
      add(e.getAttribute('data-clipboard-text'));
      add(e.getAttribute('data-magnet'));
    }
    return out;
  };
  TC.cellValue = (cell) => {
    if (!cell) return '';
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
        if (TC.isActionLink(el)) return;
        const t = TC.norm(el.innerText || el.getAttribute('aria-label') || el.title);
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
  TC.gridShape = (rows) => {
    const grid = [];
    let hasMerged = false;
    rows.forEach((row, r) => {
      grid[r] = grid[r] || [];
      let c = 0;
      const cells = row.cells || [];
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci];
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
  TC.expandRows = (rows, valueFn, colMeta, extraFn) => {
    const grid = [];
    const egrid = extraFn ? [] : null;
    rows.forEach((row, r) => {
      grid[r] = grid[r] || [];
      if (egrid) egrid[r] = egrid[r] || [];
      let c = 0;
      const cells = row.cells || [];
      for (let ci = 0; ci < cells.length; ci++) {
        const cell = cells[ci];
        while (grid[r][c] !== undefined) c++;
        const rs = spanOf(cell, 'rowspan');
        const cs = spanOf(cell, 'colspan');
        const val = valueFn(cell);
        const ex = extraFn ? extraFn(cell) : null;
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
        for (let dr = 0; dr < rs; dr++) {
          grid[r + dr] = grid[r + dr] || [];
          if (egrid) egrid[r + dr] = egrid[r + dr] || [];
          for (let dc = 0; dc < cs; dc++) {
            grid[r + dr][c + dc] = val;
            if (egrid) egrid[r + dr][c + dc] = ex;
            if (colMeta) {
              const col = c + dc;
              const m = colMeta[col] = colMeta[col] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
              m.n++;
              if (hasCb) m.checkbox++;
              if (hasBtn || hasLinkOnly) m.button++;
              if (linkOnly) m.linkOnly++;
            }
          }
        }
        c += cs;
      }
    });
    let cols = 0;
    grid.forEach((g) => { if (g && g.length > cols) cols = g.length; });
    const out = [];
    const eout = egrid ? [] : null;
    for (let r = 0; r < rows.length; r++) {
      const g = grid[r] || [];
      const row = new Array(cols);
      for (let c = 0; c < cols; c++) row[c] = g[c] === undefined ? '' : g[c];
      out.push(row);
      if (eout) {
        const eg = egrid[r] || [];
        const er = new Array(cols);
        for (let c = 0; c < cols; c++) er[c] = eg[c] === undefined ? null : eg[c];
        eout.push(er);
      }
    }
    return { rows: out, cols, extra: eout };
  };
  TC.buildHeaders = (headerRows, minCols) => {
    let grid = [];
    if (headerRows && headerRows.length) grid = TC.expandRows(headerRows, TC.headerValue).rows;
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
      if (first && first.cells.length && [...first.cells].every((c) => c.tagName === 'TH')) {
        headerRows = [first];
        source = 'first-row';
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
    const exp = TC.findExpand(info);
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
  TC.kindLabel = (info) => info.kind === 'table' ? TC.frameworkLabel(info.wrapperType) : info.kind === 'aria' ? TC.t('kind.aria') : TC.t('kind.div');
  TC.precedingTitle = (table) => {
    const skipSel = '.popover, .mikan-rss, .subgroup-subscribe, .subscribed, button, script, style, select, input, textarea';
    let cur = table.closest('.episode-table') || table;
    for (let depth = 0; depth < 3 && cur && cur !== document.body && cur !== document.documentElement; depth++) {
      let sib = cur.previousElementSibling;
      for (let i = 0; i < 5 && sib; i++, sib = sib.previousElementSibling) {
        if (sib.tagName === 'TABLE' || sib.querySelector('table')) continue;
        const clone = sib.cloneNode(true);
        clone.querySelectorAll(skipSel).forEach((n) => n.remove());
        const t = TC.norm(clone.textContent || '');
        if (t.length >= 1 && t.length <= 40 && /[A-Za-z\u4e00-\u9fff]/.test(t)) return t;
      }
      if (cur.classList && cur.classList.contains('episode-table')) break;
      cur = cur.parentElement;
    }
    return '';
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
      const shape = TC.gridShape(hr.dataRows);
      const hshape = hr.headerRows.length ? TC.gridShape(hr.headerRows) : { hasMerged: false, cols: 0 };
      const cols = Math.max(shape.cols, hshape.cols);
      if (cols < 1) return null;
      const caption = table.caption ? TC.norm(table.caption.innerText || table.caption.textContent) : '';
      const hasTh = hr.headerRows.length > 0 || !!table.querySelector('th');
      const textLen = TC.norm((table.textContent || '').slice(0, 300)).length;
      if (!hasTh && !caption && !table.id && shape.rowCount * cols <= 12 && textLen < 20) return null;
      if (cols === 1 && shape.rowCount <= 3 && !hasTh) return null;
      let title = caption || TC.norm(table.getAttribute('aria-label') || '') || TC.norm(table.getAttribute('summary') || '');
      if (!title && table.id) title = '#' + table.id;
      if (!title) {
        try {
          const box = table.closest('section, .card, .panel, .box, .widget, .portlet, fieldset');
          const h = box && box.querySelector('h1,h2,h3,h4,.title,.panel-title,.box-title,legend');
          if (h) title = TC.truncate(TC.norm(h.innerText || h.textContent), 30);
        } catch (e) {}
      }
      if (!title) title = TC.precedingTitle(table);
      if (!title) title = TC.t('name.table');
      const nested = !!(table.parentElement && table.parentElement.closest && table.parentElement.closest('table'));
      const pagerRoot = wrapper.root || table.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap, .el-table');
      const info = {
        kind: 'table',
        el: table,
        wrapperType: wrapper.type,
        title,
        headerSource: hr.source,
        hasMerged: shape.hasMerged || hshape.hasMerged,
        pagerRoot,
        nested,
        cols,
        rowCount: shape.rowCount
      };
      const pm = TC.pagerMeta(info);
      info.pager = pm;
      const { headers } = TC.buildHeaders(hr.headerRows, cols);
      info.headerSig = headers.map((h) => (/^Column\d+$/.test(h) ? '' : h)).join('\u001f');
      const exp = TC.expandRows(hr.dataRows.slice(0, 2), TC.cellValue);
      const previewRows = exp.rows.map((row) => {
        const o = row.slice(0, 4);
        while (o.length < Math.min(4, cols)) o.push('');
        return o;
      });
      info.preview = { headers: headers.slice(0, 4), rows: previewRows };
      info.hasControls = !!table.querySelector('select,input,textarea,button');
      info.score = shape.rowCount * cols + (hr.headerRows.length ? 50 : 0) + (pm.paged ? 100 : 0) + (info.hasControls ? 10 : 0) + (info.hasMerged ? 5 : 0) - (nested ? 40 : 0);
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
  TC.publicInfo = (info, frameHidden) => {
    const job = TC.jobs.get(info.el);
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
    list.sort((a, b) => b.score - a.score);
    return { frameHidden: frame.hidden, frameLabel: TC.frameLabel(), candidates: list };
  };
  TC.extractTable = (info, opts) => {
    if (!info) return null;
    if (info.kind === 'table') {
      const wrapper = TC.wrapperOf(info.el);
      if (!wrapper || wrapper.skip) return null;
      const hr = TC.tableHeaderRows(info.el, wrapper);
      let headerRows = hr.headerRows;
      let dataRows = hr.dataRows;
      let source = hr.source;
      if (opts && opts.firstRowHeader === true && source === 'none' && dataRows.length > 1) {
        headerRows = [dataRows[0]];
        dataRows = dataRows.slice(1);
        source = 'user-first';
      }
      const withLinks = !!(opts && opts.withLinks);
      const colMeta = [];
      const exp = TC.expandRows(dataRows, TC.cellValue, colMeta, withLinks ? TC.cellLinks : null);
      const bh = TC.buildHeaders(headerRows, exp.cols);
      let headers = bh.headers;
      const cols = bh.cols;
      const rows = exp.rows.map((row) => {
        if (row.length === cols) return row;
        const o = row.slice(0, cols);
        while (o.length < cols) o.push('');
        return o;
      });
      const flags = TC.columnFlags(headers, colMeta);
      if (withLinks && exp.extra) {
        const sel = new Set(flags.selection || []);
        const extraHeaders = [];
        const extraVals = rows.map(() => []);
        for (let c = 0; c < cols; c++) {
          if (sel.has(c)) continue;
          let any = false;
          const perRow = exp.extra.map((er) => {
            const arr = [...new Set(er[c] || [])];
            if (arr.length) any = true;
            return arr.join(' ');
          });
          if (!any) continue;
          extraHeaders.push(TC.t('col.links', { name: headers[c] || ('Column' + (c + 1)) }));
          perRow.forEach((v, i) => extraVals[i].push(v));
        }
        if (extraHeaders.length) {
          headers = headers.concat(extraHeaders);
          rows.forEach((r, i) => { r.push(...extraVals[i]); });
        }
      }
      const shape = TC.gridShape(dataRows);
      const hshape = headerRows.length ? TC.gridShape(headerRows) : { hasMerged: false };
      const learned = TC.learnedNextByEl.get(info.el);
      return { headers, rows, cols: headers.length, hasMerged: shape.hasMerged || hshape.hasMerged, headerSource: source, columnFlags: flags, learnedNext: learned ? learned.label : null };
    }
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
    const rows = dataCells.map((cells) => {
      const row = new Array(cols);
      for (let c = 0; c < cols; c++) {
        const cell = cells[c];
        row[c] = cell ? TC.cellValue(cell) : '';
        const m = colMeta[c] = colMeta[c] || { n: 0, checkbox: 0, button: 0, linkOnly: 0 };
        m.n++;
        if (cell && cell.querySelector('input[type="checkbox"],input[type="radio"]')) m.checkbox++;
        if (cell && (cell.querySelector('button,input[type="button"],input[type="submit"]') || (cell.querySelector('a') && TC.norm(cell.innerText || '') === TC.norm(cell.querySelector('a').innerText || '')))) m.button++;
        if (cell && row[c] === '' && !cell.querySelector('input[type="checkbox"],input[type="radio"]') && cell.querySelector('a[href], img, i, svg')) m.linkOnly++;
      }
      return row;
    });
    const flags = TC.columnFlags(headers, colMeta);
    const learned = TC.learnedNextByEl.get(info.el);
    return { headers, rows, cols, hasMerged: false, headerSource, columnFlags: flags, learnedNext: learned ? learned.label : null };
  };
  TC.extractForPanel = (args) => {
    const info = TC.candidates.get(args.candidateId);
    if (!info) return { error: TC.t('err.stale') };
    const opts = args.opts || {};
    const snap = TC.extractTable(info, opts);
    if (!snap) return { error: TC.t('err.extract') };
    const job = TC.jobs.get(info.el);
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
