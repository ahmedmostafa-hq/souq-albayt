// نسخة 4: نفس طبقة الداتا + مسح صورة التحويل (للموظفين فقط — السياسة في الداتابيز)
export * from './data-supabase-3.js';
import { supabaseConfig } from './supabase-config.js?v=9';

const SKEY4 = 'souq_sb_session';

export async function deleteReceiptImage(url) {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SKEY4) || 'null'); } catch (e) {}
  const t = s && s.access_token;
  if (!t) throw new Error('لازم تسجل دخول الأول');
  const mark = '/object/public/receipts/';
  const i = String(url || '').indexOf(mark);
  const name = i >= 0 ? String(url).slice(i + mark.length) : '';
  if (!name) throw new Error('رابط الصورة غير معروف');
  const res = await fetch(supabaseConfig.url + '/storage/v1/object/receipts/' + encodeURIComponent(name), {
    method: 'DELETE',
    headers: { apikey: supabaseConfig.anonKey, Authorization: 'Bearer ' + t }
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.message || 'الصورة مش اتمسحت');
  }
  try {
    await fetch(supabaseConfig.url + '/rest/v1/sales?receipt_url=eq.' + encodeURIComponent(url), {
      method: 'PATCH',
      headers: { apikey: supabaseConfig.anonKey, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ receipt_url: null })
    });
  } catch (e) {}
  return true;
}
