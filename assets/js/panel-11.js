// لوحة التشغيل: بيع / جرد / منتجات / طلبات / مرتجعات / تقارير / مستخدمين / إعدادات
import {
  currentProfile, signOut, roleHome, ROLES,
  listProducts, saveProduct, deleteProduct, adjustStock,
  placeOrder, listOrders, updateOrderStatus, listReturns, createReturn,
  listUsers, createStaff, getSettings, saveSettings, SEED_PRODUCTS,
  listSuggestions, markSuggestionSeen, purgeSeenSuggestions,
  updatePaymentStatus, PAY_LABELS, PAY_STATUS_LABELS,
  listStarterItems, deleteStarterItem
} from './data-5.js';
import { deleteReceiptImage } from './data-5.js';
import { CART_ICON, catIcon, navIcon } from './icons-2.js';
import { printLabel, barcodeSVG } from './barcode.js?v=9';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const imgSrc = (x) => (x && x.image) ? x.image : `assets/img/products/${x.barcode}.jpg?v=2`;
let me = null, products = [], orders = [], returns = [], users = [], settings = {};
const CART_KEY = 'souq_pos_cart';
let posCart = {};
try { posCart = JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {}; } catch (e) { posCart = {}; }
const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(posCart)); } catch (e) {} };
let pendingWeight = null;   // المنتج اللي بنسأل على كميته
let stockTarget = null;
let retTarget = null;

const money = (n) => Number(n || 0).toLocaleString('ar-EG') + ' ' + (settings.currency || 'ج.م');
const dt = (ts) => new Date(ts).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const STATUS = { new: 'جديد', preparing: 'قيد التجهيز', delivered: 'تم التسليم', canceled: 'ملغي', returned: 'مرتجع' };
const pendingTransfers = () => orders.filter(o => o.payment === 'instapay' && o.paymentStatus !== 'confirmed');
const qtyTxt = (i) => (i.byWeight ? `${i.qty} ${i.unit}` : `${i.qty}`);

function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2400); }
const show = (id, v) => $(id).classList.toggle('show', v);

const TABS = [
  { id: 'dashboard', label: 'لوحة التحكم', roles: ['admin'] },
  { id: 'pos', label: 'بيع', roles: ['sales', 'admin'] },
  { id: 'inventory', label: 'جرد', roles: ['inventory', 'admin'] },
  { id: 'products', label: 'المنتجات', roles: ['inventory', 'admin'] },
  { id: 'starter', label: 'منتجات مقترحة', roles: ['inventory', 'admin'] },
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
  // الفاتورة المعلقة: نشيل بس اللي اتشال من المنتجات، والباقي يفضل زي ما هو لو الصفحة اتعملها ريفريش
  posCart = Object.fromEntries(Object.entries(posCart).filter(([id]) => products.some(p => p.id === id && p.active !== false)));
  saveCart();
  checkCashierIdentity();
  purgeSeenSuggestions().then(renderSuggestions).catch(() => {});
  listStarterItems().then(rows => { starterItems = rows; starterLoaded = true; renderStarterHint(); }).catch(() => {});
  checkNewOrders();
  setInterval(checkNewOrders, 45000);
  document.addEventListener('click', ensureNotifyPermission, { once: true });
  const start = (location.hash || '').replace('#', '');
  activate(TABS.some(t => t.id === start && t.roles.includes(me.role)) ? start : TABS.find(t => t.roles.includes(me.role)).id);
}

function checkCashierIdentity() {
  const lastUid = localStorage.getItem('souq_last_staff');
  const lastName = localStorage.getItem('souq_last_staff_name') || '';
  const bar = $('#identityWarn');
  if (lastUid && lastUid !== me.uid && bar) {
    $('#identityWarnWrap').hidden = false;
    bar.innerHTML = `انت داخل بحساب <b>${me.name}</b>${lastName ? ' — آخر واحد استخدم الجهاز كان <b>' + lastName + '</b>' : ''}.<br>لو ده مش حسابك، اقفل الجلسة وسجّل بحسابك عشان الفواتير تتحسب لصاحبها الصح. <button class="btn btn-sm btn-danger" id="identityOut" type="button">تسجيل خروج</button>`;
    $('#identityOut').onclick = async () => { await signOut(); location.replace('index.html'); };
  }
  localStorage.setItem('souq_last_staff', me.uid);
  localStorage.setItem('souq_last_staff_name', me.name);
}

