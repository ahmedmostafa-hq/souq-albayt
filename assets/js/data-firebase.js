// طبقة الداتا + الدخول: Firebase لو متظبط، وإلا وضع تجريبي محلي على المتصفح.
import { firebaseConfig } from './firebase-config.js?v=7';
import { generateBarcode } from './barcode.js?v=7';

export const usingFirebase = !!firebaseConfig.apiKey;
const LS = 'souq_v2';
const SESSION = 'souq_session';

export const ROLES = { admin: 'مدير', sales: 'كاشير', inventory: 'جرد', customer: 'عميل' };
export const roleHome = (role) =>
  role === 'customer' ? 'store.html' : 'panel.html#' + (role === 'sales' ? 'pos' : role === 'inventory' ? 'inventory' : 'dashboard');

let FB = null;
async function fb() {
  if (!usingFirebase) return null;
  if (FB) return FB;
  const [appMod, authMod, fsMod] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js')
  ]);
  const app = appMod.initializeApp(firebaseConfig);
  FB = { app, auth: authMod.getAuth(app), db: fsMod.getFirestore(app), authMod, fsMod };
  return FB;
}

/* ------------------------------ seed ------------------------------ */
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
  ['لحمة بقري', 'لحوم', 380, 340, 10, 'كيلو', true],
  ['سمك بلطي', 'لحوم', 90, 74, 15, 'كيلو', true]
];

function seedProducts() {
  return SEED.map((s, i) => ({
    id: 'p' + (i + 1), name: s[0], category: s[1], price: s[2], cost: s[3], stock: s[4],
    unit: s[5], byWeight: s[6], barcode: '20010000' + String(1000 + i), active: true, createdAt: Date.now()
  }));
}

const defaultSettings = () => ({
  storeName: 'سوق البيت', tagline: 'بقالة وسوبر ماركت — توصيل لحد باب البيت',
  phone: '', address: 'القاهرة، مصر', currency: 'ج.م', taxRate: 0,
  deliveryFee: 15, freeDeliveryOver: 300, lowStockThreshold: 10
});

const DEMO_USERS = [
  { uid: 'u-admin', name: 'مدير المتجر', email: 'admin@demo', password: 'admin123', role: 'admin' },
  { uid: 'u-sales', name: 'محمد الكاشير', email: 'sales@demo', password: 'sales123', role: 'sales' },
  { uid: 'u-stock', name: 'علي الجرد', email: 'stock@demo', password: 'stock123', role: 'inventory' },
  { uid: 'u-cust', name: 'عميل تجريبي', email: 'customer@demo', password: 'customer123', role: 'customer' }
];
export const DEMO_ACCOUNTS = DEMO_USERS.map(u => ({ email: u.email, password: u.password, role: u.role }));

function lsRead() {
  const raw = localStorage.getItem(LS);
  if (raw) { try { return JSON.parse(raw); } catch (e) {} }
  const d = { users: DEMO_USERS.slice(), products: seedProducts(), orders: [], returns: [], settings: defaultSettings(), counter: { orders: 1000, returns: 0 } };
  localStorage.setItem(LS, JSON.stringify(d));
  return d;
}
const lsWrite = (d) => localStorage.setItem(LS, JSON.stringify(d));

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
  const { auth, authMod } = await fb();
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  return await profileOf(cred.user);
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
  const { auth, authMod, db, fsMod } = await fb();
  const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
  await authMod.updateProfile(cred.user, { displayName: name });
  // إيميل صاحب المتجر بياخد صلاحية مدير تلقائيًا، وأي حد تاني عميل
  const role = email === OWNER_EMAIL ? 'admin' : 'customer';
  await fsMod.setDoc(fsMod.doc(db, 'users', cred.user.uid), { name, email, role, createdAt: Date.now() });
  return { uid: cred.user.uid, email, name, role };
}

export async function signOut() {
  localStorage.removeItem(SESSION);
  if (!usingFirebase) return;
  const { auth, authMod } = await fb();
  await authMod.signOut(auth);
}

export async function currentProfile() {
  if (!usingFirebase) {
    const raw = localStorage.getItem(SESSION);
    return raw ? JSON.parse(raw) : null;
  }
  const { auth, authMod } = await fb();
  await authMod.authStateReady();
  return auth.currentUser ? await profileOf(auth.currentUser) : null;
}

const OWNER_EMAIL = 'ahmed.mostafa.hq@gmail.com';

async function profileOf(user) {
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'users', user.uid));
  if (!snap.exists()) {
    // أول دخول: ننشئ ملف المستخدم. صاحب المتجر بياخد أدمن، وأي حد تاني عميل.
    const role = (user.email || '').toLowerCase() === OWNER_EMAIL ? 'admin' : 'customer';
    const doc = { email: user.email, name: user.displayName || user.email, role, createdAt: Date.now() };
    try { await fsMod.setDoc(fsMod.doc(db, 'users', user.uid), doc); } catch (e) { /* القواعد ممكن ترفض */ }
    return { uid: user.uid, email: user.email, name: doc.name, role };
  }
  const data = snap.data() || {};
  return { uid: user.uid, email: user.email, name: data.name || user.displayName || user.email, role: data.role || 'customer' };
}

