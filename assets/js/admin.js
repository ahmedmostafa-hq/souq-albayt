// لوحة التحكم
import { CART_ICON } from './icons.js';
import {
  listProducts, saveProduct, deleteProduct, adjustStock, listOrders, updateOrderStatus,
  getSettings, saveSettings, signIn, signOutAdmin, currentProfile, listUsers, createStaff,
  placeOrder, usingFirebase
} from './data.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let products = [], orders = [], settings = {}, me = null;
let posCart = {};

const money = (n) => Number(n || 0).toLocaleString('ar-EG') + ' ' + (settings.currency || 'ج.م');
const dt = (ts) => new Date(ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', delivered: 'تم التسليم', canceled: 'ملغي' };

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2200);
}

/* ---------------- auth ---------------- */
async function boot() {
  if (!usingFirebase) $('#demoHint').hidden = false;
  $('#modeBadge').textContent = usingFirebase ? 'Firebase متصل' : 'وضع تجريبي';
  me = await currentProfile();
  if (me) { showApp(); } else { $('#loginView').hidden = false; }
}

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $('#loginErr').hidden = true;
  try {
    me = await signIn(f.get('email'), f.get('password'));
    showApp();
  } catch (err) {
    $('#loginErr').textContent = err.message || 'مشكلة في الدخول';
    $('#loginErr').hidden = false;
  }
});

$('#logoutBtn').onclick = async () => { await signOutAdmin(); location.reload(); };

async function showApp() {
  $('#loginView').hidden = true;
  $('#appView').hidden = false;
  $('#brandIcon').innerHTML = CART_ICON;
  $('#whoami').textContent = (me.name || me.email) + ' · ' + (me.role === 'admin' ? 'أدمن' : 'موظف');
  settings = await getSettings();
  await reload();
}

async function reload() {
  products = await listProducts();
  orders = await listOrders();
  renderAll();
}

function renderAll() {
  renderDashboard(); renderProducts(); renderInventory(); renderOrders();
  renderPOS(); renderReports(); renderSettingsForm(); fillSettings();
}

/* ---------------- nav ---------------- */
$$('.nav-item').forEach(b => b.onclick = () => {
  $$('.nav-item').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  $$('.pane').forEach(p => p.classList.remove('active'));
  $('#pane-' + b.dataset.pane).classList.add('active');
  $('#paneTitle').textContent = b.textContent.trim();
});

/* ---------------- dashboard ---------------- */
function renderDashboard() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const t = today.getTime();
  const todays = orders.filter(o => o.createdAt >= t && o.status !== 'canceled');
  const revenue = todays.reduce((s, o) => s + Number(o.total || 0), 0);
  const low = products.filter(p => Number(p.stock) <= Number(settings.lowStockThreshold || 10));
  const open = orders.filter(o => o.status === 'new' || o.status === 'preparing');
  const stockValue = products.reduce((s, p) => s + Number(p.stock || 0) * Number(p.cost || 0), 0);
  $('#kpis').innerHTML = [
    ['مبيعات النهاردة', money(revenue)],
    ['عدد طلبات النهاردة', todays.length],
    ['طلبات مفتوحة', open.length],
    ['قيمة المخزون', money(stockValue)],
    ['منتجات قاربت تخلص', low.length]
  ].map(([k, v]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

  $('#lowStock').innerHTML = low.length ? `<table><thead><tr><th>المنتج</th><th>المتبقي</th><th></th></tr></thead><tbody>${
    low.slice(0, 8).map(p => `<tr><td>${p.name}</td><td><span class="tag low">${p.stock} ${p.unit || ''}</span></td>
      <td><button class="btn btn-sm" data-restock="${p.id}">توريد</button></td></tr>`).join('')}</tbody></table>`
    : '<p class="muted">كل المنتجات مخزونها كويس 👌</p>';
  $('#lowStock').querySelectorAll('[data-restock]').forEach(b => b.onclick = () => openStock(b.dataset.restock));

  $('#recentOrders').innerHTML = orders.length ? `<table><thead><tr><th>الكود</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>${
    orders.slice(0, 6).map(o => `<tr><td>${o.code}</td><td>${o.customerName}</td><td>${money(o.total)}</td>
      <td><span class="tag ${o.status}">${STATUS[o.status] || o.status}</span></td></tr>`).join('')}</tbody></table>`
    : '<p class="muted">مفيش طلبات لسه.</p>';
}

/* ---------------- products ---------------- */
function renderProducts() {
  const q = ($('#pSearch').value || '').trim();
  const rows = products.filter(p => !q || (p.name + ' ' + (p.barcode || '') + ' ' + p.category).includes(q));
  $('#productsBody').innerHTML = rows.map(p => `<tr>
    <td><b>${p.name}</b><div class="muted small">${p.unit || ''}</div></td>
    <td>${p.category || ''}</td>
    <td>${money(p.price)}</td>
    <td>${money(p.cost)}</td>
    <td>${p.stock}</td>
    <td>${p.active === false ? '<span class="tag canceled">مخفي</span>' : '<span class="tag ok">ظاهر</span>'}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-edit="${p.id}">تعديل</button>
      <button class="btn btn-sm btn-danger" data-del="${p.id}">حذف</button>
    </td></tr>`).join('') || '<tr><td colspan="7" class="muted">مفيش نتائج</td></tr>';
  $('#productsBody').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openProduct(b.dataset.edit));
  $('#productsBody').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('تأكيد حذف المنتج؟')) return;
    await deleteProduct(b.dataset.del); await reload(); toast('تم الحذف');
  });
}
$('#pSearch').oninput = renderProducts;

