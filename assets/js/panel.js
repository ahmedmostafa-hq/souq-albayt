// لوحة التشغيل: بيع / جرد / منتجات / طلبات / مرتجعات / تقارير / مستخدمين / إعدادات
import {
  currentProfile, signOut, roleHome, ROLES,
  listProducts, saveProduct, deleteProduct, adjustStock,
  placeOrder, listOrders, updateOrderStatus, listReturns, createReturn,
  listUsers, createStaff, getSettings, saveSettings, SEED_PRODUCTS
} from './data.js?v=2';
import { CART_ICON, catIcon } from './icons.js?v=2';
import { printLabel, barcodeSVG } from './barcode.js?v=2';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
let me = null, products = [], orders = [], returns = [], users = [], settings = {};
let posCart = {};
let pendingWeight = null;   // المنتج اللي بنسأل على كميته
let stockTarget = null;
let retTarget = null;

const money = (n) => Number(n || 0).toLocaleString('ar-EG') + ' ' + (settings.currency || 'ج.م');
const dt = (ts) => new Date(ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', delivered: 'تم التسليم', canceled: 'ملغي', returned: 'مرتجع' };
const qtyTxt = (i) => (i.byWeight ? `${i.qty} ${i.unit}` : `${i.qty}`);

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2400); }
const show = (id, v) => $(id).classList.toggle('show', v);

const TABS = [
  { id: 'dashboard', label: 'لوحة التحكم', roles: ['admin'] },
  { id: 'pos', label: 'بيع', roles: ['sales', 'admin'] },
  { id: 'inventory', label: 'جرد', roles: ['inventory', 'admin'] },
  { id: 'products', label: 'المنتجات', roles: ['inventory', 'admin'] },
  { id: 'orders', label: 'الطلبات', roles: ['admin', 'sales'] },
  { id: 'returns', label: 'مرتجعات', roles: ['sales', 'admin'] },
  { id: 'reports', label: 'التقارير', roles: ['admin'] },
  { id: 'users', label: 'المستخدمين', roles: ['admin'] },
  { id: 'settings', label: 'الإعدادات', roles: ['admin'] }
];

/* ---------------- boot ---------------- */
async function boot() {
  me = await currentProfile();
  if (!me) { location.replace('index.html'); return; }
  if (me.role === 'customer') { location.replace('store.html'); return; }
  settings = await getSettings();
  $('#storeName').textContent = settings.storeName;
  $('#brandIcon').innerHTML = CART_ICON;
  $('#whoName').textContent = me.name;
  $('#rolePill').textContent = ROLES[me.role] || me.role;
  document.title = settings.storeName + ' — ' + (ROLES[me.role] || '');

  buildTabs();
  await reload();
  const start = (location.hash || '').replace('#', '');
  activate(TABS.some(t => t.id === start && t.roles.includes(me.role)) ? start : TABS.find(t => t.roles.includes(me.role)).id);
}

