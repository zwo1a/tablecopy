(() => {
  const TC = window.__TC;
  if (!TC || TC.formatReady) return;
  TC.formatReady = true;
  TC.quoteField = (value, delim) => {
    const s = value == null ? '' : String(value);
    if (s.includes('"') || s.includes(delim) || /[\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  TC.toDelimited = (matrix, delim) => matrix.map((row) => row.map((c) => TC.quoteField(c, delim)).join(delim)).join('\r\n');
  TC.splitRows = (header, rows, maxBytes) => {
    const limit = maxBytes || 8 * 1024 * 1024;
    const enc = new TextEncoder();
    const headLine = TC.toDelimited([header], ',');
    const headBytes = enc.encode(headLine + '\r\n').length;
    const parts = [];
    let cur = [];
    let bytes = headBytes;
    for (const row of rows) {
      const line = TC.toDelimited([row], ',');
      const n = enc.encode(line + '\r\n').length;
      if (cur.length && bytes + n > limit) {
        parts.push({ header, rows: cur });
        cur = [];
        bytes = headBytes;
      }
      cur.push(row);
      bytes += n;
    }
    if (cur.length || !parts.length) parts.push({ header, rows: cur });
    return parts;
  };
  TC.sanitizeFileName = (s, maxLen) => {
    let out = String(s == null ? '' : s).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim();
    out = out.replace(/^\.+/, '');
    return TC.truncate(out || 'table', maxLen || 60);
  };
  TC.timestamp = (d) => {
    const p = (n) => String(n).padStart(2, '0');
    const x = d || new Date();
    return x.getFullYear() + p(x.getMonth() + 1) + p(x.getDate()) + '-' + p(x.getHours()) + p(x.getMinutes()) + p(x.getSeconds());
  };
})();