function openProduct(id) {
  const f = $('#productForm');
  f.reset();
  f.id.value = '';
  $('#productModalTitle').textContent = 'منتج جديد';
  if (id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    $('#productModalTitle').textContent = 'تعديل: ' + p.name;
    f.id.value = p.id; f.name.value = p.name; f.category.value = p.category || '';
    f.unit.value = p.unit || ''; f.price.value = p.price; f.cost.value = p.cost || 0;
    f.stock.value = p.stock; f.barcode.value = p.barcode || ''; f.active.checked = p.active !== false;
  }
  $('#productModal').classList.add('show');
}
$('#addProductBtn').onclick = () => openProduct(null);
$('#closeProductModal').onclick = () => $('#productModal').classList.remove('show');
$('#productForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await saveProduct({
    id: f.id.value || undefined, name: f.name.value, category: f.category.value, unit: f.unit.value,
    price: f.price.value, cost: f.cost.value, stock: f.stock.value, barcode: f.barcode.value, active: f.active.checked
  });
  $('#productModal').classList.remove('show');
  await reload(); toast('تم الحفظ');
});

/* ---------------- inventory ---------------- */
function renderInventory() {
  const q = ($('#iSearch').value || '').trim();
  const rows = products.filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q));
  $('#inventoryBody').innerHTML = rows.map(p => `<tr>
    <td>${p.name}</td><td class="muted small">${p.barcode || '—'}</td>
    <td><span class="tag ${Number(p.stock) <= Number(settings.lowStockThreshold || 10) ? 'low' : 'ok'}">${p.stock} ${p.unit || ''}</span></td>
    <td>${money(Number(p.stock) * Number(p.cost || 0))}</td>
    <td><button class="btn btn-sm" data-stock="${p.id}">تعديل</button></td></tr>`).join('')
    || '<tr><td colspan="5" class="muted">مفيش نتائج</td></tr>';
  $('#inventoryBody').querySelectorAll('[data-stock]').forEach(b => b.onclick = () => openStock(b.dataset.stock));
}
$('#iSearch').oninput = renderInventory;

function openStock(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  const f = $('#stockForm');
  f.reset(); f.id.value = id; f.delta.value = 1;
  $('#stockProductName').textContent = p.name + ' — المتبقي: ' + p.stock;
  $('#stockModal').classList.add('show');
}
$('#closeStockModal').onclick = () => $('#stockModal').classList.remove('show');
$('#stockForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await adjustStock(f.id.value, Number(f.delta.value));
  $('#stockModal').classList.remove('show');
  await reload(); toast('تم تعديل المخزون');
});