/* ------------------------------ products ------------------------------ */
export async function listProducts({ activeOnly = false } = {}) {
  if (!usingFirebase) {
    const d = lsRead();
    return d.products.filter(p => !activeOnly || p.active !== false).sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
  }
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDocs(fsMod.collection(db, 'products'));
  let rows = snap.docs.map(x => ({ id: x.id, ...x.data() }));
  if (activeOnly) rows = rows.filter(p => p.active !== false);
  return rows.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
}

export async function saveProduct(p) {
  const barcode = p.barcode || generateBarcode();
  const upc = Math.max(0, Math.floor(Number(p.unitsPerCarton) || 0));
  const data = {
    name: p.name, category: p.category || 'عام', price: Number(p.price) || 0, cost: Number(p.cost) || 0,
    stock: Number(p.stock) || 0, unit: p.unit || 'قطعة', byWeight: !!p.byWeight,
    barcode, active: p.active !== false,
    unitsPerCarton: upc,
    cartonBarcode: String(p.cartonBarcode || '').trim() || (upc > 0 ? barcode + 'C' : '')
  };
  if (!usingFirebase) {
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
  const { db, fsMod } = await fb();
  if (p.id) await fsMod.updateDoc(fsMod.doc(db, 'products', p.id), data);
  else await fsMod.addDoc(fsMod.collection(db, 'products'), { ...data, createdAt: Date.now() });
  return data.barcode;
}

export async function deleteProduct(id) {
  if (!usingFirebase) {
    const d = lsRead(); d.products = d.products.filter(p => p.id !== id); lsWrite(d); return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.deleteDoc(fsMod.doc(db, 'products', id));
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
  const { db, fsMod } = await fb();
  await fsMod.runTransaction(db, async (tx) => {
    const ref = fsMod.doc(db, 'products', id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('المنتج مش موجود');
    const cur = Number(snap.data().stock) || 0;
    tx.update(ref, { stock: Math.max(0, Math.round((cur + Number(delta)) * 1000) / 1000) });
  });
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
  const doc = {
    code: '', customerUid: order.customerUid || '',
    customerName: order.customerName || (order.channel === 'pos' ? 'عميل المحل' : 'عميل'),
    phone: order.phone || '', address: order.address || '', note: order.note || '',
    items, subtotal, delivery, total: subtotal + delivery,
    payment: order.payment || 'cash', channel: order.channel || 'online',
    status: order.status || (order.channel === 'pos' ? 'delivered' : 'new'),
    cashierUid: order.cashierUid || '', cashierName: order.cashierName || '',
    createdAt: Date.now()
  };

  if (!usingFirebase) {
    const d = lsRead();
    d.counter.orders += 1;
    doc.code = (doc.channel === 'pos' ? 'S-' : 'ORD-') + d.counter.orders;
    for (const it of items) {
      const p = d.products.find(x => x.id === it.productId);
      if (p) p.stock = Math.max(0, Math.round((Number(p.stock) - it.qty) * 1000) / 1000);
    }
    d.orders.unshift({ id: doc.code, ...doc });
    lsWrite(d);
    return doc.code;
  }

  const { db, fsMod } = await fb();
  const counterRef = fsMod.doc(db, 'meta', 'counter');
  const orderRef = fsMod.doc(fsMod.collection(db, 'orders'));
  await fsMod.runTransaction(db, async (tx) => {
    const cSnap = await tx.get(counterRef);
    const next = (cSnap.exists() ? Number(cSnap.data().orders) || 1000 : 1000) + 1;
    tx.set(counterRef, { orders: next }, { merge: true });
    const snaps = await Promise.all(items.map(i => tx.get(fsMod.doc(db, 'products', i.productId))));
    snaps.forEach((snap, idx) => {
      if (!snap.exists()) return;
      const cur = Number(snap.data().stock) || 0;
      tx.update(fsMod.doc(db, 'products', items[idx].productId),
        { stock: Math.max(0, Math.round((cur - items[idx].qty) * 1000) / 1000) });
    });
    const code = (doc.channel === 'pos' ? 'S-' : 'ORD-') + next;
    tx.set(orderRef, { ...doc, code });
    doc.code = code;
  });
  return doc.code;
}

export async function listOrders() {
  if (!usingFirebase) return lsRead().orders;
  const { db, fsMod } = await fb();
  const q = fsMod.query(fsMod.collection(db, 'orders'), fsMod.orderBy('createdAt', 'desc'), fsMod.limit(500));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map(x => ({ id: x.id, ...x.data() }));
}

export async function listMyOrders(uid) {
  if (!usingFirebase) return lsRead().orders.filter(o => o.customerUid === uid);
  const { db, fsMod } = await fb();
  const q = fsMod.query(fsMod.collection(db, 'orders'), fsMod.where('customerUid', '==', uid), fsMod.limit(100));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map(x => ({ id: x.id, ...x.data() })).sort((a, b) => b.createdAt - a.createdAt);
}

export async function updateOrderStatus(id, status) {
  if (!usingFirebase) {
    const d = lsRead();
    const o = d.orders.find(x => x.id === id || x.code === id);
    if (o) o.status = status;
    lsWrite(d);
    return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.updateDoc(fsMod.doc(db, 'orders', id), { status });
  return true;
}

/* ------------------------------ returns ------------------------------ */
export async function createReturn({ order, items, reason, by }) {
  const total = Math.round(items.reduce((s, i) => s + i.price * i.qty, 0) * 100) / 100;
  const rec = {
    orderCode: order.code, orderId: order.id || order.code,
    items, total, reason: reason || '', byUid: by.uid, byName: by.name, createdAt: Date.now()
  };
  if (!usingFirebase) {
    const d = lsRead();
    d.counter.returns += 1;
    rec.code = 'RET-' + d.counter.returns;
    for (const it of items) {
      const p = d.products.find(x => x.id === it.productId);
      if (p) p.stock = Math.round((Number(p.stock) + it.qty) * 1000) / 1000;
    }
    const o = d.orders.find(x => x.id === order.id || x.code === order.code);
    if (o) o.status = 'returned';
    d.returns.unshift({ id: rec.code, ...rec });
    lsWrite(d);
    return rec.code;
  }
  const { db, fsMod } = await fb();
  const counterRef = fsMod.doc(db, 'meta', 'counter');
  const retRef = fsMod.doc(fsMod.collection(db, 'returns'));
  await fsMod.runTransaction(db, async (tx) => {
    const cSnap = await tx.get(counterRef);
    const next = (cSnap.exists() ? Number(cSnap.data().returns) || 0 : 0) + 1;
    tx.set(counterRef, { returns: next }, { merge: true });
    const snaps = await Promise.all(items.map(i => tx.get(fsMod.doc(db, 'products', i.productId))));
    snaps.forEach((snap, idx) => {
      if (!snap.exists()) return;
      const cur = Number(snap.data().stock) || 0;
      tx.update(fsMod.doc(db, 'products', items[idx].productId),
        { stock: Math.round((cur + items[idx].qty) * 1000) / 1000 });
    });
    tx.set(retRef, { ...rec, code: 'RET-' + next });
    tx.update(fsMod.doc(db, 'orders', order.id || order.code), { status: 'returned' });
  });
  return true;
}

export async function listReturns() {
  if (!usingFirebase) return lsRead().returns;
  const { db, fsMod } = await fb();
  const q = fsMod.query(fsMod.collection(db, 'returns'), fsMod.orderBy('createdAt', 'desc'), fsMod.limit(200));
  const snap = await fsMod.getDocs(q);
  return snap.docs.map(x => ({ id: x.id, ...x.data() }));
}

/* ------------------------------ users ------------------------------ */
export async function listUsers() {
  if (!usingFirebase) return lsRead().users.map(({ password, ...u }) => u);
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDocs(fsMod.collection(db, 'users'));
  return snap.docs.map(x => ({ uid: x.id, ...x.data() }));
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
  const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + firebaseConfig.apiKey, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || 'فشل إنشاء الحساب');
  const { db, fsMod } = await fb();
  await fsMod.setDoc(fsMod.doc(db, 'users', data.localId), { name, email, role, createdAt: Date.now() });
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
  const { db, fsMod } = await fb();
  await fsMod.updateDoc(fsMod.doc(db, 'users', uid), { role });
  return true;
}

/* ------------------------------ settings ------------------------------ */
export async function getSettings() {
  if (!usingFirebase) return { ...defaultSettings(), ...lsRead().settings };
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'settings', 'store'));
  return { ...defaultSettings(), ...(snap.exists() ? snap.data() : {}) };
}

export async function saveSettings(s) {
  if (!usingFirebase) {
    const d = lsRead(); d.settings = { ...d.settings, ...s }; lsWrite(d); return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.setDoc(fsMod.doc(db, 'settings', 'store'), s, { merge: true });
  return true;
}

const SEED_CARTONS = {
  'أرز مصري فاخر': 10, 'سكر أبيض': 10, 'مياه معدنية 1.5 لتر': 12, 'بيبسي 1 لتر': 12,
  'شيبسي كبير': 24, 'لبن جهينة': 12, 'مكرونة اسباجتي 400 جم': 20
};
export const SEED_PRODUCTS = () => SEED.map(s => ({
  name: s[0], category: s[1], price: s[2], cost: s[3], stock: s[4], unit: s[5], byWeight: s[6], barcode: '', active: true,
  unitsPerCarton: SEED_CARTONS[s[0]] || 0
}));

export { defaultSettings, generateBarcode };