async function renderSuggestions() {
  const box = $('#suggWrap');
  if (!box) return;
  let rows = [];
  try { rows = await listSuggestions(); } catch (e) { rows = []; }
  if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  box.innerHTML = `<div class="card card-mint"><h3>اقتراحات تحتاج نظرة (${rows.length})</h3>` + rows.map(s => `
    <div class="sugg">
      <div class="sugg-main">
        <span class="tag ${s.kind === 'price' ? 'new' : 'preparing'}">${s.kind === 'price' ? 'سعر' : 'صورة'}</span>
        <b>${s.product_name || s.barcode || ''}</b>
        <div class="small muted">${s.detail || ''}</div>
        ${s.suggested_price ? `<div class="small">السعر المقترح: <b>${money(s.suggested_price)}</b></div>` : ''}
        ${s.source_url ? `<a class="small" href="${s.source_url}" target="_blank" rel="noopener">مصدر السعر</a>` : ''}
      </div>
      <button class="btn btn-sm" data-seen="${s.id}" type="button">تم</button>
    </div>`).join('') + '</div>';
  box.querySelectorAll('[data-seen]').forEach(b => b.onclick = async () => {
    await markSuggestionSeen(b.dataset.seen);
    renderSuggestions();
    toast('تم — هيتمسح لوحده بعد يومين');
  });
}

let lastOrderIds = new Set();
let notifReady = false;

async function ensureNotifyPermission() {
  if (notifReady || !('Notification' in window)) return;
  notifReady = true;
  try { if (Notification.permission === 'default') await Notification.requestPermission(); } catch (e) {}
}

function setOrdersBadge(n) {
  const btn = $('#tabbar button[data-tab="orders"]');
  if (!btn) return;
  let b = btn.querySelector('.badge');
  if (!b) { b = document.createElement('span'); b.className = 'badge'; btn.appendChild(b); }
  b.textContent = n;
  b.hidden = n <= 0;
  const alertBox = $('#newOrdersAlert');
  if (alertBox) {
    if (n > 0) {
      alertBox.hidden = false;
      const t = pendingTransfers().length;
      alertBox.innerHTML = `<div class="card" style="border-color:#f5c26b;background:#fffaf0;margin-bottom:12px">
        <b>فيه ${n} طلب جديد محتاج متابعة</b>
        ${t ? `<div class="small" style="color:#b45309"><b>${t} طلب بانتظار تأكيد التحويل</b> — راجع صورة التحويل والمبلغ قبل ما تأكد.</div>` : ''}
        <div class="small muted">الطلبات الجديدة بتبان فوق في الجدول — راجعها وابدأ التجهيز.</div></div>`;
    } else { alertBox.hidden = true; alertBox.innerHTML = ''; }
  }
}

async function checkNewOrders() {
  try {
    const rows = await listOrders();
    const fresh = rows.filter(o => o.status === 'new');
    setOrdersBadge(fresh.length);
    const unseen = fresh.filter(o => !lastOrderIds.has(o.id));
    if (lastOrderIds.size) {
      unseen.forEach(o => {
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('طلب جديد — ' + (o.code || ''), { body: (o.customerName || '') + ' · ' + money(o.total), tag: o.id });
          }
        } catch (e) {}
        toast('طلب جديد: ' + (o.code || '') + ' — ' + (o.customerName || ''));
      });
    }
    lastOrderIds = new Set(fresh.map(o => o.id));
  } catch (e) {
    setOrdersBadge(0);
  }
}