function buildTabs() {
  const tabs = TABS.filter(t => t.roles.includes(me.role));
  $('#tabbar').innerHTML = tabs.map(t => `<button data-tab="${t.id}" type="button">${t.label}</button>`).join('');
  $$('#tabbar button').forEach(b => b.onclick = () => activate(b.dataset.tab));
}
function activate(id) {
  $$('#tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
  $$('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + id));
  location.hash = id;
  if (id === 'pos') renderPOS();
  if (id === 'reports') renderReports();
  if (id === 'returns') renderReturns();
  if (id === 'users') renderUsers();
  if (id === 'settings') fillSettings();
  window.scrollTo(0, 0);
}

async function reload() {
  products = await listProducts();
  orders = await listOrders();
  returns = await listReturns().catch(() => []);
  renderDashboard(); renderProducts(); renderInventory(); renderOrders(); renderPOS(); renderReturns();
}

/* ---------------- dashboard ---------------- */
function renderDashboard() {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const t = today.getTime();
  const todayOrders = orders.filter(o => o.createdAt >= t && o.status !== 'canceled' && o.status !== 'returned');
  const revenue = todayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const low = products.filter(p => Number(p.stock) <= Number(settings.lowStockThreshold || 10));
  const open = orders.filter(o => o.status === 'new' || o.status === 'preparing');
  $('#kpis').innerHTML = [
    ['مبيعات النهاردة', money(revenue)],
    ['عدد الفواتير', todayOrders.length],
    ['طلبات مفتوحة', open.length],
    ['منتجات قربت تخلص', low.length]
  ].map(([k, v]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

  $('#lowStock').innerHTML = low.length ? `<div class="tablewrap"><table><tbody>${
    low.slice(0, 8).map(p => `<tr><td>${p.name}</td><td><span class="tag low">${p.stock} ${p.unit}</span></td></tr>`).join('')
  }</tbody></table></div>` : '<p class="muted">كل حاجة مخزونها تمام.</p>';

  $('#recentSales').innerHTML = orders.length ? `<div class="tablewrap"><table><tbody>${
    orders.slice(0, 6).map(o => `<tr><td><b>${o.code}</b></td><td>${o.customerName || ''}</td><td>${money(o.total)}</td>
      <td><span class="tag ${o.status}">${STATUS[o.status] || o.status}</span></td></tr>`).join('')
  }</tbody></table></div>` : '<p class="muted">مفيش عمليات لسه.</p>';
}

/* ---------------- POS ---------------- */
function renderPOS() {
  const q = ($('#posSearch').value || '').trim();
  const rows = products.filter(p => p.active !== false && Number(p.stock) > 0)
    .filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q)).slice(0, 40);
  $('#posList').innerHTML = rows.map(p => `<button class="pos-tile" data-pos="${p.id}" type="button">
      <span class="n">${p.name}</span>
      <span class="p">${money(p.price)}</span>
      <span class="s">${p.byWeight ? 'بالـ' + p.unit : p.unit} · متبقي ${p.stock}</span>
    </button>`).join('') || '<p class="muted">مفيش منتجات متاحة</p>';
  $('#posList').querySelectorAll('[data-pos]').forEach(b => b.onclick = () => pickProduct(b.dataset.pos));

  const items = cartItems();
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  $('#posCart').innerHTML = items.length ? items.map(i => `<div class="cart-line">
      <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${qtyTxt(i)}</span></div>
      <div class="qty"><button data-dec="${i.id}" type="button">−</button><span>${qtyTxt(i)}</span><button data-inc="${i.id}" type="button">+</button></div>
    </div>`).join('') : '<p class="muted">الفاتورة فاضية — دوس على منتج.</p>';
  $('#posCart').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.inc);
    changeQty(b.dataset.inc, (posCart[b.dataset.inc] || 0) + (p && p.byWeight ? 0.25 : 1));
  });
  $('#posCart').querySelectorAll('[data-dec]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.dec);
    changeQty(b.dataset.dec, (posCart[b.dataset.dec] || 0) - (p && p.byWeight ? 0.25 : 1));
  });
  $('#posTotal').textContent = money(total);
  $('#posPay').disabled = !items.length;
}
const cartItems = () => Object.entries(posCart).map(([id, qty]) => {
  const p = products.find(x => x.id === id); return p ? { ...p, qty } : null;
}).filter(Boolean);

function pickProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  if (p.byWeight) {
    pendingWeight = p;
    $('#qtyName').textContent = p.name;
    $('#qtyLabel').textContent = 'الكمية بالـ ' + p.unit;
    $('#qtyInput').value = 1;
    show('#qtyModal', true);
  } else {
    changeQty(id, (posCart[id] || 0) + 1);
  }
}
function changeQty(id, qty) {
  const p = products.find(x => x.id === id);
  qty = Math.round(qty * 100) / 100;
  if (qty <= 0) delete posCart[id];
  else if (p && qty > Number(p.stock) + 0.0001) { toast('الكمية المتاحة ' + p.stock + ' ' + p.unit); return; }
  else posCart[id] = qty;
  renderPOS();
}

