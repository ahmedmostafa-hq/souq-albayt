// طبقة الداتا + الدخول: Supabase لو متظبط، وإلا وضع تجريبي محلي على المتصفح.
import { supabaseConfig } from './supabase-config.js?v=9';
import { generateBarcode } from './barcode.js?v=9';

// الاسم قديم للأمانة مع باقي الملفات: معناه "فيه سيرفر حقيقي"
export const usingFirebase = !!(supabaseConfig && supabaseConfig.url && supabaseConfig.anonKey);
export const usingLive = usingFirebase;

const LS = 'souq_v2';
const SESSION = 'souq_session';
const SKEY = 'souq_sb_session';
const SB = supabaseConfig;

export const ROLES = { admin: 'مدير', sales: 'كاشير', inventory: 'جرد', customer: 'عميل' };
export const roleHome = (role) =>
  role === 'customer' ? 'store.html' : 'panel.html#' + (role === 'sales' ? 'pos' : role === 'inventory' ? 'inventory' : 'dashboard');

/* ------------------------------ demo seed ------------------------------ */
const SEED = [
  ['أرز مصري فاخر', 'بقالة', 32, 24, 40, 'كيلو', true],
  ['سكر أبيض', 'بقالة', 28, 22, 60, 'كيلو', true],
  ['زيت عباد الشمس 1 لتر', 'بقالة', 65, 54, 35, 'لتر', false],
  ['مكرونة اسباجتي 400 جم', 'بقالة', 12, 9, 80, 'باكت', false],
  ['شاي العروسة 100 فتلة', 'بقالة', 45, 38, 25, 'علبة', false],
  ['نسكافيه جولد 100 جم', 'بقالة', 95, 82, 18, 'برطمان', false],
  ['فول مدمس 400 جم', 'بقالة', 15, 11, 70, 'علبة', false],
  ['تمر سيوي', 'بقالة', 70, 58, 22, 'كيلو', true],
  ['لبن جهينة', 'ألبان', 38, 32, 45, 'لتر', true],
  ['جبنة بيضاء', 'ألبان', 55, 46, 30, 'كيلو', true],
  ['زبادي طبيعي 170 جم', 'ألبان', 9, 7, 90, 'علبة', false],
  ['بيض بلدي 30 بيضة', 'ألبان', 165, 145, 20, 'طبق', false],
  ['خبز فينو 5 قطع', 'مخبوزات', 5, 3, 120, 'كيس', false],
  ['توست أبيض 600 جم', 'مخبوزات', 25, 19, 35, 'كيس', false],
  ['مياه معدنية 1.5 لتر', 'مشروبات', 6, 4, 150, 'زجاجة', false],
  ['عصير جوافة 1 لتر', 'مشروبات', 20, 15, 40, 'كرتونة', false],
  ['بيبسي 1 لتر', 'مشروبات', 18, 14, 60, 'زجاجة', false],
  ['شيبسي كبير', 'سناكس', 25, 19, 70, 'كيس', false],
  ['بسكويت شاي', 'سناكس', 12, 8, 85, 'باكت', false],
  ['صابون سائل 750 مل', 'عناية', 45, 36, 25, 'زجاجة', false],
  ['معجون أسنان 100 مل', 'عناية', 40, 31, 30, 'أنبوب', false],
  ['مناديل ورقية 200 منديل', 'عناية', 60, 48, 20, 'علبة', false],
  ['بطاريات AA عدد 4', 'مستلزمات', 30, 22, 40, 'باكت', false],
  ['طماطم', 'خضار وفاكهة', 18, 12, 50, 'كيلو', true],
  ['بطاطس', 'خضار وفاكهة', 15, 10, 55, 'كيلو', true],
  ['موز', 'خضار وفاكهة', 30, 22, 30, 'كيلو', true],
  ['تفاح أحمر', 'خضار وفاكهة', 60, 48, 25, 'كيلو', true],
  ['فراخ كاملة', 'لحوم', 110, 95, 18, 'كيلو', true],
  ['لانشون', 'لحوم', 140, 118, 12, 'كيلو', true],
  ['لحمة بقري', 'لحوم', 380, 340, 10, 'كيلو', true]
];
const SEED_CARTONS = { 'أرز مصري فاخر': 10, 'سكر أبيض': 10, 'مياه معدنية 1.5 لتر': 12, 'بيبسي 1 لتر': 12, 'شيبسي كبير': 24, 'لبن جهينة': 12, 'مكرونة اسباجتي 400 جم': 20 };