function buildTabs() {
  const tabs = TABS.filter(t => t.roles.includes(me.role));
  $('#tabbar').innerHTML = tabs.map(t => `<button data-tab="${t.id}" type="button">${navIcon(t.id)}<span>${t.label}</span></button>`).join('');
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
  if (id === 'inventory') { renderSuggestions(); renderStarterHint(); }
  if (id === 'starter') renderStarter();
  window.scrollTo(0, 0);
}

async function reload() {
  products = await listProducts();
  orders = await listOrders();
  returns = await listReturns().catch(() => []);
  renderDashboard(); renderProducts(); renderInventory(); renderOrders(); renderPOS(); renderReturns();
  setOrdersBadge(orders.filter(o => o.status === 'new').length);
  renderStarterHint();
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
  }</tbody></table></div>` : '<div class="empty"><b>كل حاجة مخزونها تمام</b><span class="small">مفيش منتجات قربت تخلص.</span></div>';

  $('#recentSales').innerHTML = orders.length ? `<div class="tablewrap"><table><tbody>${
    orders.slice(0, 6).map(o => `<tr><td><b>${o.code}</b></td><td>${o.customerName || ''}</td><td>${money(o.total)}</td>
      <td><span class="tag ${o.status}">${STATUS[o.status] || o.status}</span></td></tr>`).join('')
  }</tbody></table></div>` : '<div class="empty"><b>مفيش عمليات لسه</b><span class="small">أول ما تتحصل فاتورة هتظهر هنا.</span></div>';
}

/* ---------------- POS ---------------- */
function renderPOS() {
  const q = ($('#posSearch').value || '').trim();
  const rows = products.filter(p => p.active !== false && Number(p.stock) > 0)
    .filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q)).slice(0, 40);
  $('#posList').innerHTML = rows.map(p => `<button class="pos-tile" data-pos="${p.id}" type="button">
      <span class="timgwrap"><img class="timg" src="${imgSrc(p)}" alt="" loading="lazy" onerror="this.classList.add('miss')"><span class="tico">${catIcon(p.category, 22)}</span></span>
      <span class="n">${p.name}</span>
      <span class="p">${money(p.price)}</span>
      <span class="s">${p.byWeight ? 'بالـ' + p.unit : p.unit} · متبقي ${p.stock}</span>
    </button>`).join('') || '<div class="empty" style="grid-column:1/-1"><b>مفيش منتجات متاحة</b><span class="small">شوف المخزون أو أضف منتج جديد.</span></div>';
  $('#posList').querySelectorAll('[data-pos]').forEach(b => b.onclick = () => pickProduct(b.dataset.pos));

  const items = cartItems();
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  $('#posCart').innerHTML = items.length ? items.map(i => `<div class="cart-line">
      <div class="info"><b>${i.name}</b><span class="muted small">${money(i.price)} × ${qtyTxt(i)}</span></div>
      <div class="qty"><button data-dec="${i.id}" type="button">−</button><span>${qtyTxt(i)}</span><button data-inc="${i.id}" type="button">+</button></div>
    </div>`).join('') : '<div class="empty"><b>الفاتورة فاضية</b><span class="small">دوس على منتج من فوق عشان يتحط هنا.</span></div>';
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
  if (!p) return;
  qty = Math.round(qty * 1000) / 1000;
  if (qty > 0 && Number(p.stock) <= 0) { toast('«' + p.name + '» خلص من المخزن — مش هينفع يتباع'); return; }
  if (qty <= 0) delete posCart[id];
  else if (qty > Number(p.stock) + 0.0001) { toast('الكمية المتاحة ' + p.stock + ' ' + p.unit); return; }
  else posCart[id] = qty;
  saveCart();
  renderPOS();
}

let lastScan = { code: '', at: 0 };
function handleScan(raw) {
  const q = String(raw || '').trim();
  if (!q) return false;
  const now = Date.now();
  if (q === lastScan.code && now - lastScan.at < 1200) return true; // مسحة مكررة بالغلط
  lastScan = { code: q, at: now };
  const carton = products.find(p => p.cartonBarcode && String(p.cartonBarcode) === q);
  if (carton) {
    const n = Number(carton.unitsPerCarton) || 0;
    if (!n) { toast('الكرتونة دي ملها عدد وحدات — عدّل المنتج'); return true; }
    const before = posCart[carton.id] || 0;
    changeQty(carton.id, before + n);
    if ((posCart[carton.id] || 0) > before) toast('كرتونة ' + carton.name + ' = ' + n + ' ' + carton.unit);
    return true;
  }
  const exact = products.find(p => String(p.barcode) === q);
  if (exact) {
    if (Number(exact.stock) <= 0) { toast('«' + exact.name + '» خلص من المخزن'); return true; }
    pickProduct(exact.id);
    return true;
  }
  const byName = products.find(p => p.active !== false && p.name.includes(q) && Number(p.stock) > 0);
  if (byName) { pickProduct(byName.id); return true; }
  return false;
}
$('#posSearch').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const q = e.target.value.trim();
  if (!q) return;
  if (!handleScan(q)) toast('مفيش منتج بالكود ده');
  e.target.value = ''; renderPOS();
});
$('#posSearch').oninput = renderPOS;
$('#posClear').onclick = () => { posCart = {}; saveCart(); renderPOS(); };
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
  let code = null, lastErr = null;
  for (let attempt = 1; attempt <= 3 && !code; attempt++) {
    try {
      code = await placeOrder({
        items, channel: 'pos', payment: 'cash', status: 'delivered',
        customerName: 'عميل المحل', cashierUid: me.uid, cashierName: me.name
      });
    } catch (err) {
      lastErr = err;
      const txt = String((err && (err.code || err.message)) || '');
      const retryable = !navigator.onLine || /network|offline|failed to fetch|unavailable|timeout/i.test(txt);
      if (!retryable || attempt === 3) break;
      btn.textContent = 'النت ضعيف — بنعيد المحاولة (' + attempt + ')';
      await new Promise(r => setTimeout(r, 1000 * attempt));
    }
  }
  if (code) {
    posCart = {}; saveCart();
    await reload();
    toast('تم البيع — فاتورة ' + code);
  } else {
    // الفاتورة بتفضل زي ما هي عشان مايضيعش الشغل لو النت قطع
    toast('مشكلة: ' + ((lastErr && (lastErr.message || lastErr.code)) || 'حاول تاني') + ' — الفاتورة محفوظة');
  }
  btn.disabled = false; btn.textContent = 'تحصيل';
};

/* ---------------- inventory ---------------- */
function renderInventory() {
  const q = ($('#invSearch').value || '').trim();
  const rows = products.filter(p => !q || (p.name + ' ' + (p.barcode || '')).includes(q));
  $('#invBody').innerHTML = rows.map(p => `<tr>
    <td><div class="cellprod"><img class="thumb" src="${imgSrc(p)}" alt="" loading="lazy" onerror="this.classList.add('miss')"><span><b>${p.name}</b><div class="muted small">${p.category} · ${p.byWeight ? 'بالـ' + p.unit : p.unit}</div></span></div></td>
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
$('#invSearch').addEventListener('keydown', async (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  const q = e.target.value.trim();
  if (!q) return;
  const p = products.find(x => x.cartonBarcode && String(x.cartonBarcode) === q);
  if (!p) { toast('الكود ده مش باركود كرتونة'); return; }
  const n = Number(p.unitsPerCarton) || 0;
  if (!n) { toast('المنتج ملوش عدد وحدات في الكرتونة'); return; }
  await adjustStock(p.id, n);
  e.target.value = '';
  await reload();
  toast('كرتونة ' + p.name + ' = ' + n + ' ' + p.unit + ' اتضافت للمخزن');
});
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
    <td><div class="cellprod"><img class="thumb" src="${imgSrc(p)}" alt="" loading="lazy" onerror="this.classList.add('miss')"><span><b>${p.name}</b><div class="muted small">${p.byWeight ? 'بالـ' + p.unit : p.unit}</div></span></div></td>
    <td>${p.category}</td><td>${money(p.price)}</td><td>${p.stock}</td>
    <td class="muted small">${p.barcode || '—'}${p.unitsPerCarton ? `<div>كرتونة: ${p.unitsPerCarton} ${p.unit}</div>` : ''}</td>
    <td style="white-space:nowrap">
      <button class="btn btn-sm" data-bc="${p.id}" type="button">طباعة باركود</button>
      ${p.cartonBarcode ? `<button class="btn btn-sm" data-cbc="${p.id}" type="button">باركود الكرتونة</button>` : ''}
      <button class="btn btn-sm" data-edit="${p.id}" type="button">تعديل</button>
      <button class="btn btn-sm btn-danger" data-del="${p.id}" type="button">حذف</button>
    </td></tr>`).join('') || '<tr><td colspan="6" class="muted">مفيش نتائج</td></tr>';
  $('#prodBody').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => openProd(b.dataset.edit));
  $('#prodBody').querySelectorAll('[data-bc]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.bc);
    if (!p.barcode) { toast('المنتج ملوش باركود — عدّله واحفظه والنظام هيولد واحد'); return; }
    printLabel(p.barcode, p.name, money(p.price));
  });
  $('#prodBody').querySelectorAll('[data-cbc]').forEach(b => b.onclick = () => {
    const p = products.find(x => x.id === b.dataset.cbc);
    if (!p || !p.cartonBarcode) return;
    printLabel(p.cartonBarcode, 'كرتونة ' + p.name + ' (' + p.unitsPerCarton + ' ' + p.unit + ')', money(Number(p.price) * Number(p.unitsPerCarton)));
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
    f.unitsPerCarton.value = p.unitsPerCarton || ''; f.cartonBarcode.value = p.cartonBarcode || '';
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
    byWeight: f.byWeight.checked, active: true,
    unitsPerCarton: f.unitsPerCarton.value, cartonBarcode: f.cartonBarcode.value.trim()
  });
  show('#prodModal', false);
  await reload();
  toast('تم الحفظ — الباركود: ' + bc);
});

/* ---------------- orders ---------------- */
function renderOrders() {
  const st = $('#ordFilter').value;
  const rows = st === '__transfer' ? orders.filter(o => o.payment === 'instapay' && o.paymentStatus !== 'confirmed')
    : orders.filter(o => !st || o.status === st);
  $('#ordBody').innerHTML = rows.map(o => {
    const isTransfer = o.payment === 'instapay';
    const pending = o.payment === 'instapay' && o.paymentStatus !== 'confirmed';
    const payCell = `<b>${money(o.total)}</b>
      <div class="small">${PAY_LABELS[o.payment] || o.payment || 'كاش'}</div>
      ${isTransfer ? `<div class="small">${(pending || o.paymentStatus === 'confirmed')
          ? `<span class="tag ${o.paymentStatus === 'confirmed' ? 'delivered' : 'low'}">${o.paymentStatus === 'confirmed' ? PAY_STATUS_LABELS.confirmed : PAY_STATUS_LABELS.pending_transfer}</span>` : ''}
        ${o.receiptUrl ? `<a class="small" href="${o.receiptUrl}" target="_blank" rel="noopener">صورة التحويل</a> <button class="btn btn-sm" data-delrc="${o.receiptUrl}" type="button">مسح الصورة</button>` : (pending ? '<span class="small muted">مفيش صورة</span>' : '')}
        ${pending ? `<div style="margin-top:6px"><button class="btn btn-sm btn-primary" data-confirm="${o.id || o.code}" type="button">تأكيد التحويل</button></div>` : ''}</div>` : ''}`;
    const statusCell = (me.role === 'admin' || me.role === 'sales')
      ? `<select data-st="${o.id || o.code}" style="min-width:130px" ${pending ? 'disabled title="أكد التحويل الأول"' : ''}>
          ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>${pending ? '<div class="small" style="color:#b45309">مستني تأكيد التحويل</div>' : ''}`
      : `<span class="tag ${o.status}">${STATUS[o.status] || o.status}</span>`;
    return `<tr>
    <td><b>${o.code}</b></td>
    <td>${o.customerName || ''}<div class="muted small">${o.phone || ''}</div></td>
    <td>${payCell}</td>
    <td>${o.cashierName || '—'}</td>
    <td>${statusCell}</td>
    <td class="muted small">${dt(o.createdAt)}</td></tr>`;
  }).join('') || '<tr><td colspan="6" class="muted">مفيش طلبات</td></tr>';
  $('#ordBody').querySelectorAll('[data-st]').forEach(sel => sel.onchange = async () => {
    await updateOrderStatus(sel.dataset.st, sel.value); toast('تم التحديث'); await reload();
  });
  $('#ordBody').querySelectorAll('[data-confirm]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      await updatePaymentStatus(b.dataset.confirm, 'confirmed');
      await updateOrderStatus(b.dataset.confirm, 'preparing');
      toast('تم تأكيد التحويل');
      await reload();
    } catch (e) { toast('مشكلة: ' + (e.message || 'حاول تاني')); b.disabled = false; }
  });
}
$('#ordBody').querySelectorAll('[data-delrc]').forEach(b => b.onclick = async () => {
    if (!confirm('تمسح صورة التحويل دي؟')) return;
    b.disabled = true;
    try { await deleteReceiptImage(b.dataset.delrc); toast('تم مسح الصورة'); await reload(); }
    catch (e) { toast('مشكلة: ' + (e.message || 'حاول تاني')); b.disabled = false; }
  });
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
  ['storeName', 'tagline', 'phone', 'address', 'deliveryFee', 'freeDeliveryOver', 'lowStockThreshold', 'transferNumber']
    .forEach(k => { if (f[k]) f[k].value = settings[k] ?? ''; });
}
$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  await saveSettings({
    storeName: f.storeName.value, tagline: f.tagline.value, phone: f.phone.value, address: f.address.value,
    deliveryFee: Number(f.deliveryFee.value), freeDeliveryOver: Number(f.freeDeliveryOver.value),
    lowStockThreshold: Number(f.lowStockThreshold.value),
    transferNumber: (f.transferNumber ? f.transferNumber.value.trim() : undefined)
  });
  settings = await getSettings();
  $('#setMsg').textContent = 'تم الحفظ';
});

$('#logoutBtn').onclick = async () => { await signOut(); location.replace('index.html'); };

/* ---------------- منتجات مقترحة ---------------- */
let starterItems = [];
let starterLoaded = false;

// توحيد الاسم العربي: نشيل التشكيل والتطويل ونوحّد الألف والياء والتاء المربوطة
const arNorm = (v) => String(v || '')
  .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();
const arSquash = (v) => arNorm(v).replace(/ /g, '');

// هل الصنف ده موجود في المتجر بالفعل؟ (مقارنة أسماء متسامحة)
function starterMatch(item) {
  const a = arSquash(item.name);
  if (!a) return null;
  return products.find(p => {
    const b = arSquash(p.name);
    if (!b) return false;
    if (a === b) return true;
    if (a.length >= 4 && b.includes(a)) return true;
    if (b.length >= 4 && a.includes(b)) return true;
    return false;
  }) || null;
}

function renderStarterHint() {
  const el = $('#stHint');
  if (!el) return;
  if (!starterLoaded) { el.hidden = true; return; }
  const added = starterItems.filter(s => starterMatch(s)).length;
  const left = starterItems.length - added;
  if (left <= 0) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML = `<div class="card card-mint" style="margin-bottom:12px">
    <b>${left} صنف شائع لسه مش في المتجر</b>
    <div class="small muted">قائمة جاهزة بأصناف السوبر ماركت المعتادة بسعر مقترح — تضيف أي واحد بضغطة وتبقى تعدّل السعر والصورة.</div>
    <button class="btn btn-sm btn-primary" id="stGo" type="button" style="margin-top:10px">افتح منتجات مقترحة</button>
  </div>`;
  const b = $('#stGo');
  if (b) b.onclick = () => activate('starter');
}

async function renderStarter(force) {
  const box = $('#starterBody');
  if (!box) return;
  if (!starterLoaded || force) {
    try { starterItems = await listStarterItems(); starterLoaded = true; }
    catch (e) {
      box.innerHTML = '<tr><td colspan="5" class="muted">تعذر تحميل القائمة: ' + (e.message || '') + '</td></tr>';
      return;
    }
  }
  const catSel = $('#stCat');
  const cur = catSel ? catSel.value : '';
  const cats = [...new Set(starterItems.map(s => s.category))];
  if (catSel) catSel.innerHTML = '<option value="">كل الأقسام</option>' + cats.map(c => `<option value="${c}">${c}</option>`).join('');
  if (catSel && cats.includes(cur)) catSel.value = cur;
  const q = arNorm($('#stSearch').value || '');
  const cat = catSel ? catSel.value : '';
  const rows = starterItems.filter(s =>
    (!cat || s.category === cat) && (!q || arNorm(s.name).includes(q) || arNorm(s.category).includes(q)));
  const added = starterItems.filter(s => starterMatch(s)).length;
  const count = $('#stCount');
  if (count) count.textContent = `${starterItems.length} صنف في القائمة · ${added} اتضاف للمتجر · معروض ${rows.length}`;

  box.innerHTML = rows.map(s => {
    const hit = starterMatch(s);
    const img = s.image ? `<img class="thumb" src="${s.image}" alt="" loading="lazy" onerror="this.classList.add('miss')">` : '';
    return `<tr>
      <td><div class="cellprod">${img}<span><b>${s.name}</b>
        ${s.note ? `<div class="small" style="color:#b45309">${s.note}</div>` : ''}
        <div class="muted small">${s.source_label || ''}</div></span></div></td>
      <td>${s.category}</td>
      <td class="muted small">${s.by_weight ? 'بالـ' + s.unit : s.unit}</td>
      <td><b>${money(s.price)}</b>${s.flagged ? ' <span class="tag low">راجع</span>' : ''}</td>
      <td style="white-space:nowrap">${hit
        ? `<span class="tag ok">مضاف ✓</span><div class="muted small">${hit.name}</div>`
        : `<button class="btn btn-sm btn-primary" data-add="${s.id}" type="button">إضافة للمتجر</button>`}</td>
    </tr>`;
  }).join('') || '<tr><td colspan="5" class="muted">مفيش نتائج — جرّب كلمة تانية أو اختار قسم تاني.</td></tr>';

  box.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addStarterToStore(b.dataset.add, b));
}

async function addStarterToStore(id, btn) {
  const s = starterItems.find(x => x.id === id);
  if (!s) return;
  btn.disabled = true;
  btn.textContent = 'بنضيف...';
  try {
    await saveProduct({
      name: s.name, category: s.category, unit: s.unit, byWeight: !!s.by_weight,
      price: Number(s.price), cost: 0, stock: 0
    });
    await reload();
    await renderStarter(true);
    toast('اتضاف: ' + s.name + ' — كمّل السعر والصورة من تبويب المنتجات');
  } catch (e) {
    btn.disabled = false;
    btn.textContent = 'إضافة للمتجر';
    toast('مشكلة: ' + (e.message || 'حاول تاني'));
  }
}

const stSearchEl = $('#stSearch');
if (stSearchEl) stSearchEl.oninput = () => renderStarter();
const stCatEl = $('#stCat');
if (stCatEl) stCatEl.onchange = () => renderStarter();

boot();
