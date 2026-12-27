(() => {
  if (window.__TC_LOADED) return;
  window.__TC_LOADED = true;
  const TC = window.__TC = window.__TC || {};
  TC.uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'tc-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  TC.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  TC.norm = (s) => (s == null ? '' : String(s)).replace(/\u00a0/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  TC.truncate = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  TC.isVisible = (el) => {
    if (!el || !el.isConnected) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  TC.frameInfo = () => {
    let hidden = false;
    if (window !== window.top) {
      try {
        const fe = window.frameElement;
        if (fe) {
          const cs = getComputedStyle(fe);
          const r = fe.getBoundingClientRect();
          hidden = cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0;
        }
      } catch (e) {}
    }
    return { hidden };
  };
  TC.frameLabel = () => {
    if (window === window.top) return TC.t('frame.top');
    try {
      const fe = window.frameElement;
      if (fe) {
        const id = fe.id ? '#' + fe.id : '';
        const name = fe.getAttribute('name') ? '[' + fe.getAttribute('name') + ']' : '';
        const title = fe.getAttribute('title') ? ' ' + fe.getAttribute('title') : '';
        if (id || name || title) return 'iframe' + id + name + title;
      }
    } catch (e) {}
    const p = location.pathname.split('/').filter(Boolean).pop() || location.hostname;
    return 'iframe ' + TC.truncate(p, 32);
  };
  TC.quickSig = (info) => {
    if (info && info.kind === 'list' && TC.listQuickSig) return TC.listQuickSig(info);
    const el = info.el;
    try {
      const tb = el.tBodies && el.tBodies[0];
      const body = tb ? (tb.innerText || tb.textContent || '') : (el.innerText || el.textContent || '');
      let page = '';
      const root = info.pagerRoot || el.closest('.dataTables_wrapper, .bootstrap-table, .layui-table-view, .datagrid-wrap');
      if (root) {
        const a = root.querySelector('.paginate_button.active, .paginate_button.current, .page-item.active, .layui-laypage-curr, .pagination-active, .active');
        if (a) page = TC.norm(a.innerText || a.textContent || '');
      }
      return page + '|' + (tb ? tb.rows.length : 0) + '|' + body.slice(0, 3000);
    } catch (e) {
      return '';
    }
  };
  TC.copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
    (document.body || document.documentElement).appendChild(ta);
    let ok = false;
    try {
      ta.select();
      ta.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
    } catch (e) { ok = false; }
    ta.remove();
    return ok;
  };
  let hlEl = null;
  let hlTarget = null;
  const placeHl = () => {
    if (!hlEl || !hlTarget) return;
    const r = hlTarget.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) { hlEl.style.display = 'none'; return; }
    hlEl.style.display = 'block';
    hlEl.style.left = Math.max(0, r.left) + 'px';
    hlEl.style.top = Math.max(0, r.top) + 'px';
    hlEl.style.width = r.width + 'px';
    hlEl.style.height = r.height + 'px';
  };
  TC.highlight = (el) => {
    if (!el) return false;
    if (!hlEl) {
      hlEl = document.createElement('div');
      hlEl.setAttribute('aria-hidden', 'true');
      hlEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #2563eb;background:rgba(37,99,235,.08);box-sizing:border-box;border-radius:2px;';
      (document.documentElement || document.body).appendChild(hlEl);
      window.addEventListener('scroll', placeHl, true);
      window.addEventListener('resize', placeHl, true);
    }
    hlTarget = el;
    placeHl();
    return hlEl.style.display !== 'none';
  };
  TC.clearHighlight = () => {
    if (hlEl) {
      hlEl.remove();
      hlEl = null;
      window.removeEventListener('scroll', placeHl, true);
      window.removeEventListener('resize', placeHl, true);
    }
    hlTarget = null;
    return true;
  };
})();
