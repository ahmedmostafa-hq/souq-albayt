// طبقة الداتا: Firebase لو متظبط، وغير كده ديمو محلي في المتصفح.
import { firebaseConfig } from './firebase-config.js';

export const usingFirebase = !!firebaseConfig.apiKey;
const LS = 'souq_albayt_v1';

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
  ['أرز مصري فاخر 1 كجم', 'بقالة', 32, 24, 40, 'كيلو'],
  ['سكر أبيض 1 كجم', 'بقالة', 28, 22, 60, 'كيلو'],
  ['زيت عباد الشمس 1 لتر', 'بقالة', 65, 54, 35, 'لتر'],
  ['مكرونة اسباجتي 400 جم', 'بقالة', 12, 9, 80, 'باكت'],
  ['شاي العروسة 100 فتلة', 'بقالة', 45, 38, 25, 'علبة'],
  ['نسكافيه جولد 100 جم', 'بقالة', 95, 82, 18, 'برطمان'],
  ['فول مدمس 400 جم', 'بقالة', 15, 11, 70, 'علبة'],
  ['تمر سيوي 500 جم', 'بقالة', 70, 58, 22, 'علبة'],
  ['لبن جهينة 1 لتر', 'ألبان', 38, 32, 45, 'لتر'],
  ['جبنة بيضاء 500 جم', 'ألبان', 55, 46, 30, 'علبة'],
  ['زبادي طبيعي 170 جم', 'ألبان', 9, 7, 90, 'علبة'],
  ['بيض بلدي 30 بيضة', 'ألبان', 165, 145, 20, 'طبق'],
  ['خبز فينو 5 قطع', 'مخبوزات', 5, 3, 120, 'كيس'],
  ['توست أبيض 600 جم', 'مخبوزات', 25, 19, 35, 'كيس'],
  ['مياه معدنية 1.5 لتر', 'مشروبات', 6, 4, 150, 'زجاجة'],
  ['عصير جوافة 1 لتر', 'مشروبات', 20, 15, 40, 'كرتونة'],
  ['بيبسي 1 لتر', 'مشروبات', 18, 14, 60, 'زجاجة'],
  ['شيبسي كبير', 'سناكس', 25, 19, 70, 'كيس'],
  ['بسكويت شاي', 'سناكس', 12, 8, 85, 'باكت'],
  ['صابون سائل 750 مل', 'عناية', 45, 36, 25, 'زجاجة'],
  ['معجون أسنان 100 مل', 'عناية', 40, 31, 30, 'أنبوب'],
  ['مناديل ورقية 200 منديل', 'عناية', 60, 48, 20, 'علبة'],
  ['بطاريات AA عدد 4', 'مستلزمات', 30, 22, 40, 'باكت'],
  ['طماطم 1 كجم', 'خضار وفاكهة', 18, 12, 50, 'كيلو'],
  ['بطاطس 1 كجم', 'خضار وفاكهة', 15, 10, 55, 'كيلو'],
  ['موز 1 كجم', 'خضار وفاكهة', 30, 22, 30, 'كيلو'],
  ['تفاح أحمر 1 كجم', 'خضار وفاكهة', 60, 48, 25, 'كيلو'],
  ['فراخ كاملة 1 كجم', 'لحوم', 110, 95, 18, 'كيلو'],
  ['لحمة بقري 1 كجم', 'لحوم', 380, 340, 10, 'كيلو'],
  ['سمك بلطي 1 كجم', 'لحوم', 90, 74, 15, 'كيلو']
];

function seedProducts() {
  return SEED.map((s, i) => ({
    id: 'p' + (i + 1),
    name: s[0], category: s[1], price: s[2], cost: s[3], stock: s[4], unit: s[5],
    barcode: '62' + String(100000 + i * 37),
    active: true,
    createdAt: Date.now()
  }));
}