$('#posSearch').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const q = e.target.value.trim();
  if (!q) return;
  const hit = products.find(p => String(p.barcode) === q) || products.find(p => p.name.includes(q) && Number(p.stock) > 0);
  if (hit) { pickProduct(hit.id); e.target.value = ''; renderPOS(); }
  else toast('مفيش منتج بالكود ده');
});
$('#posSearch').oninput = renderPOS;
$('#posClear').onclick = () => { posCart = {}; renderPOS(); };
$('#qtyCancel').onclick = () => { show('#qtyModal', false); pendingWeight = null; };
$$('#qtyModal [data-q]').forEach(b => b.onclick = () => { $('#qtyInput').value = b.dataset.q; });
$('#qtyAdd').onclick = () => {
  if (!pendingWeight) return;
  const q = Number($('#qtyInput').value);
  if (!q || q <= 0) { toast('اكتب كمية صحيحة'); return; }
  changeQty(pendingWeight.id, (posCart[pendingWeight.id] || 0) + q);
  show('#qtyModal', false); pendingWeight = null;
};
$('#posPay').onclick = async () => {
  const items = cartItems().map(i => ({ productId: i.id, name: i.name, price: i.price, qty: i.qty, unit: i.unit }));
  if (!items.length) return;
  const btn = $('#posPay'); btn.disabled = true; btn.textContent = 'بنسجل...';
  try {
    const code = await placeOrder({
      items, channel: 'pos', payment: 'cash', status: 'delivered',
      customerName: 'عميل المحل', cashierUid: me.uid, cashierName: me.name
    });
    posCart = {};
    await reload();
    toast('تم البيع — فاتورة ' + code);
  } catch (err) { toast('مشكلة: ' + (err.message || 'حاول تاني')); }
  finally { btn.disabled = false; btn.textContent = 'تحصيل'; }
};

/* ---------------- inventory ---------------- */
function renderInventory() {
  const q = ($('#invSearch').value || '').trim();
  const rows = products.filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q));
  $('#invBody').innerHTML = rows.map(p => `<tr>
    <td><b>${p.name}</b><div class="muted small">${p.category} · ${p.byWeight ? 'بالـ' + p.unit : p.unit}</div></td>
    <td class="muted small">${p.barcode || '—'}</td>
    <td><span class="tag ${Number(p.stock) <= Number(settings.lowStockThreshold || 10) ? 'low' : 'ok'}">${p.stock} ${p.unit}</span></td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-plus="${p.id}" type="button">+</button>
      <button class="btn btn-sm" data-minus="${p.id}" type="button">−</button>
      <button class="btn btn-sm" data-stock="${p.id}" type="button">تعديل</button>
    </td></tr>`).join('') || '<tr><td colspan="4" class="muted">مفيش نتائج</td></tr>';
  $('#invBody').querySelectorAll('[data-plus]').forEach(b => b.onclick = async () => {
    const p = products.find(x => x.id === b.dataset.plus);
    await adjustStock(p.id, p.byWeight ? 1 : 1); await reload(); toast('تم التوريد');
  });
  $('#invBody').querySelectorAll('[data-minus]').forEach(b => b.onclick = async () => {
    const p = products.find(x => x.id === b.dataset.minus);
    await adjustStock(p.id, p.byWeight ? -1 : -1); await reload(); toast('تم الخصم');
  });
  $('#invBody').querySelectorAll('[data-stock]').forEach(b => b.onclick = () => {
    stockTarget = products.find(x => x.id === b.dataset.stock);
    $('#stockName').textContent = stockTarget.name + ' — المتبقي ' + stockTarget.stock + ' ' + stockTarget.unit;
    $('#stockDelta').value = 1;
    show('#stockModal', true);
  });
}
$('#invSearch').oninput = renderInventory;
$('#stockCancel').onclick = () => { show('#stockModal', false); stockTarget = null; };
$('#stockApply').onclick = async () => {
  if (!stockTarget) return;
  await adjustStock(stockTarget.id, Number($('#stockDelta').value));
  show('#stockModal', false); stockTarget = null;
  await reload(); toast('تم تعديل المخزون');
};