/* ---------------- orders ---------------- */
function renderOrders() {
  const st = $('#oStatus').value;
  const rows = orders.filter(o => !st || o.status === st);
  $('#ordersBody').innerHTML = rows.map(o => `<tr>
    <td><b>${o.code}</b></td><td>${o.customerName}<div class="muted small">${o.address || ''}</div></td>
    <td>${o.phone || ''}</td>
    <td class="muted small">${(o.items || []).map(i => i.name + ' ×' + i.qty).join('، ')}</td>
    <td><b>${money(o.total)}</b></td>
    <td>${o.payment === 'cash' ? 'كاش' : 'إنستاباي'}</td>
    <td>${o.channel === 'pos' ? 'المحل' : 'أونلاين'}</td>
    <td><select data-ostatus="${o.id || o.code}" style="font-family:inherit;padding:4px 8px;border-radius:8px;border:1px solid var(--line)">
      ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}
    </select></td>
    <td class="muted small">${dt(o.createdAt)}</td></tr>`).join('')
    || '<tr><td colspan="9" class="muted">مفيش طلبات</td></tr>';
  $('#ordersBody').querySelectorAll('[data-ostatus]').forEach(sel => sel.onchange = async () => {
    await updateOrderStatus(sel.dataset.ostatus, sel.value);
    toast('تم تحديث حالة الطلب');
    await reload();
  });
}
$('#oStatus').onchange = renderOrders;

/* ---------------- POS ---------------- */
function renderPOS() {
  const q = ($('#posSearch').value || '').trim();
  const rows = products.filter(p => p.active !== false && Number(p.stock) > 0)
    .filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q)).slice(0, 40);
  $('#posList').innerHTML = rows.map(p => `<div class="pos-item" data-pos="${p.id}">
    <span>${p.name} <span class="muted small">(${p.stock})</span></span><b>${money(p.price)}</b></div>`).join('')
    || '<p class="muted">مفيش منتجات متاحة</p>';
  $('#posList').querySelectorAll('[data-pos]').forEach(el => el.onclick = () => addPos(el.dataset.pos));

  const items = Object.entries(posCart).map(([id, qty]) => {
    const p = products.find(x => x.id === id); return p ? { ...p, qty } : null;
  }).filter(Boolean);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  $('#posCart').innerHTML = items.length ? items.map(i => `<div class="line">
    <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${i.qty}</span></div>
    <div class="qty"><button data-pdec="${i.id}">−</button><span>${i.qty}</span><button data-pinc="${i.id}">+</button></div>
  </div>`).join('') : '<p class="muted">الفاتورة فاضية</p>';
  $('#posCart').querySelectorAll('[data-pinc]').forEach(b => b.onclick = () => { posCart[b.dataset.pinc]++; renderPOS(); });
  $('#posCart').querySelectorAll('[data-pdec]').forEach(b => b.onclick = () => {
    posCart[b.dataset.pdec]--; if (posCart[b.dataset.pdec] <= 0) delete posCart[b.dataset.pdec]; renderPOS();
  });
  $('#posSummary').innerHTML = `<div class="row" style="font-weight:800"><span>الإجمالي</span><span>${money(total)}</span></div>`;
  $('#posPayBtn').disabled = !items.length;
}
function addPos(id) { posCart[id] = (posCart[id] || 0) + 1; renderPOS(); }
$('#posSearch').oninput = renderPOS;
$('#posSearch').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const q = e.target.value.trim();
  const hit = products.find(p => p.barcode === q) || products.find(p => p.name.includes(q) && Number(p.stock) > 0);
  if (hit) { addPos(hit.id); e.target.value = ''; renderPOS(); }
});
$('#posClearBtn').onclick = () => { posCart = {}; renderPOS(); };
$('#posPayBtn').onclick = async () => {
  const items = Object.entries(posCart).map(([id, qty]) => {
    const p = products.find(x => x.id === id); return p ? { productId: id, name: p.name, price: p.price, qty } : null;
  }).filter(Boolean);
  if (!items.length) return;
  $('#posPayBtn').disabled = true;
  try {
    const code = await placeOrder({ customerName: 'عميل المحل', items, channel: 'pos', payment: 'cash', status: 'delivered' });
    posCart = {};
    await reload();
    toast('تم البيع — فاتورة ' + code);
  } catch (err) { toast('مشكلة: ' + err.message); }
  finally { $('#posPayBtn').disabled = false; }
};