const defaultSettings = () => ({
  storeName: 'سوق البيت',
  tagline: 'بقالة وسوبر ماركت أونلاين — توصيل لحد باب البيت',
  phone: '01000000000',
  address: 'القاهرة، مصر',
  currency: 'ج.م',
  taxRate: 0,
  deliveryFee: 15,
  freeDeliveryOver: 300,
  lowStockThreshold: 10
});

function lsRead() {
  const raw = localStorage.getItem(LS);
  if (raw) { try { return JSON.parse(raw); } catch (e) { /* reset */ } }
  const d = { products: seedProducts(), orders: [], settings: defaultSettings(), users: [{ uid: 'local-admin', email: 'admin@demo', name: 'مدير المتجر', role: 'admin' }], seq: 1000 };
  localStorage.setItem(LS, JSON.stringify(d));
  return d;
}
const lsWrite = (d) => localStorage.setItem(LS, JSON.stringify(d));

/* ------------------------------ products ------------------------------ */
export async function listProducts({ activeOnly = false } = {}) {
  if (!usingFirebase) {
    const d = lsRead();
    return d.products.filter(p => !activeOnly || p.active).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDocs(fsMod.collection(db, 'products'));
  let rows = snap.docs.map(x => ({ id: x.id, ...x.data() }));
  if (activeOnly) rows = rows.filter(p => p.active !== false);
  return rows.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ar'));
}

export async function saveProduct(p) {
  const data = {
    name: p.name, category: p.category || 'عام', price: Number(p.price) || 0,
    cost: Number(p.cost) || 0, stock: Number(p.stock) || 0, unit: p.unit || 'قطعة',
    barcode: p.barcode || '', active: p.active !== false
  };
  if (!usingFirebase) {
    const d = lsRead();
    if (p.id) {
      const i = d.products.findIndex(x => x.id === p.id);
      if (i > -1) d.products[i] = { ...d.products[i], ...data };
    } else {
      d.seq += 1;
      d.products.push({ id: 'p' + d.seq, createdAt: Date.now(), ...data });
    }
    lsWrite(d);
    return true;
  }
  const { db, fsMod } = await fb();
  if (p.id) await fsMod.updateDoc(fsMod.doc(db, 'products', p.id), data);
  else await fsMod.addDoc(fsMod.collection(db, 'products'), { ...data, createdAt: Date.now() });
  return true;
}

export async function deleteProduct(id) {
  if (!usingFirebase) {
    const d = lsRead();
    d.products = d.products.filter(p => p.id !== id);
    lsWrite(d);
    return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.deleteDoc(fsMod.doc(db, 'products', id));
  return true;
}

export async function adjustStock(id, delta, reason = '') {
  if (!usingFirebase) {
    const d = lsRead();
    const p = d.products.find(x => x.id === id);
    if (!p) return false;
    p.stock = Math.max(0, Number(p.stock) + Number(delta));
    lsWrite(d);
    return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.runTransaction(db, async (tx) => {
    const ref = fsMod.doc(db, 'products', id);
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('المنتج مش موجود');
    const cur = Number(snap.data().stock) || 0;
    tx.update(ref, { stock: Math.max(0, cur + Number(delta)) });
  });
  return true;
}

/* ------------------------------ orders / sales ------------------------------ */
export async function placeOrder(order) {
  const now = Date.now();
  const items = order.items.map(i => ({ productId: i.productId, name: i.name, price: Number(i.price), qty: Number(i.qty) }));
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const settings = await getSettings();
  const delivery = order.channel === 'pos' ? 0 : (subtotal >= (settings.freeDeliveryOver || 0) ? 0 : Number(settings.deliveryFee || 0));
  const tax = Math.round(subtotal * (Number(settings.taxRate) || 0)) / 100;
  const doc = {
    code: '',
    customerName: order.customerName || 'عميل',
    phone: order.phone || '',
    address: order.address || '',
    note: order.note || '',
    items, subtotal, delivery, tax, total: subtotal + delivery + tax,
    payment: order.payment || 'cash',
    channel: order.channel || 'online',
    status: order.status || (order.channel === 'pos' ? 'delivered' : 'new'),
    createdAt: now
  };

  if (!usingFirebase) {
    const d = lsRead();
    d.seq += 1;
    doc.code = 'ORD-' + d.seq;
    for (const it of items) {
      const p = d.products.find(x => x.id === it.productId);
      if (p) p.stock = Math.max(0, Number(p.stock) - it.qty);
    }
    d.orders.unshift(doc);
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
    const productSnaps = await Promise.all(items.map(i => tx.get(fsMod.doc(db, 'products', i.productId))));
    productSnaps.forEach((snap, idx) => {
      if (!snap.exists()) return;
      const cur = Number(snap.data().stock) || 0;
      tx.update(fsMod.doc(db, 'products', items[idx].productId), { stock: Math.max(0, cur - items[idx].qty) });
    });
    tx.set(orderRef, { ...doc, code: 'ORD-' + next });
    doc.code = 'ORD-' + next;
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

/* ------------------------------ settings ------------------------------ */
export async function getSettings() {
  if (!usingFirebase) return { ...defaultSettings(), ...lsRead().settings };
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'settings', 'store'));
  return { ...defaultSettings(), ...(snap.exists() ? snap.data() : {}) };
}

export async function saveSettings(s) {
  if (!usingFirebase) {
    const d = lsRead();
    d.settings = { ...d.settings, ...s };
    lsWrite(d);
    return true;
  }
  const { db, fsMod } = await fb();
  await fsMod.setDoc(fsMod.doc(db, 'settings', 'store'), s, { merge: true });
  return true;
}

/* ------------------------------ auth ------------------------------ */
export async function signIn(email, password) {
  if (!usingFirebase) {
    if (email.trim().toLowerCase() === 'admin@demo' && password === 'demo1234') {
      sessionStorage.setItem('souq_admin', JSON.stringify({ uid: 'local-admin', email, role: 'admin', name: 'مدير المتجر' }));
      return { uid: 'local-admin', email, role: 'admin', name: 'مدير المتجر' };
    }
    throw new Error('بيانات الدخول غلط');
  }
  const { auth, authMod } = await fb();
  const cred = await authMod.signInWithEmailAndPassword(auth, email.trim(), password);
  return await profileOf(cred.user);
}

export async function signOutAdmin() {
  sessionStorage.removeItem('souq_admin');
  if (!usingFirebase) return;
  const { auth, authMod } = await fb();
  await authMod.signOut(auth);
}

export async function currentProfile() {
  if (!usingFirebase) {
    const raw = sessionStorage.getItem('souq_admin');
    return raw ? JSON.parse(raw) : null;
  }
  const { auth, authMod } = await fb();
  await authMod.authStateReady();
  return auth.currentUser ? await profileOf(auth.currentUser) : null;
}

async function profileOf(user) {
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDoc(fsMod.doc(db, 'users', user.uid));
  const data = snap.exists() ? snap.data() : {};
  return { uid: user.uid, email: user.email, name: data.name || user.email, role: data.role || 'staff' };
}

export async function listUsers() {
  if (!usingFirebase) return lsRead().users;
  const { db, fsMod } = await fb();
  const snap = await fsMod.getDocs(fsMod.collection(db, 'users'));
  return snap.docs.map(x => ({ uid: x.id, ...x.data() }));
}

// إنشاء حساب موظف/أدمن جديد (Firebase Auth REST) — محتاج الـ apiKey.
export async function createStaff({ email, password, name, role }) {
  if (!usingFirebase) {
    const d = lsRead();
    if (d.users.some(u => u.email === email)) throw new Error('الإيميل مستخدم بالفعل');
    d.users.push({ uid: 'u' + Date.now(), email, name, role });
    lsWrite(d);
    return true;
  }
  const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + firebaseConfig.apiKey, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const data = await res.json();
  if (!res.ok) throw new Error((data.error && data.error.message) || 'فشل إنشاء الحساب');
  const { db, fsMod } = await fb();
  await fsMod.setDoc(fsMod.doc(db, 'users', data.localId), { email, name, role, createdAt: Date.now() });
  return true;
}

export { defaultSettings };
