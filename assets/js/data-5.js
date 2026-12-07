// نسخة 5: نفس طبقة الداتا + قائمة الأصناف المقترحة (للموظفين فقط — السياسة في الداتابيز)
export * from './data-4.js';
import { supabaseConfig } from './supabase-config.js?v=9';

const SKEY5 = 'souq_sb_session';
const token5 = () => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SKEY5) || 'null'); } catch (e) {}
  const t = s && s.access_token;
  if (!t) throw new Error('لازم تسجل دخول الأول');
  return t;
};
async function sb(path, opts = {}) {
  const res = await fetch(supabaseConfig.url + '/rest/v1/' + path, {
    method: opts.method || 'GET',
    headers: {
      apikey: supabaseConfig.anonKey,
      Authorization: 'Bearer ' + token5(),
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=minimal'
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!res.ok) throw new Error((data && (data.message || data.hint)) || 'مشكلة في الاتصال');
  return data;
}

export async function listStarterItems() {
  const rows = await sb('starter_items?select=*&order=sort.asc,name.asc');
  return rows || [];
}

export async function deleteStarterItem(id) {
  await sb('starter_items?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  return true;
}
