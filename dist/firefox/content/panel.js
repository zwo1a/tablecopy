(() => {
  const TC = window.__TC;
  if (!TC || window !== window.top || TC.panel) return;
  const ext = globalThis.browser || globalThis.chrome;
  const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.panel { width: min(382px, calc(100vw - 20px)); max-height: min(640px, calc(100vh - 20px)); max-width: calc(100vw - 20px); display: flex; flex-direction: column; background: #fff; color: #1f2328; border: 1px solid #c9ced6; border-radius: 8px; box-shadow: 0 4px 18px rgba(0,0,0,.18); font: 12.5px/1.45 -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; overflow: hidden; position: relative; }
.panel.sized { max-height: calc(100vh - 20px); }
.panel.resizing { user-select: none; }
.panel.resizing .body { pointer-events: none; }
.drag { position: absolute; z-index: 6; touch-action: none; }
.drag-l { left: 0; top: 0; bottom: 10px; width: 5px; cursor: ew-resize; }
.drag-b { left: 0; right: 0; bottom: 0; height: 5px; cursor: ns-resize; }
.drag-bl { left: 0; bottom: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.drag:hover, .panel.resizing .drag { background: rgba(37, 99, 235, .12); }
.bar { display: flex; align-items: center; gap: 6px; padding: 7px 8px; background: #f6f8fa; border-bottom: 1px solid #d8dee4; flex: 0 0 auto; }
.bar .title { font-weight: 600; font-size: 13px; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.icon-btn { border: 1px solid #d0d7de; background: #fff; color: #24292f; border-radius: 4px; height: 24px; min-width: 24px; padding: 0 6px; font-size: 12px; cursor: pointer; line-height: 1; }
.icon-btn:hover { background: #eef1f4; }
.body { padding: 8px; overflow: auto; flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
.hint { color: #57606a; font-size: 12px; padding: 6px 2px; }
.err { color: #b42318; font-size: 12px; padding: 6px 2px; }
.item { border: 1px solid #d8dee4; border-radius: 6px; padding: 6px 7px; margin-bottom: 6px; cursor: pointer; background: #fff; }
.item:hover { border-color: #2563eb; background: #f5f8ff; }
.item .top { display: flex; align-items: center; gap: 5px; }
.item .name { font-weight: 600; font-size: 12.5px; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.badges { display: flex; gap: 3px; flex-wrap: wrap; }
.badge { font-size: 10.5px; line-height: 1.45; padding: 0 4px; border-radius: 3px; background: #eef1f4; color: #57606a; white-space: nowrap; }
.badge.blue { background: #dbeafe; color: #1d4ed8; }
.badge.orange { background: #ffedd5; color: #9a3412; }
.badge.green { background: #dcfce7; color: #166534; }
.meta { color: #57606a; font-size: 11.5px; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mini { border-collapse: collapse; margin-top: 4px; width: 100%; table-layout: fixed; font-size: 11px; color: #3d4450; }
.mini th, .mini td { border: 1px solid #e5e8ec; padding: 1px 3px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.mini th { background: #f6f8fa; font-weight: 500; color: #57606a; }
.section { margin-top: 8px; flex: 0 0 auto; }
.section.preview-sec { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 126px; }
.section.preview-sec .sec-head { flex: 0 0 auto; }
.sec-head { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: 12px; color: #24292f; margin-bottom: 3px; }
.sec-head .spacer { flex: 1; }
.link { border: 0; background: none; color: #2563eb; cursor: pointer; font-size: 11.5px; padding: 0 2px; }
.link:hover { text-decoration: underline; }
.link[disabled] { color: #9aa3ad; cursor: default; text-decoration: none; }
.cols { display: flex; flex-wrap: wrap; gap: 3px 8px; max-height: clamp(92px, 18vh, 160px); overflow: auto; padding: 4px 5px; border: 1px solid #e1e4e8; border-radius: 5px; background: #fafbfc; }
.col { display: inline-flex; align-items: center; gap: 3px; font-size: 11.5px; max-width: 170px; cursor: pointer; user-select: none; }
.col input { margin: 0; width: 13px; height: 13px; }
.col span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.opt { display: flex; align-items: center; gap: 4px; font-size: 11.5px; color: #3d4450; margin-top: 4px; }
.opt input { margin: 0; }
.preview { flex: 1 1 auto; min-height: 80px; overflow: auto; border: 1px solid #e1e4e8; border-radius: 5px; }
.preview .hint { padding: 8px; }
.preview table { border-collapse: collapse; font-size: 11px; width: max-content; min-width: 100%; }
.preview th, .preview td { border: 1px solid #e5e8ec; padding: 2px 4px; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
.preview th { background: #f6f8fa; position: sticky; top: 0; z-index: 1; font-weight: 500; }
.pager-box, .export-box { border: 1px solid #e1e4e8; border-radius: 5px; padding: 6px 7px; background: #fafbfc; }
.pager-line { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-size: 11.5px; color: #3d4450; }
.pager-line .txt { flex: 1; min-width: 0; }
.pager-ctrl { display: flex; align-items: center; gap: 5px; margin-top: 5px; flex-wrap: wrap; }
.pager-ctrl input[type=number] { width: 54px; height: 24px; border: 1px solid #d0d7de; border-radius: 4px; padding: 0 4px; font-size: 12px; }
.btn { border: 1px solid #d0d7de; background: #fff; color: #24292f; border-radius: 4px; height: 26px; padding: 0 8px; font-size: 12px; cursor: pointer; white-space: nowrap; }
.btn:hover { background: #eef1f4; }
.btn.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
.btn.primary:hover { background: #1d4ed8; }
.btn.danger { background: #fff; border-color: #dc2626; color: #b91c1c; }
.btn.danger:hover { background: #fef2f2; }
.btn[disabled] { opacity: .5; cursor: default; }
.progress { margin-top: 6px; }
.progress .track { height: 5px; background: #e5e8ec; border-radius: 3px; overflow: hidden; }
.progress .fill { height: 100%; width: 0; background: #2563eb; transition: width .15s linear; }
.progress .ptxt, .job-msg { font-size: 11.5px; color: #57606a; margin-top: 3px; }
.job-msg.warn { color: #9a3412; }
.job-msg.err { color: #b42318; }
.export-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 5px; }
.export-info { font-size: 11.5px; color: #57606a; margin-bottom: 5px; }
.bom { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; color: #57606a; cursor: pointer; }
.bom input { margin: 0; width: 12px; height: 12px; }
.toast { font-size: 11.5px; color: #166534; margin-top: 4px; word-break: break-all; }
.toast.err { color: #b42318; }
.merge-bar { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; padding: 5px 6px; border: 1px solid #d8dee4; border-radius: 6px; background: #f6f8fa; }
.merge-bar .hint { padding: 0; flex: 1 1 80px; min-width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;
  const S = {
    host: null, root: null, open: false,
    view: 'list',
    scanning: false, scanError: null,
    candidates: [],
    selected: null,
    detailLoading: false, detailError: null,
    detail: null,
    selectedCols: new Set(),
    firstRowHeader: false,
    withLinks: false,
    data: null,
    job: null,
    picking: false,
    bom: true,
    merging: false,
    mergeState: null,
    merged: null,
    toast: '', toastErr: false,
    els: {},
    highlighted: null,
    toastTimer: 0,
    size: null,
    maximized: false,
    restoreSize: null,
    hadSize: false
  };
  const MIN_W = 320;
  const MIN_H = 240;
  const plainPreview = (s) => {
    s = s == null ? '' : String(s);
    if (s.indexOf('<') < 0) return s;
    if (!/<a\s|<span\b|<\/a>|<\/span>/i.test(s)) return s;
    return s
      .replace(/<a\s[^>]*>/gi, '').replace(/<\/a>/gi, '')
      .replace(/<span\b[^>]*>/gi, '').replace(/<\/span>/gi, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  };
  const applySize = () => {
    const p = S.panel;
    if (!p) return;
    const sz = S.size;
    if (!sz) { p.style.width = ''; p.style.height = ''; p.classList.remove('sized'); return; }
    const maxW = Math.max(200, window.innerWidth - 20);
    const maxH = Math.max(160, window.innerHeight - 20);
    const w = sz.max ? maxW : (sz.w || 0);
    const hh = sz.max ? maxH : (sz.h || 0);
    p.style.width = w ? Math.max(Math.min(MIN_W, maxW), Math.min(w, maxW)) + 'px' : '';
    p.style.height = hh ? Math.max(Math.min(MIN_H, maxH), Math.min(hh, maxH)) + 'px' : '';
    p.classList.toggle('sized', !!(w || hh));
  };
  const saveSize = () => {
    try {
      const sz = S.size ? { w: S.size.w || 0, h: S.size.h || 0, max: !!S.size.max } : null;
      ext.storage.local.set({ tcSize: sz });
    } catch (e) {}
  };
  const syncSizeBtns = () => {
    if (!S.root) return;
    try {
      S.root.querySelectorAll('.size-btn').forEach((b) => {
        b.textContent = S.maximized ? TC.t('btn.restore') : TC.t('btn.max');
        b.title = S.maximized ? TC.t('btn.restoreTip') : TC.t('btn.maxTip');
      });
    } catch (e) {}
  };
  const toggleMax = () => {
    if (!S.panel) return;
    const p = S.panel;
    const rect = p.getBoundingClientRect();
    if (!S.maximized) {
      S.hadSize = !!(S.size && !S.size.max && (S.size.w || S.size.h));
      S.restoreSize = S.hadSize ? { w: S.size.w || 0, h: S.size.h || 0 } : { w: Math.round(rect.width), h: Math.round(rect.height) };
      S.maximized = true;
      S.size = { w: 0, h: 0, max: true };
    } else {
      S.maximized = false;
      S.size = S.hadSize ? { w: S.restoreSize.w, h: S.restoreSize.h, max: false } : null;
    }
    applySize();
    saveSize();
    syncSizeBtns();
  };
  const startResize = (e, dir) => {
    if (e.button != null && e.button !== 0) return;
    const p = S.panel;
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = p.getBoundingClientRect();
    const startW = rect.width, startH = rect.height;
    const sx = e.clientX, sy = e.clientY;
    S.maximized = false;
    p.classList.add('resizing');
    const onMove = (ev) => {
      const maxW = Math.max(200, window.innerWidth - 20);
      const maxH = Math.max(160, window.innerHeight - 20);
      let w = startW, hh = startH;
      if (dir.indexOf('w') >= 0) w = startW + (sx - ev.clientX);
      if (dir.indexOf('h') >= 0) hh = startH + (ev.clientY - sy);
      w = Math.max(Math.min(MIN_W, maxW), Math.min(w, maxW));
      hh = Math.max(Math.min(MIN_H, maxH), Math.min(hh, maxH));
      S.size = { w: Math.round(w), h: Math.round(hh), max: false };
      applySize();
    };
    const onUp = () => {
      p.classList.remove('resizing');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (S.size) { S.hadSize = true; saveSize(); }
      syncSizeBtns();
    };
    try { if (e.pointerId != null && e.target && e.target.setPointerCapture) e.target.setPointerCapture(e.pointerId); } catch (err) {}
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };
  const h = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    if (props) {
      for (const k of Object.keys(props)) {
        const v = props[k];
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
        else if (v === true) n.setAttribute(k, '');
        else n.setAttribute(k, v);
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      n.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return n;
  };
  const rpc = async (frameId, method, args) => {
    const resp = await ext.runtime.sendMessage({ type: 'TC_RPC', frameId, method, args });
    if (!resp || !resp.ok) throw new Error((resp && resp.error) || TC.t('err.comm'));
    const r = resp.result;
    if (r && r.error) throw new Error(r.error);
    return r;
  };
  const badge = (text, cls) => h('span', { class: 'badge ' + (cls || ''), text });
  const miniTable = (preview) => {
    const headers = (preview && preview.headers) || [];
    const rows = (preview && preview.rows) || [];
    if (!headers.length && !rows.length) return null;
    const table = h('table', { class: 'mini' });
    if (headers.length) {
      const tr = h('tr');
      headers.forEach((t) => tr.append(h('th', { text: TC.truncate(plainPreview(t || ''), 22), title: t || '' })));
      table.append(tr);
    }
    rows.forEach((r) => {
      const tr = h('tr');
      r.forEach((v) => tr.append(h('td', { text: TC.truncate(plainPreview(v || ''), 22), title: v || '' })));
      table.append(tr);
    });
    return table;
  };
  const toast = (msg, isErr) => {
    S.toast = msg || '';
    S.toastErr = !!isErr;
    if (S.els.toast) {
      S.els.toast.textContent = S.toast;
      S.els.toast.className = 'toast' + (S.toastErr ? ' err' : '');
    }
    clearTimeout(S.toastTimer);
    if (S.toast) {
      S.toastTimer = setTimeout(() => {
        S.toast = '';
        if (S.els.toast) { S.els.toast.textContent = ''; S.els.toast.className = 'toast'; }
      }, 4000);
    }
  };
  const buildHost = () => {
    const host = document.createElement('tablecopy-root');
    host.style.cssText = 'all: initial !important; position: fixed !important; top: 10px !important; right: 10px !important; z-index: 2147483647 !important;';
    document.documentElement.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(CSS);
      root.adoptedStyleSheets = [sheet];
    } catch (e) {
      root.append(h('style', { text: CSS }));
    }
    const panel = h('div', { class: 'panel', tabindex: '-1' });
    root.append(panel);
    const mkDrag = (cls, dir) => {
      const d = h('div', { class: 'drag ' + cls, title: TC.t('btn.resizeTip') });
      d.addEventListener('pointerdown', (e) => startResize(e, dir));
      return d;
    };
    S.handles = [mkDrag('drag-l', 'w'), mkDrag('drag-b', 'h'), mkDrag('drag-bl', 'wh')];
    panel.append(...S.handles);
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !S.picking) { e.preventDefault(); close(); }
    });
    S.host = host;
    S.root = root;
    S.panel = panel;
  };
  const open = () => {
    if (!S.host) buildHost();
    S.host.style.display = '';
    applySize();
    syncSizeBtns();
    S.open = true;
    S.view = 'list';
    S.selected = null;
    S.detail = null;
    S.data = null;
    S.job = null;
    S.merged = null;
    S.picking = false;
    S.els = {};
    scan();
  };
  const close = () => {
    if (S.picking) rpc(S.selected && S.selected.frameId, 'cancelPick', {}).catch(() => {});
    clearHighlight();
    if (S.host) S.host.style.display = 'none';
    S.open = false;
  };
  const toggle = () => { if (S.open) close(); else open(); };
  const clearHighlight = () => {
    if (S.highlighted != null) {
      rpc(S.highlighted.frameId, 'clearHighlight', {}).catch(() => {});
      S.highlighted = null;
    }
  };
  const highlight = (c) => {
    if (S.highlighted && S.highlighted.frameId === c.frameId && S.highlighted.id === c.id) return;
    clearHighlight();
    S.highlighted = { frameId: c.frameId, id: c.id };
    rpc(c.frameId, 'highlight', { candidateId: c.id }).catch(() => {});
  };
  const langBtn = () => h('button', {
    class: 'icon-btn lang-btn', title: TC.t('btn.langTitle'), text: TC.lang === 'zh' ? 'EN' : '中',
    onclick: () => onToggleLang()
  });
  const sizeBtn = () => h('button', {
    class: 'icon-btn size-btn', title: S.maximized ? TC.t('btn.restoreTip') : TC.t('btn.maxTip'),
    text: S.maximized ? TC.t('btn.restore') : TC.t('btn.max'),
    onclick: () => toggleMax()
  });
  const onToggleLang = async () => {
    const next = TC.lang === 'zh' ? 'en' : 'zh';
    TC.setLang(next);
    try { await ext.storage.local.set({ tcLang: next }); } catch (e) {}
    S.toast = '';
    S.toastErr = false;
    await TC.sleep(180);
    if (S.view === 'merged') {
      renderMerged();
    } else if (S.view === 'list') {
      await scan();
    } else if (S.selected) {
      S.detailLoading = true;
      renderDetail();
      await loadDetail(true);
    }
  };
  const scan = async () => {
    S.scanning = true;
    S.scanError = null;
    S.candidates = [];
    renderList();
    try {
      const resp = await ext.runtime.sendMessage({ type: 'TC_SCAN', scanId: TC.uuid() });
      if (!resp || !resp.ok) throw new Error((resp && resp.error) || TC.t('err.scan'));
      const flat = [];
      for (const fr of (resp.frames || [])) {
        if (!fr || !fr.candidates) continue;
        for (const c of fr.candidates) {
          flat.push(Object.assign({}, c, {
            key: fr.frameId + ':' + c.id,
            frameId: fr.frameId,
            frameLabel: fr.frameLabel || ('frame ' + fr.frameId),
            frameHidden: !!fr.frameHidden
          }));
        }
      }
      flat.sort((a, b) => (b.score || 0) - (a.score || 0));
      S.candidates = flat;
    } catch (e) {
      S.scanError = String(e && e.message || e);
    }
    S.scanning = false;
    if (S.open && S.view === 'list') renderList();
  };
  const setPanelChildren = (...nodes) => {
    if (!S.panel) return;
    S.panel.replaceChildren(...nodes, ...(S.handles || []));
  };
  const renderList = () => {
    if (!S.panel) return;
    clearHighlight();
    S.els = {};
    const body = h('div', { class: 'body' });
    const bar = h('div', { class: 'bar' },
      h('div', { class: 'title', text: 'TableCopy' }),
      langBtn(),
      sizeBtn(),
      h('button', { class: 'icon-btn', title: TC.t('btn.refreshTitle'), text: TC.t('btn.refresh'), onclick: () => scan() }),
      h('button', { class: 'icon-btn', title: TC.t('btn.close'), text: '×', onclick: () => close() })
    );
    if (S.scanning) {
      body.append(h('div', { class: 'hint', text: TC.t('hint.scanning') }));
    } else if (S.scanError) {
      body.append(h('div', { class: 'err', text: TC.t('err.scanDetail', { msg: S.scanError }) }));
      body.append(h('button', { class: 'btn', text: TC.t('btn.retry'), onclick: () => scan() }));
    } else if (!S.candidates.length) {
      body.append(h('div', { class: 'hint', text: TC.t('hint.none') }));
    } else {
      if (S.merging && S.mergeState) {
        S.els.mergeHint = h('div', { class: 'hint merge-progress', text: TC.t('merge.running', { done: S.mergeState.done, total: S.mergeState.total, title: S.mergeState.title || '' }) });
        body.append(S.els.mergeHint);
      }
      for (const g of mergeGroups()) {
        const names = g.slice(0, 3).map((c) => c.title || TC.t('name.table')).join('、') + (g.length > 3 ? ' …' : '');
        body.append(h('div', { class: 'merge-bar' },
          h('button', { class: 'btn merge-btn', text: TC.t('btn.merge', { n: g.length }), disabled: S.merging, onclick: () => runMerge(g) }),
          h('span', { class: 'hint', text: names })
        ));
      }
      for (const c of S.candidates) {
        const badges = h('div', { class: 'badges' });
        if (c.kindLabel && c.kindLabel !== TC.t('kind.table')) badges.append(badge(c.kindLabel));
        if (c.paged) badges.append(badge(TC.t('badge.paged'), 'blue'));
        if (c.frameHidden) badges.append(badge(TC.t('badge.hiddenFrame'), 'orange'));
        if (c.hasControls) badges.append(badge(TC.t('badge.controls')));
        if (c.hasMerged) badges.append(badge(TC.t('badge.merged')));
        if (c.job && c.job.rows > 0) badges.append(badge(TC.t('badge.captured', { rows: c.job.rows }), 'green'));
        const parts = [TC.t('list.size', { rows: c.rows, cols: c.cols })];
        if (c.totalRows != null) parts.push(TC.t('list.total', { n: c.totalRows }));
        if (c.totalPages != null) parts.push(TC.t('list.pages', { n: c.totalPages }));
        parts.push(c.frameLabel);
        const item = h('div', {
          class: 'item', tabindex: '0', role: 'button',
          onclick: () => selectCandidate(c),
          onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectCandidate(c); } },
          onmouseenter: () => highlight(c),
          onmouseleave: () => clearHighlight()
        },
          h('div', { class: 'top' }, h('div', { class: 'name', text: c.title || TC.t('name.table'), title: c.title || '' }), badges),
          h('div', { class: 'meta', text: parts.join(' · ') })
        );
        const mini = miniTable(c.preview);
        if (mini) item.append(mini);
        body.append(item);
      }
    }
    setPanelChildren(bar, body);
  };
  const selectCandidate = async (c) => {
    clearHighlight();
    S.selected = c;
    S.view = 'detail';
    S.merged = null;
    S.detail = null;
    S.detailError = null;
    S.detailLoading = true;
    S.data = null;
    S.job = null;
    S.selectedCols = new Set();
    S.firstRowHeader = false;
    S.picking = false;
    S.els = {};
    renderDetail();
    await loadDetail();
  };
  const renderDetail = () => {
    if (!S.panel) return;
    const bar = h('div', { class: 'bar' },
      h('button', { class: 'icon-btn', title: TC.t('btn.back'), text: '←', onclick: () => { clearHighlight(); S.view = 'list'; scan(); } }),
      h('div', { class: 'title', text: S.selected ? S.selected.title : 'TableCopy' }),
      langBtn(),
      sizeBtn(),
      h('button', { class: 'icon-btn', title: TC.t('btn.close'), text: '×', onclick: () => close() })
    );
    const body = h('div', { class: 'body' });
    if (S.detailLoading) {
      body.append(h('div', { class: 'hint', text: TC.t('hint.loading') }));
      setPanelChildren(bar, body);
      return;
    }
    if (S.detailError) {
      body.append(h('div', { class: 'err', text: S.detailError }));
      body.append(h('button', { class: 'btn', text: TC.t('btn.retry'), onclick: () => loadDetail() }));
      setPanelChildren(bar, body);
      return;
    }
    if (!S.detail) { setPanelChildren(bar, body); return; }
    const meta = S.detail.meta;
    const els = S.els = {};
    els.meta = h('div', { class: 'meta' });
    body.append(els.meta);
    const colsWrap = h('div', { class: 'cols' });
    els.colsWrap = colsWrap;
    const head = h('div', { class: 'sec-head' }, TC.t('sec.columns'), h('span', { class: 'spacer' }),
      h('button', { class: 'link', text: TC.t('btn.all'), onclick: () => setAllCols(true) }),
      h('button', { class: 'link', text: TC.t('btn.none'), onclick: () => setAllCols(false) })
    );
    body.append(h('div', { class: 'section' }, head, colsWrap));
    if (meta.headerSource === 'none' || meta.headerSource === 'user-first') {
      els.firstRowCb = h('input', { class: 'first-row-cb', type: 'checkbox', onchange: () => onFirstRowChange() });
      els.firstRowCb.checked = !!S.firstRowHeader;
      body.append(h('label', { class: 'opt' }, els.firstRowCb, TC.t('opt.firstRow')));
    }
    els.preview = h('div', { class: 'preview' });
    body.append(h('div', { class: 'section preview-sec' }, h('div', { class: 'sec-head' }, TC.t('sec.preview')), els.preview));
    els.pagerTxt = h('span', { class: 'txt' });
    els.learnBtn = h('button', { class: 'link learn-btn', onclick: () => onLearnClick() });
    const pagerLine = h('div', { class: 'pager-line' }, els.pagerTxt, els.learnBtn);
    els.pagesInput = h('input', { class: 'pages-input', type: 'number', min: '1', step: '1', title: TC.t('pages.title') });
    els.pagesHint = h('span', { class: 'hint', style: 'padding:0' });
    els.startBtn = h('button', { class: 'btn primary start-btn', onclick: () => onStart() });
    els.stopBtn = h('button', { class: 'btn danger stop-btn', text: TC.t('btn.stop'), onclick: () => onStop() });
    els.resetBtn = h('button', { class: 'link reset-btn', text: TC.t('btn.reset'), onclick: () => onReset() });
    const ctrl = h('div', { class: 'pager-ctrl' },
      h('span', { text: TC.t('pages.label') }), els.pagesInput, h('span', { text: TC.t('pages.unit') }),
      els.startBtn, els.stopBtn, els.resetBtn, els.pagesHint
    );
    els.fill = h('div', { class: 'fill' });
    els.ptxt = h('div', { class: 'ptxt' });
    els.progress = h('div', { class: 'progress' }, h('div', { class: 'track' }, els.fill), els.ptxt);
    els.jobMsg = h('div', { class: 'job-msg' });
    body.append(h('div', { class: 'section' }, h('div', { class: 'sec-head' }, TC.t('sec.pager')), h('div', { class: 'pager-box' }, pagerLine, ctrl, els.progress, els.jobMsg)));
    els.exportInfo = h('div', { class: 'export-info' });
    els.copyBtn = h('button', { class: 'btn primary copy-btn', text: TC.t('btn.copy'), onclick: () => onCopy() });
    els.csvBtn = h('button', { class: 'btn csv-btn', text: TC.t('btn.csv'), onclick: () => onDownload() });
    els.links = h('input', { class: 'links-cb', type: 'checkbox', onchange: () => onLinksChange() });
    els.links.checked = !!S.withLinks;
    els.bom = h('input', { class: 'bom-cb', type: 'checkbox', onchange: () => onBomChange() });
    els.bom.checked = !!S.bom;
    els.toast = h('div', { class: 'toast' });
    body.append(h('div', { class: 'section' },
      h('div', { class: 'sec-head' }, TC.t('sec.output')),
      h('div', { class: 'export-box' },
        els.exportInfo,
        h('div', { class: 'export-row' }, els.copyBtn, els.csvBtn,
          h('label', { class: 'bom', title: TC.t('opt.linksTip') }, els.links, TC.t('opt.links')),
          h('label', { class: 'bom', title: TC.t('opt.bomTip') }, els.bom, TC.t('opt.bom'))),
        els.toast
      )
    ));
    setPanelChildren(bar, body);
    buildColChips();
    renderPreview();
    syncDetail();
  };
  const buildColChips = () => {
    const els = S.els;
    if (!els.colsWrap || !S.detail) return;
    els.colsWrap.replaceChildren();
    const flags = S.detail.meta.columnFlags || { selection: [], action: [] };
    S.detail.headers.forEach((name, i) => {
      const cb = h('input', { type: 'checkbox', onchange: () => { if (cb.checked) S.selectedCols.add(i); else S.selectedCols.delete(i); renderPreview(); syncDetail(); } });
      cb.checked = S.selectedCols.has(i);
      const isSel = (flags.selection || []).includes(i);
      const isAct = (flags.action || []).includes(i);
      const label = h('label', { class: 'col', title: name + (isSel ? TC.t('col.selTip') : isAct ? TC.t('col.actTip') : '') },
        cb, h('span', { text: name || ('Column' + (i + 1)) }));
      els.colsWrap.append(label);
    });
  };
  const setAllCols = (on) => {
    if (!S.detail) return;
    S.selectedCols = new Set();
    if (on) S.detail.headers.forEach((_, i) => S.selectedCols.add(i));
    buildColChips();
    renderPreview();
    syncDetail();
  };
  const onFirstRowChange = async () => {
    const val = S.els.firstRowCb ? S.els.firstRowCb.checked : false;
    if (S.job && S.job.rows > 0) {
      try { await rpc(S.selected.frameId, 'resetJob', { candidateId: S.selected.id }); } catch (e) {}
      S.job = null;
      S.data = null;
    }
    S.firstRowHeader = val;
    await loadDetail(true);
  };
  const onLinksChange = async () => {
    const val = S.els.links ? !!S.els.links.checked : false;
    if (S.job && S.job.rows > 0) {
      try { await rpc(S.selected.frameId, 'resetJob', { candidateId: S.selected.id }); } catch (e) {}
      S.job = null;
      S.data = null;
    }
    S.withLinks = val;
    await loadDetail();
  };
  const curOpts = () => ({ firstRowHeader: S.firstRowHeader, withLinks: S.withLinks });
  const loadDetail = async (keepCols) => {
    if (!S.selected) return;
    S.detailLoading = true;
    S.detailError = null;
    if (!keepCols) {
      S.detail = null;
      S.data = null;
      S.job = null;
      S.selectedCols = new Set();
      S.els = {};
    }
    renderDetail();
    try {
      const res = await rpc(S.selected.frameId, 'extract', { candidateId: S.selected.id, opts: curOpts() });
      S.detail = res;
      S.detailLoading = false;
      if (!keepCols) {
        const flags = res.meta.columnFlags || { selection: [], action: [] };
        const excluded = new Set([...(flags.selection || []), ...(flags.action || [])]);
        for (let i = 0; i < res.headers.length; i++) if (!excluded.has(i)) S.selectedCols.add(i);
        if (!S.selectedCols.size) for (let i = 0; i < res.headers.length; i++) S.selectedCols.add(i);
      } else {
        const valid = new Set();
        for (let i = 0; i < res.headers.length; i++) if (S.selectedCols.has(i)) valid.add(i);
        S.selectedCols = valid;
        if (!S.selectedCols.size) for (let i = 0; i < res.headers.length; i++) S.selectedCols.add(i);
      }
      S.data = { headers: res.headers, rows: res.rows, source: 'current' };
      S.job = res.meta.job || null;
      S.els = {};
      renderDetail();
      const pager = res.meta.pager || {};
      if (S.els.pagesInput) {
        if (pager.totalPages != null) S.els.pagesInput.value = String(pager.totalPages);
        else S.els.pagesInput.value = '';
      }
      if (S.job && S.job.rows > 0) await fetchJobData();
    } catch (e) {
      S.detailLoading = false;
      S.detailError = String(e && e.message || e);
      renderDetail();
    }
  };
  const refreshMeta = async () => {
    if (!S.selected || !S.detail) return;
    try {
      const res = await rpc(S.selected.frameId, 'extract', { candidateId: S.selected.id, opts: curOpts() });
      S.detail.meta = res.meta;
      syncDetail();
    } catch (e) {}
  };
  const fetchJobData = async () => {
    if (!S.selected) return;
    try {
      const res = await rpc(S.selected.frameId, 'getJob', { candidateId: S.selected.id });
      if (res && res.headers && res.headers.length) {
        S.data = { headers: res.headers, rows: res.rows, source: 'job' };
        if (res.summary) S.job = res.summary;
      }
      const ex = await rpc(S.selected.frameId, 'extract', { candidateId: S.selected.id, opts: curOpts() });
      if (ex && ex.meta) {
        S.detail.meta = ex.meta;
        if (ex.meta.job) S.job = ex.meta.job;
      }
    } catch (e) {}
    if (S.open && S.view === 'detail') {
      renderPreview();
      syncDetail();
    }
  };
  const renderPreview = () => {
    const els = S.els;
    if (!els.preview) return;
    els.preview.replaceChildren();
    if (!S.data || !S.data.rows) { els.preview.append(h('div', { class: 'hint', text: TC.t('preview.none') })); return; }
    const cols = [...S.selectedCols].filter((i) => i >= 0 && i < S.data.headers.length).sort((a, b) => a - b);
    if (!cols.length) { els.preview.append(h('div', { class: 'hint', text: TC.t('preview.noCols') })); return; }
    const table = h('table');
    const trh = h('tr');
    cols.forEach((i) => {
      const name = S.data.headers[i] || ('Column' + (i + 1));
      trh.append(h('th', { text: plainPreview(name), title: name }));
    });
    table.append(trh);
    const rows = S.data.rows.slice(0, 8);
    for (const r of rows) {
      const tr = h('tr');
      cols.forEach((i) => {
        const raw = r[i] == null ? '' : r[i];
        tr.append(h('td', { text: plainPreview(raw), title: raw }));
      });
      table.append(tr);
    }
    els.preview.append(table);
    if (S.data.rows.length > rows.length) {
      els.preview.append(h('div', { class: 'hint', text: TC.t('preview.more', { n: rows.length, total: S.data.rows.length }) }));
    }
  };
  const syncDetail = () => {
    if (S.view === 'merged') { syncMerged(); return; }
    const els = S.els;
    if (!els.meta || !S.detail || !S.selected) return;
    const meta = S.detail.meta;
    const pager = meta.pager || {};
    const c = S.selected;
    const parts = [TC.t('list.size', { rows: c.rows, cols: c.cols })];
    if (c.kindLabel && c.kindLabel !== TC.t('kind.table')) parts.push(c.kindLabel);
    if (meta.totalRows != null || pager.totalRows != null) parts.push(TC.t('list.total', { n: pager.totalRows != null ? pager.totalRows : meta.totalRows }));
    if (pager.totalPages != null) parts.push(TC.t('list.pages', { n: pager.totalPages }));
    parts.push(c.frameLabel);
    if (meta.frameHidden) parts.push(TC.t('badge.hiddenFrame'));
    els.meta.textContent = parts.join(' · ');
    if (S.picking) {
      els.pagerTxt.textContent = TC.t('pager.pickPrompt');
      els.learnBtn.textContent = TC.t('btn.cancelPick');
    } else if (pager.learned) {
      els.pagerTxt.textContent = TC.t('pager.line', { label: pager.label }) + (pager.totalPages != null ? TC.t('pager.totalPages', { n: pager.totalPages }) : '');
      els.learnBtn.textContent = TC.t('btn.relearn');
    } else if (pager.detected) {
      let lbl = pager.label || '';
      if (!lbl || lbl === '分页' || lbl === 'Pagination') lbl = pager.type === 'generic' ? TC.t('pager.generic') : (pager.type || TC.t('pager.detected'));
      let t = TC.t('pager.line', { label: lbl });
      if (pager.currentPage != null) t += pager.totalPages != null ? TC.t('pager.pageOf', { cur: pager.currentPage, total: pager.totalPages }) : TC.t('pager.page', { cur: pager.currentPage });
      if (pager.totalPages != null && pager.currentPage == null) t += TC.t('pager.totalPages', { n: pager.totalPages });
      if (pager.totalRows != null) t += TC.t('pager.totalRows', { n: pager.totalRows });
      els.pagerTxt.textContent = t;
      els.learnBtn.textContent = TC.t('btn.relearn');
    } else {
      els.pagerTxt.textContent = TC.t('pager.none');
      els.learnBtn.textContent = TC.t('btn.learn');
    }
    const job = S.job;
    const running = !!(job && job.running);
    const hasJobRows = !!(job && job.rows > 0);
    const hasNext = pager.hasNext !== false && (pager.detected || pager.hasNext);
    const canRun = !running && !!pager.detected && (!!pager.hasNext || (pager.hasNext === undefined && pager.detected));
    if (els.startBtn) {
      els.startBtn.style.display = running ? 'none' : '';
      let label = TC.t('btn.start');
      if (hasJobRows) label = (job.status === 'done' && job.reason === 'end') || !pager.hasNext ? TC.t('btn.atEnd') : TC.t('btn.continue');
      els.startBtn.textContent = label;
      els.startBtn.disabled = !canRun || (hasJobRows && !pager.hasNext);
    }
    if (els.stopBtn) els.stopBtn.style.display = running ? '' : 'none';
    if (els.resetBtn) els.resetBtn.style.display = hasJobRows && !running ? '' : 'none';
    if (els.pagesInput) {
      els.pagesInput.disabled = running;
      if (pager.totalPages != null) {
        els.pagesInput.max = String(pager.totalPages);
        els.pagesHint.textContent = TC.t('pages.hintAll', { n: pager.totalPages });
      } else {
        els.pagesInput.removeAttribute('max');
        els.pagesHint.textContent = TC.t('pages.hintBlank');
      }
      els.pagesInput.placeholder = pager.totalPages != null ? String(pager.totalPages) : TC.t('pages.all');
    }
    if (els.learnBtn) {
      els.learnBtn.disabled = running;
    }
    if (els.progress) els.progress.style.display = running ? '' : 'none';
    if (els.fill) {
      let pct = 10;
      if (running) {
        const limit = parseInt(els.pagesInput && els.pagesInput.value, 10);
        const denom = pager.totalPages || (Number.isFinite(limit) && limit > 0 ? limit : 0);
        if (denom > 0) pct = Math.max(3, Math.min(100, Math.round((job.pages || 0) / denom * 100)));
      }
      els.fill.style.width = pct + '%';
    }
    if (els.ptxt && running) els.ptxt.textContent = TC.t('progress.running', { rows: job.rows, pages: job.pages }) + (pager.totalPages != null ? TC.t('progress.of', { n: pager.totalPages }) : '');
    if (els.jobMsg) {
      let msg = '';
      let cls = 'job-msg';
      if (job && !running) {
        const v = { rows: job.rows, pages: job.pages };
        if (job.status === 'error') { msg = TC.t('job.error', { msg: job.message || job.reason || TC.t('err.unknown') }); cls += ' err'; }
        else if (job.reason === 'end') msg = TC.t('job.end', v);
        else if (job.reason === 'limit') {
          if (!pager.hasNext) msg = TC.t('job.limitDone', v);
          else { msg = TC.t('job.limit', v); cls += ' warn'; }
        }
        else if (job.reason === 'cancelled') { msg = TC.t('job.cancelled', v); cls += ' warn'; }
        else if (job.reason === 'nochange') { msg = TC.t('job.nochange', v); cls += ' warn'; }
        else if (job.reason === 'loop') {
          if (!pager.hasNext) msg = TC.t('job.loopEnd', v);
          else { msg = TC.t('job.loop', v); cls += ' warn'; }
        }
        else if (job.reason === 'empty') { msg = TC.t('job.empty', v); cls += ' warn'; }
        else if (job.status === 'done') msg = TC.t('job.done', v);
      }
      els.jobMsg.textContent = msg;
      els.jobMsg.className = cls;
    }
    if (els.exportInfo) {
      const cols = [...S.selectedCols].filter((i) => i >= 0 && i < S.data.headers.length).length;
      let t;
      if (running) t = TC.t('export.running');
      else if (S.data.source === 'job' || hasJobRows) t = TC.t('export.job', { rows: S.data.rows.length, pages: job ? job.pages : '', cols });
      else t = TC.t('export.current', { rows: S.data.rows.length, cols });
      els.exportInfo.textContent = t;
    }
    const canExport = !running && S.data && S.data.rows.length > 0 && S.selectedCols.size > 0;
    if (els.copyBtn) els.copyBtn.disabled = !canExport;
    if (els.csvBtn) els.csvBtn.disabled = !canExport;
    if (els.toast) {
      els.toast.textContent = S.toast;
      els.toast.className = 'toast' + (S.toastErr ? ' err' : '');
    }
  };
  const onLearnClick = async () => {
    if (!S.selected) return;
    if (S.picking) {
      try { await rpc(S.selected.frameId, 'cancelPick', {}); } catch (e) {}
      S.picking = false;
      syncDetail();
      return;
    }
    S.picking = true;
    syncDetail();
    rpc(S.selected.frameId, 'beginPick', { candidateId: S.selected.id }).catch(() => {});
  };
  const onStart = async () => {
    if (!S.selected) return;
    const raw = S.els.pagesInput ? S.els.pagesInput.value.trim() : '';
    let limit = null;
    if (raw !== '') {
      limit = parseInt(raw, 10);
      if (!Number.isFinite(limit) || limit < 1) { toast(TC.t('err.limitInvalid'), true); return; }
    }
    try {
      const res = await rpc(S.selected.frameId, 'startJob', { candidateId: S.selected.id, pageLimit: limit, firstRowHeader: S.firstRowHeader, withLinks: S.withLinks });
      if (res && res.summary) {
        S.job = res.summary;
        S.data = { headers: S.detail.headers, rows: S.detail.rows, source: 'current' };
        renderPreview();
        syncDetail();
      }
    } catch (e) {
      toast(TC.t('err.start', { msg: String(e && e.message || e) }), true);
    }
  };
  const onStop = async () => {
    if (!S.selected) return;
    try { await rpc(S.selected.frameId, 'stopJob', { candidateId: S.selected.id }); } catch (e) {}
  };
  const onReset = async () => {
    if (!S.selected) return;
    try {
      await rpc(S.selected.frameId, 'resetJob', { candidateId: S.selected.id });
      S.job = null;
      S.data = null;
      await loadDetail(true);
      if (S.els.pagesInput) {
        const pager = S.detail && S.detail.meta && S.detail.meta.pager || {};
        S.els.pagesInput.value = pager.totalPages != null ? String(pager.totalPages) : '';
      }
    } catch (e) { toast(String(e && e.message || e), true); }
  };
  const getMatrix = () => {
    const cols = [...S.selectedCols].filter((i) => i >= 0 && i < S.data.headers.length).sort((a, b) => a - b);
    const headers = cols.map((i) => S.data.headers[i]);
    const rows = S.data.rows.map((r) => cols.map((i) => (r[i] == null ? '' : r[i])));
    return { headers, rows };
  };
  const onCopy = async () => {
    if (!S.data || !S.data.rows.length) return;
    const { headers, rows } = getMatrix();
    if (!rows.length || !headers.length) return;
    const tsv = TC.toDelimited([headers, ...rows], '\t');
    const ok = await TC.copyText(tsv);
    toast(ok ? TC.t('toast.copied', { rows: rows.length, cols: headers.length }) : TC.t('err.copy'), !ok);
  };
  const onDownload = async () => {
    if (!S.data || !S.data.rows.length) return;
    const { headers, rows } = getMatrix();
    if (!rows.length || !headers.length) return;
    const bom = S.bom ? '\uFEFF' : '';
    const parts = TC.splitRows(headers, rows, 8 * 1024 * 1024);
    const base = TC.sanitizeFileName('tablecopy-' + location.hostname + '-' + ((S.selected && S.selected.title) || 'table') + '-' + TC.timestamp(), 80);
    for (let i = 0; i < parts.length; i++) {
      const csv = TC.toDelimited([parts[i].header, ...parts[i].rows], ',');
      const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = base + (parts.length > 1 ? '-part' + (i + 1) : '') + '.csv';
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 30000);
      if (i < parts.length - 1) await TC.sleep(250);
    }
    toast(TC.t('toast.csv', { n: parts.length, rows: rows.length }));
  };
  const onBomChange = () => {
    S.bom = S.els.bom ? !!S.els.bom.checked : true;
    try { ext.storage.local.set({ tcBom: S.bom }); } catch (e) {}
  };
  const mergeGroups = () => {
    const map = new Map();
    for (const c of S.candidates) {
      if (!c.headerSig || c.kind === 'list') continue;
      const sig = c.frameId + '|' + c.headerSig;
      const g = map.get(sig);
      if (g) g.push(c); else map.set(sig, [c]);
    }
    return [...map.values()].filter((g) => g.length >= 2);
  };
  const updateMergeHint = () => {
    if (S.els && S.els.mergeHint && S.mergeState) {
      S.els.mergeHint.textContent = TC.t('merge.running', { done: S.mergeState.done, total: S.mergeState.total, title: S.mergeState.title || '' });
    }
  };
  const syncMerged = () => {
    const els = S.els;
    if (!els.exportInfo || !S.merged || !S.data) return;
    const cols = [...S.selectedCols].filter((i) => i >= 0 && i < S.data.headers.length).length;
    els.exportInfo.textContent = TC.t('export.merge', { rows: S.data.rows.length, n: S.merged.count, cols });
    const canExport = S.data.rows.length > 0 && S.selectedCols.size > 0;
    if (els.copyBtn) els.copyBtn.disabled = !canExport;
    if (els.csvBtn) els.csvBtn.disabled = !canExport;
    if (els.toast) {
      els.toast.textContent = S.toast;
      els.toast.className = 'toast' + (S.toastErr ? ' err' : '');
    }
  };
  const renderMerged = () => {
    if (!S.panel || !S.merged) return;
    clearHighlight();
    const bar = h('div', { class: 'bar' },
      h('button', { class: 'icon-btn', title: TC.t('btn.back'), text: '←', onclick: () => { S.view = 'list'; S.merged = null; scan(); } }),
      h('div', { class: 'title', text: S.merged.title }),
      langBtn(),
      sizeBtn(),
      h('button', { class: 'icon-btn', title: TC.t('btn.close'), text: '×', onclick: () => close() })
    );
    const body = h('div', { class: 'body' });
    const els = S.els = {};
    els.meta = h('div', { class: 'meta', text: TC.t('merge.meta', { n: S.merged.count, rows: S.merged.rows.length }) });
    body.append(els.meta);
    els.colsWrap = h('div', { class: 'cols' });
    body.append(h('div', { class: 'section' },
      h('div', { class: 'sec-head' }, TC.t('sec.columns'), h('span', { class: 'spacer' }),
        h('button', { class: 'link', text: TC.t('btn.all'), onclick: () => setAllCols(true) }),
        h('button', { class: 'link', text: TC.t('btn.none'), onclick: () => setAllCols(false) })),
      els.colsWrap));
    els.preview = h('div', { class: 'preview' });
    body.append(h('div', { class: 'section preview-sec' }, h('div', { class: 'sec-head' }, TC.t('sec.preview')), els.preview));
    els.exportInfo = h('div', { class: 'export-info' });
    els.copyBtn = h('button', { class: 'btn primary copy-btn', text: TC.t('btn.copy'), onclick: () => onCopy() });
    els.csvBtn = h('button', { class: 'btn csv-btn', text: TC.t('btn.csv'), onclick: () => onDownload() });
    els.bom = h('input', { class: 'bom-cb', type: 'checkbox', onchange: () => onBomChange() });
    els.bom.checked = !!S.bom;
    els.toast = h('div', { class: 'toast' });
    body.append(h('div', { class: 'section' },
      h('div', { class: 'sec-head' }, TC.t('sec.output')),
      h('div', { class: 'export-box' },
        els.exportInfo,
        h('div', { class: 'export-row' }, els.copyBtn, els.csvBtn, h('label', { class: 'bom', title: TC.t('opt.bomTip') }, els.bom, TC.t('opt.bom'))),
        els.toast
      )));
    setPanelChildren(bar, body);
    buildColChips();
    renderPreview();
    syncMerged();
  };
  const runMerge = async (group) => {
    if (S.merging || !group || group.length < 2) return;
    S.merging = true;
    S.mergeState = { done: 0, total: group.length, title: group[0].title || '' };
    renderList();
    const blocks = [];
    let headers = null;
    let flags = null;
    let failed = 0;
    for (const c of group) {
      S.mergeState.title = c.title || '';
      updateMergeHint();
      try {
        await rpc(c.frameId, 'resetJob', { candidateId: c.id });
        const st = await rpc(c.frameId, 'startJob', { candidateId: c.id, pageLimit: null, firstRowHeader: false, withLinks: S.withLinks });
        if (!st || !st.ok) throw new Error((st && st.error) || TC.t('err.extract'));
        const t0 = Date.now();
        let res = null;
        while (Date.now() - t0 < 60000) {
          await TC.sleep(180);
          res = await rpc(c.frameId, 'getJob', { candidateId: c.id });
          if (!res || !res.summary || !res.summary.running) break;
          res = null;
        }
        if (!res) {
          try { await rpc(c.frameId, 'stopJob', { candidateId: c.id }); } catch (e) {}
          throw new Error(TC.t('err.comm'));
        }
        if (res.summary && res.summary.status === 'error') throw new Error(res.summary.message || res.summary.reason || TC.t('err.unknown'));
        if (!headers) {
          let ex = null;
          try { ex = await rpc(c.frameId, 'extract', { candidateId: c.id, opts: curOpts() }); } catch (e) {}
          headers = (res.headers && res.headers.length) ? res.headers.slice() : ((ex && ex.headers) || []).slice();
          flags = ex && ex.meta ? ex.meta.columnFlags : null;
        }
        blocks.push({ title: c.title || TC.t('name.table'), rows: res.rows || [] });
      } catch (e) {
        failed++;
      }
      S.mergeState.done++;
      updateMergeHint();
    }
    S.merging = false;
    S.mergeState = null;
    if (!headers || !headers.length || !blocks.length) {
      toast(TC.t('merge.fail', { msg: TC.t('err.extract') }), true);
      if (S.open && S.view === 'list') renderList();
      return;
    }
    const excluded = new Set([...((flags && flags.selection) || []), ...((flags && flags.action) || [])]);
    const keep = [];
    for (let i = 0; i < headers.length; i++) if (!excluded.has(i)) keep.push(i);
    const mHeaders = [TC.t('merge.source'), ...keep.map((i) => headers[i] == null ? '' : headers[i])];
    const mRows = [];
    for (const b of blocks) {
      for (const r of b.rows) mRows.push([b.title, ...keep.map((i) => (r[i] == null ? '' : r[i]))]);
    }
    S.toast = '';
    S.toastErr = false;
    if (failed) toast(TC.t('merge.partial', { n: failed }), true);
    S.merged = { title: TC.t('merge.title', { n: group.length }), count: group.length, headers: mHeaders, rows: mRows };
    S.selected = { title: S.merged.title, frameId: group[0].frameId, id: null, rows: mRows.length, cols: mHeaders.length, frameLabel: TC.t('frame.top'), kindLabel: '' };
    S.detail = { headers: mHeaders, rows: mRows, meta: { columnFlags: { selection: [], action: [] }, pager: {}, frameHidden: false } };
    S.data = { headers: mHeaders, rows: mRows, source: 'merge' };
    S.selectedCols = new Set(mHeaders.map((_, i) => i));
    S.job = null;
    S.view = 'merged';
    if (S.open) renderMerged();
  };
  const onEvent = async (p) => {
    if (!S.open || !p || !S.selected) return;
    if (p.frameId != null && p.frameId !== S.selected.frameId) return;
    if (p.kind === 'job') {
      if (p.candidateId !== S.selected.id) return;
      S.job = p.summary;
      if (p.summary && p.summary.running) {
        syncDetail();
      } else {
        await fetchJobData();
      }
    } else if (p.kind === 'picked') {
      if (p.candidateId !== S.selected.id) return;
      S.picking = false;
      await refreshMeta();
      toast(TC.t('toast.picked', { label: p.label || TC.t('toast.pickedDefault') }));
    } else if (p.kind === 'pickCancelled') {
      S.picking = false;
      syncDetail();
      toast(TC.t('toast.pickCancelled'));
    }
  };
  TC.panel = { toggle, open, close, onEvent };
  Object.defineProperty(TC.panel, 'host', { get: () => S.host });
  window.addEventListener('resize', () => { if (S.panel && S.size) applySize(); });
  ext.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'TC_EVENT' && msg.payload) onEvent(msg.payload);
  });
  try {
    ext.storage.local.get({ tcBom: true, tcLang: '', tcSize: null }).then((r) => {
      S.bom = !(r && r.tcBom === false);
      if (S.els.bom) S.els.bom.checked = S.bom;
      const sz = r && r.tcSize;
      if (sz && typeof sz === 'object') {
        if (sz.max) { S.maximized = true; S.size = { w: 0, h: 0, max: true }; }
        else if (sz.w || sz.h) { S.size = { w: Number(sz.w) || 0, h: Number(sz.h) || 0, max: false }; S.hadSize = true; }
        if (S.panel) { applySize(); syncSizeBtns(); }
      }
      if (r && (r.tcLang === 'zh' || r.tcLang === 'en') && r.tcLang !== TC.lang) {
        TC.setLang(r.tcLang);
        if (S.open) { if (S.view === 'list') scan(); else { S.detailLoading = true; renderDetail(); loadDetail(true); } }
      }
    }).catch(() => {});
  } catch (e) {}
})();