/* ---------------- products ---------------- */
function renderProducts() {
  const q = ($('#prodSearch').value || '').trim();
  const rows = products.filter(p => !q || (p.name + ' ' + (p.barcode || '') + ' ' + p.category).includes(q));
  $('#seedBtn').hidden = products.length > 0;
  $('#prodBody').innerHTML = rows.map(p => `<tr>
    <td><b>${p.name}</b><div class="muted small">${p.byWeight ? 'بالـ' + p.unit : p.unit}</div></td>
    <td>${p.category}</td><td>${money(p.price)}</td><td>${p.stock}</td>
    <td class="muted small">${p.barcode || '—'}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-bc="${p.id}" type="button">طباعة باركود</button>
      <button class="btn btn-sm" data-edit="${p.id}" type="button">تعديل</button>
      <button class="btn btn-sm btn-danger" data-del="${p.id}" type="button">حذف</button>
    </td></tr>`).join('') || '<tr><td colspan="6" class="muted">مفيش نتائج</td></tr>';
  $('#prodBody').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openProd(b.dataset.edit));
  $('#prodBody').querySelectorAll('[data-bc]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.bc);
    if (!p.barcode) { toast('المنتج ملوش باركود — عدّله واحفظه والنظام هيولد واحد'); return; }
    printLabel(p.barcode, p.name, money(p.price));
  });
  $('#prodBody').querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('تأكيد حذف المنتج؟')) return;
    await deleteProduct(b.dataset.del); await reload(); toast('تم الحذف');
  });
}
$('#prodSearch').oninput = renderProducts;
$('#seedBtn').onclick = async () => {
  const btn = $('#seedBtn'); btn.disabled = true; btn.textContent = 'بنحمّل...';
  try {
    for (const p of SEED_PRODUCTS()) await saveProduct(p);
    await reload(); toast('تم تحميل المنتجات التجريبية');
  } catch (e) { toast('مشكلة: ' + (e.message || '')); }
  finally { btn.disabled = false; btn.textContent = 'تحميل منتجات تجريبية'; }
};
function openProd(id) {
  const f = $('#prodForm'); f.reset(); f.id.value = '';
  $('#prodTitle').textContent = 'منتج جديد';
  if (id) {
    const p = products.find(x => x.id === id); if (!p) return;
    $('#prodTitle').textContent = 'تعديل: ' + p.name;
    f.id.value = p.id; f.name.value = p.name; f.category.value = p.category || '';
    f.unit.value = p.unit || 'قطعة'; f.price.value = p.price; f.cost.value = p.cost || 0;
    f.stock.value = p.stock; f.barcode.value = p.barcode || ''; f.byWeight.checked = !!p.byWeight;
  }
  show('#prodModal', true);
}
$('#addProd').onclick = () => openProd(null);
$('#closeProd').onclick = () => show('#prodModal', false);
$('#prodForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const bc = await saveProduct({
    id: f.id.value || undefined, name: f.name.value, category: f.category.value, unit: f.unit.value,
    price: f.price.value, cost: f.cost.value, stock: f.stock.value, barcode: f.barcode.value.trim(),
    byWeight: f.byWeight.checked, active: true
  });
  show('#prodModal', false);
  await reload();
  toast('تم الحفظ — الباركود: ' + bc);
});