/* ---------------- reports ---------------- */
function renderReports() {
  const days = Number($('#rRange').value || 30);
  const from = Date.now() - days * 86400000;
  const rows = orders.filter(o => o.createdAt >= from && o.status !== 'canceled');
  const revenue = rows.reduce((s, o) => s + Number(o.total || 0), 0);
  const avg = rows.length ? revenue / rows.length : 0;
  $('#rKpis').innerHTML = [
    ['إجمالي المبيعات', money(revenue)],
    ['عدد الفواتير', rows.length],
    ['متوسط الفاتورة', money(avg)],
    ['أيام الفترة', days]
  ].map(([k, v]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

  const buckets = {};
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    buckets[d.toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' })] = 0;
  }
  rows.forEach(o => {
    const k = new Date(o.createdAt).toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' });
    if (k in buckets) buckets[k] += Number(o.total || 0);
  });
  const max = Math.max(1, ...Object.values(buckets));
  const entries = Object.entries(buckets).slice(-days > 30 ? -30 : 0);
  $('#rBars').innerHTML = entries.map(([k, v]) =>
    `<div class="bar-col" title="${money(v)}"><div class="b" style="height:${Math.max(2, (v / max) * 150)}px"></div><span>${k}</span></div>`).join('');

  const prod = {};
  rows.forEach(o => (o.items || []).forEach(i => {
    prod[i.name] = prod[i.name] || { qty: 0, rev: 0 };
    prod[i.name].qty += i.qty; prod[i.name].rev += i.qty * i.price;
  }));
  const top = Object.entries(prod).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
  $('#rTop').innerHTML = top.length ? `<table><thead><tr><th>المنتج</th><th>الكمية</th><th>الإيراد</th></tr></thead><tbody>${
    top.map(([n, v]) => `<tr><td>${n}</td><td>${v.qty}</td><td>${money(v.rev)}</td></tr>`).join('')}</tbody></table>`
    : '<p class="muted">مفيش مبيعات في الفترة دي.</p>';
}
$('#rRange').onchange = renderReports;

/* ---------------- users ---------------- */
async function renderUsers() {
  const users = await listUsers();
  $('#usersBody').innerHTML = users.map(u => `<tr><td>${u.name || '—'}</td><td>${u.email}</td>
    <td>${u.role === 'admin' ? 'أدمن' : 'موظف'}</td></tr>`).join('');
}
$('#userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#userMsg').textContent = '';
  try {
    await createStaff({ name: f.name.value, email: f.email.value, password: f.password.value, role: f.role.value });
    $('#userMsg').textContent = 'تمت الإضافة';
    f.reset(); renderUsers();
  } catch (err) { $('#userMsg').textContent = 'خطأ: ' + err.message; }
});

/* ---------------- settings ---------------- */
function fillSettings() {
  const f = $('#settingsForm');
  ['storeName', 'tagline', 'phone', 'address', 'deliveryFee', 'freeDeliveryOver', 'lowStockThreshold']
    .forEach(k => { if (f[k]) f[k].value = settings[k] ?? ''; });
}
function renderSettingsForm() { fillSettings(); }
$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await saveSettings({
    storeName: f.storeName.value, tagline: f.tagline.value, phone: f.phone.value, address: f.address.value,
    deliveryFee: Number(f.deliveryFee.value), freeDeliveryOver: Number(f.freeDeliveryOver.value),
    lowStockThreshold: Number(f.lowStockThreshold.value)
  });
  settings = await getSettings();
  $('#settingsMsg').textContent = 'تم الحفظ';
});

/* ---------------- go ---------------- */
// نحمّل المستخدمين أول ما نفتح التبويب
$$('.nav-item').forEach(b => b.addEventListener('click', () => { if (b.dataset.pane === 'users') renderUsers(); }));
boot();
