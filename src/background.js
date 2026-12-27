const ext = globalThis.browser || globalThis.chrome;
const CONTENT_FILES = ['content/util.js', 'content/i18n.js', 'content/format.js', 'content/extract.js', 'content/panel.js', 'content/content.js'];
async function scanTab(tabId, scanId) {
  const run = (allFrames) => ext.scripting.executeScript({
    target: { tabId, allFrames },
    func: (sid) => {
      try {
        return window.__TC && window.__TC.scan ? window.__TC.scan(sid) : null;
      } catch (e) {
        return { error: String(e && e.message || e) };
      }
    },
    args: [scanId]
  });
  const runSafe = async (allFrames) => {
    try { return await run(allFrames); } catch (e) { return null; }
  };
  let usedAll = true;
  let res = await runSafe(true);
  if (!res) { usedAll = false; res = (await runSafe(false)) || []; }
  const missing = !res.length || res.some((r) => !r || r.result == null);
  if (missing) {
    try { await ext.scripting.executeScript({ target: { tabId, allFrames: usedAll }, files: CONTENT_FILES }); } catch (e) {
      try { await ext.scripting.executeScript({ target: { tabId, allFrames: false }, files: CONTENT_FILES }); } catch (e2) {}
    }
    let again = await runSafe(usedAll);
    if (!again) { usedAll = false; again = await runSafe(false); }
    res = again || [];
  }
  return res
    .filter((r) => r && r.result && !r.result.error)
    .map((r) => Object.assign({ frameId: r.frameId }, r.result));
}
ext.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;
  const tabId = sender.tab && sender.tab.id;
  if (msg.type === 'TC_RPC') {
    if (tabId == null) { sendResponse({ ok: false, error: 'no tab' }); return; }
    ext.tabs.sendMessage(tabId, { type: 'TC_CALL', method: msg.method, args: msg.args || {} }, { frameId: msg.frameId || 0 })
      .then((r) => sendResponse({ ok: true, result: r }))
      .catch((e) => sendResponse({ ok: false, error: String(e && e.message || e) }));
    return true;
  }
  if (msg.type === 'TC_EVENT') {
    if (tabId == null) return;
    const payload = Object.assign({ frameId: sender.frameId }, msg.payload || {});
    ext.tabs.sendMessage(tabId, { type: 'TC_EVENT', payload }, { frameId: 0 }).catch(() => {});
    return;
  }
  if (msg.type === 'TC_SCAN') {
    if (tabId == null) { sendResponse({ ok: false, error: 'no tab' }); return; }
    scanTab(tabId, msg.scanId)
      .then((frames) => sendResponse({ ok: true, frames }))
      .catch((e) => sendResponse({ ok: false, error: String(e && e.message || e) }));
    return true;
  }
});
ext.action.onClicked.addListener(async (tab) => {
  if (!tab || tab.id == null) return;
  try {
    await ext.tabs.sendMessage(tab.id, { type: 'TC_TOGGLE_PANEL' }, { frameId: 0 });
  } catch (e) {
    try {
      await ext.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: CONTENT_FILES });
      await ext.tabs.sendMessage(tab.id, { type: 'TC_TOGGLE_PANEL' }, { frameId: 0 });
    } catch (e2) {}
  }
});