function seedProducts() {
  return SEED.map((s, i) => ({
    id: 'p' + (i + 1), name: s[0], category: s[1], price: s[2], cost: s[3], stock: s[4],
    unit: s[5], byWeight: s[6], barcode: '20010000' + String(1000 + i), active: true, createdAt: Date.now(),
    unitsPerCarton: SEED_CARTONS[s[0]] || 0, cartonBarcode: SEED_CARTONS[s[0]] ? '20010000' + String(1000 + i) + 'C' : ''
  }));
}

const defaultSettings = () => ({
  storeName: 'سوق البيت', tagline: 'بقالة وسوبر ماركت — توصيل لحد باب البيت',
  phone: '', address: 'القاهرة، مصر', currency: 'ج.م', taxRate: 0,
  deliveryFee: 15, freeDeliveryOver: 300, lowStockThreshold: 10,
  transferNumber: '01124680211'
});
export const DEFAULT_TRANSFER_NUMBER = '01124680211';

const DEMO_USERS = [
  { uid: 'u-admin', name: 'مدير المتجر', email: 'admin@demo', password: 'admin123', role: 'admin' },
  { uid: 'u-sales', name: 'محمد الكاشير', email: 'sales@demo', password: 'sales123', role: 'sales' },
  { uid: 'u-stock', name: 'علي الجرد', email: 'stock@demo', password: 'stock123', role: 'inventory' },
  { uid: 'u-cust', name: 'عميل تجريبي', email: 'customer@demo', password: 'customer123', role: 'customer' }
];
export const DEMO_ACCOUNTS = usingFirebase ? [] : DEMO_USERS.map(u => ({ email: u.email, password: u.password, role: u.role }));

function lsRead() {
  const raw = localStorage.getItem(LS);
  if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  const d = { users: DEMO_USERS.slice(), products: seedProducts(), orders: [], returns: [], settings: defaultSettings(), counter: { orders: 1000, returns: 0 } };
  localStorage.setItem(LS, JSON.stringify(d));
  return d;
}
const lsWrite = (d) => localStorage.setItem(LS, JSON.stringify(d));

/* ------------------------------ supabase plumbing ------------------------------ */
function loadSession() { try { return JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return null; } }
function saveSession(s) { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); }

let session = usingFirebase ? loadSession() : null;

const arError = (d) => {
  const m = String((d && (d.message || d.error_description || d.msg || d.error)) || '');
  if (/invalid login credentials/i.test(m)) return 'الإيميل أو الباسورد غلط';
  if (/already registered|already exists/i.test(m)) return 'الإيميل مستخدم قبل كده';
  if (/password should be at least/i.test(m)) return 'الباسورد قصير — 6 حروف على الأقل';
  if (/email not confirmed/i.test(m)) return 'الحساب محتاج تأكيد الإيميل';
  if (/permission denied|row-level security/i.test(m)) return 'الحساب ده مش مسموح له بالعملية دي';
  if (/duplicate key/i.test(m)) return 'البيانات مكررة';
  return m || 'حصلت مشكلة، حاول تاني';
};