/* ---------------- orders ---------------- */
function renderOrders() {
  const st = $('#ordFilter').value;
  const rows = orders.filter(o => !st || o.status === st);
  $('#ordBody').innerHTML = rows.map(o => `<tr>
    <td><b>${o.code}</b></td>
    <td>${o.customerName || ''}<div class="muted small">${o.phone || ''}</div></td>
    <td>${money(o.total)}</td>
    <td>${o.cashierName || '—'}</td>
    <td>${me.role === 'admin' || me.role === 'sales' ? `<select data-st="${o.id || o.code}" style="min-width:130px">
        ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}
      </select>` : `<span class="tag ${o.status}">${STATUS[o.status] || o.status}</span>`}</td>
    <td class="muted small">${dt(o.createdAt)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">مفيش طلبات</td></tr>';
  $('#ordBody').querySelectorAll('[data-st]').forEach(sel => sel.onchange = async () => {
    await updateOrderStatus(sel.dataset.st, sel.value); toast('تم التحديث'); await reload();
  });
}
$('#ordFilter').onchange = renderOrders;

/* ---------------- returns ---------------- */
function renderReturns() {
  const sales = orders.filter(o => o.status !== 'returned').slice(0, 40);
  $('#retBody').innerHTML = sales.map(o => `<tr>
    <td><b>${o.code}</b><div class="muted small">${(o.items || []).map(i => i.name).join('، ').slice(0, 60)}</div></td>
    <td>${o.customerName || ''}</td><td>${money(o.total)}</td>
    <td class="muted small">${dt(o.createdAt)}</td>
    <td><button class="btn btn-sm btn-danger" data-ret="${o.id || o.code}" type="button">مرتجع</button></td>
  </tr>`).join('') || '<tr><td colspan="5" class="muted">مفيش فواتير</td></tr>';
  $('#retBody').querySelectorAll('[data-ret]').forEach(b => b.onclick = () => openReturn(b.dataset.ret));

  $('#retLog').innerHTML = (returns || []).slice(0, 20).map(r => `<tr>
    <td>${r.code || '—'}</td><td>${r.orderCode}</td><td>${money(r.total)}</td>
    <td>${r.byName || ''}</td><td class="muted small">${dt(r.createdAt)}</td></tr>`).join('')
    || '<tr><td colspan="5" class="muted">مفيش مرتجعات</td></tr>';
}
function openReturn(id) {
  retTarget = orders.find(o => (o.id || o.code) === id);
  if (!retTarget) return;
  $('#retTitle').textContent = 'مرتجع للفاتورة ' + retTarget.code;
  $('#retItems').innerHTML = (retTarget.items || []).map((i, idx) => `<div class="cart-line">
      <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${i.qty}</span></div>
      <div style="width:110px"><input type="number" min="0" max="${i.qty}" step="0.25" value="0" data-ri="${idx}" style="text-align:center"></div>
    </div>`).join('');
  $('#retReason').value = '';
  show('#retModal', true);
}
$('#closeRet').onclick = () => { show('#retModal', false); retTarget = null; };
$('#retSubmit').onclick = async () => {
  if (!retTarget) return;
  const items = [];
  $('#retItems').querySelectorAll('[data-ri]').forEach(inp => {
    const idx = Number(inp.dataset.ri);
    const qty = Number(inp.value);
    if (qty > 0) {
      const it = retTarget.items[idx];
      items.push({ productId: it.productId, name: it.name, price: it.price, qty: Math.min(qty, it.qty), unit: it.unit });
    }
  });
  if (!items.length) { toast('حدد كمية المرتجع'); return; }
  const btn = $('#retSubmit'); btn.disabled = true;
  try {
    await createReturn({ order: retTarget, items, reason: $('#retReason').value, by: me });
    show('#retModal', false); retTarget = null;
    await reload(); toast('تم الإرجاع ورجع المخزون');
  } catch (err) { toast('مشكلة: ' + (err.message || '')); }
  finally { btn.disabled = false; }
};

/* ---------------- reports ---------------- */
function renderReports() {
  const days = Number($('#repRange').value || 30);
  const from = Date.now() - days * 86400000;
  const rows = orders.filter(o => o.createdAt >= from && o.status !== 'canceled' && o.status !== 'returned');
  const revenue = rows.reduce((s, o) => s + Number(o.total || 0), 0);
  const avg = rows.length ? revenue / rows.length : 0;
  $('#repKpis').innerHTML = [
    ['إجمالي المبيعات', money(revenue)],
    ['عدد الفواتير', rows.length],
    ['متوسط الفاتورة', money(avg)],
    ['مرتجعات', (returns || []).filter(r => r.createdAt >= from).length]
  ].map(([k, v]) => `<div class="kpi"><div class="k">${k}</div><div class="v">${v}</div></div>`).join('');

  const byCashier = {};
  rows.forEach(o => {
    const k = o.cashierName || (o.channel === 'online' ? 'أونلاين' : 'غير محدد');
    byCashier[k] = byCashier[k] || { n: 0, total: 0 };
    byCashier[k].n++; byCashier[k].total += Number(o.total || 0);
  });
  $('#repCashier').innerHTML = Object.entries(byCashier).length
    ? `<div class="tablewrap"><table><thead><tr><th>الكاشير</th><th>فواتير</th><th>إجمالي</th></tr></thead><tbody>${
        Object.entries(byCashier).sort((a, b) => b[1].total - a[1].total)
          .map(([k, v]) => `<tr><td>${k}</td><td>${v.n}</td><td>${money(v.total)}</td></tr>`).join('')
      }</tbody></table></div>` : '<p class="muted">مفيش مبيعات.</p>';

  const prod = {};
  rows.forEach(o => (o.items || []).forEach(i => {
    prod[i.name] = prod[i.name] || { qty: 0, rev: 0 };
    prod[i.name].qty += i.qty; prod[i.name].rev += i.qty * i.price;
  }));
  const top = Object.entries(prod).sort((a, b) => b[1].rev - a[1].rev).slice(0, 10);
  $('#repTop').innerHTML = top.length
    ? `<div class="tablewrap"><table><thead><tr><th>المنتج</th><th>الكمية</th><th>الإيراد</th></tr></thead><tbody>${
        top.map(([n, v]) => `<tr><td>${n}</td><td>${Math.round(v.qty * 100) / 100}</td><td>${money(v.rev)}</td></tr>`).join('')
      }</tbody></table></div>` : '<p class="muted">مفيش مبيعات.</p>';
}
$('#repRange').onchange = renderReports;

/* ---------------- users ---------------- */
async function renderUsers() {
  users = await listUsers();
  $('#usersBody').innerHTML = users.map(u => `<tr><td>${u.name || '—'}</td><td>${u.email}</td>
    <td>${ROLES[u.role] || u.role}</td></tr>`).join('');
}
$('#userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  $('#userMsg').textContent = '';
  try {
    await createStaff({ name: f.name.value, email: f.email.value, password: f.password.value, role: f.role.value });
    $('#userMsg').textContent = 'تم إنشاء الحساب';
    f.reset(); renderUsers();
  } catch (err) { $('#userMsg').textContent = 'خطأ: ' + (err.message || ''); }
});

/* ---------------- settings ---------------- */
function fillSettings() {
  const f = $('#settingsForm');
  ['storeName', 'tagline', 'phone', 'address', 'deliveryFee', 'freeDeliveryOver', 'lowStockThreshold']
    .forEach(k => { if (f[k]) f[k].value = settings[k] ?? ''; });
}
$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await saveSettings({
    storeName: f.storeName.value, tagline: f.tagline.value, phone: f.phone.value, address: f.address.value,
    deliveryFee: Number(f.deliveryFee.value), freeDeliveryOver: Number(f.freeDeliveryOver.value),
    lowStockThreshold: Number(f.lowStockThreshold.value)
  });
  settings = await getSettings();
  $('#setMsg').textContent = 'تم الحفظ';
});

$('#logoutBtn').onclick = async () => { await signOut(); location.replace('index.html'); };

boot();
