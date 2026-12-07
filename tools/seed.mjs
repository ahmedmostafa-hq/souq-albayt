// تهيئة Firebase: ينشئ مستخدم الأدمن في users، والإعدادات، والمنتجات.
// الاستخدام: PROJECT=... OAUTH_TOKEN=... ADMIN_EMAIL=... ADMIN_PASS=... node tools/seed.mjs
import { SEED } from './seed-data.mjs';
const { PROJECT, OAUTH_TOKEN, ADMIN_EMAIL, ADMIN_PASS, API_KEY } = process.env;
if (!PROJECT || !OAUTH_TOKEN || !ADMIN_EMAIL || !ADMIN_PASS) {
  console.error('missing env: PROJECT OAUTH_TOKEN ADMIN_EMAIL ADMIN_PASS'); process.exit(1);
}
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const auth = { Authorization: `Bearer ${OAUTH_TOKEN}`, 'Content-Type': 'application/json' };
const val = (v) => {
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  if (v && typeof v === 'object') return { mapValue: { fields: obj(v) } };
  return { nullValue: null };
};
const obj = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));

async function put(path, data) {
  const r = await fetch(`${FS}/${path}`, { method: 'PATCH', headers: auth, body: JSON.stringify({ fields: obj(data) }) });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

// 1) مستخدم أدمن في Firebase Auth (لو مش موجود)
async function ensureUser(email, password) {
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true })
  });
  const d = await r.json();
  if (d.error && d.error.message === 'EMAIL_EXISTS') {
    const s = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true })
    }).then(x => x.json());
    if (!s.localId) throw new Error('admin exists but password mismatch: ' + JSON.stringify(s.error || s));
    return s.localId;
  }
  if (!d.localId) throw new Error('signup failed: ' + JSON.stringify(d.error || d));
  return d.localId;
}

const uid = await ensureUser(ADMIN_EMAIL, ADMIN_PASS);
await put(`users/${uid}`, { email: ADMIN_EMAIL, name: 'مدير المتجر', role: 'admin', createdAt: Date.now() });
await put('settings/store', {
  storeName: 'سوق البيت', tagline: 'بقالة وسوبر ماركت أونلاين — توصيل لحد باب البيت',
  phone: '', address: 'القاهرة، مصر', currency: 'ج.م', taxRate: 0,
  deliveryFee: 15, freeDeliveryOver: 300, lowStockThreshold: 10
});
let i = 0;
for (const p of SEED) {
  await put(`products/p${++i}`, { ...p, active: true, createdAt: Date.now() });
}
await put('meta/counter', { orders: 1000 });
console.log(`seeded ${SEED.length} products, admin uid ${uid}`);
