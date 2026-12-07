// باركود Code39 — بيرسم SVG يتطبع وبيتقرأ بالسكانر
const CODE39 = {
  '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw',
  '5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn',
  'A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn',
  'F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn',
  'K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn',
  'P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn',
  'U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn',
  'Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn'
};

export function barcodeSVG(code, { height = 60, narrow = 2, showText = true } = {}) {
  const text = String(code || '').toUpperCase();
  const chars = ('*' + text + '*').split('');
  let x = 0;
  const rects = [];
  for (const ch of chars) {
    const pattern = CODE39[ch] || CODE39['-'];
    for (let i = 0; i < pattern.length; i++) {
      const w = pattern[i] === 'w' ? narrow * 3 : narrow;
      if (i % 2 === 0) rects.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#000"/>`);
      x += w;
    }
    x += narrow; // المسافة بين الحروف
  }
  const width = x;
  const label = showText
    ? `<text x="${width / 2}" y="${height + 16}" text-anchor="middle" font-family="monospace" font-size="14" fill="#000">${text}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + (showText ? 22 : 0)}" width="100%" preserveAspectRatio="xMidYMid meet">${rects.join('')}${label}</svg>`;
}

// EAN-13 صناعي بأول 3 أرقام 200 (نطاق داخلي) + رقم تحقق
export function generateBarcode() {
  const body = '200' + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 10));
  const digits = body.split('').map(Number);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += digits[i] * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return body + check;
}

export function printLabel(code, name = '', price = '') {
  const w = window.open('', '_blank', 'width=420,height=320');
  if (!w) return false;
  w.document.write(`<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>${code}</title>
  <style>body{font-family:Tahoma,Arial,sans-serif;text-align:center;padding:10px}
  .name{font-size:14px;margin-bottom:4px}.price{font-size:16px;font-weight:bold;margin-top:4px}
  svg{max-width:100%}</style></head><body>
  <div class="name">${name}</div>
  ${barcodeSVG(code, { height: 70 })}
  <div class="price">${price}</div>
  </body></html>`);
  w.document.close();
  setTimeout(() => { try { w.focus(); w.print(); } catch (e) {} }, 400);
  return true;
}
