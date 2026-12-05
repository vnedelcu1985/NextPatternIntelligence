/* Next Pattern Intelligence · a blank canvas as a PDF, ready to print.
   NPIPdf.canvas(template) downloads one 11 × 17 in (tabloid) landscape page. It is drawn as vectors,
   so it stays sharp when printed "fit to page" on 8.5 × 11 in (letter).
   Contents: the canvas's name, its fields with their questions, the colour key and the Next Pattern Intelligence name.
   No libraries: the PDF is written by hand with the two built-in fonts (Helvetica and Helvetica Bold). */
(function () {
  const PW = 1224, PH = 792, M = 36;                // points: 17 × 11 in, half-inch margins
  const TONE = { '': [1, 1, 1], t1: [0.953, 0.969, 0.969], t2: [0.984, 0.965, 0.925], t3: [0.957, 0.945, 0.973], t4: [0.973, 0.945, 0.933] };
  const NOTE = { c1: '#FFF1B8', c2: '#F8D3C6', c3: '#CFE8EA', c4: '#D9E3EE', c5: '#E8E2F2' };
  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  const f = v => (Math.round(v * 100) / 100).toString();
  // text in the PDF's own encoding (WinAnsi): curly quotes and dashes have their own codes; other characters become '?'
  const WIN = { '‘': 145, '’': 146, '“': 147, '”': 148, '–': 150, '—': 151, '…': 133, '•': 149, 'é': 233, 'è': 232, 'à': 224, 'ç': 231, 'ô': 244, 'É': 201, '×': 215 };
  const enc = s => [...String(s)].map(ch => { const c = ch.charCodeAt(0); if (ch === '(' || ch === ')' || ch === '\\') return '\\' + ch; if (c >= 32 && c < 127) return ch; const w = WIN[ch]; return w ? '\\' + w.toString(8).padStart(3, '0') : '?'; }).join('');
  // rough Helvetica widths (em): good enough to wrap a question inside its field
  const wid = (s, size, bold) => [...String(s)].reduce((a, ch) => a + (/[il.,'’:;|!]/.test(ch) ? .28 : /[mwMW]/.test(ch) ? .83 : /[A-Z]/.test(ch) ? .68 : ch === ' ' ? .28 : /[ft]/.test(ch) ? .32 : .54) * (bold ? 1.05 : 1), 0) * size;
  const wrap = (s, size, maxW, bold) => { const out = []; let line = ''; String(s).split(/\s+/).forEach(w => { const t = line ? line + ' ' + w : w; if (wid(t, size, bold) > maxW && line) { out.push(line); line = w; } else line = t; }); if (line) out.push(line); return out; };

  function canvas(T) {
    const ops = [];
    const text = (x, y, s, size, bold, col) => ops.push(`BT /${bold ? 'F2' : 'F1'} ${f(size)} Tf ${col || '0.149 0.149 0.149'} rg ${f(x)} ${f(y)} Td (${enc(s)}) Tj ET`);
    const rrect = (x, y, w, h, r) => { const k = .5523 * r; return `${f(x + r)} ${f(y)} m ${f(x + w - r)} ${f(y)} l ${f(x + w - r + k)} ${f(y)} ${f(x + w)} ${f(y + r - k)} ${f(x + w)} ${f(y + r)} c ${f(x + w)} ${f(y + h - r)} l ${f(x + w)} ${f(y + h - r + k)} ${f(x + w - r + k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} c ${f(x + r)} ${f(y + h)} l ${f(x + r - k)} ${f(y + h)} ${f(x)} ${f(y + h - r + k)} ${f(x)} ${f(y + h - r)} c ${f(x)} ${f(y + r)} l ${f(x)} ${f(y + r - k)} ${f(x + r - k)} ${f(y)} ${f(x + r)} ${f(y)} c h`; };
    // header: the name on the left, the key on the right
    const name = T.name || 'Canvas';
    text(M, PH - M - 22, name, 24, true);
    text(M, PH - M - 40, 'Next Pattern Intelligence  ·  by Next Pattern Intel  ·  nextpatternintelligence.com', 9.5, false, '0.357 0.384 0.439');
    if (T.legend) { let x = PW - M; Object.entries(T.legend).reverse().forEach(([k, v]) => { const w = wid(v, 10.5) + 26; x -= w;
      ops.push(`${rgb(NOTE[k] || '#FFF1B8')} rg 0.6 0.6 0.6 RG 0.6 w ${rrect(x, PH - M - 30, 14, 14, 2)} B`); text(x + 19, PH - M - 26, v, 10.5, true); x -= 10; });
      text(PW - M - wid('Colour key', 8.5, true), PH - M - 10, 'Colour key', 8.5, true, '0.62 0.318 0.224'); }
    // the board, scaled to the space under the header
    const top = PH - M - 56, bw = PW - 2 * M, bh = top - M - 14, sc = Math.min(bw / T.w, bh / T.h), ox = M + (bw - T.w * sc) / 2, oy = M + 14;
    const X = x => ox + x * sc, Y = y => oy + (T.h - y) * sc;
    (T.zones || []).forEach(z => {
      ops.push(`${(TONE[z.tone] || TONE['']).map(v => v.toFixed(3)).join(' ')} rg 0.149 0.149 0.149 RG 1.4 w`);
      if (z.pts) ops.push(z.pts.map((p, i) => `${f(X(p[0]))} ${f(Y(p[1]))} ${i ? 'l' : 'm'}`).join(' ') + ' h B');
      else ops.push(rrect(X(z.x), Y(z.y + z.h), z.w * sc, z.h * sc, Math.min(10, (z.r ?? 14) * sc)) + ' B');
      const L = z.label || { x: z.x + 18, y: z.y + 14, w: z.w - 36 }, lw = L.w * sc, cx = L.align === 'c';
      const nSize = Math.max(10, Math.min(16, lw / 9)), qSize = Math.max(7.5, Math.min(10.5, nSize * .66));
      let y = Y(L.y) - nSize - 2;
      wrap(z.n, nSize, lw, true).slice(0, 2).forEach(l => { text(cx ? X(L.x) + (lw - wid(l, nSize, true)) / 2 : X(L.x), y, l, nSize, true); y -= nSize * 1.15; });
      y -= 2;
      if (z.q) wrap(z.q, qSize, lw).slice(0, 4).forEach(l => { text(cx ? X(L.x) + (lw - wid(l, qSize)) / 2 : X(L.x), y, l, qSize, false, '0.357 0.384 0.439'); y -= qSize * 1.25; });
    });
    if (!(T.zones || []).length) ops.push(`0.149 0.149 0.149 RG 1.4 w ${rrect(ox, oy, T.w * sc, T.h * sc, 10)} S`);
    text(M, M - 14, 'Print on 11 × 17 in (tabloid), landscape. On letter paper, choose “Fit to page”.', 8, false, '0.357 0.384 0.439');
    const stream = ops.join('\n');
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Title (${enc(name)}) /Creator (Next Pattern Intelligence) >>`];
    let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const off = [];
    objs.forEach((o, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${x}\n%%EOF`;
    const bytes = Uint8Array.from(pdf, ch => ch.charCodeAt(0) & 255);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), a = document.createElement('a');
    a.href = url; a.download = name.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, ' ') + ' (11x17).pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    return bytes;
  }
  window.NPIPdf = { canvas };
})();