async function authPost(path, body) {
  const res = await fetch(SB.url + '/auth/v1/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SB.anonKey, Authorization: 'Bearer ' + SB.anonKey },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(arError(data));
  return data;
}

async function adopt(d) {
  session = {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: Date.now() + Number(d.expires_in || 3600) * 1000,
    user: session && session.user ? session.user : (d.user ? { id: d.user.id, email: d.user.email } : null)
  };
  saveSession(session);
}

async function token() {
  if (!session) return null;
  if (session.expires_at && Date.now() > session.expires_at - 60000 && session.refresh_token) {
    try { await adopt(await authPost('token?grant_type=refresh_token', { refresh_token: session.refresh_token })); }
    catch (e) { saveSession(null); session = null; }
  }
  return session ? session.access_token : null;
}

async function rest(path, { method = 'GET', body, prefer, headers } = {}) {
  const t = await token();
  const h = { apikey: SB.anonKey, 'Content-Type': 'application/json' };
  if (t) h.Authorization = 'Bearer ' + t;
  if (prefer) h.Prefer = prefer;
  if (headers) Object.assign(h, headers);
  const res = await fetch(SB.url + '/rest/v1/' + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  if (res.status === 204) return null;
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!res.ok) throw new Error(arError(data));
  return data;
}

const num = (v) => (v === null || v === undefined ? 0 : Number(v));
const rowToProduct = (r) => ({
  id: r.id, name: r.name, category: r.category, price: num(r.price), cost: num(r.cost), stock: num(r.stock),
  unit: r.unit, byWeight: !!r.by_weight, barcode: r.barcode || '', cartonBarcode: r.carton_barcode || '',
  unitsPerCarton: num(r.units_per_carton), active: r.active !== false, createdAt: r.created_at ? Date.parse(r.created_at) : Date.now()
});
const productToRow = (p) => ({
  name: p.name, category: p.category || 'عام', price: num(p.price), cost: num(p.cost), stock: num(p.stock),
  unit: p.unit || 'قطعة', by_weight: !!p.byWeight, barcode: p.barcode || generateBarcode(),
  carton_barcode: p.cartonBarcode || null, units_per_carton: Number(p.unitsPerCarton) || 0, active: p.active !== false
});
const rowToOrder = (r) => ({
  id: r.id, code: r.code, customerUid: r.customer_uid || '', customerName: r.customer_name || '',
  phone: r.phone || '', address: r.address || '', note: r.note || '',
  subtotal: num(r.subtotal), delivery: num(r.delivery), total: num(r.total),
  payment: r.payment || 'cash', channel: r.channel, status: r.status,
  paymentStatus: r.payment_status || 'cod', receiptUrl: r.receipt_url || '',
  cashierUid: r.cashier_uid || '', cashierName: r.cashier_name || '',
  createdAt: r.created_at ? Date.parse(r.created_at) : Date.now(),
  items: (r.sale_items || []).map(i => ({ productId: i.product_id, name: i.name, price: num(i.price), qty: num(i.qty), unit: i.unit }))
});
const rowToReturn = (r) => ({
  id: r.id, code: r.code, orderCode: r.sale_code || '', total: num(r.total), reason: r.reason || '',
  byName: r.by_name || '', createdAt: r.created_at ? Date.parse(r.created_at) : Date.now(),
  items: (r.return_items || []).map(i => ({ productId: i.product_id, name: i.name, price: num(i.price), qty: num(i.qty) }))
});

async function profileOf(user) {
  let rows = await rest('profiles?select=*&id=eq.' + user.id);
  if (!rows || !rows.length) {
    await new Promise(r => setTimeout(r, 900));
    rows = await rest('profiles?select=*&id=eq.' + user.id);
  }
  const p = (rows && rows[0]) || {};
  return { uid: user.id, email: user.email, name: p.name || user.email, role: p.role || 'customer' };
}

/* ------------------------------ auth ------------------------------ */
export async function signIn(email, password) {
  email = String(email || '').trim().toLowerCase();
  if (!usingFirebase) {
    const d = lsRead();
    const u = d.users.find(x => x.email.toLowerCase() === email && x.password === password);
    if (!u) throw new Error('الإيميل أو الباسورد غلط');
    const profile = { uid: u.uid, email: u.email, name: u.name, role: u.role };
    localStorage.setItem(SESSION, JSON.stringify(profile));
    return profile;
  }
  const d = await authPost('token?grant_type=password', { email, password });
  saveSession(null);
  session = null;
  await adopt(d);
  const profile = await profileOf({ id: d.user.id, email: d.user.email });
  session.user = { id: profile.uid, email: profile.email };
  saveSession(session);
  return profile;
}

export async function registerCustomer({ name, email, password }) {
  email = String(email || '').trim().toLowerCase();
  if (!usingFirebase) {
    const d = lsRead();
    if (d.users.some(u => u.email.toLowerCase() === email)) throw new Error('الإيميل مستخدم قبل كده');
    const u = { uid: 'u' + Date.now(), name, email, password, role: 'customer' };
    d.users.push(u);
    lsWrite(d);
    const profile = { uid: u.uid, email, name, role: 'customer' };
    localStorage.setItem(SESSION, JSON.stringify(profile));
    return profile;
  }
  const d = await authPost('signup', { email, password, data: { name } });
  if (!d.access_token) throw new Error('الحساب اتعمل — بس محتاج تأكيد الإيميل قبل الدخول');
  saveSession(null);
  session = null;
  await adopt(d);
  const profile = await profileOf({ id: d.user.id, email: d.user.email });
  session.user = { id: profile.uid, email: profile.email };
  saveSession(session);
  return profile;
}

export async function signOut() {
  localStorage.removeItem(SESSION);
  if (!usingFirebase) return;
  try { const t = await token(); if (t) await fetch(SB.url + '/auth/v1/logout', { method: 'POST', headers: { apikey: SB.anonKey, Authorization: 'Bearer ' + t } }); } catch (e) {}
  saveSession(null);
  session = null;
}

export async function currentProfile() {
  if (!usingFirebase) {
    const raw = localStorage.getItem(SESSION);
    return raw ? JSON.parse(raw) : null;
  }
  const t = await token();
  if (!t) return null;
  try {
    const res = await fetch(SB.url + '/auth/v1/user', { headers: { apikey: SB.anonKey, Authorization: 'Bearer ' + t } });
    if (!res.ok) { saveSession(null); session = null; return null; }
    const u = await res.json();
    const profile = await profileOf({ id: u.id, email: u.email });
    session.user = { id: profile.uid, email: profile.email };
    saveSession(session);
    return profile;
  } catch (e) { return null; }
}

/* ------------------------------ products ------------------------------ */
export async function listProducts({ activeOnly = false } = {}) {
  if (!usingFirebase) {
    const d = lsRead();
    return d.products.filter(p => !activeOnly || p.active !== false).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  }
  let path = 'products?select=*&order=name.asc';
  if (activeOnly) path += '&active=eq.true';
  const rows = await rest(path);
  return (rows || []).map(rowToProduct);
}

export async function saveProduct(p) {
  const row = productToRow(p);
  if (!usingFirebase) {
    const data = {
      name: row.name, category: row.category, price: row.price, cost: row.cost, stock: row.stock, unit: row.unit,
      byWeight: row.by_weight, barcode: row.barcode, active: row.active,
      unitsPerCarton: row.units_per_carton, cartonBarcode: row.carton_barcode || (row.units_per_carton > 0 ? row.barcode + 'C' : '')
    };
    const d = lsRead();
    if (p.id) {
      const i = d.products.findIndex(x => x.id === p.id);
      if (i > -1) d.products[i] = { ...d.products[i], ...data };
    } else {
      d.products.push({ id: 'p' + Date.now(), createdAt: Date.now(), ...data });
    }
    lsWrite(d);
    return data.barcode;
  }
  if (row.units_per_carton > 0 && !row.carton_barcode) row.carton_barcode = row.barcode + 'C';
  if (p.id) await rest('products?id=eq.' + p.id, { method: 'PATCH', body: row, prefer: 'return=minimal' });
  else await rest('products', { method: 'POST', body: row, prefer: 'return=minimal' });
  return row.barcode;
}

export async function deleteProduct(id) {
  if (!usingFirebase) {
    const d = lsRead(); d.products = d.products.filter(p => p.id !== id); lsWrite(d); return true;
  }
  await rest('products?id=eq.' + id, { method: 'DELETE', prefer: 'return=minimal' });
  return true;
}

export async function adjustStock(id, delta) {
  if (!usingFirebase) {
    const d = lsRead();
    const p = d.products.find(x => x.id === id);
    if (!p) return false;
    p.stock = Math.max(0, Math.round((Number(p.stock) + Number(delta)) * 1000) / 1000);
    lsWrite(d);
    return true;
  }
  const rows = await rest('products?select=stock&id=eq.' + id);
  if (!rows || !rows.length) throw new Error('المنتج مش موجود');
  const next = Math.max(0, Math.round((num(rows[0].stock) + Number(delta)) * 1000) / 1000);
  await rest('products?id=eq.' + id, { method: 'PATCH', body: { stock: next }, prefer: 'return=minimal' });
  return true;
}

/* ------------------------------ orders / sales ------------------------------ */
export async function placeOrder(order) {
  const items = order.items.map(i => ({
    productId: i.productId, name: i.name, price: Number(i.price),
    qty: Math.round(Number(i.qty) * 1000) / 1000, unit: i.unit || 'قطعة'
  }));
  const subtotal = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
  const settings = await getSettings();
  const delivery = order.channel === 'pos' ? 0 : (subtotal >= (settings.freeDeliveryOver || 0) ? 0 : Number(settings.deliveryFee || 0));

  if (!usingFirebase) {
    const d = lsRead();
    d.counter.orders += 1;
    const doc = {
      code: '', customerUid: order.customerUid || '', customerName: order.customerName || (order.channel === 'pos' ? 'عميل المحل' : 'عميل'),
      phone: order.phone || '', address: order.address || '', note: order.note || '', items, subtotal, delivery,
      total: subtotal + delivery, payment: order.payment || 'cash', channel: order.channel || 'online',
      status: order.status || (order.channel === 'pos' ? 'delivered' : 'new'),
      cashierUid: order.cashierUid || '', cashierName: order.cashierName || '', createdAt: Date.now()
    };
    doc.code = (doc.channel === 'pos' ? 'S-' : 'ORD-') + d.counter.orders;
    for (const it of items) {
      const p = d.products.find(x => x.id === it.productId);
      if (p) p.stock = Math.max(0, Math.round((Number(p.stock) - it.qty) * 1000) / 1000);
    }
    d.orders.unshift({ id: doc.code, ...doc });
    lsWrite(d);
    return doc.code;
  }

  const code = await rest('rpc/place_sale', {
    method: 'POST',
    body: {
      p_items: items, p_channel: order.channel || 'online', p_payment: order.payment || 'cash',
      p_customer_name: order.customerName || (order.channel === 'pos' ? 'عميل المحل' : 'عميل'),
      p_phone: order.phone || '', p_address: order.address || '', p_note: order.note || '', p_delivery: delivery
    }
  });
  return typeof code === 'string' ? code : (code && code.place_sale) || String(code);
}

export async function listOrders() {
  if (!usingFirebase) return lsRead().orders;
  const rows = await rest('sales?select=*,sale_items(*)&order=created_at.desc&limit=500');
  return (rows || []).map(rowToOrder);
}

export async function listMyOrders(uid) {
  if (!usingFirebase) return lsRead().orders.filter(o => o.customerUid === uid);
  const rows = await rest('sales?select=*,sale_items(*)&customer_uid=eq.' + uid + '&order=created_at.desc&limit=100');
  return (rows || []).map(rowToOrder);
}

export async function updateOrderStatus(id, status) {
  if (!usingFirebase) {
    const d = lsRead();
    const o = d.orders.find(x => x.id === id || x.code === id);
    if (o) o.status = status;
    lsWrite(d);
    return true;
  }
  await rest('sales?id=eq.' + id, { method: 'PATCH', body: { status }, prefer: 'return=minimal' });
  return true;
}

/* ------------------------------ returns ------------------------------ */
export async function createReturn({ order, items, reason, by }) {
  const list = items.map(i => ({ productId: i.productId, name: i.name, price: Number(i.price), qty: Number(i.qty) }));
  if (!usingFirebase) {
    const d = lsRead();
    d.counter.returns += 1;
    const rec = {
      code: 'RET-' + d.counter.returns, orderCode: order.code, orderId: order.id || order.code,
      items: list, total: Math.round(list.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100,
      reason: reason || '', byUid: by.uid, byName: by.name, createdAt: Date.now()
    };
    for (const it of list) {
      const p = d.products.find(x => x.id === it.productId);
      if (p) p.stock = Math.round((Number(p.stock) + it.qty) * 1000) / 1000;
    }
    const o = d.orders.find(x => x.id === order.id || x.code === order.code);
    if (o) o.status = 'returned';
    d.returns.unshift({ id: rec.code, ...rec });
    lsWrite(d);
    return rec.code;
  }
  const code = await rest('rpc/create_return', { method: 'POST', body: { p_sale_id: order.id, p_items: list, p_reason: reason || '' } });
  return typeof code === 'string' ? code : (code && code.create_return) || 'RET';
}

export async function listReturns() {
  if (!usingFirebase) return lsRead().returns;
  const rows = await rest('returns?select=*,return_items(*)&order=created_at.desc&limit=200');
  return (rows || []).map(rowToReturn);
}

/* ------------------------------ users ------------------------------ */
export async function listUsers() {
  if (!usingFirebase) return lsRead().users.map(({ password, ...u }) => u);
  const rows = await rest('profiles?select=*&order=created_at.asc');
  return (rows || []).map(r => ({ uid: r.id, name: r.name, email: r.email, role: r.role }));
}

export async function createStaff({ name, email, password, role }) {
  email = String(email || '').trim().toLowerCase();
  if (!usingFirebase) {
    const d = lsRead();
    if (d.users.some(u => u.email.toLowerCase() === email)) throw new Error('الإيميل مستخدم بالفعل');
    d.users.push({ uid: 'u' + Date.now(), name, email, password, role });
    lsWrite(d);
    return true;
  }
  // بنعمل الحساب من غير ما نلمس جلسة المدير الحالية
  const d = await authPost('signup', { email, password, data: { name } });
  const uid = (d.user && d.user.id) || d.id;
  if (!uid) throw new Error('الحساب اتعمل بس مش ظاهر — جرّب تاني');
  await rest('profiles?id=eq.' + uid, { method: 'PATCH', body: { name, role }, prefer: 'return=minimal' });
  return true;
}

export async function setUserRole(uid, role) {
  if (!usingFirebase) {
    const d = lsRead();
    const u = d.users.find(x => x.uid === uid);
    if (u) u.role = role;
    lsWrite(d);
    return true;
  }
  await rest('profiles?id=eq.' + uid, { method: 'PATCH', body: { role }, prefer: 'return=minimal' });
  return true;
}

/* ------------------------------ settings ------------------------------ */
export async function getSettings() {
  if (!usingFirebase) return { ...defaultSettings(), ...lsRead().settings };
  const rows = await rest('settings?select=*&id=eq.store');
  const r = (rows && rows[0]) || {};
  return {
    ...defaultSettings(),
    storeName: r.store_name || defaultSettings().storeName,
    tagline: r.tagline || defaultSettings().tagline,
    phone: r.phone || '', address: r.address || defaultSettings().address,
    currency: r.currency || 'ج.م', taxRate: num(r.tax_rate),
    deliveryFee: num(r.delivery_fee), freeDeliveryOver: num(r.free_delivery_over),
    lowStockThreshold: num(r.low_stock_threshold),
    transferNumber: r.transfer_number || DEFAULT_TRANSFER_NUMBER
  };
}

export async function saveSettings(s) {
  if (!usingFirebase) {
    const d = lsRead(); d.settings = { ...d.settings, ...s }; lsWrite(d); return true;
  }
  const row = {
    store_name: s.storeName, tagline: s.tagline, phone: s.phone, address: s.address, currency: s.currency,
    tax_rate: num(s.taxRate), delivery_fee: num(s.deliveryFee), free_delivery_over: num(s.freeDeliveryOver),
    low_stock_threshold: num(s.lowStockThreshold),
    transfer_number: (s.transferNumber || DEFAULT_TRANSFER_NUMBER)
  };
  Object.keys(row).forEach(k => row[k] === undefined && delete row[k]);
  await rest('settings?id=eq.store', { method: 'PATCH', body: row, prefer: 'return=minimal' });
  return true;
}

export const SEED_PRODUCTS = () => SEED.map(s => ({
  name: s[0], category: s[1], price: s[2], cost: s[3], stock: s[4], unit: s[5], byWeight: s[6], barcode: '', active: true,
  unitsPerCarton: SEED_CARTONS[s[0]] || 0
}));

export { defaultSettings, generateBarcode };


/* ------------------------------ الدفع بالتحويل (إنستاباي / محفظة) ------------------------------ */
export const PAY_LABELS = { cash: 'كاش عند الاستلام', instapay: 'إنستاباي / تحويل' };
export const PAY_STATUS_LABELS = {
  cod: 'الدفع عند الاستلام',
  pending_transfer: 'بانتظار تأكيد التحويل',
  confirmed: 'تم تأكيد التحويل'
};

export async function uploadReceipt(file, uid) {
  if (!usingFirebase) return '';
  const t = await token();
  const ext = (String(file.name || '').split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const path = (uid || 'guest') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
  const res = await fetch(SB.url + '/storage/v1/object/receipts/' + path, {
    method: 'POST',
    headers: {
      apikey: SB.anonKey,
      Authorization: 'Bearer ' + (t || SB.anonKey),
      'Content-Type': file.type || 'image/jpeg',
      'x-upsert': 'true'
    },
    body: file
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(arError(d) || 'الصورة مش اترفعت');
  }
  return SB.url + '/storage/v1/object/public/receipts/' + path;
}

export async function attachReceipt(code, url) {
  if (!usingFirebase) return true;
  await rest('rpc/attach_receipt', { method: 'POST', body: { p_code: code, p_url: url } });
  return true;
}

export async function updatePaymentStatus(id, paymentStatus) {
  if (!usingFirebase) {
    const d = lsRead();
    const o = d.orders.find(x => x.id === id || x.code === id);
    if (o) o.paymentStatus = paymentStatus;
    lsWrite(d);
    return true;
  }
  await rest('sales?id=eq.' + id, { method: 'PATCH', body: { payment_status: paymentStatus }, prefer: 'return=minimal' });
  return true;
}

/* ------------------------------ الاقتراحات ------------------------------ */
export async function listSuggestions() {
  if (!usingFirebase) return [];
  const rows = await rest('suggestions?select=*&seen_at=is.null&order=created_at.desc');
  return rows || [];
}

export async function markSuggestionSeen(id) {
  if (!usingFirebase) return;
  await rest('suggestions?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH', body: { seen_at: new Date().toISOString() }, prefer: 'return=minimal'
  });
}

export async function purgeSeenSuggestions() {
  if (!usingFirebase) return;
  const cut = new Date(Date.now() - 2 * 86400000).toISOString();
  await rest('suggestions?seen_at=lt.' + encodeURIComponent(cut), { method: 'DELETE', prefer: 'return=minimal' });
}

export async function addSuggestion(s) {
  if (!usingFirebase) return;
  await rest('suggestions', { method: 'POST', body: s, prefer: 'return=minimal' });
}
