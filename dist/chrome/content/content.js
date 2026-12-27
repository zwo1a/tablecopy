(() => {
  const TC = window.__TC;
  if (!TC || TC.__contentReady) return;
  TC.__contentReady = true;
  const ext = globalThis.browser || globalThis.chrome;
  TC.activeJob = null;
  let pickState = null;
  TC.jobSummary = (job) => job ? ({
    id: job.id,
    status: job.status,
    reason: job.reason || null,
    running: !!job.running,
    rows: job.rows.length,
    pages: job.pagesCollected,
    message: job.message || null,
    startedAt: job.startedAt || 0
  }) : null;
  TC.pageSig = (rows) => rows.map((r) => r.join('\u001f')).join('\u001e');
  TC.emitEvent = (payload) => {
    try {
      const p = ext.runtime.sendMessage({ type: 'TC_EVENT', payload });
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  };
  const emitJob = (info, job) => {
    TC.emitEvent({ kind: 'job', candidateId: info.id, frameLabel: TC.frameLabel(), summary: TC.jobSummary(job) });
  };
  const waitForChange = async (info, before, timeout, job) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (job.cancelled) return false;
      await TC.sleep(100);
      if (job.cancelled) return false;
      if (TC.quickSig(info) !== before) return true;
    }
    return false;
  };
  const isLoadingSnap = (snap) => {
    if (!snap || !snap.rows.length) return true;
    if (snap.rows.length <= 2) {
      const joined = snap.rows.map((r) => r.join(' ')).join(' ');
      if (/加载中|加载|loading|请稍候|处理中|正在加载|wait/i.test(joined)) return true;
    }
    return false;
  };
  const jobOpts = (job) => ({ firstRowHeader: job.firstRowHeader, withLinks: !!job.withLinks });
  const waitForRows = async (info, job, timeout) => {
    const t0 = Date.now();
    let lastSig = null;
    while (Date.now() - t0 < timeout) {
      if (job.cancelled) return;
      const snap = TC.extractTable(info, jobOpts(job));
      const ok = snap && snap.rows.length && !isLoadingSnap(snap);
      const sig = ok ? TC.quickSig(info) : null;
      if (ok && sig === lastSig) return;
      lastSig = sig;
      await TC.sleep(100);
    }
  };
  const tailOverlap = (prev, next) => {
    const max = Math.min(prev.length, next.length);
    const ps = prev.map((r) => r.join('\u001f'));
    const ns = next.map((r) => r.join('\u001f'));
    for (let k = max; k > 0; k--) {
      let ok = true;
      for (let i = 0; i < k; i++) {
        if (ns[i] !== ps[ps.length - k + i]) { ok = false; break; }
      }
      if (ok) return k;
    }
    return 0;
  };
  const adoptTable = (info, job, el) => {
    const old = info.el;
    if (old === el) return;
    if (TC.jobs.get(old) === job) TC.jobs.delete(old);
    info.el = el;
    TC.jobs.set(el, job);
    job.el = el;
  };
  const waitExpand = async (info, job, oldEl, pos, oldCount, timeout) => {
    const t0 = Date.now();
    let lastSig = null;
    while (Date.now() - t0 < timeout) {
      if (job.cancelled) return false;
      await TC.sleep(100);
      if (job.cancelled) return false;
      if (!info.el.isConnected) {
        const tables = document.querySelectorAll('table');
        const cand = pos >= 0 && pos < tables.length ? tables[pos] : null;
        if (!cand || cand === oldEl) { lastSig = null; continue; }
        adoptTable(info, job, cand);
      }
      const snap = TC.extractTable(info, jobOpts(job));
      if (!snap || snap.rows.length <= oldCount) { lastSig = null; continue; }
      const sig = TC.quickSig(info);
      if (sig === lastSig) return true;
      lastSig = sig;
    }
    return false;
  };
  const runJob = async (info, job, pageLimit) => {
    let pagesThisRun = 0;
    let firstPage = true;
    let guard = 0;
    const finish = (status, reason, message) => {
      job.status = status;
      job.reason = reason || null;
      job.message = message || null;
      job.running = false;
    };
    try {
      while (!job.cancelled) {
        if (++guard > 2000) { finish('error', 'guard', TC.t('err.guard')); break; }
        const snap = TC.extractTable(info, jobOpts(job));
        if (!snap) { finish('error', 'extract', TC.t('err.extract')); break; }
        if (isLoadingSnap(snap)) {
          await waitForRows(info, job, 2000);
          if (job.cancelled) { finish('stopped', 'cancelled'); break; }
          continue;
        }
        if (!job.headers) job.headers = snap.headers;
        if (!snap.rows.length && job.rows.length) { finish('done', 'empty', TC.t('err.empty')); break; }
        const sig = TC.pageSig(snap.rows);
        if (job.expanding) {
          job.expanding = false;
          const extra = snap.rows.slice(tailOverlap(job.rows, snap.rows));
          if (!extra.length) { finish('done', 'nochange', TC.t('err.nochange')); break; }
          for (const r of extra) job.rows.push(r);
          job.pageSigs.add(sig);
          job.pagesCollected++;
          pagesThisRun++;
          firstPage = false;
          emitJob(info, job);
          if (pageLimit != null && pagesThisRun >= pageLimit) { finish('done', 'limit'); break; }
        } else {
          const already = job.pageSigs.has(sig);
          const resumedSkip = firstPage && already && job.rows.length > 0;
          if (already && !resumedSkip) {
            finish('done', 'loop', TC.t('err.loop'));
            break;
          }
          if (!already) {
            job.pageSigs.add(sig);
            for (const r of snap.rows) job.rows.push(r);
            job.pagesCollected++;
          }
          if (!resumedSkip) pagesThisRun++;
          firstPage = false;
          emitJob(info, job);
          if (pageLimit != null && pagesThisRun >= pageLimit) { finish('done', 'limit'); break; }
        }
        const next = TC.findNext(info);
        if (!next || !next.el) { finish('done', 'end'); break; }
        if (next.disabled) { finish('done', 'end'); break; }
        if (next.type === 'expand') {
          const oldEl = info.el;
          const oldCount = snap.rows.length;
          const pos = [...document.querySelectorAll('table')].indexOf(oldEl);
          TC.clickEl(next.el);
          const changed = await waitExpand(info, job, oldEl, pos, oldCount, 6000);
          if (job.cancelled) { finish('stopped', 'cancelled'); break; }
          if (!changed) { finish('done', 'nochange', TC.t('err.nochange')); break; }
          job.expanding = true;
          await waitForRows(info, job, 1500);
          continue;
        }
        const before = TC.quickSig(info);
        TC.clickEl(next.el);
        const changed = await waitForChange(info, before, 6000, job);
        if (job.cancelled) { finish('stopped', 'cancelled'); break; }
        if (!changed) { finish('done', 'nochange', TC.t('err.nochange')); break; }
        await TC.sleep(60);
        await waitForRows(info, job, 1500);
      }
      if (job.running && job.cancelled) finish('stopped', 'cancelled');
      if (job.running) finish('done', job.reason || 'end');
    } catch (e) {
      finish('error', 'exception', String(e && e.message || e));
    } finally {
      job.running = false;
      emitJob(info, job);
      if (TC.activeJob === job) TC.activeJob = null;
    }
  };
  TC.startJob = (candidateId, opts) => {
    const info = TC.candidates.get(candidateId);
    if (!info) return { ok: false, error: TC.t('err.stale') };
    if (TC.activeJob && TC.activeJob.running) return { ok: false, error: TC.t('err.busy') };
    const el = info.el;
    const jkey = info.jobKey || el;
    let job = TC.jobs.get(jkey);
    if (opts && opts.reset && job) {
      if (job.running) return { ok: false, error: TC.t('err.runningReset') };
      job = null;
    }
    if (!job) {
      job = { id: TC.uuid(), el, headers: null, rows: [], pageSigs: new Set(), pagesCollected: 0, status: 'idle', reason: null, message: null, running: false, cancelled: false, startedAt: 0, firstRowHeader: null, withLinks: false, expanding: false };
      TC.jobs.set(jkey, job);
    }
    if (job.running) return { ok: false, error: TC.t('err.running') };
    if (opts && opts.firstRowHeader !== undefined) job.firstRowHeader = opts.firstRowHeader;
    if (opts && opts.withLinks !== undefined) job.withLinks = !!opts.withLinks;
    const limit = opts && opts.pageLimit != null && opts.pageLimit !== '' ? Math.floor(Number(opts.pageLimit)) : null;
    const pageLimit = Number.isFinite(limit) && limit > 0 ? limit : null;
    job.cancelled = false;
    job.running = true;
    job.status = 'running';
    job.reason = null;
    job.message = null;
    job.startedAt = Date.now();
    TC.activeJob = job;
    runJob(info, job, pageLimit);
    return { ok: true, summary: TC.jobSummary(job) };
  };
  TC.stopJob = (candidateId) => {
    const info = TC.candidates.get(candidateId);
    const job = info && TC.jobs.get(info.jobKey || info.el);
    if (job && job.running) {
      job.cancelled = true;
      return { ok: true };
    }
    return { ok: true, running: false };
  };
  TC.resetJob = (candidateId) => {
    const info = TC.candidates.get(candidateId);
    if (!info) return { ok: false, error: TC.t('err.stale') };
    const jkey = info.jobKey || info.el;
    const job = TC.jobs.get(jkey);
    if (job && job.running) return { ok: false, error: TC.t('err.runningReset') };
    TC.jobs.delete(jkey);
    return { ok: true };
  };
  TC.getJob = (candidateId) => {
    const info = TC.candidates.get(candidateId);
    if (!info) return { ok: false, error: TC.t('err.stale') };
    const job = TC.jobs.get(info.jobKey || info.el);
    if (!job) return { ok: true, headers: [], rows: [], summary: null };
    let headers = job.headers;
    if (!headers) {
      const snap = TC.extractTable(info, jobOpts(job));
      headers = snap ? snap.headers : [];
    }
    const cols = headers.length;
    const rows = job.rows.map((r) => {
      if (r.length === cols) return r;
      const o = r.slice(0, cols);
      while (o.length < cols) o.push('');
      return o;
    });
    return { ok: true, headers, rows, summary: TC.jobSummary(job) };
  };
  TC.cssPath = (el) => {
    if (!el || el.nodeType !== 1) return '';
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && parts.length < 8) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        const id = window.CSS && CSS.escape ? CSS.escape(cur.id) : cur.id.replace(/[^\w-]/g, '\\$&');
        part += '#' + id;
        parts.unshift(part);
        break;
      }
      const parent = cur.parentElement;
      if (parent) {
        const sibs = [...parent.children].filter((c) => c.tagName === cur.tagName);
        if (sibs.length > 1) part += ':nth-of-type(' + (sibs.indexOf(cur) + 1) + ')';
      }
      parts.unshift(part);
      cur = parent;
    }
    return parts.join(' > ');
  };
  TC.cancelPick = () => {
    if (pickState && pickState.finish) pickState.finish({ cancelled: true });
    return { ok: true };
  };
  TC.beginPick = (candidateId) => {
    const info = TC.candidates.get(candidateId);
    if (!info) return { ok: false, error: TC.t('err.stale') };
    if (pickState) TC.cancelPick();
    return new Promise((resolve) => {
      const state = { candidateId, done: false };
      pickState = state;
      const cleanup = () => {
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('keydown', onKey, true);
        if (pickState === state) pickState = null;
      };
      const finish = (result) => {
        if (state.done) return;
        state.done = true;
        cleanup();
        TC.emitEvent({
          kind: result.cancelled ? 'pickCancelled' : 'picked',
          candidateId,
          label: result.label || '',
          selector: result.selector || ''
        });
        resolve({ ok: true });
      };
      state.finish = finish;
      const isPanel = (e) => TC.panel && TC.panel.host && e.composedPath && e.composedPath().includes(TC.panel.host);
      const onClick = (e) => {
        if (e.button != null && e.button !== 0) return;
        if (isPanel(e)) return;
        const path = e.composedPath ? e.composedPath() : [];
        const raw = path.find((n) => n && n.nodeType === 1 && n.matches && n.matches('a, button, [role="button"], li, input[type="button"], input[type="submit"]')) || e.target;
        if (!raw || raw.nodeType !== 1) return;
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        let clickable = TC.clickableOf(raw);
        if (!clickable || clickable.nodeType !== 1) clickable = raw;
        const label = TC.truncate(TC.norm(clickable.innerText || clickable.getAttribute('aria-label') || clickable.title || clickable.value || TC.t('next.default')), 30);
        const selector = TC.cssPath(clickable);
        TC.learnedNextByEl.set(info.el, { el: clickable, selector, label });
        finish({ label, selector });
      };
      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          finish({ cancelled: true });
        }
      };
      document.addEventListener('click', onClick, true);
      document.addEventListener('keydown', onKey, true);
    });
  };
  const methods = {
    extract: (a) => TC.extractForPanel(a),
    highlight: (a) => {
      const info = TC.candidates.get(a.candidateId);
      if (!info) return { shown: false };
      return { shown: TC.highlight(info.el), hidden: TC.frameInfo().hidden };
    },
    clearHighlight: () => { TC.clearHighlight(); return { shown: false }; },
    startJob: (a) => TC.startJob(a.candidateId, a),
    stopJob: (a) => TC.stopJob(a.candidateId),
    resetJob: (a) => TC.resetJob(a.candidateId),
    getJob: (a) => TC.getJob(a.candidateId),
    beginPick: (a) => TC.beginPick(a.candidateId),
    cancelPick: () => TC.cancelPick()
  };
  ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== 'TC_CALL') return;
    const fn = methods[msg.method];
    if (!fn) { sendResponse({ error: 'unknown method' }); return; }
    Promise.resolve()
      .then(() => fn(msg.args || {}))
      .then((r) => sendResponse(r))
      .catch((e) => sendResponse({ error: String(e && e.message || e) }));
    return true;
  });
  if (window === window.top) {
    ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg && msg.type === 'TC_TOGGLE_PANEL') {
        if (TC.panel) TC.panel.toggle();
        sendResponse({ ok: true });
      }
    });
    window.addEventListener('message', (e) => {
      if (e.source === window && e.data === 'tablecopy:toggle' && TC.panel) TC.panel.toggle();
    });
  }
})();
